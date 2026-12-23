// The nine builds of art-looks-2: only what each one looks like. When and where to call them: src/art/looks-2.js. Drawing only, like looks.js.
// Shape language, so a build reads with the colour gone: BOOKMARK long wavy tail · SPINE BREAKER heavy square block · PLOT TWIST one thin line, two halves · DEWEY birds
// · TRILOGY three bars · AUDIOBOOK disc and note · POP-UP open wings and standing paper · LIBRARY CAT paw · LAST CHAPTER white tongues of fire.
//
// One entry per build:
//  col          its colours (test: none is an enemy hue)
//  book         { half, back, band, frames, draw(g, level, f) }   back = how far the art sits forward in its sprite, band = half height worth copying
//  hits, glints { name: [variants, draw(g, v), half] }            half = 56 px when missing; a glint is the same shape and size as a thin hollow line
//  place(put, q)   where the hit's sprites go. put(name, variant, x, y, rot, sx, sy, alpha, band); names without a glint are skipped above the dark
//  life         how long a hit stays (s)
//  mark(g, v)   floor stain, 20 px half, two variants, flat and dull
//  parts        { name: [half, lit, variants, draw(g, L, v)] }    librarian parts; lit = cached per 8 light directions
//  under(o), over(o), floor(o)   level 3 librarian. o = { ctx, p, pose, gs, t, motion, s, body(draw), part(name, v), free(name, v, x, y, rot, sx, sy, alpha) }
//  art          drawing helpers the combo looks reuse (looks-combo-art.js)
//  unlock       { hit: [name, variant, spin], pair, bit: part name }   pair = the hit's variants 0 and 1, this far apart
import { TAU, INK, GOLD, toon, tEll, tBox, tPoly, fillEll, stroke } from '../toon.js';

const MID = [0, 0], BRASS = '#c99f2e', PAGE = '#f3ead2';
export const rnd = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
export const blit = (ctx, c, x, y, s = 1) => ctx.drawImage(c, x - c.half * s, y - c.half * s, c.half * 2 * s, c.half * 2 * s);
const clamp01 = (v) => Math.max(0, Math.min(1, v || 0));
const line = (g, pts, col, w, ink = 4) => { stroke(g, pts, INK, w + ink); stroke(g, pts, col, w); };
const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
/** An outlined sheet or small book cover, turned about its own middle. */
function sheet(g, x, y, rot, w, h, c, band) {
  g.save(); g.translate(x, y); g.rotate(rot); rect(g, -w / 2 - 1.6, -h / 2 - 1.6, w + 3.2, h + 3.2, INK); rect(g, -w / 2, -h / 2, w, h, c); if (band) rect(g, -w / 2 + 1.6, -h / 2 + 1.4, w * 0.2, h - 2.8, band); g.restore();
}
const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
const outline = (g, pts) => { poly(g, pts); g.stroke(); };
const wave = (x0, x1, amp, ph, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [x0 + (x1 - x0) * u, Math.sin(ph + u * 7) * amp * Math.min(1, u * 2.5)]; });

export const LOOKS2 = {};

// ================================================================ Bouncy Bookmark: a long ribbon
{
  const C = { ribbon: '#35cf8d', deep: '#1c8a63', pale: '#cbffe6', cover: '#246b52', stain: '#1d5a45', page: PAGE };
  const swallow = (g, x, y, rot, w = 5) => { g.save(); g.translate(x, y); g.rotate(rot); tPoly(g, [[1, -w], [-11, -w - 1], [-6.5, 0], [-11, w + 1], [1, w]], C.ribbon, MID, 4); g.restore(); };
  const loops = (g, paint) => { for (const s of [-1, 1]) paint((q) => { q.moveTo(0, 0); q.bezierCurveTo(s * 14, -34, s * 52, -30, s * 44, -4); q.bezierCurveTo(s * 40, 14, s * 14, 10, 0, 0); q.closePath(); }, s); };
  LOOKS2.bookmark = {
    art: { swallow, wave }, col: C, life: 0.34,
    book: { half: 45, back: 25, band: 12, frames: 3, draw(g, level, f) {
      const end = -24 - level * 13, w = wave(-7, end, 5.6, f * 2.1), [ex, ey] = w[14], [px, py] = w[12];
      swallow(g, ex, ey, Math.atan2(py - ey, px - ex), 3.4); line(g, w, C.ribbon, 5); stroke(g, w.map(([x, y]) => [x, y - 1]), C.pale, 1.1);
      tBox(g, -9, -7, 18, 14, 1.8, C.cover, MID); rect(g, -5, -5, 12, 10, C.page); rect(g, -1.6, -7, 4, 14, C.ribbon);
    } },
    hits: {
      bow: [1, (g) => {   // a tied bow: two loops, two tails
        for (const s of [-1, 1]) toon(g, (q) => { q.moveTo(0, 0); q.lineTo(s * 30, 34); q.lineTo(s * 20, 35); q.lineTo(s * 15, 44); q.lineTo(s * 3, 8); q.closePath(); }, C.deep, { cx: s * 14, cy: 22, rx: 14, ry: 20 });
        loops(g, (path, s) => toon(g, path, C.ribbon, { cx: s * 26, cy: -8, rx: 22, ry: 18 }));
        for (const s of [-1, 1]) fillEll(g, s * 29, -9, 8, 5.4, C.deep, s * -0.2);
        tBox(g, -7, -8, 14, 15, 4, C.ribbon);
      }],
    },
    glints: { bow: [1, (g) => { g.strokeStyle = C.pale; g.lineWidth = 2; loops(g, (path) => { g.beginPath(); path(g); g.stroke(); }); g.globalCompositeOperation = 'destination-out'; fillEll(g, 0, -2, 13, 13, '#000'); }] },
    place(put, q) { put('bow', 0, q.x, q.y, Math.sin(q.k * 9) * (q.motion ? 0.12 : 0), q.size * q.grow * 0.8, q.size * q.grow * 0.8, q.fade); },
    mark(g, v) { const w = wave(-15, 15, 4, v * 2).map(([x, y]) => [x, y * 0.7]); stroke(g, w, C.stain, 4.4); stroke(g, w, C.deep, 1); },
    path: {   // the zigzag a book has flown, as one laid ribbon with a knot at every bounce
      strip: [64, (g, thin) => { const w = Array.from({ length: 21 }, (_, i) => [-60 + i * 6, Math.sin(i * 0.63) * 2.2]); if (thin) { stroke(g, w, C.ribbon, 1.8); return; } line(g, w, C.ribbon, 5.4); stroke(g, w.map(([x, y]) => [x, y - 1.2]), C.pale, 1.1); }],
      knot: [14, (g, thin) => { if (thin) { g.strokeStyle = C.deep; g.lineWidth = 1.4; g.strokeRect(-6, -6, 12, 12); return; } swallow(g, -1, 0, 0.6, 3); swallow(g, 1, 0, 2.5, 3); tBox(g, -5, -5, 10, 10, 2.5, C.ribbon); }],
    },
    parts: {
      scarf: [20, true, 1, (g, L) => {
        toon(g, (q) => { q.ellipse(0, 0, 10, 12.4, 0, 0, TAU); q.closePath(); q.moveTo(9.5, 0); q.arc(2.5, 0, 7, 0, TAU, true); }, C.ribbon, { cx: -1, cy: 0, rx: 11, ry: 14 }, L);
        for (const a of [2.1, 2.9, 3.7, 4.4]) stroke(g, [[Math.cos(a) * 7.4, Math.sin(a) * 9], [Math.cos(a) * 9.2, Math.sin(a) * 11.4]], C.deep, 1.4);
      }],
      tail: [44, false, 2, (g, L, v) => { const w = wave(0, -34, 4.6, v * 2.4), [ex, ey] = w[14]; swallow(g, ex, ey, 0, 4.2); line(g, w, C.ribbon, 6.4); stroke(g, w.map(([x, y]) => [x, y - 1.4]), C.pale, 1.2); }],
      bit: [16, false, 1, (g) => swallow(g, 4, 0, 0, 5)],
    },
    under() {},
    over(o) {   // two tails from the neck; the throw's arm swing cracks them like a whip
      const { pose, t, motion } = o, whip = pose.armX * 0.13;
      o.body(() => {
        for (const s of [-1, 1]) o.at('tail', motion ? (Math.floor(t * 7) + (s > 0)) & 1 : +(s > 0), -7, s * 5, s * 0.34 - whip + (motion ? Math.sin(t * 5 + s) * 0.1 : 0), s > 0 ? 0.82 : 0.95, 0.9);
        o.at('scarf', 0, 0, 0); o.head();
      });
    },
    unlock: { hit: ['bow', 0, 0], bit: 'bit' },
  };
}

