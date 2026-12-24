// The Western (book 4) art: The Fastest Pen, the Gunslinger, Tumblepage, Rattlespine, Dust Jacket, Paper Vulture, the bell, the duel, theme, cover, spine, chapters.
//
// CONTRACT (everything the game needs to know)
// Every figure:  drawX(ctx, e, env)  and  drawXTell(ctx, e, env): eyes, hands and warnings. Call the tell with the same e AFTER renderLights(), so it reads far from any lamp.
//   e   = { x, y, r, state, t, k, facing, flash, prev, seed }   x, y = hitbox centre in world px · r = hitbox radius (art scales with it)
//         state = one of the lists below (unknown -> the first one) · t = seconds since the state began · k = 0..1 progress of a timed state (warnings, attacks)
//         facing = angle in radians · flash = true while the white hit flash shows · prev = the last state (optional, blends 0.14 s) · seed = any number (optional, desyncs idles)
//         dusty = true while inside a dust cloud (gunslingers only, optional): the tell then shows eyes, hands and warnings but not the hat
//   env = { time, motion, look }   time = game seconds · motion = false for reduced motion · look = { x, y } the pupils follow (optional, default: along facing)
// The art never moves a hitbox, never decides timing and never reads or changes game state. It only writes e._dir (which way the figure is flipped).
//
// | draw             | default r | size at that r (w x h) | states and extra fields the game must supply
// | drawFastestPen   | 34        | 78 x 118, feet at y+33 | PEN_STATES. All of it from src/fit/western.js: e.range = reach in px (default 170), e.half = half width of the lasso or of a page's hit, e.grow = the player's body, e.fans [[lo, hi]..] with e.nFans and e.rays (radians round facing), e.tx, e.ty, e.blot (the ink)
// | drawGunslinger   | 15        | 34 x 58, feet at y+17  | SLINGER_STATES. The others who freeze in a duel: keep their state, pass env.motion = false
// | drawTumblepage   | 10 16 24  | 2.4 r x 2.4 r          | TUMBLE_STATES: idle roll warn charge grow hit defeated. e.size = 1 | 2 | 3 (default: from r)
// | drawRattlespine  | 13        | coil 44; strike e.reach| RATTLE_STATES: idle slither warn strike hit defeated. e.reach = strike length in px (default 130) along facing, e.half = half width that hurts, strike: x, y = the HEAD (the hitbox moves), e.back = px it has come
// | drawDustJacket   | 15        | 50 x 62, hem at y+18   | JACKET_STATES: idle walk warn kick hit defeated. e.range = radius of the cloud to come (default 70)
// | drawVulture      | 13        | 78 wide, flies 46 up   | VULTURE_STATES: circle glide warn dive flee hit defeated. x, y = the shadow on the floor; dive uses k (0 up, 0.5 at the floor, 1 up again); flee carries the coins · e.tx, e.ty = the coin it is after
// | drawDustCloud    | -         | 2 R                    | (ctx, { x, y, R, k: age 0..1, open 0..1, fadeAt (share of its life), seed }, env) AFTER the enemies, BEFORE hazards (enemy shots), books and the player: it may hide a monster's outline, never a shot
//
// THE BELL AND THE DUEL. CSS px = screen space over everything (HUD); world px = the room, always AFTER renderLights().
// | drawBell         | CSS px    | 60 x 92 at s = 1       | (ctx, x centre, y top, { drop 0..1, tolls 0..3, tt: seconds since the last toll, s }, env). Reduced motion: still, only the pips fill
// | drawTollRing     | world px  | grows to o.R           | (ctx, { x, y: where the gunslinger enters, k 0..1, R }, env) one per toll. Reduced motion: draws nothing
// | drawBankNow      | CSS px    | round the SHHH! button | (ctx, x, y, r of the button, { t }, env) while the bell tolls
// | drawEdges        | CSS px    | the whole screen       | (ctx, W, H, k 0..1, env) the screen edges darken. Never covers the middle; BEFORE drawHandClose and drawDrawButton
// | drawDrawButton   | CSS px    | radius r               | (ctx, x, y, r, { k 0..1: SHHH! turns into DRAW, now, pressed }, env)
// | drawDuelRing     | world px  | radius o.r             | (ctx, { x, y, r: radius now, hit: the perfect radius (>= 2.6 e.r for the boss, 3 e.r for a Gunslinger, so it never covers a hand), band: +- px that count, stutter, t, nowT: seconds since now began (optional) }, env). The art lights up "now" itself: |r - hit| <= band, unless the game says it with o.now. r below the band = late
// | drawHandClose    | CSS px    | any 3:2 box, >= 96 wide| (ctx, x, y, w, h, { who: 'boss' | 'slinger', state: stare twitch bluff draw, t }, env) a close-up of the hand. Put it beside the gunslinger
// | drawHugeBook     | world px  | 104 x 78 at s = 1      | (ctx, { x, y, angle, s, t }, env) the clean shot
// | drawDuelResult   | world px  | about 150 x 40         | (ctx, x, y, { kind: 'clean' | 'early' | 'late', t, s }, env)
// | drawBounty       | world px  | about 90 x 60          | (ctx, x, y, { amount, t, s }, env) the bounty pop. Gold
//
// THE CLEAN DRAW: fan the hammer. "When the bell rings, watch his hand. Tap DRAW when it drops to clear the room."
// One book per enemy, the huge book on the gunslinger LAST. Order, rhythm, flight time, damage and shake are the game's; the art takes only places and progress, all world px, AFTER renderLights().
// Every shot is { n: 1..of, of, last }. SOUND HOOK: when you start shot n, hand the same { n, of, last } to the sound (pitch can climb with n / of; last = the big one). The art keeps no clock and no list.
// | drawFanHand      | courier   | 76 across              | (ctx, { x, y, angle, t: seconds since this throw, n, last, wind }, env) blurred hand and a small flash. Turn the courier to `angle` too. wind 0..1 = the pause before the last shot: the huge book swells behind the courier
// | drawFanShot      | book 32   | tail <= 230            | (ctx, { from: courier, to: enemy, k 0..1, n, of, last }, env). last = the huge book. Reduced motion: draws nothing
// | drawFanHit       | page 32   | burst about 70         | (ctx, { x, y, r, angle: the way the book flew, k 0..1 of its life (1.4 s looks right), n, hero }, env) paper burst, then the "gone" page with a hole. Reduced motion: only the page
// | fanBack          |           | up to 9 px             | (angle, t since the hit, env) -> [dx, dy] for the enemy's DRAW position. Then state hit for 0.12 s, then defeated
// | drawSlam         | ring      | grows to r * 1.3 + 175 | (ctx, { x, y, r, angle, k 0..1 (1.2 s looks right), boss, hero }, env) the last book lands. boss: true = cracks, the book bounces off, he stays up. Reduced motion: one still ring
// | drawFanCount     | world px  | 88 x 50 at s = 1       | (ctx, x, y, { n: hits so far, t: seconds since the last hit, s }, env) "x7", beside drawBounty
// hero = { x, y } keeps the effect off the courier. Draw all of this BEFORE enemy shots still in the air, so it can never hide one. Flyers: aim at y - vultureHeight(e, env).
//
// Duel states in order: enter -> stare -> (bluff -> stare)* -> twitch -> draw -> shot | hit -> defeated. twitch (hand LOW, closed on the pen) = honest: the ring runs on.
//   bluff (hand HIGH, open, empty) = a lie is coming: show the pose at least 0.35 s before the ring lies, then pass stutter: true. Watching the hand always wins.
// With the states of src/duel.js: toll 1-3 -> drawBell, drawTollRing, drawBankNow · step-out -> enter, drawEdges, drawDrawButton k · stare -> stare · ring -> stare or bluff, drawDuelRing, drawHandClose
//   · now -> twitch · result -> draw, then hit, defeated (clean) or shot (early, late), drawDuelResult, drawBounty · over -> idle. Every radius and progress is an input.
// duelLayout(W, H, g, hit, btn, hero) gives the start radius and the close-up's place, so nothing leaves the screen or hides under the button.
// The game supplies: when a duel starts, every speed and window, the bounty, sounds, and which enemies are frozen.
// drawFloorDecal(ctx, kind, x, y, s) kinds DECALS: flat sand drifts, wheel ruts and hoof prints for buildBackground(). Never solid.
// WESTERN_THEME has the shape of an entry of THEMES in themes.js; WESTERN_WING holds the floorHue and rug.
// registerArt('western', WESTERN_ART) gives the bookshelf the cover and the five pictures (ids in CHAPTER_IDS). drawCover / drawSpine / drawChapter draw the same into any box.
//
// COST: sprites are built once, on first use, in the toon cache: 209 poses and parts, +131 white flash copies if every one is ever hit, 36 for the bell, duel, dust and decals, 10 for the clean draw.
// Most drawImage a frame, figure and tell together: The Fastest Pen 33, Gunslinger 29, Rattlespine 20, Tumblepage 12, Paper Vulture 11, Dust Jacket 10; a dust cloud 9, the bell 5, every other duel piece 8 or less, plus a few strokes.
// The clean draw: 1 hand (+1 flash), 1 per book in flight, 6 at most per hit (1 once it is only the page), 16 at most for the slam. 60 enemies: at most 208 in one frame, the courier and enemies not counted.
// Asserted in test/art-western.test.js. No filters, no shadowBlur, no image files.

import { ROUND, signScale } from '../roomtext.js';
import { TAU, INK, GOLD, LIGHT, SS, spr, white, cacheGet, cacheSet, toon, tEll, tBox, tPoly, fillEll, stroke, eyeWhite, pupilSprite, outlineOf, dark, light } from '../toon.js';

export const PEN_STATES = ['idle', 'walk', 'warnFan', 'fan', 'warnBlot', 'blot', 'warnLasso', 'lasso', 'hit', 'tired', 'defeated', 'enter', 'stare', 'twitch', 'bluff', 'draw', 'shot'];
export const SLINGER_STATES = ['idle', 'walk', 'enter', 'stare', 'twitch', 'bluff', 'draw', 'shot', 'hit', 'defeated'];
export const TUMBLE_STATES = ['idle', 'roll', 'warn', 'charge', 'grow', 'hit', 'defeated'];
export const RATTLE_STATES = ['idle', 'slither', 'warn', 'strike', 'hit', 'defeated'];
export const JACKET_STATES = ['idle', 'walk', 'warn', 'kick', 'hit', 'defeated'];
export const VULTURE_STATES = ['circle', 'glide', 'warn', 'dive', 'flee', 'hit', 'defeated'];
export const HAND_STATES = ['stare', 'twitch', 'bluff', 'draw'];
export const RESULTS = ['clean', 'early', 'late'];
export const CHAPTERS = ['High Noon', 'The Saloon', 'The Night Train', 'Wanted', 'The Fastest Pen'];
export const CHAPTER_IDS = ['highnoon', 'saloon', 'nighttrain', 'wanted', 'fastestpen'];
export const DECALS = ['drift', 'ruts', 'hooves'];

/** Body colours. All enemy hues (red / orange / pink) or paper-pale; asserted in the test, with the floor contrast. */
export const COL = {
  boss: { hat: '#c09a63', band: '#5c4028', coat: '#d9b680', coatDark: '#9c7646', vest: '#6f5033', skin: '#ffd0ae', glove: '#fff1e6', boot: '#7d5835', tache: '#ffece0', pen: '#ff4d5e' },
  slinger: { hat: '#f2936a', band: '#a83a50', coat: '#e2587a', coatDark: '#a83658', vest: '#8a2c44', skin: '#ffc4a8', glove: '#fff1e6', boot: '#b84e3c', scarf: '#ff7048', pen: '#ff4d5e' },
  tumble: { page: '#ffe9dc', back: '#ffc2b0', line: '#e0607a', core: '#ffa58e' },
  rattle: { a: '#ff7f50', b: '#ee4f68', page: '#ffeadd', tail: '#ffb090' },
  jacket: { coat: '#f08a66', dark: '#b4503c', lining: '#e0486a', hole: '#3a0c1c', button: '#fff1e6' },
  vulture: { wing: '#e8577a', wingLight: '#ff9aa8', body: '#d64566', head: '#ffc4a8', ruff: '#fff0e6', beak: '#ff8a4a' },
};
/** Colours of the signs drawn over the dark layer. Danger is the enemies'; mint and white are the player's; gold is coins, bounty and the bell. */
export const SIGN = { danger: '#ff4d5e', rim: '#ffd0bc', edge: '#ffa98c', mint: '#8ff0dc', teal: '#22b8a0', now: '#ffffff', violet: '#b48cff', early: '#c3d3e6', dust: '#8f9486', haze: '#e4e8d8' };

// ---------------------------------------------------------------- theme: moonlit boardwalk, weathered blue-green barn wood, tin lanterns with a cool flame
export const WESTERN_THEME = {
  act: 1, name: 'The Western',
  floor: { kind: 'planks', rugLine: '#9db8ac' },
  shelf: { shadow: '#16272c', body: '#2f4a50', top: '#6f8f90', face: '#0d1a1d', faceLine: 'rgba(205,235,225,0.13)', inside: '#091214', end: '#5f7f80', rim: '#587678' },
  books: ['#4f7a6a', '#7d8a5e', '#3f6a80', '#a3a285', '#5a6f8f', '#6b8f86', '#8c8a6a', '#345a52', '#93a5a0', '#4a5f86', '#77906a', '#5d7d88'],
  lamp: { base: '#152023', bulb: '#eafff2', glow: 'rgba(180,226,206,0.5)', brass: '#74868a', brassHi: '#b9cbcb', halo: 'rgba(200,240,222,0.3)' },
  wall: '#071012',
};
export const WESTERN_WING = { floorHue: 66, rug: '#1f3f52' };

