// The Clockwork Archive (book 6) art: The Grandfather, Tick, Card Shark, Qwerty Crab, Cuckoo, the turning gears, theme, cover, spine, chapters.
//
//@CONTRACT@

import { TAU, INK, LIGHT, SS, spr, white, cacheGet, cacheSet, toon, tEll, tBox, tPoly, fillEll, stroke, eyeWhite, pupilSprite, dark, light } from '../toon.js';

/** Body colours. Enemy hues (red / orange / pink) or pale. Asserted in the test, with the floor and gear contrast. */
export const COL = {
  clock: { hood: '#c2512f', case: '#a8452b', roof: '#b34e2c', dial: '#fff3d6', bob: '#f0a030', core: '#d8433c', nose: '#f0a030', weight: '#e2643c' },
  tick: { body: '#d8433c', hot: '#ff8a6b', dial: '#fff3d6', leg: '#c23a34', num: '#c0182b' },
  shark: { top: '#e2643c', belly: '#ffd9b8', mouth: '#6a1420', card: '#fff3d6', card2: '#f6dfb4', tab: '#e0483a' },
  crab: { body: '#d8433c', claw: '#ff6f4a', arm: '#e8553f', leg: '#c23a34', paper: '#fff3d6' },
  cuckoo: { case: '#b8522e', roof: '#d1572c', bird: '#ff7a4a', crest: '#ff5c5c', beak: '#ffb43a', cone: '#a8452b' },
};
/** Metal of the place: dull and dark, hue 44 to 48, so it is neither an enemy (below 40) nor a coin (bright). trim = small bright bits on the figures only. */
export const BRASS = { deep: '#2e2816', dark: '#3c3420', mid: '#4d4326', lt: '#665930', hi: '#86763f', trim: '#e0b040', steel: '#7f8a93', steelDk: '#4b535a' };
/** Signs drawn over the dark. danger = "will hit here", open = "hit this now". */
export const SIGN = { danger: '#ff4d5e', eye: '#fff0ea', open: '#ffffff', dust: '#ffd9a0' };
/** Signs of the gears: pale steel for "turns this way", yellow-green for "about to change". Neither coin, enemy nor player. */
export const GEAR = { way: '#cdd6d8', turn: '#e6ff7a', loud: '#f4fbff' };

