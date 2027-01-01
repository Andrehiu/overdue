// The ring round what can be hit (src/hit-area.js): a true circle round the tested point. It doesn't lean, hop or blink with the body, and no perk or outfit changes it.
// Pale with a thin ink line on both sides, so it reads on a white hat and on a black floor. Never red, orange or gold: those are danger and pickups.
import { TAU, INK } from '../toon.js';

export const RING = { color: '#f4fff9', w: 1.5, ink: 0.9 };
export function drawHitRing(ctx, x, y, r) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  ctx.strokeStyle = INK; ctx.lineWidth = RING.w + RING.ink * 2; ctx.stroke();
  ctx.strokeStyle = RING.color; ctx.lineWidth = RING.w; ctx.stroke();
}