// ---------------------------------------------------------------- small helpers
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);
const LV = { 1: [Math.cos(LIGHT), Math.sin(LIGHT)], '-1': [-Math.cos(LIGHT), Math.sin(LIGHT)] };   // the light as a flipped sprite sees it
/** Like spr(), but cropped round (cx, cy) instead of the origin. */
function sprAt(key, half, cx, cy, draw) { const c = spr(key, half, (g) => { g.translate(-cx, -cy); draw(g); }); c.ox = cx; c.oy = cy; return c; }
const put = (ctx, c, x = 0, y = 0, s = 1) => ctx.drawImage(c, x + ((c.ox || 0) - c.half) * s, y + ((c.oy || 0) - c.half) * s, c.half * 2 * s, c.half * 2 * s);
const turned = (ctx, c, x, y, a, s = 1, sy = s) => { ctx.save(); ctx.translate(x, y); if (a) ctx.rotate(a); if (s !== 1 || sy !== 1) ctx.scale(s, sy); put(ctx, c); ctx.restore(); };
function pick(c, flash) { if (!flash) return c; const w = white(c); w.ox = c.ox; w.oy = c.oy; return w; }
/** Which way a figure is flipped (1 = right). Remembered on e, so walking straight up or down never flickers. */
function dirOf(e) { const c = Math.cos(e.facing || 0); if (!e._dir || Math.abs(c) > 0.2) e._dir = c < 0 ? -1 : 1; return e._dir; }
const stateOf = (e, list) => (list.includes(e.state) ? e.state : list[0]);
/** A light edge just outside a part (its silhouette grown, minus itself), for drawing over the dark. from = only below this y. */
function edgeOf(c, from) {
  if (c._edge) return c._edge;
  const o = outlineOf(c, SIGN.edge, 2.6), g = o.getContext('2d'), pad = (o.half - c.half) * SS; g.globalCompositeOperation = 'destination-out'; g.drawImage(c, pad, pad); if (from !== undefined) g.fillRect(0, 0, o.width, (from - (c.oy || 0) + o.half) * SS); g.globalCompositeOperation = 'source-over';
  o.ox = c.ox; o.oy = c.oy; return (c._edge = o);
}
/** Several strokes as one inked shape: all ink first, then all colour. parts = [[pts, width]] */
function limbs(g, parts, col, ink = 3.8) {
  for (const [p, w] of parts) stroke(g, p, INK, w + ink);
  for (const [p, w] of parts) stroke(g, p, col, w);
}
function shadow(ctx, x, y, rx, ry, a = 0.38) { ctx.fillStyle = `rgba(0,0,0,${a})`; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); }
function ring(ctx, x, y, r, col, w) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, TAU); ctx.stroke(); }
/** A picture that is not square: drawn once at `d` px per unit, then only drawImage. */
function picture(key, w, h, draw, d = SS) {
  let c = cacheGet(key);
  if (!c) { c = document.createElement('canvas'); c.width = Math.ceil(w * d); c.height = Math.ceil(h * d); const g = c.getContext('2d'); g.scale(d, d); g.lineJoin = g.lineCap = 'round'; draw(g); cacheSet(key, c); }
  return c;
}
/** Where the pupils go: toward env.look, or straight ahead. In the figure's flipped frame. */
function lookOf(e, env, d, up = 0) { const a = env.look ? Math.atan2(env.look.y - (e.y - up), env.look.x - e.x) : e.facing || 0; return [Math.cos(a) * d, Math.sin(a)]; }
/** Eyelids over one eye: `lid` 0..1 = how closed, `slope` tilts it (angry < 0, worried > 0 at the outer side), `s` = -1 for the far eye. */
function lids(g, x, y, r, lid, slope, s, skin) {
  g.save(); g.beginPath(); g.ellipse(x, y, r + 0.4, r * 1.15 + 0.4, 0, 0, TAU); g.clip();
  const y0 = y - r * 1.3 + r * 2.6 * lid, a = slope * s * r;
  g.fillStyle = skin; g.beginPath(); g.moveTo(x - r * 1.5, y - r * 2); g.lineTo(x + r * 1.5, y - r * 2); g.lineTo(x + r * 1.5, y0 - a); g.lineTo(x - r * 1.5, y0 + a); g.closePath(); g.fill();
  g.restore(); stroke(g, [[x - r, y0 + a * 0.7], [x + r, y0 - a * 0.7]], INK, 2);
}
const cross = (g, x, y, r) => { stroke(g, [[x - r, y - r], [x + r, y + r]], INK, 2.8); stroke(g, [[x + r, y - r], [x - r, y + r]], INK, 2.8); };
const wince = (g, x, y, q) => stroke(g, [[x - 4.5 * q, y - 4], [x + 3.5 * q, y], [x - 4.5 * q, y + 4]], INK, 2.8);
/** Danger areas and strikes leave a clear round window over env.look (the player), so whoever stands in one is never tinted or drawn over. */
const CLEAR = 27;
function spare(ctx, env, fn) { if (!env.look) { fn(); return; } ctx.save(); keepOff(ctx, env.look, CLEAR); fn(); ctx.restore(); }
/** A danger area, true to the px: faint, with a stronger part that grows to full as the blow comes. path(u) adds the shape at size u. */
function area(ctx, path, k) {
  ctx.fillStyle = 'rgba(255,77,94,0.17)'; ctx.beginPath(); path(1); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = SIGN.danger; ctx.lineWidth = 2.6; ctx.stroke();
  if (k > 0.02) { ctx.fillStyle = 'rgba(255,77,94,0.34)'; ctx.beginPath(); path(k); ctx.fill(); }
}
/** A straight strip from (x, y) along a: x0..x1, w to each side, round ends. */
const strip = (ctx, x, y, a, x0, x1, w, k) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); area(ctx, (u) => ctx.roundRect(x0 - w, -w, (x1 - x0) * u + w * 2, w * 2, w), k); ctx.restore(); };
/** Round pages flying out between the angles lo and hi, their hit reach w to each side. */
function fanPath(ctx, lo, hi, r0, R, w) {
  const Q = Math.PI / 2, P = (a, r, o) => [Math.cos(a) * r - Math.sin(a) * o, Math.sin(a) * r + Math.cos(a) * o]; ctx.moveTo(...P(lo, r0, -w)); ctx.lineTo(...P(lo, R, -w)); ctx.arc(...P(lo, R, 0), w, lo - Q, lo);
  if (hi > lo) ctx.arc(0, 0, R + w, lo, hi); ctx.arc(...P(hi, R, 0), w, hi, hi + Q); ctx.lineTo(...P(hi, r0, w)); ctx.closePath();
}
/** The last tenth of a warning, 0..1: a throw or a bite travels in it, so it arrives on the hit. */
const LEAD = 0.9, shoot = (k) => clamp01((k - LEAD) / (1 - LEAD));
const bang = (ctx, x, y, s) => put(ctx, spr('ws|bang', 17, (g) => { const p = [[[-0.5, -11], [0.5, 1]], [[0, 9], [0, 9.2]]]; for (const q of p) stroke(g, q, INK, 10); for (const q of p) stroke(g, q, SIGN.danger, 5.6); }), x, y, s);
const starPts = (n, R, r) => Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * TAU - Math.PI / 2, q = i % 2 ? r : R; return [Math.cos(a) * q, Math.sin(a) * q]; });
const star = () => spr('ws|star', 9, (g) => tPoly(g, starPts(5, 6, 2.6), '#ffd0b0', undefined, 3));
const glint = () => spr('ws|glint', 17, (g) => { tPoly(g, starPts(4, 14, 3), '#ffffff', undefined, 3.4); });
const FACE = 'Rockwell, "Roboto Slab", "Bookman Old Style", Georgia, serif';
const sign = (g, s, x, y, px, col, ol, max) => word(g, s, x, y, px, col, ol, max, ROUND);   // words read during play
function word(g, s, x, y, px, col, ol = px * 0.24, max, face = FACE) { g.font = `900 ${px}px ${face}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; if (ol) { g.lineWidth = ol; g.strokeStyle = INK; g.strokeText(s, x, y, max); } g.fillStyle = col; g.fillText(s, x, y, max); }

// ======================================================================
// The two gunslingers share one rig. Units: y = 0 is the hitbox centre, feet at +33, the front hand is on the +x side
// ======================================================================
/** A fountain pen, nib toward +y, from the origin. */
function penShape(g, col, L, n = 1) {
  tPoly(g, [[-3.6 * n, 21 * n], [3.6 * n, 21 * n], [0, 35 * n]], '#fff1e6', L, 3.4); stroke(g, [[0, 25 * n], [0, 31 * n]], INK, 1.3);
  toon(g, (q) => q.roundRect(-4 * n, 0, 8 * n, 22 * n, 2.4 * n), col, { cx: 0, cy: 11 * n, rx: 4 * n, ry: 11 * n }, L, 3.6); g.fillStyle = '#ffd9c4'; g.fillRect(-4 * n, 15 * n, 8 * n, 2.6 * n);
}
const gLeg = (w, d, s) => sprAt(`wg|leg|${w}|${d}|${s}`, 21, s * 5, 14, (g) => {   // from the hip, bowed outward
  const C = COL[w], L = LV[d];
  for (const [c, q] of [[INK, 13], [C.vest, 8.6]]) { g.strokeStyle = c; g.lineWidth = q; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 11, 9, s * 6, 20); g.stroke(); }
  toon(g, (p) => { p.moveTo(s * 6 - 6, 13); p.lineTo(s * 6 + 6, 13); p.lineTo(s * 6 + 5, 21); p.quadraticCurveTo(s * 6 + 14, 21, s * 6 + 13, 27); p.lineTo(s * 6 - 6, 27); p.closePath(); }, C.boot, { cx: s * 6 + 3, cy: 20, rx: 9, ry: 7 }, L, 3.8);
  if (w === 'boss') tPoly(g, [[s * 6 - 6, 20], [s * 6 - 13, 22.5], [s * 6 - 6, 25]], '#fff1e6', L, 2.6);   // the spur is a nib
});
const gBody = (w, d) => sprAt(`wg|body|${w}|${d}`, 37, 0, -2, (g) => {
  const C = COL[w], L = LV[d];
  if (w === 'boss') {
    toon(g, (q) => { q.moveTo(-15, -29); q.quadraticCurveTo(0, -35, 15, -29); q.quadraticCurveTo(18, -6, 21, 8); q.quadraticCurveTo(26, 20, 32, 26); q.lineTo(20, 24); q.lineTo(14, 29); q.lineTo(5, 12); q.lineTo(-5, 12); q.lineTo(-14, 29); q.lineTo(-20, 24); q.lineTo(-32, 26); q.quadraticCurveTo(-26, 20, -21, 8); q.quadraticCurveTo(-18, -6, -15, -29); q.closePath(); }, C.coat, { cx: 0, cy: -2, rx: 26, ry: 32 }, L);
    toon(g, (q) => { q.moveTo(-6, -30); q.lineTo(7, -30); q.lineTo(9, 9); q.lineTo(-8, 9); q.closePath(); }, C.vest, { cx: 0, cy: -10, rx: 8, ry: 20 }, L, 3);
    stroke(g, [[-13, -25], [13, 0]], INK, 9.4); stroke(g, [[-13, -25], [13, 0]], C.coatDark, 5.6);   // a bandolier of spare nibs
    for (let i = 0; i < 4; i++) { const x = -8.4 + i * 5.6, y = -20.6 + i * 5.4; tPoly(g, [[x - 2, y - 5], [x + 3.4, y - 3], [x - 2.6, y + 4.4]], '#fff1e6', L, 2.2); }
    for (const s of [-1, 1]) tPoly(g, [[s * 4, -31], [s * 15, -30], [s * 13, -18]], light(C.coat, 0.22), L, 3);
  } else {
    toon(g, (q) => q.roundRect(-10, -18, 21, 28, 5), C.vest, { cx: 0, cy: -4, rx: 11, ry: 14 }, L);
    toon(g, (q) => { q.moveTo(-13, -30); q.quadraticCurveTo(0, -35, 13, -30); q.quadraticCurveTo(24, -14, 25, -1); q.lineTo(17, -4); q.lineTo(10, 3); q.lineTo(0, 7); q.lineTo(-9, 3); q.lineTo(-17, -4); q.lineTo(-25, -1); q.quadraticCurveTo(-24, -14, -13, -30); q.closePath(); }, C.coat, { cx: 0, cy: -14, rx: 24, ry: 20 }, L);
  }
  stroke(g, [[-15, 7], [16, 7]], INK, 9.4); stroke(g, [[-15, 7], [16, 7]], C.band, 5.4); tBox(g, -4.5, 3.4, 9, 7.4, 1.6, '#ffe2d2', L);
});
const gHolster = (w, full, d) => sprAt(`wg|hol|${w}|${full}|${d}`, 17, 0, 2, (g) => {   // origin = the belt, at the hip
  const L = LV[d];
  if (full) { toon(g, (q) => q.roundRect(-3.8, -11, 7.6, 14, 3), COL[w].pen, { cx: 0, cy: -4, rx: 4, ry: 7 }, L, 3.6); stroke(g, [[2.6, -9], [2.6, -3]], '#ffe2d2', 2); }
  toon(g, (q) => { q.moveTo(-6.4, -1); q.lineTo(6.4, -1); q.lineTo(5, 13); q.quadraticCurveTo(0, 18, -5, 13); q.closePath(); }, COL[w].boot, { cx: 0, cy: 6, rx: 6.4, ry: 9 }, L, 3.8);
  if (!full) fillEll(g, 0, 0, 4.6, 2, INK);
});
const gUpper = (w, d) => sprAt(`wg|upper|${w}|${d}`, 14, 0, 7, (g) => toon(g, (q) => { q.moveTo(-6, -3); q.quadraticCurveTo(0, -7, 6, -3); q.lineTo(5.6, 16); q.quadraticCurveTo(0, 20, -5.6, 16); q.closePath(); }, w === 'boss' ? COL.boss.coat : COL.slinger.vest, { cx: 0, cy: 6, rx: 6, ry: 12 }, LV[d]));
const FINGERS = {
  hover: [[[-4.5, 21], [-9.5, 30]], [[-1.8, 24], [-3.8, 34.5]], [[2, 24], [3.6, 34]], [[5, 21], [10, 28.5]], [[-5, 17], [-12, 19]]],
  open: [[[-4.6, 21], [-12.5, 32]], [[-1.8, 24], [-4.6, 38]], [[2, 24], [4.4, 38]], [[5, 21], [12.6, 31]], [[5, 16], [15, 17]]],
  limp: [[[-4.5, 21], [-6, 28]], [[-1.5, 23], [-1.6, 31]], [[2, 23], [2.6, 31]], [[5, 20], [7, 27]], [[-5, 17], [-9, 22]]],
  fist: [[[-5, 24.5], [5, 24.5]], [[-6, 18], [-7, 23]]],
};
const HANDS = ['hover', 'open', 'limp', 'grab', 'pen', 'bottle', 'fist'];
function gloveShape(g, w, hand, L) {
  const C = COL[w];
  if (hand === 'pen') { g.save(); g.translate(0, 17); penShape(g, C.pen, L); g.restore(); }
  if (hand === 'bottle') { tBox(g, -11, 23, 22, 20, 4, '#ff5c7e', L); tBox(g, -5, 40, 10, 8, 2, '#ffe2d2', L); g.fillStyle = '#fff1e6'; g.fillRect(-7, 29, 14, 7); fillEll(g, 0, 32.5, 2.4, 2.8, INK); }
  const F = FINGERS[hand] || FINGERS.fist;
  limbs(g, [[[[-0.6, 19], [0.8, 19]], 12], ...F.map((p) => [p, 4.8])], C.glove, 4.2);
  if (F === FINGERS.fist) for (const x of [-2.6, 1, 4.4]) stroke(g, [[x, 22], [x, 26.4]], '#d98f84', 1.4); else fillEll(g, 0, 19.5, 3.4, 2.8, '#ffd9c8');
}
const gFore = (w, hand, d) => sprAt(`wg|fore|${w}|${hand}|${d}`, hand === 'pen' ? 32 : hand === 'bottle' ? 30 : 25, 0, hand === 'pen' ? 25 : hand === 'bottle' ? 22 : 17, (g) => {   // hangs from the elbow at 0,0; the hand's middle is at y = 19
  const C = COL[w], L = LV[d];
  toon(g, (q) => { q.moveTo(-5, -3); q.lineTo(5, -3); q.lineTo(4.6, 12); q.lineTo(-4.6, 12); q.closePath(); }, w === 'boss' ? C.coat : C.vest, { cx: 0, cy: 4, rx: 5, ry: 8 }, L);
  gloveShape(g, w, hand, L); tPoly(g, [[-5.4, 13], [5.4, 13], [7.6, 5.4], [-7.6, 5.4]], light(C.boot, 0.3), L, 3.2);   // a flared gauntlet
});
const gHand = (w, hand, d) => sprAt(`wg|hand|${w}|${hand}|${d}`, hand === 'pen' ? 26 : hand === 'bottle' ? 24 : 21, 0, hand === 'pen' ? 32 : hand === 'bottle' ? 28 : 23, (g) => gloveShape(g, w, hand, LV[d]));
const GEYE = [[-5, -17], [8.6, -17]], GER = 6.2;
//            lid slope
const GFACE = { calm: [0.36, 0], glare: [0.3, 0.42], wide: [0, 0], tired: [0.56, -0.3], hurt: null, dizzy: null };
function gEyes(g, face, skin) {
  GEYE.forEach(([x, y], i) => {
    if (face === 'hurt') return wince(g, x, y, i ? -1 : 1); if (face === 'dizzy') return cross(g, x, y, 4);
    const [lid, slope] = GFACE[face]; eyeWhite(g, x, y, face === 'wide' ? GER + 0.9 : GER); if (lid) lids(g, x, y, GER, lid, -slope, i ? 1 : -1, dark(skin, 0.14));
  });
}
const gHead = (w, face, d) => sprAt(`wg|head|${w}|${face}|${d}`, 27, 1, -11, (g) => {   // origin = the bottom of the neck
  const C = COL[w], L = LV[d];
  toon(g, (q) => { q.moveTo(-13, -20); q.bezierCurveTo(-14, -34, 17, -34, 16.5, -20); q.bezierCurveTo(17, -6, 10, 3, 2, 3); q.bezierCurveTo(-7, 3, -13, -6, -13, -20); q.closePath(); }, C.skin, { cx: 1.6, cy: -14, rx: 15, ry: 17 }, L);
  gEyes(g, face, C.skin);
  if (w === 'boss') {   // a moustache of two white quills does the talking
    tEll(g, 3.4, -9.4, 4.6, 3.6, dark(C.skin, 0.12), L, 0, 3);
    for (const s of [-1, 1]) { toon(g, (q) => { q.moveTo(2.4, -8); q.bezierCurveTo(2.4 + s * 10, -11, 2.4 + s * 19, -4, 2.4 + s * 20, 9); q.bezierCurveTo(2.4 + s * 14, 3, 2.4 + s * 7, 2, 2.4, -2); q.closePath(); }, C.tache, { cx: 2.4 + s * 10, cy: -1, rx: 10, ry: 9 }, L, 3.6); stroke(g, [[2.4 + s * 3, -5], [2.4 + s * 16, 2]], '#e0a090', 1.3); }
  } else { tPoly(g, [[-13.4, -10], [2, -13], [17, -10], [13, 1], [3, 12], [-9, 1]], C.scarf, L); }
});
const gGlow = (w, face) => sprAt(`wg|glow|${w}|${face}`, 17, 2, -17, (g) => gEyes(g, face, COL[w].skin));
function hatShape(g, w, L) {   // origin = the middle of the brim
  const C = COL[w], X = w === 'boss' ? 1 : 0.7;
  toon(g, (q) => { q.moveTo(-17, -1); q.bezierCurveTo(-19, -16, -16, -30 * X, -9, -30 * X); q.quadraticCurveTo(-1, -21 * X, 8, -30 * X); q.bezierCurveTo(17, -31 * X, 19, -14, 18, -1); q.closePath(); }, C.hat, { cx: 0, cy: -14 * X, rx: 18, ry: 16 * X }, L);
  g.save(); g.beginPath(); g.rect(-18, -10, 36, 9); g.clip(); g.fillStyle = C.band; g.fillRect(-18, -10, 36, 7.4); g.restore(); stroke(g, [[-17.6, -10.4], [18, -10.4]], INK, 1.8);
  if (w === 'boss') for (let i = 0; i < 4; i++) { const x = -10.4 + i * 7; tPoly(g, [[x - 2, -13], [x + 2, -13], [x + 2, -5.6], [x, -2.4], [x - 2, -5.6]], i % 2 ? '#fff1e6' : C.pen, L, 2.2); }   // spare pens in the band
  const R = 40 * X; toon(g, (q) => { q.moveTo(-R, -7); q.quadraticCurveTo(-R * 0.7, 2, -R * 0.42, -2); q.quadraticCurveTo(0, -5, R * 0.42, -2); q.quadraticCurveTo(R * 0.7, 2, R, -7); q.quadraticCurveTo(R * 0.86, 7, R * 0.4, 6); q.quadraticCurveTo(0, 3.6, -R * 0.4, 6); q.quadraticCurveTo(-R * 0.86, 7, -R, -7); q.closePath(); }, C.hat, { cx: 0, cy: 0, rx: R, ry: 7 }, L);
}
const gHat = (w, d) => sprAt(`wg|hat|${w}|${d}`, 45, 0, -13, (g) => hatShape(g, w, LV[d]));
const gHatRim = (w, d) => sprAt(`wg|rim|${w}|${d}`, 45, 0, -13, (g) => { const R = w === 'boss' ? 40 : 28, X = R / 40; g.strokeStyle = SIGN.rim; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-R, -7); g.quadraticCurveTo(-R * 0.72, 1, -17, -2); g.bezierCurveTo(-19, -16, -16, -30 * X, -9, -30 * X); g.quadraticCurveTo(-1, -21 * X, 8, -30 * X); g.bezierCurveTo(17, -31 * X, 19, -14, 18, -2); g.quadraticCurveTo(R * 0.72, 1, R, -7); g.stroke(); });
const gHeap = (w) => sprAt(`wg|heap|${w}`, 46, 0, 16, (g) => {   // defeated: flat on their back in their own ink, boots up
  const C = COL[w], L = LV[1];
  toon(g, (q) => { q.moveTo(-42, 30); q.bezierCurveTo(-46, 18, -18, 17, 0, 19); q.bezierCurveTo(20, 15, 46, 20, 43, 30); q.bezierCurveTo(44, 41, 20, 38, 6, 40); q.bezierCurveTo(-18, 43, -40, 42, -42, 30); q.closePath(); }, '#8e2440', { cx: 0, cy: 30, rx: 43, ry: 12 }, L, 3.4);
  for (const x of [22, 34]) { stroke(g, [[x - 12, 24], [x, 12]], INK, 13); stroke(g, [[x - 12, 24], [x, 12]], C.vest, 8.6); toon(g, (p) => { p.moveTo(x - 6, 12); p.lineTo(x - 5, -8); p.quadraticCurveTo(x + 2, -13, x + 6, -7); p.lineTo(x + 6, 12); p.closePath(); }, C.boot, { cx: x, cy: 2, rx: 6, ry: 11 }, L, 3.8); }
  toon(g, (q) => { q.moveTo(-24, 28); q.quadraticCurveTo(-24, 8, -4, 8); q.quadraticCurveTo(16, 10, 20, 28); q.quadraticCurveTo(0, 35, -24, 28); q.closePath(); }, C.coat, { cx: -2, cy: 20, rx: 23, ry: 12 }, L);
  limbs(g, [[[[-6, 26], [-20, 32]], 7]], C.coat); limbs(g, [[[[-24, 33], [-23, 33]], 9], [[[-26, 32], [-32, 28]], 4.4], [[[-27, 34], [-34, 34]], 4.4]], C.glove);
});

// Angles: 0 = arm hanging, +PI/2 = straight ahead, PI = up. sF/eF = front upper arm / forearm, sB/eB = the far arm (mirrored: + is away from the body). hol = pens left in the holsters
const GP = {
  //        lean  tall hx hy  tilt  sF    eF     hF       sB    eB    hB       face     hol  hatX hatY hatR
  idle: [0, 1, 0, 0, 0, 0.72, 0.1, 'hover', 0.72, 0.05, 'hover', 'calm', 1, 0, 0, 0],
  walk: [0.08, 1, 2, 0, -0.03, 0.62, 0.3, 'hover', 0.5, 0.2, 'hover', 'calm', 1, 0, 0, 0],
  enter: [-0.06, 1, 0, 0, 0.1, 0.9, 1.9, 'fist', 0.8, -0.3, 'limp', 'calm', 1, 0, 2, 0.06],
  stare: [0, 0.98, 0, 1, 0, 1.12, -0.34, 'hover', 1.0, -0.34, 'hover', 'glare', 1, 0, 2, 0],
  twitch: [-0.08, 0.92, -1, 3, 0.05, 0.95, -0.22, 'grab', 1.15, 0.3, 'limp', 'wide', 1, 0, -2, 0],
  bluff: [0.02, 1.03, 0, -1, -0.12, 1.75, 2.75, 'open', 1.0, -0.34, 'hover', 'calm', 1, -2, 0, -0.08],
  draw: [-0.12, 0.95, -1, 2, 0.04, 1.35, 0.75, 'pen', 0.9, 0.4, 'limp', 'glare', 0, 0, 0, 0],
  shot: [-0.16, 1, -2, 0, 0.05, 'aim', 'aim', 'pen', 1.4, 1.9, 'open', 'glare', 0, 0, -3, -0.05],
  hit: [-0.32, 0.94, -4, 3, -0.2, 2.0, 2.5, 'open', 1.9, 2.4, 'open', 'hurt', 0, -4, -13, -0.4],
  tired: [0.2, 0.92, 4, 7, 0.06, 0.25, 0.05, 'limp', 0.15, 0, 'limp', 'tired', 1, 3, -3, 0.12],
  warnFan: [0.1, 0.84, 1, 5, 0, 0.15, -1.25, 'pen', 0.15, -1.25, 'pen', 'glare', 0, 0, -1, 0],
  fan: [0.12, 1.02, 2, 0, 0, 1.45, 1.7, 'pen', 1.45, 1.7, 'pen', 'wide', 0, 0, -4, 0],
  warnBlot: [-0.16, 1.05, -1, -2, -0.08, 2.75, 3.0, 'bottle', 1.0, 1.5, 'open', 'wide', 1, 0, 0, -0.05],
  blot: [0.3, 0.98, 4, 3, 0, 1.15, 1.25, 'open', 0.8, 0.4, 'fist', 'glare', 1, 0, 0, 0],
  warnLasso: [0, 1.05, 0, -1, 0, 2.7, 3.05, 'fist', 1.2, 1.7, 'open', 'glare', 1, 0, 0, 0],
  lasso: [0.1, 1, 2, 0, 0, 1.75, 1.7, 'fist', 1.3, 1.8, 'open', 'wide', 1, 0, -3, 0],
};
const aimAngle = (e, d) => Math.PI / 2 - Math.atan2(Math.sin(e.facing || 0), Math.cos(e.facing || 0) * d);   // arm angle that points along facing, in the flipped frame
/** The bottle and the lasso leave his hand before the warning ends: they land on the hit. */
const THROW = 0.62, thrown = (e, s) => (s === 'warnBlot' && e.k > THROW ? 'blot' : s === 'warnLasso' && e.k > LEAD ? 'lasso' : s);
function gunPose(e, env, who, list) {
  const s = stateOf(e, list), t = e.t || 0, d = dirOf(e), k0 = (who === 'boss' ? (e.r || 34) / 34 : (e.r || 15) / 29), time = env.time + (e.seed || 0), P = (GP[thrown(e, s)] || GP.idle).slice(), aim = aimAngle(e, d);
  let step = 0, shake = 0, foot = 0;
  for (let i = 0; i < P.length; i++) if (P[i] === 'aim') P[i] = aim + P[0];
  if (s === 'fan') { P[5] = P[6] = aim + P[0]; }
  if (env.motion) {
    const from = GP[e.prev]; if (from && t < 0.14) { const q = ease(t / 0.14); for (let i = 0; i < P.length; i++) if (typeof P[i] === 'number' && typeof from[i] === 'number' && i !== 12) P[i] = mix(from[i], P[i], q); }
    const w = Math.sin(time * 2.3), q = clamp01(e.k ?? t * 2);
    if (s === 'idle') { P[3] += w; P[5] += w * 0.06; P[8] += w * 0.06; P[1] += w * 0.01; }
    if (s === 'walk' || s === 'enter') { const h = Math.sin(time * 7.5); step = h; P[3] -= Math.abs(h) * 1.8; P[5] += h * 0.12; P[8] -= h * 0.12; P[0] += h * 0.03; }
    if (s === 'stare') { P[6] += Math.sin(t * 9) * 0.06; P[3] += w * 0.5; }
    if (s === 'twitch') { shake = Math.sin(t * 60) * 0.8; foot = 1.5; }
    if (s === 'bluff') P[6] += Math.sin(t * 13) * 0.2;
    if (s.startsWith('warn')) shake = Math.sin(t * 46) * 1.2 * q;
    if (s === 'shot' || s === 'fan') { const r = Math.exp(-t * 9); P[0] -= 0.14 * r; P[5] += 0.35 * r; P[6] += 0.5 * r; }
    if (s === 'hit') { P[0] -= 0.14 * Math.exp(-t * 6); P[14] -= 14 * Math.sin(Math.min(1, t * 2.6) * Math.PI); }
    if (s === 'tired') { P[1] += Math.sin(t * 6) * 0.025; P[3] += Math.sin(t * 6) * 1.2; }
  }
  return { s, d, k: k0, t, P, step, shake, foot, time };
}
function gunFrame(ctx, e, G) { ctx.translate(e.x, e.y); ctx.scale(G.k * G.d, G.k); ctx.translate(G.shake, 33); ctx.rotate(G.P[0]); ctx.scale(2 - G.P[1], G.P[1]); ctx.translate(0, -33); }
const SHX = 14, SHY = -24, UP = 14;
/** One arm. side 1 = front, -1 = far. only = just the glove (for the tell). */
function gunArm(ctx, who, d, side, a, b, hand, fl, only) {
  const x = side * SHX, ex = x + side * Math.sin(a) * UP, ey = SHY + Math.cos(a) * UP;
  ctx.save(); ctx.translate(ex, ey); if (side < 0) ctx.scale(-1, 1); ctx.rotate(-b); put(ctx, pick((only ? gHand : gFore)(who, hand, d * side), fl)); ctx.restore();
  if (only) return;
  ctx.save(); ctx.translate(x, SHY); if (side < 0) ctx.scale(-1, 1); ctx.rotate(-a); put(ctx, pick(gUpper(who, d * side), fl)); ctx.restore();
}
function drawGun(ctx, e, env, who, list) {
  const G = gunPose(e, env, who, list), { s, d, k, P, t } = G, fl = !!e.flash, m = env.motion;
  if (s === 'defeated') {
    ctx.save(); ctx.translate(e.x, e.y); ctx.scale(k, k); put(ctx, pick(gHeap(who), fl)); turned(ctx, pick(gHead(who, 'dizzy', 1), fl), -25, 25, -0.5, 0.92);
    turned(ctx, pick(gHat(who, 1), fl), -44, 34 - (m ? 26 * Math.abs(Math.sin(Math.min(1, t * 1.6) * Math.PI)) * Math.exp(-t) : 0), -0.62, 0.8);
    for (let i = 0; i < 3; i++) { const a = (m ? t * 2.4 : 0.4) + i * TAU / 3; put(ctx, star(), -34 + Math.cos(a) * 20, -8 + Math.sin(a) * 5); }
    ctx.restore(); return;
  }
  shadow(ctx, e.x + 3, e.y + 32 * k, 27 * k, 7 * k);
  ctx.save(); gunFrame(ctx, e, G);
  if (P[9] > -0.8 || s === 'hit') gunArm(ctx, who, d, -1, P[8], P[9], P[10], fl);   // the far arm goes behind, unless it is crossed over the belly
  for (const q of [-1, 1]) { ctx.save(); ctx.translate(q * 6 + q * G.foot, 6); ctx.rotate(G.step * q * 0.34); put(ctx, pick(gLeg(who, d, q), fl)); ctx.restore(); }
  put(ctx, pick(gBody(who, d), fl));
  const far = P[9] <= -0.8 && s !== 'hit'; put(ctx, pick(gHolster(who, P[12] ? 1 : 0, d), fl), 16, 9); if (who === 'boss') put(ctx, pick(gHolster(who, P[12] || s === 'draw' || s === 'shot' ? 1 : 0, d), fl), -16, 9);
  if (far) gunArm(ctx, who, d, -1, P[8], P[9], P[10], fl);
  gunArm(ctx, who, d, 1, P[5], P[6], P[7], fl);
  ctx.save(); ctx.translate(P[2], -27 + P[3]); ctx.rotate(P[4]); put(ctx, pick(gHead(who, P[11], d), fl)); if (!fl) gunPupils(ctx, e, env, G); turned(ctx, pick(gHat(who, d), fl), 1 + P[13], -29 + P[14], P[15]); ctx.restore();
  if (Math.cos(P[6]) < -0.3) gunArm(ctx, who, d, 1, P[5], P[6], P[7], fl, true);   // a raised glove passes in front of the hat
  if (s === 'tired') for (const [x, y] of [[-20, -52], [24, -44]]) { const q = m ? (t * 1.4 + x) % 1 : 0.4; fillEll(ctx, x + Math.sign(x) * q * 9, y + q * 14, 2.4, 3.6, '#ffe2d2'); }
  ctx.restore();
}
function gunPupils(ctx, e, env, G) {
  const f = G.P[11]; if (f === 'hurt' || f === 'dizzy') return;
  const [lx, ly] = lookOf(e, env, G.d, 45 * G.k), hot = f === 'glare' || f === 'wide', c = pupilSprite(f === 'wide' ? 4.6 : GER, hot ? '#d81838' : INK);
  for (const [x, y] of GEYE) put(ctx, c, x + lx * 2.2, y + (f === 'calm' || f === 'tired' ? 1.8 : 0.8) + ly * 2);
}
const DUELING = new Set(['stare', 'twitch', 'bluff', 'draw', 'shot']);
function gunTell(ctx, e, env, who, list) {
  const G = gunPose(e, env, who, list), { s, d, k, P, t } = G, m = env.motion;
  if (s === 'defeated') return;
  if (!e.flash) {
    ctx.save(); gunFrame(ctx, e, G);
    if (!e.dusty) {   // the whole figure stands out of the dark: coat tails, legs and sleeves get a light edge
      ctx.globalAlpha = 0.85; for (const q of [-1, 1]) turned(ctx, edgeOf(gLeg(who, d, q)), q * 6 + q * G.foot, 6, G.step * q * 0.34); put(ctx, edgeOf(gBody(who, d), 9));
      for (const [q, a] of [[-1, P[8]], [1, P[5]]]) { ctx.save(); ctx.translate(q * SHX, SHY); if (q < 0) ctx.scale(-1, 1); ctx.rotate(-a); put(ctx, edgeOf(gUpper(who, d * q))); ctx.restore(); }
      ctx.globalAlpha = 0.34; put(ctx, gBody(who, d)); for (const q of [-1, 1]) put(ctx, gHolster(who, P[12] ? 1 : 0, d), q * 16, 9); ctx.globalAlpha = 1;
    }
    ctx.save(); ctx.translate(P[2], -27 + P[3]); ctx.rotate(P[4]);
    if (!e.dusty) { ctx.globalAlpha = 0.42; put(ctx, gHead(who, P[11], d)); ctx.globalAlpha = 1; } if (P[11] !== 'hurt') { put(ctx, gGlow(who, P[11])); gunPupils(ctx, e, env, G); }
    if (!e.dusty) { turned(ctx, gHat(who, d), 1 + P[13], -29 + P[14], P[15]); ctx.globalAlpha = 0.75; turned(ctx, gHatRim(who, d), 1 + P[13], -29 + P[14], P[15]); } ctx.restore();
    ctx.globalAlpha = DUELING.has(s) || s.startsWith('warn') ? 1 : 0.5; gunArm(ctx, who, d, 1, P[5], P[6], P[7], false, true); if (s.includes('Fan') || s === 'fan') gunArm(ctx, who, d, -1, P[8], P[9], P[10], false, true); ctx.globalAlpha = 1;
    ctx.restore();
  }
  const X = (x) => e.x + x * k * d, Y = (y) => e.y + y * k;
  if (s === 'twitch') { const q = m ? 0.8 + 0.6 * Math.exp(-t * 6) : 1; turned(ctx, glint(), X(36), Y(-9), m ? t * 2 : 0.3, 1.25 * k * q); }
  if (s === 'shot') { const c = Math.cos(P[0]), n = Math.sin(P[0]); muzzle(ctx, X(SHX * c + 57 * n), Y(33 + SHX * n - 57 * c), e.facing || 0, 80 * k, k, m ? t : 0.05); };
}
/** Ink and paper instead of fire. */
const splat = () => spr('ws|splat', 26, (g) => { toon(g, (q) => { for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, r = [22, 11, 16, 10, 20, 12][i % 6]; q.lineTo(Math.cos(a) * r, Math.sin(a) * r); } q.closePath(); }, SIGN.danger, { cx: 0, cy: 0, rx: 19, ry: 19 }); fillEll(g, 2, 1, 6, 5, '#fff1e6'); });
function muzzle(ctx, x, y, a, d, k, t) { const q = clamp01(t * 5); if (q >= 1) return; ctx.globalAlpha = 1 - q * 0.7; turned(ctx, splat(), x + Math.cos(a) * d, y + Math.sin(a) * d, a, k * (0.8 + q * 0.7)); ctx.globalAlpha = 1; }

export const drawGunslinger = (ctx, e, env) => drawGun(ctx, e, env, 'slinger', SLINGER_STATES);
export const drawGunslingerTell = (ctx, e, env) => gunTell(ctx, e, env, 'slinger', SLINGER_STATES);
export const drawFastestPen = (ctx, e, env) => drawGun(ctx, e, env, 'boss', PEN_STATES);
/** warnFan, fan: where its pages will still fly · warnBlot, blot: the ink's circle · warnLasso, lasso: the line of the throw. Each stays up while it can hurt. */
export function drawFastestPenTell(ctx, e, env) {
  const s = stateOf(e, PEN_STATES), k = (e.r || 34) / 34, t = e.t || 0, q = clamp01(e.k ?? t * 2), a = e.facing || 0, R = e.range || 170, m = env.motion, d = dirOf(e), top = e.y - 104 * k, warn = s.startsWith('warn'), full = warn ? q : 1, g = e.grow || 0;
  if (s === 'warnFan' || s === 'fan') spare(ctx, env, () => {
    ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(a); const F = e.fans || FANS; for (let i = 0; i < (e.nFans ?? F.length); i++) area(ctx, (u) => fanPath(ctx, F[i][0], F[i][1], 40 * k, mix(40 * k, R, u), e.half ?? 14), full);
    if (warn) for (const f of e.rays || RAYS) { ctx.save(); ctx.rotate(f); stroke(ctx, [[40 * k, 0], [mix(40 * k, R, q), 0]], SIGN.danger, 3); ctx.restore(); } ctx.restore();
  });
  if (s === 'warnBlot' || s === 'blot') {
    const tx = e.tx ?? e.x + Math.cos(a) * R, ty = e.ty ?? e.y + Math.sin(a) * R, B = e.blot || 46, u = clamp01((q - THROW) / (1 - THROW));
    spare(ctx, env, () => { area(ctx, (v) => ctx.arc(tx, ty, (B + g) * v, 0, TAU), full); if (s === 'blot') put(ctx, splat(), tx, ty, B / 22); else if (!m || !u) put(ctx, drop(), tx, ty, 1); });
    if (warn && m && u) turned(ctx, bottle(), mix(e.x + 30 * d * k, tx, u), mix(e.y - 50 * k, ty, u) - 90 * Math.sin(u * Math.PI), u * 9, k);
  }
  if (s === 'warnLasso' || s === 'lasso') {
    const spin = m ? t * 13 : 0.6, hx = e.x + 17 * d * k, hy = e.y - 56 * k, w = e.half ?? 14, fly = warn ? shoot(q) : 1;
    spare(ctx, env, () => {
      strip(ctx, e.x, e.y, a, 0, R, w + g, full);
      if (fly) { const D = (R - w) * fly, lx = e.x + Math.cos(a) * D, ly = e.y + Math.sin(a) * D; for (const [c, z] of [[INK, 9], ['#ff9aa8', 4.6]]) { stroke(ctx, [[hx, e.y - 20 * k], [lx - Math.cos(a) * w, ly - Math.sin(a) * w]], c, z * k); ring(ctx, lx, ly, w, c, z * k); } }
    });
    if (!fly) for (const [c, z] of [[INK, 8], ['#ff9aa8', 4]]) { ctx.strokeStyle = c; ctx.lineWidth = z * k; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(spin) * 30 * k, hy - 26 * k + Math.sin(spin) * 9 * k); ctx.stroke(); ctx.beginPath(); ctx.ellipse(hx, hy - 26 * k, 34 * k, 11 * k, Math.sin(spin) * 0.1, 0, TAU); ctx.stroke(); }
  }
  if (warn || s === 'fan' || s === 'blot' || s === 'lasso') spare(ctx, env, () => gunTell(ctx, e, env, 'boss', PEN_STATES)); else gunTell(ctx, e, env, 'boss', PEN_STATES);
  if (warn) bang(ctx, e.x - 34 * d * k, top + 12 * k, 1.3 * k);
}
const FANS = [[-0.36, 0.36]], RAYS = [-0.36, 0, 0.36];
const bottle = () => sprAt('ws|bottle', 18, 0, 34, (g) => { tBox(g, -11, 23, 22, 20, 4, '#ff5c7e'); tBox(g, -5, 40, 10, 8, 2, '#ffe2d2'); });
const drop = () => spr('ws|drop', 13, (g) => toon(g, (q) => { q.moveTo(0, -10); q.bezierCurveTo(3, -4, 8, 0, 7, 4); q.bezierCurveTo(6, 11, -6, 11, -7, 4); q.bezierCurveTo(-8, 0, -3, -4, 0, -10); q.closePath(); }, SIGN.danger, { cx: 0, cy: 1, rx: 7, ry: 9 }, undefined, 3.6));

// ======================================================================
// Tumblepage: a ball of loose pages that rolls and grows. Units: ball radius 16. The face stays upright while the paper turns
// ======================================================================
const T = COL.tumble;
const tumbleSize = (e) => Math.max(1, Math.min(3, Math.round(e.size || ((e.r || 10) < 13 ? 1 : (e.r || 10) < 20 ? 2 : 3))));
const tFringe = (n) => spr(`wt|fringe|${n}`, 28, (g) => {   // whole sheets sticking out at all angles, each one bent
  const N = [5, 7, 10][n - 1];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU + ((i * 37) % 11) * 0.06, w = 7 + ((i * 5) % 4), far = 15 + ((i * 7) % 5) * 1.5, sk = ((i * 3) % 5) - 2, L = [Math.cos(LIGHT - a), Math.sin(LIGHT - a)];
    g.save(); g.rotate(a); tPoly(g, [[2, -w], [far - 1, -w + sk], [far + 3, w * 0.5 + sk], [far - 3, w + 1], [2, w]], i % 3 === 1 ? T.back : T.page, L, 3.4); stroke(g, [[far - 1, -w + sk], [far - 4, w * 0.2], [far - 3, w + 1]], T.back, 1.6); for (const y of [-3.6, 0, 3.6]) stroke(g, [[8, y], [far - 4.6, y + sk * 0.3]], T.line, 1.2); g.restore();
  }
});
const tBall = () => spr('wt|ball', 18, (g) => { tPoly(g, [[-12, -6], [-6, -13], [3, -12.4], [11, -9], [13, 1], [10, 9.6], [2, 13], [-7, 11.6], [-13, 5]], T.core); stroke(g, [[-12, -6], [-7, -7.6], [-6, -13]], '#c9705e', 1.6); stroke(g, [[13, 1], [8.6, 7], [10, 9.6]], '#c9705e', 1.6); });
const tCrease = () => spr('wt|crease', 14, (g) => { for (const p of [[[-9, -5], [-3, -9]], [[6, -8], [10, -1]], [[8, 6], [2, 10]], [[-9, 4], [-5, 9]]]) stroke(g, p, '#c2485e', 1.6); });
const tFace = (n, f) => spr(`wt|face|${n}|${f}`, 15, (g) => {
  const E = [[-4.8, -2], [4.8, -2]], r = f === 'mad' ? 4.8 : 4.4;
  E.forEach(([x, y], i) => { if (f === 'hurt') return wince(g, x, y, i ? -0.8 : 0.8); if (f === 'dizzy') return cross(g, x, y, 3); eyeWhite(g, x, y, r); if (f === 'mad') lids(g, x, y, r, 0.28, -0.45, i ? 1 : -1, '#f08a74'); });
  if (f === 'mad' && n > 1) { g.fillStyle = INK; g.beginPath(); g.roundRect(-6, 4, 12, 6.4, 3); g.fill(); g.fillStyle = '#fff1e6'; for (const x of [-4, 0, 4]) { g.beginPath(); g.moveTo(x - 1.8, 4.4); g.lineTo(x + 1.8, 4.4); g.lineTo(x, 8); g.fill(); } } else if (f === 'hurt' || f === 'dizzy') stroke(g, [[-4, 7], [-1.4, 5.4], [1.4, 7], [4, 5.4]], INK, 1.8); else stroke(g, [[-2.6, 5.6], [0, 6.6], [2.6, 5.6]], INK, 1.9);
});
const tPage = () => spr('wt|page', 10, (g) => { tPoly(g, [[-6, -5], [5, -7], [7, 4], [-5, 7]], T.page, undefined, 3); stroke(g, [[-3, -1.6], [3, -2.8]], T.line, 1.2); stroke(g, [[-3, 2], [3, 1]], T.line, 1.2); });
export function drawTumblepage(ctx, e, env) {
  const s = stateOf(e, TUMBLE_STATES), n = tumbleSize(e), r = (e.r || 10) / 16, t = e.t || 0, m = env.motion, fl = !!e.flash, time = env.time + (e.seed || 0), q = clamp01(e.k ?? t * 2), dir = Math.cos(e.facing || 0) < 0 ? -1 : 1;
  shadow(ctx, e.x + 2, e.y + 15 * r, 17 * r, 5 * r);
  if (s === 'defeated') { for (let i = 0; i < 3 + n * 2; i++) { const a = i * 2.4, D = (8 + i * 3.4) * r * (m ? ease(clamp01(t * 4)) : 1); turned(ctx, pick(tPage(), fl), e.x + Math.cos(a) * D, e.y + 9 * r + Math.sin(a) * D * 0.5, a, r * 1.05); } ctx.save(); ctx.translate(e.x, e.y + 6 * r); ctx.scale(r, r * 0.8); put(ctx, pick(tBall(), fl), 0, 0, 0.9); if (!fl) put(ctx, tFace(n, 'dizzy')); ctx.restore(); return; }
  let turn = 0.2, hop = 0, sx = 1, sy = 1;
  if (m) {
    if (s === 'idle') { turn = Math.sin(time * 1.7) * 0.2; sy = 1 + Math.sin(time * 3.4) * 0.03; }
    if (s === 'roll') { turn = e.spin ?? time * 5 * dir; hop = Math.abs(Math.sin(time * 5)) * 4; }
    if (s === 'charge') { turn = time * 15 * dir; hop = Math.abs(Math.sin(time * 14)) * 2; }
    if (s === 'warn') { turn = -t * 9 * dir; sx = 1 + 0.12 * q; sy = 1 - 0.16 * q; }
    if (s === 'grow') { const g = 1 + 0.3 * Math.sin(Math.min(1, q) * Math.PI); sx = sy = g; turn = t * 6; }
    if (s === 'hit') { sx = 1 + 0.24 * Math.exp(-t * 8); sy = 1 - 0.24 * Math.exp(-t * 8); }
  } else if (s === 'warn') { sx = 1.12; sy = 0.84; } else if (s === 'grow') sx = sy = 1.14;
  ctx.save(); ctx.translate(e.x + (s === 'warn' && m ? Math.sin(t * 50) * q * 1.4 : 0), e.y - hop * r + 15 * r); ctx.scale(sx * r, sy * r); ctx.translate(0, -15);
  turned(ctx, pick(tFringe(n), fl), 0, 0, turn); put(ctx, pick(tBall(), fl)); if (!fl) { turned(ctx, tCrease(), 0, 0, turn); tumbleFace(ctx, e, env, s, n); }
  if (s === 'grow') for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + (m ? t * 4 : 0.5), D = mix(36, 16, m ? q : 0.3); turned(ctx, tPage(), Math.cos(a) * D, Math.sin(a) * D, a, 0.9); }   // more pages join
  ctx.restore();
}
function tumbleFace(ctx, e, env, s, n) { const f = s === 'hit' ? 'hurt' : s === 'warn' || s === 'charge' ? 'mad' : 'calm'; put(ctx, tFace(n, f)); if (f === 'hurt') return; const [lx, ly] = lookOf(e, env, 1), c = pupilSprite(4.4, f === 'mad' ? '#d81838' : INK); for (const x of [-4.8, 4.8]) put(ctx, c, x + lx * 1.7, -1.6 + ly * 1.6); }
export function drawTumblepageTell(ctx, e, env) {
  const s = stateOf(e, TUMBLE_STATES), r = (e.r || 10) / 16, q = clamp01(e.k ?? (e.t || 0) * 2); if (s === 'defeated') return;
  if (!e.flash) { ctx.save(); ctx.translate(e.x, e.y); ctx.scale(r, r); tumbleFace(ctx, e, env, s, tumbleSize(e)); ctx.restore(); }
  if (s === 'warn') { spare(ctx, env, () => strip(ctx, e.x, e.y, e.facing || 0, 22 * r, 22 * r + 78, 15 * r, q)); bang(ctx, e.x, e.y - 42 * r, 0.7 + r * 0.3); }
}

// ======================================================================
// Rattlespine: a snake of book spines. Units at r = 13; head faces +x
// ======================================================================
const R = COL.rattle;
const rSeg = (i, L8 = 0) => spr(`wr|seg|${i}|${L8}`, 13, (g) => { const a = LIGHT - L8 * TAU / 8; tBox(g, -6.4, -8, 12.8, 16, 2.6, i ? R.b : R.a, [Math.cos(a), Math.sin(a)]); g.fillStyle = R.page; g.fillRect(-1.8, -7, 3.6, 14); stroke(g, [[-4, -4], [-4, 4]], 'rgba(60,8,20,0.35)', 1.3); });
const b8 = (a) => ((Math.round(a / (TAU / 8)) % 8) + 8) % 8;
const rRattle = () => sprAt('wr|rattle', 16, 9, 0, (g) => { for (const [x, w, c] of [[2, 7, R.tail], [9, 6, '#fff1e6'], [15.4, 5, R.tail], [20.6, 3.4, '#fff1e6']]) tBox(g, x - 3, -w, 6, w * 2, 2.4, c); });
const rCoil = () => sprAt('wr|coil', 28, 0, 2, (g) => {   // three rings of spines, seen from the front
  for (const [rx, y, n] of [[21, 13, 7], [17, 5, 6], [12, -2.6, 5]]) for (let i = 0; i < n; i++) { const a = Math.PI * (1 - (i + 0.5) / n), x = Math.cos(a) * rx, h = 11.5; g.save(); g.translate(x, y + Math.sin(a) * 3.4); g.rotate(-Math.cos(a) * 0.32 * -1); tBox(g, -rx * 0.17 - 1.6, -h / 2, rx * 0.34 + 3.2, h, 2.4, (i + (y > 9 ? 0 : 1)) % 2 ? R.b : R.a); g.fillStyle = R.page; g.fillRect(-1.4, -h / 2 + 1, 2.8, h - 2); g.restore(); }
});
const rHead = (mouth, up) => sprAt(`wr|head|${mouth}|${up}`, 24, 6, 0, (g) => {   // an open book for a jaw; up = -1 when it points left and is mirrored
  const L = [Math.cos(LIGHT), Math.sin(LIGHT) * up], o = mouth === 'open' ? 1 : 0;
  if (o) { tPoly(g, [[-6, 4], [22, 14], [18, 20], [-8, 10]], R.b, L); fillEll(g, 6, 5, 9, 6, '#4a0d1a'); stroke(g, [[8, 7], [21, 6], [26, 3]], INK, 4.6); stroke(g, [[8, 7], [21, 6], [26, 3]], '#ff9aa8', 2.2); for (const x of [6, 12]) tPoly(g, [[x, 9 + x * 0.3], [x + 4, 10.4 + x * 0.3], [x + 3, 3 + x * 0.3]], '#fff', L, 2); }
  toon(g, (q) => { q.moveTo(-10, -9); q.quadraticCurveTo(2, -15, 14, o ? -14 : -8); q.lineTo(24, o ? -9 : -1); q.lineTo(22, o ? -2 : 6); q.lineTo(-4, 9); q.quadraticCurveTo(-13, 7, -10, -9); q.closePath(); }, R.a, { cx: 5, cy: -2, rx: 17, ry: 11 }, L);
  if (o) for (const x of [12, 18]) tPoly(g, [[x, -1.6], [x + 4.4, -2.4], [x + 3, 6]], '#fff', L, 2); else stroke(g, [[2, 5.6], [21, 3.4]], INK, 2);
  stroke(g, [[-7, -7], [-9, 6]], R.page, 3); fillEll(g, 20, o ? -7 : 0.4, 1.3, 1.1, INK);
});
const REYE = [3, -7.4];
const rEye = (f) => spr(`wr|eye|${f}`, 10, (g) => { if (f === 'x') return cross(g, 0, 0, 3.6); if (f === 'hurt') return wince(g, 0, 0, 0.9); eyeWhite(g, 0, 0, 5.4); if (f === 'mad') lids(g, 0, 0, 5.4, 0.28, -0.4, -1, '#d0563c'); });
/** Where the head is and which way it points, in units, plus the neck from the coil. */
function rattlePose(e, env) {
  const s = stateOf(e, RATTLE_STATES), t = e.t || 0, m = env.motion, time = env.time + (e.seed || 0), a = e.facing || 0, k = (e.r || 13) / 13, q = clamp01(e.k ?? t * 3), d = dirOf(e);
  let hx = 8 * d, hy = -27, ha = d < 0 ? Math.PI : 0, mouth = 'shut', eye = 'calm', back = 0;
  if (s === 'idle' && m) { hx += Math.sin(time * 1.9) * 2; hy += Math.sin(time * 2.6) * 1.6; }
  if (s === 'warn') { hx = -9 * Math.cos(a); hy = -30 - 3 * Math.sin(a) + (m ? Math.sin(t * 34) * 0.7 : 0); ha = Math.atan2(Math.sin(a) + 0.02, Math.cos(a)); mouth = 'open'; eye = 'mad'; }
  if (s === 'strike') { hx = 0; hy = 0; back = (e.back ?? (e.reach || 130) * q) / k; ha = a; mouth = 'open'; eye = 'mad'; }
  if (s === 'slither') { const w = Math.sin(m ? time * 9 : 1) * 2; hx = 2 * Math.cos(a) - Math.sin(a) * w; hy = 2 * Math.sin(a) + Math.cos(a) * w; ha = a; }
  if (s === 'hit') { hx = -14 * d; hy = -24; ha += -0.7 * d; mouth = 'open'; eye = 'hurt'; if (m) hy -= 5 * Math.exp(-t * 6); }
  return { s, t, m, time, a, k, q, d, hx, hy, ha, mouth, eye, back };
}
function rattleHead(ctx, e, env, G, only) {
  const f = Math.cos(G.ha) < -0.001 ? -1 : 1;
  ctx.save(); ctx.translate(G.hx, G.hy); ctx.rotate(G.ha); ctx.scale(1, f); if (!only) put(ctx, pick(rHead(G.mouth, f), !!e.flash));
  if (!e.flash) { put(ctx, rEye(G.eye), REYE[0], REYE[1]); if (G.eye !== 'hurt') put(ctx, pupilSprite(5.4, G.eye === 'mad' ? '#d81838' : INK), REYE[0] + 1.8, REYE[1] + 0.8); } ctx.restore();
}
const seg = (ctx, x, y, a, i, s, fl) => turned(ctx, pick(rSeg(i % 2, b8(a)), fl), x, y, a, s);
export function drawRattlespine(ctx, e, env) {
  const G = rattlePose(e, env), { s, t, m, time, a, k, d } = G, fl = !!e.flash;
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(k, k);
  if (s === 'slither') {   // stretched out behind the head, waving
    const w = (i) => Math.sin((m ? time * 9 : 1) - i * 0.95) * (2 + i * 0.7), c = Math.cos(a), n = Math.sin(a), at = (i) => [-c * i * 9.4 - n * w(i), -n * i * 9.4 + c * w(i)];
    for (let i = 0; i < 6; i++) { const p = at(i); shadow(ctx, p[0], p[1] + 9, 8, 4, 0.3); }
    const z = at(6), y = at(5); turned(ctx, pick(rRattle(), fl), y[0], y[1], Math.atan2(z[1] - y[1], z[0] - y[0]), 0.8);
    for (let i = 5; i >= 1; i--) { const p = at(i), o = at(i - 1); seg(ctx, p[0], p[1], Math.atan2(o[1] - p[1], o[0] - p[0]), i, 1 - i * 0.05, fl); }
    rattleHead(ctx, e, env, G); ctx.restore(); return;
  }
  const ox = -Math.cos(a) * G.back, oy = -Math.sin(a) * G.back;   // a strike: the head is the hitbox and goes ahead, the coil stays where it began
  shadow(ctx, 2 + ox, 18 + oy, 27, 7);
  if (s === 'defeated') {   // shelved: the spines fall into a neat row, the head on top
    for (let i = 0; i < 5; i++) seg(ctx, -22 + i * 11, 12 + (i % 2), i === 4 ? 0.5 : 0, i, 1, fl); turned(ctx, pick(rRattle(), fl), 28, 14, 0.7, 0.8);
    ctx.save(); ctx.translate(-8, -3); ctx.rotate(0.12); put(ctx, pick(rHead('shut', 1), fl)); if (!fl) put(ctx, rEye('x'), REYE[0], REYE[1]); ctx.restore(); ctx.restore(); return;
  }
  const shake = s === 'warn' && m ? Math.sin(t * 70) * 0.35 : s === 'idle' && m ? Math.sin(time * 3) * 0.08 : 0; turned(ctx, pick(rRattle(), fl), ox - 17 * d, oy - 2, -Math.PI / 2 - 0.35 * d + shake, s === 'warn' ? 1.15 : 0.95);
  put(ctx, pick(rCoil(), fl), ox, oy);
  const bx = ox, by = oy - (s === 'strike' ? 0 : 5), D = Math.hypot(G.hx - bx, G.hy - by), n = Math.max(2, Math.min(12, Math.round(D / 11))), na = Math.atan2(G.hy - by, G.hx - bx);
  for (let i = 0; i < n; i++) { const u = (i + 0.35) / n, side = s === 'strike' ? 0 : Math.sin(u * Math.PI) * 5 * d; seg(ctx, mix(bx, G.hx, u) + side, mix(by, G.hy, u), na, i, 0.9, fl); }
  rattleHead(ctx, e, env, G); ctx.restore();
}
export function drawRattlespineTell(ctx, e, env) {
  const G = rattlePose(e, env), { s, t, m, k, a, q, d } = G, W = e.reach || 130; if (s === 'defeated') return; const hot = s === 'warn' || s === 'strike', head = () => { ctx.save(); ctx.translate(e.x, e.y); ctx.scale(k, k); rattleHead(ctx, e, env, G, !hot); ctx.restore(); };
  if (hot) spare(ctx, env, () => { strip(ctx, e.x, e.y, a, 0, Math.max(0, W - G.back * k), e.half ?? 20 * k, s === 'warn' ? q : 1); head(); }); else if (s !== 'hit') head();
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(k, k);
  if (s === 'warn') for (const f of [-1, 1]) for (let i = 0; i < 2; i++) { const o = 13 + i * 6 + (m ? Math.sin(t * 40) * 1.4 : 0); ctx.lineCap = 'round'; for (const [c, w] of [[INK, 5.4], [SIGN.danger, 2.6]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(-20 * d, -16, o, f < 0 ? Math.PI - 0.5 : -0.5, f < 0 ? Math.PI + 0.5 : 0.5); ctx.stroke(); } }   // the rattle, for the ears you may have switched off
  ctx.restore(); if (s === 'warn') bang(ctx, e.x, e.y - 60 * k, 0.95 * k);
}

// ======================================================================
// Dust Jacket: a coat with nobody inside. Its eyes are its buttons. Units at r = 15, hem at +18
// ======================================================================
const J = COL.jacket;
const jBody = (d) => sprAt(`wj|body|${d}`, 35, 0, -12, (g) => {
  const L = LV[d];
  toon(g, (q) => { q.moveTo(-14, -37); q.quadraticCurveTo(-19, -10, -24, 16); q.lineTo(-15, 12); q.lineTo(-10, 18); q.lineTo(-3, 12); q.lineTo(3, 18); q.lineTo(9, 12); q.lineTo(16, 18); q.lineTo(24, 14); q.quadraticCurveTo(19, -10, 14, -37); q.closePath(); }, J.coat, { cx: 0, cy: -10, rx: 23, ry: 28 }, L);
  toon(g, (q) => { q.moveTo(-2, -14); q.lineTo(6, 13); q.lineTo(-8, 13); q.closePath(); }, J.lining, { cx: -1, cy: 4, rx: 6, ry: 12 }, L, 3);   // the open front shows lining, no legs
  fillEll(g, 0, -37, 15.6, 6.6, INK); fillEll(g, 0, -36.6, 12.6, 4.6, J.hole); g.fillStyle = '#fff1e6'; g.fillRect(-4, -36, 8, 4);   // nobody: just the label
  for (const s of [-1, 1]) { tPoly(g, [[s * 15, -40], [s * 20, -30], [s * 13, -14], [s * 2, -24], [s * 9, -33]], light(J.coat, 0.3), L); }
  stroke(g, [[-20, 0], [-13, 1]], J.dark, 2.4); stroke(g, [[13, 1], [20, 0]], J.dark, 2.4);
});
const jSleeve = (d) => sprAt(`wj|sleeve|${d}`, 19, 0, 12, (g) => { toon(g, (q) => { q.moveTo(-6, -4); q.quadraticCurveTo(0, -8, 6, -4); q.lineTo(8.6, 25); q.lineTo(-8.6, 25); q.closePath(); }, dark(J.coat, 0.08), { cx: 0, cy: 10, rx: 8, ry: 16 }, LV[d]); fillEll(g, 0, 25, 8.8, 3.8, INK); fillEll(g, 0, 25, 6.2, 2, J.hole); stroke(g, [[-7.4, 19], [7.4, 19]], J.dark, 2.6); });
const jEyes = (f) => sprAt(`wj|eyes|${f}`, 14, 0, -14, (g) => { for (const [i, x] of [-6.6, 6.6].entries()) { if (f === 'hurt') { wince(g, x, -14, i ? -0.9 : 0.9); continue; } if (f === 'x') { cross(g, x, -14, 3.4); continue; } eyeWhite(g, x, -14, 5.2); if (f === 'mad') lids(g, x, -14, 5.2, 0.28, -0.45, i ? 1 : -1, '#c95f42'); } });
const jHeap = () => sprAt('wj|heap', 32, 0, 8, (g) => { toon(g, (q) => { q.moveTo(-28, 17); q.quadraticCurveTo(-22, 2, -6, 6); q.quadraticCurveTo(6, -2, 14, 6); q.quadraticCurveTo(28, 6, 29, 17); q.quadraticCurveTo(14, 23, 0, 18); q.quadraticCurveTo(-14, 24, -28, 17); q.closePath(); }, J.coat, { cx: 0, cy: 12, rx: 28, ry: 11 }); fillEll(g, -13, 9, 8, 3.4, INK); fillEll(g, -13, 9.2, 5.8, 2, J.hole); tPoly(g, [[-6, 5], [5, 1], [8, 10], [-1, 13]], light(J.coat, 0.3)); for (const x of [9, 19]) cross(g, x, 12.6, 2.8); });
//          tall lean sF  sB  rise eyes
const JP = { idle: [1, 0, 0.35, 0.35, 0, 'calm'], walk: [1, 0.12, 0.7, 0.2, 2, 'calm'], warn: [1.1, -0.08, 2.5, 2.5, 6, 'mad'], kick: [0.86, 0.1, 0.95, 0.95, -1, 'mad'], hit: [0.92, -0.3, 1.9, 1.6, 2, 'hurt'] };
function jacketPose(e, env) {
  const s = stateOf(e, JACKET_STATES), t = e.t || 0, m = env.motion, time = env.time + (e.seed || 0), P = (JP[s] || JP.idle).slice(), q = clamp01(e.k ?? t * 2);
  if (m) { const w = Math.sin(time * 2.4); P[4] += w * 1.4; if (s === 'idle') { P[2] += w * 0.12; P[3] += w * 0.12; } if (s === 'walk') { const h = Math.sin(time * 6); P[2] += h * 0.4; P[3] -= h * 0.4; P[1] += h * 0.04; } if (s === 'warn') { P[2] += Math.sin(t * 40) * 0.08 * q; P[3] -= Math.sin(t * 40) * 0.08 * q; } if (s === 'kick') P[0] -= 0.12 * Math.exp(-t * 8); if (s === 'hit') P[1] -= 0.2 * Math.exp(-t * 6); }
  return { s, t, m, P, d: dirOf(e), k: (e.r || 15) / 15, q };
}
const jFrame = (ctx, e, { P, d, k }) => { ctx.translate(e.x, e.y - P[4] * k); ctx.scale(k * d, k); ctx.translate(0, 18); ctx.rotate(P[1]); ctx.scale(2 - P[0], P[0]); ctx.translate(0, -18); };
function jFace(ctx, e, env, G) { put(ctx, jEyes(G.P[5])); if (G.P[5] === 'hurt') return; const [lx, ly] = lookOf(e, env, G.d, 14), c = pupilSprite(5.2, G.P[5] === 'mad' ? '#d81838' : INK); for (const x of [-6.6, 6.6]) put(ctx, c, x + lx * 2, -13.4 + ly * 2); }
export function drawDustJacket(ctx, e, env) {
  const G = jacketPose(e, env), { s, P, d, k } = G, fl = !!e.flash;
  shadow(ctx, e.x + 2, e.y + 19 * k, 22 * k, 6 * k);
  if (s === 'defeated') { put(ctx, pick(jHeap(), fl), e.x, e.y, k); return; }
  ctx.save(); jFrame(ctx, e, G); const arm = (q, a) => { ctx.save(); ctx.translate(q * 13, -30); ctx.rotate(-q * a); put(ctx, pick(jSleeve(d), fl)); ctx.restore(); };
  arm(-1, P[3]); put(ctx, pick(jBody(d), fl)); arm(1, P[2]); if (!fl) jFace(ctx, e, env, G); ctx.restore();
}
export function drawDustJacketTell(ctx, e, env) {
  const G = jacketPose(e, env), { s, k, q } = G; if (s === 'defeated') return;
  if (!e.flash) { ctx.save(); jFrame(ctx, e, G); jFace(ctx, e, env, G); ctx.restore(); }
  if (s === 'warn') spare(ctx, env, () => { const D = e.range || 70; ring(ctx, e.x, e.y, D, INK, 5); ctx.setLineDash([10, 8]); ring(ctx, e.x, e.y, D, SIGN.haze, 3); ctx.setLineDash([]); ctx.globalAlpha = 0.16; fillEll(ctx, e.x, e.y, D * q, D * q, SIGN.haze); ctx.globalAlpha = 1; });   // dust hides, it does not hurt: never red
  if (s === 'warn') bang(ctx, e.x, e.y - 74 * k, 0.95 * k);
}
const puff = (i) => spr(`wj|puff${i}`, 42, (g) => { const c = ['#8f9486', '#7f877c', '#9ea294'][i]; for (let j = 0; j < 7; j++) { const a = j * 0.9 + i, D = j ? 17 : 0; fillEll(g, Math.cos(a) * D, Math.sin(a) * D, 20, 18, dark(c, 0.2)); } for (let j = 0; j < 7; j++) { const a = j * 0.9 + i, D = j ? 16 : 0; fillEll(g, Math.cos(a) * D - 1.6, Math.sin(a) * D - 2.4, 17.6, 15.6, c); } g.strokeStyle = light(c, 0.28); g.lineWidth = 2; for (const [x, y] of [[-14, -14], [8, -16], [-4, 6]]) { g.beginPath(); g.arc(x, y, 9, 3.3, 5.2); g.stroke(); } });
/** Dust hides outlines: 9 puffs, 88% solid in the middle of its life. Draw it after the enemies and before hazards, books and the player. */
export function drawDustCloud(ctx, o, env) {
  const q = clamp01(o.k ?? 0.3), D = o.R || 90, m = env.motion, sd = o.seed || 0, f0 = o.fadeAt ?? 0.65, a0 = 0.88 * (q > f0 ? 1 - (q - f0) / (1 - f0) : 1); if (a0 <= 0) return;
  ctx.globalAlpha = a0; const open = o.open ?? (m ? ease(clamp01(q * 6)) : 1);
  for (let i = 0; i < 9; i++) { const a = i * 2.4 + sd, r = i ? D * 0.62 * Math.sqrt(i / 8) * open : 0, w = m ? Math.sin(env.time * 1.3 + i) * 3 : 0; put(ctx, puff(i % 3), o.x + Math.cos(a) * r + w, o.y + Math.sin(a) * r * 0.86, (D / 84) * (0.55 + 0.45 * open)); }
  ctx.globalAlpha = 1;
}

// ======================================================================
// Paper Vulture: folded from the obituary page. Units at r = 13. x, y is the shadow on the floor, the bird flies above it
// ======================================================================
const V = COL.vulture;
const vWing = (d) => sprAt(`wv|wing|${d}`, 25, 21, 0, (g) => { const L = LV[d]; tPoly(g, [[0, -6], [16, -12], [42, -4], [34, 2], [36, 9], [25, 6], [25, 14], [14, 8], [11, 14], [0, 6]], V.wing, L); tPoly(g, [[1, -5], [16, -11], [40, -4], [16, -1]], V.wingLight, L, 2); stroke(g, [[16, -1], [25, 5]], dark(V.wing, 0.3), 1.6); stroke(g, [[8, 0], [13, 7]], dark(V.wing, 0.3), 1.6); });
const vBody = (claw) => sprAt(`wv|body|${claw}`, 25, 0, 5, (g) => {
  tPoly(g, [[-6, 8], [6, 8], [9, 22], [3, 18], [0, 24], [-3, 18], [-9, 22]], dark(V.wing, 0.12));   // tail, a fan of folded strips
  if (claw) for (const x of [-6, 6]) { stroke(g, [[x, 10], [x * 1.3, 18]], INK, 5); stroke(g, [[x, 10], [x * 1.3, 18]], V.beak, 2.4); for (const o of [-4, 0, 4]) { stroke(g, [[x * 1.3, 18], [x * 1.3 + o, 24]], INK, 4.4); stroke(g, [[x * 1.3, 18], [x * 1.3 + o, 24]], V.beak, 2); } }
  tPoly(g, [[-10, -9], [0, -13], [10, -9], [9, 7], [0, 14], [-9, 7]], V.body); for (const y of [-1, 4]) stroke(g, [[-5, y], [5, y]], '#ffc2c8', 1.4);
  tPoly(g, [[-12, -9], [-8, -15], [-4, -11], [0, -16], [4, -11], [8, -15], [12, -9], [7, -4], [0, -6], [-7, -4]], V.ruff);
});
const vHead = (f, d) => sprAt(`wv|head|${f}|${d}`, 17, 3, -3, (g) => {
  const L = LV[d]; toon(g, (q) => { q.moveTo(6, 0); q.quadraticCurveTo(17, -2, 15.4, 10); q.quadraticCurveTo(11, 5, 4, 5); q.closePath(); }, V.beak, { cx: 10, cy: 3, rx: 6, ry: 6 }, L, 3.6);
  tEll(g, 0, -4, 9.6, 9, V.head, L); stroke(g, [[-3, -13], [-6, -17]], INK, 2); stroke(g, [[0, -13], [0, -18]], INK, 2);
  for (const [i, x] of [-2.6, 5].entries()) { if (f === 'hurt') wince(g, x, -4.6, i ? -0.7 : 0.7); else if (f === 'x') cross(g, x, -4.6, 2.6); else { eyeWhite(g, x, -4.6, 4.2); if (f === 'mad') lids(g, x, -4.6, 4.2, 0.28, -0.42, i ? 1 : -1, dark(V.head, 0.2)); else lids(g, x, -4.6, 4.2, 0.3, 0.1, i ? 1 : -1, dark(V.head, 0.14)); } }
});
const loot = () => spr('wv|loot', 14, (g) => { tEll(g, 0, 2, 9, 8.4, '#c65a48'); stroke(g, [[-4, -6], [4, -6]], INK, 5); stroke(g, [[-4, -6], [4, -6]], '#ffe2d2', 2.4); coinFace(g, -5, -9, 4.4); coinFace(g, 4, -10, 4.4); });
function coinFace(g, x, y, r) { fillEll(g, x, y, r + 1.3, r + 1.3, INK); fillEll(g, x, y, r, r, GOLD); fillEll(g, x - r * 0.25, y - r * 0.3, r * 0.3, r * 0.3, '#fff6cf'); }
const vHeap = () => sprAt('wv|heap', 30, 0, 6, (g) => { for (const q of [-1, 1]) tPoly(g, [[0, 4], [q * 14, -2], [q * 27, 8], [q * 20, 11], [q * 17, 16], [q * 6, 14]], V.wing); tEll(g, 0, 9, 10, 8, V.body); tPoly(g, [[-10, 3], [-6, -3], [0, 0], [6, -3], [10, 3], [0, 6]], V.ruff); });
/** How high the bird is above its shadow, in px. The game can use it to order drawing. */
export function vultureHeight(e, env) { const s = stateOf(e, VULTURE_STATES), k = (e.r || 13) / 13, t = e.t || 0, q = clamp01(e.k ?? t * 2); if (s === 'defeated') return 0; if (s === 'dive') return (env.motion ? 6 + 40 * Math.abs(1 - 2 * q) : 8) * k; if (s === 'warn') return 54 * k; if (s === 'hit') return 30 * k; return (46 + (env.motion ? Math.sin((env.time + (e.seed || 0)) * 2.4) * 3 : 0)) * k; }
function vPose(e, env) {
  const s = stateOf(e, VULTURE_STATES), t = e.t || 0, m = env.motion, time = env.time + (e.seed || 0); let flap = -0.1, tilt = 0.16 * Math.cos(e.facing || 0);
  if (m) flap = s === 'circle' ? Math.sin(time * 2.4) * 0.14 - 0.08 : s === 'glide' ? Math.sin(time * 7) * 0.4 : s === 'warn' ? Math.sin(t * 22) * 0.5 : s === 'flee' ? Math.sin(time * 13) * 0.55 : s === 'hit' ? 0.7 : -1;
  if (s === 'dive') { flap = -0.95; } else if (!m && s === 'warn') flap = -0.7; else if (!m && s === 'flee') flap = 0.45; else if (!m && s === 'hit') flap = 0.7;
  if (s === 'hit') tilt = m ? t * 7 : 0.6;
  return { s, t, m, flap, tilt, h: vultureHeight(e, env), k: (e.r || 13) / 13, d: dirOf(e), f: s === 'hit' ? 'hurt' : s === 'warn' || s === 'dive' ? 'mad' : 'calm' };
}
function vFace(ctx, e, env, G, only) { ctx.save(); ctx.scale(G.d, 1); ctx.translate(2, -14); if (!only || G.f !== 'hurt') put(ctx, pick(vHead(G.f, G.d), !!e.flash)); if (!e.flash && G.f !== 'hurt') { const c = pupilSprite(4.2, G.f === 'mad' ? '#d81838' : INK), [lx, ly] = lookOf(e, env, G.d, G.h); for (const x of [-2.6, 5]) put(ctx, c, x + lx * 1.5, -4 + ly * 1.5); } ctx.restore(); }
export function drawVulture(ctx, e, env) {
  const G = vPose(e, env), { s, k, h, flap, tilt, t, m } = G, fl = !!e.flash, z = 1 - h / k / 120;
  if (s === 'defeated') { shadow(ctx, e.x, e.y + 12 * k, 26 * k, 7 * k); put(ctx, pick(vHeap(), fl), e.x, e.y, k); turned(ctx, pick(vHead('x', 1), fl), e.x - 3 * k, e.y + 2 * k, 0.5, k); if (m && t < 0.7) for (let i = 0; i < 3; i++) turned(ctx, tPage(), e.x + (i - 1) * 24 * k, e.y - 20 * k + t * 40, t * 4 + i, 0.6 * k); return; }
  // its shadow is a bird too, so you can follow it without looking up
  if (!e.air) { ctx.save(); ctx.translate(e.x, e.y); ctx.scale(k * z, k * z * 0.62); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); const w = 38 * Math.cos(flap); ctx.moveTo(0, -9); ctx.lineTo(w * 0.5, -13); ctx.lineTo(w, -2); ctx.lineTo(w * 0.6, 9); ctx.lineTo(7, 8); ctx.lineTo(0, 20); ctx.lineTo(-7, 8); ctx.lineTo(-w * 0.6, 9); ctx.lineTo(-w, -2); ctx.lineTo(-w * 0.5, -13); ctx.closePath(); ctx.fill(); ctx.restore(); }
  ctx.save(); ctx.translate(e.x, e.y - h); ctx.scale(k, k); ctx.rotate(tilt);
  for (const q of [-1, 1]) { ctx.save(); ctx.scale(q, 1); ctx.translate(7, -5); ctx.rotate(flap); put(ctx, pick(vWing(q), fl)); ctx.restore(); }
  put(ctx, pick(vBody(s === 'warn' || s === 'dive' || s === 'flee' ? 1 : 0), fl)); if (s === 'flee') put(ctx, loot(), 0, 28); vFace(ctx, e, env, G); ctx.restore();
}
export function drawVultureTell(ctx, e, env) {
  const G = vPose(e, env), { s, k, h, tilt } = G, q = clamp01(e.k ?? (e.t || 0) * 2); if (s === 'defeated') return;
  if (!e.flash) { ctx.save(); ctx.translate(e.x, e.y - h); ctx.scale(k, k); ctx.rotate(tilt); ctx.globalAlpha = s === 'warn' || s === 'dive' ? 1 : 0.8; vFace(ctx, e, env, G, true); ctx.globalAlpha = 1; if (s === 'flee') put(ctx, loot(), 0, 28); ctx.restore(); }
  if (s === 'warn' || s === 'dive') { const x = e.tx ?? e.x, y = e.ty ?? e.y, w = s === 'warn' ? mix(42, 20, env.motion ? q : 0.6) * k : 20 * k; if (q < 0.5 || s === 'warn') for (const [c, z] of [[INK, 6], [SIGN.edge, 3.4]]) ring(ctx, x, y, w, c, z); }   // round the coin it is after: it steals, it does not hurt
  if (s === 'warn') bang(ctx, e.x + 30 * k, e.y - h - 26 * k, 0.9 * k);
  if (s === 'dive') { ctx.lineCap = 'round'; for (const x of [-9, 9]) stroke(ctx, [[e.x + x * k, e.y - h - 34 * k], [e.x + x * k, e.y - h - 56 * k]], SIGN.danger, 3 * k); }
}

// ======================================================================
// The bell (screen space) and its rings on the floor (world)
// ======================================================================
const BRASS = '#eab53c';
const bellBody = () => sprAt('wb|bell', 36, 0, 24, (g) => {   // hangs from 0,0
  fillEll(g, 0, 50, 8.4, 7.4, INK); fillEll(g, 0, 50, 6, 5, '#b87a1e');
  toon(g, (q) => { q.moveTo(-7, 5); q.bezierCurveTo(-20, 8, -17, 28, -21, 38); q.quadraticCurveTo(-25, 43, -28, 46); q.lineTo(28, 46); q.quadraticCurveTo(25, 43, 21, 38); q.bezierCurveTo(17, 28, 20, 8, 7, 5); q.closePath(); }, BRASS, { cx: 0, cy: 26, rx: 26, ry: 22 });
  stroke(g, [[-21, 37], [21, 37]], '#8c5a14', 2.6); stroke(g, [[-15, 17], [15, 17]], '#8c5a14', 1.8); g.strokeStyle = '#fff3c4'; g.lineWidth = 3; g.beginPath(); g.moveTo(-10, 12); g.quadraticCurveTo(-13, 22, -15, 33); g.stroke();
  tEll(g, 0, 3, 6.4, 5.4, BRASS);
});
const bellYoke = () => sprAt('wb|yoke', 32, 0, 0, (g) => { stroke(g, [[-14, -30], [-14, -4]], INK, 6); stroke(g, [[14, -30], [14, -4]], INK, 6); stroke(g, [[-14, -30], [-14, -4]], '#9db0ac', 2.6); stroke(g, [[14, -30], [14, -4]], '#9db0ac', 2.6); tBox(g, -24, -7, 48, 9, 3, '#4f7274'); });
const pip = (on) => spr(`wb|pip${on}`, 10, (g) => { fillEll(g, 0, 0, 7.6, 7.6, INK); fillEll(g, 0, 0, 5.6, 5.6, on ? GOLD : '#33474a'); if (on) { fillEll(g, 0, 0, 2.6, 2.6, INK); fillEll(g, -2.4, -2.8, 1.5, 1.2, '#fff6cf'); } });
export function drawBell(ctx, x, y, o, env) {
  const s = o.s || 1, m = env.motion, dr = clamp01(o.drop ?? 1), n = Math.max(0, Math.min(3, o.tolls | 0)), tt = o.tt ?? 9, off = m ? (1 - (dr >= 1 ? 1 : 1 - Math.pow(1 - dr, 3))) * -96 : dr > 0 ? 0 : -96;
  if (dr <= 0) return;
  const sw = m && n ? Math.sin(tt * 7.4) * 0.52 * Math.exp(-tt * 1.7) * (n % 2 ? 1 : -1) : 0;
  ctx.save(); ctx.translate(x, y + off * s); ctx.scale(s, s); turned(ctx, bellBody(), 0, 9, sw); put(ctx, bellYoke(), 0, 8);
  if (m && n && tt < 0.5) for (const q of [-1, 1]) for (let i = 0; i < 2; i++) { ctx.globalAlpha = 1 - tt * 2; ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 40, 36 + i * 8 + tt * 24, q < 0 ? Math.PI - 0.4 : -0.4, q < 0 ? Math.PI + 0.4 : 0.4); ctx.stroke(); } ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(7,16,18,0.78)'; ctx.beginPath(); ctx.roundRect(-33, 69, 66, 22, 11); ctx.fill();
  for (let i = 0; i < 3; i++) put(ctx, pip(i < n), (i - 1) * 20, 80, m && i === n - 1 ? 1 + 0.7 * Math.exp(-tt * 7) : 1);
  ctx.restore();
}
export function drawTollRing(ctx, o, env) {
  const k = clamp01(o.k ?? 0.5); if (!env.motion || k >= 1) return; const r = mix(20, o.R || 700, 1 - (1 - k) ** 2);
  ctx.globalAlpha = (1 - k) * 0.9; ring(ctx, o.x, o.y, r, 'rgba(20,10,8,0.5)', 13); ring(ctx, o.x, o.y, r, GOLD, 6); ctx.globalAlpha = (1 - k) * 0.4; ring(ctx, o.x, o.y, Math.max(0, r - 16), GOLD, 3); ctx.globalAlpha = 1;
}
const bankLabel = () => picture('wb|bank', 104, 30, (g) => { toon(g, (q) => { q.roundRect(3, 3, 98, 20, 8); }, '#e9dcff', { cx: 52, cy: 13, rx: 49, ry: 10 }, undefined, 3.6); sign(g, 'BANK NOW', 52, 13.6, 14, '#2a1546', 0, 88); });
export function drawBankNow(ctx, x, y, r, o, env) {
  const p = env.motion ? ((o && o.t) || 0) * 1.5 % 1 : 0.35; ctx.globalAlpha = 1 - p * 0.8; ring(ctx, x, y, r + 5 + p * 13, SIGN.violet, 5); ctx.globalAlpha = 1; ring(ctx, x, y, r + 4, INK, 6); ring(ctx, x, y, r + 4, '#e9dcff', 3.4);
  const s0 = Math.max(0.8, r / 34), s = signScale(14, s0); ctx.drawImage(bankLabel(), x + 24 * s0 - 104 * s, y - r - 34 * s, 104 * s, 30 * s);
}
export function drawEdges(ctx, W, H, k, env) {
  const a = clamp01(env.motion ? k : k > 0 ? 1 : 0); if (!a) return;
  const c = picture('wd|edges', 211, 98, (g) => { g.save(); g.scale(211 / 200, 98 / 200); const q = g.createRadialGradient(100, 100, 52, 100, 100, 138); q.addColorStop(0, 'rgba(4,8,10,0)'); q.addColorStop(0.55, 'rgba(4,8,10,0.62)'); q.addColorStop(1, 'rgba(4,8,10,0.96)'); g.fillStyle = q; g.fillRect(0, 0, 200, 200); g.restore(); }, 1);
  ctx.globalAlpha = a; ctx.drawImage(c, 0, 0, W, H); ctx.globalAlpha = 1;
}
const btnFace = (v) => spr(`wd|btn|${v}`, 44, (g) => {
  if (v === 'shhh') { fillEll(g, 0, 0, 40, 40, INK); fillEll(g, 0, 0, 36, 36, '#4b3a74'); g.strokeStyle = SIGN.violet; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 34, 0, TAU); g.stroke(); sign(g, 'SHHH!', 0, 1, 19, '#fff', 5); return; }
  tEll(g, 0, 0, 38, 38, v === 'now' ? '#f4fffb' : '#3fcdb4'); if (v === 'now') { g.strokeStyle = SIGN.teal; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 33, 0, TAU); g.stroke(); }
  sign(g, 'DRAW', 0, 1, v === 'now' ? 24 : 22, v === 'now' ? '#06312b' : '#ffffff', v === 'now' ? 0 : 6, v === 'now' ? 54 : 60);
});
export function drawDrawButton(ctx, x, y, r, o, env) {
  const m = env.motion, k = m ? clamp01(o.k ?? 1) : (o.k ?? 1) > 0 ? 1 : 0, now = !!o.now && k >= 1, s = r / 38 * (o.pressed ? 0.9 : now ? 1.16 : 1), flip = Math.abs(Math.cos(k * Math.PI));
  if (now) for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39; for (const [c, w] of [[INK, 9], [SIGN.now, 5]]) stroke(ctx, [[x + Math.cos(a) * r * 1.34, y + Math.sin(a) * r * 1.34], [x + Math.cos(a) * r * 1.62, y + Math.sin(a) * r * 1.62]], c, w); }
  ctx.save(); ctx.translate(x, y); ctx.scale(Math.max(0.04, flip), 1); put(ctx, btnFace(k < 0.5 ? 'shhh' : now ? 'now' : 'draw'), 0, 0, s); ctx.restore();
}

// ======================================================================
// The duel: the ring, the hand, the huge book, the result, the bounty, the clean draw
// ======================================================================
const wedge = (on) => sprAt(`wd|wedge${on}`, 13, 0, 0, (g) => tPoly(g, [[-9, -8], [8, 0], [-9, 8]], on ? '#ffffff' : SIGN.mint, undefined, 4));
/** Shape, not only colour: far = a thin ring and a target in four pieces; now = one solid, thick ring with four wedges locked across it (a short extra-thick snap; without movement it is simply thick); late = a thin broken red ring. */
export function drawDuelRing(ctx, o, env) {
  const { x, y } = o, m0 = env.motion, hit = o.hit || 46, band = o.band || 9, r = Math.max(2, o.r ?? hit), now = o.now ?? (!o.stutter && Math.abs(r - hit) <= band), late = !now && r < hit - band, t = o.t || 0, m = env.motion;
  const snap = now ? (m0 ? 16 * Math.exp(-(o.nowT ?? 0.1) * 12) + 3 : 9) : 0;
  if (now) { ring(ctx, x, y, hit, INK, band * 2 + 8 + snap); ring(ctx, x, y, hit, SIGN.teal, band * 2 + 3 + snap); ring(ctx, x, y, hit, '#ffffff', band * 2 - 3 + snap); }
  else for (const [c, w] of [['rgba(8,18,18,0.5)', band * 2 + 5], [late ? 'rgba(255,77,94,0.4)' : 'rgba(143,240,220,0.34)', band * 2]]) for (let i = 0; i < 4; i++) { ctx.lineCap = 'butt'; ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, hit, (i - 0.5) * TAU / 4 + TAU / 8 - 0.5, (i - 0.5) * TAU / 4 + TAU / 8 + 0.5); ctx.stroke(); }   // four pieces with gaps where the wedges will lock in
  const wr = now ? hit : Math.max(r, hit) + band + 17;
  if (!late) for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + TAU / 8, w = o.stutter && m ? Math.sin(t * 40 + i * 2) * 5 : 0; turned(ctx, wedge(now ? 1 : 0), x + Math.cos(a) * (wr + w), y + Math.sin(a) * (wr + w), a + Math.PI, now ? (band * 2 + 26) / 17 : 1); }
  if (now) return;
  if (late) { ctx.setLineDash([9, 8]); ring(ctx, x, y, r, INK, 7); ring(ctx, x, y, r, SIGN.danger, 3.6); ctx.setLineDash([]); return; }
  if (o.stutter) {   // a bluff: the ring breaks into pieces and shakes
    const w = m ? Math.sin(t * 46) * 5 : 5; ctx.setLineDash([r * 0.32, r * 0.2]); ring(ctx, x + w, y, r + 5, INK, 9); ring(ctx, x + w, y, r + 5, SIGN.early, 5); ring(ctx, x - w, y, Math.max(1, r - 6), INK, 6); ring(ctx, x - w, y, Math.max(1, r - 6), SIGN.early, 3); ctx.setLineDash([]); return;
  }
  ring(ctx, x, y, r, INK, 10); ring(ctx, x, y, r, '#ffffff', 5.6);
}

// The close-up, in a 150 x 100 box: a hip, a holstered pen and one very large glove
/**
 * Where the duel fits, in CSS px. g = the middle of the gunslinger, hit = the closing radius, btn = the DRAW button { x, y, r }, hero = the player { x, y } (optional), hw = close-up width.
 * also = other buttons { x, y, r } the close-up must not sit under; keep = rects { x, y, w, h } it must not overlap at all (tipStrip).
 * Returns { r0, hand: { x, y, w, h }, clear }: the biggest start radius that stays on the screen and off the button and the close-up, and a spot for the close-up.
 * clear = false: the button would cover the closing ring, or it leaves the screen, so the game should let the gunslinger step out somewhere else.
 */
/** The bottom middle of the screen, where a tip sits during a duel (game.css `#toast.strip.duel`: at most 44% wide, 44 px off the bottom, up to three lines). */
export const tipStrip = (W, H) => ({ x: W * 0.25, y: H - 130, w: W * 0.5, h: 130 });
export function duelLayout(W, H, g, hit, btn, hero, hw = 150, also = [], keep = []) {
  const pad = 6, tip = 18, w = hw, h = hw * 2 / 3, near = (x, y) => Math.hypot(Math.max(x - g.x, 0, g.x - x - w), Math.max(y - g.y, 0, g.y - y - h)), off = (p, r, x, y) => !p || Math.hypot(Math.max(x - p.x, 0, p.x - x - w), Math.max(y - p.y, 0, p.y - y - h)) >= r;
  const xs = [W - w - pad, g.x + hit + tip, g.x - hit - tip - w, pad], ys = [pad, H - h - pad, g.y - h / 2]; let hand = { x: W - w - pad, y: pad, w, h }, best = -1;
  for (const x0 of xs) for (const y0 of ys) { const x = Math.max(pad, Math.min(W - w - pad, x0)), y = Math.max(pad, Math.min(H - h - pad, y0)), n = near(x, y); if (n < hit + tip * 0.5 || !off(btn, btn.r + pad, x, y) || also.some((a) => !off(a, a.r + pad, x, y)) || !off(hero, 34, x, y) || keep.some((k) => x < k.x + k.w && x + w > k.x && y < k.y + k.h && y + h > k.y)) continue; const v = Math.min(n, hit * 2.4) - (Math.sign(x + w / 2 - g.x) === Math.sign((hero ? hero.x : 0) - g.x) ? hit : 0); if (v > best) { best = v; hand = { x, y, w, h }; } }   // far enough for a wide ring, and on the side away from the player
  const edge = Math.min(g.x, W - g.x, g.y, H - g.y) - pad, b = Math.hypot(btn.x - g.x, btn.y - g.y) - btn.r - pad, r0 = Math.max(hit * 1.25, Math.min(hit * 2.6, edge, b, near(hand.x, hand.y) - pad));
  return { r0, hand, clear: edge >= hit + tip * 0.5 && b >= hit + tip * 0.5 };
}
const bigFinger = (g, pts, w, col) => { stroke(g, pts, INK, w + 5.4); };
function bigHand(g, pose, col) {
  const P = {   // [palm, fingers..., thumb]; the arm comes in from the upper right
    stare: { arm: [[132, -8], [98, 32]], palm: [[96, 36], [86, 44]], f: [[[80, 40], [62, 52], [58, 66]], [[84, 48], [70, 62], [67, 76]], [[91, 52], [81, 67], [79, 80]], [[99, 51], [94, 65], [93, 75]]], th: [[84, 32], [66, 34]] },
    twitch: { arm: [[132, 4], [88, 46]], palm: [[82, 50], [68, 54]], f: [[[72, 44], [50, 43], [48, 50], [62, 52]], [[72, 53], [49, 53], [47, 60], [62, 61]], [[74, 62], [51, 63], [50, 69], [64, 69]], [[78, 70], [56, 72], [57, 77], [68, 76]]], th: [[72, 38], [58, 30]] },
    bluff: { arm: [[146, 74], [108, 54]], palm: [[104, 52], [98, 44]], f: [[[92, 42], [68, 34], [60, 32]], [[93, 34], [76, 16], [70, 10]], [[101, 31], [94, 10], [92, 4]], [[109, 34], [112, 14], [113, 9]]], th: [[96, 54], [80, 66]] },
  }[pose];
  const S = [[P.arm, 25], [P.palm, 27], ...P.f.map((p) => [p, 10.4]), [P.th, 11]];
  for (const [p, w] of S.slice(1)) bigFinger(g, p, w);
  stroke(g, P.arm, INK, 33); stroke(g, P.arm, col.coat, 27); const [a, b] = P.arm, L = Math.hypot(b[0] - a[0], b[1] - a[1]), at = (q) => [mix(b[0], a[0], q), mix(b[1], a[1], q)], n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], cuff = [at(0.02), at(0.46)];
  for (const [p, w] of S.slice(1)) stroke(g, p, col.glove, w);
  tPoly(g, [[cuff[0][0] + n[0] * 12, cuff[0][1] + n[1] * 12], [cuff[0][0] - n[0] * 12, cuff[0][1] - n[1] * 12], [cuff[1][0] - n[0] * 19, cuff[1][1] - n[1] * 19], [cuff[1][0] + n[0] * 19, cuff[1][1] + n[1] * 19]], light(col.boot, 0.25), undefined, 5);
  for (let i = 0; i < P.f.length - 1; i++) { const f = P.f[i], h = P.f[i + 1]; stroke(g, [[(f[0][0] + h[0][0]) / 2, (f[0][1] + h[0][1]) / 2], [(f[1][0] + h[1][0]) / 2, (f[1][1] + h[1][1]) / 2]], INK, 1.8); }
  if (pose === 'bluff') { fillEll(g, 100, 47, 9, 8, '#ffd9c8'); }
}
const closeBack = (who, full) => picture(`wd|back|${who}|${full}`, 150, 100, (g) => {
  const C = COL[who]; g.fillStyle = '#17323c'; g.fillRect(0, 0, 150, 100); fillEll(g, 30, 20, 26, 26, '#e6f2e2'); fillEll(g, 38, 14, 5, 5, '#cfdfd0');
  g.fillStyle = '#0d2026'; g.fillRect(0, 84, 150, 16); for (const [x, w, h] of [[0, 18, 34], [20, 15, 24], [118, 32, 30]]) g.fillRect(x, 84 - h, w, h);
  toon(g, (q) => { q.moveTo(28, 24); q.lineTo(82, 24); q.quadraticCurveTo(92, 66, 96, 108); q.lineTo(14, 108); q.quadraticCurveTo(24, 66, 28, 24); q.closePath(); }, C.vest, { cx: 56, cy: 66, rx: 40, ry: 44 }, undefined, 5);
  tPoly(g, [[8, -8], [38, -8], [32, 40], [22, 110], [-6, 110]], C.coat, undefined, 5);
  stroke(g, [[26, 40], [88, 44]], INK, 17); stroke(g, [[26, 40], [88, 44]], C.band, 11); tBox(g, 32, 33, 15, 15, 3, '#ffe2d2');
  g.save(); g.translate(62, 50); g.rotate(0.08);
  if (full) { toon(g, (q) => q.roundRect(-8, -22, 16, 34, 6), C.pen, { cx: 0, cy: -6, rx: 8, ry: 16 }, undefined, 5); stroke(g, [[5, -17], [5, -3]], '#ffe2d2', 3.4); }
  toon(g, (q) => { q.moveTo(-14, 2); q.lineTo(14, 2); q.lineTo(10, 38); q.quadraticCurveTo(0, 50, -10, 38); q.closePath(); }, C.boot, { cx: 0, cy: 22, rx: 14, ry: 22 }, undefined, 5); if (!full) fillEll(g, 0, 3, 10, 4, INK); g.restore();
}, 2.4);
const closeHand = (who, pose) => picture(`wd|hand|${who}|${pose}`, 150, 100, (g) => bigHand(g, pose, COL[who]), 2.4);
const closePen = (who) => picture(`wd|cpen|${who}`, 150, 100, (g) => { g.save(); g.translate(76, 54); g.rotate(1.75); penShape(g, COL[who].pen, LV[1], 2.1); g.restore(); bigHand(g, 'twitch', COL[who]); }, 2.4);
/** stare: open and still above the pen · twitch: closed ON the pen, white frame, "!" · bluff: empty hand up and away, broken grey frame, "..." · draw: the pen is out. */
export function drawHandClose(ctx, x, y, w, h, o, env) {
  const who = o.who === 'slinger' ? 'slinger' : 'boss', s = HAND_STATES.includes(o.state) ? o.state : 'stare', t = o.t || 0, m = env.motion, q = Math.min(w / 150, h / 100), ox = x + (w - 150 * q) / 2, oy = y + (h - 100 * q) / 2;
  ctx.save(); ctx.translate(ox, oy); ctx.scale(q, q); ctx.beginPath(); ctx.roundRect(0, 0, 150, 100, 10); ctx.save(); ctx.clip();
  ctx.drawImage(closeBack(who, s === 'draw' ? 0 : 1), 0, 0, 150, 100);
  const jx = m ? (s === 'stare' ? Math.sin(t * 5) * 1.4 : s === 'twitch' ? Math.sin(t * 60) * 1.6 : s === 'bluff' ? Math.sin(t * 12) * 3 : -30 * Math.min(1, t * 5) - 4) : s === 'draw' ? -30 : 0, jy = m ? (s === 'stare' ? Math.sin(t * 9) * 1.6 : s === 'draw' ? -14 * Math.min(1, t * 5) : 0) : s === 'draw' ? -14 : 0;
  ctx.drawImage(s === 'draw' ? closePen(who) : closeHand(who, s), jx, jy, 150, 100);
  if (s === 'twitch') turned(ctx, glint(), 62, 24, m ? t * 2 : 0.2, 1.1);
  ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.stroke(); ctx.lineWidth = s === 'twitch' || s === 'draw' ? 5.4 : 3.4; ctx.strokeStyle = s === 'twitch' || s === 'draw' ? '#ffffff' : s === 'bluff' ? SIGN.early : SIGN.mint; if (s === 'bluff') ctx.setLineDash([13, 9]); ctx.stroke(); ctx.setLineDash([]);
  if (s === 'twitch') put(ctx, closeBang(), 132, 24, 1.5); if (s === 'bluff') for (let i = 0; i < 3; i++) { fillEll(ctx, 14 + i * 12, 86, 5.4, 5.4, INK); fillEll(ctx, 14 + i * 12, 86, 3.4, 3.4, SIGN.early); }
  ctx.restore();
}
const closeBang = () => spr('wd|bang', 17, (g) => { const p = [[[-0.5, -11], [0.5, 1]], [[0, 9], [0, 9.2]]]; for (const q of p) stroke(g, q, INK, 11); for (const q of p) stroke(g, q, '#ffffff', 6); });

