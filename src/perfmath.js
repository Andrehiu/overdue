// Phone performance meter maths (v1.28.2, ?perf=1). Pure (no DOM), unit-tested in test/perfmath.test.js.
// A frame sample is { t, dt, upd, drw }: end time (ms), interval since the previous frame (ms), JS update ms, JS draw-call ms.
export const SHORT_MS = 2000, LONG_MS = 10000, DROP_MS = 20;

/** Nearest-rank percentile of a list of numbers (p in 0..100). Empty list = 0. */
export function percentile(list, p) {
  if (!list.length) return 0;
  const s = [...list].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil(p / 100 * s.length) - 1))];
}

/** Everything the overlay shows, from the frames seen so far. avg/p95/fps/upd/drw/rest use the last 2 s; dropped (interval > 20 ms) counts the last 10 s.
 *  rest = interval - JS (update + draw call): roughly GPU + browser raster time, never below 0. */
export function summarize(frames, now) {
  const recent = frames.filter((f) => f.t > now - SHORT_MS);
  const dropped = frames.filter((f) => f.t > now - LONG_MS && f.dt > DROP_MS).length;
  if (!recent.length) return { fps: 0, avg: 0, p95: 0, upd: 0, drw: 0, rest: 0, dropped };
  const mean = (k) => recent.reduce((a, f) => a + f[k], 0) / recent.length;
  const avg = mean('dt'), upd = mean('upd'), drw = mean('drw');
  return { fps: avg > 0 ? 1000 / avg : 0, avg, p95: percentile(recent.map((f) => f.dt), 95), upd, drw, rest: Math.max(0, avg - upd - drw), dropped };
}
