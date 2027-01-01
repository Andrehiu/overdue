// Loudness (story only): kills make a room louder, time, a hit and SHHH! make it quieter. Nothing shows it and it costs or pays nothing by
// itself: the books that have a rule about being loud (the water, the vines, the gears, the floor) and the music read it.
// Pure module (no DOM), unit-tested in test/noise.test.js. Every number is in NOISE below.

export const NOISE = {
  tiers: [{ at: 0 }, { at: 0.3 }, { at: 0.6 }, { at: 0.88 }],   // loudness is 0..1; the four steps the books' rules count in
  perRoom: 0.7,        // loudness from killing everything in a room's own spawn list (bigger enemies cost more, so they are louder)
  elite: 1.5,          // elites are this much louder
  fade: 0.01,          // lost per second of play
  calm: 3,             // in Night Shift it fades this much faster: no rule reads it there, only the music, which should rise and settle
  hitKeep: 0.6,        // a hit keeps this share
  shhhKeep: 0,         // SHHH! keeps this share
};

/** n = the loudness now, shushes = SHHH!s this run (run log), peak = the loudest it was. */
export const newNoise = () => ({ n: 0, shushes: 0, peak: 0, roomCost: 1 });

export const tierIndex = (n) => NOISE.tiers.reduce((best, t, i) => (n >= t.at - 1e-9 ? i : best), 0);

/** A new room: `cost` = the threat cost of its own spawn list. The loudness carries over. */
export function startRoom(s, cost) { s.roomCost = Math.max(1, cost); }

/** A kill of threat cost `cost` (0 = silent). */
export function onKill(s, cost, { elite = false } = {}) {
  if (!(cost > 0)) return;
  s.n = Math.min(1, s.n + NOISE.perRoom * (cost / s.roomCost) * (elite ? NOISE.elite : 1));
  s.peak = Math.max(s.peak, s.n);
}

export const fade = (s, dt, calm = 1) => { s.n = Math.max(0, s.n - NOISE.fade * calm * dt); };
export const onHit = (s) => { s.n *= NOISE.hitKeep; };
export const onShhh = (s) => { s.n *= NOISE.shhhKeep; s.shushes++; };
