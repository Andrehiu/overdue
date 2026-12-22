// For the fit tests: a stub canvas that remembers every filled or clipped shape in world px, so "inside the drawn shape" can be compared with "the rules say hit".
import { stubCanvas } from './art-stub.mjs';

export const stub = stubCanvas();   // sprites are drawn on this one; nothing on them is measured
const TAU = Math.PI * 2;

/** A 2D context that keeps the current transform and path. shapes = [{ fill, loops: [[x, y]...] }] in the order they were filled. */
export function traceCtx() {
  let m = [1, 0, 0, 1, 0, 0], loops = [], at = null; const stack = [], shapes = [], images = [];
  const P = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]], mul = (n) => { m = [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]]; };
  const to = (x, y) => { if (!loops.length) loops.push([]); loops.at(-1).push(P(x, y)); at = [x, y]; }, move = (x, y) => { loops.push([P(x, y)]); at = [x, y]; };
  const ell = (x, y, rx, ry, rot, a, b, ccw) => {
    if (rx < 0 || ry < 0) throw new Error('negative radius');
    let d = b - a; if (Math.abs(d) >= TAU - 1e-9) d = ccw ? -TAU : TAU; else { d = ((d % TAU) + TAU) % TAU; if (ccw && d) d -= TAU; }
    const n = Math.max(8, Math.ceil(Math.abs(d) * 24)), c = Math.cos(rot), s = Math.sin(rot);
    for (let i = 0; i <= n; i++) { const q = a + d * i / n, u = Math.cos(q) * rx, v = Math.sin(q) * ry; to(x + u * c - v * s, y + u * s + v * c); }
  };
  const g = {
    count: { drawImage: 0 }, shapes, images, globalAlpha: 1, fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, canvas: { width: 1688, height: 780 },
    save() { stack.push([m, g.globalAlpha, g.fillStyle, g.strokeStyle, g.lineWidth]); }, restore() { [m, g.globalAlpha, g.fillStyle, g.strokeStyle, g.lineWidth] = stack.pop(); },
    translate(x, y) { mul([1, 0, 0, 1, x, y]); }, scale(x, y) { mul([x, 0, 0, y, 0, 0]); }, rotate(a) { mul([Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]); }, transform(...n) { mul(n); }, setTransform(...n) { m = n; },
    beginPath() { loops = []; at = null; }, closePath() { if (loops.length) loops.push([]); }, moveTo: move, lineTo: to,
    arc(x, y, r, a, b, ccw) { ell(x, y, r, r, 0, a, b, ccw); }, ellipse: ell,
    rect(x, y, w, h) { move(x, y); to(x + w, y); to(x + w, y + h); to(x, y + h); loops.push([]); },
    roundRect(x, y, w, h, r) { r = Math.min(Array.isArray(r) ? r[0] : r || 0, w / 2, h / 2); loops.push([]); for (const [cx, cy, a] of [[x + w - r, y + r, -TAU / 4], [x + w - r, y + h - r, 0], [x + r, y + h - r, TAU / 4], [x + r, y + r, TAU / 2]]) ell(cx, cy, r, r, 0, a, a + TAU / 4); loops.push([]); },
    quadraticCurveTo(a, b, x, y) { const [px, py] = at; for (let i = 1; i <= 8; i++) { const t = i / 8, u = 1 - t; to(u * u * px + 2 * u * t * a + t * t * x, u * u * py + 2 * u * t * b + t * t * y); } },
    bezierCurveTo(a, b, c, d, x, y) { const [px, py] = at; for (let i = 1; i <= 10; i++) { const t = i / 10, u = 1 - t; to(u ** 3 * px + 3 * u * u * t * a + 3 * u * t * t * c + t ** 3 * x, u ** 3 * py + 3 * u * u * t * b + 3 * u * t * t * d + t ** 3 * y); } },
    fill() { shapes.push({ fill: String(g.fillStyle), alpha: g.globalAlpha, loops: loops.filter((l) => l.length > 2) }); },
    drawImage(c, x = 0, y = 0, w = 0, h = 0) { if (!(c.width > 0)) throw new Error('empty canvas'); g.count.drawImage++; images.push({ c, at: P(0, 0), box: [P(x, y), P(x + w, y + h)] }); },
    measureText: (s) => ({ width: String(s).length * 6 }), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }),
    getTransform: () => ({ a: m[0], b: m[1], c: m[2], d: m[3], e: m[4], f: m[5] }),
  };
  for (const k of ['stroke', 'clip', 'fillRect', 'strokeRect', 'clearRect', 'fillText', 'strokeText', 'setLineDash']) g[k] = () => {};
  return g;
}
/** Non-zero winding rule, like fill(). */
export function inside({ loops }, x, y) {
  let w = 0;
  for (const l of loops) for (let i = 0; i < l.length; i++) { const [x0, y0] = l[i], [x1, y1] = l[(i + 1) % l.length]; if ((y0 <= y) !== (y1 <= y)) { const c = (x1 - x0) * (y - y0) - (x - x0) * (y1 - y0); if (y1 > y0 ? c > 0 : c < 0) w += y1 > y0 ? 1 : -1; } }
  return w !== 0;
}
const toEdge = ({ loops }, x, y) => { let best = 1e9; for (const l of loops) for (let i = 0; i < l.length; i++) { const [ax, ay] = l[i], [bx, by] = l[(i + 1) % l.length], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t)); } return best; };
/**
 * Sample every `step` px in box [x0, y0, x1, y1]: where do the rules (`hit(x, y)`, the player's middle) and the drawn shapes disagree, and how far is that from the drawn edge?
 * Returns { gap: the largest such distance, hits, drawn, at }. skip(x, y) leaves points out.
 */
export function compare(shapes, hit, [x0, y0, x1, y1], { step = 3, skip } = {}) {
  let gap = 0, hits = 0, drawn = 0, at = null;
  for (let y = y0; y <= y1; y += step) for (let x = x0; x <= x1; x += step) {
    if (skip?.(x, y)) continue; const a = hit(x, y), b = shapes.some((s) => inside(s, x, y)); if (a) hits++; if (b) drawn++;
    if (a !== b) { const d = Math.min(...shapes.map((s) => toEdge(s, x, y))); if (d > gap) { gap = d; at = [Math.round(x), Math.round(y), a ? 'rule hits, not drawn' : 'drawn, rule misses']; } }
  }
  return { gap, hits, drawn, at };
}
/** Every state name a rules file gives to a figure: `enter(m, 'x'`, `state: 'x'` and `state = 'x'`, in the source between two markers. */
export function statesIn(src, from, to) {
  const a = from ? src.indexOf(from) : 0, b = to ? src.indexOf(to, a + 1) : src.length; if (a < 0 || b < 0) throw new Error(`marker not found: ${a < 0 ? from : to}`);
  return new Set([...src.slice(a, b).matchAll(/(?:enter\(\w+,|\bstate:|\.state =|to\(\w+,) '(\w+)'/g)].map((q) => q[1]));
}
