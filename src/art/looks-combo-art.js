// The ten Collected Works: what each combo's thrown book and hit look like, drawn from BOTH its perks. When and where to call them: looks-combo.js.
// Drawing only, like looks.js: no state, no Math.random. One parent gives the shape, the other the material, tail or tip, so either can be named with the colour gone.
//
// One entry per combo (key = the upgrade id; its two builds: COMBO_PARTS in looks-rules.js):
//  from    what each parent gives (for whoever changes the art)
//  book    { half, back, band, frames, spin, draw(g, level, f) }   as in looks-2-builds.js; `halves` = frames 3 and 4 are the two halves a split book flies on as
//  hits    { name: [half, draw(g, v), { n, band, dim }] }   n = variants, band = half height worth copying, dim = no glint. A glint (above the dark) is cut from the sprite's own outline
//  place(put, q)   where the hit's sprites go: put(name, variant, x, y, rot, sx, sy, alpha). q.full = the combo's own effect happened (a crit, a pop, a zap...)
//  life    how long a hit stays (s)
import { TAU, INK, GOLD, toon, tEll, tBox, tPoly, fillEll, stroke } from '../toon.js';
import { LOOK_COL as F, blobs, rnd, spikes } from './looks-base.js';
import { LOOKS2 } from './looks-2-builds.js';

const MID = [0, 0], PAGE = F.page;
const A = Object.fromEntries(Object.entries(LOOKS2).map(([b, l]) => [b, { ...l.art, c: l.col }]));
const RIB = A.bookmark.c, STONE = A.spinebreaker.c, TWIST = A.plottwist.c, VOL = A.trilogy.c, DISC = A.audiobook.c, POP = A.popup.c, CAT = A.librarycat.c, FIRE = A.lastchapter.c;
const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const line = (g, pts, c, w, ink = 4) => { stroke(g, pts, INK, w + ink); stroke(g, pts, c, w); };
/** Draw with the origin moved, turned and scaled. */
function on(g, x, y, rot, z, draw) { g.save(); g.translate(x, y); if (rot) g.rotate(rot); if (z !== 1) g.scale(z, z); draw(); g.restore(); }
const polar = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
const drop = (g, x, y, r) => tEll(g, x, y, r, r * 0.92, F.ink, MID, 0, 3);
/** Drops trailing behind a book from x0, getting smaller. */
const drips = (g, x0, n, f, r = 3.6) => { for (let i = n - 1; i >= 0; i--) drop(g, x0 - i * 6 - f * 1.4, (i + f) % 2 ? 2.8 : -2.8, r - i * 0.5); };
const ribbon = (g, x0, x1, f, w = 5, amp = 5) => {
  const p = A.bookmark.wave(x0, x1, amp, f * 2.1), [ex, ey] = p[14], [px, py] = p[12];
  A.bookmark.swallow(g, ex, ey, Math.atan2(py - ey, px - ex), 3.4); line(g, p, RIB.ribbon, w); stroke(g, p.map(([x, y]) => [x, y - 1]), RIB.pale, 1.1);
};
const nib = (g, x, w, l) => { tPoly(g, [[x, -w], [x + l, 0], [x, w]], GOLD, MID, 4); stroke(g, [[x + l * 0.15, 0], [x + l * 0.55, 0]], INK, 1.2); };
const brass = (g, x, y, w, h, z = 6) => { for (const u of [-1, 1]) for (const v of [-1, 1]) { const a = x + u * w / 2, b = y + v * h / 2; g.beginPath(); g.moveTo(a, b); g.lineTo(a - u * z, b); g.lineTo(a, b - v * z); g.closePath(); g.fillStyle = STONE.brass; g.fill(); stroke(g, [[a - u * z, b], [a, b - v * z]], INK, 1.3); } };
/** A zigzag from (x0, y0) to (x1, y1): n corners, `amp` to each side. */
function zig(x0, y0, x1, y1, n, amp) {
  const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 1, p = [[x0, y0]];
  for (let i = 1; i < n; i++) { const s = (i % 2 ? 1 : -1) * amp; p.push([x0 + (dx * i) / n - (dy / d) * s, y0 + (dy * i) / n + (dx / d) * s]); }
  p.push([x1, y1]); return p;
}
const bolt = (g, p, w = 4) => { g.lineJoin = 'miter'; stroke(g, p, INK, w + 4); stroke(g, p, F.zap, w); stroke(g, p, F.zapPale, w * 0.35); };
/** Half a theatre mask, from the nose line outward (side -1 = the white, smiling half; 1 = the black, frowning one). Faces +x: brow in front. */
function mask(g, s, z = 1) {
  g.save(); g.scale(z, z);
  const c = s < 0 ? TWIST.white : TWIST.black, d = s < 0 ? INK : TWIST.white;
  toon(g, (q) => { q.moveTo(12, 0); q.lineTo(12.5, s * 5); q.quadraticCurveTo(11, s * 11.5, 3, s * 11.5); q.quadraticCurveTo(-8, s * 10, -13, 0); q.closePath(); }, c, { cx: 0, cy: s * 5, rx: 12, ry: 6 }, MID, 4 / z);
  g.fillStyle = d; g.beginPath();   // an arched eye and half an open mouth: up at the corner for the smile, down for the frown
  if (s < 0) { g.moveTo(4, -2.4); g.quadraticCurveTo(10, -5.4, 4.4, -9); g.quadraticCurveTo(6.4, -5.4, 4, -2.4); g.moveTo(-3.4, 0); g.quadraticCurveTo(-3.2, -4, 0.4, -7.8); g.quadraticCurveTo(-8.6, -7, -8.6, 0); } else { g.moveTo(7, 2.2); g.lineTo(3.4, 9); g.quadraticCurveTo(1, 4.6, 4, 2); g.moveTo(-1.6, 0); g.quadraticCurveTo(-1.6, 5, -8, 7.4); g.quadraticCurveTo(-5.6, 4, -5.6, 0); }
  g.fill();
  g.restore();
}
const nonsmall = (q) => (q.full ? 1 : 0.72);

