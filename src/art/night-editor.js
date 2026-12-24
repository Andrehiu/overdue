// The Night Editor (art for v2.0.0): the boss of The Night Shift, a huge owl editor who sleeps at the desk. Drawing only, no game rules.
//
// CONTRACT (every function draws at the CURRENT ctx origin in world px; the game translates to the boss centre first, as render.js does today)
//   drawNightEditor(ctx, e, env)   the boss, about 104 x 100 px (today's tome: 94 x 92); warnings reach further: storm 185 wide, stamp 150 tall. Hitbox stays the game's (r 40). Draws no shadow and no name plate.
//     e.pose   one of POSES (below)                e.phase  1 | 2 | 3 (angrier each time; asleep and hit use it too)
//     e.t      seconds since this pose began       e.k      0..1 progress of a warn / attack / stir / settle pose (optional: from e.t and POSE_S)
//     e.look   angle to the player, radians        e.aim    angle of the attack (pen, storm), radians; its sign of cos picks the pen side
//     e.flash  true = the white hit flash          env.motion  false = reduced motion: every pose holds its clearest frame
//   drawEditorDesk(ctx, wear)      the desk, 128 x 58 px, origin at its centre. wear 0 whole | 1 cracked | 2 split. Poses in DESK_POSES draw the desk
//                                  themselves (owl slumped over it, boss centre 26 px above the desk centre), so skip this call during those.
//   drawEditorTell(ctx, kind, o, env)   floor warning, origin = boss centre, AFTER renderLights(). All of it from src/fit/bosses.js; o.hero = the player from the boss centre, kept clear
//     'pen'   { aim, from, len, w, k }   lane that will be struck out      'storm' { fans [[lo, hi]..] (radians), nFans, half, from, r, k }   where pages will fly, open at the gaps
//     'stamp' { x, y, r, k }             circle the stamp lands in (x, y relative to the boss)
//   drawEditorHit(ctx, kind, o, env)    what the attack leaves behind, k 0..1 fades it: 'pen' { aim, len, w, k } · 'stamp' { x, y, r, k }
//   warmNightEditor()              builds every sprite now (call it on the loading or door screen; else each is built on first use)
//   editorStats()                  { sprites, bytes } built so far.  EDITOR_BURST: death-burst colours.  POSE_S: suggested seconds per pose.
//   The game supplies: when it sleeps and wakes, movement, damage, hazards, sound, the soft floor shadow and the boss bar.
//
// COST: every part is one cached toon sprite (count: editorStats, asserted in test/night-editor.test.js). A frame is at most MAX_DRAWS drawImage calls,
// no path building, no filters or shadowBlur. The floor tells are 2-6 plain path fills while a warning shows.

import { TAU, INK, spr, white, put, tEll, tBox, tPoly, toon, fillEll, stroke, eyeWhite, pupilSprite, pupilAt, light, dark } from '../toon.js';

export const POSES = ['asleep', 'stirring', 'awake', 'warnPen', 'attackPen', 'warnStorm', 'attackStorm', 'warnStamp', 'attackStamp', 'hit', 'settling', 'defeated'];
export const DESK_POSES = ['asleep', 'stirring', 'settling', 'defeated'];
export const PHASES = [1, 2, 3];
/** Suggested lengths in seconds (0 = holds until the game changes it). Used for e.k when the game does not send one. */
export const POSE_S = { asleep: 0, stirring: 1.2, awake: 0, warnPen: 0.8, attackPen: 0.35, warnStorm: 0.9, attackStorm: 0.6, warnStamp: 1, attackStamp: 0.4, hit: 0.18, settling: 1.2, defeated: 0 };
export const MAX_DRAWS = 18;

/** Body colours. All enemy hues (palette.js isEnemyHue) except the gold trim, like the golem. */
export const COL = {
  feather: ['#a8713f', '#9a5a2e', '#8a4522'],   // body per phase: tawny, chestnut, burnt umber
  wing: ['#6f4728', '#63381d', '#552814'],
  face: '#ffe3bd', belly: '#f0cf9e', beak: '#f0a040', coat: '#41332c', cap: '#c9a06c', capBand: '#fff1dc',
  visor: '#6f8a3e', pen: '#ff3b4e', penTip: '#7a0f1c', stamp: '#c93a46', pad: '#ff4d5e', blush: '#e0a070',
};
export const TRIM = { gold: '#ffd54a', iris: '#ffb52e', page: '#fff1e2' };
export const EDITOR_BURST = [COL.feather[0], COL.wing[0], COL.face];

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, k) => a + (b - a) * k;
const easeOut = (k) => 1 - (1 - k) * (1 - k);
const back = (k) => { const c = 1.9, q = k - 1; return 1 + (c + 1) * q * q * q + c * q * q; };   // a small overshoot

