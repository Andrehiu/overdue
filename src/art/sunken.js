// The Sunken Stacks (book 2) art: Old Inkmaw, the tide and its gauge, and the coin, eel and boat in the toon look.
//
// CONTRACT (everything the game needs to know)
// env = { time, motion, look | player }   time = game seconds · motion = false for reduced motion · look (or player) = { x, y } the pupils follow
// The art never moves a hitbox and never reads or changes game state. It only writes e._dir on Inkmaw (which way he is flipped).
//
// OLD INKMAW   drawInkmaw(ctx, e, env), then drawInkmawTell(ctx, e, env) AFTER renderLights() (eyes, rim, every warning)
//   e = { x, y, r, state, t, k, facing, phase, level, flash } plus the optional places below. Default r 46 (today's boss is 40); the art scales with r.
//       x, y = hitbox centre: the neck where it leaves the water, or the head itself in 'under', 'lunge' and 'stuck' · t = seconds in this state
//       k = 0..1 progress of a timed state · facing = angle in radians · phase = 1..3 · level = water level 0..3 (0 = no foam round him)
//   INKMAW_STATES        what the game does                                    size at r 46
//   | under              swims; x, y moves. e.path = [{x,y}...] head first     about 330 long (optional, default: a wavy tail behind facing)
//   | rise (k)           first half: red ring and bubbles only. He breaks the surface at k = SURFACE (0.5): hurt there. Then no red. Ring 72 x 43
//   | dive (k)           goes down at x, y
//   | up                 head out, looks at you                                head and neck 200 x 170, coils to about 330 behind
//   | warnLunge (k) lunge (k)   e.range = lane length (420), lane half width = r. In 'lunge' x, y is the head; e.base = {x,y} where the neck leaves the water
//   | warnSweep (k) sweep (k)   e.tail = {x,y} tail root, e.sweepR = reach (210), e.arc = half angle (1.1), centred on facing. Swings from -arc to +arc
//   | warnSpit (k) spit (k)     e.targets = [{x,y,r}...] where the ink will land (up to 5)
//   | hit                recoil (or just set flash)
//   | stuck              the water dropped: flat on the dry floor, 400 x 130, head at x, y. His weak moment
//   | defeated (k)       melts into a pool of ink and books (k default t / 2)
//   From src/fit/bosses.js, for warnings true to the px: e.grow, e.reach = the player's body, e.ends = how far past both ends, e.landing 0..1 over warnSpit and spit together. The player (env.look) is kept clear
//   phase: 1 = at ripple level, one coil · 2 = knee-high, two coils, ink steam · 3 = flood, three coils, red eyes, more steam. e.coils = [{x,y,s}...] overrides the places.
//   drawInkPool(ctx, p, env)  p = { x, y, r, t, k }  k = 0..1 age (fades from 0.8). Floor decal, before the enemies. drawInkPoolTell(ctx, p, env) after the lights
//   drawInkGlob(ctx, g, env)  g = { x0, y0, x, y, k }  ink in the air from his mouth to its target. After the lights
//
// THE TIDE   tide = makeTide({ w, h, cell, cols, rows, depth, solid })   once per room
//       depth[i] = the level at which that cell goes under (1, 2, 3; 0 = never) · solid[i] = 1 for a shelf cell. Row-major, like arena.solid
//       deep[i] = 1 (optional) for the room's own deep water: the tide's edge runs under it and nothing is drawn on it
//   s = { level, dir, k, noise }   level 0 dry, 1 ripple, 2 knee-high, 3 flood · dir 1 rising to level + 1, -1 falling to level - 1, 0 still · k = 0..1 progress · noise 0..1
//   | drawTide(ctx, tide, s, env)        floor decal: after the background, before pickups, enemies and pages, so the water never covers them
//   | drawWade(ctx, { x, y, r }, level, env)   straight after any figure standing on a wet cell: the water line round its feet (y = hitbox centre)
//   | drawTideTell(ctx, tide, s, env)    AFTER renderLights(): the edge line, and arrows that point out (rising) or back in (falling)
//   | drawTideGauge(ctx, x, y, s, env)   HUD, top left corner at x, y, 46 x 104: level, direction, and how hard noise pushes it up
//
// COIN, EEL, BOAT   drawCoin / drawEel / drawBoat(ctx, e, env), same e as today's drawEnemy() (t, vs, size, stun, elite, flash, shootT; eel: ph, phT, fired, upLen; boat: dropT, dropFlash).
//   They place themselves at e.x, e.y and wear the elite outline and crown; env.playing as today. The edition badge stays with the caller.
//   drawCoinTell / drawEelTell / drawBoatTell go AFTER renderLights(): eyes and warnings.
//
// COST (most per frame, body + tell; the drawImage limits are COST below, asserted in test/art-sunken.test.js)
//   | Inkmaw            33 drawImage + 18 strokes   67 sprites, 23 MB (+34 white flashes, made on the first hit)
//   | tide and gauge    27 drawImage                22 sprites and room sheets, 29 MB with all four levels; each level's sheets are built the first time it is shown
//   | coin / eel / boat  3 / 5 / 4 drawImage each   11 / 76 / 10 sprites with every elite, outline and flash

import { TAU, INK, LIGHT, SS, GOLD, spr, white, goldOf, redOf, cacheGet, cacheSet, toon, tEll, tBox, tPoly, fillEll, stroke, pupilSprite, lightBucket, bucketVec, dark, light, ringed } from '../toon.js';
import { EEL } from '../water-enemies.js';

export const INKMAW_STATES = ['up', 'under', 'rise', 'dive', 'warnLunge', 'lunge', 'warnSweep', 'sweep', 'warnSpit', 'spit', 'hit', 'stuck', 'defeated'];
/** The point in 'rise' where he breaks the surface: the warning ends and he is out. */
export const SURFACE = 0.5;
export const TIDE_LEVELS = ['dry', 'ripple', 'knee-high', 'flood'];

/** Body colours: all enemy hues, or paper-pale (asserted in the test, with the contrast on dry and flooded floor). */
export const COL = {
  inkmaw: { body: '#92c06c', deep: '#52703e', rim: '#f3f9e4', belly: '#f3e6d2', brow: '#fff6ea', mouth: '#24331a', tongue: '#ff7d8c', ink: '#3a4d2c', under: '#2a3b1e', wake: '#9fce7f' },
  books: { a: '#8f94ea', b: '#c9b48a', c: '#3f449c', d: '#a9aef2' },
  eel: { body: '#e0486c', belly: '#ffcdb8', fin: '#a3264a' },
  boat: { paper: '#ffe6dc', fold: '#f5a9a4', sail: '#e0344a' },
};
export const COIN = { face: '#ffd54a', rim: '#c08a1c' };   // gold by the owner's rule (GOLD_TYPES), like today
export const SIGN = { danger: '#ff4d5e', eye: '#fff0a8', ink: '#ff6f8e', open: '#ffffff' };
/** The rising water: pale and see-through, because you can walk in it (about half the floor shows at level 3). Teal and blue only: never an enemy hue. Each level lays the next, bluer tint over the last. */
export const WATER = { tint: ['#7fdcd8', '#17647e', '#18599a'], alpha: [0.18, 0.19, 0.24], line: '#d8fbff', foam: '#f2ffff', under: '#06303f', rise: '#e6ff9e', fall: '#8fe3ff' };
/** Most per frame at 844x390, for the planner's budget (asserted). */
export const COST = { inkmaw: 34, tide: 27, small: 5 };

// ---------------------------------------------------------------- small helpers
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);
const LV = { 1: [Math.cos(LIGHT), Math.sin(LIGHT)], '-1': [-Math.cos(LIGHT), Math.sin(LIGHT)] };   // the light as a flipped sprite sees it
const DENS = 2;   // big sprites: 2 px per unit is still more than a 3x iPhone shows at room scale (1.72)
/** A cached sprite cropped to a box instead of a square round the origin. */
function part(key, [x0, y0, x1, y1], draw, d = DENS) {
  let c = cacheGet(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = Math.ceil((x1 - x0) * d); c.height = Math.ceil((y1 - y0) * d);
    c.bx = x0; c.by = y0; c.bw = x1 - x0; c.bh = y1 - y0;
    const g = c.getContext('2d'); g.scale(d, d); g.translate(-x0, -y0); g.lineJoin = g.lineCap = 'round'; draw(g); cacheSet(key, c);
  }
  return c;
}
/** The same with a pale line and an ink line all round: Old Inkmaw, so that he stands clear of the water. */
const rimmed = (key, box, draw) => part(key, box, (g) => ringed(g, box, DENS, draw, [[4.6, INK], [2.8, COL.inkmaw.rim]]));
function whiteOf(c) {
  if (c._w) return c._w;
  const w = document.createElement('canvas'); w.width = c.width; w.height = c.height;
  const g = w.getContext('2d'); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, w.width, w.height);
  w.bx = c.bx; w.by = c.by; w.bw = c.bw; w.bh = c.bh;
  return (c._w = w);
}
const lay = (ctx, c, fl) => ctx.drawImage(fl ? whiteOf(c) : c, c.bx, c.by, c.bw, c.bh);
const at = (ctx, c, x, y, s = 1, sy = s) => ctx.drawImage(c, x + c.bx * s, y + c.by * sy, c.bw * s, c.bh * sy);
const put = (ctx, c, x = 0, y = 0, s = 1) => ctx.drawImage(c, x - c.half * s, y - c.half * s, c.half * 2 * s, c.half * 2 * s);
const stateOf = (e) => (INKMAW_STATES.includes(e.state) ? e.state : 'up');
function dirOf(e) { const c = Math.cos(e.facing || 0); if (!e._dir || Math.abs(c) > 0.2) e._dir = c < 0 ? -1 : 1; return e._dir; }
const eyesOn = (env) => env.look || env.player || null;
const lookAt = (env, x, y, a = 0) => { const p = eyesOn(env); return p ? Math.atan2(p.y - y, p.x - x) : a; };
const progress = (e, len) => clamp01(e.k ?? (e.t || 0) / len);
const surfaced = (e) => clamp01((progress(e, 0.8) - SURFACE) / (1 - SURFACE));   // 0 = still under, 1 = fully up

// ======================================================================
// Old Inkmaw: a giant old eel of ink and drowned books
// ======================================================================
const M = COL.inkmaw, BOOKS = Object.values(COL.books);
/** One drowned book standing on his back: cover, wet pages, two bands. (0,0) = where it grows out, up = -y. */
function plate(g, x, y, a, s, i) {
  const c = BOOKS[i % 4];
  g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s);
  tPoly(g, [[-9, 8], [-11, -23], [9, -27], [12, 8]], '#ffe9dc', undefined, 5);   // pages
  tPoly(g, [[-12, 9], [-14, -21], [3, -25], [5, 9]], c, undefined, 5);           // cover
  stroke(g, [[-12, -13], [3.6, -16]], '#ffe0b0', 2); stroke(g, [[-11, -1], [4.4, -3]], '#ffe0b0', 2);
  for (const u of [-18, -11, -4]) stroke(g, [[7.4, u - 3], [9.4, u - 3.4]], '#c98a86', 1.1);
  g.restore();
}
/** A length of body baked into a sprite: P(t) = centre line, R(t) = radius, books on side `up`, pale page belly on the other. */
function body(g, P, R, up, books, L, n = 90, skipBelly = false) {
  const pt = [];
  for (let i = 0; i <= n; i++) { const t = i / n, [x, y] = P(t), [u, v] = P(Math.min(1, t + 0.01)), [p, q] = P(Math.max(0, t - 0.01)), l = Math.hypot(u - p, v - q) || 1; pt.push([x, y, R(t), (v - q) / l * up, -(u - p) / l * up]); }
  books.forEach((t, i) => { const [x, y, r, nx, ny] = pt[Math.round(t * n)]; plate(g, x + nx * r * 0.72, y + ny * r * 0.72, Math.atan2(nx, -ny), r / 27, i); });
  const pass = (col, f, k = 0, l = L) => { g.fillStyle = col; for (const [x, y, r] of pt) { g.beginPath(); g.arc(x + l[0] * r * k, y + l[1] * r * k, Math.max(0.5, f(r)), 0, TAU); g.fill(); } };
  pass(INK, (r) => r + 3); pass(M.deep, (r) => r); pass(M.body, (r) => r * 0.86, 0.15);
  if (!skipBelly) {
    g.fillStyle = M.belly; for (const [x, y, r, nx, ny] of pt) { g.beginPath(); g.arc(x - nx * r * 0.52, y - ny * r * 0.52, r * 0.4, 0, TAU); g.fill(); }
    for (let i = 3; i < n; i += 5) { const [x, y, r, nx, ny] = pt[i]; stroke(g, [[x - nx * r * 0.18, y - ny * r * 0.18], [x - nx * r * 0.9, y - ny * r * 0.9]], '#d98a8c', 1.5); }   // page edges
  }
  pass(light(M.body, 0.42), (r) => r * 0.13, 0.56);
  for (let i = 6; i < n; i += 9) { const [x, y, r, nx, ny] = pt[i]; fillEll(g, x + nx * r * 0.22, y + ny * r * 0.22, r * 0.11, r * 0.11, M.deep); }   // ink spots
}
const bez = (a, b, c, d) => (t) => { const u = 1 - t; return [0, 1].map((i) => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]); };