export const COMBOS = {};

// ================================================================ Choose Your Own Adventure: a paper bird towing the long ribbon
COMBOS.cyoa = {
  from: 'Dewey: the paper bird. Bookmark: the long ribbon tail, and a hit that is one ribbon swooping back round to its target.', life: 0.5,
  book: { half: 35, back: 14, band: 21, frames: 2, draw(g, level, f) { ribbon(g, -9, -17 - level * 8, f, 5.6, 5.6); on(g, 1, 0, 0, 0.88, () => A.dewey.bird(g, f, 1)); } },
  hits: { swoop: [56, (g) => {   // a ribbon that curls round and turns in on the enemy, a bird at its head
    const p = []; for (let i = 0; i <= 26; i++) { const u = i / 26; p.push(polar(0.3 + u * 4.9, 45 - u * 14)); }
    const [a, b] = p; A.bookmark.swallow(g, a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0]), 5); line(g, p, RIB.ribbon, 7); stroke(g, p.map(([x, y]) => [x * 0.97, y * 0.97]), RIB.pale, 1.4);
    const [x, y] = p[26]; on(g, x, y, 5.2 + 1.9, 1.02, () => A.dewey.bird(g, 0, 1));
  }] },
  place(put, q) { const z = q.size * q.grow * nonsmall(q); put('swoop', 0, q.x, q.y, q.angle + (q.motion ? (1 - q.k) * -2.2 : 0), z, z, q.fade); },
};

// ================================================================ Unreliable Narrator: a masked book, and two halves that disagree
COMBOS.unreliable = {
  from: 'Plot Twist: the half white, half black mask and the tear. Trilogy: the blue volumes under it, one on each half.', life: 0.42,
  book: { half: 30, back: 5, band: 20, frames: 5, halves: true, draw(g, level, f) {
    const l = 12 + level * 3, half = (s) => {
      for (let i = 0; i < level; i++) stroke(g, [[-17 - i * 4, s * (14 - i * 3)], [-21 - i * 5, s * (14 - i * 3)]], s < 0 ? TWIST.white : TWIST.grey, 2);
      A.trilogy.volume(g, -4, s * 10.4, s < 0 ? 1 : 3, l + 11, 8);
    };
    if (f > 2) { const s = f === 3 ? -1 : 1; on(g, 0, s * -6, 0, 1, () => { half(s); mask(g, s, 1.02); }); return; }   // after the split: each half flies on alone
    const gap = [0, 0.9, 0.4][f]; for (const s of [-1, 1]) on(g, 0, s * gap, 0, 1, () => half(s)); for (const s of [-1, 1]) on(g, 2, s * gap, 0, 1.06, () => mask(g, s));
  } },
  hits: { half: [48, (g, v) => {   // one half of the mask, with its volumes fanned out behind it
    const s = v ? 1 : -1; for (const [a, n] of [[0.42, 3], [0, 2], [-0.42, 1]]) on(g, -1 + a * 48, s * (33 - Math.abs(a) * 14), s * (Math.PI / 2 - a), 1.25, () => A.trilogy.volume(g, 0, 0, n, 21, 8.4));
    mask(g, s, 2.35);
  }, { n: 2 }] },
  place(put, q) {
    const gap = (q.motion ? Math.sin(Math.PI * Math.min(1, 0.25 + q.k * 0.7)) : 1) * (q.full ? 13 : 4) * q.size, c = Math.cos(q.angle), n = Math.sin(q.angle), z = q.size * 0.8 * nonsmall(q);
    for (const v of [0, 1]) { const s = v ? 1 : -1; put('half', v, q.x - n * gap * s, q.y + c * gap * s, q.angle + (q.motion ? s * gap * 0.022 : s * 0.12), z, z, q.fade); }
  },
};