// ================================================================ sprites
let ledger = new Map();   // key -> canvas, for editorStats
const S = (name, half, draw) => { const key = `ned|${name}`; const c = spr(key, half, draw); if (!ledger.has(key)) ledger.set(key, c); return c; };

/** Ragged feather tips along an arc: more and longer when angrier. */
function ruff(g, cx, cy, rx, ry, a0, a1, n, len, col) {
  for (let i = 0; i < n; i++) {
    const a = lerp(a0, a1, n === 1 ? 0.5 : i / (n - 1)), c = Math.cos(a), s = Math.sin(a), px = cx + c * rx, py = cy + s * ry, w = 5.5;
    tPoly(g, [[px - s * w, py + c * w], [px + c * len, py + s * len], [px + s * w, py - c * w]], col, undefined, 3.6);
  }
}

const body = (p) => S(`body${p}`, 46, (g) => {
  const f = COL.feather[p - 1];
  if (p > 1) ruff(g, 0, 6, 25, 25, 0.25, Math.PI - 0.25, p === 2 ? 7 : 9, p === 2 ? 9 : 13, COL.wing[p - 1]);
  tEll(g, 0, 4, 29, 29, f);
  tEll(g, 0, 9, 19, 21, COL.belly, undefined, 0, 2.6);
  g.strokeStyle = dark(COL.belly, 0.3); g.lineWidth = 2;   // chest feathers: three rows of scallops
  for (let r = 0; r < 3; r++) for (let i = -1; i <= 1; i++) { const x = i * 9 + (r % 2 ? 4.5 : 0), y = 6 + r * 6.5; if (Math.abs(x) < 14) { g.beginPath(); g.arc(x, y, 3.6, 0.3, Math.PI - 0.3); g.stroke(); } }
  for (const s of [-1, 1]) tPoly(g, [[s * 27, -14], [s * 11, -16], [s * 16, 32], [s * 25, 22], [s * 30, 6]], COL.coat, undefined, 3);   // the open waistcoat
  for (const y of [6, 16]) fillEll(g, 21, y, 1.9, 1.9, TRIM.gold);
  if (p < 3) {   // bow tie: neat, then crooked, then gone
    g.save(); g.translate(0, -9); if (p === 2) g.rotate(0.5);
    for (const s of [-1, 1]) tPoly(g, [[0, 0], [s * 11, -6], [s * 11, 6]], COL.visor, undefined, 2.6);
    tEll(g, 0, 0, 3, 3, COL.visor, undefined, 0, 2.4); g.restore();
  } else for (const [x, y, r] of [[-6, 2, 3.4], [5, 14, 2.6], [-9, 20, 2], [9, 0, 1.8]]) fillEll(g, x, y, r, r * 1.1, COL.penTip);   // ink splashes
});

