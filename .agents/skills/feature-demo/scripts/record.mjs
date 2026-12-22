// Records a scripted run of the real app as a smooth 60 fps MP4 plus timing marks.
//
//   node ~/.claude/skills/feature-demo/scripts/record.mjs demos/<name>/flow.mjs
//
// Run from the worktree root: playwright resolves from the repo's node_modules.
// flow.mjs exports:
//   config  = { width?, height?, scale?, locale?, hide?: [css selectors] }
//   setup({ page, ui, appUrl })   – not recorded (login, dismiss prompts, reset state)
//   default({ page, ui, mark, appUrl }) – recorded
// Output in demos/<name>/rec/: app.mp4, marks.json (seconds from video start, boxes in CSS px).

import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const flowPath = path.resolve(process.argv[2] ?? '');
if (!fs.existsSync(flowPath)) {
  console.error('usage: record.mjs demos/<name>/flow.mjs');
  process.exit(2);
}
const require = createRequire(path.join(process.cwd(), 'package.json'));
const { chromium } = require('playwright');
const flow = await import(pathToFileURL(flowPath).href);
// ripple: the click ripple's colour as "r,g,b" (the project file gives its brand value). On by default
// (Arnaud, 26 Nov 2026: every click/tap gets a short ripple at the cursor point); `ripple: false` opts out.
const cfg = { width: 1440, height: 900, scale: 2, locale: 'fr-FR', hide: [], ripple: '99,102,241', ...flow.config };
const rippleOn = cfg.ripple !== false;

const appUrl = findAppUrl();

const outDir = path.join(path.dirname(flowPath), 'rec');
const framesDir = path.join(outDir, 'frames');
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(framesDir, { recursive: true });

// APP_URL, else APP_PORT in the worktree's .ports, else `app_url:` in this repo's project file.
function findAppUrl() {
  if (process.env.APP_URL) return process.env.APP_URL;
  try {
    const ports = fs.readFileSync(path.join(process.cwd(), '.ports'), 'utf8');
    const m = ports.match(/APP_PORT=(\d+)/);
    if (m) return `http://localhost:${m[1]}`;
  } catch {}
  try {
    const skill = fileURLToPath(new URL('..', import.meta.url));
    const project = execFileSync('sh', [path.join(skill, 'scripts/project.sh')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    const m = fs.readFileSync(path.join(skill, 'projects', `${project}.md`), 'utf8').match(/^app_url: *(\S+)/m);
    if (m) return m[1];
  } catch {}
  console.error('no app URL: set APP_URL, or app_url: in the project file');
  process.exit(2);
}

const cursorScript = `
(() => {
  if (window !== window.top) return;
  const css = \`
    #__demo-cursor{position:fixed;left:0;top:0;width:30px;height:30px;z-index:2147483647;pointer-events:none;transform:translate(-6px,-3px);filter:drop-shadow(0 1.5px 2px rgba(0,0,0,.35));transition:opacity .2s ease}
    #__demo-cursor.hidden{opacity:0}
    #__demo-cursor.down svg{transform:scale(.88);transform-origin:20% 10%}
    #__demo-cursor svg{transition:transform .08s ease}
    .__demo-ripple{position:fixed;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(${cfg.ripple},.22);border:2px solid rgba(${cfg.ripple},.55);z-index:2147483646;pointer-events:none;animation:__demo-rip .38s cubic-bezier(.2,.7,.3,1) forwards}
    @keyframes __demo-rip{from{transform:scale(.4);opacity:1}to{transform:scale(1.25);opacity:0}}
    ${(cfg.hide ?? []).map(s => `${s}{visibility:hidden!important}`).join('')}
  \`;
  const mount = () => {
    if (!document.head || document.getElementById('__demo-cursor')) return;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const c = document.createElement('div'); c.id = '__demo-cursor';
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 28 28'); svg.setAttribute('width', '30'); svg.setAttribute('height', '30');
    const p = document.createElementNS(NS, 'path');
    const attrs = { d: 'M5.5 3.2v19.6l4.6-4.4 2.9 6.9 3-1.3-2.9-6.8h6.4z', fill: '#fff', stroke: '#000', 'stroke-width': '1.5', 'stroke-linejoin': 'round' };
    for (const k in attrs) p.setAttribute(k, attrs[k]);
    svg.appendChild(p); c.appendChild(svg);
    const pos = window.__demoPos || { x: -100, y: -100 };
    c.style.left = pos.x + 'px'; c.style.top = pos.y + 'px';
    document.documentElement.appendChild(c);
  };
  addEventListener('mousemove', e => {
    window.__demoPos = { x: e.clientX, y: e.clientY };
    const c = document.getElementById('__demo-cursor');
    if (c) { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; }
  }, true);
  addEventListener('mouseup', () => document.getElementById('__demo-cursor')?.classList.remove('down'), true);
  addEventListener('mousedown', e => {
    document.getElementById('__demo-cursor')?.classList.add('down');
    if (!${rippleOn}) return;
    const r = document.createElement('div'); r.className = '__demo-ripple';
    r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px';
    document.documentElement.appendChild(r); setTimeout(() => r.remove(), 600);
  }, true);
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', mount); else mount();
  new MutationObserver(mount).observe(document, { childList: true, subtree: true });
})();
`;

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: cfg.width, height: cfg.height },
  deviceScaleFactor: cfg.scale,
  locale: cfg.locale,
});
await context.addInitScript(cursorScript);
const page = await context.newPage();

