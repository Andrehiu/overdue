// Shared by the special rooms (src/specials/*.js): what a room sees of its arena, where spots may go and a walk round shelves. Pure.
import { W, H, CELL, COLS, ROWS } from '../arena.js';

export const TOP = 100;   // px: nothing to do goes above this, the HUD strip lies there

/** The arena as a special room sees it. `solid` = what walkers can't enter (shelves, deep water, outside). */
export function makeField(arena) {
  const grid = arena.walk || arena.solid;
  const solid = (x, y) => x < 0 || y < 0 || x >= W || y >= H || grid[Math.floor(y / CELL) * COLS + Math.floor(x / CELL)] === 1;
  return { W, H, cell: CELL, cols: COLS, rows: ROWS, solid, spawn: { x: W / 2, y: H / 2 } };
}

/** Takes away every shelf that reaches into the band of px y0..y1 (the train's track). Only opens floor, so the room stays connected. */
export function clearBand(arena, y0, y1) {
  const hit = (r) => r.y < y1 && r.y + r.h > y0;
  const gone = arena.rects.filter(hit);
  for (const r of gone) for (let y = r.y; y < r.y + r.h; y += CELL) for (let x = r.x; x < r.x + r.w; x += CELL) arena.solid[(y / CELL) * COLS + x / CELL] = 0;
  arena.rects = arena.rects.filter((r) => !hit(r));
  if (arena.shelves) arena.shelves = arena.shelves.filter((s) => !gone.some((r) => s.x * CELL >= r.x && s.x * CELL < r.x + r.w && s.y * CELL >= r.y && s.y * CELL < r.y + r.h));
}

/** Every free cell centre inside `box` (fractions of the room), clear of the HUD strip and of both thumbs (the bottom corners). */
export function freeCells(f, [x0, y0, x1, y1] = [0, 0, 1, 1]) {
  const out = [];
  for (let cy = 0; cy < f.rows; cy++) for (let cx = 0; cx < f.cols; cx++) {
    const x = (cx + 0.5) * f.cell, y = (cy + 0.5) * f.cell;
    if (x < x0 * f.W || x > x1 * f.W || y < Math.max(TOP, y0 * f.H) || y > y1 * f.H || (x > f.W * 0.86 && y > f.H * 0.55) || (x > f.W * 0.8 && y > f.H * 0.72) || (x < f.W * 0.18 && y > f.H * 0.72) || f.solid(x, y)) continue;
    out.push({ x, y, cx, cy });
  }
  return out;
}

export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** A free spot in `box`, at least `gap` px from everything in `avoid` (the gap shrinks until something fits). */
export function pickSpot(f, rng, box, avoid = [], gap = 110, ok = null) {
  for (let g = gap; ; g -= 20) {
    const list = freeCells(f, g > 0 ? box : [0, 0, 1, 1]).filter((c) => (!ok || g <= 0 || ok(c)) && avoid.every((a) => dist(a, c) >= Math.max(0, g)));
    if (list.length) { const c = list[rng.int(0, list.length - 1)]; return { x: c.x, y: c.y }; }
    if (g < -20) return { x: f.spawn.x, y: f.spawn.y };
  }
}

/** The point to walk at next on the shortest way from `from` to `to`. `blocked(x, y)` adds floor to keep off (ignored when no way is left). */
export function route(f, from, to, blocked = null) {
  const at = (p) => Math.max(0, Math.min(f.rows - 1, Math.floor(p.y / f.cell))) * f.cols + Math.max(0, Math.min(f.cols - 1, Math.floor(p.x / f.cell)));
  const start = at(from), goal = at(to);
  if (start === goal) return { x: to.x, y: to.y };
  const next = new Int32Array(f.cols * f.rows).fill(-1), queue = [goal];
  next[goal] = goal;
  for (let k = 0; k < queue.length && next[start] < 0; k++) {
    const i = queue[k], a = i % f.cols, b = (i / f.cols) | 0;
    for (const [u, v] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) {
      const j = v * f.cols + u, x = (u + 0.5) * f.cell, y = (v + 0.5) * f.cell;
      if (u < 0 || v < 0 || u >= f.cols || v >= f.rows || next[j] >= 0 || (j !== start && (f.solid(x, y) || blocked?.(x, y)))) continue;
      next[j] = i; queue.push(j);
    }
  }
  const n = next[start];
  if (n < 0) return blocked ? route(f, from, to) : { x: to.x, y: to.y };
  return { x: (n % f.cols + 0.5) * f.cell, y: (((n / f.cols) | 0) + 0.5) * f.cell };
}
