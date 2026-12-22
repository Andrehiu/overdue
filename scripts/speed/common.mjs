// Shared by the speed scripts: build a checkout into one html and open it with seeded randomness, a frozen clock and no animation frames.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export const ORIGIN = 'http://overdue.test';   // never leaves the machine: every request is answered here
// iPhone Duo unfolded: 1772 x 1252 canvas at pixel ratio 2.
export const DEVICE = { viewport: { width: 886, height: 626 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' };

export function buildHtml(root) {
  const tmp = mkdtempSync(join(tmpdir(), 'overdue-speed-'));
  try {
    execFileSync(process.execPath, [join(resolve(root), 'scripts/build.mjs'), join(tmp, 'index.html')], { stdio: 'pipe' });
    return readFileSync(join(tmp, 'index.html'), 'utf8');
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

function sandbox() {
  let a = 1;
  window.__reseed = (s) => { a = s >>> 0; };
  Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  window.__now = performance.now.bind(performance);   // the real clock, for timing
  performance.now = () => 0;
  Date.now = () => 1700000000000;
  window.__raf = window.requestAnimationFrame.bind(window);   // real frames, for timing
  window.requestAnimationFrame = () => 0;   // nothing moves unless a script steps it
  try { localStorage.clear(); localStorage.setItem('overdue.settings.v1', JSON.stringify({ sfx: false, music: false })); } catch { /* blocked */ }
}

// `raster`: a CPU canvas, so the pixels are filled on the page's thread and can be timed. Default: Chromium's accelerated canvas
// (SwiftShader here), where the page's own time is the cost of issuing the drawing.
export const launch = (raster = false) => chromium.launch({ args: raster ? ['--disable-gpu', '--disable-accelerated-2d-canvas'] : [] });

/** A fresh page running `html`. Returns { page, ctx, errors }. */
export async function openGame(browser, html) {
  const ctx = await browser.newContext(DEVICE);
  await ctx.route('**/*', (route) => {
    const url = new URL(route.request().url());
    return url.origin === ORIGIN && url.pathname === '/' ? route.fulfill({ contentType: 'text/html', body: html }) : route.fulfill({ status: 404, body: '' });
  });
  await ctx.addInitScript(sandbox);
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${ORIGIN}/?debug=1`);
  await page.waitForFunction(() => window.__overdue, null, { polling: 50 });
  return { page, ctx, errors };
}
