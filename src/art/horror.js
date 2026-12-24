// The Horror (book 3) art: The Quiet One, Squeaker, Long Arm, Whisperer, Mort Script, footprints, lamp flicker, theme, cover, spine, chapters.
//
// CONTRACT (everything the game needs to know)
// Every monster:  drawX(ctx, e, env)
//   e   = { x, y, r, state, t, k, facing, flash, prev, seed }   x, y = hitbox centre in world px · r = hitbox radius (art scales with it)
//         state = one of the lists below (unknown -> the first one) · t = seconds since the state began · k = 0..1 progress of a timed state (warnings, strikes)
//         facing = angle in radians · flash = true while the white hit flash shows · prev = the state before this one (optional, blends 0.16 s) · seed = any number (optional, desyncs idles)
//   Each has a drawXTell(ctx, e, env): eyes, warnings and sound signs. Call it with the same e AFTER renderLights(), so they read across a dark room.
//   env = { time, motion, look }   time = game seconds · motion = false for reduced motion · look = { x, y } the pupils follow (optional, default: along facing)
// The art never moves a hitbox and never reads or changes game state. It only writes e._dir (which way the figure is flipped).
//
// | draw                | default r | size at that r (w x h)  | states the game must supply
// | drawQuietOne        | 16        | 34 x 100, feet at y+14  | QUIET_STATES: wander listen notice hunt reach strike lost rush driven (k: reach = warning, strike = the blow)
// | drawQuietTell       |           | e.len 74, e.half 0.6 rad, e.grow, e.touch | also drawSqueakerTell, drawArmTell, drawWhisperTell, drawMortTell (Mort: e.range = attack reach in px, default 150)
// | drawSqueaker        | 10        | 30 x 30                 | SQUEAKER_STATES: idle warn squeal wound broken
// | drawLongArm         | 11        | gap 34, arm = e.reach   | ARM_STATES: hidden warn grab hit defeated. x, y = the gap on the shelf edge · facing = out of the shelf · reach = arm length in px (default 90) · e.from, e.past, e.half, e.grow = the strip
// | drawWhisperer       | 14        | 30..56 wide             | WHISPER_STATES: idle fill1 fill2 fill3 shout hit defeated
// | drawMort            | 34        | 96 x 108                | MORT_STATES: idle warnQuill warnCape warnPages quill cape pages untouched scared hit defeated
// | drawFootprint       | -         | 8 x 15                  | f = { x, y, angle, side: 1|-1, k: age 0..1 }. Drop one every ~26 px walked, alternate side, life 5 s, none under the figure itself. AFTER renderLights()
// | drawLampFlicker     | -         | about 60 round          | (ctx, { x, y, k: closeness 0..1 }, env) at a lamp near The Quiet One; suggest k = 1 - distance / 320. AFTER renderLights(); the lighting itself is untouched
// | drawCover/drawSpine | -         | any box                 | (ctx, x, y, w, h) shelf spine is 78 x 216
// | drawChapter         | -         | 240 x 150 (8:5)         | (ctx, i 0..4, x, y, w, h), names in CHAPTERS
// HORROR_THEME has the same shape as an entry of THEMES in themes.js; HORROR_WING holds the floorHue and rug a wing supplies.
// Every sound has a drawn sign, so nothing here needs sound.
//
// COST: sprites are built once, on first use, in the toon cache (140 poses and parts, +99 white flash copies if every one is ever hit). At most per frame:
// The Quiet One 21 drawImage, Mort 15, Long Arm 9, Squeaker 5, Whisperer 3, plus a few tiny strokes; a footprint is 1, a lamp flicker 1 and a dot. Asserted in test/art-horror.test.js.

import { TAU, INK, LIGHT, SS, spr, white, cacheGet, cacheSet, toon, tEll, tBox, tPoly, fillEll, stroke, eyeWhite, pupilSprite, dark, light } from '../toon.js';

export const QUIET_STATES = ['wander', 'listen', 'notice', 'hunt', 'reach', 'strike', 'lost', 'rush', 'driven'];
export const SQUEAKER_STATES = ['idle', 'warn', 'squeal', 'wound', 'broken'];
export const ARM_STATES = ['hidden', 'warn', 'grab', 'hit', 'defeated'];
export const WHISPER_STATES = ['idle', 'fill1', 'fill2', 'fill3', 'shout', 'hit', 'defeated'];
export const MORT_STATES = ['idle', 'warnQuill', 'warnCape', 'warnPages', 'quill', 'cape', 'pages', 'untouched', 'scared', 'hit', 'defeated'];
export const CHAPTERS = ['Lights Low', "The Children's Corner", 'The Long Corridor', 'The Bait', 'The Author'];

/** Body colours. All enemy hues (red / orange / pink) or skin-pale; asserted in the test, with the floor contrast. */
export const COL = {
  quiet: { coat: '#d9778f', coatDark: '#a34e68', skin: '#ffe2d8', cap: '#f0647c', hair: '#8c4460', strap: '#7a3a44', bag: '#c0604c' },
  squeaker: { body: '#ff9a7c', belly: '#ffd9c8', ear: '#ff5c7e', key: '#ffb45a' },
  arm: { sleeve: '#f0664a', stripe: '#ffc0a0', hand: '#ffe2d8', cuff: '#c93a46' },
  whisper: { bubble: '#ffd0d4', hot: '#ff8f8a', lips: '#e8364f', mouth: '#4a0d1a', tongue: '#ff7d8c' },
  mort: { cape: '#8b52c2', lining: '#d8aef5', suit: '#56357e', skin: '#ffe4d6', hair: '#3b2358', book: '#b58ad8' },
};
/** Colours of the signs drawn over the dark layer. */
export const SIGN = { danger: '#ff4d5e', eye: '#fff0ea', ink: '#ff7088', hush: '#ffb9c2', rim: '#ffc9bf' };

// ---------------------------------------------------------------- theme (floor, shelves, lamp): violet boards, gaslight, dusty books
export const HORROR_THEME = {
  act: 1, name: 'The Horror',
  floor: { kind: 'planks', rugLine: '#a9a06a' },
  shelf: { shadow: '#221a33', body: '#3a2f52', top: '#7a6da0', face: '#120d1e', faceLine: 'rgba(215,205,255,0.13)', inside: '#0c0815', end: '#6b6090', rim: '#665a8c' },
  books: ['#54408a', '#46607f', '#6c6a99', '#3f7f74', '#8d8a78', '#58795e', '#39325e', '#7f7aa8', '#4d7480', '#a8a288', '#2f4f66', '#6a5f94'],
  lamp: { base: '#1d2016', bulb: '#f0ffc2', glow: 'rgba(196,222,110,0.5)', brass: '#8f8a4a', brassHi: '#cfcb88', halo: 'rgba(210,235,140,0.3)' },
  wall: '#0b0714',
};
export const HORROR_WING = { floorHue: 256, rug: '#2b2350' };

// ---------------------------------------------------------------- small helpers
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);
const LV = { 1: [Math.cos(LIGHT), Math.sin(LIGHT)], '-1': [-Math.cos(LIGHT), Math.sin(LIGHT)] };   // the light as a flipped sprite sees it, so highlights stay upper-left after the flip
/** Like spr(), but cropped round (cx, cy) instead of the origin: a part that hangs off its joint carries no empty half, which is most of its draw cost. */
function sprAt(key, half, cx, cy, draw) { const c = spr(key, half, (g) => { g.translate(-cx, -cy); draw(g); }); c.ox = cx; c.oy = cy; return c; }
const put = (ctx, c, x = 0, y = 0, s = 1) => ctx.drawImage(c, x + ((c.ox || 0) - c.half) * s, y + ((c.oy || 0) - c.half) * s, c.half * 2 * s, c.half * 2 * s);
function pick(c, flash) { if (!flash) return c; const w = white(c); w.ox = c.ox; w.oy = c.oy; return w; }
/** Which way a figure is flipped (1 = right). Remembered on e, so walking straight up or down never flickers. */
function dirOf(e) { const c = Math.cos(e.facing || 0); if (!e._dir || Math.abs(c) > 0.2) e._dir = c < 0 ? -1 : 1; return e._dir; }
const stateOf = (e, list) => (list.includes(e.state) ? e.state : list[0]);
/** Several strokes as one inked shape: all ink first, then all colour. parts = [[pts, width]] */
function limbs(g, parts, col, ink = 3.6) {
  for (const [p, w] of parts) stroke(g, p, INK, w + ink);
  for (const [p, w] of parts) stroke(g, p, col, w);
}
function shadow(ctx, x, y, rx, ry) { ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); }

/** A picture that is not square: drawn once at `d` px per unit, then only drawImage. */
function picture(key, w, h, draw, d = SS) {
  let c = cacheGet(key);
  if (!c) { c = document.createElement('canvas'); c.width = Math.ceil(w * d); c.height = Math.ceil(h * d); const g = c.getContext('2d'); g.scale(d, d); g.lineJoin = g.lineCap = 'round'; g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw(g); cacheSet(key, c); }
  return c;
}

// ---------------------------------------------------------------- signs: !, ?, hush arcs (cached, drawn above the dark layer)
function glyph(ch, col) {
  return spr(`hr|gl|${ch}|${col}`, 17, (g) => {
    if (ch === '!') { const p = [[[-0.5, -11], [0.5, 1]], [[0, 9], [0, 9.2]]]; for (const s of p) stroke(g, s, INK, 10); for (const s of p) stroke(g, s, col, 5.6); return; }
    const hook = (w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, -6, 5.6, Math.PI * 1.05, Math.PI * 0.35); g.lineTo(0, 3); g.stroke(); stroke(g, [[0, 10], [0, 10.2]], c, w); };
    hook(9, INK); hook(4.8, col);
  });
}
/** Two arcs like "))" centred on 0,0, opening toward +x. */
const arcs = (col, n = 2) => spr(`hr|arc|${col}|${n}`, 26, (g) => {
  for (const [w, c] of [[6, INK], [3, col]]) for (let i = 0; i < n; i++) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(-10, 0, 13 + i * 8, -0.65, 0.65); g.stroke(); }
});

/** Danger areas leave a clear round window over env.look (the player), so whoever stands in one is never tinted or lined over. */
const CLEAR = 27;
function spare(ctx, env, fn) { const p = env.look; if (!p) { fn(); return; } ctx.save(); ctx.beginPath(); ctx.rect(p.x - 3000, p.y - 3000, 6000, 6000); ctx.moveTo(p.x + CLEAR, p.y); ctx.arc(p.x, p.y, CLEAR, 0, TAU); ctx.clip('evenodd'); fn(); ctx.restore(); }
/** A danger area: faint, with a stronger part that grows to full as the blow comes. path(k) adds the shape at size k. */
function area(ctx, path, k) {
  ctx.fillStyle = 'rgba(255,77,94,0.17)'; ctx.beginPath(); path(1); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = SIGN.danger; ctx.lineWidth = 2.6; ctx.stroke();
  if (k > 0.02) { ctx.fillStyle = 'rgba(255,77,94,0.34)'; ctx.beginPath(); path(k); ctx.fill(); }
}
/** The last tenth of a warning, 0..1: the arm shoots out in it, so it arrives on the hit. */
const LEAD = 0.9, shoot = (k) => clamp01((k - LEAD) / (1 - LEAD));

/** Sound going out: pale arcs (a sound calls, it does not hurt) on both sides of (x, y), `d` px away. */
function sides(ctx, x, y, d, scale, k) { for (const a of [0, Math.PI]) { ctx.save(); ctx.translate(x + Math.cos(a) * d * k, y); ctx.rotate(a); put(ctx, arcs(SIGN.hush), 0, 0, scale); ctx.restore(); } }

// ======================================================================
// The Quiet One: a former librarian in your old uniform, faded. No mouth. Sleeves too short for the arms.
// ======================================================================
// Parts face +x and are cached per flip (2) so the light stays put. Units are world px at r = 16; y = 0 is the hitbox centre, feet at +13.
const Q = COL.quiet;
const FACES = ['half', 'shut', 'wide', 'angry', 'worry'];
const HANDS = ['down', 'point', 'claw', 'cup'];
const EYE = [[-3.4, -22], [7, -22]], EYE_R = 4.7;

