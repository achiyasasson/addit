import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAddItServer } from '../server/index.mjs';
import { parseItemString } from '../server/parser.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('Hebrew & English natural quantity parser detects units and aisles', () => {
  const a = parseItemString('2 ק״ג עגבניות');
  assert.equal(a.name, 'עגבניות');
  assert.equal(a.amount, 2);
  assert.equal(a.unit, 'ק״ג');
  assert.equal(a.category_id, 'produce');

  const b = parseItemString('3 חלב תנובה 3%');
  assert.equal(b.name, 'חלב תנובה 3%');
  assert.equal(b.amount, 3);
  assert.equal(b.category_id, 'dairy');

  const c = parseItemString('500g chicken');
  assert.equal(c.amount, 500);
  assert.equal(c.unit, 'גרם');
  assert.equal(c.category_id, 'meat');

  const d = parseItemString('חצי קילו בצל');
  assert.equal(d.amount, 0.5);
  assert.equal(d.unit, 'ק״ג');
  assert.equal(d.category_id, 'produce');
});

test('Full REST API, Sharing, Undo, Price Comparison, MCP Streamable HTTP & Pairing Flow', async () => {
  const { server } = createAddItServer({ dbPath: ':memory:' });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. Bootstrap & OpenAPI
    const boot = await fetch(`${base}/api/v1/bootstrap`).then((r) => r.json());
    assert.ok(boot.lists.length >= 3);
    assert.ok(boot.categories.length >= 12);

    const spec = await fetch(`${base}/openapi.json`).then((r) => r.json());
    assert.equal(spec.openapi, '3.1.0');
    assert.ok(spec.paths['/mcp']);

    // 2. Add item + Smart duplicate merge
    const add1 = await fetch(`${base}/api/v1/lists/lst_weekly/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: '2 ק״ג תפוחי אדמה' }),
    }).then((r) => r.json());
    assert.equal(add1.items[0].amount, 2);
    assert.equal(add1.items[0].category_id, 'produce');

    const add2 = await fetch(`${base}/api/v1/lists/lst_weekly/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: '1 ק״ג תפוחי אדמה' }),
    }).then((r) => r.json());
    assert.equal(add2.items[0].amount, 3); // Smart merged!

    // 3. Price Comparison across 6 Israeli chains
    const prices = await fetch(`${base}/api/v1/lists/lst_weekly/compare-prices`).then((r) => r.json());
    assert.equal(prices.chains.length, 6);
    assert.ok(prices.cheapest_chain.total > 0);
    assert.ok(prices.max_savings >= 0);

    // 4. Activity history & 1-click Undo Revert
    const act = await fetch(`${base}/api/v1/lists/lst_weekly/activity`).then((r) => r.json());
    const revertable = act.activity.find((a) => a.can_revert);
    assert.ok(revertable);
    const rev = await fetch(`${base}/api/v1/activity/${revertable.id}/revert`, { method: 'POST' }).then((r) => r.json());
    assert.equal(rev.reverted, true);

    // 5. Share join by code
    const joined = await fetch(`${base}/api/v1/lists/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ share_code: 'SHOP2026', name: 'יעל', email: 'yael@family.local' }),
    }).then((r) => r.json());
    assert.equal(joined.user.name, 'יעל');
    assert.ok(joined.list.members.some((m) => m.name === 'יעל'));

    // 6. Streamable HTTP MCP Protocol (/mcp)
    const mcpCall = (body, token) =>
      fetch(`${base}/mcp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      }).then((r) => r.json());

    const init = await mcpCall({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } });
    assert.equal(init.result.serverInfo.name, 'addit-pro-mcp');

    const tools = await mcpCall({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    assert.ok(tools.result.tools.length >= 16);

    const resources = await mcpCall({ jsonrpc: '2.0', id: 3, method: 'resources/list' });
    assert.ok(resources.result.resources.some((r) => r.uri === 'addit://lists'));

    const recipeRes = await mcpCall({
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: { name: 'add_recipe_to_list', arguments: { recipe_name: 'שקשוקה', list_id: 'lst_weekly' } },
    });
    assert.equal(recipeRes.result.isError, false);
    assert.ok(recipeRes.result.structuredContent.added_count >= 8);

    // 7. Scoped Token Enforcement (Read-Only blocked on write)
    const roTok = await fetch(`${base}/api/v1/agents/tokens`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'ReadOnly Bot', client_type: 'mcp', scopes: ['read'] }),
    }).then((r) => r.json());

    const blockedWrite = await mcpCall(
      { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'add_items', arguments: { items: ['שוקולד'] } } },
      roTok.token_record.token
    );
    assert.equal(blockedWrite.result.isError, true);

    // 8. 8-Character Quick-Pair Approval Flow
    const pairReq = await fetch(`${base}/api/v1/agents/pair/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_name: 'Claude Desktop Paired', client_type: 'mcp' }),
    }).then((r) => r.json());
    assert.equal(pairReq.code.length, 8);

    const pairApprove = await fetch(`${base}/api/v1/agents/pair/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: pairReq.code }),
    }).then((r) => r.json());
    assert.equal(pairApprove.approved, true);
    assert.ok(pairApprove.token.token.startsWith('addit_sk_'));

    // Use newly paired token on /mcp
    const pairedWrite = await mcpCall(
      { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'add_items', arguments: { items: ['במבה 80 גרם'] } } },
      pairApprove.token.token
    );
    assert.equal(pairedWrite.result.isError, false);

    // 9. Built-in Hebrew AI Assistant Chat
    const chatRes = await fetch(`${base}/api/v1/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'תשווה מחירים ברשתות', active_list_id: 'lst_weekly' }),
    }).then((r) => r.json());
    assert.ok(chatRes.reply.includes('₪'));
    assert.equal(chatRes.tool_calls[0].tool, 'compare_supermarket_prices');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Full OAuth 2.1 + PKCE + Dynamic Registration flow (Meta Muse / Claude / ChatGPT)', async () => {
  const { server } = createAddItServer({ dbPath: ':memory:' });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;
  const httpsHeaders = { 'X-Forwarded-Proto': 'https', 'X-Forwarded-Host': 'addit.example.ts.net' };

  try {
    // 1. Unauthenticated HTTPS request to /mcp returns 401 + WWW-Authenticate resource_metadata
    const unauth = await fetch(`${base}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...httpsHeaders },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
    });
    assert.equal(unauth.status, 401);
    const wwwAuth = unauth.headers.get('www-authenticate') || '';
    assert.ok(wwwAuth.includes('resource_metadata="https://addit.example.ts.net/.well-known/oauth-protected-resource"'));

    // 2. Protected Resource Metadata (RFC 9728) & Authorization Server Metadata (RFC 8414)
    const prm = await fetch(`${base}/.well-known/oauth-protected-resource`, { headers: httpsHeaders }).then((r) => r.json());
    assert.equal(prm.resource, 'https://addit.example.ts.net/mcp');
    assert.deepEqual(prm.authorization_servers, ['https://addit.example.ts.net']);

    const asm = await fetch(`${base}/.well-known/oauth-authorization-server`, { headers: httpsHeaders }).then((r) => r.json());
    assert.equal(asm.registration_endpoint, 'https://addit.example.ts.net/oauth/register');
    assert.ok(asm.code_challenge_methods_supported.includes('S256'));

    // 3. Dynamic Client Registration (RFC 7591) — as performed by Meta Muse / Claude / ChatGPT
    const reg = await fetch(`${base}/oauth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_name: 'Meta Muse',
        redirect_uris: ['https://muse.meta.ai/oauth/callback'],
        token_endpoint_auth_method: 'none',
      }),
    }).then((r) => r.json());
    assert.ok(reg.client_id.startsWith('addit_cli_'));

    // 4. PKCE S256 Consent — verify unauthenticated blank submit is blocked, then register/login as User A & User B!
    const { createHash } = await import('node:crypto');
    const codeVerifier = 'super_secret_pkce_verifier_for_muse_1234567890';
    const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');

    const authGet = await fetch(
      `${base}/oauth/authorize?client_id=${reg.client_id}&redirect_uri=${encodeURIComponent('https://muse.meta.ai/oauth/callback')}&state=xyz&code_challenge=${codeChallenge}&code_challenge_method=S256&response_type=code`
    );
    assert.equal(authGet.status, 200);
    const html = await authGet.text();
    assert.ok(html.includes('Meta Muse'));

    // Blank credentials MUST NOT grant access
    const blankPost = await fetch(`${base}/oauth/authorize`, {
      method: 'POST',
      redirect: 'manual',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: reg.client_id,
        client_name: 'Meta Muse',
        redirect_uri: 'https://muse.meta.ai/oauth/callback',
        state: 'xyz',
        scope: 'read write',
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
        decision: 'approve',
      }),
    });
    assert.equal(blankPost.status, 200); // Re-renders form with error, no redirect!

    // User A signs up directly on OAuth consent page and connects her Muse!
    const authPostA = await fetch(`${base}/oauth/authorize`, {
      method: 'POST',
      redirect: 'manual',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: reg.client_id,
        client_name: 'Meta Muse',
        redirect_uri: 'https://muse.meta.ai/oauth/callback',
        state: 'xyz',
        scope: 'read write',
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
        email: 'userA@example.com',
        password: 'passwordA',
        create_account: '1',
        decision: 'approve',
      }),
    });
    assert.equal(authPostA.status, 302);
    const redirUrl = new URL(authPostA.headers.get('location'));
    assert.equal(redirUrl.searchParams.get('state'), 'xyz');
    const authCode = redirUrl.searchParams.get('code');
    assert.ok(authCode);

    // 5. Exchange code + PKCE verifier at /oauth/token
    const tokRes = await fetch(`${base}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: authCode,
        redirect_uri: 'https://muse.meta.ai/oauth/callback',
        client_id: reg.client_id,
        code_verifier: codeVerifier,
      }),
    }).then((r) => r.json());
    assert.ok(tokRes.access_token.startsWith('addit_sk_'));
    assert.ok(tokRes.refresh_token.startsWith('addit_rt_'));

    // 6. User A's Muse calls /mcp over HTTPS -> adds item to User A's own list!
    const mcpResA = await fetch(`${base}/mcp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokRes.access_token}`,
        ...httpsHeaders,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 7,
        method: 'tools/call',
        params: { name: 'add_items', arguments: { items: ['2 ק״ג תותים'] } },
      }),
    }).then((r) => r.json());
    assert.equal(mcpResA.result.isError, false);
    const userAListId = mcpResA.result.structuredContent.list_id;
    assert.notEqual(userAListId, 'lst_weekly'); // Isolated from seeded owner list!

    // 7. User A's Muse tries to read seeded lst_weekly -> strictly denied!
    const forbiddenRead = await fetch(`${base}/mcp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokRes.access_token}`,
        ...httpsHeaders,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 8,
        method: 'tools/call',
        params: { name: 'get_list', arguments: { list_id: 'lst_weekly' } },
      }),
    }).then((r) => r.json());
    assert.equal(forbiddenRead.result.isError, true);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Email Registration, Login, Session Persistence, and Multi-User List Isolation', async () => {
  const { server } = createAddItServer({ dbPath: ':memory:' });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. Register User A with email & password
    const regA = await fetch(`${base}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'maya@example.com', password: 'secret123', name: 'מאיה' }),
    }).then((r) => r.json());
    assert.equal(regA.user.email, 'maya@example.com');
    assert.ok(regA.session_token.startsWith('addit_sess_'));

    // 2. Duplicate registration blocked
    const dup = await fetch(`${base}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'MAYA@example.com', password: 'secret123' }),
    });
    assert.equal(dup.status, 400);

    // 3. Wrong password rejected
    const badLogin = await fetch(`${base}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'maya@example.com', password: 'wrongpassword' }),
    });
    assert.equal(badLogin.status, 401);

    // 4. Correct login succeeds & /auth/me returns user
    const loginA = await fetch(`${base}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'maya@example.com', password: 'secret123' }),
    }).then((r) => r.json());
    assert.equal(loginA.user.name, 'מאיה');

    const meA = await fetch(`${base}/api/v1/auth/me`, {
      headers: { 'X-Session-Token': loginA.session_token },
    }).then((r) => r.json());
    assert.equal(meA.user.email, 'maya@example.com');

    // 5. User A has her own isolated starter lists (not User B's lists)
    const listsA = await fetch(`${base}/api/v1/lists`, {
      headers: { 'X-Session-Token': loginA.session_token },
    }).then((r) => r.json());
    assert.equal(listsA.lists.length, 2);

    const regB = await fetch(`${base}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'omer@example.com', password: 'password99', name: 'עומר' }),
    }).then((r) => r.json());
    const listsB = await fetch(`${base}/api/v1/lists`, {
      headers: { 'X-Session-Token': regB.session_token },
    }).then((r) => r.json());
    assert.notEqual(listsA.lists[0].id, listsB.lists[0].id);

    // 6. User B joins User A's list via share code and now sees it!
    const joinRes = await fetch(`${base}/api/v1/lists/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Session-Token': regB.session_token },
      body: JSON.stringify({ share_code: listsA.lists[0].share_code }),
    }).then((r) => r.json());
    assert.equal(joinRes.list.id, listsA.lists[0].id);
    const listsBAfter = await fetch(`${base}/api/v1/lists`, {
      headers: { 'X-Session-Token': regB.session_token },
    }).then((r) => r.json());
    assert.equal(listsBAfter.lists.length, 3);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Local Stdio MCP Server responds to JSON-RPC initialize & tools/list', async () => {
  const stdioPath = path.resolve(__dirname, '..', 'server', 'mcp-stdio.mjs');
  const child = spawn(process.execPath, [stdioPath], {
    env: { ...process.env, ADDIT_DB_PATH: ':memory:' },
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  const lines = [];
  let buf = '';
  child.stdout.on('data', (chunk) => {
    buf += chunk.toString();
    let idx;
    while ((idx = buf.indexOf('\n')) !== -1) {
      lines.push(JSON.parse(buf.slice(0, idx)));
      buf = buf.slice(idx + 1);
    }
  });

  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }) + '\n');
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }) + '\n');
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'list_lists', arguments: {} } }) + '\n');
  child.stdin.end();

  await new Promise((resolve) => child.on('close', resolve));
  assert.equal(lines.length, 3);
  assert.equal(lines[0].result.serverInfo.name, 'addit-pro-mcp');
  assert.ok(lines[1].result.tools.length >= 16);
  assert.equal(lines[2].result.isError, false);
});