const bigBook = () => picture('wd|book', 124, 98, (g) => {
  const B = '#3f7fd6'; tBox(g, 10, 14, 104, 76, 7, dark(B, 0.25)); g.fillStyle = '#f7f1de'; g.fillRect(18, 74, 93, 11); for (const y of [77, 80.6]) stroke(g, [[20, y], [109, y]], '#c9c3ae', 1);
  toon(g, (q) => q.roundRect(10, 8, 104, 68, 7), B, { cx: 62, cy: 42, rx: 52, ry: 34 }, undefined, 5.4); g.fillStyle = dark(B, 0.34); g.fillRect(13, 11, 13, 62); stroke(g, [[27, 11], [27, 73]], INK, 2.2);
  g.strokeStyle = '#dff6ff'; g.lineWidth = 2.6; g.strokeRect(35, 17, 70, 50); word(g, 'THE', 70, 31, 13, '#ffffff', 0); word(g, 'LAST WORD', 70, 48, 13.6, '#ffffff', 0, 62);
  for (const [x, y, a] of [[114, 8, 0], [114, 76, 1]]) tPoly(g, a ? [[x, y], [x - 14, y], [x, y - 14]] : [[x, y], [x - 14, y], [x, y + 14]], '#dff6ff', undefined, 3);
});
export function drawHugeBook(ctx, o, env) {
  const s = o.s || 1, t = o.t || 0, m = env.motion, c = bigBook(); ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.angle || 0); ctx.scale(s, s); ctx.lineCap = 'round';
  for (const [y, l, w] of [[-34, 90, 7], [-14, 150, 10], [10, 124, 9], [32, 76, 6]]) { const j = m ? Math.sin(t * 40 + y) * 12 : 0; stroke(ctx, [[-60, y], [-60 - l + j, y]], 'rgba(143,240,220,0.75)', w); stroke(ctx, [[-60, y], [-60 - l * 0.55 + j, y]], '#ffffff', w * 0.45); }
  if (Math.cos(o.angle || 0) < 0) ctx.scale(1, -1); ctx.rotate(m ? Math.sin(t * 22) * 0.07 : 0); ctx.drawImage(c, -62, -49, 124, 98); ctx.restore();
}
const RES = { clean: ['CLEAN DRAW!', '#ffffff', SIGN.teal], early: ['TOO SOON', '#ffffff', '#5d7690'], late: ['TOO SLOW', '#fff1e6', '#d42c48'] };
const plate = (kind) => picture(`wd|res|${kind}`, 172, 48, (g) => { const [s, c, b] = RES[kind]; const pts = kind === 'clean' ? [[4, 12], [16, 4], [156, 4], [168, 12], [160, 24], [168, 36], [156, 44], [16, 44], [4, 36], [12, 24]] : kind === 'early' ? [[6, 8], [162, 5], [166, 40], [10, 43]] : [[4, 10], [40, 5], [84, 9], [130, 4], [168, 9], [163, 26], [168, 42], [120, 39], [82, 44], [38, 39], [5, 43], [10, 26]]; tPoly(g, pts, b, undefined, 5); sign(g, s, 86, 25, 21, c, 5, 138); });
export function drawDuelResult(ctx, x, y, o, env) {
  const kind = RES[o.kind] ? o.kind : 'clean', t = o.t ?? 1, m = env.motion, s = signScale(21, o.s || 1) * (m ? 1 + 0.7 * Math.exp(-t * 11) : 1), c = plate(kind);
  ctx.save(); ctx.translate(x + (m && kind === 'late' ? Math.sin(t * 50) * 5 * Math.exp(-t * 5) : 0), y); ctx.rotate(kind === 'clean' ? -0.06 : kind === 'early' ? 0.05 : 0); ctx.scale(s, s); ctx.drawImage(c, -86, -24, 172, 48);
  if (kind === 'clean') for (const q of [-1, 1]) put(ctx, wedge(1), q * 98, 0, 1.1); ctx.restore();
}
const coin = () => spr('wd|coin', 12, (g) => { fillEll(g, 0, 0, 10, 10, INK); fillEll(g, 0, 0, 7.8, 7.8, GOLD); g.strokeStyle = '#a87410'; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, 5, 0, TAU); g.stroke(); fillEll(g, -2.6, -3, 2, 1.6, '#fff6cf'); });
const bountyPaper = () => picture('wd|bounty', 96, 54, (g) => { toon(g, (q) => { q.moveTo(4, 7); q.lineTo(30, 4); q.lineTo(62, 7); q.lineTo(92, 4); q.lineTo(90, 26); q.lineTo(93, 48); q.lineTo(60, 46); q.lineTo(34, 50); q.lineTo(5, 47); q.lineTo(7, 26); q.closePath(); }, GOLD, { cx: 48, cy: 27, rx: 45, ry: 23 }, undefined, 4.6); sign(g, 'BOUNTY', 48, 15, 11.5, '#4a2c08', 0); });
export function drawBounty(ctx, x, y, o, env) {
  const t = o.t ?? 1, m = env.motion, s = signScale(11.5, o.s || 1) * (m ? 1 + 0.5 * Math.exp(-t * 9) : 1), up = m ? 16 * (1 - Math.exp(-t * 5)) : 16;
  for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.08 + 0.84 * (i / 6)), D = m ? 72 * (1 - Math.exp(-t * 5)) : 66, fall = m ? 60 * t * t : 0; ctx.globalAlpha = m ? clamp01(1.8 - t) : 1; put(ctx, coin(), x + Math.cos(a) * D * 1.05, y - up + Math.sin(a) * D * 0.75 + fall, (o.s || 1) * (0.7 + (i % 3) * 0.16)); } ctx.globalAlpha = 1;
  ctx.save(); ctx.translate(x, y - up); ctx.scale(s, s); ctx.rotate(-0.04); ctx.drawImage(bountyPaper(), -48, -27, 96, 54); sign(ctx, `+${o.amount ?? 0}`, 0, 8, 23, '#ffffff', 6, 76); ctx.restore();
}

