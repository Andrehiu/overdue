// The Clockwork Archive (book 6) art: The Grandfather, Tick, Card Shark, Qwerty Crab, Cuckoo, the turning gears, theme, cover, spine, chapters.
//
// CONTRACT (everything the game needs to know)
// Every monster:  drawX(ctx, e, env), then drawXTell(ctx, e, env) with the same e AFTER renderLights() (eyes, warnings, counts, "hit this now")
//   e   = { x, y, r, state, t, k, facing, flash, prev, seed }   x, y = hitbox centre in world px · r = hitbox radius (art scales with it)
//         state = one of the lists below (unknown -> the first one) · t = seconds since the state began · k = 0..1 progress of a timed state (left out: a default length is used)
//         facing = angle in radians · flash = true while the white hit flash shows · prev = the state before this one, seed = any number (both optional)
//   env = { time, motion, look }   time = game seconds · motion = false for reduced motion · look = { x, y } the pupils follow (optional, default: along facing)
// The art never moves a hitbox and never reads or changes game state. It only writes e._dir (which way the figure is flipped). Reaches and radii are inputs, in world px.
//
// | draw                  | default r | size at that r      | states, and what the game must supply
// | drawGrandfather       | 60        | 210 x 480, from y - 158 to y + 322 | GRANDFATHER_STATES: idle point(k) sweep(k) warnChime(k) chime warnWeights(k) weights(k) windup(k) hit stopped defeated(k). x, y = the middle of the dial
// |                       |           |                     |   e.phase 1..3 (cracks, red eyes, steam) · point + sweep: e.aim 'left' | 'mid' | 'right', or e.from and e.to (radians from straight down, + = right);
// |                       |           |                     |   e.len (330) pivot to bob, e.bob (42) its radius, e.half (bob) half the marked strip = bob + the player's body, e.pivot { x, y } (default x, y + 62), e.ang overrides the angle. pendulumAt(e, env) = where the bob is: hit-test it.
// |                       |           |                     |   Only the strip the bob covers is marked as danger, not the rod. Beside the clock's foot is safe
// |                       |           |                     |   chime: e.n strikes (3), e.struck done, e.rings [{ x, y, r }] = sound waves on the floor, drawn in any state (left out: one that grows by itself), e.origin (their middle)
// |                       |           |                     |   weights: e.targets [{ x, y, r (36) }], p.hit (r) the marked circle, they land at the end of warnWeights · chime: e.gap { x, y, from, lo, hi, to, half, r0, r1, k } = the fan of pages and its gap · stopped = "hit it now" · in windup the ring round the dial fills with k
// | drawTick              | 13        | 46 x 46             | TICK_STATES: walk warn(k) jump(k) ride thrown burst(k) hit defeated. warn: e.range (110) = how far a leap can catch you, all round · jump: e.hop (30) height, e.land { x, y, r, half }
// |                       |           |                     |   ride: x, y = the player's, draw it after the player (it sits above their head, never over them); e.count 5..1 and e.pip 0..1 of this second (default: from t) · ride, thrown, burst: e.burst (70)
// | drawShark             | 16        | fin 50 x 50, body 74 x 60 | SHARK_STATES: fin circle warn(k) leap(k) stuck hit defeated. warn: e.target { x, y } or e.range (90) along facing, e.bite (34) = half the lane it leaps along · circle: e.orbit { x, y }, e.spinDir (optional)
// |                       |           |                     |   leap: the game moves x, y, the art adds the height e.hop (34)
// | drawCrab              | 17        | 72 x 60             | CRAB_STATES: walk ready(k) type(k) ding(k) slide(k) hit defeated. facing = the way the letters fly · e.dir (-1) = the way it scuttles, it slides back the other way (harmless). walk: no sign
// |                       |           |                     |   ready + ding: e.line (130) length of the row, e.ahead (34), e.rowX (x) · ding: e.gap, e.gapHalf (50) · e.col 0..1 along the line (default k). Letters: drawLetter(ctx, { x, y, a, n: 0..25, t, r (9) }, env) and drawLetterTell
// | drawCuckoo            | 16        | 56 x 78             | CUCKOO_STATES: shut warn(k) shout hit defeated. Hangs on a wall or a shelf. facing = the way it pops out · warn: e.pages (3), e.spread (0.34), e.half (14), e.range (130) · shout: e.arc (0.5) · e.reach (30)
// |                       |           |                     |   cuckooBirdAt(e, env) = where the bird is: hit-test it in 'shout' only · shut: e.ping = seconds since a book bounced off
//
// GEARS   g = { x, y, r, a: angle now, w: radians a second (sign = way, + = clockwise), turn: 0..1 while it is about to change direction (else undefined), noise: 0..1 how much noise is speeding it up, push: px a second it carries (arrow heads go by it; left out: by w), calm: true = quiet signs, for a boss fight }
//   drawGear(ctx, g, env)      after the floor, before pages, pickups and figures. r = the tips of the teeth = where the ride ends. The angle is the game's: it also turns with motion off
//   drawGearTell(ctx, g, env)  AFTER renderLights(), before the monsters' tells: edge, arrows (1 to 3 heads = speed: gearLevel(w)), the "changing" and "loud" signs
//   two gears mesh at a distance of r1 + r2 - GEAR_TOOTH; gearTeeth(r) = number of teeth · at w = 0 give g.way only if it should show a "changing" sign for that way
//   drawGearNoise(ctx, x, y, noise, env)   HUD gauge, 48 x 70, top left at x, y · drawSteam(ctx, { x, y, seed }, env)   a floor vent, decoration, with the floor
//
// THE PLACE   CLOCKWORK_THEME (same shape as an entry of THEMES; floor.kind 'flagstone', no water) · CLOCKWORK_WING { floorHue, rug } · CHAPTERS [{ id, name }]
//   paintFloor(g, w, h, seed) over the finished floor and paintShelf(g, x, y, w, h, seed) over each finished shelf, once, while the background is built
//   drawCover / drawSpine(ctx, x, y, w, h)   drawChapter(ctx, i 0..4, x, y, w, h)   registerArt('clockwork', CLOCKWORK_ART) hands them to src/art/shelf.js
//
// SOUND  every sound shows: tick = small arcs beside Tick, under a shut Cuckoo's dial and at the ends of the pendulum's swing · DING! CUCKOO! BONG! are drawn words
//
// COST (drawImage per frame, body + tell; the limits are asserted in test/art-clockwork.test.js). Every sprite is drawn once, on first use, and kept.
//                        sprites   memory    most   mean        (sprites and memory include the white flash; the boss's only for its first phase)
//   The Grandfather      78        13.4 MB   38     30.5
//   Tick                 28         2.2 MB   23     14.5
//   Card Shark           40         3.1 MB   13      6.2
//   Qwerty Crab          24         1.2 MB   31     19.5
//   Cuckoo               22         1.8 MB   13      6.6
//   five gears           12         6.8 MB   45     23.3        (at most 9 each)
//   letters              26         0.6 MB    2      2   each
//   cover, spine, 5 chapters 11    10.1 MB    1      1   each   (menus only)

import { signScale } from '../roomtext.js';
import { TAU, INK, LIGHT, SS, spr, white, cacheGet, cacheSet, toon, tEll, tBox, tPoly, fillEll, stroke, eyeWhite, pupilSprite, dark, light } from '../toon.js';

