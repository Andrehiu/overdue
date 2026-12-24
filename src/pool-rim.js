// The stone rim round the deep pools: which strips of a pool's own cells are stone and which are open water. Pure (no DOM); drawn by src/render.js.
export const RIM = 11;   // px of stone, taken from the pool: walkable floor is never covered

/** Rectangles (px) of the stone and of the open water inside it. `water` = the room's pool cells. No stone along the screen edge or between joined pools. */
export function poolRim(water, cols, rows, cell, t = RIM) {
  const wet = (x, y) => x < 0 || y < 0 || x >= cols || y >= rows || !!water[y * cols + x];   // outside the room counts as more pool
  const at = [0, t, cell - t], size = [t, cell - t * 2, t], rim = [], open = [];
  for (let y = 0; y < rows; y++) for (let v = 0; v < 3; v++) {   // each cell is a 3 x 3 of border strips round a middle; a strip is stone when what it touches is not pool
    let run = null, into = null;
    for (let x = 0; x < cols; x++) for (let u = 0; u < 3; u++) {
      if (!water[y * cols + x]) { run = null; continue; }
      const a = u - 1, b = v - 1, list = wet(x + a, y) && wet(x, y + b) && wet(x + a, y + b) ? open : rim;
      if (run && into === list) run.w += size[u];
      else { run = { x: x * cell + at[u], y: y * cell + at[v], w: size[u], h: size[v] }; into = list; list.push(run); }
    }
  }
  return { rim: stack(rim), open: stack(open) };
}
/** Join rectangles that sit exactly on top of each other. */
function stack(list) {
  const out = [], below = new Map();
  for (const r of list) {
    const key = `${r.x}|${r.w}|${r.y}`, up = below.get(key);
    if (up) { up.h += r.h; below.delete(key); }
    else out.push(r);
    const q = up || r; below.set(`${q.x}|${q.w}|${q.y + q.h}`, q);
  }
  return out;
}
/** The pool's outline as line pieces [x0, y0, x1, y1, south] in px, one per cell side that has a rim. */
export function rimSides(water, cols, rows, cell) {
  const out = [], dry = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && !water[y * cols + x];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (!water[y * cols + x]) continue;
    const X = x * cell, Y = y * cell, Z = cell;
    if (dry(x, y - 1)) out.push([X, Y, X + Z, Y, false]);
    if (dry(x, y + 1)) out.push([X, Y + Z, X + Z, Y + Z, true]);
    if (dry(x - 1, y)) out.push([X, Y, X, Y + Z, false]);
    if (dry(x + 1, y)) out.push([X + Z, Y, X + Z, Y + Z, false]);
  }
  return out;
}
/** `list` without the parts under `holes` (boxes { x0, y0, x1, y1 }): the lift over the dark leaves out whoever stands at the rim. */
export function cutOut(list, holes) {
  let out = list;
  for (const h of holes) {
    if (!out.some((r) => r.x < h.x1 && r.x + r.w > h.x0 && r.y < h.y1 && r.y + r.h > h.y0)) continue;
    const next = [];
    for (const r of out) {
      const x1 = r.x + r.w, y1 = r.y + r.h, a = Math.max(r.x, h.x0), b = Math.min(x1, h.x1), c = Math.max(r.y, h.y0), d = Math.min(y1, h.y1);
      if (a >= b || c >= d) { next.push(r); continue; }
      if (c > r.y) next.push({ x: r.x, y: r.y, w: r.w, h: c - r.y });
      if (d < y1) next.push({ x: r.x, y: d, w: r.w, h: y1 - d });
      if (a > r.x) next.push({ x: r.x, y: c, w: a - r.x, h: d - c });
      if (b < x1) next.push({ x: b, y: c, w: x1 - b, h: d - c });
    }
    out = next;
  }
  return out;
}
