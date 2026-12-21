#!/usr/bin/env node
// Local Stdio MCP Server for AddIt Pro
// Connects Claude Desktop, Cursor, Windsurf, Antigravity, or Claude Code directly to your local AddIt database
// AND notifies the running AddIt web server so browser clients update in real time!

import readline from 'node:readline';
import { openDatabase, createRepo } from './db.mjs';
import { createMcpHandler } from './mcp-handler.mjs';

const HTTP_NOTIFY_URL = process.env.ADDIT_SERVER_URL || 'http://127.0.0.1:3456';
const AGENT_NAME = process.env.ADDIT_AGENT_NAME || 'Local MCP Agent (stdio)';

const db = openDatabase();
const repo = createRepo(db);

async function notifyHttpServer(event) {
  try {
    await fetch(`${HTTP_NOTIFY_URL}/api/internal/notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(event),
      signal: AbortSignal.timeout(1500),
    });
  } catch {
    // Web server may not be running; SQLite write still succeeded safely
  }
}

const mcp = createMcpHandler(repo, {
  onMutate: (event) => {
    void notifyHttpServer(event);
  },
});

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

rl.on('line', async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    const req = JSON.parse(trimmed);
    const res = await mcp.handleJsonRpc(req, {
      agentName: AGENT_NAME,
      transport: 'mcp-stdio',
    });
    if (res) {
      process.stdout.write(JSON.stringify(res) + '\n');
    }
  } catch (err) {
    process.stdout.write(
      JSON.stringify({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: `Parse error: ${err.message}` },
      }) + '\n'
    );
  }
});