const qCoat = (d) => sprAt(`hq|coat|${d}`, 35, 0, -3, (g) => {
  const L = LV[d];
  toon(g, (q) => { q.moveTo(-9, -30); q.quadraticCurveTo(0, -35, 9, -30); q.quadraticCurveTo(9.5, -10, 12, 6); q.quadraticCurveTo(14, 20, 15.5, 27); q.lineTo(9, 24.5); q.lineTo(4, 28); q.lineTo(-2, 25); q.lineTo(-8, 28.5); q.lineTo(-15.5, 26); q.quadraticCurveTo(-12, 6, -9, -30); q.closePath(); }, Q.coat, { cx: 0, cy: -2, rx: 15, ry: 31 }, L);
  stroke(g, [[2.5, -28], [3, 24]], Q.coatDark, 1.6);
  for (const y of [-18, -8, 2]) fillEll(g, 6, y, 1.5, 1.5, '#ffd9a0');
  stroke(g, [[-8, -27], [10, 2]], INK, 5.4); stroke(g, [[-8, -27], [10, 2]], Q.strap, 3);   // the courier's strap
  tPoly(g, [[-8, -31], [0, -26], [8, -31], [5, -34], [-5, -34]], light(Q.coat, 0.35), L, 3);   // collar
  g.fillStyle = Q.coatDark; g.fillRect(-9, 8, 6, 5); stroke(g, [[-9, 8], [-3, 8]], INK, 1.2);   // patched pocket
});
const qBag = (d) => spr(`hq|bag|${d}`, 13, (g) => {   // the old satchel, hanging open and empty
  tBox(g, -7, -6, 14, 13, 2.5, Q.bag, LV[d]); g.fillStyle = '#2a0d12'; g.fillRect(-5, -4.5, 10, 3.6); stroke(g, [[-5, 2], [5, 2]], dark(Q.bag, 0.4), 1.4);
});
const qShoe = (d) => spr(`hq|shoe|${d}`, 9, (g) => tEll(g, 1, 0, 5.2, 3, '#93405a', LV[d]));
const qSleeve = (d) => sprAt(`hq|slv|${d}`, 18, 0, 8, (g) => {
  toon(g, (q) => { q.moveTo(-4, -3); q.quadraticCurveTo(0, -6, 4, -3); q.lineTo(5.6, 21); q.lineTo(-5.6, 21); q.closePath(); }, dark(Q.coat, 0.1), { cx: 0, cy: 8, rx: 5.6, ry: 14 }, LV[d]);
  stroke(g, [[-5, 18], [5, 18]], light(Q.coat, 0.5), 2);   // frayed cuff
});
const HAND = {
  down: [[[-2.4, 21], [-3, 31]], [[0.4, 22], [0.6, 33]], [[3, 21], [3.6, 30]], [[-3, 18], [-6, 24]]],
  point: [[[0, 20], [0, 36]], [[3, 20], [4, 23]], [[-3, 20], [-5, 24]]],
  claw: [[[-2.6, 20], [-8.5, 28]], [[-0.6, 21], [-2.4, 33]], [[2, 21], [4.4, 32]], [[3, 18], [10, 25]]],
  cup: [[[-2.4, 20], [-1, 28]], [[0.4, 21], [2.6, 29]], [[2.6, 20], [6, 26]], [[-3, 18], [-5, 23]]],
};
const qHand = (h, d) => sprAt(`hq|hand|${h}|${d}`, 23, 0, 18, (g) => {
  limbs(g, [[[[0, 0], [0, 16]], 5], [[[-0.6, 18], [0.8, 18]], 7], ...HAND[h].map((p) => [p, 3])], Q.skin);
  stroke(g, [[1.8, 2], [1.8, 15]], dark(Q.skin, 0.16), 1.4);
});
/** Eyelids over one eye: `lid` 0..1 = how closed, `slope` tilts it (angry > 0, worried < 0), `s` = -1 for the far eye. */
function lids(g, x, y, r, lid, slope, s, skin) {
  g.save(); g.beginPath(); g.ellipse(x, y, r + 0.4, r * 1.15 + 0.4, 0, 0, TAU); g.clip();
  const y0 = y - r * 1.3 + r * 2.6 * lid, a = slope * s * r;
  g.fillStyle = skin; g.beginPath(); g.moveTo(x - r * 1.5, y - r * 2); g.lineTo(x + r * 1.5, y - r * 2); g.lineTo(x + r * 1.5, y0 - a); g.lineTo(x - r * 1.5, y0 + a); g.closePath(); g.fill();
  g.restore();
  stroke(g, [[x - r, y0 + a * 0.7], [x + r, y0 - a * 0.7]], INK, 1.8);
}
const LID = { half: [0.42, 0], shut: [1, 0], wide: [0, 0], angry: [0.3, -0.42], worry: [0.12, 0.4] };
function qEyes(g, face, skin, shutCol = INK) {
  const [lid, slope] = LID[face], r = face === 'wide' ? EYE_R + 0.9 : EYE_R;
  EYE.forEach(([x, y], i) => {
    if (face === 'shut') { g.strokeStyle = shutCol; g.lineWidth = 2.4; g.beginPath(); g.arc(x, y - 1, r * 0.85, 0.25, Math.PI - 0.25); g.stroke(); return; }
    eyeWhite(g, x, y, r);
    if (lid) lids(g, x, y, r, lid, slope, i ? 1 : -1, skin);
  });
}
const qHead = (face, d) => sprAt(`hq|head|${face}|${d}`, 32, 0, -14, (g) => {   // 0,0 = the base of the neck
  const L = LV[d];
  toon(g, (q) => { q.moveTo(-13, -26); q.quadraticCurveTo(-18, -8, -14, 5); q.lineTo(-7, 1); q.lineTo(-4, -20); q.closePath(); }, Q.hair, { cx: -11, cy: -10, rx: 7, ry: 15 }, L);   // lank hair, both sides
  toon(g, (q) => { q.moveTo(13, -26); q.quadraticCurveTo(18, -10, 15, 2); q.lineTo(10, -2); q.lineTo(8, -20); q.closePath(); }, Q.hair, { cx: 13, cy: -11, rx: 5, ry: 14 }, L);
  tBox(g, -3, -10, 6, 22, 2, dark(Q.skin, 0.14), L);   // a neck a little too long
  toon(g, (q) => { q.moveTo(-12, -24); q.bezierCurveTo(-13, -36, 14, -36, 13.5, -24); q.bezierCurveTo(13.5, -12, 8, -5.5, 2, -5.5); q.bezierCurveTo(-5, -5.5, -11.5, -12, -12, -24); q.closePath(); }, Q.skin, { cx: 1, cy: -20, rx: 13, ry: 14 }, L);
  // no mouth: a rubbed-out patch where it was
  fillEll(g, 2.6, -11.5, 4.6, 2.3, '#fff6f0', -0.08); for (const [x, y] of [[-0.4, -12.4], [2.6, -10.6], [5.4, -12.2]]) stroke(g, [[x - 1, y + 0.7], [x + 1, y - 0.7]], '#f0b8ae', 0.9);
  if (face !== 'shut') for (const [x, y] of EYE) { g.strokeStyle = '#d98a94'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y + 1.8, EYE_R + 0.6, 0.7, Math.PI - 0.7); g.stroke(); }   // tired bags
  qEyes(g, face, dark(Q.skin, 0.12));
  toon(g, (q) => { q.moveTo(-13.5, -28); q.bezierCurveTo(-14, -42, 13, -43, 14, -28.5); q.quadraticCurveTo(0, -32, -13.5, -28); q.closePath(); }, Q.cap, { cx: 0, cy: -34, rx: 14, ry: 7 }, L);   // your cap, once
  tEll(g, 9, -29, 9.5, 2.9, dark(Q.cap, 0.3), L, 0.06);
  fillEll(g, 2.5, -34.5, 2.6, 2.6, INK); fillEll(g, 2.5, -34.5, 1.7, 1.7, '#ffd9a0');
});
/** Only the eyes, for drawQuietTell above the dark. */
const qGlow = (face) => sprAt(`hq|glow|${face}`, 15, 2, -22, (g) => qEyes(g, face, '#3a1420', SIGN.ink));

/** Pale edges on the cap and shoulders, for the dark: the light side is brighter. */
const qRim = (part, d) => sprAt(`hq|rim|${part}|${d}`, part === 'cap' ? 21 : 20, part === 'cap' ? 2 : 0, part === 'cap' ? -33 : -18, (g) => {
  g.strokeStyle = SIGN.rim; g.lineWidth = 2.2; g.beginPath();
  if (part === 'cap') { g.moveTo(-13.5, -28); g.bezierCurveTo(-14, -42, 13, -43, 14, -28.5); g.stroke(); stroke(g, [[10, -26.6], [18, -28.4]], SIGN.rim, 1.8); } else { g.moveTo(-10.5, -4); g.quadraticCurveTo(-9.5, -18, -9, -30); g.quadraticCurveTo(0, -35, 9, -30); g.stroke(); }
});
/** The face without the neck, and the hand without the bit inside the sleeve: what is really in view, for drawing again over the dark. */
const qFaceOnly = (face, d) => sprAt(`hq|face|${face}|${d}`, 32, 0, -14, (g) => { g.beginPath(); g.rect(-46, -60, 92, 56); g.clip(); put(g, qHead(face, d)); });
const qHandOnly = (h, d) => sprAt(`hq|hnd2|${h}|${d}`, 23, 0, 18, (g) => { g.beginPath(); g.rect(-30, 5, 60, 40); g.clip(); put(g, qHand(h, d)); });
/** How strongly the face and hands are drawn again over the dark layer. On a lit figure this repeats the same pixels, so nothing changes there. */
export const DIM_LIFT = 0.42;

