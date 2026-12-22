// The Sunken Stacks art preview (dev only). One file, two halves: Node builds the pages and takes screenshots, the browser half draws them.
//   node scripts/art/sunken-preview.mjs                 # writes art-shots/sunken/looks.html and preview.html (single files, gitignored)
//   node scripts/art/sunken-preview.mjs --shots         # ...and screenshots, normal and squinted, at 844x390 and 667x331
import * as S from '../../src/art/sunken.js';
import { THEMES } from '../../src/themes.js';
import { Rng, hashString } from '../../src/util.js';
import { TAU, INK, LIGHT, spr, tEll, tBox, tPoly, fillEll, stroke, pupilSprite, dark, light, toon } from '../../src/toon.js';
import { makeCourier, stepCourier, poseOf } from '../../src/courier-motion.js';
import { drawCourier } from '../../src/courier-art.js';

const IN_BROWSER = typeof window !== 'undefined';

// ======================================================================
// Browser half: a room lit exactly like the game's (numbers copied from render.js: 0.8 dark, 170 px lamp pools, 230 px lantern)
// ======================================================================
const SCALE = 844 / 1470, VS = 1.2, CELL = 30;   // story rooms on an 844x390 phone, and the 20% bigger enemies there
const $ = (s, r = document) => r.querySelector(s);
const on = (id) => !!$(id)?.checked, reduced = () => on('#still');
const put = (ctx, c, x = 0, y = 0, s = 1) => ctx.drawImage(c, x - c.half * s, y - c.half * s, c.half * 2 * s, c.half * 2 * s);
const mix = (a, b, k) => a + (b - a) * k, clamp01 = (v) => Math.max(0, Math.min(1, v));
const T2 = THEMES[2];