/** Body colours. Enemy hues (red / orange / pink) or pale. Asserted in the test, with the floor and gear contrast. */
export const COL = {
  clock: { hood: '#94693f', case: '#76512f', roof: '#64442a', dial: '#fff3d6', bob: '#b98f45', core: '#94693f', nose: '#c79c50', weight: '#8f7446' },
  tick: { body: '#d8433c', hot: '#ff8a6b', dial: '#fff3d6', leg: '#e8584a' },
  shark: { top: '#e2643c', belly: '#ffd9b8', mouth: '#6a1420', card: '#fff3d6', card2: '#f6dfb4', tab: '#e0483a' },
  crab: { body: '#d8433c', claw: '#ff6f4a', arm: '#e8553f', leg: '#e8584a', paper: '#fff3d6' },
  cuckoo: { case: '#b8522e', roof: '#d1572c', bird: '#ff7a4a', crest: '#ff5c5c', beak: '#ffb43a', cone: '#a8452b' },
};
/** Metal of the place: dull and dark, hue 40 to 43, so it is neither an enemy (below 40) nor a coin (bright). trim = small bright bits on the figures only. */
export const BRASS = { dark: '#42371f', mid: '#564728', lt: '#6e5b32', hi: '#8c743f', trim: '#e0b040', steel: '#7f8a93', steelDk: '#4b535a' };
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
const bang = () => spr('kwk|bang', 17, (g) => { for (const [c, w] of [[INK, 10], [SIGN.danger, 5.6]]) { stroke(g, [[0, -11], [0, 1]], c, w); stroke(g, [[0, 9], [0, 9.2]], c, w); } });
const star = () => spr('kwk|star', 9, (g) => { const p = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 2.7 : 6.2, a = (i / 10) * TAU - Math.PI / 2; p.push([Math.cos(a) * r, Math.sin(a) * r]); } tPoly(g, p, SIGN.dust, undefined, 3); });
const chev = () => spr('kwk|chev', 15, (g) => { for (const [c, w] of [[INK, 8.4], [SIGN.danger, 4.6]]) stroke(g, [[-5, -9], [5, 0], [-5, 9]], c, w); });
const goChev = () => spr('kwk|go', 15, (g) => { for (const [c, w] of [[INK, 8.4], [SIGN.eye, 4.6]]) stroke(g, [[-5, -9], [5, 0], [-5, 9]], c, w); });   // pale: this way is safe
const markSpr = () => spr('kwk|mark', 15, (g) => { for (const [c, w] of [[INK, 7.4], [SIGN.open, 3.8]]) stroke(g, [[-7, 6], [-7, -7], [6, -7]], c, w); });
/** Three stars going round a dizzy head. */
function stars(ctx, x, y, r, env, t, s = 1) { for (let i = 0; i < 3; i++) { const a = (env.motion ? t * 3 : 0.5) + i * TAU / 3; put(ctx, star(), x + Math.cos(a) * r, y + Math.sin(a) * r * 0.3, s); } }
/** White corner marks round something to hit now. */
function marks(ctx, x, y, w, h, env, t, s = 1) { const o = env.motion ? 2.5 + 2.5 * Math.sin(t * 7) : 2; for (let i = 0; i < 4; i++) { const u = i % 2 ? 1 : -1, v = i > 1 ? 1 : -1; ctx.save(); ctx.translate(x + u * (w + o), y + v * (h + o)); ctx.scale(-u * s, -v * s); put(ctx, markSpr()); ctx.restore(); } }
function warnMark(ctx, x, y, env, t, s = 1) { put(ctx, bang(), x, y, s * (env.motion ? 1.05 + 0.5 * Math.exp(-t * 9) : 1.05)); }
/** A danger area: faint, with a stronger part that grows to full as the blow comes. path(k) adds the shape at size k. */
function area(ctx, path, k) {
  ctx.fillStyle = 'rgba(255,77,94,0.09)'; ctx.beginPath(); path(1); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = SIGN.danger; ctx.lineWidth = 2.6; ctx.stroke();
  if (k > 0.02) { ctx.fillStyle = 'rgba(255,77,94,0.24)'; ctx.beginPath(); path(k); ctx.fill(); }
}
/** Danger areas leave a clear round window over env.look (the player), so whoever stands in one is never tinted or lined over. */
const CLEAR = 27;
function spare(ctx, env, fn) { const p = env.look; if (!p) { fn(); return; } ctx.save(); ctx.beginPath(); ctx.rect(p.x - 3000, p.y - 3000, 6000, 6000); ctx.moveTo(p.x + CLEAR, p.y); ctx.arc(p.x, p.y, CLEAR, 0, TAU); ctx.clip('evenodd'); fn(); ctx.restore(); }
/** Everything within w of the line from (x, y) along a, R long, filling as k goes to 1. */
function lane(ctx, x, y, a, R, w, k) { at(ctx, x, y, a, 1, 1, () => area(ctx, (q) => ctx.roundRect(-w, -w, R * q + w * 2, w * 2, w), k)); }
/** Where a blast hurts the MONSTERS: pale, because red means you. */
function blast(ctx, x, y, R, q) { ctx.fillStyle = 'rgba(255,217,160,0.1)'; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill(); for (const [c, w] of [[INK, 5.4], [SIGN.dust, 2.6]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); } if (q > 0.02) { ctx.beginPath(); ctx.arc(x, y, R * q, 0, TAU); ctx.fill(); } }
/** The last part of a warning, 0..1: whatever falls comes down in it, so it arrives on the hit. */
const LEAD = 0.8, shoot = (k) => clamp01((k - LEAD) / (1 - LEAD));
function chevs(ctx, x, y, a, d0, d1, step, s = 0.8) { for (let d = d0; d <= d1; d += step) at(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, a, 1, 1, () => put(ctx, chev(), 0, 0, s)); }
/** Arcs of sound: danger-red when they hurt, pale when they only tell you something made a noise. */
function arcs(ctx, x, y, r, a, half, col, w) { ctx.lineCap = 'round'; for (const [c, n] of [[INK, w + 3.6], [col, w]]) { ctx.strokeStyle = c; ctx.lineWidth = n; ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), a - half, a + half); ctx.stroke(); } }
/** A word on a jagged burst, so a sound also reads muted. */
const shout = (word, w, h, px, fill = '#fff3d6', ink = '#c0182b') => part(`kwk|say|${word}`, [-w - 4, -h - 4, w + 4, h + 4], (g) => {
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
const tickLeg = () => part('kwt|leg', [-5, -12, 19, 14], (g) => limb(g, [[0, 0], [9, -6], [13, 7]], K.leg, 3), SS);
const tickBody = (f) => spr(`kwt|body|${f}`, 28, (g) => {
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
const tickGlow = (f) => spr(`kwt|glow|${f}`, 15, (g) => tickFace(g, f));
/** The count, big: a red disc, a pale ring that runs out (drawn live), a white digit. */
const countSpr = (n, hot) => spr(`kwt|count|${n}|${hot}`, 25, (g) => { fillEll(g, 0, 0, 23, 23, INK); fillEll(g, 0, 0, 17, 17, hot ? '#fff3d6' : '#c0182b'); g.font = `900 30px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = hot ? '#c0182b' : '#ffffff'; g.fillText(String(n), 0, 1.6); });
const boom = () => spr('kwt|boom', 40, (g) => { const ring = (r, q, c, l) => { const p = []; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, d = i % 2 ? r * q : r * (0.92 + 0.08 * Math.sin(i * 3)); p.push([Math.cos(a) * d, Math.sin(a) * d]); } tPoly(g, p, c, undefined, l); }; ring(37, 0.72, '#ff6b3d', 4.4); ring(26, 0.7, '#ffb45c', 0.1); ring(15, 0.7, '#fff3d6', 0.1); });
const tickBits = () => spr('kwt|bits', 26, (g) => { tCog(g, -13, 6, 7, 7, K.hot); tCog(g, 14, -5, 5.4, 6, K.body); at(g, 2, 12, -0.4, 1, 1, () => spring(g, 16, 4, 4, K.hot, 2)); tBox(g, -13, -19, 9, 8, 2.5, BRASS.trim, L0); });
const tickWreck = () => spr('kwt|wreck', 30, (g) => {   // on its back, glass cracked, the spring out
  for (const [x, a, s] of [[-13, -2.4, 1], [-5, -1.9, 1], [7, -1.2, -1], [14, -0.7, -1]]) at(g, x, 4, a + (s < 0 ? 0 : Math.PI), s, 1, () => put(g, tickLeg(), 0, 0, 0.9)); at(g, 0, 7, 0.3, 1, 0.82, () => { put(g, tickBody('dead')); stroke(g, [[-9, 5], [-3, 1], [0, 6], [6, 2], [9, 6]], INK, 1.4); }); at(g, 9, 3, -0.7, 1, 1, () => { spring(g, 17, 4.4, 4, K.hot, 2.2); fillEll(g, 18, 0, 3.4, 3.4, INK); fillEll(g, 18, 0, 2, 2, K.dial); });
});
const countOf = (e) => Math.max(1, Math.min(5, Math.round(e.count ?? 5 - Math.floor(e.t || 0))));
function tickPose(e, env) {
  const s = stateOf(e, TICK_STATES), k = (e.r || 13) / 13, t = e.t || 0, m = env.motion, T = env.time + (e.seed || 0), q = progress(e, { warn: 0.6, jump: 0.4, burst: 0.4 }[s] || 1), d = dirOf(e);
  const o = { s, k, x: 0, y: 0, a: 0, sx: 1, sy: 1, f: 'calm', legs: 1, step: 0, z: 0, d };
  if (s === 'walk') { o.step = m ? Math.sin(T * 14) : 0; o.y = m ? -Math.abs(o.step) * 1.8 : 0; o.a = m ? Math.sin(T * 7) * 0.08 : 0; }
  if (s === 'warn') { o.sy = 0.86 - 0.16 * q; o.sx = 1.08 + 0.1 * q; o.y = 4 + 3 * q; o.x = m ? Math.sin(t * 52) * 1.3 : 0; o.a = -0.14 * d; o.legs = 1.25; o.f = 'grin'; }
  if (s === 'jump') { o.z = Math.sin(q * Math.PI) * (e.hop ?? 30); o.sy = 1.14; o.sx = 0.92; o.a = mix(-0.35, 0.3, q) * d; o.legs = 1.3; o.f = 'grin'; }
  if (s === 'ride') { const n = countOf(e), beat = m ? Math.exp(-(e.pip ?? t % 1) * 7) : 0; o.y = -40; o.sx = o.sy = 0.92 + beat * 0.14; o.a = m ? Math.sin(t * 24) * (n < 3 ? 0.12 : 0.05) : 0.06; o.f = n < 3 && (!m || t % 0.24 < 0.12) ? 'hot' : 'grin'; o.legs = 0.8; }
  if (s === 'thrown') { o.a = m ? t * 15 * d : 0.9 * d; o.z = 10; o.f = 'hit'; o.legs = 1.2; }
  if (s === 'hit') { o.a = -0.25 * d; o.sx = 0.94; o.f = 'hit'; }
  return o;
}
const tickFig = (ctx, e, o, fn) => at(ctx, e.x + o.x * o.k, e.y + (o.y - o.z) * o.k, o.a, o.k * o.sx, o.k * o.sy, fn);
const tickLegs = (ctx, env, o, fl) => { for (const u of [-1, 1]) for (let i = 0; i < 3; i++) at(ctx, u * 11, -3 + i * 6, u * ((i - 1) * 0.34 + (o.s === 'jump' ? 0.7 : 0) + (env.motion && o.s !== 'ride' ? Math.sin(env.time * 14 + i * 2 + u) * (o.s === 'walk' ? 0.3 : 0.08) : 0)), u * o.legs, 1, () => put(ctx, tickLeg(), 0, 0, 1, fl)); };
export function drawTick(ctx, e, env) {
  const o = tickPose(e, env), { s, k } = o, fl = !!e.flash, t = e.t || 0, m = env.motion;
  if (s === 'burst') { const q = progress(e, 0.4), R = e.burst ?? 70; if (q >= 1) return; ctx.globalAlpha = q < 0.5 ? 1 : 2 - q * 2; put(ctx, boom(), e.x, e.y, R / 37 * (m ? 0.45 + 0.55 * Math.sqrt(q) : 0.85)); put(ctx, tickBits(), e.x, e.y, k * (m ? 1 + q * 1.6 : 1.7)); ctx.globalAlpha = 1; return; }
  if (s === 'defeated') { shadow(ctx, e.x, e.y + 14 * k, 20 * k, 6 * k); put(ctx, tickWreck(), e.x, e.y, k * (m ? 1 + 0.2 * Math.exp(-t * 9) : 1), fl); return; }
  if (s !== 'ride') shadow(ctx, e.x, e.y + 18 * k, (17 - o.z * 0.2) * k, 5.5 * k);
  tickFig(ctx, e, o, () => {
    tickLegs(ctx, env, o, fl); put(ctx, tickBody(o.f), 0, 0, 1, fl); if (!fl && o.f !== 'hit') pupils(ctx, T_EYES, 4, lookAt(e, env), 1, o.f === 'calm' ? INK : HOT);
  });
}
/** ride: e.count 5..1 (default: from t), e.burst (70) = the ring that shows from 3 on; e.pip = 0..1 how much of this second is gone (default t % 1). warn: e.range (110) along facing. */
export function drawTickTell(ctx, e, env) {
  const o = tickPose(e, env), { s, k } = o, t = e.t || 0, m = env.motion, R = e.burst ?? 70, a = e.facing || 0;
  if (s === 'burst') { const q = progress(e, 0.4); if (q >= 1) return; ctx.globalAlpha = 1 - q * 0.6; for (const [c, w] of [[INK, 9], [SIGN.dust, 5]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(e.x, e.y, R * (m ? 0.5 + 0.5 * Math.sqrt(q) : 1), 0, TAU); ctx.stroke(); } ctx.globalAlpha = (1 - q) * 0.7; put(ctx, boom(), e.x, e.y, R / 37 * (m ? 0.45 + 0.55 * Math.sqrt(q) : 0.85)); ctx.globalAlpha = 1; return; }
  if (s === 'defeated') return;
  if (s === 'warn') { const D = e.range ?? 110, q = progress(e, 0.6); spare(ctx, env, () => { at(ctx, e.x, e.y, 0, 1, 1, () => area(ctx, (u) => ctx.arc(0, 0, D * u, 0, TAU), q)); chevs(ctx, e.x, e.y, a, 34 * k, D - 14, 30, 0.75); }); }
  if (s === 'jump' && e.land) spare(ctx, env, () => { const p = e.land, h = p.half; ctx.fillStyle = 'rgba(255,77,94,0.09)'; at(ctx, e.x, e.y, Math.atan2(p.y - e.y, p.x - e.x), 1, 1, () => { ctx.beginPath(); ctx.roundRect(-h, -h, Math.hypot(p.x - e.x, p.y - e.y) + h * 2, h * 2, h); ctx.fill(); }); at(ctx, p.x, p.y, 0, 1, 1, () => area(ctx, (u) => ctx.arc(0, 0, p.r * u, 0, TAU), 1)); });
  if (s === 'ride' || s === 'thrown') { const n = countOf(e); if (n <= 3) { ctx.globalAlpha = [0, 1, 0.75, 0.5][n]; blast(ctx, e.x, e.y, R, s === 'ride' ? (3 - n + clamp01(e.pip ?? t % 1)) / 3 : 0); ctx.globalAlpha = 1; } }
  if (!e.flash) tickFig(ctx, e, o, () => { ctx.globalAlpha = s === 'ride' || s === 'jump' || s === 'thrown' ? 0.8 : DIM_LIFT; tickLegs(ctx, env, o); put(ctx, tickBody(o.f)); ctx.globalAlpha = 1; put(ctx, tickGlow(o.f)); if (o.f !== 'hit') pupils(ctx, T_EYES, 4, lookAt(e, env), 1, o.f === 'calm' ? INK : HOT); });
  if (s === 'walk') { const u = m ? (env.time + (e.seed || 0)) % 1 : 0.2; if (u < 0.45) { ctx.globalAlpha = 1 - u / 0.45; for (const d of [-1, 1]) arcs(ctx, e.x, e.y - 4 * k, (24 + u * 12) * k, d > 0 ? -0.5 : Math.PI + 0.5, 0.35, SIGN.dust, 2.2); ctx.globalAlpha = 1; } }   // every tick can be seen
  if (s === 'warn') warnMark(ctx, e.x, e.y - 42 * k, env, t, k);
  if (s === 'ride' || s === 'thrown') {
    const n = countOf(e), z = k * (n < 3 ? 1.22 : 1.08) * (m && s === 'ride' ? 1 + 0.3 * Math.exp(-(e.pip ?? t % 1) * 9) : 1), x = e.x, y = e.y - (s === 'ride' ? 90 : 50) * k;
    put(ctx, countSpr(n, n < 3 ? 1 : 0), x, y, z); ctx.lineCap = 'butt'; ctx.strokeStyle = n < 3 ? SIGN.danger : '#fff3d6'; ctx.lineWidth = 3.4 * z; ctx.beginPath(); ctx.arc(x, y, 19.6 * z, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.02, 1 - clamp01(e.pip ?? (s === 'ride' ? t % 1 : 0)))); ctx.stroke();
  }
}

// ======================================================================
// Card Shark: swims under the floor, only a fin of index cards shows
// ======================================================================
export const SHARK_STATES = ['fin', 'circle', 'warn', 'leap', 'stuck', 'hit', 'defeated'];
const H = COL.shark, S_EYE = [[13, -7]];
/** A fan of index cards standing up, leaning back. Nose of the shark to +x. */
const cards = (g, L) => { for (let r = 3; r >= 0; r--) { g.save(); g.translate(5 - r * 4.4, 0); g.rotate(-0.12 - r * 0.13); tPoly(g, [[-8, 2], [8, 2], [8, -21 + r * 2.6], [1, -30 + r * 3], [-8, -30 + r * 3]], r % 2 ? H.card : H.card2, L, 3.8); g.fillStyle = H.tab; g.fillRect(-6, -28 + r * 3, 6, 5); if (!r) for (const y of [-18, -13, -8]) stroke(g, [[-4.6, y], [5, y]], '#c98a72', 1.5); g.restore(); } };
/** The fin through a torn slot in the floor: bent plate edges, so it is clearly IN the floor. */
const finSpr = (d) => part(`kws|fin|${d}`, [-32, -38, 30, 16], (g) => {
  fillEll(g, 0, 4, 25, 8, INK); fillEll(g, 0, 4, 21, 5.4, '#1a0d08'); cards(g, LV[d]);
  for (const [x, h] of [[-20, 3], [-12, 6], [-3, 7], [7, 7], [16, 5]]) tPoly(g, [[x - 4, 10.6 - Math.abs(x) * 0.14], [x + 5, 10.6 - Math.abs(x) * 0.14], [x + 1, 11 - h - Math.abs(x) * 0.1]], BRASS.steel, LV[d], 2.6);
}, SS);
const wake = () => part('kws|wake', [-52, -24, 6, 24], (g) => { for (const [c, w] of [[INK, 5.6], ['#ffc49a', 2.6]]) for (let i = 0; i < 3; i++) { g.globalAlpha = 1 - i * 0.25; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(-8 - i * 11, 0, 13 + i * 2, 11 + i * 4, 0, Math.PI * 0.66, Math.PI * 1.34); g.stroke(); } g.globalAlpha = 1; });   // ripples behind it, wider as they age
const peek = () => part('kws|peek', [-15, -8, 15, 8], (g) => { fillEll(g, 0, 0, 13, 5.6, INK); for (const x of [-5.6, 5.6]) { eyeWhite(g, x, 0.6, 3.5); g.fillStyle = INK; g.fillRect(x - 5, -6, 10, 4.6); } }, SS);   // two eyes in the slot, half shut
const sharkMouth = (o) => (q) => { if (o) { q.moveTo(33, -11); q.quadraticCurveTo(20, -4, 7, 1); q.quadraticCurveTo(16, 12, 26, 17); q.quadraticCurveTo(22, 4, 33, -11); } else { q.moveTo(32, -1); q.quadraticCurveTo(20, 7, 7, 3); q.quadraticCurveTo(20, 9.6, 32, -1); } q.closePath(); };
/** The whole shark from the side, nose to +x. m = open, shut, daze, hit, dead. The tail is its own sprite. */
const sharkBody = (m, d) => part(`kws|body|${m}|${d}`, [-34, -42, 42, 26], (g) => {
  const L = LV[d], o = m === 'open' || m === 'daze'; g.save(); g.translate(-3, -9); g.scale(0.72, 0.72); cards(g, L); g.restore();
  const nose = o ? [37, -14] : [38, -4];
  toon(g, (q) => { q.moveTo(-28, 2); q.quadraticCurveTo(-14, -17, 8, -18); q.quadraticCurveTo(26, -18, ...nose); if (o) { q.lineTo(8, 1); q.lineTo(29, 18); q.quadraticCurveTo(12, 21, -2, 15); } else { q.quadraticCurveTo(30, 12, 6, 15); } q.quadraticCurveTo(-16, 13, -28, 2); q.closePath(); }, H.top, { cx: 4, cy: -1, rx: 32, ry: 18 }, L);
  g.fillStyle = H.belly; g.beginPath(); if (o) { g.moveTo(-18, 6); g.quadraticCurveTo(-4, 5, 6, 3); g.lineTo(26, 17); g.quadraticCurveTo(8, 18, -4, 13); } else { g.moveTo(-18, 6); g.quadraticCurveTo(4, 9, 32, 1); g.quadraticCurveTo(22, 12, 5, 13); } g.quadraticCurveTo(-12, 11, -18, 6); g.fill();
  g.fillStyle = H.mouth; g.beginPath(); sharkMouth(o)(g); g.fill();
  if (o) { for (let i = 0; i < 4; i++) { const u = i / 4; for (const [ax, ay, bx, by, s] of [[33, -11, 9, 0, 1], [27, 16, 9, 2.6, -1]]) { const x = mix(ax, bx, u), y = mix(ay, by, u); tPoly(g, [[x, y], [x - 5.4, y + (s > 0 ? 2.6 : -3)], [x - 3.4, y + s * 7]], '#ffffff', L, 1.6); } } } else for (let i = 0; i < 5; i++) tPoly(g, [[29 - i * 4.6, 1 + i * 0.7], [25.4 - i * 4.6, 2 + i * 0.6], [27 - i * 4.6, 6.6]], '#ffffff', L, 1.4);
  for (const x of [-1, 3, -5]) stroke(g, [[x, -3], [x - 1.6, 4]], dark(H.top, 0.4), 1.7);
  toon(g, (q) => { q.moveTo(0, 9); q.quadraticCurveTo(-6, 20, -14, 21); q.quadraticCurveTo(-12, 13, -9, 8); q.closePath(); }, H.top, { cx: -7, cy: 14, rx: 7, ry: 7 }, L, 3.4); sharkEye(g, m);
});
function sharkEye(g, m) { const [x, y] = S_EYE[0]; eye(g, x, y, 4.8, { daze: 'daze', hit: 'wince', dead: 'dead' }[m] || 'open', -1); if (m === 'open' || m === 'shut') stroke(g, [[x - 6, y - 8], [x + 6.4, y - 4.6]], INK, 3); }
const sharkGlow = (m) => spr(`kws|glow|${m}`, 25, (g) => sharkEye(g, m));
const sharkTail = (d) => part(`kws|tail|${d}`, [-26, -20, 6, 18], (g) => toon(g, (q) => { q.moveTo(3, -5); q.quadraticCurveTo(-8, -4, -20, -16); q.quadraticCurveTo(-17, -4, -13, 0); q.quadraticCurveTo(-16, 6, -17, 14); q.quadraticCurveTo(-7, 6, 3, 5); q.closePath(); }, H.top, { cx: -8, cy: -1, rx: 12, ry: 14 }, LV[d]));
/** Loose cards and bent plates flying off where it breaks the floor. */
const splash = () => spr('kws|splash', 40, (g) => { for (let i = 0; i < 9; i++) { const a = -Math.PI * (0.06 + i * 0.11), r = 24 + (i * 7) % 11; g.save(); g.translate(Math.cos(a) * r, 8 + Math.sin(a) * r * 0.9); g.rotate(a + i); tPoly(g, i % 3 ? [[-5, -4], [5, -4], [5, 4], [-5, 4]] : [[-4, 3], [4, 3], [0, -5]], i % 3 ? H.card : BRASS.steel, L0, 2.8); g.restore(); } });
const hole = () => part('kws|hole', [-34, -16, 34, 18], (g) => { fillEll(g, 0, 0, 29, 11, INK); fillEll(g, 0, 1, 25, 8, '#1a0d08'); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, x = Math.cos(a) * 27, y = Math.sin(a) * 10; tPoly(g, [[x - 5, y + 2], [x + 5, y + 2], [x * 0.78, y * 0.55]], BRASS.steel, L0, 2.4); } });
const jaws = () => spr('kws|jaws', 38, (g) => { for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; g.save(); g.rotate(a); tPoly(g, [[35, -6.4], [35, 6.4], [21, 0]], '#ffffff', undefined, 3.6); g.restore(); } });   // a ring of teeth, points in
const sharkHeap = () => spr('kws|heap', 34, (g) => { for (let i = 0; i < 12; i++) { g.save(); g.translate(-24 + (i * 17) % 48, 9 + (i * 11) % 12); g.rotate(i * 1.3); tPoly(g, [[-7, -5], [7, -5], [7, 5], [-7, 5]], i % 2 ? H.card : H.card2, L0, 3.2); g.fillStyle = H.tab; g.fillRect(-6, -4, 5, 3); g.restore(); } g.save(); g.translate(-2, 2); g.rotate(0.3); g.scale(0.78, 0.78); put(g, sharkBody('dead', 1)); g.restore(); });
const targetOf = (e, d) => e.target || { x: e.x + Math.cos(e.facing || 0) * d, y: e.y + Math.sin(e.facing || 0) * d };
function sharkPose(e, env) {
  const s = stateOf(e, SHARK_STATES), k = (e.r || 16) / 16, d = dirOf(e), t = e.t || 0, m = env.motion, T = env.time + (e.seed || 0), q = progress(e, { warn: 0.7, leap: 0.45 }[s] || 1), o = { s, k, d, z: 0, a: 0, m: 'shut', tail: m ? Math.sin(T * 9) * 0.22 : 0, q, sy: 1 };
  if (s === 'leap') { o.z = Math.sin(q * Math.PI) * (e.hop ?? 34); o.a = mix(-0.62, 0.6, q); o.m = q < 0.66 ? 'open' : 'shut'; }
  if (s === 'stuck') { o.a = -0.12 + (m ? Math.sin(t * 13) * 0.07 : 0); o.m = 'daze'; o.tail = m ? Math.sin(t * 17) * 0.7 : 0.5; o.sy = m ? 1 + Math.sin(t * 13) * 0.04 : 1; }
  if (s === 'hit') { o.a = -0.3; o.m = 'hit'; o.z = 4; }
  return o;
}
const sharkFig = (ctx, e, o, fn) => at(ctx, e.x, e.y - o.z * o.k, 0, o.k * o.d, o.k * o.sy, () => { ctx.rotate(o.a); fn(); });
/** warn: e.target { x, y } (default e.range 90 along facing) and e.bite (34) = the ring it will bite. leap: the game moves x, y; the art adds the height. */
export function drawShark(ctx, e, env) {
  const o = sharkPose(e, env), { s, k, d } = o, fl = !!e.flash, t = e.t || 0, m = env.motion;
  if (s === 'defeated') { put(ctx, sharkHeap(), e.x, e.y, k * (m ? 1 + 0.2 * Math.exp(-t * 9) : 1), fl); return; }
  if (s === 'fin' || s === 'circle' || s === 'warn') {
    const T = env.time + (e.seed || 0), a = e.facing || 0, j = s === 'warn' && m ? Math.sin(t * 50) * 1.8 : 0, sink = s === 'warn' ? 0.55 + 0.45 * (1 - o.q) : 1;
    if (s !== 'warn') at(ctx, e.x, e.y + 6 * k, a, k, k * 0.8, () => put(ctx, wake(), -12 + (m ? Math.sin(T * 5) * 2 : 0), 0));
    at(ctx, e.x + j, e.y, s === 'circle' ? 0.16 * d : m ? Math.sin(T * 3) * 0.05 : 0, d * k, k * sink, () => put(ctx, finSpr(d), 0, 0, 1, fl)); return;
  }
  if (s === 'leap' && o.q < 0.6) { ctx.globalAlpha = 1 - o.q / 0.6; put(ctx, splash(), e.x, e.y, k * (0.8 + (m ? o.q : 0.3))); ctx.globalAlpha = 1; }
  if (s === 'stuck') put(ctx, hole(), e.x - 16 * d * k, e.y + 12 * k, k); else shadow(ctx, e.x, e.y + 15 * k, (30 - o.z * 0.2) * k, 8 * k);
  sharkFig(ctx, e, o, () => { at(ctx, -26, 1, o.tail, 1, 1, () => put(ctx, sharkTail(d), 0, 0, 1, fl)); put(ctx, sharkBody(o.m, d), 0, 0, 1, fl); if (!fl && (o.m === 'open' || o.m === 'shut')) pupils(ctx, S_EYE, 4.8, lookAt(e, env), d, HOT); });
}
export function drawSharkTell(ctx, e, env) {
  const o = sharkPose(e, env), { s, k, d } = o, t = e.t || 0, m = env.motion;
  if (s === 'defeated') return;
  if (s === 'fin' || s === 'circle' || s === 'warn') {
    const j = s === 'warn' && m ? Math.sin(t * 50) * 1.8 : 0, sink = s === 'warn' ? 0.55 + 0.45 * (1 - o.q) : 1, T = env.time + (e.seed || 0);
    if (s === 'warn') { const p = targetOf(e, e.range ?? 90), R = e.bite ?? 34, a = Math.atan2(p.y - e.y, p.x - e.x), D = Math.hypot(p.x - e.x, p.y - e.y), z = R / 34 * mix(1.3, 0.96, ease(o.q)); spare(ctx, env, () => { lane(ctx, e.x, e.y, a, D, R, o.q); at(ctx, p.x, p.y, 0, z, z, () => put(ctx, jaws())); chevs(ctx, e.x, e.y, a, 44 * k, D - R - 10, Math.max(26, (D - 80) / 6), 0.75); }); }
    if (e.flash) return; ctx.globalAlpha = s === 'warn' ? 0.7 : 0.55; at(ctx, e.x + j, e.y, s === 'circle' ? 0.16 * d : m ? Math.sin(T * 3) * 0.05 : 0, d * k, k * sink, () => put(ctx, finSpr(d))); ctx.globalAlpha = 1;
    if (s === 'circle') { const p = e.orbit; if (p) { ctx.globalAlpha = 0.7; const a = Math.atan2(e.y - p.y, e.x - p.x), w = e.spinDir || 1; arcs(ctx, p.x, p.y, Math.hypot(e.x - p.x, e.y - p.y), a - w * 0.75, 0.45, SIGN.dust, 2.6); ctx.globalAlpha = 1; } }
    if (s !== 'fin') { at(ctx, e.x + 25 * d * k, e.y + 8 * k, 0, k, k, () => { put(ctx, peek()); pupils(ctx, [[-5.6, 1.6], [5.6, 1.6]], 3.5, lookAt(e, env), 1, HOT); }); }
    if (s === 'warn') warnMark(ctx, e.x, e.y - 48 * k, env, t, k); return;
  }
  if (!e.flash) sharkFig(ctx, e, o, () => { ctx.globalAlpha = s === 'leap' ? 0.75 : DIM_LIFT; at(ctx, -26, 1, o.tail, 1, 1, () => put(ctx, sharkTail(d))); put(ctx, sharkBody(o.m, d)); ctx.globalAlpha = 1; put(ctx, sharkGlow(o.m)); if (o.m === 'open' || o.m === 'shut') pupils(ctx, S_EYE, 4.8, lookAt(e, env), d, HOT); });
  if (s === 'leap') { const R = e.bite ?? 34, p = e.target; if (p) spare(ctx, env, () => lane(ctx, e.x, e.y, Math.atan2(p.y - e.y, p.x - e.x), Math.hypot(p.x - e.x, p.y - e.y), R, 0)); }
  if (s === 'stuck') { stars(ctx, e.x + 12 * d * k, e.y - 34 * k, 15 * k, env, t, k); marks(ctx, e.x + 2 * d * k, e.y - 4 * k, 40 * k, 29 * k, env, t); }
}

// ======================================================================
// Qwerty Crab: types a row, "Ding!", slides back
// ======================================================================
export const CRAB_STATES = ['ready', 'type', 'ding', 'slide', 'hit', 'defeated', 'walk'];
const Q = COL.crab, C_EYES = [[-7.4, -3], [7.4, -3]];
const crabBody = (f) => part(`kwq|body|${f}`, [-28, -19, 28, 24], (g) => {
  tBox(g, -20, -10, 40, 28, 7, Q.body, L0); tBox(g, -23, -13, 46, 6.5, 3, BRASS.trim, L0);   // the case, and the rail the paper rides on
  for (let l = 0; l < 2; l++) for (let i = 0; i < 6; i++) { fillEll(g, -13.8 + i * 5.5, 7.4 + l * 5.6, 2.9, 2.9, INK); fillEll(g, -13.8 + i * 5.5, 7 + l * 5.6, 2.1, 2.1, Q.paper); }
  crabFace(g, f);
}, SS);
function crabFace(g, f) { const m = { hit: 'wince', dead: 'dead' }[f] || 'open'; C_EYES.forEach(([x, y], i) => eye(g, x, y, 4.6, m, i ? -1 : 1)); if (m === 'open') { stroke(g, [[-13, -10.4], [-3, -7.4]], INK, 2.8); stroke(g, [[13, -10.4], [3, -7.4]], INK, 2.8); } if (f === 'ding') { fillEll(g, 0, 2.6, 3.2, 2.8, INK); } }
const crabGlow = (f) => part(`kwq|glow|${f}`, [-16, -14, 16, 7], (g) => crabFace(g, f), SS);
const crabLeg = () => part('kwq|leg', [-4, -5, 16, 14], (g) => limb(g, [[0, 0], [8, -1], [11, 10]], Q.leg, 3), SS);
const crabClaw = () => part('kwq|claw', [-14, -14, 15, 18], (g) => { limb(g, [[-8, 14], [-2, 5]], Q.arm, 4); tEll(g, 0, 0, 9, 7.8, Q.claw, L0, -0.3); g.fillStyle = INK; g.beginPath(); g.moveTo(1, -1); g.lineTo(12, -8); g.lineTo(12, 3); g.closePath(); g.fill(); }, SS);
const paperSpr = () => part('kwq|paper', [-18, -26, 18, 4], (g) => { tBox(g, -14, -22, 28, 25, 2, Q.paper, L0); }, SS);
const keyHot = () => spr('kwq|key', 5, (g) => { fillEll(g, 0, 0, 3.6, 3.6, INK); fillEll(g, 0, 0, 2.6, 2.6, '#ffb43a'); });
const bellSpr = () => spr('kwq|bell', 16, (g) => { fillEll(g, 0, 8, 3, 3, INK); toon(g, (q) => { q.moveTo(-10, 6); q.quadraticCurveTo(-8, 3, -8, -1); q.bezierCurveTo(-8, -12, 8, -12, 8, -1); q.quadraticCurveTo(8, 3, 10, 6); q.closePath(); }, '#ffb43a', { cx: 0, cy: -2, rx: 9, ry: 8 }, L0, 4); });
const crabWreck = () => part('kwq|wreck', [-34, -24, 34, 26], (g) => { for (const [x, a, s] of [[-14, 0.5, -1], [14, 0.5, 1]]) at(g, x, 12, 0, s, 1, () => put(g, crabLeg(), 6, 0)); at(g, 0, 4, 0.16, 1, 0.9, () => { at(g, 9, -10, 0.7, 0.9, 0.9, () => put(g, paperSpr())); put(g, crabBody('dead')); }); at(g, -17, 0, -0.9, 1, 1, () => spring(g, 14, 3.6, 4, Q.claw, 2)); for (const [x, y] of [[-26, 17], [-18, 21], [22, 19], [28, 13]]) { fillEll(g, x, y, 4, 4, INK); fillEll(g, x, y, 2.8, 2.8, Q.paper); } }, SS);
const shoveSpr = () => part('kwq|shove', [-46, -20, 4, 20], (g) => { for (const [y, l] of [[-13, 26], [0, 42], [13, 30]]) for (const [c, w] of [[INK, 5.6], [SIGN.dust, 2.6]]) stroke(g, [[-l, y], [0, y]], c, w); });
/** dir = the way it scuttles while typing (default -1, left); it slides back the other way. col 0..1 = how far along the line. */
function crabPose(e, env) {
  const s = stateOf(e, CRAB_STATES), k = (e.r || 17) / 17, dir = e.dir || -1, t = e.t || 0, m = env.motion, T = env.time + (e.seed || 0), q = progress(e, { ready: 0.6, type: 1.4, ding: 0.5, slide: 0.35 }[s] || 1);
  const col = { ready: 0, type: e.col ?? q, ding: 1, slide: 1 - ease(q) }[s] ?? 0.4, o = { s, k, dir, q, col, x: 0, y: 0, a: 0, f: 'calm', claw: m ? Math.sin(T * 4) * 1.6 : 0, leg: m && (s === 'type' || s === 'slide' || s === 'walk') ? Math.sin(T * (s === 'slide' ? 40 : 18)) : 0 };
  if (s === 'walk') o.y = m ? -Math.abs(Math.sin(T * 9)) * 1.6 : 0;
  if (s === 'ready') { o.claw = -7 * ease(clamp01(q * 2)); o.y = 2; o.x = m ? Math.sin(t * 48) : 0; }
  if (s === 'type') { o.y = m ? Math.abs(Math.sin(t * 22)) * 1.6 : 0; o.claw = m ? Math.sin(t * 24) * 5 : 3; }
  if (s === 'ding') { o.f = 'ding'; o.y = m ? -9 * Math.exp(-t * 7) : -3; o.claw = -9; }
  if (s === 'slide') { o.a = 0.13 * -dir; o.claw = 2; }
  if (s === 'hit') { o.f = 'hit'; o.a = -0.16 * dir; o.claw = -5; }
  return o;
}
const crabFig = (ctx, e, o, fn) => at(ctx, e.x + o.x * o.k, e.y + o.y * o.k, o.a, o.k, o.k, fn);
const crabLegs = (ctx, o, fl) => { for (const u of [-1, 1]) for (let i = 0; i < 2; i++) at(ctx, u * 15, 8 + i * 4, 0, u, 1, () => at(ctx, 0, 0, o.leg * (i ? 0.3 : -0.3) * u, 1, 1, () => put(ctx, crabLeg(), 0, 0, 1, fl))); };
export function drawCrab(ctx, e, env) {
  const o = crabPose(e, env), { s, k } = o, fl = !!e.flash, t = e.t || 0, m = env.motion;
  shadow(ctx, e.x, e.y + 20 * k, 27 * k, 7 * k); if (s === 'defeated') { put(ctx, crabWreck(), e.x, e.y, k * (m ? 1 + 0.2 * Math.exp(-t * 9) : 1), fl); return; }
  if (s === 'slide') at(ctx, e.x, e.y, o.dir > 0 ? Math.PI : 0, k, k, () => put(ctx, shoveSpr(), -26, 0));
  crabFig(ctx, e, o, () => {
    crabLegs(ctx, o, fl);
    const cx = mix(8, -8, o.col) * -o.dir; at(ctx, cx, -10, 0, 1, 1, () => { put(ctx, paperSpr(), 0, 0, 1, fl); if (!fl) for (let i = 0; i < 3; i++) stroke(ctx, [[-10, -17 + i * 5], [i < 2 ? 9 - i * 4 : -10 + 19 * o.col, -17 + i * 5]], '#a5533f', 1.7); });
    put(ctx, crabBody(o.f), 0, 0, 1, fl); for (const u of [-1, 1]) at(ctx, u * 26, -5 + o.claw * (s === 'type' ? u : 1), 0, u, 1, () => put(ctx, crabClaw(), 0, 0, 1, fl));
    if (fl) return; if (s === 'type' || s === 'ready') { const n = m ? Math.floor(env.time * 11) : 4; for (const j of [n, n * 5 + 3]) put(ctx, keyHot(), -13.8 + (j % 6) * 5.5, 7.6 + (Math.floor(j / 6) % 2) * 5.6); }
    if (o.f !== 'hit') pupils(ctx, C_EYES, 4.6, lookAt(e, env), 1, s === 'ready' || s === 'type' ? HOT : INK); if (s === 'ding') at(ctx, 0, -40, m ? Math.sin(t * 34) * 0.4 * Math.exp(-t * 3) : 0.2, 1, 1, () => put(ctx, bellSpr()));
  });
}
/** Arrows along the row the letters fly from: e.line long from e.rowX (default x) toward dir, `ahead` px along facing, lit up to q. e.gap = where along the row the safe gap is, e.gapHalf wide each side. */
function crabRow(ctx, e, env, q, ahead, step) { const D = e.line ?? 130, a = e.facing || 0, dir = e.dir || -1, n = Math.max(3, Math.round(D / step)); spare(ctx, env, () => { for (let i = 0; i <= n; i++) { const d = D * i / n; if (e.gap !== undefined && Math.abs(d - e.gap) < (e.gapHalf ?? 50)) continue; ctx.globalAlpha = i / n <= q ? 1 : 0.5; at(ctx, (e.rowX ?? e.x) + dir * d + Math.cos(a) * ahead, e.y + Math.sin(a) * ahead, a, 1, 1, () => put(ctx, chev(), 0, 0, 0.9)); } ctx.globalAlpha = 1; }); }
/** ready: e.line (130) = length of the row, e.ahead (34) = how far in front of it, bullets fly along facing (default down the screen for the game to choose). ding: the same row without e.gap. */
export function drawCrabTell(ctx, e, env) {
  const o = crabPose(e, env), { s, k, dir } = o, t = e.t || 0, m = env.motion, a = e.facing || 0;
  if (s === 'defeated') return;
  if (s === 'ready') { crabRow(ctx, e, env, o.q, e.ahead ?? 34 * k, 34); }
  if (s === 'ding') { crabRow(ctx, e, env, 1, (e.ahead ?? 34 * k) + 22, 24); }   // the letters fly now: arrows in front of every one, none in the gap
  if (s === 'slide') arcs(ctx, e.x, e.y, 34 * k, dir > 0 ? Math.PI : 0, 0.7, SIGN.dust, 3);   // it only scuttles back: nothing here hurts
  if (!e.flash) crabFig(ctx, e, o, () => { ctx.globalAlpha = DIM_LIFT; crabLegs(ctx, o); put(ctx, crabBody(o.f)); for (const u of [-1, 1]) at(ctx, u * 26, -5 + o.claw * (s === 'type' ? u : 1), 0, u, 1, () => put(ctx, crabClaw())); ctx.globalAlpha = 1; put(ctx, crabGlow(o.f)); if (o.f !== 'hit') pupils(ctx, C_EYES, 4.6, lookAt(e, env), 1, s === 'ready' || s === 'type' ? HOT : INK); if (s === 'ding') at(ctx, 0, -40, m ? Math.sin(t * 34) * 0.4 * Math.exp(-t * 3) : 0.2, 1, 1, () => put(ctx, bellSpr())); });
  if (s === 'ding') { const z = k * pop(env, t); put(ctx, shout('DING!', 34, 18, 17), e.x - dir * 6 * k, e.y - 70 * k, z * signScale(17)); for (const d of [-1, 1]) arcs(ctx, e.x, e.y - 42 * k, (18 + (m ? (t * 26) % 10 : 4)) * k, d > 0 ? 0 : Math.PI, 0.6, SIGN.dust, 2.4); }
  if (s === 'ready') warnMark(ctx, e.x, e.y - 50 * k, env, t, k);
}
const ABC = 'QWERTYUIOPASDFGHJKLZXCVBNM';
const keySpr = (ch) => spr(`kwq|let|${ch}`, 13, (g) => { fillEll(g, 0, 0, 11.6, 11.6, INK); fillEll(g, 0, 0, 9.6, 9.6, '#ff3b4e'); fillEll(g, 0, -0.6, 7.4, 7.2, '#fff3d6'); g.font = `900 12px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#a0101f'; g.fillText(ch, 0, 0.2); });
/** A typed key in flight. p = { x, y, a: heading, n: 0..25 (which letter), t, r (default 9) }. Red rim = the enemy page colour. drawLetterTell after the lights. */
export function drawLetter(ctx, p, env) { const s = (p.r || 9) / 9; for (let i = 2; i > 0; i--) { ctx.globalAlpha = 0.34 / i; fillEll(ctx, p.x - Math.cos(p.a || 0) * i * 7 * s, p.y - Math.sin(p.a || 0) * i * 7 * s, 7 * s, 7 * s, '#ff3b4e'); } ctx.globalAlpha = 1; at(ctx, p.x, p.y, env.motion ? Math.sin((p.t ?? env.time) * 14 + (p.n || 0)) * 0.3 : 0, s, s, () => put(ctx, keySpr(ABC[(((p.n || 0) | 0) % 26 + 26) % 26]))); }
export function drawLetterTell(ctx, p, env) { ctx.globalAlpha = 0.85; at(ctx, p.x, p.y, env.motion ? Math.sin((p.t ?? env.time) * 14 + (p.n || 0)) * 0.3 : 0, (p.r || 9) / 9, (p.r || 9) / 9, () => put(ctx, keySpr(ABC[(((p.n || 0) | 0) % 26 + 26) % 26]))); ctx.globalAlpha = 1; }

// ======================================================================
// Cuckoo: safe inside its clock, open to a hit only while it shouts
// ======================================================================
export const CUCKOO_STATES = ['shut', 'warn', 'shout', 'hit', 'defeated'];
const U = COL.cuckoo, U_EYES = [[2.6, -3]];
const cuckooHouse = (open) => part(`kwu|house|${open}`, [-32, -42, 32, 30], (g) => {
  tBox(g, -20, -15, 40, 38, 4, U.case, L0); tPoly(g, [[-28, -10], [0, -36], [28, -10], [21, -7], [0, -25], [-21, -7]], U.roof, L0); for (const x of [-15, 15]) at(g, x, 17, 0, 1, 1, () => tEll(g, 0, 0, 3, 3, BRASS.trim, L0, 0, 2.6));
  fillEll(g, 0, 14, 7.6, 7.6, INK); fillEll(g, 0, 14, 6, 6, '#fff3d6'); stroke(g, [[0, 14], [0, 10]], INK, 1.5); stroke(g, [[0, 14], open ? [0.1, 9.4] : [3, 15.4]], INK, 1.5);
  g.fillStyle = INK; g.beginPath(); g.roundRect(-13, -14, 26, 20, [12, 12, 2, 2]); g.fill(); g.fillStyle = '#2a120c'; g.beginPath(); g.roundRect(-11, -12, 22, 17, [10, 10, 1, 1]); g.fill();
  if (open) for (const s of [-1, 1]) tPoly(g, [[s * 11, -12], [s * 21, -15], [s * 21, 7], [s * 11, 5]], BRASS.steel, L0, 3);
  else shutters(g);
}, SS);
/** Steel shutters with a bar across: grey, riveted, nothing to hit. */
function shutters(g) {
  g.save(); g.beginPath(); g.roundRect(-12, -13, 24, 19, [11, 11, 1, 1]); g.clip(); g.fillStyle = BRASS.steel; g.fillRect(-12, -13, 24, 20); g.fillStyle = light(BRASS.steel, 0.35); g.fillRect(-12, -13, 5, 20); g.fillStyle = dark(BRASS.steel, 0.25); for (const y of [-9, -5, -1, 3]) g.fillRect(-12, y, 24, 1.3); g.restore(); stroke(g, [[0, -12], [0, 5]], INK, 2.2);
  tBox(g, -15, -5.4, 30, 5.6, 2, BRASS.steelDk, L0); tBox(g, -4, -6.4, 8, 8.4, 2, light(BRASS.steel, 0.3), L0); fillEll(g, 0, -2.6, 1.4, 1.8, INK);
}
const shutGlow = () => part('kwu|shutglow', [-18, -17, 18, 10], (g) => { g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.roundRect(-12, -13, 24, 19, [11, 11, 1, 1]); g.stroke(); shutters(g); }, SS);
const bird = (f, d) => spr(`kwu|bird|${f}|${d}`, 26, (g) => {   // looks to +x
  const L = LV[d]; for (const [x, a] of [[-4, -2.1], [0, -1.6], [4, -1.1]]) at(g, x, -9, a, 1, 1, () => tEll(g, 5, 0, 6, 2.8, U.crest, L, 0, 3.2)); tPoly(g, [[-9, -1], [-19, -6], [-20, 2], [-17, 7], [-8, 6]], U.crest, L, 3.6); tEll(g, 0, 0, 11.6, 10.6, U.bird, L);
  if (f === 'shout') { fillEll(g, 11, 2, 6, 6.4, '#6a1420'); tPoly(g, [[7, -4], [24, -10], [10, 2]], U.beak, L, 3.6); tPoly(g, [[7, 4], [22, 11], [9, 9]], dark(U.beak, 0.14), L, 3.6); } else tPoly(g, [[9, -3], [22, 1], [9, 5]], U.beak, L, 3.6); birdEye(g, f);
});
function birdEye(g, f) { const [x, y] = U_EYES[0]; eye(g, x, y, 4.6, { hit: 'wince', dead: 'dead' }[f] || 'open', -1); if (f === 'shout') stroke(g, [[x - 6, y - 7], [x + 5, y - 4.6]], INK, 2.8); }
const birdGlow = (f) => spr(`kwu|bglow|${f}`, 13, (g) => birdEye(g, f));
const cone = () => part('kwu|cone', [-6, -3, 6, 17], (g) => { tEll(g, 0, 7, 3.8, 6.6, U.cone, L0, 0, 3.4); for (const y of [4, 7, 10]) stroke(g, [[-2.4, y], [2.4, y + 0.6]], dark(U.cone, 0.4), 1); }, SS);
/** Where the bird is right now, in world px: hit-test this while it shouts. e.reach (30) = how far it springs out along facing. */
export function cuckooBirdAt(e, env = { motion: false }) {
  const s = stateOf(e, CUCKOO_STATES), k = (e.r || 16) / 16, a = e.facing ?? Math.PI, t = e.t || 0, m = env.motion, R = (e.reach ?? 30) * k; let q = 0;
  if (s === 'shout') q = m ? 1 - Math.exp(-t * 14) * Math.cos(t * 26) : 1; if (s === 'hit') q = 0.8; if (s === 'defeated') return { x: e.x + 15 * k * (Math.cos(a) < 0 ? -1 : 1), y: e.y + 25 * k };
  return { x: e.x + Math.cos(a) * R * q, y: e.y - 5 * k + Math.sin(a) * R * q };
}
function birdFig(ctx, e, env, s, k, d, fl, tell) {
  const p = cuckooBirdAt(e, env), f = { shout: 'shout', hit: 'hit', defeated: 'dead' }[s] || 'calm', y0 = e.y - 4 * k, D = Math.hypot(p.x - e.x, p.y - y0);
  if (!tell && D > 6) at(ctx, e.x, y0, Math.atan2(p.y - y0, p.x - e.x), 1, 1, () => { const n = 5, q = []; for (let i = 0; i <= n * 4; i++) q.push([D * i / (n * 4), Math.sin(i / 4 * TAU) * 5 * k]); tube(ctx, q, 2.4 * k, BRASS.steel, fl); });
  at(ctx, p.x, p.y, s === 'defeated' ? 1.3 * d : 0, k * d, k, () => { if (!tell) put(ctx, bird(f, d), 0, 0, 1, fl); else { ctx.globalAlpha = 0.8; put(ctx, bird(f, d)); ctx.globalAlpha = 1; put(ctx, birdGlow(f)); } if (!fl && f === 'shout') pupils(ctx, U_EYES, 4.6, lookAt(e, env), d, HOT); });
}
/** e.x, e.y = the middle of the clock on the wall. e.ping = seconds since a book bounced off the shut clock (a steel spark shows for 0.3 s). */
export function drawCuckoo(ctx, e, env) {
  const s = stateOf(e, CUCKOO_STATES), k = (e.r || 16) / 16, d = Math.cos(e.facing ?? Math.PI) < 0 ? -1 : 1, fl = !!e.flash, t = e.t || 0, m = env.motion, T = env.time + (e.seed || 0), j = s === 'warn' && m ? Math.sin(t * 52) * 1.5 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.beginPath(); ctx.roundRect(e.x - 16 * k, e.y - 10 * k, 46 * k, 42 * k, 5); ctx.fill();   // its shadow on the wall
  for (const u of [-1, 1]) { const y = (m && s !== 'defeated' ? 26 + Math.sin(T * 3) * 4 * u : 26 + u * 3) * k; stroke(ctx, [[e.x + u * 8 * k, e.y + 18 * k], [e.x + u * 8 * k, e.y + y]], INK, 3.6); stroke(ctx, [[e.x + u * 8 * k, e.y + 18 * k], [e.x + u * 8 * k, e.y + y]], BRASS.hi, 1.6); put(ctx, cone(), e.x + u * 8 * k, e.y + y, k, fl); }
  at(ctx, e.x + j, e.y, s === 'defeated' ? 0.2 : s === 'hit' ? -0.06 : 0, k, k, () => put(ctx, cuckooHouse(s === 'shut' ? 0 : 1), 0, 0, 1, fl && s !== 'shut'));
  if (s === 'shout' || s === 'hit' || s === 'defeated') birdFig(ctx, e, env, s, k, d, fl, false);
}
/** warn: the lanes its pages will fly in: e.pages (3), e.spread (0.34) apart, e.half (14) to each side, drawn e.range (130) long. The shout itself hurts nobody, so its waves are pale. */
export function drawCuckooTell(ctx, e, env) {
  const s = stateOf(e, CUCKOO_STATES), k = (e.r || 16) / 16, a = e.facing ?? Math.PI, d = Math.cos(a) < 0 ? -1 : 1, t = e.t || 0, m = env.motion, R = e.range ?? 130, A = e.arc ?? 0.5, q = progress(e, 0.7), T = env.time + (e.seed || 0);
  if (s === 'shut') { ctx.globalAlpha = 0.62; put(ctx, shutGlow(), e.x, e.y, k); ctx.globalAlpha = 1; if (e.ping !== undefined && e.ping < 0.3) { const u = e.ping / 0.3; ctx.globalAlpha = 1 - u * u; for (let i = 0; i < 5; i++) { const b = a + (i - 2) * 0.5, r0 = (20 + u * 8) * k; for (const [c, w] of [[INK, 5.4], ['#d9e2e8', 2.6]]) stroke(ctx, [[e.x + Math.cos(b) * r0, e.y - 4 * k + Math.sin(b) * r0], [e.x + Math.cos(b) * (r0 + 11 * k), e.y - 4 * k + Math.sin(b) * (r0 + 11 * k)]], c, w); } ctx.globalAlpha = 1; } else { const u = m ? T % 2 : 0.3; if (u < 0.4) { ctx.globalAlpha = 1 - u / 0.4; arcs(ctx, e.x, e.y + 14 * k, (13 + u * 8) * k, Math.PI / 2, 0.5, '#d9e2e8', 1.8); ctx.globalAlpha = 1; } } return; }   // tick: a small pale arc under the dial
  if (s === 'defeated') return;
  if (s === 'warn') { const n = e.pages ?? 3, w = e.half ?? 14; spare(ctx, env, () => { for (let i = 0; i < n; i++) { const b = a + (i - (n - 1) / 2) * (e.spread ?? 0.34); lane(ctx, e.x, e.y, b, R, w, q); chevs(ctx, e.x, e.y, b, R * 0.6, R, R * 0.36, 0.75); } }); const j = m ? Math.sin(t * 52) * 1.5 : 0; for (const x of [-4.8, 4.8]) at(ctx, e.x + j + x * k, e.y - 4 * k, 0, k, k * (0.5 + 0.5 * q), () => eyeWhite(ctx, 0, 0, 3.6)); pupils(ctx, [[e.x + j - 4.8 * k, e.y - 4 * k], [e.x + j + 4.8 * k, e.y - 4 * k]], 3.6 * k, lookAt(e, env), 1, HOT); warnMark(ctx, e.x, e.y - 54 * k, env, t, k); return; }
  if (s === 'shout') { const p = cuckooBirdAt(e, env), u = m ? (t * 1.6) % 1 : 0.5; for (let i = 0; i < 4; i++) { const r = (i + u) / 4 * R; if (r < 26 * k) continue; ctx.globalAlpha = Math.min(1, 1.3 - r / R); arcs(ctx, e.x, e.y - 4 * k, r, a, A, SIGN.dust, 2.6); } ctx.globalAlpha = 1; if (!e.flash) birdFig(ctx, e, env, s, k, d, false, true); marks(ctx, p.x, p.y, 21 * k, 18 * k, env, t); put(ctx, shout('CUCKOO!', 46, 18, 17), e.x - d * 12 * k, e.y - 54 * k, k * pop(env, t)); return; }
  if (!e.flash) birdFig(ctx, e, env, s, k, d, false, true);
}

// ======================================================================
// The Grandfather: a clock as tall as the room. The pendulum sweeps the floor, the moustache points to where
// ======================================================================
export const GRANDFATHER_STATES = ['idle', 'point', 'sweep', 'warnChime', 'chime', 'warnWeights', 'weights', 'windup', 'hit', 'stopped', 'defeated'];
const G = COL.clock, PIVOT = 62, FOOT = 312, G_EYES = [[-20, -14], [20, -14]], MOU = '#4a3220';
const phaseOf = (e) => Math.max(1, Math.min(3, Math.round(e.phase || 1)));
/** Where each aim swings: [from, to], radians from straight down, + = to the right. */
export const SWEEPS = { left: [0.1, -1.2], mid: [-0.5, 0.5], right: [-0.1, 1.2] };
export const sweepOf = (e) => [e.from ?? (SWEEPS[e.aim] || SWEEPS.mid)[0], e.to ?? (SWEEPS[e.aim] || SWEEPS.mid)[1]];
const hoodSpr = () => part('kwg|hood', [-108, -164, 108, 84], (g) => {
  tPoly(g, [[-104, -66], [0, -140], [104, -66]], G.roof, L0, 5.4); stroke(g, [[-78, -74], [0, -128], [78, -74]], dark(G.roof, 0.4), 3); tEll(g, 0, -146, 9, 10, BRASS.trim, L0);
  fillEll(g, 0, -92, 19, 19, INK); fillEll(g, 0, -92, 16, 16, '#2a0f0c');
  toon(g, (q) => q.roundRect(-94, -72, 188, 146, 16), G.hood, { cx: 0, cy: 0, rx: 94, ry: 73 }, L0, 5.4);
  for (const s of [-1, 1]) { tBox(g, s * 82 - 7, -60, 14, 122, 6, G.roof, L0); for (const y of [-54, 54]) tEll(g, s * 82, y, 8.5, 5, BRASS.trim, L0, 0, 3); }
  for (const [x, y] of [[-62, -60], [62, -60], [-62, 62], [62, 62]]) { fillEll(g, x, y, 4.2, 4.2, INK); fillEll(g, x, y, 2.8, 2.8, BRASS.trim); }
  tEll(g, 0, 0, 65, 65, BRASS.trim, L0, 0, 5); fillEll(g, 0, 0, 58, 58, INK); fillEll(g, 0, 0, 55.5, 55.5, dark(G.dial, 0.14)); g.save(); g.beginPath(); g.arc(0, 0, 55.5, 0, TAU); g.clip(); fillEll(g, L0[0] * 7, L0[1] * 7, 54, 54, G.dial); g.restore();
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, b = i % 3 ? 47.5 : 44; stroke(g, [[Math.cos(a) * 51, Math.sin(a) * 51], [Math.cos(a) * b, Math.sin(a) * b]], INK, i % 3 ? 2.6 : 5); }
});
const waistSpr = (open) => part(`kwg|waist|${open}`, [-82, 60, 82, 274], (g) => {
  tBox(g, -74, 58, 148, 212, 6, G.case, L0); for (const s of [-1, 1]) tBox(g, s * 64 - 5, 78, 10, 180, 4, dark(G.case, 0.18), L0);
  g.fillStyle = INK; g.beginPath(); g.roundRect(-54, 78, 108, 182, [30, 30, 4, 4]); g.fill(); g.fillStyle = '#2a0f0c'; g.beginPath(); g.roundRect(-50, 82, 100, 174, [27, 27, 2, 2]); g.fill();
  g.save(); g.beginPath(); g.roundRect(-50, 82, 100, 174, [27, 27, 2, 2]); g.clip(); for (const [x, y, r, n] of [[-28, 118, 26, 11], [24, 142, 32, 13], [-22, 184, 30, 12], [28, 214, 24, 10], [-30, 244, 22, 10]]) { g.beginPath(); cog(g, n, r, r * 0.8, x, y); g.fillStyle = open ? '#b5622c' : '#4a2016'; g.fill(); if (open) { g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); } fillEll(g, x, y, r * 0.3, r * 0.3, '#2a0f0c'); } g.restore();
  if (open) tPoly(g, [[50, 82], [78, 92], [78, 268], [50, 256]], '#a87c4c', L0, 4);   // the door hangs open
});
const baseSpr = () => part('kwg|base', [-106, 254, 106, 326], (g) => { tBox(g, -88, 262, 176, 34, 5, G.roof, L0); tBox(g, -70, 270, 140, 18, 4, dark(G.case, 0.12), L0); tBox(g, -98, 292, 196, 20, 6, G.hood, L0); for (const s of [-1, 1]) tEll(g, s * 78, 316, 14, 7, BRASS.trim, L0); });
/** Eyes, brows, mouth and cracks: drawn again at full strength over the dark. */
const G_FACE = { calm: 'open', grin: 'open', roar: 'open', strain: 'wince', hurt: 'wince', daze: 'daze', dead: 'dead' };
const feat = (f, ph) => part(`kwg|feat|${f}|${ph}`, [-58, -56, 58, 58], (g) => {
  if (ph > 1) { stroke(g, [[52, -18], [36, -26], [40, -36], [28, -46]], INK, 2.4); stroke(g, [[36, -26], [30, -20]], INK, 2); } if (ph > 2) { stroke(g, [[-54, 12], [-40, 18], [-42, 30], [-28, 38], [-26, 48]], INK, 2.6); stroke(g, [[-40, 18], [-32, 14]], INK, 2); g.fillStyle = '#2a0f0c'; g.beginPath(); g.moveTo(40, 38); g.lineTo(26, 30); g.lineTo(20, 40); g.lineTo(24, 50); g.fill(); }
  const m = G_FACE[f]; G_EYES.forEach(([x, y], i) => eye(g, x, y, 12, m, i ? -1 : 1));
  const b = { calm: 5, grin: 7, roar: 9, strain: 8, hurt: -4, daze: -5, dead: -3 }[f] + (ph - 1); for (const s of [-1, 1]) stroke(g, [[s * 37, -34 - b * 0.6], [s * 6, -32 + b]], INK, 6.4);
  if (f === 'roar') { fillEll(g, 0, 33, 17, 14, INK); fillEll(g, 0, 34, 14, 11, '#6a1420'); for (const x of [-7, 0, 7]) tPoly(g, [[x - 3.6, 22], [x + 3.6, 22], [x, 29]], '#ffffff', L0, 1.6); fillEll(g, 0, 41, 8, 4, '#ff6b6b'); } else if (f === 'grin') { g.fillStyle = INK; g.beginPath(); g.moveTo(-20, 24); g.quadraticCurveTo(0, 48, 20, 24); g.quadraticCurveTo(0, 32, -20, 24); g.fill(); } else if (f === 'strain') { g.fillStyle = INK; g.beginPath(); g.roundRect(-16, 25, 32, 13, 5); g.fill(); g.fillStyle = '#fff'; for (let i = 0; i < 4; i++) g.fillRect(-13.4 + i * 7, 27.6, 5.6, 8); } else if (f === 'daze') { fillEll(g, 2, 33, 10, 8, INK); toon(g, (q) => q.roundRect(-2, 34, 12, 18, 6), '#ff7a7a', { cx: 4, cy: 43, rx: 6, ry: 9 }, L0, 3); } else stroke(g, f === 'calm' ? [[-9, 31], [9, 31]] : [[-14, 34], [-5, 28], [4, 34], [13, 29]], INK, 3.4);
});
/** Half of the moustache along +x. kind: 'curl' = at rest, 'arrow' = long, with a red head and a pale edge so it reads over the dark floor. */
const mouHalf = (kind, d) => part(`kwg|mou|${kind}|${d}`, kind === 'arrow' ? [-14, -26, 126, 26] : [-12, -24, 70, 26], (g) => {
  const p = kind === 'arrow' ? (q) => { q.moveTo(-2, -9); q.quadraticCurveTo(26, -17, 82, -6); q.lineTo(82, 6); q.quadraticCurveTo(26, 15, -2, 9); q.closePath(); } : (q) => { q.moveTo(-2, -6); q.bezierCurveTo(14, -18, 34, -14, 44, 0); q.bezierCurveTo(50, 7, 58, 2, 56, -10); q.bezierCurveTo(68, 6, 54, 21, 38, 15); q.bezierCurveTo(24, 10, 10, 13, -2, 9); q.closePath(); };
  if (kind === 'arrow') { const head = [[76, -17], [112, 0], [76, 17]]; g.strokeStyle = SIGN.eye; g.lineWidth = 11; g.beginPath(); p(g); g.stroke(); g.beginPath(); head.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke(); toon(g, p, MOU, { cx: 40, cy: 0, rx: 44, ry: 13 }, LV[d], 5); tPoly(g, head, SIGN.danger, LV[d], 5); stroke(g, [[8, -3], [68, -1]], light(MOU, 0.3), 2); } else { toon(g, p, MOU, { cx: 28, cy: 0, rx: 32, ry: 15 }, LV[d], 4.6); stroke(g, [[6, -2], [26, -5], [40, 5]], light(MOU, 0.28), 2.2); }
});
const bobSpr = (f) => part(`kwg|bob|${f}`, [-48, -48, 48, 48], (g) => { tEll(g, 0, 0, 42, 42, G.bob, L0, 0, 5.4); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.39; fillEll(g, Math.cos(a) * 34, Math.sin(a) * 34, 2.6, 2.6, dark(G.bob, 0.45)); } tEll(g, 0, 0, 27, 27, G.core, L0); bobEye(g, f); });
function bobEye(g, f) { eye(g, 0, 0, 16, f, 1); if (f === 'open') { stroke(g, [[-19, -19], [15, -13]], INK, 5.4); } }
const bobGlow = (f) => spr(`kwg|bobglow|${f}`, 26, (g) => bobEye(g, f));
const keySprite = () => part('kwg|key', [-12, -36, 56, 36], (g) => { tBox(g, -8, -6, 26, 12, 3, BRASS.trim, L0); toon(g, (q) => { q.moveTo(16, 0); q.bezierCurveTo(18, -38, 52, -38, 50, -14); q.quadraticCurveTo(48, -3, 38, 0); q.quadraticCurveTo(48, 3, 50, 14); q.bezierCurveTo(52, 38, 18, 38, 16, 0); q.closePath(); }, G.bob, { cx: 34, cy: 0, rx: 18, ry: 30 }, L0, 5); for (const y of [-16, 16]) fillEll(g, 35, y, 6, 7, INK); });
const weightSpr = () => part('kwg|weight', [-32, -68, 32, 20], (g) => {   // a cast-iron pine cone
  g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.arc(0, -58, 6, 0, TAU); g.stroke(); g.strokeStyle = BRASS.trim; g.lineWidth = 4; g.stroke(); tBox(g, -14, -52, 28, 9, 3, BRASS.trim, L0);
  toon(g, (q) => { q.moveTo(-17, -43); q.bezierCurveTo(-34, -30, -26, 2, 0, 15); q.bezierCurveTo(26, 2, 34, -30, 17, -43); q.closePath(); }, G.weight, { cx: 0, cy: -16, rx: 28, ry: 30 }, L0, 5); for (let r = 0; r < 4; r++) for (let i = 0; i < 4 - (r % 2); i++) { const w = [38, 42, 36, 22][r], x = (i - (3 - (r % 2)) / 2) * w / 3.4, y = -35 + r * 11; stroke(g, [[x - 5, y], [x, y + 6], [x + 5, y]], dark(G.weight, 0.45), 2.4); }
});
const dent = () => part('kwg|dent', [-46, -26, 46, 28], (g) => { fillEll(g, 0, 2, 33, 17, INK); fillEll(g, 0, 3, 29, 14, '#241a12'); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, x = Math.cos(a) * 34, y = 2 + Math.sin(a) * 17; tPoly(g, [[x - 6, y + 3], [x + 6, y + 3], [x * 1.22, y * 1.22 - 4]], BRASS.steel, L0, 2.6); } });
const sprungSpr = (n) => part(`kwg|sprung|${n}`, [-14, -16, n * 12 + 22, 16], (g) => { spring(g, n * 12, 9, n, BRASS.trim, 3.4); fillEll(g, n * 12 + 3, 0, 7, 7, INK); fillEll(g, n * 12 + 3, 0, 4.6, 4.6, G.core); });
const spareCog = (i) => spr(`kwg|cog|${i}`, 24, (g) => tCog(g, 0, 0, [20, 15, 11][i], [10, 9, 8][i], [G.bob, G.hood, G.core][i], L0, 4.4));
const puffSpr = () => part('kwg|puff', [-32, -32, 32, 32], (g) => { const q = g.createRadialGradient(0, 0, 2, 0, 0, 31); q.addColorStop(0, 'rgba(236,240,238,0.75)'); q.addColorStop(0.55, 'rgba(226,232,230,0.4)'); q.addColorStop(1, 'rgba(220,228,226,0)'); g.fillStyle = q; g.fillRect(-32, -32, 64, 64); }, 1);

/** The pendulum right now, in world px: hit-test this. { px, py: pivot, x, y: the bob, r: its radius, a: angle from straight down (+ = right), len }.
 *  e.len (330) and e.bob (42) are the reach and size on the floor; e.ang overrides the angle in any state. */
export function pendulumAt(e, env = { time: 0, motion: false }) {
  const k = (e.r || 60) / 60, s = stateOf(e, GRANDFATHER_STATES), t = e.t || 0, m = env.motion, px = e.pivot ? e.pivot.x : e.x, py = e.pivot ? e.pivot.y : e.y + PIVOT * k, L = e.len ?? 330 * k, rest = Math.min(L, 208 * k), [from, to] = sweepOf(e);
  let a = m ? Math.sin(env.time * 1.7) * 0.2 : 0.12, len = rest;
  if (s === 'idle' && e.prev === 'sweep' && m) { const q = ease(clamp01(t / 0.3)); a = mix(to, a, q); len = mix(L, rest, q); }
  if (s === 'point') { const q = ease(clamp01(progress(e, 0.9) * 1.6)); a = mix(a, from + (from - to) * 0.06, q); len = mix(rest, L, q); }
  if (s === 'sweep') { a = mix(from, to, ease(progress(e, 0.6))); len = L; }
  if (s === 'warnChime' || s === 'chime') a *= 0.3; if (s === 'windup') a = m ? Math.sin(t * 40) * 0.03 : 0;
  if (s === 'stopped') { a = m ? Math.sin(t * 2.4) * 0.03 : 0; len = rest * 1.12; }
  if (e.ang !== undefined) a = e.ang; const R = e.bob ?? 42 * k, out = L > rest ? clamp01((len - rest) / (L - rest)) : s === 'point' || s === 'sweep' ? 1 : 0; return { px, py, x: px + Math.sin(a) * len, y: py + Math.cos(a) * len, r: s === 'sweep' ? R : mix(Math.min(R, 42 * k), R, out), a, len };
}
function clockPose(e, env) {
  const s = stateOf(e, GRANDFATHER_STATES), k = (e.r || 60) / 60, t = e.t || 0, m = env.motion, T = env.time, ph = phaseOf(e), q = progress(e, { point: 0.9, sweep: 0.6, warnChime: 1, chime: 0.8, warnWeights: 1, weights: 0.7, windup: 2, defeated: 2.4 }[s] || 1), P = pendulumAt(e, env);
  const w = m ? Math.sin(T * 1.7) : 0.3, o = { s, k, ph, q, P, x: 0, y: 0, a: 0, f: 'calm', eye: 'open', mou: [['curl', w * 0.12, 1], ['curl', -w * 0.12, 1]], bell: 0, bz: 1, drop: 0, open: 0, puff: ph > 1 ? ph - 1 : 0 };
  if (s === 'point') {   // both halves turn like clock hands and end on the middle of the strip it will sweep
    const [a, b] = sweepOf(e), mid = mix(a, b, Math.abs(a + b) < 0.2 ? 0.5 : 0.75), L = e.len ?? 330 * k, tx = P.px + Math.sin(mid) * L - e.x, ty = P.py + Math.cos(mid) * L - e.y - 11 * k, dir = Math.atan2(ty, tx), u = m ? ease(clamp01(q * 3)) : 1, nod = m ? Math.sin(t * 14) * 0.03 : 0; o.f = 'grin';
    if (Math.abs(tx) < 60 * k) o.mou = [['arrow', -(mix(Math.PI, dir + 0.2, u) - Math.PI) + nod, 1], ['arrow', mix(0, dir - 0.2, u) + nod, 1]]; else { const h = tx < 0 ? 0 : 1, g = h ? dir : Math.PI - dir; o.mou[h] = ['arrow', g * u + nod, 1.12]; o.mou[1 - h] = ['curl', -0.5 * u, 0.72]; o.a = (h ? 0.03 : -0.03) * u; }
  }
  if (s === 'sweep') { o.f = 'roar'; const [a, b] = sweepOf(e); o.a = Math.sign(b - a) * -0.035 * Math.sin(q * Math.PI); o.mou = [['curl', -0.2, 1.05], ['curl', -0.2, 1.05]]; }
  if (s === 'warnChime') { o.f = 'strain'; o.bell = m ? -0.9 * ease(q) + Math.sin(t * 40) * 0.06 : -0.8; o.bz = 1.15 + 0.75 * ease(q); o.y = -4 * q; o.mou = [['curl', 0.3, 1], ['curl', 0.3, 1]]; }
  if (s === 'chime') { o.f = 'roar'; o.bell = m ? Math.sin(t * 20) * 0.9 * Math.exp(-t * 1.6) : 0.7; o.bz = 1.9; o.x = m ? Math.sin(t * 60) * 3 * Math.exp(-t * 4) : 0; o.mou = [['curl', -0.22, 1.08], ['curl', -0.22, 1.08]]; }
  if (s === 'warnWeights') { o.f = 'grin'; o.y = m ? -10 * ease(q) : -8; o.mou = [['curl', -0.3, 1], ['curl', -0.3, 1]]; }
  if (s === 'weights') { o.f = 'roar'; o.y = m ? 5 * Math.exp(-t * 6) : 0; o.x = m && q > 0.35 ? Math.sin(t * 60) * 2.4 * (1 - q) : 0; }
  if (s === 'windup') { o.f = 'strain'; o.eye = 'wince'; o.x = m ? Math.sin(t * 46) * 1.6 : 0; o.puff = 3; const a = m ? t * 4 : 0.6; o.mou = [['curl', Math.sin(a) * 0.3, 1], ['curl', Math.sin(a) * 0.3, 1]]; }
  if (s === 'hit') { o.f = 'hurt'; o.a = 0.05; o.x = m ? Math.sin(t * 50) * 4 * Math.exp(-t * 6) : 3; o.eye = 'wince'; o.mou = [['curl', 0.45, 0.95], ['curl', 0.45, 0.95]]; }
  if (s === 'stopped') { o.f = 'daze'; o.eye = 'daze'; o.a = 0.085 + (m ? Math.sin(t * 2.4) * 0.015 : 0); o.x = 5; o.open = 1; o.puff = 0; o.mou = [['curl', 0.95, 0.95], ['curl', 0.95, 0.95]]; }
  if (s === 'defeated') { const u = clamp01((q - 0.3) / 0.35); o.f = 'dead'; o.eye = 'dead'; o.open = 1; o.puff = q < 1 ? 3 : 1; o.a = mix(0.05, 0.2, ease(u)); o.x = m && q < 0.3 ? Math.sin(t * 50) * 4 : 0; o.drop = m ? u * u : 1; o.mou = [['curl', 1.05, 0.9], ['curl', 1.05, 0.9]]; if (!m) o.a = 0.2; }
  return o;
}
const DROP = 172;
function rod(ctx, P, k, fl) { const c = [P.x - Math.sin(P.a) * P.r * 0.9, P.y - Math.cos(P.a) * P.r * 0.9]; if (P.len > P.r) tube(ctx, [[P.px, P.py], c], 9 * k, BRASS.trim, fl); }
function bob(ctx, e, env, o, P, fl, tell) { const z = P.r / 42, a = -P.a; at(ctx, P.x, P.y, a, z, z, () => { if (tell) { ctx.globalAlpha = 0.8; put(ctx, bobSpr(o.eye)); ctx.globalAlpha = 1; put(ctx, bobGlow(o.eye)); } else put(ctx, bobSpr(o.eye), 0, 0, 1, fl); if (!fl && o.eye === 'open') pupils(ctx, [[0, 0]], 16, lookAt(e, env, P.x, P.y) - a, 1, o.s === 'idle' && o.ph < 3 ? INK : HOT); }); }
/** Everything above the waist, tilted as one: origin at the hitbox centre (the dial). */
function clockHead(ctx, e, env, o, fl, tell) {
  const { k } = o; ctx.save(); ctx.translate(e.x + o.x * k, e.y + (PIVOT + 10 + o.y + o.drop * DROP) * k); ctx.rotate(o.a); ctx.scale(k, k); ctx.translate(0, -PIVOT - 10); if (tell) ctx.globalAlpha = o.s === 'defeated' ? 0.25 : DIM_LIFT;
  if (o.s === 'stopped' || o.s === 'defeated') for (const [x, a, n] of [[-60, -2.1, 4], [44, -0.9, 5]]) at(ctx, x, -92, a + (env.motion ? Math.sin(env.time * 9 + x) * 0.08 : 0), 1, 1, () => put(ctx, sprungSpr(n), 0, 0, 1, fl));
  put(ctx, hoodSpr(), 0, 0, 1, fl); if (tell) ctx.globalAlpha = o.s === 'defeated' ? 0.4 : 1;
  at(ctx, 0, -104 - (o.bz - 1) * 20, o.bell, o.bz, o.bz, () => put(ctx, bellSpr(), 0, 8, 1.15, fl));
  put(ctx, feat(o.f, o.ph), 0, 0, 1, fl); if (!fl && G_FACE[o.f] === 'open') pupils(ctx, G_EYES, 12, (o.s === 'point' ? lookAt(e, env, e.x, e.y) : lookAt(e, env)) - o.a, 1, o.ph === 3 || o.s !== 'idle' ? HOT : INK);
  o.mou.forEach(([kind, a, z], i) => at(ctx, 0, 11, 0, i ? 1 : -1, 1, () => at(ctx, 0, 0, a, z, z, () => put(ctx, mouHalf(kind, i ? 1 : -1), 0, 0, 1, fl)))); put(ctx, noseSpr(), 0, 6, 1, fl);
  ctx.restore();
}
const noseSpr = () => spr('kwg|nose', 12, (g) => tEll(g, 0, 0, 8.4, 7.6, G.nose, L0));
function bigKey(ctx, e, env, o, fl) { const { k } = o, a = env.motion ? (e.t || 0) * 5 : 0.5; at(ctx, e.x + (96 + o.x) * k, e.y + 26 * k, 0, k * 1.15, k * 1.15 * (0.35 + 0.65 * Math.abs(Math.cos(a))), () => put(ctx, keySprite(), 0, 0, 1, fl)); }
/** Steam from its ears: decoration, so it stands still without motion. */
function steamEars(ctx, e, env, o) { const { k } = o; for (let i = 0; i < o.puff * 2; i++) { const d = i % 2 ? 1 : -1, u = env.motion ? (env.time * 0.9 + i * 0.37) % 1 : 0.3 + i * 0.1; ctx.globalAlpha = (1 - u) * 0.55; put(ctx, puffSpr(), e.x + d * (100 + u * 34) * k, e.y + (-50 - u * 54 + o.drop * DROP) * k, (0.35 + u * 0.6) * k); } ctx.globalAlpha = 1; }
function chain(ctx, x, y0, y1, k, fl) { if (y1 - y0 < 4) return; ctx.save(); ctx.lineCap = 'round'; for (const [c, w] of [[INK, 9], [fl ? '#fff' : BRASS.trim, 4.6]]) { ctx.setLineDash([0.1, 9 * k]); ctx.strokeStyle = c; ctx.lineWidth = w * k; ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x, y0); ctx.stroke(); } ctx.setLineDash([]); ctx.restore(); }
/** How high the weights hang above their marks: 1 = out of sight, 0 = down. */
const weightUp = (o, m) => (o.s === 'warnWeights' ? (m ? 1 - shoot(o.q) ** 2 : 1) : 0);
export function drawGrandfather(ctx, e, env) {
  const o = clockPose(e, env), { s, k, P } = o, fl = !!e.flash, m = env.motion;
  shadow(ctx, e.x + 6 * k, e.y + (FOOT + 2) * k, 118 * k, 17 * k);
  if (s === 'weights') for (const p of e.targets || []) put(ctx, dent(), p.x, p.y, (p.r || 36) / 36);
  const dead = s === 'defeated', sq = 1 - o.drop * 0.84; at(ctx, e.x + o.x * k * 0.4, e.y + (FOOT - 44) * k, 0, k, k * sq, () => put(ctx, waistSpr(o.open), 0, -(FOOT - 44), 1, fl)); put(ctx, baseSpr(), e.x, e.y, k, fl);
  if (dead) { const u = o.drop, x = e.x - (34 + 96 * u) * k, y = e.y + (PIVOT + 208 + 34 * u) * k; shadow(ctx, x, y + 34 * k, 40 * k, 10 * k); at(ctx, 0, 0, 0, 1, 1, () => bob(ctx, e, env, o, { ...P, x, y, a: 1.4 * u }, fl, false)); [[118, 304, 0], [78, 330, 1], [-46, 332, 2], [146, 326, 2]].forEach(([a, b, i], j) => { ctx.globalAlpha = clamp01(u * 3 - j * 0.4); at(ctx, e.x + a * k * (0.5 + 0.5 * u), e.y + b * k, j + u * 2, k, k, () => put(ctx, spareCog(i), 0, 0, 1, fl)); }); ctx.globalAlpha = 1; } else {
    if (P.y > e.y + (FOOT - 10) * k || Math.abs(P.a) > 0.4) shadow(ctx, P.x, P.y + P.r * 0.95, P.r * 0.95, P.r * 0.26); rod(ctx, P, k, fl); bob(ctx, e, env, o, P, fl, false);
  }
  if (s === 'windup') bigKey(ctx, e, env, o, fl); clockHead(ctx, e, env, o, fl, false); steamEars(ctx, e, env, o);
  if (s === 'weights' || (s === 'warnWeights' && weightUp(o, m) < 1)) for (const p of e.targets || []) { const u = weightUp(o, m), z = (p.r || 36) / 36, y = p.y - u * (e.fall ?? 420); chain(ctx, p.x, y - 460 * z, y - 62 * z, z, fl); put(ctx, weightSpr(), p.x, y, z, fl); }
}
/** The strip the bob sweeps: everything within w of the arc L from the pivot, from angle a to b, with round ends. */
function strip(ctx, P, a, b, L, w) { const A = Math.PI / 2 - a, B = Math.PI / 2 - b, cc = B < A, { px, py } = P; ctx.moveTo(px + Math.cos(A) * (L + w), py + Math.sin(A) * (L + w)); ctx.arc(px, py, L + w, A, B, cc); ctx.arc(px + Math.cos(B) * L, py + Math.sin(B) * L, w, B, B + Math.PI, cc); ctx.arc(px, py, Math.max(0, L - w), B, A, !cc); ctx.arc(px + Math.cos(A) * L, py + Math.sin(A) * L, w, A + Math.PI, A, cc); ctx.closePath(); }
/** One side of a chime's fan: from ray `a` to ray `b` round O, r0 to r1, and w px past both rays (as far as a page reaches). */
function fanSide(ctx, O, a, b, r0, r1, w) { const u = Math.asin(Math.min(1, w / r0)), v = Math.asin(Math.min(1, w / r1)); if (b < a) return; ctx.moveTo(O.x + Math.cos(a - u) * r0, O.y + Math.sin(a - u) * r0); ctx.arc(O.x, O.y, r1, a - v, b + v); ctx.arc(O.x, O.y, r0, b + u, a - u, true); ctx.closePath(); }
/** point / sweep: e.aim = 'left' | 'mid' | 'right' (or e.from and e.to in radians), e.len, e.bob. chime: e.n (3) strikes, e.struck done, e.rings = [{ x, y, r }] the waves on the floor in ANY state, e.origin.
 *  weights: e.targets = [{ x, y, r }]. */
export function drawGrandfatherTell(ctx, e, env) {
  const o = clockPose(e, env), { s, k, P, q } = o, t = e.t || 0, m = env.motion;
  if (s === 'defeated') { if (!e.flash) clockHead(ctx, e, env, o, false, true); return; }
  if (s === 'point' || s === 'sweep') {
    const [a, b] = sweepOf(e), L = e.len ?? 330 * k, w0 = e.half ?? P.r, r0 = L - w0, r1 = L + w0, D = Math.sign(b - a);
    if (s === 'sweep') spare(ctx, env, () => area(ctx, () => strip(ctx, P, P.a, b, L, w0), 0));   // what is left of its way
    if (s === 'point') spare(ctx, env, () => { area(ctx, (u) => strip(ctx, P, a, mix(a, b, u), L, w0), q); for (let i = 0, n = Math.max(2, Math.round(Math.abs(b - a) * L / 58)); i < n; i++) { const c = mix(a, b, (i + 0.6) / n); at(ctx, P.px + Math.sin(c) * L, P.py + Math.cos(c) * L, -c + (D > 0 ? 0 : Math.PI), 1, 1, () => put(ctx, chev(), 0, 0, 1.15)); } }); else { ctx.globalAlpha = 0.85; for (const [r, w] of [[r1, 4], [L, 3], [r0, 4]]) { const c0 = mix(a, P.a, 0.35); for (const [c, x] of [[INK, w + 4], [SIGN.danger, w]]) { ctx.strokeStyle = c; ctx.lineWidth = x; ctx.beginPath(); ctx.arc(P.px, P.py, r, Math.PI / 2 - c0, Math.PI / 2 - P.a, P.a > c0); ctx.stroke(); } } ctx.globalAlpha = 1; }
  }
  if (s === 'warnWeights') spare(ctx, env, () => { const u = weightUp(o, m); for (const p of e.targets || []) { const r = p.r || 36, h = p.hit ?? r; at(ctx, p.x, p.y, 0, 1, 1, () => area(ctx, (v) => ctx.arc(0, 0, h * v, 0, TAU), q)); ctx.globalAlpha = 0.9; if (u < 1) put(ctx, weightSpr(), p.x, p.y - u * (e.fall ?? 420), r / 36); else put(ctx, weightSpr(), p.x, p.y - (m ? 66 - 8 * Math.sin(t * 9) : 62) * r / 36, r / 36 * 0.55); ctx.globalAlpha = 1; } });
  if (s === 'weights') { ctx.globalAlpha = 0.7; for (const p of e.targets || []) put(ctx, weightSpr(), p.x, p.y, (p.r || 36) / 36); ctx.globalAlpha = 1; }
  const O = e.gap ? { x: e.gap.x, y: e.gap.y } : e.origin || { x: e.x, y: e.y + (FOOT - 40) * k };
  if (e.gap && (s === 'warnChime' || s === 'chime')) spare(ctx, env, () => {   // the fan its pages fill, and the way through
    const g = e.gap, r0 = g.r0, r1 = g.r1; area(ctx, (u) => { const r = mix(r0 + 1, r1, u); fanSide(ctx, O, g.from, g.lo, r0, r, g.half); fanSide(ctx, O, g.hi, g.to, r0, r, g.half); }, s === 'chime' ? g.k : q);
    const c = (g.lo + g.hi) / 2; for (let i = 0; i < 4; i++) at(ctx, O.x + Math.cos(c) * mix(r0 + 24, r1 + 20, i / 3), O.y + Math.sin(c) * mix(r0 + 24, r1 + 20, i / 3), c, 1, 1, () => put(ctx, goChev(), 0, 0, 0.95));
  });
  if (s === 'warnChime' && !e.gap) { ctx.save(); ctx.setLineDash([14, 12]); for (let i = 0; i < 3; i++) { const u = m ? 1 - ((t * 0.9 + i / 3) % 1) : (i + 1) / 3; ctx.globalAlpha = 0.35 + 0.6 * (1 - u) * (0.4 + 0.6 * q); for (const [c, w] of [[INK, 8], [SIGN.danger, 4]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(O.x, O.y, 60 * k + u * (e.range ?? 260) * 0.75, 0, TAU); ctx.stroke(); } } ctx.setLineDash([]); ctx.restore(); }
  for (const w of e.rings || (s === 'chime' && !e.gap ? [{ ...O, r: 60 * k + t * 260 }] : [])) { ctx.globalAlpha = 0.95; for (const [c, n] of [[INK, 14], [SIGN.danger, 9], [SIGN.eye, 2.6]]) { ctx.strokeStyle = c; ctx.lineWidth = n; ctx.beginPath(); ctx.arc(w.x, w.y, Math.max(1, w.r), 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1; }
  if (e.flash) return;
  spare(ctx, env, () => { ctx.globalAlpha = 0.34; put(ctx, waistSpr(o.open), e.x + o.x * k * 0.4, e.y, k); put(ctx, baseSpr(), e.x, e.y, k); ctx.globalAlpha = 0.75; rod(ctx, P, k, false); ctx.globalAlpha = 1; }); bob(ctx, e, env, o, P, false, true); if (s === 'windup') { ctx.globalAlpha = 0.8; bigKey(ctx, e, env, o, false); ctx.globalAlpha = 1; } clockHead(ctx, e, env, o, false, true);
  if (s === 'idle' && Math.abs(P.a) > 0.15 && m) { const d = Math.sign(P.a); ctx.globalAlpha = 0.8; arcs(ctx, P.x, P.y, P.r + 12 * k, d > 0 ? 0 : Math.PI, 0.4, SIGN.dust, 2.8); ctx.globalAlpha = 1; }   // tick, tock: a small arc at each end of the swing
  if (s === 'point' || s.startsWith('warn')) warnMark(ctx, e.x + 128 * k, e.y - 40 * k, env, t, 1.6 * k);
  if (s === 'warnChime' || s === 'chime') { const n = e.n ?? 3, done = e.struck ?? (s === 'chime' ? 1 : 0); for (let i = 0; i < n; i++) { ctx.globalAlpha = i < done ? 0.35 : 1; put(ctx, bellSpr(), e.x + ((i - (n - 1) / 2) * 34) * k, e.y + 92 * k, 1.05 * k); } ctx.globalAlpha = 1; }   // one bell for every strike to come
  if (s === 'chime') put(ctx, shout('BONG!', 54, 28, 27), e.x + 92 * k, e.y - 118 * k, k * pop(env, t));
  if (s === 'windup') { ctx.lineCap = 'round'; for (const [c, w] of [[INK, 13], [SIGN.dust, 7]]) { ctx.strokeStyle = c; ctx.lineWidth = w * k; ctx.beginPath(); ctx.arc(e.x + o.x * k, e.y, 74 * k, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.01, q)); ctx.stroke(); } }
  if (s === 'stopped') { stars(ctx, e.x + 22 * k, e.y - 118 * k, 46 * k, env, t, 1.7 * k); marks(ctx, e.x + 4 * k, e.y, 84 * k, 80 * k, env, t, 1.9 * k); }
}

// ======================================================================
// Gears: round floor plates that carry everything
// ======================================================================
/** How many arrow heads a gear shows: 0 stands still, 1 slow, 2 medium, 3 fast. w = turning speed, radians a second. */
export const gearLevel = (w) => { const v = Math.abs(w || 0); return v < 0.02 ? 0 : v < 0.25 ? 1 : v < 0.6 ? 2 : 3; };
/** The same from how hard it pushes, px a second at its strongest ring (g.push): small gears whirl without pushing any harder. */
const levelOf = (g) => (g.push === undefined ? gearLevel(g.w) : Math.abs(g.push) < 2 ? 0 : g.push < 45 ? 1 : g.push < 75 ? 2 : 3);
/** Teeth on a gear of radius r. Two gears mesh at a distance of r1 + r2 - GEAR_TOOTH. */
export const GEAR_TOOTH = 9;
export const gearTeeth = (r) => Math.max(10, Math.round(r * TAU / 25));
const RQ = (r) => Math.max(20, Math.round(r / 10) * 10);
const gearBox = (r) => [-r - 5, -r - 5, r + 5, r + 5];
/** The plate: flat and lower in contrast than anything alive. No drop shadow (not a wall), no dark openings (not a hole). */
const gearSpr = (r) => part(`kwr|gear|${r}`, gearBox(r), (g) => {
  const n = gearTeeth(r), q = r - GEAR_TOOTH; g.beginPath(); cog(g, n, r, q); g.strokeStyle = '#120d07'; g.lineWidth = 3.4; g.stroke(); g.fillStyle = BRASS.mid; g.fill();
  g.strokeStyle = BRASS.lt; g.lineWidth = 1.4; g.beginPath(); g.arc(0, 0, q - 2, 0, TAU); g.stroke();
  const a0 = q * 0.52, a1 = q * 0.7, w = 6; for (let i = 0; i < w; i++) { const a = i / w * TAU; g.fillStyle = i % 2 ? BRASS.dark : '#4a3d22'; g.beginPath(); g.arc(0, 0, a0, a + 0.05, a + TAU / w - 0.05); g.arc(0, 0, q * 0.24, a + TAU / w - 0.1, a + 0.1, true); g.closePath(); g.fill(); }   // plates between the spokes, so a turn can be seen
  g.strokeStyle = 'rgba(18,13,7,0.5)'; g.lineWidth = 1.6; for (const u of [a0 + 3, a1 + 0.16 * q]) { g.beginPath(); g.arc(0, 0, u, 0, TAU); g.stroke(); }
  for (let i = 0, N = Math.max(6, Math.round(q / 9)); i < N; i++) { const a = (i + 0.5) / N * TAU; fillEll(g, Math.cos(a) * (q - 7), Math.sin(a) * (q - 7), 1.9, 1.9, '#1c150b'); fillEll(g, Math.cos(a) * (q - 7) - 0.4, Math.sin(a) * (q - 7) - 0.4, 1.2, 1.2, BRASS.hi); }
  fillEll(g, 0, 0, q * 0.2, q * 0.2, BRASS.lt); fillEll(g, 0, 0, q * 0.15, q * 0.15, BRASS.mid); stroke(g, [[-q * 0.09, 0], [q * 0.09, 0]], '#1c150b', 2.4);
}, 1.5);
const gearEdge = (r) => part(`kwr|edge|${r}`, gearBox(r), (g) => { g.lineJoin = 'round'; for (const [c, w] of [['#0a0703', 5], [GEAR.way, 1.9]]) { g.beginPath(); cog(g, gearTeeth(r), r, r - GEAR_TOOTH); g.strokeStyle = c; g.lineWidth = w; g.stroke(); } }, 1.5);
/** Three curved arrows round the plate as one path: longer tails and more heads = faster. way = 1 clockwise on screen, -1 the other way. */
function arrows(ctx, R, way, lvl, h) {
  const span = [0, 0.42, 0.66, 0.92][lvl], dh = h * 0.95 / R;
  for (let i = 0; i < 3; i++) { const b = i / 3 * TAU, s = b - way * span, m = b - way * (lvl - 1) * dh; ctx.moveTo(Math.cos(s) * R, Math.sin(s) * R); ctx.arc(0, 0, R, s, m, way < 0); for (let j = 0; j < lvl; j++) { const c = b - way * j * dh, t = c - way * h * 0.8 / R; ctx.moveTo(Math.cos(t) * (R - h), Math.sin(t) * (R - h)); ctx.lineTo(Math.cos(c) * R, Math.sin(c) * R); ctx.lineTo(Math.cos(t) * (R + h), Math.sin(t) * (R + h)); } }
}
function paintArrows(ctx, R, way, lvl, h, col, w) { if (!lvl) return; ctx.lineCap = ctx.lineJoin = 'round'; for (const [c, n] of [[INK, w + 3.4], [col, w]]) { ctx.strokeStyle = c; ctx.lineWidth = n; ctx.beginPath(); arrows(ctx, R, way, lvl, h); ctx.stroke(); } }
const wayOf = (g) => (g.way || Math.sign(g.w || 0) || 1), arrowR = (r) => (r - GEAR_TOOTH) * 0.78, arrowH = (r) => Math.max(6, Math.min(13, r * 0.095));
/** Hub sign: two arrows chasing each other the other way round. */
const turnSpr = () => spr('kwr|turn', 31, (g) => { for (const [c, w] of [[INK, 10.4], [GEAR.turn, 5.4]]) for (const a of [0, Math.PI]) { g.save(); g.rotate(a); g.strokeStyle = g.fillStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, 0, 17, 0.35, 2.3); g.stroke(); g.lineWidth = w - 5; g.beginPath(); g.moveTo(-22, 1.5); g.lineTo(-5.5, 9); g.lineTo(-17, 20); g.closePath(); g.stroke(); g.fill(); g.restore(); } });
/** Hub sign: sound waves, 1 to 3 of them. */
const loudSpr = (n) => spr(`kwr|loud|${n}`, 26, (g) => { for (const [c, w] of [[INK, 8.4], [GEAR.loud, 4.2]]) { stroke(g, [[-12, 0], [-12, 0.1]], c, w * 1.7); for (let i = 0; i < n; i++) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(-12, 0, 10 + i * 9, -0.75, 0.75); g.stroke(); } } });
/** g = { x, y, r, a: angle now, w: radians a second (sign = way), turn: 0..1 while it is about to change direction, noise: 0..1 how much noise is speeding it up }. After the floor, before everything else. */
export function drawGear(ctx, g, env) {
  const r = g.r || 90, Q0 = RQ(r), lvl = levelOf(g); ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.a || 0); put(ctx, gearSpr(Q0), 0, 0, r / Q0); ctx.globalAlpha = g.turn === undefined ? 0.28 : 0.12; paintArrows(ctx, arrowR(r), wayOf(g), lvl, arrowH(r), GEAR.way, 3); ctx.restore();
  const n = clamp01(g.noise || 0); if (n > 0.3 && lvl) for (let i = 0; i < 6; i++) { const u = env.motion ? (env.time * (0.7 + n) + i * 0.37) % 1 : 0.35, b = i / 6 * TAU + (g.a || 0) - wayOf(g) * u * 0.5; ctx.globalAlpha = (1 - u) * 0.5 * n; put(ctx, puffSpr(), g.x + Math.cos(b) * (r + u * 8), g.y + Math.sin(b) * (r + u * 8) - u * 12, 0.4 + u * 0.5); } ctx.globalAlpha = 1;   // steam off the rim
}
/** Draw a gear's edge sprite without its see-through middle: a rotated sprite costs its whole box to copy. The clip runs well clear of the line (teeth are GEAR_TOOTH deep), so no pixel changes. */
function ringed(ctx, r, Q0, draw) {
  const k = r / Q0, inner = (Q0 - GEAR_TOOTH - 12) * k;
  if (inner < 20) return draw();
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, (Q0 + 5) * k, 0, TAU); ctx.moveTo(inner, 0); ctx.arc(0, 0, inner, 0, TAU, true); ctx.clip(); draw(); ctx.restore();
}
/** AFTER renderLights(), before the monsters' tells: the edge, the way it turns, and the two signs in the middle. */
export function drawGearTell(ctx, g, env) {
  const r = g.r || 90, Q0 = RQ(r), lvl = levelOf(g), way = wayOf(g), calm = !!g.calm, n = calm ? 0 : clamp01(g.noise || 0), m = env.motion, R = arrowR(r), h = arrowH(r), T = g.turn === undefined ? -1 : clamp01(g.turn), z = Math.max(0.62, Math.min(1.5, r / 85));
  ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.a || 0); ctx.globalAlpha = calm ? 0.3 : 0.5 + 0.35 * n; ringed(ctx, r, Q0, () => put(ctx, gearEdge(Q0), 0, 0, r / Q0));
  ctx.globalAlpha = T >= 0 ? 0.1 * (1 - T) : calm ? 0.14 : 0.24 + 0.3 * (n > 0.3 ? n : 0); paintArrows(ctx, R, way, lvl, h, n > 0.3 ? GEAR.loud : GEAR.way, 3 + n * 1.6);
  if (T >= 0) { ctx.globalAlpha = m ? 0.7 + 0.3 * Math.sin(env.time * (9 + T * 10)) : 1; paintArrows(ctx, R, -way, Math.max(1, lvl), h * 1.15, GEAR.turn, 4); } ctx.restore();
  if (T >= 0) { ctx.lineCap = 'butt'; for (const [c, w, q] of [['rgba(10,7,3,0.8)', 8, 1], [GEAR.turn, 4.4, T]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(g.x, g.y, r - GEAR_TOOTH - 3, -Math.PI / 2, -Math.PI / 2 - way * TAU * Math.max(0.01, q), way > 0); ctx.stroke(); } at(ctx, g.x, g.y, m ? -way * (0.3 + T * 1.4) : 0, z * -way, z, () => put(ctx, turnSpr())); } else if (n > 0.3 && lvl) at(ctx, g.x, g.y, 0, z, z, () => { ctx.globalAlpha = m ? 0.75 + 0.25 * Math.sin(env.time * 12) : 1; put(ctx, loudSpr(n > 0.8 ? 3 : n > 0.55 ? 2 : 1)); ctx.globalAlpha = 1; });
}
const dialSpr = () => part('kwr|dial', [-24, -24, 24, 34], (g) => { tBox(g, -5, 14, 10, 16, 2, BRASS.hi, L0); tEll(g, 0, 0, 20, 20, BRASS.hi, L0); fillEll(g, 0, 0, 15.4, 15.4, INK); fillEll(g, 0, 0, 14, 14, '#e9ece6'); for (let i = 0; i < 7; i++) { const a = Math.PI * (0.8 + i * 1.4 / 6); stroke(g, [[Math.cos(a) * 12.4, Math.sin(a) * 12.4], [Math.cos(a) * 9.6, Math.sin(a) * 9.6]], i > 4 ? INK : '#6b7478', i > 4 ? 2.6 : 1.6); } }, SS);
/** HUD sign, 48 x 70, top left at (x, y): a pressure gauge. The needle climbs, steam blows and waves light up the louder you are. noise 0..1. */
export function drawGearNoise(ctx, x, y, noise, env) {
  const n = clamp01(noise || 0), m = env.motion; ctx.save(); ctx.translate(x + 22, y + 34); const base = ctx.globalAlpha;
  if (n > 0.3) for (let i = 0; i < 3; i++) { const u = m ? (env.time * (0.8 + n) + i / 3) % 1 : 0.4; ctx.globalAlpha = base * (1 - u) * 0.8 * n; put(ctx, puffSpr(), (i - 1) * 9 * u, -20 - u * 16, 0.3 + u * 0.35); } ctx.globalAlpha = base;
  put(ctx, dialSpr()); const a = Math.PI * (0.8 + 1.4 * n) + (m && n > 0.3 ? Math.sin(env.time * 34) * 0.05 * n : 0); stroke(ctx, [[Math.cos(a) * -3, Math.sin(a) * -3], [Math.cos(a) * 10.6, Math.sin(a) * 10.6]], INK, 2.8); fillEll(ctx, 0, 0, 2.6, 2.6, INK);
  const lit = Math.ceil(n * 3 - 0.05); for (let i = 0; i < lit; i++) arcs(ctx, 10, 0, 15 + i * 6, 0, 0.5, GEAR.loud, 2.4); ctx.restore();
}
const ventSpr = () => part('kwr|vent', [-20, -14, 20, 14], (g) => { g.fillStyle = '#120d08'; g.beginPath(); g.roundRect(-17, -11, 34, 22, 4); g.fill(); g.fillStyle = BRASS.steelDk; g.beginPath(); g.roundRect(-15, -9, 30, 18, 3); g.fill(); g.fillStyle = '#231d17'; for (let i = 0; i < 4; i++) g.fillRect(-12, -6.6 + i * 3.8, 24, 1.8); for (const x of [-13, 13]) for (const y of [-7, 7]) fillEll(g, x, y, 1, 1, '#9aa3a8'); });
/** A floor vent with steam. v = { x, y, seed }. Decoration: with motion off one still, faint puff. Draw it with the floor, under everything. */
export function drawSteam(ctx, v, env) { put(ctx, ventSpr(), v.x, v.y); for (let i = 0; i < 3; i++) { const u = env.motion ? (env.time * 0.35 + (v.seed || 0) * 0.31 + i / 3) % 1 : 0.35 + i * 0.12; ctx.globalAlpha = (1 - u) * 0.3 * Math.min(1, u * 6); put(ctx, puffSpr(), v.x + Math.sin(u * 5 + i) * 7, v.y - 6 - u * 46, 0.35 + u * 0.7); } ctx.globalAlpha = 1; }