// Angles: 0 = arm hanging, +PI/2 = straight ahead, PI = up. sF/eF = front upper arm / forearm, sB/eB = the far arm. Everything blends linearly.
const QP = {
  //        lean  tall  hx  hy  tilt   sF    eF   hF       sB    eB    hB      face     skew
  wander: [0.03, 1, 0, 0, 0.06, 0.1, 0.2, 'down', -0.12, 0.02, 'down', 'half', 0],
  listen: [0.05, 1, -2, 1, -0.34, 1.75, 3.5, 'cup', -0.25, -0.1, 'claw', 'shut', 0],
  notice: [-0.06, 1.1, 0, -6, 0, 1.62, 1.62, 'point', -0.3, -0.2, 'claw', 'wide', 0],
  hunt: [0.34, 1, 4, 0, -0.2, 1.15, 1.5, 'claw', 0.8, 1.35, 'claw', 'angry', -0.3],
  reach: [-0.2, 1.08, -1, -4, -0.12, 2.35, 2.75, 'claw', -2.2, -2.7, 'claw', 'wide', 0.1],
  strike: [0.52, 0.94, 6, 3, -0.25, 1.2, 1.32, 'claw', 0.95, 1.15, 'claw', 'angry', -0.35],
  lost: [0, 0.98, 0, 1, -0.16, 0.75, 2.05, 'cup', -0.75, -2.05, 'cup', 'worry', 0],
  rush: [0.2, 1.04, 3, -3, 0.12, 1.5, 1.6, 'point', -0.5, -0.9, 'down', 'wide', -0.24],
  driven: [-0.38, 0.94, -3, 6, -0.26, 1.5, 3.05, 'claw', 1.2, 2.5, 'claw', 'worry', 0.42],
};
/** The pose for this moment: the state's row, blended from the last state's, plus the state's own movement. With motion off it is just the row. */
function quietPose(e, env) {
  const s = stateOf(e, QUIET_STATES), t = e.t || 0, p = QP[s].slice(), time = env.time + (e.seed || 0);
  let foot = 0, shift = 0, reach = 1;
  if (env.motion) {
    const from = e.prev && QP[e.prev];
    if (from && t < 0.16 && s !== 'strike') { const k = ease(t / 0.16); for (let i = 0; i < 13; i++) if (typeof p[i] === 'number') p[i] = mix(from[i], p[i], k); }
    const w = Math.sin(time * 2.4);
    switch (s) {
      case 'wander': p[0] += w * 0.025; p[5] += w * 0.1; p[6] += w * 0.16; p[8] -= w * 0.1; p[9] -= w * 0.16; foot = w * 3.5; p[3] += Math.abs(w) * -1;
        if ((time % 4.6) > 4.3) p[4] = 0.5;   // now and then the head clicks to one side. Nobody knows why
        break;
      case 'listen': p[4] += Math.sin(t * 1.6) * 0.06; break;
      case 'notice': p[1] += 0.06 * Math.exp(-t * 7); break;
      case 'hunt': { const h = Math.sin(time * 11); foot = h * 6; p[5] += h * 0.12; p[8] -= h * 0.12; p[3] += Math.abs(h) * -1.6; break; }
      case 'reach': { const k = clamp01(e.k ?? t * 2), q = shoot(k), to = QP.strike; shift = Math.sin(t * 46) * 0.9 * k; if (q) for (let i = 0; i < 13; i++) if (typeof p[i] === 'number') p[i] = mix(p[i], to[i], q); break; }
      case 'strike': { const k = clamp01(e.k ?? t * 5); reach = 1 + 0.25 * Math.sin(k * Math.PI); p[0] += 0.08 * Math.sin(k * Math.PI); break; }
      case 'lost': p[4] = Math.sin(t * 2.6) * 0.24; p[5] += Math.sin(t * 2.6) * 0.08; break;
      case 'rush': { const h = Math.sin(time * 9); foot = h * 5; p[3] += Math.abs(h) * -1; break; }
      case 'driven': shift = -2 * Math.abs(Math.sin(t * 9)); p[0] -= 0.06 * Math.abs(Math.sin(t * 9)); foot = Math.sin(t * 18) * 3; break;
    }
  } else if (s === 'strike') reach = 1.2;
  return { s, lean: p[0], tall: p[1], hx: p[2], hy: p[3], tilt: p[4], sF: p[5], eF: p[6], hF: p[7], sB: p[8], eB: p[9], hB: p[10], face: p[11], skew: p[12], foot, shift, reach };
}
/** Put ctx in the figure's own frame: origin at the hitbox centre, flipped to its facing, leaning around its feet. */
function quietFrame(ctx, e, P, d) {
  const s = (e.r || 16) / 16;
  ctx.translate(e.x, e.y); ctx.scale(s * d, s); ctx.translate(P.shift, 13); ctx.rotate(P.lean); ctx.scale(2 - P.tall, P.tall); ctx.translate(0, -13);
}
function quietArm(ctx, x, y, a, b, hand, d, fl, reach) {
  const len = 19 * reach, ex = x + Math.sin(a) * len, ey = y + Math.cos(a) * len;
  ctx.save(); ctx.translate(ex, ey); ctx.rotate(-b); if (reach !== 1) ctx.scale(1, reach); put(ctx, pick(qHand(hand, d), fl)); ctx.restore();
  ctx.save(); ctx.translate(x, y); ctx.rotate(-a); if (reach !== 1) ctx.scale(1, reach); put(ctx, pick(qSleeve(d), fl)); ctx.restore();
}
function handAgain(ctx, x, a, b, hand, d, reach) { ctx.save(); ctx.translate(x + Math.sin(a) * 19 * reach, -40 + Math.cos(a) * 19 * reach); ctx.rotate(-b); ctx.scale(1, reach); put(ctx, qHandOnly(hand, d)); ctx.restore(); }
/** Where the pupils go: toward env.look, or straight ahead. In the figure's flipped frame. */
function lookOf(e, env, d) {
  let a = e.facing || 0;
  if (env.look) a = Math.atan2(env.look.y - (e.y - 60), env.look.x - e.x);
  return [Math.cos(a) * d, Math.sin(a)];
}
function quietPupils(ctx, e, env, P, d) {
  if (P.face === 'shut') return;
  let [lx, ly] = lookOf(e, env, d);
  if (P.s === 'lost') { lx = env.motion ? Math.sin((e.t || 0) * 5.2) : -0.8; ly = 0.2; }
  if (P.s === 'reach' || P.s === 'notice') { lx *= 0.5; ly *= 0.5; }
  const hot = P.s === 'hunt' || P.s === 'strike' || P.s === 'reach', small = P.s === 'notice' || P.s === 'driven';
  const c = pupilSprite(small ? 3.4 : EYE_R, hot ? '#e01838' : INK);
  EYE.forEach(([x, y]) => put(ctx, c, x + lx * 2, y + (P.face === 'half' ? 1.6 : 0) + ly * 2));
}
export function drawQuietOne(ctx, e, env) {
  const d = dirOf(e), P = quietPose(e, env), fl = !!e.flash, s = (e.r || 16) / 16;
  shadow(ctx, e.x + 3, e.y + 14 * s, 19 * s, 6 * s);
  ctx.save(); quietFrame(ctx, e, P, d);
  put(ctx, pick(qShoe(d), fl), -5 - P.foot, 13); put(ctx, pick(qShoe(d), fl), 5 + P.foot, 13.5);
  quietArm(ctx, -7, -40, P.sB, P.eB, P.hB, d, fl, P.reach);
  put(ctx, pick(qBag(d), fl), -14 + P.skew * 14, -4);
  ctx.save(); ctx.translate(P.hx, -44 + P.hy); ctx.rotate(P.tilt); put(ctx, pick(qHead(P.face, d), fl)); if (!fl) quietPupils(ctx, e, env, P, d); ctx.restore();
  ctx.save(); if (P.skew) { ctx.transform(1, 0, -P.skew, 1, P.skew * -30, 0); } put(ctx, pick(qCoat(d), fl), 0, -13); ctx.restore();
  quietArm(ctx, 7, -40, P.sF, P.eF, P.hF, d, fl, P.reach);
  ctx.restore();
}
/** The blow: a fan `half` rad to each side, `grow` px past its edges, out to R + grow, and all round within `touch` px. */
function wedge(ctx, R, half, grow, touch, u) {
  const r1 = mix(touch, R + grow, u), a = half + Math.asin(Math.min(1, grow / touch)), b = half + Math.asin(Math.min(1, grow / r1));
  ctx.arc(0, 0, r1, -b, b); ctx.arc(0, 0, touch, a, TAU - a); ctx.closePath();
}
/** Over the dark layer: the eyes, and one sign per state. This is how a player with the sound off keeps track. e.len (74), e.half (0.6), e.grow (0), e.touch (18): the blow, see wedge(). */
export function drawQuietTell(ctx, e, env) {
  const d = dirOf(e), P = quietPose(e, env), s = (e.r || 16) / 16, t = e.t || 0, m = env.motion;
  spare(ctx, env, () => {
  ctx.save(); quietFrame(ctx, e, P, d);
  ctx.globalAlpha = DIM_LIFT; if (Math.abs(P.sB) > 0.4) handAgain(ctx, -7, P.sB, P.eB, P.hB, d, P.reach);
  ctx.save(); if (P.skew) ctx.transform(1, 0, -P.skew, 1, P.skew * -30, 0); ctx.globalAlpha = 0.7; put(ctx, qRim('coat', d), 0, -13); ctx.restore();
  ctx.save(); ctx.translate(P.hx, -44 + P.hy); ctx.rotate(P.tilt); put(ctx, qFaceOnly(P.face, d)); ctx.globalAlpha = 0.7; put(ctx, qRim('cap', d)); ctx.restore();
  handAgain(ctx, 7, P.sF, P.eF, P.hF, d, P.reach);
  ctx.translate(P.hx, -44 + P.hy); ctx.rotate(P.tilt);
  ctx.globalAlpha = P.face === 'half' ? 0.9 : 1; put(ctx, qGlow(P.face)); quietPupils(ctx, e, env, P, d);
  ctx.restore(); ctx.globalAlpha = 1; });
  const top = e.y - 104 * s, pop = m ? 1 + 0.5 * Math.exp(-t * 9) : 1;
  if (P.s === 'notice') put(ctx, glyph('!', SIGN.danger), e.x, top - 22 * s, 1.25 * pop * s);
  else if (P.s === 'lost') put(ctx, glyph('?', SIGN.eye), e.x + (m ? Math.sin(t * 3) * 2 : 0), top - 2 * s, pop * s);
  else if (P.s === 'listen' || P.s === 'rush') {   // sound arriving: arcs that close in on the ear (listen) or point where it runs (rush)
    const k = m ? (env.time * 1.3) % 1 : 0.4, a = P.s === 'rush' ? e.facing || 0 : (d > 0 ? -0.5 : Math.PI + 0.5), dist = (P.s === 'rush' ? 50 : 50 - k * 12) * s;
    ctx.save(); ctx.translate(e.x + Math.cos(a) * dist, e.y - 66 * s + Math.sin(a) * dist); ctx.rotate(P.s === 'rush' ? a : a + Math.PI); if (P.s === 'listen') ctx.globalAlpha = m ? Math.sin(k * Math.PI) : 0.9; put(ctx, arcs(SIGN.hush), 0, 0, s * 0.9); ctx.restore();
  } else if (P.s === 'reach') {   // strike warning: a wedge on the floor that fills as the blow comes
    const k = clamp01(e.k ?? t * 2);
    spare(ctx, env, () => { ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.facing || 0); area(ctx, (u) => wedge(ctx, e.len ?? 74 * s, e.half ?? 0.6, e.grow ?? 0, e.touch ?? 18 * s, u), k); ctx.restore(); });
    put(ctx, glyph('!', SIGN.danger), e.x - 9 * s, top - 14 * s, s); put(ctx, glyph('!', SIGN.danger), e.x + 9 * s, top - 14 * s, s);
  } else if (P.s === 'strike') {
    const k = clamp01(e.k ?? t * 5), a = e.facing || 0;
    ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(a); ctx.globalAlpha = 1 - k * 0.6; ctx.lineCap = 'round';
    const R = (e.len ?? 74 * s) + (e.grow ?? 0), h = e.half ?? 0.6; for (const [u, w] of [[1, 7], [0.84, 4], [0.69, 2.5]]) { ctx.strokeStyle = w > 5 ? SIGN.danger : SIGN.hush; ctx.lineWidth = w * s; ctx.beginPath(); ctx.arc(0, 0, R * u, -h, h); ctx.stroke(); }   // whole at once: it has landed
    ctx.restore(); ctx.globalAlpha = 1;
  } else if (P.s === 'driven') jolt(ctx, e.x + d * 34 * s, e.y - 66 * s, d * 1.1, s);
}
/** Three short pale lines fanned round `a`: a fright or a knock back. */
function jolt(ctx, x, y, a, k) {
  for (const o of [-0.6, 0, 0.6]) { const u = Math.sin(a + o), v = -Math.cos(a + o); for (const [w, c] of [[7, INK], [3.4, SIGN.eye]]) stroke(ctx, [[x + u * 6 * k, y + v * 6 * k], [x + u * 17 * k, y + v * 17 * k]], c, w); }
}

// ---------------------------------------------------------------- inked footprints (above the dark layer, so the trail reads in the dark)
const print = () => spr('hq|print', 11, (g) => {
  const sole = (c, w) => { g.strokeStyle = c; g.fillStyle = c; g.lineWidth = w; for (const [x, rx, ry] of [[3, 5, 2.7], [-5.6, 2.3, 2]]) { g.beginPath(); g.ellipse(x, 0, rx, ry, 0, 0, TAU); if (w) g.stroke(); g.fill(); } };
  sole('#4a0c22', 2.6); sole(SIGN.ink, 0); fillEll(g, 4, -0.8, 2.4, 0.9, '#ffc2ca');
});
export function drawFootprint(ctx, f, env) {
  const k = clamp01(f.k); if (k >= 1) return;
  const a = f.angle || 0, off = 5 * (f.side || 1), wet = 1 + (env.motion ? 0.25 * Math.max(0, 1 - k * 12) : 0);
  ctx.save(); ctx.globalAlpha = 0.85 * (1 - k) ** 1.3; ctx.translate(f.x - Math.sin(a) * off, f.y + Math.cos(a) * off); ctx.rotate(a); put(ctx, print(), 0, 0, wet); ctx.restore();
}

