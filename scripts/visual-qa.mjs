// Headless Chrome CDP Visual QA & Real-AddIt Comparison Screenshot Capture
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createAddItServer } from '../server/index.mjs';

const OUT_DIR = process.argv[2] || '/home/achiyasasson/.gemini/antigravity/brain/b9319484-39a0-4934-9e36-44bc882f758b/scratch/qa_v2';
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

  const cdpPort = 9231;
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

    // 0. Capture Email Login Screen on Mobile & Desktop!
    await setViewport(375, 812, true);
    await cdp.send('Page.navigate', { url: baseUrl });
    await sleep(900);
    await cdp.eval(`document.documentElement.dataset.theme = 'light';`);
    await sleep(250);
    await auditLayout('00-mobile-auth-screen');
    await cdp.screenshot('00-mobile-auth-screen.png');

    await setViewport(1280, 800, false);
    await sleep(300);
    await auditLayout('00b-desktop-auth-screen');
    await cdp.screenshot('00b-desktop-auth-screen.png');

    // Click "Continue in Demo Mode" to test the rest of the screens
    await cdp.eval(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('המשך ללא התחברות'))?.click()`);
    await sleep(800);

    // 1. Mobile Light - Shopping List (Rows) -> Compare to screen_1.jpg & play_5.png
    await setViewport(375, 812, true);
    await sleep(400);
    await auditLayout('01-mobile-shopping-light');
    await cdp.screenshot('01-mobile-shopping-light.png');

    // 2. Mobile Dark - Shopping List -> Compare to play_7.png
    await cdp.eval(`document.documentElement.dataset.theme = 'dark';`);
    await sleep(250);
    await auditLayout('02-mobile-shopping-dark');
    await cdp.screenshot('02-mobile-shopping-dark.png');
    await cdp.eval(`document.documentElement.dataset.theme = 'light';`);
    await sleep(200);

    // 3. Mobile Light - 3-Col Picture Tiles -> Compare to play_8.png
    await cdp.eval(`document.querySelector('[aria-label="תפריט תצוגה ואפשרויות"]')?.click()`);
    await sleep(250);
    await cdp.eval(`[...document.querySelectorAll('.addit-dropdown-menu button')].find(b => b.textContent.includes('אריחים'))?.click()`);
    await sleep(450);
    await auditLayout('03-mobile-tiles-light');
    await cdp.screenshot('03-mobile-tiles-light.png');

    // Switch back to Rows
    await cdp.eval(`document.querySelector('[aria-label="תפריט תצוגה ואפשרויות"]')?.click()`);
    await sleep(200);
    await cdp.eval(`[...document.querySelectorAll('.addit-dropdown-menu button')].find(b => b.textContent.includes('שורות'))?.click()`);
    await sleep(300);

    // 4. Mobile Light - Home Lists Hub ("הרשימות שלי") -> Compare to screen_2.jpg
    await cdp.eval(`document.querySelector('[aria-label="חזרה לרשימות שלי"]')?.click()`);
    await sleep(400);
    await auditLayout('04-mobile-home-lists');
    await cdp.screenshot('04-mobile-home-lists.png');

    // 5. Mobile Light - Task List ("משימות לבית") -> Compare to screen_3.jpg & play_2.png
    await cdp.eval(`[...document.querySelectorAll('.addit-floating-tab')].find(b => b.textContent.includes('משימות'))?.click()`);
    await sleep(300);
    await cdp.eval(`document.querySelector('.addit-list-card')?.click()`);
    await sleep(450);
    await auditLayout('05-mobile-tasks-light');
    await cdp.screenshot('05-mobile-tasks-light.png');

    // 6. Mobile Light - Price Comparison -> Compare to screen_4.jpg & play_6.png
    await cdp.eval(`[...document.querySelectorAll('.mobile-nav-btn')].find(b => b.textContent.includes('מחירים'))?.click()`);
    await sleep(600);
    await auditLayout('06-mobile-prices-light');
    await cdp.screenshot('06-mobile-prices-light.png');

    // 7. Desktop Light - Main Shopping List
    await setViewport(1280, 800, false);
    await cdp.eval(`[...document.querySelectorAll('.sb-list-row')].find(b => b.textContent.includes('קניות שבועיות'))?.click()`);
    await sleep(500);
    await auditLayout('07-desktop-shopping-light');
    await cdp.screenshot('07-desktop-shopping-light.png');

    // 8. Desktop Light - Share Modal (Compare to play_3.png)
    await cdp.eval(`document.querySelector('[aria-label="שיתוף והיסטוריה"]')?.click()`);
    await sleep(350);
    await auditLayout('08-desktop-share-modal');
    await cdp.screenshot('08-desktop-share-modal.png');
    await cdp.eval(`document.querySelector('.modal-card .addit-header-btn')?.click()`);
    await sleep(200);

    // 9. Desktop Light - AI Agents Hub
    await cdp.eval(`[...document.querySelectorAll('.sb-nav-item')].find(b => b.textContent.includes('סוכני AI'))?.click()`);
    await sleep(500);
    await auditLayout('09-desktop-agents-hub');
    await cdp.screenshot('09-desktop-agents-hub.png');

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
