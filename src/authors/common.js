// Shared by the rogue authors' attacks (2.1). Pure: no DOM, no Math.random.
//
// A kind is one rules object, in its own file, registered in src/boss-authors.js:
//   { kind: 'author-night', create() -> au, start(au, c), step(au, dt, c) -> events, heard?(au, noiseKind, x, y), stop?(au) }
// `au` is the state the art reads (`e.au`): { kind, move: 'idle'|'tell'|'act'|'rest', k: 0..1 of that move, t: seconds in it,
//   marks: [{ type, x, y, r | x2, y2, w, k }], under (true = can't be hit), stun: 0..1 }. Everything that can hurt is in `marks`.
// An attack is running while au.move !== 'idle'; it ends by calling calm(au).
// `c` (context, built by the glue): { x, y, r (the boss), W, H, player: { x, y, r }, rng, tier 0..3, noise 0..3 (Quiet..Riot), phase 2|3,
//   solid(x, y) shelf, blocked(x, y) shelf or water, wet(x, y) flooded floor, books (the player's flying books) }
// Events: { type: 'hit', x, y } · { type: 'pages', x, y, angles, speed } · { type: 'move', x, y } · { type: 'sound', id }
//   · { type: 'burst', x, y } (splash/thud particles) · anything else goes to the glue's `on(e, event)`.

export const newAu = (kind) => ({ kind, move: 'idle', k: 0, t: 0, marks: [], under: false, stun: 0 });

export function enter(au, move) { au.move = move; au.t = 0; au.k = 0; }
/** Advance the current move; true once `dur` seconds of it have passed. */
export function tick(au, dt, dur) { au.t += dt; au.k = Math.min(1, au.t / dur); return au.t >= dur - 1e-9; }
/** Attack over, cancelled or interrupted: nothing on the floor, can be hit again. */
export function calm(au) { enter(au, 'idle'); au.marks.length = 0; au.under = false; au.stun = 0; au.cr = undefined; }

/** Does a circle mark catch the player? (The same small forgiveness as the Harbourmaster's anchor.) */
export const caught = (player, x, y, r) => Math.hypot(player.x - x, player.y - y) < r + player.r - 4;
/** The same for a lane mark: the drawn strip from (x, y) to (x2, y2), w wide, and nothing past its ends. */
export function onLane(player, m) {
  const dx = m.x2 - m.x, dy = m.y2 - m.y, L = Math.hypot(dx, dy) || 1, px = player.x - m.x, py = player.y - m.y;
  const u = (px * dx + py * dy) / L, v = Math.abs(px * dy - py * dx) / L;
  return Math.hypot(Math.max(0, -u, u - L), Math.max(0, v - m.w / 2)) < player.r - 4;
}
export const inRoom = (v, r, max) => Math.max(r, Math.min(max - r, v));
