// "Stop the clock" (The Clockwork Archive): three great floor gears, each with a brake lever that rides round on it.
import { TAU, INK, L, BRONZE, PALE, TEAL, dark, light, part, lay, tEll, tBox, tPoly, fillEll, stroke, enter, memo, since, rising, at, show, halo, clamp01, back } from './specials-common.js';

const B = 'clock', DIM = '#75604f', RIM = 0.66, T = 14;   // teeth
/** A gear lying in the floor: dull metal, so you and the monsters stand out on it. */
const gear = (r, still) => part(`sp|${B}|gear${still ? 1 : 0}|${r}`, [-r - 14, -r - 14, r + 14, r + 14], (g) => {
  const c = still ? '#5b6a70' : DIM, teeth = (k) => { g.beginPath(); for (let i = 0; i < T; i++) { const a = i / T * TAU, d = TAU / T; for (const [u, q] of [[-0.3, r - 4], [-0.2, r + 7], [0.2, r + 7], [0.3, r - 4]]) g.lineTo(Math.cos(a + u * d) * q * k, Math.sin(a + u * d) * q * k); } g.closePath(); };
  teeth(1); g.strokeStyle = INK; g.lineWidth = 7; g.stroke(); g.fillStyle = dark(c, 0.3); g.fill(); g.save(); g.clip(); g.translate(-3, -4); teeth(0.985); g.fillStyle = c; g.fill(); g.restore();
  // the plate you stand on: planks of metal, a ring, five round holes
  g.strokeStyle = dark(c, 0.35); g.lineWidth = 3; for (const k of [0.86, 0.3]) { g.beginPath(); g.arc(0, 0, r * k, 0, TAU); g.stroke(); }
  for (let i = 0; i < 5; i++) { const a = (i + 0.5) / 5 * TAU, x = Math.cos(a) * r * 0.58, y = Math.sin(a) * r * 0.58; fillEll(g, x, y, r * 0.17, r * 0.17, dark(c, 0.62)); g.strokeStyle = light(c, 0.2); g.lineWidth = 2; g.beginPath(); g.arc(x, y, r * 0.17, 0.4, 2.7); g.stroke(); }
  for (let i = 0; i < T; i++) { const a = (i + 0.5) / T * TAU; fillEll(g, Math.cos(a) * r * 0.93, Math.sin(a) * r * 0.93, 2.6, 2.6, light(c, 0.35)); }
  tEll(g, 0, 0, 15, 15, still ? '#7d8f94' : BRONZE, L); fillEll(g, 0, 0, 5, 5, INK);
}, 1.8);
/** The half circle in which the brake works: two rails and small arrows' feet. */
const arc = (r) => part(`sp|${B}|arc|${r}`, [-r, -r, r, 12], (g) => { g.lineCap = 'round'; for (const [w, c] of [[30, 'rgba(155,231,220,0.16)']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r * RIM, Math.PI, TAU); g.stroke(); } g.strokeStyle = TEAL; g.lineWidth = 3; g.setLineDash([10, 9]); for (const d of [-17, 17]) { g.beginPath(); g.arc(0, 0, r * RIM + d, Math.PI, TAU); g.stroke(); } g.setLineDash([]); }, 1.6);
const chevron = () => part(`sp|${B}|chev`, [-9, -10, 9, 10], (g) => { for (const [c, w] of [[INK, 7], [PALE, 3.2]]) stroke(g, [[-3, -6], [4, 0], [-3, 6]], c, w); });
/** The brake: a plate with a slot, and a lever with a pale ball. k = how far it is pulled. */
const plate = (on) => part(`sp|${B}|plate${on ? 1 : 0}`, [-20, -20, 20, 20], (g) => { tEll(g, 0, 0, 15, 15, on ? '#7fc4b8' : '#8b8fa8', L); fillEll(g, 0, 0, 10, 4, INK); });
const lever = (hot) => part(`sp|${B}|lever${hot ? 1 : 0}`, [-10, -34, 10, 8], (g) => { tBox(g, -3.5, -24, 7, 28, 3, hot ? '#d9f6f0' : '#858aa3', L); tEll(g, 0, -25, 7, 7, hot ? '#ffffff' : '#9aa6bd', L, 0, 4); });
const spark = () => part(`sp|${B}|spark`, [-9, -3, 9, 3], (g) => { stroke(g, [[-6, 0], [6, 0]], '#fff1c9', 3); });

export function drawClock(s, ctx, env) {
  const t = enter(B, env), m = memo(s), lit = env.lit, n = s.gears.find((g) => g.k < 1);
  s.gears.forEach((g, i) => {
    const done = g.k >= 1, r = Math.round(g.r), hot = g === n, open = Math.sin(g.a) < 0;
    if (!lit) { ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.arc(g.x, g.y, r + 11, 0, TAU); ctx.fill(); }
    show(ctx, lit, hot ? 0.22 : 0.12, gear(r, done), g.x, g.y, g.a);
    if (hot) { show(ctx, lit, open ? 0.9 : 0.55, arc(r), g.x, g.y); }
    if (!done) for (let j = 0; j < 3; j++) { const a = g.a + (j + 0.5) / 3 * TAU + 0.5; show(ctx, lit, hot ? 0.5 : 0.25, chevron(), g.x + Math.cos(a) * r * 0.86, g.y + Math.sin(a) * r * 0.86, a + g.dir * Math.PI / 2); }   // which way it turns
  });
  s.gears.forEach((g, i) => {
    const done = g.k >= 1, x = g.x + Math.cos(g.a) * g.r * RIM, y = g.y + Math.sin(g.a) * g.r * RIM, hot = g === n, open = Math.sin(g.a) < 0, busy = rising(m, `k${i}`, g.k, env) && !done, age = since(m, `d${i}`, done, env);
    const lean = done ? 1.15 * back(clamp01(age / 0.25)) : -0.55 + 1.5 * g.k + (busy && env.motion ? Math.sin(t * 45) * 0.05 : 0);
    if (lit && hot && open && !busy) at(ctx, 0.8, () => lay(ctx, halo(B, TEAL), x, y, 0, 0.75));
    const glow = done ? 0.15 : hot ? (busy ? 0.35 : open ? 1 : 0.6) : 0.12, big = hot ? 1.4 : 1; show(ctx, lit, glow, plate(done || (hot && open)), x, y, 0, big, big); show(ctx, lit, glow, lever(hot), x, y, lean, big, big);   // the next one is the big bright one
    if (busy) for (let j = 0; j < 6; j++) { const u = env.motion ? (t * 2.4 + j * 0.31) % 1 : 0.5, a = -2.6 + j * 0.42; at(ctx, (1 - u) * 1.6, () => lay(ctx, spark(), x + Math.cos(a) * (12 + 26 * u), y + Math.sin(a) * (12 + 26 * u) + 14 * u * u, a, 1 - 0.5 * u)); }
  });
}
