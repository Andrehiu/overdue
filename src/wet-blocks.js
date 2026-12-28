// Which parts of a room-sized water sheet hold any paint. Most of a sheet is see-through, and copying see-through pixels costs a phone
// as much as copying water, so src/art/sunken.js copies only these parts, in a few large pieces. Pure module, tested in test/wet-blocks.test.js.
// A mask is one byte per BLOCK x BLOCK square of the room. Masks may say "paint" where there is none, never the other way round.

/** Room pixels per block: smaller paints less but copies more pieces. */
export const BLOCK = 12;

export const newMask = (w, h) => { const cols = Math.ceil(w / BLOCK), rows = Math.ceil(h / BLOCK); return { cols, rows, on: new Uint8Array(cols * rows) }; };
/** Mark every block a box touches; with `only`, just those that mask has too. */
export function markBox(m, x0, y0, x1, y1, only = null) {
  const a = Math.max(0, Math.floor(x0 / BLOCK)), b = Math.max(0, Math.floor(y0 / BLOCK)), c = Math.min(m.cols - 1, Math.floor(x1 / BLOCK)), d = Math.min(m.rows - 1, Math.floor(y1 / BLOCK));
  for (let y = b; y <= d; y++) for (let x = a; x <= c; x++) if (!only || only.on[y * m.cols + x]) m.on[y * m.cols + x] = 1;
  return m;
}
/** Mark the blocks within `reach` of closed outlines [[x, y], ...]. */
export function markLines(m, loops, reach) {
  for (const p of loops) p.forEach(([x, y], i) => { const [u, v] = p[(i + 1) % p.length]; markBox(m, Math.min(x, u) - reach, Math.min(y, v) - reach, Math.max(x, u) + reach, Math.max(y, v) + reach); });
  return m;
}
/** Mark everything the outlines enclose (even-odd, as the water is filled), and `reach` round them. A block no line touches is all in or all out, so its middle decides. */
export function markArea(m, loops, reach) {
  markLines(m, loops, reach);
  for (let y = 0; y < m.rows; y++) {   // one line through the middles of a row of blocks: in between its 1st and 2nd crossing, its 3rd and 4th, ...
    const Y = (y + 0.5) * BLOCK, cross = [];
    for (const p of loops) for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [c, d] = p[j]; if (b > Y !== d > Y) cross.push((c - a) * (Y - b) / (d - b) + a); }
    cross.sort((p, q) => p - q);
    for (let i = 0; i + 1 < cross.length; i += 2) for (let x = Math.max(0, Math.ceil(cross[i] / BLOCK - 0.5)); x < m.cols && (x + 0.5) * BLOCK < cross[i + 1]; x++) m.on[y * m.cols + x] = 1;
  }
  return m;
}
/** The blocks of `m` that any of these boxes [x0, y0, x1, y1] touch. */
export function touched(m, boxes) { const hit = { ...m, on: new Uint8Array(m.on.length) }; for (const b of boxes) markBox(hit, ...b, m); return hit; }
/** May the picture baked as `was` still be shown? Only while it holds the same water, on the same floor, at the same scale. Water on its way is never held. */
export const stillHeld = (was, now) => !!was && now.dir === 0 && now.level > 0 && was.level === now.level && was.floor === now.floor && was.scale === now.scale && was.motion === now.motion;
/** Either mask's blocks. */
export function join(a, b) { const m = { ...a, on: a.on.slice() }; b.on.forEach((v, i) => { if (v) m.on[i] = 1; }); return m; }
/** A dry hole of fewer blocks than this is copied along with the water: every extra piece costs script time, whatever its size. */
export const SPARE = 30;
/**
 * The mask as a few large rectangles in blocks [x0, y0, x1, y1), none overlapping (a block painted twice would be twice as strong): cut off
 * the empty rim, find the largest empty rectangle, cut the rest into up to four parts round it, and so on until no hole is worth a cut.
 */
export function rects({ cols, rows, on }, spare = SPARE) {
  const out = [], high = new Int16Array(cols + 1), stack = new Int16Array(cols + 1);
  const trim = ([x0, y0, x1, y1]) => {
    let a = x1, b = y1, c = x0, d = y0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (on[y * cols + x]) { if (x < a) a = x; if (x >= c) c = x + 1; if (y < b) b = y; d = y + 1; }
    return c > a ? [a, b, c, d] : null;
  };
  const area = (l) => l.reduce((n, r) => n + (r[2] - r[0]) * (r[3] - r[1]), 0);
  const cut = (r) => {
    const [x0, y0, x1, y1] = r; let best = null, size = spare - 1;
    high.fill(0);
    for (let y = y0; y < y1; y++) {   // the largest empty rectangle with its lower edge on this row, from how many empty blocks stand on each column
      let n = 0;
      for (let x = x0; x <= x1; x++) {
        const h = x < x1 ? (high[x] = on[y * cols + x] ? 0 : high[x] + 1) : 0;
        while (n && high[stack[n - 1]] >= h) { const t = high[stack[--n]], from = n ? stack[n - 1] + 1 : x0; if (t * (x - from) > size) { size = t * (x - from); best = [from, y + 1 - t, x, y + 1]; } }
        stack[n++] = x;
      }
    }
    if (!best) return out.push(r);
    const [a, b, c, d] = best, down = [[x0, y0, x1, b], [x0, d, x1, y1], [x0, b, a, d], [c, b, x1, d]], across = [[x0, y0, a, y1], [c, y0, x1, y1], [a, y0, c, b], [a, d, c, y1]];
    const [p, q] = [down, across].map((l) => l.map(trim).filter(Boolean));
    for (const part of area(p) <= area(q) ? p : q) cut(part);
  };
  const all = trim([0, 0, cols, rows]); if (all) cut(all);
  return out;
}
