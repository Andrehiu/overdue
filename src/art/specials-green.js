// "Prune the heart" (The Overgrown Conservatory): one big beating root, its vines creeping over the floor, and three buds to cut off.
import { TAU, INK, L, WARM, PALE, dark, light, part, lay, tEll, tPoly, fillEll, stroke, enter, memo, since, rising, at, show, halo, clamp01, mix, ease, rnd } from './specials-common.js';

const B = 'green', STEM = '#4f8a4c', LEAF = '#5fa85a', BUD = '#e58ab8';
const heart = (g, k) => { g.moveTo(0, 34 * k); g.bezierCurveTo(-46 * k, 8 * k, -40 * k, -34 * k, -16 * k, -31 * k); g.quadraticCurveTo(-3 * k, -30 * k, 0, -17 * k); g.quadraticCurveTo(4 * k, -34 * k, 20 * k, -30 * k); g.bezierCurveTo(44 * k, -25 * k, 42 * k, 10 * k, 0, 34 * k); };
const roots = () => part(`sp|${B}|roots`, [-78, -52, 78, 60], (g) => { g.lineCap = 'round'; const R = [[-30, 6, -56, 4, -70, 24], [-24, 20, -40, 38, -44, 54], [0, 30, -6, 44, 6, 56], [24, 20, 44, 34, 48, 52], [30, 4, 54, 0, 72, 16], [-26, -20, -48, -30, -62, -26], [28, -18, 50, -32, 64, -30]]; for (const [c, w] of [[INK, 13], ['#7a5638', 8]]) for (const r of R) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(r[0], r[1]); g.quadraticCurveTo(r[2], r[3], r[4], r[5]); g.stroke(); } });
/** The heart; `dim` = at 60% brightness while a bud is left, so the buds draw the eye. */
const bulb = (dim) => part(`sp|${B}|heart${dim ? 0 : 1}`, [-52, -46, 52, 44], (g) => {
  g.lineJoin = 'round'; g.beginPath(); heart(g, 1); g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); g.fillStyle = '#5e3a26'; g.fill(); g.save(); g.clip(); g.translate(-3, -4); g.beginPath(); heart(g, 0.92); g.fillStyle = '#8a5a3a'; g.fill(); g.restore();
  g.lineCap = 'round'; for (const [c, w] of [['#4a2c1e', 5], ['#a7d86a', 2.4]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(1, -14); g.quadraticCurveTo(-6, 6, 0, 26); for (const [a, b, d, e] of [[-3, 0, -26, -10], [-3, 8, -20, 12], [0, -2, 24, -14], [0, 10, 18, 8]]) { g.moveTo(a, b); g.quadraticCurveTo((a + d) / 2, b - 6, d, e); } g.stroke(); }
  fillEll(g, -20, -20, 7, 4, light('#8a5a3a', 0.45), -0.5); for (const [x, a] of [[-4, -2], [8, -1.1]]) { g.save(); g.translate(x, -28); g.rotate(a); tPoly(g, [[0, 0], [9, -5], [19, 0], [9, 5]], LEAF, L, 3.4); g.restore(); }
  if (dim) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(-52, -46, 104, 90); }
});
const leaf = (g, x, y, a, s, c) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(9, -10, 22, 0); g.quadraticCurveTo(9, 10, 0, 0); g.strokeStyle = INK; g.lineWidth = 4.4; g.stroke(); g.fillStyle = c; g.fill(); stroke(g, [[3, 0], [17, 0]], dark(c, 0.35), 1.6); g.restore(); };
/** A tangle on the floor, about 24 px round: where you walk slower. */
const patch = (i) => part(`sp|${B}|patch${i}`, [-34, -32, 34, 32], (g) => {
  g.lineCap = 'round'; for (const [c, w] of [[INK, 9], [dark(STEM, 0.15), 5]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-24, 8 - i * 4); g.bezierCurveTo(-10, -20, 8, 22, 24, -6 + i * 3); g.moveTo(-14, 18); g.quadraticCurveTo(4, 2 - i * 5, 10, -20); g.stroke(); }
  for (let j = 0; j < 7; j++) leaf(g, Math.cos(j * 0.9 + i) * 11, Math.sin(j * 0.9 + i) * 10, j * 0.9 + i + (rnd(j, i) - 0.5), 0.62 + rnd(j, i + 3) * 0.2, j % 3 ? LEAF : dark(LEAF, 0.2));
});
/** A fat bud, opening a little as it is cut (three steps), and the clean stump that is left. */
const bud = (n) => part(`sp|${B}|bud${n}`, [-28, -30, 28, 30], (g) => {
  for (const d of [-1, 1]) leaf(g, d * 5, 12, d > 0 ? 0.3 : Math.PI - 0.3, 0.85, LEAF);
  const o = n * 4; for (const d of [-1, 1]) tPoly(g, [[d * 2, 14], [d * (15 + o), 4], [d * (13 + o), -10], [d * (3 + o), -20]], dark(BUD, 0.12), L, 3.8);
  g.beginPath(); g.moveTo(0, -23); g.quadraticCurveTo(13, -8, 9, 8); g.quadraticCurveTo(0, 18, -9, 8); g.quadraticCurveTo(-13, -8, 0, -23); g.strokeStyle = INK; g.lineWidth = 4.4; g.stroke(); g.fillStyle = BUD; g.fill(); stroke(g, [[-2, -12], [-5, 6]], light(BUD, 0.55), 2.6);
  tPoly(g, [[-11, 6], [-4, 9], [0, 4], [5, 9], [11, 6], [7, 17], [-7, 17]], STEM, L, 3.4); if (n > 0) stroke(g, [[-9, 19], [-9 + n * 9, 19]], PALE, 2.6);
});
const stump = () => part(`sp|${B}|stump`, [-20, -14, 20, 16], (g) => { leaf(g, -4, 4, Math.PI - 0.2, 0.6, dark(LEAF, 0.35)); leaf(g, 5, 5, 0.3, 0.55, dark(LEAF, 0.35)); tEll(g, 0, 4, 7, 6, dark(STEM, 0.25), L, 0, 3.4); fillEll(g, 0, 1.5, 5, 3, '#cfe0a8'); });
const petal = () => part(`sp|${B}|petal`, [-8, -6, 8, 6], (g) => { g.beginPath(); g.ellipse(0, 0, 5, 3, 0, 0, TAU); g.strokeStyle = INK; g.lineWidth = 2.6; g.stroke(); g.fillStyle = light(BUD, 0.25); g.fill(); });

