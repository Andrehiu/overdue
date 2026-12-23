// Pure helpers for the QA perf checks (unit-tested in test/qa-stats.test.js).
export const median = (xs) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
export const spread = (xs) => ({ min: Math.min(...xs), median: median(xs), max: Math.max(...xs) });
/** A wall-clock reading held to `limit`: one over it is taken twice more (a shared CI runner, or the other test files, can hold the
 *  CPU for a while) and the MEDIAN of the three is what counts. `ms` = that number, `runs` = every reading, for the message. */
export const timed = (measure, limit) => {
  const runs = [measure()];
  if (!(runs[0] < limit)) runs.push(measure(), measure());
  return { ms: median(runs), runs: runs.map((x) => x.toFixed(3)).join(', ') };
};