// ================================================================ Collapsing Stacks: the brass-cornered block tied up in ribbon
COMBOS.collapsing = {
  from: 'Spine Breaker: the heavy steel block, the cracks and the falling books. Bookmark: the ribbon it is tied with, and its tail.', life: 0.5,
  book: { half: 41, back: 23, band: 16, frames: 3, draw(g, level, f) {
    ribbon(g, -10, -20 - level * 11, f, 5.6, 5.2);
    tBox(g, -13, -12, 27, 24, 2, STONE.cover, MID); rect(g, 10.8, -8, 2.4, 16, PAGE); brass(g, 0.5, 0, 27, 24, 7);
    stroke(g, [[-12, 0], [13, 0]], INK, 7.6); stroke(g, [[0, -11], [0, 11]], INK, 7.6); stroke(g, [[-12, 0], [13, 0]], RIB.ribbon, 5); stroke(g, [[0, -11], [0, 11]], RIB.ribbon, 5);   // tied both ways
    if (level > 1) for (const s of [-1, 1]) tEll(g, -1, s * 4.4, 5, 3.2, RIB.ribbon, MID, s * 0.5, 3); fillEll(g, 0, 0, 2.6, 2.6, RIB.deep);
  } },
  hits: {
    crack: [56, (g) => { g.lineJoin = 'miter'; for (const p of A.spinebreaker.CRACK) stroke(g, p, INK, 8); for (const p of A.spinebreaker.CRACK) stroke(g, p, STONE.crack, 3.4); }],
    fall: [56, (g) => { for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.5, [x, y] = polar(a, 34); on(g, x, y, a, 1, () => { ribbon(g, -5, -23, i, 4, 3); tBox(g, -8, -8, 16, 16, 1.6, i % 2 ? STONE.cover : STONE.stone, MID); brass(g, 0, 0, 16, 16, 4.5); stroke(g, [[-7, 0], [7, 0]], RIB.ribbon, 3.6); }); } }, { dim: true }],
  },
  place(put, q) { const u = q.motion ? 1 - (1 - Math.min(1, q.k * 1.9)) ** 2 : 1, z = q.size * nonsmall(q); put('crack', 0, q.x, q.y, q.angle, z, z, q.fade); put('fall', 0, q.x, q.y, q.angle + (q.motion ? u * 0.7 : 0), z * (0.4 + 0.6 * u), undefined, q.fade); },
};

// ================================================================ Annotated Edition: three volumes sharpened into darts; crits land as a footnote star
COMBOS.annotated = {
  from: 'Footnotes: the gold nibs, the feathers and the long blades. Trilogy: three blue numbered volumes, three blades.', life: 0.42,
  book: { half: 32, back: 7, band: 19, frames: 2, draw(g, level, f) {
    for (const [x, y, n] of [[-4, -11, 1], [-4, 11, 3], [3, 0, 2]]) {
      tPoly(g, [[x - 6, y - 2.6], [x - 14 - level * 3 - f * 2, y - 5], [x - 11 - level * 2, y], [x - 14 - level * 3 - f * 2, y + 5], [x - 6, y + 2.6]], F.quill, MID, 3.6);
      nib(g, x + 7, 4.6, 11 + level); A.trilogy.volume(g, x, y, n, 17, 8);
    }
  } },
  hits: {
    star: [52, (g) => { for (let i = 0; i < 3; i++) { g.save(); g.rotate((i / 3) * Math.PI + 0.26); tPoly(g, [[-48, 0], [0, -6.4], [48, 0], [0, 6.4]], F.quill, MID, 4.4); stroke(g, [[-35, 0], [35, 0]], F.steel, 2); g.restore(); } }],   // an asterisk of three blades
    vols: [48, (g) => { for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.26 + Math.PI / 2, [x, y] = polar(a, 25); on(g, x, y, a, 1.2, () => { nib(g, 8, 4.4, 9); A.trilogy.volume(g, 0, 0, i + 1, 18, 9); }); } }, { dim: true }],
  },
  place(put, q) { const u = q.motion ? 1 - (1 - Math.min(1, q.k * 2.2)) ** 2 : 1, z = q.size * 0.95; if (q.full) put('star', 0, q.x, q.y, q.angle + (q.motion ? 0.25 * u : 0), z * q.grow, undefined, q.fade); const w = z * (q.full ? 0.5 + 0.55 * u : 0.4 + 0.4 * u); put('vols', 0, q.x, q.y, q.angle, w, w, q.fade); },
};

