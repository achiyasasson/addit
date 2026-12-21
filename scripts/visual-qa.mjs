// Headless Chrome CDP Visual QA & Screenshot Capture Script (Zero external dependencies)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createAddItServer } from '../server/index.mjs';

const OUT_DIR = process.argv[2] || '/home/achiyasasson/.gemini/antigravity/brain/b9319484-39a0-4934-9e36-44bc882f758b/scratch/qa';
fs.mkdirSync(OUT_DIR, { recursive: true });

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.consoleErrors = [];
    this.pageErrors = [];
  }
  async connect() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
        this.consoleErrors.push(msg.params.args.map((a) => a.value || a.description).join(' '));
      } else if (msg.method === 'Runtime.exceptionThrown') {
        this.pageErrors.push(msg.params.exceptionDetails?.text || 'Page exception');
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    return r.result?.value;
  }
  async screenshot(filename) {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT_DIR, filename), Buffer.from(data, 'base64'));
  }
  close() {
    this.ws.close();
  }
}

async function run() {
  const { server } = createAddItServer({ dbPath: ':memory:' });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const cdpPort = 9229;
  const chrome = spawn(
    '/usr/bin/google-chrome',
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      `--remote-debugging-port=${cdpPort}`,
      '--disable-dev-shm-usage',
      '--window-size=1280,800',
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  try {
    let targets = null;
    for (let i = 0; i < 40; i++) {
      try {
        targets = await fetch(`http://127.0.0.1:${cdpPort}/json/list`).then((r) => r.json());
        if (targets?.length) break;
      } catch {}
      await sleep(200);
    }
    const pageTarget = targets.find((t) => t.type === 'page');
    const cdp = new CDPClient(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    async function setViewport(width, height, mobile = false) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 2,
        mobile,
      });
      await sleep(250);
    }

    async function auditLayout(label) {
      const stats = await cdp.eval(`(() => ({
        innerWidth: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
        theme: document.documentElement.dataset.theme,
        dir: document.documentElement.dir
      }))()`);
      console.log(`[QA] ${label}:`, JSON.stringify(stats));
      return stats;
    }

    // 1. Desktop Light - Main Shopping List
    await setViewport(1280, 800, false);
    await cdp.send('Page.navigate', { url: baseUrl });
    await sleep(1200);
    await cdp.eval(`document.documentElement.dataset.theme = 'light'; localStorage.setItem('addit.theme', 'light');`);
    await sleep(300);
    await auditLayout('01-desktop-light-list');
    await cdp.screenshot('01-desktop-light-list.png');

    // 2. Desktop Light - Open Item Inspector (3-pane)
    await cdp.eval(`document.querySelector('.item-main')?.click()`);
    await sleep(350);
    await auditLayout('02-desktop-light-inspector');
    await cdp.screenshot('02-desktop-light-inspector.png');
    await cdp.eval(`document.querySelector('.inspector-head .icon-btn:last-child')?.click()`);
    await sleep(200);

    // 3. Desktop Light - Visual Tiles View
    await cdp.eval(`[...document.querySelectorAll('.seg-btn')].find(b => b.textContent.includes('אריחים'))?.click()`);
    await sleep(450);
    await auditLayout('03-desktop-light-tiles');
    await cdp.screenshot('03-desktop-light-tiles.png');

    // 4. Desktop Light - Receipt View
    await cdp.eval(`[...document.querySelectorAll('.seg-btn')].find(b => b.textContent.includes('קבלה'))?.click()`);
    await sleep(450);
    await auditLayout('04-desktop-light-receipt');
    await cdp.screenshot('04-desktop-light-receipt.png');

    // Return to Rows
    await cdp.eval(`[...document.querySelectorAll('.seg-btn')].find(b => b.textContent.includes('שורות'))?.click()`);
    await sleep(300);

    // 5. Desktop Light - Price Comparison View
    await cdp.eval(`[...document.querySelectorAll('.sb-nav-item')].find(b => b.textContent.includes('השוואת מחירים'))?.click()`);
    await sleep(600);
    await auditLayout('05-desktop-light-prices');
    await cdp.screenshot('05-desktop-light-prices.png');

    // 6. Desktop Light - AI Agents & MCP Hub
    await cdp.eval(`[...document.querySelectorAll('.sb-nav-item')].find(b => b.textContent.includes('סוכני AI'))?.click()`);
    await sleep(600);
    await cdp.eval(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('בדוק חיבור MCP חי'))?.click()`);
    await sleep(500);
    await auditLayout('06-desktop-light-agents');
    await cdp.screenshot('06-desktop-light-agents.png');

    // 7. Desktop Dark - List + Open AI Chat Drawer (live agent chat)
    await cdp.eval(`[...document.querySelectorAll('.sb-nav-item')].find(b => b.textContent.includes('הרשימות שלי'))?.click()`);
    await sleep(400);
    await cdp.eval(`document.documentElement.dataset.theme = 'dark';`);
    await sleep(300);
    await cdp.eval(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('עוזר AI'))?.click()`);
    await sleep(400);
    await cdp.eval(`[...document.querySelectorAll('.drawer-panel .quick-chip')].find(b => b.textContent.includes('שקשוקה'))?.click()`);
    await sleep(700);
    await auditLayout('07-desktop-dark-ai-drawer');
    await cdp.screenshot('07-desktop-dark-ai-drawer.png');
    await cdp.eval(`document.querySelector('.drawer-panel .modal-head .icon-btn:last-child')?.click()`);
    await sleep(250);

    // 8. Mobile 375x812 - Light Mode - Main Shopping List
    await cdp.eval(`document.documentElement.dataset.theme = 'light';`);
    await setViewport(375, 812, true);
    await sleep(400);
    await auditLayout('08-mobile-light-list');
    await cdp.screenshot('08-mobile-light-list.png');

    // 9. Mobile 375x812 - Dark Mode - AI Agents Hub
    await cdp.eval(`document.documentElement.dataset.theme = 'dark';`);
    await cdp.eval(`[...document.querySelectorAll('.mobile-nav-btn')].find(b => b.textContent.includes('סוכני AI'))?.click()`);
    await sleep(500);
    await auditLayout('09-mobile-dark-agents');
    await cdp.screenshot('09-mobile-dark-agents.png');

    console.log('[QA] Console errors:', cdp.consoleErrors.length, cdp.consoleErrors);
    console.log('[QA] Page errors:', cdp.pageErrors.length, cdp.pageErrors);
    cdp.close();
    if (cdp.consoleErrors.length > 0 || cdp.pageErrors.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    chrome.kill('SIGKILL');
    await new Promise((r) => server.close(r));
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