const EYE = 13, EYE_X = 14.5, EYE_Y = 0;
const head = (p) => S(`head${p}`, 50, (g) => {
  const f = COL.feather[p - 1], w = COL.wing[p - 1], up = [0, 3, 9][p - 1];
  for (const s of [-1, 1]) {   // ear tufts: droop, stand, spike
    tPoly(g, [[s * 12, -17], [s * (32 + up * 0.5), -27 - up], [s * 32, -5]], w);
    tPoly(g, [[s * 19, -16], [s * (28 + up * 0.4), -22 - up * 0.8], [s * 28, -9]], f, undefined, 0.1);
  }
  if (p === 3) ruff(g, 0, 0, 31, 21, -0.5, 0.6, 3, 12, w), ruff(g, 0, 0, 31, 21, Math.PI - 0.6, Math.PI + 0.5, 3, 12, w);
  tEll(g, 0, 0, 34, 24, f);
  for (const s of [-1, 1]) tEll(g, s * EYE_X, 1, 17.5, 18.5, COL.face, undefined, s * 0.15, 2.4);   // the two face discs
  for (const s of [-1, 1]) eyeWhite(g, s * EYE_X, EYE_Y, EYE);
  tPoly(g, [[-6, 4], [6, 4], [0, 17]], COL.beak, undefined, 3.4);
  tPoly(g, [[0, -12], [-7, -24], [0, -20], [7, -24]], w, undefined, 2.6);   // brow crest
});
/** Eyelids: one eye each, drawn over the white. slant > 0 = the inner end is lower (angry; mirrored for the right eye). */
const lid = (kind, p) => S(`lid-${kind}${p}`, 20, (g) => {
  const c = light(COL.feather[p - 1], 0.18), rx = EYE + 1.4, ry = EYE * 1.15 + 1.4;
  if (kind === 'shut') {   // closed: a full lid and one thick lash line, the clearest sleep sign at phone size
    fillEll(g, 0, 0, rx, ry, INK); fillEll(g, 0, 0, rx - 1.6, ry - 1.6, c);
    g.strokeStyle = INK; g.lineWidth = 3.6; g.beginPath(); g.arc(0, -2, 9.5, 0.35, Math.PI - 0.35); g.stroke();
    for (const x of [-8, 0, 8]) stroke(g, [[x, x ? 4 : 7], [x * 1.25, x ? 8.5 : 12]], INK, 2.4);
  } else if (kind === 'wince') {   // hit: > <
    fillEll(g, 0, 0, rx, ry, INK); fillEll(g, 0, 0, rx - 1.6, ry - 1.6, c); stroke(g, [[-8, -7], [6, 0], [-8, 7]], INK, 4);
  } else if (kind === 'cross') {
    fillEll(g, 0, 0, rx, ry, INK); fillEll(g, 0, 0, rx - 1.6, ry - 1.6, '#fff'); stroke(g, [[-6, -7], [6, 7]], INK, 4); stroke(g, [[6, -7], [-6, 7]], INK, 4);
  } else {   // half (sleepy, level) or angry (slanted; steeper from phase 2)
    const y0 = kind === 'half' ? 1 : [-7, -8, -9][p - 1], y1 = kind === 'half' ? 1 : [-1, 2, 5][p - 1];
    g.save(); g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); g.clip();
    g.fillStyle = c; g.beginPath(); g.moveTo(-20, -20); g.lineTo(20, -20); g.lineTo(20, y1); g.lineTo(-20, y0); g.fill();
    stroke(g, [[-20, y0], [20, y1]], INK, kind === 'half' ? 3 : 4.4); g.restore();
    g.strokeStyle = INK; g.lineWidth = 1.6; g.beginPath(); g.ellipse(0, 0, rx - 0.4, ry - 0.4, 0, Math.PI, TAU); g.stroke();
  }
});
const irisCol = (p) => [TRIM.iris, '#ff7a1f', '#ff1f3d'][p - 1];
const PUP = [11, 13, 9];   // pupils: calm, wide, pinpoint with fury
const iris = (p) => S(`iris${p}`, 11, (g) => { fillEll(g, 0, 0, 9, 9.6, INK); fillEll(g, 0, 0, 7.8, 8.4, irisCol(p)); });
/** Folded wing (pivot at the shoulder, hangs down). Drawn for the left side; the right one is mirrored. */
const wingFold = (p) => S(`wf${p}`, 38, (g) => {
  const w = COL.wing[p - 1];
  for (let i = 0; i < 3; i++) tEll(g, -1 + i * 4.5, 25 - i * 3, 5, 9, w, undefined, 0.15, 3);
  tEll(g, 0, 11, 10.5, 18, w, undefined, 0.12);
});
/** Open wing (pivot at the shoulder, reaches out to -x): four long finger feathers. */
const wingOpen = (p) => S(`wo${p}`, 58, (g) => {
  const w = COL.wing[p - 1], f = COL.feather[p - 1];
  for (let i = 3; i >= 0; i--) { const a = Math.PI - 0.62 + i * 0.36, len = [31, 36, 35, 29][i]; g.save(); g.rotate(a); tEll(g, len * 0.72, 0, len * 0.55, 6.6, i % 2 ? w : light(w, 0.14), [Math.cos(-2.4 - a), Math.sin(-2.4 - a)], 0, 3.6); g.restore(); }
  tEll(g, -9, 0, 16, 11, f, undefined, 0.1);
});
const feet = () => S('feet', 26, (g) => { for (const s of [-1, 1]) for (const i of [-1, 0, 1]) tEll(g, s * 12 + i * 4.6, 0, 3, 5, COL.beak, undefined, -i * 0.3, 3); });
const visor = () => S('visor', 36, (g) => {   // the editor's eyeshade
  toon(g, (q) => { q.moveTo(-31, 3); q.quadraticCurveTo(0, -21, 31, 3); q.quadraticCurveTo(0, -7, -31, 3); q.closePath(); }, COL.visor, { cx: 0, cy: -4, rx: 31, ry: 9 });
  stroke(g, [[-29, 2], [-10, -8.5], [10, -8.5], [29, 2]], TRIM.gold, 2);
});
const cap = () => S('cap', 44, (g) => {   // the nightcap flops to the right, so "asleep" also changes the outline
  toon(g, (q) => { q.moveTo(-23, 2); q.quadraticCurveTo(-18, -30, 8, -27); q.quadraticCurveTo(33, -24, 36, 0); q.quadraticCurveTo(24, -12, 21, 2); q.closePath(); }, COL.cap, { cx: 4, cy: -12, rx: 28, ry: 16 });
  stroke(g, [[-12, -19], [-3, -1]], COL.capBand, 4); stroke(g, [[5, -25], [12, -3]], COL.capBand, 4);
  tBox(g, -26, -2, 50, 9, 4.5, COL.capBand); tEll(g, 36, 3, 6.5, 6.5, COL.capBand);
});
const pen = () => S('pen', 48, (g) => {   // a red pencil as long as the boss, tip at +x
  tBox(g, -38, -6, 58, 12, 2, COL.pen); g.fillStyle = light(COL.pen, 0.45); g.fillRect(-36, -3.4, 54, 2.4);
  tPoly(g, [[20, -6], [38, 0], [20, 6]], COL.face, undefined, 3.4); tPoly(g, [[31, -2.6], [38, 0], [31, 2.6]], COL.penTip, undefined, 1.6);
  tBox(g, -44, -6.5, 8, 13, 3, COL.capBand); g.fillStyle = TRIM.gold; g.fillRect(-37, -6, 4, 12);
});
const stamp = () => S('stamp', 34, (g) => {   // a giant REJECTED stamp, face down
  tBox(g, -6, -26, 12, 26, 5, COL.stamp); tEll(g, 0, -26, 10, 7, COL.stamp);
  tBox(g, -27, -4, 54, 14, 4, COL.coat); tBox(g, -25, 9, 50, 7, 2, COL.pad);
  g.fillStyle = TRIM.gold; g.fillRect(-24, 0, 48, 2.4);
});
const pageS = () => S('page', 13, (g) => { tPoly(g, [[-7, -9], [7, -9], [7, 9], [-7, 9]], TRIM.page, undefined, 3.4); for (const y of [-4, 0]) stroke(g, [[-4, y], [4, y]], COL.pen, 1.8); stroke(g, [[-5, 6], [5, 3]], COL.pen, 2.2); });
const zed = () => S('zed', 11, (g) => { const z = [[-5, -6], [5, -6], [-5, 6], [5, 6]]; stroke(g, z, INK, 7.5); stroke(g, z, '#fff1e2', 3.4); });
const bang = () => S('bang', 15, (g) => { for (const [c, w] of [[INK, 9], ['#fff', 4.6]]) { stroke(g, [[0, -10], [0, 1]], c, w); stroke(g, [[0, 9], [0, 9.1]], c, w); } });
const star = () => S('star', 9, (g) => tPoly(g, Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 3 : 7, a = -Math.PI / 2 + i * TAU / 10; return [Math.cos(a) * r, Math.sin(a) * r]; }), TRIM.gold, undefined, 3));
const zig = () => S('zig', 14, (g) => { for (const [c, w] of [[INK, 6.5], [COL.pen, 3.2]]) stroke(g, [[-9, 4], [-3, -4], [2, 3], [9, -6]], c, w); });   // an anger mark