// ================================================================ Crossfire: three brass-cornered volumes fanned out; a cracked X
COMBOS.crossfire = {
  from: 'Trilogy: three blue numbered volumes. Spine Breaker: brass corners, chunky blocks and the crack, here in an X.', life: 0.5,
  book: { half: 28, back: 3, band: 24, frames: 2, draw(g, level, f) {
    for (let i = 0; i < level + 1; i++) { const y = [-5, 5, -13, 13][i], x = -17 - (i % 2) * 3 - f * 2; rect(g, x - 2.8, y - 2.8, 5.6, 5.6, INK); rect(g, x - 1.6, y - 1.6, 3.2, 3.2, STONE.dust); }
    for (const [x, y, r, n] of [[-3, -14, -0.42, 1], [-3, 14, 0.42, 3], [3, 0, 0, 2]]) on(g, x, y, r, 1, () => { A.trilogy.volume(g, 0, 0, n, 25, 11); brass(g, 0, 0, 25, 11, 5); });
  } },
  hits: {
    ex: [58, (g) => { g.lineJoin = 'miter'; const arms = [0, 1, 2, 3].map((i) => { const a = Math.PI / 4 + (i * Math.PI) / 2; return zig(...polar(a, 4), ...polar(a, 50), 5, 4); }); for (const p of arms) stroke(g, p, INK, 11); for (const p of arms) stroke(g, p, STONE.crack, 6); for (const p of arms) stroke(g, p, STONE.deep, 1.6); }],
    vols: [58, (g) => { for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2, [x, y] = polar(a, 40); on(g, x, y, a, 1, () => { A.trilogy.volume(g, 0, 0, (i % 3) + 1, 23, 14); brass(g, 0, 0, 23, 14, 5); }); } }],
  },
  place(put, q) { const u = q.motion ? 1 - (1 - Math.min(1, q.k * 1.9)) ** 2 : 1, z = q.size * nonsmall(q); put('ex', 0, q.x, q.y, 0, z * q.grow, undefined, q.fade); put('vols', 0, q.x, q.y, 0, z * (0.4 + 0.6 * u), undefined, q.fade); },   // always an upright X
};

// ================================================================ Conductive Ink: a zigzag bolt dripping ink; zaps land as blots
COMBOS.conductive = {
  from: 'Static Cling: the zigzag bolt. Leaky Pen: the round ink it is dipped in, its drops, and the blot every zap leaves.', life: 0.34,
  book: { half: 36, back: 10, band: 17, frames: 3, draw(g, level, f) {
    const j = [0, 1.6, -1.4][f]; drips(g, -25, level, f, 4);
    tPoly(g, [[25, -1 + j * 0.4], [7, -11], [6, -4.8], [-9, -11 - j], [-8, -3.6], [-21, -1 + j], [-5, 11], [-4, 4.8], [9, 11 - j], [8, 3.6]], F.zap, MID);
    toon(g, blobs([[-18, 0, 5.4], [-13, -3.4, 4.6], [-12.4, 4, 4.8]]), F.ink, { cx: -14, cy: 0, rx: 7, ry: 7 }, MID, 3.6);   // the tail end dipped in ink
    fillEll(g, -8.4, -9.4, 2.6, 2, F.ink); drop(g, -3.4, 10.6 + j * 0.5, 3.4);
    rect(g, -3.6, -4.2, 9.6, 8.4, INK); rect(g, -2.4, -3, 7.2, 6, PAGE); rect(g, -2.4, -3, 2, 6, F.inkDeep); fillEll(g, 4, -2.4, 2.2, 1.9, F.ink);
    if (level > 1) stroke(g, [[13, -8 - j], [16, -11 + j], [19, -8]], F.zapPale, 1.6); if (level > 2) drop(g, 9, 12 + j * 0.5, 2.8);
  } },
  hits: { blot: [56, (g) => {   // bolts leaving a blot, each ending in a drop
    const n = 7, arms = Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + 0.2, r = 40 + rnd(i) * 6; return zig(...polar(a, 14), ...polar(a, r), 4, 4.4); });
    for (const p of arms) bolt(g, p, 4.6); for (const p of arms) { const [x, y] = p[4]; drop(g, x, y, 5); }
    const l = [[0, 0, 19]]; for (let i = 0; i < 9; i++) l.push([...polar((i / 9) * TAU + 0.5, 18 + rnd(i + 2) * 5), 5 + rnd(i) * 3]); toon(g, blobs(l), F.ink, { cx: 0, cy: 0, rx: 25, ry: 25 });
  }] },
  place(put, q) { const z = q.size * q.grow * (q.full ? 1.02 : 0.7); put('blot', 0, q.x, q.y, q.angle + (q.motion && q.k > 0.3 ? 0.3 : 0), z, z, q.fade); },
};