// ================================================================ Spine Breaker: a huge brass-cornered book; shelves crack and rain books
{
  const C = { cover: '#7387a6', deep: '#4c5c78', brass: BRASS, stone: '#a3afbe', stoneDeep: '#6b7788', dust: '#cfd6df', crack: '#c3ccd8', stain: '#39424f', green: '#4f8f74', blue: '#4b74b8', page: PAGE };
  const CRACK = [0, 1, 2, 3, 4, 5, 6].map((i) => { const a = (i / 7) * TAU + 0.3, l = 34 + rnd(i) * 16, u = Math.cos(a), v = Math.sin(a), at = (d, s) => [u * d - v * s, v * d + u * s]; return [at(5, 0), at(l * 0.4, 5), at(l * 0.55, -3), at(l, 2)]; });
  const fist = (g, L, x, y) => {   // blocky stone glove, knuckles to +x
    tPoly(g, [[x - 7, y - 5.4], [x - 2, y - 7.4], [x + 6, y - 6.4], [x + 8, y - 1], [x + 7, y + 5.6], [x - 1, y + 7.4], [x - 7, y + 5]], C.stone, L);
    for (const d of [-2.6, 1.8]) stroke(g, [[x + 3, y + d], [x + 7, y + d]], C.stoneDeep, 1.5); stroke(g, [[x - 4, y - 5], [x - 2, y - 1], [x - 5, y + 2]], C.stoneDeep, 1.2);
  };
  const fall = (g, i) => { const a = (i / 6) * TAU + 0.75, d = 32 + rnd(i + 4) * 8; g.translate(Math.cos(a) * d, Math.sin(a) * d); g.rotate(a + rnd(i) * 1.4); };
  LOOKS2.spinebreaker = {
    art: { CRACK }, col: C, life: 0.5,
    book: { half: 29, back: 4, band: 17, frames: 2, draw(g, level, f) {
      for (let i = 0; i < level + 1; i++) { const y = [-7, 6, 0, -2][i], x = -18 - i * 2.4 - f * 2; rect(g, x - 2.8, y - 2.8, 5.6, 5.6, INK); rect(g, x - 1.6, y - 1.6, 3.2, 3.2, C.dust); }
      tBox(g, -13, -12.4, 27, 24.8, 2, C.cover, MID);
      rect(g, -8.6, -12.2, 2, 24.4, C.deep); rect(g, 10.6, -7, 2.6, 14, C.page); rect(g, -2.4, -4, 9, 8, C.deep); rect(g, -0.8, -2.4, 5.8, 4.8, C.brass);
      for (const [x, y, u, v] of [[-13, -12.4, 1, 1], [14, -12.4, -1, 1], [-13, 12.4, 1, -1], [14, 12.4, -1, -1]]) { poly(g, [[x, y], [x + u * 8, y], [x, y + v * 8]]); g.fillStyle = C.brass; g.fill(); stroke(g, [[x + u * 8, y], [x, y + v * 8]], INK, 1.5); }
      if (level > 2) stroke(g, [[-12, 3], [-9, 6], [-6, 3.5], [-3, 8]], INK, 1.6);
    } },
    hits: {
      crack: [1, (g) => { g.lineJoin = 'miter'; for (const p of CRACK) stroke(g, p, INK, 7); for (const p of CRACK) stroke(g, p, C.crack, 2.8); tPoly(g, CRACK.map(([a], i) => [Math.cos((i / 7) * TAU + 0.3) * (i % 2 ? 9 : 14), Math.sin((i / 7) * TAU + 0.3) * (i % 2 ? 9 : 14)]), C.stone, undefined, 4); }],
      rain: [1, (g) => { const cs = [C.blue, C.green, C.cover, C.brass, C.blue, C.green]; for (let i = 0; i < 6; i++) g.save(), fall(g, i), sheet(g, 0, 0, 0, 19, 14, cs[i], C.page), g.restore(); }],
    },
    glints: { rain: [1, (g) => { g.strokeStyle = C.dust; g.lineWidth = 1.7; for (let i = 0; i < 6; i++) { g.save(); fall(g, i); g.strokeRect(-10, -7.5, 20, 15); g.restore(); } }] },
    place(put, q) {
      put('crack', 0, q.x, q.y, q.angle, q.size, q.size, q.fade);
      const u = q.motion ? 1 - (1 - Math.min(1, q.k * 1.9)) ** 2 : 1; put('rain', 0, q.x, q.y, q.angle + (q.motion ? u * 0.5 : 0), q.size * (0.35 + 0.65 * u), q.size * (0.35 + 0.65 * u), q.fade);
    },
    mark(g, v) { g.scale(1, 0.72); for (let i = v; i < 7; i += 2) stroke(g, CRACK[i].map(([x, y]) => [x * 0.36, y * 0.36]), C.stain, 2.4); g.save(); g.rotate(v ? 0.5 : -0.4); rect(g, -6, -4, 12, 8, C.deep); rect(g, -3, -3, 7.4, 6, C.stain); g.restore(); },
    parts: {
      fist: [13, true, 1, (g, L) => fist(g, L, 0, 0)],
      slab: [22, true, 1, (g, L) => { for (const s of [-1, 1]) { tPoly(g, [[-8, s * 9], [-6, s * 17], [3, s * 17.6], [6, s * 11], [1, s * 8.4]], C.stone, L, 4); stroke(g, [[-4, s * 15], [-1, s * 12.4], [2, s * 14.6]], C.stoneDeep, 1.3); } }],
      dust: [20, false, 1, (g) => { for (const [x, y, r] of [[-15, 2, 2.6], [-11, 7, 1.9], [15, 2, 2.6], [11, 7, 1.9], [0, 9, 2.2]]) { rect(g, x - r - 1, y - r - 1, r * 2 + 2, r * 2 + 2, INK); rect(g, x - r, y - r, r * 2, r * 2, C.dust); } }],
      bit: [15, false, 1, (g) => sheet(g, 0, 0, 0.3, 17, 13, C.cover, C.brass)],
    },
    floor(o) { const k = o.motion ? o.footfall(o.pose) : 0; if (k > 0.05) o.free('dust', 0, o.p.x, o.p.y + 9 * o.gs, 0, o.gs * (1.5 - k * 0.4), o.gs * (1.3 - k * 0.4), k * 0.8); },
    under() {},
    over(o) { const { pose } = o; o.body(() => { o.at('slab', 0, 0, 0); o.at('fist', 0, 10.4 + pose.armX, 12, 0, 0.88); o.at('fist', 0, 7.6 + pose.arm, -13, 0, 0.88); }); },
    unlock: { hit: ['rain', 0, 0.6], bit: 'bit' },
  };
}

