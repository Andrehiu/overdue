// The Western art preview (dev only). One file, two halves: Node builds the pages and takes screenshots, the browser half draws them.
//   node scripts/art/western-preview.mjs                 # writes art-shots/western/looks.html and preview.html (single files, gitignored)
//   node scripts/art/western-preview.mjs --shots         # ...and screenshots, normal and squinted, at 844x390 and 667x331
import * as W from '../../src/art/western.js';
import { plankL } from '../../src/themes.js';
import { registerArt, drawCover as shelfCover, drawSpine as shelfSpine, drawPicture } from '../../src/art/shelf.js';
import { Rng, hashString } from '../../src/util.js';
import { TAU, INK, LIGHT, spr, toon, tEll, tBox, tPoly, fillEll, stroke, eyeWhite, pupilSprite } from '../../src/toon.js';
import { makeCourier, stepCourier, poseOf, courierEvent } from '../../src/courier-motion.js';
import { drawCourier } from '../../src/courier-art.js';

const IN_BROWSER = typeof window !== 'undefined';

// ======================================================================
// Browser half: a room lit exactly like the game's (numbers copied from render.js: 0.8 dark, 170 px lamp pools, 230 px lantern)
// ======================================================================
const SCALE = 844 / 1470, VS = 1.2;   // story rooms on an 844x390 phone, and the 20% bigger enemies there
const $ = (s, r = document) => r.querySelector(s);
const reduced = () => $('#still')?.checked;
const put = (ctx, c, x = 0, y = 0, s = 1) => ctx.drawImage(c, x - c.half * s, y - c.half * s, c.half * 2 * s, c.half * 2 * s);

