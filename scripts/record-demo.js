// Records a walkthrough of SmartSaver after login by driving Chrome over CDP
// and saving PNG frames, then ffmpeg turns them into docs/demo.webm/mp4/gif.
// Usage: node scripts/record-demo.js   (needs API :5000, Vite :5173, Chrome)
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9222;
const W = 1280, H = 760;
const OUT = path.resolve(__dirname, '../docs/frames');
const BASE = 'http://localhost:5173';

let frame = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => { let b = ''; res.on('data', (d) => (b += d)); res.on('end', () => { try { resolve(JSON.parse(b)); } catch (e) { reject(e); } }); }).on('error', reject);
  });
}

async function main() {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const userDir = path.resolve(__dirname, '../docs/.chrome-profile');
  fs.rmSync(userDir, { recursive: true, force: true });

  const chrome = spawn(CHROME, [
    `--remote-debugging-port=${PORT}`, '--headless=new', `--window-size=${W},${H}`, '--hide-scrollbars',
    '--force-device-scale-factor=1', '--no-first-run', '--no-default-browser-check', `--user-data-dir=${userDir}`, 'about:blank',
  ], { stdio: 'ignore' });

  let target;
  for (let i = 0; i < 60; i++) {
    try { const list = await getJson(`http://127.0.0.1:${PORT}/json`); target = list.find((t) => t.type === 'page'); if (target) break; } catch { /* retry */ }
    await sleep(250);
  }
  if (!target) throw new Error('Chrome did not start');

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0; const pending = new Map();
  ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
  const send = (method, params = {}) => new Promise((resolve) => { const msgId = ++id; pending.set(msgId, resolve); ws.send(JSON.stringify({ id: msgId, method, params })); });
  const evaluate = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); return r.result?.result?.value; };
  const shot = async () => {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    if (!r.result?.data) return;
    fs.writeFileSync(path.join(OUT, `f${String(frame++).padStart(4, '0')}.png`), Buffer.from(r.result.data, 'base64'));
  };

  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });

  // register/login a demo user via the real API so the cookie is set in this browser
  await send('Page.navigate', { url: BASE });
  await sleep(1800);
  await evaluate(`(async () => {
    const r = await fetch('/api/auth/login', { method: 'POST', headers: {'Content-Type':'application/json'}, credentials: 'include', body: JSON.stringify({ email: 'priya@demo.test', password: 'DemoPass123' }) });
    return r.status;
  })()`);
  await send('Page.navigate', { url: BASE + '/dashboard' });
  await sleep(2200);

  const hold = async (ms) => { const end = Date.now() + ms; while (Date.now() < end) { await shot(); await sleep(90); } };
  const moveTo = async (x, y) => { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); };
  const scrollTo = async (y, steps = 10) => {
    for (let i = 1; i <= steps; i++) {
      await evaluate(`window.scrollTo({ top: ${Math.round((y * i) / steps)} })`);
      await sleep(70); await shot();
    }
  };
  const clickText = async (text) => {
    const pt = await evaluate(`(() => { const el = [...document.querySelectorAll('a,button')].find(e => e.textContent.trim().includes(${JSON.stringify(text)})); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    if (!pt) return false;
    await moveTo(pt.x, pt.y); await sleep(120); await shot();
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
    return true;
  };

  // ---- Dashboard ----
  await hold(1600);
  await moveTo(640, 300); await hold(400);
  await scrollTo(520, 12); await hold(1500);

  // ---- Transactions ----
  await scrollTo(0, 4);
  await clickText('Transactions'); await sleep(1600); await hold(1800);

  // fill the add-expense form
  const setValue = (sel, val) => evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(val)}); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
  await setValue('#exp-title', 'Chai and snacks'); await shot(); await sleep(180);
  await setValue('#exp-amt', '180'); await shot(); await sleep(180);
  await setValue('#exp-cat', 'food'); await shot(); await sleep(250);
  await clickText('Add expense'); await sleep(1400); await hold(1500);
  await scrollTo(420, 10); await hold(1200);

  // ---- Budgets ----
  await scrollTo(0, 3);
  await clickText('Budgets'); await sleep(1500); await hold(2200);

  // ---- Savings ----
  await clickText('Savings Goals'); await sleep(1500); await hold(1200);
  // add funds to a goal that is not complete
  await clickText('New goal'); await sleep(700); await hold(500);
  await setValue('#g-title', 'Laptop fund'); await shot(); await sleep(180);
  await setValue('#g-amt', '1000'); await shot(); await sleep(180);
  await clickText('Save goal'); await sleep(1200); await hold(1000);
  await clickText('Allocate funds'); await sleep(500);
  await setValue('.goal input[type=number]', '1500'); await sleep(350); await shot();
  await evaluate(`document.querySelector('.goal form button[type=submit]').click()`);
  await sleep(900); await hold(1800);

  // ---- Chat ----
  await clickText('AI Assistant'); await sleep(1500); await hold(1500);

  // ---- dark mode ----
  await clickText('Dashboard'); await sleep(1200);
  await evaluate(`document.querySelector('.theme-toggle')?.click()`); await sleep(500); await hold(2200);
  await evaluate(`document.querySelector('.theme-toggle')?.click()`); await sleep(300);

  // ---- Settings ----
  await clickText('Settings'); await sleep(1300); await hold(1600);

  // ---- Admin ----
  await send('Page.navigate', { url: BASE + '/admin' }); await sleep(1800);
  await evaluate(`(async () => { const r = await fetch('/api/auth/admin/login', { method: 'POST', headers: {'Content-Type':'application/json'}, credentials: 'include', body: JSON.stringify({ email: 'admin@smartsaver.local', password: 'Admin-e34SfRJGLuO0' }) }); return r.status; })()`);
  await send('Page.navigate', { url: BASE + '/admin/dashboard' }); await sleep(2200); await hold(1800);
  await scrollTo(420, 10); await hold(1800);

  ws.close(); chrome.kill();
  await new Promise((r) => { chrome.once('exit', r); setTimeout(r, 4000); });
  try { fs.rmSync(userDir, { recursive: true, force: true }); } catch { /* Chrome still releasing the dir */ }
  console.log('frames:', frame);
}

main().catch((e) => { console.error(e); process.exit(1); });