// ---------------------------------------------------------------- the clean draw: the courier fans the hammer, one book per enemy, the huge book last
/** Keep everything that follows off the courier (inside save / restore). */
function keepOff(ctx, h, R = 34) { if (!h) return; ctx.beginPath(); ctx.rect(h.x - 4000, h.y - 4000, 8000, 8000); ctx.arc(h.x, h.y, R, 0, TAU); ctx.clip('evenodd'); }
const FAN_COL = ['#3f7fd6', '#22b8a0', '#e8f6ff'];
const fanBook = (i) => spr(`wf2|book|${i}`, 24, (g) => { const B = FAN_COL[i]; tBox(g, -16, -8, 32, 21, 3, dark(B, 0.25)); g.fillStyle = '#f7f1de'; g.fillRect(-13, 7, 28, 4); toon(g, (q) => q.roundRect(-16, -12, 32, 19, 3), B, { cx: 0, cy: -3, rx: 16, ry: 9.5 }, undefined, 4); stroke(g, [[-10, -11], [-10, 6]], INK, 1.8); stroke(g, [[-3, -3], [9, -3]], i === 2 ? '#22b8a0' : '#ffffff', 2.4); });
const fanGlove = () => spr('wf2|hand', 15, (g) => { limbs(g, [[[[-6, 0], [2, 0]], 9], [[[2, -3], [9, -6]], 3.6], [[[3, 0], [10.5, 0]], 3.6], [[[2, 3], [9, 6]], 3.6]], '#dffaf3', 3.4); });
const paperBit = (i) => spr(`wf2|bit|${i}`, 9, (g) => tPoly(g, i ? [[-6, -4], [5, -5], [6, 3], [-3, 5]] : [[-5, -5], [6, -2], [2, 6], [-6, 3]], i ? '#dff6ff' : '#ffffff', undefined, 2.6));
const burst = () => spr('wf2|burst', 34, (g) => { const P = starPts(9, 30, 13).map(([x, y], i) => (i % 4 ? [x, y] : [x * 0.76, y * 0.76])); g.fillStyle = INK; g.beginPath(); P.forEach(([x, y]) => g.lineTo(x * 1.1, y * 1.1)); g.fill(); g.fillStyle = SIGN.mint; g.beginPath(); P.forEach(([x, y]) => g.lineTo(x, y)); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); P.forEach(([x, y]) => g.lineTo(x * 0.7, y * 0.7)); g.fill(); });
/** "Gone": a torn white page with a round hole through it. */
const holePage = () => spr('wf2|gone', 24, (g) => {
  tPoly(g, [[-15, -17], [-4, -15], [3, -18], [15, -16], [13, -4], [16, 6], [14, 17], [2, 15], [-7, 18], [-16, 15], [-14, 2]], '#f4fffb', undefined, 4);
  for (const y of [-11, 11]) stroke(g, [[-9, y], [9, y]], '#8fb9b2', 1.8);
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.3; stroke(g, [[Math.cos(a) * 6, Math.sin(a) * 6], [Math.cos(a) * (i % 2 ? 11 : 14), Math.sin(a) * (i % 2 ? 11 : 14)]], '#22796c', 2); }
  fillEll(g, 0, 0, 7.6, 7.6, '#8ff0dc'); fillEll(g, 0, 0, 6, 6, '#071416');
});
/** The boss is still standing: cracks round the blow, no hole. */
const cracks = () => spr('wf2|crack', 64, (g) => { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.2, q = (r, w) => [Math.cos(a + w) * r, Math.sin(a + w) * r], p = [q(34, 0), q(43, 0.14), q(49, -0.08), q(i % 2 ? 54 : 60, 0.05)]; stroke(g, p, INK, 7); stroke(g, p, '#ffffff', 3); } });