// ================================================================ Plot Twist: a long, thin paper spear, half black, half white
{
  const C = { white: '#f7f4ea', black: '#34313f', edge: '#c9c6d6', grey: '#8f8c9e', stain: '#4a4756', pale: '#ffffff' };
  const RIP = [[-46, -2], [-37, 5], [-28, -5], [-19, 5], [-10, -5], [-1, 5], [8, -5], [17, 5], [26, -5], [35, 4], [46, -3]];
  const half = (s) => [...RIP, [42, s * 31], [-42, s * 31]];
  const lines = (g, s, c) => { for (const y of [13, 20]) stroke(g, [[-32, s * y], [y === 20 ? 14 : 32, s * y]], c, 2.2); };
  LOOKS2.plottwist = {
    col: C, life: 0.3,
    book: { half: 33, back: 4, band: 8, frames: 2, draw(g, level, f) {
      const L = 12 + level * 5, b = -L - 4;
      tPoly(g, [[b - 4, -5.6 - f], [b + 6, -3], [b + 6, 3], [b - 4, 5.6 + f], [b + 1, 0]], C.grey, MID, 4);   // split tail
      tPoly(g, [[b + 2, -3], [16, -3.4], [29, 0], [16, 3.4], [b + 2, 3]], C.white, MID, 4.4);
      poly(g, [[b + 2, 0], [29, 0], [16, 3.4], [b + 2, 3]]); g.fillStyle = C.black; g.fill();
      for (let i = 0; i < 1 + level; i++) stroke(g, [[8 - i * 9, -3], [5 - i * 9, 3]], C.edge, 1.1);
    } },
    hits: { half: [2, (g, v) => { const s = v ? 1 : -1; tPoly(g, half(s), v ? C.black : C.white, MID, 5); lines(g, s, v ? C.grey : C.edge); if (v) { stroke(g, RIP, C.edge, 1.6); stroke(g, [[-42, 31], [42, 31]], C.grey, 1.2); } }] },
    glints: { half: [2, (g, v) => { const s = v ? 1 : -1; g.strokeStyle = C.pale; g.lineWidth = 1.6; g.beginPath(); g.moveTo(...RIP[0]); g.lineTo(-42, s * 31); g.lineTo(42, s * 31); g.lineTo(...RIP[10]); g.stroke(); }] },
    place(put, q) {   // torn along the book's flight, apart, then shut again
      const gap = (q.motion ? Math.sin(Math.PI * Math.min(1, 0.2 + q.k * 0.9)) : 1) * 9 * q.size, c = Math.cos(q.angle), n = Math.sin(q.angle), z = q.size * 0.86;
      for (const v of [0, 1]) { const s = v ? 1 : -1; put('half', v, q.x - n * gap * s, q.y + c * gap * s, q.angle + (q.motion ? s * gap * 0.012 : s * 0.08), z, z, q.fade); }
    },
    mark(g, v) { g.scale(1, 0.72); poly(g, [[-13, -7], [3, -9 + v * 2], [-2, 1], [-10, 3]]); g.fillStyle = C.grey; g.fill(); poly(g, [[1, 3], [13, -2 - v * 2], [11, 8], [3, 9]]); g.fillStyle = C.stain; g.fill(); },
    parts: {   // v = which side is black
      coat: [34, true, 2, (g, L, v) => { for (const s of [-1, 1]) { const b = (s > 0) === !v, p = [[8, 0], [8, s * 14], [-10, s * 18.5], [-27, s * 17], [-23, s * 9], [-28, s * 2], [-20, 0]]; tPoly(g, p, b ? C.black : C.white, L); stroke(g, [[-23, s * 14.5], [-8, s * 15.5]], b ? C.edge : C.grey, 1.5); } }],
      yoke: [23, true, 2, (g, L, v) => { for (const s of [-1, 1]) { const b = (s > 0) === !v; toon(g, (q) => { q.moveTo(-10, 0); q.quadraticCurveTo(-13, s * 13, -3, s * 17); q.quadraticCurveTo(7, s * 16, 6.6, s * 8.4); q.quadraticCurveTo(-5, s * 8, -5.6, 0); q.closePath(); }, b ? C.black : C.white, { cx: -3, cy: s * 9, rx: 10, ry: 9 }, L); if (b) stroke(g, [[-8.6, s * 9], [-3, s * 14.6], [3, s * 14]], C.edge, 1.4); } }],
      bit: [15, false, 1, (g) => { tPoly(g, [[-9, 0], [0, -6], [10, 0]], C.white, MID, 4); tPoly(g, [[-9, 0], [0, 6], [10, 0]], C.black, MID, 0.1); }],
    },
    /** Which way round, and how far through the flip: the coat folds to a line and opens the other way round. */
    turn(o) {
      if (o.s.side !== undefined) { const k = Math.min(1, Math.abs(o.pose.armX) / 8); return [o.s.side & 1, o.motion ? 1 - 0.45 * k : 1]; }
      if (!o.motion) return [0, 1];
      const u = o.t / 1.6, f = u - Math.floor(u); return [Math.floor(u) & 1, f < 0.1 ? 0.3 + f * 7 : f > 0.92 ? 1 - (f - 0.92) * 8.75 : 1];
    },
    under(o) { const [v, w] = this.turn(o); o.body(() => o.at('coat', v, o.pose.satX * 0.4, o.pose.satY * 0.4, 0, 0.9, 0.9 * w)); },
    over(o) { const [v, w] = this.turn(o); o.body(() => o.at('yoke', v, 0, 0, 0, 1, 0.5 + 0.5 * w)); },
    unlock: { hit: ['half', 0, 0], pair: 14, bit: 'bit' },
  };
}

// ================================================================ Dewey: folded paper birds
{
  const C = { paper: '#f1fbf8', fold: '#8fdcd6', deep: '#3f9d97', pale: '#d6fffa', stain: '#3b625f', stainLit: '#6f9a95' };
  /** A folded paper bird from above, beak to +x. f = 0 wings out, 1 half way, 2 folded back (perched). */
  const WING = [[[9, 1], [7, 10], [-3, 22], [-4, 12], [-5, 1]], [[8, 1], [3, 10], [-10, 19.5], [-7, 9], [-6, 1]], [[5, 1], [0, 7.4], [-9, 8.6], [-17, 5], [-10, 1]]];
  const bird = (g, f, z = 1) => {
    g.save(); g.scale(z, z);
    tPoly(g, [[-6, -2.4], [-19, -6], [-15.5, 0], [-19, 6], [-6, 2.4]], C.fold, MID, 4 / z);
    for (const s of [-1, 1]) { const w = WING[f].map(([x, y]) => [x, y * s]); tPoly(g, w, C.paper, MID, 4 / z); poly(g, [w[2], w[3], w[4]]); g.fillStyle = C.fold; g.fill(); }
    tPoly(g, [[13, -2], [20.5, 0], [13, 2]], BRASS, MID, 3.4 / z); tPoly(g, [[-9, 0], [0, -4], [9, -4.6], [15, 0], [9, 4.6], [0, 4]], C.paper, MID, 3.6 / z);
    stroke(g, [[-7, 0], [5, 0]], C.deep, 1.2); for (const s of [-1, 1]) fillEll(g, 9.6, s * 2.2, 1.2, 1.2, INK); g.restore();
  };
  const spot = (q, i, n) => {   // round the target, then down onto it
    const dive = q.motion ? Math.max(0, (q.k - 0.55) / 0.45) : 0, a = (i / n) * TAU + (q.motion ? q.k * 5.2 : 0.5), r = 19 * q.size * (1 - dive * 0.86); return [q.x + Math.cos(a) * r, q.y + Math.sin(a) * r * 0.92, dive > 0 ? a + Math.PI : a + 1.75];
  };
  LOOKS2.dewey = {
    art: { bird }, col: C, life: 0.5,
    book: { half: 29, back: 5, band: 25, frames: 2, draw(g, level, f) { bird(g, f, 1); for (let i = 1; i < level; i++) { g.save(); g.translate(-23, i === 1 ? -11 : 11); bird(g, (f + i) % 2, 0.42); g.restore(); } } },
    hits: { bird: [2, (g, v) => bird(g, v, 1.05), 27] },
    glints: { bird: [2, (g, v) => { g.strokeStyle = C.pale; g.lineWidth = 1.7; for (const s of [-1, 1]) { const w = WING[v]; g.beginPath(); g.moveTo(22, 0); for (const [x, y] of [w[1], w[2], w[3], [-9, 3], [-20, 6]]) g.lineTo(x * 1.1, y * 1.1 * s); g.stroke(); } }] },
    place(put, q) { const n = q.level > 2 ? 3 : 2; for (let i = 0; i < n; i++) { const [x, y, a] = spot(q, i, n); put('bird', q.motion ? (q.k > 0.55 ? 1 : Math.floor(q.k * 14 + i) & 1) : 0, x, y, a, q.size * 0.52, q.size * 0.52, q.k < 0.88 ? q.fade / Math.max(0.01, q.k < 0.6 ? 1 : (1 - q.k) / 0.4) : q.fade); } },
    mark(g, v) { g.scale(1, 0.72); g.rotate(v ? 0.6 : -0.7); poly(g, [[9, 0], [-3, -9], [-8, 0], [-3, 9]]); g.fillStyle = C.stain; g.fill(); poly(g, [[9, 0], [-3, -9], [-3, 0]]); g.fillStyle = C.stainLit; g.fill(); },
    parts: {
      bird: [24, false, 3, (g, L, v) => bird(g, v, 0.86)],
      ruff: [21, true, 1, (g, L) => { for (let i = 0; i < 9; i++) { const a = 1.05 + i * 0.523, u = Math.cos(a), v = Math.sin(a), p = (r, w) => [u * r * 0.82 - v * w, v * r + u * w]; tPoly(g, [p(6.5, -4), p(16.5, 0), p(6.5, 4)], C.fold, L, 3.6); } }],   // a collar of folded points
    },
    under() {},
    over(o) {   // perched on the shoulders; they lift off ahead of the throw and settle again
      const { pose, t, motion } = o, fly = Math.max(0, pose.armX) / 8;
      o.body(() => {
        o.at('ruff', 0, 0, 0);
        for (const s of [-1, 1]) { const up = fly * (s > 0 ? 1 : 0.7), v = up > 0.08 ? (Math.floor(t * 18) + (s > 0)) & 1 : 2, bob = motion ? Math.sin(t * 6 + s) * 0.06 : 0; o.at('bird', v, -1 + up * 24, s * (14.5 + up * 6), s * (0.2 - up * 0.2) + bob, 0.8 + up * 0.25); }
      });
    },
    unlock: { hit: ['bird', 0, 0.5], bit: 'bird' },
  };
}

