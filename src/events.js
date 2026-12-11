// Room events (v1.29.0): some story rooms get a twist. Pure module (no DOM), unit-tested in test/events.test.js.
// Late return: a thief runs off with a book, catch it for x3 fines. Book drop: grab 5 of 6 golden books for an extra perk pick.
// Story only, from wing 2, plain "clear" rooms only. Events never touch difficulty(), so the story ratchet is unaffected.

export const EVENT_CHANCE = 1 / 3, EVENT_MIN_WING = 2;
export const EVENT_BANNER = { thief: '📚 Late return! Catch the thief', drop: '✨ Book drop! Grab 5 golden books' };

/**
 * Which event (if any) this room gets. `rng` is a per-room seeded Rng, `kind` 'normal' | 'elite' | 'boss', `goal` 'clear' | 'survive',
 * `prevEvent` the previous room's event (never two in a row). Returns null | 'thief' | 'drop'.
 */
export function roomEvent(rng, wing, room, kind, goal, prevEvent) {
  if (wing < EVENT_MIN_WING || room < 1 || kind !== 'normal' || goal !== 'clear' || prevEvent) return null;
  if (!rng.chance(EVENT_CHANCE)) return null;
  return rng.chance(0.5) ? 'thief' : 'drop';
}

// ---- Late return ----
export const THIEF = { spawnT: 3, hp: 3, escapeT: 10, speedMult: 1.4, r: 12, fineMult: 3, lingerT: 3 };   // lingerT: once nothing else is left in the room, the thief escapes within this many seconds
/** Auto-aim takes the thief only when no enemy is this close (px): enemies near you come first. */
export const THIEF_YIELD = 150;

/** Where the thief never goes: under the touch buttons (bottom right), the hearts (top left), the room label (top centre) and the combo / pause corner (top right). Shares of the screen. */
export const thiefBlocked = (x, y, W, H) => (x > 0.82 * W && y > 0.62 * H) || (x < 0.27 * W && y < 0.3 * H) || (x > 0.86 * W && y < 0.23 * H) || (x > 0.3 * W && x < 0.7 * W && y < 0.13 * H);

/** The edge point to run for: of the four wall points nearest the thief, the one that is far from the player and not far for the thief. */
export function fleeEdge(thief, player, W, H, margin = 44) {
  const cands = [{ x: margin, y: thief.y }, { x: W - margin, y: thief.y }, { x: thief.x, y: margin }, { x: thief.x, y: H - margin }];
  let best = { x: W / 2, y: H / 2 }, bs = -Infinity;   // (only reached if every wall point is blocked)
  for (const c of cands) {
    if (thiefBlocked(c.x, c.y, W, H)) continue;
    const s = Math.hypot(c.x - player.x, c.y - player.y) - 0.6 * Math.hypot(c.x - thief.x, c.y - thief.y);
    if (s > bs) { bs = s; best = c; }
  }
  return best;
}

/** Unit heading for one step: away from the player, pulled to the flee point, with a slight wobble so it can be cut off. */
export function thiefHeading(thief, player, target, t) {
  const ax = thief.x - player.x, ay = thief.y - player.y, al = Math.hypot(ax, ay) || 1;
  const tx = target.x - thief.x, ty = target.y - thief.y, tl = Math.hypot(tx, ty) || 1;
  const dx = ax / al + 0.8 * tx / tl, dy = ay / al + 0.8 * ty / tl;
  const a = Math.atan2(dy, dx) + 0.45 * Math.sin(t * 3.1);
  return { x: Math.cos(a), y: Math.sin(a) };
}

/** Is the thief still part of the room (not yet spawned, or fleeing)? The room can't clear until it is caught or gone. */
export const thiefOpen = (ev) => !!ev && ev.kind === 'thief' && !ev.done;

// ---- Bonus picks ----
/** "n of total" for a perk pick. `left` = bonus picks still queued (before this one is taken), `prevTotal` = the total of a sequence already under way (0 at its start). Counts stacked bonus picks (Mystery, Book drop) plus the normal one. */
export const pickProgress = (left, prevTotal = 0) => { const total = prevTotal || left + 1; return { n: total - left, total }; };

// ---- Book drop ----
export const DROP = { count: 6, need: 5, startT: 2, spanT: 10, life: 4, fade: 1, fall: 0.35 };

/** When book i (0-based) starts to fall, in seconds from the room start. */
export const dropTime = (i) => DROP.startT + (i * DROP.spanT) / (DROP.count - 1);

/** Does collecting `got` books earn the extra perk pick? Exactly 5 or more; 4 is nothing. */
export const dropWins = (got) => got >= DROP.need;

/** Can the player still reach 5? (books collected, books yet to fall, books lying on the floor.) Used to end the room early. */
export const dropReachable = (got, toFall, onFloor) => got < DROP.need && got + toFall + onFloor >= DROP.need;

/** The room is held open only while a pick is still possible. */
export const dropOpen = (ev) => !!ev && ev.kind === 'drop' && !ev.done && dropReachable(ev.got, DROP.count - ev.fell, ev.floor);
