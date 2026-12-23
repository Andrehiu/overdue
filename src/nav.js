// Where walkers can go: walls and water, the spawn edge and the flow field to the player. Moved out of main.js unchanged.
import { W, H, CELL, COLS, ROWS, cellOf, edgeCells, idx } from './arena.js';
import { computeFlowField, lineOfSight } from './flowfield.js';
import { arena, player, isStory } from './state.js';
import { pushCircleOutOfRect } from './util.js';

let flow = null, flowCell = -1, flowT = 0;
/** A new room: recompute the field on the next step. */
export const resetFlow = () => { flowCell = -1; };
/** A new grid: the old field has the wrong size. */
export const dropFlow = () => { flow = null; };

// Act II water: walkers treat deep water like a wall (arena.walk / wrects = shelves + water); books, pages and line of sight only see shelves (arena.solid / rects).
export const walkGrid = () => arena.walk || arena.solid;
export const wallRects = () => arena.wrects || arena.rects;
export function collideWorld(o, r, rects = wallRects()) {
  let hit = null;
  for (const rect of rects) {
    const n = pushCircleOutOfRect(o, r, rect);
    if (n) hit = n;
  }
  if (o.x < r) { o.x = r; hit = { nx: 1, ny: 0 }; }
  if (o.x > W - r) { o.x = W - r; hit = { nx: -1, ny: 0 }; }
  if (o.y < r) { o.y = r; hit = { nx: 0, ny: 1 }; }
  if (o.y > H - r) { o.y = H - r; hit = { nx: 0, ny: -1 }; }
  return hit;
}
export function spawnPoint() {
  const cells = edgeCells(walkGrid());
  for (let i = 0; i < 20; i++) {
    const [cx, cy] = cells[(Math.random() * cells.length) | 0];
    const x = cx * CELL + CELL / 2, y = cy * CELL + CELL / 2;
    if (Math.hypot(x - player.x, y - player.y) > 260) return { x, y };
  }
  return { x: 15, y: 15 };
}

export function updateFlow(dt) {
  flowT -= dt;
  const [cx, cy] = cellOf(player.x, player.y);
  const c = idx(cx, cy);
  if (c !== flowCell || flowT <= 0 || !flow) {
    flow = computeFlowField(walkGrid(), COLS, ROWS, cx, cy, isStory());
    flowCell = c; flowT = 0.5;
  }
}

/** Direction toward the player: straight line if visible, otherwise follow the flow field. */
export function seek(e) {
  const dx = player.x - e.x, dy = player.y - e.y, d = Math.hypot(dx, dy) || 1;
  // v1.16.1: walkers only "see" the player across ground they can walk (water blocks them, shelves too); before, an enemy across a pond
  // headed straight for the player, bumped into the water and stood at the shore forever (Act II islands rooms never cleared).
  if (lineOfSight(walkGrid(), COLS, ROWS, CELL, e.x, e.y, player.x, player.y)) return { x: dx / d, y: dy / d, d };
  const [cx, cy] = cellOf(e.x, e.y);
  const i = idx(cx, cy);
  const fx = flow.dirX[i], fy = flow.dirY[i];
  if (!fx && !fy) return { x: dx / d, y: dy / d, d };
  // Aim at the centre of the next cell to avoid scraping shelf corners.
  const tx = (cx + fx + 0.5) * CELL - e.x, ty = (cy + fy + 0.5) * CELL - e.y, tl = Math.hypot(tx, ty) || 1;
  return { x: tx / tl, y: ty / tl, d };
}
