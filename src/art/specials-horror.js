// "Don't wake it" (The Horror): fat candles, floorboards that look as if they squeak, and something large asleep against the far wall.
import { aroundShelves, TAU, INK, L, PAPER, PALE, WARM, dark, light, part, lay, tEll, tBox, tPoly, fillEll, stroke, enter, memo, since, at, show, halo, clamp01, mix, ease, rnd } from './specials-common.js';

const B = 'horror', WAX = '#e6dccb', FUR = '#2a1c38', WOOD = '#9a7a68';
const candle = (lit) => part(`sp|${B}|candle${lit ? 1 : 0}`, [-24, -24, 24, 26], (g) => {
  tEll(g, 0, 14, 17, 7, '#6d5a7c', L); tEll(g, 17, 13, 4.5, 4, '#6d5a7c', L, 0, 3.4);
  tBox(g, -9, -11, 18, 26, 4, lit ? light(WAX, 0.3) : WAX, L); g.fillStyle = lit ? light(WAX, 0.7) : dark(WAX, 0.12); g.beginPath(); g.ellipse(0, -9, 7.5, 2.8, 0, 0, TAU); g.fill();
  for (const [x, h] of [[-7, 11], [-1.5, 6], [5, 14]]) { g.strokeStyle = light(WAX, 0.35); g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, -8); g.lineTo(x, -8 + h); g.stroke(); }
  stroke(g, [[0, -10], [0.8, -17]], INK, 2.6);
});
const flame = () => part(`sp|${B}|flame`, [-11, -24, 11, 6], (g) => { for (const [k, c] of [[1.25, INK], [1, '#ffb866'], [0.62, '#fff3cf']]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, -17 * k); g.quadraticCurveTo(8 * k, -5 * k, 0, 1.5 * k); g.quadraticCurveTo(-8 * k, -5 * k, 0, -17 * k); g.fill(); } });
/** A loose plank: split, one end sprung up, nails half out. Three of them, so a floor full does not repeat. */
const board = (i) => part(`sp|${B}|board${i}`, [-30, -17, 30, 19], (g) => {
  const e = [0, 3, -2][i]; g.fillStyle = 'rgba(0,0,0,0.75)'; g.beginPath(); g.roundRect(-23, -10, 47, 23, 3); g.fill();   // the dark under it
  tPoly(g, [[-22, -11 + e], [3, -10], [-1, -5], [5, -1], [-22, 0]], WOOD, L, 3.6); tPoly(g, [[7, -12], [24, -13 - e], [21, -7], [25, -2], [9, -1], [4, -6]], light(WOOD, 0.14), L, 3.6);
  tPoly(g, [[-24, 3], [-6, 2], [23, 3 + e / 2], [20, 6], [24, 11], [-19, 11], [-23, 7]], light(WOOD, 0.07), L, 3.6);
  for (const [x, y] of [[-17, -6 + e], [18, -8 - e], [-16, 7], [16, 7]]) { fillEll(g, x, y, 2.4, 2.4, INK); fillEll(g, x - 0.5, y - 0.7, 1.4, 1.4, '#cfc4d6'); }
  stroke(g, [[-11, -6], [-4, -6.5]], dark(WOOD, 0.4), 1.2); stroke(g, [[-8, 7], [8, 7.5]], dark(WOOD, 0.4), 1.2);
});
const creak = () => part(`sp|${B}|creak`, [-12, -14, 12, 14], (g) => { for (const [r, w] of [[5, 2.6], [11, 2.6]]) { g.strokeStyle = PALE; g.lineWidth = w; g.beginPath(); g.arc(-4, 0, r, -0.8, 0.8); g.stroke(); } });