/** How far a beaten enemy is knocked back, in px, for the DRAW position only: [dx, dy]. angle = the way the book flew, t = seconds since the hit. */
export function fanBack(angle, t, env) { const q = env.motion ? 9 * Math.min(1, t / 0.04) * Math.exp(-Math.max(0, t - 0.04) * 7) : 0; return [Math.cos(angle) * q, Math.sin(angle) * q]; }
export function drawFanHand(ctx, o, env) {
  const a = o.angle || 0, t = o.t ?? 0, m = env.motion, w = clamp01(o.wind || 0);
  if (w > 0) { const s = (m ? 0.3 + 0.55 * ease(w) : 0.75) * (o.s || 1), D = 98; ctx.save(); ctx.translate(o.x - Math.cos(a) * D, o.y - Math.sin(a) * D * 0.7 - 14); ctx.rotate(m ? -0.5 * w : -0.3); ctx.scale(s, s); ctx.drawImage(bigBook(), -62, -49, 124, 98); ctx.restore(); return; }
  if (t > 0.14) return;
  ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(a); ctx.lineCap = 'round';
  if (m) { const q = 1 - t / 0.14; for (const [r, c, wd] of [[37, 'rgba(143,240,220,0.5)', 13], [38, 'rgba(255,255,255,0.75)', 5]]) { ctx.strokeStyle = c; ctx.lineWidth = wd * q; ctx.beginPath(); ctx.arc(0, 0, r, (o.n || 0) % 2 ? -1.25 : 0.05, (o.n || 0) % 2 ? -0.05 : 1.25); ctx.stroke(); } if (t < 0.07) put(ctx, burst(), 60, 0, o.last ? 0.7 : 0.4); }
  put(ctx, fanGlove(), 39, 0, 1.1); ctx.restore();
}
export function drawFanShot(ctx, o, env) {
  if (!env.motion) return;
  const { from, to } = o, k = clamp01(o.k ?? 0), a = Math.atan2(to.y - from.y, to.x - from.x), L = Math.max(1, Math.hypot(to.x - from.x, to.y - from.y) - 42), D = 42 + L * k, x = from.x + Math.cos(a) * D, y = from.y + Math.sin(a) * D;
  if (o.last) { ctx.save(); keepOff(ctx, from); drawHugeBook(ctx, { x, y, angle: a, s: 0.8 + 0.75 * k, t: k * 0.2 }, env); ctx.restore(); return; }
  const tail = Math.min(230, L * k); ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  for (const [w, c, q] of [[13, 'rgba(34,184,160,0.65)', 1], [6, '#dffaf3', 0.8]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-tail * q, 0); ctx.lineTo(0, -w); ctx.lineTo(0, w); ctx.closePath(); ctx.fill(); }
  put(ctx, fanBook((o.n || 0) % 3), 0, 0, 1.05); ctx.restore();
}
export function drawFanHit(ctx, o, env) {
  const k = clamp01(o.k ?? 0), m = env.motion, n = o.n || 0, a = o.angle || 0, s = Math.max(0.75, Math.min(1.25, (o.r || 18) / 19)), tilt = ((n * 0.7) % 1 - 0.5) * 0.7;
  ctx.save(); keepOff(ctx, o.hero); ctx.globalAlpha = m ? clamp01((1 - k) * 4) : 1; turned(ctx, holePage(), o.x, o.y, tilt, s * (m ? 1 + 0.6 * Math.max(0, 1 - k * 14) : 1));
  if (m && k < 0.1) { ctx.globalAlpha = 1 - (k / 0.1) ** 3; turned(ctx, burst(), o.x, o.y, n * 1.3, s * (0.65 + 5 * k)); }
  if (m && k < 0.36) { const q = k / 0.36, d = 1 - (1 - q) ** 2; ctx.globalAlpha = 1 - q * q; for (let i = 0; i < 4; i++) { const b = a + (i - 1.5) * 0.55 + (n % 3) * 0.12, D = (16 + 46 * d * (0.75 + (i % 2) * 0.35)) * s; turned(ctx, paperBit(i % 2), o.x + Math.cos(b) * D, o.y + Math.sin(b) * D + 14 * q * q, q * 7 + i, 0.95); } }
  ctx.globalAlpha = 1; ctx.restore();
}
export function drawSlam(ctx, o, env) {
  const k = clamp01(o.k ?? 0), m = env.motion, r = o.r || 20, a = o.angle || 0, side = Math.cos(a) < 0 ? -1 : 1, R0 = r * 1.3, big = o.boss ? 1.5 : 1.25;
  ctx.save(); keepOff(ctx, o.hero); ctx.lineCap = 'round';
  if (!m) { ring(ctx, o.x, o.y, R0 + 46, INK, 11); ring(ctx, o.x, o.y, R0 + 46, SIGN.teal, 8); ring(ctx, o.x, o.y, R0 + 46, '#ffffff', 4); }
  else if (k < 0.55) { const q = k / 0.55, d = 1 - (1 - q) ** 3; ctx.globalAlpha = 1 - q * q; for (const [e, c, w] of [[0, SIGN.teal, 20], [0, '#ffffff', 9], [-34, SIGN.mint, 5]]) ring(ctx, o.x, o.y, R0 + 175 * d + e * d, c, w * (1 - q * 0.8)); }
  ctx.globalAlpha = m ? clamp01((1 - k) * 5) : 1;
  if (o.boss) put(ctx, cracks(), o.x, o.y, r / 34 * 1.75 * (m ? 1 + 0.4 * Math.max(0, 1 - k * 9) : 1)); else turned(ctx, holePage(), o.x, o.y, -0.12, 1.7);
  if (m) {
    for (let i = 0; i < 12 && k < 0.7; i++) { const q = k / 0.7, d = 1 - (1 - q) ** 2.4, b = i / 12 * TAU + 0.2, D = R0 + (90 + (i * 37 % 50)) * d; ctx.globalAlpha = 1 - q * q; turned(ctx, paperBit(i % 2), o.x + Math.cos(b) * D, o.y + Math.sin(b) * D * 0.8 + 40 * q * q - 20 * Math.sin(q * Math.PI), q * 9 + i, 1.7); }
    if (k < 0.14) { ctx.globalAlpha = 1 - (k / 0.14) ** 3; turned(ctx, burst(), o.x, o.y, 0.3, r / 30 * 1.9 + k * 6); }
  }
  // the book: one beat flat against the target, then it drops beside the feet (or bounces off the boss, who stays up)
  const h = clamp01((k - 0.1) / 0.3), at = m ? h : 1, hop = Math.sin(at * Math.PI) * (o.boss ? 70 : 34); ctx.globalAlpha = m ? clamp01((1 - k) * 5) : 1;
  ctx.save(); ctx.translate(o.x - side * at * (r + 62), o.y + at * (r * 0.8) - hop); ctx.rotate(mix(a + (side < 0 ? Math.PI : 0), -side * (o.boss ? 3.3 : 0.16), at)); const z = mix(big, 0.8, at), sq = m && k < 0.1 ? 1 - 0.45 * Math.sin(k / 0.1 * Math.PI) : 1; ctx.scale(z * sq, z / Math.sqrt(sq)); ctx.drawImage(bigBook(), -62, -49, 124, 98); ctx.restore(); ctx.globalAlpha = 1; ctx.restore();
}
const countPlate = () => picture('wf2|count', 88, 50, (g) => tPoly(g, [[5, 11], [80, 5], [84, 40], [9, 46]], SIGN.teal, undefined, 5));
export function drawFanCount(ctx, x, y, o, env) {
  if (!o.n) return; const s = (o.s || 1) * (env.motion ? 1 + 0.32 * Math.exp(-(o.t ?? 1) * 22) : 1); ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.drawImage(countPlate(), -44, -25, 88, 50); sign(ctx, `x${o.n}`, 0, 1, 27, '#ffffff', 6, 70); ctx.restore();
}

