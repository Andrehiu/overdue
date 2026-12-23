// "The train robbery" (The Western): a steam train that takes the whole room a minute to pass. Engine, tender, two freight cars and the mail car.
import { TAU, INK, L, BRONZE, PALE, PAPER, WARM, dark, light, part, lay, tEll, tBox, tPoly, fillEll, stroke, enter, memo, since, rising, at, show, halo, clamp01, mix, rnd, slab, rect } from './specials-common.js';

const B = 'western', IRON = '#5a5f7a', WAGON = ['#a8643c', '#7c6aa0', '#4f8478'], TOP = -34, BED = 14;   // px from the middle of the track: the roof and the car's floor
const wheel = (big) => part(`sp|${B}|wheel${big ? 1 : 0}`, [-20, -20, 20, 20], (g) => { const r = big ? 15 : 9.5; tEll(g, 0, 0, r, r, dark(IRON, 0.25), L, 0, 4); g.strokeStyle = '#a7accb'; g.lineWidth = 1.8; g.beginPath(); g.arc(0, 0, r - 3, 0, TAU); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.moveTo(0, 0); g.lineTo(Math.cos(a) * (r - 3), Math.sin(a) * (r - 3)); } g.stroke(); fillEll(g, 0, 0, 2.6, 2.6, BRONZE); });
const crate = (g, x, y, w, h, c = '#c08a55') => { slab(g, rect(x, y, w, h, 2), c, y, y + h, 4); g.strokeStyle = dark(c, 0.4); g.lineWidth = 2; g.strokeRect(x + 4, y + 4, w - 8, h - 8); stroke(g, [[x + 5, y + h - 5], [x + w - 5, y + 5]], dark(c, 0.4), 2.2); };
const frame = (g, w) => { slab(g, rect(-w / 2, BED - 5, w, 10, 2), dark(IRON, 0.2), BED - 5, BED + 5, 4); };
/** Everything that rolls is one sprite per car, w px long, drawn once. */
const engine = (w) => part(`sp|${B}|engine|${w}`, [-w / 2 - 24, -62, w / 2 + 6, 26], (g) => {
  const x = -w / 2, cab = x + w * 0.46, tender = x + w * 0.62; frame(g, w);
  tPoly(g, [[x - 20, BED + 9], [x + 12, BED - 6], [x + 12, BED + 9]], BRONZE, L); for (const u of [0.35, 0.65]) stroke(g, [[x + 12, BED - 5], [x + 12 - 30 * u, BED + 8]], INK, 1.8);   // the cow catcher
  slab(g, rect(x + 6, -22, cab - x, 34, 14), IRON, -22, 12);   // the boiler
  for (const u of [0.18, 0.42, 0.66, 0.88]) slab(g, rect(x + 6 + (cab - x) * u, -23, 7, 36, 2), BRONZE, -23, 13, 3);
  tEll(g, x + 12, -5, 9, 15, dark(IRON, 0.2), L); tEll(g, x + 9, -5, 4, 6, PALE, L, 0, 3);
  tPoly(g, [[x + 34, -20], [x + 30, -44], [x + 22, -54], [x + 62, -54], [x + 54, -44], [x + 50, -20]], dark(IRON, 0.12), L); slab(g, rect(x + 20, -58, 44, 7, 3), BRONZE, -58, -51, 3.6);   // the funnel
  for (const u of [0.46, 0.68]) { tEll(g, x + (cab - x) * u, -22, 14, 11, BRONZE, L); }
  slab(g, rect(cab, -46, w * 0.13, 58, 3), '#8a4a63', -46, 12); slab(g, rect(cab - 7, -52, w * 0.13 + 14, 9, 4), dark(IRON, 0.1), -52, -43); slab(g, rect(cab + 14, -36, w * 0.13 - 28, 20, 3), WARM, -36, -16, 3.4);
  slab(g, rect(cab + w * 0.13 - 2, 2, 20, 9, 1), dark(IRON, 0.3), 2, 11, 3);
  slab(g, rect(tender, -26, w / 2 - tender, 38, 4), '#6d5fa0', -26, 12); g.strokeStyle = light('#6d5fa0', 0.45); g.lineWidth = 2; g.strokeRect(tender + 10, -14, w / 2 - tender - 20, 18);
  for (let i = 0; i < 15; i++) tEll(g, tender + 14 + i * (w / 2 - tender - 28) / 14, -27 - (i % 3) * 4, 9, 7, '#3a3548', L, 0, 3.4);   // coal
}, 1.8);
const wagon = (i, w) => part(`sp|${B}|car${i}|${w}`, [-w / 2 - 6, -50, w / 2 + 6, 26], (g) => {
  const c = WAGON[i], x = -w / 2; frame(g, w);
  if (i === 1) {   // open: crates and barrels under the sky
    const kinds = [44, 34, 52, 30, 40, 48, 34, 44, 30, 50, 38]; let u = x + 12, n = 0;
    while (u < w / 2 - 50) { const s = kinds[n % 11], h = 22 + (n * 7) % 14; if (n % 4 === 3) { tEll(g, u + 13, -5, 13, 15, '#9a6a48', L); for (const y of [-11, 1]) stroke(g, [[u + 1.5, y], [u + 24.5, y]], '#c9cbe0', 2.4); u += 34; } else { crate(g, u, 9 - h, s, h, n % 2 ? '#c08a55' : '#a97a5c'); if (n % 3 === 0) crate(g, u + 8, 9 - h - 19, s - 16, 18, '#cfa06d'); u += s + 7; } n++; }
    slab(g, rect(x, -1, w, 12, 2), c, -1, 11); for (let k = 0; k < 12; k++) slab(g, rect(x + 6 + k * (w - 18) / 11, -7, 6, 19, 1), dark(c, 0.15), -7, 12, 2.6); return;
  }
  slab(g, rect(x, TOP, w, 46, 4), c, TOP, 12); g.strokeStyle = dark(c, 0.35); g.lineWidth = 1.6; g.beginPath(); for (let u = x + 14; u < w / 2 - 6; u += 14) { g.moveTo(u, TOP + 5); g.lineTo(u, 10); } g.stroke();
  slab(g, rect(x - 3, TOP - 6, w + 6, 9, 3), dark(c, 0.3), TOP - 6, TOP + 3);
  if (i === 0) for (const u of [-0.25, 0.25]) { slab(g, rect(u * w - 34, TOP + 5, 68, 38, 2), light(c, 0.14), TOP + 5, 11, 3.6); stroke(g, [[u * w - 28, 6], [u * w + 28, TOP + 10]], dark(c, 0.4), 3); stroke(g, [[u * w - 28, TOP + 10], [u * w + 28, 6]], dark(c, 0.4), 3); }
  else {   // the mail car: lit windows, sacks in the door
    for (const u of [-0.4, -0.29, -0.18, 0.18, 0.29, 0.4]) slab(g, rect(u * w - 15, TOP + 9, 30, 18, 3), WARM, TOP + 9, TOP + 27, 3.6);
    slab(g, rect(-34, TOP + 5, 68, 40, 2), INK, TOP + 5, 11, 3); for (const [u, r] of [[-17, 12], [4, 14], [22, 10]]) tEll(g, u, 9 - r * 0.8, r, r, '#cdb892', L, 0, 3.6); tBox(g, -5, -10, 18, 12, 2, PAPER, L); stroke(g, [[-5, -10], [4, -4], [13, -10]], INK, 1.6);
  }
}, 1.8);
const track = () => part(`sp|${B}|track`, [-30, -4, 30, 44], (g) => { for (const x of [-22, -2, 18]) { g.fillStyle = 'rgba(20,10,8,0.75)'; g.fillRect(x - 7, 14, 14, 26); g.fillStyle = '#6f5240'; g.fillRect(x - 5, 15, 10, 22); g.fillStyle = '#87684f'; g.fillRect(x - 5, 15, 10, 4); } for (const y of [18, 30]) { g.fillStyle = INK; g.fillRect(-30, y - 1, 60, 6); g.fillStyle = '#9a9fc0'; g.fillRect(-30, y, 60, 3); } }, 2);
const smoke = () => part(`sp|${B}|smoke`, [-26, -22, 26, 22], (g) => { for (const [x, y, r] of [[-9, 4, 11], [8, 5, 12], [0, -5, 13]]) fillEll(g, x, y, r + 1.6, r + 1.6, 'rgba(40,34,60,0.8)'); for (const [x, y, r] of [[-9, 4, 11], [8, 5, 12], [0, -5, 13]]) fillEll(g, x, y, r, r, '#cfc9dc'); fillEll(g, -5, -9, 6, 4, '#f1edf7'); });
const beam = () => part(`sp|${B}|beam`, [-200, -44, 2, 44], (g) => { const q = g.createLinearGradient(0, 0, -200, 0); q?.addColorStop?.(0, 'rgba(255,230,184,0.6)'); q?.addColorStop?.(1, 'rgba(255,230,184,0)'); g.fillStyle = q; for (const k of [1, 0.6]) { g.beginPath(); g.moveTo(0, -4); g.lineTo(-200, -40 * k); g.lineTo(-200, 40 * k); g.lineTo(0, 4); g.fill(); } }, 1);
/** The coupling: a hook from each car and the pin between them. Broken: the hooks hang apart. */
const hook = () => part(`sp|${B}|hook`, [-6, -10, 24, 12], (g) => { for (const [c, w] of [[INK, 10], ['#a7accb', 5.4]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(11, 0); g.arc(13, 0, 6, Math.PI * 0.9, Math.PI * 2.3); g.stroke(); } });
const pin = () => part(`sp|${B}|pin`, [-11, -14, 11, 14], (g) => { tBox(g, -4, -9, 8, 18, 3, BRONZE, L); tEll(g, 0, -8, 7, 4.5, light(BRONZE, 0.15), L, 0, 3.4); });
const bolt = () => part(`sp|${B}|bolt`, [-9, -3, 9, 3], (g) => { stroke(g, [[-6, 0], [6, 0]], '#fff1c9', 3); });

export function drawTrain(s, ctx, env) {
  const t = enter(B, env), m = memo(s), lit = env.lit, y = s.lane, W = s.f.W, w = Math.round(s.gap - 34), xOf = (i) => W + 40 + i * s.gap - s.speed * s.t, roll = env.motion ? -(s.speed * s.t) : 0;
  if (!lit) for (let x = 30; x < W + 30; x += 60) lay(ctx, track(), x, y);
  for (let i = -1; i < 3; i++) {
    const x = xOf(i) + s.gap / 2; if (x - w / 2 - 30 > W || x + w / 2 < -10) continue;
    const bump = env.motion ? Math.sin(t * 9 + i * 2) * 0.7 : 0; if (!lit) { ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(x - w / 2, y + 22, w, 14); }
    show(ctx, lit, 0.34, i < 0 ? engine(w) : wagon(i, w), x, y + bump);
    const at4 = i < 0 ? [[0.07, 0], [0.13, 0], [0.24, 1], [0.32, 1], [0.4, 1], [0.7, 0], [0.76, 0], [0.88, 0], [0.94, 0]] : [[0.06, 0], [0.12, 0], [0.88, 0], [0.94, 0]];
    for (const [u, big] of at4) show(ctx, lit, 0.3, wheel(big), x - w / 2 + w * u, y + (big ? 17 : 21), roll / (big ? 15 : 9.5));
    if (i < 0) {
      const rx = x - w / 2, a = env.motion ? (roll / 15) : 0.6; for (const [c, lw] of lit ? [['#a7accb', 3]] : [[INK, 7], ['#a7accb', 3.6]]) { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(rx + w * 0.24 + Math.cos(a) * 8, y + 17 + Math.sin(a) * 8); ctx.lineTo(rx + w * 0.4 + Math.cos(a) * 8, y + 17 + Math.sin(a) * 8); at(ctx, lit ? 0.4 : 1, () => ctx.stroke()); }   // the rod between the big wheels
      if (lit) { at(ctx, 0.85, () => lay(ctx, halo(B, WARM), rx + 4, y - 4, 0, 1)); lay(ctx, beam(), rx + 2, y - 4); }
      for (let j = 0; j < 6; j++) { const u = env.motion ? (t * 0.42 + j / 6) % 1 : (j + 0.5) / 6; at(ctx, (lit ? 0.3 : 0.85) * (1 - u) * Math.min(1, u * 8), () => lay(ctx, smoke(), rx + 42 + u * 150 + Math.sin(u * 6 + j) * 6, y - 62 - u * 26, j, 0.45 + u * 0.8)); }
    } else if (lit && i === 2) for (const u of [-0.29, 0.29]) at(ctx, 0.4, () => lay(ctx, halo(B, WARM), x + u * w, y - 14, 0, 1.4, 0.6));
  }
  for (let i = 0; i < 3; i++) {
    const x = xOf(i), k = s.links[i], done = k >= 1, busy = rising(m, `k${i}`, k, env) && !done;
    if (x > W + 60 || x < -40) continue; const age = since(m, `d${i}`, done, env), drop = done ? clamp01(age / 0.25) : 0, sh = busy && env.motion ? Math.sin(t * 50) * 1.4 : 0, gl = done ? 0.3 : busy ? 1 : 0.7;
    if (lit && !done) at(ctx, busy ? 0.9 : 0.5, () => lay(ctx, halo(B, PALE), x, y, 0, busy ? 0.75 : 0.55));
    show(ctx, lit, gl, hook(), x - 17, y + sh, drop * 0.7); show(ctx, lit, gl, hook(), x + 17, y - sh, -drop * 0.7, -1, 1);
    if (!done) show(ctx, lit, gl, pin(), x, y - 3 - k * 9 + sh, k * 0.25); else if (age < 0.6) { const u = age / 0.6; at(ctx, 1 - u, () => lay(ctx, pin(), x + 30 * u, y - 14 - 60 * u + 90 * u * u, u * 9)); }
    if (busy) for (let j = 0; j < 8; j++) { const u = env.motion ? (t * 2.6 + j * 0.37) % 1 : 0.5, a = j / 8 * TAU + rnd(j) * 0.6, r = 8 + 28 * u; at(ctx, (1 - u) * 1.8, () => lay(ctx, bolt(), x + Math.cos(a) * r, y + Math.sin(a) * r + 12 * u * u, a, 1 - 0.5 * u)); }
  }
}