// ---------------------------------------------------------------- lamp flicker cue
const gutter = (v) => spr(`hq|lamp|${v}`, 30, (g) => {   // a guttering lamp: a dark bite out of the glow and jagged pink sparks round it
  const n = 7, r0 = 14, r1 = v ? 26 : 23;
  for (const [w, c] of [[5.4, INK], [2.6, SIGN.ink]]) for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + v * 0.4, p = (r, o) => [Math.cos(a + o) * r, Math.sin(a + o) * r], m = (r0 + r1) / 2;
    stroke(g, [p(r0, 0), p(m, 0.16), p(m, -0.1), p(r1, 0.06)], c, w);
  }
});
export function drawLampFlicker(ctx, l, env) {
  const k = clamp01(l.k); if (k <= 0.02) return;
  const v = env.motion ? Math.floor(env.time * 9 + l.x) % 2 : 0, blink = env.motion ? 0.65 + 0.35 * Math.sin(env.time * 31 + l.x) * Math.sin(env.time * 17) : 0.9;
  ctx.globalAlpha = 0.55 * k * blink; fillEll(ctx, l.x, l.y, 13, 13, '#0b0714');
  ctx.globalAlpha = (0.35 + 0.65 * k) * blink; put(ctx, gutter(v), l.x, l.y, 0.75 + 0.45 * k);
  ctx.globalAlpha = 1;
}

// ======================================================================
// Whisperer: the mouth The Quiet One lost, in a speech bubble that swells the longer it lives
// ======================================================================
const W = COL.whisper;
/** Bubble outline: n bumps, `spike` 0 = round cloud, 1 = shouting star. Tail at the lower left. */
function bubblePath(q, rx, ry, n, amp, spike) {
  for (let i = 0; i <= n * 2; i++) {
    const a = (i / (n * 2)) * TAU, out = i % 2 ? 1 + amp : 1 - amp * 0.4, x = Math.cos(a) * rx * out, y = Math.sin(a) * ry * out;
    if (!i) q.moveTo(x, y); else if (spike) q.lineTo(x, y); else { const b = a - TAU / (n * 4); q.quadraticCurveTo(Math.cos(b) * rx * 1.08, Math.sin(b) * ry * 1.08, x, y); }
  }
  q.closePath();
}
function lips(g, w, h, open, L, teeth = 5) {
  toon(g, (q) => { q.moveTo(-w, 0); q.quadraticCurveTo(-w * 0.55, -h * 1.1 - open * 0.7, -w * 0.25, -h - open * 0.7); q.lineTo(0, -h * 0.6 - open * 0.7); q.lineTo(w * 0.25, -h - open * 0.7); q.quadraticCurveTo(w * 0.55, -h * 1.1 - open * 0.7, w, 0); q.quadraticCurveTo(0, h * 2.2 + open * 1.5, -w, 0); q.closePath(); }, W.lips, { cx: 0, cy: open * 0.2, rx: w, ry: h + open }, L);
  if (!open) { stroke(g, [[-w * 0.8, 0], [-w * 0.2, h * 0.15], [0, 0], [w * 0.2, h * 0.15], [w * 0.8, 0]], '#7a0f22', 1.7); return; }
  const mw = w * 0.74; g.save(); g.beginPath(); g.ellipse(0, open * 0.1, mw, open, 0, 0, TAU); g.fillStyle = W.mouth; g.fill(); g.clip();
  fillEll(g, 0, open * 0.95, mw * 0.62, open * 0.6, W.tongue);
  g.fillStyle = '#fff6ee'; for (let i = 0; i < teeth; i++) { const tw = (mw * 2) / teeth; g.beginPath(); g.roundRect(-mw + i * tw + 0.4, -open * 1.05, tw - 0.8, open * 0.62, 1.4); g.fill(); }
  g.restore();
}
//            rx  ry  bumps amp spike lipW lipH open pale->hot
const WB = {
  idle: [14, 11.5, 7, 0.05, 0, 9, 3, 0, 0], fill1: [17, 14, 7, 0.07, 0, 10.5, 3.2, 2.6, 0.2], fill2: [21.5, 18, 8, 0.09, 0, 13.5, 3.8, 5, 0.55], fill3: [25, 21.5, 11, 0.13, 1, 17, 4.4, 8, 1],
  shout: [28, 25, 12, 0.26, 1, 19, 4, 13, 1], hit: [18, 12, 8, 0.12, 0, 9, 3.4, 4.5, 0.1], defeated: [17, 7, 6, 0.1, 0, 10, 2.6, 0, 0],
};
const hexMix = (a, b, k) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
const wBody = (s) => spr(`hw|${s}`, 46, (g) => {
  const [rx, ry, n, amp, spike, lw, lh, op, hot] = WB[s], c = hexMix(W.bubble, W.hot, hot), L = LV[1];
  tPoly(g, [[-rx * 0.62, ry * 0.5], [-rx * 0.9, ry * 1.55], [-rx * 0.1, ry * 0.8]], c, L);   // the bubble's tail
  toon(g, (q) => bubblePath(q, rx, ry, n, amp, spike), c, { cx: 0, cy: 0, rx: rx * 1.05, ry: ry * 1.05 }, L);
  if (s === 'hit') g.rotate(-0.25);
  lips(g, lw, lh, op, L, s === 'shout' ? 6 : 5);
  if (s === 'defeated') { stroke(g, [[-5, -5], [5, 6]], INK, 5.4); stroke(g, [[5, -5], [-5, 6]], INK, 5.4); stroke(g, [[-5, -5], [5, 6]], '#fff1e6', 2.8); stroke(g, [[5, -5], [-5, 6]], '#fff1e6', 2.8); }   // sticking plaster: hushed
});
export function drawWhisperer(ctx, e, env) {
  const s = stateOf(e, WHISPER_STATES), k = (e.r || 14) / 14, t = e.t || 0, time = env.time + (e.seed || 0), m = env.motion, step = { fill1: 1, fill2: 2, fill3: 3 }[s] || 0;
  let y = e.y - 14 * k, x = e.x, sx = 1, sy = 1, rot = 0;
  if (m) {
    if (s === 'defeated') { y = mix(y, e.y + 4 * k, clamp01(t * 3)); sy = 1 + 0.5 * Math.exp(-t * 8); } else y += Math.sin(time * 2.6) * 2.5;
    if (step) { const q = 1 + 0.03 * step * Math.sin(time * (4 + step * 4)); sx = q; sy = 2 - q; }
    if (step === 3) x += Math.sin(time * 50) * 1.2;
    if (s === 'shout') { sx = sy = 1 + 0.22 * Math.exp(-t * 7) + 0.03 * Math.sin(t * 40); }
    if (s === 'hit') { rot = 0.35 * Math.exp(-t * 6) * Math.cos(t * 30); sx = 1.15; sy = 0.85; }
  } else if (s === 'defeated') y = e.y + 4 * k;
  shadow(ctx, e.x + 2, e.y + 13 * k, (WB[s][0] * 0.7) * k, 4 * k);
  ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.scale(k * sx, k * sy);
  put(ctx, pick(wBody(s), !!e.flash)); ctx.restore();
}
/** Over the dark layer: loudness bars (1, 2, 3 lit) and the shout's arcs. */
export function drawWhisperTell(ctx, e, env) {
  const s = stateOf(e, WHISPER_STATES), k = (e.r || 14) / 14, t = e.t || 0, step = { fill1: 1, fill2: 2, fill3: 3 }[s] || 0, x = e.x, y = e.y - 14 * k, m = env.motion;
  if (step) for (let i = 0; i < 3; i++) {
    const h = 6 + i * 3.5, bx = x + (i - 1) * 8 * k, by = y - (WB[s][1] + 7) * k; ctx.fillStyle = INK; ctx.fillRect(bx - 3.6 * k, by - (h + 1.6) * k, 7.2 * k, (h + 3.2) * k); ctx.fillStyle = i < step ? SIGN.danger : '#5a3040'; ctx.fillRect(bx - 2 * k, by - h * k, 4 * k, h * k);
  }
  if (step === 3) put(ctx, glyph('!', SIGN.danger), x + 26 * k, y - 34 * k, k);
  if (s === 'shout') sides(ctx, x, y, 40 + (m ? (t * 40) % 10 : 4), 1.1 * k, k);
}