// ---- the sleeper: a mountain of fur whose back is against the bottom wall. x = its middle, y = 0 is the wall
const SW = 250, SH = 92;
const hill = (g) => { g.moveTo(-SW, 30); g.quadraticCurveTo(-SW + 14, -18, -170, -36); for (let i = 0; i < 15; i++) { const x = mix(-160, 160, i / 14), y = -SH + 40 * (x / 160) ** 2; g.lineTo(x - 7, y + 5 + (i % 2) * 4); g.lineTo(x + 3, y - 6 - (i % 3) * 3); } g.lineTo(172, -36); g.quadraticCurveTo(SW - 14, -18, SW, 30); g.closePath(); };
const body = () => part(`sp|${B}|sleeper`, [-SW - 10, -SH - 46, SW + 10, 34], (g) => {
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 92, -SH + 22); g.lineTo(s * 134, -SH - 36); g.lineTo(s * 142, -SH + 40); g.closePath(); g.strokeStyle = '#7f6799'; g.lineWidth = 7; g.stroke(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); g.fillStyle = FUR; g.fill(); g.fillStyle = '#4a2c4c'; g.beginPath(); g.moveTo(s * 106, -SH + 16); g.lineTo(s * 130, -SH - 16); g.lineTo(s * 133, -SH + 28); g.fill(); }
  g.beginPath(); hill(g); g.strokeStyle = '#7f6799'; g.lineWidth = 7; g.stroke(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); g.fillStyle = FUR; g.fill();
  g.save(); g.clip(); g.strokeStyle = '#4a365e'; g.lineWidth = 2.6; g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const x = (rnd(i, 5) - 0.5) * 2 * (SW - 40), y = -8 - rnd(i, 6) * (SH - 22); if (Math.abs(x) < 104 && y > -66) continue; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 3, y + 8, x + 1, y + 13); g.stroke(); } g.restore();
  tEll(g, 0, -28, 11, 7, '#5b3a5c', L); fillEll(g, -4, -27, 2, 2.6, INK); fillEll(g, 4, -27, 2, 2.6, INK);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) tEll(g, s * (182 + i * 19), -2 + i * 3, 11, 12, '#3a2949', L);   // paws
}, 1.6);
const lidShut = () => part(`sp|${B}|lid`, [-32, -14, 32, 18], (g) => { g.lineCap = 'round'; for (const [c, w] of [[INK, 9], ['#a58cbf', 4.4]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, -16, 27, 0.55, Math.PI - 0.55); g.stroke(); } for (const x of [-15, 0, 15]) stroke(g, [[x, 10 - Math.abs(x) * 0.22], [x * 1.25, 16 - Math.abs(x) * 0.2]], '#a58cbf', 2.4); });
const zed = () => part(`sp|${B}|z`, [-13, -13, 13, 13], (g) => { for (const [c, w] of [[INK, 7.5], ['#b9a5d6', 3.6]]) stroke(g, [[-6, -7], [6, -7], [-6, 7], [6, 7]], c, w); });
/** The clearest stretch of the bottom wall: fewest shelves and boards. */
export function bed(s) {
  const f = s.f; let best = f.W / 2, low = 1e9;
  for (let u = 0.34; u <= 0.62; u += 0.02) { let n = Math.abs(u - 0.48); const x = f.W * u; for (let dx = -200; dx <= 200; dx += 25) for (const y of [f.H - 15, f.H - 45, f.H - 75]) if (f.solid(x + dx, y)) n += Math.abs(dx) < 110 ? 3 : 1; for (const b of s.boards) if (b.y > f.H - 120 && Math.abs(b.x - x) < 120) n += 6; if (n < low) { low = n; best = x; } }
  return best;
}
/** One eye: shut, or open a slit (o = 0..1) and looking at you. */
function eye(ctx, x, y, o, a, lit) {
  if (o < 0.06) { lay(ctx, lidShut(), x, y); return; }
  const h = 15 * o, px = x + Math.cos(a) * 9, py = y + Math.sin(a) * 4;
  if (lit) { ctx.save(); ctx.beginPath(); ctx.ellipse(x, y, 24, h, 0, 0, TAU); ctx.clip(); ctx.beginPath(); ctx.rect(x - 30, y - 20, 60, 40); ctx.ellipse(px, py, 5, 13, 0, 0, TAU); ctx.fillStyle = '#8d8560'; ctx.fill('evenodd'); ctx.restore(); return; }   // light only adds: leave the pupil out
  fillEll(ctx, x, y, 28, h + 4, INK); fillEll(ctx, x, y, 24, h, '#efe3b0'); ctx.save(); ctx.beginPath(); ctx.ellipse(x, y, 24, h, 0, 0, TAU); ctx.clip(); fillEll(ctx, px, py, 5, 13, INK); ctx.restore();
}
function sleeper(s, ctx, env, t, m) {
  m.x ??= bed(s); const lit = env.lit, y = s.f.H + 2, near = s.woke / s.max, stir = s.quietT > 0 ? Math.sin(clamp01(s.quietT / 1.2) * Math.PI) : 0;
  const breath = Math.sin(t * (1.1 + near * 1.6)), sy = 1 + 0.03 * breath + 0.1 * (env.motion ? stir : 0), jolt = env.motion ? Math.sin(t * 34) * 3 * stir : 0, open = Math.max(near * 0.34, stir * 0.8);
  ctx.save(); aroundShelves(ctx, s, m);
  show(ctx, lit, 0.6, body(), m.x + jolt, y, 0, 1, sy);
  const draw = () => { for (const d of [-1, 1]) eye(ctx, m.x + jolt + d * 52, y - 52 * sy, open, Math.atan2(s.at.y - y + 52, s.at.x - m.x), lit); };
  if (lit) at(ctx, 1.1, draw); else draw();
  ctx.restore();
  if (!stir) for (let i = 0; i < 3; i++) { const u = env.motion ? (t * 0.28 + i / 3) % 1 : 0.25 + i * 0.25; at(ctx, Math.sin(u * Math.PI) * (lit ? 1.2 : 1) * (1 - near * 0.7), () => lay(ctx, zed(), m.x + 64 + u * 66 + Math.sin(u * 7) * 6, y - SH - 4 - u * 62, 0.2, 0.55 + u * 0.7)); }
}