// ================================================================ Ink Bombs: an open pop-up book carrying a fat drop of ink; pops splash
COMBOS.inkbombs = {
  from: 'Pop-up Book: the open paper wings and the castle that springs up. Leaky Pen: the fat ink drop it carries, and the splash the castle stands in.', life: 0.62,
  book: { half: 31, back: 7, band: 22, frames: 2, draw(g, level, f) {
    drips(g, -17, level, f, 3.8); for (const s of [-1, 1]) A.popup.page(g, s, 19, 1 + f); for (const s of [-1, 1]) tPoly(g, [[-7, s * 7], [-7, s * 14.5], [4, s * 11]], POP.sky, MID, 3.4);
    toon(g, (q) => { q.moveTo(-15, 0); q.quadraticCurveTo(-6, -8.4, 4, -8.2); q.arc(4, 0, 8.2, -Math.PI / 2, Math.PI / 2); q.quadraticCurveTo(-6, 8.4, -15, 0); }, F.ink, { cx: 2, cy: 0, rx: 12, ry: 8.2 }, [-0.3, 0]); fillEll(g, 5, -3, 3, 1.8, F.inkPale, -0.4);
    if (level > 1) for (const s of [-1, 1]) fillEll(g, 1, s * 16, 2.4, 2, F.ink); if (level > 2) for (const s of [-1, 1]) drop(g, -10, s * 19, 2.8);
  } },
  hits: {
    splash: [56, (g) => { const l = [[0, 0, 26]]; for (let i = 0; i < 11; i++) l.push([...polar((i / 11) * TAU, 27 + rnd(i + 3) * 10), 6 + rnd(i) * 4.5]); toon(g, blobs(l), F.ink, { cx: 0, cy: 0, rx: 38, ry: 38 }); for (let i = 0; i < 6; i++) drop(g, ...polar(i * 1.05 + 0.3, 48), 4); }],
    castle: [56, (g) => {   // the pop-up castle, ink running down from its roofs
      const P = A.popup.FIG[0]; g.translate(0, 2); g.lineJoin = 'round'; for (const [c, w] of [[INK, 9], ['#ffffff', 5]]) { g.strokeStyle = c; g.lineWidth = w; for (const [p] of P) { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke(); } }
      for (const [p, c] of P) tPoly(g, p, c, undefined, 2.4); fillEll(g, 0, 16, 7, 10, POP.navy); rect(g, -7, 16, 14, 10, POP.navy);
      for (const [x, y, w] of [[0, -51, 11], [-27, -32, 10], [27, -32, 10]]) { toon(g, (q) => { q.moveTo(x, y - 1); q.lineTo(x + w, y + 19); q.lineTo(x + w * 0.5, y + 17); q.lineTo(x + w * 0.2, y + 29); q.lineTo(x - w * 0.3, y + 17); q.lineTo(x - w, y + 21); q.closePath(); }, F.ink, { cx: x, cy: y + 12, rx: w, ry: 12 }, MID, 2.4); fillEll(g, x + w * 0.2, y + 28, 2.4, 3, F.ink); }
    }],
  },
  place(put, q) {
    const k = q.k, z = q.size * nonsmall(q), up = !q.motion ? 1 : k < 0.2 ? (k / 0.2) * 1.18 : k < 0.32 ? 1.18 - ((k - 0.2) / 0.12) * 0.18 : k > 0.8 ? 1 - (k - 0.8) * 4 : 1;
    put('splash', 0, q.x, q.y, 0, z * q.grow, z * q.grow * 0.92, q.fade); if (q.full) put('castle', 0, q.x, q.y - 4 + 20 * (1 - up), 0, z * 0.68, z * 0.68 * Math.max(0.05, up), k > 0.8 ? q.fade * 0.8 : Math.max(q.fade, (1 - k) * 2 * q.fade));
  },
};