// ======================================================================
// Squeaker: a wind-up mouse somebody left on the floor
// ======================================================================
const K = COL.squeaker;
const sBody = (s, d) => spr(`hs|${s}|${d}`, 26, (g) => {
  const L = LV[d], droop = s === 'wound', loud = s === 'squeal', bad = s === 'broken';
  stroke(g, [[-10, 10], [-17, 13], [-22, 11]], INK, 4.6); stroke(g, [[-10, 10], [-17, 13], [-22, 11]], K.ear, 2);   // string tail
  for (const [x, y, i] of [[-6, -9, 0], [8, -10, 1]]) {
    if (bad && i) continue;
    const yy = droop ? y + 4 : y, xx = droop ? x * 1.5 : x; tEll(g, xx, yy, 6.8, droop ? 5 : 6.8, K.body, L); fillEll(g, xx + 0.4, yy + 0.6, 3.7, droop ? 2.4 : 3.7, K.ear);
  }
  for (const x of [-6, 7]) tEll(g, x, 12, 4, 3, K.ear, L);   // tin feet
  tEll(g, 0, droop ? 4 : 2, 13, droop ? 9 : 11, K.body, L); fillEll(g, 2.5, 6.5, 7.5, 4.4, K.belly);
  const eyes = [[-1.5, -2], [7.5, -2]], dy = droop ? 3 : 0;
  for (const [x, y0] of eyes) {
    const y = y0 + dy;
    if (loud) { const q = x < 0 ? 1 : -1; stroke(g, [[x - 2.6 * q, y - 2.8], [x + 2 * q, y], [x - 2.6 * q, y + 2.8]], INK, 2.2); } else if (bad) { stroke(g, [[x - 2.4, y - 2.4], [x + 2.4, y + 2.4]], INK, 2.2); stroke(g, [[x + 2.4, y - 2.4], [x - 2.4, y + 2.4]], INK, 2.2); } else { eyeWhite(g, x, y, s === 'warn' ? 4.4 : 3.8); if (droop) lids(g, x, y, 3.8, 0.62, 0, 1, dark(K.body, 0.12)); }
  }
  if (loud) { fillEll(g, 4, 7, 6.4, 5.6, INK); fillEll(g, 4, 7, 5, 4.3, '#7a0f22'); fillEll(g, 4, 9.2, 3.2, 1.9, '#ff7d8c'); }
  else { fillEll(g, 3.2, 3.4 + dy, 2, 1.5, '#c0203c'); g.fillStyle = '#fff6ee'; g.strokeStyle = INK; g.lineWidth = 1; for (const x of [1.6, 3.4]) { g.fillRect(x, 5.6 + dy, 1.8, 2.8); g.strokeRect(x, 5.6 + dy, 1.8, 2.8); } }
  if (bad) {   // the spring is out and an ear is off
    const p = []; for (let i = 0; i <= 14; i++) p.push([6 + Math.sin(i * 1.55) * 3.6 + i * 0.3, -8 - i * 0.95]);
    stroke(g, p, INK, 4.2); stroke(g, p, K.key, 1.9); g.save(); g.translate(18, 11); g.rotate(0.8); tEll(g, 0, 0, 5.6, 3.6, K.body, L); fillEll(g, 0, 0.3, 3, 1.7, K.ear); g.restore();
    stroke(g, [[-7, -5], [-3, 0], [-6, 5], [-2, 10]], INK, 1.8);
  }
});
const sKey = (d) => spr(`hs|key|${d}`, 13, (g) => { stroke(g, [[0, 0], [8, 0]], INK, 5.4); stroke(g, [[0, 0], [8, 0]], K.key, 2.6); for (const s of [-1, 1]) { tEll(g, -3, s * 5, 4, 5, K.key, LV[d]); fillEll(g, -3, s * 5, 1.5, 2.2, INK); } });
export function drawSqueaker(ctx, e, env) {
  const s = stateOf(e, SQUEAKER_STATES), d = dirOf(e), k = (e.r || 10) / 10, t = e.t || 0, time = env.time + (e.seed || 0), m = env.motion, fl = !!e.flash;
  let rot = 0, sx = 1, sy = 1, spin = 1;
  if (s === 'warn') rot = m ? Math.sin(t * 24) * 0.26 : 0.24;
  if (s === 'squeal') { sx = 1.14; sy = 0.92; if (m) { const q = Math.sin(t * 38) * 0.08; sx += q; sy -= q; spin = Math.cos(t * 30); } }
  if (s === 'idle' && m) { spin = Math.cos(time * 1.7); sy = 1 + Math.sin(time * 3) * 0.02; }
  if (s === 'broken') rot = 0.12;
  shadow(ctx, e.x + 2, e.y + 14 * k, 15 * k, 4.5 * k);
  ctx.save(); ctx.translate(e.x, e.y + 12 * k); ctx.scale(k * d, k); ctx.rotate(rot); ctx.scale(sx, sy); ctx.translate(0, -12);
  if (s !== 'broken') { ctx.save(); ctx.translate(-16, s === 'wound' ? 4 : 0); if (s === 'wound') ctx.rotate(-0.7); ctx.scale(1, Math.abs(spin) < 0.25 ? 0.25 : spin); put(ctx, pick(sKey(d), fl)); ctx.restore(); }
  put(ctx, pick(sBody(s, d), fl));
  if ((s === 'idle' || s === 'warn' || s === 'wound') && !fl) { const [lx, ly] = lookOf({ x: e.x, y: e.y + 60, facing: e.facing }, env, d), y = s === 'wound' ? 2.4 : -2; for (const x of [-1.5, 7.5]) put(ctx, pupilSprite(s === 'warn' ? 3 : 3.8), x + lx * 1.5, y + ly * 1.5); }
  ctx.restore();
}
export function drawSqueakerTell(ctx, e, env) {
  const s = stateOf(e, SQUEAKER_STATES), k = (e.r || 10) / 10, t = e.t || 0;
  if (s === 'warn') put(ctx, glyph('!', SIGN.danger), e.x, e.y - 34 * k, 0.95 * k * (env.motion ? 1 + 0.4 * Math.exp(-t * 9) : 1));
  if (s === 'squeal') {
    sides(ctx, e.x, e.y, 27 + (env.motion ? (t * 60) % 9 : 4), k, k);
    const q = env.motion ? (t * 1.6) % 1 : 0.6; ctx.globalAlpha = 1 - q; ctx.strokeStyle = SIGN.hush; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(e.x, e.y, (20 + 60 * q) * k, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
  }
}

// ======================================================================
// Long Arm: a striped sleeve out of a gap in the shelves. Frame: +x points out of the shelf, y runs along it
// ======================================================================
const A = COL.arm;
/** The light in a frame rotated by `a`: shelves have 4 sides, so 4 buckets. */
const quarter = (a) => ((Math.round(a / (Math.PI / 2)) % 4) + 4) % 4;
const quarterL = (q) => { const a = LIGHT - q * Math.PI / 2; return [Math.cos(a), Math.sin(a)]; };
const aGap = () => spr('ha|gap', 24, (g) => { g.fillStyle = INK; g.beginPath(); g.roundRect(-13, -19, 16, 38, 5); g.fill(); g.fillStyle = '#2a0a1c'; g.beginPath(); g.roundRect(-11, -16, 10, 32, 4); g.fill(); stroke(g, [[2, -16], [2, 16]], '#8a4a62', 1.6); });
const aFinger = (q) => spr(`ha|fing|${q}`, 15, (g) => { limbs(g, [[[[-6, 0], [5, 0], [7.5, 1.6]], 5.2]], A.hand); fillEll(g, 7, 0.8, 1.9, 1.7, '#e8546a'); stroke(g, [[-4, -1], [3, -1]], '#fff6f0', 1.3); });
const aSeg = (q) => spr(`ha|seg|${q}`, 14, (g) => { tBox(g, -8.5, -8, 17, 16, 4, A.sleeve, quarterL(q)); g.fillStyle = A.stripe; g.fillRect(-3, -7.4, 5.5, 14.8); g.fillStyle = 'rgba(60,8,20,0.28)'; g.fillRect(-3, 2.6, 5.5, 4.8); });
const aHand = (pose, q) => sprAt(`ha|hand|${pose}|${q}`, 25, 8, -1, (g) => {
  const F = { open: [[[6, -6], [15, -17]], [[9, -3], [23, -8]], [[9, 2], [24, 3]], [[8, 6], [20, 13]], [[1, -7], [0, -19]]], fist: [[[7, -6], [13, -6], [12, -2]], [[8, -2], [15, -2], [13, 1.5]], [[8, 2], [15, 2.4], [13, 5]], [[7, 6], [13, 6.4], [11, 8]], [[1, -8], [8, -10]]], limp: [[[6, -5], [13, -14]], [[8, -1], [19, -15]], [[8, 3], [20, 12]], [[6, 7], [12, 18]], [[0, -7], [-6, -17]]] }[pose];
  limbs(g, [[[[0, -1], [3, 1]], 14], ...F.map((p) => [p, 5])], A.hand);
  F.slice(0, 4).forEach((p) => { const [x, y] = p[p.length - 1]; fillEll(g, x, y, 2, 2, '#e8546a'); });   // painted nails: vain, for an arm
  tBox(g, -11, -9.5, 8, 19, 3, A.cuff, quarterL(q)); fillEll(g, -7, 5, 1.6, 1.6, '#ffd9a0');
});
const aLimp = (q) => sprAt(`ha|limp|${q}`, 28, 17, 2, (g) => {   // an empty sleeve, let out like a balloon
  toon(g, (p) => { p.moveTo(-4, -6); p.bezierCurveTo(10, -14, 14, 6, 26, -3); p.lineTo(33, 8); p.bezierCurveTo(20, 16, 10, 4, -4, 7); p.closePath(); }, A.sleeve, { cx: 14, cy: 1, rx: 19, ry: 11 }, quarterL(q));
  for (const [x, y, r] of [[5, -1, 0.2], [14, 1, -0.4], [22, 4, -0.2]]) { g.save(); g.translate(x, y); g.rotate(r); g.fillStyle = A.stripe; g.fillRect(-1.6, -5, 3.4, 9.5); g.restore(); }
  g.save(); g.translate(31, 3); g.rotate(0.9); tBox(g, -8, -4, 16, 7, 2.4, A.cuff, quarterL(q)); fillEll(g, 0, 2.2, 5, 1.6, INK); g.restore();
});
/** How far out the hand is right now, 0..reach. The game can use it to place its own hitbox if it likes. */
export function armLength(e, env) {
  const s = stateOf(e, ARM_STATES), R = e.reach || 90, t = e.t || 0, k = clamp01(e.k ?? t * 4);
  if (s === 'warn') return mix(26 + (env.motion ? Math.sin(t * 40) * 1.5 : 0), R, env.motion ? shoot(clamp01(e.k ?? t * 2)) : 0);
  if (s === 'grab') return R + (env.motion ? 4 * Math.sin(k * Math.PI) : 0);
  if (s === 'hit') return R * 0.55;
  return 0;
}
export function drawLongArm(ctx, e, env) {
  const s = stateOf(e, ARM_STATES), k = (e.r || 11) / 11, q = quarter(e.facing || 0), m = env.motion, time = env.time + (e.seed || 0), t = e.t || 0, fl = !!e.flash, len = armLength(e, env) / k;
  ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.facing || 0); ctx.scale(k, k);
  put(ctx, aGap());
  if (s === 'hidden') { for (let i = 0; i < 4; i++) { const tap = m ? Math.max(0, Math.sin(time * 5 - i * 0.7)) * (Math.sin(time * 0.9) > 0 ? 1 : 0) : 0; put(ctx, pick(aFinger(q), fl), 2 + tap * 3, -10 + i * 6.8); } } else if (s === 'defeated') put(ctx, pick(aLimp(q), fl), 2, 0);
  else {
    const wob = s === 'hit' ? 7 : s === 'warn' ? 3 : 2.4, n = Math.max(1, Math.ceil((len - 10) / 13)), at = (x) => Math.sin(x * (s === 'hit' ? 0.13 : 0.06) + (m ? time * (s === 'hit' ? 26 : 5) : 1)) * wob * Math.min(1, x / 26);
    for (let i = 0; i < n; i++) { const x = (i + 0.5) * (len - 6) / n; put(ctx, pick(aSeg(q), fl), x, at(x)); }
    ctx.save(); ctx.translate(len + 4, at(len)); ctx.rotate(s === 'warn' ? -0.35 : s === 'hit' ? (m ? Math.sin(t * 30) * 0.4 : 0.35) : 0); put(ctx, pick(aHand(s === 'hit' ? 'limp' : s === 'grab' && (e.k ?? t * 4) > 0.75 ? 'fist' : 'open', q), fl)); ctx.restore();
  }
  ctx.restore();
}
/** warn and grab: the strip, e.from (4) to e.reach + e.past (18), e.half (15) to each side, and e.grow (0) px round all of it. */
export function drawArmTell(ctx, e, env) {
  if (e.state !== 'warn' && e.state !== 'grab') return;
  const k = e.state === 'grab' ? 0 : clamp01(e.k ?? (e.t || 0) * 2), R = (e.reach || 90) + 14, w = e.half ?? 15 * (e.r || 11) / 11, g = e.grow ?? 0, from = e.from ?? 4, len = (e.reach || 90) + (e.past ?? 18) - from;
  spare(ctx, env, () => { ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.facing || 0); area(ctx, (u) => ctx.roundRect(from - g, -w - g, len * u + g * 2, (w + g) * 2, g), k); ctx.restore(); });
  if (e.state === 'grab') return;
  put(ctx, glyph('!', SIGN.danger), e.x + Math.cos(e.facing || 0) * (R + 20), e.y + Math.sin(e.facing || 0) * (R + 20), 1);
}

