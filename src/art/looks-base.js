// What the first three build looks (looks.js) and the combo looks (looks-combo.js) share: their colours, small shapes and floor marks.
import { TAU, GOLD, toon, tPoly, fillEll, stroke } from '../toon.js';

/** Every colour the player's side uses here (test: none is an enemy hue). */
export const LOOK_COL = {
  ink: '#8f62ff', inkDeep: '#5236c4', inkPale: '#d9c8ff', inkStain: '#3d2aa0',
  zap: '#c8ff4d', zapDeep: '#5f9a22', zapPale: '#f4ffd0', scorch: '#3f6a1c',
  gold: GOLD, quill: '#fdf6e0', steel: '#cfe0ff', cloak: '#6a47d6', spike: '#86b832', coat: '#3a62c8', cut: '#a98a2e', page: '#f3ead2',
};
const C = LOOK_COL, MID = [0, 0];

export const rnd = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };   // fixed "random" per index
/** Several circles as one outlined blob. */
export const blobs = (list) => (q) => { for (const [x, y, r] of list) { q.moveTo(x + r, y); q.arc(x, y, r, 0, TAU); } };
/** Points of a spiky star: n spikes between radii r0 and r1, uneven by `seed`. */
export function spikes(n, r0, r1, seed) {
  const p = [];
  for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU + (rnd(seed + i) - 0.5) * 0.16, r = i % 2 ? r0 : r1 * (0.72 + 0.28 * rnd(seed + i * 3)); p.push([Math.cos(a) * r, Math.sin(a) * r]); }
  return p;
}
/** A quill facing +x: gold nib in front, pale feather behind. */
export function quill(g, len, w) {
  const h = len / 2;
  toon(g, (q) => { q.moveTo(h * 0.35, 0); q.quadraticCurveTo(-h * 0.1, -w * 1.25, -h, -w * 0.7); q.lineTo(-h * 0.72, 0); q.lineTo(-h, w * 0.7); q.quadraticCurveTo(-h * 0.1, w * 1.25, h * 0.35, 0); }, C.quill, { cx: -h * 0.3, cy: 0, rx: h * 0.7, ry: w }, MID, 4);
  stroke(g, [[-h * 0.75, 0], [h * 0.4, 0]], C.cut, 1.3);
  tPoly(g, [[h * 0.25, -w * 0.55], [h, 0], [h * 0.25, w * 0.55]], GOLD, MID, 3.4);
}

/** Floor marks: flat, dull, no outline: scenery, not a warning. */
export const MARK = {
  ink(g, v) {
    const l = [[0, 0, 9]]; for (let i = 0; i < 6; i++) { const a = i * 1.05 + v, r = 8 + rnd(i + v * 9) * 5; l.push([Math.cos(a) * r, Math.sin(a) * r, 3 + rnd(i + v) * 3]); }
    g.scale(1, 0.72); g.fillStyle = C.inkStain; g.beginPath(); blobs(l)(g); g.fill(); fillEll(g, -3, -3.5, 4, 1.8, C.inkDeep, -0.3);
  },
  zap(g, v) {
    g.scale(1, 0.72); g.lineJoin = 'miter';
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + v; stroke(g, [[0, 0], [Math.cos(a + 0.3) * 7, Math.sin(a + 0.3) * 7], [Math.cos(a) * 11, Math.sin(a) * 11], [Math.cos(a + 0.2) * 17, Math.sin(a + 0.2) * 17]], C.scorch, 2.6); }
  },
  crit(g, v) { for (const o of [-4, 4]) { g.fillStyle = C.cut; g.beginPath(); g.moveTo(-16, o + v * 2); g.quadraticCurveTo(0, o - 3, 16, o); g.quadraticCurveTo(0, o + 0.5, -16, o + v * 2); g.fill(); } },
};