const desk = (wear) => S(`desk${wear}`, 68, (g) => {
  const top = '#b5623a', leg = '#8a452c';
  for (const s of [-1, 1]) { tBox(g, s * 45 - 15, 2, 30, 26, 3, leg); for (const y of [8, 18]) { stroke(g, [[s * 45 - 10, y + 5], [s * 45 + 10, y + 5]], dark(leg, 0.4), 1.6); fillEll(g, s * 45, y + 1, 2.2, 1.6, TRIM.gold); } }
  if (wear < 2) tBox(g, -64, -12, 128, 17, 4, top);
  else { tPoly(g, [[-64, -14], [2, -7], [-5, 1], [3, 10], [-64, 4]], top); tPoly(g, [[64, -14], [8, -6], [1, 2], [9, 11], [64, 4]], top); }
  if (wear === 1) { stroke(g, [[14, -11], [8, -5], [15, -1], [10, 4]], INK, 2.6); stroke(g, [[15, -1], [23, 1]], INK, 2); }
  // on the desk: a page stack (left), a mug and a gold desk lamp (right; brass, no light of its own: room lighting is the game's)
  for (let i = 0; i < 3; i++) { g.save(); g.translate(-46 + (i % 2) * 2, -14 - i * 4); g.rotate((i - 1) * 0.06); tBox(g, -12, -3, 24, 5, 1, TRIM.page); g.restore(); }
  if (wear < 2) { tBox(g, 32, -25, 11, 13, 3, COL.cap); stroke(g, [[44, -22], [48, -19], [44, -15]], INK, 2.4); }
  stroke(g, [[56, -12], [59, -30]], INK, 6); stroke(g, [[56, -12], [59, -30]], TRIM.gold, 2.8);
  tPoly(g, [[46, -27], [52, -38], [64, -36], [66, -25]], '#e8a33a');
});

