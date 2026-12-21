// AddIt Pro — Cloudflare Workers + D1 Edge Server
// Zero cold-start cloud deployment serving:
// 1. Static React SPA Assets (dist/ via env.ASSETS)
// 2. Email Auth + Multi-User Isolated REST API (/api/v1/*)
// 3. Standards-Compliant OAuth 2.1 + PKCE + RFC 9728/8414/7591 Discovery & DCR
// 4. Remote Streamable HTTP MCP Server (/mcp) for Meta Muse, Claude, ChatGPT, Cursor, VS Code
// 5. Signed Outgoing Webhooks + OpenAPI 3.1 (/openapi.json)

import { CATALOG, UNITS, searchCatalog, findCatalogMatch } from '../server/catalog.mjs';
import { compareBasketPrices, CHAINS } from '../server/prices.mjs';
import { BUILTIN_RECIPES, parseMultilineText } from '../server/parser.mjs';
import { buildOpenApiSpec } from '../server/openapi.mjs';
import { createD1Repo } from './db-d1.mjs';
import { createD1OAuthHandler } from './oauth-d1.mjs';
import { createD1McpHandler, MCP_TOOLS } from './mcp-d1.mjs';
import { handleD1BuiltinAgentChat } from './builtin-agent-d1.mjs';
import { hmacSha256Hex } from './crypto-web.mjs';
import { verifyFirebaseIdToken, DEFAULT_FIREBASE_PROJECT_ID } from './google-auth.mjs';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, X-Actor-Name, X-Session-Token',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id, WWW-Authenticate',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
};

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

function makeSessionCookie(token, isHttps) {
  return `addit_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 86400}${isHttps ? '; Secure' : ''}`;
}

function parseCookies(cookieHeader = '') {
  const out = {};
  for (const part of String(cookieHeader || '').split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      try {
        out[k] = decodeURIComponent(v);
      } catch {
        out[k] = v;
      }
    }
  }
  return out;
}

async function readJsonBody(request) {
  const text = await request.text();
  if (!text.trim()) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('Invalid JSON body');
  }
}