// ======================================================================
// The place: theme, floor and shelf dressing, cover, spine, chapter pictures
// ======================================================================
/** Same shape as an entry of THEMES in themes.js. Warm brown metal; pale gaslight, a little yellower than white, so brass stays dull under it. */
export const CLOCKWORK_THEME = {
  act: 1, name: 'The Clockwork Archive',
  floor: { kind: 'flagstone', stone: [27, 26, 13, 17], gap: 'rgba(0,0,0,0.12)', hue: 30, rug: '#2f2a1c', rugLine: '#6b5e34' },
  shelf: { shadow: '#17140e', body: '#454a4b', top: '#7d8586', face: '#15140f', faceLine: 'rgba(230,220,180,0.14)', inside: '#0e0c08', end: '#6f7676', rim: '#7a6d3c' },
  books: ['#5c6f78', '#8a8456', '#3f5a63', '#a39c78', '#6a7a6a', '#4e5d7a', '#77725a', '#8d9698', '#516458', '#6b6a86', '#b3ac8c', '#3e4d58'],
  lamp: { base: '#1d1a12', bulb: '#fff6cf', glow: 'rgba(238,220,150,0.5)', brass: '#8a7a40', brassHi: '#c2b06a', halo: 'rgba(240,228,175,0.3)' },
  wall: '#0c0a06',
};
export const CLOCKWORK_WING = { floorHue: 30, rug: '#2f2a1c' };
/** Paint over the finished floor while the background is built (once per room): riveted plates, a few grates, one pipe. All flat and dark. */
export function paintFloor(g, w, h, seed = 1) {
  const PW = 120, PH = 100; g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
  for (let j = 0; j * PH < h; j++) for (let i = -1; i * PW < w; i++) {
    const x = i * PW + (j % 2) * 60, y = j * PH, c = rnd(i * 7 + j, seed); g.fillStyle = c < 0.5 ? 'rgba(60,39,26,0.72)' : 'rgba(67,44,30,0.72)'; g.fillRect(x, y, PW, PH);
    g.fillStyle = 'rgba(6,4,2,0.62)'; g.fillRect(x - 1, y, 2.4, PH); g.fillRect(x, y - 1, PW, 2.4); g.fillStyle = 'rgba(214,196,150,0.09)'; g.fillRect(x + 1.6, y + 2, 1.3, PH - 3); g.fillRect(x + 2, y + 1.6, PW - 3, 1.3);
    for (const [a, b] of [[9, 9], [PW - 8, 9], [9, PH - 8], [PW - 8, PH - 8], [PW / 2, 9], [PW / 2, PH - 8]]) { fillEll(g, x + a + 0.7, y + b + 0.8, 3, 3, 'rgba(0,0,0,0.5)'); fillEll(g, x + a, y + b, 2.3, 2.3, '#5a5138'); fillEll(g, x + a - 0.6, y + b - 0.7, 0.9, 0.9, '#8d8362'); }
    if (c > 0.9) { g.fillStyle = 'rgba(4,3,2,0.34)'; for (let r = 0; r < 6; r++) for (let q = 0; q < 5; q++) { g.beginPath(); g.roundRect(x + 26 + q * 14.6, y + 24 + r * 9.4, 10, 4, 2); g.fill(); } } else if (c > 0.72) { g.strokeStyle = 'rgba(214,196,150,0.07)'; g.lineWidth = 2; for (let r = 0; r < 5; r++) for (let q = 0; q < 6; q++) { const a = (r + q) % 2 ? 0.8 : -0.8, u = x + 24 + q * 14.4, v = y + 26 + r * 12; g.beginPath(); g.moveTo(u - Math.cos(a) * 4, v - Math.sin(a) * 4); g.lineTo(u + Math.cos(a) * 4, v + Math.sin(a) * 4); g.stroke(); } }   // tread plate
  }
  g.restore();
}
/** Turn a finished shelf into a steel cabinet: corner plates, rivets, small card labels. Inside its own rectangle. */
export function paintShelf(g, x, y, w, h, seed = 1) {
  g.save(); g.beginPath(); g.rect(x - 1, y - 1, w + 2, h + 2); g.clip(); const hz = w >= h, len = hz ? w : h, n = Math.max(1, Math.round(len / 60));
  for (let i = 0; i <= n; i++) { const u = i / n * len, a = hz ? x + Math.min(Math.max(u - 4, 0), w - 8) : x, b = hz ? y : y + Math.min(Math.max(u - 4, 0), h - 8); g.fillStyle = '#5b6364'; if (hz) g.fillRect(a, b, 8, h); else g.fillRect(a, b, w, 8); g.fillStyle = 'rgba(255,255,255,0.14)'; if (hz) g.fillRect(a, b, 1.5, h); else g.fillRect(a, b, w, 1.5); for (const q of [0.14, 0.86]) { const rx = hz ? a + 4 : x + w * q, ry = hz ? y + h * q : b + 4; fillEll(g, rx, ry, 2.2, 2.2, '#14120d'); fillEll(g, rx - 0.3, ry - 0.3, 1.5, 1.5, '#a59a6c'); } }
  if (hz) for (let i = 0; i < n * 2; i++) if (rnd(i + x, seed) < 0.7) { const u = x + 14 + i * 30; g.fillStyle = '#c9c2a4'; g.fillRect(u, y + h - 6, 11, 4); g.fillStyle = '#4a4636'; g.fillRect(u + 2, y + h - 4.6, 7, 1); } g.restore();
}

