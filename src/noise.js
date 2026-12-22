// Noise (v1.32.0, story only): kills make the room louder, louder rooms pay a bigger bonus and wake more enemies, SHHH! banks it.
// Pure module (no DOM), unit-tested in test/noise.test.js. Every number is in NOISE below.

export const NOISE = {
  tiers: [   // noise is 0..1; bonus = extra share of the room's fines a kill adds to the unbanked pot
    { id: 'quiet', name: 'Quiet', at: 0, bonus: 0, color: '#46d1be' },
    { id: 'murmur', name: 'Murmur', at: 0.3, bonus: 0.5, color: '#7fb4ff' },
    { id: 'rowdy', name: 'Rowdy', at: 0.6, bonus: 1, color: '#ffd54a' },
    { id: 'riot', name: 'Riot', at: 0.88, bonus: 2, color: '#ffffff' },
  ],
  perRoom: 0.7,        // noise from killing everything in a room's own spawn list (bigger enemies cost more, so they are louder)
  elite: 1.5,          // elites are this much louder
  fade: 0.01,          // noise lost per second of play
  hitKeep: 0.6,        // a hit keeps this share of the noise ...
  hitDrop: 0.5,        // ... and drops this share of the unbanked bonus
  speed: 0.25,         // enemies move this much faster at Riot (ramps up from Murmur)
  extra: 0.4,          // reinforcements per room, as a share of the room's own enemy cost
  groups: [null, { every: 7, share: 0.1 }, { every: 5, share: 0.1 }, { every: 3, share: 0.15 }],   // reinforcement pace by tier
  quietEnd: 8,         // Survive rooms: no reinforcements in the last seconds
  need: 0.12,          // noise SHHH! needs with the normal 8 s recharge (scaled by the player's SHHH! recharge stat)
  baseCd: 8,
  reach: 0.8, dmg: 8, stun: 0.8,   // SHHH! grows by this much per 1.0 of noise above `need`
};

export const newNoise = () => ({ n: 0, pot: 0, banked: 0, lost: 0, shushes: 0, peak: 0, roomFines: 0, roomCost: 1, shares: 0, extra: 0, wait: 0 });

export const tierIndex = (n) => NOISE.tiers.reduce((best, t, i) => (n >= t.at - 1e-9 ? i : best), 0);
export const tierOf = (n) => NOISE.tiers[tierIndex(n)];

/** A new room: `fines` = what clearing it pays, `cost` = the threat cost of its own spawn list. Noise and the pot carry over. */
export function startRoom(s, fines, cost) {
  s.roomFines = fines; s.roomCost = Math.max(1, cost); s.shares = 1 + NOISE.extra; s.extra = s.roomCost * NOISE.extra; s.wait = 0;
}

/**
 * A kill of threat cost `cost`: it adds its share of the room's fines x the current tier's bonus to the pot, then makes noise.
 * A room never pays more than its own list plus the reinforcement cap (so bosses' summons can't be farmed). Returns the bonus added.
 */
export function onKill(s, cost, { elite = false } = {}) {
  if (!(cost > 0)) return 0;
  const share = Math.min(s.shares, cost / s.roomCost), pay = s.roomFines * share * tierOf(s.n).bonus;
  s.shares -= share; s.pot += pay;
  s.n = Math.min(1, s.n + NOISE.perRoom * (cost / s.roomCost) * (elite ? NOISE.elite : 1));
  s.peak = Math.max(s.peak, s.n);
  return pay;
}

export const fade = (s, dt) => { s.n = Math.max(0, s.n - NOISE.fade * dt); };

/** A hit: quieter, and half the unbanked bonus is gone. Returns what was dropped. */
export function onHit(s) {
  const drop = s.pot * NOISE.hitDrop;
  s.pot -= drop; s.lost += drop; s.n *= NOISE.hitKeep;
  return drop;
}

/** SHHH! or a cleared wing: the pot becomes safe fines (whole coins). Returns the coins banked. */
export function bank(s) {
  const coins = Math.round(s.pot);
  s.pot = 0; s.banked += coins;
  return coins;
}

/** Death or quitting: whatever is unbanked is lost. */
export function forfeit(s) { s.lost += s.pot; s.pot = 0; }

/** Noise SHHH! needs, from the player's SHHH! recharge seconds (Returns Cart raises it, Loud Reader lowers it). */
export const shhhNeed = (cd) => NOISE.need * (cd / NOISE.baseCd);

/** SHHH! at noise `n`: multipliers on its reach and stun, and its damage. At `need` it is exactly the old SHHH!. */
export function shhhPower(n, need) {
  const over = Math.max(0, n - need);
  return { reach: 1 + NOISE.reach * over, stun: 1 + NOISE.stun * over, dmg: Math.round(1 + NOISE.dmg * over), riot: tierIndex(n) === 3 };
}

/** Enemy speed multiplier: 1 below Murmur, ramping to 1 + NOISE.speed at Riot. Never below 1. */
export function speedMult(n) {
  const from = NOISE.tiers[1].at, to = NOISE.tiers[3].at;
  return 1 + NOISE.speed * Math.min(1, Math.max(0, (n - from) / (to - from)));
}

/**
 * Reinforcement clock. Returns the threat cost of the group to spawn now, or 0. The room's total is capped, so "clear" rooms always end.
 * `open` = false while none may arrive (Survive's last seconds, a dead boss).
 */
export function reinforce(s, dt, open = true) {
  const g = NOISE.groups[tierIndex(s.n)];
  if (!open || !g || s.extra < 1) return 0;
  s.wait += dt;
  if (s.wait < g.every) return 0;
  s.wait = 0;
  const cost = Math.min(s.extra, Math.max(1.5, s.roomCost * g.share));
  s.extra -= cost;
  return cost;
}