export function drawCandles(s, ctx, env) {
  const t = enter(B, env), m = memo(s), lit = env.lit; sleeper(s, ctx, env, t, m);
  s.boards.forEach((b, i) => {
    const on = s.on === b, k = since(m, `b${i}`, on, env), give = on ? 2.5 : 0;
    show(ctx, lit, on ? 0.7 : 0.3, board(i % 3), b.x, b.y + give, on && k < 0.4 ? Math.sin(k * 40) * 0.05 : (i % 2 ? 0.05 : -0.04));
    if (on) for (const d of [-1, 1]) at(ctx, 1, () => lay(ctx, creak(), b.x + d * 34, b.y - 4, 0, d, 1));
  });
  s.candles.forEach((v, i) => {
    const done = v.k >= 1, on = v.k > 0, age = since(m, `f${i}`, done, env), next = env.spots.some((p) => p.kind === 'candle' && p.state === 'next' && p.x === v.x && p.y === v.y);
    if (!lit) fillEll(ctx, v.x + 2, v.y + 19, 21, 7, 'rgba(0,0,0,0.45)');
    if (lit && on) { const f = 1 + 0.06 * Math.sin(t * 11 + i) + 0.05 * Math.sin(t * 17); at(ctx, done ? 0.6 : 0.5 * v.k, () => lay(ctx, halo(B, WARM), v.x, v.y - 14, 0, (done ? 1.7 : 0.5 + v.k * 0.6) * f)); }
    show(ctx, lit, done ? 0.1 : next ? 0.3 : 0.4, candle(done), v.x, v.y);
    if (on) { const f = done ? 1 + 0.35 * Math.max(0, 1 - age / 0.3) : 0.25 + 0.55 * v.k, w = Math.sin(t * 9 + i * 2) * 0.1; show(ctx, lit, 0.45, flame(), v.x + 0.8, v.y - 16, w, f, f * (1 + 0.08 * Math.sin(t * 13 + i))); }
  });
}
