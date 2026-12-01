// v1.19.0 hit falloff: every bounce and every pierce makes that book hit softer, so
// books x (1 + bounces) x (1 + pierce) stops multiplying at full damage. Pure; tuned in one place.
export const HIT_FALLOFF = 0.7;    // damage kept after each bounce or pierce (hit 1 = 100%, hit 2 = 70%, hit 3 = 49%...)

/** Damage multiplier for a book that has already bounced/pierced `steps` times. */
export function falloffMult(steps, k = HIT_FALLOFF) { return Math.pow(k, Math.max(0, steps | 0)); }

/** One bounce or pierce step for a book: the giant Leather-Bound Tome (tome: true) keeps full damage, every other book multiplies by HIT_FALLOFF. */
export function afterStep(fall, book, k = HIT_FALLOFF) { return book && book.tome ? fall : fall * k; }
