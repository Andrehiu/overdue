// Editions (v1.21.0): a twist on an existing enemy, shown by a badge. Story mode only. Pure module (no DOM), unit-tested in test/editions.test.js.
//
// Editions are paid for out of the room budget (SURCHARGE), so a room has fewer, trickier enemies and difficulty stays the same.
// Rolling uses its OWN seeded stream, so wings without Editions (and all of endless) compose exactly as before.

/** Enemy types that may carry an Edition. Never bosses, water enemies, coins, boat-dropped notices or split copies. */
export const ELIGIBLE = ['bunny', 'notice', 'patron', 'worm', 'golem'];
export const isEligible = (type) => ELIGIBLE.includes(type);

/** An Edition enemy costs this much more of the room budget (+20% of its type cost; started at +40%, which made rooms ~9-17 pts easier in the balance bot, so it was halved). */
export const SURCHARGE = 0.2;
export const editionCost = (typeCost, edition) => typeCost * (edition ? 1 + SURCHARGE : 1);

/** Share of eligible enemies with an Edition in a normal room: 25% in a wing's first room, rising linearly to 40% in its last. */
export const RATE_FIRST = 0.25, RATE_LAST = 0.4;
export const editionRate = (room, rooms) => (rooms <= 1 ? RATE_FIRST : RATE_FIRST + (RATE_LAST - RATE_FIRST) * (Math.max(1, Math.min(rooms, room)) - 1) / (rooms - 1));

export const EDITIONS = {
  annotated: { name: 'Annotated', tip: 'Annotated: splits when it falls' },
  duedate: { name: 'Due Date', tip: 'Due Date: its stamp goes off. Step out!' },
  overdue: { name: 'Overdue', tip: 'Overdue: speeds up if you leave it' },
};
export const editionName = (id) => EDITIONS[id]?.name || id;

/** Annotated: 2 copies at 60% size and 30% of the original's max HP. Copies never split and carry no Edition. */
export const SPLIT = { count: 2, size: 0.6, hpFrac: 0.3 };
export const splitHp = (maxHp) => Math.max(1, Math.round(maxHp * SPLIT.hpFrac));
/** Should this dying enemy split? (Copies have `copy: true`, so they never do.) */
export const splits = (e) => e.edition === 'annotated' && !e.copy;

/** Due Date: a stamp ring of this radius (game px) goes off after `dur` seconds. At most MAX_STAMPS live at once. */
export const STAMP = { r: 40, dur: 1.2 };
export const MAX_STAMPS = 12;
/** Countdown fraction 0..1 over the stamp's life (drives the sweeping arc). */
export const stampProgress = (s) => Math.min(1, Math.max(0, s.t / STAMP.dur));
/** True during the last 0.25 s, when the ring pulses brighter. */
export const stampWarn = (s) => !s.done && s.t >= STAMP.dur - 0.25;
/** Advance a stamp; returns true on the frame it goes off. */
export function stampStep(s, dt) {
  if (s.done) return false;
  s.t += dt;
  if (s.t >= STAMP.dur) { s.done = true; return true; }
  return false;
}
export const inStamp = (s, x, y, r = 0) => (x - s.x) ** 2 + (y - s.y) ** 2 <= (STAMP.r + r) ** 2;

/** Overdue: after 6 s alive the enemy gets +50% speed, once. */
export const OVERDUE = { after: 6, speedMult: 1.5 };
/** Advance the clock; returns true on the frame it trips. */
export function overdueStep(e, dt) {
  if (e.edition !== 'overdue' || e.tripped) return false;
  e.edT = (e.edT || 0) + dt;
  if (e.edT >= OVERDUE.after) { e.tripped = true; return true; }
  return false;
}
/** Badge pie fill 0..1 for the Overdue clock. */
export const overdueFill = (e) => (e.tripped ? 1 : Math.min(1, (e.edT || 0) / OVERDUE.after));

/**
 * Options for composeWave: which Editions this room may roll, how often, and the separate seeded stream to roll them with.
 * Returns null (no Editions: composeWave behaves exactly as before) when the wing has none.
 */
export function editionPlan(wingDef, room, rooms, rng) {
  const pool = wingDef && wingDef.editions;
  if (!pool || !pool.length) return null;
  return { pool, rate: editionRate(room, rooms), rng, surcharge: SURCHARGE };
}