let cursor = { x: cfg.width / 2, y: cfg.height / 2 };
const sleep = ms => page.waitForTimeout(ms);
// In-out with a slight overshoot at the end, like a hand landing on a target.
const ease = t => {
  if (t < 0.5) return 4 * t * t * t;
  const c = 0.7;
  const x = 2 * t - 2;
  return 0.5 + 0.5 * (1 + (c + 1) * x * x * x + c * x * x);
};
let bend = 1;

async function target(loc) {
  if ('x' in loc && 'y' in loc) return loc;
  await loc.first().waitFor({ state: 'visible', timeout: 60000 });
  await loc.first().scrollIntoViewIfNeeded();
  const b = await loc.first().boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

async function showCursor(on) {
  await page
    .evaluate(v => document.getElementById('__demo-cursor')?.classList.toggle('hidden', !v), on)
    .catch(() => {});
}

const marks = [];
let t0 = null;
const now = () => Date.now() / 1000;

async function mark(label, loc) {
  let box = null;
  if (loc) {
    const b = await loc.first().boundingBox({ timeout: 1000 }).catch(() => null);
    if (b) box = { x: b.x, y: b.y, w: b.width, h: b.height };
  }
  marks.push({ label, wall: now(), box });
}

const ui = {
  // Curved path (quadratic bezier, bend side alternates), duration scaled to
  // distance so short hops stay snappy.
  async move(loc, { ms } = {}) {
    await showCursor(true);
    const to = await target(loc);
    const from = { ...cursor };
    const dx = to.x - from.x, dy = to.y - from.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 2) return;
    const dur = ms ?? Math.min(900, Math.max(320, 260 + dist * 0.6));
    bend = -bend;
    const ctrl = { x: from.x + dx / 2 - dy * 0.18 * bend, y: from.y + dy / 2 + dx * 0.18 * bend };
    const steps = Math.max(10, Math.round(dur / 16));
    for (let i = 1; i <= steps; i++) {
      const k = ease(i / steps);
      const u = 1 - k;
      await page.mouse.move(
        u * u * from.x + 2 * u * k * ctrl.x + k * k * to.x,
        u * u * from.y + 2 * u * k * ctrl.y + k * k * to.y,
      );
      await sleep(dur / steps);
    }
    await page.mouse.move(to.x, to.y);
    cursor = to;
  },
  async click(loc, label) {
    await ui.move(loc);
    await sleep(110);
    if (label) await mark(label, 'x' in loc ? null : loc);
    await page.mouse.down();
    await sleep(60);
    await page.mouse.up();
    await sleep(140);
  },
  // The cursor fades out while typing, as it does on macOS.
  async type(loc, text, { delay = 55, clear = false } = {}) {
    await ui.click(loc);
    await showCursor(false);
    if (clear) {
      await page.keyboard.press('ControlOrMeta+A');
      await sleep(120);
      await page.keyboard.press('Backspace');
      await sleep(150);
    }
    await page.keyboard.type(text, { delay });
  },
  // Some pickers open the native dialog from a hidden input the click never
  // reaches; then the nearest file input gets the file directly.
  async choose(loc, file, label) {
    await ui.move(loc);
    await sleep(180);
    if (label) await mark(label, loc);
    const chooser = page.waitForEvent('filechooser', { timeout: 4000 }).catch(() => null);
    await loc.first().click();
    const fc = await chooser;
    if (fc) await fc.setFiles(file);
    else await page.locator('input[type=file]').last().setInputFiles(file);
    await sleep(250);
  },
  pause: sleep,
};

