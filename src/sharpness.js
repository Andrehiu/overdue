// How sharp the game canvas is (device pixels per CSS px). Pure: main.js applies it.
// Big screens would draw twice the pixels of a phone for the same picture, so the canvas is capped in size (but never below 1.5x by
// size alone: an iPad has to look good); and a screen that can't keep up in play steps down once or twice. Never back up: a picture that keeps changing would flicker.
export const MAX_PIXELS = 1.6e6, CAP_FLOOR = 1.5, MIN_DPR = 1.25, SLOW_MS = 20, WINDOW_S = 2;
const STEPS = [1, 0.87, 0.75];   // of the capped ratio

/** The ratio for a canvas of cw x ch CSS px: at most 2, at most MAX_PIXELS in all unless that is under CAP_FLOOR, and `step` steps down (never below MIN_DPR by stepping). */
export function sharpness(device, cw, ch, step = 0) {
  const top = Math.min(2, device || 1, Math.max(CAP_FLOOR, Math.sqrt(MAX_PIXELS / Math.max(1, cw * ch))));
  return Math.max(Math.min(MIN_DPR, top), top * STEPS[Math.min(step, STEPS.length - 1)]);
}

/** Watches frame times in play. frame(seconds, playing) is true when the median of the last WINDOW_S was over SLOW_MS: step down now. */
export function slowWatch() {
  let times = [], span = 0, step = 0;
  return {
    get step() { return step; },
    frame(s, playing) {
      if (!playing || s > 0.25 || step >= STEPS.length - 1) { times = []; span = 0; return false; }   // a menu, a hidden tab, or nothing left to give
      times.push(s); span += s;
      if (span < WINDOW_S) return false;
      const median = times.sort((a, b) => a - b)[times.length >> 1];
      times = []; span = 0;
      if (median * 1000 <= SLOW_MS) return false;
      step++;
      return true;
    },
  };
}