/** The neck: (0,0) = where it leaves the water, NECK = where the head joins. */
const NECK = [2, -78];
/** Cut a sprite off at the water line: a flat bottom that curves like the foam ring in front of it. */
function atWater(g, xs, rx) { g.beginPath(); g.rect(-400, -400, 800, 400); for (const x of xs) { g.moveTo(x + rx, 0); g.ellipse(x, 0, rx, rx * 0.29, 0, 0, Math.PI); } g.clip(); }
const neck = (d) => rimmed(`im|neck|${d}`, [-88, -112, 62, 18], (g) => { atWater(g, [0], 48); body(g, bez([2, 14], [-34, -22], [-26, -58], NECK), (t) => mix(34, 27, t), 1, [0.3, 0.55, 0.8], LV[d]); });
const coil = () => rimmed('im|coil', [-104, -130, 104, 14], (g) => { atWater(g, [-44, 44], 36); body(g, bez([-44, 16], [-46, -92], [46, -92], [44, 16]), (t) => 24 + 5 * Math.sin(t * Math.PI), 1, [0.24, 0.41, 0.59, 0.76], LV[1]); });
/** A fan of torn pages at the tail tip, along +x from (0,0). */
function fan(g, s = 1) {
  g.save(); g.scale(s, s);
  for (const a of [-0.75, 0.75, -0.38, 0.38, 0]) { g.save(); g.rotate(a); tPoly(g, [[-2, -5], [34, -12], [44, -5], [39, 1], [45, 7], [34, 12], [-2, 5]], a ? '#ffd9cc' : '#fff1ea', undefined, 4.6); for (const y of [-4, 2]) stroke(g, [[10, y], [32, y * 1.4]], '#d98a8c', 1.3); g.restore(); }
  g.restore();
}
/** Tail out of the water, tip up. */
const tailUp = (d) => rimmed(`im|tail|${d}`, [-72, -166, 96, 14], (g) => {
  atWater(g, [0], 36);
  const P = bez([0, 14], [-36, -34], [-16, -78], [18, -96]); g.save(); g.translate(18, -96); g.rotate(-0.72); fan(g, 1.05); g.restore();
  body(g, P, (t) => mix(24, 8, t), 1, [0.34, 0.6], LV[d]);
});
/** Tail laid along +x for the sweep, 210 long. One per light angle, like every sprite that turns. */
const tailFlat = (b) => rimmed(`im|sweep|${b}`, [-26, -56, 226, 40], (g) => { g.save(); g.translate(166, 0); fan(g, 1.2); g.restore(); body(g, bez([0, 0], [60, 10], [120, -8], [172, 0]), (t) => mix(24, 9, t), 1, [0.24, 0.48, 0.72], bucketVec(b)); });

