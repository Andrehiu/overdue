// How a rogue author arrives in a story room: the lamps dim, the closed book lands, opens, and its name is stamped on the floor.
// Pure rules (no drawing, no DOM). Like the 3/3 moment in look-moments.js it changes no simulation step: main.js's real-time loop gives the
// simulation no time while it plays, so nothing can move or hurt anyone, and the same steps run afterwards.
import { roomsIn } from './story.js';
export const FULL = 2, SHORT = 0.9, STILL = 1.2, STILL_SHORT = 0.6;   // seconds: first meeting, later ones, and the still picture of reduced motion
export const TAP_AFTER = 0.2;   // a tap that was already on its way when he came does not skip him
export const BEATS = { dim: [0, 0.12], drop: [0.04, 0.2], open: [0.27, 0.44], card: [0.42, 0.52], fade: [0.88, 1] };   // shares of the whole

export const newEntrance = () => ({ on: null, seen: new Set() });
/** Met before: he stood in this chapter's last room in an earlier run (progress.best), or since the game was opened. */
export const metBefore = (s, wing, best = {}) => s.seen.has(wing) || (best[wing] || 0) >= roomsIn(wing);
/** He arrives. `who` = whatever the drawing needs. */
export function arrive(s, who, wing, { best, motion = true } = {}) {
  const short = metBefore(s, wing, best); s.seen.add(wing);
  s.on = { ...who, wing, t: 0, short, still: !motion, life: motion ? (short ? SHORT : FULL) : short ? STILL_SHORT : STILL, landed: false, stamped: false };
  return s.on;
}
export const holding = (s) => !!s.on;
export const stop = (s) => { s.on = null; };
/** A tap. True when it ended the entrance. */
export function skip(s) { if (!s.on || s.on.t < TAP_AFTER) return false; s.on = null; return true; }
/** `dt` real seconds pass. Returns 'land', 'stamp', 'done' or null, each once. */
export function tick(s, dt) {
  const q = s.on; if (!q) return null;
  q.t += dt;
  if (q.t >= q.life) { s.on = null; return 'done'; }
  if (q.still) return null;
  const u = q.t / q.life;
  if (!q.landed && u >= BEATS.drop[1]) { q.landed = true; return 'land'; }
  if (!q.stamped && u >= BEATS.card[1]) { q.stamped = true; return 'stamp'; }
  return null;
}
/** A boss never hurts by landing on you: his body does nothing until you have once stood clear of him. `e.landed` remembers it. */
export const LAND_GAP = 10;   // px between the two bodies that counts as clear
export function justLanded(e, p) {
  if (!e.landed) e.landed = Math.hypot(p.x - e.x, p.y - e.y) > p.r + Math.max(e.cr ?? e.r, e.r) + LAND_GAP;
  return !e.landed;
}
/** Story: nothing hurts for GRACE seconds after a boss's entrance, because the entrance lies over every warning that began before it (a vine's
 *  snare closed 0.2 s after). `e.calm` = the game time his entrance ended; endless bosses have none. */
export const GRACE = 1;
export const spared = (e, now) => e?.calm !== undefined && now - e.calm < GRACE;
const part = (u, [a, b]) => Math.max(0, Math.min(1, (u - a) / (b - a)));
/** Where every part of the picture is: each 0..1. Reduced motion holds the finished picture. */
export function pose(q) {
  if (q.still) return { dim: 1, drop: 1, open: 1, card: 1, fade: 0, since: 9 };
  const u = q.t / q.life; return { dim: part(u, BEATS.dim), drop: part(u, BEATS.drop), open: part(u, BEATS.open), card: part(u, BEATS.card), fade: part(u, BEATS.fade), since: q.t - BEATS.drop[1] * q.life };
}