function buildRoom(Wd, Ht, theme, hue, rug, shelves, lamps, seed = 'western', decals = []) {
  const c = document.createElement('canvas'); c.width = Wd * 2; c.height = Ht * 2;
  const g = c.getContext('2d'); g.scale(2, 2);
  const r = new Rng(hashString(seed)), sat = hue < 10 || hue > 60 ? 18 : 35, ph = 18;
  for (let y = 0; y < Ht; y += ph) { let x = -r.int(0, 120); while (x < Wd) { const len = r.int(90, 210); g.fillStyle = `hsl(${hue} ${sat}% ${plankL(r.int(16, 23))}%)`; g.fillRect(x, y, len, ph); g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, len, ph); x += len; } }
  if (rug) { const [x, y, w, h, col] = rug; g.fillStyle = col; g.fillRect(x, y, w, h); g.strokeStyle = theme.floor.rugLine || '#c9a227'; g.lineWidth = 3; g.strokeRect(x + 6, y + 6, w - 12, h - 12); }
  for (const [k, x, y, s] of decals) W.drawFloorDecal(g, k, x, y, s);
  const sh = theme.shelf;
  for (const [x, y, w, h] of shelves) {
    g.save(); g.shadowColor = 'rgba(0,0,0,0.75)'; g.shadowBlur = 32; g.shadowOffsetX = 10; g.shadowOffsetY = 18; g.fillStyle = sh.shadow; g.fillRect(x, y, w, h); g.restore();
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x + 6, y + 6, w, h); g.fillStyle = sh.body; g.fillRect(x, y, w, h); g.fillStyle = sh.top; g.fillRect(x, y, w, 3);
    g.fillStyle = sh.face; g.fillRect(x, y + h - 7, w, 7); g.fillStyle = sh.faceLine; g.fillRect(x, y + h - 7, w, 1); g.fillStyle = sh.inside; g.fillRect(x + 3, y + 3, w - 6, h - 10);
    const hz = w >= h, len = hz ? w : h - 7, across = hz ? h - 10 : w - 6; let p = 8;
    while (p < len - 10) { const th = r.int(4, 8), de = across - r.int(0, 5); if (r.chance(0.07)) { p += 5; continue; } g.fillStyle = r.pick(theme.books); if (hz) { g.fillRect(x + p, y + 3 + across - de, th - 1, de); g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(x + p, y + 5 + across - de, th - 1, 1.5); } else { g.fillRect(x + 3 + across - de, y + p, de, th - 1); g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(x + 5 + across - de, y + p, 1.5, th - 1); } p += th; }
    g.strokeStyle = sh.rim; g.lineWidth = 1.5; g.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
  }
  for (const [x, y] of lamps) { const L = theme.lamp; const ha = g.createRadialGradient(x, y, 0, x, y, 30); ha.addColorStop(0, L.halo); ha.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = ha; g.fillRect(x - 30, y - 30, 60, 60); g.strokeStyle = L.base; g.lineWidth = 1.5; g.fillStyle = L.brass; for (const q of [[-8, -19, 16, 8], [-12, -7, 24, 5]]) { g.beginPath(); g.rect(x + q[0], y + q[1], q[2], q[3]); g.fill(); g.stroke(); } g.fillRect(x - 2, y - 11, 4, 4); g.fillStyle = L.bulb; g.beginPath(); g.ellipse(x, y - 0.5, 9, 2.2, 0, 0, TAU); g.fill(); }
  g.strokeStyle = theme.wall; g.lineWidth = 10; g.strokeRect(0, 0, Wd, Ht);
  return c;
}
let punch = null; const glows = {};
function radial(col, mid) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, col); if (mid) q.addColorStop(0.5, mid); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return c; }
function lightRoom(ctx, R, px, py, time) {
  punch ||= radial('rgba(255,255,255,1)', 'rgba(255,255,255,0.55)');
  const c = R.lc ||= document.createElement('canvas'); if (c.width !== R.W >> 1) { c.width = R.W >> 1; c.height = R.H >> 1; }
  const g = c.getContext('2d'); g.globalCompositeOperation = 'copy'; g.globalAlpha = 0.8; g.fillStyle = 'rgb(6,4,18)'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'destination-out';
  const L = (x, y, r, a) => { g.globalAlpha = a; g.drawImage(punch, (x - r) / 2, (y - r) / 2, r, r); };
  for (const [x, y] of R.lamps) L(x, y, 170 + Math.sin(time * 3 + x) * 4, 0.8);
  if (px !== null) L(px, py, 230, 1);
  g.globalAlpha = 1; ctx.drawImage(c, 0, 0, R.W, R.H);
  const col = R.theme.lamp.glow, G = glows[col] ||= radial(col); ctx.globalCompositeOperation = 'lighter';
  for (const [x, y] of R.lamps) { ctx.globalAlpha = 0.5; ctx.drawImage(G, x - 90, y - 90, 180, 180); ctx.globalAlpha = 0.22; ctx.drawImage(G, x - 42, y - 42, 84, 84); }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
const heroes = new WeakMap();
function hero(ctx, key, x, y, aim, dt, thrown = false) {
  let m = heroes.get(key); if (!m) heroes.set(key, m = makeCourier());
  if (thrown) courierEvent(m, 'throw', {}, !reduced());
  stepCourier(m, dt, { x, y, vx: 0, vy: 0, aim }, !reduced());
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x, y + 12, 23, 10, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(243,230,200,0.65)'; ctx.lineWidth = 2.5; ctx.stroke();
  drawCourier(ctx, { x, y }, poseOf(m, aim, !reduced()), 0, false, 1.3);
}
const seen = IN_BROWSER ? new IntersectionObserver((l) => { for (const q of l) q.target._off = !q.isIntersecting; }) : null;   // canvases off the screen are not drawn
function stage(cv, Wd, Ht, zoom) { seen.observe(cv); const dpr = Math.max(2, Math.min(3, window.devicePixelRatio || 1)); cv.style.width = `${Wd * SCALE * zoom}px`; cv.width = Math.round(Wd * SCALE * zoom * dpr); cv.height = Math.round(Ht * SCALE * zoom * dpr); cv.style.aspectRatio = `${Wd} / ${Ht}`; const ctx = cv.getContext('2d'); return (fn) => { if (cv._off) return; const s = cv.width / Wd; ctx.setTransform(s, 0, 0, s, 0, 0); fn(ctx); }; }
const frames = []; let clock = 0, last = 0;
function run() { const step = (now) => { const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; if (window.__hold === undefined) clock += dt; else clock = window.__hold; for (const f of frames) f(clock, dt); requestAnimationFrame(step); }; requestAnimationFrame(step); }
function at(loop, total, time) { let t = time % total; for (let i = 0; i < loop.length; i++) { if (t < loop[i][1]) return { state: loop[i][0], t, k: t / loop[i][1], prev: loop[(i + loop.length - 1) % loop.length][0] }; t -= loop[i][1]; } return { state: loop[0][0], t: 0, k: 0 }; }

// ---------------------------------------------------------------- the two looks that are not in src/art/western.js
const WL = [Math.cos(LIGHT), Math.sin(LIGHT)], CREAM = '#fff1e6';
//          front arm: hand x, y (from the shoulder), back arm hand x, y, open hand
const HANDS = { idle: [16, 26, -16, 26, 0], stare: [21, 20, -21, 20, 1], twitch: [12, 27, -20, 14, 0], bluff: [24, -26, -21, 20, 1], draw: [30, 4, -18, 12, 2], hit: [26, -22, -26, -22, 1] };
const glove = (open) => spr(`lk|glove${open}`, 26, (g) => { const F = open === 1 ? [[-7, 8], [-2, 11], [4, 11], [9, 7], [10, -2]] : [[-4, 5], [4, 5]]; if (open === 2) tPoly(g, [[2, -4], [16, -4], [25, 0], [16, 4], [2, 4]], '#ff4d5e', WL, 3.6); for (const w of [[INK, 9], [CREAM, 5]]) for (const p of F) stroke(g, [[0, 0], p], w[0], w[1]); tEll(g, 0, 0, 7, 6.6, CREAM, WL, 0, 3.6); });
function arms(ctx, state, sy, sx, col, w, env, t) { const H = HANDS[state] || HANDS.idle, j = env.motion && state === 'bluff' ? Math.sin(t * 13) * 3 : 0; for (const [q, x, y] of [[-1, H[2], H[3]], [1, H[0] + j, H[1]]]) { const a = [q * sx, sy], h = [q * sx + x, sy + y], el = [(a[0] + h[0]) / 2 + q * 8, (a[1] + h[1]) / 2 - 2]; for (const [c, v] of [[INK, w + 4.4], [col, w]]) stroke(ctx, [a, el, h], c, v); put(ctx, glove(q > 0 ? H[4] : 0), h[0], h[1], 1.1); } }
const wideHat = (c, band) => spr(`lk|hat${c}`, 46, (g) => { toon(g, (q) => { q.moveTo(-15, 0); q.quadraticCurveTo(-15, -26, -6, -25); q.quadraticCurveTo(0, -19, 7, -25); q.quadraticCurveTo(16, -26, 16, 0); q.closePath(); }, c, { cx: 0, cy: -12, rx: 16, ry: 14 }, WL); stroke(g, [[-14, -4], [15, -4]], band, 5); tEll(g, 0, 2, 34, 5.4, c, WL); });
const look2 = (ctx, pts, r, state, env, e) => { const hot = ['stare', 'twitch', 'draw'].includes(state); for (const [x, y] of pts) { if (state === 'hit') { stroke(ctx, [[x - 4, y - 4], [x + 4, y + 4]], INK, 3); stroke(ctx, [[x + 4, y - 4], [x - 4, y + 4]], INK, 3); } else put(ctx, pupilSprite(r, hot ? '#d81838' : INK), x - 2, y + 0.6); } };
const jar = () => spr('lb|jar', 50, (g) => { for (const x of [-12, 12]) { stroke(g, [[x, 28], [x, 38]], INK, 9); tEll(g, x, 41, 9, 5, '#a83a50', WL); } tBox(g, -11, -34, 22, 13, 3, '#ffb09a', WL); toon(g, (q) => q.roundRect(-30, -24, 60, 58, 17), '#ff9c8c', { cx: 0, cy: 5, rx: 30, ry: 29 }, WL); g.save(); g.beginPath(); g.roundRect(-27, 12, 54, 19, 13); g.fillStyle = '#d42c50'; g.fill(); g.restore(); stroke(g, [[-18, -14], [-20, 2]], '#fff1ea', 4); stroke(g, [[-30, 14], [30, 17]], INK, 9); stroke(g, [[-30, 14], [30, 17]], '#7a2038', 5); });
const jarEyes = () => spr('lb|eyes', 24, (g) => { for (const x of [-9, 9]) { eyeWhite(g, x, 0, 6.8); } stroke(g, [[-17, -8], [-3, -4]], INK, 3.4); stroke(g, [[17, -8], [3, -4]], INK, 3.4); });
function inkJar(ctx, e, env, tell) { const s = e.r / 34, b = env.motion ? Math.sin(env.time * 3) * 1.4 : 0; if (!tell) { ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.beginPath(); ctx.ellipse(e.x, e.y + 34 * s, 32 * s, 8 * s, 0, 0, TAU); ctx.fill(); } ctx.save(); ctx.translate(e.x, e.y - 10 * s); ctx.scale(s, s); if (e.state === 'hit') ctx.rotate(-0.25); if (!tell) put(ctx, jar()); put(ctx, jarEyes(), 0, -6); look2(ctx, [[-9, -6], [9, -6]], 6.8, e.state, env, e); put(ctx, wideHat('#e0435c', '#7a2038'), 0, -36 + b - (e.state === 'hit' ? 12 : 0)); arms(ctx, e.state, 0, 28, '#ff9c8c', 7, env, e.t); ctx.restore(); }
const poster = () => spr('lc|poster', 66, (g) => { for (const x of [-10, 10]) tPoly(g, [[x - 5, 24], [x + 5, 24], [x + 3, 46], [x + 10, 50], [x - 6, 50]], '#e2587a', WL); tPoly(g, [[-24, -46], [-8, -43], [6, -47], [24, -44], [22, -10], [26, 28], [10, 25], [-6, 30], [-25, 26], [-22, -8]], '#ffd9c8', WL); g.font = '900 11px Rockwell, Georgia, serif'; g.textAlign = 'center'; g.fillStyle = '#a02848'; g.fillText('WANTED', 0, 4); for (const y of [10, 15, 20]) stroke(g, [[-15, y], [15, y]], '#d9748a', 2); stroke(g, [[-23, -8], [24, -10]], 'rgba(120,30,50,0.35)', 1.6); });
const posterEyes = () => spr('lc|eyes', 24, (g) => { for (const x of [-9, 9]) eyeWhite(g, x, 0, 6); stroke(g, [[-16, -7], [16, -7]], INK, 3.6); });
function posterMan(ctx, e, env, tell) { const s = e.r / 34, t = env.motion ? env.time : 0; if (!tell) { ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.beginPath(); ctx.ellipse(e.x, e.y + 36 * s, 26 * s, 6 * s, 0, 0, TAU); ctx.fill(); } ctx.save(); ctx.translate(e.x, e.y - 12 * s); ctx.scale(s, s); ctx.transform(1, 0, Math.sin(t * 2.2) * 0.05 + (e.state === 'hit' ? 0.3 : 0), 1, 0, 0); if (!tell) put(ctx, poster()); put(ctx, posterEyes(), 0, -24); look2(ctx, [[-9, -24], [9, -24]], 6, e.state, env, e); put(ctx, wideHat('#c93a58', '#ffd9c8'), 0, -47); arms(ctx, e.state, -14, 23, '#f08a9c', 6, env, e.t); ctx.restore(); }
const shade = (lamp, shelf, books) => ({ ...W.WESTERN_THEME, lamp: { ...W.WESTERN_THEME.lamp, ...lamp }, shelf: { ...W.WESTERN_THEME.shelf, ...shelf }, ...(books ? { books } : {}) });
const LOOKS = [
  { id: 'A', name: 'The Fastest Pen', say: 'A lean legend: a hat as wide as the street, a moustache of two white quills, a bandolier of nibs, and very big gloves. Moonlit sand, weathered blue-green wood, tin lanterns.', theme: W.WESTERN_THEME, hue: W.WESTERN_WING.floorHue, up: 0, boss: W.drawFastestPen, tell: W.drawFastestPenTell },
  { id: 'B', name: 'The Ink Jar', say: 'A round, short-tempered ink bottle in a hat. The ink level could be its health bar. Sage-green ground, pine shelves.', theme: shade({ bulb: '#f3ffd8', glow: 'rgba(200,226,150,0.5)' }, { body: '#33503a', top: '#749070', rim: '#5c7a5c', face: '#0f1d12', inside: '#091409' }), hue: 128, up: 0, boss: (c, e, v) => inkJar(c, e, v, false), tell: (c, e, v) => inkJar(c, e, v, true) },
  { id: 'C', name: 'The Wanted Poster', say: 'The outlaw stepped off the poster: flat paper, printed, folded. The simplest silhouette. Steel-blue rail yard.', theme: shade({ bulb: '#e4efff', glow: 'rgba(160,190,240,0.5)' }, { body: '#3a4560', top: '#7f8cab', rim: '#66738f', face: '#12172a', inside: '#0b0f1c' }), hue: 218, up: 0, boss: (c, e, v) => posterMan(c, e, v, false), tell: (c, e, v) => posterMan(c, e, v, true) },
];
const DLOOP = [['idle', 1.4], ['stare', 1.5], ['bluff', 0.7], ['stare', 0.9], ['twitch', 0.8], ['draw', 0.3], ['hit', 1.2]], DL = DLOOP.reduce((a, b) => a + b[1], 0);
const DEC = [['drift', 120, 250, 1.3], ['drift', 470, 120, 1.1], ['ruts', 300, 300, 1.4], ['hooves', 240, 160, 1]];
function looksPage() {
  const Wd = 700, Ht = 400;
  for (const L of LOOKS) {
    const cv = $(`#look-${L.id}`), R = { W: Wd, H: Ht, theme: L.theme, lamps: [[320, 26], [470, 26], [400, 374]] }, bg = buildRoom(Wd, Ht, L.theme, L.hue, null, [[5, 5, 230, 60], [5, 65, 50, 130], [500, 5, 195, 60]], R.lamps, 'western', DEC), key = {};
    let draw = stage(cv, Wd, Ht, 1); $('#zoom').addEventListener('change', () => { draw = stage(cv, Wd, Ht, $('#zoom').checked ? 2 : 1); });
    frames.push((time, dt) => draw((ctx) => {
      const a = at(DLOOP, DL, time), u = time % DL, hx = 130, hy = 270, env = { time, motion: !reduced(), look: { x: hx, y: hy } }, e = { ...a, x: 400, y: 200, r: 34 * VS, facing: Math.PI * 0.94, k: undefined };
      ctx.drawImage(bg, 0, 0, Wd, Ht); L.boss(ctx, e, env); hero(ctx, key, hx, hy, Math.atan2(e.y - hy, e.x - hx), dt); lightRoom(ctx, R, hx, hy, time); L.tell(ctx, e, env);
      if (u > 1.4 && u < 5.3) { const v = u - 1.4, r = v < 1.5 ? 178 - 30 * (v / 1.5) : v < 2.2 ? 148 : v < 3.1 ? 148 - 24 * ((v - 2.2) / 0.9) : Math.max(100, 124 - 24 * ((v - 3.1) / 0.18)); W.drawDuelRing(ctx, { x: e.x, y: e.y - 14, r, hit: 106, band: 13, stutter: a.state === 'bluff' && a.t > 0.35, t: a.t, nowT: a.t }, env); }
      if (a.state === 'draw') W.drawHugeBook(ctx, { x: hx + (e.x - hx) * a.k, y: hy + (e.y - hy) * a.k, angle: Math.atan2(e.y - hy, e.x - hx), t: a.t, s: 1.1 }, env);
      if (a.state === 'hit') W.drawDuelResult(ctx, e.x, e.y - 128, { kind: 'clean', t: a.t, s: 1.4 }, env);
      if (u > 1.4 && u < 5.3) { const q = ctx.getTransform(); W.drawDrawButton(ctx, 628, 336, 50, { k: Math.min(1, (u - 1.4) * 4), now: a.state === 'twitch' }, env); ctx.setTransform(q); }
    }));
  }
  run();
}

// ---------------------------------------------------------------- the pose page
const CAST = [
  { id: 'boss', name: 'The Fastest Pen', r: 34, up: 26, cell: 210, h: 260, range: 96, draw: W.drawFastestPen, tell: W.drawFastestPenTell, states: W.PEN_STATES, say: 'Three attacks: a fan of three pens (crouched, both arms crossed), a thrown bottle of ink (one arm high), a typewriter-ribbon lasso (a loop overhead). Then the duel poses.' },
  { id: 'slinger', name: 'Gunslinger', r: 15, up: 16, cell: 130, h: 150, draw: W.drawGunslinger, tell: W.drawGunslingerTell, states: W.SLINGER_STATES, say: 'Now: the hand drops LOW and closes on the pen. Bluff: the hand goes HIGH, open and empty.' },
  { id: 'tumble', name: 'Tumblepage', r: 16, up: 8, cell: 150, h: 120, draw: W.drawTumblepage, tell: W.drawTumblepageTell, states: W.TUMBLE_STATES, say: 'Loose pages that roll, gather more pages and grow. Three sizes.', sizes: [10, 16, 24] },
  { id: 'rattle', name: 'Rattlespine', r: 13, up: 20, cell: 210, h: 150, dx: -50, draw: W.drawRattlespine, tell: W.drawRattlespineTell, states: W.RATTLE_STATES, say: 'Coils, rattles (drawn as red arcs, so it works with the sound off), then strikes in a straight line.' },
  { id: 'jacket', name: 'Dust Jacket', r: 15, up: 24, cell: 170, h: 180, range: 70, draw: W.drawDustJacket, tell: W.drawDustJacketTell, states: W.JACKET_STATES, say: 'Nobody inside; the eyes are its buttons. Kicks up dust that hides outlines, never shots.' },
  { id: 'vulture', name: 'Paper Vulture', r: 13, up: 42, cell: 160, h: 190, draw: W.drawVulture, tell: W.drawVultureTell, states: W.VULTURE_STATES, say: 'Circles overhead; watch the shadow. The red ring closes, it dives, and leaves with your coins.' },
];
const DUR = { warnFan: 1, warnBlot: 1.1, warnLasso: 1.1, fan: 0.5, blot: 0.9, lasso: 0.6, warn: 0.9, charge: 1, grow: 0.8, strike: 0.45, kick: 0.5, dive: 0.9, hit: 0.5, draw: 0.3, shot: 0.4, defeated: 2.5 };
const LABEL = { warnFan: 'fan warning', fan: 'fan attack', warnBlot: 'bottle warning', blot: 'bottle attack', warnLasso: 'lasso warning', lasso: 'lasso attack', enter: 'steps out', twitch: 'hand drops (now)', warn: 'warning', kick: 'kicks up dust', flee: 'flies off with coins' };
const label = (s) => LABEL[s] || s;
const posed = (state, t, prev) => { const d = DUR[state], u = d ? t % (d + 0.6) : t % 6; return { state, t: u, k: d ? Math.min(1, u / d) : undefined, prev }; };
const dustOf = (e) => ({ x: e.x, y: e.y + 8, R: 70, k: 0.05 + e.t * 0.5, seed: 1 });
function cast(ctx, c, all, env, dark, R, time) { for (const e of all) c.draw(ctx, e, env); if (c.id === 'jacket') for (const e of all) if (e.state === 'kick') W.drawDustCloud(ctx, dustOf(e), env); if (dark) lightRoom(ctx, R, null, 0, time); for (const e of all) c.tell(ctx, e, env); }
const fit = (e, c) => Object.assign(e, { range: c.range, reach: 96, blot: 30, tx: e.x + 74 * Math.sign(Math.cos(e.facing) || 1), ty: e.y + 20 });

// the playable duel: every number here belongs to the preview, the game will bring its own
const DW = 1470, DH = 679, LAMPS = [[735, 26], [380, 26], [1100, 26], [735, 653]], SHELVES = [[180, 120, 60, 200], [180, 120, 260, 60], [1030, 120, 260, 60], [1230, 120, 60, 200], [330, 470, 260, 60], [880, 470, 260, 60], [60, 420, 60, 200], [1350, 420, 60, 200]];
const DECO = [['drift', 640, 180, 1.7], ['drift', 300, 380, 1.4], ['drift', 1120, 400, 1.6], ['ruts', 735, 420, 1.8], ['ruts', 560, 415, 1.8], ['hooves', 900, 250, 1.3], ['drift', 760, 600, 1.5]];
const HERO = [430, 345], SPOT = [985, 335], DOOR = [1240, 360];
const newDuel = (o) => ({ phase: 'off', t: 0, who: 'boss', speed: 'slow', bluff: 'maybe', r: 230, ...o });
const TIMES = { slow: { toll: 0.95, ring: 1.9, bounty: 60 }, fast: { toll: 0.6, ring: 1.05, bounty: 180 } };
const ACROSS = () => ($('#small')?.checked ? 667 : 844);
/** The HUD in CSS px, laid out by the art's own helper. */
function hud(D) { const w = ACROSS(), h = w * DH / DW, q = w / DW, z = w === 667 ? 0.86 : 1, btn = { x: w - 122 * z, y: h - 54 * z, r: 40 * z }; return { w, h, z, q, btn, ...W.duelLayout(w, h, { x: SPOT[0] * q, y: (SPOT[1] - (D.who === 'boss' ? 14 : 8)) * q }, hitR(D) * q, btn, { x: HERO[0] * q, y: HERO[1] * q }, 156 * z) }; }
const startR = (D) => { const L = hud(D); return L.r0 / L.q; };
function hitR(D) { return D.who === 'boss' ? 106 : 54; }
function stepDuel(D, dt) {
  const T = TIMES[D.speed], band = 15, to = (p) => { D.phase = p; D.t = 0; }; D.t += dt; D.band = band; D.hit = hitR(D);
  switch (D.phase) {
    case 'bell': D.drop = Math.min(1, D.t / 0.45); D.tolls = Math.min(3, Math.max(0, Math.floor((D.t - 0.5) / T.toll) + 1)); D.tt = D.tolls ? D.t - 0.5 - (D.tolls - 1) * T.toll : 9; if (D.t > 0.5 + T.toll * 3) to('enter'); break;
    case 'enter': D.morph = Math.min(1, D.t / 0.35); if (D.t > 0.9) { to('stare'); D.r = D.r0 = startR(D); D.speedPx = (D.r0 - D.hit) / T.ring; D.bluffAt = D.bluff === 'yes' || (D.bluff === 'maybe' && Math.random() < 0.5) ? D.r0 - (D.r0 - D.hit) * (0.15 + Math.random() * 0.3) : 0; } break;
    case 'stare': D.r -= D.speedPx * dt; if (D.bluffAt && D.r <= D.bluffAt) { D.bluffAt = 0; to('bluff'); break; } if (!D.bluffAt && D.r <= D.hit + band) to('twitch'); break;
    case 'bluff': if (D.t < 0.4) D.r = Math.max(D.hit + band + 6, D.r - D.speedPx * dt); if (D.t > 0.9) { to('stare'); D.r = D.r0; } break;   // the hand lies 0.4 s before the ring does
    case 'twitch': D.r -= D.speedPx * dt; if (Math.abs(D.r - D.hit) <= band) D.nowT = (D.nowT || 0) + dt; if (D.r < D.hit - band - 2) { D.kind = 'late'; to('late'); } break;
    case 'clean': if (D.t > fanOf(D).end + 1.6) to('off'); break; case 'early': case 'late': if (D.t > 2.4) to('off'); break;
  }
}
function tapDuel(D) {
  if (D.phase === 'off') { Object.assign(D, { phase: 'bell', t: 0, r: 260, nowT: 0, tolls: 0, morph: 0, drop: 0 }); return; }
  if (!['stare', 'bluff', 'twitch'].includes(D.phase)) return;
  const ok = D.phase !== 'bluff' && Math.abs(D.r - D.hit) <= D.band; D.phase = D.kind = ok ? 'clean' : 'early'; D.t = 0;
}
/** Everything in the order the game must use: figures, light, tells, then the duel in world px, then the HUD in CSS px. */
function drawDuelScene(ctx, D, S, time, dt, key, Rm, bg, small) {
  const env = { time, motion: !reduced(), look: { x: HERO[0], y: HERO[1] } }, P = D.phase, on = P !== 'off', T = TIMES[D.speed], r = D.who === 'boss' ? 34 * VS : 15 * VS, up = D.who === 'boss' ? 14 : 8, a = Math.atan2(SPOT[1] - HERO[1], SPOT[0] - HERO[0]);
  const draw = D.who === 'boss' ? W.drawFastestPen : W.drawGunslinger, tell = D.who === 'boss' ? W.drawFastestPenTell : W.drawGunslingerTell;
  const out = P === 'bell' ? 0 : P === 'enter' ? Math.min(1, D.t / 0.8) : 1, st = { off: 'idle', bell: 'idle', enter: D.t < 0.8 ? 'enter' : 'stare', stare: 'stare', bluff: 'bluff', twitch: 'twitch', clean: D.t < 0.22 ? 'draw' : D.t < 0.9 ? 'hit' : 'defeated', early: D.t < 0.5 ? 'stare' : D.t < 0.65 ? 'draw' : D.t < 1.1 ? 'shot' : 'stare', late: D.t < 0.1 ? 'draw' : D.t < 0.6 ? 'shot' : 'stare' }[P];
  const e = { x: on ? DOOR[0] + (SPOT[0] - DOOR[0]) * out : SPOT[0], y: on ? DOOR[1] + (SPOT[1] - DOOR[1]) * out : SPOT[1], r, state: st, facing: Math.PI + a, t: st === 'defeated' ? D.t - 0.9 : st === 'shot' ? D.t - (P === 'late' ? 0.1 : 0.65) : D.t };
  const F = P === 'clean' && fanOf(D);
  const others = [[W.drawGunslinger, W.drawGunslingerTell, { x: 1120, y: 560, r: 18, state: 'idle', facing: Math.PI }], [W.drawTumblepage, W.drawTumblepageTell, { x: 760, y: 250, r: 19, state: 'idle', facing: Math.PI }], [W.drawVulture, W.drawVultureTell, { x: 620, y: 590, r: 15, state: 'circle', facing: 0 }]], frozen = { ...env, motion: env.motion && !on };
  if (F) { others.forEach(([, , o], i) => beaten(o, F.shots[F.shots.findIndex((q) => q.i === i)], D.t, env)); beaten(e, F.shots.at(-1), D.t, env, D.who === 'boss', 'stare'); }
  ctx.drawImage(bg, 0, 0, DW, DH); for (const [d, , o] of others) d(ctx, o, F ? env : frozen); draw(ctx, e, env); hero(ctx, key, HERO[0], HERO[1], F ? fanAim(F, D.t) : a, dt, F && D.t - dt < fanLatest(F, D.t));
  if (!$('#lights')?.checked) lightRoom(ctx, Rm, HERO[0], HERO[1], time);
  for (const [, tl, o] of others) tl(ctx, o, F ? env : frozen);
  const css = (fn) => { const m = ctx.getTransform(); ctx.setTransform(S, 0, 0, S, 0, 0); fn(); ctx.setTransform(m); }, LY = hud(D), { w, h, z } = LY, { x: bx, y: by, r: br } = LY.btn;
  const dueling = ['enter', 'stare', 'bluff', 'twitch', 'clean', 'early', 'late'].includes(P);
  if (P === 'bell' && D.tolls) W.drawTollRing(ctx, { x: DOOR[0], y: DOOR[1], k: D.tt / Math.min(0.9, T.toll), R: 900 }, env);
  if (dueling) css(() => W.drawEdges(ctx, w, h, P === 'enter' ? D.t / 0.4 : P === 'clean' ? 1 - D.t : 1, env));
  tell(ctx, e, env);
  if (['stare', 'bluff', 'twitch'].includes(P)) W.drawDuelRing(ctx, { x: e.x, y: e.y - up, r: D.r, hit: D.hit, band: D.band, stutter: P === 'bluff' && D.t > 0.4, t: D.t, nowT: D.nowT || 0.08 }, env);
  if (F) drawFan(ctx, F, D.t, env);
  if (P === 'early' && D.t < 0.8) { const q = D.t / 0.5 * 700, b = a - 0.42; W.drawHugeBook(ctx, { x: HERO[0] + 40 + Math.cos(b) * q, y: HERO[1] + Math.sin(b) * q, angle: b, s: 1.1, t: D.t }, env); }
  if (['clean', 'early', 'late'].includes(P) && D.t > (P === 'clean' ? 0 : 0.1)) W.drawDuelResult(ctx, SPOT[0], SPOT[1] - 150, { kind: D.kind || P, t: D.t - (P === 'clean' ? 0 : 0.1), s: 1.7 }, env);
  if (F) fanScore(ctx, F, D.t, SPOT[0] + 200, SPOT[1], T.bounty, env);
  css(() => {
    if (P === 'bell' || P === 'enter') W.drawBell(ctx, w / 2, 0, { drop: P === 'enter' ? Math.max(0, 1 - D.t / 0.3) : D.drop, tolls: D.tolls, tt: D.tt, s: z }, env);
    if (P === 'bell') { W.drawDrawButton(ctx, bx, by, br, { k: 0 }, env); if (D.tolls) W.drawBankNow(ctx, bx, by, br, { t: D.t }, env); } else if (dueling) W.drawDrawButton(ctx, bx, by, br, { k: P === 'enter' ? D.morph : ['clean', 'early', 'late'].includes(P) ? Math.max(0, 1 - Math.max(0, D.t - 0.6) * 3) : 1, now: P === 'twitch' && Math.abs(D.r - D.hit) <= D.band, pressed: P === 'clean' && D.t < 0.15 }, env);
    if (['stare', 'bluff', 'twitch'].includes(P)) W.drawHandClose(ctx, LY.hand.x, LY.hand.y, LY.hand.w, LY.hand.h, { who: D.who, state: P, t: D.t }, env);
  });
}
// ---------------------------------------------------------------- the clean draw. The rhythm, the order and this list are the preview's; the rules own them in the game
const FLY = 0.1, HITLIFE = 1.4, SLAMLIFE = 1.2;
/** Enemies in throwing order (nearest first, sweeping round the room inside each distance band), then the last one. targets = [{ x, y }] -> shots */
function makeFan(from, targets, last) {
  const L = targets.map((q, i) => ({ i, x: q.x, y: q.y, angle: Math.atan2(q.y - from.y, q.x - from.x), d: Math.hypot(q.x - from.x, q.y - from.y) })).sort((p, q) => Math.floor(p.d / 230) - Math.floor(q.d / 230) || p.angle - q.angle);
  const of = L.length + 1, gaps = L.slice(1).map((_, i) => 0.09 - 0.05 * Math.min(1, i / 12)), z = Math.min(1, 1 / Math.max(0.01, gaps.reduce((p, q) => p + q, 0))); let t = 0.15;
  const shots = L.map((q, i) => ({ ...q, n: i + 1, of, last: false, at: i ? (t += gaps[i - 1] * z) : t }));
  shots.push({ ...last, i: -1, angle: Math.atan2(last.y - from.y, last.x - from.x), n: of, of, last: true, at: t + 0.2 }); return { from, shots, end: t + 0.2 + FLY };
}
const DUEL_ROOM = [{ x: 1120, y: 556 }, { x: 760, y: 250 }, { x: 620, y: 535 }];
const fanOf = (D) => (D.fan?.who === D.who ? D.fan : (D.fan = Object.assign(makeFan({ x: HERO[0], y: HERO[1] }, DUEL_ROOM, { x: SPOT[0], y: SPOT[1] - 8, r: (D.who === 'boss' ? 34 : 15) * VS, boss: D.who === 'boss' }), { who: D.who })));
const fanLatest = (F, t) => F.shots.reduce((p, q) => (q.at <= t ? q.at : p), -9);
const fanAim = (F, t) => (F.shots.find((q) => q.at > t - 0.04) || F.shots.at(-1)).angle;
/** Move one enemy through its hit: knocked back, then down. The boss takes it and stays up. */
function beaten(o, q, t, env, boss, calm = o.state) { const u = t - q.at - FLY; if (u < 0) { o.state = calm; o.t = t; return; } const [dx, dy] = W.fanBack(q.angle, u, env), z = q.last ? 2.4 : 1; o.x += dx * z; o.y += dy * z; o.prev = undefined; if (boss) { o.state = u < 0.75 ? 'hit' : 'tired'; o.t = u < 0.75 ? u : u - 0.75; o.prev = u < 0.75 ? undefined : 'hit'; } else { o.state = u < 0.12 ? 'hit' : 'defeated'; o.t = u < 0.12 ? u : u - 0.12; } }
/** Everything the clean draw paints, in order: old pages first, books in flight on top. */
function drawFan(ctx, F, t, env) {
  const hero = F.from; let thrown = null;
  for (const q of F.shots) { const u = t - q.at; if (u >= 0) thrown = q; const h = u - FLY; if (h < 0) continue; if (q.last) { if (h < SLAMLIFE) W.drawSlam(ctx, { x: q.x, y: q.y, r: q.r, angle: q.angle, k: h / SLAMLIFE, boss: q.boss, hero }, env); } else if (h < HITLIFE) W.drawFanHit(ctx, { x: q.x, y: q.y, r: q.r || 18, angle: q.angle, k: h / HITLIFE, n: q.n, hero }, env); }
  for (const q of F.shots) { const u = t - q.at; if (u >= 0 && u < FLY) W.drawFanShot(ctx, { from: hero, to: q, k: u / FLY, n: q.n, of: q.of, last: q.last }, env); }
  const L = F.shots.at(-1), w = (t - (L.at - 0.18)) / 0.18; if (w > 0 && w < 1) W.drawFanHand(ctx, { ...hero, angle: L.angle, n: L.n, last: true, wind: w }, env); else if (thrown) W.drawFanHand(ctx, { ...hero, angle: thrown.angle, t: t - thrown.at, n: thrown.n, last: thrown.last }, env);
}
function fanScore(ctx, F, t, x, y, amount, env) { const hits = F.shots.filter((q) => t >= q.at + FLY), l = hits.at(-1); if (l) W.drawFanCount(ctx, x, y - 92, { n: hits.length, t: t - l.at - FLY, s: 1.35 }, env); if (t > F.end + 0.25) W.drawBounty(ctx, x, y + 10, { amount, t: t - F.end - 0.25, s: 1.7 }, env); }

const KINDS = [['Room of 4', 4], ['Room of 20', 20], ['60 enemies', 60], ['The boss', 9]], FROM = { x: 700, y: 335 };
/** A full room at fixed places: off the shelves, the courier and each other. */
function crowd(n) {
  const r = new Rng(hashString(`fan${n}`)), out = [], far = n > 30 ? 62 : 92, kinds = [[W.drawTumblepage, W.drawTumblepageTell, 16, 'idle'], [W.drawGunslinger, W.drawGunslingerTell, 15, 'idle'], [W.drawRattlespine, W.drawRattlespineTell, 13, 'idle'], [W.drawDustJacket, W.drawDustJacketTell, 15, 'idle'], [W.drawVulture, W.drawVultureTell, 13, 'circle'], [W.drawTumblepage, W.drawTumblepageTell, 10, 'idle']];
  for (let g = 0; out.length < n && g < 9000; g++) { const x = r.int(60, 1410), y = r.int(90, 610); if (Math.hypot(x - FROM.x, y - FROM.y) < 125 || Math.hypot(x - 1130, y - 335) < 130 || (x > 1200 && y > 220 && y < 400) || SHELVES.some(([a, b, w, h]) => x > a - 24 && x < a + w + 24 && y > b - 34 && y < b + h + 24) || out.some((o) => Math.hypot(o.x - x, o.y - y) < far)) continue; const [d, l, R, state] = kinds[out.length % 6]; out.push({ d, l, x, y, r: R * VS, state, seed: out.length }); }
  return out;
}
/** Enemy pages still in the air: drawn last, so the clean draw never hides one. */
const AIR = [[600, 240, 0.8], [850, 420, 2.4], [560, 390, -0.4], [900, 270, 2.9]];
const airPage = (ctx, x, y, a) => { put(ctx, spr('pv|air', 16, (g) => { fillEll(g, 0, 0, 13, 13, '#ff4d5e'); tPoly(g, [[-8, -6], [8, -7], [7, 6], [-7, 7]], '#ffe9dc', undefined, 3); }), x + Math.cos(a) * 3, y + Math.sin(a) * 3); };
function fanSection(Rm, bg) {
  const cv = $('#fan'), key = {}, show = stage(cv, DW, DH, 1), S = window.__F = { kind: 1, t: 0 }; let F, list, lead;
  const load = (i) => { const boss = i === 3; S.kind = i; S.t = 0; list = crowd(KINDS[i][1] - 1); lead = { d: boss ? W.drawFastestPen : W.drawGunslinger, l: boss ? W.drawFastestPenTell : W.drawGunslingerTell, x: 1130, y: 335, r: (boss ? 34 : 15) * VS, state: 'twitch' }; const env = { time: 0, motion: true };
    F = makeFan(FROM, list.map((o) => ({ x: o.x, y: o.y - (o.d === W.drawVulture ? W.vultureHeight(o, env) : 0) })), { x: lead.x, y: lead.y - 8, r: lead.r, boss }); F.byI = []; for (const q of F.shots) if (!q.last) F.byI[q.i] = q; for (const b of $('#kinds').children) b.setAttribute('aria-pressed', String(b === $('#kinds').children[i])); };
  KINDS.forEach(([n], i) => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => load(i); $('#kinds').append(b); }); $('#replay').onclick = () => { S.t = 0; }; load(1);
  let heard = 0; const onShot = ({ n, of, last }) => { $('#shot').textContent = `Sound hook: shot ${n} of ${of}${last ? ', last' : ''}`; };
  frames.push((time, dt) => {
    if (window.__fan !== undefined) S.t = window.__fan; else { S.t += dt * ($('#slow').checked ? 0.2 : 1); if (S.t > F.end + 3) S.t = 0; }
    const t = S.t - 0.5, env = { time, motion: !reduced(), look: FROM }, now = F.shots.filter((q) => q.at <= t).at(-1); if (now && now.n !== heard) onShot(now); heard = now ? now.n : 0; if (!now) $('#shot').textContent = 'Sound hook: waiting';
    show((ctx) => {
      const all = list.map((o, i) => { const e = { ...o, facing: Math.atan2(FROM.y - o.y, FROM.x - o.x) }; beaten(e, F.byI[i], t, env); return e; }), b = { ...lead, facing: Math.PI }; beaten(b, F.shots.at(-1), t, env, S.kind === 3); all.push(b); all.sort((p, q) => p.y - q.y);
      const L = F.shots.at(-1), h = t - L.at - FLY; ctx.fillStyle = '#050c0e'; ctx.fillRect(0, 0, DW, DH); ctx.save(); if (env.motion && h > 0 && h < 0.35) ctx.translate(Math.sin(h * 70) * 9 * (1 - h / 0.35), Math.cos(h * 58) * 6 * (1 - h / 0.35));
      ctx.drawImage(bg, 0, 0, DW, DH); for (const e of all) e.d(ctx, e, env); hero(ctx, key, FROM.x, FROM.y, t < 0 ? 0 : fanAim(F, t), dt, now && t - now.at < 0.02); lightRoom(ctx, Rm, FROM.x, FROM.y, time); for (const e of all) if (h < 0 || e.state !== 'defeated') e.l(ctx, e, env);
      const t0 = performance.now(); let n = 0; const di = ctx.drawImage; ctx.drawImage = function (...a) { n++; return di.apply(this, a); }; if (t >= 0) drawFan(ctx, F, t, env); delete ctx.drawImage; S.draws = Math.max(S.draws || 0, n); (S.ms ||= []).push(performance.now() - t0);
      for (const [x, y, a] of AIR) airPage(ctx, x, y, a); ctx.restore(); if (t >= 0) { W.drawDuelResult(ctx, 1130, 185, { kind: 'clean', t, s: 1.7 }, env); fanScore(ctx, F, t, 1320, 335, 60 * KINDS[S.kind][1] / 4, env); }
    });
  });
}
const MOMENTS = [
  ['toll 1', { phase: 'bell', t: 1, drop: 1, tolls: 1, tt: 0.28 }], ['toll 3, bank now', { phase: 'bell', t: 2.9, drop: 1, tolls: 3, tt: 0.2 }], ['steps out', { phase: 'enter', t: 0.4, morph: 0.7, tolls: 3 }], ['stare', { phase: 'stare', t: 0.5, share: 0.8 }], ['bluff, hand first', { phase: 'bluff', t: 0.2, share: 0.6 }], ['bluff', { phase: 'bluff', t: 0.6, share: 0.4 }], ['now', { phase: 'twitch', t: 0.14, r: 0 }],
  ['clean', { phase: 'clean', kind: 'clean', t: 0.33 }], ['bounty', { phase: 'clean', kind: 'clean', t: 1.2 }], ['too soon', { phase: 'early', kind: 'early', t: 0.72 }], ['too slow', { phase: 'late', kind: 'late', t: 0.18 }],
];
function posesPage() {
  registerArt('western', W.WESTERN_ART);
  const Th = W.WESTERN_THEME, hue = W.WESTERN_WING.floorHue, plain = (w, h) => ({ W: w, H: h, theme: Th, lamps: [] });
  for (const c of CAST) {
    const list = c.sizes ? [...c.states.map((s) => [s, 16]), ['idle', 10], ['idle', 24], ['warn', 24]] : c.states.map((s) => [s, c.r]), n = list.length, wd = c.cell * n, sheet = $(`#sheet-${c.id}`), bg = buildRoom(wd, c.h, Th, hue, null, [], []), show = stage(sheet, wd, c.h, 1);
    const bw = Math.max(c.cell, 290), bh = Math.max(c.h, 190), bbg = buildRoom(bw, bh, Th, hue, null, [], []), show2 = stage($(`#big-${c.id}`), bw, bh, 2.2), sel = { state: c.states[0], prev: null, at: 0, r: c.sizes ? 24 : c.r };
    const btns = $(`#btn-${c.id}`), btn = (text, on, fn) => { const b = document.createElement('button'); b.textContent = text; b.setAttribute('aria-pressed', String(on)); b.onclick = () => fn(b); btns.append(b); return b; };
    const main = c.states.map((s) => btn(label(s), s === sel.state, (b) => { sel.prev = sel.state; sel.state = s; sel.at = clock; for (const q of main) q.setAttribute('aria-pressed', String(q === b)); }));
    if (c.sizes) { const sz = c.sizes.map((r, i) => btn(`size ${i + 1}`, r === sel.r, (b) => { sel.r = r; for (const q of sz) q.setAttribute('aria-pressed', String(q === b)); })); }
    frames.push((time) => {
      const env = { time, motion: !reduced() }, dark = $('#dim').checked, fc = $('#left').checked ? Math.PI : 0;
      show((ctx) => { ctx.drawImage(bg, 0, 0, wd, c.h); cast(ctx, c, list.map(([s, r], i) => fit({ ...posed(s, time), x: c.cell * (i + 0.5) + (c.dx || 0) * (fc ? -1 : 1), y: c.h / 2 + c.up, r: r * VS, facing: fc }, c)), env, dark, plain(wd, c.h), time); });
      show2((ctx) => { ctx.drawImage(bbg, 0, 0, bw, bh); cast(ctx, c, [fit({ ...posed(sel.state, time - sel.at, sel.prev), x: bw / 2 + (c.dx || 0) * (fc ? -1 : 1), y: bh / 2 + c.up, r: sel.r * VS, facing: fc }, c)], env, dark, plain(bw, bh), time); });
    });
  }
  // the duel
  const Rm = { W: DW, H: DH, theme: Th, lamps: LAMPS }, bg = buildRoom(DW, DH, Th, hue, [636, 286, 198, 108, W.WESTERN_WING.rug], SHELVES, LAMPS, 'western', DECO), cv = $('#duel'), key = {}, D = newDuel(); window.__D = D; let hold = null, small = false, show = stage(cv, DW, DH, 1);
  const say = $('#say'), SAY = { off: 'Tap the picture (or press Space) to start.', bell: 'The bell tolls. Bank your SHHH! now.', enter: 'One steps out. The others freeze.', stare: 'Watch his hand.', bluff: 'Bluff: the hand is empty. Do not tap.', twitch: 'NOW!', clean: 'Clean draw.', early: 'Too soon: the book flew wide.', late: 'Too slow.' };
  $('#small').addEventListener('change', () => { small = $('#small').checked; show = stage(cv, DW, DH, small ? 667 / 844 : 1); });
  frames.push((time, dt) => { if (!hold && !window.__still) stepDuel(D, dt); if (hold && hold.phase === 'twitch') hold.r = hitR(D); const X = hold ? { ...D, ...hold, hit: hitR(D), band: 15, t: hold.t } : D; if (hold && hold.r !== undefined) X.r = hitR(D); if (hold && hold.share) X.r = hitR(D) + (startR(D) - hitR(D)) * hold.share; const s = SAY[X.phase]; if (say.textContent !== s) say.textContent = s; show((ctx) => drawDuelScene(ctx, X, cv.width / (small ? 667 : 844), time, dt, key, Rm, bg, small)); });
  const tap = () => { hold = null; for (const q of $('#moments').children) q.setAttribute('aria-pressed', 'false'); tapDuel(D); };
  cv.addEventListener('pointerdown', (ev) => { ev.preventDefault(); tap(); }); addEventListener('keydown', (ev) => { if (ev.code === 'Space' && !ev.repeat && !/BUTTON|INPUT|SELECT/.test(ev.target.tagName)) { ev.preventDefault(); tap(); } }); cv.addEventListener('keydown', (ev) => { if (ev.code === 'Enter') tap(); });
  for (const id of ['who', 'speed', 'bluff']) $(`#${id}`).addEventListener('change', (ev) => { D[id] = ev.target.value; D.phase = 'off'; D.t = 0; });
  for (const [n, o] of MOMENTS) { const b = document.createElement('button'); b.textContent = n; b.setAttribute('aria-pressed', 'false'); b.onclick = () => { hold = o; for (const q of $('#moments').children) q.setAttribute('aria-pressed', String(q === b)); }; $('#moments').append(b); }
  fanSection(Rm, bg);
  // a room with everybody in it
  { const c2 = $('#room'), sh = stage(c2, DW, DH, 1), k2 = {}, cyc = (list, time, each = 1.7) => { const i = Math.floor(time / each); return { ...posed(list[i % list.length], time % each), prev: undefined }; };
    frames.push((time, dt) => sh((ctx) => {
      const px = 735, py = 345, env = { time, motion: !reduced(), look: { x: px, y: py } }, f = (x, y) => Math.atan2(py - y, px - x), mk = (x, y, r, o) => ({ x, y, r: r * VS, facing: f(x, y), ...o });
      const A = [[W.drawFastestPen, W.drawFastestPenTell, mk(1010, 330, 34, { ...cyc(['idle', 'warnFan', 'fan', 'warnBlot', 'blot', 'warnLasso', 'lasso', 'tired'], time), range: 170, tx: 850, ty: 400 })], [W.drawGunslinger, W.drawGunslingerTell, mk(300, 270, 15, cyc(['walk', 'idle'], time))], [W.drawRattlespine, W.drawRattlespineTell, mk(480, 400, 13, { ...cyc(['idle', 'warn', 'strike', 'slither'], time), reach: 120 })], [W.drawTumblepage, W.drawTumblepageTell, mk(620, 200, 10, cyc(['roll', 'grow', 'warn', 'charge'], time))], [W.drawTumblepage, W.drawTumblepageTell, mk(180, 480, 24, cyc(['idle', 'warn'], time))], [W.drawDustJacket, W.drawDustJacketTell, mk(700, 590, 15, { ...cyc(['walk', 'warn', 'kick', 'idle'], time), range: 84 })], [W.drawVulture, W.drawVultureTell, mk(840, 200, 13, cyc(['circle', 'warn', 'dive', 'flee'], time))], [W.drawVulture, W.drawVultureTell, mk(1200, 590, 13, { ...posed('circle', time), seed: 2 })]];
      ctx.drawImage(bg, 0, 0, DW, DH); for (const [d, , e] of A) d(ctx, e, env); const jk = A[5][2], u = Math.floor(time / 1.7) % 4; if (u >= 2) W.drawDustCloud(ctx, { x: jk.x, y: jk.y, R: 100, k: ((u - 2) * 1.7 + time % 1.7) / 3.4 }, env);
      hero(ctx, k2, px, py, 0, dt); lightRoom(ctx, Rm, px, py, time); for (const [, t, e] of A) t(ctx, e, env);
    })); }
  const pic = (id, w, h, fn) => { const q = $(id); q.width = w * 3; q.height = h * 3; q.style.width = `${w}px`; const g = q.getContext('2d'); g.scale(3, 3); fn(g); }, move = (g, x, y, fn) => { g.save(); g.translate(x, y); fn(); g.restore(); };
  pic('#shelf', 844, 300, (g) => { g.fillStyle = '#1b2a30'; g.fillRect(0, 0, 844, 300); g.fillStyle = '#4a3420'; g.fillRect(0, 264, 844, 36); ['nightshift', 'sunken', 'horror', 'western'].forEach((b, i) => move(g, 40 + i * 98, 264 - 216, () => shelfSpine(g, b, 84, 216, 'open', 2, 5))); W.drawSpine(g, 462, 48, 78, 216); move(g, 590, 18, () => shelfCover(g, 'western', 180)); });
  W.CHAPTER_IDS.forEach((c, i) => pic(`#ch${i}`, 270, 180, (g) => drawPicture(g, c, 270, 180)));
  $('#squint').addEventListener('change', (ev) => document.body.classList.toggle('squint', ev.target.checked)); run();
}
if (IN_BROWSER) { if ($('#look-A')) looksPage(); if ($('#duel')) posesPage(); }

