// Enemy pages: the one way anything shoots at the player. Moved out of main.js unchanged.
import { game, hazards, sound } from './state.js';
import { TAU } from './util.js';

let hazPat = 'page';             // which attack the next hazard comes from (for 'what killed you')
export const setHazPat = (v) => { hazPat = v; };
const MAX_HAZARDS = 260;
export function shootHazard(x, y, a, s) {
  if (hazards.length >= MAX_HAZARDS) return;
  s *= game.diff ? game.diff.hazardSpeed : 1; // story: pages fly faster in later rooms and wings
  hazards.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 5, life: 6, rot: a, pat: hazPat, orb: false });
}
export function fan(x, y, a, n, spread, s) { for (let i = 0; i < n; i++) shootHazard(x, y, a + (i - (n - 1) / 2) * spread, s); sound.play('shoot'); }
export function radial(x, y, n, s, off) { for (let i = 0; i < n; i++) shootHazard(x, y, off + (i / n) * TAU, s); sound.play('shoot'); }
