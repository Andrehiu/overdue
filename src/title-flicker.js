// The title's lamp: every 20 to 30 s the top right wall lamp dims and comes back, twice, softly (pure, test/title-flicker.test.js).
// Drawn by render.js, only while the title itself is on screen: no timer, nothing runs in a room or behind another menu.
export const FLICKER = { every: [20, 30], keys: [[0, 0], [0.4, 0.8], [0.85, 0.12], [1.25, 0.5], [2, 0]] };   // [seconds, how dark 0..1]: 4 slow turns in 2 s
const DUR = FLICKER.keys.at(-1)[0], ease = (k) => k * k * (3 - 2 * k), frac = (x) => x - Math.floor(x);
export function dimAt(t) {
  const K = FLICKER.keys; if (!(t > 0 && t < DUR)) return 0;
  const i = K.findIndex((q) => q[0] > t), [t0, a] = K[i - 1], [t1, b] = K[i];
  return a + (b - a) * ease((t - t0) / (t1 - t0));
}
/** f = { from, at, seen }: this wait began at `from`, the lamp moves at `at`; now = seconds. How dark the lamp is now. Looking away for a second (a menu, a run) starts the wait again. */
export function lampDim(f, now) {
  if (f.seen === undefined || now - f.seen > 1 || now - f.at > DUR) { f.from = now; f.at = now + FLICKER.every[0] + (FLICKER.every[1] - FLICKER.every[0]) * frac(Math.sin(now * 12.9898) * 43758.5453); }   // its own dice: the game's stay untouched
  f.seen = now;
  return dimAt(now - f.at);
}