// the head: seen from the side and a little from the front, snout toward +x, (0,0) = where the neck joins
const EYES = [[82, -45, 12.5], [43, -39, 17]];   // far, near
//          jaw   near brow, far brow (tilt)   lid
const FACE = { calm: [0.06, 0.06, 0.12, 0.3], angry: [0.1, 0.42, 0.36, 0.26], roar: [0.62, 0.46, 0.42, 0.14], puff: [-0.02, 0.3, 0.3, 0.1], spit: [0.34, 0.4, 0.36, 0.2], hurt: [0.2, -0.3, -0.34, 1], daze: [0.5, -0.4, -0.3, 0] };
const nib = (g, x, y, a, s) => {   // a pen nib for a tooth
  g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); tPoly(g, [[-5, -3], [5, -3], [4.4, 6], [0, 17], [-4.4, 6]], '#fff6ea', undefined, 4); stroke(g, [[0, 5], [0, 13]], INK, 1.2); fillEll(g, 0, 4.4, 1.3, 1.3, INK); g.restore();
};
const rag = (g, x, y, a, len, w, L) => {   // a strip of torn page: beard and brows
  g.save(); g.translate(x, y); g.rotate(a); tPoly(g, [[-w, 0], [w, 0], [w * 0.9, len * 0.6], [w * 0.2, len], [-w * 0.3, len * 0.78], [-w * 0.8, len * 0.94]], M.brow, L, 4); stroke(g, [[0, len * 0.2], [0, len * 0.6]], '#d9a09c', 1.2); g.restore();
};
function eyeBall(g, x, y, r, lid, face) {
  fillEll(g, x, y, r + 2.4, r * 1.08 + 2.4, INK);
  if (face === 'hurt') { fillEll(g, x, y, r, r * 1.08, M.deep); stroke(g, [[x - r * 0.6, y - r * 0.5], [x + r * 0.5, y], [x - r * 0.6, y + r * 0.5]], SIGN.eye, 3); return; }
  fillEll(g, x, y, r, r * 1.08, SIGN.eye); fillEll(g, x + r * 0.12, y + r * 0.2, r * 0.8, r * 0.8, '#fffbe2');
  if (face === 'daze') { g.strokeStyle = INK; g.lineWidth = 2.4; g.beginPath(); for (let i = 0; i <= 24; i++) { const a = i * 0.56, q = r * 0.78 * i / 24; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.stroke(); return; }
  if (lid) { g.save(); g.beginPath(); g.ellipse(x, y, r, r * 1.08, 0, 0, TAU); g.clip(); g.fillStyle = M.deep; g.fillRect(x - r, y - r * 1.2, r * 2, r * 2.2 * lid); g.restore(); stroke(g, [[x - r, y - r * 1.2 + r * 2.2 * lid], [x + r, y - r * 1.2 + r * 2.2 * lid]], INK, 2.4); }
}
const eyes = (g, f) => { EYES.forEach(([x, y, r]) => eyeBall(g, x, y, r, FACE[f][3], f)); };
const brows = (g, f, L) => { const [, near, far] = FACE[f]; for (const [x, y, a, s] of [[84, -61, far, 0.74], [40, -62, near, 1]]) { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); tPoly(g, [[-25, 4], [-20, -7], [-8, -5], [2, -11], [12, -6], [24, -7], [21, 2], [26, 7], [8, 6], [-8, 9]], M.brow, L, 5); stroke(g, [[-12, 1], [13, -1]], '#d9a09c', 1.4); g.restore(); } };
const HEADBOX = [-62, -138, 158, 96];
const head = (f, d) => rimmed(`im|head|${f}|${d}`, HEADBOX, (g) => {
  const L = LV[d], jaw = FACE[f][0], puff = f === 'puff';
  [[-20, -48, -0.75, 1.05], [2, -66, -0.3, 1.2], [26, -72, 0.06, 1]].forEach(([x, y, a, s], i) => plate(g, x, y, a, s, i + 1));   // a crest of books
  g.save(); g.translate(22, 6); g.rotate(jaw);   // lower jaw, hinged at the cheek
  for (const [x, a, n] of [[34, 0.2, 26], [50, 0.02, 34], [66, -0.16, 27]]) rag(g, x, 22, a - jaw * 0.8, n, 7, L);   // beard of torn pages
  toon(g, (q) => { q.moveTo(-26, 4); q.quadraticCurveTo(20, 0, 84, 0); q.quadraticCurveTo(100, 6, 86, 18); q.quadraticCurveTo(46, 34, -2, 32); q.quadraticCurveTo(-30, 26, -26, 4); q.closePath(); }, M.body, { cx: 32, cy: 14, rx: 60, ry: 18 }, L, 6);
  fillEll(g, 34, 23, 40, 6.5, M.belly, -0.08);
  g.restore();
  if (jaw > 0.15) {   // inside of the mouth
    const c = Math.cos(jaw), s = Math.sin(jaw), J = (x, y) => [22 + x * c - y * s, 6 + x * s + y * c];
    g.fillStyle = M.mouth; g.beginPath(); g.moveTo(4, 8); g.lineTo(112, -4); const a = J(84, 4), b = J(40, 6); g.lineTo(a[0] - 4, a[1]); g.quadraticCurveTo(b[0], b[1], 12, 24); g.closePath(); g.fill();
    const t0 = J(6, 0), t1 = J(56, -4); g.strokeStyle = INK; g.lineWidth = 17; g.beginPath(); g.moveTo(...t0); g.quadraticCurveTo(t0[0] + 24, t0[1], ...t1); g.stroke(); g.strokeStyle = M.tongue; g.lineWidth = 11; g.stroke();
    for (const x of [30, 47, 64, 79]) { const [u, v] = J(x, 1); nib(g, u, v, Math.PI + jaw, 0.8); }
  }
  toon(g, (q) => {   // skull and snout
    q.moveTo(-22, 26); q.bezierCurveTo(-46, 4, -40, -50, -4, -62); q.bezierCurveTo(26, -74, 66, -70, 88, -52); q.bezierCurveTo(114, -44, 134, -24, 130, -8);
    q.bezierCurveTo(126, 6, 104, 6, 82, 7); q.bezierCurveTo(56, 8, 38, 6, 26, 16); q.bezierCurveTo(14, 32, -8, 36, -22, 26); q.closePath();
  }, M.body, { cx: 44, cy: -22, rx: 84, ry: 46 }, L, 6);
  for (const [x, y, r] of [[-14, -22, 5], [-4, -40, 3.4], [2, -8, 3.6], [-16, 2, 3], [104, -26, 3]]) fillEll(g, x, y, r, r, M.deep);
  for (let i = 0; i < 3; i++) { g.strokeStyle = M.deep; g.lineWidth = 3.4; g.beginPath(); g.arc(12 - i * 9, 8, 15, 0.7, 2); g.stroke(); }   // gills
  fillEll(g, 121, -19, 4, 2.8, INK, 0.5);
  if (puff) { tEll(g, 58, 24, 47, 33, light(M.body, 0.14), L, 0, 6); tEll(g, 66, 26, 28, 20, SIGN.ink, L, 0, 0.1); for (const [x, y, r] of [[56, 20, 6], [74, 32, 5], [70, 14, 3.4]]) fillEll(g, x, y, r, r, M.ink); }   // a throat full of ink
  stroke(g, jaw > 0.15 ? [[28, 14], [60, 8], [104, 4], [128, -4]] : [[26, 14], [54, 9], [84, 11], [108, 4], [128, -4]], INK, 4);
  for (const [x, y, a, s] of [[50, 8, 0.1, 0.9], [70, 7, 0, 1], [90, 6, -0.05, 1.15], [110, 2, -0.2, 0.95]]) if (!puff || x > 100) nib(g, x, y, a, s);
  for (const [a, b, c] of [[[118, 0], [138, 14], [130, 46]], [[104, 6], [116, 26], [104, 54]]]) for (const [col, w] of [[INK, 7.6], [SIGN.ink, 3.8]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(...a); g.quadraticCurveTo(...b, ...c); g.stroke(); }   // an old catfish's whiskers
  eyes(g, f); brows(g, f, L);
  if (jaw > 0.15 || puff) for (const [x, y, n] of [[94, 12, 12], [58, 14, 9]]) { stroke(g, [[x, y], [x, y + n]], INK, 5); stroke(g, [[x, y], [x, y + n]], M.ink, 3); fillEll(g, x, y + n + 1, 3.4, 4.4, M.ink); }   // ink drips
});
/** Eyes and brows only, for drawing again over the dark. */
const glow = (f, d) => part(`im|glow|${f}|${d}`, [8, -80, 116, -14], (g) => { eyes(g, f); brows(g, f, LV[d]); });

// ---------------------------------------------------------------- water round him, steam, stars, puddle
const collar = (front) => part(`im|foam|${front}`, [-62, -20, 62, 24], (g) => {   // the ring of foam where he leaves the water
  const a0 = front ? 0 : Math.PI, a1 = front ? Math.PI : TAU;
  if (front) { g.fillStyle = 'rgba(24,110,136,0.94)'; g.beginPath(); g.ellipse(0, 1, 47, 13, 0, 0, Math.PI); g.lineTo(-47, -6); g.quadraticCurveTo(0, 9, 47, -6); g.closePath(); g.fill(); }
  for (const [c, w, rx] of [[WATER.under, 7, 49], [WATER.foam, 3.6, 49], ['#63c6cc', 2, 57]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(0, 0, rx, rx * 0.29, 0, a0, a1); g.stroke(); }
  if (front) for (let i = 0; i < 9; i++) { const a = 0.2 + i * 0.34; fillEll(g, Math.cos(a) * 49, Math.sin(a) * 14, 4 + (i % 3), 3 + (i % 2), WATER.foam); }
});
const splash = () => part('im|splash', [-76, -62, 76, 20], (g) => {
  for (const [x, y, r] of [[-60, -18, 5], [-44, -40, 6], [-22, -52, 5], [4, -44, 4], [26, -54, 6], [48, -36, 5], [64, -14, 5], [-34, -20, 4], [36, -18, 4]]) { stroke(g, [[x * 0.78, y * 0.6], [x, y]], WATER.under, r * 2); stroke(g, [[x * 0.78, y * 0.6], [x, y]], WATER.line, r * 1.2); }
  for (const x of [-46, -16, 16, 46]) fillEll(g, x, 4, 18, 7, WATER.foam);
});
const steam = (d) => part(`im|steam|${d}`, [-46, -62, 40, 10], (g) => {   // ink that boils off his back when he is angry
  for (const [x, y, r] of [[-26, -14, 9], [-8, -28, 11], [10, -16, 8], [-22, -42, 6], [6, -50, 5]]) tEll(g, x, y, r, r * 1.1, M.ink, LV[d], 0, 5);
  for (const [x, y] of [[-29, -18], [-11, -33], [8, -20]]) fillEll(g, x, y, 2.6, 2, SIGN.ink);
});
const star = () => spr('im|star', 13, (g) => { const p = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 4.2 : 9.5, a = (i / 10) * TAU - Math.PI / 2; p.push([Math.cos(a) * r, Math.sin(a) * r]); } tPoly(g, p, '#fff0a8', undefined, 4); });
/** A wobbly blot, radius about 1 unit = 40. */
const blot = (col, rim) => part(`im|blot|${col}`, [-56, -46, 56, 46], (g) => {
  const path = (k) => { g.beginPath(); for (let i = 0; i <= 48; i++) { const a = (i / 48) * TAU, r = (40 + 4 * Math.sin(a * 5 + 1) + 3 * Math.sin(a * 3)) * k; g.lineTo(Math.cos(a) * r * 1.12, Math.sin(a) * r * 0.86); } g.closePath(); };
  path(1); g.strokeStyle = INK; g.lineWidth = 7; g.stroke(); g.strokeStyle = rim; g.lineWidth = 3.4; g.stroke(); g.fillStyle = col; g.fill(); path(0.72); g.fillStyle = dark(col, 0.4); g.fill();
  g.strokeStyle = rim; g.lineWidth = 2.6; g.beginPath(); g.ellipse(-12, -12, 15, 7, -0.3, 3.3, 5.3); g.stroke(); fillEll(g, 14, -14, 3.4, 2, '#ffc2cf');
  for (const [x, y, r] of [[47, 20, 4], [-46, -22, 3.4], [30, 38, 3]]) { fillEll(g, x, y, r + 1.6, r + 1.4, INK); fillEll(g, x, y, r, r * 0.9, rim); }
});
const blotRim = () => part('im|blotrim', [-56, -46, 56, 46], (g) => { g.beginPath(); for (let i = 0; i <= 48; i++) { const a = (i / 48) * TAU, r = 40 + 4 * Math.sin(a * 5 + 1) + 3 * Math.sin(a * 3); g.lineTo(Math.cos(a) * r * 1.12, Math.sin(a) * r * 0.86); } g.strokeStyle = SIGN.ink; g.lineWidth = 3.4; g.stroke(); });

// ---------------------------------------------------------------- poses
//              lean   tall   hx   hy   tilt  face
const IP = {
  up:        [0, 1, 0, 0, 0, 'calm'],
  rise:      [0, 1, 0, 0, -0.12, 'roar'],
  dive:      [0.16, 1, 4, 6, 0.36, 'angry'],
  warnLunge: [-0.46, 0.92, -4, 16, 0.12, 'roar'],
  warnSweep: [-0.1, 1.04, -4, 0, 0.16, 'angry'],
  sweep:     [0.16, 0.98, 4, 4, 0.1, 'angry'],
  warnSpit:  [-0.26, 1.06, 0, -2, -0.52, 'puff'],
  spit:      [0.3, 1, 6, 4, 0.14, 'spit'],
  hit:       [-0.36, 0.95, -4, 4, -0.34, 'hurt'],
};
function pose(e, env) {
  const s = stateOf(e), p = (IP[s] || IP.up).slice(), t = e.t || 0, ph = e.phase || 1; let sink = 0, shake = 0;
  if (ph === 3 && s === 'up') p[5] = 'angry';
  if (s === 'rise') sink = (1 - ease(surfaced(e))) * 200; else if (s === 'dive') sink = ease(progress(e, 0.6)) * 200;
  if (env.motion) {
    const w = Math.sin(env.time * 1.9);
    if (s === 'up') { p[0] += w * 0.05; p[1] += w * 0.015; p[4] += Math.sin(env.time * 1.9 - 0.8) * 0.05; }
    if (s.startsWith('warn')) shake = Math.sin(t * 44) * 2 * progress(e, 0.9);
    if (s === 'spit') p[0] += 0.12 * Math.exp(-t * 8);
    if (s === 'hit') { p[0] -= 0.14 * Math.exp(-t * 6); shake = Math.sin(t * 50) * 3 * Math.exp(-t * 6); }
  }
  return { s, lean: p[0], tall: p[1], hx: p[2], hy: p[3], tilt: p[4], face: p[5], sink, shake };
}
const BASE = 16;   // the water line sits this far under the hitbox centre
function coilsOf(e, d, s) {
  if (e.coils) return e.coils;
  return [[-128, 10, 1], [-236, 0, 0.82], [-52, -58, 0.8]].slice(0, Math.max(1, Math.min(3, e.phase || 1))).map(([x, y, k]) => ({ x: e.x + x * d * s, y: e.y + (y + BASE) * s, s: k }));
}
function tailOf(e, d, s) { return e.tail || { x: e.x - d * (150 + 92 * Math.min(2, e.phase || 1)) * s, y: e.y + 22 * s }; }
function headFrame(ctx, P) { ctx.translate(P.shake + NECK[0] + P.hx - NECK[1] * P.tall * Math.tan(P.lean), NECK[1] * P.tall + P.hy); ctx.rotate(P.tilt); }
function pupils(ctx, e, env, f, d, hx, hy, rot = 0) {
  if (f === 'hurt' || f === 'daze') return;
  const a = lookAt(env, hx, hy, e.facing || 0), hot = f !== 'calm' || e.phase === 3, x = Math.cos(a) * d, y = Math.sin(a), c = Math.cos(rot), s = Math.sin(rot), lx = x * c + y * s, ly = -x * s + y * c;
  for (const [ex, ey, r] of EYES) put(ctx, pupilSprite(r * 0.9, hot ? '#d8102e' : INK), ex + lx * r * 0.36, ey + r * 0.12 + ly * r * 0.34);
}
/** In a lunge the tip of his snout, not his neck, is what bites: the head falls back to where the rules have it as soon as there is room behind it. */
function lungeLag(e, s) { return Math.min(78, (e.base ? Math.hypot(e.x - e.base.x, e.y - e.base.y) : (e.range ?? 420) * progress(e, 0.35)) / s); }
/** Draw `fn` cut off at the water line y = 0: used only while he comes up or goes down. */
function cut(ctx, on, fn) { if (!on) return fn(); ctx.save(); ctx.beginPath(); ctx.rect(-260, -320, 520, 326); ctx.clip(); fn(); ctx.restore(); }

function trail(e, env, s) {
  if (e.path && e.path.length > 1) return e.path;
  const a = e.facing || 0, c = Math.cos(a), n = Math.sin(a), out = [], T = env.motion ? env.time * 3.4 : 0.6;
  for (let i = 0; i < 24; i++) { const w = Math.sin(T - i * 0.42) * Math.min(1, i / 5) * 20 * s, q = -i * 13.5 * s; out.push({ x: e.x + c * q - n * w, y: e.y + n * q + c * w }); }
  return out;
}
/** Strokes along a list of points, thick at the head and thin at the tail, in 5 steps. */
function taper(ctx, pts, r0, r1, grow, col) {
  const n = pts.length - 1, steps = 5; ctx.strokeStyle = col; ctx.lineCap = ctx.lineJoin = 'round';
  for (let k = steps - 1; k >= 0; k--) { const a = Math.floor(k / steps * n), b = Math.floor((k + 1) / steps * n); ctx.lineWidth = (mix(r0, r1, (k + 0.3) / steps) + grow) * 2; ctx.beginPath(); ctx.moveTo(pts[a].x, pts[a].y); for (let i = a + 1; i <= b; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke(); }
}
const lurkBook = () => part('im|lurk', [-10, -20, 12, 8], (g) => { g.fillStyle = '#4a4fae'; g.beginPath(); g.moveTo(-8, 6); g.lineTo(-7, -16); g.lineTo(7, -18); g.lineTo(9, 6); g.fill(); });
function drawUnder(ctx, e, env, s) {
  const p = trail(e, env, s), n = p.length - 1;
  ctx.save();
  taper(ctx, p, 27 * s, 7 * s, 3.4 * s, M.body); taper(ctx, p, 27 * s, 7 * s, 0, M.under);
  for (let i = 0; i < 6; i++) { const j = Math.floor(n * (0.14 + i * 0.13)), q = p[j], u = p[j + 1] || q; ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(Math.atan2(q.y - u.y, q.x - u.x)); ctx.scale(s * (1.5 - i * 0.14), s * (1.5 - i * 0.14)); lay(ctx, lurkBook()); ctx.restore(); }
  ctx.restore();
}
/** The two eyes and the bow wave of the shape under the water. */
function underTell(ctx, e, env, s) {
  const p = trail(e, env, s), a = p[1] ? Math.atan2(p[0].y - p[1].y, p[0].x - p[1].x) : 0;
  ctx.save(); ctx.globalAlpha = UNDER_LIFT; taper(ctx, p, 27 * s, 7 * s, 3.4 * s, M.wake); ctx.lineCap = ctx.lineJoin = 'round';
  ctx.globalAlpha = 0.7; ctx.strokeStyle = SIGN.ink; ctx.lineWidth = 3 * s; ctx.setLineDash([16 * s, 11 * s]); ctx.beginPath(); p.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.stroke(); ctx.setLineDash([]);
  ctx.globalAlpha = 1; ctx.translate(p[0].x, p[0].y); ctx.rotate(a); ctx.scale(s, s);
  const b = env.motion ? Math.sin(env.time * 4) * 2 : 0; ctx.lineCap = 'round';
  for (const [c, w] of [[WATER.under, 7], [WATER.line, 3]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(-26, -46 - b); ctx.quadraticCurveTo(34, -34, 42, 0); ctx.quadraticCurveTo(34, 34, -26, 46 + b); ctx.stroke(); }
  for (const y of [-11, 11]) { fillEll(ctx, 13, y, 8, 6, INK); fillEll(ctx, 13, y, 6, 4.4, e.phase === 3 ? '#ff5c66' : SIGN.eye); fillEll(ctx, 15, y, 2.2, 3.4, INK); }
  ctx.restore();
}
/** His whole length thrown along a line: from the water to the back of the head. */
function reach(ctx, x0, y0, x1, y1, s, fl) {
  const len = Math.hypot(x1 - x0, y1 - y0); if (len < 8) return;
  const a = Math.atan2(y1 - y0, x1 - x0), up = Math.cos(a) < 0 ? 1 : -1;
  ctx.save(); ctx.translate(x0, y0); ctx.rotate(a); ctx.lineCap = 'round';
  const n = Math.max(1, Math.floor(len / (54 * s)));
  for (let i = 0; i < n; i++) { ctx.save(); ctx.translate((i + 0.6) * len / n, up * 20 * s); if (up > 0) ctx.scale(1, -1); ctx.scale(s, s); lay(ctx, part(`im|plate|${i % 4}`, [-20, -36, 20, 16], (g) => plate(g, 0, 0, 0.16, 1, i)), fl); ctx.restore(); }
  const lx = Math.cos(LIGHT - a), ly = Math.sin(LIGHT - a), L = (c, w, o = 0) => { ctx.strokeStyle = fl ? '#fff' : c; ctx.lineWidth = w * s; ctx.beginPath(); ctx.moveTo(lx * o * s, ly * o * s); ctx.lineTo(len + lx * o * s, ly * o * s); ctx.stroke(); };
  for (const [c, w] of [[INK, 69], [fl ? '#fff' : M.rim, 65.6], [INK, 60]]) { ctx.strokeStyle = c; ctx.lineWidth = w * s; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, 0); ctx.stroke(); }
  L(M.deep, 54); L(M.body, 45, 4); ctx.save(); ctx.translate(0, -up * 15 * s); L(M.belly, 15); ctx.restore(); L(light(M.body, 0.42), 6, 15);
  ctx.restore();
}
const stuckBody = (d) => rimmed(`im|stuck|${d}`, [-352, -66, 44, 74], (g) => body(g, (t) => [mix(-6, -300, t), 20 * Math.sin(t * 7.4) * Math.min(1, t * 3) + 14], (t) => mix(29, 11, t), -1, [0.13, 0.27, 0.42, 0.57, 0.72, 0.86], LV[d], 150));
/** The lying body without the part behind his head, for drawing again over the dark. */
const stuckLift = (d) => part(`im|stucklift|${d}`, [-352, -66, 44, 74], (g) => { lay(g, stuckBody(d)); g.globalCompositeOperation = 'destination-out'; g.translate(-24, 14); g.rotate(0.05); lay(g, head('daze', d)); });
const wreck = () => part('im|wreck', [-150, -92, 150, 62], (g) => {   // defeated: what is left of him
  const heap = [[-84, 14, -0.5, 1.2], [-50, 4, 0.2, 1.5], [-14, -6, -0.24, 1.7], [30, 0, 0.5, 1.5], [70, 12, 1.1, 1.2], [6, 26, 1.4, 1.2], [-60, 30, -1.3, 1.1]];
  heap.forEach(([x, y, a, s], i) => plate(g, x, y, a, s, i));
  g.save(); g.translate(98, -2); g.rotate(0.1); tBox(g, -17, -21, 34, 40, 2, '#fff6ee', LV[1]); g.fillStyle = '#b02348'; g.font = 'italic 900 17px Georgia, serif'; g.textAlign = 'center'; g.fillText('Fin', 0, 3); stroke(g, [[-10, 10], [10, 10]], '#d98a8c', 1.6); g.restore();
});
function drawDown(ctx, e, env, s, d, fl) {   // defeated
  const k = progress(e, 2), m = env.motion, bob = m ? Math.sin(env.time * 2) * 2 : 0;
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(s, s);
  const w = mix(1.6, 3.6, ease(k)); at(ctx, blot(M.ink, SIGN.ink), 0, 26, w, w * 0.72);
  if (k < 0.75) { ctx.save(); ctx.translate(0, BASE + 12); ctx.beginPath(); ctx.rect(-260, -320, 520, 326); ctx.clip(); ctx.scale(d, 1); ctx.translate(0, 210 * ease(k / 0.75)); ctx.rotate(-0.2 - k * 0.4); lay(ctx, neck(d), fl); ctx.translate(NECK[0], NECK[1]); lay(ctx, head('hurt', d), fl); ctx.restore(); }
  const u = clamp01((k - 0.35) / 0.5); if (u > 0) { ctx.globalAlpha = u; at(ctx, wreck(), 0, 14 + (1 - u) * 30 + bob, 1); ctx.globalAlpha = 1; }
  ctx.restore();
}
export function drawInkmaw(ctx, e, env) {
  const s = (e.r || 46) / 46, d = dirOf(e), fl = !!e.flash, P = pose(e, env), t = e.t || 0, wet = (e.level ?? 2) > 0, m = env.motion;
  if (P.s === 'under') return drawUnder(ctx, e, env, s);
  if (P.s === 'defeated') return drawDown(ctx, e, env, s, d, fl);
  if (P.s === 'stuck') {
    const gasp = m ? Math.sin(t * 5) : 0;
    ctx.save(); ctx.translate(e.x, e.y); ctx.scale(s * d, s); ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(-140, 40, 200, 26, 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(-296, 26); ctx.rotate(Math.PI + 0.5 + (m ? Math.max(0, Math.sin(t * 6)) * 0.5 : 0.2)); lay(ctx, part('im|fan', [-6, -52, 56, 52], (g) => fan(g, 1.05)), fl); ctx.restore();
    ctx.save(); ctx.scale(1, 1 + gasp * 0.03); lay(ctx, stuckBody(d), fl); ctx.restore();
    ctx.translate(-24, 14); ctx.rotate(0.05 + gasp * 0.03); lay(ctx, head('daze', d), fl); ctx.restore(); return;
  }
  // coils and tail first: they are behind
  const out = P.s === 'rise' ? ease(surfaced(e)) : P.s === 'dive' ? 1 - ease(progress(e, 0.6)) : 1, sweeping = P.s === 'sweep' || P.s === 'warnSweep', foam = (x, y, k, front) => { if (wet) at(ctx, collar(front), x, y, k, k); };
  if (out > 0.02) coilsOf(e, d, s).forEach((c, i) => {
    const k = (c.s || 1) * s, y = m ? 1 + Math.sin(env.time * 1.9 - i * 1.3) * 0.045 : 1;
    foam(c.x, c.y, 1.36 * k, false); ctx.save(); ctx.translate(c.x, c.y); ctx.scale(k, k * y * out); lay(ctx, coil(), fl); ctx.restore(); foam(c.x - 44 * k, c.y + 5 * k, 0.72 * k, true); foam(c.x + 44 * k, c.y + 5 * k, 0.72 * k, true);
  });
  const T = tailOf(e, d, s);
  if (P.s === 'sweep') {
    const a = (e.facing || 0) + mix(-1, 1, ease(progress(e, 0.5))) * (e.arc ?? 1.1), k = s * (e.sweepR ?? 210) / (210 * s);
    ctx.save(); ctx.translate(T.x, T.y); ctx.rotate(a); ctx.scale(k, k); lay(ctx, tailFlat(lightBucket(a)), fl); ctx.restore(); foam(T.x, T.y + 4 * s, 0.7 * s, true);
  } else if (out > 0.02 && ((e.phase || 1) > 1 || sweeping || e.tail)) {
    const k = P.s === 'warnSweep' ? progress(e, 0.9) : 0;
    foam(T.x, T.y, 0.7 * s, false); ctx.save(); ctx.translate(T.x, T.y); ctx.scale(d * s * (1 + k * 0.3), s * out * (1 + k * 0.3)); ctx.rotate(-0.5 * k + (m ? (k ? Math.sin(t * 30) * 0.05 * k : Math.sin(env.time * 2.3) * 0.08) : 0)); lay(ctx, tailUp(d), fl); ctx.restore(); foam(T.x, T.y + 5 * s, 0.7 * s, true);
  }
  if (P.s === 'lunge') {
    const a = e.facing || 0, k = progress(e, 0.35), R = e.range ?? 420, b = e.base || { x: e.x - Math.cos(a) * R * k, y: e.y - Math.sin(a) * R * k };
    foam(b.x, b.y, s, false); { const q = (20 + lungeLag(e, s)) * s; reach(ctx, b.x, b.y, e.x - Math.cos(a) * q, e.y - Math.sin(a) * q, s, fl); } foam(b.x, b.y + 6 * s, s, true); if (wet && k < 0.6) at(ctx, splash(), b.x, b.y, s * (1 + k * 0.6));
    const f = k > 0.85 ? 'angry' : 'roar', rot = Math.atan2(Math.sin(a), Math.cos(a) * d);
    ctx.save(); ctx.translate(e.x, e.y); ctx.scale(s * d, s); ctx.rotate(rot); ctx.translate(-34 - lungeLag(e, s), 18); lay(ctx, head(f, d), fl); if (!fl) pupils(ctx, e, env, f, d, e.x, e.y, rot); ctx.restore(); return;
  }
  if (P.s === 'rise' && !surfaced(e)) return;   // only the warning shows until he breaks the surface
  foam(e.x, e.y + (BASE - 2) * s, s, false);
  ctx.save(); ctx.translate(e.x, e.y + BASE * s); ctx.scale(s * d, s);
  cut(ctx, P.sink > 0, () => {
    ctx.save(); ctx.translate(0, P.sink);
    if ((e.phase || 1) > 1 && P.s !== 'hit') { ctx.save(); headFrame(ctx, P); const q = m ? (env.time * 0.7) % 1 : 0.3; ctx.globalAlpha = m ? 1 - q : 0.85; at(ctx, steam(d), -14, -52 - q * 22, 0.8 + q * 0.5); if (e.phase === 3) { const u = m ? (q + 0.5) % 1 : 0.5; ctx.globalAlpha = m ? 1 - u : 0.85; at(ctx, steam(d), 24, -66 - u * 24, 0.9 + u * 0.5); } ctx.globalAlpha = 1; ctx.restore(); }
    ctx.save(); ctx.transform(1, 0, -Math.tan(P.lean), 1, P.shake, 0); ctx.scale(1, P.tall); lay(ctx, neck(d), fl); ctx.restore();
    headFrame(ctx, P); lay(ctx, head(P.face, d), fl); if (!fl) pupils(ctx, e, env, P.face, d, e.x + 50 * d * s, e.y - 100 * s, P.tilt); ctx.restore();
  });
  ctx.restore();
  foam(e.x, e.y + (BASE + 4) * s, s * (m ? 1 + Math.sin(env.time * 3) * 0.03 : 1), true);
  if (wet && (P.s === 'rise' || P.s === 'dive')) { const u = P.s === 'rise' ? surfaced(e) : progress(e, 0.8); if (u > 0 && u < 1) { ctx.globalAlpha = 1 - u * u; at(ctx, splash(), e.x, e.y + (BASE + 6) * s, s * (0.8 + u * 0.7)); ctx.globalAlpha = 1; } }
}

/** How strongly his head is drawn again over the dark. On a lit head this repeats the same pixels. */
export const DIM_LIFT = 0.45, UNDER_LIFT = 0.38;
/** Danger areas and his head over the dark leave a clear round window over the player. */
const CLEAR = 27;
function spare(ctx, env, fn) { const p = eyesOn(env); if (!p) { fn(); return; } ctx.save(); ctx.beginPath(); ctx.rect(p.x - 3000, p.y - 3000, 6000, 6000); ctx.moveTo(p.x + CLEAR, p.y); ctx.arc(p.x, p.y, CLEAR, 0, TAU); ctx.clip('evenodd'); fn(); ctx.restore(); }
/** The tail's fan: edges g px outside the half angle A, as far as R; near the root everything within g. */
function fanPath(ctx, R, A, g, a1 = A) {
  const b = A + Math.asin(Math.min(1, g / R)), c = a1 + Math.asin(Math.min(1, g / R)), Q = Math.PI / 2; ctx.moveTo(Math.cos(-A - Q) * g, Math.sin(-A - Q) * g); ctx.arc(0, 0, R, -b, c); ctx.lineTo(Math.cos(a1 + Q) * g, Math.sin(a1 + Q) * g); if (g) ctx.arc(0, 0, g, a1 + Q, TAU - A - Q); ctx.closePath();
}
function fillShape(ctx, path, k, inner) {   // a danger area: faint, with a stronger part that grows to full as the blow comes
  ctx.fillStyle = 'rgba(255,77,94,0.16)'; ctx.beginPath(); path(1); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = SIGN.danger; ctx.lineWidth = 3; ctx.stroke();
  if (inner !== false) { ctx.fillStyle = 'rgba(255,77,94,0.32)'; ctx.beginPath(); path(k); ctx.fill(); }
}
const chev = () => spr('im|chev', 24, (g) => { for (const [c, w] of [[INK, 12], [SIGN.danger, 6.6]]) stroke(g, [[-8, -14], [8, 0], [-8, 14]], c, w); });
const bang = () => spr('im|bang', 26, (g) => { for (const [c, w] of [[INK, 15], [SIGN.danger, 8.6]]) { stroke(g, [[0, -15], [0, 2]], c, w); stroke(g, [[0, 14], [0, 14.2]], c, w); } });
const roarArcs = () => spr('im|roar', 44, (g) => { for (const [c, w] of [[INK, 9], [SIGN.danger, 4.6]]) for (const r of [12, 24, 36]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(-10, 0, r, -0.6, 0.6); g.stroke(); } });
export function drawInkmawTell(ctx, e, env) {
  const s = (e.r || 46) / 46, d = dirOf(e), P = pose(e, env), m = env.motion;
  if (P.s === 'defeated') { const u = clamp01((progress(e, 2) - 0.35) / 0.5); if (u > 0) { ctx.save(); ctx.translate(e.x, e.y); ctx.scale(s, s); ctx.globalAlpha = DIM_LIFT * u; at(ctx, wreck(), 0, 14 + (1 - u) * 30 + (m ? Math.sin(env.time * 2) * 2 : 0)); ctx.restore(); ctx.globalAlpha = 1; } return; }
  if (P.s === 'under') return underTell(ctx, e, env, s);
  spare(ctx, env, () => overDark(ctx, e, env, s, d, P));
}
function overDark(ctx, e, env, s, d, P) {
  const t = e.t || 0, m = env.motion, a = e.facing || 0, g = e.grow || 0; ctx.save();
  const k = progress(e, 0.9);
  if (P.s === 'warnLunge' || P.s === 'lunge') {   // the lane he will cross, until he has
    const R = e.range ?? 420, w = 46 * s + g, x0 = -(e.ends || 0), B = P.s === 'lunge' && e.base ? e.base : e;
    ctx.save(); ctx.translate(B.x, B.y); ctx.rotate(a); fillShape(ctx, (q) => ctx.rect(x0, -w, (R - x0 * 2) * q, w * 2), P.s === 'lunge' ? 1 : k); if (P.s === 'warnLunge') { const n = Math.max(2, Math.floor(R / 90)); for (let i = 0; i < n; i++) { ctx.globalAlpha = m ? 0.45 + 0.55 * clamp01(Math.sin(t * 9 - i)) : 0.95; put(ctx, chev(), 100 * s + i * (R - 130 * s) / n, 0, 1.2 * s); } } ctx.globalAlpha = 1; ctx.restore();
  } else if (P.s === 'warnSweep' || P.s === 'sweep') {   // the fan the tail will cross
    const T = tailOf(e, d, s), R = e.sweepR ?? 210 * s, A = e.arc ?? 1.1, sw = P.s === 'sweep', q0 = sw ? progress(e, 0.5) : k;
    ctx.save(); ctx.translate(T.x, T.y); ctx.rotate(a);
    fillShape(ctx, (q) => fanPath(ctx, R + (e.ends || 0), A, g, -A + 2 * A * q), sw ? ease(q0) : k);
    if (!sw) for (const u of [-0.55, 0, 0.55]) { ctx.save(); ctx.rotate(u * A); ctx.translate(R * 0.72, 0); ctx.rotate(Math.PI / 2); put(ctx, chev(), 0, 0, 1.15 * s); ctx.restore(); }
    ctx.restore(); ctx.save(); ctx.translate(T.x, T.y);
    if (!sw) { ctx.scale(d * s * (1 + k * 0.3), s * (1 + k * 0.3)); ctx.rotate(-0.5 * k); ctx.globalAlpha = DIM_LIFT; lay(ctx, tailUp(d)); } ctx.restore();
  } else if (P.s === 'warnSpit' || P.s === 'spit') {   // where the ink will land
    for (const p of e.targets || []) { const r = p.r || 34; ctx.save(); ctx.translate(p.x, p.y); fillShape(ctx, (q) => ctx.arc(0, 0, (r + (e.reach || 0)) * q, 0, TAU), e.landing ?? k); if (P.s === 'warnSpit') put(ctx, drop(), 0, m ? -4 - 4 * Math.abs(Math.sin(t * 6)) : -4, r / 34); ctx.restore(); }
  } else if (P.s === 'rise' && !surfaced(e)) {   // ends as he surfaces: red on the floor always means 'about to hit here'
    const q = progress(e, 0.8) / SURFACE, R = 72 * s; ctx.save(); ctx.translate(e.x, e.y + BASE * s); fillShape(ctx, (u) => ctx.ellipse(0, 0, (R + (e.reach || 0)) * u, (R * 0.6 + (e.reach || 0)) * u, 0, 0, TAU), q);
    for (let i = 0; i < 5; i++) { const b = m ? (t * 1.7 + i * 0.37) % 1 : 0.35 + i * 0.12, x = Math.sin(i * 2.4) * R * 0.6; ctx.strokeStyle = WATER.line; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, 10 - b * 34, 4 + b * 7, 0, TAU); ctx.stroke(); } ctx.restore(); ctx.globalAlpha = 1;
  }
  if (e.flash || (P.s === 'rise' && !surfaced(e))) { ctx.restore(); return; }   // the hit flash stays white; nothing of him is out yet
  // the head again, over the dark: a lift, the eyes, one sign per state
  if (P.s === 'stuck') {
    ctx.translate(e.x, e.y); ctx.scale(s * d, s); ctx.globalAlpha = 0.34; lay(ctx, stuckLift(d)); ctx.save(); ctx.translate(-24, 14); ctx.rotate(0.05); ctx.globalAlpha = DIM_LIFT; lay(ctx, head('daze', d)); ctx.globalAlpha = 1; lay(ctx, glow('daze', d)); ctx.restore(); ctx.globalAlpha = 1;
    for (let i = 0; i < 3; i++) { const q = (m ? t * 2.2 : 0.5) + i * TAU / 3; put(ctx, star(), 34 + Math.cos(q) * 56, -112 + Math.sin(q) * 13, 1.25); }
    const u = m ? 0.5 + 0.5 * Math.sin(t * 7) : 1; ctx.globalAlpha = 0.55 + 0.45 * u; ctx.lineCap = 'round';   // corner marks: hit him now
    for (const [c, w] of [[INK, 9], [SIGN.open, 4.6]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); for (const [x, y, i, j] of [[-70 - u * 5, -82 - u * 5, 1, 1], [148 + u * 5, -82 - u * 5, -1, 1], [-70 - u * 5, 88 + u * 5, 1, -1], [148 + u * 5, 88 + u * 5, -1, -1]]) { ctx.moveTo(x, y + j * 24); ctx.lineTo(x, y); ctx.lineTo(x + i * 24, y); } ctx.stroke(); }
    ctx.restore(); ctx.globalAlpha = 1; return;
  }
  if (P.s === 'lunge') { const rot = Math.atan2(Math.sin(a), Math.cos(a) * d), f = progress(e, 0.35) > 0.85 ? 'angry' : 'roar'; ctx.translate(e.x, e.y); ctx.scale(s * d, s); ctx.rotate(rot); ctx.translate(-34 - lungeLag(e, s), 18); ctx.globalAlpha = DIM_LIFT; lay(ctx, head(f, d)); ctx.globalAlpha = 1; lay(ctx, glow(f, d)); pupils(ctx, e, env, f, d, e.x, e.y, rot); ctx.restore(); return; }
  ctx.translate(e.x, e.y + BASE * s); ctx.scale(s * d, s);
  cut(ctx, P.sink > 0, () => { ctx.save(); ctx.translate(0, P.sink); headFrame(ctx, P); ctx.globalAlpha = DIM_LIFT; lay(ctx, head(P.face, d)); ctx.globalAlpha = 1; lay(ctx, glow(P.face, d)); pupils(ctx, e, env, P.face, d, e.x + 50 * d * s, e.y - 100 * s, P.tilt); ctx.restore(); });
  if (P.s.startsWith('warn')) put(ctx, bang(), 30, -204, m ? 1.2 + 0.5 * Math.exp(-t * 9) : 1.2);
  if (P.s === 'warnLunge') { ctx.save(); headFrame(ctx, P); ctx.translate(156, -12); ctx.rotate(-0.12); put(ctx, roarArcs(), 0, 0, 0.9); ctx.restore(); }
  ctx.restore();
}
const drop = () => spr('im|drop', 17, (g) => toon(g, (q) => { q.moveTo(0, -13); q.bezierCurveTo(5, -4, 9, 0, 9, 5); q.arc(0, 5, 9, 0, Math.PI); q.bezierCurveTo(-9, 0, -5, -4, 0, -13); q.closePath(); }, SIGN.ink, { cx: 0, cy: 2, rx: 9, ry: 12 }, LV[1]));
export function drawInkPool(ctx, p, env) {
  const k = clamp01(p.k || 0), r = (p.r || 34) / 40, t = p.t ?? 9, s = r * (env.motion ? 1 + 0.35 * Math.exp(-t * 8) * Math.sin(t * 24) : 1);
  if (k >= 1) return; ctx.globalAlpha = k > 0.8 ? (1 - k) * 5 : 1; at(ctx, blot(M.ink, SIGN.ink), p.x, p.y, s * 0.92, s * 1.14);   // round, like the floor it slows
  if (env.motion) { const b = (env.time * 0.8 + p.x * 0.13) % 1; ctx.strokeStyle = SIGN.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x + Math.sin(p.x) * 14 * r, p.y + 8 * r, 1 + b * 6 * r, 0, TAU); ctx.stroke(); }
  ctx.globalAlpha = 1;
}
export function drawInkPoolTell(ctx, p) { const k = clamp01(p.k || 0); if (k >= 1) return; ctx.globalAlpha = 0.75 * (k > 0.8 ? (1 - k) * 5 : 1); at(ctx, blotRim(), p.x, p.y, (p.r || 34) / 40 * 0.92, (p.r || 34) / 40 * 1.14); ctx.globalAlpha = 1; }
export function drawInkGlob(ctx, g, env) {
  const k = clamp01(g.k), x = mix(g.x0, g.x, k), y = mix(g.y0, g.y, k) - Math.sin(k * Math.PI) * 80, a = Math.atan2(g.y - g.y0 - Math.cos(k * Math.PI) * 250, g.x - g.x0);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(mix(g.x0, g.x, k), mix(g.y0 + 60, g.y, k), 10, 4, 0, 0, TAU); ctx.fill();
  ctx.save(); ctx.translate(x, y); ctx.rotate(a - Math.PI / 2 + Math.PI); if (env.motion) ctx.scale(0.95, 1.15); put(ctx, drop(), 0, 0, 1.3); ctx.restore();
}

// ======================================================================
// The tide: three depths of water with a clear edge, foam at the shelves, rising and falling signs, and a gauge
// ======================================================================
const STEP = 6, PAD = 18;   // the edge is traced on a 6 px grid that reaches 18 px outside the room
/** Closed outlines of the area under water at `level`, rounded so the 30 px cells don't show. Shelves count as wet when a neighbour is, so the edge runs under them. */
function outlines(o, level) {
  const { w, h, cell, cols, rows, depth } = o, solid = o.deep ? o.solid.map((v, i) => v || o.deep[i]) : o.solid, gw = Math.ceil((w + PAD * 2) / STEP) + 1, gh = Math.ceil((h + PAD * 2) / STEP) + 1, wet = new Uint8Array(cols * rows);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const i = y * cols + x; if (!solid[i]) { wet[i] = depth[i] && depth[i] <= level ? 1 : 0; continue; }
    for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const a = x + u, b = y + v, j = b * cols + a; if (a >= 0 && b >= 0 && a < cols && b < rows && !solid[j] && depth[j] && depth[j] <= level) wet[i] = 1; }
  }
  let f = new Float32Array(gw * gh);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const cx = Math.max(0, Math.min(cols - 1, Math.floor((x * STEP - PAD) / cell))), cy = Math.max(0, Math.min(rows - 1, Math.floor((y * STEP - PAD) / cell))); f[y * gw + x] = wet[cy * cols + cx]; }
  for (let n = 0; n < 7; n++) { const q = new Float32Array(f.length); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let s = 0, c = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const a = x + u, b = y + v; if (a >= 0 && b >= 0 && a < gw && b < gh) { s += f[b * gw + a]; c++; } } q[y * gw + x] = s / c; } f = q; }
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const i = y * gw + x; f[i] = !x || !y || x === gw - 1 || y === gh - 1 ? 0 : f[i] + 0.1 * Math.sin(x * 0.55) * Math.sin(y * 0.5 + x * 0.2); }
  // the rounding may move the line, but never swallow a wet cell or flood a dry one: the middle of each floor cell tells the truth
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (solid[y * cols + x]) continue; const on = wet[y * cols + x], a = Math.round(((x + 0.5) * cell + PAD) / STEP), b = Math.round(((y + 0.5) * cell + PAD) / STEP); if (f[b * gw + a] > 0.5 === !!on) continue;
    for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const i = (b + v) * gw + a + u, q = 0.72 - Math.hypot(u, v) * 0.09; f[i] = on ? Math.max(f[i], q) : Math.min(f[i], 1 - q); }
  }
  // marching squares: one or two directed segments per square, water always on the left, then joined end to start
  const next = new Map(), key = (x, y) => Math.round(x * 64) * 131071 + Math.round(y * 64), H = 0.5;
  const seg = (a, b) => { const k = key(...a); (next.get(k) || next.set(k, []).get(k)).push([a, b]); };
  for (let y = 0; y < gh - 1; y++) for (let x = 0; x < gw - 1; x++) {
    const a = f[y * gw + x], b = f[y * gw + x + 1], c = f[(y + 1) * gw + x + 1], d = f[(y + 1) * gw + x], n = (a > H) | (b > H) << 1 | (c > H) << 2 | (d > H) << 3; if (!n || n === 15) continue;
    const T = () => [x + (H - a) / (b - a), y], R = () => [x + 1, y + (H - b) / (c - b)], B = () => [x + (H - d) / (c - d), y + 1], L = () => [x, y + (H - a) / (d - a)];
    switch (n) { case 1: seg(L(), T()); break; case 2: seg(T(), R()); break; case 3: seg(L(), R()); break; case 4: seg(R(), B()); break; case 5: seg(L(), T()); seg(R(), B()); break; case 6: seg(T(), B()); break; case 7: seg(L(), B()); break; case 8: seg(B(), L()); break; case 9: seg(B(), T()); break; case 10: seg(T(), R()); seg(B(), L()); break; case 11: seg(B(), R()); break; case 12: seg(R(), L()); break; case 13: seg(R(), T()); break; case 14: seg(T(), L()); break; }
  }
  const loops = [];
  for (const list of next.values()) while (list.length) {
    let [a, b] = list.pop(); const pts = [a]; let guard = 0;
    while (guard++ < 1e5) { pts.push(b); const l = next.get(key(...b)); if (!l || !l.length) break; b = l.pop()[1]; }
    if (pts.length > 8) loops.push(pts.map(([x, y]) => [x * STEP - PAD, y * STEP - PAD]));
  }
  return loops;
}
const trace = (g, loops) => { g.beginPath(); for (const p of loops) { p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); } };

