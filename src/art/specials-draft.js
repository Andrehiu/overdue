// "Finish the sentence" (The Unwritten): letters pencilled on scraps of paper, and a pen that writes the floor from one to the next.
import { aroundShelves, TAU, INK, L, PALE, TEAL, PAPER, dark, light, part, lay, tPoly, tEll, fillEll, stroke, enter, memo, since, at, show, halo, clamp01, mix, back, rnd } from './specials-common.js';

const B = 'draft', NAVY = '#26345e', WIDE = 56;   // WIDE = the rules' half width of a written line (src/specials/unwritten.js)
const FONT = 'Georgia, "Times New Roman", serif';
/** A torn scrap with its letter: 'wait' = pencil outline, 'next' = ink outline, 'done' = filled in. */
const scrap = (ch, how, i) => part(`sp|${B}|${ch}|${how}|${i}`, [-34, -34, 34, 34], (g) => {
  const pts = Array.from({ length: 12 }, (_, j) => { const a = j / 12 * TAU, r = 25 + rnd(j, i) * 4; return [Math.cos(a) * r, Math.sin(a) * r * 0.98]; }); tPoly(g, pts, how === 'done' ? '#f4ecd8' : PAPER, L, 4.2);
  g.font = `bold 38px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  if (how === 'done') { g.fillStyle = NAVY; g.fillText(ch, 0, 2); return; }
  g.strokeStyle = how === 'next' ? NAVY : '#8d8496'; g.lineWidth = how === 'next' ? 2.6 : 1.6; if (how === 'wait') g.setLineDash([4, 3]); g.strokeText(ch, 0, 2); g.setLineDash([]);
});
/** The letter alone, to fill it in from the bottom as you stand on it. */
const ink = (ch) => part(`sp|${B}|ink|${ch}`, [-24, -24, 24, 24], (g) => { g.font = `bold 38px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = NAVY; g.fillText(ch, 0, 2); });
const pen = () => part(`sp|${B}|pen`, [-10, -78, 46, 8], (g) => { g.save(); g.rotate(0.45); tPoly(g, [[0, 2], [-6, -14], [-5, -24], [5, -24], [6, -14]], '#cfd3e2', L, 3.8); stroke(g, [[0, -2], [0, -14]], INK, 1.6); fillEll(g, 0, -15, 1.8, 1.8, INK); tPoly(g, [[-5.5, -24], [5.5, -24], [7, -66], [0, -74], [-7, -66]], '#4d62a8', L, 4); g.fillStyle = PALE; g.fillRect(-5.4, -29, 10.8, 4); g.restore(); });

export function drawSentence(s, ctx, env) {
  const t = enter(B, env), m = memo(s), lit = env.lit, nx = s.letters.findIndex((l) => l.k < 1);
  // the written stretches: from the start to the first letter, on to the next, and the last one as far as the pen has got
  const runs = []; let from = s.f.spawn;
  for (const l of s.letters) { const d = Math.hypot(l.x - from.x, l.y - from.y) || 1, u = l.k < 1 ? Math.min(1, s.wrote / d) : 1; runs.push([from.x, from.y, from.x + (l.x - from.x) * u, from.y + (l.y - from.y) * u, d]); if (l.k < 1) break; from = l; }
  const tip = runs[runs.length - 1], path = () => { ctx.beginPath(); for (const [x, y, u, v] of runs) { ctx.moveTo(x, y); ctx.lineTo(u + 0.01, v); } };
  ctx.save(); aroundShelves(ctx, s, m);
  if (!lit) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [c, w] of [['rgba(20,10,8,0.55)', WIDE * 2 + 5], ['#8d8475', WIDE * 2], ['#a89e8b', WIDE * 2 - 8]]) { path(); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); }
    // handwriting along each stretch
    ctx.strokeStyle = 'rgba(38,52,94,0.5)'; ctx.lineWidth = 2.6; ctx.beginPath();
    for (const [x, y, u, v] of runs) { const len = Math.hypot(u - x, v - y); if (len < 30) continue; const cx = (u - x) / len, cy = (v - y) / len; for (const row of [-30, 0, 30]) { let pen = false; for (let d = 12; d < len - 12; d += 5) { const word = Math.floor(d / 64), gap = d % 64 > 50 || (word + row) % 7 === 0, o = row + Math.sin(d * 0.42) * (d % 25 < 8 ? 8 : 4), px = x + cx * d - cy * o, py = y + cy * d + cx * o; if (gap) { pen = false; continue; } if (pen) ctx.lineTo(px, py); else ctx.moveTo(px, py); pen = true; } } }
    ctx.stroke();
  } else { path(); ctx.lineCap = 'round'; ctx.strokeStyle = '#8a86a0'; ctx.lineWidth = WIDE * 2; at(ctx, 0.2, () => ctx.stroke()); }
  ctx.restore();
  s.letters.forEach((l, i) => {
    const how = l.k >= 1 ? 'done' : i === nx ? 'next' : 'wait', age = since(m, `d${i}`, how === 'done', env), pop = 1 + 0.25 * Math.max(0, 1 - age / 0.25), rot = (rnd(i, 9) - 0.5) * 0.25;
    if (!lit) fillEll(ctx, l.x + 2, l.y + 6, 27, 25, 'rgba(0,0,0,0.35)'); else if (how === 'next') at(ctx, l.k > 0 ? 0.25 : 0.7, () => lay(ctx, halo(B, TEAL), l.x, l.y, 0, 0.95));
    show(ctx, lit, how === 'next' ? (l.k > 0 ? 0.12 : 0.45) : how === 'done' ? 0.12 : 0.22, scrap(l.ch, how, i), l.x, l.y, rot, pop);
    if (!lit && how === 'next' && l.k > 0) { ctx.save(); ctx.beginPath(); ctx.rect(l.x - 30, l.y + 22 - 42 * l.k, 60, 60); ctx.clip(); lay(ctx, ink(l.ch), l.x, l.y, rot); ctx.restore(); }
  });
  if (nx >= 0) { const busy = Math.hypot(tip[2] - tip[0], tip[3] - tip[1]) < tip[4] - 1, w = busy ? Math.sin(t * 22) * 5 : 0; if (busy) show(ctx, lit, 0.7, pen(), tip[2], tip[3] + w, Math.sin(t * 11) * 0.08); }
}
