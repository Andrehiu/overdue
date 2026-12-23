// The common monsters in their book's clothes (books 2 to 7). The monsters themselves are in src/enemy-art.js; this file only adds pieces to them.
//
// CONTRACT. Each piece is painted INTO the cached body sprite, so the hit flash, the elite's gold, the warning red and the moonlit edge all follow the new
// outline by themselves and a dressed monster costs the same drawImage calls as a plain one. Nothing here runs per frame, reads the game or uses chance.
//   DRESS[book][type] = { box, top, blind?, back?, under?, front?, ear?, tail? }
//     box    [x0, y0, x1, y1] px at normal size (elites x1.25): what is painted, body and pieces; checked pixel by pixel by scripts/art/monster-dress-preview.mjs · top = how far the outline reaches up (the elite's crown sits on it)
//     back   behind the body · under = on the body, below the eyes · front = over everything · ear = instead of a bunny ear · blind = the eye (0 | 1) a button covers
//     hooks get K, the drawing kit of enemy-art.js: bunny and notice in mock units, golem and coin in px, patron and worm in body radii, facing +x, lit from K.L
// RULES. The body keeps its colour (that is what says "danger"). No gold on a piece: gold is the elite's. No teal or blue: that is the player's. Hats in The Western are
// straw, never black: black is the hat of a monster in the Deputy's small duel.
import { INK, dark, light } from '../toon.js';
import { bookOf, isLost } from '../books.js';

export const TYPES = ['bunny', 'notice', 'patron', 'worm', 'golem', 'coin'];
/** Colours of the pieces (tested: none is the elite's gold or the player's teal). */
export const PIECE = {
  weed: '#8c9a4a', shell: '#e9dcc4', rubber: '#5a3a2c', tank: '#e2cfae', copper: '#cf8a5a', mask: '#f0854a', glass: '#ffe3ee',
  button: '#efe3cc', thread: '#3a1420', sheet: '#ffe6e0', bone: '#eee3cf', bolt: '#a9a2ab',
  straw: '#f8e4c0', band: '#8a2c44', scarf: '#d8384c', tin: '#dfe0e6', hide: '#8a5436',
  leaf: '#7fae4e', moss: '#6f9a48', petal: '#fff1e6', heart: '#f0a04a', stem: '#5d7c3a',
  brass: '#cd8a5c', iron: '#8d8590',
  paper: '#f4efe2', pencil: '#8b8a96', wood: '#e8b074', rubberPink: '#ff9aa8',
};
const P = PIECE, TAU = Math.PI * 2;

// ---------------------------------------------------------------- shapes, as points in the kit's own units
const turn = (pts, a, x = 0, y = 0) => { const c = Math.cos(a), s = Math.sin(a); return pts.map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]); };
const steps = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
/** A leaf from (0, 0) along +x. */
const leafPts = (len, w) => [...steps(8, (t) => [t * len, -w * Math.sin(Math.PI * t ** 0.8)]), ...steps(8, (t) => [(1 - t) * len, w * Math.sin(Math.PI * (1 - t) ** 0.8)])];
/** The right half of an ellipse round the middle, its cut edge a little slanted. */
const halfPts = (rx, ry) => steps(12, (t) => { const a = (t - 0.5) * Math.PI; return [Math.max(Math.cos(a) * rx, 0) + (t === 0 ? rx * 0.14 : t === 1 ? -rx * 0.14 : 0), Math.sin(a) * ry]; });
const starPts = (r, q, n = 5) => Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * TAU - Math.PI / 2, d = i % 2 ? q : r; return [Math.cos(a) * d, Math.sin(a) * d]; });
const gearPts = (r, d, n) => Array.from({ length: n * 4 }, (_, i) => { const a = ((i - 0.5) / (n * 4)) * TAU, q = i % 4 < 2 ? r + d : r; return [Math.cos(a) * q, Math.sin(a) * q]; });