// ================================================================ Trilogy: three matching volumes; all three hits spell THE END
{
  const C = { vol: '#4f7dff', deep: '#2b4cb8', pale: '#dfe9ff', page: PAGE, trim: BRASS, stain: '#2c3c78', ghost: '#86a8ff' };
  const T = { T: [[[0, 0], [10, 0]], [[5, 0], [5, 14]]], H: [[[0, 0], [0, 14]], [[10, 0], [10, 14]], [[0, 7], [10, 7]]], E: [[[9, 0], [0, 0], [0, 14], [9, 14]], [[0, 7], [7.5, 7]]], N: [[[0, 14], [0, 0], [10, 14], [10, 0]]], D: [[[0, 0], [0, 14], [5, 14], [10, 10.5], [10, 3.5], [5, 0], [0, 0]]] };   // drawn letters: no font to wait for
  const word = (g, w, y, z, c, lw, ink) => { for (let i = 0; i < 3; i++) for (const p of T[w[i]]) stroke(g, p.map(([x, v]) => [((i - 1) * 16.5 + x - 5) * z, y + v * z]), ink ? INK : c, lw * (ink ? 2 : 1)); };
  const end = (g, c, lw, ink) => { word(g, 'THE', -37, 0.75, c, lw, ink); word(g, 'END', 19, 0.75, c, lw, ink); };
  const volume = (g, x, y, n, w = 19, h = 7.4) => { tBox(g, x - w / 2, y - h / 2, w, h, 1.2, C.vol, MID); rect(g, x + w / 2 - 2, y - h / 2 + 1, 1.8, h - 2, C.page); rect(g, x - w / 2, y - h / 2, 2, h, C.trim); for (let i = 0; i < n; i++) rect(g, x - 2.6 + i * 3 - (n - 1) * 1.5 + 1.4, y - 2.2, 1.7, 4.4, C.pale); };
  const BARS = [[-13, 0], [0, 6], [13, 0]];
  LOOKS2.trilogy = {
    art: { volume }, col: C, life: 0.6,
    book: { half: 24, back: 4, band: 17, frames: 2, draw(g, level, f) {
      if (level > 1) for (const y of [-10, 0, 10]) stroke(g, [[-14 - f * 3 + (y ? 0 : 5), y], [-20 - level - f * 2 + (y ? 0 : 5), y]], C.pale, 1.6);
      volume(g, -2, -10, 1); volume(g, -2, 10, 3); volume(g, 4, 0, 2);
    } },
    hits: {
      end: [1, (g) => { end(g, '', 2.8, true); end(g, C.pale, 2.8, false); }],
      bars: [1, (g) => { for (const [y, x] of BARS) { tBox(g, x - 17, y - 4, 34, 8, 1.4, C.vol); rect(g, x + 13, y - 2.8, 3, 5.6, C.page); rect(g, x - 15, y - 3.4, 2.4, 6.8, C.trim); } }, 26],
    },
    glints: { end: [1, (g) => end(g, C.vol, 1.2, false)], bars: [1, (g) => { g.strokeStyle = C.vol; g.lineWidth = 1.6; for (const [y, x] of BARS) g.strokeRect(x - 18, y - 5, 36, 10); }, 26] },
    place(put, q) {
      if (q.s.all === false) { const z = q.size * q.grow; put('bars', 0, q.x + Math.cos(q.angle) * 6, q.y + Math.sin(q.angle) * 6, q.angle, z, z, q.fade * Math.max(0, 1 - q.k * 2.6)); return; }
      const z = q.size * (q.motion ? Math.min(1, 0.5 + q.k * 5) + 0.14 * Math.max(0, 1 - Math.abs(q.k - 0.14) * 9) : 1) * 0.9; put('end', 0, q.x, q.y, 0, z, z, q.fade);   // always upright, the enemy between the two words
    },
    mark(g, v) { g.scale(1, 0.72); g.rotate(v ? 0.5 : -0.35); for (const [y, x] of [[-7, 0], [0, 3], [7, 0]]) { rect(g, x - 11, y - 2.2, 22, 4.4, C.stain); rect(g, x - 9, y - 2.2, 1.8, 4.4, C.deep); } },
    parts: {
      cape: [30, true, 1, (g, L) => { for (const [s, x] of [[-1, -24], [1, -24], [0, -27]]) tBox(g, x, s * 12.4 - 5.4, 30, 10.8, 2, C.vol, L); for (const [s, x] of [[-1, -22], [1, -22], [0, -25]]) rect(g, x, s * 12.4 - 4.6, 2, 9.2, C.trim); }],   // three book spines down the back
      collar: [21, true, 1, (g, L) => { for (const s of [-1, 1]) { tBox(g, -7, s * 12.6 - 4.6, 14, 9.2, 1.6, C.vol, L); for (let i = 0; i < 3; i++) rect(g, -4.2 + i * 3.4, s * 12.6 - 2.8, 1.7, 5.6, C.pale); } }],
      ghost: [26, false, (who) => [`${who}0`, `${who}1`], (g, L, v) => ghost(g, v.slice(0, -1), v.endsWith('1'))],   // the same librarian, see-through, book held or thrown
      bit: [15, false, 1, (g) => volume(g, 0, 0, 3)],
    },
    under(o) {
      const { p, pose, gs, t, motion, s } = o, r = pose.rot, thrown = !pose.showBook, who = s.who || 'courier';
      for (const e of [-1, 1]) { const bob = motion ? Math.sin(t * 3.4 + e) * 1.6 : 0, a = -9 + (motion ? Math.max(0, pose.armX) * 0.7 : 0), b = e * 31; o.free('ghost', who + +thrown, p.x + (Math.cos(r) * a - Math.sin(r) * b) * gs, p.y + (Math.sin(r) * a + Math.cos(r) * b) * gs + bob, r, gs * 0.82, gs * 0.82, 0.68); }
      o.body(() => o.at('cape', 0, pose.satX * 0.4, pose.satY * 0.4, 0, 0.9));
    },
    over(o) { o.body(() => o.at('collar', 0, 0, 0)); },
    unlock: { hit: ['end', 0, 0], bit: 'bit', upright: true },
  };
  function ghost(g, who, thrown) {
    const E = (x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.lineWidth = 2.6; g.strokeStyle = C.pale; g.stroke(); g.fillStyle = C.ghost; g.fill(); }, cat = who === 'cat';   // each part with a pale rim, back to front, so the figure reads
    if (cat) { const tail = [[-8, 0], [-13, 3], [-17, 1], [-19, -5]]; stroke(g, tail, C.pale, 7.6); stroke(g, tail, C.ghost, 5); }
    if (who === 'courier') { g.beginPath(); g.roundRect(-20, -7.6, 13, 15.2, 3); g.lineWidth = 2.6; g.strokeStyle = C.pale; g.stroke(); g.fillStyle = C.ghost; g.fill(); }
    E(4, -11.4, 5, 3.4); E(0, 0, 9.6, cat ? 11.4 : 13.6); E(6, 10.6, 5.4, 3.6); E(thrown ? 17 : 11, 10.8, 3, 3); if (who === 'janitor') { E(-14.5, 0, 8.6, 8.6); E(-14.5, 0, 5, 5); }
    if (cat) for (const s of [-1, 1]) { poly(g, [[6, s * 6], [2.6, s * 15.4], [-3, s * 5]]); g.lineWidth = 2.6; g.strokeStyle = C.pale; g.stroke(); g.fillStyle = C.ghost; g.fill(); }
    E(2.5, 0, 7.6, 8); if (who === 'courier') { E(1.5, 0, 6, 6); E(10.6, 0, 3.8, 6); } if (who === 'janitor') { E(-1, 0, 5.4, 8); for (const s of [-1, 1]) E(10.4, s * 4, 2, 4); } if (cat) for (const s of [-1, 1]) E(7, s * 4.3, 3.2, 3.2);
    if (!thrown) volume(g, 14, 10.6, 0, 9, 8);
  }
}