/** One vine: the same wave its leaves lie on (patches() in src/specials/conservatory.js), pinned to the root and to the swaying bud. */
function stem(ctx, r, b, p) {
  const dx = b.x - r.x, dy = b.y - r.y, d = Math.hypot(dx, dy) || 1; ctx.moveTo(r.x, r.y);
  for (let i = 1; i <= 24; i++) { const u = i / 24, bend = Math.sin(u * TAU + b.phase) * 34 * clamp01(u * 6) * clamp01((1 - u) * 6); ctx.lineTo(r.x + dx * u - dy / d * bend + (p.x - b.x) * u * u, r.y + dy * u + dx / d * bend + (p.y + 12 - b.y) * u * u); }
}
export function drawHeart(s, ctx, env) {
  const t = enter(B, env), m = memo(s), lit = env.lit, buds = env.spots.filter((p) => p.kind === 'bud'), left = s.buds.filter((b) => b.k < 1).length, r = s.root;
  if (!lit) { ctx.lineCap = 'round'; for (const [c, w] of [[INK, 11], [STEM, 6.4]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); buds.forEach((p, i) => { if (p.state === 'done') return; stem(ctx, r, s.buds[i], p); }); ctx.stroke(); } }
  env.spots.forEach((p, i) => { if (p.kind !== 'vine') return; const key = `v${Math.round(p.x)},${Math.round(p.y)}`, k = clamp01(since(m, key, true, env) / 0.4); show(ctx, lit, 0.3, patch(i % 3), p.x, p.y, Math.sin(t * 1.4 + i) * 0.05 + i, mix(0.3, 1, ease(k))); });
  // the heart: slower with every bud that falls
  const beat = env.motion ? Math.max(0, Math.sin(t * (1.6 + left))) ** 8 : 0;
  if (!lit) fillEll(ctx, r.x + 3, r.y + 34, 42, 12, 'rgba(0,0,0,0.4)'); else at(ctx, (left ? 0.5 : 1) * (0.35 + 0.4 * beat), () => lay(ctx, halo(B, '#a7d86a'), r.x, r.y, 0, 1.2));
  show(ctx, lit, 0.25, roots(), r.x, r.y); show(ctx, lit, left ? 0.2 : 0.4, bulb(left > 0), r.x, r.y, 0, 1 + 0.08 * beat, 1 + 0.05 * beat);
  buds.forEach((p, i) => {
    const b = s.buds[i], done = p.state === 'done', busy = rising(m, `k${i}`, b.k, env) && !done, age = since(m, `d${i}`, done, env);
    if (done) { m[`x${i}`] ??= p.x; m[`y${i}`] ??= p.y; const x = m[`x${i}`], y = m[`y${i}`]; show(ctx, lit, 0.3, stump(), x, y + 8); if (age < 0.8) for (let j = 0; j < 7; j++) { const a = j / 7 * TAU, u = age / 0.8; at(ctx, 1 - u, () => lay(ctx, petal(), x + Math.cos(a) * 36 * ease(u), y + Math.sin(a) * 20 * ease(u) + 26 * u * u, a + u * 4)); } return; }
    const hot = p.state === 'next'; if (!lit) fillEll(ctx, p.x + 2, p.y + 20, 15, 5, 'rgba(0,0,0,0.35)'); else if (!busy) at(ctx, hot ? 1 : 0.4, () => lay(ctx, halo(B, '#e58ab8'), p.x, p.y, 0, hot ? 0.9 : 0.7));
    show(ctx, lit, busy ? 0.3 : hot ? 0.9 : 0.52, bud(b.k > 0.66 ? 2 : b.k > 0.33 ? 1 : 0), p.x, p.y, (busy && env.motion ? Math.sin(t * 38) * 0.07 : Math.sin(t * 1.7 + i) * 0.08), 1.05);
  });
}
