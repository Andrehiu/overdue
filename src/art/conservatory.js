// The Overgrown Conservatory (book 5) art: The Perennial, Snapdragon, Pollen Puff, Hedge Hog, Mantiscript, the vines, theme, cover, spine, chapters.
//
// CONTRACT (everything the game needs to know)
// Every monster:  drawX(ctx, e, env), then drawXTell(ctx, e, env) with the same e AFTER renderLights() (eyes, warnings, "hit this now")
//   e   = { x, y, r, state, t, k, facing, flash, prev, seed }   x, y = hitbox centre in world px · r = hitbox radius (art scales with it)
//         state = one of the lists below (unknown -> the first one) · t = seconds since the state began · k = 0..1 progress of a timed state (left out: a default length is used)
//         facing = angle in radians · flash = true while the white hit flash shows · prev = the state before this one, seed = any number (both optional)
//   env = { time, motion, look }   time = game seconds · motion = false for reduced motion · look = { x, y } the player: the pupils follow it, and every danger area leaves a clear window of 27 px round it (optional)
// A red shape is where the MIDDLE of the player gets hit, so the inputs include the player's own size (src/fit/conservatory.js works them out from the rules). The blow lands exactly when a warning reaches k = 1:
// the jaws, blades, cane and spikes shoot out in the last tenth of it.
// The art never moves a hitbox and never reads or changes game state. It only writes e._dir (which way the figure is flipped). Reaches and radii are inputs, in world px.
//
// | draw                  | default r | size at that r      | states, and what the game must supply
// | drawPerennial         | 46        | 200 x 145, ground at y + 62 | PERENNIAL_STATES: idle bud bloom(k) warnPetals(k) petals warnLash(k) lash(k) warnRoots(k) roots(k) hit wilt(k) regrow(k) exposed defeated(k)
// |                       |           |                     |   e.life = 1..3 changes the whole flower; in 'regrow' and 'bud' it is the life that is coming. The hips at the foot = lives left (e.pips = false hides them)
// |                       |           |                     |   petals: e.ring = { r, half, from, to, gap, gapHalf } a ring of thorny petals that grows from radius `from` to `to`, half px to each side of r, open for gapHalf to each side of angle `gap`
// |                       |           |                     |   lash: e.lanes = [angle...] (default facing), e.range (300), e.half = half width (20), both ends round · roots: e.targets = [{ x, y, r }]
// |                       |           |                     |   exposed: e.roots = [{ x, y, cut, flash }], or perennialRoots(e) for the three default places. A root ball is about 22 px in radius
// | drawSnap              | 15        | 50 x 50 + the neck  | SNAP_STATES: idle warn(k) bite(k) stuck hit defeated. e.reach (120) along facing, e.half (15): a lane with round ends. snapHeadAt(e, env) = where the head is now: hit-test it
// | drawPuff              | 13        | 40 x 40             | PUFF_STATES: idle warn(k) cloud hit defeated. e.cloudR (70) = the ring in the warning. 'cloud' is only the 0.3 s burst; the cloud itself is drawPollen
// | drawPollen            | -         | c.r (70)            | (ctx, c = { x, y, r, t, k: age 0..1 }, env) on the floor, before pages, vines and figures; drawPollenTell after the lights: only the rim
// | drawSneeze            | -         | 80 x 110            | (ctx, { x, y, aim, spread, t, k }, env) over the player while they sneeze, after the lights
// | drawHog               | 15        | 50 x 42             | HOG_STATES: walk curl(k) roll dizzy hit defeated. e.range (170) = first straight leg of the roll, e.half (17), e.spin = turn of the ball in radians (optional)
// | drawMantis            | 14        | 60 x 60             | MANTIS_STATES: hidden unfold(k) idle strike(k) hit defeated. e.range (62) and e.half (20) along facing: a lane with round ends. e.twitch 0..1 opens the eyes of the page (left out: every 2.6 s)
//
// VINES   v = makeVines({ w, h, cell, cols, rows, solid })   once per room; solid[i] = 1 for a shelf cell, row-major like arena.solid
//   s = { step, k, noise, cuts }   step[i] = 0 clear, 1 sprout, 2 thin, 3 thick, 4 blocking · k[i] = 0..1 progress to the next step (a thick vine warns from k = CLOSING, 0.5) · noise = 0..1
//                                  cuts = [{ x, y, a: the way the book flew, t }] for CUT_S seconds; set step to 0 in the same frame
//   | drawVines(ctx, v, s, env)      after the background and drawPollen, before pages, pickups and figures (so they lie on top of the vines)
//   | drawVinesTell(ctx, v, s, env)  AFTER renderLights(), before the monsters' tells: edges, closing cells, growth chevrons, cuts
//   | drawVineNoise(ctx, x, y, s, env)   HUD sign, 48 x 70, top left at x, y: how much noise is speeding growth
//
// THE PLACE   CONSERVATORY_THEME (same shape as an entry of THEMES; floor.kind 'flagstone', no water) · CONSERVATORY_WING { floorHue, rug } · CHAPTERS [{ id, name }]
//   paintFloor(g, w, h, seed) over the finished floor and paintShelf(g, x, y, w, h, seed) over each finished shelf, once, while the background is built
//   drawCover / drawSpine(ctx, x, y, w, h)   drawChapter(ctx, i 0..4, x, y, w, h)   registerArt('conservatory', CONSERVATORY_ART) hands them to src/art/shelf.js
//
// COST (drawImage per frame, body + tell; the limits are asserted in test/art-conservatory.test.js). Every sprite is drawn once, on first use, and kept.
//   | The Perennial     15 on average, 35 at most (48 with the thorn ring)   115 sprites with all three lives and white flashes, 11.7 MB (one life: 5.8 MB)
//   | Snapdragon / Puff / Hog / Mantiscript         14 / 12 / 14 / 13 at most, 4 to 5 on average · 35 / 14 / 31 / 49 sprites, 3.7 / 1.1 / 1.8 / 6.5 MB
//   | vines, whole room 1 per tile and sheet + 36   15 sprites and the two sheets (17 MB at 1.5 px per px, 22 MB at an iPhone's 1.72, once per room), in tiles of 6 x 6 cells made at the canvas's own scale: copied 1:1, and
//   |                                               only where something grows. A changed cell repaints itself and its 8 neighbours, at most 4 grown cells a frame;
//   |                                               a closing cell adds 1, plus 1 for each side on the border of its patch
//   | pollen, sneeze, petal shots 10 sprites, 0.3 MB · cover + spine 3.3 MB · five chapter pictures 6.2 MB (built only when shown)

import { faint, BOSS_FLASH } from '../flash.js';
import { ROUND, signScale } from '../roomtext.js';
import { TAU, INK, LIGHT, SS, spr, white, cacheGet, cacheSet, toon, tEll, tBox, tPoly, fillEll, stroke, eyeWhite, pupilSprite, lightBucket, bucketVec, dark, light } from '../toon.js';

/** Body colours. Enemy hues (red / orange / pink) or pale; stems and leaves of the plants that bite are in STEM. Asserted in the test, with the floor contrast. */
export const COL = {
  snap: { top: '#ff7aa2', low: '#e8456f', mouth: '#5a0f20', frill: '#ffb0c4' },
  puff: { body: '#ffc777', fluffA: '#ff9a4a', fluffB: '#ffb45c', mouth: '#7a2a18' },
  hog: { leafA: '#d1572c', leafB: '#ee8236', body: '#b8432a', face: '#f0b98a', foot: '#8a4a2a', berry: '#ff5c6e' },
  mantis: { body: '#ef8f86', wing: '#f3c9b4', head: '#ffb09a', arm: '#d8505f', blade: '#ff6b6b', leg: '#c9536a' },
  rose1: { out: '#6d48b0', mid: '#9068d0', in: '#b592ec', face: '#f0dcff' },
  rose2: { out: '#843f9e', mid: '#b060cc', in: '#d694ea', face: '#fbdcff' },
  rose3: { out: '#40206f', mid: '#6b36a4', in: '#9d59c6', face: '#ecd0ff' },
  root: { cane: '#c23a50', deep: '#7a1c34', raw: '#ff9aa6', thorn: '#ffe2d0', dry: '#a8654c', dryLt: '#cf8f6a' },
};
export const STEM = { stem: '#4c8a3f', leaf: '#5da04c', leafLt: '#7ab35a', deep: '#3f7a3a' };
/** Signs drawn over the dark. danger = "will hit here", open = "hit this now". */
export const SIGN = { danger: '#ff4d5e', eye: '#fff0ea', open: '#ffffff', dust: '#ffd9a0' };

// ---------------------------------------------------------------- small helpers
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);
const L0 = [Math.cos(LIGHT), Math.sin(LIGHT)], LV = { 1: L0, '-1': [-L0[0], L0[1]] };   // the light as a flipped sprite sees it
/** A cached sprite cropped to a box [x0, y0, x1, y1] instead of a square round the origin. */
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
/** Turn to angle a, mirrored when facing left so the eyes stay on top. Returns the light bucket the turned sprite sees. */
function turnTo(ctx, a) { ctx.rotate(a); const f = Math.cos(a) < 0; if (f) ctx.scale(1, -1); const b = lightBucket(a); return f ? (8 - b) % 8 : b; }
function shadow(ctx, x, y, rx, ry) { fillEll(ctx, x, y, rx, ry, 'rgba(0,0,0,0.36)'); }
/** One live tube through a list of points: ink, colour, highlight. */
function tube(ctx, pts, w, col, fl) {
  const s = (c, n, o = 0) => { ctx.strokeStyle = c; ctx.lineWidth = n; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x + L0[0] * o, y + L0[1] * o) : ctx.moveTo(x + L0[0] * o, y + L0[1] * o))); ctx.stroke(); };
  ctx.lineCap = ctx.lineJoin = 'round'; s(INK, w + 4.2); s(fl ? '#fff' : col, w); if (!fl) s(light(col, 0.4), w * 0.26, w * 0.24);
}
/** Points on a quadratic curve. */
const quad = ([ax, ay], [bx, by], [cx, cy], n = 10) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * ax + 2 * u * t * bx + t * t * cx, u * u * ay + 2 * u * t * by + t * t * cy]; });
/** A leaf from (0,0) pointing along +x, len long. */
function leaf(g, x, y, a, len, col, L, lw = 3) {
  g.save(); g.translate(x, y); g.rotate(a);
  toon(g, (q) => { q.moveTo(0, 0); q.quadraticCurveTo(len * 0.4, -len * 0.5, len, 0); q.quadraticCurveTo(len * 0.4, len * 0.42, 0, 0); q.closePath(); }, col, { cx: len * 0.48, cy: 0, rx: len * 0.5, ry: len * 0.25 }, L, lw);
  stroke(g, [[len * 0.15, 0], [len * 0.75, -0.2]], dark(col, 0.35), Math.max(0.9, len * 0.07)); g.restore();
}
const xEye = (g, x, y, r) => { for (const s of [-1, 1]) stroke(g, [[x - r, y - r * s], [x + r, y + r * s]], INK, 2.6); };
function swirl(g, x, y, r) { eyeWhite(g, x, y, r); g.strokeStyle = INK; g.lineWidth = Math.max(1.1, r * 0.24); g.beginPath(); for (let i = 0; i <= 20; i++) { const a = i * 0.6, q = r * 0.85 * i / 20; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.stroke(); }

// ---------------------------------------------------------------- signs shared by the whole cast
const bang = () => spr('cn|bang', 17, (g) => { for (const [c, w] of [[INK, 10], [SIGN.danger, 5.6]]) { stroke(g, [[0, -11], [0, 1]], c, w); stroke(g, [[0, 9], [0, 9.2]], c, w); } });
const star = () => spr('cn|star', 9, (g) => { const p = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 2.7 : 6.2, a = (i / 10) * TAU - Math.PI / 2; p.push([Math.cos(a) * r, Math.sin(a) * r]); } tPoly(g, p, SIGN.dust, undefined, 3); });
const chev = () => spr('cn|chev', 15, (g) => { for (const [c, w] of [[INK, 8.4], [SIGN.danger, 4.6]]) stroke(g, [[-5, -9], [5, 0], [-5, 9]], c, w); });
const markSpr = () => spr('cn|mark', 15, (g) => { for (const [c, w] of [[INK, 7.4], [SIGN.open, 3.8]]) stroke(g, [[-7, 6], [-7, -7], [6, -7]], c, w); });
/** Three stars going round a dizzy head. */
function stars(ctx, x, y, r, env, t, s = 1) { for (let i = 0; i < 3; i++) { const a = (env.motion ? t * 3 : 0.5) + i * TAU / 3; put(ctx, star(), x + Math.cos(a) * r, y + Math.sin(a) * r * 0.3, s); } }
/** White corner marks round something to hit now. */
function marks(ctx, x, y, w, h, env, t, s = 1) { const o = env.motion ? 2.5 + 2.5 * Math.sin(t * 7) : 2; for (let i = 0; i < 4; i++) { const u = i % 2 ? 1 : -1, v = i > 1 ? 1 : -1; ctx.save(); ctx.translate(x + u * (w + o), y + v * (h + o)); ctx.scale(-u * s, -v * s); put(ctx, markSpr()); ctx.restore(); } }
function warnMark(ctx, x, y, env, t, s = 1) { put(ctx, bang(), x, y, s * (env.motion ? 1.05 + 0.5 * Math.exp(-t * 9) : 1.05)); }
/** Danger areas leave a clear round window over env.look (the player), so whoever stands in one is never tinted or lined over. */
const CLEAR = 27;
function spare(ctx, env, fn) { const p = env.look; if (!p) { fn(); return; } ctx.save(); ctx.beginPath(); ctx.rect(p.x - 3000, p.y - 3000, 6000, 6000); ctx.moveTo(p.x + CLEAR, p.y); ctx.arc(p.x, p.y, CLEAR, 0, TAU); ctx.clip('evenodd'); fn(); ctx.restore(); }
/** A danger area: faint, with a stronger part that grows to full as the blow comes. path(k) adds the shape at size k. */
function area(ctx, path, k) {
  ctx.fillStyle = 'rgba(255,77,94,0.09)'; ctx.beginPath(); path(1); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = SIGN.danger; ctx.lineWidth = 2.6; ctx.stroke();
  if (k > 0.02) { ctx.fillStyle = 'rgba(255,77,94,0.24)'; ctx.beginPath(); path(k); ctx.fill(); }
}
/** Everything within w of the line from (x, y) along a, R long, filling as k goes to 1. */
function lane(ctx, x, y, a, R, w, k) { at(ctx, x, y, a, 1, 1, () => area(ctx, (q) => ctx.roundRect(-w, -w, R * q + w * 2, w * 2, w), k)); }
/** The last tenth of a warning, 0..1: whatever strikes shoots out in it, so it arrives on the hit. */
const LEAD = 0.9, shoot = (k) => clamp01((k - LEAD) / (1 - LEAD));
/** How strongly a figure is drawn again over the dark layer. On a lit figure this repeats the same pixels, so nothing changes there. */
export const DIM_LIFT = 0.42;