// ======================================================================
// Mort Script: the author. Cape, quill, monocle, no indoor voice
// ======================================================================
const M = COL.mort;
const mCape = (v, d) => sprAt(`hm|cape|${v}|${d}`, { open: 75, wrap: 42, down: 47 }[v], 0, { open: 7, wrap: 4, down: 23 }[v], (g) => {   // origin = the shoulders
  const L = LV[d];
  if (v === 'open') {   // bat-wide, lining out
    toon(g, (q) => { q.moveTo(0, -8); q.quadraticCurveTo(-30, -14, -70, -42); q.quadraticCurveTo(-68, -6, -58, 26); q.quadraticCurveTo(-46, 14, -38, 40); q.quadraticCurveTo(-26, 30, -18, 56); q.quadraticCurveTo(0, 46, 18, 56); q.quadraticCurveTo(26, 30, 38, 40); q.quadraticCurveTo(46, 14, 58, 26); q.quadraticCurveTo(68, -6, 70, -42); q.quadraticCurveTo(30, -14, 0, -8); q.closePath(); }, M.lining, { cx: 0, cy: 6, rx: 70, ry: 50 }, L);
    for (const x of [-1, 1]) for (const [a, b] of [[58, 24], [38, 38], [18, 53]]) stroke(g, [[x * 10, 0], [x * a, b]], M.cape, 2.4);
  } else if (v === 'wrap') {
    toon(g, (q) => { q.moveTo(-24, -20); q.quadraticCurveTo(0, -32, 24, -20); q.quadraticCurveTo(38, 4, 37, 34); q.quadraticCurveTo(24, 28, 14, 36); q.quadraticCurveTo(0, 29, -14, 36); q.quadraticCurveTo(-24, 28, -37, 34); q.quadraticCurveTo(-38, 4, -24, -20); q.closePath(); }, M.cape, { cx: 0, cy: 4, rx: 37, ry: 32 }, L);
    for (const p of [[[-14, -18], [10, 31]], [[16, -18], [-4, 14]]]) stroke(g, p, dark(M.cape, 0.42), 2.4);
  } else {
    toon(g, (q) => { q.moveTo(-18, -8); q.quadraticCurveTo(0, -14, 18, -8); q.quadraticCurveTo(34, 20, 42, 56); q.quadraticCurveTo(33, 48, 26, 58); q.quadraticCurveTo(13, 50, 0, 58); q.quadraticCurveTo(-13, 50, -26, 58); q.quadraticCurveTo(-33, 48, -42, 56); q.quadraticCurveTo(-34, 20, -18, -8); q.closePath(); }, M.cape, { cx: 0, cy: 22, rx: 40, ry: 38 }, L);
    toon(g, (q) => { q.moveTo(-12, -4); q.lineTo(12, -4); q.lineTo(20, 48); q.lineTo(-20, 48); q.closePath(); }, M.lining, { cx: 0, cy: 22, rx: 18, ry: 28 }, L, 3);
  }
});
const mSuit = (d) => sprAt(`hm|suit|${d}`, 27, 0, 14, (g) => {
  const L = LV[d];
  for (const x of [-7, 8]) tEll(g, x, 32, 8, 4.4, '#33204c', L);
  toon(g, (q) => { q.moveTo(-13, -8); q.lineTo(13, -8); q.quadraticCurveTo(17, 12, 13, 30); q.lineTo(-13, 30); q.quadraticCurveTo(-17, 12, -13, -8); q.closePath(); }, M.suit, { cx: 0, cy: 11, rx: 15, ry: 20 }, L);
  tPoly(g, [[-5, -6], [6, -6], [9, 7], [3, 4], [1, 12], [-2, 4], [-7, 8]], '#fff1ea', L, 3);   // cravat
  for (const y of [17, 24]) fillEll(g, 1, y, 1.8, 1.8, '#ffd9a0');
});
const mCollar = (d) => sprAt(`hm|collar|${d}`, 37, 0, -13, (g) => { const L = LV[d]; for (const s of [-1, 1]) tPoly(g, [[s * 6, 6], [s * 20, -2], [s * 33, -32], [s * 14, -14]], s * d < 0 ? M.lining : dark(M.lining, 0.14), L); });
function mFace(g, face, L) {
  const E = [[-7, -17], [9, -17]], shout = face === 'shout', scared = face === 'scared';
  for (const [i, [x, y]] of E.entries()) {
    if (face === 'bored') { stroke(g, [[x - 5, y - 1], [x, y + 1.6], [x + 5, y - 1]], INK, 2.6); continue; }
    if (face === 'hurt') { const q = i ? -1 : 1; stroke(g, [[x - 4.5 * q, y - 4], [x + 3.5 * q, y], [x - 4.5 * q, y + 4]], INK, 2.8); continue; }
    if (face === 'dizzy') { stroke(g, [[x - 4, y - 4], [x + 4, y + 4]], INK, 2.8); stroke(g, [[x + 4, y - 4], [x - 4, y + 4]], INK, 2.8); continue; }
    eyeWhite(g, x, y, scared ? 7 : 5.8); if (face === 'smug') lids(g, x, y, 5.8, 0.34, -0.1, i ? 1 : -1, dark(M.skin, 0.12)); if (shout) lids(g, x, y, 5.8, 0.2, -0.45, i ? 1 : -1, dark(M.skin, 0.12));
  }
  if (face !== 'dizzy' && face !== 'hurt') { g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.arc(9, -17, 8.6, 0, TAU); g.stroke(); g.strokeStyle = '#ffd9a0'; g.lineWidth = 2; g.stroke(); stroke(g, [[17, -14], [20, 0]], '#ffd9a0', 1.3); }   // monocle
  for (const s of [-1, 1]) { const y = scared ? -31 : -27, a = scared ? -3 : face === 'smug' || shout ? 4 : 0; stroke(g, [[1 + s * 14, y - a * 0.6], [1 + s * 5, y + a]], M.hair, 3.4); }
  if (shout) { fillEll(g, 1, 3.4, 9, 7, INK); fillEll(g, 1, 3.6, 7.4, 5.4, '#7a0f22'); g.fillStyle = '#fff6ee'; g.fillRect(-4, -1.4, 10, 2.4); fillEll(g, 1, 7, 4.4, 2, '#ff7d8c'); }
  if (scared) { fillEll(g, 1, 3.6, 5, 7, INK); fillEll(g, 1, 4, 3.6, 5.4, '#7a0f22'); }
  if (face === 'hurt' || face === 'dizzy') stroke(g, [[-6, 3], [-3, 0.6], [0, 3], [3, 0.6], [7, 3]], INK, 2.4);
  if (face === 'smug' || face === 'bored') { g.strokeStyle = INK; g.lineWidth = 2.2; g.beginPath(); g.arc(3, -2, 6, 0.4, 1.9); g.stroke(); }
  const up = scared ? 5 : 0, my = shout || scared ? -5 : -3.4;   // the moustache does half the acting
  for (const s of [-1, 1]) for (const [w, c] of [[5.6, INK], [3, M.hair]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(1, my); g.quadraticCurveTo(1 + s * 10, my + 5, 1 + s * 16, my - 5 - up); g.stroke(); }
}
const mHead = (face, d) => sprAt(`hm|head|${face}|${d}`, 44, 1, -20, (g) => {   // origin = the chin line's middle
  const L = LV[d], scared = face === 'scared';
  toon(g, (q) => { q.moveTo(-18, -18); q.bezierCurveTo(-19, -40, 20, -40, 20, -18); q.bezierCurveTo(20, 0, 9, 13, 1, 13); q.bezierCurveTo(-7, 13, -18, 0, -18, -18); q.closePath(); }, M.skin, { cx: 1, cy: -12, rx: 19, ry: 24 }, L);
  tPoly(g, [[-3, 9], [5, 9], [1, 19]], M.hair, L, 3);   // goatee
  if (scared) tPoly(g, [[-20, -18], [-25, -42], [-15, -36], [-13, -56], [-4, -39], [2, -60], [8, -39], [17, -55], [18, -36], [28, -41], [22, -18], [17, -28], [1, -25], [-15, -28]], M.hair, L);
  else toon(g, (q) => { q.moveTo(-20, -12); q.quadraticCurveTo(-27, -34, -20, -46); q.quadraticCurveTo(-14, -36, -4, -38); q.quadraticCurveTo(10, -52, 25, -44); q.quadraticCurveTo(21, -38, 23, -28); q.lineTo(22, -12); q.quadraticCurveTo(18, -28, 10, -29); q.lineTo(1, -21); q.lineTo(-8, -29); q.quadraticCurveTo(-16, -28, -20, -12); q.closePath(); }, M.hair, { cx: 1, cy: -32, rx: 24, ry: 16 }, L);   // widow's peak
  mFace(g, face, L);
});
const ITEM = {
  quill: (g, L) => { stroke(g, [[-10, 34], [4, 30], [20, 27]], INK, 5); stroke(g, [[-10, 34], [4, 30], [20, 27]], '#fff1ea', 2.4); toon(g, (q) => { q.moveTo(9, 29); q.quadraticCurveTo(22, 12, 46, 18); q.quadraticCurveTo(36, 36, 9, 29); q.closePath(); }, '#ff8f6a', { cx: 27, cy: 24, rx: 18, ry: 9 }, L); stroke(g, [[12, 28.4], [38, 21]], '#fff1ea', 1.4); fillEll(g, -10, 34, 2.8, 2.8, SIGN.danger); },
  book: (g, L) => { tBox(g, -10, 24, 21, 26, 2.4, M.book, L); g.fillStyle = '#ffe9dc'; g.fillRect(8, 27, 2.6, 20); fillEll(g, -1, 36, 4.4, 5, INK); fillEll(g, -2.4, 35.6, 1.3, 1.6, '#fff'); fillEll(g, 1.4, 35.6, 1.3, 1.6, '#fff'); },
  open: (g, L) => { tPoly(g, [[-26, 26], [0, 32], [26, 26], [26, 48], [0, 54], [-26, 48]], M.book, L); tPoly(g, [[-22, 24], [0, 30], [22, 24], [22, 44], [0, 50], [-22, 44]], '#fff1ea', L, 2.4); stroke(g, [[0, 30], [0, 50]], INK, 1.8); for (const s of [-1, 1]) for (const y of [32, 37, 42]) stroke(g, [[s * 5, y + 0.6], [s * 18, y - 2.6]], '#d0506a', 1.4); },
  none: () => {},
};
const mArm = (item, d) => sprAt(`hm|arm|${item}|${d}`, item === 'none' ? 25 : 38, item === 'none' ? 0 : 9, item === 'none' ? 16 : 24, (g) => {   // hangs down from 0,0
  const L = LV[d]; ITEM[item](g, L);
  toon(g, (q) => { q.moveTo(-6, -4); q.lineTo(6, -4); q.lineTo(9, 21); q.lineTo(-9, 21); q.closePath(); }, M.suit, { cx: 0, cy: 8, rx: 9, ry: 13 }, L);
  stroke(g, [[-7, 21], [7, 21]], INK, 7); stroke(g, [[-7, 21], [7, 21]], '#fff1ea', 3.8);   // lace cuff
  limbs(g, [[[[-1, 27], [2, 28]], 8], [[[-4, 27], [-6, 33]], 3.2], [[[1, 29], [0, 35]], 3.2], [[[4, 28], [6, 33]], 3.2]], M.skin);
});
//             lean tall hy  aF   itemF    aB    itemB   face     cape
const MP = {
  idle: [0, 1, 0, 1.0, 'quill', -0.7, 'book', 'smug', 'down'],
  warnQuill: [-0.14, 1.03, -2, 2.0, 'quill', -0.9, 'book', 'shout', 'down'],
  warnCape: [0, 0.94, -10, 0, 'none', 0, 'none', 'shout', 'wrap'],
  warnPages: [-0.05, 1.05, 0, 2.1, 'open', -1.3, 'quill', 'shout', 'down'],
  quill: [0.22, 0.98, 2, 1.55, 'quill', -1.2, 'book', 'shout', 'down'],
  cape: [0, 1.05, -2, 1.95, 'none', -1.95, 'none', 'shout', 'open'],
  pages: [0.1, 1, 0, 1.7, 'open', -1.6, 'none', 'shout', 'down'],
  untouched: [-0.05, 1, -1, 2.55, 'none', -0.5, 'book', 'bored', 'down'],
  scared: [-0.1, 1.06, 3, 2.4, 'none', -2.4, 'none', 'scared', 'down'],
  hit: [-0.3, 0.94, 4, 2, 'none', -1.8, 'none', 'hurt', 'down'],
};
const mHeap = () => sprAt('hm|heap', 66, 8, -6, (g) => {   // defeated: a puddle of cape, one dizzy author, his last page as a white flag
  const L = LV[1];
  toon(g, (q) => { q.moveTo(-52, 30); q.quadraticCurveTo(-44, 4, -18, 2); q.quadraticCurveTo(4, -8, 24, 4); q.quadraticCurveTo(46, 8, 54, 30); q.quadraticCurveTo(38, 38, 26, 32); q.quadraticCurveTo(8, 41, -10, 33); q.quadraticCurveTo(-32, 41, -52, 30); q.closePath(); }, M.cape, { cx: 0, cy: 16, rx: 52, ry: 22 }, L);
  for (const p of [[[-20, 6], [-34, 28]], [[22, 8], [30, 28]]]) stroke(g, p, dark(M.cape, 0.42), 2.4);
  stroke(g, [[30, 14], [38, -40]], INK, 6); stroke(g, [[30, 14], [38, -40]], '#ff8f6a', 2.8);
  g.save(); g.translate(50, -34); g.rotate(0.08); tBox(g, -14, -14, 34, 25, 1.5, '#fff1ea', L); g.fillStyle = '#a02040'; g.font = '900 11px Georgia, serif'; g.textAlign = 'center'; g.fillText('THE', 3, -2); g.fillText('END', 3, 8); g.restore();
  limbs(g, [[[[30, 14], [32, 8]], 8]], M.skin);
});
export function drawMort(ctx, e, env) {
  const s = stateOf(e, MORT_STATES), d = dirOf(e), k = (e.r || 34) / 34, t = e.t || 0, time = env.time + (e.seed || 0), m = env.motion, fl = !!e.flash;
  shadow(ctx, e.x + 4, e.y + 33 * k, (s === 'cape' ? 52 : 40) * k, 9 * k);
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(k * d, k);
  if (s === 'defeated') {
    if (d < 0) ctx.scale(-1, 1);   // never mirrored: there is writing on it
    put(ctx, pick(mHeap(), fl)); ctx.save(); ctx.translate(-8, 2); ctx.rotate(-0.24 + (m ? Math.sin(t * 2) * 0.06 : 0)); put(ctx, pick(mHead('dizzy', 1), fl), 0, 0, 0.92); ctx.restore();
    for (let i = 0; i < 3; i++) { const a = (m ? t * 2.4 : 0.4) + i * TAU / 3; put(ctx, star(), -16 + Math.cos(a) * 25, -46 + Math.sin(a) * 6); }
    ctx.restore(); return;
  }
  let [lean, tall, hy, aF, iF, aB, iB, face, cape] = MP[s], shake = 0;
  if (m) {
    const w = Math.sin(time * 2.2);
    if (s === 'idle') { aF += w * 0.12; aB -= w * 0.06; hy += w; tall += w * 0.012; }
    if (s.startsWith('warn')) shake = Math.sin(t * 44) * 1.4 * clamp01(e.k ?? t * 2);
    if (s === 'warnPages') aB += Math.sin(t * 22) * 0.2;
    if (s === 'scared') { shake = Math.sin(t * 50) * 1.8; hy += Math.sin(t * 25); }
    if (s === 'untouched') aF += Math.sin(t * 16) * 0.22;
    if (s === 'quill' || s === 'cape') tall += 0.12 * Math.exp(-t * 9);
    if (s === 'hit') lean -= 0.12 * Math.exp(-t * 6);
  }
  ctx.translate(shake, 32); ctx.rotate(lean); ctx.scale(2 - tall, tall); ctx.translate(0, -32);
  if (cape === 'wrap') { put(ctx, pick(mHead(face, d), fl), 0, -8 + hy); if (!fl) mPupils(ctx, e, env, d, hy, face); put(ctx, pick(mCape('wrap', d), fl)); ctx.restore(); return; }
  put(ctx, pick(mCape(cape, d), fl), 0, -22); put(ctx, pick(mCollar(d), fl), 0, -20);
  const arm = (x, a, it) => { ctx.save(); ctx.translate(x, -20); ctx.rotate(-a); put(ctx, pick(mArm(it, d), fl)); ctx.restore(); };
  arm(-13, aB, iB); put(ctx, pick(mSuit(d), fl));
  if (s === 'warnQuill') arm(13, aF, iF);
  put(ctx, pick(mHead(face, d), fl), 0, -26 + hy); if (!fl) mPupils(ctx, e, env, d, hy - 18, face);
  if (s !== 'warnQuill') arm(13, aF, iF);
  ctx.restore();
}
function mPupils(ctx, e, env, d, y, face) {
  if (!['smug', 'shout', 'scared'].includes(face)) return;
  const [lx, ly] = lookOf(e, env, d), c = pupilSprite(face === 'scared' ? 3.4 : 5.8, face === 'shout' ? '#e01838' : INK);
  for (const x of [-7, 9]) put(ctx, c, x + lx * 2.4, y - 25 + ly * 2.4 + (face === 'smug' ? 1.6 : 0));
}
const star = () => spr('hm|star', 9, (g) => { const p = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 2.6 : 6, a = (i / 10) * TAU - Math.PI / 2; p.push([Math.cos(a) * r, Math.sin(a) * r]); } tPoly(g, p, '#ffd9a0', undefined, 3); });
const page = () => spr('hm|page', 11, (g) => { tBox(g, -5.5, -7, 11, 14, 1, '#fff1ea'); for (const y of [-3, 0, 3]) stroke(g, [[-3, y], [3, y]], '#d0506a', 1.2); });
/** Over the dark layer. warnQuill: three lanes · warnCape: a circle closing in · warnPages: pages gather overhead. e.range = px (default 150). */
export function drawMortTell(ctx, e, env) {
  const s = stateOf(e, MORT_STATES), k = (e.r || 34) / 34, t = e.t || 0, q = clamp01(e.k ?? t * 2), a = e.facing || 0, R = (e.range || 150) * k, m = env.motion, top = e.y - 104 * k;
  const bang = () => put(ctx, glyph('!', SIGN.danger), e.x, top, 1.3 * k);
  if (s === 'warnQuill' || s === 'quill') {
    ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(a);
    for (const f of [-0.34, 0, 0.34]) {
      ctx.save(); ctx.rotate(f); ctx.lineCap = 'round';
      if (s === 'warnQuill') { ctx.strokeStyle = 'rgba(255,77,94,0.35)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(44 * k, 0); ctx.lineTo(R, 0); ctx.stroke(); ctx.strokeStyle = SIGN.danger; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(44 * k, 0); ctx.lineTo(44 * k + (R - 44 * k) * q, 0); ctx.stroke(); } else { const x = 50 * k + (R - 40 * k) * (m ? q : 0.6); ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(x - 24, 0); ctx.lineTo(x, 0); ctx.stroke(); ctx.strokeStyle = SIGN.danger; ctx.lineWidth = 4.5; ctx.stroke(); }
      ctx.restore();
    }
    ctx.restore(); if (s === 'warnQuill') bang();
  } else if (s === 'warnCape' || s === 'cape') {
    ctx.strokeStyle = SIGN.danger; const wave = s === 'cape' ? mix(40 * k, R, m ? q : 0.7) : R;
    ctx.lineWidth = s === 'cape' ? 7 : 3; ctx.globalAlpha = s === 'cape' ? 1 - q * 0.6 : 0.95; ctx.beginPath(); ctx.arc(e.x, e.y, wave, 0, TAU); ctx.stroke();
    if (s === 'warnCape') { ctx.globalAlpha = 0.16; ctx.fillStyle = SIGN.danger; ctx.beginPath(); ctx.arc(e.x, e.y, R * q, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1; if (s === 'warnCape') bang();
  } else if (s === 'warnPages' || s === 'pages') {
    for (let i = 0; i < 6; i++) { const b = (i / 6) * TAU + (m ? t * 2.2 : 0.3), r = s === 'warnPages' ? mix(90, 46, m ? q : 0.6) * k : mix(46 * k, R, m ? q : 0.5); ctx.save(); ctx.translate(e.x + Math.cos(b) * r, e.y - 22 * k + Math.sin(b) * r * (s === 'pages' ? 1 : 0.8)); ctx.rotate(b); put(ctx, page(), 0, 0, 1.2 * k); ctx.restore(); }
    if (s === 'warnPages') bang();
  } else if (s === 'untouched') { put(ctx, star(), e.x + Math.cos(a) * 40 * k, e.y - 30 * k, 1.5 * k * (m ? 1 + Math.exp(-t * 8) : 1)); } else if (s === 'scared') jolt(ctx, e.x, top + 2 * k, 0, 1.3 * k);
}

// ======================================================================
// Cover, spine and the five chapter pictures (each a cached picture; per frame one drawImage)
// ======================================================================
const STILL = { time: 0, motion: false };
const VIOLET = '#54408a', GAS = '#e9f7a8';
const quietIn = (g, x, y, r, state, look, facing = 0) => { const e = { x, y, r, state, facing, t: 1, k: 0.5 }; drawQuietOne(g, e, { ...STILL, look }); return e; };
function glow(g, x, y, r, col, a = 1) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; }
function title(g, str, x, y, px, col, max) { g.font = `900 ${px}px Georgia, "Times New Roman", serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = px * 0.18; g.strokeStyle = '#150c28'; g.strokeText(str, x, y, max); g.fillStyle = col; g.fillText(str, x, y, max); }

export function drawCover(ctx, x, y, w, h) {
  ctx.drawImage(picture('hc|cover', 240, 336, (g) => {
    g.fillStyle = VIOLET; g.fillRect(0, 0, 240, 336); g.fillStyle = '#3b2c68'; g.fillRect(0, 0, 18, 336); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(18, 0, 2, 336);
    g.strokeStyle = GAS; g.lineWidth = 2; g.strokeRect(30, 12, 198, 312); g.lineWidth = 1; g.strokeRect(35, 17, 188, 302);
    g.save(); g.beginPath(); g.moveTo(62, 282); g.lineTo(62, 160); g.arc(129, 160, 67, Math.PI, 0); g.lineTo(196, 282); g.closePath(); g.fillStyle = '#150c28'; g.fill(); g.clip();
    const q = g.createLinearGradient(0, 95, 0, 285); q.addColorStop(0, '#dff09a'); q.addColorStop(1, '#6b8a5e'); g.fillStyle = q; g.beginPath(); g.moveTo(78, 285); g.lineTo(78, 164); g.arc(129, 164, 51, Math.PI, 0); g.lineTo(180, 285); g.fill();   // a lit doorway
    quietIn(g, 129, 252, 25, 'wander', { x: 129, y: 400 }); g.restore();
    for (let i = 0; i < 4; i++) { g.save(); g.translate(129 + (i % 2 ? 8 : -8), 286 + i * 9); g.rotate(Math.PI / 2); g.globalAlpha = 1 - i * 0.12; put(g, print(), 0, 0, 1.1); g.restore(); } g.globalAlpha = 1;
    title(g, 'THE', 129, 38, 17, GAS); title(g, 'HORROR', 129, 66, 38, '#fff4e6', 176);
  }), x, y, w, h);
}
export function drawSpine(ctx, x, y, w, h) {
  ctx.drawImage(picture('hc|spine', 78, 216, (g) => {
    g.fillStyle = VIOLET; g.fillRect(0, 0, 78, 216); g.fillStyle = light(VIOLET, 0.16); g.fillRect(5, 0, 12, 216); g.fillStyle = dark(VIOLET, 0.36); g.fillRect(60, 0, 18, 216);
    for (const y0 of [10, 146, 200]) { g.fillStyle = INK; g.fillRect(0, y0 - 1.5, 78, 9); g.fillStyle = '#b9c27a'; g.fillRect(0, y0, 78, 3); g.fillRect(0, y0 + 4.5, 78, 1.5); }
    g.save(); g.translate(39, 81); g.rotate(-Math.PI / 2); title(g, 'HORROR', 4, 1, 31, '#fff4e6', 122); g.restore();
    // the emblem: two eyes and a hush where the mouth should be
    fillEll(g, 39, 176, 22, 19, INK); fillEll(g, 39, 176, 19.5, 16.5, COL.quiet.skin); for (const ex of [31, 47]) { eyeWhite(g, ex, 173, 5.6); fillEll(g, ex, 174, 2.8, 3.2, INK); } fillEll(g, 39, 185, 6, 2.2, '#fff6f0');
    g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(0, 0, 78, 216);
  }), x, y, w, h);
}

/** A small courier seen from the front, for the pictures only (teal cap: the player's own colours). */
function tinyCourier(g, x, y, s, dir = 1) {
  g.save(); g.translate(x, y); g.scale(s * dir, s);
  shadow(g, 0, 13, 10, 3); for (const q of [-4, 4]) tEll(g, q, 11, 3.6, 2.6, '#7a4a22'); tEll(g, -8, 2, 5, 6, '#8a5a2b'); toon(g, (q) => q.roundRect(-7, -6, 14, 17, 5), '#2bb3a3', { cx: 0, cy: 2, rx: 7, ry: 9 });
  tEll(g, 0, -13, 8.6, 8.4, '#f1c27d'); for (const q of [-2, 4.4]) { eyeWhite(g, q, -12, 2.5); fillEll(g, q + 0.8, -11.6, 1.3, 1.5, INK); } fillEll(g, 1.6, -6.8, 1.6, 1.2, INK);
  toon(g, (q) => { q.moveTo(-9, -15); q.quadraticCurveTo(-8, -25, 1, -24); q.quadraticCurveTo(9, -23, 9, -15); q.closePath(); }, '#46d1be', { cx: 0, cy: -19, rx: 9, ry: 5 }); tEll(g, 7, -15, 6, 2, '#0d3d37'); g.restore();
}
function caseOf(g, x, y, w, h, rows, seed = 3) {   // a bookcase, front on
  const T = HORROR_THEME; g.fillStyle = INK; g.fillRect(x - 2, y - 2, w + 4, h + 4); g.fillStyle = T.shelf.body; g.fillRect(x, y, w, h); g.fillStyle = T.shelf.top; g.fillRect(x, y, w, 3);
  const rh = (h - 4) / rows; let n = seed;
  for (let r = 0; r < rows; r++) { const y0 = y + 4 + r * rh; g.fillStyle = T.shelf.inside; g.fillRect(x + 4, y0, w - 8, rh - 4); for (let bx = x + 5; bx < x + w - 9;) { n = (n * 73 + 41) % 997; const bw = 3 + (n % 4), bh = (rh - 6) * (0.68 + (n % 7) * 0.05); if (n % 9) { g.fillStyle = T.books[n % T.books.length]; g.fillRect(bx, y0 + rh - 4 - bh, bw, bh); g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(bx, y0 + rh - 1 - bh, bw, 1.2); } bx += bw + 0.8; } }
}
function lampOn(g, x, y, lit) {
  stroke(g, [[x, 0], [x, y - 8]], INK, 2.4); if (lit) { g.fillStyle = 'rgba(225,242,150,0.2)'; g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x + 9, y); g.lineTo(x + 46, 150); g.lineTo(x - 46, 150); g.fill(); glow(g, x, y, 44, 'rgba(225,242,150,0.6)'); }
  tPoly(g, [[x - 4, y - 9], [x + 4, y - 9], [x + 12, y], [x - 12, y]], HORROR_THEME.lamp.brass, undefined, 3); fillEll(g, x, y + 1, 7, 2.4, lit ? '#f8ffdc' : '#1d1830');
}
/** A one-colour shape of whatever `draw` paints: shadows on a wall. */
function cutout(w, h, col, draw) { const c = document.createElement('canvas'); c.width = w * SS; c.height = h * SS; const g = c.getContext('2d'); g.scale(SS, SS); draw(g); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, w, h); return c; }
const floorOf = (g, y, a = '#2c2350', b = '#1a1434') => { const q = g.createLinearGradient(0, y, 0, 150); q.addColorStop(0, b); q.addColorStop(1, a); g.fillStyle = q; g.fillRect(0, y, 240, 150 - y); };
const eyesIn = (g, x, y, s) => { for (const q of [-1, 1]) { fillEll(g, x + q * 5.4 * s, y, 4.2 * s, 4.8 * s, SIGN.eye); fillEll(g, x + q * 5.4 * s + 1.2 * s, y + 0.6 * s, 2 * s, 2.3 * s, INK); } };
const SCENES = [
  (g) => {   // Lights Low: the lamps go out one by one, and something stands where it is already dark
    g.fillStyle = '#17112c'; g.fillRect(0, 0, 240, 150); caseOf(g, 6, 34, 62, 76, 3, 5); caseOf(g, 74, 34, 62, 76, 3, 19); caseOf(g, 142, 34, 92, 76, 3, 33); floorOf(g, 110);
    quietIn(g, 62, 118, 16, 'wander'); const q = g.createLinearGradient(60, 0, 168, 0); q.addColorStop(0, 'rgba(8,5,20,0.72)'); q.addColorStop(1, 'rgba(8,5,20,0)'); g.fillStyle = q; g.fillRect(0, 0, 240, 150);
    lampOn(g, 38, 22, false); lampOn(g, 116, 22, false); lampOn(g, 190, 22, true); drawQuietTell(g, { x: 62, y: 118, r: 16, state: 'wander', facing: 0 }, STILL);
    g.save(); g.translate(116, 23); g.scale(0.62, 0.62); drawLampFlicker(g, { x: 0, y: 0, k: 1 }, STILL); g.restore(); tinyCourier(g, 192, 118, 1.15, -1);
  },
  (g) => {   // The Children's Corner: toys on the rug, a long shadow on the wall
    g.fillStyle = '#6a5a9c'; g.fillRect(0, 0, 240, 150); glow(g, 160, 60, 130, 'rgba(233,247,168,0.55)');
    for (const [x, y, r] of [[24, 22, 2], [66, 12, 1.6], [212, 26, 2], [184, 10, 1.5], [44, 46, 1.4], [226, 58, 1.6]]) fillEll(g, x, y, r, r, GAS);
    g.globalAlpha = 0.72; g.drawImage(cutout(240, 150, '#2a1f4c', (c) => quietIn(c, 166, 104, 15, 'reach')), 0, 0, 240, 150); g.globalAlpha = 1;
    caseOf(g, 0, 76, 58, 36, 2, 7); caseOf(g, 184, 76, 56, 36, 2, 23); floorOf(g, 110, '#4a3c78', '#372b5e');
    for (const [rx, c] of [[86, '#3f7f74'], [66, '#8d8a58'], [44, '#54408a'], [22, '#a8a288']]) fillEll(g, 122, 132, rx, rx * 0.19, c);
    for (const [x, y, c, t] of [[66, 118, '#46607f', 'A'], [82, 118, '#58795e', 'B'], [74, 103, '#8d8a58', 'C']]) { tBox(g, x - 7, y - 7, 14, 14, 2, c); g.fillStyle = '#fff4e6'; g.font = '900 9px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y + 0.5); }
    drawSqueaker(g, { x: 118, y: 121, r: 13, state: 'warn', facing: 0 }, STILL); drawSqueaker(g, { x: 196, y: 127, r: 10, state: 'wound', facing: Math.PI }, STILL);
  },
  (g) => {   // The Long Corridor: shelves to a far light, footprints both ways, a sleeve between the books
    g.fillStyle = '#120c22'; g.fillRect(0, 0, 240, 150); const vx = 128, vy = 62;
    g.fillStyle = '#241b42'; g.beginPath(); g.moveTo(vx - 16, vy + 26); g.lineTo(vx + 16, vy + 26); g.lineTo(212, 150); g.lineTo(28, 150); g.fill();
    glow(g, vx, vy, 64, 'rgba(233,247,168,0.85)'); g.fillStyle = '#dff09a'; g.fillRect(vx - 16, vy - 26, 32, 52);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {   // five cases a side, each closer and bigger
      const k0 = 1 / (5.6 - i), k1 = 1 / (4.7 - i), X = (k) => vx + s * (16 + 128 * (k - 0.17)), T = (k) => vy - 26 - 92 * (k - 0.17), B = (k) => vy + 26 + 105 * (k - 0.17), z0 = X(k0), z1 = X(k1);
      g.fillStyle = INK; g.beginPath(); g.moveTo(z0, T(k0)); g.lineTo(z1, T(k1)); g.lineTo(z1, B(k1)); g.lineTo(z0, B(k0)); g.fill();
      for (let r = 0; r < 4; r++) for (let b = 0; b < 7; b++) { const f = (q) => (b + q) / 7, L0 = mix(z0, z1, f(0.12)), L1 = mix(z0, z1, f(0.92)), y0 = (q, v) => mix(mix(T(k0), T(k1), q), mix(B(k0), B(k1), q), v), h = 0.05 + ((b * 5 + r * 3 + i) % 4) * 0.012; g.fillStyle = HORROR_THEME.books[(b * 3 + r * 5 + i * 7) % 12]; g.globalAlpha = 0.45 + i * 0.13; g.beginPath(); g.moveTo(L0, y0(f(0.12), r / 4 + h)); g.lineTo(L1, y0(f(0.92), r / 4 + h)); g.lineTo(L1, y0(f(0.92), r / 4 + 0.225)); g.lineTo(L0, y0(f(0.12), r / 4 + 0.225)); g.fill(); }
      g.globalAlpha = 1;
    }
    for (let i = 0; i < 6; i++) { const k = i / 5, y = mix(98, 143, k), s = mix(0.45, 1.25, k); g.save(); g.translate(vx + (i % 2 ? 1 : -1) * mix(3, 9, k) + k * 4, y); g.rotate(Math.PI / 2); put(g, print(), 0, 0, s); g.restore(); }
    quietIn(g, vx, 84, 8.5, 'wander', { x: vx, y: 300 });
    drawLongArm(g, { x: 214, y: 92, r: 13, state: 'grab', k: 0.5, facing: Math.PI, reach: 16 }, STILL);
  },
  (g) => {   // The Bait: a toy in the light, the hunter coming, you behind the shelf
    g.fillStyle = '#17112c'; g.fillRect(0, 0, 240, 150); caseOf(g, 4, 22, 104, 62, 2, 11); floorOf(g, 84, '#33285c', '#221a40'); lampOn(g, 126, 16, true); fillEll(g, 126, 124, 44, 11, 'rgba(233,247,168,0.42)');
    const q = quietIn(g, 54, 116, 17, 'rush', { x: 130, y: 120 }); drawQuietTell(g, q, { ...STILL, look: { x: 130, y: 120 } });
    drawSqueaker(g, { x: 124, y: 114, r: 12, state: 'squeal', facing: 0, t: 0 }, STILL); sides(g, 126, 114, 27, 1.05, 1.1);
    tinyCourier(g, 192, 112, 1.35, -1); caseOf(g, 200, 40, 60, 104, 4, 29);
  },
  (g) => {   // The Author: a stage, a cape, an ovation from the dark
    g.fillStyle = '#24183c'; g.fillRect(0, 0, 240, 150); glow(g, 120, 66, 96, 'rgba(233,247,168,0.6)'); g.fillStyle = 'rgba(233,247,168,0.16)'; g.beginPath(); g.moveTo(104, 0); g.lineTo(136, 0); g.lineTo(186, 122); g.lineTo(54, 122); g.fill();
    g.fillStyle = '#5a4a80'; g.fillRect(0, 116, 240, 34); g.fillStyle = '#3a2f5c'; for (let x = 0; x < 240; x += 26) g.fillRect(x, 116, 1.6, 16); g.fillStyle = INK; g.fillRect(0, 131, 240, 3); g.fillStyle = '#2b2150'; g.fillRect(0, 134, 240, 16);
    drawMort(g, { x: 120, y: 92, r: 31, state: 'cape', facing: 0, t: 1 }, STILL);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = 120 + s * (112 - i * 13); toon(g, (p) => { p.moveTo(x - 9, -6); p.lineTo(x + 9, -6); p.quadraticCurveTo(x + 6, 70, x + 9 + s * 3, 126); p.quadraticCurveTo(x, 131, x - 9 + s * 3, 126); p.quadraticCurveTo(x - 6, 70, x - 9, -6); p.closePath(); }, '#8f2440', { cx: x, cy: 60, rx: 10, ry: 68 }, undefined, 3); }
    for (let i = 0; i < 6; i++) toon(g, (p) => { p.moveTo(i * 40, -4); p.lineTo(i * 40 + 40, -4); p.quadraticCurveTo(i * 40 + 20, 34, i * 40, -4); p.closePath(); }, '#a82c4a', { cx: i * 40 + 20, cy: 4, rx: 20, ry: 14 }, undefined, 3);
    for (let i = 0; i < 7; i++) { const x = 30 + i * 30; glow(g, x, 132, 13, 'rgba(233,247,168,0.7)'); fillEll(g, x, 134, 5, 3.4, INK); fillEll(g, x, 133, 3.6, 2, '#f8ffdc'); }
    eyesIn(g, 30, 74, 1); for (const [x, y] of [[62, 108], [178, 104], [168, 112]]) { g.save(); g.translate(x, y); g.rotate(x); put(g, page(), 0, 0, 0.9); g.restore(); }
  },
];
export function drawChapter(ctx, i, x, y, w, h) { const n = Math.max(0, Math.min(4, i | 0)); ctx.drawImage(picture(`hc|ch${n}`, 240, 150, SCENES[n]), x, y, w, h); }