// ---------------------------------------------------------------- flat floor decals (never solid): low contrast on purpose
const DRAW_DECAL = {
  drift: (g) => { for (const [x, y, rx, ry, c] of [[0, 4, 52, 13, 'rgba(178,184,150,0.10)'], [-10, 1, 36, 8, 'rgba(190,196,164,0.12)']]) fillEll(g, x, y, rx, ry, c); g.strokeStyle = 'rgba(205,212,180,0.09)'; g.lineWidth = 2; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-40 + i * 7, -2 + i * 5); g.quadraticCurveTo(-14, -9 + i * 5, 6, -2 + i * 5); g.quadraticCurveTo(24, 3 + i * 5, 40 - i * 6, -2 + i * 5); g.stroke(); } },
  ruts: (g) => { for (const y of [-11, 11]) for (let x = -50; x < 50; x += 10) { g.fillStyle = 'rgba(5,14,14,0.24)'; g.beginPath(); g.roundRect(x, y - 3 + Math.sin(x * 0.05) * 3, 7, 6, 2); g.fill(); } },
  hooves: (g) => { g.strokeStyle = 'rgba(5,14,14,0.3)'; g.lineWidth = 3; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(-39 + i * 26, i % 2 ? 7 : -7, 5.4, 0.7, TAU - 0.7); g.stroke(); } },
};
export function drawFloorDecal(ctx, kind, x, y, s = 1) { const n = DECALS.includes(kind) ? kind : 'drift'; put(ctx, spr(`wf|${n}`, 56, DRAW_DECAL[n]), x, y, s); }