// ================================================================ Audiobook Orbit: spinning records, notes and a beat
{
  const C = { vinyl: '#39435c', groove: '#7f90b4', label: '#5fd3ff', deep: '#1f86b8', pale: '#dcf7ff', stain: '#2b4a5c', cup: '#46566f' };
  const NOTE = [
    [[[-7, 14, 7.6, 5.6]], [[0, 13], [0, -17], [4, -10], [11, -7], [10, 1]]],
    [[[-13, 14, 6.8, 5], [9, 10, 6.8, 5]], [[-7, 13], [-7, -13], [15, -17], [15, 9]]],
  ];
  const note = (g, v, c, w, x = 0, y = 0) => { g.save(); g.translate(x, y); const [heads, stem] = NOTE[v]; stroke(g, stem, c, w); if (v === 1) stroke(g, [[-7, -9], [15, -13]], c, w + 1.4); for (const [a, b, rx, ry] of heads) fillEll(g, a, b, rx + (w - 4) / 2, ry + (w - 4) / 2, c, -0.35); g.restore(); };
  const arcs = (g, r, c, w, n = 4) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.4; g.beginPath(); g.arc(0, 0, r, a, a + (TAU / n) * 0.62); g.stroke(); } };   // broken rings: an unbroken circle is how enemies warn
  LOOKS2.audiobook = {
    art: { note, arcs }, col: C, life: 0.45,
    book: { half: 17, back: 0, band: 17, frames: 1, spin: 9, draw(g, level) {
      tEll(g, 0, 0, 12.4, 12.4, C.vinyl, MID); g.strokeStyle = C.groove; g.lineWidth = 0.6; for (const r of [7, 9.4]) { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
      for (const a of [0.2, 0.2 + Math.PI]) { g.strokeStyle = C.pale; g.lineWidth = 3.2; g.lineCap = 'butt'; g.beginPath(); g.arc(0, 0, 8.6, a, a + 0.5); g.stroke(); }   // the shine that shows it turning
      if (level > 1) { g.strokeStyle = C.label; g.lineWidth = level > 2 ? 1.5 : 0.9; g.beginPath(); g.arc(0, 0, 11.7, 0, TAU); g.stroke(); }
      fillEll(g, 0, 0, 5, 5, C.label); rect(g, -3.4, -0.7, 2.6, 1.4, C.deep); fillEll(g, 0, 0, 1.4, 1.4, INK);
    } },
    hits: {
      ring: [1, (g) => { arcs(g, 45, INK, 8); arcs(g, 45, C.label, 4); arcs(g, 33, INK, 6, 3); arcs(g, 33, C.deep, 2.8, 3); }],
      note: [2, (g, v) => { note(g, v, INK, 9); note(g, v, C.pale, 4); }, 28],
    },
    glints: { ring: [1, (g) => arcs(g, 45, C.label, 1.8)], note: [2, (g, v) => note(g, v, C.label, 1.6), 28] },
    place(put, q) {
      const u = q.motion ? 1 - (1 - q.k) ** 2 : 0.75, z = q.size * (0.35 + 0.65 * u); put('ring', 0, q.x, q.y, q.angle, z, z, q.fade);
      const v = q.seed & 1, side = q.seed & 2 ? 1 : -1, rise = q.motion ? u * 12 : 8; put('note', v, q.x + side * 27 * q.size, q.y - (15 + rise) * q.size, side * 0.12, q.size * 0.95, q.size * 0.95, q.fade);
    },
    mark(g, v) { g.scale(0.62, 0.5); note(g, v, C.stain, 6, 0, 2); },
    parts: {
      cups: [24, true, 1, (g, L) => {   // a wide band over the head, a big cup on each ear
        const arc = (c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-0.6, -12); g.quadraticCurveTo(-5.6, 0, -0.6, 12); g.stroke(); }; arc(INK, 8.6); arc(C.label, 4.4); arc(C.pale, 1.2);
        for (const s of [-1, 1]) { tBox(g, -7, s * 13 - 4.8, 14, 9.6, 4, C.cup, L); fillEll(g, 0, s * 14.4, 4.2, 2.6, C.label); }
      }],
      beat: [46, false, 2, (g, L, v) => { for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, l = 5 + ((i * 7 + v * 5) % 4) * 3.4, u = Math.cos(a), n = Math.sin(a); stroke(g, [[u * 28, n * 28], [u * (28 + l), n * (28 + l)]], i % 2 ? C.label : C.deep, 3.4); } }],   // level bars round the feet
      bit: [28, false, 1, (g) => { g.scale(0.7, 0.7); note(g, 1, INK, 9); note(g, 1, C.pale, 4); }],
    },
    floor(o) {
      const k = o.s.beat ?? (o.t * 2) % 1, n = o.motion ? Math.floor(o.t * 2) & 1 : 0, z = o.motion ? 1.14 - 0.2 * k : 1; o.free('beat', n, o.p.x, o.p.y + 5 * o.gs, 0, o.gs * z, o.gs * z * 0.82, o.motion ? 0.75 - 0.4 * k : 0.55);
    },
    under() {},
    over(o) { o.body(() => { o.head(); o.at('cups', 0, 0, 0); }); },
    unlock: { hit: ['ring', 0, 0.8], bit: 'bit', upright: true },
  };
}