// ======================================================================
// Node half
// ======================================================================
const CSS = `:root{color-scheme:dark;--bg:#0f2329;--mid:#183740;--ink:#f1f6e8;--dim:#a9c4bf;--mint:#8ff0dc;--btn:#28505a}
*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 Bitter,Georgia,serif;overflow-x:clip}
.band{padding-block:clamp(20px,3vw,44px);padding-left:max(4vw,16px,env(safe-area-inset-left,0px));padding-right:max(4vw,16px,env(safe-area-inset-right,0px))}.band.alt{background:var(--mid)}
h1,h2{font-family:Rye,Rockwell,Georgia,serif;font-weight:400;line-height:1.08;margin:0;text-wrap:balance}h1{font-size:clamp(32px,6vw,50px)}h2{font-size:28px}h3{font-weight:400;font-size:15px;color:var(--dim);margin:18px 0 6px}p{margin:.5em 0;max-width:66ch}
canvas{display:block;max-width:100%;height:auto;background:#050c0e;border-radius:6px}.row{display:flex;flex-wrap:wrap;gap:16px;margin-top:14px}figure{margin:0;max-width:100%}figcaption{font-size:14px;color:var(--dim);margin-top:4px}
label.sw{display:inline-flex;align-items:center;gap:10px;min-height:44px;margin-right:22px;cursor:pointer}input[type=checkbox]{width:22px;height:22px;accent-color:var(--mint)}
button,select{font:inherit;color:var(--ink);background:var(--btn);border:0;border-radius:8px;min-height:44px;padding:0 14px;cursor:pointer}button[aria-pressed=true]{background:var(--mint);color:#06231f}button:hover{filter:brightness(1.15)}:focus-visible{outline:3px solid var(--mint);outline-offset:2px}
.btns{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}`;
const FONTS = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bitter:wght@400;700&family=Rye&display=swap">';
const head = (title, about) => `<title>${title}</title>\n<meta name="claude:search" content="${about}">\n<meta name="claude:viewport-fit-sides" content="cover">\n${FONTS}\n<style>${CSS}</style>`;
const sw = (id, t) => `<label class="sw"><input type="checkbox" id="${id}">${t}</label>`;
const looksHtml = `${head('Three Western looks', 'Three moving art directions for The Western, book 4 of the game Overdue: the boss, the town at night and the quick-draw duel at real phone size, with a recommended pick. A picture comparison page.')}
<div class="band"><h1>Who is The Fastest Pen?</h1><p>Pick: <b>A</b>. The duel is won by watching a hand, and A is the look with the biggest, clearest hands.</p><p>Each look runs the same duel: stare, bluff (hand up, ring breaks), stare, NOW (hand low, ring solid white), your huge book.</p>${sw('zoom', 'Twice phone size')}${sw('still', 'Reduced motion')}</div>
${LOOKS.map((L, i) => `<section class="band${i % 2 ? '' : ' alt'}"><h2>${L.id}. ${L.name}</h2><p>${L.say}</p><div class="row"><canvas id="look-${L.id}"></canvas></div></section>`).join('\n')}`;
const opt = (id, name, list) => `<label class="sw">${name} <select id="${id}">${list.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>`;
const posesHtml = `${head('Western cast preview', 'A moving preview of the art for The Western, book 4 of the game Overdue: a playable quick-draw duel, the clean draw that clears a room with one thrown book per enemy, the boss and five other figures with a button for every pose, the lit room, book cover, spine and five chapter pictures.')}
<style>.wide{overflow-x:auto;margin-top:14px}.wide canvas{max-width:none}#duel{cursor:pointer;touch-action:manipulation}.squint canvas{filter:blur(2.5px)}.bar{position:sticky;top:env(safe-area-inset-top,0px);z-index:2;background:var(--bg);padding-block:4px}.cast{display:grid;grid-template-columns:minmax(0,auto) minmax(0,1fr);gap:18px;align-items:start;margin-top:14px}@media(max-width:820px){.cast{grid-template-columns:minmax(0,1fr)}}#say{font-size:20px;min-height:1.5em;margin:10px 0 0}</style>
<div class="band"><h1>The Western: play the duel, meet the cast</h1><p>Everything is at real phone size, except the single figures beside the pose buttons (2.2 times bigger). There is no sound here on purpose: the duel has to be fair without it.</p></div>
<div class="band bar">${sw('still', 'Reduced motion')}${sw('dim', 'Poses in the dark')}${sw('left', 'Face left')}${sw('squint', 'Squint')}</div>
<section class="band alt"><h2>The duel</h2><p>When the bell rings, watch his hand. Tap DRAW when it drops to clear the room.</p><p>Tap the picture to start, then tap it again to draw. Hand high and empty is a bluff: wait.</p>${opt('who', 'Against', [['boss', 'The Fastest Pen'], ['slinger', 'Gunslinger']])}${opt('speed', 'Speed', [['slow', 'Slow (quiet room)'], ['fast', 'Fast (loud room)']])}${opt('bluff', 'Bluff', [['maybe', 'Maybe'], ['no', 'Honest'], ['yes', 'Always']])}${sw('small', 'Small phone (667 x 331)')}${sw('lights', 'Lighting off')}<p id="say" role="status"></p><div class="wide" style="margin-top:8px"><canvas id="duel" tabindex="0" aria-label="The duel. Tap, or press Enter, to start and to draw."></canvas></div><h3>Hold one moment still</h3><div class="btns" id="moments" style="margin-top:0"></div></section>
<section class="band"><h2>A clean draw</h2><p>One book per enemy, nearest first, then the huge book on the gunslinger. A beaten enemy leaves a white page with a hole. The boss gets cracks and stays up.</p><div class="btns" id="kinds"></div><div class="btns"><button id="replay">Replay</button>${sw('slow', 'Slow motion (5 times slower)')}</div><p id="shot" style="color:var(--dim)"></p><div class="wide" style="margin-top:8px"><canvas id="fan"></canvas></div></section>
<section class="band alt"><h2>In the room</h2><div class="wide"><canvas id="room"></canvas></div></section>
${CAST.map(({ id, name, say }, i) => `<section class="band${i % 2 ? ' alt' : ''}"><h2>${name}</h2><p>${say}</p><div class="cast"><canvas id="big-${id}"></canvas><div class="btns" id="btn-${id}"></div></div><h3>Every pose at phone size</h3><div class="wide" style="margin-top:6px"><canvas id="sheet-${id}"></canvas></div></section>`).join('\n')}
<section class="band alt"><h2>On the shelf</h2><p>Four spines from the game's own bookshelf, the western spine on its own, and the cover.</p><div class="wide"><canvas id="shelf"></canvas></div></section>
<section class="band"><h2>Chapter pictures</h2><div class="row">${W.CHAPTERS.map((c, i) => `<figure><canvas id="ch${i}"></canvas><figcaption>${i + 1}. ${c}</figcaption></figure>`).join('')}</div></section>`;