export async function handleWorkerRequest(request, env, ctx) {
  const url = new URL(request.url);
  const origin = env.ADDIT_PUBLIC_URL ? String(env.ADDIT_PUBLIC_URL).replace(/\/$/, '') : url.origin;
  const pathname = url.pathname;
  const method = request.method.toUpperCase();

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  // First-party Firebase Auth reverse proxy (/__/auth/* and /__/firebase/*)
  // Prevents iOS Safari ITP & ASWebAuthenticationSession third-party cookie blocks!
  if (pathname.startsWith('/__/auth/') || pathname.startsWith('/__/firebase/')) {
    const firebaseProjectId = env.FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_PROJECT_ID;
    const upstreamUrl = `https://${firebaseProjectId}.firebaseapp.com${pathname}${url.search}`;
    const fwdHeaders = new Headers(request.headers);
    fwdHeaders.set('host', `${firebaseProjectId}.firebaseapp.com`);
    fwdHeaders.delete('cf-connecting-ip');
    fwdHeaders.delete('cf-ray');
    fwdHeaders.delete('cf-visitor');
    const upstreamRes = await fetch(upstreamUrl, {
      method,
      headers: fwdHeaders,
      body: method === 'GET' || method === 'HEAD' ? undefined : request.body,
      redirect: 'manual',
    });
    const resHeaders = new Headers(upstreamRes.headers);
    resHeaders.delete('x-frame-options');
    return new Response(upstreamRes.body, {
      status: upstreamRes.status,
      statusText: upstreamRes.statusText,
      headers: resHeaders,
    });
  }

  const repo = createD1Repo(env.DB);
  const verifyGoogleToken = env.VERIFY_GOOGLE_TOKEN || verifyFirebaseIdToken;
  const firebaseProjectId = env.FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_PROJECT_ID;
  const oauth = createD1OAuthHandler(env.DB, repo, { verifyGoogleToken, firebaseProjectId });

  async function dispatchWebhooks(eventName, payload, userId) {
    try {
      const hooks = (await repo.listWebhooks(userId)).filter((w) => w.active && w.events.includes(eventName));
      for (const hook of hooks) {
        const body = JSON.stringify({ event: eventName, timestamp: new Date().toISOString(), data: payload });
        const sig = await hmacSha256Hex(hook.secret, body);
        try {
          const res = await fetch(hook.url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-AddIt-Event': eventName,
              'X-AddIt-Signature': `sha256=${sig}`,
            },
            body,
          });
          await repo.updateWebhookStatus(hook.id, res.status);
        } catch {
          await repo.updateWebhookStatus(hook.id, 0);
        }
      }
    } catch {}
  }

  const scheduleWebhook = (eventName, payload, userId) => {
    const p = dispatchWebhooks(eventName, payload, userId);
    if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(p);
  };

  const mcp = createD1McpHandler(repo, { onWebhook: scheduleWebhook });

  async function extractRequestUser() {
    const xSess = request.headers.get('x-session-token');
    if (xSess) {
      const u = await repo.getSessionUser(xSess);
      if (u) return u;
    }
    const authHdr = request.headers.get('authorization') || '';
    if (authHdr.includes('addit_sess_')) {
      const u = await repo.getSessionUser(authHdr);
      if (u) return u;
    }
    const cookies = parseCookies(request.headers.get('cookie') || '');
    if (cookies.addit_session) {
      const u = await repo.getSessionUser(cookies.addit_session);
      if (u) return u;
    }
    return null;
  }

  async function authenticateAgent() {
    const authHdr = request.headers.get('authorization') || '';
    if (authHdr) {
      const tokenInfo = await repo.verifyAgentToken(authHdr);
      if (!tokenInfo) return { error: 'Invalid or revoked access token', status: 401 };
      return { tokenInfo };
    }
    const isRemoteHttps = origin.startsWith('https://');
    const requireToken = (await repo.getSetting('mcp_require_token', 'false')) === 'true';
    if (isRemoteHttps || requireToken) {
      return { error: 'OAuth authentication required', status: 401 };
    }
    return { tokenInfo: null };
  }

  try {
    // ---------- OAuth 2.1 Discovery & Endpoints ----------
    if (method === 'GET' && (pathname === '/.well-known/oauth-protected-resource' || pathname === '/.well-known/oauth-protected-resource/mcp')) {
      return jsonResponse(oauth.getProtectedResourceMetadata(origin));
    }

    if (method === 'GET' && (pathname === '/.well-known/oauth-authorization-server' || pathname === '/.well-known/openid-configuration')) {
      return jsonResponse(oauth.getAuthorizationServerMetadata(origin));
    }

    if (method === 'POST' && pathname === '/oauth/register') {
      const body = await readJsonBody(request);
      const client = await oauth.registerClient(body);
      return jsonResponse(client, 201);
    }

    if (pathname === '/oauth/authorize') {
      const signedInUser = await extractRequestUser();
      if (method === 'GET') {
        const out = await oauth.handleAuthorizeGet(url, origin, signedInUser);
        return new Response(out.body, { status: out.status, headers: { 'Content-Type': out.contentType } });
      }
      if (method === 'POST') {
        const raw = await request.text();
        const out = await oauth.handleAuthorizePost(raw, request.headers.get('content-type') || '', origin, signedInUser);
        if (out.status === 302) {
          const headers = new Headers({ Location: out.location });
          if (out.sessionCookieToken) headers.set('Set-Cookie', makeSessionCookie(out.sessionCookieToken, origin.startsWith('https://')));
          return new Response(null, { status: 302, headers });
        }
        return new Response(out.body, { status: out.status, headers: { 'Content-Type': out.contentType } });
      }
    }

    if (method === 'POST' && pathname === '/oauth/token') {
      const raw = await request.text();
      const out = await oauth.handleTokenPost(raw, request.headers.get('content-type') || '', request.headers.get('authorization') || '');
      return jsonResponse(out.json, out.status, { 'Cache-Control': 'no-store', Pragma: 'no-cache' });
    }

    if (method === 'POST' && pathname === '/oauth/revoke') {
      const raw = await request.text();
      const out = await oauth.handleRevokePost(raw, request.headers.get('content-type') || '');
      return jsonResponse(out.json, out.status);
    }

    // ---------- Health & OpenAPI ----------
    if (method === 'GET' && pathname === '/health') {
      await repo.ensureSeeded();
      return jsonResponse({
        ok: true,
        service: 'addit-pro',
        runtime: 'cloudflare-workers-d1',
        mcp_tools: MCP_TOOLS.length,
        oauth: true,
      });
    }

    if (method === 'GET' && pathname === '/openapi.json') {
      return jsonResponse(buildOpenApiSpec(origin));
    }

    // ---------- Streamable HTTP MCP Server (/mcp) ----------
    if (pathname === '/mcp') {
      const wwwAuthHeader = `Bearer realm="AddIt Pro", resource_metadata="${origin}/.well-known/oauth-protected-resource"`;

      if (method === 'GET') {
        const authRes = await authenticateAgent();
        if (authRes.error) {
          return jsonResponse({ error: 'unauthorized', error_description: authRes.error }, 401, { 'WWW-Authenticate': wwwAuthHeader });
        }
        return jsonResponse({ error: 'method_not_allowed', message: 'Use POST /mcp with JSON-RPC 2.0.' }, 405, { Allow: 'POST, DELETE, OPTIONS' });
      }

      if (method === 'DELETE') {
        return jsonResponse({ ok: true, session_closed: true });
      }

      if (method === 'POST') {
        const authRes = await authenticateAgent();
        if (authRes.error) {
          return jsonResponse(
            { jsonrpc: '2.0', id: null, error: { code: -32001, message: authRes.error } },
            authRes.status,
            { 'WWW-Authenticate': wwwAuthHeader }
          );
        }
        const body = await readJsonBody(request);
        const sessionId = request.headers.get('mcp-session-id') || crypto.randomUUID();
        const mcpCtx = {
          tokenInfo: authRes.tokenInfo,
          userId: authRes.tokenInfo?.user_id || 'usr_demo',
          agentName: authRes.tokenInfo?.name || request.headers.get('x-actor-name') || 'External MCP Agent',
          transport: 'mcp-http',
        };

        if (Array.isArray(body)) {
          const responses = [];
          for (const msg of body) {
            const r = await mcp.handleJsonRpc(msg, mcpCtx);
            if (r) responses.push(r);
          }
          return jsonResponse(responses, 200, { 'Mcp-Session-Id': sessionId });
        }

        const response = await mcp.handleJsonRpc(body, mcpCtx);
        if (!response) {
          return new Response(null, { status: 202, headers: { ...CORS_HEADERS, 'Mcp-Session-Id': sessionId } });
        }
        return jsonResponse(response, 200, { 'Mcp-Session-Id': sessionId });
      }
    }

    // ---------- REST API (/api/v1/*) ----------
    if (pathname.startsWith('/api/v1/')) {
      if (method === 'POST' && pathname === '/api/v1/auth/register') {
        try {
          const body = await readJsonBody(request);
          const resAuth = await repo.register(body);
          return jsonResponse(resAuth, 201, {
            'Set-Cookie': makeSessionCookie(resAuth.session_token, origin.startsWith('https://')),
          });
        } catch (err) {
          return jsonResponse({ error: err.message }, 400);
        }
      }

      if (method === 'POST' && pathname === '/api/v1/auth/login') {
        try {
          const body = await readJsonBody(request);
          const resAuth = await repo.login(body);
          return jsonResponse(resAuth, 200, {
            'Set-Cookie': makeSessionCookie(resAuth.session_token, origin.startsWith('https://')),
          });
        } catch (err) {
          return jsonResponse({ error: err.message }, 401);
        }
      }

      if (method === 'POST' && pathname === '/api/v1/auth/google') {
        try {
          const body = await readJsonBody(request);
          const verified = await verifyGoogleToken(body.id_token, firebaseProjectId);
          const resAuth = await repo.loginWithGoogle(verified);
          return jsonResponse(resAuth, 200, {
            'Set-Cookie': makeSessionCookie(resAuth.session_token, origin.startsWith('https://')),
          });
        } catch (err) {
          return jsonResponse({ error: err.message || 'ההתחברות עם Google נכשלה' }, 401);
        }
      }

      if (method === 'GET' && pathname === '/api/v1/auth/me') {
        const user = await extractRequestUser();
        return jsonResponse({ user });
      }

      if (method === 'POST' && pathname === '/api/v1/auth/logout') {
        const tok = request.headers.get('x-session-token') || request.headers.get('authorization') || parseCookies(request.headers.get('cookie') || '').addit_session || '';
        await repo.logout(tok);
        return jsonResponse({ ok: true }, 200, { 'Set-Cookie': 'addit_session=; Path=/; Max-Age=0' });
      }

      if (method === 'PATCH' && pathname === '/api/v1/auth/profile') {
        const user = await extractRequestUser();
        if (!user) return jsonResponse({ error: 'יש להתחבר כדי לעדכן פרופיל' }, 401);
        try {
          const body = await readJsonBody(request);
          const updated = await repo.updateProfile(user.id, body);
          return jsonResponse({ user: updated });
        } catch (err) {
          return jsonResponse({ error: err.message }, 400);
        }
      }

      const sessionUser = await extractRequestUser();
      let decodedHeaderActor = '';
      try {
        decodedHeaderActor = decodeURIComponent(request.headers.get('x-actor-name') || '');
      } catch {}
      const actorName = sessionUser?.name || decodedHeaderActor || 'אחיה';

      const authHeader = request.headers.get('authorization') || '';
      let apiToken = null;
      if (authHeader && !authHeader.includes('addit_sess_')) {
        apiToken = await repo.verifyAgentToken(authHeader);
        if (!apiToken) return jsonResponse({ error: 'Invalid or revoked API key' }, 401);
      }

      const scopedUserId = sessionUser?.id || apiToken?.user_id || 'usr_demo';
      const actor = apiToken
        ? { name: apiToken.name, type: 'agent', agentName: apiToken.name }
        : { name: actorName, type: 'user', agentName: null };

      // Edge sync polling endpoint (lightweight version hash)
      if (method === 'GET' && pathname === '/api/v1/sync-version') {
        const version = await repo.getSyncVersion(scopedUserId);
        return jsonResponse({ version, timestamp: new Date().toISOString() }, 200, { 'Cache-Control': 'no-store' });
      }

      if (method === 'GET' && pathname === '/api/v1/bootstrap') {
        const [lists, categories, users, recentItems, mcpRequire] = await Promise.all([
          repo.getLists(scopedUserId),
          repo.getCategories(),
          repo.getUsers(scopedUserId),
          repo.getRecentFrequentItems(scopedUserId, 12),
          repo.getSetting('mcp_require_token', 'false'),
        ]);
        return jsonResponse({
          current_user: sessionUser,
          lists,
          categories,
          units: UNITS,
          chains: CHAINS,
          users,
          recent_items: recentItems,
          recipes: BUILTIN_RECIPES.map((r) => ({ id: r.id, title_he: r.title_he, count: r.items.length, names: r.names })),
          online_clients: 1,
          mcp_require_token: mcpRequire === 'true',
        });
      }

      if (method === 'GET' && pathname === '/api/v1/catalog') {
        const q = url.searchParams.get('q') || '';
        const limit = Number(url.searchParams.get('limit') || 10);
        return jsonResponse({ items: searchCatalog(q, limit), total_catalog: CATALOG.length });
      }

      if (method === 'GET' && pathname.startsWith('/api/v1/barcode/')) {
        const code = decodeURIComponent(pathname.slice('/api/v1/barcode/'.length));
        const match = findCatalogMatch(code);
        if (!match) return jsonResponse({ error: 'ברקוד לא נמצא במאגר' }, 404);
        return jsonResponse({ item: match });
      }

      if (method === 'GET' && pathname === '/api/v1/search') {
        const q = url.searchParams.get('q') || '';
        return jsonResponse({
          list_items: await repo.searchAllItems(q, scopedUserId),
          catalog: searchCatalog(q, 8),
        });
      }

      // Categories
      if (method === 'GET' && pathname === '/api/v1/categories') {
        return jsonResponse({ categories: await repo.getCategories() });
      }
      if (method === 'POST' && pathname === '/api/v1/categories') {
        const body = await readJsonBody(request);
        if (!body.name_he) return jsonResponse({ error: 'name_he is required' }, 400);
        return jsonResponse({ category: await repo.createCategory(body) }, 201);
      }
      if (method === 'PUT' && pathname === '/api/v1/categories/reorder') {
        const body = await readJsonBody(request);
        return jsonResponse({ categories: await repo.reorderCategories(body.ordered_ids || []) });
      }
      const catDelMatch = pathname.match(/^\/api\/v1\/categories\/([^/]+)$/);
      if (method === 'PATCH' && catDelMatch) {
        const body = await readJsonBody(request);
        const category = await repo.updateCategory(catDelMatch[1], body);
        if (!category) return jsonResponse({ error: 'קטגוריה לא נמצאה' }, 404);
        return jsonResponse({ category });
      }
      if (method === 'DELETE' && catDelMatch) {
        const ok = await repo.deleteCategory(catDelMatch[1]);
        if (!ok) return jsonResponse({ error: 'לא ניתן למחוק מחלקת מערכת' }, 400);
        return jsonResponse({ deleted: true });
      }

      // Lists
      if (method === 'GET' && pathname === '/api/v1/lists') {
        return jsonResponse({ lists: await repo.getLists(scopedUserId) });
      }
      if (method === 'POST' && pathname === '/api/v1/lists') {
        const body = await readJsonBody(request);
        if (!body.name) return jsonResponse({ error: 'שם הרשימה נדרש' }, 400);
        const list = await repo.createList({ ...body, ownerUserId: scopedUserId });
        scheduleWebhook('list.created', { list, actor: actor.name }, scopedUserId);
        return jsonResponse({ list }, 201);
      }

      if (method === 'POST' && pathname === '/api/v1/lists/join') {
        const body = await readJsonBody(request);
        const joined = await repo.joinListByShareCode(body.share_code, {
          name: body.name || sessionUser?.name,
          email: body.email || sessionUser?.email,
          userId: sessionUser?.id || null,
        });
        if (!joined) return jsonResponse({ error: 'קוד שיתוף לא נמצא' }, 404);
        return jsonResponse(joined);
      }

      // List-specific routes
      const listMatch = pathname.match(/^\/api\/v1\/lists\/([^/]+)(?:\/(.*))?$/);
      if (listMatch) {
        const listId = decodeURIComponent(listMatch[1]);
        const sub = listMatch[2] || '';
        if (!(await repo.isListMember(listId, scopedUserId))) {
          return jsonResponse({ error: 'אין הרשאה לגשת לרשימה זו' }, 403);
        }

        if (!sub && method === 'GET') {
          const list = await repo.getListById(listId);
          if (!list) return jsonResponse({ error: 'הרשימה לא נמצאה' }, 404);
          return jsonResponse({ list });
        }
        if (!sub && method === 'PATCH') {
          const body = await readJsonBody(request);
          const list = await repo.updateList(listId, body);
          if (!list) return jsonResponse({ error: 'הרשימה לא נמצאה' }, 404);
          return jsonResponse({ list });
        }
        if (!sub && method === 'DELETE') {
          const ok = await repo.deleteList(listId);
          if (!ok) return jsonResponse({ error: 'הרשימה לא נמצאה' }, 404);
          return jsonResponse({ deleted: true });
        }

        if (sub === 'items' && method === 'POST') {
          const body = await readJsonBody(request);
          const results = [];
          if (Array.isArray(body.items)) {
            for (const entry of body.items) results.push(await repo.addItem(listId, entry, actor));
          } else if (body.text) {
            for (const p of parseMultilineText(body.text)) results.push(await repo.addItem(listId, p, actor));
          } else if (body.name) {
            results.push(await repo.addItem(listId, body, actor));
          } else {
            return jsonResponse({ error: 'נדרש name, text או items' }, 400);
          }
          if (apiToken) {
            await repo.logAgentCall({
              token_id: apiToken.id,
              user_id: scopedUserId,
              agent_name: apiToken.name,
              transport: 'rest',
              tool_name: 'POST /lists/:id/items',
              args: { count: results.length },
              result_summary: `Added ${results.length} items`,
              ok: true,
            });
          }
          scheduleWebhook('item.added', { list_id: listId, items: results.map((r) => r.item), actor: actor.name }, scopedUserId);
          return jsonResponse({ items: results.map((r) => r.item), results }, 201);
        }

        if (sub === 'items/reorder' && method === 'PUT') {
          const body = await readJsonBody(request);
          await repo.reorderItems(listId, body.ordered_ids || []);
          return jsonResponse({ ok: true });
        }

        if (sub === 'items/bulk' && method === 'POST') {
          const body = await readJsonBody(request);
          return jsonResponse(await repo.bulkAction(listId, body.item_ids || [], body.action, body.payload || {}, actor));
        }

        if (sub === 'cart/clear' && method === 'POST') {
          const cleared = await repo.clearCart(listId, actor);
          scheduleWebhook('cart.cleared', { list_id: listId, removed_count: cleared.removed_count, actor: actor.name }, scopedUserId);
          return jsonResponse(cleared);
        }

        if (sub === 'cart/return' && method === 'POST') {
          return jsonResponse(await repo.returnCartToList(listId, actor));
        }

        if (sub === 'compare-prices' && method === 'GET') {
          const list = await repo.getListById(listId);
          if (!list) return jsonResponse({ error: 'הרשימה לא נמצאה' }, 404);
          return jsonResponse({ list_id: list.id, list_name: list.name, ...compareBasketPrices(list.items) });
        }

        if (sub === 'apply-chain-prices' && method === 'POST') {
          const body = await readJsonBody(request);
          const list = await repo.getListById(listId);
          if (!list) return jsonResponse({ error: 'הרשימה לא נמצאה' }, 404);
          const cmp = compareBasketPrices(list.items);
          const chain = cmp.chains.find((c) => c.chain_id === body.chain_id) || cmp.chains[0];
          if (chain) {
            for (const li of chain.items) {
              await repo.updateItem(li.item_id, { price: li.unit_price }, actor);
            }
          }
          return jsonResponse({ applied_chain: chain?.short, list: await repo.getListById(listId) });
        }

        if (sub === 'activity' && method === 'GET') {
          return jsonResponse({ activity: await repo.getActivity(listId, 50) });
        }

        const memberDel = sub.match(/^members\/([^/]+)$/);
        if (memberDel && method === 'DELETE') {
          const ok = await repo.removeListMember(listId, memberDel[1]);
          if (!ok) return jsonResponse({ error: 'לא ניתן להסיר את בעל הרשימה' }, 400);
          return jsonResponse({ removed: true });
        }
      }

      // Item update / delete (with membership check)
      const itemMatch = pathname.match(/^\/api\/v1\/items\/([^/]+)$/);
      if (itemMatch) {
        const itemId = decodeURIComponent(itemMatch[1]);
        const itemListId = await repo.getItemListId(itemId);
        if (!itemListId) return jsonResponse({ error: 'הפריט לא נמצא' }, 404);
        if (!(await repo.isListMember(itemListId, scopedUserId))) {
          return jsonResponse({ error: 'אין הרשאה לפריט זה' }, 403);
        }
        if (method === 'PATCH') {
          const body = await readJsonBody(request);
          const updated = await repo.updateItem(itemId, body, actor);
          if (body.checked !== undefined) {
            scheduleWebhook('item.checked', { list_id: updated.list_id, item: updated, actor: actor.name }, scopedUserId);
          }
          return jsonResponse({ item: updated });
        }
        if (method === 'DELETE') {
          const deleted = await repo.deleteItem(itemId, actor);
          return jsonResponse({ deleted: true, item: deleted });
        }
      }

      // Activity Revert
      const revertMatch = pathname.match(/^\/api\/v1\/activity\/([^/]+)\/revert$/);
      if (revertMatch && method === 'POST') {
        const actListId = await repo.getActivityListId(revertMatch[1]);
        if (!actListId || !(await repo.isListMember(actListId, scopedUserId))) {
          return jsonResponse({ error: 'אין הרשאה לפעולה זו' }, 403);
        }
        const resRev = await repo.revertActivity(revertMatch[1], actor);
        if (!resRev) return jsonResponse({ error: 'לא ניתן לשחזר פעולה זו' }, 400);
        return jsonResponse(resRev);
      }

      // Receipts
      if (method === 'GET' && pathname === '/api/v1/receipts') {
        return jsonResponse({ receipts: await repo.getReceipts(scopedUserId) });
      }
      if (method === 'POST' && pathname === '/api/v1/receipts') {
        const body = await readJsonBody(request);
        if (!body.store_name) return jsonResponse({ error: 'שם החנות נדרש' }, 400);
        const receipt = await repo.createReceipt({ ...body, user_id: scopedUserId });
        scheduleWebhook('receipt.saved', { receipt, actor: actor.name }, scopedUserId);
        return jsonResponse({ receipt }, 201);
      }
      const recDel = pathname.match(/^\/api\/v1\/receipts\/([^/]+)$/);
      if (recDel && method === 'DELETE') {
        await repo.deleteReceipt(recDel[1], scopedUserId);
        return jsonResponse({ deleted: true });
      }

      // ---------- AI Agents Hub APIs ----------
      if (method === 'GET' && pathname === '/api/v1/agents/overview') {
        const [mcpRequire, oauthPin, tokens, pendingPairings, webhooks, auditLog] = await Promise.all([
          repo.getSetting('mcp_require_token', 'false'),
          repo.getSetting('oauth_pin', ''),
          repo.listAgentTokens(scopedUserId),
          repo.listPendingPairingCodes(),
          repo.listWebhooks(scopedUserId),
          repo.getAgentAuditLog(40, scopedUserId),
        ]);
        return jsonResponse({
          mcp_http_url: `${origin}/mcp`,
          mcp_stdio_command: 'npx -y mcp-remote ' + `${origin}/mcp`,
          openapi_url: `${origin}/openapi.json`,
          oauth_discovery_url: `${origin}/.well-known/oauth-authorization-server`,
          mcp_require_token: mcpRequire === 'true',
          oauth_pin_enabled: Boolean(oauthPin),
          tools: MCP_TOOLS.map(({ name, scope, description }) => ({ name, scope, description })),
          tokens,
          pending_pairings: pendingPairings,
          webhooks,
          audit_log: auditLog,
        });
      }

      if (method === 'PATCH' && pathname === '/api/v1/agents/settings') {
        const body = await readJsonBody(request);
        if (body.mcp_require_token !== undefined) {
          await repo.setSetting('mcp_require_token', body.mcp_require_token ? 'true' : 'false');
        }
        if (body.oauth_pin !== undefined) {
          await repo.setSetting('oauth_pin', String(body.oauth_pin || '').trim());
        }
        return jsonResponse({
          mcp_require_token: (await repo.getSetting('mcp_require_token', 'false')) === 'true',
          oauth_pin_enabled: Boolean(await repo.getSetting('oauth_pin', '')),
        });
      }

      if (method === 'POST' && pathname === '/api/v1/agents/tokens') {
        const body = await readJsonBody(request);
        if (!body.name) return jsonResponse({ error: 'שם הסוכן נדרש' }, 400);
        const created = await repo.createAgentToken({ ...body, user_id: scopedUserId });
        return jsonResponse({ token_record: created }, 201);
      }

      const tokRevoke = pathname.match(/^\/api\/v1\/agents\/tokens\/([^/]+)$/);
      if (tokRevoke && method === 'DELETE') {
        await repo.deleteAgentToken(tokRevoke[1], scopedUserId);
        return jsonResponse({ deleted: true });
      }

      if (method === 'POST' && pathname === '/api/v1/agents/pair/request') {
        const body = await readJsonBody(request);
        return jsonResponse(await repo.requestPairingCode(body), 201);
      }

      const pairStatus = pathname.match(/^\/api\/v1\/agents\/pair\/([^/]+)$/);
      if (pairStatus && method === 'GET') {
        const info = await repo.getPairingCode(pairStatus[1]);
        if (!info) return jsonResponse({ error: 'קוד אישור לא נמצא' }, 404);
        return jsonResponse(info);
      }

      if (method === 'POST' && pathname === '/api/v1/agents/pair/approve') {
        const body = await readJsonBody(request);
        const approved = await repo.approvePairingCode(body.code, body.name, scopedUserId);
        if (approved.error) return jsonResponse(approved, 400);
        return jsonResponse(approved);
      }

      if (method === 'POST' && pathname === '/api/v1/agents/pair/reject') {
        const body = await readJsonBody(request);
        await repo.rejectPairingCode(body.code);
        return jsonResponse({ rejected: true });
      }

      if (method === 'POST' && pathname === '/api/v1/agents/webhooks') {
        const body = await readJsonBody(request);
        if (!body.name || !body.url) return jsonResponse({ error: 'נדרשים שם וכתובת URL' }, 400);
        const webhook = await repo.createWebhook({ ...body, user_id: scopedUserId });
        return jsonResponse({ webhook }, 201);
      }
      const whDel = pathname.match(/^\/api\/v1\/agents\/webhooks\/([^/]+)$/);
      if (whDel && method === 'DELETE') {
        await repo.deleteWebhook(whDel[1], scopedUserId);
        return jsonResponse({ deleted: true });
      }

      if (method === 'POST' && pathname === '/api/v1/agents/test-mcp') {
        const testCtx = { agentName: 'MCP Self-Test', transport: 'mcp-http', userId: scopedUserId };
        const pingRes = await mcp.handleJsonRpc({ jsonrpc: '2.0', id: 1, method: 'ping' }, testCtx);
        const toolsRes = await mcp.handleJsonRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' }, testCtx);
        return jsonResponse({
          ok: true,
          ping: pingRes.result,
          tool_count: toolsRes.result?.tools?.length || 0,
          protocol_version: '2025-03-26',
        });
      }

      if (method === 'POST' && pathname === '/api/v1/ai/chat') {
        const body = await readJsonBody(request);
        const reply = await handleD1BuiltinAgentChat({
          message: body.message,
          activeListId: body.active_list_id,
          userId: scopedUserId,
          llmConfig: body.llm_config,
          executeTool: mcp.executeTool,
          repo,
        });
        return jsonResponse(reply);
      }

      return jsonResponse({ error: `Unknown API endpoint: ${method} ${pathname}` }, 404);
    }

    // ---------- Static Frontend Assets (dist/ via Cloudflare Workers Assets) ----------
    if (env.ASSETS && typeof env.ASSETS.fetch === 'function') {
      return env.ASSETS.fetch(request);
    }

    return jsonResponse({
      service: 'AddIt Pro Cloud API & MCP Server',
      mcp_endpoint: `${origin}/mcp`,
      openapi: `${origin}/openapi.json`,
      oauth_discovery: `${origin}/.well-known/oauth-authorization-server`,
    });
  } catch (err) {
    return jsonResponse({ error: err?.message || 'Internal Server Error' }, 500);
  }
}

export default {
  async fetch(request, env, ctx) {
    return handleWorkerRequest(request, env, ctx);
  },
};
