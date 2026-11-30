// v1.19.0 hit falloff: every bounce and every pierce makes that book hit softer, so
// books x (1 + bounces) x (1 + pierce) stops multiplying at full damage. Pure; tuned in one place.
export const HIT_FALLOFF = 0.75;   // damage kept after each bounce or pierce (hit 1 = 100%, hit 2 = 75%, hit 3 = 56%...)

/** Damage multiplier for a book that has already bounced/pierced `steps` times. */
export function falloffMult(steps, k = HIT_FALLOFF) { return Math.pow(k, Math.max(0, steps | 0)); }
