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
//  unlock       { hit: [name, variant, spin], bit: part name }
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
    col: C, life: 0.34,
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
    col: C, life: 0.5,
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
    unlock: { hit: ['crack', 0, 0], bit: 'bit' },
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
    unlock: { hit: ['half', 0, 3.14], bit: 'bit' },
  };
}

// ================================================================ Dewey: folded paper birds
{
  const C = { paper: '#f1fbf8', fold: '#8fdcd6', deep: '#3f9d97', pale: '#d6fffa', stain: '#3b625f', stainLit: '#6f9a95' };
  /** A folded crane from above, beak to +x. f = 0 wings out, 1 swept, 2 back. */
  const crane = (g, f, z = 1) => {
    g.save(); g.scale(z, z); const [wx, wy] = [[-3, 17], [-8, 14.5], [-13, 10]][f];
    tPoly(g, [[-6, -2.6], [-19, -4.6], [-15, 0], [-19, 4.6], [-6, 2.6]], C.fold, MID, 4 / z);
    for (const s of [-1, 1]) { tPoly(g, [[7, 0], [wx, s * wy], [-8, 0]], C.paper, MID, 4 / z); poly(g, [[-1, 0], [wx, s * wy], [-8, 0]]); g.fillStyle = C.fold; g.fill(); }
    tPoly(g, [[-8, 0], [4, -3.2], [18, 0], [4, 3.2]], C.paper, MID, 3.4 / z); stroke(g, [[-6, 0], [11, 0]], C.deep, 1.2); g.restore();
  };
  const spot = (q, i, n) => {   // round the target, then down onto it
    const dive = q.motion ? Math.max(0, (q.k - 0.55) / 0.45) : 0, a = (i / n) * TAU + (q.motion ? q.k * 5.2 : 0.5), r = 37 * q.size * (1 - dive * 0.86); return [q.x + Math.cos(a) * r, q.y + Math.sin(a) * r * 0.92, dive > 0 ? a + Math.PI : a + 1.75];
  };
  LOOKS2.dewey = {
    col: C, life: 0.5,
    book: { half: 28, back: 7, band: 21, frames: 3, draw(g, level, f) { crane(g, f, 1); for (let i = 1; i < level; i++) { g.save(); g.translate(-25, i === 1 ? -9 : 9); crane(g, (f + i) % 3, 0.42); g.restore(); } } },
    hits: { bird: [2, (g, v) => crane(g, v * 2, 1.15), 26] },
    glints: { bird: [2, (g, v) => { g.strokeStyle = C.pale; g.lineWidth = 1.7; const [wx, wy] = v ? [-15, 11.5] : [-3.5, 19.5]; g.beginPath(); g.moveTo(-3, 0); g.lineTo(wx, -wy); g.lineTo(21, 0); g.lineTo(wx, wy); g.closePath(); g.stroke(); }] },
    place(put, q) { const n = q.level > 2 ? 5 : 4; for (let i = 0; i < n; i++) { const [x, y, a] = spot(q, i, n); put('bird', q.motion ? (q.k > 0.55 ? 1 : Math.floor(q.k * 14 + i) & 1) : 0, x, y, a, q.size * 0.72, q.size * 0.72, q.k < 0.88 ? q.fade / Math.max(0.01, q.k < 0.6 ? 1 : (1 - q.k) / 0.4) : q.fade); } },
    mark(g, v) { g.scale(1, 0.72); g.rotate(v ? 0.6 : -0.7); poly(g, [[9, 0], [-3, -9], [-8, 0], [-3, 9]]); g.fillStyle = C.stain; g.fill(); poly(g, [[9, 0], [-3, -9], [-3, 0]]); g.fillStyle = C.stainLit; g.fill(); },
    parts: {
      bird: [24, false, 3, (g, L, v) => crane(g, v, 0.86)],
      ruff: [21, true, 1, (g, L) => { for (let i = 0; i < 9; i++) { const a = 1.05 + i * 0.523, u = Math.cos(a), v = Math.sin(a), p = (r, w) => [u * r * 0.82 - v * w, v * r + u * w]; tPoly(g, [p(6.5, -4), p(16.5, 0), p(6.5, 4)], i % 2 ? C.fold : C.paper, L, 3.6); } }],   // a collar of folded points
    },
    under() {},
    over(o) {   // perched on the shoulders; they lift off ahead of the throw and settle again
      const { pose, t, motion } = o, fly = Math.max(0, pose.armX) / 8;
      o.body(() => {
        o.at('ruff', 0, 0, 0);
        for (const s of [-1, 1]) { const up = fly * (s > 0 ? 1 : 0.7), v = up > 0.08 ? Math.floor(t * 18 + (s > 0)) % 2 : 2, bob = motion ? Math.sin(t * 6 + s) * 0.06 : 0; o.at('bird', v, -2 + up * 24, s * (13.5 + up * 7), s * (0.32 - up * 0.3) + bob, 0.86 + up * 0.2); }
      });
    },
    unlock: { hit: ['bird', 0, 0.5], bit: 'bird' },
  };
}