const LIDS = ['shut', 'half', 'angry', 'wince'];
/** Build every sprite now. */
export function warmNightEditor() {
  for (const p of PHASES) { body(p); head(p); iris(p); wingFold(p); wingOpen(p); pupilSprite(PUP[p - 1]); for (const k of LIDS) lid(k, p); }
  lid('cross', 3); feet(); visor(); cap(); pen(); stamp(); pageS(); zed(); bang(); star(); zig(); for (const w of [0, 1, 2]) desk(w);
  return editorStats();
}
export function editorStats() {
  let bytes = 0; for (const c of ledger.values()) bytes += c.width * c.height * 4;
  return { sprites: ledger.size, bytes };
}

// ================================================================ the puppet
const at = (ctx, c, x, y, rot = 0, sx = 1, sy = 1, flash = false) => { ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); if (sx !== 1 || sy !== 1) ctx.scale(sx, sy); put(ctx, flash ? white(c) : c); ctx.restore(); };

/** Head with its eyes, hat and lids. eyes = [left, right], each 'open' | 'angry' | 'half' | 'shut' | 'wince' | 'cross'. */
function drawHead(ctx, p, x, y, rot, eyes, hat, look, flash, hatDy = 0) {
  ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot);
  put(ctx, flash ? white(head(p)) : head(p));
  if (!flash) {
    const lx = Math.cos(look - rot), ly = Math.sin(look - rot), pr = PUP[p - 1];
    eyes.forEach((k, i) => {
      const s = i ? 1 : -1;
      if (k === 'open' || k === 'angry' || k === 'half') { at(ctx, iris(p), s * EYE_X + lx * 4, EYE_Y + ly * 4 + (k === 'half' ? 3 : 0)); pupilAt(ctx, pupilSprite(pr), s * EYE_X + lx * 1.5, EYE_Y + ly * 1.5 + (k === 'half' ? 3 : 0), lx, ly, 8); }
      if (k !== 'open') at(ctx, lid(k, k === 'cross' ? 3 : p), s * EYE_X, EYE_Y, 0, -s, 1);
    });
  }
  if (hat === 'visor') at(ctx, visor(), p === 2 ? 3 : 0, -13 + hatDy, p === 2 ? 0.16 : 0, 1, 1, flash);
  if (hat === 'cap') at(ctx, cap(), 1, -19 + hatDy, 0, 1, 1, flash);
  ctx.restore();
}

/** Progress of the pose, 0..1. With motion off a warning shows its full wind-up and an attack its full swing at once. */
export function poseK(e, motion = true) {
  if (!motion) return e.pose === 'stirring' || e.pose === 'settling' ? 0.6 : 1;
  if (e.k != null) return clamp01(e.k);
  const d = POSE_S[e.pose] || 0;
  return d ? clamp01((e.t || 0) / d) : 1;
}

