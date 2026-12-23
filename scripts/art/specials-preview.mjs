// The seven special rooms (dev only): the real rules, the real pictures and each room's own bot. Builds docs/plans/previews/specials.html, one file.
//   node scripts/art/specials-preview.mjs            # the page
//   node scripts/art/specials-preview.mjs --shots    # ...and pictures of it in art-shots/specials (gitignored)
import { IN_BROWSER, CAST, floorOf, lights, CSS } from './authors-preview.mjs';
import { SPECIALS } from '../../src/specials/index.js';
import { makeField } from '../../src/specials/place.js';
import { cacheDrop } from '../../src/toon.js';
import * as arenaOf from '../../src/arena.js';
import { bookById } from '../../src/books.js';
import { Rng, hashString } from '../../src/util.js';
import { makeCourier, stepCourier, poseOf } from '../../src/courier-motion.js';
import { drawCourier } from '../../src/courier-art.js';

const W = 1470, H = 690, SPEED = 250, KEYS = { nightshift: 'night', sunken: 'sunken', horror: 'horror', western: 'western', conservatory: 'green', clockwork: 'clock', unwritten: 'draft' };
const lookOf = (mod) => CAST.find((q) => q.kind === `author-${KEYS[mod.book]}`);
/** A plain room: small shelves on a grid, none in the middle and none in the room's own band. */
function fieldFor(mod) {
  arenaOf.setGrid(49, 23);
  const solid = new Uint8Array(49 * 23), shelves = [], band = mod.band ? mod.band(H) : [-1, -1];
  for (const cx of [3, 10, 17, 30, 37, 44]) for (const cy of [4, 10, 17]) { const y = cy * 30; if (y < band[1] && y + 60 > band[0]) continue; shelves.push([cx * 30, y, 60, 60]); for (const u of [0, 1]) for (const v of [0, 1]) solid[(cy + v) * 49 + cx + u] = 1; }
  return { f: makeField({ solid }), shelves };
}
const COL = { next: '#9be7dc', idle: '#7d93b8', held: '#cfe8ff' };
function browser() {
  const $ = (s) => document.querySelector(s), LAMPS = [[735, 14], [14, 200], [14, 470], [1456, 200], [1456, 470]];
  let now = null;   // one room at a time: like the game, the pictures keep only one room's sprites
  const cv = $('#room'), d = Math.min(3, Math.max(2, devicePixelRatio || 1)); cv.width = 844 * d; cv.height = Math.round(844 * H / W * d); const c = cv.getContext('2d');
  const start = (id) => { const mod = SPECIALS.find((m) => m.id === id) || SPECIALS[0], tier = $('#hard').checked ? 2 : 1, q = lookOf(mod), { f, shelves } = fieldFor(mod); cacheDrop(/^sp\|/); now = { mod, q, tier, bg: floorOf(q, W, H, shelves, LAMPS), s: mod.create(new Rng(hashString(`${id}${tier}`)), f, tier), p: { ...f.spawn }, t: 0, end: 0, aim: 0, body: makeCourier(), loud: false }; for (const b of document.querySelectorAll('[data-id]')) b.setAttribute('aria-pressed', b.dataset.id === mod.id); $('#title').textContent = mod.title; $('#line').textContent = mod.line; $('#loud').hidden = mod.id !== 'candles'; };
  const view = (heard) => ({ player: now.p, W, H, noise: 0, solid: now.s.f.solid, wet: () => false, enemies: [], books: [], heard, motion: !$('#still').checked });
  function step(dt) {
    const { mod, s, p } = now; now.t += dt; if (s.over) { now.end += dt; if (now.end > 1.2) { const i = SPECIALS.indexOf(mod); start($('#stay').checked ? mod.id : SPECIALS[(i + 1) % SPECIALS.length].id); } return; }
    const v = view(now.loud ? [{ x: p.x, y: p.y, kind: 'dash' }] : []); now.loud = false; const to = mod.bot(s, v), x = to.x - p.x, y = to.y - p.y, far = Math.hypot(x, y), go = Math.min(far, SPEED * dt * (mod.playerSpeed?.(s, p.x, p.y) ?? 1)), sx = p.x, sy = p.y;
    if (far > 2) { p.x += x / far * go; p.y += y / far * go; now.aim = Math.atan2(y, x); }
    for (const e of mod.step(s, dt, v)) if (e.type === 'push') { p.x += e.dx; p.y += e.dy; }
    stepCourier(now.body, dt, { x: p.x, y: p.y, vx: (p.x - sx) / dt, vy: (p.y - sy) / dt, aim: now.aim }, v.motion);
  }
  function draw() {
    const { mod, s, p, q } = now, motion = !$('#still').checked, spots = mod.spots(s), env = (lit) => ({ lit, spots, time: now.t, motion });
    c.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.drawImage(now.bg, 0, 0, W, H);
    c.save(); mod.draw(s, c, env(false)); c.restore();
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(p.x, p.y + 12, 23, 10, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(243,230,200,0.65)'; c.lineWidth = 2.5; c.stroke(); drawCourier(c, p, poseOf(now.body, now.aim, motion), 0, false, 1.3);
    lights(c, W, H, [...LAMPS.map(([x, y]) => [x, y, 170, 0.8]), [p.x, p.y, 230, 1]], LAMPS.map(([x, y]) => [x, y, 90, q.theme.lamp.glow, 0.5]));
    // the glue's own marks (drawLit in src/special-rooms.js)
    const pulse = motion ? 0.5 + 0.5 * Math.sin(now.t * 5) : 0.6; c.save(); c.globalCompositeOperation = 'lighter';
    for (const o of spots) if (o.light) { const g = c.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.light); g.addColorStop(0, 'rgba(190,215,255,0.5)'); g.addColorStop(1, 'rgba(190,215,255,0)'); c.fillStyle = g; c.fillRect(o.x - o.light, o.y - o.light, o.light * 2, o.light * 2); }
    c.save(); c.globalAlpha = 0.55; mod.draw(s, c, env(true)); c.restore();
    const path = (o, k) => { c.beginPath(); if (o.shape === 'rect') c.rect(o.x - o.w / 2 - k, o.y - o.h / 2 - k, o.w + k * 2, o.h + k * 2); else c.arc(o.x, o.y, o.r + k, 0, 7); };
    for (const o of spots) { if (o.ring === false || o.state === 'done' || o.kind === 'water') continue; const n = o.state === 'next'; c.strokeStyle = COL[o.state]; c.globalAlpha = n ? 0.6 + 0.4 * pulse : 0.7; c.lineWidth = n ? 3.5 : 2; path(o, n ? 3 + 4 * pulse : 1); c.stroke(); if (o.k > 0) { c.globalAlpha = 1; c.lineWidth = 4; c.strokeStyle = '#cfe8ff'; c.beginPath(); c.arc(o.x, o.y, (o.r || 12) + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * o.k); c.stroke(); } }
    c.restore(); const g = mod.goal(s); $('#count').textContent = s.over ? (g.n === g.of ? mod.won : 'Out of time') : `${g.n} of ${g.of}, ${Math.ceil(g.left)} s left`;
  }
  $('#picks').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) start(b.dataset.id); }); $('#hard').addEventListener('change', () => start(now.mod.id)); $('#loud').addEventListener('click', () => { now.loud = true; });
  window.__room = (id, secs) => { start(id); window.__hold = true; for (let i = 0; i < secs * 60 && !now.s.over; i++) { step(1 / 60); if (i % 6 === 0) draw(); } draw(); };
  start('closing'); let last = 0; const tick = (ms) => { const dt = Math.min(0.05, (ms - last) / 1000 || 0); last = ms; if (!window.__hold && dt > 0) { step(dt); draw(); } requestAnimationFrame(tick); }; requestAnimationFrame(tick);
}
const html = (js) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Seven special rooms</title><meta name="claude:search" content="A playing preview for the game OVERDUE!: the seven special rooms, one per story book, each finished by a bot with the game's real rules. Carry books to their gaps, turn valves as water rises, light candles past a sleeping monster, rob a train, prune a root, stop three gears, write a sentence."><style>${CSS}
#picks{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}button{min-height:44px;padding:0 16px;border-radius:8px;border:1px solid #5b4a69;background:var(--mid);color:var(--ink);font:inherit;cursor:pointer}button[aria-pressed=true]{background:#9be7dc;border-color:#9be7dc;color:#17121d;font-weight:700}
#room{width:844px}label{margin-right:24px}#count{font-variant-numeric:tabular-nums}h2{margin-top:14px}</style></head><body><main>
<h1>Seven special rooms</h1><p>A bot plays each room by the game's real rules, at the size an 844 x 390 phone shows. No monsters here, so you can look at the room itself.</p>
<div id="picks">${SPECIALS.map((m) => `<button data-id="${m.id}">${bookById(m.book).name}</button>`).join('')}</div>
<canvas id="room"></canvas><h2 id="title"></h2><p id="line"></p><p class="dim" id="count"></p><button id="loud" hidden>Make a noise</button>
<div><label><input type="checkbox" id="stay" checked>Stay in this room</label><label><input type="checkbox" id="hard">Chapter 4 version (harder)</label><label><input type="checkbox" id="still">Reduced motion</label></div>
</main><script>
${js}
</script></body></html>
`;
async function node() {
  const { build } = await import('esbuild'), { mkdir, writeFile } = await import('node:fs/promises'), { fileURLToPath } = await import('node:url'), { join, resolve } = await import('node:path');
  const self = fileURLToPath(import.meta.url), root = resolve(self, '../../..'), file = join(root, 'docs/plans/previews/specials.html');
  const js = (await build({ entryPoints: [self], bundle: true, format: 'iife', minify: true, write: false, target: 'es2021', logLevel: 'error', external: ['esbuild', 'playwright', 'node:*'], define: { 'import.meta.url': '""', AUTHORS_LIB: 'true' } })).outputFiles[0].text.replace(/<\/script/g, '<\\/script');
  await writeFile(file, html(js)); console.log('wrote', file, `${Math.round(js.length / 1024)} KB`);
  if (!process.argv.includes('--shots')) return;
  const { chromium } = await import('playwright'), out = join(root, 'art-shots/specials'), b = await chromium.launch(); await mkdir(out, { recursive: true });
  try {
    const bad = [], p = await b.newPage({ viewport: { width: 900, height: 760 } }); p.on('pageerror', (e) => bad.push(e.message)); p.on('request', (r) => { if (/^https?:/.test(r.url())) bad.push(`asked for ${r.url()}`); }); await p.goto(`file://${file}`);
    for (const m of SPECIALS) { await p.evaluate((id) => window.__room(id, 14), m.id); await p.screenshot({ path: join(out, `${m.id}.png`) }); }
    if (bad.length) throw new Error([...new Set(bad)].join('\n')); console.log('pictures in', out);
  } finally { await b.close(); }
}
if (IN_BROWSER) browser(); else node().catch((e) => { console.error(e); process.exit(1); });