const seenErrors = new Set();
page.on('pageerror', e => {
  if (seenErrors.has(e.message)) return;
  seenErrors.add(e.message);
  console.error('[page error]', e.message);
});
if (flow.setup) {
  try {
    await flow.setup({ page, ui, appUrl });
  } catch (e) {
    await page.screenshot({ path: path.join(outDir, 'setup-failed.png') });
    console.error('setup failed at', page.url(), '-', e.message);
    await browser.close();
    process.exit(1);
  }
}

const cdp = await context.newCDPSession(page);
const frames = [];
cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
  const file = path.join(framesDir, `${String(frames.length).padStart(6, '0')}.jpg`);
  fs.writeFileSync(file, Buffer.from(data, 'base64'));
  frames.push({ file, ts: metadata.timestamp });
  if (t0 === null) t0 = metadata.timestamp;
  await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});
await cdp.send('Page.startScreencast', {
  format: 'jpeg',
  quality: 95,
  maxWidth: cfg.width * cfg.scale,
  maxHeight: cfg.height * cfg.scale,
});
// A no-op repaint so the first frame arrives before the flow starts.
await page.evaluate(() => document.body.style.setProperty('--demo-kick', '1'));
await sleep(500);

let failed = null;
try {
  await flow.default({ page, ui, mark, appUrl });
} catch (e) {
  failed = e;
  console.error('flow failed:', e.message);
}
await sleep(400);
const end = now();
await cdp.send('Page.stopScreencast');
await page.screenshot({ path: path.join(outDir, 'last.png') });
await browser.close();

if (frames.length < 2) {
  console.error('no frames captured');
  process.exit(1);
}
const list = [];
for (let i = 0; i < frames.length; i++) {
  const next = i + 1 < frames.length ? frames[i + 1].ts : end;
  list.push(`file '${frames[i].file}'`, `duration ${Math.max(next - frames[i].ts, 0.001).toFixed(4)}`);
}
list.push(`file '${frames[frames.length - 1].file}'`);
const listFile = path.join(outDir, 'frames.txt');
fs.writeFileSync(listFile, list.join('\n'));

const video = path.join(outDir, 'app.mp4');
execFileSync('ffmpeg', [
  '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', listFile,
  '-vf', 'fps=60,scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '12', '-g', '30', video,
]);
fs.rmSync(framesDir, { recursive: true, force: true });

const out = marks.map(m => ({ label: m.label, t: +(m.wall - t0).toFixed(3), box: m.box }));
fs.writeFileSync(
  path.join(outDir, 'marks.json'),
  JSON.stringify({ duration: +(end - t0).toFixed(3), viewport: { width: cfg.width, height: cfg.height }, marks: out }, null, 2),
);
console.log(`${video}  ${(end - t0).toFixed(1)}s  ${frames.length} frames  ${out.length} marks`);
if (failed) process.exit(1);