// ================================================================ Feedback: a record with a lightning edge; jagged sound rings
COMBOS.feedback = {
  from: 'Audiobook Orbit: the record, the rings and the note. Static Cling: the zigzag they are all drawn in.', life: 0.45,
  book: { half: 22, back: 0, band: 22, frames: 1, spin: 9, draw(g, level) {
    tPoly(g, spikes(7 + level, 11.4, 17.4 + level, 4), F.zap, MID, 4); tEll(g, 0, 0, 11, 11, DISC.vinyl, MID, 0, 2.6); g.strokeStyle = DISC.groove; g.lineWidth = 0.7; g.beginPath(); g.arc(0, 0, 8, 0, TAU); g.stroke();
    for (const a of [0.2, 0.2 + Math.PI]) { g.strokeStyle = DISC.pale; g.lineWidth = 2.8; g.lineCap = 'butt'; g.beginPath(); g.arc(0, 0, 8, a, a + 0.5); g.stroke(); }
    fillEll(g, 0, 0, 5, 5, DISC.label); tPoly(g, [[1.4, -4.4], [-2.8, 0.8], [-0.2, 0.8], [-1.4, 4.4], [2.8, -0.8], [0.2, -0.8]], F.zapPale, MID, 1.4);
  } },
  hits: {
    ring: [56, (g) => { for (const [r, n, c, w] of [[44, 4, F.zap, 4.6], [29, 3, DISC.label, 3.6]]) for (let i = 0; i < n; i++) { const p = [], a0 = (i / n) * TAU + 0.4; for (let j = 0; j <= 8; j++) p.push(polar(a0 + (j / 8) * (TAU / n) * 0.74, r + (j % 2 ? 5 : -5))); g.lineJoin = 'miter'; stroke(g, p, INK, w + 4); stroke(g, p, c, w); } }],
    note: [28, (g) => { A.audiobook.note(g, 1, INK, 9); A.audiobook.note(g, 1, F.zapPale, 4); }],
  },
  place(put, q) {
    const u = q.motion ? 1 - (1 - q.k) ** 2 : 0.75, z = q.size * nonsmall(q) * (0.4 + 0.62 * u), side = q.seed & 2 ? 1 : -1; put('ring', 0, q.x, q.y, q.angle + (q.motion ? Math.floor(q.k * 10) * 0.22 : 0), z, z, q.fade);
    if (q.full) put('note', 0, q.x + side * 27 * q.size, q.y - (15 + (q.motion ? u * 12 : 8)) * q.size, side * 0.12, q.size * 0.78, undefined, q.fade);
  },
};

// ================================================================ Inky Paws: the eared book soaked in ink, leaving ink prints; a giant paw of ink
COMBOS.inkypaws = {
  from: 'Library Cat: the ears, the paw prints and the giant paw. Leaky Pen: all of them in dripping ink.', life: 0.46,
  book: { half: 40, back: 18, band: 17, frames: 2, draw(g, level, f) {
    for (let i = 0; i < level + 1; i++) { const x = -21 - i * 12, y = i % 2 ? 6 : -6, z = 0.25 - i * 0.014; A.librarycat.print(g, x, y, z * 1.42, INK); A.librarycat.print(g, x, y, z, F.ink); }
    for (const s of [-1, 1]) { tPoly(g, [[3, s * 4], [16.5, s * 12.5], [12, s * 1.5]], CAT.fur, MID, 4); fillEll(g, 11, s * 7.4, 1.8, 1.2, CAT.pale, s * 0.6); }
    tBox(g, -10, -8, 21, 16, 2.4, CAT.cover, MID); rect(g, -5, -5.4, 13, 10.8, PAGE); A.librarycat.print(g, 1.4, 0, 0.15, F.inkDeep);
    toon(g, blobs([[-10, -4, 5], [-11, 3, 5.4], [-6, 7.4, 3.6], [-5, -8, 3.4], [-15, 0 + f, 3.4]]), F.ink, { cx: -10, cy: 0, rx: 7, ry: 9 }, MID, 3);
  } },
  hits: { paw: [58, (g) => {
    const { pad, TOES } = A.librarycat; g.translate(0, -3); g.beginPath(); pad(g); g.lineWidth = 12; g.strokeStyle = INK; g.stroke(); for (const [x, y, rx, ry, t] of TOES) fillEll(g, x, y, rx + 6, ry + 6, INK, t);
    g.lineWidth = 7.4; g.strokeStyle = CAT.fur; g.beginPath(); pad(g); g.stroke(); for (const [x, y, rx, ry, t] of TOES) fillEll(g, x, y, rx + 3.7, ry + 3.7, CAT.fur, t); fillEll(g, 0, 2, 17, 12, CAT.fur);
    toon(g, pad, F.ink, { cx: 0, cy: 16, rx: 21, ry: 15 }, undefined, 0.1); for (const [x, y, rx, ry, t] of TOES) tEll(g, x, y, rx, ry, F.ink, undefined, t, 0.1);
    for (const [x, y, r] of [[-13, 40, 5], [4, 42, 6.4], [16, 37, 4.4], [-40, 12, 4.4], [42, 14, 5.2], [-30, -26, 4], [28, -29, 4.6], [0, -40, 4]]) drop(g, x, y, r);   // it lands wet
  }] },
  place(put, q) { const u = q.motion ? Math.min(1, q.k / 0.2) : 1, z = q.size * nonsmall(q) * (1.45 - 0.45 * u * u); put('paw', 0, q.x, q.y, 0.12, z * 0.96, z * 0.96, q.fade * (0.35 + 0.65 * u)); },
};