// ================================================================ Pop-up Book: opens in flight; a castle, a whale or a dragon springs up
{
  const C = { paper: '#fbf7e8', mint: '#7fe0b4', deep: '#2f9e78', sky: '#8fd0ff', leaf: '#cbe36a', navy: '#2d4a63', pale: '#e2fff2', stain: '#3f5a4e' };
  // paper cut-outs, upright, standing on y = 26
  const box = (x0, y0, x1, y1) => [[x0, y1], [x0, y0], [x1, y0], [x1, y1]];
  const FIG = [
    [   // castle
      [box(-9, -26, 9, 0), C.paper], [[[-14, -25], [0, -51], [14, -25]], C.sky],
      [[[-20, 26], [-20, -7], [-13, -7], [-13, -1], [-5, -1], [-5, -7], [5, -7], [5, -1], [13, -1], [13, -7], [20, -7], [20, 26]], C.mint],
      [box(-36, -8, -18, 26), C.paper], [[[-41, -7], [-27, -32], [-13, -7]], C.sky], [box(18, -8, 36, 26), C.paper], [[[13, -7], [27, -32], [41, -7]], C.sky],
    ],
    [   // whale
      [[[26, 4], [33, -10], [26, -27], [38, -21], [48, -30], [47, -14], [41, -4], [36, 13]], C.deep],
      [[[-44, 6], [-42, -10], [-31, -22], [-12, -27], [8, -21], [24, -8], [34, 3], [36, 14], [22, 25], [-28, 25], [-40, 18]], C.sky],
      [[[-43, 9], [-30, 15], [-8, 16], [6, 25], [-28, 25], [-40, 18]], C.paper],
      [[[-22, -29], [-32, -42], [-28, -50], [-20, -40], [-12, -51], [-8, -43], [-17, -29]], C.paper],
    ],
    [   // dragon
      [[[2, 2], [10, -44], [19, -31], [31, -39], [33, -23], [46, -23], [30, 6]], C.leaf],
      [[[-45, -24], [-34, -37], [-24, -36], [-17, -48], [-13, -34], [-6, -24], [-5, -8], [6, 0], [24, -3], [37, 8], [49, -4], [46, 14], [32, 26], [-16, 26], [-25, 12], [-22, -6], [-28, -16], [-43, -15]], C.mint],
      [[[-20, -8], [-12, -12], [-8, 2], [2, 12], [2, 26], [-14, 26], [-22, 12]], C.paper],
    ],
  ];
  const DETAIL = [
    (g) => { fillEll(g, 0, 16, 7, 10, C.navy); rect(g, -7, 16, 14, 10, C.navy); for (const x of [-27, 27]) rect(g, x - 2.4, 2, 4.8, 9, C.navy); rect(g, -2.2, -19, 4.4, 8, C.navy); },
    (g) => { fillEll(g, -29, -4, 3, 3.4, INK); fillEll(g, -30, -5, 1, 1, '#ffffff'); stroke(g, [[-43, 7], [-31, 8], [-25, 3]], INK, 2); stroke(g, [[2, 6], [10, 12], [18, 7]], C.deep, 3); },
    (g) => { fillEll(g, -31, -27, 2.6, 3, INK); stroke(g, [[-44, -20], [-32, -20]], INK, 1.6); for (const p of [[[10, -40], [14, 0]], [[31, -34], [22, 0]]]) stroke(g, p, C.deep, 1.8); for (const y of [2, 10, 18]) stroke(g, [[-18, y], [-4, y + 1]], C.deep, 1.6); },
  ];
  const BASE = [[-48, 24], [-20, 28], [0, 33], [20, 28], [48, 24], [48, 32], [20, 37], [0, 42], [-20, 37], [-48, 32]];
  const page = (g, s, w, h) => { tPoly(g, [[-9, 0], [-9 - h, s * w], [8 - h * 0.3, s * w], [9, 0]], C.paper, MID, 4.2); stroke(g, [[-7 - h * 0.6, s * w * 0.66], [5 - h * 0.2, s * w * 0.66]], C.mint, 1.6); };
  LOOKS2.popup = {
    art: { page, FIG }, col: C, life: 0.62,
    /** The book opens during its first 0.16 s in the air. */
    book: { half: 24, back: 0, band: 21, frames: 3, frame: (s, motion) => (s.age === undefined || !motion ? 2 : s.age < 0.07 ? 0 : s.age < 0.16 ? 1 : 2), draw(g, level, f) {
      if (f === 0) { tBox(g, -9, -6, 18, 12, 1.6, C.deep, MID); rect(g, 6.6, -4.4, 1.8, 8.8, C.paper); return; }
      const w = f === 1 ? 10 : 18; for (const s of [-1, 1]) page(g, s, w, f === 1 ? 4 : 1);
      if (f === 2) {   // what stands up along the fold
        for (const s of [-1, 1]) { tPoly(g, [[-6, s * 3], [-6, s * 9.5], [4, s * 6.2]], C.sky, MID, 3.6); } tPoly(g, [[-10, -4.4], [13, 0], [-10, 4.4]], C.mint, MID, 3.8);
        if (level > 1) stroke(g, [[-6, 0], [6, 0]], C.deep, 1.5); if (level > 2) { tPoly(g, [[13, 0], [18, -3.4], [18, 3.4]], C.leaf, MID, 3); }
      } else stroke(g, [[-9, 0], [9, 0]], C.deep, 2);
    } },
    hits: { fig: [3, (g, v) => {
      g.save(); g.translate(0, 2); g.lineJoin = 'round';
      for (const [c, w] of [[INK, 9], ['#ffffff', 5]]) { g.strokeStyle = c; g.lineWidth = w; outline(g, BASE); for (const [p] of FIG[v]) outline(g, p); }   // a white cut edge round the paper
      tPoly(g, BASE, C.paper, undefined, 2.4); stroke(g, [[0, 34], [0, 40]], INK, 1.4); for (const [p, c] of FIG[v]) tPoly(g, p, c, undefined, 2.4); DETAIL[v](g); g.restore();
    }] },
    glints: { fig: [3, (g, v) => { g.translate(0, 2); g.strokeStyle = C.mint; g.lineWidth = 6; for (const [p] of FIG[v]) outline(g, p); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 2.6; for (const [p] of FIG[v]) { poly(g, p); g.fill(); g.stroke(); } }] },
    place(put, q) {   // springs up from the floor, overshoots, folds away
      const k = q.k, up = !q.motion ? 1 : k < 0.2 ? (k / 0.2) * 1.18 : k < 0.32 ? 1.18 - ((k - 0.2) / 0.12) * 0.18 : k > 0.8 ? 1 - (k - 0.8) * 4 : 1, z = q.size * 0.675, foot = 38 * z; put('fig', q.seed % 3, q.x, q.y + 10.5 + foot * (1 - up) - 10.5 * (1 - up),   // never drawn past the blast (POP_RADIUS)
      0, z, z * Math.max(0.05, up), k > 0.8 ? q.fade * 0.8 : Math.max(q.fade, (1 - k) * 2 * q.fade));
    },
    mark(g, v) { g.scale(1, 0.72); for (let i = 0; i < 6; i++) { const a = i * 1.05 + v, d = 7 + rnd(i + v * 5) * 9; g.save(); g.translate(Math.cos(a) * d, Math.sin(a) * d); g.rotate(a * 2); rect(g, -2.6, -2, 5.2, 4, i % 2 ? C.stain : C.navy); g.restore(); } },
    parts: {
      wings: [50, false, 3, (g, L, v) => {   // folded, half open, open: pleated paper fans, swept back
        const R = [17, 24, 30][v], a0 = [2.75, 2.2, 1.75][v], a1 = 3.02, n = 5;
        for (const s of [-1, 1]) for (let i = n - 1; i >= 0; i--) { const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n, r = R * (1 - i * 0.09); tPoly(g, [[-2, s * 6], [-2 + Math.cos(a) * r, s * (5 + Math.sin(a) * r)], [-2 + Math.cos(b) * r * 0.9, s * (5 + Math.sin(b) * r * 0.9)]], i % 2 ? C.mint : C.paper, MID, 3.4); }
      }],
      crown: [18, true, 1, (g, L) => { const p = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, r = i % 2 ? 8 : 13.4; p.push([Math.cos(a) * r, Math.sin(a) * r]); } toon(g, (q) => { p.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.closePath(); q.moveTo(6, 0); q.arc(0, 0, 6, 0, TAU, true); }, C.mint, { cx: 0, cy: 0, rx: 13, ry: 13 }, L, 3.8); for (let i = 1; i < 16; i += 2) { const a = ((i - 1) / 16) * TAU; fillEll(g, Math.cos(a) * 9, Math.sin(a) * 9, 1.4, 1.4, i % 4 === 1 ? C.paper : C.sky); } }],   // a folded paper crown
      bit: [20, false, 1, (g) => { for (const s of [-1, 1]) page(g, s, 13, 2); }],
    },
    under(o) { const k = clamp01(o.s.streak), v = k > 0.75 ? 2 : k > 0.25 ? 1 : 0, beat = o.motion && v ? Math.sin(o.t * 11) * 0.09 : 0; o.body(() => o.at('wings', v, -3, 0, 0, 1, 1 + beat, 0.85)); },
    over(o) { o.body(() => { o.head(); if (o.pose.capOn) o.at('crown', 0, -1 + o.pose.capX, o.pose.capY); }); },
    unlock: { hit: ['fig', 0, 0], bit: 'bit' },
  };
}

