// Editions (v1.21.0; Hardback, Bound Together and Damp v1.22.0): a twist on an existing enemy, shown by a badge. Story mode only. Pure module (no DOM), unit-tested in test/editions.test.js.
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
  hardback: { name: 'Hardback', tip: 'Hardback: bounced books glance off. Hit it head-on' },   // v1.22.0
  bound: { name: 'Bound Together', tip: "Bound Together: don't touch the line" },
  damp: { name: 'Damp', tip: 'Damp: puddles slow you' },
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

// ---------------------------------------------------------------- v1.22.0: Hardback, Bound Together, Damp

/**
 * Hardback: 2 armour pips. A pip blocks one hit completely, but ONLY a direct hit breaks it: a book's first contact, an orbit hit, a zap,
 * an ink / chill / static proc. A book that has already bounced or pierced (`indirect`) glances off: no damage, no pip lost.
 * Pips grow back one at a time after `regrow` seconds with no hits. `grace` (s): after a pip breaks, further hits in the same instant
 * (a book plus its zap, two orbit books) are absorbed without costing a second pip.
 */
export const HARDBACK = { pips: 2, regrow: 4, grace: 0.25 };
/** Fresh Hardback state, for an enemy that has just spawned. */
/** Pips for a wing: 2, except 1 on wings 11-15 (Act II's Damp wings; wing 16 keeps 2 so it stays the harder one). Balance, fix rounds 1-2. */
export const hardbackPips = (wing) => (wing >= 11 && wing <= 15 ? 1 : HARDBACK.pips);
export const hardbackInit = (e, pips = HARDBACK.pips) => { e.pips = e.pipMax = pips; e.pipT = 0; e.pipGrace = 0; return e; };
/**
 * A hit lands on `e`. Returns 'pass' (damage goes through), 'block' (a pip broke or the hit was absorbed) or 'glance' (indirect hit on armour).
 * Any hit restarts the regrow clock. A critical DIRECT hit (`crit`) breaks all remaining pips at once; a bounced / pierced crit still glances.
 */
export function hardbackHit(e, indirect, crit = false) {
  if (e.edition !== 'hardback') return 'pass';
  e.pipT = 0;
  if ((e.pips || 0) <= 0) return 'pass';
  if (indirect) return 'glance';
  if (e.pipGrace > 0) return 'block';
  e.pips = crit ? 0 : e.pips - 1;   // a critical direct hit breaks every remaining pip at once (still no damage)
  e.pipGrace = HARDBACK.grace;
  return 'block';
}
/** Advance the regrow clock; returns true on the frame a pip grows back. */
export function hardbackStep(e, dt) {
  if (e.edition !== 'hardback') return false;
  if (e.pipGrace > 0) e.pipGrace -= dt;
  if ((e.pips || 0) >= (e.pipMax ?? HARDBACK.pips)) { e.pipT = 0; return false; }
  e.pipT = (e.pipT || 0) + dt;
  if (e.pipT >= HARDBACK.regrow) { e.pips++; e.pipT = 0; return true; }
  return false;
}

/**
 * Bound Together: two enemies of one type, joined by a tether. Touching the line costs the player a heart. When one dies the other gets
 * +40% speed (once). The tether breaks if the pair stays more than `maxDist` game px apart for `breakAfter` seconds.
 */
export const TETHER = { maxDist: 260, breakAfter: 2, speedMult: 1.4, hitR: 3 };
/** Distance from point (px,py) to the segment (ax,ay)-(bx,by). */
export function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
/** Does a player circle (radius pr) touch the tether line between a and b? (A little forgiving: half the player's radius counts.) */
export const tetherHit = (a, b, px, py, pr) => segDist(px, py, a.x, a.y, b.x, b.y) < TETHER.hitR + pr * 0.5;
/** Track the stretch timer on the lead of a pair; returns true on the frame the tether snaps. */
export function tetherStep(a, b, dt) {
  if (Math.hypot(a.x - b.x, a.y - b.y) > TETHER.maxDist) a.farT = (a.farT || 0) + dt; else a.farT = 0;
  return a.farT >= TETHER.breakAfter;
}
/** Link two enemies as a pair. `a` is the lead (it owns the stretch timer and draws the line). */
export function bind(a, b) { a.mate = b; b.mate = a; a.lead = true; b.lead = false; a.farT = 0; return a; }
/** Is this enemy currently tethered to a living partner? */
export const tethered = (e) => !!(e.mate && !e.mate.dead && !e.dead);
/** One of a pair died: free the survivor and report whether it earns the speed-up (once). */
export function unbind(dead) {
  const m = dead.mate;
  dead.mate = null;
  if (!m || m.dead) return null;
  m.mate = null; m.lead = false; m.farT = 0;
  return m;
}

/** Damp: a puddle every `every` s, lasting `life` s, radius `r`; at most `cap` live at once (oldest goes first). Standing in one slows the player. */
export const PUDDLE = { every: 0.4, life: 1.5, r: 14, cap: 12, slow: 0.7 };
/** Advance a Damp enemy's drip clock; returns true when it should drop a puddle now. */
export function dampStep(e, dt) {
  if (e.edition !== 'damp') return false;
  e.dripT = (e.dripT || 0) + dt;
  if (e.dripT >= PUDDLE.every) { e.dripT -= PUDDLE.every; return true; }
  return false;
}
/** Add a puddle; past the cap the oldest is removed first. */
export function puddleAdd(list, x, y) {
  while (list.length >= PUDDLE.cap) list.shift();
  list.push({ x, y, t: 0 });
}
/** Age puddles and drop the expired ones (in place, no allocation). */
export function puddleExpire(list, dt) {
  for (let i = list.length - 1; i >= 0; i--) { list[i].t += dt; if (list[i].t >= PUDDLE.life) list.splice(i, 1); }
}
/** Is a circle at (x,y) radius r standing in any puddle? (Forgiving: needs the centre within the puddle plus a third of r.) */
export const puddleReach = (r = 0) => PUDDLE.r + r * 0.33;   // also the radius it is drawn at
export function inPuddle(list, x, y, r = 0) {
  const rr = puddleReach(r);
  for (let i = 0; i < list.length; i++) { const p = list[i]; if ((x - p.x) ** 2 + (y - p.y) ** 2 <= rr * rr) return true; }
  return false;
}
/** Player speed multiplier for standing in puddles (1 = normal). Doesn't stack: two puddles still slow by 30%. */
export const puddleSlow = (list, x, y, r = 0) => (inPuddle(list, x, y, r) ? PUDDLE.slow : 1);
