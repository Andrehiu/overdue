// Painted area: how many canvas pixels drawImage fills per frame, by the function that asked for it. A steady number where milliseconds swing:
// Math.random is seeded, the clock stands still and the game is stepped by hand, so two runs of the same code give the same figures.
//   node scripts/qa/paint.mjs [checkout = .] [another checkout]      one table per room, before and after side by side
// `npm run qa -- --only=paint` checks it against `max`. Area = |determinant of the transform| x width x height, in millions of pixels (Mpx).
import { chromium, devices } from 'playwright';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The two boss rooms under water, as in bossload.mjs, with 1.5 times the monsters of a real fight. `flood` = the water held knee-high, max = the budget in Mpx (measured 5.2, 4.9 and 5.4; 9.5, 7.2 and 7.4 before 2.2.1). */
export const ROOMS = [
  { id: 'wing15', label: 'Harbourmaster', wing: 15, room: 9, foes: 45, max: 5.7 },
  { id: 'wing18', label: 'Old Inkmaw', wing: 18, room: 9, foes: 30, flood: true, max: 5.3 },
  { id: 'wing18-ink', label: 'Old Inkmaw, with ink stains and hits on the floor', wing: 18, room: 9, foes: 30, flood: true, perks: ['leakypen', 'static', 'trilogy'], max: 5.9 },
];
const FRAMES = 220, ORIGIN = 'http://overdue.test', TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