/** The last tenth of a warning, 0..1: the pencil and the stamp come down in it, so they arrive on the hit. */
const LEAD = 0.9, shoot = (k) => clamp01((k - LEAD) / (1 - LEAD));
export function drawNightEditor(ctx, e, env = {}) {
  const motion = env.motion !== false, p = Math.max(1, Math.min(3, Math.round(e.phase || 1))), t = motion ? e.t || 0 : 0, k = poseK(e, motion), pose = e.pose;
  const look = e.look ?? Math.PI / 2, f = !!e.flash, side = Math.cos(e.aim ?? 0) < 0 ? -1 : 1;
  const sw = (hz, a) => (motion ? Math.sin(t * hz) * a : 0);
  const wing = (s, shape, x, y, rot = 0, sy = 1, sx = 1) => at(ctx, shape === 'open' ? wingOpen(p) : wingFold(p), s * x, y, s * rot, -s * sx, sy, f);   // sprites are drawn for the left; -s mirrors the right one
  const awakeEyes = p === 1 ? ['half', 'open'] : ['angry', 'angry'];
  const hat = p === 3 ? null : 'visor';

  if (DESK_POSES.includes(pose)) return atDesk(ctx, e, { p, t, k, f, sw, wing, look, motion });
  const shake = motion && pose.startsWith('warn') ? Math.sin(t * 46) * k * (0.6 + p * 0.5) : 0;
  ctx.save(); ctx.translate(shake, 0);

  if (pose === 'awake') {
    const b = sw(3 + p * 1.4, 1), open = p === 3;   // phase 3 cannot keep the wings folded
    at(ctx, feet(), 0, 38, 0, 1, 1, f);
    if (open) { wing(-1, 'open', 25, 2, 0.5 + b * 0.09); wing(1, 'open', 25, 2, 0.5 + b * 0.09); }
    at(ctx, body(p), 0, 8, 0, 1 + b * 0.012, 1 - b * 0.018, f);
    if (!open) { wing(-1, 'fold', 28, -2, 0.1 + b * 0.05); wing(1, 'fold', 28, -2, 0.1 + b * 0.05); }
    drawHead(ctx, p, 0, -20 + b * 1.3, sw(1.6, 0.05), awakeEyes, hat, look, f);
    if (p === 3) at(ctx, zig(), 33, -52 + b * 2, 0, 1 + b * 0.1, 1 + b * 0.1);
  } else if (pose === 'warnPen' || pose === 'attackPen') {
    // DIAGONAL silhouette: the red pencil is drawn right back over one shoulder, then swept across to the aim side
    const hit = pose === 'attackPen' || (motion && k > LEAD), q = pose === 'attackPen' ? 1 : hit ? easeOut(shoot(k)) : back(k / LEAD), lean = hit ? lerp(-0.2, 0.26, q) : -0.2 * q;
    const a = hit ? lerp(-2.45, 0.5, q) : lerp(-0.4, -2.45, q), hx = hit ? lerp(-40, 34, q) : lerp(10, -40, q), hy = hit ? lerp(-40, 10, q) : lerp(4, -36, q);
    ctx.scale(side, 1);
    at(ctx, feet(), 0, 38, 0, 1, 1, f);
    if (hit) { ctx.strokeStyle = `rgba(255,59,78,${pose === 'attackPen' && motion ? 0.55 * (1 - k) : 0.55})`; ctx.lineWidth = 13; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 0, 58, -2.3, lerp(-2.3, 0.35, q)); ctx.stroke(); }
    ctx.rotate(lean);
    if (!hit) at(ctx, pen(), hx, hy, a, 1.2, 1.2, f);
    wing(-1, 'open', 25, 0, hit ? 0.1 : lerp(0.6, -0.85, q));
    at(ctx, body(p), 0, 8, 0, 1, 1, f);
    drawHead(ctx, p, hit ? 4 : -2, -20, 0, ['angry', 'angry'], hat, side < 0 ? Math.PI - look : look, f);
    if (hit) at(ctx, pen(), hx + 18, hy, a, 1.2, 1.2, f);
    if (hit) wing(1, 'open', 24, 0, lerp(-1.2, 0.35, q)); else wing(1, 'fold', 28, -2, 0.15);
  } else if (pose === 'warnStorm' || pose === 'attackStorm') {
    // WIDE, LOW silhouette: crouched with both wings straight out and an arc of loose pages floating clear of the body, then the wings clap forward and the pages go
    const hit = pose === 'attackStorm', q = hit ? easeOut(k) : back(k), rot = hit ? lerp(-0.05, 0.75, q) : lerp(0.7, -0.05, q), low = hit ? 6 * (1 - q) : 6 * q;
    at(ctx, feet(), 0, 38, 0, 1, 1, f);
    const reach = hit ? lerp(1.3, 1, q) : lerp(1, 1.3, q); wing(-1, 'open', 24, 2 + low, rot, 0.95, reach); wing(1, 'open', 24, 2 + low, rot, 0.95, reach);
    at(ctx, body(p), 0, 8 + low * 0.7, 0, 1 + low * 0.012, 1 - low * 0.02, f);
    drawHead(ctx, p, 0, -19 + low * 1.4, 0, ['angry', 'angry'], hat, look, f);
    const n = 4 + p;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n, a0 = Math.PI * (1.12 + u * 0.76), wob = motion ? Math.sin(t * 9 + i * 2) * 3 : 0;
      if (!hit) at(ctx, pageS(), Math.cos(a0) * 78 * q, 8 + Math.sin(a0) * 74 * q + wob, (u - 0.5) * 1.6 + wob * 0.05, q, q);   // once thrown they are the game's own pages, with the gaps between them
    }
  } else if (pose === 'warnStamp' || pose === 'attackStamp') {
    // TALL, NARROW silhouette: up on tiptoe, both wings straight up against the stamp, then the whole owl squashes down on it
    const hit = pose === 'attackStamp' || (motion && k > LEAD), q = pose === 'attackStamp' ? 1 : hit ? easeOut(shoot(k)) : back(k / LEAD), h = hit ? lerp(1, 0, q) : q;
    at(ctx, feet(), 0, 38, 0, 1, 1, f);
    const by = 8 - 9 * h, sq = hit ? 1 - 0.16 * Math.sin(Math.min(1, q) * Math.PI * 0.5) : 1 + 0.06 * h;
    wing(-1, 'open', 27, lerp(8, -20, h), lerp(0.35, -1.62, h)); wing(1, 'open', 27, lerp(8, -20, h), lerp(0.35, -1.62, h));
    at(ctx, body(p), 0, by, 0, 2 - sq, sq, f);
    if (hit) { drawHead(ctx, p, 0, lerp(-30, -14, q), 0, ['angry', 'angry'], hat, Math.PI / 2, f); }
    else drawHead(ctx, p, 0, lerp(-20, -26, h), 0, ['angry', 'angry'], hat, look, f);
    at(ctx, stamp(), 0, hit ? lerp(-76, 40, q) : lerp(20, -76, h), 0, 1.15, 1.15, f);
    if (!hit) at(ctx, bang(), 44, -72 * h, 0.2);
  } else {   // hit
    const j = motion ? (1 - k) * 5 : 3;
    at(ctx, feet(), 0, 38, 0, 1, 1, f);
    wing(-1, 'open', 25, 0, 0.85); wing(1, 'open', 25, 0, 0.85);
    at(ctx, body(p), 0, 9, 0, 1.06, 0.94, f);
    drawHead(ctx, p, 0, -18 + j, 0.1, ['wince', 'wince'], hat, look, f, -j * 1.6);
    if (!f) { at(ctx, star(), -44, -42); at(ctx, star(), 46, -36, 0.4); }
  }
  ctx.restore();
}