// ================================================================ Dramatic Irony: a quill dart on white fire; burning slashes
COMBOS.irony = {
  from: 'Last Chapter: the burnt page and the white fire. Footnotes: the gold nib, the feathers and the long slash.', life: 0.42,
  book: { half: 38, back: 9, band: 17, frames: 3, draw(g, level, f) {
    const l = 15 + level * 5, j = [0, 3, -2][f]; for (const s of [-1, 1]) A.lastchapter.tongue(g, -8, s * 6.4, s * -0.24, l + j * s, 4.8); A.lastchapter.tongue(g, -12, 0, 0, l + 6 - j, 5.4);
    for (const s of [-1, 1]) tPoly(g, [[-2, s * 5], [-15, s * 13], [-9, s * 5]], F.quill, MID, 3.8);
    toon(g, (q) => { q.moveTo(10, -8); q.lineTo(10, 8); q.lineTo(-8, 8); q.lineTo(-5, 4.6); q.lineTo(-10, 2); q.lineTo(-6, -1); q.lineTo(-10, -4.4); q.lineTo(-7, -8); q.closePath(); }, FIRE.page, { cx: 0, cy: 0, rx: 10, ry: 8 }, MID);
    stroke(g, [[-8, 8], [-5, 4.6], [-10, 2], [-6, -1], [-10, -4.4], [-7, -8]], FIRE.char, 2.8); for (const y of [-3.6, 0, 3.6]) stroke(g, [[-2, y], [5, y]], FIRE.ash, 1.3); nib(g, 10, 8.4, 17);
  } },
  hits: {
    slash: [60, (g) => {   // a crescent cut with fire along its back
      g.translate(0, 8); for (let i = 0; i < 5; i++) { const u = (i + 0.5) / 5, x = -38 + u * 76, y = -11 + ((x / 50) ** 2) * 17; A.lastchapter.tongue(g, x, y, Math.PI / 2 + x * 0.012, 17 + (1 - Math.abs(u - 0.5) * 2) * 9, 5, 3.4); }
      toon(g, (q) => { q.moveTo(-55, 9); q.quadraticCurveTo(0, -27, 55, 9); q.quadraticCurveTo(0, 0, -55, 9); }, F.quill, { cx: 0, cy: 0, rx: 1, ry: 1 }, MID); stroke(g, [[-34, 0.6], [-16, -5], [0, -6.4], [16, -5], [34, 0.6]], GOLD, 2);
    }, { band: 33 }],
    cut: [60, (g) => { g.translate(0, 8); toon(g, (q) => { q.moveTo(-55, 9); q.quadraticCurveTo(0, -27, 55, 9); q.quadraticCurveTo(0, 0, -55, 9); }, F.quill, { cx: 0, cy: 0, rx: 1, ry: 1 }, MID); }, { band: 21, dim: true }],
    scraps: [48, (g) => { for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; A.lastchapter.scrap(g, ...polar(a, 37), a * 1.7, 0.8); } }, { dim: true }],
  },
  place(put, q) {
    const z = q.size * nonsmall(q); if (q.full) put('scraps', 0, q.x, q.y, q.angle + (q.motion ? q.k * 1.6 : 0), z * (0.7 + 0.35 * q.k), undefined, q.fade);
    if (q.full && q.level > 1) put('cut', 0, q.x, q.y, q.angle + 0.8, z * q.grow, -z, q.fade); put('slash', 0, q.x, q.y, q.angle - 0.8, z * q.grow, z, q.fade);
  },
};

