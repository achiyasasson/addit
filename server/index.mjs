// AddIt Pro Unified Server:
// 1. REST API (/api/v1/*) + OpenAPI 3.1 (/openapi.json)
// 2. Real-Time Server-Sent Events Sync (/api/events)
// 3. Standards-Compliant Streamable HTTP MCP Server (/mcp)
// 4. Outgoing Signed Webhooks
// 5. Production Web App Static Hosting (dist/)

import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase, createRepo } from './db.mjs';
import { CATALOG, UNITS, searchCatalog, findCatalogMatch } from './catalog.mjs';
import { compareBasketPrices, CHAINS } from './prices.mjs';
import { BUILTIN_RECIPES, parseMultilineText } from './parser.mjs';
import { createMcpHandler, MCP_TOOLS } from './mcp-handler.mjs';
import { handleBuiltinAgentChat } from './builtin-agent.mjs';
import { buildOpenApiSpec } from './openapi.mjs';
import { createOAuthHandler, getPublicOrigin } from './oauth.mjs';
import { createAuthService } from './auth.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT || 3456);
const HOST = process.env.HOST || '0.0.0.0';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

export function createAddItServer({ dbPath } = {}) {
  const db = openDatabase(dbPath);
  const repo = createRepo(db);
  const auth = createAuthService(db, repo);
  const sseClients = new Set();

  function broadcast(event) {
    const payload = JSON.stringify({ ...event, timestamp: new Date().toISOString() });
    for (const client of sseClients) {
      try {
        client.write(`event: sync\ndata: ${payload}\n\n`);
      } catch {
        sseClients.delete(client);
      }
    }
  }

  async function dispatchWebhooks(eventName, payload) {
    const hooks = repo.listWebhooks().filter((w) => w.active && w.events.includes(eventName));
    for (const hook of hooks) {
      const body = JSON.stringify({ event: eventName, timestamp: new Date().toISOString(), data: payload });
      const sig = crypto.createHmac('sha256', hook.secret).update(body).digest('hex');
      try {
        const res = await fetch(hook.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-AddIt-Event': eventName,
            'X-AddIt-Signature': `sha256=${sig}`,
          },
          body,
          signal: AbortSignal.timeout(4000),
        });
        repo.updateWebhookStatus(hook.id, res.status);
      } catch {
        repo.updateWebhookStatus(hook.id, 0);
      }
    }
  }

  const mcp = createMcpHandler(repo, {
    onMutate: (evt) => broadcast(evt),
    onWebhook: (eventName, data) => void dispatchWebhooks(eventName, data),
  });

  const oauth = createOAuthHandler(db, repo, {
    auth,
    onApproved: ({ name }) =>
      broadcast({ type: 'agent.oauth.approved', actor: name, actorType: 'agent', message: `העוזר ${name} חובר ל-AddIt בהצלחה!` }),
  });

  function readRawBody(req) {
    return new Promise((resolve, reject) => {
      let data = '';
      req.on('data', (chunk) => {
        data += chunk;
        if (data.length > 2_000_000) {
          req.destroy();
          reject(new Error('Payload too large'));
        }
      });
      req.on('end', () => resolve(data));
      req.on('error', reject);
    });
  }

  async function readBody(req) {
    const data = await readRawBody(req);
    if (!data.trim()) return {};
    try {
      return JSON.parse(data);
    } catch {
      throw new Error('Invalid JSON body');
    }
  }

  function sendJson(res, status, data, extraHeaders = {}) {
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, X-Actor-Name, X-Session-Token',
      'Access-Control-Expose-Headers': 'Mcp-Session-Id, WWW-Authenticate',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      ...extraHeaders,
    });
    res.end(JSON.stringify(data));
  }

  function makeSessionCookie(token, isHttps) {
    return `addit_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 86400}${isHttps ? '; Secure' : ''}`;
  }

  function authenticateAgent(req, origin) {
    const auth = req.headers.authorization || '';
    if (auth) {
      const tokenInfo = repo.verifyAgentToken(auth);
      if (!tokenInfo) return { error: 'Invalid or revoked access token', status: 401 };
      return { tokenInfo };
    }
    const isRemoteHttps = origin.startsWith('https://');
    const requireToken = repo.getSetting('mcp_require_token', 'false') === 'true';
    if (isRemoteHttps || requireToken) {
      return { error: 'OAuth authentication required', status: 401 };
    }
    return { tokenInfo: null };
  }

  const server = http.createServer(async (req, res) => {
    const origin = getPublicOrigin(req);
    const url = new URL(req.url, origin);
    const pathname = url.pathname;
    const method = req.method;

    // CORS preflight
    if (method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, X-Actor-Name, X-Session-Token',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      });
      return res.end();
    }

    try {
      // ---------- OAuth 2.1 Discovery & Endpoints (RFC 9728, RFC 8414, RFC 7591, PKCE) ----------
      if (method === 'GET' && (pathname === '/.well-known/oauth-protected-resource' || pathname === '/.well-known/oauth-protected-resource/mcp')) {
        return sendJson(res, 200, oauth.getProtectedResourceMetadata(origin));
      }

      if (method === 'GET' && (pathname === '/.well-known/oauth-authorization-server' || pathname === '/.well-known/openid-configuration')) {
        return sendJson(res, 200, oauth.getAuthorizationServerMetadata(origin));
      }

      if (method === 'POST' && pathname === '/oauth/register') {
        const body = await readBody(req);
        const client = oauth.registerClient(body);
        return sendJson(res, 201, client);
      }

      if (pathname === '/oauth/authorize') {
        const signedInUser = auth.extractRequestUser(req);
        if (method === 'GET') {
          const out = oauth.handleAuthorizeGet(url, origin, signedInUser);
          res.writeHead(out.status, { 'Content-Type': out.contentType });
          return res.end(out.body);
        }
        if (method === 'POST') {
          const raw = await readRawBody(req);
          const out = oauth.handleAuthorizePost(raw, req.headers['content-type'] || '', origin, signedInUser);
          if (out.status === 302) {
            const headers = { Location: out.location };
            if (out.sessionCookieToken) headers['Set-Cookie'] = makeSessionCookie(out.sessionCookieToken, origin.startsWith('https://'));
            res.writeHead(302, headers);
            return res.end();
          }
          res.writeHead(out.status, { 'Content-Type': out.contentType });
          return res.end(out.body);
        }
      }

      if (method === 'POST' && pathname === '/oauth/token') {
        const raw = await readRawBody(req);
        const out = oauth.handleTokenPost(raw, req.headers['content-type'] || '', req.headers.authorization || '');
        return sendJson(res, out.status, out.json, { 'Cache-Control': 'no-store', Pragma: 'no-cache' });
      }

      if (method === 'POST' && pathname === '/oauth/revoke') {
        return sendJson(res, 200, { revoked: true });
      }

      // ---------- Health & OpenAPI ----------
      if (method === 'GET' && pathname === '/health') {
        return sendJson(res, 200, { ok: true, service: 'addit-pro', sse_clients: sseClients.size, mcp_tools: MCP_TOOLS.length, oauth: true });
      }

      if (method === 'GET' && pathname === '/openapi.json') {
        return sendJson(res, 200, buildOpenApiSpec(origin));
      }

      // ---------- Real-Time SSE Sync ----------
      if (method === 'GET' && pathname === '/api/events') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'Access-Control-Allow-Origin': '*',
        });
        res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, clients: sseClients.size + 1 })}\n\n`);
        sseClients.add(res);
        const keepAlive = setInterval(() => {
          try { res.write(': ping\n\n'); } catch { clearInterval(keepAlive); }
        }, 20000);
        req.on('close', () => {
          clearInterval(keepAlive);
          sseClients.delete(res);
          broadcast({ type: 'presence', online: sseClients.size });
        });
        broadcast({ type: 'presence', online: sseClients.size });
        return;
      }

      // Internal notify hook from stdio MCP server
      if (method === 'POST' && pathname === '/api/internal/notify') {
        const body = await readBody(req);
        broadcast(body);
        return sendJson(res, 200, { ok: true });
      }

      // ---------- Streamable HTTP MCP Server (/mcp) ----------
      if (pathname === '/mcp') {
        const wwwAuthHeader = `Bearer realm="AddIt Pro", resource_metadata="${origin}/.well-known/oauth-protected-resource"`;
        if (method === 'GET') {
          const authRes = authenticateAgent(req, origin);
          if (authRes.error) {
            return sendJson(res, 401, { error: 'unauthorized', error_description: authRes.error }, { 'WWW-Authenticate': wwwAuthHeader });
          }
          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            Connection: 'keep-alive',
            'Access-Control-Allow-Origin': '*',
          });
          res.write(`event: endpoint\ndata: /mcp\n\n`);
          const ping = setInterval(() => {
            try { res.write(': keepalive\n\n'); } catch { clearInterval(ping); }
          }, 25000);
          req.on('close', () => clearInterval(ping));
          return;
        }
        if (method === 'DELETE') {
          return sendJson(res, 200, { ok: true, session_closed: true });
        }
        if (method === 'POST') {
          const authRes = authenticateAgent(req, origin);
          if (authRes.error) {
            return sendJson(
              res,
              authRes.status,
              {
                jsonrpc: '2.0',
                id: null,
                error: { code: -32001, message: authRes.error },
              },
              { 'WWW-Authenticate': wwwAuthHeader }
            );
          }
          const body = await readBody(req);
          const sessionId = req.headers['mcp-session-id'] || crypto.randomUUID();
          const ctx = {
            tokenInfo: authRes.tokenInfo,
            agentName: authRes.tokenInfo?.name || req.headers['x-actor-name'] || 'External MCP Agent',
            transport: 'mcp-http',
          };

          if (Array.isArray(body)) {
            const responses = [];
            for (const msg of body) {
              const r = await mcp.handleJsonRpc(msg, ctx);
              if (r) responses.push(r);
            }
            return sendJson(res, 200, responses, { 'Mcp-Session-Id': sessionId });
          }

          const response = await mcp.handleJsonRpc(body, ctx);
          if (!response) {
            res.writeHead(202, { 'Access-Control-Allow-Origin': '*', 'Mcp-Session-Id': sessionId });
            return res.end();
          }
          return sendJson(res, 200, response, { 'Mcp-Session-Id': sessionId });
        }
      }

      // ---------- REST API (/api/v1/*) ----------
      if (pathname.startsWith('/api/v1/')) {
        // Email Authentication Endpoints
        if (method === 'POST' && pathname === '/api/v1/auth/register') {
          try {
            const body = await readBody(req);
            const resAuth = auth.register(body);
            return sendJson(res, 201, resAuth, {
              'Set-Cookie': makeSessionCookie(resAuth.session_token, origin.startsWith('https://')),
            });
          } catch (err) {
            return sendJson(res, 400, { error: err.message });
          }
        }

        if (method === 'POST' && pathname === '/api/v1/auth/login') {
          try {
            const body = await readBody(req);
            const resAuth = auth.login(body);
            return sendJson(res, 200, resAuth, {
              'Set-Cookie': makeSessionCookie(resAuth.session_token, origin.startsWith('https://')),
            });
          } catch (err) {
            return sendJson(res, 401, { error: err.message });
          }
        }

        if (method === 'GET' && pathname === '/api/v1/auth/me') {
          const user = auth.extractRequestUser(req);
          return sendJson(res, 200, { user });
        }

        if (method === 'POST' && pathname === '/api/v1/auth/logout') {
          const tok = req.headers['x-session-token'] || req.headers.authorization || '';
          auth.logout(tok);
          return sendJson(res, 200, { ok: true }, { 'Set-Cookie': 'addit_session=; Path=/; Max-Age=0' });
        }

        if (method === 'PATCH' && pathname === '/api/v1/auth/profile') {
          const user = auth.extractRequestUser(req);
          if (!user) return sendJson(res, 401, { error: 'יש להתחבר כדי לעדכן פרופיל' });
          try {
            const body = await readBody(req);
            const updated = auth.updateProfile(user.id, body);
            return sendJson(res, 200, { user: updated });
          } catch (err) {
            return sendJson(res, 400, { error: err.message });
          }
        }

        const sessionUser = auth.extractRequestUser(req);
        const actorName = sessionUser?.name || decodeURIComponent(req.headers['x-actor-name'] || '') || 'אחיה';
        const authHeader = req.headers.authorization || '';
        let apiToken = null;
        if (authHeader && !authHeader.includes('addit_sess_')) {
          apiToken = repo.verifyAgentToken(authHeader);
          if (!apiToken) return sendJson(res, 401, { error: 'Invalid or revoked API key' });
        }
        const scopedUserId = sessionUser?.id || apiToken?.user_id || null;
        const actor = apiToken
          ? { name: apiToken.name, type: 'agent', agentName: apiToken.name }
          : { name: actorName, type: 'user', agentName: null };

        // Bootstrap state (single call for fast initial render)
        if (method === 'GET' && pathname === '/api/v1/bootstrap') {
          return sendJson(res, 200, {
            current_user: sessionUser,
            lists: repo.getLists(scopedUserId),
            categories: repo.getCategories(),
            units: UNITS,
            chains: CHAINS,
            users: repo.getUsers(),
            recent_items: repo.getRecentFrequentItems(12),
            recipes: BUILTIN_RECIPES.map((r) => ({ id: r.id, title_he: r.title_he, count: r.items.length, names: r.names })),
            online_clients: Math.max(1, sseClients.size),
            mcp_require_token: repo.getSetting('mcp_require_token', 'false') === 'true',
          });
        }

        // Catalog search & barcode lookup
        if (method === 'GET' && pathname === '/api/v1/catalog') {
          const q = url.searchParams.get('q') || '';
          const limit = Number(url.searchParams.get('limit') || 10);
          return sendJson(res, 200, { items: searchCatalog(q, limit), total_catalog: CATALOG.length });
        }

        if (method === 'GET' && pathname.startsWith('/api/v1/barcode/')) {
          const code = decodeURIComponent(pathname.slice('/api/v1/barcode/'.length));
          const match = findCatalogMatch(code);
          if (!match) return sendJson(res, 404, { error: 'ברקוד לא נמצא במאגר' });
          return sendJson(res, 200, { item: match });
        }

        // Global search across lists
        if (method === 'GET' && pathname === '/api/v1/search') {
          const q = url.searchParams.get('q') || '';
          return sendJson(res, 200, {
            list_items: repo.searchAllItems(q),
            catalog: searchCatalog(q, 8),
          });
        }

        // Categories
        if (method === 'GET' && pathname === '/api/v1/categories') {
          return sendJson(res, 200, { categories: repo.getCategories() });
        }
        if (method === 'POST' && pathname === '/api/v1/categories') {
          const body = await readBody(req);
          if (!body.name_he) return sendJson(res, 400, { error: 'name_he is required' });
          const category = repo.createCategory(body);
          broadcast({ type: 'category.created', actor: actor.name });
          return sendJson(res, 201, { category });
        }
        if (method === 'PUT' && pathname === '/api/v1/categories/reorder') {
          const body = await readBody(req);
          const categories = repo.reorderCategories(body.ordered_ids || []);
          broadcast({ type: 'categories.reordered', actor: actor.name });
          return sendJson(res, 200, { categories });
        }
        const catDelMatch = pathname.match(/^\/api\/v1\/categories\/([^/]+)$/);
        if (method === 'PATCH' && catDelMatch) {
          const body = await readBody(req);
          const category = repo.updateCategory(catDelMatch[1], body);
          if (!category) return sendJson(res, 404, { error: 'קטגוריה לא נמצאה' });
          broadcast({ type: 'category.updated', actor: actor.name });
          return sendJson(res, 200, { category });
        }
        if (method === 'DELETE' && catDelMatch) {
          const ok = repo.deleteCategory(catDelMatch[1]);
          if (!ok) return sendJson(res, 400, { error: 'לא ניתן למחוק מחלקת מערכת' });
          broadcast({ type: 'category.deleted', actor: actor.name });
          return sendJson(res, 200, { deleted: true });
        }

        // Lists
        if (method === 'GET' && pathname === '/api/v1/lists') {
          return sendJson(res, 200, { lists: repo.getLists(scopedUserId) });
        }
        if (method === 'POST' && pathname === '/api/v1/lists') {
          const body = await readBody(req);
          if (!body.name) return sendJson(res, 400, { error: 'שם הרשימה נדרש' });
          const list = repo.createList({ ...body, ownerUserId: scopedUserId || 'usr_owner' });
          broadcast({ type: 'list.created', listId: list.id, actor: actor.name, message: `${actor.name} יצר רשימה: ${list.name}` });
          void dispatchWebhooks('list.created', { list, actor: actor.name });
          return sendJson(res, 201, { list });
        }

        // Join shared list by code
        if (method === 'POST' && pathname === '/api/v1/lists/join') {
          const body = await readBody(req);
          const joined = repo.joinListByShareCode(body.share_code, {
            name: body.name || sessionUser?.name,
            email: body.email || sessionUser?.email,
            userId: sessionUser?.id || null,
          });
          if (!joined) return sendJson(res, 404, { error: 'קוד שיתוף לא נמצא' });
          broadcast({ type: 'member.joined', listId: joined.list.id, actor: joined.user.name, message: `${joined.user.name} הצטרף לרשימה ${joined.list.name}` });
          return sendJson(res, 200, joined);
        }

        // List-specific routes
        const listMatch = pathname.match(/^\/api\/v1\/lists\/([^/]+)(?:\/(.*))?$/);
        if (listMatch) {
          const listId = decodeURIComponent(listMatch[1]);
          const sub = listMatch[2] || '';
          if (scopedUserId && !repo.isListMember(listId, scopedUserId)) {
            return sendJson(res, 403, { error: 'אין הרשאה לגשת לרשימה זו' });
          }

          if (!sub && method === 'GET') {
            const list = repo.getListById(listId);
            if (!list) return sendJson(res, 404, { error: 'הרשימה לא נמצאה' });
            return sendJson(res, 200, { list });
          }
          if (!sub && method === 'PATCH') {
            const body = await readBody(req);
            const list = repo.updateList(listId, body);
            if (!list) return sendJson(res, 404, { error: 'הרשימה לא נמצאה' });
            broadcast({ type: 'list.updated', listId: list.id, actor: actor.name });
            return sendJson(res, 200, { list });
          }
          if (!sub && method === 'DELETE') {
            const ok = repo.deleteList(listId);
            if (!ok) return sendJson(res, 404, { error: 'הרשימה לא נמצאה' });
            broadcast({ type: 'list.deleted', listId, actor: actor.name });
            return sendJson(res, 200, { deleted: true });
          }

          // Add single or batch items
          if (sub === 'items' && method === 'POST') {
            const body = await readBody(req);
            const results = [];
            if (Array.isArray(body.items)) {
              for (const entry of body.items) {
                results.push(repo.addItem(listId, entry, actor));
              }
            } else if (body.text) {
              const parsed = parseMultilineText(body.text);
              for (const p of parsed) {
                results.push(repo.addItem(listId, p, actor));
              }
            } else if (body.name) {
              results.push(repo.addItem(listId, body, actor));
            } else {
              return sendJson(res, 400, { error: 'נדרש name, text או items' });
            }
            if (apiToken) {
              repo.logAgentCall({
                token_id: apiToken.id,
                agent_name: apiToken.name,
                transport: 'rest',
                tool_name: 'POST /lists/:id/items',
                args: { count: results.length },
                result_summary: `Added ${results.length} items`,
                ok: true,
              });
            }
            broadcast({
              type: 'items.added',
              listId,
              actor: actor.name,
              actorType: actor.type,
              message: results.length === 1 ? `${actor.name} הוסיף: ${results[0].item.name}` : `${actor.name} הוסיף ${results.length} פריטים`,
            });
            void dispatchWebhooks('item.added', { list_id: listId, items: results.map((r) => r.item), actor: actor.name });
            return sendJson(res, 201, { items: results.map((r) => r.item), results });
          }

          if (sub === 'items/reorder' && method === 'PUT') {
            const body = await readBody(req);
            repo.reorderItems(listId, body.ordered_ids || []);
            broadcast({ type: 'items.reordered', listId, actor: actor.name });
            return sendJson(res, 200, { ok: true });
          }

          if (sub === 'items/bulk' && method === 'POST') {
            const body = await readBody(req);
            const resBulk = repo.bulkAction(listId, body.item_ids || [], body.action, body.payload || {}, actor);
            broadcast({ type: 'items.bulk', listId, actor: actor.name });
            return sendJson(res, 200, resBulk);
          }

          if (sub === 'cart/clear' && method === 'POST') {
            const cleared = repo.clearCart(listId, actor);
            broadcast({ type: 'cart.cleared', listId, actor: actor.name, message: `${actor.name} רוקן ${cleared.removed_count} פריטים מהעגלה` });
            void dispatchWebhooks('cart.cleared', { list_id: listId, removed_count: cleared.removed_count, actor: actor.name });
            return sendJson(res, 200, cleared);
          }

          if (sub === 'cart/return' && method === 'POST') {
            const restored = repo.returnCartToList(listId, actor);
            broadcast({ type: 'cart.returned', listId, actor: actor.name, message: `${actor.name} החזיר ${restored.restored_count} פריטים לרשימה` });
            return sendJson(res, 200, restored);
          }

          if (sub === 'compare-prices' && method === 'GET') {
            const list = repo.getListById(listId);
            if (!list) return sendJson(res, 404, { error: 'הרשימה לא נמצאה' });
            return sendJson(res, 200, { list_id: list.id, list_name: list.name, ...compareBasketPrices(list.items) });
          }

          if (sub === 'apply-chain-prices' && method === 'POST') {
            const body = await readBody(req);
            const list = repo.getListById(listId);
            if (!list) return sendJson(res, 404, { error: 'הרשימה לא נמצאה' });
            const cmp = compareBasketPrices(list.items);
            const chain = cmp.chains.find((c) => c.chain_id === body.chain_id) || cmp.chains[0];
            if (chain) {
              for (const li of chain.items) {
                repo.updateItem(li.item_id, { price: li.unit_price }, actor);
              }
            }
            broadcast({ type: 'prices.applied', listId, actor: actor.name, message: `עודכנו מחירי ${chain?.short || 'הרשת'}` });
            return sendJson(res, 200, { applied_chain: chain?.short, list: repo.getListById(listId) });
          }

          if (sub === 'activity' && method === 'GET') {
            return sendJson(res, 200, { activity: repo.getActivity(listId, 50) });
          }

          const memberDel = sub.match(/^members\/([^/]+)$/);
          if (memberDel && method === 'DELETE') {
            const ok = repo.removeListMember(listId, memberDel[1]);
            if (!ok) return sendJson(res, 400, { error: 'לא ניתן להסיר את בעל הרשימה' });
            broadcast({ type: 'member.removed', listId, actor: actor.name });
            return sendJson(res, 200, { removed: true });
          }
        }

        // Item update / delete
        const itemMatch = pathname.match(/^\/api\/v1\/items\/([^/]+)$/);
        if (itemMatch) {
          const itemId = decodeURIComponent(itemMatch[1]);
          if (method === 'PATCH') {
            const body = await readBody(req);
            const updated = repo.updateItem(itemId, body, actor);
            if (!updated) return sendJson(res, 404, { error: 'הפריט לא נמצא' });
            const msg = body.checked !== undefined
              ? `${actor.name} ${body.checked ? 'סימן בעגלה' : 'החזיר לרשימה'}: ${updated.name}`
              : `${actor.name} עדכן: ${updated.name}`;
            broadcast({ type: 'item.updated', listId: updated.list_id, itemId: updated.id, actor: actor.name, actorType: actor.type, message: msg });
            if (body.checked !== undefined) {
              void dispatchWebhooks('item.checked', { list_id: updated.list_id, item: updated, actor: actor.name });
            }
            return sendJson(res, 200, { item: updated });
          }
          if (method === 'DELETE') {
            const deleted = repo.deleteItem(itemId, actor);
            if (!deleted) return sendJson(res, 404, { error: 'הפריט לא נמצא' });
            broadcast({ type: 'item.deleted', listId: deleted.list_id, itemId: deleted.id, actor: actor.name, message: `${actor.name} מחק: ${deleted.name}` });
            return sendJson(res, 200, { deleted: true, item: deleted });
          }
        }

        // Activity Revert (Undo!)
        const revertMatch = pathname.match(/^\/api\/v1\/activity\/([^/]+)\/revert$/);
        if (revertMatch && method === 'POST') {
          const resRev = repo.revertActivity(revertMatch[1], actor);
          if (!resRev) return sendJson(res, 400, { error: 'לא ניתן לשחזר פעולה זו' });
          broadcast({ type: 'activity.reverted', listId: resRev.list_id, actor: actor.name, message: `${actor.name} ביטל שינוי` });
          return sendJson(res, 200, resRev);
        }

        // Receipts
        if (method === 'GET' && pathname === '/api/v1/receipts') {
          return sendJson(res, 200, { receipts: repo.getReceipts(scopedUserId) });
        }
        if (method === 'POST' && pathname === '/api/v1/receipts') {
          const body = await readBody(req);
          if (!body.store_name) return sendJson(res, 400, { error: 'שם החנות נדרש' });
          const receipt = repo.createReceipt({ ...body, user_id: scopedUserId || 'usr_owner' });
          broadcast({ type: 'receipt.saved', actor: actor.name, message: `נשמרה קבלה מ-${receipt.store_name}` });
          void dispatchWebhooks('receipt.saved', { receipt, actor: actor.name });
          return sendJson(res, 201, { receipt });
        }
        const recDel = pathname.match(/^\/api\/v1\/receipts\/([^/]+)$/);
        if (recDel && method === 'DELETE') {
          repo.deleteReceipt(recDel[1]);
          broadcast({ type: 'receipt.deleted', actor: actor.name });
          return sendJson(res, 200, { deleted: true });
        }

        // ---------- AI Agents Hub APIs ----------
        if (method === 'GET' && pathname === '/api/v1/agents/overview') {
          const publicOrigin = process.env.ADDIT_PUBLIC_URL || origin;
          return sendJson(res, 200, {
            mcp_http_url: `${publicOrigin}/mcp`,
            mcp_stdio_command: `node ${path.resolve(__dirname, 'mcp-stdio.mjs')}`,
            openapi_url: `${publicOrigin}/openapi.json`,
            oauth_discovery_url: `${publicOrigin}/.well-known/oauth-authorization-server`,
            mcp_require_token: repo.getSetting('mcp_require_token', 'false') === 'true',
            oauth_pin_enabled: Boolean(repo.getSetting('oauth_pin', '')),
            tools: MCP_TOOLS.map(({ name, scope, description }) => ({ name, scope, description })),
            tokens: repo.listAgentTokens(scopedUserId),
            pending_pairings: repo.listPendingPairingCodes(),
            webhooks: repo.listWebhooks(),
            audit_log: repo.getAgentAuditLog(40, scopedUserId),
          });
        }

        if (method === 'PATCH' && pathname === '/api/v1/agents/settings') {
          const body = await readBody(req);
          if (body.mcp_require_token !== undefined) {
            repo.setSetting('mcp_require_token', body.mcp_require_token ? 'true' : 'false');
          }
          if (body.oauth_pin !== undefined) {
            repo.setSetting('oauth_pin', String(body.oauth_pin || '').trim());
          }
          return sendJson(res, 200, {
            mcp_require_token: repo.getSetting('mcp_require_token', 'false') === 'true',
            oauth_pin_enabled: Boolean(repo.getSetting('oauth_pin', '')),
          });
        }

        if (method === 'POST' && pathname === '/api/v1/agents/tokens') {
          const body = await readBody(req);
          if (!body.name) return sendJson(res, 400, { error: 'שם הסוכן נדרש' });
          const created = repo.createAgentToken({ ...body, user_id: scopedUserId || 'usr_owner' });
          broadcast({ type: 'agent.token.created', actor: actor.name });
          return sendJson(res, 201, { token_record: created });
        }

        const tokRevoke = pathname.match(/^\/api\/v1\/agents\/tokens\/([^/]+)$/);
        if (tokRevoke && method === 'DELETE') {
          repo.deleteAgentToken(tokRevoke[1]);
          broadcast({ type: 'agent.token.deleted', actor: actor.name });
          return sendJson(res, 200, { deleted: true });
        }

        // 8-Character Quick-Pair Device Approval Flow
        if (method === 'POST' && pathname === '/api/v1/agents/pair/request') {
          const body = await readBody(req);
          const pairing = repo.requestPairingCode(body);
          broadcast({ type: 'agent.pairing.requested', code: pairing.code });
          return sendJson(res, 201, pairing);
        }

        const pairStatus = pathname.match(/^\/api\/v1\/agents\/pair\/([^/]+)$/);
        if (pairStatus && method === 'GET') {
          const info = repo.getPairingCode(pairStatus[1]);
          if (!info) return sendJson(res, 404, { error: 'קוד אישור לא נמצא' });
          return sendJson(res, 200, info);
        }

        if (method === 'POST' && pathname === '/api/v1/agents/pair/approve') {
          const body = await readBody(req);
          const approved = repo.approvePairingCode(body.code, body.name);
          if (approved.error) return sendJson(res, 400, approved);
          broadcast({ type: 'agent.pairing.approved', message: `אושר חיבור לסוכן: ${approved.token.name}` });
          return sendJson(res, 200, approved);
        }

        if (method === 'POST' && pathname === '/api/v1/agents/pair/reject') {
          const body = await readBody(req);
          repo.rejectPairingCode(body.code);
          broadcast({ type: 'agent.pairing.rejected' });
          return sendJson(res, 200, { rejected: true });
        }

        // Webhooks
        if (method === 'POST' && pathname === '/api/v1/agents/webhooks') {
          const body = await readBody(req);
          if (!body.name || !body.url) return sendJson(res, 400, { error: 'נדרשים שם וכתובת URL' });
          const webhook = repo.createWebhook(body);
          return sendJson(res, 201, { webhook });
        }
        const whDel = pathname.match(/^\/api\/v1\/agents\/webhooks\/([^/]+)$/);
        if (whDel && method === 'DELETE') {
          repo.deleteWebhook(whDel[1]);
          return sendJson(res, 200, { deleted: true });
        }

        // Live MCP self-test button in UI
        if (method === 'POST' && pathname === '/api/v1/agents/test-mcp') {
          const pingRes = await mcp.handleJsonRpc({ jsonrpc: '2.0', id: 1, method: 'ping' }, { agentName: 'MCP Self-Test', transport: 'mcp-http' });
          const toolsRes = await mcp.handleJsonRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' }, { agentName: 'MCP Self-Test', transport: 'mcp-http' });
          return sendJson(res, 200, {
            ok: true,
            ping: pingRes.result,
            tool_count: toolsRes.result?.tools?.length || 0,
            protocol_version: '2025-03-26',
          });
        }

        // Built-in AI Assistant Chat endpoint
        if (method === 'POST' && pathname === '/api/v1/ai/chat') {
          const body = await readBody(req);
          const reply = await handleBuiltinAgentChat({
            message: body.message,
            activeListId: body.active_list_id,
            llmConfig: body.llm_config,
            executeTool: mcp.executeTool,
            repo,
          });
          return sendJson(res, 200, reply);
        }

        return sendJson(res, 404, { error: `Unknown API endpoint: ${method} ${pathname}` });
      }

      // ---------- Static Frontend Hosting (dist/) ----------
      if (fs.existsSync(DIST_DIR)) {
        const cleanPath = pathname === '/' ? '/index.html' : pathname;
        const candidate = path.resolve(DIST_DIR, '.' + cleanPath);
        if (candidate.startsWith(DIST_DIR) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          const ext = path.extname(candidate);
          res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
          return fs.createReadStream(candidate).pipe(res);
        }
        // SPA fallback for client routes like /join/:code or /connect
        const indexFile = path.join(DIST_DIR, 'index.html');
        if (fs.existsSync(indexFile)) {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          return fs.createReadStream(indexFile).pipe(res);
        }
      }

      return sendJson(res, 200, {
        service: 'AddIt Pro API & MCP Server',
        hint: 'Run "npm run build" or "npm run dev" to serve the web UI.',
        mcp_endpoint: '/mcp',
        openapi: '/openapi.json',
      });
    } catch (err) {
      return sendJson(res, 500, { error: err.message || 'Internal Server Error' });
    }
  });

  return { server, repo, db, mcp, broadcast };
}

// Direct CLI execution
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { server } = createAddItServer();
  server.listen(PORT, HOST, () => {
    console.log(`[AddIt Pro] Server ready at http://localhost:${PORT}`);
    console.log(`[AddIt Pro] Streamable HTTP MCP: http://localhost:${PORT}/mcp`);
    console.log(`[AddIt Pro] OpenAPI 3.1 Spec:    http://localhost:${PORT}/openapi.json`);
  });
}
