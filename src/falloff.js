// v1.19.0 hit falloff: every bounce and every pierce makes that book hit softer, so
// books x (1 + bounces) x (1 + pierce) stops multiplying at full damage. Pure; tuned in one place.
export const HIT_FALLOFF = 0.7;    // damage kept after each bounce or pierce (hit 1 = 100%, hit 2 = 70%, hit 3 = 49%...)

/** Damage multiplier for a book that has already bounced/pierced `steps` times. */
export function falloffMult(steps, k = HIT_FALLOFF) { return Math.pow(k, Math.max(0, steps | 0)); }

/** One bounce or pierce step for a book: the giant Leather-Bound Tome (tome: true) keeps full damage, every other book multiplies by HIT_FALLOFF. */
export function afterStep(fall, book, k = HIT_FALLOFF) { return book && book.tome ? fall : fall * k; }

/** v1.23.0 Trilogy: books 2..n of a throw hit for this share of damage (the first book stays full). Margin, Saga, Compass, splits and the Tome are not Trilogy books. */
export const TRILOGY_SHARE = 0.8;
/** Damage share for book `i` (0-based) of a Trilogy throw. */
export const trilogyShare = (i, k = TRILOGY_SHARE) => (i > 0 ? k : 1);