/** The four poses that share the desk: slumped over it, waking, dropping back off, and beaten. Desk centre = boss centre + 26 px. */
function atDesk(ctx, e, { p, t, k, f, sw, wing, look, motion }) {
  const breath = sw(1.7, 1), wear = p - 1;
  // u: 0 = asleep on the desk, 1 = sitting up
  const u = e.pose === 'stirring' ? easeOut(k) : e.pose === 'settling' ? 1 - easeOut(k) : 0;
  const beaten = e.pose === 'defeated';
  at(ctx, body(p), 0, lerp(3, -2, u), 0, 1.02 + breath * 0.012, lerp(0.92, 1, u) + breath * 0.02, f);
  at(ctx, desk(beaten ? 2 : wear), 0, 26, 0, 1, 1, f);
  if (beaten) {   // face down in the edits: hat gone, eyes crossed, pencil snapped, pages everywhere
    for (const [x, y, r] of [[-50, 42, 0.5], [44, 46, -0.4], [-20, 50, 1.2]]) at(ctx, pageS(), x, y, r);
    wing(-1, 'open', 24, 16, 0.75); wing(1, 'open', 24, 16, 0.75);
    drawHead(ctx, p, 0, 4, 0.24, ['cross', 'cross'], null, look, f);
    for (let i = 0; i < 3; i++) { const a = (motion ? t * 2.4 : 0.5) + i * TAU / 3; at(ctx, star(), Math.cos(a) * 34, -34 + Math.sin(a) * 9); }
    return;
  }
  const eyes = u < 0.25 ? ['shut', 'shut'] : e.pose === 'settling' ? ['half', 'half'] : p === 1 ? ['shut', 'half'] : p === 2 ? ['half', 'open'] : ['angry', 'angry'];
  wing(-1, 'fold', 30, lerp(-2, -6, u), lerp(-0.95, -0.3, u)); wing(1, 'fold', 30, lerp(-2, -6, u), lerp(-0.95, -0.3, u));
  drawHead(ctx, p, lerp(-3, 0, u), lerp(1, -20, u) + breath * 1.4, lerp(-0.13, 0, u) + (e.pose === 'stirring' ? sw(24, 0.05 * u) : 0), eyes, 'cap', look, f, e.pose === 'stirring' ? -5 * u : 0);
  if (e.pose === 'stirring') { at(ctx, bang(), 46, -46 - 4 * u, 0.2, 0.6 + 0.6 * u, 0.6 + 0.6 * u); return; }
  for (let i = 0; i < 3; i++) {   // three rising Zs, smallest first
    const q = motion ? (t * 0.4 + i / 3) % 1 : (i + 0.5) / 3, s = 0.65 + q * 0.75;
    ctx.globalAlpha = motion ? Math.min(1, (1 - q) * 3) * (e.pose === 'settling' ? 1 - u : 1) : 1; at(ctx, zed(), 34 + q * 24, -26 - q * 38, 0.2 - q * 0.3, s, s); ctx.globalAlpha = 1;
  }
}

export function drawEditorDesk(ctx, wear = 0) { put(ctx, desk(Math.max(0, Math.min(2, wear | 0)))); }