// ======================================================================
// Snapdragon: rooted to the spot, but the neck stretches
// ======================================================================
export const SNAP_STATES = ['idle', 'warn', 'bite', 'stuck', 'hit', 'defeated'];
const S = COL.snap, SNAP_EYE = [4.5, -13.5, 5];
const JAW = { shut: 0.1, gape: 0.66, chomp: 0.02, wince: 0.3, daze: 0.16, dead: 0.42 };
/** The head: hinge at (0,0), jaws along +x. b = light bucket. */
const snapHead = (f, b) => spr(`cs|head|${f}|${b}`, 31, (g) => {
  const L = bucketVec(b), o = JAW[f];
  for (const [x, y, r] of [[-8, -8, 7], [-11, 1, 7.5], [-7, 9, 6.5]]) tEll(g, x, y, r, r * 0.86, S.frill, L, 0, 3.6);   // ruff of small petals
  fillEll(g, 2, 0, 9, 7, S.mouth); g.fillStyle = S.mouth; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(o) * 24, -Math.sin(o) * 24); g.lineTo(Math.cos(o) * 24, Math.sin(o) * 24); g.fill();
  for (const s of [1, -1]) {   // lower jaw, then the upper one with the eye
    g.save(); g.rotate(s * o); const c = s < 0 ? S.top : S.low;
    toon(g, (q) => { q.moveTo(-9, 0); q.bezierCurveTo(-10, s * 13, 8, s * 17, 17, s * 11); q.quadraticCurveTo(27, s * 9, 26, s * 1); q.quadraticCurveTo(12, s * -1.6, -9, 0); q.closePath(); }, c, { cx: 8, cy: s * 6, rx: 17, ry: 8 }, L);
    for (let i = 0; i < 4; i++) tPoly(g, [[5 + i * 5.4, s * 0.8], [9.4 + i * 5.4, s * 0.6], [7.4 + i * 5.4, -s * (o > 0.08 ? 6.4 : 3)]], '#fff', L, 2);
    if (s < 0) { fillEll(g, 19, -7, 1.5, 1.1, dark(c, 0.55)); fillEll(g, 13, -9.4, 2, 1.4, light(c, 0.5)); } else for (const x of [4, 11]) fillEll(g, x, 8, 1.5, 1.2, dark(c, 0.3));
    g.restore();
  }
  snapEye(g, f);
});
function snapEye(g, f) {
  const [x, y, r] = SNAP_EYE;
  if (f === 'daze') return swirl(g, x, y, r + 0.8);
  if (f === 'dead') { fillEll(g, x, y, r + 1, r + 1, S.frill); return xEye(g, x, y, 3.4); }
  if (f === 'wince') { stroke(g, [[x - 4, y - 4], [x + 4, y], [x - 4, y + 4]], INK, 3); return; }
  eyeWhite(g, x, y, r); stroke(g, [[x - 6, y - 7.4], [x + 6, y - 3.4]], INK, 3.4);
}
const snapGlow = (f) => spr(`cs|glow|${f}`, 22, (g) => snapEye(g, f));
const snapBase = () => spr('cs|base', 22, (g) => {   // the bulb and the two leaves it sits on
  leaf(g, -2, 3, Math.PI - 0.25, 19, STEM.leaf, L0, 3.8); leaf(g, 2, 3, 0.25, 19, STEM.leaf, L0, 3.8); tEll(g, 0, 2, 8.5, 6.2, STEM.deep, L0, 0, 4); for (const x of [-4, 0, 4]) stroke(g, [[x, 5], [x * 1.7, 9]], INK, 2.2);
});
const neckLeaf = () => spr('cs|nleaf', 14, (g) => { leaf(g, 0, 0, -0.9, 11, STEM.leafLt, L0, 3); leaf(g, 0, 0, 2.1, 9, STEM.leaf, L0, 3); });
/** Where the head is right now, in world px: hit-test this. e.reach = how far it stretches along facing (default 120). */
export function snapHeadAt(e, env = { time: 0, motion: false }) {
  const s = stateOf(e, SNAP_STATES), k = (e.r || 15) / 15, a = e.facing || 0, R = e.reach ?? 120, c = Math.cos(a), n = Math.sin(a), t = e.t || 0, m = env.motion;
  const rest = [c * 7 * k, (-17 + n * 4) * k], full = [c * (R - 14 * k), n * (R - 14 * k)];
  let [x, y] = rest;
  if (s === 'idle' && m) { x += Math.sin(env.time * 2.1 + (e.seed || 0)) * 2.4 * k; y += Math.sin(env.time * 4.2) * 1.2 * k; if (e.prev === 'stuck' || e.prev === 'bite') { const q = 1 - clamp01(t / 0.2); x = mix(x, full[0], q); y = mix(y, full[1], q); } }
  if (s === 'warn') { const q = 0.55 + 0.45 * progress(e, 0.6), j = m ? Math.sin(t * 46) * 1.2 * k : 0; const u = shoot(progress(e, 0.6)); x = mix((-c * 15 * q + j) * k, full[0], u); y = mix((-20 - n * 9 * q) * k, full[1], u); }
  if (s === 'bite') [x, y] = full;
  if (s === 'stuck') { x = full[0] + (m ? Math.sin(t * 16) * 1.6 * c * k : 0); y = full[1] + (m ? Math.sin(t * 16) * 1.6 * n : 0); }
  if (s === 'hit') { const q = m ? 1 + 0.6 * Math.exp(-t * 8) : 1; x -= c * 11 * q * k; y += 3 * k; }
  if (s === 'defeated') { const q = ease(progress(e, 0.5)), d = c < 0 ? -1 : 1; x = mix(rest[0], d * 24 * k, q); y = mix(rest[1], 12 * k, q); }
  return { x: e.x + x, y: e.y + y };
}
const snapFace = { idle: 'shut', warn: 'gape', bite: 'gape', stuck: 'daze', hit: 'wince', defeated: 'dead' };
function snapFaceOf(e, s) { return s === 'bite' && progress(e, 0.18) > 0.3 ? 'chomp' : snapFace[s]; }
function snapPupil(ctx, e, env, f, a) {
  if (f === 'daze' || f === 'dead' || f === 'wince') return;
  const v = lookAt(e, env) - a, fl = Math.cos(a) < 0 ? -1 : 1, hot = f !== 'shut'; put(ctx, pupilSprite(4.8, hot ? '#e01838' : INK), SNAP_EYE[0] + Math.cos(v) * 1.7, SNAP_EYE[1] + 0.6 + Math.sin(v) * fl * 1.7);
}
const snapTurn = (e, s) => { const a = e.facing || 0, d = Math.cos(a) < 0; return s === 'defeated' ? (d ? Math.PI - 0.5 : 0.5) : a; };
export function drawSnap(ctx, e, env) {
  const s = stateOf(e, SNAP_STATES), k = (e.r || 15) / 15, fl = !!e.flash, h = snapHeadAt(e, env), a = snapTurn(e, s), f = snapFaceOf(e, s), hx = h.x - e.x, hy = h.y - e.y, far = Math.hypot(hx, hy);
  shadow(ctx, e.x, e.y + 14 * k, 22 * k, 7 * k); if (s === 'stuck' || s === 'bite') shadow(ctx, h.x, h.y + 14 * k, 17 * k, 6 * k);
  const n0 = [e.x, e.y + 9 * k], bx = Math.cos(a) * 9 * k, by = Math.sin(a) * 9 * k, n2 = [h.x - bx, h.y - by], bend = s === 'stuck' ? 0 : Math.max(0, 1 - far / (90 * k));
  const mid = s === 'defeated' ? [e.x + hx * 0.35, e.y - 24 * k] : [mix(n0[0], n2[0], 0.45) + (s === 'warn' ? -hx * 1.2 : 0) + Math.cos(a) * 12 * k * bend, mix(n0[1], n2[1], 0.5) - 6 * k * bend], pts = quad(n0, mid, n2, 12);
  tube(ctx, pts, 5.6 * k, s === 'defeated' ? '#7f8a48' : STEM.stem, fl);
  for (let i = 1, n = Math.min(4, Math.floor(far / (34 * k))); i <= n; i++) { const p = pts[Math.round(i * 12 / (n + 1))]; put(ctx, neckLeaf(), p[0], p[1], k * 0.9, fl); }
  put(ctx, snapBase(), e.x, e.y + 9 * k, k, fl);
  ctx.save(); ctx.translate(h.x, h.y); ctx.scale(k, k); const b = turnTo(ctx, a); if (s === 'stuck' && env.motion) ctx.scale(1 + Math.sin((e.t || 0) * 16) * 0.05, 1); put(ctx, snapHead(f, b), 0, 0, 1, fl); if (!fl) snapPupil(ctx, e, env, f, a); ctx.restore();
}
export function drawSnapTell(ctx, e, env) {
  const s = stateOf(e, SNAP_STATES), k = (e.r || 15) / 15, t = e.t || 0, h = snapHeadAt(e, env), a = snapTurn(e, s), f = snapFaceOf(e, s), R = e.reach ?? 120;
  if (s === 'warn') spare(ctx, env, () => { lane(ctx, e.x, e.y, a, R, (e.half ?? 15 * k), progress(e, 0.6)); for (let i = 0, n = Math.max(1, Math.floor(R / 48)); i < n; i++) at(ctx, e.x + Math.cos(a) * (34 * k + i * 40), e.y + Math.sin(a) * (34 * k + i * 40), a, 1, 1, () => put(ctx, chev(), 0, 0, 0.8)); });
  if (e.flash) return;
  ctx.save(); ctx.translate(h.x, h.y); ctx.scale(k, k); const b = turnTo(ctx, a); ctx.globalAlpha = s === 'defeated' ? 0.2 : DIM_LIFT; put(ctx, snapHead(f, b)); ctx.globalAlpha = 1; if (s !== 'defeated') { put(ctx, snapGlow(f)); snapPupil(ctx, e, env, f, a); } ctx.restore();
  if (s === 'warn') warnMark(ctx, e.x - Math.cos(a) * 12 * k, e.y - 56 * k, env, t, k);
  if (s === 'stuck') { stars(ctx, h.x, h.y - 26 * k, 14 * k, env, t); marks(ctx, h.x + Math.cos(a) * 6 * k, h.y - 2 * k, 27 * k, 24 * k, env, t); }
}