function leaf(K, x, y, len, w, a, c = P.leaf, lw = 3) {
  K.poly(turn(leafPts(len, w), a, x, y), c, lw);
  K.line(turn([[len * 0.12, 0], [len * 0.8, 0]], a, x, y), dark(c, 0.45), 1.1 / K.m);
}
function flower(K, x, y, r, n = 6, lw = 2.6) {
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.3; K.ell(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.42, r * 0.42, P.petal, 0, lw); }
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.3; K.flat(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.4, r * 0.4, P.petal); }
  K.flat(x, y, r * 0.4, r * 0.4, P.heart);
}
/** A barnacle: a pale cone with a dark mouth. */
function barnacle(K, x, y, r) { K.ell(x, y, r, r * 0.9, P.shell, 0, 3); K.flat(x, y - r * 0.12, r * 0.45, r * 0.38, P.rubber); }
/** A hat from the side: brim at (x, y), `w` half as wide as the brim. */
function hat(K, x, y, w, a = 0) {
  const crown = [[-0.56, 0], [-0.52, -0.62], [-0.3, -0.92], [0, -0.74], [0.3, -0.92], [0.52, -0.62], [0.56, 0]], brim = [...steps(8, (t) => [t * 2 - 1, 0.13 - 0.32 * (t * 2 - 1) ** 2]), ...steps(8, (t) => [1 - t * 2, 0.32 - 0.36 * (1 - t * 2) ** 2])];
  const at = (pts) => turn(pts.map(([u, v]) => [u * w, v * w]), a, x, y);
  K.poly(at(crown), P.straw, 3.2); K.poly(at([[-0.55, -0.02], [-0.54, -0.28], [0.54, -0.28], [0.55, -0.02]]), P.band, 0.01); K.poly(at(brim), P.straw, 3.2);
}
/** The same hat from above, for the monsters seen from above (they face +x): brim curled at the sides, dented crown. */
function hatTop(K, x, rx, ry) {
  K.ell(x, 0, rx, ry, P.straw, 0, 3.4);
  for (const s of [-1, 1]) K.flat(x, s * ry * 0.82, rx * 0.72, ry * 0.12, light(P.straw, 0.45));
  K.ell(x, 0, rx * 0.66, ry * 0.52, P.band, 0, 2.4); K.ell(x, 0, rx * 0.58, ry * 0.44, P.straw, 0, 0.01);
  K.line([[x - rx * 0.36, 0], [x + rx * 0.36, 0]], dark(P.straw, 0.4), 1.6 / K.m);
}
/** A wind-up key: its stem starts at (x, y) and points along `a`. */
function key(K, x, y, s, a) {   // a long stem and two open loops: the floor shows through them, so it never reads as a ring
  const g = K.g, m = K.m, loops = [-1, 1].map((q) => turn([[1.02 * s, q * 0.44 * s]], a, x, y)[0]);
  for (const [c, w] of [[INK, 6], [P.brass, 2.9]]) for (const [u, v] of loops) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(u * m, v * m, 0.36 * s * m, 0.38 * s * m, a, 0, TAU); g.stroke(); }
  K.poly(turn([[0, -0.13 * s], [1.16 * s, -0.13 * s], [1.16 * s, 0.13 * s], [0, 0.13 * s]], a, x, y), P.brass, 3);
}
function button(K, x, y, r) { K.ell(x, y, r, r, P.button, 0, 3); K.flat(x, y, r * 0.78, r * 0.78, dark(P.button, 0.12)); for (const s of [-1, 1]) K.line([[x - r * 0.42, y - s * r * 0.42], [x + r * 0.42, y + s * r * 0.42]], P.thread, 1.4 / K.m); }
/** Stitches along a line of points: the seam and a cross bar at every step. */
function stitch(K, pts, len, w = 1.5) {
  K.line(pts, P.thread, w / K.m);
  for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], d = Math.hypot(x1 - x0, y1 - y0) || 1, x = (x0 + x1) / 2, y = (y0 + y1) / 2, nx = (-(y1 - y0) / d) * len, ny = ((x1 - x0) / d) * len; K.line([[x - nx, y - ny], [x + nx, y + ny]], P.thread, w / K.m); }
}
/** Pencil lines on a part nobody coloured in, and the builder's lines that run on past the outline (with a dark line under them, so they read on any floor). */
function hatch(K, x, y, w, h, n = 4) { for (let i = 0; i < n; i++) { const u = x + (w * (i + 0.5)) / n; K.line([[u - w * 0.12, y + h], [u + w * 0.12, y]], P.pencil, 1.1 / K.m); } }
function guide(K, ...lines) { for (const [c, w] of [[INK, 5.4], [P.paper, 2.6]]) for (const l of lines) K.line(l, c, w / K.m); }
function pencil(K, x, y, len, w, a) {
  const at = (pts) => turn(pts, a, x, y), h = w / 2;
  K.poly(at([[0, -h], [len, -h], [len, h], [0, h]]), P.scarf, 3); K.poly(at([[-w * 0.9, -h], [0, -h], [0, h], [-w * 0.9, h]]), P.rubberPink, 3);
  K.poly(at([[len, -h], [len + w * 1.3, 0], [len, h]]), P.wood, 3); K.line(at([[len + w * 0.9, 0], [len + w * 1.25, 0]]), INK, 2.2 / K.m);
}
const rivet = (K, x, y, r) => { K.flat(x, y, r, r, INK); K.flat(x, y, r * 0.62, r * 0.62, light(P.brass, 0.6)); };