// ================================================================ floor warnings and marks (world space, plain paths)
export const TELLS = ['pen', 'storm', 'stamp'];
/** Danger areas leave a clear round window over o.hero (the player, from the boss centre), so whoever stands in one is never tinted or lined over. */
const CLEAR = 27;
function spare(ctx, p, fn) { ctx.save(); if (p) { ctx.beginPath(); ctx.rect(p.x - 3000, p.y - 3000, 6000, 6000); ctx.moveTo(p.x + CLEAR, p.y); ctx.arc(p.x, p.y, CLEAR, 0, TAU); ctx.clip('evenodd'); } fn(); ctx.restore(); }
/** True to the px: faint, with a stronger part that grows to full as the blow comes. path(u) adds the shape at size u. */
function area(ctx, path, k) {
  ctx.fillStyle = 'rgba(255,77,94,0.17)'; ctx.beginPath(); path(1); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = '#ff4d5e'; ctx.lineWidth = 2.6; ctx.stroke();
  if (k > 0.02) { ctx.fillStyle = 'rgba(255,77,94,0.34)'; ctx.beginPath(); path(k); ctx.fill(); }
}
/** Round pages flying out between the angles lo and hi, their hit reach w to each side. */
function fanPath(ctx, lo, hi, r0, R, w) {
  const Q = Math.PI / 2, P = (a, r, q) => [Math.cos(a) * r - Math.sin(a) * q, Math.sin(a) * r + Math.cos(a) * q]; ctx.moveTo(...P(lo, r0, -w)); ctx.lineTo(...P(lo, R, -w)); ctx.arc(...P(lo, R, 0), w, lo - Q, lo);
  if (hi > lo) ctx.arc(0, 0, R + w, lo, hi); ctx.arc(...P(hi, R, 0), w, hi, hi + Q); ctx.lineTo(...P(hi, r0, w)); ctx.closePath();
}
export function drawEditorTell(ctx, kind, o, env = {}) {
  const k = env.motion === false ? Math.max(0.5, clamp01(o.k ?? 1)) : clamp01(o.k ?? 1);
  spare(ctx, o.hero, () => {
    if (kind === 'pen') { const w = o.w / 2, x = o.from || 0; ctx.rotate(o.aim); area(ctx, (u) => ctx.rect(x, -w, (o.len - x) * u, o.w), k); }
    else if (kind === 'storm') { const F = o.fans || [[o.aim - o.arc / 2, o.aim + o.arc / 2]], r0 = o.from ?? 36; for (let i = 0; i < (o.nFans ?? F.length); i++) area(ctx, (u) => fanPath(ctx, F[i][0], F[i][1], r0, lerp(r0, o.r, u), o.half ?? 14), k); }
    else { ctx.translate(o.x, o.y); ctx.fillStyle = 'rgba(40,6,12,0.35)'; ctx.beginPath(); ctx.arc(0, 0, o.r, 0, TAU); ctx.fill(); area(ctx, (u) => ctx.arc(0, 0, Math.max(1, o.r * u), 0, TAU), k); }   // with the stamp's falling shadow
  });
}
/** The "NO" ring a landed stamp leaves (cached). */
const mark = () => S('mark', 44, (g) => {
  g.rotate(-0.2); g.strokeStyle = COL.pen; g.lineWidth = 5; g.beginPath(); g.roundRect(-38, -17, 76, 34, 6); g.stroke();
  g.fillStyle = COL.pen; g.font = '900 25px ui-rounded, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CUT', 0, 1.5);
});
export function drawEditorHit(ctx, kind, o, env = {}) {
  const k = env.motion === false ? Math.min(0.5, clamp01(o.k ?? 0)) : clamp01(o.k ?? 0);
  ctx.save(); ctx.globalAlpha = 1 - k * k; ctx.lineCap = 'round';
  if (kind === 'pen') {   // a double strike-through, the editor's own mark
    ctx.rotate(o.aim); ctx.strokeStyle = COL.pen;
    for (const [y, w] of [[-o.w * 0.16, o.w * 0.24], [o.w * 0.2, o.w * 0.14]]) { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(30, y); ctx.lineTo(o.len * 0.5, y + 3); ctx.lineTo(o.len, y - 2); ctx.stroke(); }
  } else {
    ctx.translate(o.x, o.y); const s = o.r / 44; put(ctx, mark(), s);
    ctx.strokeStyle = COL.pen; ctx.lineWidth = 5 * (1 - k) + 1; ctx.beginPath(); ctx.arc(0, 0, o.r * (1 + 0.35 * k), 0, TAU); ctx.stroke();
  }
  ctx.restore();
}