function buildRoom(W, Ht, theme, stone, shelves, lamps) {
  const c = document.createElement('canvas'); c.width = W * 2; c.height = Ht * 2;
  const g = c.getContext('2d'); g.scale(2, 2); const r = new Rng(hashString('sunken')), [hue, sat, lo, hi] = stone;
  g.fillStyle = `hsl(${hue} ${sat}% ${lo - 5}%)`; g.fillRect(0, 0, W, Ht);
  for (let y = 0, row = 0; y < Ht; y += 45, row++) for (let x = row % 2 ? -40 : 0; x < W;) { const w = r.pick([60, 75, 90]); g.fillStyle = `hsl(${hue} ${sat}% ${mix(18, r.int(lo, hi), 0.8)}%)`; g.beginPath(); g.roundRect(x + 1.5, y + 1.5, w - 3, 42, 3); g.fill(); x += w; }
  const sh = theme.shelf;
  for (const [x, y, w, h] of shelves) {
    g.save(); g.shadowColor = 'rgba(0,0,0,0.75)'; g.shadowBlur = 32; g.shadowOffsetX = 10; g.shadowOffsetY = 18; g.fillStyle = sh.shadow; g.fillRect(x, y, w, h); g.restore();
    g.fillStyle = sh.body; g.fillRect(x, y, w, h); g.fillStyle = sh.top; g.fillRect(x, y, w, 3); g.fillStyle = sh.face; g.fillRect(x, y + h - 7, w, 7); g.fillStyle = sh.inside; g.fillRect(x + 3, y + 3, w - 6, h - 10);
    const hz = w >= h, len = hz ? w : h - 7, across = hz ? h - 10 : w - 6; let p = 8;
    while (p < len - 10) { const th = r.int(4, 8), de = across - r.int(0, 5); if (r.chance(0.07)) { p += 5; continue; } g.fillStyle = r.pick(theme.books); if (hz) g.fillRect(x + p, y + 3 + across - de, th - 1, de); else g.fillRect(x + 3 + across - de, y + p, de, th - 1); p += th; }
    g.strokeStyle = sh.rim; g.lineWidth = 1.5; g.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
  }
  for (const [x, y] of lamps) { const L = theme.lamp; g.strokeStyle = L.base; g.lineWidth = 1.5; g.fillStyle = L.brass; for (const q of [[-8, -19, 16, 8], [-12, -7, 24, 5]]) { g.beginPath(); g.rect(x + q[0], y + q[1], q[2], q[3]); g.fill(); g.stroke(); } g.fillStyle = L.bulb; g.beginPath(); g.ellipse(x, y - 0.5, 9, 2.2, 0, 0, TAU); g.fill(); }
  g.strokeStyle = theme.wall; g.lineWidth = 10; g.strokeRect(0, 0, W, Ht);
  return c;
}
/** The tide input for a room: `at(x, y)` gives the level at which a spot floods. */
function tideFor(W, Ht, shelves, at) {
  const cols = Math.ceil(W / CELL), rows = Math.ceil(Ht / CELL), depth = new Uint8Array(cols * rows), solid = new Uint8Array(cols * rows);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const px = (x + 0.5) * CELL, py = (y + 0.5) * CELL, i = y * cols + x; solid[i] = shelves.some(([a, b, w, h]) => px > a && px < a + w && py > b && py < b + h) ? 1 : 0; depth[i] = at(px, py); }
  return S.makeTide({ w: W, h: Ht, cell: CELL, cols, rows, depth, solid });
}
let punch = null; const glows = {};
function radial(col, mid) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, col); if (mid) q.addColorStop(0.5, mid); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return c; }
function lightRoom(ctx, R, px, py, time, boss) {
  punch ||= radial('rgba(255,255,255,1)', 'rgba(255,255,255,0.55)');
  const c = R.lc ||= document.createElement('canvas'); if (c.width !== R.W >> 1) { c.width = R.W >> 1; c.height = R.H >> 1; }
  const g = c.getContext('2d'); g.globalCompositeOperation = 'copy'; g.globalAlpha = 0.8; g.fillStyle = 'rgb(6,4,18)'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'destination-out';
  const L = (x, y, r, a) => { g.globalAlpha = a; g.drawImage(punch, (x - r) / 2, (y - r) / 2, r, r); };
  for (const [x, y] of R.lamps) L(x, y, 170 + Math.sin(time * 3 + x) * 4, 0.8);
  if (px !== null) L(px, py, 230, 1); if (boss) L(boss.x, boss.y, 160, 0.7);
  g.globalAlpha = 1; ctx.drawImage(c, 0, 0, R.W, R.H);
  const col = R.theme.lamp.glow, G = glows[col] ||= radial(col); ctx.globalCompositeOperation = 'lighter';
  for (const [x, y] of R.lamps) { ctx.globalAlpha = 0.5; ctx.drawImage(G, x - 90, y - 90, 180, 180); ctx.globalAlpha = 0.22; ctx.drawImage(G, x - 42, y - 42, 84, 84); }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
const heroes = new WeakMap();
function hero(ctx, key, x, y, aim, dt) {
  let m = heroes.get(key); if (!m) heroes.set(key, m = makeCourier());
  stepCourier(m, dt, { x, y, vx: 0, vy: 0, aim }, !reduced());
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x, y + 12, 23, 10, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(243,230,200,0.65)'; ctx.lineWidth = 2.5; ctx.stroke();
  drawCourier(ctx, { x, y }, poseOf(m, aim, !reduced()), 0, false, 1.3);
}
/** A canvas showing `W` x `Ht` world px at the phone's own scale (times `zoom`), and a frame function. */
function stage(cv, W, Ht, zoom = 1) { const dpr = Math.max(2, Math.min(3, window.devicePixelRatio || 1)); cv.style.width = `${W * SCALE * zoom}px`; cv.width = Math.round(W * SCALE * zoom * dpr); cv.height = Math.round(Ht * SCALE * zoom * dpr); cv.style.aspectRatio = `${W} / ${Ht}`; const ctx = cv.getContext('2d'); return (fn) => { const s = cv.width / W; ctx.setTransform(s, 0, 0, s, 0, 0); fn(ctx); }; }
const frames = []; let clock = 0, last = 0;
function run() { const step = (now) => { const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; if (window.__hold === undefined) { clock += dt; for (const f of frames) if (visible(f.cv)) f(clock, dt); } requestAnimationFrame(step); }; requestAnimationFrame(step); }
if (IN_BROWSER) window.__shot = (t, ids) => { window.__hold = clock = t; for (const f of frames) if (ids.includes(f.cv.id)) f(t, 0.016); };   // screenshots: stop the clock and draw only these canvases, once
const visible = (cv) => { const b = cv.getBoundingClientRect(); return b.bottom > -80 && b.top < innerHeight + 80; };
const frame = (cv, fn) => { fn.cv = cv; frames.push(fn); };

// ---------------------------------------------------------------- the two looks that are not in src/art/sunken.js (rough, enough to compare)
const WL = [Math.cos(LIGHT), Math.sin(LIGHT)];
/** Where the body runs in each state: points from the water to the head, and the head's place and tilt. */
function bend(e, m, time) {
  const w = m ? Math.sin(time * 2) : 0, s = e.state, k = e.k || 0, up = s === 'rise' ? k : s === 'dive' ? 1 - k : 1, P = [];
  if (s === 'under') { for (let i = 13; i >= 0; i--) P.push([e.x + i * 24 * e.d * -1, e.y + (m ? Math.sin(time * 3.4 - i * 0.6) : Math.sin(i * 0.6)) * 18 * Math.min(1, i / 4)]); return { P, h: [e.x, e.y, 0], up }; }
  if (s === 'lunge') { const n = Math.max(2, Math.ceil(e.go / 26)); for (let i = 0; i <= n; i++) P.push([e.x - e.d * e.go * (1 - i / n), e.y]); return { P, h: [e.x, e.y, 0], up }; }
  const back = s === 'warnLunge' ? -50 : 0, top = s === 'warnLunge' ? 74 : 104;
  for (let i = 0; i <= 6; i++) { const t = i / 6; P.push([e.x + e.d * (Math.sin(t * Math.PI) * -34 + back * t + w * 4 * t), e.y + 18 - top * t * up]); }
  return { P, h: [P[6][0] + e.d * 30, P[6][1] - 6, s === 'warnLunge' ? -0.12 : w * 0.05], up };
}
const inkHead = (open) => spr(`lb|h${open}`, 96, (g) => {
  const c = '#8f2350'; toon(g, (q) => { q.moveTo(-58, 30); q.bezierCurveTo(-74, -30, -30, -66, 16, -58); q.bezierCurveTo(70, -52, 88, -14, 78, 8); q.quadraticCurveTo(46, 4, 34, open ? 14 : 20); q.quadraticCurveTo(44, open ? 34 : 26, 74, open ? 44 : 24); q.bezierCurveTo(50, 66, 0, 60, -20, 52); q.quadraticCurveTo(-34, 74, -42, 54); q.quadraticCurveTo(-52, 60, -58, 30); q.closePath(); }, c, { cx: 4, cy: -4, rx: 74, ry: 58 }, WL, 6);
  if (open) { fillEll(g, 56, 26, 26, 12, '#30061a'); for (const x of [44, 58, 72]) tPoly(g, [[x - 4, 8], [x + 4, 8], [x, 24]], '#fff6ea', WL, 3); }
  for (const [x, n] of [[-42, 26], [-16, 34], [8, 24]]) { stroke(g, [[x, 52], [x, 52 + n]], INK, 13); stroke(g, [[x, 50], [x, 50 + n]], c, 8); }
  fillEll(g, 22, -22, 29, 27, INK); fillEll(g, 22, -22, 25, 23, '#fff0a8'); fillEll(g, 26, -18, 20, 18, '#fffbe2');
});
const pageBit = (i) => spr(`lb|p${i}`, 15, (g) => { g.rotate(i * 1.3); tBox(g, -8, -10, 16, 20, 1, '#ffd9cc', WL); for (const y of [-4, 1]) stroke(g, [[-4, y], [4, y]], '#c9586e', 1.4); });
function livingInk(ctx, e, m, time, tell) {
  const B = bend(e, m, time), under = e.state === 'under', col = under ? '#3a0c2a' : '#8f2350';
  if (!tell) {
    const line = (c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); B.P.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); };
    line(under ? '#8f2350' : INK, 62); line(col, 54); if (!under) { ctx.save(); ctx.translate(-10, -8); line('#b8386a', 12); ctx.restore(); }
    B.P.forEach(([x, y], i) => { if (i % 2) put(ctx, pageBit(i % 4), x, y, under ? 0.6 : 1); });
    if (under) return;
    if (e.state !== 'lunge') { ctx.fillStyle = '#5a1236'; ctx.strokeStyle = '#ff6f8e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(e.x, e.y + 22, 62 + (m ? Math.sin(time * 3) * 4 : 0), 17, 0, 0, TAU); ctx.fill(); ctx.stroke(); for (const [ox, a] of [[-150, 1], [-90, 0.7]]) { ctx.save(); ctx.translate(e.x + ox * e.d, e.y + 18); ctx.scale(e.d, B.up); for (const [c, w] of [[INK, 38], ['#8f2350', 30]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-8, -60 * a, 20 + (m ? Math.sin(time * 2 + ox) * 10 : 0), -84 * a); ctx.stroke(); } ctx.restore(); } }
  }
  ctx.save(); ctx.translate(B.h[0], B.h[1]); ctx.scale(e.d, 1); ctx.rotate(B.h[2]); ctx.globalAlpha = B.up;
  if (under) { fillEll(ctx, 8, 0, 11, 9, '#fff0a8'); fillEll(ctx, 11, 0, 4, 6, INK); } else { if (tell) ctx.globalAlpha = 0.45 * B.up; put(ctx, inkHead(e.state === 'warnLunge' || e.state === 'lunge' ? 1 : 0)); ctx.globalAlpha = B.up; if (tell) { fillEll(ctx, 22, -22, 25, 23, '#fff0a8'); } put(ctx, pupilSprite(23, e.state === 'up' ? INK : '#d8102e'), 30, -20); }
  ctx.restore();
}
const BK = ['#f0683c', '#ff9f86', '#e23a50', '#f5748c'];
const bookSeg = (i) => spr(`lc|b${i}`, 36, (g) => { tBox(g, -17, -27, 34, 54, 4, BK[i], WL); tBox(g, 9, -23, 8, 46, 1, '#ffe9dc', WL); for (const y of [-14, 14]) stroke(g, [[-14, y], [6, y]], '#ffe0b0', 3); });
const tomeHead = (open) => spr(`lc|h${open}`, 100, (g) => {
  const a = open ? 0.42 : 0.1; for (const s of [1, -1]) { g.save(); g.translate(-46, 0); g.rotate(s * a); if (s < 0) tBox(g, 0, -13, 116, 13, 2, '#ffe9dc', WL); else tBox(g, 0, 0, 108, 13, 2, '#ffe9dc', WL); for (let x = 12; x < 104; x += 14) tPoly(g, [[x, 0], [x + 12, 0], [x + 6, s * -13 * -1 * (open ? -1 : 0.2)]], '#fff6ee', WL, 2.4); tBox(g, -8, s < 0 ? -30 : 13, 126, 17, 6, s < 0 ? '#e23a50' : '#b8283e', WL); g.restore(); }
  for (const [x, y, r] of [[34, -56, 13], [2, -50, 17]]) { fillEll(g, x, y, r + 2.4, r + 2.4, INK); fillEll(g, x, y, r, r, '#fff0a8'); }
  stroke(g, [[-50, -20], [-50, 20]], INK, 16); stroke(g, [[-50, -18], [-50, 18]], '#ffe0b0', 9);
});
function bookSerpent(ctx, e, m, time, tell) {
  const B = bend(e, m, time), under = e.state === 'under';
  if (!tell) {
    ctx.save(); if (under) ctx.globalAlpha = 0.5;
    B.P.forEach(([x, y], i) => { const n = B.P[i + 1] || B.P[i], p = B.P[i - 1] || B.P[i]; ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(n[1] - p[1], n[0] - p[0])); put(ctx, bookSeg(i % 4), 0, 0, under ? 0.45 + i * 0.045 : 1); ctx.restore(); }); ctx.restore();
    if (!under && e.state !== 'lunge') for (const ox of [-150, -240]) for (let i = 0; i <= 6; i++) { const a = Math.PI * (1 - i / 6); ctx.save(); ctx.translate(e.x + (ox + Math.cos(a) * 42) * e.d, e.y + 20 - Math.sin(a) * 52 * B.up); ctx.rotate(-(a - Math.PI / 2) * e.d); put(ctx, bookSeg(i % 4), 0, 0, 0.72); ctx.restore(); }
  }
  ctx.save(); ctx.translate(B.h[0], B.h[1]); ctx.scale(e.d, 1); ctx.rotate(B.h[2]); ctx.globalAlpha = B.up;
  if (under) for (const y of [-9, 9]) fillEll(ctx, 8, y, 6, 5, '#fff0a8'); else { if (tell) ctx.globalAlpha = 0.45 * B.up; put(ctx, tomeHead(e.state === 'warnLunge' || e.state === 'lunge' ? 1 : 0)); ctx.globalAlpha = B.up; const c = e.state === 'up' ? INK : '#d8102e'; if (tell) for (const [x, y, r] of [[34, -56, 13], [2, -50, 17]]) fillEll(ctx, x, y, r, r, '#fff0a8'); put(ctx, pupilSprite(12, c), 38, -54); put(ctx, pupilSprite(15, c), 7, -48); }
  ctx.restore();
}
const LOOKS = [
  { id: 'A', theme: T2, stone: [196, 9, 14, 22] },
  { id: 'B', theme: { ...T2, lamp: { ...T2.lamp, bulb: '#d9ffd6', glow: 'rgba(130,230,150,0.55)' } }, stone: [140, 11, 13, 21], draw: livingInk, wash: 'rgba(40,120,60,0.22)' },
  { id: 'C', theme: { ...T2, lamp: { ...T2.lamp, bulb: '#fff1c8', glow: 'rgba(240,205,120,0.5)' } }, stone: [225, 16, 15, 23], draw: bookSerpent, wash: 'rgba(70,110,220,0.2)' },
];
const LOOP = [['under', 2.6], ['rise', 1.4], ['up', 1.6], ['warnLunge', 1], ['lunge', 0.6], ['dive', 0.6]], LOOP_T = LOOP.reduce((a, b) => a + b[1], 0);
function atLoop(loop, total, time) { let t = time % total; for (const [state, d] of loop) { if (t < d) return { state, t, k: t / d }; t -= d; } return { state: loop[0][0], t: 0, k: 0 }; }
function looksPage() {
  const W = 1000, Ht = 440, shelves = [[0, 0, 300, 60], [840, 330, 160, 60]];
  for (const L of LOOKS) for (const dim of [false, true]) {
    const cv = $(`#look-${L.id}-${dim ? 'dim' : 'lit'}`), R = { W, H: Ht, theme: L.theme, lamps: dim ? [] : [[430, 26]] }, bg = buildRoom(W, Ht, L.theme, L.stone, shelves, R.lamps), key = {}, show = stage(cv, W, Ht);
    const tide = tideFor(W, Ht, shelves, (x, y) => (Math.hypot((x - 420) / 1.9, y - 270) < 170 ? 1 : x < 800 || y < 90 ? 2 : 3));
    const wash = document.createElement('canvas'); wash.width = W; wash.height = Ht; if (L.wash) { const g = wash.getContext('2d'), n = { time: 0, motion: false }; S.drawTide(g, tide, { level: 2, dir: 0 }, n); g.globalCompositeOperation = 'source-atop'; g.fillStyle = L.wash; g.fillRect(0, 0, W, Ht); }
    frame(cv, (time, dt) => show((ctx) => {
      const m = !reduced(), a = atLoop(LOOP, LOOP_T, time), env = { time, motion: m, look: { x: 880, y: 230 } }, BX = 330, go = 400 * Math.min(1, a.k * 1.8);
      const x = a.state === 'under' ? mix(40, BX, a.k) : a.state === 'lunge' ? BX + go : BX, s = { level: 2, dir: 0, k: 0 }, e = { ...a, x, y: 280, r: 46, facing: 0, d: 1, go, phase: 2, level: 2, range: 400 };
      if (a.state === 'lunge') { e.k = Math.min(1, a.k * 1.8); e.base = { x: BX, y: 280 }; }
      ctx.drawImage(bg, 0, 0, W, Ht); S.drawTide(ctx, tide, s, env); if (L.wash) ctx.drawImage(wash, 0, 0);
      if (L.draw) L.draw(ctx, e, m, time, false); else S.drawInkmaw(ctx, e, env);
      hero(ctx, key, 880, 230, Math.PI, dt); lightRoom(ctx, R, dim ? null : 880, 230, time, dim || a.state === 'under' ? null : { x: x + 40, y: 220 });
      if (L.draw) { S.drawTideTell(ctx, tide, s, env); if (a.state === 'warnLunge') { ctx.fillStyle = 'rgba(255,77,94,0.2)'; ctx.strokeStyle = '#ff4d5e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(BX, 234, 400, 92, 46); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.roundRect(BX, 234, 400 * a.k, 92, 40); ctx.fill(); } L.draw(ctx, e, m, time, true); } else { S.drawTideTell(ctx, tide, s, env); S.drawInkmawTell(ctx, e, env); }
    }));
  }
  run();
}

// ---------------------------------------------------------------- the pose page
const LABEL = { up: 'head up', under: 'under water', rise: 'rising', dive: 'going down', warnLunge: 'lunge warning', lunge: 'lunge', warnSweep: 'tail warning', sweep: 'tail sweep', warnSpit: 'spit warning', spit: 'spit ink', hit: 'hit', stuck: 'stuck on dry floor', defeated: 'defeated' };
const DUR = { rise: 1.6, dive: 0.7, warnLunge: 1.1, lunge: 0.4, warnSweep: 1.1, sweep: 0.6, warnSpit: 1.2, spit: 1.1, hit: 0.5, defeated: 2.4 };
const buttons = (box, list, get, set) => { const draw = () => { for (const b of box.children) b.setAttribute('aria-pressed', String(b.dataset.v === String(get()))); }; for (const [v, n] of list) { const b = document.createElement('button'); b.textContent = n; b.dataset.v = v; b.onclick = () => { set(v); draw(); }; box.append(b); } draw(); };
/** One Inkmaw state acted out around (cx, cy) as the game would hand it over. */
function act(state, u, cx, cy, d, phase, level) {
  const D = DUR[state], t = D ? u % (D + 0.7) : u, k = D ? Math.min(1, t / D) : undefined, a = d > 0 ? 0 : Math.PI, e = { x: cx, y: cy, r: 46, state, t, k, facing: a, phase, level: state === 'stuck' ? 0 : level }, more = { globs: [], pools: [] };
  if (state === 'under') { e.x = cx + d * 110; }
  if (state === 'lunge' || state === 'warnLunge') { const bx = cx - d * 90; e.range = 330; e.x = bx; if (state === 'lunge') { e.x = bx + d * 330 * k; e.base = { x: bx, y: cy }; } }
  if (state.endsWith('weep')) { e.tail = { x: cx + d * 120, y: cy + 30 }; e.sweepR = 190; e.x = cx - d * 70; }
  if (state.endsWith('pit')) { e.x = cx - d * 90; e.targets = [[150, 40], [220, -30], [235, 80]].map(([x, y]) => ({ x: cx + d * x, y: cy + y, r: 34 })); if (state === 'spit') { const f = clamp01(t / 0.55); for (const p of e.targets) if (f < 1) more.globs.push({ x0: e.x + d * 120, y0: cy - 80, x: p.x, y: p.y, k: f }); else more.pools.push({ ...p, t: t - 0.55, k: 0.1 }); } }
  if (state === 'stuck') e.x = cx + d * 130;
  return [e, more];
}
const inkFloor = (ctx, more, env) => { for (const p of more.pools) S.drawInkPool(ctx, p, env); };
const inkOver = (ctx, more, env) => { for (const p of more.pools) S.drawInkPoolTell(ctx, p, env); for (const g of more.globs) S.drawInkGlob(ctx, g, env); };
const SMALL = [
  ['Coin', S.drawCoin, S.drawCoinTell, [['rolling', {}], ['hit', { flash: 1 }], ['elite', { elite: true }]], 7],
  ['Eel', S.drawEel, S.drawEelTell, [['under', { ph: 'under' }], ['rising', { ph: 'rise' }], ['up', { ph: 'up' }], ['spits', { ph: 'up', fired: true }], ['dives', { ph: 'dive' }], ['hit', { ph: 'up', flash: 1 }], ['elite', { ph: 'up', elite: true }], ['elite warns', { ph: 'up', elite: true, shootT: 0.2 }]], 13],
  ['Boat', S.drawBoat, S.drawBoatTell, [['drifting', {}], ['about to drop', { dropT: 0.3 }], ['drops', { dropFlash: 0.2 }], ['hit', { flash: 1 }], ['elite', { elite: true }], ['elite warns', { elite: true, shootT: 0.2 }]], 12],
];
function smallOne(name, st, time, x, y) {
  const u = time % 1, e = { x, y, t: time, vs: VS, ...st }; if (st.ph === 'rise') e.phT = 0.6 * (1 - u); if (st.ph === 'dive') e.phT = 0.4 * (1 - u); if (st.dropFlash) e.dropFlash = 0.35 * (1 - u); return e;
}
function posesPage() {
  const stone = [196, 9, 14, 22], sel = { state: 'up', phase: 2, at: 0, level: 2, dir: 0, move: 'hold', small: 'up' };
  // 1. the whole room
  const W = 1470, Ht = 679, lamps = [[26, 210], [W - 26, 210], [W / 2, 26], [W / 2, Ht - 26]], shelves = [[180, 120, 60, 180], [240, 120, 180, 60], [1050, 120, 180, 60], [1230, 120, 60, 180], [300, 480, 240, 60], [930, 480, 240, 60]];
  const R = { W, H: Ht, theme: T2, lamps }, bg = buildRoom(W, Ht, T2, stone, shelves, lamps), key = {}; let show = stage($('#room'), W, Ht);
  const tide = tideFor(W, Ht, shelves, (x, y) => { const q = Math.hypot((x - 640) / 2.4, y - 330); if (Math.hypot((x - 1180) / 1.5, y - 345) < 62 || Math.hypot((x - 90) / 1.2, y - 590) < 80) return 0; return q < 130 ? 1 : q < 245 ? 2 : 3; });
  $('#tiny').addEventListener('change', () => { show = stage($('#room'), W, Ht, on('#tiny') ? 667 / 844 : 1); });
  const quick = (l) => { sel.level = +l; sel.move = 'hold'; };
  buttons($('#levels'), S.TIDE_LEVELS.map((n, i) => [i, n]), () => sel.level, quick);
  buttons($('#moves'), [['hold', 'hold still'], ['rise', 'rising'], ['fall', 'falling']], () => sel.move, (v) => { sel.move = v; sel.mt = clock; if (v === 'rise' && sel.level === 3) sel.level = 2; if (v === 'fall' && sel.level === 0) sel.level = 1; for (const b of $('#levels').children) b.setAttribute('aria-pressed', String(+b.dataset.v === sel.level)); });
  buttons($('#states'), S.INKMAW_STATES.map((s) => [s, LABEL[s]]), () => sel.state, (v) => { sel.state = v; sel.at = clock; }); buttons($('#phases'), [[1, 'phase 1'], [2, 'phase 2'], [3, 'phase 3']], () => sel.phase, (v) => { sel.phase = +v; });
  window.__set = (o) => Object.assign(sel, { at: 0, mt: 0 }, o);
  const DECOR = [[1000, 330], [1120, 420], [620, 560], [820, 200]];
  frame($('#room'), (time, dt) => show((ctx) => {
    const m = !reduced(), px = 1010, py = 390, env = { time, motion: m, look: { x: px, y: py }, playing: true }, dir = sel.move === 'rise' ? 1 : sel.move === 'fall' ? -1 : 0, noise = +$('#noise').value / 100;
    const s = { level: sel.level, dir, k: dir ? Math.min(1, ((time - (sel.mt || 0)) % 3.6) / 3) : 0, noise }, [e, more] = act(sel.state, time - sel.at, 560, 330, 1, sel.phase, sel.level);
    const wetL = (x, y) => { const i = Math.floor(y / CELL) * tide.cols + Math.floor(x / CELL), d = tide.depth[i]; return d && d <= sel.level ? sel.level - d + 1 : 0; };
    const small = [['Coin', {}, 940, 250, 7], ['Coin', {}, 1090, 300, 7], ['Eel', { ph: 'up', fired: true }, 720, 500, 13], ['Eel', { ph: 'rise' }, 880, 130, 13], ['Boat', { dropT: 0.3 }, 900, 440, 12], ['Boat', {}, 760, 190, 12]].map(([n, st, x, y, r]) => [SMALL.find((q) => q[0] === n), { ...smallOne(n, st, time, x, y), r }]);
    ctx.drawImage(bg, 0, 0, W, Ht); S.drawTide(ctx, tide, s, env); inkFloor(ctx, more, env);
    for (const [x, y] of DECOR) { ctx.fillStyle = INK; ctx.fillRect(x - 6.5, y - 8.5, 13, 17); ctx.fillStyle = '#ff3b4e'; ctx.fillRect(x - 5, y - 7, 10, 14); fillEll(ctx, x + 40, y + 10, 7.5, 7.5, INK); fillEll(ctx, x + 40, y + 10, 6, 6, '#ffd54a'); }   // an enemy page and a fine on the floor, to check they read
    for (const [q, c] of small) { q[1](ctx, c, env); if (q[0] === 'Coin') S.drawWade(ctx, { x: c.x, y: c.y, r: 9 }, wetL(c.x, c.y), env); }
    S.drawInkmaw(ctx, e, env); hero(ctx, key, px, py, Math.atan2(e.y - py, e.x - px), dt); S.drawWade(ctx, { x: px, y: py, r: 17 }, wetL(px, py), env);
    if (!on('#lights')) lightRoom(ctx, R, px, py, time, sel.state === 'under' ? null : e);
    S.drawTideTell(ctx, tide, s, env); for (const [q, c] of small) q[2](ctx, c, env); S.drawInkmawTell(ctx, e, env); inkOver(ctx, more, env);
    S.drawTideGauge(ctx, 40, 36, s, env);
  }));
  // 2. every Inkmaw pose
  const CW = 650, CH = 330, N = 3, cols = N, rowsN = Math.ceil(S.INKMAW_STATES.length / N), sw = CW * cols, sh = CH * rowsN, flat = tideFor(sw, sh, [], () => 1), sbg = buildRoom(sw, sh, T2, stone, [], []), SR = { W: sw, H: sh, theme: T2, lamps: [] }, show2 = stage($('#sheet'), sw, sh);
  frame($('#sheet'), (time) => show2((ctx) => {
    const m = !reduced(), d = on('#left') ? -1 : 1, all = S.INKMAW_STATES.map((st, i) => { const cx = CW * (i % N) + CW / 2 + 50 * d, cy = CH * Math.floor(i / N) + 220; return [act(st, time, cx, cy, d, sel.phase, 2), { time, motion: m, look: { x: cx + 300 * d, y: cy + 20 } }]; });
    ctx.drawImage(sbg, 0, 0, sw, sh); S.drawTide(ctx, flat, { level: 2 }, all[0][1]); const si = S.INKMAW_STATES.indexOf('stuck'); ctx.drawImage(sbg, (si % N) * CW * 2, Math.floor(si / N) * CH * 2, CW * 2, CH * 2, (si % N) * CW, Math.floor(si / N) * CH, CW, CH);
    for (const [[, more], env] of all) inkFloor(ctx, more, env); for (const [[e], env] of all) S.drawInkmaw(ctx, e, env); if (on('#dim')) lightRoom(ctx, SR, null, 0, time);
    for (const [[e, more], env] of all) { S.drawInkmawTell(ctx, e, env); inkOver(ctx, more, env); }
    ctx.font = '600 19px "Atkinson Hyperlegible", system-ui, sans-serif'; ctx.textAlign = 'left'; S.INKMAW_STATES.forEach((st, i) => { ctx.fillStyle = 'rgba(3,18,26,0.75)'; const x = CW * (i % N) + 8, y = CH * Math.floor(i / N) + 8; ctx.fillRect(x, y, ctx.measureText(LABEL[st]).width + 16, 28); ctx.fillStyle = '#e8fbff'; ctx.fillText(LABEL[st], x + 8, y + 20); });
  }));
  // 3. the four water levels side by side
  { const w = 360, h = 300, show3 = stage($('#tides'), w * 4, h), sv = [[180, 60, 120, 60]], b = buildRoom(w, h, T2, stone, sv, []), td = tideFor(w, h, sv, (x, y) => (x + y * 0.4 > 110 ? 1 : 0)), k2 = [{}, {}, {}, {}];
    frame($('#tides'), (time, dt) => show3((ctx) => { const env = { time, motion: !reduced(), look: { x: 0, y: 150 } }; for (let l = 0; l < 4; l++) { ctx.save(); ctx.translate(l * w, 0); ctx.beginPath(); ctx.rect(0, 0, w - 6, h); ctx.clip(); ctx.drawImage(b, 0, 0, w, h); S.drawTide(ctx, td, { level: l }, env); hero(ctx, k2[l], 130, 190, 0, dt); S.drawWade(ctx, { x: 130, y: 190, r: 17 }, l, env); const e = { ...smallOne('Boat', {}, time, 260, 210), r: 12 }; S.drawBoat(ctx, e, env); if (on('#dim')) { lightRoom(ctx, { W: w, H: h, theme: T2, lamps: [], lc: (b.lc ||= document.createElement('canvas')) }, 130, 190, time); } S.drawTideTell(ctx, td, { level: l }, env); S.drawTideGauge(ctx, 12, 14, { level: l, noise: l / 3 }, env); ctx.restore(); } })); }
  // 4. coin, eel, boat: phone size and three times that
  for (const [name, draw, tell, states] of SMALL) for (const zoom of [1, 3]) { const n = states.length, c = 84, h = 74, cv = $(`#${name.toLowerCase()}-${zoom}`), b = buildRoom(c * n, h, T2, stone, [], []), sh2 = stage(cv, c * n, h, zoom), td = tideFor(c * n, h, [], () => 1), R4 = { W: c * n, H: h, theme: T2, lamps: [] };
    frame(cv, (time) => sh2((ctx) => { const env = { time, motion: !reduced(), playing: true, look: { x: on('#left') ? -900 : c * n + 900, y: 60 } }; ctx.drawImage(b, 0, 0, c * n, h); if (name !== 'Coin') S.drawTide(ctx, td, { level: 2 }, env); const es = states.map(([, st], i) => smallOne(name, st, time + i * 0.13, c * (i + 0.5), h / 2 + 5)); for (const e of es) draw(ctx, e, env); if (on('#dim')) lightRoom(ctx, R4, null, 0, time); for (const e of es) tell(ctx, e, env); })); }
  $('#squint').addEventListener('change', (ev) => document.body.classList.toggle('squint', ev.target.checked));
  run();
}
if (IN_BROWSER) { if ($('#look-A-lit')) looksPage(); if ($('#room')) posesPage(); }

// ======================================================================
// Node half
// ======================================================================
const CSS = `:root{color-scheme:dark;--bg:#06222b;--ink:#e8fbff;--mid:#0b3442;--foam:#a9ecee;--dim:#a3c9d1}
*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 "Atkinson Hyperlegible",system-ui,sans-serif;overflow-x:clip}
.band{padding-block:clamp(20px,3vw,40px);padding-left:max(4vw,16px,env(safe-area-inset-left,0px));padding-right:max(4vw,16px,env(safe-area-inset-right,0px))}.band.alt{background:var(--mid)}
h1,h2{font-family:"Grenze Gotisch",Georgia,serif;font-weight:600;line-height:1.05;margin:0;text-wrap:balance}h1{font-size:clamp(36px,6vw,52px)}h2{font-size:32px}p{margin:.5em 0;max-width:66ch}
canvas{display:block;max-width:100%;height:auto;background:#03121a;border-radius:6px}.row{display:flex;flex-wrap:wrap;gap:14px;margin-top:14px}figure{margin:0;max-width:100%}figcaption{font-size:14px;color:var(--dim);margin-top:4px}
label.sw{display:inline-flex;align-items:center;gap:10px;min-height:44px;margin-right:22px;cursor:pointer}input[type=checkbox]{width:22px;height:22px;accent-color:var(--foam)}input[type=range]{width:180px;height:44px;accent-color:var(--foam)}
button{font:inherit;color:var(--ink);background:#15505f;border:0;border-radius:8px;min-height:44px;padding:0 14px;cursor:pointer}button[aria-pressed=true]{background:var(--foam);color:#06222b}button:hover{filter:brightness(1.12)}:focus-visible{outline:3px solid #fff;outline-offset:2px}
.btns{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.wide{overflow-x:auto;margin-top:12px}.wide canvas{max-width:none}.squint canvas{filter:blur(2.5px)}.bar{position:sticky;top:env(safe-area-inset-top,0px);z-index:2;background:var(--bg);padding-block:4px}`;
const FONTS = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible&family=Grenze+Gotisch:wght@600&display=swap">';
const head = (title, about) => `<title>${title}</title>\n<meta name="claude:search" content="${about}">\n<meta name="claude:viewport-fit-sides" content="cover">\n${FONTS}\n<style>${CSS}</style>`;
const sw = (id, t) => `<label class="sw"><input type="checkbox" id="${id}">${t}</label>`;
const SAY = {
  A: ['A. The old eel', 'A real eel, and an old one: torn-page eyebrows and beard, pen-nib teeth, ink-pink whiskers, drowned books growing down his back like fins. Cold blue lamps, clear teal water.'],
  B: ['B. The Living Ink', 'No bones at all: a column of wet ink with one huge eye and pages stuck in it. He stands in his own spill. Green lamps, murky water.'],
  C: ['C. The Bound Serpent', 'Built entirely from hardbacks. The head is a giant book whose covers are the jaws. Amber lamps, inky blue water.'],
};
const looksHtml = `${head('Three Inkmaw looks', 'Three moving art directions for Old Inkmaw, the giant eel boss of the flooded library in the arcade game Overdue, each lit and dim at real phone size, with a recommended pick. A picture comparison page.')}
<div class="band"><h1>Who lives under the wrecked library?</h1><p>Pick: <b>A, the old eel</b>. Old Inkmaw is the only one that reads as an eel, as old and as made of books, all at phone size.</p><p>All three run the same loop: swim under water, rise, look, warn, lunge, go down. B and C are rough versions, drawn far enough to compare. The water shape is shared; only its colour changes.</p>${sw('still', 'Reduced motion')}</div>
${['A', 'B', 'C'].map((k, i) => `<section class="band${i % 2 ? '' : ' alt'}"><h2>${SAY[k][0]}</h2><p>${SAY[k][1]}</p><div class="row"><figure><canvas id="look-${k}-lit"></canvas><figcaption>By a lamp and your lantern</figcaption></figure><figure><canvas id="look-${k}-dim"></canvas><figcaption>Far from any light</figcaption></figure></div></section>`).join('\n')}`;
const posesHtml = `${head('Sunken Stacks preview', 'A moving preview of the art for The Sunken Stacks, book 2 of the game Overdue: the giant eel boss Old Inkmaw with a button for every pose, the rising and falling tide in four levels with its gauge, and the redrawn coin, eel and paper boat.')}
<div class="band"><h1>The Sunken Stacks, moving</h1><p>Old Inkmaw, the tide, and the coin, eel and boat in the new look. Everything is at real phone size unless it says otherwise. Eyes, warnings and the water's edge sit on top of the dark.</p></div>
<div class="band bar">${sw('still', 'Reduced motion')}${sw('dim', 'Sheets in the dark')}${sw('left', 'Face left')}${sw('squint', 'Squint')}</div>
<section class="band alt"><h2>In the room</h2><div class="btns" id="states"></div><div class="btns" id="phases"></div><div class="btns" id="levels"></div><div class="btns" id="moves"></div><label class="sw">Noise <input type="range" id="noise" min="0" max="100" value="60"></label>${sw('tiny', 'Small phone (667 x 331)')}${sw('lights', 'Lighting off')}<div class="wide"><canvas id="room"></canvas></div><p>The red pages and gold fines on the floor are today's, to check that they still read through the water.</p></section>
<section class="band"><h2>Every pose</h2><p>The phase buttons above change these too: more of him is out, and his eyes turn red, as the water gets deeper.</p><div class="wide"><canvas id="sheet"></canvas></div></section>
<section class="band alt"><h2>Four water levels</h2><p>Dry, ripple, knee-high, flood. The gauge shows the level; the green chevrons under the arrow are your noise.</p><div class="wide"><canvas id="tides"></canvas></div></section>
${SMALL_HTML()}`;
function SMALL_HTML() { return [['Coin', 'rolling, hit, elite'], ['Eel', 'under, rising, up, spits, dives, hit, elite, elite warns'], ['Boat', 'drifting, about to drop, drops, hit, elite, elite warns']].map(([n, w], i) => `<section class="band${i % 2 ? ' alt' : ''}"><h2>${n}</h2><p>Left to right: ${w}. Phone size, then three times bigger.</p><div class="wide"><canvas id="${n.toLowerCase()}-1"></canvas></div><div class="wide"><canvas id="${n.toLowerCase()}-3"></canvas></div></section>`).join('\n'); }

async function shots(out, join) {   // independent pages side by side; each picture is drawn once with the clock stopped
  const { chromium } = await import('playwright'), b = await chromium.launch(), only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');
  const page = async (file, fn) => { const p = await b.newPage({ viewport: { width: 1760, height: 1000 }, deviceScaleFactor: 2 }), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.addInitScript(() => { window.__hold = 0; }); await p.goto(`file://${join(out, `${file}.html`)}`, { waitUntil: 'domcontentloaded' }); await fn(p, async (id, t, name) => { await p.evaluate(([v, i]) => window.__shot(v, [i]), [t, id]); await p.locator(`#${id}`).screenshot({ path: join(out, `${name}.png`) }); }); if (errs.length) throw new Error(`page errors: ${errs.slice(0, 3).join(' / ')}`); await p.close(); };
  const ROOMS = [['rise-warn', { state: 'rise', phase: 2, level: 2, move: 'hold' }, 0.7], ['rise-out', { state: 'rise', phase: 2, level: 2, move: 'hold' }, 1.15], ['up-flood', { state: 'up', phase: 3, level: 3, move: 'hold' }, 1.2], ['lunge-warn', { state: 'warnLunge', phase: 2, level: 2, move: 'hold' }, 0.8], ['sweep-warn', { state: 'warnSweep', phase: 2, level: 2, move: 'hold' }, 0.8], ['spit-warn-rising', { state: 'warnSpit', phase: 1, level: 1, move: 'rise' }, 0.9], ['under-falling', { state: 'under', phase: 2, level: 3, move: 'fall' }, 1.3], ['stuck-dry', { state: 'stuck', phase: 3, level: 0, move: 'hold' }, 1.2]];
  const room = (w) => page('preview', async (p, shot) => { if (w === 667) await p.check('#tiny'); for (const [n, o, t] of ROOMS) { await p.evaluate((v) => window.__set(v), o); await shot('room', t, `room-${w}-${n}`); await p.check('#squint'); await shot('room', t, `room-${w}-${n}-squint`); await p.uncheck('#squint'); } });
  const sheets = (ids) => page('preview', async (p, shot) => { for (const [mode, id] of [['lit'], ['dark', '#dim'], ['still', '#still'], ['left', '#left'], ['squint', '#squint']]) { if (id) await p.check(id); for (const c of ids) await shot(c, 0.6, `${c}-${mode}`); if (id) await p.uncheck(id); } });
  const jobs = { looks: () => page('looks', async (p, shot) => { for (const [n, t] of [['under', 1.8], ['up', 4.2], ['warn', 5.8], ['lunge', 6.3]]) for (const k of 'ABC') for (const l of ['lit', 'dim']) await shot(`look-${k}-${l}`, t, `look-${n}-${k}-${l}`); }), room844: () => room(844), room667: () => room(667), sheet: () => sheets(['sheet']), small: () => sheets(['tides', 'coin-3', 'eel-3', 'boat-3', 'coin-1', 'eel-1', 'boat-1']) };
  await Promise.all(Object.entries(jobs).filter(([n]) => !only || only.some((o) => n.startsWith(o))).map(([, f]) => f())); await b.close();
}

async function node() {
  const { build } = await import('esbuild'), { mkdir, writeFile } = await import('node:fs/promises'), { fileURLToPath } = await import('node:url'), { join, resolve } = await import('node:path');
  const self = fileURLToPath(import.meta.url), root = resolve(self, '../../..'), out = join(root, 'art-shots/sunken');
  await mkdir(out, { recursive: true });
  const js = (await build({ entryPoints: [self], bundle: true, format: 'iife', minify: true, write: false, target: 'es2021', logLevel: 'error', external: ['esbuild', 'playwright', 'node:*'], define: { 'import.meta.url': '""' } })).outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const pages = { looks: looksHtml, preview: posesHtml };
  for (const [n, h] of Object.entries(pages)) await writeFile(join(out, `${n}.html`), `${h}\n<script>\n${js}\n</script>\n`);
  if (process.argv.includes('--shots')) await shots(out, join);
  console.log('wrote', Object.keys(pages).map((n) => join(out, `${n}.html`)).join(' '));
}
if (!IN_BROWSER) node().catch((err) => { console.error(err); process.exit(1); });
