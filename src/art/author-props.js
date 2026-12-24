// One prop for each chapter author (src/boss-names.js), so the four of a book, who share a body, can be told apart by outline.
// Each is drawn once, in the body's own coordinates (his eye at about 0, 0), INTO a sprite the rig already draws (src/art/authors.js): no extra
// drawImage. The eye is drawn after them, and none comes within 17 units of its middle. They change nothing but the picture: no hitbox, no timing.
import { TAU, INK, GOLD, LIGHT, tEll, tBox, tPoly, toon, fillEll, stroke, light, dark } from '../toon.js';

const LV = [Math.cos(LIGHT), Math.sin(LIGHT)], RED = '#ff4d5e', PAPER = '#fff1e2', CREAM = '#ffe0bd', ROSE = '#ff8fb0', PLUM = '#8a2f63', WOOD = '#c9763c', BRASS = '#d9a23c';
const shape = (g, pts, col, b, lw = 4.4) => toon(g, (q) => { q.moveTo(...pts[0]); for (const p of pts.slice(1)) p.length === 2 ? q.lineTo(...p) : p.length === 4 ? q.quadraticCurveTo(...p) : q.bezierCurveTo(...p); q.closePath(); }, col, { cx: b[0], cy: b[1], rx: b[2], ry: b[3] }, LV, lw);
/** A cord or stem with an ink edge. */
const cord = (g, pts, col, w, ink = 4) => { for (const [c, t] of [[INK, w + ink], [col, w]]) { g.strokeStyle = c; g.lineWidth = t; g.lineCap = 'round'; g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) p.length === 2 ? g.lineTo(...p) : p.length === 4 ? g.quadraticCurveTo(...p) : g.bezierCurveTo(...p); g.stroke(); } };
const at = (g, x, y, a, fn, s = 1) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); fn(g); g.restore(); };
const heart = (g, x, y, s, col) => at(g, x, y, 0, (q) => { q.fillStyle = col; q.beginPath(); q.moveTo(0, 6); q.bezierCurveTo(-11, -2, -5, -9, 0, -4); q.bezierCurveTo(5, -9, 11, -2, 0, 6); q.fill(); }, s);

export const PROPS = {
  // ---- The Night Shift: on the spine of the ledger
  1: ['hair pinned up with two date stamps', (g) => {
    for (const s of [-1, 1]) at(g, s * 5, -58, s * 0.95, (q) => { tBox(q, -3.5, -34, 7, 30, 3, WOOD, LV); tBox(q, -10, -42, 20, 9, 2.5, CREAM, LV); tBox(q, -10, -49, 20, 8, 1.5, RED, LV); });
    tEll(g, 0, -45, 23, 13, PLUM, LV); tEll(g, 0, -61, 17, 13, PLUM, LV); tEll(g, 0, -75, 10, 9, PLUM, LV);
    for (const [y, w] of [[-43, 14], [-60, 10]]) { g.strokeStyle = light(PLUM, 0.35); g.lineWidth = 2; g.beginPath(); g.arc(0, y - 6, w, 0.4, 2.7); g.stroke(); }
  }],
  2: ['a night cap', (g) => {
    shape(g, [[-25, -40], [-26, -74, 2, -86], [34, -96, 52, -70], [60, -52, 52, -34], [44, -36, 42, -48], [38, -64, 25, -40]], '#8d5bb0', [8, -62, 32, 24]);
    for (const [x, y] of [[-12, -58], [4, -72], [10, -54], [27, -76], [42, -64]]) tPoly(g, Array.from({ length: 8 }, (_, i) => { const r = i % 2 ? 2 : 5, a = i * TAU / 8; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }), '#ffe08a', LV, 0.1);
    tBox(g, -28, -47, 56, 11, 5, '#c79be0', LV); for (const d of [-5, 0, 5]) cord(g, [[48, -33], [48 + d, -20]], '#ffe08a', 3, 3); tEll(g, 48, -34, 5.4, 5, '#ffe08a', LV, 0, 3.4);
  }],
  4: ['a scholar’s square cap', (g) => {
    shape(g, [[-20, -58], [20, -58], [20, -38], [0, -32, -20, -38]], dark('#5c2f6b', 0.25), [0, -46, 20, 12]);
    tPoly(g, [[-44, -66], [0, -84], [44, -66], [0, -49]], '#7b3f8c', LV); cord(g, [[0, -66], [-34, -60], [-36, -42]], GOLD, 3); tPoly(g, [[-41, -44], [-31, -44], [-29, -28], [-43, -28]], GOLD, LV, 3.4); fillEll(g, 0, -66, 4, 2.6, GOLD);
  }],
  7: ['a tear-off calendar for a hat', (g) => {
    at(g, 0, -62, -0.08, (q) => {
      tBox(q, -22, -24, 48, 50, 3, dark(PAPER, 0.25), LV); tBox(q, -25, -28, 48, 50, 3, PAPER, LV); tBox(q, -25, -30, 48, 16, 3, RED, LV);
      for (const x of [-14, 12]) { cord(q, [[x, -36], [x, -26]], GOLD, 3); } stroke(q, [[-13, -5], [11, 13]], '#c4213c', 6); stroke(q, [[11, -5], [-13, 13]], '#c4213c', 6);
    });
    at(g, -42, -58, -0.5, (q) => { tPoly(q, [[-9, -10], [8, -11], [10, 9], [-8, 10]], PAPER, LV, 3.6); stroke(q, [[-4, -3], [4, -4]], RED, 2.6); });
  }],
};
/** Whose props hang on which body: the prop number is the chapter's wing. */
const BODY = { 'author-night': [1, 7], 'author-sunken': [11, 17], 'author-horror': [19, 22], 'author-western': [24, 27], 'author-green': [29, 32], 'author-clock': [34, 37], 'author-draft': [39, 42] };
/** The prop of this body in this wing, 0 = none (endless, the lost chapters, a body in somebody else's chapter). */
export const propFor = (kind, wing) => (PROPS[wing] && BODY[kind] && wing >= BODY[kind][0] && wing <= BODY[kind][1] ? wing : 0);
/** The box each body's prop needs, [x0, y0, x1, y1] round his middle (with the sprite it is drawn into). */
export const PROP_BOX = { night: [-60, -112, 60, 48], ring: [-96, -62, 66, 50], sunken: [-64, -110, 64, -14], horror: [-56, -122, 56, 40], western: [-65, -116, 65, 47], green: [-68, -122, 68, -26], clock: [-76, -118, 76, -26], draft: [-76, -106, 62, 28] };
export const PROP_TOP = 120;   // none reaches higher over his middle than this (before his 1.2x)
export const drawProp = (g, n) => { PROPS[n]?.[1](g); };