// ================================================================ two strong perks without a combo card: the lead's book plus one small accent of the second perk
/** Where each lead book's nose and tail end are, for the accent (px, at its level). On the two long tails it takes the place of the last ribbon end or paw print, so the sprite stays short (and the ribbon gives up one level of its length). */
export const ENDS = {
  ink: [13, (l) => -16 - l * 4.8], zap: [20, (l) => -19 - l * 1.6], crit: [23, (l) => -17 - l * 5], bookmark: [10, (l) => -11 - l * 13], spinebreaker: [14, (l) => -19 - l * 2.4], plottwist: [28, (l) => -18 - l * 5],
  dewey: [13, () => -18], trilogy: [14, (l) => -19 - l], audiobook: [12, () => -12], popup: [14, () => -10], librarycat: [11, (l) => -10 - l * 11.5], lastchapter: [12, (l) => -22 - l * 5],
};
/** Each perk's accent: [on the nose?, draw(g, f), px it reaches past that end], drawn from (0, 0) = the end it sits on, facing +x. */
export const ACCENTS = {
  ink: [false, (g, f) => { drop(g, -13 - f, -1.5, 3); drop(g, -4 - f, 1.5, 4.4); }, 19],
  zap: [false, (g, f) => bolt(g, [[2, 0], [-3, -5 - f], [-7, 4], [-11, -4], [-16, 3 + f]], 3.6), 20],
  crit: [true, (g) => nib(g, -2, 6.4, 15), 16],
  bookmark: [false, (g, f) => { line(g, [[2, 0], [-4, f ? 2 : -2]], RIB.ribbon, 4.6); A.bookmark.swallow(g, -4, f ? 2 : -2, 0, 5); }, 18],
  spinebreaker: [true, (g) => { tBox(g, -5, -7.4, 11, 14.8, 1.6, STONE.brass, MID); rect(g, -1, -4, 3.4, 8, STONE.deep); }, 9],
  plottwist: [true, (g) => { tPoly(g, [[-4, -7], [12, 0], [-4, 7]], TWIST.white, MID, 4.4); g.beginPath(); g.moveTo(-4, 0); g.lineTo(12, 0); g.lineTo(-4, 7); g.closePath(); g.fillStyle = TWIST.black; g.fill(); }, 15],
  dewey: [false, (g, f) => on(g, -7, 0, 0, 0.55, () => A.dewey.bird(g, f, 1)), 18],
  trilogy: [false, (g, f) => { for (const y of [-6.4, 0, 6.4]) { rect(g, -14 - f, y - 2.7, 14, 5.4, INK); rect(g, -12.6 - f, y - 1.4, 11.2, 2.8, VOL.vol); rect(g, -12.6 - f, y - 1.4, 2.4, 2.8, VOL.pale); } }, 16],
  audiobook: [false, (g) => { tEll(g, -7, 0, 7, 7, DISC.vinyl, MID, 0, 3.6); fillEll(g, -7, 0, 3.4, 3.4, DISC.label); fillEll(g, -7, 0, 1, 1, INK); }, 17],
  popup: [false, (g, f) => { for (const s of [-1, 1]) tPoly(g, [[1, 0], [-13, s * (11 + f)], [-9, s * 3]], s < 0 ? POP.mint : POP.paper, MID, 3.6); }, 17],
  librarycat: [false, (g) => { A.librarycat.print(g, -7, 0, 0.36, INK); A.librarycat.print(g, -7, 0, 0.24, CAT.pale); }, 16],
  lastchapter: [false, (g, f) => A.lastchapter.tongue(g, -2, 0, f ? 0.14 : -0.14, 15, 5, 3.4), 20],
};

// ================================================================ the second perk's prop at 3/3: one thing on the back, half hidden by the librarian, facing backward (-x)
export const PROPS = {
  ink: (g) => { drop(g, -17, 0, 3.4); toon(g, (q) => { q.moveTo(-15, 0); q.quadraticCurveTo(-6, -11, 4, -9); q.lineTo(4, 9); q.quadraticCurveTo(-6, 11, -15, 0); }, F.ink, { cx: -4, cy: 0, rx: 10, ry: 9 }); },
  zap: (g) => tPoly(g, [[6, -6], [-6, -9], [-5, -3], [-20, -4], [-8, 5], [-8, 0], [6, 5]], F.zap, undefined, 4),
  crit: (g) => { for (const s of [-1, 1]) tPoly(g, [[4, s * 1], [-9, s * 9], [-21, s * 9], [-16, s * 5], [-19, s * 1.5], [-8, s * 0.6]], F.quill, undefined, 4); },
  bookmark: (g) => ribbon(g, 6, -17, 1, 7, 4),
  spinebreaker: (g) => { tBox(g, -15, -10, 20, 20, 2, STONE.cover); brass(g, -5, 0, 20, 20, 6.4); },
  plottwist: (g) => on(g, -6, 0, Math.PI, 0.95, () => { mask(g, -1); mask(g, 1); }),
  dewey: (g) => on(g, -7, 0, 0, 0.82, () => A.dewey.bird(g, 2, 1)),
  trilogy: (g) => { for (const [y, n] of [[-9, 1], [9, 3], [0, 2]]) A.trilogy.volume(g, -6 - (n === 2 ? 3 : 0), y, n, 20, 8); },
  audiobook: (g) => on(g, -6, 0, 0, 0.95, () => LOOKS2.audiobook.book.draw(g, 3, 0)),
  popup: (g) => { for (const s of [-1, 1]) { tPoly(g, [[4, s * 2], [-8, s * 15], [-14, s * 10]], POP.paper, undefined, 3.6); tPoly(g, [[4, s * 1], [-14, s * 10], [-18, s * 3]], POP.mint, undefined, 3.6); } },
  librarycat: (g) => { line(g, [[5, 0], [-5, 3], [-12, 1], [-16, -6]], CAT.fur, 5.4); fillEll(g, -16.4, -7, 3, 3, CAT.pale); },
  lastchapter: (g) => { A.lastchapter.tongue(g, -2, -4, 0.2, 15, 5); A.lastchapter.tongue(g, -2, 4, -0.2, 19, 5.4); },
};