// ---------------------------------------------------------------- small helpers (as in conservatory.js)
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);
const rnd = (i, n = 0) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
const L0 = [Math.cos(LIGHT), Math.sin(LIGHT)], LV = { 1: L0, '-1': [-L0[0], L0[1]] };   // the light as a flipped sprite sees it
const FONT = 'ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif';
/** A cached sprite cropped to a box [x0, y0, x1, y1], d px per unit. */
function part(key, [x0, y0, x1, y1], draw, d = 2) {
  let c = cacheGet(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = Math.ceil((x1 - x0) * d); c.height = Math.ceil((y1 - y0) * d);
    c.bx = x0; c.by = y0; c.bw = x1 - x0; c.bh = y1 - y0;
    const g = c.getContext('2d'); g.scale(d, d); g.translate(-x0, -y0); g.lineJoin = g.lineCap = 'round'; draw(g); cacheSet(key, c);
  }
  return c;
}
function whiteOf(c) {
  if (!c.bw) return white(c);
  if (c._w) return c._w;
  const w = document.createElement('canvas'); w.width = c.width; w.height = c.height;
  const g = w.getContext('2d'); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, w.width, w.height);
  w.bx = c.bx; w.by = c.by; w.bw = c.bw; w.bh = c.bh;
  return (c._w = w);
}
/** Draw a sprite of either kind with its origin at (x, y). fl = as a white hit flash. */
function put(ctx, c0, x = 0, y = 0, s = 1, fl = false) {
  const c = fl ? whiteOf(c0) : c0;
  if (c.bw) ctx.drawImage(c, x + c.bx * s, y + c.by * s, c.bw * s, c.bh * s); else ctx.drawImage(c, x - c.half * s, y - c.half * s, c.half * 2 * s, c.half * 2 * s);
}
/** Run fn with the origin moved, turned and scaled. */
function at(ctx, x, y, a, sx, sy, fn) { ctx.save(); ctx.translate(x, y); if (a) ctx.rotate(a); if (sx !== 1 || sy !== 1) ctx.scale(sx, sy); fn(); ctx.restore(); }
const stateOf = (e, list) => (list.includes(e.state) ? e.state : list[0]);
function dirOf(e) { const c = Math.cos(e.facing || 0); if (!e._dir || Math.abs(c) > 0.2) e._dir = c < 0 ? -1 : 1; return e._dir; }
const lookAt = (e, env, x = e.x, y = e.y) => (env.look ? Math.atan2(env.look.y - y, env.look.x - x) : e.facing || 0);
const progress = (e, len) => clamp01(e.k ?? (e.t || 0) / len);
function shadow(ctx, x, y, rx, ry) { fillEll(ctx, x, y, rx, ry, 'rgba(0,0,0,0.36)'); }
/** One live tube through a list of points: ink, colour, highlight. */
function tube(ctx, pts, w, col, fl) {
  const s = (c, n, o = 0) => { ctx.strokeStyle = c; ctx.lineWidth = n; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x + L0[0] * o, y + L0[1] * o) : ctx.moveTo(x + L0[0] * o, y + L0[1] * o))); ctx.stroke(); };
  ctx.lineCap = ctx.lineJoin = 'round'; s(INK, w + 4.2); s(fl ? '#fff' : col, w); if (!fl) s(light(col, 0.4), w * 0.26, w * 0.24);
}
const limb = (g, p, c, w) => { stroke(g, p, INK, w + 4); stroke(g, p, c, w); };
const xEye = (g, x, y, r, w = 2.6) => { for (const s of [-1, 1]) stroke(g, [[x - r, y - r * s], [x + r, y + r * s]], INK, w); };
function swirl(g, x, y, r) { eyeWhite(g, x, y, r); g.strokeStyle = INK; g.lineWidth = Math.max(1.1, r * 0.24); g.beginPath(); for (let i = 0; i <= 20; i++) { const a = i * 0.6, q = r * 0.85 * i / 20; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.stroke(); }
/** One eye in a mood: open, wince, daze, dead, shut. s = which way a wince closes. */
function eye(g, x, y, r, mood, s = 1) {
  if (mood === 'daze') swirl(g, x, y, r * 1.1); else if (mood === 'dead') xEye(g, x, y, r * 0.75, Math.max(2.4, r * 0.4)); else if (mood === 'wince') stroke(g, [[x - r * 0.8 * s, y - r * 0.8], [x + r * 0.7 * s, y], [x - r * 0.8 * s, y + r * 0.8]], INK, Math.max(2.4, r * 0.4)); else eyeWhite(g, x, y, r);
}
/** Live pupils at a list of eyes [[x, y], ...], in the current transform. d = -1 when the figure is mirrored. */
function pupils(ctx, eyes, r, a, d = 1, iris = INK) { for (const [x, y] of eyes) put(ctx, pupilSprite(r, iris), x + Math.cos(a) * d * r * 0.36, y + r * 0.1 + Math.sin(a) * r * 0.36); }
const HOT = '#e01838';
/** Toothed outline: n teeth, tips at r, roots at q. */
function cog(g, n, r, q, x = 0, y = 0) { for (let i = 0; i < n * 4; i++) { const a = (i - 0.5) / (n * 4) * TAU, d = i % 4 < 2 ? r : q; if (i) g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); else g.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.closePath(); }
const tCog = (g, x, y, r, n, col, L = L0, lw = 3.6) => { toon(g, (q) => cog(q, n, r, r * 0.78, x, y), col, { cx: x, cy: y, rx: r, ry: r }, L, lw); fillEll(g, x, y, r * 0.3, r * 0.3, INK); };
/** A coil spring from (0,0) along +x. */
function spring(g, len, h, n, col, w = 3) { const p = []; for (let i = 0; i <= n * 8; i++) { const u = i / (n * 8), a = u * n * TAU; p.push([u * len + Math.cos(a) * h * 0.5 - h * 0.5, Math.sin(a) * h]); } limb(g, p, col, w); }

// ---------------------------------------------------------------- signs shared by the whole cast
const bang = () => spr('ck|bang', 17, (g) => { for (const [c, w] of [[INK, 10], [SIGN.danger, 5.6]]) { stroke(g, [[0, -11], [0, 1]], c, w); stroke(g, [[0, 9], [0, 9.2]], c, w); } });
const star = () => spr('ck|star', 9, (g) => { const p = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 2.7 : 6.2, a = (i / 10) * TAU - Math.PI / 2; p.push([Math.cos(a) * r, Math.sin(a) * r]); } tPoly(g, p, SIGN.dust, undefined, 3); });
const chev = () => spr('ck|chev', 15, (g) => { for (const [c, w] of [[INK, 8.4], [SIGN.danger, 4.6]]) stroke(g, [[-5, -9], [5, 0], [-5, 9]], c, w); });
const markSpr = () => spr('ck|mark', 15, (g) => { for (const [c, w] of [[INK, 7.4], [SIGN.open, 3.8]]) stroke(g, [[-7, 6], [-7, -7], [6, -7]], c, w); });
/** Three stars going round a dizzy head. */
function stars(ctx, x, y, r, env, t, s = 1) { for (let i = 0; i < 3; i++) { const a = (env.motion ? t * 3 : 0.5) + i * TAU / 3; put(ctx, star(), x + Math.cos(a) * r, y + Math.sin(a) * r * 0.3, s); } }
/** White corner marks round something to hit now. */
function marks(ctx, x, y, w, h, env, t, s = 1) { const o = env.motion ? 2.5 + 2.5 * Math.sin(t * 7) : 2; for (let i = 0; i < 4; i++) { const u = i % 2 ? 1 : -1, v = i > 1 ? 1 : -1; ctx.save(); ctx.translate(x + u * (w + o), y + v * (h + o)); ctx.scale(-u * s, -v * s); put(ctx, markSpr()); ctx.restore(); } }
function warnMark(ctx, x, y, env, t, s = 1) { put(ctx, bang(), x, y, s * (env.motion ? 1.05 + 0.5 * Math.exp(-t * 9) : 1.05)); }
/** A danger area: faint, with a stronger part that grows to full as the blow comes. path(k) adds the shape at size k. */
function area(ctx, path, k) {
  ctx.fillStyle = 'rgba(255,77,94,0.17)'; ctx.beginPath(); path(1); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = SIGN.danger; ctx.lineWidth = 2.6; ctx.stroke();
  if (k > 0.02) { ctx.fillStyle = 'rgba(255,77,94,0.34)'; ctx.beginPath(); path(k); ctx.fill(); }
}
/** A lane from (x, y) along a, R long and w to each side, filling as k goes to 1. */
function lane(ctx, x, y, a, R, w, k, from = 0) { at(ctx, x, y, a, 1, 1, () => area(ctx, (q) => ctx.roundRect(from, -w, Math.max(1, (R - from) * q), w * 2, Math.min(w, (R - from) * q / 2)), k)); }
function chevs(ctx, x, y, a, d0, d1, step, s = 0.8) { for (let d = d0; d <= d1; d += step) at(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, a, 1, 1, () => put(ctx, chev(), 0, 0, s)); }
/** Arcs of sound: danger-red when they hurt, pale when they only tell you something made a noise. */
function arcs(ctx, x, y, r, a, half, col, w) { ctx.lineCap = 'round'; for (const [c, n] of [[INK, w + 3.6], [col, w]]) { ctx.strokeStyle = c; ctx.lineWidth = n; ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), a - half, a + half); ctx.stroke(); } }
/** A word on a jagged burst, so a sound also reads muted. */
const shout = (word, w, h, px, fill = '#fff3d6', ink = '#c0182b') => part(`ck|say|${word}`, [-w - 4, -h - 4, w + 4, h + 4], (g) => {
  const p = []; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, q = i % 2 ? 0.8 : 1; p.push([Math.cos(a) * w * q, Math.sin(a) * h * q]); } tPoly(g, p, fill, undefined, 4); g.font = `900 ${px}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink; g.fillText(word, 0, 1, w * 1.5);
}, SS);
const pop = (env, t) => (env.motion ? 1 + 0.35 * Math.exp(-t * 9) : 1);
/** How strongly a figure is drawn again over the dark layer. On a lit figure this repeats the same pixels, so nothing changes there. */
export const DIM_LIFT = 0.42;

// ======================================================================
// Tick: a stopwatch with legs. Jumps on your back and counts down
// ======================================================================
export const TICK_STATES = ['walk', 'warn', 'jump', 'ride', 'thrown', 'burst', 'hit', 'defeated'];
const K = COL.tick, T_EYES = [[-5.4, -4.4], [5.4, -4.4]];
const tickLeg = () => part('ct|leg', [-5, -12, 19, 14], (g) => limb(g, [[0, 0], [9, -6], [13, 7]], K.leg, 3), SS);
const tickBody = (f) => spr(`ct|body|${f}`, 28, (g) => {
  tBox(g, -4.5, -26, 9, 9, 2.5, BRASS.trim, L0); limb(g, [[11, -14], [14, -18]], BRASS.trim, 3.4);   // the crown and the side button
  tEll(g, 0, 0, 16.5, 16.5, f === 'hot' ? K.hot : K.body, L0); fillEll(g, 0, 0, 12.2, 12.2, INK); fillEll(g, 0, 0, 11.4, 11.4, K.dial);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; stroke(g, [[Math.cos(a) * 10.6, Math.sin(a) * 10.6], [Math.cos(a) * 9.4, Math.sin(a) * 9.4]], INK, 1.1); }
  tickFace(g, f);
});
function tickFace(g, f) {
  const m = { hit: 'wince', dead: 'dead' }[f] || 'open'; T_EYES.forEach(([x, y], i) => eye(g, x, y, 4, m, i ? -1 : 1));
  if (m === 'open') { stroke(g, [[-10, -11], [-2, -7.6]], INK, 2.6); stroke(g, [[10, -11], [2, -7.6]], INK, 2.6); }
  if (f === 'hot' || f === 'grin') { g.fillStyle = INK; g.beginPath(); g.moveTo(-6, 3); g.quadraticCurveTo(0, 14, 6, 3); g.quadraticCurveTo(0, 6, -6, 3); g.fill(); for (const x of [-2.4, 0.4, 3]) stroke(g, [[x, 5], [x - 0.3, 6.4]], '#fff', 1.4); } else stroke(g, m === 'open' ? [[-3.6, 5.4], [3.6, 4.4]] : [[-3.6, 6], [-1, 4.4], [1.4, 6], [3.8, 4.4]], INK, 1.9);
}
const tickGlow = (f) => spr(`ct|glow|${f}`, 15, (g) => tickFace(g, f));
/** The count, big: a red disc, a pale ring that runs out (drawn live), a white digit. */
const countSpr = (n, hot) => spr(`ct|count|${n}|${hot}`, 25, (g) => { fillEll(g, 0, 0, 23, 23, INK); fillEll(g, 0, 0, 17, 17, hot ? '#fff3d6' : '#c0182b'); g.font = `900 30px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = hot ? '#c0182b' : '#ffffff'; g.fillText(String(n), 0, 1.6); });
const boom = () => spr('ct|boom', 40, (g) => { const ring = (r, q, c, l) => { const p = []; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, d = i % 2 ? r * q : r * (0.92 + 0.08 * Math.sin(i * 3)); p.push([Math.cos(a) * d, Math.sin(a) * d]); } tPoly(g, p, c, undefined, l); }; ring(37, 0.72, '#ff6b3d', 4.4); ring(26, 0.7, '#ffb45c', 0.1); ring(15, 0.7, '#fff3d6', 0.1); });
const tickBits = () => spr('ct|bits', 26, (g) => { tCog(g, -13, 6, 7, 7, K.hot); tCog(g, 14, -5, 5.4, 6, K.body); at(g, 2, 12, -0.4, 1, 1, () => spring(g, 16, 4, 4, K.hot, 2)); at(g, -8, -13, 0.6, 0.7, 0.7, () => put(g, tickLeg())); });
const tickWreck = () => spr('ct|wreck', 30, (g) => {   // on its back, glass cracked, the spring out
  for (const [x, a, s] of [[-13, -2.4, 1], [-5, -1.9, 1], [7, -1.2, -1], [14, -0.7, -1]]) at(g, x, 4, a + (s < 0 ? 0 : Math.PI), s, 1, () => put(g, tickLeg(), 0, 0, 0.9)); at(g, 0, 7, 0.3, 1, 0.82, () => { put(g, tickBody('dead')); stroke(g, [[-9, 5], [-3, 1], [0, 6], [6, 2], [9, 6]], INK, 1.4); }); at(g, 9, 3, -0.7, 1, 1, () => { spring(g, 17, 4.4, 4, K.hot, 2.2); fillEll(g, 18, 0, 3.4, 3.4, INK); fillEll(g, 18, 0, 2, 2, K.dial); });
});
const countOf = (e) => Math.max(1, Math.min(5, Math.round(e.count ?? 5 - Math.floor(e.t || 0))));
function tickPose(e, env) {
  const s = stateOf(e, TICK_STATES), k = (e.r || 13) / 13, t = e.t || 0, m = env.motion, T = env.time + (e.seed || 0), q = progress(e, { warn: 0.6, jump: 0.4, burst: 0.4 }[s] || 1), d = dirOf(e);
  const o = { s, k, x: 0, y: 0, a: 0, sx: 1, sy: 1, f: 'calm', legs: 1, step: 0, z: 0, d };
  if (s === 'walk') { o.step = m ? Math.sin(T * 14) : 0; o.y = m ? -Math.abs(o.step) * 1.8 : 0; o.a = m ? Math.sin(T * 7) * 0.08 : 0; }
  if (s === 'warn') { o.sy = 0.86 - 0.16 * q; o.sx = 1.08 + 0.1 * q; o.y = 4 + 3 * q; o.x = m ? Math.sin(t * 52) * 1.3 : 0; o.a = -0.14 * d; o.legs = 1.25; o.f = 'grin'; }
  if (s === 'jump') { o.z = Math.sin(q * Math.PI) * (e.hop ?? 30); o.sy = 1.14; o.sx = 0.92; o.a = mix(-0.35, 0.3, q) * d; o.legs = 1.3; o.f = 'grin'; }
  if (s === 'ride') { const n = countOf(e), beat = m ? Math.exp(-(t % 1) * 7) : 0; o.y = -6; o.sx = o.sy = 0.92 + beat * 0.14; o.a = m ? Math.sin(t * 24) * (n < 3 ? 0.12 : 0.05) : 0.06; o.f = n < 3 && (!m || t % 0.24 < 0.12) ? 'hot' : 'grin'; o.legs = 0.8; }
  if (s === 'thrown') { o.a = m ? t * 15 * d : 0.9 * d; o.z = 10; o.f = 'hit'; o.legs = 1.2; }
  if (s === 'hit') { o.a = -0.25 * d; o.sx = 0.94; o.f = 'hit'; }
  return o;
}
const tickFig = (ctx, e, o, fn) => at(ctx, e.x + o.x * o.k, e.y + (o.y - o.z) * o.k, o.a, o.k * o.sx, o.k * o.sy, fn);
export function drawTick(ctx, e, env) {
  const o = tickPose(e, env), { s, k } = o, fl = !!e.flash, t = e.t || 0, m = env.motion;
  if (s === 'burst') { const q = progress(e, 0.4), R = e.burst ?? 70; if (q >= 1) return; ctx.globalAlpha = q < 0.5 ? 1 : 2 - q * 2; put(ctx, boom(), e.x, e.y, R / 37 * (m ? 0.45 + 0.55 * Math.sqrt(q) : 0.85)); put(ctx, tickBits(), e.x, e.y, k * (m ? 1 + q * 1.6 : 1.7)); ctx.globalAlpha = 1; return; }
  if (s === 'defeated') { shadow(ctx, e.x, e.y + 14 * k, 20 * k, 6 * k); put(ctx, tickWreck(), e.x, e.y, k * (m ? 1 + 0.2 * Math.exp(-t * 9) : 1), fl); return; }
  if (s !== 'ride') shadow(ctx, e.x, e.y + 18 * k, (17 - o.z * 0.2) * k, 5.5 * k);
  tickFig(ctx, e, o, () => {
    for (const u of [-1, 1]) for (let i = 0; i < 3; i++) at(ctx, u * 11, -3 + i * 6, u * ((i - 1) * 0.34 + (s === 'jump' ? 0.7 : 0) + (m && s !== 'ride' ? Math.sin(env.time * 14 + i * 2 + u) * (s === 'walk' ? 0.3 : 0.08) : 0)), u * o.legs, 1, () => put(ctx, tickLeg(), 0, 0, 1, fl));
    put(ctx, tickBody(o.f), 0, 0, 1, fl); if (!fl && o.f !== 'hit') pupils(ctx, T_EYES, 4, lookAt(e, env), 1, o.f === 'calm' ? INK : HOT);
  });
}
/** ride: e.count 5..1 (default: from t), e.burst (70) = the ring that shows from 3 on; e.pip = 0..1 how much of this second is gone (default t % 1). warn: e.range (110) along facing. */
export function drawTickTell(ctx, e, env) {
  const o = tickPose(e, env), { s, k } = o, t = e.t || 0, m = env.motion, R = e.burst ?? 70, a = e.facing || 0;
  if (s === 'burst') { const q = progress(e, 0.4); if (q >= 1) return; ctx.globalAlpha = 1 - q * 0.6; for (const [c, w] of [[INK, 9], [SIGN.danger, 5]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(e.x, e.y, R * (m ? 0.5 + 0.5 * Math.sqrt(q) : 1), 0, TAU); ctx.stroke(); } ctx.globalAlpha = (1 - q) * 0.7; put(ctx, boom(), e.x, e.y, R / 37 * (m ? 0.45 + 0.55 * Math.sqrt(q) : 0.85)); ctx.globalAlpha = 1; return; }
  if (s === 'defeated') return;
  if (s === 'warn') { const D = e.range ?? 110, q = progress(e, 0.6); lane(ctx, e.x, e.y, a, D, 15 * k, q, 18 * k); chevs(ctx, e.x, e.y, a, 34 * k, D - 14, 30, 0.75); }
  if (s === 'ride' || s === 'thrown') { const n = countOf(e); if (n <= 3) { ctx.globalAlpha = [0, 1, 0.75, 0.5][n]; at(ctx, e.x, e.y, 0, 1, 1, () => area(ctx, (q) => ctx.arc(0, 0, R * q, 0, TAU), s === 'ride' ? (3 - n + clamp01(e.pip ?? t % 1)) / 3 : 0)); ctx.globalAlpha = 1; } }
  if (!e.flash) tickFig(ctx, e, o, () => { ctx.globalAlpha = s === 'ride' || s === 'jump' || s === 'thrown' ? 0.8 : DIM_LIFT; put(ctx, tickBody(o.f)); ctx.globalAlpha = 1; put(ctx, tickGlow(o.f)); if (o.f !== 'hit') pupils(ctx, T_EYES, 4, lookAt(e, env), 1, o.f === 'calm' ? INK : HOT); });
  if (s === 'walk') { const u = m ? (env.time + (e.seed || 0)) % 1 : 0.2; if (u < 0.45) { ctx.globalAlpha = 1 - u / 0.45; for (const d of [-1, 1]) arcs(ctx, e.x, e.y - 4 * k, (24 + u * 12) * k, d > 0 ? -0.5 : Math.PI + 0.5, 0.35, SIGN.dust, 2.2); ctx.globalAlpha = 1; } }   // every tick can be seen
  if (s === 'warn') warnMark(ctx, e.x, e.y - 42 * k, env, t, k);
  if (s === 'ride' || s === 'thrown') {
    const n = countOf(e), z = k * (n < 3 ? 1.22 : 1.08) * (m && s === 'ride' ? 1 + 0.3 * Math.exp(-(e.pip ?? t % 1) * 9) : 1), x = e.x, y = e.y - (s === 'ride' ? 58 : 50) * k;
    put(ctx, countSpr(n, n < 3 ? 1 : 0), x, y, z); ctx.lineCap = 'butt'; ctx.strokeStyle = n < 3 ? SIGN.danger : '#fff3d6'; ctx.lineWidth = 3.4 * z; ctx.beginPath(); ctx.arc(x, y, 19.6 * z, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.02, 1 - clamp01(e.pip ?? (s === 'ride' ? t % 1 : 0)))); ctx.stroke();
  }
}