// ================================================================ Library Cat: paw prints, one giant paw, and the cat along for the ride
{
  const C = { fur: '#a3bad4', deep: '#647c99', dark: '#33455a', pale: '#dbe9f7', collar: '#2fc4b2', hood: '#3f9fb0', cover: '#4f6f96', stain: '#3d4c60', page: PAGE };
  const TOES = [[-25, -5, 8, 10.5, -0.5], [-9.5, -20, 8.4, 11.4, -0.15], [9.5, -20, 8.4, 11.4, 0.15], [25, -5, 8, 10.5, 0.5]];
  const pad = (q) => { q.moveTo(0, 0); q.bezierCurveTo(12, 0, 24, 14, 21, 25); q.bezierCurveTo(18, 35, 8, 29, 0, 30); q.bezierCurveTo(-8, 29, -18, 35, -21, 25); q.bezierCurveTo(-24, 14, -12, 0, 0, 0); q.closePath(); };
  /** A flat paw print, toes to +x. */
  const print = (g, x, y, z, c, rot = 0) => { g.save(); g.translate(x, y); g.rotate(rot + Math.PI / 2); g.scale(z, z); g.translate(0, -6); g.fillStyle = c; g.beginPath(); pad(g); g.fill(); for (const [a, b, rx, ry, t] of TOES) fillEll(g, a, b, rx, ry, c, t); g.restore(); };
  LOOKS2.librarycat = {
    art: { print, pad, TOES }, col: C, life: 0.42,
    book: { half: 38, back: 18, band: 16, frames: 1, draw(g, level) {
      for (let i = 0; i < level + 1; i++) { const x = -19 - i * 11.5, y = i % 2 ? 6 : -6, z = 0.18 - i * 0.012; print(g, x, y, z * 1.55, INK); print(g, x, y, z, C.pale); }
      for (const s of [-1, 1]) tPoly(g, [[4, s * 4], [14, s * 9.6], [10.5, s * 1.5]], C.fur, MID, 4);   // the book has ears
      tBox(g, -9, -7.4, 19, 14.8, 2, C.cover, MID); rect(g, -5, -5, 11, 10, C.page); print(g, 0, 0, 0.13, C.dark); rect(g, -8.8, -7, 2, 14, C.collar);
    } },
    hits: { paw: [1, (g) => {
      g.translate(0, -3); g.beginPath(); pad(g); g.lineWidth = 13; g.strokeStyle = INK; g.stroke(); for (const [x, y, rx, ry, t] of TOES) fillEll(g, x, y, rx + 6.6, ry + 6.6, INK, t);   // fur first, pads on top
      g.lineWidth = 8.6; g.strokeStyle = C.fur; g.beginPath(); pad(g); g.stroke(); for (const [x, y, rx, ry, t] of TOES) fillEll(g, x, y, rx + 4.4, ry + 4.4, C.fur, t); fillEll(g, 0, 2, 17, 12, C.fur);
      toon(g, pad, C.dark, { cx: 0, cy: 16, rx: 21, ry: 15 }, undefined, 0.1); for (const [x, y, rx, ry, t] of TOES) tEll(g, x, y, rx - 1.4, ry - 1.6, C.dark, undefined, t, 0.1);
    }] },
    glints: { paw: [1, (g) => { g.translate(0, -3); g.strokeStyle = C.pale; g.lineWidth = 1.9; for (const [x, y, rx, ry, t] of TOES) { g.beginPath(); g.ellipse(x, y, rx + 4.4, ry + 4.4, t, Math.PI * 0.95, TAU + 0.15); g.stroke(); } g.beginPath(); g.moveTo(-26, 22); g.bezierCurveTo(-22, 40, -8, 34, 0, 34); g.bezierCurveTo(8, 34, 22, 40, 26, 22); g.stroke(); }] },
    place(put, q) { const u = q.motion ? Math.min(1, q.k / 0.2) : 1, z = q.size * (1.45 - 0.45 * u * u) * (q.k < 0.2 ? 1 : 1 + 0.05 * Math.max(0, 1 - (q.k - 0.2) * 8)); put('paw', 0, q.x, q.y, 0.12, z * 0.94, z * 0.94, q.fade * (0.35 + 0.65 * u)); },   // comes down from above and lands
    mark(g, v) { g.scale(1, 0.72); print(g, 0, 0, 0.36, C.stain, -Math.PI / 2 + (v ? 0.4 : -0.3)); },
    parts: {
      hood: [23, true, 1, (g, L) => {   // the ears belong to the hood: teal, wide apart
        for (const s of [-1, 1]) { tPoly(g, [[5.6, s * 6.4], [0, s * 20], [-9, s * 6]], C.hood, L, 4); tPoly(g, [[2, s * 9], [-0.6, s * 15.6], [-5, s * 8.4]], C.pale, L, 0.1); }
        toon(g, (q) => { q.moveTo(5.5, -8.8); q.quadraticCurveTo(-5, -13, -13, 0); q.quadraticCurveTo(-5, 13, 5.5, 8.8); q.quadraticCurveTo(0.5, 0, 5.5, -8.8); }, C.hood, { cx: -3, cy: 0, rx: 10, ry: 10 }, L);
      }],
      rider: [21, true, 2, (g, L, v) => {   // the helper cat, lying across the head: grey-blue, teal collar, closed eyes
        const tail = v ? [[-9, 1], [-15, 4], [-18, 0]] : [[-9, 1], [-14, -3], [-18, 1]]; line(g, tail, C.deep, 3.4, 3.6);
        for (const s of [-1, 1]) tEll(g, 5, s * 5.6, 3.4, 2.2, C.pale, L, 0, 3); tEll(g, -3, 0, 7.4, 6.2, C.fur, L, 0, 3.8); for (const x of [-6.5, -3]) stroke(g, [[x, -3.6], [x - 0.8, 0], [x, 3.6]], C.deep, 1.3);
        for (const s of [-1, 1]) tPoly(g, [[8, s * 3], [4.4, s * 8], [3.4, s * 2]], C.deep, L, 3); tEll(g, 7, 0, 5, 5, C.fur, L, 0, 3.6); stroke(g, [[2.6, -3.4], [1.9, 0], [2.6, 3.4]], C.collar, 1.8);
        for (const s of [-1, 1]) stroke(g, [[8.6, s * 1.2], [9.4, s * 2.3], [8.8, s * 3.4]], INK, 1.1); fillEll(g, 11.4, 0, 0.9, 1.2, INK);
      }],
      bit: [15, false, 1, (g) => { print(g, 0, 0, 0.36, INK); print(g, 0, 0, 0.26, C.pale); }],
    },
    under() {},
    over(o) { const { pose, t, motion } = o; o.body(() => { o.head(); o.at('hood', 0, 0, 0); o.at('rider', motion ? Math.floor(t * 2.4) & 1 : 0, -4 + pose.capX * 0.5, pose.capY * 0.5, motion ? Math.sin(t * 2.2) * 0.07 : 0, 0.92); }); },
    unlock: { hit: ['paw', 0, 0], bit: 'bit' },
  };
}