export function makeTide(room) { return { ...room, loops: {}, layers: {}, marks: {}, baked: {}, scale: 0 }; }
const loopsOf = (tide, l) => (tide.loops[l] ||= outlines(tide, l));
/** The drawn edge of the water at a level, as closed loops (even-odd). */
export const waterEdge = loopsOf;
function sheet(tide, d, draw) { const c = document.createElement('canvas'); c.width = Math.ceil(tide.w * d); c.height = Math.ceil(tide.h * d); const g = c.getContext('2d'); g.scale(d, d); g.lineJoin = g.lineCap = 'round'; draw(g); return c; }
const wetAt = (t, x, y, l) => { if (x < 0 || y < 0 || x >= t.cols || y >= t.rows) return false; const i = y * t.cols + x; return !t.solid[i] && t.depth[i] > 0 && t.depth[i] <= l; };
/** A steady random number for (i, n): the same room always gets the same ripples. */
const rnd = (i, n = 0) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
/** Knock the shelves out of a water sheet. */
const dryShelves = (g, t) => { for (let y = 0; y < t.rows; y++) for (let x = 0; x < t.cols; x++) if (t.solid[y * t.cols + x] || t.deep?.[y * t.cols + x]) g.clearRect(x * t.cell, y * t.cell, t.cell, t.cell); };
const drawEdge = (g, loops) => { for (const [c, n, a] of [[WATER.under, 4.6, 0.45], [WATER.line, 2.2, 0.85]]) { trace(g, loops); g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = n; g.stroke(); } g.globalAlpha = 1; };
/** All the water at one level, once: tints by depth, its own ripple pattern, the edge, and foam where it meets a shelf. */
function layersOf(tide, l) {
  if (tide.layers[l]) return tide.layers[l];
  const { w, h, cell: C } = tide, all = loopsOf(tide, l), clipTo = (g, lp) => { trace(g, lp); g.clip('evenodd'); };
  const deepest = []; for (let i = 0; i < l; i++) deepest.push(loopsOf(tide, l - i));   // [0] everything wet, [1] what is one level deeper, ...
  const base = sheet(tide, 1, (g) => {
    deepest.forEach((lp, i) => { trace(g, lp); g.globalAlpha = WATER.alpha[i]; g.fillStyle = WATER.tint[i]; g.fill('evenodd'); if (i) { g.strokeStyle = WATER.tint[i]; for (const n of [10, 22]) { g.globalAlpha = 0.09; g.lineWidth = n; g.stroke(); } } });   // a deeper step has a soft rim
    g.save(); clipTo(g, all); g.globalAlpha = 1;
    g.strokeStyle = 'rgba(150,240,236,0.12)'; g.lineWidth = 16; trace(g, all); g.stroke();   // shallow and pale just inside its edge
    g.strokeStyle = 'rgba(140,226,228,0.5)'; g.lineWidth = 2; for (const p of all) { g.beginPath(); p.forEach(([x, y], i) => { const q = p[(i + 3) % p.length], n = Math.hypot(q[0] - x, q[1] - y) || 1, k = 13 + 3 * Math.sin(i * 0.5); g.lineTo(x - (q[1] - y) / n * -k, y + (q[0] - x) / n * k); }); g.closePath(); g.stroke(); }
    g.restore();
    drawEdge(g, all); dryShelves(g, tide);
    for (let y = 0; y < tide.rows; y++) for (let x = 0; x < tide.cols; x++) {   // foam at the shelves
      if (!tide.solid[y * tide.cols + x]) continue; const X = x * C, Y = y * C, R = [0, 2.4, 3.6, 5][l];
      const lapS = [0, 4, 9, 15][l];
      if (wetAt(tide, x, y + 1, l)) { g.globalAlpha = 0.62; g.fillStyle = WATER.tint[1]; g.fillRect(X, Y + C - lapS, C, lapS); g.globalAlpha = 1; }   // it climbs the front of the shelf
      const edge = (x0, y0, x1, y1, front) => { g.globalAlpha = front ? 0.9 : 0.6; for (let i = 0; i < 5; i++) { const v = rnd(X + i * 7, Y + x0 * 3), k = (i + 0.5) / 5, r = R * (front ? 0.7 + 0.6 * v : v < 0.5 ? 0 : 0.2 + 0.6 * v); if (!r) continue; fillEll(g, mix(x0, x1, k), mix(y0, y1, k), r * (y0 === y1 ? 1.25 : 0.9), r * (y0 === y1 ? 0.75 : 1.1), WATER.foam); } g.globalAlpha = 1; };
      if (wetAt(tide, x, y + 1, l)) edge(X, Y + C - lapS, X + C, Y + C - lapS, true);
      if (wetAt(tide, x, y - 1, l)) edge(X, Y - 1, X + C, Y - 1);
      if (wetAt(tide, x - 1, y, l)) edge(X - 1, Y, X - 1, Y + C);
      if (wetAt(tide, x + 1, y, l)) edge(X + C + 1, Y, X + C + 1, Y + C);
    }
  });
  const edge = sheet(tide, 1, (g) => { drawEdge(g, all); dryShelves(g, tide); });   // for over the dark: the line again
  const wave = (v) => sheet(tide, 0.5, (g) => {   // the moving light on the water, in two halves that take turns
    g.save(); clipTo(g, all); const n = Math.round(w * h / [1, 9000, 6200, 5200][l]);
    for (let i = 0; i < n; i++) {
      const x = rnd(i, v + 1) * w, y = rnd(i, v + 5) * h, q = 0.7 + rnd(i, v + 9) * 0.6; g.strokeStyle = i % 3 ? 'rgba(170,236,238,0.6)' : 'rgba(235,255,255,0.75)'; g.lineWidth = l === 3 ? 4 : 2.6; g.beginPath();
      if (l === 1) { g.ellipse(x, y, 15 * q, 5 * q, 0, 0, TAU); if (i % 2) g.ellipse(x, y, 25 * q, 9 * q, 0, 0.3, 2.6); }                                      // drops: rings
      else if (l === 2) { g.moveTo(x - 24 * q, y); g.quadraticCurveTo(x - 12 * q, y - 9, x, y); g.quadraticCurveTo(x + 12 * q, y + 9, x + 24 * q, y); }        // knee-high: small waves
      else { g.moveTo(x - 46 * q, y + 7); g.quadraticCurveTo(x - 18 * q, y - 15, x + 6 * q, y); g.quadraticCurveTo(x + 24 * q, y + 11, x + 48 * q, y - 3); }   // flood: long swells
      g.stroke();
    }
    g.restore(); dryShelves(g, tide);
  });
  return (tide.layers[l] = { base, edge, a: wave(0), b: wave(20) });
}
/** Where the rising / falling arrows sit: along the edge of `level`, up to 18, evenly spread, never on a shelf. (nx, ny) points at the dry side. */
function marksOf(tide, l) {
  if (tide.marks[l]) return tide.marks[l];
  const out = [];
  for (const p of loopsOf(tide, l)) for (let i = 9; i < p.length; i += 20) {
    const [x, y] = p[i], q = p[(i + 4) % p.length], r = p[(i - 4 + p.length) % p.length], n = Math.hypot(q[0] - r[0], q[1] - r[1]) || 1, nx = (q[1] - r[1]) / n, ny = -(q[0] - r[0]) / n;
    const cx = Math.floor(x / tide.cell), cy = Math.floor(y / tide.cell); if (x < 24 || y < 24 || x > tide.w - 24 || y > tide.h - 24 || tide.solid[cy * tide.cols + cx] || tide.deep?.[cy * tide.cols + cx]) continue;
    if (out.some((o) => Math.hypot(o.x - x, o.y - y) < 95)) continue; out.push({ x, y, a: Math.atan2(ny, nx) });
  }
  const skip = Math.max(1, out.length / 18);
  return (tide.marks[l] = out.filter((_, i) => Math.floor(i / skip) !== Math.floor((i - 1) / skip)).slice(0, 18));
}
const levelOf = (s) => Math.max(0, Math.min(3, Math.round(s.level || 0)));
const nextLevel = (s) => Math.max(0, Math.min(3, levelOf(s) + Math.sign(s.dir || 0)));

