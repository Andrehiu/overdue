// Plays a special room (src/specials/) with no game around it: a real story arena, the player's real speed, and a chosen way of playing.
import { generateArena, gridForAspect, setGrid, areaK, W, H, COLS, CELL } from '../../src/arena.js';
import { layoutSeed } from '../../src/story.js';
import { makeField, route, clearBand } from '../../src/specials/place.js';
import { baseStats } from '../../src/upgrades.js';
import { Rng } from '../../src/util.js';

/** Screens the rooms must work on: two phones and an iPad. */
export const SCREENS = [844 / 390, 667 / 331, 4 / 3];
export const SHAPES = ['pillars', 'reading', 'scatter'];

export function room(mod, { seed = 1, tier = 1, shape = 'pillars', screen = SCREENS[0] } = {}) {
  setGrid(...gridForAspect(screen, true));
  const arena = generateArena(layoutSeed(1 + (seed % 9), 2) + seed, 3, Math.round(4 * areaK()), shape);
  if (mod.band) clearBand(arena, ...mod.band(H));
  const f = makeField(arena);
  return { f, s: mod.create(new Rng(seed), f, tier), arena };
}

/** how(s, c) -> the point to walk at, or null to stand still. Returns { result: 'done' | 'fail' | null, t, events }. */
export function play(mod, opts = {}, how = mod.bot, { max = 90, motion = true, heard = () => [] } = {}) {
  const { f, s } = room(mod, opts), speed = baseStats().speed, dt = 1 / 60, events = [];
  const player = { x: f.spawn.x, y: f.spawn.y, r: 11, vx: 0, vy: 0 };
  let t = 0, result = null;
  const blocked = (x, y) => [[-7, -7], [7, -7], [-7, 7], [7, 7]].some(([a, b]) => f.solid(x + a, y + b));
  while (t < max && !result) {
    const c = { player, W, H, noise: 0, solid: f.solid, wet: () => false, enemies: [], books: [], heard: heard(t), motion };
    const to = how(s, c);
    if (to) {
      const d = Math.hypot(to.x - player.x, to.y - player.y), v = Math.min(d, speed * (mod.playerSpeed?.(s, player.x, player.y) ?? 1) * dt);
      if (d > 0.01) {
        const nx = player.x + ((to.x - player.x) / d) * v, ny = player.y + ((to.y - player.y) / d) * v;
        if (!blocked(nx, player.y)) player.x = nx;
        if (!blocked(player.x, ny)) player.y = ny;
      }
    }
    for (const e of mod.step(s, dt, c)) { events.push(e); if (e.type === 'push' && !blocked(player.x + e.dx, player.y + e.dy)) { player.x += e.dx; player.y += e.dy; } if (e.type === 'done' || e.type === 'fail') result = e.type; }
    t += dt;
  }
  return { result, t, events, s, f, player };
}

/** Is there a walk from the spawn to this point (or, for a spot with a reach, to somewhere within it)? */
export function reachable(f, to, reach = 14) {
  const p = { ...f.spawn };
  for (let i = 0; i < f.cols * f.rows; i++) {
    if (Math.hypot(to.x - p.x, to.y - p.y) < reach) return true;
    const n = route(f, p, to);
    if (f.solid(n.x, n.y) || (n.x === p.x && n.y === p.y)) return false;
    p.x = n.x; p.y = n.y;
  }
  return false;
}
export { CELL, COLS };