// ---------------------------------------------------------------- the wardrobe
export const DRESS = {
  sunken: {   // divers and barnacles
    bunny: {
      box: [-12.5, -20, 14, 10], top: 18,
      ear(K, s) { const w = (t) => 3.3 * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.78)) + 0.3, x = (t) => Math.sin(t * 7 + (s > 0 ? 0.5 : 0)) * 2.4 * t; K.poly([...steps(12, (t) => [x(t) - w(t), 1 - t * 20]), ...steps(12, (t) => [x(1 - t) + w(1 - t), 1 - (1 - t) * 20])], P.weed, 3.4); K.line(steps(8, (t) => [x(t * 0.85), 1 - t * 17]), light(P.weed, 0.35), 1.3); },
      front(K) { K.line([[-11, -6.4], [11, -6.4]], INK, 4); K.line([[-11, -6.4], [11, -6.4]], P.mask, 2); for (const s of [-1, 1]) { K.ell(s * 4.5, -8.4, 4.3, 3.9, P.mask, 0, 3); K.flat(s * 4.5, -8.4, 2.9, 2.6, P.glass); } },   // goggles pushed up, so the face stays pink
    },
    notice: {
      box: [-16, -16.5, 16.5, 17], top: 14,
      under(K) { K.ell(0, -3, 9, 9, P.mask, 0, 3.4); K.flat(0, -3, 6.9, 7.2, P.glass); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.5; K.flat(Math.cos(a) * 8, -3 + Math.sin(a) * 8, 0.8, 0.8, INK); } },
      front(K) { barnacle(K, -12, -14, 4.6); barnacle(K, -14, -6.5, 3.2); barnacle(K, 13, 13, 4.8); barnacle(K, 6.5, 16, 3.2); },
    },
    patron: {
      box: [-24, -20, 23, 24], top: 19,
      back(K) { for (const s of [-1, 1]) K.box(-1.24, s * 0.3 - 0.24, 0.78, 0.48, 0.2, P.tank); K.line([[-1.0, 0], [-0.7, 0]], P.rubber, 0.14); },
      front(K) { K.line([[0.02, -0.56], [0.3, -0.5]], P.rubber, 0.13); K.line([[0.02, 0.56], [0.3, 0.5]], P.rubber, 0.13); K.box(0.28, -0.52, 0.42, 1.04, 0.18, P.mask); for (const s of [-1, 1]) { K.flat(0.49, s * 0.235, 0.16, 0.2, '#fff'); K.flat(0.54, s * 0.235, 0.08, 0.09, K.elite ? '#ff3b4e' : INK); } },
    },
    worm: {
      box: [-14, -19, 14.5, 19], top: 13,
      back(K) { for (const s of [-1, 1]) K.poly([[-0.25, s * 0.7], [-0.85, s * 1.42], [-0.5, s * 1.28], [-0.3, s * 1.5], [0, s * 1.2], [0.3, s * 0.75]], P.weed, 3.2); },
      under(K) { K.box(-0.12, -0.92, 0.84, 1.84, 0.34, P.mask); K.flat(0.3, 0, 0.34, 0.8, P.glass); },
      tail(K) { K.poly([[0, -2.6], [5, -3], [12, -8], [10, 0], [12, 8], [5, 3], [0, 2.6]], P.weed, 2.8); },
    },
    golem: {
      box: [-29.5, -33, 29, 26], top: 31,
      front(K) {
        K.poly([[-14, -9.5], [-14.5, -17], [-11, -26], [-4.5, -30.5], [4.5, -30.5], [11, -26], [14.5, -17], [14, -9.5]], P.copper, 4); K.ell(0, -19.5, 6.6, 6, P.rubber, 0, 3); K.flat(-1.6, -21, 2.2, 1.6, P.glass);
        for (const x of [-11.4, 11.4]) K.flat(x, -12.6, 1.3, 1.3, INK); for (const x of [-9.4, 9.4]) K.flat(x, -23, 1.3, 1.3, INK);
        barnacle(K, -21, -7, 4.6); barnacle(K, -24, 0.5, 3.2); barnacle(K, 22, 10, 4.8); barnacle(K, 15, 20, 3.4);
      },
    },
    coin: { box: [-13, -13.5, 13, 9], top: 12, back(K) { K.poly([[-5, -4], [-3, -11], [0.5, -8.5], [3.5, -11.5], [5, -4]], P.weed, 2.8); for (const s of [-1, 1]) K.poly([[s * 5, -2], [s * 11, -4], [s * 9.5, 0.5], [s * 11, 4.5], [s * 5, 3]], P.weed, 2.8); } },
  },
  horror: {   // rag dolls, a ghost, a mummy
    bunny: {
      box: [-10.5, -19, 13, 10], top: 17, blind: 0,
      ear(K, s) { if (s > 0) { K.ell(0, -8, 3.4, 9, '#ffbdd5'); K.flat(0, -8, 1.6, 6, '#ff5c8a'); stitch(K, [[-3, -11], [0, -10], [3, -11]], 1.6, 1.3); } else { K.poly([[-3.6, 1], [-3.6, -6], [-1.8, -8.6], [-0.6, -6], [1, -9.4], [2.2, -6.4], [3.8, -7.6], [3.4, 1]], '#ffbdd5', 3.4); K.flat(0, -3, 1.5, 2.6, '#ff5c8a'); } },
      front(K) { button(K, -4.6, -1, 4.6); stitch(K, [[-2.6, 6.6], [0.6, 7.4], [3.8, 7], [6.8, 5.6]], 1.7, 1.2); },
    },
    notice: {   // a slip under a bed sheet: round on top, a hem in waves, the stamp still shows
      box: [-15, -19, 16, 18], top: 17,
      over(K) { K.poly([...steps(12, (t) => { const a = Math.PI * (1 + t); return [0.5 + Math.cos(a) * 14.5, -7 + Math.sin(a) * 13.5]; }), [15.5, 6], [16.5, 18], [12, 14], [7.5, 19], [3, 14.5], [-2, 19], [-7, 14.5], [-11, 18.5], [-15.5, 16.5], [-14.5, 6]], '#ffd3ce', 4.2); K.ell(0, -3, 7.4, 7.6, '#8a4a4a', 0, 0.01); },
      front(K) { stitch(K, [[-11, -12], [-8.5, -10], [-9.4, -7], [-11.6, -4.6]], 2); },
    },
    patron: {
      box: [-18.5, -25, 23, 25], top: 18, blind: 0,
      shoulders: [[-0.62, -0.2], [-0.92, -0.5], [-0.6, -0.62], [-0.78, -0.98], [-0.4, -0.9], [-0.3, -1.3], [-0.02, -0.98], [0.26, -1.16], [0.3, -0.7], [0.42, -0.4], [0.42, 0.4], [0.3, 0.7], [0.26, 1.16], [-0.02, 0.98], [-0.3, 1.3], [-0.4, 0.9], [-0.78, 0.98], [-0.6, 0.62], [-0.92, 0.5], [-0.62, 0.2]],
      front(K) { button(K, 0.48, -0.25, 0.25); stitch(K, [[-0.3, -0.12], [-0.12, 0.02], [0.06, -0.02], [0.22, 0.12]], 0.13); },
    },
    worm: {   // bolts through the neck
      box: [-14, -18, 14.5, 18], top: 12, blind: 0,
      back(K) { for (const s of [-1, 1]) { K.poly([[-0.42, s * 0.7], [-0.42, s * 1.18], [-0.08, s * 1.18], [-0.08, s * 0.7]], P.bolt, 3); K.poly([[-0.6, s * 1.14], [-0.6, s * 1.42], [0.1, s * 1.42], [0.1, s * 1.14]], P.bolt, 3); } },
      front(K) { button(K, 0.32, -0.42, 0.37); stitch(K, [[-0.55, -0.5], [-0.5, -0.17], [-0.56, 0.17], [-0.5, 0.5]], 0.17); },
      tail(K) { K.poly([[0, -3], [5, -2.4], [4, -6.4], [12, 0], [4, 6.4], [5, 2.4], [0, 3]], '#c0182b', 2.6); },
    },
    golem: {
      box: [-31, -28.5, 33, 26], top: 26,
      front(K) {
        for (const [x0, y0, x1, y1, w] of [[-12, -19, 12, -14.5, 4.4], [-11.5, -11.5, 12, -15, 3.6], [-15, 5.5, 15, 1.5, 4.4], [-15.5, 9, 15, 13.5, 4.4]]) K.poly([[x0, y0], [x1, y1], [x1, y1 + w], [x0, y0 + w]], P.bone, 2.6);
        K.poly([[11, -15], [20, -21], [27, -18], [30.5, -22], [28, -13.5], [20, -15.5], [12, -10.5]], P.bone, 3.2);   // the loose ends
        K.poly([[-14, 9.5], [-22, 16], [-29, 14], [-27.5, 20], [-20, 21.5], [-14, 14]], P.bone, 3.2);
      },
    },
    coin: { box: [-16, -10.5, 16, 9], top: 8, back(K) { for (const s of [-1, 1]) K.poly([[s * 4, -3], [s * 9, -8.5], [s * 14, -5.5], [s * 13, 2], [s * 10.5, -0.5], [s * 8.5, 3], [s * 5, 2]], '#8a4a5e', 2.8); } },
  },
  western: {   // straw hats, scarves, a sheriff
    bunny: {
      box: [-13, -19, 13, 11.5], top: 17,
      front(K) { K.poly([[-9, 6], [9, 6], [4, 11], [0, 15.5], [-4, 11]], P.scarf, 2.8); for (const [x, y] of [[-4, 8], [3.6, 8], [0, 11.2]]) K.flat(x, y, 1, 1, P.petal); hat(K, 0, -11.2, 13.6); },
    },
    notice: {
      box: [-16.5, -26, 15, 17], top: 24,
      front(K) { hat(K, 0.4, -15, 15.5); K.poly(turn(starPts(7.4, 3.6), -0.15, -10.5, 11.5), P.tin, 3.2); for (const [x, y] of turn(starPts(7.4, 3.6), -0.15, -10.5, 11.5).filter((_, i) => !(i % 2))) K.flat(x, y, 1.2, 1.2, P.tin); },
    },
    patron: { box: [-14, -20, 23, 24], top: 18, front(K) { hatTop(K, -0.22, 0.47, 0.84); } },
    worm: {
      box: [-14, -14, 14.5, 14], top: 13, front(K) { hatTop(K, -0.46, 0.56, 1.08); },
      tail(K) { K.poly([[0, -3.2], [8, -3.2], [8.4, -8], [12.6, -8], [12.6, 3.6], [0, 3.6]], P.hide, 2.8); K.poly([[2, -3.2], [3.6, -3.2], [3.6, 3.6], [2, 3.6]], P.straw, 0.01); },   // a boot
    },
    golem: { box: [-26.5, -40, 26.5, 26], top: 38, front(K) { K.poly([[-14, 0], [14, 0], [6, 7], [0, 13.5], [-6, 7]], P.scarf, 3.4); for (const [x, y] of [[-6.5, 2.8], [0, 2.8], [6.5, 2.8], [0, 7.8]]) K.flat(x, y, 1.3, 1.3, P.petal); hat(K, 0, -19, 20); } },
    coin: { box: [-11, -15, 11, 9], top: 13, front(K) { hat(K, 0, -4.4, 9); } },
  },
  conservatory: {   // gone to leaf
    bunny: {
      box: [-13, -20, 13, 10], top: 18,
      ear(K, s) { leaf(K, 0, 2, 21, 5.4, -Math.PI / 2, P.leaf, 3.6); },
      front(K) { flower(K, 9.6, -8.4, 6.6); },
    },
    notice: {
      box: [-16, -22.5, 20, 17], top: 20,
      back(K) { leaf(K, -5, -14, 13, 4.4, -2.15); leaf(K, -4, -14, 13, 4.4, -1.1); leaf(K, 12, 5, 11, 3.8, 0.3); },
      front(K) { K.line([[-13, 13], [-9.5, 6], [-11.6, -1], [-9, -8], [-10.5, -14]], INK, 4.4); K.line([[-13, 13], [-9.5, 6], [-11.6, -1], [-9, -8], [-10.5, -14]], P.leaf, 2.3); leaf(K, -10, 6, 8.5, 3, 2.7); flower(K, 11.5, 13.5, 5.6); },
    },
    patron: {
      box: [-22, -28, 23, 27], top: 20,
      back(K) { for (const [x, y, a] of [[-0.3, -0.8, -1.9], [-0.5, -0.35, -2.7], [-0.5, 0.35, 2.7], [-0.3, 0.8, 1.9], [0.05, -0.9, -1.05]]) leaf(K, x, y, 0.72, 0.24, a); },
      front(K) { flower(K, -0.26, 0, 0.42); },
    },
    worm: {
      box: [-14, -20, 14.5, 20], top: 14, back(K) { for (const s of [-1, 1]) leaf(K, -0.35, s * 0.55, 1.2, 0.36, s * 2.05); }, front(K) { flower(K, -0.42, 0, 0.5); },
      tail(K) { leaf(K, 0, 0, 14, 4.8, 0, P.leaf, 2.8); },
    },
    golem: {
      box: [-29, -34, 29, 28], top: 32,
      front(K) {
        for (const [x, y, r] of [[-9, -20, 4.6], [-3, -22.5, 5.2], [4, -22, 5], [9.5, -19.5, 4.2], [-22, -6.5, 4.6], [-16.5, -7.5, 4], [16.5, -7.5, 4.2], [22, -6, 4.6], [-12, 21.5, 4], [-5.5, 22.5, 3.6]]) K.ell(x, y, r, r * 0.85, P.moss, 0, 3.4);
        for (const [x, y, r] of [[-9, -20, 4.4], [-3, -22.5, 5], [4, -22, 4.8], [9.5, -19.5, 4], [-22, -6.5, 4.4], [-16.5, -7.5, 3.8], [16.5, -7.5, 4], [22, -6, 4.4], [-12, 21.5, 3.8], [-5.5, 22.5, 3.4]]) { K.flat(x, y, r, r * 0.83, P.moss); K.flat(x - r * 0.3, y - r * 0.32, r * 0.34, r * 0.24, light(P.moss, 0.4)); }
        leaf(K, 0, -25, 9.5, 3.4, -2.3); leaf(K, 0, -25, 9.5, 3.4, -0.85); flower(K, 21, -11, 5.4);
      },
    },
    coin: { box: [-9, -14, 9, 9], top: 12, back(K) { leaf(K, 0, -5, 9.5, 3.3, -2.3, P.leaf, 2.6); leaf(K, 0, -5, 9.5, 3.3, -0.85, P.leaf, 2.6); } },
  },
  clockwork: {   // wound up and riveted
    bunny: {
      box: [-13, -19.5, 21.5, 12], top: 18,
      back(K) { key(K, 11, 3, 13, 0); },
      ear(K, s) { K.poly([[-3.4, 1], [-3.8, -12], [0, -18.5], [3.8, -12], [3.4, 1]], P.brass, 3.6); K.poly([[-1.5, -1], [-1.7, -10.6], [0, -13.6], [1.7, -10.6], [1.5, -1]], '#ff5c8a', 0.01); },
    },
    notice: {
      box: [-14, -27.5, 14.5, 17], top: 23,
      back(K) { key(K, 0, -14, 11.5, -Math.PI / 2); },
      front(K) { for (const [x, y, a] of [[-12, -16, 0], [13, 16, Math.PI], [-12, 16, -Math.PI / 2]]) { K.poly(turn([[-2.4, -2.4], [8, -2.4], [-2.4, 8]], a, x, y), P.brass, 3); const [[u, v]] = turn([[0.6, 0.6]], a, x, y); rivet(K, u, v, 1.4); } },
    },
    patron: {
      box: [-31, -22, 23, 24], top: 18,
      back(K) { key(K, -0.5, 0, 0.8, Math.PI); },
      front(K) { K.line([[0.3, -0.52], [0.62, -0.42]], INK, 0.05); },
      pads(K) { for (const s of [-1, 1]) { K.ell(-0.1, s * 0.82, 0.42, 0.34, P.brass, 0, 3.4); rivet(K, -0.28, s * 0.86, 0.075); rivet(K, 0.08, s * 0.86, 0.075); } },
    },
    worm: {   // a cog for a collar
      box: [-20, -18, 15.5, 18], top: 14, back(K) { K.poly(turn(gearPts(1.12, 0.3, 9), 0, -0.22, 0), P.brass, 3.2); },
      tail(K) { key(K, 0, 0, 9.5, 0); },
    },
    golem: {
      box: [-28, -35, 42, 26], top: 33,
      back(K) { key(K, 22, 1, 12, 0); K.poly([[4, -20], [4, -29], [2.6, -29], [2.6, -32.5], [12.4, -32.5], [12.4, -29], [11, -29], [11, -20]], P.iron, 3.4); },
      front(K) { for (const [x, y, w, h] of [[-15.5, 12.5, 8, 10], [7.5, 12.5, 8, 10], [-11.5, -20.5, 6.6, 9.6]]) { K.box(x, y, w, h, 1.4, P.brass); rivet(K, x + w / 2, y + 2.6, 1.3); rivet(K, x + w / 2, y + h - 2.6, 1.3); } for (const s of [-1, 1]) { K.box(s * 19 - 6, -8.5, 12, 7, 2.6, P.brass); rivet(K, s * 19 - 3, -5, 1.3); rivet(K, s * 19 + 3, -5, 1.3); } },
    },
    coin: { box: [-12, -12, 12, 12], top: 10, back(K) { K.poly(gearPts(7.4, 2.4, 8), P.brass, 2.8); } },
  },
  unwritten: {   // half drawn: one half has no colour yet, and two of the builder's lines still show
    bunny: {
      box: [-14, -19, 14, 13], top: 17,
      back(K) { guide(K, [[-17, -11], [17, -11]], [[0, -25], [0, 16]]); },
      ear(K, s) { K.ell(0, -8, 3.4, 9, s > 0 ? P.paper : '#ffbdd5'); if (s > 0) hatch(K, -2.2, -13, 4.4, 9, 2); else K.flat(0, -8, 1.6, 6, '#ff5c8a'); },
      under(K) { K.poly(halfPts(11, 10), P.paper, 0.01); hatch(K, 4, 4, 6, 5, 2); },
    },
    notice: {
      box: [-18.5, -20, 18.5, 20], top: 18,
      back(K) { guide(K, [[-19, -16], [19, -16]], [[-12, -21], [-12, 21]]); },
      under(K) { K.poly([[2, -15.6], [7.6, -15.6], [12.6, -10.6], [12.6, 15.6], [-3, 15.6]], P.paper, 0.01); hatch(K, 4.5, -14, 7, 10, 2); },
    },
    patron: {
      box: [-14, -21, 23, 24], top: 20,
      pads(K) { K.poly(halfPts(1, 0.52).map(([x, y]) => [-0.12 + y, -x]), P.paper, 0.01); hatch(K, -0.5, -0.86, 0.6, 0.4, 3); },
      front(K) { K.poly(halfPts(0.45, 0.32).map(([x, y]) => [-0.035 + y, -x]), P.paper, 0.01); pencil(K, -0.27, -0.9, 1.35, 0.24, Math.PI / 2); },   // it holds the bun together
    },
    worm: {
      box: [-19, -20, 17.5, 20], top: 13, back(K) { guide(K, [[-1.4, -0.95], [1.3, -0.95]], [[-0.3, -1.5], [-0.3, 1.5]]); },
      under(K) { K.poly(halfPts(0.95, 1).map(([x, y]) => [y, -x]), P.paper, 0.01); hatch(K, -0.75, -0.66, 0.7, 0.5, 2); },
      tail(K) { K.poly([[0, -4.4], [6.5, -4.4], [6.5, 4.4], [0, 4.4]], P.heart, 2.8); K.poly([[6.5, -4.4], [15, 0], [6.5, 4.4]], P.wood, 2.8); K.line([[12.6, 0], [14.6, 0]], INK, 2.4); },
    },
    golem: {
      box: [-26.5, -33, 26.5, 31], top: 30, arm: 1,
      back(K) { guide(K, [[-17, -21.5], [17, -21.5]], [[-12, -30], [-12, 28]]); },
      front(K) { for (const [x, y, x1, y1] of [[0, -20, 9, -11], [1, 2, 11, 11], [5, 13, 13, 22]]) { K.poly([[x, y], [x1, y], [x1, y1], [x - 2, y1]], P.paper, 0.01); hatch(K, x, y + 1.5, x1 - x, y1 - y - 3, 2); } },
    },
    coin: { box: [-15, -15, 15, 15], top: 12, back(K) { guide(K, [[-11.5, 0], [11.5, 0]], [[0, -11.5], [0, 11.5]]); }, front(K) { K.poly(halfPts(6.6, 6.6), P.paper, 0.01); hatch(K, 1.2, -4, 4.6, 8, 2); } },
  },
};

/** Which clothes a run wears: a main chapter of books 2 to 7. The Night Shift, lost chapters and endless keep the plain monsters (null). */
export const dressOf = (story, wing) => { const id = story && !isLost(wing) ? bookOf(wing)?.id : null; return DRESS[id] ? id : null; };