// ================================================================ Last Chapter: pages burning in white fire
{
  const C = { flame: '#ffffff', edge: '#a9dcff', page: '#f1efe4', char: '#3b4152', ash: '#8b93a6', coat: '#dbe4f2', coatDeep: '#7f8da8', stain: '#4a5060' };
  /** One tongue of white fire from (0, 0) toward -x, `l` long and `w` half wide. */
  const tongue = (g, x, y, rot, l, w, lw = 3.6) => {
    g.save(); g.translate(x, y); g.rotate(rot); const path = (z) => (q) => { q.moveTo(w * 0.7 * z, 0); q.quadraticCurveTo(0, -w * 1.5 * z, -l * 0.45 * z, -w * 0.5 * z); q.quadraticCurveTo(-l * 0.7 * z, -w * 0.2 * z, -l * z, -w * 0.7 * z); q.quadraticCurveTo(-l * 0.62 * z, w * 0.9 * z, -l * 0.3 * z, w * z); q.quadraticCurveTo(0, w * 1.3 * z, w * 0.7 * z, 0); q.closePath(); };
    toon(g, path(1), C.edge, { cx: 0, cy: 0, rx: 1, ry: 1 }, MID, lw); g.fillStyle = C.flame; g.beginPath(); path(0.66)(g); g.fill(); g.restore();
  };
  const scrap = (g, x, y, rot, z = 1) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(z, z); tPoly(g, [[-8, -6], [2, -7], [9, -5], [8, 6], [4, 3.6], [1, 7], [-3, 4], [-8, 6.4]], C.page, MID, 3.6 / z); stroke(g, [[-5, -3], [5, -3]], C.ash, 1.2); stroke(g, [[-5, 0], [3, 0]], C.ash, 1.2); stroke(g, [[8, 6], [4, 3.6], [1, 7], [-3, 4], [-8, 6.4]], C.char, 2); g.restore(); };
  const SWIRL = [0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * TAU, r = 39 - (i % 2) * 11; return [Math.cos(a) * r, Math.sin(a) * r, a]; });
  const curl = (g, a, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); for (let j = 0; j <= 8; j++) { const u = j / 8, r = 46 - u * 27, b = a + 0.36 + u * 1.15; if (j) g.lineTo(Math.cos(b) * r, Math.sin(b) * r); else g.moveTo(Math.cos(b) * r, Math.sin(b) * r); } g.stroke(); };
  const HEM = [[-30, -20], [-26, -14], [-31, -8], [-25, -3], [-32, 3], [-26, 9], [-31, 15], [-27, 20]];
  LOOKS2.lastchapter = {
    art: { tongue, scrap }, col: C, life: 0.55,
    book: { half: 31, back: 10, band: 16, frames: 3, draw(g, level, f) {
      const l = 12 + level * 5, j = [0, 3, -2][f];
      tongue(g, -5, -6, 0.2, l + j, 4.6); tongue(g, -5, 6, -0.2, l - j, 4.6); tongue(g, -8, 0, 0, l + 7 - j, 5.2);
      toon(g, (q) => { q.moveTo(12, -8); q.lineTo(12, 8); q.lineTo(-5, 8); q.lineTo(-2, 4.6); q.lineTo(-7, 2); q.lineTo(-3, -1); q.lineTo(-7, -4.4); q.lineTo(-4, -8); q.closePath(); }, C.page, { cx: 3, cy: 0, rx: 9, ry: 8 }, MID);
      stroke(g, [[-5, 8], [-2, 4.6], [-7, 2], [-3, -1], [-7, -4.4], [-4, -8]], C.char, 2.8); for (const y of [-4, 0, 4]) stroke(g, [[2, y], [9, y]], C.ash, 1.3);
    } },
    hits: { swirl: [1, (g) => { for (let i = 0; i < 6; i += 2) { curl(g, SWIRL[i][2], INK, 6.6); curl(g, SWIRL[i][2], C.edge, 3); } for (const [x, y, a] of SWIRL) scrap(g, x, y, a * 1.7 + 0.4, 1); }] },
    glints: { swirl: [1, (g) => { for (let i = 0; i < 6; i++) curl(g, SWIRL[i][2], C.edge, i % 2 ? 1.2 : 2); }] },
    place(put, q) { const u = q.motion ? q.k * q.k : 0.12, z = q.size * (1.12 - 0.72 * u); put('swirl', 0, q.x, q.y, q.angle + (q.motion ? q.k * 2.9 : 0), z, z, q.fade); },   // turns and closes in
    mark(g, v) { g.scale(1, 0.72); const p = []; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, r = (i % 2 ? 9 : 13) + rnd(i + v * 13) * 3; p.push([Math.cos(a) * r, Math.sin(a) * r]); } poly(g, p); g.fillStyle = C.stain; g.fill(); poly(g, p.map(([x, y]) => [x * 0.66, y * 0.66])); g.fillStyle = '#1d2029'; g.fill(); },
    parts: {   // v = 0..3 hearts lost: the hem burns shorter and more ragged, holes open
      coat: [38, true, 4, (g, L, v) => {
        const hem = HEM.map(([x, y], i) => [x + (i % 2 ? v * 3.4 : v * 0.6), y * (i % 2 ? 1 : 1 + v * 0.02)]);
        toon(g, (q) => { q.moveTo(8, -14); hem.forEach(([x, y]) => q.lineTo(x, y)); q.lineTo(8, 14); q.closePath(); }, C.coat, { cx: -10, cy: 0, rx: 21, ry: 20 }, L); stroke(g, hem, v ? C.char : C.coatDeep, 1.6 + v * 0.5);
        for (let i = 0; i < v; i++) { const [x, y] = [[-19, 10.5], [-18, -11.5], [-9, 15]][i]; tPoly(g, [[x - 3.6, y], [x, y - 3], [x + 3.4, y - 0.6], [x + 0.8, y + 3]], C.char, L, 1.6); }
      }],
      yoke: [23, true, 1, (g, L) => { for (const s of [-1, 1]) { toon(g, (q) => { q.moveTo(-9, s * 2); q.quadraticCurveTo(-11, s * 14, -2, s * 17); q.quadraticCurveTo(7, s * 16, 6, s * 9); q.quadraticCurveTo(-4, s * 8, -5, s * 2); q.closePath(); }, C.coat, { cx: -2, cy: s * 10, rx: 9, ry: 8 }, L, 4); stroke(g, [[-7, s * 10], [-1, s * 14], [4, s * 13]], C.coatDeep, 1.3); } }],
      fire: [22, false, 2, (g, L, v) => tongue(g, 6, 0, v ? 0.12 : -0.12, v ? 19 : 16, 5, 3.4)],
      glow: [44, false, 1, (g) => { g.globalAlpha = 0.07; for (let r = 42; r > 14; r -= 2) fillEll(g, 0, 0, r, r, r > 28 ? C.edge : C.flame); g.globalAlpha = 1; }],   // a soft pool of white light, added to the floor
      bit: [18, false, 1, (g) => scrap(g, 0, 0, 0.3, 1.1)],
    },
    floor(o) { const k = clamp01(o.s.heartsK ?? (o.s.lost || 0) / 3); if (k <= 0) return; const was = o.ctx.globalCompositeOperation; o.ctx.globalCompositeOperation = 'lighter'; o.free('glow', 0, o.p.x, o.p.y + 4 * o.gs, 0, o.gs * (0.8 + 0.25 * k), undefined, (0.2 + 0.8 * k) * (o.motion ? 0.9 + 0.1 * Math.sin(o.t * 8) : 1)); o.ctx.globalCompositeOperation = was; },
    under(o) {
      const v = Math.max(0, Math.min(3, Math.round(o.s.lost || 0))), { t, motion, pose } = o;
      o.body(() => {
        for (let i = 0; i < v; i++) { const s = i === 2 ? 0 : i ? 1 : -1; o.at('fire', motion ? (Math.floor(t * 9) + i) & 1 : 0, -23 + (s ? 0 : -2), s * 11, s * -0.16 + (motion ? Math.sin(t * 9 + i * 2) * 0.12 : 0), 0.6 + v * 0.16); }   // the hem burns, one flame per lost heart
        o.at('coat', v, pose.satX * 0.4, pose.satY * 0.4, 0, 0.86);
      });
    },
    over(o) { o.body(() => o.at('yoke', 0, 0, 0)); },
    unlock: { hit: ['swirl', 0, 1.6], bit: 'bit' },
  };
}
