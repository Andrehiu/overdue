// The Harbourmaster in the toon style: three looks to choose from. Same box as the old ship (208 px wide, sails to 90 px over the keel).
import { TAU, INK, GOLD, LIGHT, tEll, tBox, tPoly, toon, fillEll, stroke, light, dark } from '../toon.js';
import { part, lay, eye, barnacle } from './authors.js';
const LV = [Math.cos(LIGHT), Math.sin(LIGHT)], PAPER = '#fff1e2', LINE = '#c98a86', RED = '#e0344a', PINK = '#ffb3c1', DEEP = '#8f1d3e';
const shape = (g, pts, col, b, lw = 4.4) => toon(g, (q) => { q.moveTo(...pts[0]); for (const p of pts.slice(1)) p.length === 2 ? q.lineTo(...p) : p.length === 4 ? q.quadraticCurveTo(...p) : q.bezierCurveTo(...p); q.closePath(); }, col, { cx: b[0], cy: b[1], rx: b[2], ry: b[3] }, LV, lw);
const curve = (g, pts, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) p.length === 2 ? g.lineTo(...p) : g.quadraticCurveTo(...p); g.stroke(); };
const cord = (g, pts, col, w, ink = 4) => { curve(g, pts, INK, w + ink); curve(g, pts, col, w); };
const writing = (g, x0, x1, y, n, gap, tilt = 0, col = LINE) => { for (let i = 0; i < n; i++) stroke(g, [[x0, y + i * gap], [i % 3 === 2 ? (x0 + x1) / 2 : x1, y + i * gap + tilt]], col, 2); };
const anchor = (g, x, y, s) => { g.save(); g.translate(x, y); g.scale(s, s); for (const [c, w] of [[INK, 9], [GOLD, 4.6]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.arc(0, -13, 4, 0, TAU); g.moveTo(0, -9); g.lineTo(0, 12); g.moveTo(-7, -4); g.lineTo(7, -4); g.moveTo(-12, 3); g.quadraticCurveTo(-10, 13, 0, 13); g.quadraticCurveTo(10, 13, 12, 3); g.stroke(); } g.restore(); };
/** Blue versions of A. hull, sail (lit half), fold (shaded half), line = writing on it, crease, stripe, mark = the bar on a sail, flag, band = the cap's, lid. */
const TONE = {
  A1: { hull: '#2b4a86', sail: '#fff1d8', fold: '#e6cfa6', line: '#7f93b8', crease: '#7fa0dc', stripe: '#ffc55a', mark: '#2b4a86', flag: '#ffc55a', band: '#22386b', lid: '#4a70b8' },
  A2: { hull: '#3f86c9', sail: '#a9d8f5', fold: '#5fa3da', line: '#3f78ad', crease: '#bfe4ff', stripe: '#ffd27a', mark: '#ffd27a', flag: '#ffc55a', band: '#22508c', lid: '#5a9ddc' },
  A3: { hull: '#3565b0', sail: '#fff1d8', fold: '#4b86cf', line: '#7f93b8', crease: '#8fb4ee', stripe: '#e0344a', mark: '#fff1d8', flag: '#e0344a', band: '#22386b', lid: '#5585cf' },
};
/** A sprite with a pale line and an ink line round its outline, so he stands out on blue water: one sprite, no extra drawing in play. */
const rimmed = (key, box, draw) => part(key, box, (g) => {
  const [x0, y0, x1, y1] = box, ring = (r, col) => part(`${key}|${col}`, box, (q) => { const b = part(`${key}|raw`, box, draw); for (let i = 0; i < 24; i++) q.drawImage(b, x0 + Math.cos(i / 24 * TAU) * r, y0 + Math.sin(i / 24 * TAU) * r, x1 - x0, y1 - y0); q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(x0, y0, x1 - x0, y1 - y0); });
  lay(g, ring(4.4, INK)); lay(g, ring(2.7, '#fff3d6')); lay(g, part(`${key}|raw`, box, draw));
});
/** His peaked cap; pivot = the middle of the peak, right over the eye. */
const cap = (band = DEEP) => (band === DEEP ? part : rimmed)(`au|harbour|cap${band}`, [-50, -50, 50, 18], (g) => {
  shape(g, [[-25, -12], [-46, -26, -34, -36], [0, -46, 34, -36], [46, -26, 25, -12]], '#fff6ea', [0, -26, 36, 14]);
  shape(g, [[-26, -15], [0, -22, 26, -15], [27, -2], [0, -9, -27, -2]], band, [0, -10, 26, 7]); curve(g, [[-24, -6], [0, -13, 24, -6]], GOLD, 2.6);
  anchor(g, 0, -23, 0.62); shape(g, [[-31, 0], [0, -14, 31, 0], [24, 9, 0, 4], [-24, 9, -31, 0]], band === DEEP ? '#3a1828' : '#16213f', [0, -2, 28, 6]); curve(g, [[-20, -2], [0, -9, 16, -4]], band === DEEP ? '#b06a86' : '#7f9bd0', 2.4);
});
const HULL = {
  // A: today's folded flagship, properly inked
  A(g, T = { hull: PINK, sail: PINK, fold: '#f08a9e', line: LINE, crease: '#c9607a', stripe: RED, mark: RED, flag: RED }) {
    for (const [mx, top] of [[-40, -80], [42, -68]]) {
      cord(g, [[mx, 0], [mx, top - 8]], '#c9763c', 4.4); shape(g, [[mx + 3, top], [mx + 38, -44, mx + 54, -14], [mx + 28, -8, mx + 3, -14]], T.sail, [mx + 24, -36, 24, 32]); shape(g, [[mx - 3, top + 4], [mx - 26, -46, mx - 42, -14], [mx - 22, -9, mx - 3, -14]], T.fold, [mx - 20, -34, 18, 28]);
      writing(g, mx + 9, mx + 26, -44, 4, 7, 2, T.line); stroke(g, [[mx - 32, -20], [mx - 8, -20]], T.mark, 4);
    }
    shape(g, [[1, -34], [1, -62], [26, -54], [1, -44]], T.flag, [10, -53, 12, 8], 3.6);
    shape(g, [[-104, -8], [-52, -2], [0, -10], [52, -2], [104, -8], [92, 14, 76, 30], [0, 34, -76, 30], [-92, 14, -104, -8]], T.hull, [0, 12, 90, 20]);
    g.save(); g.beginPath(); g.moveTo(-102, -6); g.lineTo(-52, 0); g.lineTo(0, -8); g.lineTo(52, 0); g.lineTo(102, -6); g.lineTo(76, 28); g.lineTo(-76, 28); g.clip(); g.fillStyle = T.stripe; g.fillRect(-104, 5, 208, 9); g.fillStyle = 'rgba(20,16,50,0.2)'; g.beginPath(); g.moveTo(-104, -8); g.lineTo(-40, 32); g.lineTo(-104, 32); g.fill(); g.beginPath(); g.moveTo(104, -8); g.lineTo(40, 32); g.lineTo(104, 32); g.fill(); g.restore();
    for (const s of [-1, 1]) { stroke(g, [[s * 98, -5], [s * 42, 29]], T.crease, 2.4); fillEll(g, s * 58, 20, 3.6, 3.6, INK); fillEll(g, s * 58, 20, 2, 2, GOLD); }
  },
  // B: the harbour ledger. A shut book for a hull, a page of his own rules for a sail
  B(g) {
    cord(g, [[0, 0], [0, -84]], '#c9763c', 5); cord(g, [[-58, -76], [58, -76]], '#c9763c', 4.4); shape(g, [[2, -84], [30, -96, 52, -84], [40, -80, 48, -72], [26, -82, 2, -74]], RED, [26, -82, 22, 8], 3.6);
    shape(g, [[-56, -74], [0, -70, 56, -74], [70, -42, 60, -10], [0, -20, -60, -10], [-70, -42, -56, -74]], PAPER, [0, -42, 60, 32]);
    for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) stroke(g, [[s * 34, -62 + i * 9], [s * (i === 2 ? 44 : 54), -62 + i * 9]], i === 1 ? RED : LINE, i === 1 ? 3.4 : 2.2); }
    shape(g, [[-88, -8], [84, -8], [104, -10, 104, 0], [98, 30, 78, 32], [-84, 32], [-104, 30, -104, 12], [-104, -6, -88, -8]], '#b8407e', [0, 12, 98, 20]);   // back cover and spine
    shape(g, [[-74, -1], [94, -1], [88, 14, 78, 23], [-74, 23]], PAPER, [6, 11, 82, 11], 3.4); for (const y of [4, 9, 14, 19]) stroke(g, [[-70, y], [88 - (y - 4) * 0.7, y]], LINE, 1.5);
    for (const x of [-92, -82]) stroke(g, [[x, -3], [x, 27]], GOLD, 3); barnacle(g, -60, 27, 8, 0.1); barnacle(g, -46, 29, 6, -0.1); barnacle(g, 62, 27, 7, 0.15);
    shape(g, [[30, 20], [44, 20], [45, 44], [37, 38], [29, 45]], RED, [37, 32, 7, 12], 3.4);
  },
  // C: his own launch. A round tug whose funnel is a rubber stamp
  C(g) {
    for (const [x, y, r] of [[70, -86, 8], [58, -78, 10]]) tEll(g, x, y, r, r * 0.86, '#f3d3cc', LV);
    tBox(g, 40, -58, 12, 40, 3, '#c9763c', LV); tEll(g, 46, -62, 13, 10, RED, LV); tBox(g, 32, -26, 28, 18, 3, DEEP, LV); stroke(g, [[34, -20], [58, -20]], GOLD, 3.4);
    cord(g, [[-62, -6], [-62, -66]], '#c9763c', 4); shape(g, [[-60, -66], [-34, -60], [-60, -48]], RED, [-50, -58, 12, 8], 3.6);
    tBox(g, -36, -54, 66, 54, 6, '#ffd9a0', LV); g.strokeStyle = '#c9763c'; g.lineWidth = 2.6; g.beginPath(); g.roundRect(-30, -48, 54, 46, 4); g.stroke();
    shape(g, [[-104, -18], [-60, -2, 0, -2], [60, -2, 104, -22], [104, 18, 70, 32], [0, 36, -70, 32], [-104, 20, -104, -18]], '#c4324a', [0, 12, 96, 22]);
    curve(g, [[-96, -6], [-50, 9, 0, 9], [50, 9, 96, -9]], PAPER, 6); for (const s of [-1, 1]) { tEll(g, s * 66, 19, 11, 11, INK, LV, 0, 3); g.strokeStyle = '#7a5560'; g.lineWidth = 3; g.beginPath(); g.arc(s * 66, 19, 7, 0, TAU); g.stroke(); }
    for (const [c, w] of [[INK, 17], ['#e8b56a', 11.6]]) curve(g, [[-44, 14], [-26, 32, 0, 16], [26, 32, 44, 14]], c, w); for (let i = -5; i <= 5; i++) if (i) stroke(g, [[i * 7 - 2, 22 - Math.abs(i) * 0.6 - 3], [i * 7 + 2, 27 - Math.abs(i) * 0.6]], '#8f4f22', 2.4);
  },
};
const FACE = { A: { y: 10, s: 1.12, col: '#e4798f', capY: -20 }, B: { y: -38, s: 1.36, col: '#b8407e', capY: -27 }, C: { y: -24, s: 1.22, col: '#c4324a', capY: -22 } };
const c = { p: 1, move: 'idle', motion: true, time: 0, look: 0, flash: false, lit: false, stun: 0, dead: false };
export function drawHarbourLook(ctx, look, o) {   // o = { flip, aim, time, phase, lit }
  const T = TONE[look], f = T ? FACE.A : FACE[look], d = o.flip ? -1 : 1, bob = Math.sin((o.time || 0) * 2) * 1.5, ey = o.flip && T ? -5 : d * f.y;
  ctx.save(); ctx.translate(0, d * -12 + bob);
  if (!o.lit) lay(ctx, T ? rimmed(`au|harbour|${look}`, [-114, -108, 114, 52], (g) => HULL.A(g, T)) : part(`au|harbour|${look}`, [-112, -108, 112, 52], (g) => HULL[look](g)), 0, 0, 0, 1, d);
  c.g = ctx; c.look = o.aim || 0; c.time = o.time || 0; c.p = o.phase || 1; c.lit = !!o.lit; eye(c, 0, ey, { s: f.s, col: T ? T.lid : f.col, iris: '#ff8a3d' });
  if (!o.lit) lay(ctx, cap(T ? T.band : undefined), 0, ey + (o.flip && T ? -17 : f.capY), -0.06, look === 'B' ? 0.95 : o.flip && T ? 0.74 : 0.85); ctx.restore();
}