// ---- Speed: a see-through sheet scaled up every frame costs about five times one already at screen size, so what stands still is baked
// at the screen's own scale, cropped to what is wet, one sheet a frame. Until a sheet is ready (and on a canvas without a plain
// scale) the sheets are drawn the old way: the same picture.
const WET_MARGIN = 20;   // the edge line and the foam reach this far past the water's edge
/** What each baked sheet holds, as [layer, alpha] in drawing order. */
const bakeList = (kind) => ({
  floor: [['base', 1], ['a', 0.3], ['b', 0.3]],   // the water with both moving halves at their faintest
  still: [['base', 1], ['a', 0.7]],               // reduced motion: the whole floor
  a: [['a', 1]], b: [['b', 1]],
  dark: [['edge', EDGE_LIFT], ['a', GLINT]],       // over the lights, while the level holds
  edge: [['edge', 1]],
})[kind];   // a function: EDGE_LIFT and GLINT are declared further down
function boxOf(tide, l) {
  let x0 = tide.w, y0 = tide.h, x1 = 0, y1 = 0;
  for (const p of loopsOf(tide, l)) for (const [x, y] of p) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return [Math.max(0, x0 - WET_MARGIN), Math.max(0, y0 - WET_MARGIN), Math.min(tide.w, x1 + WET_MARGIN), Math.min(tide.h, y1 + WET_MARGIN)];
}
/** The canvas's scale and whole-pixel shift, or null where baking makes no sense (a test's stub, the 1 px canvas that warms the art). */
function plain(ctx) {
  const m = ctx.getTransform?.();
  return m && m.a > 0 && !m.b && !m.c && ctx.canvas?.width > 4 ? { s: m.a, x: Math.round(m.e), y: Math.round(m.f) } : null;
}
function baked(tide, l, kind, s, may) {
  if (tide.scale !== s) { freeBaked(tide); tide.scale = s; }
  const key = `${l}|${kind}`;
  if (tide.baked[key] || !may.left) return tide.baked[key];
  may.left--;
  const L = layersOf(tide, l), [a, b, c, d] = boxOf(tide, l), x = Math.floor(a * s), y = Math.floor(b * s);
  const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.ceil(c * s) - x); canvas.height = Math.max(1, Math.ceil(d * s) - y);
  const g = canvas.getContext('2d'); g.setTransform(s, 0, 0, s, -x, -y);
  for (const [name, al] of bakeList(kind)) { g.globalAlpha = al; g.drawImage(L[name], 0, 0, tide.w, tide.h); }
  return (tide.baked[key] = { canvas, x, y, l });
}
/** A baked sheet, copied pixel for pixel. */
function copy(ctx, at, q, alpha) {
  if (alpha <= 0.004) return;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = Math.min(1, alpha); ctx.drawImage(q.canvas, at.x + q.x, at.y + q.y); ctx.restore();
}
/** The same, but not over him: plain copies round his box, and the box itself by way of a small canvas he is rubbed out of. */
let patch = null;
function copyRound(ctx, at, q, alpha, box, f, env) {
  if (alpha <= 0.004) return;
  const w = q.canvas.width, h = q.canvas.height, lim = (v, m) => Math.max(0, Math.min(m, v)), x0 = lim(Math.floor(box[0] * at.s) - q.x, w), y0 = lim(Math.floor(box[1] * at.s) - q.y, h), x1 = lim(Math.ceil(box[2] * at.s) - q.x, w), y1 = lim(Math.ceil(box[3] * at.s) - q.y, h), bw = x1 - x0, bh = y1 - y0;
  const bit = (x, y, u, v) => { if (u > x && v > y) ctx.drawImage(q.canvas, x, y, u - x, v - y, at.x + q.x + x, at.y + q.y + y, u - x, v - y); };
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = Math.min(1, alpha); bit(0, 0, w, y0); bit(0, y1, w, h); bit(0, y0, x0, y1); bit(x1, y0, w, y1);
  if (bw > 0 && bh > 0) {
    patch ||= document.createElement('canvas'); if (patch.width < bw || patch.height < bh) { patch.width = Math.max(patch.width, bw); patch.height = Math.max(patch.height, bh); }
    const g = patch.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'copy'; g.drawImage(q.canvas, x0, y0, bw, bh, 0, 0, bw, bh);
    g.globalCompositeOperation = 'destination-out'; g.setTransform(at.s, 0, 0, at.s, -(q.x + x0), -(q.y + y0)); rubOut(g, f, env);
    ctx.drawImage(patch, 0, 0, bw, bh, at.x + q.x + x0, at.y + q.y + y0, bw, bh);
  }
  ctx.restore();
}
/** Give back the baked sheets (all, or those of levels not in `keep`). */
export function freeBaked(tide, keep = []) {
  for (const [key, q] of Object.entries(tide.baked || {})) if (!keep.includes(q.l)) { q.canvas.width = q.canvas.height = 0; delete tide.baked[key]; }
}
export function drawTide(ctx, tide, s, env) {
  const l = levelOf(s), to = nextLevel(s), k = to === l ? 0 : clamp01(s.k || 0), t = env.motion ? env.time : 0, at = plain(ctx), may = { left: env.motion ? 1 : Infinity };   // motion off: every sheet at once, or a later frame would differ from the first
  if (at) freeBaked(tide, [l, to]);
  const one = (n, al) => {
    if (!n) return; const w = Math.sin(t * [0, 2.6, 1.8, 1.2][n]), still = !env.motion;
    // both are asked for at once, so a level on its way is baked before it shows
    const floor = at && baked(tide, n, still ? 'still' : 'floor', at.s, may), waves = at && !still && ['a', 'b'].map((h) => baked(tide, n, h, at.s, may));
    if (al <= 0.01) return;
    if (floor && (still || (waves[0] && waves[1]))) {
      copy(ctx, at, floor, al);
      // one half is rising from its faintest: add just the difference (0.68 = the strokes' own alpha)
      if (!still) copy(ctx, at, waves[w > 0 ? 0 : 1], al * (0.55 * Math.abs(w)) / (1 - 0.3 * 0.68));
      return;
    }
    const L = layersOf(tide, n);
    ctx.globalAlpha = al; ctx.drawImage(L.base, 0, 0, tide.w, tide.h);
    ctx.globalAlpha = al * (env.motion ? 0.3 + 0.55 * Math.max(0, w) : 0.7); ctx.drawImage(L.a, 0, 0, tide.w, tide.h);
    if (env.motion) { ctx.globalAlpha = al * (0.3 + 0.55 * Math.max(0, -w)); ctx.drawImage(L.b, 0, 0, tide.w, tide.h); }
  };
  one(l, 1 - ease(k)); one(to === l ? 0 : to, ease(k)); ctx.globalAlpha = 1;
}
// The water's edge line is painted over the dark, so it would run over Old Inkmaw's face: he is rubbed out of it first. f = his figure.
const hidesEdge = (f, env) => { const P = pose(f, env); return !['under', 'defeated', 'stuck'].includes(P.s) && P.sink <= 60; };
/** The room box [x0, y0, x1, y1] all of him fits in. */
function inkmawBox(tide, f, d, s) {
  const xs = [f.x - 200 * s, f.x + 200 * s], ys = [f.y - 230 * s, f.y + 150 * s]; for (const c of coilsOf(f, d, s)) { xs.push(c.x - 90 * s, c.x + 90 * s); ys.push(c.y - 130 * s, c.y + 30 * s); } if (f.base) { xs.push(f.base.x - 50 * s, f.base.x + 50 * s); ys.push(f.base.y - 50 * s, f.base.y + 50 * s); }
  return [Math.max(0, Math.min(...xs)), Math.max(0, Math.min(...ys)), Math.min(tide.w, Math.max(...xs)), Math.min(tide.h, Math.max(...ys))];
}
function rubOut(ctx, f, env) {
  const P = pose(f, env);
  const s = (f.r || 46) / 46, d = dirOf(f);
  const hole = (path) => { ctx.beginPath(); ctx.save(); path(); ctx.restore(); ctx.fill(); };
  const skull = () => { ctx.moveTo(-46, -10); ctx.lineTo(-58, -66); ctx.quadraticCurveTo(-34, -112, 0, -112); ctx.lineTo(48, -112); ctx.quadraticCurveTo(66, -90, 104, -72); ctx.bezierCurveTo(142, -50, 146, 0, 140, 48); ctx.lineTo(108, 58); ctx.bezierCurveTo(70, 62, 40, 58, 0, 42); ctx.quadraticCurveTo(-42, 34, -46, -10); ctx.closePath(); };
  if (P.s === 'lunge') {
    const a = f.facing || 0, lag = lungeLag(f, s);
    hole(() => { ctx.translate(f.x, f.y); ctx.scale(s * d, s); ctx.rotate(Math.atan2(Math.sin(a), Math.cos(a) * d)); ctx.translate(-34 - lag, 18); skull(); });
    if (f.base) { const w = 33 * s, x = f.x - Math.cos(a) * lag * s, y = f.y - Math.sin(a) * lag * s, l = Math.hypot(x - f.base.x, y - f.base.y); hole(() => { ctx.translate(f.base.x, f.base.y); ctx.rotate(a); ctx.rect(0, -w, l, w * 2); }); }
    return;
  }
  hole(() => { ctx.translate(f.x, f.y + BASE * s + P.sink * s); ctx.scale(s * d, s); headFrame(ctx, P); skull(); });
  hole(() => { ctx.translate(f.x, f.y + BASE * s); ctx.scale(s * d, s); ctx.moveTo(-34, 12); ctx.quadraticCurveTo(-90, -46, -44, -92); ctx.lineTo(34, -72); ctx.quadraticCurveTo(12, -34, 52, 2); ctx.quadraticCurveTo(30, 18, -34, 12); ctx.closePath(); });
  for (const c of coilsOf(f, d, s)) hole(() => { const k = (c.s || 1) * s; ctx.translate(c.x, c.y); ctx.scale(k, k); ctx.moveTo(-78, 10); ctx.bezierCurveTo(-96, -146, 96, -146, 78, 10); ctx.lineTo(12, 10); ctx.bezierCurveTo(20, -52, -20, -52, -12, 10); ctx.closePath(); });
}
const arrow = (up) => spr(`td|arrow|${up}`, 19, (g) => {   // rising: a double arrow outward. Falling: one arrow back in, with a drop left behind
  const c = up ? WATER.rise : WATER.fall, sh = up ? [[[-8, -10], [1, 0], [-8, 10]], [[2, -10], [11, 0], [2, 10]]] : [[[4, -10], [-6, 0], [4, 10]]];
  for (const p of sh) stroke(g, p, WATER.under, 9); for (const p of sh) stroke(g, p, c, 4.6);
  if (!up) { fillEll(g, 11, 0, 4.6, 4.6, WATER.under); fillEll(g, 11, 0, 2.8, 2.8, c); }
});
/** How strongly the edge and the glints on the water are drawn over the dark. */
export const EDGE_LIFT = 0.65, GLINT = 0.14;
/** `boss` = Old Inkmaw's figure while he is up: the lines leave him out. */
export function drawTideTell(ctx, tide, s, env, boss = null) {
  const l = levelOf(s), dir = Math.sign(s.dir || 0), to = nextLevel(s), k = to === l ? 0 : clamp01(s.k || 0), m = env.motion, at = plain(ctx), may = { left: env.motion ? 1 : Infinity };   // motion off: every sheet at once, or a later frame would differ from the first
  const box = boss && hidesEdge(boss, env) ? inkmawBox(tide, boss, dirOf(boss), (boss.r || 46) / 46) : null;
  /** One sheet: the baked one if it is there, else its layer scaled as before. */
  const sheetAt = (n, kind, layer, alpha) => {
    const q = at && baked(tide, n, kind, at.s, may);
    if (q) return box ? copyRound(ctx, at, q, alpha, box, boss, env) : copy(ctx, at, q, alpha);
    ctx.globalAlpha = alpha; ctx.drawImage(layersOf(tide, n)[layer], 0, 0, tide.w, tide.h);
  };
  if (l) {
    const dark = to === l && at && baked(tide, l, 'dark', at.s, may);
    if (dark) { if (box) copyRound(ctx, at, dark, 1, box, boss, env); else copy(ctx, at, dark, 1); }
    else {
      sheetAt(l, 'edge', 'edge', EDGE_LIFT * (1 - k * 0.8));
      sheetAt(l, 'a', 'a', GLINT * (1 - (dir < 0 ? k : 0)));   // a faint glint: wet floor differs from dry floor away from the lamps
    }
  }
  if (to !== l) {
    if (to) sheetAt(to, 'edge', 'edge', 0.25 + 0.3 * k + (m && dir > 0 ? 0.15 * Math.sin(env.time * 6) : 0));   // the line it is heading for
    const c = arrow(dir > 0);
    for (const p of marksOf(tide, dir > 0 ? to : l)) { const q = m ? (env.time * 1.1 + p.x * 0.004) % 1 : 0.5, o = (dir > 0 ? mix(-34, -4, q) : mix(-6, -34, q)); ctx.save(); ctx.globalAlpha = m ? 0.35 + 0.65 * Math.sin(q * Math.PI) : 1; ctx.translate(p.x + Math.cos(p.a) * o, p.y + Math.sin(p.a) * o); ctx.rotate(p.a); put(ctx, c); ctx.restore(); }
  }
  ctx.globalAlpha = 1;
}
const wade = (l) => part(`td|wade|${l}`, [-32, -14, 32, 22], (g) => {   // r = 16: the water line round the feet, higher on the body as it gets deeper
  const rx = [0, 17, 20, 23][l], y = [0, 14, 11, 7][l], ry = rx * 0.32;
  if (l > 1) { g.beginPath(); g.ellipse(0, y, rx, ry, 0, 0, Math.PI); g.lineTo(-rx, y); g.fillStyle = l === 2 ? 'rgba(31,134,163,0.72)' : 'rgba(24,104,142,0.82)'; g.fill(); }
  for (const [c, w, k] of [[WATER.under, 4.6, 1], [WATER.line, 2.2, 1]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(0, y, rx * k, ry * k, 0, l === 1 ? 0 : -0.25, l === 1 ? TAU : Math.PI + 0.25); g.stroke(); }
  g.strokeStyle = 'rgba(170,236,238,0.7)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(0, y + 1, rx + 6, ry + 3, 0, 0.2, Math.PI - 0.2); g.stroke();
}, SS);
export function drawWade(ctx, o, level, env) {
  const l = levelOf({ level }); if (!l) return;
  at(ctx, wade(l), o.x, o.y, (o.r || 16) / 16 * (env.motion ? 1 + 0.05 * Math.sin(env.time * 5 + o.x) : 1));
}

// ---- the gauge: a glass tube on a book, three marks, an arrow, and sound waves that push from below
const tube = () => part('td|tube', [-4, -4, 50, 108], (g) => {
  tBox(g, 2, 88, 42, 14, 3, '#3f7f74'); stroke(g, [[7, 95], [39, 95]], '#cfe6df', 1.6);
  toon(g, (q) => q.roundRect(4, 3, 20, 86, 9), '#0a2a36', { cx: 14, cy: 46, rx: 1, ry: 1 }, undefined, 5); g.strokeStyle = '#bfeef0'; g.lineWidth = 2; g.beginPath(); g.roundRect(4, 3, 20, 86, 9); g.stroke();
}, SS);
const tubeGlass = () => part('td|glass', [-4, -4, 50, 108], (g) => { for (const [i, y] of [[1, 64], [2, 39], [3, 14]]) { stroke(g, [[17, y], [27, y]], INK, 5); stroke(g, [[17, y], [27, y]], '#f2ffff', 2.4); } stroke(g, [[8.5, 12], [8.5, 58]], 'rgba(255,255,255,0.6)', 2.4); }, SS);
const waveUp = (on) => spr(`td|noise|${on}`, 13, (g) => { for (const [c, w] of [[INK, 6.6], [on ? '#e6ff9e' : '#4b6a72', 3]]) stroke(g, [[-7, 4], [0, -4], [7, 4]], c, w); });
export function drawTideGauge(ctx, x, y, s, env) {
  const l = levelOf(s), dir = Math.sign(s.dir || 0), k = clamp01(s.k || 0), v = Math.max(0, Math.min(3, l + dir * k)), n = clamp01(s.noise || 0), m = env.motion, top = 89 - 25 * v, bob = m ? Math.sin(env.time * 3) : 0;
  ctx.save(); ctx.translate(x, y); lay(ctx, tube());
  if (v > 0.02) { ctx.fillStyle = '#2f9db4'; ctx.beginPath(); ctx.roundRect(6, top, 16, 87 - top, [0, 0, 7, 7]); ctx.fill(); ctx.fillStyle = WATER.foam; ctx.fillRect(6, top - 1.2 + bob * 0.6, 16, 2.6); }
  lay(ctx, tubeGlass());
  if (dir) { ctx.save(); ctx.translate(36, 24 + (m ? bob * 2 * dir : 0)); ctx.rotate(dir > 0 ? -Math.PI / 2 : Math.PI / 2); const c = arrow(true); if (dir > 0) put(ctx, c, 0, 0, 0.8); else { const f = spr('td|down', 19, (g) => { for (const [q, w] of [[WATER.under, 9], [WATER.fall, 4.6]]) stroke(g, [[-5, -9], [5, 0], [-5, 9]], q, w); }); put(ctx, f, 0, 0, 0.8); } ctx.restore(); }
  const lit = Math.ceil(n * 3 - 0.05); for (let i = 0; i < 3; i++) { const on = i < lit; put(ctx, waveUp(on), 36, 80 - i * 11 - (on && m ? ((env.time * 2.2) % 1) * 3 : 0), 0.8 + (on ? 0.15 * n : 0)); }   // noise: chevrons that push up, more of them the louder you are
  ctx.restore();
}

// ======================================================================
// Coin, eel, boat: today's three, in the toon look, at today's size
// ======================================================================
function crown(ctx, e, up) { const c = spr('sk|crown', 9, (g) => { g.beginPath(); [[-7, 5], [-7, -2], [-3.5, 1.5], [0, -4], [3.5, 1.5], [7, -2], [7, 5]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = GOLD; g.strokeStyle = INK; g.lineWidth = 1.5; g.fill(); g.stroke(); }); put(ctx, c, e.x, e.y - (up + 7) * (e.vs || 1) * (e.size || 1)); }
/** The figure with its elite outline (gold, or a shaking red one just before an elite shoots) and its hit flash. */
function dressed(ctx, c, e, env) {
  if (e.elite) { const warn = e.shootT !== undefined && e.shootT < 0.4 && env.playing !== false, o = warn ? redOf(c) : goldOf(c); ctx.globalAlpha = warn ? 0.95 : 0.9; put(ctx, o, 0, 0, warn && env.motion ? 1 + Math.sin((e.t || 0) * 40) * (1.5 / o.half) : 1); ctx.globalAlpha = 1; }
  put(ctx, e.flash > 0 ? white(c) : c);
}
function stand(ctx, e, env) { const k = (e.vs || 1) * (e.size || 1); ctx.translate(e.x, e.y); ctx.scale(k, k); if (e.stun > 0) ctx.rotate(env.motion ? Math.sin((e.t || 0) * 20) * 0.15 : 0.12); }
const bigK = (e) => (e.elite ? 1.25 : 1);
/** A small eye that still reads at 1 px: ink ring, white, pupil. */
function dotEye(g, x, y, r, col = INK, white0 = '#fff', px = 0.2) { fillEll(g, x, y, r + 1, r + 1.1, INK); fillEll(g, x, y, r, r * 1.1, white0); fillEll(g, x + r * px, y + r * 0.15, r * 0.52, r * 0.6, col); }

const coinSpr = (k, elite, side) => spr(`sk|coin|${k}|${side}`, 11 * k, (g) => {
  g.scale(k, k); toon(g, (q) => { for (let i = 0; i <= 32; i++) { const a = i / 32 * TAU, r = i % 2 ? 7.1 : 6.6; q.lineTo(Math.cos(a) * r, Math.sin(a) * r); } q.closePath(); }, COIN.face, { cx: 0, cy: 0, rx: 7, ry: 7 }, undefined, 3.2);   // milled edge
  g.strokeStyle = COIN.rim; g.lineWidth = 1.1; g.beginPath(); g.arc(0, 0, 5.7, 0, TAU); g.stroke();
  if (side) { stroke(g, [[-1.2, -2], [0.6, -3.2], [0.6, 3]], '#7a5208', 1.6); return; }
  for (const x of [-2.3, 2.3]) { fillEll(g, x, -0.4, 1.5, 1.7, '#fffbe2'); fillEll(g, x, 0, 0.9, 1.1, elite ? '#ff3b4e' : INK); }
  stroke(g, [[-4.4, -3.2], [-1, -1.7]], INK, 1.5); stroke(g, [[4.4, -3.2], [1, -1.7]], INK, 1.5); stroke(g, [[-2, 3.7], [0, 2.8], [2, 3.7]], INK, 1.3);   // grumpy
});
const coinTurn = (e, env) => (env.motion ? Math.cos((e.t || 0) * 8) : 1);
export function drawCoin(ctx, e, env) {
  const c = coinTurn(e, env), k = bigK(e);
  ctx.save(); stand(ctx, e, env); if (env.motion) ctx.rotate(Math.sin((e.t || 0) * 5) * 0.14); ctx.scale(0.3 + 0.7 * Math.abs(c), 1); dressed(ctx, coinSpr(k, !!e.elite, c < 0 ? 1 : 0), e, env); ctx.restore();
  if (e.elite) crown(ctx, e, 8 * k);
}
export function drawCoinTell(ctx, e, env) {   // a glint that stays visible in the dark
  if (e.flash > 0) return; const c = Math.abs(coinTurn(e, env)), k = bigK(e);
  ctx.save(); stand(ctx, e, env); ctx.globalAlpha = 0.8; ctx.scale(0.3 + 0.7 * c, 1); ctx.strokeStyle = GOLD; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, 6.6 * k, 2.6, 5.2); ctx.stroke(); ctx.restore();
}

const EELC = COL.eel, EHEAD = [12, 0.4];
/** Up: an S of body, spiny fin, big head. Faces +x; b = light angle. mouth 0 = cheeks full of ink (about to spit), 1 = open. */
const eelSpr = (k, elite, mouth, b) => spr(`sk|eel|${k}|${mouth}|${b}`, 27 * k, (g) => {
  g.scale(k, k); const L = bucketVec(b), pts = []; for (let i = 0; i < 9; i++) pts.push([-17 + i * 3.2, Math.sin(i * 0.95) * 3, 2.4 + i * 0.42]);
  tPoly(g, [[-16, 0], [-24, -5], [-21, 0.5], [-24, 5]], EELC.fin, L, 3);
  for (let i = 1; i < 8; i += 1.75) { const [x, y, r] = pts[Math.round(i)]; tPoly(g, [[x - 2.6, y - r * 0.5], [x - 1.4, y - r - 5], [x + 3, y - r * 0.5]], EELC.fin, L, 2.6); }
  const pass = (c, f, o = 0) => { for (const [x, y, r] of pts) fillEll(g, x + L[0] * r * o, y + L[1] * r * o, f(r), f(r), c); };
  pass(INK, (r) => r + 1.7); pass(dark(EELC.body), (r) => r); pass(EELC.body, (r) => r * 0.84, 0.17); for (const [x, y, r] of pts) fillEll(g, x, y + r * 0.55, r * 0.72, r * 0.36, EELC.belly);
  const [x, y] = EHEAD;
  if (mouth) { toon(g, (q) => { q.moveTo(x, y + 1); q.lineTo(x + 11, y + 1.5); q.quadraticCurveTo(x + 9, y + 9, x - 1, y + 7); q.closePath(); }, EELC.body, { cx: x + 5, cy: y + 4, rx: 6, ry: 4 }, L, 3); fillEll(g, x + 6, y + 2.4, 4.6, 2.8, '#4a0a20'); }
  tEll(g, x + 2, y - (mouth ? 2 : 0), mouth ? 8.6 : 7.8, mouth ? 5.6 : 6.8, EELC.body, L, mouth ? -0.18 : 0, 3.4);
  if (!mouth) { fillEll(g, x + 5, y + 3.6, 4.2, 2.6, EELC.belly); fillEll(g, x + 6, y + 3.4, 2, 1.4, COL.inkmaw.ink); } else for (const u of [5, 8]) tPoly(g, [[x + u - 1.2, y + 1], [x + u + 1.2, y + 0.8], [x + u, y + 4]], '#fff6ea', L, 1.6);
  dotEye(g, x + 5.6, y - 5, 2.2, elite ? '#ff3b4e' : INK, SIGN.eye, 0.35); dotEye(g, x + 0.6, y - 4.4, 2.8, elite ? '#ff3b4e' : INK, SIGN.eye, 0.35);
  stroke(g, [[x - 2.6, y - 8.4], [x + 3, y - 6.8]], INK, 1.7);
});
const eelFin = (k) => spr(`sk|eelfin|${k}`, 17 * k, (g) => { g.scale(k, k); tPoly(g, [[-7, 5], [-5, -5], [-1, -3], [2, -13], [4, -4], [8, -6], [8, 5]], EELC.fin, undefined, 3.2); stroke(g, [[-2, 2], [1.6, -8]], EELC.body, 1.6); });
const eelLurk = () => spr('sk|eellurk', 24, (g) => { g.fillStyle = '#4a1230'; for (let i = 0; i < 8; i++) { const r = 2.4 + i * 0.6; g.beginPath(); g.ellipse(-15 + i * 3.7, 3 + Math.sin(i * 0.95) * 2.4, r, r * 0.8, 0, 0, TAU); g.fill(); } g.strokeStyle = 'rgba(224,72,108,0.6)'; g.lineWidth = 1.4; g.beginPath(); for (let i = 0; i < 8; i++) g.lineTo(-16 + i * 3.7, 1.4 - i * 0.55 + Math.sin(i * 0.95) * 2.4); g.stroke(); });
export const EEL_PH = ['under', 'rise', 'up', 'dive'];
const eelPart = (e) => { const ph = EEL_PH.includes(e.ph) ? e.ph : 'under', left = e.phT || 0; return [ph, clamp01(ph === 'rise' ? 1 - left / EEL.rise : ph === 'dive' ? 1 - left / EEL.dive : 0)]; };
function ringsE(ctx, r, a, c, w = 1.8) { ctx.globalAlpha = a; ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(0, 4, r, r * 0.45, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
/** Turn to `a`, mirrored when facing left so his eyes stay on top. Returns the light angle as the turned sprite sees it. */
function turnTo(ctx, a) { ctx.rotate(a); const f = Math.cos(a) < 0; if (f) ctx.scale(1, -1); const b = lightBucket(a); return f ? (8 - b) % 8 : b; }
export function drawEel(ctx, e, env) {
  const [ph, q] = eelPart(e), k = bigK(e), t = env.motion ? e.t || 0 : 0, a = lookAt(env, e.x, e.y);
  ctx.save(); stand(ctx, e, env);
  if (ph === 'under') { ringsE(ctx, 15 + 3 * Math.sin(t * 3), 0.3, WATER.line, 1.4); if (Math.cos(a) < 0) ctx.scale(-1, 1); put(ctx, eelLurk(), 0, 0, k); }
  else if (ph === 'rise') { ringsE(ctx, 12 + 18 * q, 0.8 - 0.3 * q, SIGN.danger, 2.4); ringsE(ctx, 7 + 12 * q, 0.7, WATER.line); ctx.translate(0, 4 - 4 * q); ctx.scale(0.5 + 0.5 * q, 0.4 + 0.6 * q); put(ctx, e.flash > 0 ? white(eelFin(k)) : eelFin(k)); }
  else {
    if (ph === 'up') ringsE(ctx, 25 + 2 * Math.sin(t * 6), 0.5, WATER.line);
    ctx.translate(0, ph === 'dive' ? 6 * q : 0); const b = turnTo(ctx, a + (ph === 'up' ? Math.sin(t * 9) * 0.06 : 0)), z = ph === 'dive' ? 1 - q * 0.85 : 1; ctx.scale(z, z);
    dressed(ctx, eelSpr(k, !!e.elite, e.fired && ph === 'up' ? 1 : 0, b), e, env);
  }
  ctx.restore(); if (e.elite && ph === 'up') crown(ctx, e, 16 * k);
}
export function drawEelTell(ctx, e, env) {
  const [ph, q] = eelPart(e), k = bigK(e), a = lookAt(env, e.x, e.y); if (ph === 'dive' || e.flash > 0) return;
  ctx.save(); stand(ctx, e, env); const iris = e.elite ? '#ff3b4e' : INK;
  if (ph === 'rise') { ringsE(ctx, 12 + 18 * q, 0.95, SIGN.danger, 2.6); ctx.translate(0, 4 - 4 * q); ctx.scale(0.5 + 0.5 * q, 0.4 + 0.6 * q); ctx.globalAlpha = 0.6; put(ctx, eelFin(k)); }
  else if (ph === 'under') { ctx.globalAlpha = 0.75; if (Math.cos(a) < 0) ctx.scale(-1, 1); for (const y of [0.4, 5]) { fillEll(ctx, 13 * k, y, 2.4, 1.8, INK); fillEll(ctx, 13 * k, y, 1.6, 1.2, SIGN.eye); } }
  else { const t = env.motion ? e.t || 0 : 0, b = turnTo(ctx, a + Math.sin(t * 9) * 0.06); ctx.globalAlpha = 0.5; put(ctx, eelSpr(k, !!e.elite, e.fired ? 1 : 0, b)); ctx.globalAlpha = 1; put(ctx, spr(`sk|eeleye|${k}`, 27 * k, (g) => { g.scale(k, k); dotEye(g, EHEAD[0] + 5.6, EHEAD[1] - 5, 2.2, iris, SIGN.eye, 0.35); dotEye(g, EHEAD[0] + 0.6, EHEAD[1] - 4.4, 2.8, iris, SIGN.eye, 0.35); })); }
  ctx.restore(); ctx.globalAlpha = 1;
}

const BO = COL.boat;
/** Folded newspaper boat, red sail, a tiny notice for a captain. full = the sail snaps out and he points: something is about to drop. */
const boatSpr = (k, elite, full) => spr(`sk|boat|${k}|${full}`, 23 * k, (g) => {
  g.scale(k, k);
  stroke(g, [[-1, 0], [-1, -15]], INK, 3.6); stroke(g, [[-1, 0], [-1, -15]], '#a8583c', 1.6);
  toon(g, (q) => { q.moveTo(0.4, -14.4); if (full) q.quadraticCurveTo(15, -11, 12, -2.4); else q.lineTo(8, -4); q.lineTo(0.4, -2.4); q.closePath(); }, BO.sail, { cx: full ? 5 : 3, cy: -7, rx: full ? 7 : 4.4, ry: 6 }, undefined, 3.2);
  stroke(g, full ? [[2.6, -7], [8.6, -6.4]] : [[2, -6.4], [4.8, -5.8]], '#ffe6dc', 1.5); if (full) stroke(g, [[2.6, -4.4], [7, -4.2]], '#ffe6dc', 1.3);   // LATE, at this size
  tPoly(g, [[-8.4, -11.6], [-3, -11.4], [-2.4, 0.4], [-8, 0.4]], BO.paper, undefined, 2.8);   // the captain
  fillEll(g, -5.2, -7.4, 1.8, 2, elite ? '#ff3b4e' : INK); fillEll(g, -5.6, -8, 0.6, 0.6, '#fff'); stroke(g, [[-7.8, -9.6], [-3, -9]], INK, 1.3);
  if (full) { stroke(g, [[-7, -4.6], [-12.4, -8]], INK, 3.6); stroke(g, [[-7, -4.6], [-12.4, -8]], BO.paper, 1.8); }
  tPoly(g, [[-13.4, -1.6], [0, 1], [13.4, -1.6], [8.6, 7.4], [-8.6, 7.4]], BO.paper, undefined, 3.4);
  tPoly(g, [[-12, 1.4], [12, 1.4], [10.8, 3.8], [-10.8, 3.8]], BO.sail, undefined, 0.1); g.globalAlpha = 0.7; for (const x of [-6, 0, 5]) stroke(g, [[x, 5.7], [x + 3.4, 5.7]], '#b0707a', 0.9); g.globalAlpha = 1;
});
const boatFull = (e) => (e.dropFlash > 0 || (e.dropT !== undefined && e.dropT < 0.6) ? 1 : 0);
function boatPose(ctx, e, env) { const t = env.motion ? e.t || 0 : 0, d = e.dropFlash > 0 ? e.dropFlash / 0.35 : 0; ctx.translate(0, Math.sin(t * 2.2) * 1.6); ctx.rotate(Math.sin(t * 1.7) * 0.12 + (env.motion ? d * 0.25 : 0)); if (env.motion) ctx.scale(1 + d * 0.12, 1 - d * 0.12); }
export function drawBoat(ctx, e, env) {
  const k = bigK(e); ctx.save(); stand(ctx, e, env); ctx.save(); ctx.translate(0, 4); ringsE(ctx, 17 * k, 0.55, WATER.line, 1.6); ctx.restore();
  boatPose(ctx, e, env); dressed(ctx, boatSpr(k, !!e.elite, boatFull(e)), e, env); ctx.restore(); if (e.elite) crown(ctx, e, 16 * k);
}
export function drawBoatTell(ctx, e, env) {
  if (e.flash > 0) return;
  const k = bigK(e), full = boatFull(e); ctx.save(); stand(ctx, e, env); if (full) ringsE(ctx, 22 * k, 0.9, SIGN.danger, 2.2);
  boatPose(ctx, e, env); ctx.globalAlpha = full ? 0.75 : 0.4; put(ctx, boatSpr(k, !!e.elite, full)); ctx.restore(); ctx.globalAlpha = 1;
}
