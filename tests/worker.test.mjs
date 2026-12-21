import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { handleWorkerRequest } from '../worker/index.mjs';
import { sha256Base64Url } from '../worker/crypto-web.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA_SQL = fs.readFileSync(path.resolve(__dirname, '..', 'worker', 'schema.sql'), 'utf8');

// Faithful Cloudflare D1 adapter backed by Node 22 in-memory SQLite
function createMockD1() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec(SCHEMA_SQL);

  function makeStatement(sql, params = []) {
    return {
      sql,
      params,
      bind(...args) {
        return makeStatement(sql, args);
      },
      async first() {
        const row = sqlite.prepare(sql).get(...params);
        return row ?? null;
      },
      async all() {
        const results = sqlite.prepare(sql).all(...params);
        return { results, success: true };
      },
      async run() {
        const info = sqlite.prepare(sql).run(...params);
        return { success: true, meta: { changes: Number(info.changes || 0) } };
      },
    };
  }

  return {
    prepare(sql) {
      return makeStatement(sql);
    },
    async batch(stmts) {
      const out = [];
      for (const s of stmts) out.push(await s.run());
      return out;
    },
  };
}

describe('Cloudflare Worker + D1 Full Multi-User & OAuth 2.1 MCP Suite', () => {
  let env;
  const ORIGIN = 'https://addit-pro.example.workers.dev';

  async function req(pathname, init = {}) {
    const request = new Request(`${ORIGIN}${pathname}`, init);
    return handleWorkerRequest(request, env, { waitUntil() {} });
  }

  before(() => {
    env = {
      DB: createMockD1(),
      ASSETS: {
        async fetch() {
          return new Response('<html>AddIt SPA</html>', { status: 200, headers: { 'Content-Type': 'text/html' } });
        },
      },
    };
  });

  it('serves /health, OAuth discovery RFC 9728/8414, OpenAPI, and 401 WWW-Authenticate on unauthenticated /mcp', async () => {
    const health = await req('/health');
    assert.equal(health.status, 200);
    const hJson = await health.json();
    assert.equal(hJson.ok, true);
    assert.equal(hJson.runtime, 'cloudflare-workers-d1');

    const prm = await req('/.well-known/oauth-protected-resource');
    assert.equal(prm.status, 200);
    const prmJson = await prm.json();
    assert.equal(prmJson.resource, `${ORIGIN}/mcp`);
    assert.deepEqual(prmJson.authorization_servers, [ORIGIN]);

    const asMeta = await req('/.well-known/oauth-authorization-server');
    assert.equal(asMeta.status, 200);
    const asJson = await asMeta.json();
    assert.equal(asJson.registration_endpoint, `${ORIGIN}/oauth/register`);

    const unauthMcp = await req('/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }),
    });
    assert.equal(unauthMcp.status, 401);
    const wwwAuth = unauthMcp.headers.get('www-authenticate') || '';
    assert.match(wwwAuth, /resource_metadata="https:\/\/addit-pro\.example\.workers\.dev\/\.well-known\/oauth-protected-resource"/);
  });

  it('registers two independent users with email/password, isolates their lists, and binds personal Meta Muse via OAuth 2.1 + PKCE', async () => {
    // 1. Register User A (Noa) and User B (Omer)
    const regA = await req('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'noa@example.com', password: 'password123', name: 'נועה' }),
    });
    assert.equal(regA.status, 201);
    const userA = await regA.json();
    assert.ok(userA.session_token.startsWith('addit_sess_'));

    const regB = await req('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'omer@example.com', password: 'password456', name: 'עומר' }),
    });
    assert.equal(regB.status, 201);
    const userB = await regB.json();

    // User A creates a private list
    const createListA = await req('/api/v1/lists', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Session-Token': userA.session_token },
      body: JSON.stringify({ name: 'רשימה סודית של נועה', type: 'shopping' }),
    });
    assert.equal(createListA.status, 201);
    const { list: listA } = await createListA.json();

    // User B MUST get 403 trying to read User A's list
    const forbidden = await req(`/api/v1/lists/${listA.id}`, {
      headers: { 'X-Session-Token': userB.session_token },
    });
    assert.equal(forbidden.status, 403);

    // 2. Dynamic Client Registration for Meta Muse
    const dcr = await req('/oauth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_name: 'Muse (Meta AI)',
        redirect_uris: ['https://muse.meta.ai/oauth/callback'],
        token_endpoint_auth_method: 'none',
      }),
    });
    assert.equal(dcr.status, 201);
    const { client_id } = await dcr.json();

    // 3. Reject blank OAuth authorize without credentials
    const blankAuth = await req('/oauth/authorize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id,
        client_name: 'Muse (Meta AI)',
        redirect_uri: 'https://muse.meta.ai/oauth/callback',
        decision: 'approve',
      }).toString(),
    });
    assert.equal(blankAuth.status, 200);
    const blankHtml = await blankAuth.text();
    assert.match(blankHtml, /יש להתחבר עם Google/);

    // 4. User A approves Muse with PKCE S256 using email + password
    const verifier = 'muse_pkce_verifier_secret_value_1234567890';
    const challenge = await sha256Base64Url(verifier);
    const authRes = await req('/oauth/authorize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id,
        client_name: 'Muse (Meta AI)',
        redirect_uri: 'https://muse.meta.ai/oauth/callback',
        state: 'st_999',
        scope: 'read write',
        code_challenge: challenge,
        code_challenge_method: 'S256',
        decision: 'approve',
        email: 'noa@example.com',
        password: 'password123',
      }).toString(),
    });
    assert.equal(authRes.status, 302);
    const redirectLoc = new URL(authRes.headers.get('location'));
    assert.equal(redirectLoc.searchParams.get('state'), 'st_999');
    const authCode = redirectLoc.searchParams.get('code');
    assert.ok(authCode.startsWith('addit_code_'));

    // 5. Exchange code for Bearer token with PKCE verification
    const tokRes = await req('/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: authCode,
        redirect_uri: 'https://muse.meta.ai/oauth/callback',
        code_verifier: verifier,
      }).toString(),
    });
    assert.equal(tokRes.status, 200);
    const tokJson = await tokRes.json();
    assert.ok(tokJson.access_token.startsWith('addit_sk_'));
    assert.ok(tokJson.refresh_token.startsWith('addit_rt_'));

    // 6. User A's Muse calls MCP tools/call -> add_items & list_lists
    const syncBefore = await (await req('/api/v1/sync-version', { headers: { 'X-Session-Token': userA.session_token } })).json();
    await new Promise((r) => setTimeout(r, 15));

    const addCall = await req('/mcp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokJson.access_token}`,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 42,
        method: 'tools/call',
        params: {
          name: 'add_items',
          arguments: { list_id: listA.id, items: ['2 ק״ג תותים', '3 חלב תנובה 3%'] },
        },
      }),
    });
    assert.equal(addCall.status, 200);
    const addJson = await addCall.json();
    assert.equal(addJson.result.isError, false);
    assert.equal(addJson.result.structuredContent.added_count, 2);

    // Sync version changes immediately so User A's browser updates live
    const syncAfter = await (await req('/api/v1/sync-version', { headers: { 'X-Session-Token': userA.session_token } })).json();
    assert.notEqual(syncBefore.version, syncAfter.version);

    // 7. User A's Muse MUST NOT see User B's lists!
    const listsB = await (await req('/api/v1/lists', { headers: { 'X-Session-Token': userB.session_token } })).json();
    const listBId = listsB.lists[0].id;

    const crossAttempt = await req('/mcp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokJson.access_token}`,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 43,
        method: 'tools/call',
        params: { name: 'get_list', arguments: { list_id: listBId } },
      }),
    });
    const crossJson = await crossAttempt.json();
    assert.equal(crossJson.result.isError, true);

    // Also test resources/read isolation
    const crossResource = await req('/mcp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokJson.access_token}`,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 44,
        method: 'resources/read',
        params: { uri: `addit://list/${listBId}` },
      }),
    });
    const crossResJson = await crossResource.json();
    assert.ok(crossResJson.error);
  });

  it('supports passwordless Google Sign-In (/api/v1/auth/google) and Google-backed OAuth 2.1 consent for Meta Muse', async () => {
    env.VERIFY_GOOGLE_TOKEN = async (token) => {
      if (token === 'valid_google_jwt_yossi') {
        return { uid: 'goog_yossi', email: 'yossi.google@gmail.com', name: 'יוסי לוי', picture: '' };
      }
      throw new Error('אסימון Google אינו תקין');
    };

    // 1. First Google sign-in creates account + starter lists with NO password
    const g1 = await req('/api/v1/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id_token: 'valid_google_jwt_yossi' }),
    });
    assert.equal(g1.status, 200);
    const g1Json = await g1.json();
    assert.equal(g1Json.user.email, 'yossi.google@gmail.com');
    assert.equal(g1Json.user.name, 'יוסי לוי');
    assert.equal(g1Json.is_new, true);
    assert.ok(g1Json.session_token.startsWith('addit_sess_'));

    // 2. Second Google sign-in logs into the exact same user
    const g2 = await req('/api/v1/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id_token: 'valid_google_jwt_yossi' }),
    });
    assert.equal(g2.status, 200);
    const g2Json = await g2.json();
    assert.equal(g2Json.user.id, g1Json.user.id);
    assert.equal(g2Json.is_new, false);

    // 3. Invalid token is rejected with 401
    const bad = await req('/api/v1/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id_token: 'forged_token' }),
    });
    assert.equal(bad.status, 401);

    // 4. Meta Muse OAuth consent works passwordlessly using google_id_token!
    const verifier = 'google_muse_pkce_verifier_987654321';
    const challenge = await sha256Base64Url(verifier);
    const authRes = await req('/oauth/authorize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: 'cli_muse_goog',
        client_name: 'Muse (Meta AI)',
        redirect_uri: 'https://muse.meta.ai/cb',
        state: 'g1',
        scope: 'read write',
        code_challenge: challenge,
        code_challenge_method: 'S256',
        decision: 'approve',
        google_id_token: 'valid_google_jwt_yossi',
      }).toString(),
    });
    assert.equal(authRes.status, 302);
    const code = new URL(authRes.headers.get('location')).searchParams.get('code');
    assert.ok(code.startsWith('addit_code_'));

    const tokRes = await req('/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: 'https://muse.meta.ai/cb',
        code_verifier: verifier,
      }).toString(),
    });
    assert.equal(tokRes.status, 200);
    const { access_token } = await tokRes.json();

    // Verify Muse sees ONLY Yossi's lists
    const listCall = await req('/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${access_token}` },
      body: JSON.stringify({ jsonrpc: '2.0', id: 77, method: 'tools/call', params: { name: 'list_lists', arguments: {} } }),
    });
    const listJson = await listCall.json();
    assert.equal(listJson.result.isError, false);
    assert.equal(listJson.result.structuredContent.lists.length, 2);
  });

  it('defaults /oauth/authorize redirect_uri to single registered redirect_uri when omitted by Meta Muse (RFC 6749)', async () => {
    const dcr = await req('/oauth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_name: 'Muse Omitted Redirect',
        redirect_uris: ['https://muse.meta.ai/callback/single'],
        token_endpoint_auth_method: 'none',
      }),
    });
    assert.equal(dcr.status, 201);
    const { client_id } = await dcr.json();

    // GET /oauth/authorize WITHOUT redirect_uri query param
    const getAuth = await req(`/oauth/authorize?client_id=${encodeURIComponent(client_id)}&state=muse_no_redir&response_type=code`);
    assert.equal(getAuth.status, 200);
    const html = await getAuth.text();
    assert.match(html, /https:\/\/muse\.meta\.ai\/callback\/single/);

    // POST /oauth/authorize WITHOUT redirect_uri field
    const postAuth = await req('/oauth/authorize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id,
        client_name: 'Muse Omitted Redirect',
        state: 'muse_no_redir',
        decision: 'approve',
        google_id_token: 'valid_google_jwt_yossi',
      }).toString(),
    });
    assert.equal(postAuth.status, 302);
    const loc = new URL(postAuth.headers.get('location'));
    assert.equal(loc.origin + loc.pathname, 'https://muse.meta.ai/callback/single');
    assert.equal(loc.searchParams.get('state'), 'muse_no_redir');
    assert.ok(loc.searchParams.get('code').startsWith('addit_code_'));
  });
});