async function shots(out, join, only) {   // independent pages side by side; --only=looks,fan,fanstill,duel844,duel667,rooms,sheets runs some of them
  const { chromium } = await import('playwright'), b = await chromium.launch();
  const open = async (n = 'preview') => { const p = await b.newPage({ viewport: { width: 1760, height: 1000 }, deviceScaleFactor: 2 }), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.route(/^https?:/, (r) => r.abort()); await p.goto(`file://${join(out, `${n}.html`)}`, { waitUntil: 'domcontentloaded' }); return [p, async () => { if (errs.length) throw new Error(`page errors: ${errs.slice(0, 3).join(' / ')}`); await p.close(); }]; };
  const hold = async (p, t) => { await p.evaluate((v) => { window.__hold = v; }, t); await p.waitForTimeout(250); }, snap = async (p, id, n) => { await p.locator(id).scrollIntoViewIfNeeded(); await p.waitForTimeout(150); return p.locator(id).screenshot({ path: join(out, `${n}.png`) }); };
  const looks = async () => { const [p, done] = await open('looks'); for (const [n, t] of [['stare', 2.4], ['bluff', 3.2], ['now', 4.9], ['clean', 5.9]]) { await hold(p, t); for (const L of 'ABC') await snap(p, `#look-${L}`, `look-${L}-${n}`); } await done(); };
  const duel = async (w) => { const [p, done] = await open(); if (w === 667) await p.check('#small'); await hold(p, 1.2); for (const [n] of MOMENTS) { await p.locator('#moments').getByRole('button', { name: n, exact: true }).click(); await p.waitForTimeout(200); await snap(p, '#duel', `duel-${w}-${n.replace(/\W+/g, '-')}`); } await p.check('#squint'); for (const n of ['bluff', 'now']) { await p.locator('#moments').getByRole('button', { name: n, exact: true }).click(); await p.waitForTimeout(200); await snap(p, '#duel', `duel-${w}-${n}-squint`); } await p.uncheck('#squint'); await p.check('#still'); for (const n of ['toll 1', 'bluff', 'now']) { await p.locator('#moments').getByRole('button', { name: n, exact: true }).click(); await p.waitForTimeout(200); await snap(p, '#duel', `duel-${w}-${n.replace(/\W+/g, '-')}-still`); } await done(); };
  const rooms = async () => { const [p, done] = await open(); for (const t of [2, 6, 9.2]) { await hold(p, t); await snap(p, '#room', `room-${t}`); } await done(); };
  const sheets = async () => { const [p, done] = await open(); await hold(p, 0.7); for (const mode of ['lit', 'dark', 'still', 'left', 'squint']) { const id = { dark: '#dim', still: '#still', left: '#left', squint: '#squint' }[mode]; if (id) await p.check(id); await p.waitForTimeout(200); for (const c of CAST) await snap(p, `#sheet-${c.id}`, `sheet-${c.id}-${mode}`); if (id) await p.uncheck(id); } await snap(p, '#shelf', 'shelf'); for (let i = 0; i < 5; i++) await snap(p, `#ch${i}`, `chapter-${i + 1}`); await done(); };
  const FT = [['first', 0.75], ['sweep', 1.15], ['wind', 0], ['slam', 0], ['after', 0], ['bounty', 0]];
  const fan = (still) => async () => { const [p, done] = await open(); if (still) await p.check('#still'); for (const [i, k] of [[0, '4'], [1, '20'], [2, '60'], [3, 'boss']]) { await p.locator('#kinds button').nth(i).click(); const end = 0.5 + { 0: 0.63, 1: 1.36, 2: 1.45, 3: 0.95 }[i]; for (const [n, t] of FT) { const at = t || end + { wind: -0.13, slam: 0.05, after: 0.35, bounty: 0.6 }[n]; await p.evaluate((v) => { window.__fan = v; }, at); await p.waitForTimeout(160); await snap(p, '#fan', `fan-${k}-${n}${still ? '-still' : ''}`); if (still && n !== 'after') continue; } } await done(); };
  try { const all = { looks, fan: fan(false), fanstill: fan(true), duel844: () => duel(844), duel667: () => duel(667), rooms, sheets }; await Promise.all(Object.keys(all).filter((k) => !only || only.includes(k)).map((k) => all[k]())); } finally { await b.close(); }
}
async function node() {
  const { build } = await import('esbuild'), { mkdir, writeFile } = await import('node:fs/promises'), { fileURLToPath } = await import('node:url'), { join, resolve } = await import('node:path');
  const self = fileURLToPath(import.meta.url), root = resolve(self, '../../..'), out = join(root, 'art-shots/western');
  await mkdir(out, { recursive: true });
  const js = (await build({ entryPoints: [self], bundle: true, format: 'iife', minify: true, write: false, target: 'es2021', logLevel: 'error', external: ['esbuild', 'playwright', 'node:*'], define: { 'import.meta.url': '""' } })).outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const pages = { looks: looksHtml, preview: posesHtml };
  for (const [n, h] of Object.entries(pages)) await writeFile(join(out, `${n}.html`), `${h}\n<script>\n${js}\n</script>\n`);
  if (process.argv.includes('--shots')) await shots(out, join, (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean).join() || null);
  console.log('wrote', Object.keys(pages).map((n) => join(out, `${n}.html`)).join(' '));
}
if (!IN_BROWSER) node().catch((err) => { console.error(err); process.exit(1); });
