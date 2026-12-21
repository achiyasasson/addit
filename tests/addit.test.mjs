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
