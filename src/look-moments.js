// When the slow look moments may play (pure rules, no drawing). Neither moment changes a simulation step: the real-time loop in main.js
// feeds the simulation less real time (none during the costume moment, less during the slow last hit), so the same steps run, later.
import { LOOK_PERKS } from './art/looks.js';
import { comboCard } from './art/looks-rules.js';
export const MOMENT_LIFE = 1.6, SLOW_LIFE = 0.5, SLOW_RATE = 0.3;
// The room is declared cleared a step or two after the killing blow (dead enemies leave on the next step; a boss death also freezes 0.15 s).
export const KILL_WINDOW = 0.3;
export const WARM_LIFE = 0.6;   // story rooms: the last hit warms the room, and time comes back smoothly instead of all at once

export const newMoments = () => ({ pending: null, costume: null, slow: 0, kill: null, warm: null });
/** A look has just reached 3/3 (or, with null, no look is at 3/3). */
export function reached(m, build) { m.pending = build; }
/** A room starts, before anything in it has moved: the only time the costume moment may begin. */
export function roomStart(m) {
  m.slow = 0; m.kill = null; m.warm = null;
  m.costume = m.pending ? { build: m.pending, t: 0 } : null;
  m.pending = null;
}
export function skip(m) { m.costume = null; }
/** A real kill (not a clean-up) at this simulation time. */
export function killed(m, e, time) { m.kill = { x: e.x, y: e.y, r: e.r, time }; }
/** The room is cleared, so nothing alive or flying is left. Returns the killing blow if it has just landed, and starts the slow motion: the warm one in
 *  story rooms, the plain one in endless. `busy` = the game is already slow (a boss has just fallen), so only the picture plays, never two slow moments. */
export function cleared(m, time, motion, story = false, busy = false) {
  const k = m.kill; m.kill = null;
  if (!motion || !k || time - k.time > KILL_WINDOW) return null;
  if (story) m.warm = { x: k.x, y: k.y, t: 0, busy }; else m.slow = SLOW_LIFE;
  return k;
}
/** How much of `dt` real seconds the simulation gets (0..1). Runs the moments' own clocks. */
export function rate(m, dt) {
  if (m.costume) { m.costume.t += dt; if (m.costume.t >= MOMENT_LIFE) m.costume = null; return 0; }
  if (m.warm) { const w = m.warm, u = Math.min(1, w.t / WARM_LIFE); w.t += dt; if (w.t >= WARM_LIFE) m.warm = null; return w.busy ? 1 : 0.2 + 0.8 * u * u * u; }
  if (m.slow > 0) { m.slow -= dt; return SLOW_RATE; }
  return 1;
}

/** What a perk card's loop shows: { build, level } for the level that card would bring, or null for a card that changes no look. */
export function cardLook(id, owned = {}) {
  for (const [build, [perk, master]] of Object.entries(LOOK_PERKS)) {
    if (id === master) return { build, level: 3 };
    if (id === perk) return { build, level: Math.min(3, (owned[perk] || 0) + 1) };
  }
  return comboCard(id);
}