function sandbox() {
  let a = 1; window.__reseed = (s) => { a = s >>> 0; }; window.__qaNoNotice = true;
  Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  window.__now = performance.now.bind(performance); performance.now = () => 0; Date.now = () => 1700000000000; window.requestAnimationFrame = () => 0;
  try { localStorage.setItem('overdue.settings.v1', JSON.stringify({ sfx: false, music: false })); } catch { /* blocked */ }
}
/** The game's own files from `root`, unbundled, so every function keeps its name. Nothing leaves the machine. */
export async function openRoot(browser, root, { viewport = { width: 844, height: 390 }, dsf = 3 } = {}) {
  const ctx = await browser.newContext({ ...devices['iPhone 13 landscape'], viewport, screen: viewport, deviceScaleFactor: dsf, serviceWorkers: 'block' });
  await ctx.route('**/*', async (route) => {
    const u = new URL(route.request().url()), p = normalize(decodeURIComponent(u.pathname)).replace(/^\/$/, '/index.html');
    if (u.origin !== ORIGIN) return route.abort();
    try { await route.fulfill({ contentType: TYPES[extname(p)] || 'application/octet-stream', body: await readFile(join(resolve(root), p)) }); } catch { await route.fulfill({ status: 404, body: '' }); }
  });
  await ctx.addInitScript(sandbox);
  const page = await ctx.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${ORIGIN}/?debug=1`); await page.waitForFunction(() => window.__overdue, null, { polling: 50 });
  return { page, ctx, errors };
}

/** In the page: play `frames` frames of a room and add up what each drawing function paints on the game's canvas. */
const COUNT = ({ wing, room, foes, flood, perks = [], frames }) => {
  const O = window.__overdue, P = CanvasRenderingContext2D.prototype, real = P.drawImage, main = document.querySelector('#game'), by = {}, states = {}, frameMs = [];
  let on = false, sum = 0, calls = 0; Error.stackTraceLimit = 12;
  P.drawImage = function (img, ...a) {
    if (on && this.canvas === main) {
      const [w, h] = a.length >= 8 ? [a[6], a[7]] : a.length >= 4 ? [a[2], a[3]] : [img.width, img.height], m = this.getTransform(), area = Math.abs((m.a * m.d - m.b * m.c) * w * h);
      const names = new Error().stack.split('\n').slice(2).map((l) => (l.match(/at (?:Object\.)?([\w$]+) /) || [])[1]).filter(Boolean), to = names.indexOf('render'), who = names.find((n) => n.startsWith('drawTide')) || (to > 0 ? names.slice(0, to) : names).filter((n) => n.startsWith('draw') || n === 'renderLights' || n === 'darkEdges').pop() || 'floor';
      by[who] = (by[who] || 0) + area; sum += area; calls++;
    }
    return real.call(this, img, ...a);
  };
  const hold = () => { const t = O.noiseTide(); if (flood && t) Object.assign(t, { level: 2, dir: 0, phase: 'hold', t: 0, k: 0, wait: 999 }); };
  window.__reseed(7); O.unlockAll(); O.drive(true); O.game.time = 0; O.startRun('story', wing); O.startWave(room); for (const p of perks) for (let i = 0; i < 3; i++) O.grant(p); O.god();
  const seen = new Set(); for (let i = 0; i < 1440; i++) { O.stepN(1); for (const e of O.enemies) if (e.type !== 'boss' && e.type !== 'cat' && !e.dead) seen.add(e.type); }
  const types = [...seen]; let n = 0;
  const top = () => { for (let g = 0; O.enemies.length < foes && types.length && g < 60; g++) { const q = Math.random() * 6.283, d = 150 + Math.random() * 250, e = O.makeEnemy(types[n++ % types.length], O.W / 2 + Math.cos(q) * d, O.H / 2 + Math.sin(q) * d); e.hp = e.maxHp = Math.max(e.maxHp, 60); } const b = O.game.boss; if (b) b.hp = Math.max(b.hp, b.maxHp * 0.8); O.player.hp = O.stats.maxHp = 999; O.game.freeze = 0; hold(); };
  for (let i = 0; i < 40; i++) { top(); O.stepN(2); O.render(); }
  for (let i = 0; i < frames; i++) {
    top(); O.stepN(2); sum = calls = 0; on = true; const at = window.__now(); O.render(); on = false; frameMs.push(window.__now() - at);
    const t = O.noiseTide(), s = states[`${t.level} ${t.phase}`] ||= { frames: 0, area: 0, calls: 0 }; s.frames++; s.area += sum; s.calls += calls;
  }
  P.drawImage = real;
  const per = (v) => +(v / frames / 1e6).toFixed(3), rows = Object.entries(by).map(([k, v]) => [k, per(v)]).sort((a, b) => b[1] - a[1]);
  for (const s of Object.values(states)) { s.area = +(s.area / s.frames / 1e6).toFixed(2); s.calls = Math.round(s.calls / s.frames); }
  return { canvas: [main.width, main.height], total: +rows.reduce((a, r) => a + r[1], 0).toFixed(2), water: +rows.filter((r) => /^drawTide/.test(r[0])).reduce((a, r) => a + r[1], 0).toFixed(2), rows, states, longest: Math.max(...frameMs) };
};
export async function countRoom(browser, root, r, frames = FRAMES) {
  const { page, ctx, errors } = await openRoot(browser, root);
  const out = await page.evaluate(COUNT, { ...r, frames }); await ctx.close();
  if (errors.length) throw new Error(errors[0]);
  return out;
}

/** In the page: every baked water sheet of many rooms, read back: is there paint outside the blocks that get copied? */
const SHEETS = (wings) => {
  const O = window.__overdue, bad = [], held = new Set(); let sheets = 0; window.__reseed(3); O.unlockAll(); O.drive(true);
  for (const wing of wings) for (const room of [2, 6, 9]) for (const motion of [true, false]) {
    O.settings.motion = motion; O.startRun('story', wing); O.startWave(room); O.god(); O.stepN(2); const t = O.noiseTide(); if (!t) continue;   // a special room can be dry
    for (const level of [1, 2, 3]) {
      for (const dir of [1, 0]) { Object.assign(t, { level: dir ? level - 1 : level, dir, k: 0.5, phase: dir ? 'rising' : 'hold' }); for (let i = 0; i < 10; i++) O.render(); }
      if (t.art.held) held.add(t.art.held.canvas); else bad.push(`wing ${wing} room ${room} level ${level}: the still water never became one picture`);
      for (const [key, q] of Object.entries(t.art.baked)) {
        const c = document.createElement('canvas'); c.width = q.canvas.width; c.height = q.canvas.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(q.canvas, 0, 0);
        for (const p of q.parts) g.clearRect(...p);
        const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
        sheets++; if (n) bad.push(`wing ${wing} room ${room} sheet ${key}: ${n} px left out`);
      }
    }
  }
  O.killAll(); O.startRun('story', 1);
  return { sheets, bad, kept: [...held].filter((c) => c.width).length };
};
/** The QA area: painted area within budget, nothing cut off the water, and the pictures given back on leaving. */
export async function paintFlow(browser, root, record) {
  for (const r of ROOMS) { const g = await countRoom(browser, root, r); record('paint', `${r.id}: at most ${r.max} Mpx painted a frame`, g.total <= r.max, `${g.total} Mpx, water ${g.water}, longest frame ${g.longest.toFixed(1)} ms`); }
  const { page, ctx, errors } = await openRoot(browser, root), s = await page.evaluate(SHEETS, [11, 13, 15, 17, 18]); await ctx.close();
  record('paint', 'the pieces of every water sheet hold all of its paint', !s.bad.length && !errors.length && s.sheets >= 300, s.bad.slice(0, 4).concat(errors).join(' · ') || `${s.sheets} sheets`);
  record('paint', 'the floor-and-water pictures are given back on leaving the room', !s.kept, `${s.kept} kept`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const roots = process.argv.slice(2); if (!roots.length) roots.push('.');
  const browser = await chromium.launch();
  for (const r of ROOMS) {
    const got = await Promise.all(roots.map((root) => countRoom(browser, root, r)));
    console.log(`\n${r.id} ${r.label}, canvas ${got[0].canvas.join('x')}: ${got.map((g) => `${g.total} Mpx a frame (water ${g.water})`).join(' -> ')}${got[1] ? ` = ${Math.round((got[1].total / got[0].total - 1) * 100)}%` : ''}`);
    for (const name of new Set(got.flatMap((g) => g.rows.slice(0, 9).map((q) => q[0])))) console.log(`  ${name.padEnd(20)} ${got.map((g) => (g.rows.find((q) => q[0] === name)?.[1] || 0).toFixed(3)).join('  ')}`);
    for (const k of Object.keys(got[0].states)) console.log(`  level ${k.padEnd(14)} ${got.map((g) => (g.states[k] ? `${g.states[k].area} Mpx, ${g.states[k].calls} drawImage, ${g.states[k].frames} frames` : '-')).join('  ->  ')}`);
  }
  await browser.close();
}
