// Shared by the special rooms (src/specials/*.js): what a room sees of its arena, where spots may go and a walk round shelves. Pure.
import { W, H, CELL, COLS, ROWS } from '../arena.js';

export const TOP = 100;   // px: nothing to do goes above this, the HUD strip lies there
export const EDGE = 60;   // px from the left and right walls, and 45 from the bottom one: nothing is cut off by the screen
/** Under the fines (top left) or the Pause button (top right). */
const inCorner = (f, x, y) => y < f.H * 0.26 && (x < f.W * 0.12 || x > f.W * 0.9);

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

/** Every free cell centre inside `box` (fractions of the room), clear of the HUD strip, the screen's edges, the HUD's corners and both thumbs (the bottom corners). */
export function freeCells(f, [x0, y0, x1, y1] = [0, 0, 1, 1]) {
  const out = [];
  for (let cy = 0; cy < f.rows; cy++) for (let cx = 0; cx < f.cols; cx++) {
    const x = (cx + 0.5) * f.cell, y = (cy + 0.5) * f.cell;
    if (x < x0 * f.W || x > x1 * f.W || y < Math.max(TOP, y0 * f.H) || y > y1 * f.H || x < EDGE || x > f.W - EDGE || y > f.H - 45 || inCorner(f, x, y) || (x > f.W * 0.86 && y > f.H * 0.55) || (x > f.W * 0.8 && y > f.H * 0.72) || (x < f.W * 0.18 && y > f.H * 0.72) || f.solid(x, y)) continue;
    out.push({ x, y, cx, cy });
  }
  return out;
}

export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** `share` of a list (a room's monsters), dropped evenly along it. */
export const thin = (list, share = 1) => list.filter((_, i) => Math.floor((i + 1) * share) > Math.floor(i * share));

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

// ---- what else may lie in a special room: a trapped librarian, a torn page, a dropped heart ----
/** How far each thing's picture reaches from its spot, px: left/right, up, down. HELP: the trapped librarian with the sign over the head. */
export const HELP = { w: 34, up: 80, down: 24 }, BODY = { w: 22, up: 40, down: 24 }, PAGE = { w: 20, up: 20, down: 20 }, DROP = { w: 14, up: 14, down: 14 };
const PAD = 12;   // the objects' own pictures are a little bigger than their spots

/** The shapes nothing else may cover: the room's own keep(s) if it has one, else all it shows (rising water lies over everything anyway). */
export const keepOut = (mod, s) => (mod.keep ? mod.keep(s) : mod.spots(s).filter((p) => p.kind !== 'water'));

/** Is a thing of this size at (x, y) clear of all the shapes? */
export function clearOf(shapes, x, y, size) {
  return shapes.every((p) => {
    const hw = (p.shape === 'rect' ? p.w / 2 : p.r) + PAD, hh = (p.shape === 'rect' ? p.h / 2 : p.r) + PAD;
    return x + size.w <= p.x - hw || x - size.w >= p.x + hw || y + size.down <= p.y - hh || y - size.up >= p.y + hh;
  });
}

/** The nearest place to (x, y) where such a thing is clear and not in a wall; the same place if there is none within `far` px. */
export function nudge(f, shapes, x, y, size, far = 260) {
  const ok = (u, v) => u > 30 && u < f.W - 30 && v > 60 && v < f.H - 30 && !f.solid(u, v) && clearOf(shapes, u, v, size);
  if (clearOf(shapes, x, y, size)) return { x, y };
  for (let r = 15; r <= far; r += 15) for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, u = x + Math.cos(a) * r, v = y + Math.sin(a) * r; if (ok(u, v)) return { x: u, y: v }; }
  return { x, y };
}

// ---- the arrow over the next thing to do ----
/** How far above its spot the arrow's tip hangs, px: clear of the picture. */
const LIFT = { brake: 54, valve: 36, bud: 32, candle: 38, coupling: 26, letter: 28, book: 22, gap: 20 };
export const ARROW = 16, HOP = 5;   // px: its height, and how far it bounces
/** Where the arrow points: { x, y (the tip), dir: 1 down | -1 up, spot }, or null when nothing is left to do or it can't be seen yet. */
export function markerAt(mod, s, W, H, k = 1, hud = TOP) {   // k: how much bigger the arrow is drawn, so it is 16 px on a phone too; hud: where the top strip ends
  if (s.over) return null;
  const g = mod.goal(s); if (g.n >= g.of) return null;
  const all = mod.spots(s), next = all.filter((p) => p.state === 'next' && p.ring !== false), pool = next.length ? next : all.filter((p) => p.kind === 'brake');   // a brake on the far side of its gear is not 'next' yet
  const spot = pool.reduce((a, p) => (!a || Math.hypot(p.x - g.x, p.y - g.y) < Math.hypot(a.x - g.x, a.y - g.y) ? p : a), null);
  if (!spot || spot.x > W + 22 || spot.x < -22) return null;   // the train's hook, still outside
  const lift = LIFT[spot.kind] || 30, high = spot.y - lift - (ARROW + HOP) * k;
  const under = high < hud || (high < H * 0.22 && (spot.x < W * 0.12 || spot.x > W * 0.88));   // the HUD: the top strip, the fines, Pause
  return { x: Math.max(14 * k, Math.min(W - 14 * k, spot.x)), y: spot.y + (under ? lift : -lift), dir: under ? -1 : 1, size: ARROW * k, spot };
}

/** Held-back monsters come in after all (a failed quiet room): from a second after `now`, spread over at least `over` seconds. */
export function lateSpawns(stash, now, over) {
  const last = stash.reduce((a, s) => Math.max(a, s.t), 0);
  // A list that all arrives together is dealt out one by one, in its own order.
  const at = last >= over ? (s) => s.t : last > 0 ? (s) => (s.t * over) / last : (s, i) => (i * over) / stash.length;
  return stash.map((s, i) => ({ ...s, t: now + 1 + at(s, i) }));
}
