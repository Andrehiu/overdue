// Deterministic timing helpers for QA checks. Use these instead of `page.waitForTimeout(ms)` or fixed step counts:
// fixed waits race hit-stop, spawns, AI wander and slow CI frame pacing (flaky checks in v1.21.0, v1.21.2, v1.23.0, v1.23.1).
// test/qa-timing.test.js fails if scripts/qa/run.mjs gains unmarked fixed waits.
//
// Page-side (needs ?debug=1): window.__calm(noFire) clears hit-stop + slow-mo (and, with noFire, holds the player's fire);
// window.__stepUntil(fn, maxSteps, noFire) steps the sim one step at a time (calm before each) until fn(O) is truthy; returns the steps used, or -1 at the cap.
export const TIMING_JS = () => {
  window.__calm = (noFire) => { const O = __overdue; O.game.freeze = 0; O.game.timeScale = 1; if (noFire) O.player.fireT = 1e9; };
  window.__stepUntil = (fn, maxSteps = 120 * 10, noFire = false) => {
    const O = __overdue;
    for (let i = 0; i < maxSteps; i++) { if (fn(O)) return i; window.__calm(noFire); O.stepN(1); }
    return fn(O) ? maxSteps : -1;
  };
};
/** Install the helpers on a page (call after goto, and again after any reload). */
export const installTiming = (page) => page.evaluate(TIMING_JS);
/** Step the sim until `pred` (a function of the debug object) is true, capped. Returns steps used or -1. `pred` must be self-contained (it is serialised). */
export const stepUntil = (page, pred, maxSteps = 1200, noFire = false) => page.evaluate(([src, n, nf]) => window.__stepUntil(new Function('O', `return (${src})(O)`), n, nf), [pred.toString(), maxSteps, noFire]);

/** Give the page a seeded Math.random: `window.__reseed(n)` before a room is started makes that room, its spawns and their wander the same
 *  on every run. Call reseed inside the same page.evaluate as the start, so no live frame draws from it in between. */
export const seedRandom = (page) => page.evaluate(() => {
  let a = 1;
  window.__reseed = (s) => { a = s >>> 0; };
  Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
});