// ======================================================================
// Pollen Puff: harmless until it pops
// ======================================================================
export const PUFF_STATES = ['idle', 'warn', 'cloud', 'hit', 'defeated'];
const P = COL.puff;
const puffRing = (big) => spr(`cp|ring|${big}`, 30, (g) => { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, r = big ? 17.5 : 14; tEll(g, Math.cos(a) * r, Math.sin(a) * r * 0.94, 6.2, 6.2, i % 2 ? P.fluffB : P.fluffA, L0, 0, 4); } });
/** The face, up to x = +-15. The ring of fluff turns slowly behind it. */
const puffFace = (f) => spr(`cp|face|${f}`, 22, (g) => {
  tEll(g, 0, 0, f === 'full' ? 16.5 : 14, f === 'full' ? 15.5 : 13, P.body, L0);
  if (f === 'full') { for (const s of [-1, 1]) { stroke(g, [[s * 10, -7], [s * 4.4, -4], [s * 10, -1]], INK, 2.8); tEll(g, s * 9, 5, 5.4, 4.6, P.fluffA, L0, 0, 0.1); } fillEll(g, 0, 7, 4.4, 4, INK); fillEll(g, 0, 7.4, 3, 2.8, P.mouth); } else if (f === 'hit') { xEye(g, -5.4, -2, 2.6); xEye(g, 5.4, -2, 2.6); fillEll(g, 0, 7, 3.4, 2.4, P.mouth); } else { for (const s of [-1, 1]) eyeWhite(g, s * 5.6, -2.4, 4); stroke(g, [[-3.4, 6], [0, 7.4], [3.4, 6]], INK, 2.2); }
});
const mote = () => spr('cp|mote', 5, (g) => { fillEll(g, 0, 0, 3.6, 3.6, INK); fillEll(g, 0, 0, 2.4, 2.4, SIGN.dust); });
const burst = () => spr('cp|burst', 30, (g) => { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2; at(g, Math.cos(a) * 19, Math.sin(a) * 18, a, 1, 1, () => tEll(g, 0, 0, 6.4, 3.8, i % 2 ? P.fluffB : P.fluffA, L0, 0, 3.4)); } });
const husk = () => spr('cp|husk', 28, (g) => {   // empty, flat and sorry, no cloud
  for (const [x, y, r] of [[-17, 10, -0.3], [-9, 13, 0.2], [9, 13, -0.2], [18, 9, 0.4], [15, 14, 0.1]]) tEll(g, x, y, 6, 4, x % 2 ? P.fluffA : P.fluffB, L0, r, 3.4);
  toon(g, (q) => { q.moveTo(-15, 11); q.quadraticCurveTo(-13, -1, -4, 1); q.quadraticCurveTo(1, -5, 6, 1); q.quadraticCurveTo(14, 0, 15, 11); q.quadraticCurveTo(0, 17, -15, 11); q.closePath(); }, '#e0a262', { cx: 0, cy: 6, rx: 15, ry: 9 }, L0); xEye(g, -5, 6, 2.4); xEye(g, 5, 6, 2.4); stroke(g, [[-2.4, 11.4], [2.4, 11.4]], INK, 2);
});
export function drawPuff(ctx, e, env) {
  const s = stateOf(e, PUFF_STATES), k = (e.r || 13) / 13, t = e.t || 0, m = env.motion, T = env.time + (e.seed || 0), fl = !!e.flash, q = progress(e, 0.8);
  if (s === 'cloud') { const u = m ? clamp01(t / 0.3) : 0.6; if (u >= 1) return; ctx.globalAlpha = 1 - u * u; put(ctx, burst(), e.x, e.y, k * (0.8 + u * 1.1)); ctx.globalAlpha = 1; return; }
  if (s === 'defeated') { shadow(ctx, e.x, e.y + 14 * k, 20 * k, 6 * k); put(ctx, husk(), e.x, e.y, k * (m ? 1 + 0.2 * Math.exp(-t * 9) : 1), fl); return; }
  const w = s === 'warn', z = k * (w ? 1.08 + 0.3 * q : s === 'hit' ? 0.92 : 1), y = e.y + (w ? -2 : m ? Math.sin(T * 1.8) * 3.4 - 3 : -3) * k, x = e.x + (w && m ? Math.sin(t * 50) * 1.6 * q : 0);
  shadow(ctx, e.x, e.y + 20 * k, 15 * k, 5 * k);
  at(ctx, x, y, w ? 0.2 : m ? T * 0.35 : 0, z, z, () => put(ctx, puffRing(w ? 1 : 0), 0, 0, 1, fl));
  const f = w ? 'full' : s === 'hit' ? 'hit' : 'calm'; put(ctx, puffFace(f), x, y, z, fl); if (!fl && f === 'calm') puffPupils(ctx, e, env, x, y, z);
  if (!w) for (let i = 0; i < 5; i++) { const u = m ? (T * 0.35 + i / 5) % 1 : 0.4, a = i * 2.4; ctx.globalAlpha = 1 - u; put(ctx, mote(), x + Math.cos(a) * (19 + u * 14) * k, y + Math.sin(a) * (17 + u * 12) * k, k * 0.85); } ctx.globalAlpha = 1;
}
function puffPupils(ctx, e, env, x, y, z) { const v = lookAt(e, env); for (const s of [-1, 1]) put(ctx, pupilSprite(4), x + (s * 5.6 + Math.cos(v) * 1.5) * z, y + (-2 + Math.sin(v) * 1.5) * z, z); }
/** e.cloudR = radius of the cloud it will leave (default 70): the ring in the warning. */
export function drawPuffTell(ctx, e, env) {
  const s = stateOf(e, PUFF_STATES), k = (e.r || 13) / 13, t = e.t || 0, m = env.motion, T = env.time + (e.seed || 0), q = progress(e, 0.8), R = e.cloudR ?? 70;
  if (s === 'warn') spare(ctx, env, () => at(ctx, e.x, e.y, 0, 1, 1, () => area(ctx, (u) => ctx.ellipse(0, 0, R * u, R * u, 0, 0, TAU), q)));
  if (e.flash || s === 'cloud' || s === 'defeated') return;
  const w = s === 'warn', z = k * (w ? 1.08 + 0.3 * q : s === 'hit' ? 0.92 : 1), y = e.y + (w ? -2 : m ? Math.sin(T * 1.8) * 3.4 - 3 : -3) * k, x = e.x + (w && m ? Math.sin(t * 50) * 1.6 * q : 0);
  ctx.globalAlpha = w ? 0.8 : DIM_LIFT; put(ctx, puffFace(w ? 'full' : s === 'hit' ? 'hit' : 'calm'), x, y, z); ctx.globalAlpha = 1;
  if (w) warnMark(ctx, e.x, e.y - 42 * k, env, t, k); else if (s === 'idle') { for (const u of [-1, 1]) eyeWhiteAt(ctx, x + u * 5.6 * z, y - 2.4 * z, 4 * z); puffPupils(ctx, e, env, x, y, z); }
}
const eyeWhiteAt = (ctx, x, y, r) => eyeWhite(ctx, x, y, r);
const dustBlob = (i) => part(`cp|dust|${i}`, [-32, -32, 32, 32], (g) => {   // soft pollen, no ink: it must never look like a thing you can hit
  const q = g.createRadialGradient(0, 0, 4, 0, 0, 31); q.addColorStop(0, 'rgba(255,205,120,0.6)'); q.addColorStop(0.6, 'rgba(255,190,105,0.36)'); q.addColorStop(1, 'rgba(255,180,95,0)'); g.fillStyle = q; g.fillRect(-32, -32, 64, 64);
  for (let j = 0; j < 9; j++) { const a = j * 2.4 + i, r = 5 + j * 2.4; fillEll(g, Math.cos(a) * r, Math.sin(a) * r, 1.5, 1.5, 'rgba(255,236,190,0.9)'); }
}, 1);
const curlSpr = () => spr('cp|curl', 13, (g) => { for (const [c, w] of [[INK, 5.6], [SIGN.dust, 2.8]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, 0, 8, Math.PI * 1.1, Math.PI * 1.95); g.stroke(); } });
const cloudOf = (c, env) => { const k = clamp01(c.k || 0), pop = env.motion ? clamp01((c.t ?? 9) / 0.25) : 1; return [k, (c.r || 70) * (0.4 + 0.6 * ease(pop)), k > 0.75 ? 0.3 + (1 - k) * 2.8 : 1]; };   // it works until its last moment, so it never fades out completely
/** The cloud on the floor. c = { x, y, r, t, k: age 0..1 }. Draw it before pages, pickups, enemies and vines, so it never hides one. */
export function drawPollen(ctx, c, env) {
  const [k, R, al] = cloudOf(c, env); if (k >= 1) return; const T = env.motion ? env.time : 0, n = 7;
  for (let i = 0; i <= n; i++) { const a = i / n * TAU + T * 0.25, d = i === n ? 0 : R * 0.56; ctx.globalAlpha = 0.62 * al; put(ctx, dustBlob(i % 3), c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, R / 62 * (1 + 0.06 * Math.sin(T * 2 + i))); } ctx.globalAlpha = 1;
}
/** Only the rim over the dark: small curls on the edge, open in the middle. At full size at once: the whole cloud works from the first moment. */
export function drawPollenTell(ctx, c, env) {
  const [k, , al] = cloudOf(c, env), R = c.r || 70; if (k >= 1) return; const T = env.motion ? env.time : 0, n = 10;
  for (let i = 0; i < n; i++) { const a = i / n * TAU + T * 0.25; ctx.globalAlpha = 0.8 * al; at(ctx, c.x + Math.cos(a) * R, c.y + Math.sin(a) * R, a + Math.PI / 2, 1, 1, () => put(ctx, curlSpr())); } ctx.globalAlpha = 1;
}
const sneezeSpr = () => part('cp|achoo', [-40, -21, 40, 21], (g) => {
  const p = []; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, q = i % 2 ? 0.8 : 1; p.push([Math.cos(a) * 37 * q, Math.sin(a) * 18.5 * q]); } tPoly(g, p, '#f4fbf6', undefined, 4); g.font = `900 15px ${ROUND}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#0d3d37'; g.fillText('Achoo!', 0, 1, 56);
}, SS);
const dropSpr = () => spr('cp|snz', 7, (g) => toon(g, (q) => { q.moveTo(-5, 0); q.quadraticCurveTo(1, -4.4, 3.4, 0); q.quadraticCurveTo(1, 4.4, -5, 0); q.closePath(); }, '#bfeef0', { cx: 0, cy: 0, rx: 1, ry: 1 }, undefined, 3));
const aimSpr = () => spr('cp|aim', 10, (g) => { for (const [c, w] of [[INK, 6.4], ['#bff3e6', 3.2]]) stroke(g, [[-4, -5], [3, 0], [-4, 5]], c, w); });
/** The player is sneezing. o = { x, y, aim, spread, t, k: share of the sneeze left behind 0..1 }. After the lights. Pale and teal: the player's colours. */
export function drawSneeze(ctx, o, env) {
  const k = clamp01(o.k || 0), t = o.t || 0, m = env.motion, u = m ? (t % 0.7) / 0.7 : 0.25, sp = o.spread ?? 0.6, a = o.aim || 0; if (k >= 1) return;
  ctx.globalAlpha = k > 0.8 ? (1 - k) * 5 : 1; const z = m ? 1 + 0.28 * Math.exp(-u * 9) : 1; at(ctx, o.x, o.y - 50 - (signScale(15) - 1) * 18, m ? Math.sin(t * 30) * 0.08 * (1 - u) : -0.06, z * signScale(15), z * signScale(15), () => put(ctx, sneezeSpr()));
  for (let i = -1; i <= 1; i++) { const b = a + i * sp; at(ctx, o.x + Math.cos(b) * 46, o.y + Math.sin(b) * 46, b, 1, 1, () => put(ctx, aimSpr(), 0, 0, 1.15)); }   // throws may go any of these ways
  for (let i = 0; i < 3; i++) { const b = a + (i - 1) * 0.5; ctx.globalAlpha = (1 - u) * (k > 0.8 ? (1 - k) * 5 : 1); at(ctx, o.x + Math.cos(b) * (17 + u * 16), o.y - 4 + Math.sin(b) * (17 + u * 16), b, 1, 1, () => put(ctx, dropSpr())); } ctx.globalAlpha = 1;
}

// ======================================================================
// Hedge Hog: a topiary that got loose
// ======================================================================
export const HOG_STATES = ['walk', 'curl', 'roll', 'dizzy', 'hit', 'defeated'];
const H = COL.hog;
/** Clipped leaves standing out like quills, angles a0..a1. */
function quills(g, n, a0, a1, L, r0 = 10, r1 = 23, sq = 0.92) {
  for (const row of [0, 1]) for (let i = 0; i < n - row; i++) { const a = mix(a0, a1, (i + row / 2) / (n - 1)), q = row ? 0.78 : 1; leaf(g, Math.cos(a) * r0 * q, 3 + Math.sin(a) * r0 * sq * q, a, (r1 - r0) * 1.12, (i + row) % 2 ? H.leafA : H.leafB, L, 4); }
}
const hogBody = (d) => spr(`ch|body|${d}`, 30, (g) => {   // seen from the side, nose to +x
  const L = LV[d]; quills(g, 9, Math.PI * 0.93, Math.PI * 1.86, L); tEll(g, -1, 4, 16, 13, H.body, L);
  for (const [x, y] of [[-10, 0], [-3, -5], [4, -2], [-8, 9], [-1, 5]]) { leaf(g, x, y, -2.2 + x * 0.05, 7, H.leafB, L, 0.1); }
  for (const [x, y] of [[-7, -3], [1, 1], [-3, 10]]) { fillEll(g, x, y, 3, 3, INK); fillEll(g, x, y, 2, 2, H.berry); }
});
const hogFace = (f, d) => spr(`ch|face|${f}|${d}`, 17, (g) => {
  const L = LV[d]; toon(g, (q) => { q.moveTo(-7, -7); q.quadraticCurveTo(4, -9, 11, 0); q.quadraticCurveTo(13, 3, 10, 5); q.quadraticCurveTo(0, 9, -7, 7); q.closePath(); }, H.face, { cx: 1, cy: 0, rx: 10, ry: 8 }, L); fillEll(g, 11.4, 1, 3, 2.8, INK); fillEll(g, 10.6, 0.2, 0.9, 0.8, '#fff');
  if (f === 'dizzy') swirl(g, 1, -3, 4.4); else if (f === 'hit' || f === 'dead') xEye(g, 1, -3, 2.8); else { eyeWhite(g, 1, -3.4, 3.8); stroke(g, [[-4, -9.6], [5, -7]], INK, 2.6); } stroke(g, f === 'dizzy' ? [[2, 5], [5, 3.6], [7, 5]] : [[3, 5], [7, 4.4]], INK, 1.6);
});
const hogGlow = (f) => spr(`ch|glow|${f}`, 12, (g) => { if (f === 'dizzy') swirl(g, 1, -3, 4.4); else if (f !== 'hit' && f !== 'dead') { eyeWhite(g, 1, -3.4, 3.8); stroke(g, [[-4, -9.6], [5, -7]], INK, 2.6); } });
const hogFoot = () => spr('ch|foot', 8, (g) => tEll(g, 0.6, 0, 4.4, 2.8, H.foot));
const hogBall = () => spr('ch|ball', 32, (g) => { g.translate(0, -3); quills(g, 14, 0, TAU * 13 / 14, L0, 12, 25, 1); fillEll(g, 0, 3, 15.6, 15.6, H.body); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; leaf(g, Math.cos(a) * 6, 3 + Math.sin(a) * 6, a + 0.7, 8, i % 2 ? H.leafB : H.leafA, L0, 0.1); } for (const [x, y] of [[-8, -1], [6, -5], [3, 10]]) { fillEll(g, x, y, 3, 3, INK); fillEll(g, x, y, 2, 2, H.berry); } });
const hogShade = () => spr('ch|shade', 22, (g) => {   // stays still while the ball turns, so the light stays put
  g.beginPath(); g.arc(0, 0, 21, 0, TAU); g.clip(); g.fillStyle = 'rgba(60,10,6,0.34)'; g.beginPath(); g.rect(-22, -22, 44, 44); g.arc(L0[0] * 5, L0[1] * 5, 18, 0, TAU, true); g.fill(); fillEll(g, L0[0] * 10, L0[1] * 10, 5, 3, 'rgba(255,226,180,0.55)', -0.8);
});
const heap = () => spr('ch|heap', 28, (g) => { for (let i = 0; i < 13; i++) { const a = Math.PI + i / 12 * Math.PI; leaf(g, Math.cos(a) * 8, 13 + Math.sin(a) * 6, a + Math.sin(i * 5) * 0.5, 14, i % 2 ? H.leafA : H.leafB, L0, 3.6); } for (const [x, y] of [[-12, 12], [0, 8], [13, 13]]) { fillEll(g, x, y, 3.2, 3.2, INK); fillEll(g, x, y, 2.2, 2.2, H.berry); } });
const speed = () => part('ch|speed', [-46, -18, 4, 18], (g) => { for (const [y, l] of [[-12, 26], [0, 42], [12, 30]]) for (const [c, w] of [[INK, 5.6], [SIGN.dust, 2.6]]) stroke(g, [[-l, y], [0, y]], c, w); });
export function drawHog(ctx, e, env) {
  const s = stateOf(e, HOG_STATES), k = (e.r || 15) / 15, d = dirOf(e), t = e.t || 0, m = env.motion, T = env.time + (e.seed || 0), fl = !!e.flash, q = progress(e, 0.6), step = m && s === 'walk' ? Math.sin(T * 10) : 0;
  shadow(ctx, e.x, e.y + 17 * k, 21 * k, 6.5 * k);
  if (s === 'defeated') { put(ctx, heap(), e.x, e.y, k, fl); at(ctx, e.x + d * 13 * k, e.y + 10 * k, 0, d * k, k, () => put(ctx, hogFace('dead', d), 0, 0, 0.95, fl)); return; }
  if (s === 'roll' || (s === 'curl' && q > 0.45)) {   // the ball: turned by the ground it covers, e.spin in radians if the game has it
    const spin = e.spin ?? (m ? (s === 'roll' ? t * 14 : ease((q - 0.45) / 0.55) * 7) * d : 0.4), j = s === 'curl' && m ? Math.sin(t * 48) * 1.6 : 0;
    if (s === 'roll') at(ctx, e.x, e.y, e.facing || 0, k, k, () => put(ctx, speed(), -24, 0));
    at(ctx, e.x + j, e.y, spin, k, k, () => put(ctx, hogBall(), 0, 0, 1, fl)); if (!fl) put(ctx, hogShade(), e.x + j, e.y, k); return;
  }
  const c = s === 'curl' ? ease(q / 0.45) : 0, tilt = s === 'dizzy' ? (m ? Math.sin(t * 5) * 0.16 : 0.12) : s === 'hit' ? -0.2 : 0, f = s === 'dizzy' ? 'dizzy' : s === 'hit' ? 'hit' : 'calm';
  at(ctx, e.x, e.y, 0, d * k, k, () => {
    put(ctx, hogFoot(), -7 + step * 4, 16, 1, fl); put(ctx, hogFoot(), 8 - step * 4, 16, 1, fl);
    at(ctx, 0, (m ? -Math.abs(step) * 1.6 : 0) + c * 2, tilt + c * 0.4, 1 - c * 0.12, 1 - c * 0.06, () => { put(ctx, hogBody(d), 0, 0, 1, fl); at(ctx, 14 - c * 8, 5 + c * 3, c * 0.8, 1, 1, () => { put(ctx, hogFace(f, d), 0, 0, 1, fl); if (!fl && f === 'calm') hogPupil(ctx, e, env, d); }); });
  });
}
function hogPupil(ctx, e, env, d) { const v = lookAt(e, env); put(ctx, pupilSprite(3.8), 1 + Math.cos(v) * d * 1.4, -3 + Math.sin(v) * 1.4); }
/** e.range = how far the straight first leg of the roll goes (default 170); the game draws no bounce, only this leg. */
export function drawHogTell(ctx, e, env) {
  const s = stateOf(e, HOG_STATES), k = (e.r || 15) / 15, d = dirOf(e), t = e.t || 0, m = env.motion, T = env.time + (e.seed || 0), a = e.facing || 0, q = progress(e, 0.6), R = e.range ?? 170;
  if (s === 'curl') { spare(ctx, env, () => { lane(ctx, e.x, e.y, a, R, e.half ?? (e.r || 15) + 2, q); for (let i = 0, n = Math.min(9, Math.floor(R / 48)), u = Math.max(42, (R - 44 * k) / 9); i < n; i++) at(ctx, e.x + Math.cos(a) * (44 * k + i * u), e.y + Math.sin(a) * (44 * k + i * u), a, 1, 1, () => put(ctx, chev(), 0, 0, 0.8)); }); warnMark(ctx, e.x, e.y - 42 * k, env, t, k); }
  if (e.flash || s === 'defeated' || s === 'hit') return;
  if (s === 'roll' || (s === 'curl' && q > 0.45)) {
    const spin = e.spin ?? (m ? (s === 'roll' ? t * 14 : ease((q - 0.45) / 0.55) * 7) * d : 0.4); ctx.globalAlpha = 0.55; at(ctx, e.x, e.y, spin, k, k, () => put(ctx, hogBall())); ctx.globalAlpha = 1;
    if (s === 'roll') { ctx.lineCap = 'round'; for (const [c, w] of [[INK, 7], [SIGN.danger, 3.6]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(e.x, e.y, 30 * k, a - 0.75, a + 0.75); ctx.stroke(); } }
    return;
  }
  const c = s === 'curl' ? ease(q / 0.45) : 0, tilt = s === 'dizzy' ? (m ? Math.sin(t * 5) * 0.16 : 0.12) : 0, f = s === 'dizzy' ? 'dizzy' : 'calm', step = m && s === 'walk' ? Math.sin(T * 10) : 0;
  at(ctx, e.x, e.y, 0, d * k, k, () => at(ctx, 0, (m ? -Math.abs(step) * 1.6 : 0) + c * 2, tilt + c * 0.4, 1 - c * 0.12, 1 - c * 0.06, () => { ctx.globalAlpha = DIM_LIFT * 0.8; put(ctx, hogBody(d)); at(ctx, 14 - c * 8, 5 + c * 3, c * 0.8, 1, 1, () => { put(ctx, hogFace(f, d)); ctx.globalAlpha = 1; put(ctx, hogGlow(f)); if (f === 'calm') hogPupil(ctx, e, env, d); }); }));
  if (s === 'dizzy') { stars(ctx, e.x, e.y - 28 * k, 16 * k, env, t, k); marks(ctx, e.x, e.y, 28 * k, 25 * k, env, t); }
}

// ======================================================================
// Mantiscript: a loose page, until it isn't
// ======================================================================
export const MANTIS_STATES = ['hidden', 'unfold', 'idle', 'strike', 'hit', 'defeated'];
const N = COL.mantis;
const mPage = (d) => spr(`cm|page|${d}`, 22, (g) => {   // lying on the floor: fold lines, and two feeler tips and a claw that a page should not have
  const L = LV[d]; for (const s of [-1, 1]) for (const [c, w] of [[INK, 4.6], [N.leg, 2.2]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(10, s * 3); g.quadraticCurveTo(17, s * 3, 18, s * 8); g.stroke(); }
  g.save(); g.rotate(-0.12); tPoly(g, [[-14, -9], [12, -11], [14, 9], [-6, 11], [-14, 5]], N.wing, L); tPoly(g, [[-14, 5], [-6, 11], [-7, 4]], N.head, L, 2.4);
  stroke(g, [[-1, -9], [1, 9]], dark(N.wing, 0.3), 1.3); for (const y of [-5, -1, 3]) { stroke(g, [[-10, y], [-4, y - 0.3]], N.leg, 1.3); stroke(g, [[3, y - 0.6], [10, y - 1]], N.leg, 1.3); } g.restore();
  stroke(g, [[-3, 12], [-9, 15]], INK, 4.6); stroke(g, [[-3, 12], [-9, 15]], N.blade, 2.2);
});
const mBody = (d) => spr(`cm|body|${d}`, 28, (g) => {   // back half: folded-paper wings, thorax, legs. Faces +x
  const L = LV[d]; for (const p of [[[-6, 8], [-15, 12], [-18, 21]], [[-2, 10], [-4, 21]], [[3, 9], [10, 14], [9, 21]]]) { stroke(g, p, INK, 5.4); stroke(g, p, N.leg, 2.4); }
  tPoly(g, [[3, -5], [-22, 4], [-25, 13], [1, 13]], N.wing, L); stroke(g, [[-2, 0], [-20, 9]], N.leg, 1.5); for (const x of [-15, -10, -5]) stroke(g, [[x, 6], [x + 3, 10.6]], dark(N.wing, 0.25), 1.2);
  tPoly(g, [[6, -11], [-4, -9], [-6, 12], [5, 12]], N.body, L); stroke(g, [[0, -4], [0, 8]], dark(N.body, 0.25), 1.4);
});
const mHead = (f, d) => spr(`cm|head|${f}|${d}`, 24, (g) => {
  const L = LV[d]; for (const [x0, x1] of [[-3, -9], [5, 11]]) for (const [c, w] of [[INK, 4], [N.leg, 1.8]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, -7); g.quadraticCurveTo(x0, -15, x1, -18); g.stroke(); }
  tPoly(g, [[-13, -8], [14, -8], [2, 9]], N.head, L); mantisEyes(g, f); if (f === 'mad') stroke(g, [[-0.6, 4.4], [3, 4.4]], INK, 1.8);
});
const M_EYES = [[-7, -5.6], [8, -5.6]];
function mantisEyes(g, f) { for (const [x, y] of M_EYES) { if (f === 'dead') { fillEll(g, x, y, 4.8, 4.8, N.wing); xEye(g, x, y, 2.6); } else if (f === 'hit') stroke(g, [[x - 3, y - 3], [x + 2.6, y], [x - 3, y + 3]], INK, 2.6); else eyeWhite(g, x, y, 5); } if (f === 'mad') { stroke(g, [[-13, -12], [-3, -8.6]], INK, 3); stroke(g, [[14, -12], [4, -8.6]], INK, 3); } }
const mGlow = (f) => spr(`cm|glow|${f}`, 18, (g) => mantisEyes(g, f));
/** One arm along +x from the shoulder: a long upper arm, then a blade with teeth folded back or thrown open. */
const mArm = (open, b) => spr(`cm|arm|${open}|${b}`, 38, (g) => {
  const L = bucketVec(b); stroke(g, [[0, 0], [15, 0]], INK, 8); stroke(g, [[0, 0], [15, 0]], N.arm, 4.4); stroke(g, [[2, -1], [12, -1]], light(N.arm, 0.4), 1.2);
  g.save(); g.translate(15, 0); g.rotate(open ? 0.1 : 2.3); toon(g, (q) => { q.moveTo(-3, -4); q.quadraticCurveTo(10, -9, 21, 0); q.lineTo(15, 1.6); q.lineTo(13, 5); q.lineTo(10, 2.4); q.lineTo(7.6, 5.6); q.lineTo(4.6, 2.8); q.lineTo(-2, 4); q.closePath(); }, N.blade, { cx: 8, cy: -1, rx: 12, ry: 6 }, L, 4); stroke(g, [[2, -4], [14, -3]], SIGN.eye, 1.5); g.restore();
});
const mWreck = () => spr('cm|wreck', 28, (g) => { g.save(); g.translate(-9, 9); g.rotate(-0.5); tPoly(g, [[-11, -8], [9, -9], [11, 8], [-10, 8]], N.wing); for (const y of [-3, 1]) stroke(g, [[-7, y], [6, y]], N.leg, 1.4); g.restore(); for (const [x, y, a] of [[10, 12, 0.3], [-14, 17, -0.2]]) at(g, x, y, a, 0.62, 0.62, () => put(g, mArm(0, 5))); });
/** unfold: arms first (0 to 0.45), then the page stands up into a body (0.35 to 1). */
function mantisPose(e, env) {
  const s = stateOf(e, MANTIS_STATES), t = e.t || 0, m = env.motion, k = progress(e, s === 'unfold' ? 0.7 : 0.22), w = m ? Math.sin(env.time * 2 + (e.seed || 0)) : 0;
  const o = { s, up: 1, arms: 1, open: 0, reach: 0, face: 'calm', y: w * 1.2, lean: 0, aF: -0.12 + w * 0.05, aB: -0.42 - w * 0.05 };
  if (s === 'unfold') { o.arms = ease(clamp01(k / 0.4)); o.up = ease(clamp01((k - 0.35) / 0.55)); o.open = k < 0.55 ? 1 : 0; o.aF = mix(-0.5, -0.1, o.up); o.aB = mix(-2.4, -2.7, o.up); o.open = 1; o.face = 'mad'; o.y = m ? Math.sin(t * 46) * 0.8 : 0; const q = shoot(k); if (q) { o.reach = q; o.lean = 0.3 * q; o.aF = mix(o.aF, 0.16, q); o.aB = mix(o.aB, -0.14, q); } }
  if (s === 'strike') { o.open = 1; o.reach = 1; o.face = 'mad'; o.lean = 0.3; o.aF = 0.16; o.aB = -0.14; }
  if (s === 'hit') { o.face = 'hit'; o.lean = -0.3; o.aF = 0.5; o.aB = -2.8; o.open = 1; }
  return o;
}
function mantisArm(ctx, e, d, o, ang, x, y, fl) { const a = o.s === 'strike' ? Math.atan2(Math.sin(e.facing || 0), Math.cos(e.facing || 0) * d) + ang : ang, w = d > 0 ? a : Math.PI - a; at(ctx, x, y, a, o.arms * (1 + o.reach * 0.32), o.arms * (1 + o.reach * 0.1), () => put(ctx, mArm(o.open, d > 0 ? lightBucket(w) : (12 - lightBucket(w) + 8) % 8), 0, 0, 1, fl)); }
export function drawMantis(ctx, e, env) {
  const k = (e.r || 14) / 14, d = dirOf(e), o = mantisPose(e, env), fl = !!e.flash, t = e.t || 0;
  if (o.s === 'defeated') { put(ctx, mWreck(), e.x, e.y, k, fl); at(ctx, e.x + 7 * d * k, e.y + 4 * k, 0.4 * d, k, k, () => put(ctx, mHead('dead', 1), 0, 0, 1, fl)); return; }
  if (o.s === 'hidden' || o.up < 0.3) at(ctx, e.x, e.y + 6 * k, 0, d * k, k * (o.s === 'hidden' && env.motion ? 1 + 0.05 * Math.sin(env.time * 2.2) : 1), () => put(ctx, mPage(d), 0, 0, 1, fl)); else shadow(ctx, e.x, e.y + 19 * k, 20 * k, 6 * k);
  if (o.s === 'hidden') return;
  at(ctx, e.x, e.y + o.y * k, 0, d * k, k, () => {
    ctx.translate(0, 18); ctx.rotate(o.lean); ctx.translate(0, -18); const y = mix(6, -7, o.up);
    mantisArm(ctx, e, d, o, o.aB, 2, y - 1, fl); if (o.up > 0.05) at(ctx, 0, 18, 0, 1, o.up, () => put(ctx, mBody(d), 0, -18, 1, fl));
    if (o.up > 0.2) { put(ctx, mHead(o.face, d), 5, -18 * o.up + 2, 1, fl); if (!fl) mantisPupils(ctx, e, env, d, o); } mantisArm(ctx, e, d, o, o.aF, 4, y + 2, fl);
  });
}
function mantisPupils(ctx, e, env, d, o) { if (o.face === 'hit') return; const v = lookAt(e, env); for (const [x, y] of M_EYES) put(ctx, pupilSprite(4.8, o.face === 'mad' ? '#e01838' : INK), 5 + x + Math.cos(v) * d * 1.7, -18 * o.up + 2 + y + 0.5 + Math.sin(v) * 1.7); }
/** e.range = reach of the strike (default 62), e.half = half its width (default 20). Hidden: two eyes blink open on the page with e.twitch, or every 2.6 s (always half open with motion off). */
export function drawMantisTell(ctx, e, env) {
  const k = (e.r || 14) / 14, d = dirOf(e), o = mantisPose(e, env), t = e.t || 0, a = e.facing || 0, R = e.range ?? 62 * k, w = e.half ?? 20 * k, A = Math.asin(Math.min(1, w / (R + w))), m = env.motion;
  if (o.s === 'hidden') {
    const u = m ? (env.time + (e.seed || 0)) % 2.6 : 0, op = !m ? 0.55 : e.twitch !== undefined ? clamp01(Math.sin(e.twitch * Math.PI) * 1.5) : clamp01(1 - Math.abs(u - 0.4) / 0.4 + 0.25);
    ctx.globalAlpha = 0.3; at(ctx, e.x, e.y + 6 * k, 0, d * k, k, () => put(ctx, mPage(d))); ctx.globalAlpha = 1;
    if (op > 0.05) for (const q of [-4.6, 4.6]) at(ctx, e.x + q * k, e.y + 4 * k, 0, k, k * op, () => { eyeWhite(ctx, 0, 0, 3.4); fillEll(ctx, 0.6 * d, 0.4, 1.6, 2, '#e01838'); }); return;
  }
  if (o.s === 'unfold') spare(ctx, env, () => { lane(ctx, e.x, e.y, a, R, w, progress(e, 0.7)); at(ctx, e.x, e.y, a, 1, 1, () => { for (let i = 0; i < 2; i++) put(ctx, chev(), R * (0.55 + i * 0.4), 0, 0.8); }); });
  if (o.s === 'strike') at(ctx, e.x, e.y, a, 1, 1, () => {
    const q = progress(e, 0.22); ctx.globalAlpha = 1 - q * 0.5; ctx.lineCap = 'round'; for (const [r, l, c] of [[R + w * 0.8, 11, INK], [R + w * 0.8, 6, SIGN.danger], [R * 0.9, 3, SIGN.dust]]) { ctx.strokeStyle = c; ctx.lineWidth = l; ctx.beginPath(); ctx.arc(0, 0, r, -A, m ? mix(-A, A, clamp01(q * 1.7 + 0.15)) : A); ctx.stroke(); }
  });
  if (e.flash || o.s === 'defeated') return;
  at(ctx, e.x, e.y + o.y * k, 0, d * k, k, () => {
    ctx.translate(0, 18); ctx.rotate(o.lean); ctx.translate(0, -18); ctx.globalAlpha = DIM_LIFT; const y = mix(6, -7, o.up);
    mantisArm(ctx, e, d, o, o.aB, 2, y - 1); mantisArm(ctx, e, d, o, o.aF, 4, y + 2); if (o.up > 0.2) { put(ctx, mHead(o.face, d), 5, -18 * o.up + 2); ctx.globalAlpha = 1; put(ctx, mGlow(o.face), 5, -18 * o.up + 2); mantisPupils(ctx, e, env, d, o); } ctx.globalAlpha = 1;
  });
  if (o.s === 'unfold') warnMark(ctx, e.x, e.y - 52 * k, env, t, k);
}

// ======================================================================
// The Perennial: a rose with pages for petals. Dies and comes back, twice, until its roots are cut
// ======================================================================
export const PERENNIAL_STATES = ['idle', 'bud', 'bloom', 'warnPetals', 'petals', 'warnLash', 'lash', 'warnRoots', 'roots', 'hit', 'wilt', 'regrow', 'exposed', 'defeated'];
const RO = COL.root, GROUND = 62;   // the ground line sits this far under the hitbox centre (the middle of the flower) at r 46
const lifeOf = (e) => Math.max(1, Math.min(3, Math.round(e.life || 1)));
const roseCol = (l) => COL[`rose${l}`];
/** One petal: a page along +x. life 1 = rounded, 2 = pointed like a flame, 3 = long and torn. l = length, w = half width. */
function petal(g, life, l, w, col, L, dry) {
  const path = (q) => {
    q.moveTo(-l * 0.8, -w * 0.5);
    if (life === 1) { q.bezierCurveTo(-l * 0.2, -w * 1.15, l * 0.8, -w * 1.1, l * 0.86, -w * 0.5); q.quadraticCurveTo(l, 0, l * 0.86, w * 0.5); q.bezierCurveTo(l * 0.8, w * 1.1, -l * 0.2, w * 1.15, -l * 0.8, w * 0.5); } else if (life === 2) { q.bezierCurveTo(-l * 0.1, -w * 1.2, l * 0.5, -w * 1.05, l * 1.3, 0); q.bezierCurveTo(l * 0.5, w * 1.05, -l * 0.1, w * 1.2, -l * 0.8, w * 0.5); } else { q.quadraticCurveTo(0, -w * 1.1, l * 1.1, -w * 0.95); for (const [x, y] of [[0.88, -0.6], [1.32, -0.3], [0.98, -0.02], [1.38, 0.34], [0.94, 0.55], [1.12, 0.95]]) q.lineTo(l * x, w * y); q.quadraticCurveTo(0, w * 1.1, -l * 0.8, w * 0.5); }
    q.closePath();
  };
  toon(g, path, col, { cx: l * 0.15, cy: 0, rx: l, ry: w }, L, 4.6);
  g.save(); g.beginPath(); path(g); g.clip(); g.strokeStyle = dry ? 'rgba(230,189,152,0.8)' : 'rgba(255,214,200,0.75)'; g.lineWidth = 3.4; g.beginPath(); path(g); g.stroke(); g.restore();   // the pale edge of a page
  g.beginPath(); path(g); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
  for (const [x, a, b] of [[0.6, -0.42, 0.42], [0.34, -0.5, 0.5], [0.08, -0.5, 0.2]]) stroke(g, [[l * x, w * a], [l * x, w * b]], dry ? 'rgba(70,30,16,0.5)' : 'rgba(255,226,208,0.5)', 1.6);   // lines of print
}
/** Petal rings, outside in: [count, radius, length, half width, turn]. */
const RINGS = [[9, 38, 19, 16, 0], [8, 26, 17, 15, 0.4], [6, 15, 13, 12, 0.1]];
const ringSpr = (life, i, dry) => part(`cr|ring|${dry ? 'dry' : life}|${i}`, (([, r, l]) => { const h = r + l * 1.42 + 5; return [-h, -h, h, h]; })(RINGS[i]), (g) => {
  const [n, r, l, w, o] = RINGS[i], c = roseCol(life), col = dry ? [dark(RO.dry, 0.3), RO.dry, RO.dryLt][i] : [c.out, c.mid, c.in][i];
  if (!i && life > 1 && !dry) for (let j = 0; j < 9; j++) { const a = (j + 0.5) / 9 * TAU; g.save(); g.rotate(a); tPoly(g, [[40, -5], [life === 3 ? 65 : 60, 0], [40, 5]], life === 3 ? '#d9b8ff' : RO.thorn, bucketVec(lightBucket(a)), 4); g.restore(); }   // from the second life on: thorns behind the petals
  for (let j = 0; j < n; j++) { const a = j / n * TAU + o; g.save(); g.translate(Math.cos(a) * r, Math.sin(a) * r * 0.92); g.rotate(a); petal(g, dry ? 3 : life, l, w, j % 2 ? col : light(col, 0.09), bucketVec(lightBucket(a)), dry); g.restore(); }
});
const R_EYES = [[-7.6, -3], [7.6, -3]];
function roseEyes(g, f, life) {
  for (const [x, y] of R_EYES) {
    const s = x < 0 ? 1 : -1;
    if (f === 'sleep') { g.strokeStyle = INK; g.lineWidth = 2.8; g.beginPath(); g.arc(x, y - 2, 5, 0.3, Math.PI - 0.3); g.stroke(); } else if (f === 'hurt') stroke(g, [[x - 4.4 * s, y - 4.6], [x + 3.6 * s, y], [x - 4.4 * s, y + 4.6]], INK, 3.2); else if (f === 'dead') xEye(g, x, y, 4); else if (f === 'daze') swirl(g, x, y, 6.2); else {
      eyeWhite(g, x, y, 6.2); if (life === 3) fillEll(g, x, y, 6.2, 7.1, '#fff0a8');
      const d = f === 'calm' ? 2.4 : 4.6; stroke(g, [[x - 7.4 * s, y - 8.6 - (d - 2.4) * 0.7], [x + 5.6 * s, y - 8.4 + d]], INK, 3.8);
    }
  }
}
const FACE_R = 20;
const roseFace = (f, life) => spr(`cr|face|${f}|${life}`, 25, (g) => {
  const c = roseCol(life); tEll(g, 0, 0, FACE_R, FACE_R * 0.95, f === 'dead' ? RO.dryLt : c.face, L0, 0, 5);
  if (f !== 'dead') for (const x of [-13.6, 13.6]) fillEll(g, x, 5.4, 3.4, 2.2, c.in);
  roseEyes(g, f, life);
  if (f === 'roar') { fillEll(g, 0, 10.4, 9, 6.8, INK); fillEll(g, 0, 10.6, 7.4, 5.2, '#5a0f20'); for (const x of [-3.6, 3.6]) tPoly(g, [[x - 2, 5.4], [x + 2, 5.4], [x, 9.6]], '#fff', L0, 1.4); } else if (f === 'calm') { fillEll(g, 0, 9.6, 6.6, 4.2, INK); fillEll(g, 0, 10, 5, 2.8, '#5a0f20'); } else if (f === 'grin') { g.fillStyle = INK; g.beginPath(); g.moveTo(-10, 6); g.quadraticCurveTo(0, 20, 10, 6); g.quadraticCurveTo(0, 10, -10, 6); g.fill(); for (const x of [-4.5, 0, 4.5]) stroke(g, [[x, 9.4], [x, 11.6]], '#fff', 2.2); } else if (f === 'sleep') fillEll(g, 0, 9, 2.6, 2.2, INK); else stroke(g, [[-6, 11], [-2, 8.4], [2, 11], [6, 8.6]], INK, 2.4);
});
const roseGlow = (f, life) => spr(`cr|glow|${f}|${life}`, 19, (g) => roseEyes(g, f, life));
const roseStem = (dry) => part(`cr|stem|${dry}`, [-26, -4, 26, 74], (g) => {
  const c = dry ? '#7b6a3c' : STEM.deep; for (const [w, col, o] of [[17, INK, 0], [12.6, c, 0], [3.4, light(c, 0.34), -3]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(o, 2); g.quadraticCurveTo(o + 7, 30, o, 64); g.stroke(); }
  for (const [x, y, a, s] of [[8, 22, 0.1, 1], [-4, 34, Math.PI - 0.1, 1], [9, 47, 0.1, 1]]) at(g, x, y, a, s, s, () => tPoly(g, [[0, -4], [8, 1], [0, 4]], RO.thorn, L0, 3));
  leaf(g, 5, 36, -0.5, 18, dry ? '#8f7a44' : STEM.leaf, L0, 4); leaf(g, -2, 48, Math.PI + 0.45, 17, dry ? '#8f7a44' : STEM.leafLt, L0, 4);
});
/** The three leafy runners on one side. d = 1 right, -1 left. They only decorate: they are never an attack. */
const runners = (d) => part(`cr|run|${d}`, [d > 0 ? -8 : -106, -62, d > 0 ? 106 : 8, 30], (g) => {
  for (let l = 2; l >= 0; l--) {
    const p = []; for (let n = 0; n <= 8; n++) p.push([d * (6 + n * (8.4 + l * 1.4)), 2 - l * 12 + Math.sin(n * 0.7 + l * 2 + d) * (3 + n * 0.8) - n * l * 1.8]);
    const w = 7 - l; stroke(g, p, INK, w + 4.4); stroke(g, p, STEM.deep, w); stroke(g, p.map(([x, y]) => [x - 0.6, y - w * 0.22]), light(STEM.deep, 0.3), w * 0.26);
    for (let n = 2; n < 8; n += 2) { const [x, y] = p[n]; tPoly(g, [[x - 3.6, y - 2], [x + d * 2, y - 12], [x + 4.4, y - 2]], STEM.leafLt, L0, 3.2); }
  }
});
const mound = (open) => part(`cr|mound|${open}`, [-52, -16, 52, 22], (g) => {   // earth and torn-up floor round the stem
  toon(g, (q) => { q.moveTo(-44, 10); q.quadraticCurveTo(-34, -8, -14, -8); q.quadraticCurveTo(0, -13, 14, -8); q.quadraticCurveTo(34, -8, 44, 10); q.quadraticCurveTo(0, 22, -44, 10); q.closePath(); }, '#5b4632', { cx: 0, cy: 2, rx: 44, ry: 14 }, L0, 5);
  if (open) { fillEll(g, 0, 1, 27, 9, INK); fillEll(g, 0, 2, 24, 7, '#2a1510'); } for (const [x, y] of [[-30, 7], [-18, 0], [20, 1], [33, 8], [4, 13], [-9, 13]]) fillEll(g, x, y, 3, 2, '#8a7050');
});
/** The closed bud: pages wrapped round each other, held by green sepals. up = -y, (0,0) = its middle. */
const budSpr = (life) => part(`cr|bud|${life}`, [-36, -56, 36, 42], (g) => {
  const c = roseCol(life);
  for (const [x, a, col, l] of [[-9, -0.28, c.out, 50], [9, 0.28, c.out, 50], [-3, -0.08, c.mid, 56], [6, 0.1, c.in, 47]]) { g.save(); g.translate(x, 24); g.rotate(a - Math.PI / 2); g.translate(l * 0.5, 0); petal(g, life, l * 0.6, 17, col, bucketVec(lightBucket(a - Math.PI / 2)), false); g.restore(); }
  for (const a of [-2.6, -0.54, -2.1, -1.04, -1.57]) leaf(g, 0, 34, a, a === -1.57 ? 27 : 34, a < -2 || a > -1 ? STEM.leaf : STEM.leafLt, L0, 4.4);
});
const loosePetal = (life, dry) => part(`cr|loose|${dry ? 'dry' : life}`, [-14, -13, 18, 13], (g) => petal(g, dry ? 3 : life, 11, 9, dry ? RO.dry : roseCol(life).mid, L0, dry), SS);
const thornSpr = () => spr('cr|thorn', 9, (g) => tPoly(g, [[-4, 2], [4, 2], [1.4, -7]], RO.thorn, L0, 3.2));
/** Red thorns bursting up out of the floor, about 34 wide each side, base at y 12. */
const spikes = () => part('cr|spikes', [-38, -56, 38, 22], (g) => {
  for (const [x, h, a] of [[-22, 32, -0.34], [22, 34, 0.32], [-9, 48, -0.12], [11, 46, 0.14], [0, 34, 0.02]]) { g.save(); g.translate(x, 13); g.rotate(a); tPoly(g, [[-7, 0], [7, 0], [1, -h]], RO.cane, L0, 4.6); tPoly(g, [[-2.6, -h * 0.62], [3.4, -h * 0.62], [1, -h]], RO.thorn, L0, 0.1); g.restore(); }
  for (let i = 0; i < 9; i++) tEll(g, -31 + i * 7.8, 14 + Math.sin(i * 2) * 3, 5, 4, '#6b5238', L0, 0, 3);
});
const crack = () => part('cr|crack', [-34, -20, 34, 20], (g) => { for (const [c, w] of [[INK, 5.4], [RO.raw, 2]]) for (const p of [[[0, 0], [10, -5], [16, -2], [29, -9]], [[0, 0], [12, 6], [26, 8]], [[0, 0], [-9, 6], [-14, 3], [-28, 11]], [[0, 0], [-8, -6], [-24, -8]], [[-2, 0], [2, 13]]]) stroke(g, p, c, w); });
/** A bare root ball: hot pink flesh with a pale heart. This is what must be cut. (0,0) = its middle. */
const rootBulb = (cut) => spr(`cr|bulb|${cut}`, 27, (g) => {
  if (cut) { tEll(g, 0, 3, 13, 9, RO.dry, L0); fillEll(g, 0, 0, 9, 5.4, INK); fillEll(g, 0, 0, 7.4, 4, '#ffe2c4'); g.strokeStyle = RO.dry; g.lineWidth = 1.3; g.beginPath(); g.ellipse(0, 0, 4.2, 2.2, 0, 0, TAU); g.stroke(); return; }
  for (const [a, l] of [[0.5, 20], [1.2, 21], [1.95, 21], [2.65, 20]]) { const p = [[Math.cos(a) * 9, Math.sin(a) * 8], [Math.cos(a + 0.2) * l * 0.8, Math.sin(a) * l * 0.8], [Math.cos(a) * l * 1.1, Math.sin(a) * l]]; stroke(g, p, INK, 7); stroke(g, p, RO.raw, 3.4); }
  toon(g, (q) => { q.moveTo(0, -18); q.bezierCurveTo(18, -17, 20, 10, 0, 14); q.bezierCurveTo(-20, 10, -18, -17, 0, -18); q.closePath(); }, RO.raw, { cx: 0, cy: -2, rx: 16, ry: 16 }, L0, 5); fillEll(g, 1, 0, 8, 7.4, RO.cane); fillEll(g, 0, -1, 5, 4.4, '#fff0d8');
});
const compost = (life) => part(`cr|heap|${life}`, [-76, -52, 76, 34], (g) => {   // the end: a pile of dry pages, and the rose pressed flat in a book
  for (let i = 0; i < 16; i++) { const x = -58 + (i * 37) % 118, y = 18 + (i * 13) % 11 - Math.abs(x) * 0.08; g.save(); g.translate(x, y); g.rotate(i * 1.9); petal(g, 1 + (i % 3), 12, 10, i % 3 ? RO.dry : RO.dryLt, L0, true); g.restore(); }
  for (const s of [-1, 1]) { g.save(); g.translate(0, -4); g.rotate(s * 0.07); tPoly(g, [[0, -31], [s * 48, -36], [s * 50, 17], [0, 22]], '#8a4a2a', L0, 5); tPoly(g, [[0, -29], [s * 43, -33], [s * 45, 12], [0, 18]], '#fff1e2', L0, 3.4); g.restore(); }
  for (let y = -22; y < 10; y += 7) stroke(g, [[9, y - 1], [y > 0 ? 28 : 36, y - 3]], '#c98a86', 1.6);
  stroke(g, [[-22, 9], [-23, -8]], INK, 5.6); stroke(g, [[-22, 9], [-23, -8]], STEM.deep, 2.6); leaf(g, -22, 4, 0.2, 10, STEM.leaf, L0, 2.6); g.save(); g.translate(-23, -15); g.scale(0.23, 0.23); for (const i of [0, 1, 2]) put(g, ringSpr(life, i, false)); g.restore(); fillEll(g, -23, -15, 3, 3, roseCol(life).face);
});
const rosehip = (on) => spr(`cr|hip|${on}`, 12, (g) => { toon(g, (q) => { q.moveTo(0, -7); q.bezierCurveTo(8, -7, 8, 5, 0, 8); q.bezierCurveTo(-8, 5, -8, -7, 0, -7); q.closePath(); }, on ? '#ff6b7e' : '#4a2c30', { cx: 0, cy: 0, rx: on ? 6.6 : 1, ry: 7 }, L0, 4); for (const a of [-2.2, -1.57, -0.9]) stroke(g, [[0, -6], [Math.cos(a) * 5, -6 + Math.sin(a) * 4]], on ? STEM.leafLt : '#59604a', 2); });

//               ring scales      dx  dy  tilt  face
const RP = {
  idle:       [1, 1, 1,          0, 0, 0, 'calm'],
  warnPetals: [0.8, 0.84, 0.9,   0, -3, 0, 'grin'],
  petals:     [1.14, 1.08, 1.04, 0, 0, 0, 'roar'],
  warnLash:   [0.94, 1, 1,       -10, -4, -0.24, 'grin'],
  lash:       [1.05, 1, 1,       10, 5, 0.22, 'roar'],
  warnRoots:  [0.92, 0.95, 1,    0, 9, 0, 'grin'],
  roots:      [1.06, 1.05, 1.02, 0, -7, 0, 'roar'],
  hit:        [0.94, 0.95, 1,    -7, 4, -0.2, 'hurt'],
};
function rosePose(e, env) {
  const s = stateOf(e, PERENNIAL_STATES), life = lifeOf(e), t = e.t || 0, m = env.motion, T = env.time, d = dirOf(e), b = RP[s] || RP.idle;
  const o = { s, life, d, R: [b[0], b[1], b[2]], spin: m ? Math.sin(T * 0.7) * 0.06 : 0, x: b[3] * d, y: b[4], tilt: b[5] * d, face: b[6], dry: 0, bud: 0, flower: 1, stem: 1, k: progress(e, 0.9), shake: 0 };
  if (s === 'idle' && life > 1) o.face = life === 3 ? 'grin' : 'calm';
  if (m && s === 'idle') { const q = 1 + Math.sin(T * 1.5) * 0.025; o.R = [q, 1, 2 - q]; o.y += Math.sin(T * 1.5) * 1.6; o.tilt += Math.sin(T * 0.9) * 0.04; }
  if (m && s.startsWith('warn')) { o.shake = Math.sin(t * 44) * 1.8 * o.k; o.spin += s === 'warnPetals' ? -o.k * 0.5 : 0; }
  if (m && s === 'petals') o.spin = t * 5; if (m && s === 'hit') o.shake = Math.sin(t * 50) * 3 * Math.exp(-t * 6);
  if (s === 'bud') { o.bud = m ? 1 + Math.sin(T * 1.6) * 0.03 : 1; o.flower = 0; }
  if (s === 'bloom') { const k = progress(e, 1.2); o.bud = 1 - clamp01(k / 0.35); o.flower = 1; o.R = [0.45, 0.25, 0].map((q) => ease(clamp01((k - q) / 0.5))).map((q) => 0.25 + 0.75 * q * (m ? 1 + 0.35 * Math.sin(q * Math.PI) : 1)); o.face = k > 0.85 ? 'roar' : 'sleep'; }
  if (s === 'wilt') { const k = ease(progress(e, 1.4)); o.dry = k; o.tilt = 0.85 * k * d; o.x = 30 * k * d; o.y = 32 * k; o.R = [1 - k * 0.22, 1 - k * 0.2, 1 - k * 0.12]; o.face = k > 0.7 ? 'dead' : 'hurt'; }
  if (s === 'regrow') { const k = progress(e, 1.6); o.stem = clamp01(k / 0.55); o.flower = 0; o.bud = ease(clamp01((k - 0.4) / 0.6)); o.y = (1 - ease(o.stem)) * (GROUND - 10); }
  if (s === 'exposed') { o.x = -13 * d; o.y = 17 + (m ? Math.sin(t * 3) * 1.5 : 0); o.tilt = -0.42 * d; o.R = [0.9, 0.92, 0.96]; o.dry = 0.4; o.face = 'daze'; }
  return o;
}
/** Where the bare roots sit: e.roots = [{ x, y, cut, flash }] in world px, or three in front of the stem. */
export function perennialRoots(e) { const s = (e.r || 46) / 46; return e.roots || [[-84, 58], [0, 92], [84, 58]].map(([x, y]) => ({ x: e.x + x * s, y: e.y + y * s })); }
function rootArm(ctx, x0, y0, r, s, fl) { const pts = quad([x0, y0], [mix(x0, r.x, 0.55), Math.min(y0, r.y) - 16 * s], [r.x, r.y], 8); tube(ctx, r.cut ? pts.slice(0, 5) : pts, (r.cut ? 6 : 9.5) * s, r.cut ? RO.dry : RO.raw, fl); }
/** The thorny red cane of the lash, along +x: length R. Drawn live, thorns are one sprite. */
function cane(ctx, R, s, t, fl) {
  const n = Math.max(3, Math.round(R / (26 * s))), pts = Array.from({ length: n + 1 }, (_, i) => [R * i / n, Math.sin(i * 1.1 - t * 26) * 4 * s * (1 - i / n) + Math.sin(i * 0.8) * 2.4 * s]);
  for (let i = 1; i < n; i++) at(ctx, pts[i][0], pts[i][1] + (i % 2 ? -5.6 : 5.6) * s, i % 2 ? 0.25 : Math.PI - 0.25, s, s, () => put(ctx, thornSpr(), 0, 0, 1.15, fl)); tube(ctx, pts, 10.5 * s, RO.cane, fl);
}
const lanesOf = (e) => (e.lanes && e.lanes.length ? e.lanes : [e.facing || 0]);
/** The coil that rises beside the stem before the lash. */
function coil(ctx, e, o, s) { const k = o.k, q = ease(clamp01(k * 1.6)), x = e.x - o.d * 34 * s, y = e.y + 48 * s, p = []; for (let i = 0; i <= 16; i++) { const u = i / 16 * q, a = u * 5.4 - 0.4; p.push([x - o.d * (14 + 26 * u) * Math.sin(a) * s, y - (u * 96 - Math.cos(a) * 9) * s]); } tube(ctx, p, 9.5 * s, RO.cane, false); for (let i = 3; i < 16; i += 3) at(ctx, p[i][0], p[i][1], i * 1.3, s, s, () => put(ctx, thornSpr(), 0, -6)); }
function flower(ctx, e, env, o, fl, tell) {   // origin at the middle of the flower
  if (o.bud > 0.02) { const z = o.bud; ctx.save(); if (o.s === 'bloom') ctx.globalAlpha *= o.bud; at(ctx, 0, 12 * (1 - z) + 4, env.motion ? Math.sin(env.time * 2) * 0.03 : 0, z, z, () => put(ctx, budSpr(o.life), 0, 0, 1, fl)); ctx.restore(); }
  if (!o.flower) return; const a0 = ctx.globalAlpha;
  for (let i = 0; i < 3; i++) at(ctx, 0, 0, o.spin * [1, -0.7, 0.4][i], o.R[i], o.R[i], () => { if (o.dry < 1) put(ctx, ringSpr(o.life, i, false), 0, 0, 1, fl); if (o.dry > 0 && !fl) { ctx.globalAlpha = a0 * o.dry; put(ctx, ringSpr(o.life, i, true)); ctx.globalAlpha = a0; } });
  const z = Math.min(1, o.R[2]); put(ctx, roseFace(o.face, o.life), 0, 0, z, fl); if (!fl && !tell) rosePupils(ctx, e, env, o, z);
}
function rosePupils(ctx, e, env, o, z = 1) { if (!['calm', 'grin', 'roar'].includes(o.face)) return; const v = lookAt(e, env) - o.tilt; for (const [x, y] of R_EYES) put(ctx, pupilSprite(6, o.face === 'calm' && o.life < 3 ? INK : '#d8102e'), (x + Math.cos(v) * 2.2) * z, (y + 0.6 + Math.sin(v) * 2.2) * z, z); }
/** How far the floor spikes are out: they break through at the very end of the warning. */
const spikeUp = (o, m) => (o.s === 'warnRoots' ? shoot(o.k) * 0.85 : o.s === 'roots' ? (m ? 0.85 + 0.2 * Math.sin(o.k * Math.PI) : 1) : 0);
export function drawPerennial(ctx, e, env) {
  const s = (e.r || 46) / 46, o = rosePose(e, env), fl = !!e.flash, t = e.t || 0, m = env.motion, gy = e.y + GROUND * s;
  if (o.s === 'defeated') {
    const k = progress(e, 2), u = ease(clamp01((k - 0.4) / 0.5)); shadow(ctx, e.x, gy + 8 * s, 70 * s, 14 * s);
    if (k < 0.6) { ctx.globalAlpha = 1 - clamp01((k - 0.35) / 0.25); at(ctx, e.x, gy, 0.5 * ease(k) * o.d, s, s * (1 - k * 0.8), () => { put(ctx, roseStem(1), 0, -64); at(ctx, 0, -64, 0.5 * o.d, 1, 1, () => flower(ctx, e, env, { ...o, bud: 0, dry: clamp01(k * 2), R: [0.9, 0.9, 1], face: 'dead' }, fl)); }); ctx.globalAlpha = 1; }
    if (u > 0) { ctx.globalAlpha = u; put(ctx, compost(o.life), e.x, gy - 14 * s + (1 - u) * 18 * s, s * 1.12); ctx.globalAlpha = 1; }
    if (m && k < 1) for (let i = 0; i < 6; i++) { const q = clamp01(k * 1.3 - i * 0.05); at(ctx, e.x + Math.sin(i * 2.3 + q * 5) * 66 * s, e.y - 40 * s + q * 100 * s, q * 6 + i, s, s, () => put(ctx, loosePetal(o.life, true))); } return;
  }
  shadow(ctx, e.x, gy + 4 * s, 68 * s, 16 * s);
  const sw = m ? Math.sin(env.time * 1.6) * 0.035 : 0, low = o.s === 'wilt' ? 1 - o.dry * 0.45 : o.s === 'regrow' ? 0.55 + 0.45 * o.stem : 1;
  for (const d of [-1, 1]) at(ctx, e.x, gy - 6 * s, sw * d, s, s * low, () => put(ctx, runners(d), 0, 0, 1, fl));
  put(ctx, mound(o.s === 'exposed' ? 1 : 0), e.x, gy + 2 * s, s, fl);
  if (o.s === 'exposed') for (const r of perennialRoots(e)) {
    const rs = s * (m && !r.cut ? 1 + 0.06 * Math.sin(t * 7) : 1), root = (white) => { rootArm(ctx, e.x, gy, r, s, white); put(ctx, rootBulb(r.cut ? 1 : 0), r.x, r.y, rs, white); };
    root(fl); if (r.flash && !fl) faint(ctx, BOSS_FLASH.alpha, () => root(true));   // a hit root tints like the boss, never solid white
  }
  const out = o.s === 'lash' ? 1 : o.s === 'warnLash' ? shoot(o.k) : 0; if (o.s === 'warnLash' && !out) coil(ctx, e, o, s);
  // the stem leans to wherever the flower is
  const fx = o.x + o.shake, fy = o.y; if (o.stem > 0.03) { ctx.save(); ctx.translate(e.x, gy); ctx.scale(s, s); ctx.transform(1, 0, -fx / GROUND * 0.9, 1, 0, 0); const h = clamp01((GROUND - fy) / GROUND); ctx.scale(1, Math.max(0.12, h)); put(ctx, roseStem(o.dry > 0.6 ? 1 : 0), 0, -64, 1, fl); ctx.restore(); }
  at(ctx, e.x + fx * s, e.y + fy * s, o.tilt, s, s, () => flower(ctx, e, env, o, fl));
  if (out) { const R = ((e.range ?? 300) + (e.half ?? 20 * s) * 0.8) * out; for (const a of lanesOf(e)) if (R > 40 * s) at(ctx, e.x, e.y, a, 1, 1, () => { ctx.translate(30 * s, 0); cane(ctx, R - 30 * s, s, t, fl); }); }
  const z = spikeUp(o, m); if (z) { for (const p of e.targets || []) at(ctx, p.x, p.y + 8, 0, (p.r || 34) / 34, (p.r || 34) / 34 * Math.max(0.05, z), () => put(ctx, spikes())); }
  if (m && (o.s === 'wilt' || o.s === 'petals')) for (let i = 0; i < 5; i++) { const q = o.s === 'wilt' ? (t * 0.7 + i / 5) % 1 : 0; if (q) at(ctx, e.x + (Math.sin(i * 2.3 + q * 5) * 50 + o.x) * s, e.y + (-26 + q * 90) * s, q * 6 + i, s, s, () => put(ctx, loosePetal(o.life, true))); }
}
/** The whole flower on one scratch canvas, so it can be drawn faintly in one piece. */
let scratch = null; const SCR = 92;
function flowerSheet(e, env, o) { if (!scratch) { scratch = document.createElement('canvas'); scratch.width = scratch.height = SCR * 4; } const g = scratch.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, SCR * 4, SCR * 4); g.setTransform(2, 0, 0, 2, SCR * 2, SCR * 2); flower(g, e, env, o, false, true); return scratch; }
const WARNS = new Set(['warnPetals', 'petals', 'warnLash', 'lash', 'warnRoots', 'roots']);
const RING = { r: 40, half: 17, from: 40, to: 300, gap: 0, gapHalf: 0.55 };
/** A ring from radius a to b with one opening. */
function ringPath(ctx, g, a, b) { const p = g.gap + g.gapHalf, q = g.gap - g.gapHalf + TAU; ctx.arc(0, 0, b, p, q); ctx.arc(0, 0, Math.max(0, a), q, p, true); ctx.closePath(); }
/** Warning: all the floor the ring will cross, filling from the inside. Attack: the ring itself, thorny petals on its red band. Pale arrows of the player's colour lead out through the one opening. */
function petalRing(ctx, e, env, o, q, on) {
  const g = e.ring || RING, s = (e.r || 46) / 46, a0 = g.from - g.half; ctx.save(); ctx.translate(e.x, e.y);
  if (on) area(ctx, () => ringPath(ctx, g, g.r - g.half, g.r + g.half), 1); else area(ctx, (u) => ringPath(ctx, g, a0, mix(a0, g.to + g.half, u)), q);
  for (let i = 0; i < 5; i++) { const d = mix(g.from + 34, g.to - 6, i / 4); if (!on || d > g.r) at(ctx, Math.cos(g.gap) * d, Math.sin(g.gap) * d, g.gap, 1, 1, () => put(ctx, aimSpr(), 0, 0, env.motion ? 1.7 + 0.3 * Math.sin(env.time * 9 - i) : 1.7)); }
  if (on) { const w = TAU - g.gapHalf * 2, n = Math.min(20, Math.ceil(w * g.r / 34)); for (let i = 0; i < n; i++) { const a = g.gap + g.gapHalf + (i + 0.5) / n * w; at(ctx, Math.cos(a) * g.r, Math.sin(a) * g.r, a + (env.motion ? Math.sin(env.time * 18 + i * 2) * 0.35 : 0), 1.3, 1.3, () => { put(ctx, thornSpr(), 11, 0, 1.2); put(ctx, loosePetal(o.life, false)); }); } }
  ctx.restore();
}
export function drawPerennialTell(ctx, e, env) {   // every danger area leaves the window round the player
  const s = (e.r || 46) / 46, o = rosePose(e, env), t = e.t || 0, m = env.motion, k = o.k, top = e.y - (o.life === 1 ? 74 : 82) * s;
  if (o.s === 'defeated') { const u = ease(clamp01((progress(e, 2) - 0.4) / 0.5)); if (u > 0) { ctx.globalAlpha = 0.4 * u; put(ctx, compost(o.life), e.x, e.y + (GROUND - 14) * s + (1 - u) * 18 * s, s * 1.12); ctx.globalAlpha = 1; } return; }
  if (WARNS.has(o.s)) spare(ctx, env, () => {
    const on = o.s[0] !== 'w', q = on ? 1 : k, R = e.range ?? 300, w = e.half ?? 20 * s;
    if (o.s.endsWith('ash')) for (const a of lanesOf(e)) { lane(ctx, e.x, e.y, a, R, w, q); for (let i = 0; i < 5 && !on; i++) { const d = (70 + i * 48) * s; if (d < R - 16) at(ctx, e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, a, 1, 1, () => put(ctx, chev(), 0, 0, 0.95)); } }
    if (o.s.endsWith('oots')) { for (const p of e.targets || []) at(ctx, p.x, p.y, 0, 1, 1, () => { const r = p.r || 34; area(ctx, (u) => ctx.arc(0, 0, r * u, 0, TAU), q); if (!on) put(ctx, crack(), m ? Math.sin(t * 40) * k : 0, 0, r / 34); }); const z = spikeUp(o, m); if (z) { ctx.globalAlpha = 0.6; for (const p of e.targets || []) at(ctx, p.x, p.y + 8, 0, (p.r || 34) / 34, (p.r || 34) / 34 * z, () => put(ctx, spikes())); ctx.globalAlpha = 1; } }
    if (o.s.endsWith('etals')) petalRing(ctx, e, env, o, q, on);
  });
  if (e.flash) return;
  if (o.s === 'exposed') for (const r of perennialRoots(e)) {   // the one moment to win: bright roots, white marks
    ctx.globalAlpha = r.cut ? 0.3 : 0.85; if (!r.cut) { ctx.globalAlpha = 0.5; rootArm(ctx, e.x, e.y + GROUND * s, r, s, false); ctx.globalAlpha = 0.85; } put(ctx, rootBulb(r.cut ? 1 : 0), r.x, r.y, s * (m && !r.cut ? 1 + 0.06 * Math.sin(t * 7) : 1)); ctx.globalAlpha = 1; if (!r.cut) marks(ctx, r.x, r.y, 25 * s, 24 * s, env, t, 1.2 * s);
  }
  at(ctx, e.x + (o.x + o.shake) * s, e.y + o.y * s, o.tilt, s, s, () => { ctx.globalAlpha = DIM_LIFT * (o.s === 'wilt' ? 0.7 : 1); ctx.drawImage(flowerSheet(e, env, o), -SCR, -SCR, SCR * 2, SCR * 2); ctx.globalAlpha = 1; if (o.flower && o.face !== 'dead') { const z = Math.min(1, o.R[2]); put(ctx, roseGlow(o.face, o.life), 0, 0, z); rosePupils(ctx, e, env, o, z); } });
  if (o.s.startsWith('warn')) warnMark(ctx, e.x + o.x * s, top - 12 * s, env, t, 1.45 * s);
  if (o.s === 'exposed') stars(ctx, e.x + o.x * s, top + 34 * s, 34 * s, env, t, 1.3 * s);
  if (o.s === 'regrow' || o.s === 'bud') { const q = m ? (env.time * 0.9) % 1 : 0.5; for (const [c, w] of [[INK, 6], [SIGN.dust, 2.8]]) { ctx.globalAlpha = 1 - q; ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(e.x, e.y + GROUND * s, (40 + q * 46) * s, (12 + q * 13) * s, 0, 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1; }   // not over yet: life pulses out of the ground
  if (e.pips !== false && o.s !== 'exposed') for (let i = 1; i <= 3; i++) put(ctx, rosehip(i >= o.life ? 1 : 0), e.x + (i - 2) * 20 * s, e.y + (GROUND + 15) * s, s);   // lives left
}
/** A page petal in flight. p = { x, y, a: heading, life, t, r (default 9) }. drawPetalShotTell after the lights. */
export function drawPetalShot(ctx, p, env) { at(ctx, p.x, p.y, (p.a || 0) + (env.motion ? Math.sin((p.t ?? env.time) * 18) * 0.35 : 0), (p.r || 9) / 9, (p.r || 9) / 9, () => put(ctx, loosePetal(lifeOf(p), false))); }
export function drawPetalShotTell(ctx, p, env) { ctx.globalAlpha = 0.75; drawPetalShot(ctx, p, env); ctx.globalAlpha = 1; }

// ======================================================================
// Vines: they grow along floor cells in four steps, and close them
// ======================================================================
export const VINE_STEPS = ['clear', 'sprout', 'thin', 'thick', 'blocking'];
/** Yellow-green, never teal and never an enemy hue. edge = the line over the dark; sign = "about to close". */
export const VINE = { strand: ['#000000', '#8cc152', '#7fb648', '#6ea83e', '#79b544'], width: [0, 2.6, 4.2, 7.4, 6.4], mass: '#2f5527', massLt: '#437433', leaf: '#8ecb52', leaf2: '#5f9e3a', thorn: '#f4ffd0', edge: '#d9ff8c', sign: '#efff7a', cutFace: '#f2ffd2' };
/** Share of a step at which a thick vine starts to warn that it will close the cell. */
export const CLOSING = 0.5;
export const CUT_S = 0.5;
const VD = 1.5, TILE = 6, GROW = 4;   // sheet px per unit where the canvas scale is unknown · cells along a tile · grown cells painted per frame
const rnd = (i, n = 0) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
export function makeVines(room) { const n = room.cols * room.rows; return { ...room, last: new Uint8Array(n), born: new Float32Array(n).fill(-9), solid: room.solid || new Uint8Array(n), tiles: null, d: 0, from: 0 }; }
const stepAt = (v, st, x, y) => (x < 0 || y < 0 || x >= v.cols || y >= v.rows || v.solid[y * v.cols + x] ? 0 : Math.min(4, st[y * v.cols + x]));
const solidAt = (v, x, y) => x < 0 || y < 0 || x >= v.cols || y >= v.rows || !!v.solid[y * v.cols + x];
/** The knot of a cell: near its middle, a little off, always the same. */
const knot = (v, x, y) => { const i = y * v.cols + x; return [(x + 0.5) * v.cell + (rnd(i) - 0.5) * 11, (y + 0.5) * v.cell + (rnd(i, 3) - 0.5) * 11]; };
/** In a filled 2 x 2 block one of the four joins is left out, so a patch grows like branches and not like a net. Every cell stays joined. (x, y) = left / upper cell of the join. */
function cutLink(v, st, x, y, across) {
  if (across) return y > 0 && !!stepAt(v, st, x, y - 1) && !!stepAt(v, st, x + 1, y - 1) && rnd(y * v.cols + x + 1, 70) < 0.5;
  return x > 0 && !!stepAt(v, st, x - 1, y) && !!stepAt(v, st, x - 1, y + 1) && rnd((y + 1) * v.cols + x, 70) >= 0.5;
}
/** Every strand that starts in cell (x, y): [points, step]. Both ends meet at the knots, so any two neighbours join, diagonals too. */
function strandsOf(v, st, x, y, out) {
  const s = stepAt(v, st, x, y), i = y * v.cols + x, [ax, ay] = knot(v, x, y); let links = 0; if (!s) return;
  const link = (bx, by, n, bend) => { const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1; out.push([quad([ax, ay], [(ax + bx) / 2 - dy / l * bend, (ay + by) / 2 + dx / l * bend], [bx, by], 6), n]); };
  for (const [u, w] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    const q = stepAt(v, st, x + u, y + w); if (!q) continue;
    if (u && w && (stepAt(v, st, x + u, y) || stepAt(v, st, x, y + w) || solidAt(v, x + u, y) || solidAt(v, x, y + w))) continue;   // a diagonal only where nothing else joins them
    if (!u || !w) { if (cutLink(v, st, Math.min(x, x + u), Math.min(y, y + w), !!u)) continue; }
    links++; if (w < 0 || (!w && u < 0)) continue;   // drawn once, from the cell above or to the left
    const n = Math.min(s, q), [bx, by] = knot(v, x + u, y + w), b = (rnd(i, u + w * 2 + 5) - 0.5) * 16; link(bx, by, n, b); if (n > 2) link(bx, by, n - 1, b > 0 ? b - 13 : b + 13);
  }
  for (const [u, w] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) if (solidAt(v, x + u, y + w) && (!links || rnd(i, 7) < 0.6)) { link((x + 0.5 + u * 0.5) * v.cell + (u ? 0 : (rnd(i, 8) - 0.5) * 12), (y + 0.5 + w * 0.5) * v.cell + (w ? 0 : (rnd(i, 9) - 0.5) * 12), s, 4); links++; }   // rooted at a shelf or a wall
  if (!links || (links < 2 && rnd(i, 12) < 0.5)) { const a = rnd(i, 11) * TAU, p = []; for (let j = 0; j <= 14; j++) { const q = 9 * (1 - j / 18), b = a + j * 0.42; p.push([ax + Math.cos(a) * 9 - Math.cos(b) * q, ay + Math.sin(a) * 9 - Math.sin(b) * q]); } out.push([p, Math.min(s, 2)]); }   // a free end curls
}
/** The blob of a closed cell: overlapping discs, so closed neighbours melt into one hedge. grow = extra radius. */
function massPath(g, v, st, cells, grow, ox = 0, oy = 0) {
  const C = v.cell; g.beginPath(); const disc = (x, y, r) => { g.moveTo(x + ox + r + grow, y + oy); g.arc(x + ox, y + oy, r + grow, 0, TAU); };
  for (const [x, y] of cells) {
    if (stepAt(v, st, x, y) < 4) continue; const cx = (x + 0.5) * C, cy = (y + 0.5) * C, i = y * v.cols + x; disc(cx, cy, C * 0.46);
    for (const [u, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) disc(cx + u * C * 0.27, cy + w * C * 0.27, C * (0.2 + 0.06 * rnd(i, u + w * 3 + 20)));
    if (stepAt(v, st, x + 1, y) === 4) disc(cx + C / 2, cy, C * 0.47); if (stepAt(v, st, x, y + 1) === 4) disc(cx, cy + C / 2, C * 0.47);
    if (stepAt(v, st, x + 1, y) === 4 && stepAt(v, st, x, y + 1) === 4 && stepAt(v, st, x + 1, y + 1) === 4) disc(cx + C / 2, cy + C / 2, C * 0.4);
  }
}
const vLeaf = (g, x, y, a, l, c, ink) => { const p = () => { g.beginPath(); g.moveTo(x, y); const cs = Math.cos(a), sn = Math.sin(a), P = (u, w) => [x + cs * u - sn * w, y + sn * u + cs * w]; g.quadraticCurveTo(...P(l * 0.42, -l * 0.52), ...P(l, 0)); g.quadraticCurveTo(...P(l * 0.42, l * 0.46), x, y); }; p(); if (ink) { g.strokeStyle = INK; g.lineWidth = ink; g.stroke(); } g.fillStyle = c; g.fill(); };
const line = (g, p, ox = 0, oy = 0) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x + ox, y + oy) : g.moveTo(x + ox, y + oy))); g.stroke(); };
function paintVines(g, v, st, cells) {
  const C = v.cell, S0 = []; for (const [x, y] of cells) strandsOf(v, st, x, y, S0); S0.sort((a, b) => a[1] - b[1]);
  const W = VINE.width, C0 = VINE.strand;
  g.fillStyle = 'rgba(0,0,0,0.34)'; massPath(g, v, st, cells, 3, 4, 6); g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.3)'; for (const [p, n] of S0) if (n > 1 && n < 4) { g.lineWidth = W[n] + 2; line(g, p, 2, 3.4); }
  g.fillStyle = INK; massPath(g, v, st, cells, 2.4); g.fill(); g.fillStyle = VINE.mass; massPath(g, v, st, cells, 0); g.fill();
  g.strokeStyle = INK; for (const [p, n] of S0) { g.lineWidth = W[n] + 3.4; line(g, p); }
  for (const [p, n] of S0) { g.strokeStyle = C0[n]; g.lineWidth = W[n]; line(g, p); } g.strokeStyle = '#cdf08a'; for (const [p, n] of S0) if (n > 1) { g.lineWidth = W[n] * 0.24; line(g, p, -W[n] * 0.17, -W[n] * 0.2); }
  for (const [x, y] of cells) {
    const s = stepAt(v, st, x, y), i = y * v.cols + x; if (!s) continue; const [kx, ky] = knot(v, x, y), n = [0, 2, 3, 3, 7][s], l = [0, 7, 9.5, 11, 13][s];
    for (let j = 0; j < n; j++) { const a = rnd(i, j + 30) * 1.2 + j / n * TAU, r = s === 4 ? C * 0.16 + rnd(i, j + 40) * C * 0.12 : 1.5; vLeaf(g, kx + Math.cos(a) * r, ky + Math.sin(a) * r, a, l * (0.8 + 0.4 * rnd(i, j + 50)), j % 2 ? VINE.leaf2 : VINE.leaf, 3); }
    if (s === 3) for (let j = 0; j < 2; j++) { const a = rnd(i, j + 60) + j * Math.PI; thornAt(g, kx + Math.cos(a) * 4, ky + Math.sin(a) * 4, a, 5); } if (s === 4) sideThorns(g, v, st, x, y);
  }
}
function sideThorns(g, v, st, x, y) { const C = v.cell, i = y * v.cols + x; for (const [u, w] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) if (stepAt(v, st, x + u, y + w) < 4 && !solidAt(v, x + u, y + w)) for (const o of [-0.24, 0.24]) { const q = o + (rnd(i, o * 10 + u * 2 + w + 60) - 0.5) * 0.16; thornAt(g, (x + 0.5 + u * 0.44 - w * q) * C, (y + 0.5 + w * 0.44 + u * q) * C, Math.atan2(w, u) + q, 7); } }
function thornAt(g, x, y, a, l) { const c = Math.cos(a), s = Math.sin(a); g.beginPath(); g.moveTo(x - s * 2.6, y + c * 2.6); g.lineTo(x + c * l, y + s * l); g.lineTo(x + s * 2.6, y - c * 2.6); g.closePath(); g.strokeStyle = INK; g.lineWidth = 2.6; g.stroke(); g.fillStyle = VINE.thorn; g.fill(); }
/** For over the dark: a bright rim round closed cells with its thorns, and one thin line down every strand. */
function paintEdges(g, v, st, cells) {
  const S0 = []; for (const [x, y] of cells) strandsOf(v, st, x, y, S0);
  g.fillStyle = INK; massPath(g, v, st, cells, 3.6); g.fill(); g.fillStyle = VINE.edge; massPath(g, v, st, cells, 2); g.fill();
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; massPath(g, v, st, cells, -0.8); g.fill(); g.globalCompositeOperation = 'source-over';
  g.fillStyle = 'rgba(96,160,62,0.3)'; massPath(g, v, st, cells, -0.4); g.fill();
  g.strokeStyle = VINE.edge; for (const [p, n] of S0) { if (n === 4) continue; g.globalAlpha = [0, 0.55, 0.7, 0.9][n]; g.lineWidth = [0, 1.4, 1.9, 2.8][n]; line(g, p); } g.globalAlpha = 1;
  for (const [x, y] of cells) if (stepAt(v, st, x, y) === 4) sideThorns(g, v, st, x, y);
}
/** How the canvas is scaled right now: { d, x, y } in device px, or null when it is turned or squashed. */
function scaleOf(ctx) { const m = ctx.getTransform?.(); return m && m.a > 0 && Math.abs(m.a - m.d) < 1e-6 && !m.b && !m.c ? { d: Math.min(4, m.a), x: m.e, y: m.f } : null; }
/** The two sheets, in tiles: the browser copies a whole canvas after any change to it, so a small canvas is cheap to change. Made at the canvas's own scale, so every frame is a straight copy and not a rescale. */
function makeTiles(v, d) {
  v.d = d; v.last.fill(0); v.tiles = [];
  for (let y0 = 0; y0 < v.rows; y0 += TILE) for (let x0 = 0; x0 < v.cols; x0 += TILE) {
    const px = (n, end) => Math.round(Math.min(end, n * v.cell) * d), x = px(x0, v.w), y = px(y0, v.h), w = Math.max(1, px(x0 + TILE, v.w) - x), h = Math.max(1, px(y0 + TILE, v.h) - y);
    const sheet = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.translate(-x, -y); g.scale(d, d); g.lineJoin = g.lineCap = 'round'; return c; };
    v.tiles.push({ x0, y0, x, y, w, h, body: sheet(), edge: sheet(), box: null });
  }
}
/** The changed cells as a few boxes [x0, y0, x1, y1], one cell of margin round them; boxes that touch become one if that wastes little. */
function patches(v, dirty) {
  const B = [], size = (q) => (q[2] - q[0] + 1) * (q[3] - q[1] + 1);
  for (const i of dirty) {
    const x = i % v.cols, y = (i / v.cols) | 0; let b = [Math.max(0, x - 1), Math.max(0, y - 1), Math.min(v.cols - 1, x + 1), Math.min(v.rows - 1, y + 1)];
    for (let j = 0; j < B.length; j++) { const o = B[j], u = [Math.min(b[0], o[0]), Math.min(b[1], o[1]), Math.max(b[2], o[2]), Math.max(b[3], o[3])]; if (size(u) <= size(b) + size(o)) { b = u; B.splice(j, 1); j = -1; } } B.push(b);
  }
  return B;
}
/** Bring the two sheets up to date: only the changed cells and the ones they touch are painted again. A cell that closes or is cut shows at once; plain growth takes turns, GROW cells a frame. */
function bake(ctx, v, st, env) {
  const s = scaleOf(ctx); if (!v.tiles || (s && Math.abs(s.d - v.d) > 1e-6)) makeTiles(v, s ? s.d : VD);
  const { cols, rows, cell: C, d } = v, N = st.length, dirty = []; let grown = 0, next = v.from, all = v.fresh !== v.tiles; v.fresh = v.tiles;
  for (let n = 0; n < N; n++) { const i = (v.from + n) % N, a = v.last[i], b = st[i]; if (a === b) continue; if (!all && b !== 4 && b > a) { if (grown >= GROW) continue; grown++; next = i + 1; } dirty.push(i); }
  if (!dirty.length) return; v.from = next % N;
  for (const i of dirty) { if (st[i] > v.last[i]) v.born[i] = env.time; v.last[i] = st[i]; }
  for (const [x0, y0, x1, y1] of patches(v, dirty)) for (const T of v.tiles) {
    const X = Math.max(T.x, Math.floor(x0 * C * d)), Y = Math.max(T.y, Math.floor(y0 * C * d)), w = Math.min(T.x + T.w, Math.ceil((x1 + 1) * C * d)) - X, h = Math.min(T.y + T.h, Math.ceil((y1 + 1) * C * d)) - Y; if (w <= 0 || h <= 0) continue;
    const cells = [], a = Math.max(0, Math.floor(X / d / C) - 1), b = Math.max(0, Math.floor(Y / d / C) - 1), u = Math.min(cols - 1, Math.ceil((X + w) / d / C)), q = Math.min(rows - 1, Math.ceil((Y + h) / d / C)); for (let y = b; y <= q; y++) for (let x = a; x <= u; x++) if (stepAt(v, v.last, x, y)) cells.push([x, y]);
    for (const [c, fn] of [[T.body, paintVines], [T.edge, paintEdges]]) { const g = c.getContext('2d'); g.save(); g.beginPath(); g.rect(X / d, Y / d, w / d, h / d); g.clearRect(X / d, Y / d, w / d, h / d); g.clip(); if (cells.length) fn(g, v, v.last, cells); g.restore(); }
  }
  for (const T of v.tiles) {   // the part of each tile that has anything on it: a cell and the ones round it
    let a = 1e9, b = 1e9, u = -1, q = -1; for (let y = Math.max(0, T.y0 - 1); y <= Math.min(rows - 1, T.y0 + TILE); y++) for (let x = Math.max(0, T.x0 - 1); x <= Math.min(cols - 1, T.x0 + TILE); x++) if (v.last[y * cols + x]) { a = Math.min(a, x); b = Math.min(b, y); u = Math.max(u, x); q = Math.max(q, y); }
    const X = Math.max(T.x, Math.floor((a - 1) * C * d)), Y = Math.max(T.y, Math.floor((b - 1) * C * d)), w = Math.min(T.x + T.w, Math.ceil((u + 2) * C * d)) - X, h = Math.min(T.y + T.h, Math.ceil((q + 2) * C * d)) - Y; T.box = u < 0 || w <= 0 || h <= 0 ? null : [X, Y, w, h];
  }
}
/** Copy one sheet to the canvas: whole pixels, and only the tiles that have a vine. */
function copy(ctx, v, sheet) {
  const s = scaleOf(ctx), same = s && Math.abs(s.d - v.d) < 1e-6, d = v.d; if (same) { ctx.save(); ctx.setTransform(1, 0, 0, 1, Math.round(s.x), Math.round(s.y)); }
  for (const T of v.tiles) { const b = T.box; if (!b) continue; const k = same ? 1 : d; ctx.drawImage(T[sheet], b[0] - T.x, b[1] - T.y, b[2], b[3], b[0] / k, b[1] / k, b[2] / k, b[3] / k); }
  if (same) ctx.restore();
}
const popLeaf = () => spr('cv|pop', 12, (g) => { vLeaf(g, -8, 0, 0, 16, VINE.leaf, 3); g.strokeStyle = VINE.leaf2; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-6, 0); g.lineTo(4, 0); g.stroke(); });
/** Floor decal: after the background and the pollen, before pages, pickups and figures. s = { step, k?, noise?, cuts? }. */
export function drawVines(ctx, v, s, env) {
  bake(ctx, v, s.step, env); const st = v.last; copy(ctx, v, 'body'); if (!env.motion) return;
  let n = 0; for (let i = 0; i < st.length && n < 36; i++) {   // new growth springs open, and a few leaves nod
    if (!st[i] || v.solid[i]) continue; const x = i % v.cols, y = (i / v.cols) | 0, u = (env.time - v.born[i]) / 0.35, fresh = u >= 0 && u < 1; if (!fresh && rnd(i, 80) > 0.12) continue; const [kx, ky] = knot(v, x, y); n++;
    const a = rnd(i, 81) * TAU + Math.sin(env.time * 1.7 + i) * 0.22, z = (0.5 + st[i] * 0.14) * (fresh ? 0.3 + 1.1 * Math.sin(u * 2.2) : 1); at(ctx, kx, ky, a, z, z, () => put(ctx, popLeaf(), 8, 0));
  }
}
const CLOSE_N = 8;
/** The closing sign, 1 of 2: a fill that climbs through the cell, with thorns moving in to its middle. */
const closeSpr = (n) => spr(`cv|close|${n}`, 17, (g) => {
  const q = n / CLOSE_N, d = mix(11, 4, q); g.fillStyle = VINE.sign; g.globalAlpha = 0.2 + 0.2 * q; g.fillRect(-15, 15 - 30 * q, 30, 30 * q); g.globalAlpha = 1;
  for (let i = 0; i < 4; i++) { g.save(); g.rotate(i / 4 * TAU + Math.PI / 4); g.beginPath(); g.moveTo(d + 6, -3); g.lineTo(d, 0); g.lineTo(d + 6, 3); g.closePath(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); g.fillStyle = VINE.sign; g.fill(); g.restore(); }
});
/** 2 of 2: the outline, only on sides whose neighbour is not closing too, so a patch gets one border and not a grid. */
const closeSide = () => spr('cv|closeside', 20, (g) => { for (const [c, w] of [[INK, 6.6], [VINE.sign, 3.2]]) stroke(g, [[15, -14], [15, 14]], c, w); });
const isClosing = (v, s, i) => s.step[i] === 3 && !v.solid[i] && !!s.k && s.k[i] >= CLOSING;
const cutHalf = () => part('cv|half', [-4, -14, 24, 14], (g) => { stroke(g, [[0, 0], [9, -2], [17, 3]], INK, 11); stroke(g, [[0, 0], [9, -2], [17, 3]], VINE.strand[3], 7); vLeaf(g, 8, -3, -1, 12, VINE.leaf, 3); fillEll(g, 0, 0, 4.6, 5.4, INK); fillEll(g, 0, 0, 3.2, 4, VINE.cutFace); }, SS);
const slash = () => part('cv|slash', [-32, -9, 32, 9], (g) => { for (const [c, h] of [[INK, 7.5], ['#ffffff', 4.4]]) { g.fillStyle = c; g.beginPath(); g.moveTo(-31, 0); g.quadraticCurveTo(0, -h, 31, 0); g.quadraticCurveTo(0, h, -31, 0); g.fill(); } }, SS);
const pushSpr = () => spr('cv|push', 12, (g) => { for (const [c, w] of [[INK, 6.4], [VINE.sign, 3]]) for (const y of [-3, 4]) stroke(g, [[-6, y + 3], [0, y - 3], [6, y + 3]], c, w); });
/** AFTER renderLights(): the edges, cells about to close, loud growth, and cuts. */
export function drawVinesTell(ctx, v, s, env) {
  if (!v.tiles) return; const m = env.motion, C = v.cell, z = C / 30, st = s.step; ctx.globalAlpha = 0.72; copy(ctx, v, 'edge'); ctx.globalAlpha = 1; const noise = clamp01(s.noise || 0); let loud = 0;
  for (let i = 0; i < st.length; i++) {
    const n = st[i]; if (!n || n > 3 || v.solid[i]) continue; const k = s.k ? s.k[i] : 0, x = (i % v.cols + 0.5) * C, y = (((i / v.cols) | 0) + 0.5) * C;
    if (n === 3 && k >= CLOSING) { const q = clamp01((k - CLOSING) / (1 - CLOSING)), p = m ? 0.75 + 0.25 * Math.sin(env.time * (8 + q * 10)) : 1; ctx.globalAlpha = p; put(ctx, closeSpr(Math.round(q * CLOSE_N)), x, y, z); const cx = i % v.cols; for (let d = 0; d < 4; d++) { const ox = [1, 0, -1, 0][d], j = i + ox + [0, 1, 0, -1][d] * v.cols, same = cx + ox >= 0 && cx + ox < v.cols && j >= 0 && j < st.length && isClosing(v, s, j); if (!same) at(ctx, x, y, d * Math.PI / 2, z, z, () => put(ctx, closeSide())); } ctx.globalAlpha = 1; } else if (noise > 0.4 && k > 0.05 && loud < 18 && rnd(i, 90) < 0.45) { loud++; const u = m ? (env.time * (0.8 + noise * 1.6) + rnd(i, 91)) % 1 : 0.4; ctx.globalAlpha = m ? Math.sin(u * Math.PI) : 0.9; put(ctx, pushSpr(), x, y - (4 + u * 12) * z, z * (0.7 + 0.35 * noise)); ctx.globalAlpha = 1; }
  }
  for (const c of s.cuts || []) {   // c = { x, y, a: the way the book flew, t: seconds since the cut }
    const u = clamp01((c.t || 0) / CUT_S); if (u >= 1) continue; const a = c.a || 0, f = m ? ease(u) : 0.35; ctx.globalAlpha = u < 0.6 ? 1 : (1 - u) / 0.4;
    for (const d of [-1, 1]) at(ctx, c.x - Math.sin(a) * d * (6 + f * 15) * z, c.y + Math.cos(a) * d * (6 + f * 15) * z, a + d * (Math.PI / 2 + f * 0.9), z, z * d, () => put(ctx, cutHalf()));
    if (u < 0.5 || !m) at(ctx, c.x, c.y, a, z * (m ? 0.6 + u * 1.6 : 1.1), z * (m ? 1 - u * 1.8 : 0.8), () => put(ctx, slash()));
    if (m) for (let j = 0; j < 4; j++) at(ctx, c.x + Math.cos(j * 1.7 + a) * f * 30 * z, c.y + (Math.sin(j * 1.7 + a) * f * 24 + f * f * 10) * z, j + u * 9, 0.7 * z, 0.7 * z, () => put(ctx, popLeaf())); ctx.globalAlpha = 1;
  }
}
const potSpr = () => part('cv|pot', [-4, -4, 52, 74], (g) => { toon(g, (q) => { q.moveTo(3, 50); q.lineTo(33, 50); q.lineTo(29, 68); q.lineTo(7, 68); q.closePath(); }, '#6c7f86', { cx: 18, cy: 59, rx: 15, ry: 9 }, L0, 4); tBox(g, 0, 45, 36, 8, 2.5, '#8fa3aa', L0); }, SS);
const waveSpr = (on) => spr(`cv|wave|${on}`, 13, (g) => { for (const [c, w] of [[INK, 6.6], [on ? VINE.sign : '#48584f', 3]]) stroke(g, [[-7, 4], [0, -4], [7, 4]], c, w); });
/** HUD sign, 48 x 70, top left at (x, y): a potted vine that stands taller and sprouts faster the louder you are. s.noise 0..1 = how much noise is speeding growth. */
export function drawVineNoise(ctx, x, y, s, env) {
  const n = clamp01(s.noise || 0), m = env.motion, h = 14 + 27 * n, sw = m ? Math.sin(env.time * (2 + n * 7)) * (1 + n * 2) : 0; ctx.save(); ctx.translate(x, y); ctx.lineCap = ctx.lineJoin = 'round';
  const p = quad([18, 48], [18 + 7 + sw, 48 - h * 0.5], [18 + sw * 1.4, 48 - h], 8); for (const [c, w] of [[INK, 8], [VINE.strand[2], 4.4]]) { ctx.strokeStyle = c; ctx.lineWidth = w; line(ctx, p); }
  const N = 1 + Math.round(n * 3); for (let i = 0; i < N; i++) { const q = p[Math.round(8 * (i + 1) / N)]; at(ctx, q[0], q[1], i % 2 ? Math.PI + 0.5 : -0.5, 0.85, 0.85, () => put(ctx, popLeaf(), 8, 0)); } put(ctx, potSpr());
  const lit = Math.ceil(n * 3 - 0.05); for (let i = 0; i < 3; i++) put(ctx, waveSpr(i < lit ? 1 : 0), 42, 40 - i * 11 - (i < lit && m ? ((env.time * 2.2) % 1) * 3 : 0), 0.82); ctx.restore();
}

// ======================================================================
// The place: theme, floor and shelf dressing, cover, spine, chapter pictures
// ======================================================================
/** Same shape as an entry of THEMES in themes.js. The lamps are moon-white: green would hide the vines. */
export const CONSERVATORY_THEME = {
  act: 1, name: 'The Overgrown Conservatory',
  floor: { kind: 'flagstone', stone: [164, 17, 13, 20], gap: 'rgba(0,0,0,0.45)', hue: 164, rug: '#1d4038', rugLine: '#a7b46a' },
  shelf: { shadow: '#1d2a22', body: '#5b5038', top: '#92835a', face: '#17150d', faceLine: 'rgba(225,240,190,0.12)', inside: '#100f09', end: '#8a7c54', rim: '#7d7250' },
  books: ['#4b7fa8', '#5f7d6a', '#b0a878', '#7a6f9c', '#2f6f86', '#8a8f5a', '#3f5f78', '#a8b4a0', '#56688f', '#6f7f4a', '#3a5a66', '#8f9aa8'],
  lamp: { base: '#1c2420', bulb: '#f0fbff', glow: 'rgba(170,215,240,0.52)', brass: '#8d8f5c', brassHi: '#c9cc92', halo: 'rgba(200,230,245,0.3)' },
  wall: '#08120e',
};
export const CONSERVATORY_WING = { floorHue: 164, rug: '#1d4038' };
/** Paint over the finished floor while the background is built (once per room): moonlight through the glass roof, moss, fallen leaves, small white flowers. */
export function paintFloor(g, w, h, seed = 1) {
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.fillStyle = 'rgba(196,232,240,0.05)';
  for (let x = -h * 0.6; x < w; x += 190) { for (const o of [0, 74]) { g.beginPath(); g.moveTo(x + o + h * 0.55, 0); g.lineTo(x + o + 62 + h * 0.55, 0); g.lineTo(x + o + 62, h); g.lineTo(x + o, h); g.fill(); } }   // panes of light, with the dark glazing bars between them
  for (let i = 0; i < w * h / 7000; i++) { const x = rnd(i, seed) * w, y = rnd(i, seed + 1) * h, r = 7 + rnd(i, seed + 2) * 13; for (let j = 0; j < 4; j++) fillEll(g, x + Math.cos(j * 2 + i) * r * 0.6, y + Math.sin(j * 2 + i) * r * 0.36, r * 0.62, r * 0.4, 'rgba(74,112,62,0.2)'); if (i % 4 === 0) for (let j = 0; j < 5; j++) fillEll(g, x + Math.cos(j * 1.257) * 2.4, y + Math.sin(j * 1.257) * 2.4, 1.6, 1.6, 'rgba(222,232,214,0.6)'); else if (i % 4 === 1) { g.globalAlpha = 0.5; vLeaf(g, x, y, i, 9, '#5a6a44', 0); g.globalAlpha = 1; } } g.restore();
}
/** Ivy over a finished shelf, inside its own rectangle, while the background is built. Dull and dark next to a live vine. */
export function paintShelf(g, x, y, w, h, seed = 1) {
  g.save(); g.beginPath(); g.rect(x - 3, y - 3, w + 6, h + 6); g.clip(); const hz = w >= h, len = hz ? w : h, n = Math.floor(len / 26);
  for (let i = 0; i < n; i++) { if (rnd(i + x, seed) < 0.35) continue; const u = (i + 0.5) * 26, a = hz ? x + u : x + 2, b = hz ? y + 2 : y + u, d = 5 + rnd(i, seed + y) * 9; for (let j = 0; j < 4; j++) vLeaf(g, a + (hz ? (j - 1.5) * 6 : j * d * 0.3), b + (hz ? (j % 2) * d * 0.5 : (j - 1.5) * 6), 0.8 + j * 0.6, 9, j % 2 ? '#3d5a3a' : '#4a6a42', 1.6); } g.restore();
}

export const CHAPTERS = [{ id: 'glasshouse', name: 'The Glasshouse' }, { id: 'pollen', name: 'Pollen Season' }, { id: 'hedgemaze', name: 'The Hedge Maze' }, { id: 'nightgarden', name: 'The Night Garden' }, { id: 'perennial', name: 'The Perennial' }];
const STILL = { time: 0.4, motion: false }, GREEN = '#4f9a45', MOON = '#eaf6e0';
const figure = (g, draw, tell, e) => { const env = { ...STILL, look: e.look }; draw(g, { t: 1, k: 0.6, facing: 0, pips: false, ...e }, env); if (tell) tell(g, { t: 1, k: 0.6, facing: 0, pips: false, ...e }, env); };
function moonGlow(g, x, y, r, col, a = 1) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; }
function title(g, str, x, y, px, col, max) { g.font = `900 ${px}px Georgia, "Times New Roman", serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = px * 0.18; g.strokeStyle = '#10210f'; g.strokeText(str, x, y, max); g.fillStyle = col; g.fillText(str, x, y, max); }
/** A vine through a list of points, for the pictures. */
function bough(g, p, w, step = 2) { stroke(g, p, INK, w + 4); stroke(g, p, VINE.strand[3], w); stroke(g, p.map(([x, y]) => [x - w * 0.18, y - w * 0.2]), '#cdf08a', w * 0.24); for (let i = 1; i < p.length; i += step) vLeaf(g, p[i][0], p[i][1], i * 2.1, w * 1.1 + 5, i % 4 === 1 ? VINE.leaf : VINE.leaf2, 2.6); }
const wavy = (x0, y0, x1, y1, amp, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, l = Math.hypot(x1 - x0, y1 - y0) || 1, o = Math.sin(t * 9 + x0) * amp; return [mix(x0, x1, t) - (y1 - y0) / l * o, mix(y0, y1, t) + (x1 - x0) / l * o]; });
/** Glass wall with a gabled roof: iron bars over a night sky. */
function glass(g, w, y1, top = '#16384a', low = '#4f8a86') { const q = g.createLinearGradient(0, 0, 0, y1); q.addColorStop(0, top); q.addColorStop(1, low); g.fillStyle = q; g.fillRect(0, 0, w, y1); }
function bars(g, w, y1, peak = 44) { g.strokeStyle = '#16261f'; g.lineWidth = 3; for (let x = 0; x <= w; x += 30) { g.beginPath(); g.moveTo(x, y1); g.lineTo(x, peak); g.lineTo(w / 2 + (x - w / 2) * 0.35, 0); g.stroke(); } for (const y of [peak, (peak + y1) / 2]) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }
function tiles(g, w, y0, h, a = '#2f5c4e', b = '#274e43') { g.fillStyle = '#17332b'; g.fillRect(0, y0, w, h - y0); for (let r = 0, y = y0; y < h; r++) { const th = 6 + r * 4.4; for (let i = -7; i < 8; i++) { const k0 = 26 + r * 7, k1 = k0 + 7, o = r % 2 ? 0.5 : 0; g.fillStyle = (i + r) % 2 ? a : b; g.beginPath(); g.moveTo(w / 2 + (i + o) * k0 + 0.8, y + 0.8); g.lineTo(w / 2 + (i + 1 + o) * k0 - 0.8, y + 0.8); g.lineTo(w / 2 + (i + 1 + o) * k1 - 0.8, y + th - 0.8); g.lineTo(w / 2 + (i + o) * k1 + 0.8, y + th - 0.8); g.fill(); } y += th; } }
function bookcase(g, x, y, w, h, rows, seed) { const T = CONSERVATORY_THEME; g.fillStyle = INK; g.fillRect(x - 2, y - 2, w + 4, h + 4); g.fillStyle = T.shelf.body; g.fillRect(x, y, w, h); g.fillStyle = T.shelf.top; g.fillRect(x, y, w, 3); const rh = (h - 4) / rows; let n = seed; for (let r = 0; r < rows; r++) { const y0 = y + 4 + r * rh; g.fillStyle = T.shelf.inside; g.fillRect(x + 4, y0, w - 8, rh - 4); for (let bx = x + 5; bx < x + w - 9;) { n = (n * 73 + 41) % 997; const bw = 3 + (n % 4), bh = (rh - 6) * (0.68 + (n % 7) * 0.05); if (n % 9) { g.fillStyle = T.books[n % 12]; g.fillRect(bx, y0 + rh - 4 - bh, bw, bh); } bx += bw + 0.8; } } }
/** A small courier seen from the front, for the pictures only: the player's own colours. */
function tinyCourier(g, x, y, s, dir = 1) {
  g.save(); g.translate(x, y); g.scale(s * dir, s); shadow(g, 0, 13, 10, 3); for (const q of [-4, 4]) tEll(g, q, 11, 3.6, 2.6, '#7a4a22'); tEll(g, -8, 2, 5, 6, '#8a5a2b'); toon(g, (q) => q.roundRect(-7, -6, 14, 17, 5), '#2bb3a3', { cx: 0, cy: 2, rx: 7, ry: 9 });
  tEll(g, 0, -13, 8.6, 8.4, '#f1c27d'); for (const q of [-2, 4.4]) { eyeWhite(g, q, -12, 2.5); fillEll(g, q + 0.8, -11.6, 1.3, 1.5, INK); } toon(g, (q) => { q.moveTo(-9, -15); q.quadraticCurveTo(-8, -25, 1, -24); q.quadraticCurveTo(9, -23, 9, -15); q.closePath(); }, '#46d1be', { cx: 0, cy: -19, rx: 9, ry: 5 }); tEll(g, 7, -15, 6, 2, '#0d3d37'); g.restore();
}
function hedge(g, x, y, w, h, col = '#2f5a35') { for (const [o, c] of [[2.4, INK], [0, col], [-3, light(col, 0.1)]]) { g.fillStyle = c; g.beginPath(); g.rect(x - o, y - o, w + o * 2, h + o); for (let i = 0; i <= w; i += 8) { g.moveTo(x + i + 6 + o, y); g.arc(x + i, y, 6 + o, 0, TAU); } g.fill(); } for (let i = 0; i < w * h / 70; i++) vLeaf(g, x + rnd(i, x) * (w - 4), y + rnd(i, y + 2) * h, i, 5.5, i % 2 ? light(col, 0.2) : dark(col, 0.2), 0); }
const SCENES = [
  (g) => {   // The Glasshouse: moon through the roof, roots through the shelves
    glass(g, 240, 108); moonGlow(g, 172, 34, 60, 'rgba(234,246,224,0.7)'); fillEll(g, 172, 34, 15, 15, MOON); fillEll(g, 167, 30, 3, 2.4, '#cbdcc4'); fillEll(g, 177, 40, 2.4, 2, '#cbdcc4'); bars(g, 240, 108); tiles(g, 240, 106, 150); g.fillStyle = 'rgba(234,246,224,0.13)'; for (const x of [70, 118, 166]) { g.beginPath(); g.moveTo(x + 30, 106); g.lineTo(x + 62, 106); g.lineTo(x + 24, 150); g.lineTo(x - 18, 150); g.fill(); }
    bookcase(g, 4, 46, 62, 68, 3, 5); bookcase(g, 184, 54, 54, 60, 2, 23); bough(g, wavy(0, 30, 78, 118, 6), 7); bough(g, wavy(78, 118, 150, 143, 4), 5); bough(g, wavy(240, 40, 196, 120, 7), 8); bough(g, wavy(20, 0, 104, 12, 4), 5); figure(g, drawSnap, drawSnapTell, { x: 164, y: 112, r: 16, state: 'idle', facing: Math.PI, look: { x: 100, y: 120 } }); tinyCourier(g, 106, 116, 1.3);
  },
  (g) => {   // Pollen Season: gold air, and somebody about to sneeze
    glass(g, 240, 108, '#3f6a5a', '#c2b26c'); bars(g, 240, 108); tiles(g, 240, 106, 150, '#4d6a4a', '#425e42'); bookcase(g, 0, 58, 50, 56, 2, 11); bookcase(g, 196, 50, 46, 64, 3, 31); drawPollen(g, { x: 172, y: 100, r: 62, k: 0.2 }, STILL); drawPollen(g, { x: 62, y: 50, r: 40, k: 0.2 }, STILL);
    figure(g, drawPuff, drawPuffTell, { x: 60, y: 48, r: 17, state: 'idle', look: { x: 120, y: 110 } }); figure(g, drawPuff, null, { x: 178, y: 78, r: 23, state: 'warn', k: 0.9 }); figure(g, drawPuff, drawPuffTell, { x: 126, y: 32, r: 10, state: 'idle', look: { x: 120, y: 110 } }); tinyCourier(g, 104, 118, 1.35); at(g, 100, 78, -0.08, 0.9, 0.9, () => put(g, sneezeSpr())); bough(g, wavy(0, 146, 70, 134, 4), 6);
  },
  (g) => {   // The Hedge Maze: corridors of green, something round coming down one
    glass(g, 240, 80, '#122c3c', '#3c6f74'); moonGlow(g, 46, 24, 40, 'rgba(234,246,224,0.6)'); fillEll(g, 46, 24, 10, 10, MOON); tiles(g, 240, 74, 150, '#3a6150', '#315546'); hedge(g, 0, 56, 96, 26, '#2a5232'); hedge(g, 142, 56, 98, 26, '#2a5232'); hedge(g, 78, 48, 82, 22, '#24482d'); hedge(g, 0, 78, 58, 80, '#356540'); hedge(g, 186, 78, 60, 80, '#356540');
    for (const [x, w] of [[92, 18], [102, 30], [96, 22]]) stroke(g, [[x + 4, 70 + w * 0.7], [x - 18 + w * 0.3, 70 + w * 0.7]], MOON, 2); figure(g, drawHog, drawHogTell, { x: 118, y: 104, r: 26, state: 'roll', facing: 0.35, spin: 0.7 }); tinyCourier(g, 180, 126, 1.25, -1); figure(g, drawHog, drawHogTell, { x: 28, y: 64, r: 9, state: 'walk', facing: 0, look: { x: 200, y: 110 } });
  },
  (g) => {   // The Night Garden: loose pages in the moonlight, and one of them has eyes
    glass(g, 240, 100, '#0e1f38', '#28505e'); moonGlow(g, 120, 30, 74, 'rgba(234,246,224,0.62)'); fillEll(g, 120, 30, 19, 19, MOON); bars(g, 240, 100); tiles(g, 240, 96, 150, '#27473f', '#203c36'); bookcase(g, 2, 50, 46, 58, 2, 17); bookcase(g, 194, 44, 46, 64, 3, 41); bough(g, wavy(240, 20, 190, 110, 6), 7);
    for (const [x, y] of [[62, 104], [214, 122], [18, 124]]) for (let j = 0; j < 5; j++) fillEll(g, x + Math.cos(j * 1.257) * 4, y + Math.sin(j * 1.257) * 4, 3, 3, '#eef6ff'); figure(g, drawMantis, drawMantisTell, { x: 66, y: 122, r: 17, state: 'hidden', facing: 0 }); figure(g, drawMantis, drawMantisTell, { x: 158, y: 98, r: 23, state: 'idle', facing: Math.PI, look: { x: 104, y: 120 } }); tinyCourier(g, 110, 124, 1.2, -1);
  },
  (g) => {   // The Perennial: she fills the glass
    glass(g, 240, 112, '#1c2f44', '#6b8f78'); moonGlow(g, 120, 56, 100, 'rgba(255,236,214,0.55)'); bars(g, 240, 112, 30); tiles(g, 240, 108, 150); bookcase(g, 0, 60, 42, 54, 2, 7); bookcase(g, 200, 60, 42, 54, 2, 29); bough(g, wavy(0, 20, 48, 122, 7), 8); bough(g, wavy(240, 14, 194, 124, 7), 8); figure(g, drawPerennial, null, { x: 120, y: 62, r: 47, state: 'idle', life: 1, look: { x: 96, y: 150 } }); tinyCourier(g, 60, 128, 1.05); for (const [x, y, a] of [[186, 134, 0.4], [160, 142, 2], [28, 142, 1.2]]) at(g, x, y, a, 0.9, 0.9, () => put(g, loosePetal(1, false)));
  },
];
/** A picture drawn once at SS px per unit, then only one drawImage. */
function picture(key, w, h, draw) { return part(key, [0, 0, w, h], (g) => { g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw(g); }, SS); }
export function drawChapter(ctx, i, x, y, w, h) { const n = Math.max(0, Math.min(4, i | 0)); ctx.drawImage(picture(`cc|ch${n}`, 240, 150, SCENES[n]), x, y, w, h); }
export function drawCover(ctx, x, y, w, h) {
  ctx.drawImage(picture('cc|cover', 240, 336, (g) => {
    g.fillStyle = GREEN; g.fillRect(0, 0, 240, 336); g.fillStyle = dark(GREEN, 0.34); g.fillRect(0, 0, 18, 336); g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(18, 0, 2, 336); g.strokeStyle = '#e9f0b0'; g.lineWidth = 2; g.strokeRect(30, 12, 198, 312);
    g.save(); g.beginPath(); g.moveTo(48, 306); g.lineTo(48, 176); g.quadraticCurveTo(52, 106, 129, 96); g.quadraticCurveTo(206, 106, 210, 176); g.lineTo(210, 306); g.closePath(); g.strokeStyle = INK; g.lineWidth = 9; g.stroke(); g.clip();   // a glasshouse window
    glass(g, 240, 336, '#17364a', '#79a884'); moonGlow(g, 129, 180, 110, 'rgba(255,240,215,0.7)'); g.strokeStyle = '#16261f'; g.lineWidth = 3; for (const u of [88, 129, 170]) { g.beginPath(); g.moveTo(u, 310); g.lineTo(129 + (u - 129) * 0.7, 90); g.stroke(); } for (const v of [150, 220]) { g.beginPath(); g.moveTo(40, v); g.lineTo(218, v); g.stroke(); }
    figure(g, drawPerennial, null, { x: 129, y: 204, r: 56, state: 'idle', life: 1, look: { x: 129, y: 400 } }); g.restore();
    bough(g, wavy(24, 330, 40, 120, 7, 16), 8); bough(g, wavy(234, 330, 218, 150, 7, 14), 8); title(g, 'THE OVERGROWN', 129, 38, 17, '#eef5bd', 178); title(g, 'CONSERVATORY', 129, 66, 26, '#fff4e6', 174);
  }), x, y, w, h);
}
export function drawSpine(ctx, x, y, w, h) {
  ctx.drawImage(picture('cc|spine', 78, 216, (g) => {
    g.fillStyle = GREEN; g.fillRect(0, 0, 78, 216); g.fillStyle = light(GREEN, 0.18); g.fillRect(5, 0, 12, 216); g.fillStyle = dark(GREEN, 0.34); g.fillRect(60, 0, 18, 216); for (const y0 of [10, 148, 202]) { g.fillStyle = INK; g.fillRect(0, y0 - 1.5, 78, 9); g.fillStyle = '#dbe39a'; g.fillRect(0, y0, 78, 3); g.fillRect(0, y0 + 4.5, 78, 1.5); }
    g.save(); g.translate(39, 82); g.rotate(-Math.PI / 2); title(g, 'CONSERVATORY', 4, 1, 20, '#fff4e6', 112); g.restore(); g.save(); g.translate(39, 178); g.scale(0.4, 0.4); for (const i of [0, 1, 2]) put(g, ringSpr(1, i, false)); put(g, roseFace('calm', 1)); rosePupils(g, { x: 0, y: 0, facing: 1 }, STILL, { face: 'calm', tilt: 0, life: 1 }); g.restore(); g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(0, 0, 78, 216);
  }), x, y, w, h);
}
/** For registerArt('conservatory', CONSERVATORY_ART) in src/art/shelf.js. */
export const CONSERVATORY_ART = { cover: (g, w, h) => drawCover(g, 0, 0, w, h), pictures: Object.fromEntries(CHAPTERS.map((c, i) => [c.id, (g) => drawChapter(g, i, 0, 0, 120, 80)])) };