// ======================================================================
// Cover (150 x 200), spine (78 x 216) and the five chapter pictures (120 x 80), for registerArt() or any box
// ======================================================================
const STILL = { time: 0, motion: false }, LEATHER = '#c98a45', CREAM = '#fff4d8', PANE = '#f2ffe2';
const wash = (g, w, h, a, b) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, w, h); };
const moon = (g, x, y, r) => { const q = g.createRadialGradient(x, y, r * 0.8, x, y, r * 2.1); q.addColorStop(0, 'rgba(226,246,226,0.5)'); q.addColorStop(1, 'rgba(226,246,226,0)'); g.fillStyle = q; g.fillRect(x - r * 2.1, y - r * 2.1, r * 4.2, r * 4.2); fillEll(g, x, y, r, r, '#eef7e4'); for (const [a, b, c] of [[-0.4, -0.3, 0.2], [0.35, 0.3, 0.15], [0.1, -0.55, 0.1]]) fillEll(g, x + a * r, y + b * r, c * r, c * r, '#d3e2cf'); };
const stars = (g, pts) => { for (const [x, y, r] of pts) fillEll(g, x, y, r, r, '#e4f3ea'); };
const flatP = (g, pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
/** A false-front house that is really a bookcase: rows of spines for walls, one lit window or door. */
function house(g, x, y, w, h, c, seed, lit = true, sign) {
  g.fillStyle = INK; g.fillRect(x - 1.6, y - 1.6, w + 3.2, h + 3.2); g.fillStyle = c; g.fillRect(x, y, w, h);
  const B = WESTERN_THEME.books; let n = seed; for (let r = 0; r < 3; r++) { const rh = (h - 9) / 3, y0 = y + 8 + r * rh; g.fillStyle = dark(c, 0.6); g.fillRect(x + 2, y0, w - 4, rh - 2); for (let b = x + 3; b < x + w - 5; b += 4.4) { n = (n * 73 + 41) % 997; const bh = (rh - 3) * (0.7 + (n % 4) * 0.09); g.fillStyle = B[n % 12]; g.fillRect(b, y0 + rh - 2 - bh, 3.7, bh); } }
  if (lit) { const dw = Math.min(9, w * 0.4), dx = x + w / 2 - dw / 2; g.fillStyle = INK; g.fillRect(dx - 1.4, y + h - 16.4, dw + 2.8, 16.4); g.fillStyle = PANE; g.fillRect(dx, y + h - 15, dw, 15); }
  tPoly(g, [[x - 3, y], [x - 3, y - 6], [x + w * 0.22, y - 6], [x + w * 0.22, y - 11], [x + w * 0.78, y - 11], [x + w * 0.78, y - 6], [x + w + 3, y - 6], [x + w + 3, y]], light(c, 0.12), undefined, 2.6);
  if (sign) word(g, sign, x + w / 2, y - 4.4, 6, CREAM, 0, w - 2);
}
function courier(g, x, y, s, dir = 1) {   // the player from the front, pictures only
  g.save(); g.translate(x, y); g.scale(s * dir, s); shadow(g, 0, 13, 10, 3); for (const q of [-4, 4]) tEll(g, q, 11, 3.6, 2.6, '#54707c'); tEll(g, -8, 2, 5, 6, '#7f8f5e'); toon(g, (q) => q.roundRect(-7, -6, 14, 17, 5), '#2bb3a3', { cx: 0, cy: 2, rx: 7, ry: 9 });
  tEll(g, 0, -13, 8.6, 8.4, '#f1c27d'); for (const q of [-2, 4.4]) { eyeWhite(g, q, -12, 2.5); fillEll(g, q + 0.8, -11.6, 1.3, 1.5, INK); } stroke(g, [[-0.4, -7], [3, -7.4]], INK, 1.4);
  toon(g, (q) => { q.moveTo(-9, -15); q.quadraticCurveTo(-8, -25, 1, -24); q.quadraticCurveTo(9, -23, 9, -15); q.closePath(); }, '#46d1be', { cx: 0, cy: -19, rx: 9, ry: 5 }); tEll(g, 7, -15, 6, 2, '#0d3d37'); g.restore();
}
const cast = (draw, tell) => (g, o) => { const e = { t: 1, k: 0.5, facing: 0, ...o }, v = { ...STILL, look: o.look }; draw(g, e, v); if (o.tell) tell(g, e, v); };
const penIn = cast(drawFastestPen, drawFastestPenTell), slingIn = cast(drawGunslinger, drawGunslingerTell), jackIn = cast(drawDustJacket, drawDustJacketTell), tumbIn = cast(drawTumblepage, drawTumblepageTell), snakeIn = cast(drawRattlespine, drawRattlespineTell), birdIn = cast(drawVulture, drawVultureTell);
const PICS = {
  highnoon(g) {   // the moon stands at noon over an empty street, and somebody is early
    wash(g, 120, 80, '#123247', '#3d7480'); stars(g, [[10, 8, 0.8], [30, 14, 0.6], [92, 7, 0.8], [110, 16, 0.6], [44, 5, 0.6]]); moon(g, 60, 17, 11);
    house(g, 1, 30, 22, 28, '#3f6a66', 3, true, 'BOOKS'); house(g, 27, 36, 15, 21, '#4c6f86', 9, false); house(g, 97, 30, 22, 28, '#4c6f86', 17, true, 'INK'); house(g, 78, 36, 15, 21, '#3f6a66', 29, false);
    flatP(g, [[0, 57], [120, 57], [120, 80], [0, 80]], '#6d7452'); flatP(g, [[48, 57], [72, 57], [100, 80], [20, 80]], '#8c9168'); slingIn(g, { x: 60, y: 51, r: 7.6, state: 'stare', look: { x: 60, y: 200 } });
    for (const [x, y, s] of [[42, 73, 1]]) { g.save(); g.translate(x, y); g.scale(s, s); toon(g, (q) => q.roundRect(-13, -4, 10, 14, 4), '#54707c', { cx: -8, cy: 3, rx: 5, ry: 7 }, undefined, 3); g.restore(); }
    tEll(g, 34, 73, 9, 10, '#2bb3a3', undefined, 0, 3.4); tEll(g, 34, 59, 7.4, 7, '#46d1be', undefined, 0, 3.4); stroke(g, [[28, 63], [40, 63]], '#0d3d37', 2.6); tBox(g, 43, 66, 9, 11, 2, '#3f7fd6');   // you, from behind, one book ready
    tumbIn(g, { x: 95, y: 69, r: 7, state: 'roll' });
  },
  saloon(g) {   // the doors swing and the coat that comes in has nobody in it
    wash(g, 120, 80, '#27464a', '#1a3236'); for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(210,235,225,0.07)'; g.fillRect(i * 32, 0, 1.6, 60); }
    g.fillStyle = INK; g.fillRect(4, 8, 48, 27); g.fillStyle = '#4b7072'; g.fillRect(6, 10, 44, 23); for (let r = 0; r < 2; r++) { g.fillStyle = '#0c1a1d'; g.fillRect(8, 12 + r * 11, 40, 9); for (let i = 0; i < 8; i++) { g.fillStyle = WESTERN_THEME.books[(i * 5 + r * 3) % 12]; g.beginPath(); g.roundRect(9.6 + i * 4.9, 14.4 + r * 11, 3.8, 6.6, 1); g.fill(); g.fillRect(10.7 + i * 4.9, 12.6 + r * 11, 1.6, 3); } }   // bottles of ink
    flatP(g, [[0, 60], [120, 60], [120, 80], [0, 80]], '#54614e'); for (let i = 0; i < 6; i++) stroke(g, [[i * 24, 60], [i * 28 - 10, 80]], 'rgba(5,14,14,0.35)', 1.2);
    g.fillStyle = INK; g.fillRect(74, 6, 40, 56); wash2(g, 77, 9, 34, 53, '#8fc3bd', '#dff0dc'); g.save(); g.translate(94, 44); jackIn(g, { x: 0, y: 0, r: 10, state: 'walk', facing: Math.PI, look: { x: -90, y: 0 } }); g.restore();
    for (const [x, w] of [[76, 9], [103, 9]]) { tPoly(g, [[x, 28], [x + w, 30], [x + w, 52], [x, 54]], '#5f8a86', undefined, 3); for (const y of [34, 40, 46]) stroke(g, [[x + 2, y], [x + w - 2, y]], '#27464a', 1.6); }
    slingIn(g, { x: 30, y: 47, r: 9.4, state: 'idle', look: { x: 200, y: 40 } }); tBox(g, -4, 52, 56, 22, 2, '#4f7274'); tBox(g, -6, 48, 60, 6, 2, '#86aaa4');
    for (const [x, c] of [[14, '#3f7fd6'], [44, '#8a7bd0']]) { tBox(g, x - 3, 40, 6, 8, 1.6, c); }
  },
  nighttrain(g) {   // a train of shelves over the gorge
    wash(g, 120, 80, '#0f2740', '#3a6d80'); stars(g, [[12, 10, 0.8], [38, 6, 0.6], [70, 12, 0.7], [104, 22, 0.8], [84, 5, 0.6]]); moon(g, 100, 14, 9);
    flatP(g, [[0, 58], [18, 44], [30, 52], [46, 40], [66, 56], [84, 46], [120, 60], [120, 80], [0, 80]], '#274e5c');
    for (let x = 4; x < 120; x += 19) { stroke(g, [[x, 60], [x - 4, 80]], INK, 3.4); stroke(g, [[x, 60], [x + 4, 80]], INK, 3.4); stroke(g, [[x, 60], [x - 4, 80]], '#6f8f90', 1.4); stroke(g, [[x, 60], [x + 4, 80]], '#6f8f90', 1.4); }
    tBox(g, -4, 56, 128, 5, 1, '#6f8f90');
    for (const [x, sd] of [[-14, 5], [20, 13]]) { house(g, x, 34, 28, 17, '#3f6a66', sd, false); for (const q of [6, 22]) { tEll(g, x + q, 53.6, 4, 4, '#93a5a0', undefined, 0, 2.6); } stroke(g, [[x + 28, 49], [x + 34, 49]], INK, 3.4); }
    for (const [x, y, r] of [[84, 22, 5], [74, 15, 6.4], [61, 11, 7.6], [45, 9, 9]]) { fillEll(g, x, y, r + 1.4, r + 1.4, INK); } for (const [x, y, r] of [[84, 22, 5], [74, 15, 6.4], [61, 11, 7.6], [45, 9, 9]]) fillEll(g, x, y, r, r, '#e2ece2');
    tBox(g, 55, 28, 15, 24, 2, '#4c6f86'); g.fillStyle = PANE; g.fillRect(58, 32, 9, 7); tBox(g, 68, 36, 30, 16, 6, '#4f8fa0'); tPoly(g, [[84, 36], [82, 26], [94, 26], [92, 36]], '#38606e', undefined, 3); tEll(g, 98, 44, 5, 8, '#8db8b4', undefined, 0, 3); fillEll(g, 99, 43, 2.8, 4, '#f8fff0'); flatP(g, [[101, 39], [122, 30], [122, 58], [101, 48]], 'rgba(240,255,226,0.3)'); tPoly(g, [[95, 52], [108, 57], [94, 57]], '#93a5a0', undefined, 2.8);
    for (const [x, r] of [[61, 5], [74, 5], [86, 5]]) { tEll(g, x, 53, r, r, '#93a5a0', undefined, 0, 2.8); fillEll(g, x, 53, 1.6, 1.6, INK); }
    slingIn(g, { x: 30, y: 21.6, r: 6, state: 'enter', look: { x: 200, y: 20 } }); birdIn(g, { x: 78, y: 26, r: 3.6, state: 'glide', air: true, facing: 0 });
  },
  wanted(g) {   // it is your face
    wash(g, 120, 80, '#3f5f60', '#2a4448'); for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? 'rgba(210,235,225,0.07)' : 'rgba(5,14,14,0.12)'; g.fillRect(0, i * 16, 120, 16); stroke(g, [[0, i * 16], [120, i * 16]], INK, 1.4); }
    for (const [x, y, r, c] of [[20, 30, -0.12, '#c9d2ba'], [103, 34, 0.1, '#b9c6b4']]) { g.save(); g.translate(x, y); g.rotate(r); tBox(g, -15, -20, 30, 40, 1.4, c); word(g, 'LOST', 0, -13, 7, '#33474a', 0); g.fillStyle = '#7d8f88'; for (const q of [6, 10, 14]) g.fillRect(-10, q, 20, 1.8); g.fillStyle = '#93a69c'; g.fillRect(-9, -7, 18, 10); g.restore(); }
    g.save(); g.translate(60, 41); g.rotate(-0.03); tBox(g, -26, -37, 52, 74, 1.6, '#f3ead2'); word(g, 'WANTED', 0, -28, 11, '#2a1a14', 0, 46); g.fillStyle = '#2a1a14'; g.fillRect(-21, -20.6, 42, 1.4); g.fillStyle = '#9fc0b8'; g.fillRect(-18, -17, 36, 32); g.save(); g.beginPath(); g.rect(-18, -17, 36, 32); g.clip(); courier(g, 0, 16, 1.55); g.restore(); g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(-18, -17, 36, 32); word(g, '1 BOOK LATE', 0, 21.4, 7, '#2a1a14', 0, 44); coinFace(g, -15, 30, 3.2); word(g, '5,000', 3, 30.4, 8.6, '#2a1a14', 0); g.restore();
    for (const x of [37, 84]) { fillEll(g, x, 7, 2.6, 2.6, INK); fillEll(g, x - 0.5, 6.5, 1.5, 1.5, '#b9cbcb'); } g.save(); g.translate(86, 60); g.rotate(-0.9); penShape(g, COL.boss.pen, LV[1], 0.8); g.restore();
  },
  fastestpen(g) {   // the moon, the legend, the hand
    wash(g, 120, 80, '#0f2b3c', '#4d8488'); moon(g, 66, 34, 27); for (const [x, y] of [[14, 12], [28, 22], [106, 10], [112, 26]]) fillEll(g, x, y, 0.8, 0.8, '#e4f3ea');
    flatP(g, [[0, 58], [24, 52], [50, 57], [90, 52], [120, 58], [120, 80], [0, 80]], '#3f5f52'); flatP(g, [[0, 66], [120, 62], [120, 80], [0, 80]], '#6d7452'); house(g, 2, 38, 18, 22, '#3f6a66', 7, true); house(g, 102, 38, 17, 22, '#4c6f86', 21, false);
    birdIn(g, { x: 24, y: 40, r: 4.6, state: 'circle', air: true }); penIn(g, { x: 66, y: 56, r: 19, state: 'stare', look: { x: 66, y: 300 } }); snakeIn(g, { x: 104, y: 70, r: 7, state: 'idle', facing: Math.PI });
  },
};
function wash2(g, x, y, w, h, a, b) { const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(x, y, w, h); }
function coverArt(g) {   // 150 x 200: a leather binding with a window onto the street
  g.save(); g.beginPath(); g.roundRect(0, 0, 150, 200, [4, 10, 10, 4]); g.clip(); g.fillStyle = LEATHER; g.fillRect(0, 0, 150, 200); g.fillStyle = dark(LEATHER, 0.36); g.fillRect(0, 0, 11, 200); g.fillStyle = light(LEATHER, 0.35); g.fillRect(11, 0, 2, 200);
  g.save(); g.beginPath(); g.roundRect(20, 57, 121, 133, 8); g.clip(); g.translate(20, 57); wash(g, 121, 133, '#0f2b3c', '#4d8488'); stars(g, [[10, 12, 1], [26, 30, 0.8], [104, 14, 1], [112, 40, 0.8]]); moon(g, 61, 46, 36);
  house(g, 1, 58, 24, 40, '#3f6a66', 7, true); house(g, 97, 58, 24, 40, '#4c6f86', 21, true); flatP(g, [[0, 97], [121, 97], [121, 133], [0, 133]], '#6d7452'); flatP(g, [[42, 97], [80, 97], [112, 133], [10, 133]], '#8c9168');
  penIn(g, { x: 61, y: 92, r: 31, state: 'stare', look: { x: 61, y: 400 } }); g.restore(); g.beginPath(); g.roundRect(20, 57, 121, 133, 8); g.strokeStyle = INK; g.lineWidth = 3.6; g.stroke();
  g.save(); g.translate(80, 31); g.rotate(-0.02); tBox(g, -61, -20, 122, 39, 4, '#4f7274'); for (const y of [-7, 6]) stroke(g, [[-55, y], [55, y]], 'rgba(5,14,14,0.3)', 1.2); word(g, 'THE', 0, -10.6, 10, CREAM, 3); word(g, 'WESTERN', 0, 6, 23, CREAM, 5, 108); for (const x of [-55, 55]) fillEll(g, x, -14, 1.8, 1.8, INK); g.restore();
  g.restore(); g.beginPath(); g.roundRect(0, 0, 150, 200, [4, 10, 10, 4]); g.strokeStyle = INK; g.lineWidth = 3.6; g.stroke();
}
/** For the bookshelf: registerArt('western', WESTERN_ART). cover(g, w, h) fills w x h; each picture draws in 120 x 80. */
export const WESTERN_ART = { cover: (g, w, h) => { g.save(); g.scale(w / 150, h / 200); g.lineJoin = g.lineCap = 'round'; coverArt(g); g.restore(); }, pictures: PICS };
export function drawCover(ctx, x, y, w, h) { ctx.drawImage(picture('wc|cover', 150, 200, coverArt, 4), x, y, w, h); }
/** The spine alone (the bookshelf already draws its own from the colour, title and cactus in shelf.js). */
export function drawSpine(ctx, x, y, w, h) {
  ctx.drawImage(picture('wc|spine', 78, 216, (g) => {
    g.fillStyle = LEATHER; g.fillRect(0, 0, 78, 216); g.fillStyle = light(LEATHER, 0.3); g.fillRect(6, 0, 7, 216); g.fillStyle = dark(LEATHER, 0.32); g.fillRect(60, 0, 18, 216); for (const y0 of [12, 146, 200]) { g.fillStyle = INK; g.fillRect(0, y0 - 1.6, 78, 7.6); g.fillStyle = CREAM; g.fillRect(0, y0, 78, 4.4); }
    g.save(); g.translate(39, 80); g.rotate(-Math.PI / 2); word(g, 'WESTERN', 0, 1, 27, CREAM, 6, 116); g.restore(); g.save(); g.translate(38, 184); hatShape(g, 'boss', LV[1]); g.restore(); g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(0, 0, 78, 216);
  }), x, y, w, h);
}
export function drawChapter(ctx, i, x, y, w, h) { const id = CHAPTER_IDS[Math.max(0, Math.min(4, i | 0))]; ctx.drawImage(picture(`wc|${id}`, 120, 80, (g) => { g.beginPath(); g.rect(0, 0, 120, 80); g.clip(); PICS[id](g); }, 5), x, y, w, h); }
