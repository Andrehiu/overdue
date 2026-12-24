// "Bail out" (The Sunken Stacks): three big bronze valve wheels on leaking pipes, and the water climbing up the room.
import { TAU, INK, L, BRONZE, PALE, PAPER, dark, light, part, lay, tEll, tBox, tPoly, fillEll, stroke, enter, memo, since, rising, at, show, halo, clamp01, mix, rnd, slab, rect } from './specials-common.js';

const B = 'sunken', PIPE = '#4f7f86', R = 24;
/** The pipe the wheel sits on: a short run with two flanges. */
const pipe = () => part(`sp|${B}|pipe`, [-54, -22, 54, 26], (g) => {
  slab(g, rect(-44, -9, 88, 20, 4), PIPE, -9, 11); for (const x of [-48, 38]) slab(g, rect(x, -14, 10, 30, 3), dark(PIPE, 0.12), -14, 16);
  for (const x of [-43, 43]) for (const y of [-8, 1, 10]) fillEll(g, x, y, 1.8, 1.8, light(PIPE, 0.5)); tEll(g, 0, 1, 19, 17, dark(PIPE, 0.1), L);
});
/** The wheel: how = 'next' (bright), 'wait' (dull) or 'done' = shut for good (it has gone green). */
const wheel = (how) => part(`sp|${B}|wheel|${how}`, [-32, -32, 32, 32], (g) => {
  const c = how === 'done' ? '#6fa896' : how === 'next' ? BRONZE : '#6a5442'; g.lineCap = 'round';
  for (const [col, w] of [[INK, 11], [c, 6.4]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU - Math.PI / 2; g.moveTo(0, 0); g.lineTo(Math.cos(a) * R, Math.sin(a) * R); } g.stroke(); g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke(); }
  g.strokeStyle = light(c, 0.5); g.lineWidth = 2; g.beginPath(); g.arc(0, 0, R + 1, Math.PI * 1.02, Math.PI * 1.6); g.stroke();
  for (let i = 0; i < 5; i++) { const a = (i + 0.5) / 5 * TAU - Math.PI / 2; tEll(g, Math.cos(a) * R, Math.sin(a) * R, 4.6, 4.6, c, L, 0, 3); }
  tEll(g, 0, 0, 8, 8, light(c, 0.12), L); fillEll(g, 0, 0, 2.6, 2.6, INK);
  g.fillStyle = how === 'wait' ? '#8d8f94' : PALE; g.beginPath(); g.arc(0, -R, 3.2, 0, TAU); g.fill();   // a pale mark on the rim, so you see it turn
});
const sheet = (i) => part(`sp|${B}|sheet${i}`, [-14, -11, 14, 11], (g) => { tPoly(g, i ? [[-9, -6], [8, -7], [10, 5], [-8, 7]] : [[-8, -7], [9, -5], [7, 7], [-10, 5]], '#dfe6da', L, 3.2); for (const y of [-2, 2]) stroke(g, [[-5, y], [5, y]], '#8fa9ab', 1.3); });
/** The edge of the water: a wave along the whole room. */
function wave(ctx, W, y, t, amp) { for (let x = -20; x <= W + 28; x += 28) ctx.lineTo(x, y + Math.sin(x * 0.019 + t * 1.3) * amp + Math.sin(x * 0.043 - t * 1.9) * amp * 0.45); }

export function drawBail(s, ctx, env) {
  const t = enter(B, env), m = memo(s), lit = env.lit, W = s.f.W, H = s.f.H, w = env.spots.find((p) => p.kind === 'water'), top = w ? w.y - w.h / 2 : H;
  const next = env.spots.find((p) => p.state === 'next' && p.kind === 'valve');
  s.valves.forEach((v, i) => {
    const done = v.k >= 1, hot = !!next && next.x === v.x && next.y === v.y, turning = rising(m, `k${i}`, v.k, env);
    const shut = since(m, `d${i}`, done, env), pop = 1 + 0.16 * Math.max(0, 1 - shut / 0.3), shake = turning && env.motion ? Math.sin(t * 40) * 0.6 : 0;
    if (!lit) fillEll(ctx, v.x + 2, v.y + 22, 46, 10, 'rgba(0,0,0,0.35)');
    show(ctx, lit, hot ? 0.5 : 0.15, pipe(), v.x, v.y); show(ctx, lit, turning ? 0.35 : hot ? 1 : done ? 0.3 : 0.12, wheel(done ? 'done' : hot ? 'next' : 'wait'), v.x + shake, v.y, v.k * TAU * 1.25, pop);
    if (done) return;
    // the leak: less and less as the wheel closes
    const n = env.motion ? 7 : 4, left = 1 - 0.75 * v.k; ctx.fillStyle = lit ? '#6fb4e8' : '#a9d8f5';
    for (let j = 0; j < n; j++) { const u = env.motion ? (t * 1.3 + j / n) % 1 : j / n, side = j % 2 ? 1 : -1, x = v.x + side * (46 + 26 * u * left), y = v.y - 6 - Math.sin(u * Math.PI) * 16 * left + 22 * u * u; at(ctx, (lit ? 0.8 : 0.9) * (1 - u * u), () => { ctx.beginPath(); ctx.arc(x, y, 3.4 - 1.6 * u, 0, TAU); ctx.fill(); }); }
  });
  if (top >= H - 1) return;
  if (!lit) {
    ctx.fillStyle = 'rgba(40,104,168,0.5)'; ctx.beginPath(); ctx.moveTo(-20, H + 20); wave(ctx, W, top, t, 5); ctx.lineTo(W + 20, H + 20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(20,60,120,0.35)'; ctx.beginPath(); ctx.moveTo(-20, H + 20); wave(ctx, W, top + 46, t * 0.7 + 2, 7); ctx.lineTo(W + 20, H + 20); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(170,220,245,0.3)'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath();   // glints
    for (let i = 0; i < 26; i++) { const x = rnd(i) * W, y = H - 14 - rnd(i, 1) * (H * 0.8), l = 12 + rnd(i, 2) * 18, d = Math.sin(t * 0.9 + i) * 8; if (y > top + 22) { ctx.moveTo(x + d, y); ctx.quadraticCurveTo(x + d + l / 2, y - 5, x + d + l, y); } } ctx.stroke();
    for (let i = 0; i < 4; i++) { const x = W * (0.24 + 0.17 * i) + Math.sin(t * 0.5 + i * 2) * 14, y = top + 20 + (i % 2) * 16; if (y < H - 20) lay(ctx, sheet(i % 2), x, y + Math.sin(t * 1.6 + i) * 2.5, Math.sin(t * 0.8 + i) * 0.25); }
    return;
  }
  ctx.lineCap = 'round'; for (const [col, lw, a, dy] of [['#4f9fe8', 9, 0.35, 5], ['#d6f1ff', 3, 0.95, 0]]) at(ctx, a, () => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); wave(ctx, W, top + dy, t, 5); ctx.stroke(); });
}
