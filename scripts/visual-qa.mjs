// Headless Chrome CDP Visual QA — Exact 1:1 Match Verification against Uploaded AddIt Screenshots
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createAddItServer } from '../server/index.mjs';

const OUT_DIR = process.argv[2] || '/home/achiyasasson/.gemini/antigravity/brain/02c4a6da-2a6a-46d1-addd-85202e6635bd/scratch/qa_screenshots';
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

  const cdpPort = 9233;
  const chrome = spawn(
    '/usr/bin/google-chrome',
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      `--remote-debugging-port=${cdpPort}`,
      '--disable-dev-shm-usage',
      '--window-size=390,844',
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

    async function setViewport(width, height, mobile = true) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 2,
        mobile,
      });
      await sleep(250);
    }

    async function audit(label) {
      const stats = await cdp.eval(`(() => ({
        w: window.innerWidth,
        sw: document.documentElement.scrollWidth,
        overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
        theme: document.documentElement.dataset.theme
      }))()`);
      console.log(`[QA] ${label}:`, JSON.stringify(stats));
    }

    await setViewport(390, 844, true);
    await cdp.send('Page.navigate', { url: baseUrl });
    await sleep(900);
    await cdp.eval(`document.documentElement.dataset.theme = 'light';`);
    await sleep(200);

    // Enter Demo Mode
    await cdp.eval(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('המשך ללא התחברות'))?.click()`);
    await sleep(800);

    // 1. Home Screen - Shopping Lists Grid View (Compare to Screenshot 6)
    await audit('01-home-shopping-grid');
    await cdp.screenshot('01-home-shopping-grid.png');

    // 2. Home Screen - Shopping Lists List View (Compare to Screenshot 8)
    await cdp.eval(`document.querySelector('[aria-label="תצוגת רשימה"]')?.click()`);
    await sleep(300);
    await audit('02-home-shopping-list');
    await cdp.screenshot('02-home-shopping-list.png');

    // Switch back to Grid View & switch to Tasks Tab (Compare to Screenshot 5)
    await cdp.eval(`document.querySelector('[aria-label="תצוגת רשת"]')?.click()`);
    await sleep(200);
    await cdp.eval(`[...document.querySelectorAll('.addit-floating-tab')].find(b => b.textContent.includes('משימות'))?.click()`);
    await sleep(300);
    await audit('03-home-tasks-grid');
    await cdp.screenshot('03-home-tasks-grid.png');

    // 4. Side Drawer Open (Compare to Screenshot 10)
    await cdp.eval(`document.querySelector('[aria-label="תפריט"]')?.click()`);
    await sleep(400);
    await audit('04-side-drawer');
    await cdp.screenshot('04-side-drawer.png');

    // 5. Category Management (Compare to Screenshot 2)
    await cdp.eval(`[...document.querySelectorAll('.addit-drawer-item')].find(b => b.textContent.includes('ניהול קטגוריות'))?.click()`);
    await sleep(450);
    await audit('05-categories-manage');
    await cdp.screenshot('05-categories-manage.png');

    // 6. Back to Home -> Open Drawer -> Tips & Tricks (Compare to Screenshots 1, 3, 4, 7, 9)
    await cdp.eval(`document.querySelector('[aria-label="חזרה"]')?.click()`);
    await sleep(300);
    await cdp.eval(`document.querySelector('[aria-label="תפריט"]')?.click()`);
    await sleep(350);
    await cdp.eval(`[...document.querySelectorAll('.addit-drawer-item')].find(b => b.textContent.includes('טיפים וטריקים'))?.click()`);
    await sleep(450);
    await audit('06-tips-and-tricks');
    await cdp.screenshot('06-tips-and-tricks.png');

    console.log('[QA] Console errors:', cdp.consoleErrors.length, cdp.consoleErrors);
    console.log('[QA] Page errors:', cdp.pageErrors.length, cdp.pageErrors);
    cdp.close();
    if (cdp.consoleErrors.length > 0 || cdp.pageErrors.length > 0) process.exitCode = 1;
  } finally {
    chrome.kill('SIGKILL');
    await new Promise((r) => server.close(r));
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
