// The puddles Damp monsters leave (src/editions.js): the tide's bright water with its light edge. Each is a true circle, as wide as it slows.
// Puddles that touch are drawn as one pool: the edge runs round all of them, never through the middle. No warning colours: they only slow.
import { WATER } from './sunken.js';
const TAU = Math.PI * 2, N = 28, UNIT = Array.from({ length: N + 1 }, (_, i) => [Math.cos(i / N * TAU), Math.sin(i / N * TAU)]);
/** How strongly one shows: full, then drying up over its last `dry` s, but still plain to see while it slows. */
export const puddleAlpha = (p, life, dry = 0.4) => 0.6 + 0.4 * Math.max(0, Math.min(1, (life - p.t) / dry));
/** The pieces of the outline that lie in no other puddle (and not within `away` px of `off`) go into the current path. */
export function puddleEdge(ctx, list, r, off = null, away = 0) {
  for (const p of list) {
    let on = false;
    for (let i = 0; i < N; i++) {
      const [a, b] = UNIT[i], [c, d] = UNIT[i + 1], mx = p.x + (a + c) / 2 * r, my = p.y + (b + d) / 2 * r;
      if ((off && (mx - off.x) ** 2 + (my - off.y) ** 2 < away * away) || list.some((q) => q !== p && (mx - q.x) ** 2 + (my - q.y) ** 2 < (r - 0.5) ** 2)) { on = false; continue; }
      if (!on) ctx.moveTo(p.x + a * r, p.y + b * r); ctx.lineTo(p.x + c * r, p.y + d * r); on = true;
    }
  }
}
function edge(ctx, list, r, alpha, off, away) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); puddleEdge(ctx, list, r, off, away);
  ctx.globalAlpha = 0.5 * alpha; ctx.strokeStyle = WATER.under; ctx.lineWidth = 4.6; ctx.stroke();
  ctx.globalAlpha = alpha; ctx.strokeStyle = WATER.line; ctx.lineWidth = 2.2; ctx.stroke();
}
/** On the floor. r = the radius that slows, life = s a puddle lasts, t = game time (0 with reduced motion). */
export function drawPuddles(ctx, list, r, life, t) {
  if (!list.length) return;
  ctx.save();
  ctx.fillStyle = '#2c91a8';
  let last = -1;   // one shape for all that are equally full, so where they overlap is no darker
  for (const p of list) {
    const a = Math.round(puddleAlpha(p, life) * 5) / 5; if (a !== last) { if (last > 0) ctx.fill(); ctx.beginPath(); ctx.globalAlpha = 0.8 * a; last = a; }
    ctx.moveTo(p.x + r, p.y); ctx.arc(p.x, p.y, r, 0, TAU);
  }
  ctx.fill();
  edge(ctx, list, r - 1.1, 0.9);
  ctx.strokeStyle = WATER.foam; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.6; ctx.beginPath();   // two small waves on each
  for (const p of list) for (const [x, y, w] of [[-3, -5, 5], [3, 4, 6]]) { const o = Math.sin(t * 2.4 + p.x + y) * 1.5; ctx.moveTo(p.x + x - w + o, p.y + y); ctx.quadraticCurveTo(p.x + x + o, p.y + y - 4, p.x + x + w + o, p.y + y); }
  ctx.stroke(); ctx.restore();
}
/** Over the dark: the edge again, as the tide does, so a puddle shows away from the lamps; never across the player at `p`. */
export function drawPuddlesTop(ctx, list, r, p) { if (!list.length) return; ctx.save(); edge(ctx, list, r - 1.1, 0.6, p, 26); ctx.restore(); }