export const CHAPTERS = [{ id: 'clockingon', name: 'Clocking On' }, { id: 'cardroom', name: 'The Card Room' }, { id: 'typingpool', name: 'The Typing Pool' }, { id: 'belfry', name: 'The Belfry' }, { id: 'grandfather', name: 'The Grandfather' }];
const STILL = { time: 0.4, motion: false }, SPINE = '#b08a2c';
const figure = (g, draw, tell, e) => { const env = { ...STILL, look: e.look }, q = { t: 1, k: 0.5, facing: 0, ...e }; draw(g, q, env); if (tell) tell(g, q, env); };
function glowAt(g, x, y, r, col, a = 1) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; }
function title(g, str, x, y, px, col, max) { g.font = `900 ${px}px Georgia, "Times New Roman", serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = px * 0.18; g.strokeStyle = '#1c1208'; g.strokeText(str, x, y, max); g.fillStyle = col; g.fillText(str, x, y, max); }
/** Back wall: riveted sheets, big dim gears, a pipe. */
function wall(g, w, y1, top, low, cogs) { const q = g.createLinearGradient(0, 0, 0, y1); q.addColorStop(0, top); q.addColorStop(1, low); g.fillStyle = q; g.fillRect(0, 0, w, y1); for (const [x, y, r, n] of cogs) { g.beginPath(); cog(g, n, r, r * 0.84, x, y); g.strokeStyle = '#1a1209'; g.lineWidth = 3.4; g.stroke(); g.fillStyle = BRASS.mid; g.fill(); fillEll(g, x, y, r * 0.66, r * 0.66, BRASS.dark); for (let i = 0; i < 5; i++) { g.save(); g.translate(x, y); g.rotate(i / 5 * TAU + x); g.fillStyle = BRASS.mid; g.fillRect(0, -r * 0.09, r * 0.7, r * 0.18); g.restore(); } fillEll(g, x, y, r * 0.2, r * 0.2, BRASS.hi); } g.strokeStyle = 'rgba(14,9,4,0.55)'; g.lineWidth = 1.6; for (let x = 0; x <= w; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, y1); g.stroke(); for (let y = 8; y < y1; y += 18) fillEll(g, x + 4, y, 1.2, 1.2, BRASS.hi); } }
const pipe = (g, p, w = 7) => { stroke(g, p, INK, w + 4); stroke(g, p, BRASS.lt, w); stroke(g, p.map(([x, y]) => [x - w * 0.16, y - w * 0.2]), BRASS.hi, w * 0.28); };
function plates(g, w, y0, h) { g.fillStyle = '#3a2a1c'; g.fillRect(0, y0, w, h - y0); g.strokeStyle = '#1a1009'; g.lineWidth = 1.8; for (let i = -8; i <= 8; i++) { g.beginPath(); g.moveTo(w / 2 + i * 26, y0); g.lineTo(w / 2 + i * 62, h); g.stroke(); } for (let y = y0, s = 7; y < h; y += s, s += 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, y0, w, 4); }
function floorGear(g, x, y, r, w, a = 0.2) { g.save(); g.translate(x, y); g.scale(1, 0.42); const q = { x: 0, y: 0, r, w, a }; drawGear(g, q, STILL); drawGearTell(g, q, STILL); g.restore(); }
function cabinet(g, x, y, w, h, rows, cols) { g.fillStyle = INK; g.fillRect(x - 2, y - 2, w + 4, h + 4); g.fillStyle = '#4d5556'; g.fillRect(x, y, w, h); g.fillStyle = '#7d8586'; g.fillRect(x, y, w, 3); const dw = (w - 4) / cols, dh = (h - 7) / rows; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const a = x + 3 + c * dw, b = y + 5 + r * dh; g.fillStyle = '#262a2a'; g.fillRect(a, b, dw - 2, dh - 2); g.fillStyle = (r * 3 + c) % 4 ? '#646d6e' : '#59605f'; g.fillRect(a + 1, b + 1, dw - 4, dh - 4); g.fillStyle = '#d8d0b0'; g.fillRect(a + dw * 0.22, b + 2.4, dw * 0.44, 2.8); fillEll(g, a + dw / 2 - 1, b + dh * 0.66, 1.3, 1.3, BRASS.hi); } }
const steam = (g, x, y, s, n = 5) => { for (let i = 0; i < n; i++) { g.globalAlpha = 0.5 - i * 0.07; put(g, puffSpr(), x + Math.sin(i * 1.7) * 6 * s, y - i * 9 * s, (0.3 + i * 0.13) * s); } g.globalAlpha = 1; };
/** A small courier seen from the front, for the pictures only: the player's own colours. */
function tinyCourier(g, x, y, s, dir = 1) {
  g.save(); g.translate(x, y); g.scale(s * dir, s); shadow(g, 0, 13, 10, 3); for (const q of [-4, 4]) tEll(g, q, 11, 3.6, 2.6, '#7a4a22'); tEll(g, -8, 2, 5, 6, '#8a5a2b'); toon(g, (q) => q.roundRect(-7, -6, 14, 17, 5), '#2bb3a3', { cx: 0, cy: 2, rx: 7, ry: 9 });
  tEll(g, 0, -13, 8.6, 8.4, '#f1c27d'); for (const q of [-2, 4.4]) { eyeWhite(g, q, -12, 2.5); fillEll(g, q + 0.8, -11.6, 1.3, 1.5, INK); } toon(g, (q) => { q.moveTo(-9, -15); q.quadraticCurveTo(-8, -25, 1, -24); q.quadraticCurveTo(9, -23, 9, -15); q.closePath(); }, '#46d1be', { cx: 0, cy: -19, rx: 9, ry: 5 }); tEll(g, 7, -15, 6, 2, '#0d3d37'); g.restore();
}
const LAMP = 'rgba(255,236,170,0.75)';
function gaslamp(g, x, y) { stroke(g, [[x, 0], [x, y - 8]], INK, 4); stroke(g, [[x, 0], [x, y - 8]], BRASS.hi, 1.8); glowAt(g, x, y + 4, 54, LAMP, 0.7); tPoly(g, [[x - 11, y], [x + 11, y], [x + 6, y - 9], [x - 6, y - 9]], '#7d8586', L0, 3); fillEll(g, x, y + 2, 7, 3.4, '#fff6cf'); }
const SCENES = [
  (g) => {   // Clocking On: a wall clock with a slot, late slips, and something small on six legs behind you
    wall(g, 240, 104, '#6a4a2c', '#8a6538', [[36, 30, 34, 13], [212, 84, 30, 12], [92, 6, 22, 10]]); plates(g, 240, 102, 150); gaslamp(g, 60, 30); floorGear(g, 104, 130, 66, 0.4);
    tBox(g, 138, 20, 52, 74, 5, '#5b6364', L0); tEll(g, 164, 44, 19, 19, '#e9ece6', L0); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; stroke(g, [[164 + Math.cos(a) * 15, 44 + Math.sin(a) * 15], [164 + Math.cos(a) * 12.6, 44 + Math.sin(a) * 12.6]], INK, 1.5); } stroke(g, [[164, 44], [164, 33]], INK, 2.6); stroke(g, [[164, 44], [173, 48]], INK, 2.6); fillEll(g, 164, 76, 17, 3.4, INK); tBox(g, 153, 73, 22, 17, 1.5, '#fff3d6', L0); g.fillStyle = '#c0182b'; g.font = `900 8px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('LATE', 164, 83);
    pipe(g, [[232, 0], [232, 58], [214, 58], [214, 104]]); steam(g, 222, 52, 0.9); tinyCourier(g, 116, 112, 1.35); figure(g, drawTick, drawTickTell, { x: 70, y: 120, r: 13, state: 'walk', facing: 0, look: { x: 120, y: 110 } }); figure(g, drawTick, drawTickTell, { x: 28, y: 110, r: 9, state: 'walk', facing: 0, look: { x: 120, y: 110 } });
  },
  (g) => {   // The Card Room: drawers to the ceiling, and a fin
    wall(g, 240, 104, '#4e3a28', '#6b4d30', [[120, 20, 34, 13]]); cabinet(g, 2, 14, 74, 92, 6, 4); cabinet(g, 166, 8, 72, 98, 6, 4); plates(g, 240, 102, 150); gaslamp(g, 122, 34); for (const [x, y, a] of [[92, 92, 0.4], [152, 86, -0.5], [86, 62, 0.9], [150, 56, 0.2]]) at(g, x, y, a, 0.8, 0.8, () => tPoly(g, [[-8, -6], [8, -6], [8, 6], [-8, 6]], H.card, L0, 3));
    figure(g, drawShark, drawSharkTell, { x: 172, y: 112, r: 24, state: 'leap', k: 0.42, facing: Math.PI, look: { x: 90, y: 100 }, hop: 14 }); figure(g, drawShark, drawSharkTell, { x: 34, y: 134, r: 13, state: 'fin', facing: 0 }); tinyCourier(g, 84, 122, 1.3);
  },
  (g) => {   // The Typing Pool: rows of desks, a wall of letters
    wall(g, 240, 104, '#5e4a30', '#836a3e', [[24, 74, 26, 11], [222, 22, 34, 13]]); for (let i = 0; i < 4; i++) { tBox(g, 40 + i * 44, 74 - (i % 2) * 4, 34, 24, 3, '#454a4b', L0); tBox(g, 47 + i * 44, 58 - (i % 2) * 4, 20, 18, 1.5, '#e9e4cc', L0); } plates(g, 240, 102, 150); gaslamp(g, 80, 28); gaslamp(g, 164, 28); floorGear(g, 186, 136, 50, -0.3);
    figure(g, drawCrab, drawCrabTell, { x: 172, y: 104, r: 26, state: 'type', k: 0.6, look: { x: 60, y: 120 } }); [[136, 96, 14], [112, 82, 2], [104, 112, 7], [82, 98, 0]].forEach(([x, y, n]) => { drawLetter(g, { x, y, a: Math.PI, n, r: 9, t: 0 }, STILL); drawLetterTell(g, { x, y, a: Math.PI, n, r: 9, t: 0 }, STILL); }); tinyCourier(g, 44, 122, 1.35);
  },
  (g) => {   // The Belfry: bells, rafters, and a door that opens
    wall(g, 240, 108, '#2c3440', '#6d5a3e', [[198, 96, 34, 13]]); glowAt(g, 60, 40, 60, 'rgba(230,240,250,0.6)'); g.fillStyle = INK; g.beginPath(); g.roundRect(34, 14, 52, 72, [26, 26, 2, 2]); g.fill(); g.fillStyle = '#9fb4c4'; g.beginPath(); g.roundRect(38, 18, 44, 65, [22, 22, 1, 1]); g.fill(); fillEll(g, 66, 38, 10, 10, '#f4f8ea'); stroke(g, [[60, 18], [60, 83]], INK, 3); stroke(g, [[38, 54], [82, 54]], INK, 3);
    for (const p of [[[0, 6], [240, 14]], [[104, 0], [148, 40]], [[196, 0], [150, 40]]]) { stroke(g, p, INK, 11); stroke(g, p, '#4a4032', 7); } stroke(g, [[112, 10], [112, 28]], INK, 3); at(g, 112, 46, 0.14, 2.2, 2.2, () => { fillEll(g, 0, 8, 3, 3, INK); toon(g, (q) => { q.moveTo(-10, 6); q.quadraticCurveTo(-8, 3, -8, -1); q.bezierCurveTo(-8, -12, 8, -12, 8, -1); q.quadraticCurveTo(8, 3, 10, 6); q.closePath(); }, BRASS.hi, { cx: 0, cy: -2, rx: 9, ry: 8 }, L0, 3); });
    plates(g, 240, 106, 150); figure(g, drawCuckoo, null, { x: 206, y: 62, r: 22, state: 'shout', facing: Math.PI, look: { x: 90, y: 110 } }); for (const r of [84, 98, 112]) { g.globalAlpha = 1.4 - r / 120; arcs(g, 202, 58, r, Math.PI - 0.35, 0.3, SIGN.danger, 3.4); } g.globalAlpha = 1; tinyCourier(g, 78, 120, 1.35);
  },
  (g) => {   // The Grandfather: he fills the room
    wall(g, 240, 112, '#5a3a24', '#8d6236', [[30, 40, 40, 15], [214, 46, 42, 15], [182, 6, 24, 10], [60, 100, 22, 10]]); glowAt(g, 120, 50, 110, 'rgba(255,226,160,0.6)'); plates(g, 240, 108, 150); steam(g, 34, 108, 1.1); steam(g, 210, 108, 1.1);
    figure(g, drawGrandfather, null, { x: 124, y: 45, r: 16.5, state: 'point', aim: 'left', k: 1, len: 72, look: { x: 60, y: 140 } }); tinyCourier(g, 190, 126, 1.15, -1);
  },
];
/** A picture drawn once at SS px per unit, then only one drawImage. */
function picture(key, w, h, draw) { return part(key, [0, 0, w, h], (g) => { g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw(g); }, SS); }
export function drawChapter(ctx, i, x, y, w, h) { const n = Math.max(0, Math.min(4, i | 0)); ctx.drawImage(picture(`kwx|ch${n}`, 240, 150, SCENES[n]), x, y, w, h); }
export function drawCover(ctx, x, y, w, h) {
  ctx.drawImage(picture('kwx|cover', 240, 336, (g) => {
    g.fillStyle = SPINE; g.fillRect(0, 0, 240, 336); g.fillStyle = dark(SPINE, 0.36); g.fillRect(0, 0, 18, 336); g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(18, 0, 2, 336); g.strokeStyle = '#2c2008'; g.lineWidth = 3; g.strokeRect(30, 12, 198, 312); g.strokeStyle = '#f0dc9a'; g.lineWidth = 1.4; g.strokeRect(34, 16, 190, 304);
    for (const [a, b] of [[34, 16], [224, 16], [34, 320], [224, 320]]) { fillEll(g, a, b, 6.4, 6.4, INK); fillEll(g, a, b, 4.6, 4.6, '#e6cf86'); stroke(g, [[a - 2.6, b - 2], [a + 2.6, b + 2]], INK, 1.4); }
    g.save(); g.beginPath(); g.arc(129, 204, 92, 0, TAU); g.strokeStyle = INK; g.lineWidth = 10; g.stroke(); g.strokeStyle = '#e6cf86'; g.lineWidth = 4; g.stroke(); g.clip(); wall(g, 240, 336, '#3c2817', '#7a5430', [[66, 150, 40, 15], [196, 256, 46, 16], [194, 138, 26, 11], [58, 262, 30, 12]]); glowAt(g, 129, 190, 100, 'rgba(255,226,160,0.65)'); g.restore();
    figure(g, drawGrandfather, null, { x: 129, y: 176, r: 27, state: 'idle', look: { x: 110, y: 420 } }); title(g, 'THE CLOCKWORK', 129, 40, 20, '#fff0c4', 178); title(g, 'ARCHIVE', 129, 71, 33, '#fff8e4', 170);
  }), x, y, w, h);
}
export function drawSpine(ctx, x, y, w, h) {
  ctx.drawImage(picture('kwx|spine', 78, 216, (g) => {
    g.fillStyle = SPINE; g.fillRect(0, 0, 78, 216); g.fillStyle = light(SPINE, 0.2); g.fillRect(5, 0, 12, 216); g.fillStyle = dark(SPINE, 0.34); g.fillRect(60, 0, 18, 216); for (const y0 of [10, 146, 202]) { g.fillStyle = INK; g.fillRect(0, y0 - 1.5, 78, 9); g.fillStyle = '#f0dc9a'; g.fillRect(0, y0, 78, 3); g.fillRect(0, y0 + 4.5, 78, 1.5); }
    g.save(); g.translate(39, 80); g.rotate(-Math.PI / 2); title(g, 'CLOCKWORK', 4, 1, 22, '#fff8e4', 112); g.restore(); g.save(); g.translate(39, 178); g.scale(0.34, 0.34); tCog(g, 0, 0, 76, 14, BRASS.lt, L0, 10); tEll(g, 0, 0, 58, 58, G.dial, L0, 0, 8); put(g, feat('calm', 1)); pupils(g, G_EYES, 12, 1); for (const i of [0, 1]) at(g, 0, 11, 0, i ? 1 : -1, 1, () => put(g, mouHalf('curl', i ? 1 : -1))); put(g, noseSpr(), 0, 6); g.restore(); g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(0, 0, 78, 216);
  }), x, y, w, h);
}
/** For registerArt('clockwork', CLOCKWORK_ART) in src/art/shelf.js. */
export const CLOCKWORK_ART = { cover: (g, w, h) => drawCover(g, 0, 0, w, h), pictures: Object.fromEntries(CHAPTERS.map((c, i) => [c.id, (g) => drawChapter(g, i, 0, 0, 120, 80)])) };
