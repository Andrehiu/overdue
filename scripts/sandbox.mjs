// Repeatable bot games, the way qa/trace.mjs and speed/common.mjs do it: seeded randomness from before the game's own scripts
// load (some modules keep a reference to Math.random), a frozen clock and no animation frames. Use one fresh page per run.
export function sandbox() {
  let a = 1;
  window.__reseed = (s) => { a = s >>> 0; };
  Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  performance.now = () => 0;
  Date.now = () => 1700000000000;
  window.requestAnimationFrame = () => 0;   // nothing moves unless the bot steps it
  try { localStorage.clear(); localStorage.setItem('overdue.settings.v1', JSON.stringify({ sfx: false, music: false })); } catch { /* blocked */ }
}
