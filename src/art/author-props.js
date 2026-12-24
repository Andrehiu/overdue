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
};
/** Whose props hang on which body: the prop number is the chapter's wing. */
const BODY = { 'author-night': [1, 7], 'author-sunken': [11, 17], 'author-horror': [19, 22], 'author-western': [24, 27], 'author-green': [29, 32], 'author-clock': [34, 37], 'author-draft': [39, 42] };
/** The prop of this body in this wing, 0 = none (endless, the lost chapters, a body in somebody else's chapter). */
export const propFor = (kind, wing) => (PROPS[wing] && BODY[kind] && wing >= BODY[kind][0] && wing <= BODY[kind][1] ? wing : 0);
/** The box each body's prop needs, [x0, y0, x1, y1] round his middle (with the sprite it is drawn into). */
export const PROP_BOX = { night: [-60, -112, 60, 48], ring: [-96, -62, 66, 50], sunken: [-64, -110, 64, -14], horror: [-56, -122, 56, 40], western: [-65, -116, 65, 47], green: [-68, -122, 68, -26], clock: [-76, -118, 76, -26], draft: [-76, -106, 62, 28] };
export const PROP_TOP = 120;   // none reaches higher over his middle than this (before his 1.2x)
export const drawProp = (g, n) => { PROPS[n]?.[1](g); };
