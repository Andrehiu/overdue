// "Closing time" (The Night Shift): four returned books on the floor, each with its own colour, and the gap in that colour waiting in the shelf.
import { TAU, INK, L, PAPER, TEAL, dark, light, part, lay, tBox, tPoly, fillEll, stroke, enter, memo, since, at, show, halo, clamp01, mix, ease, back } from './specials-common.js';

const B = 'night', COVERS = ['#4f8fe0', '#8d6be0', '#3fae8c', '#c77fc4'];   // blue, violet, green, mauve: never red or gold
/** A closed book seen from above, a date slip sticking out. */
const book = (i) => part(`sp|${B}|book${i}`, [-22, -24, 22, 24], (g) => {
  const c = COVERS[i]; tBox(g, -11, -15, 26, 34, 3, dark(c, 0.45), L); tBox(g, -11, -15, 24, 32, 2, PAPER, L); tBox(g, -14, -17, 26, 33, 4, c, L);
  g.fillStyle = dark(c, 0.35); g.fillRect(-13, -16, 5, 31); tBox(g, -4, -11, 12, 10, 2, PAPER, L); stroke(g, [[-1, -7], [5, -7]], '#a08a78', 1.4);
  for (const y of [6, 10]) stroke(g, [[-4, y], [8, y]], light(c, 0.55), 1.6);
});
/** The same book from behind, standing in the shelf: its spine. Lies along x, foot to the left. */
const spine = (i) => part(`sp|${B}|spine${i}`, [-18, -10, 18, 10], (g) => { const c = COVERS[i]; tBox(g, -13, -6, 26, 12, 3, c, L); g.fillStyle = light(c, 0.55); for (const x of [-9, 6]) g.fillRect(x, -5, 2.4, 10); g.fillStyle = PAPER; g.fillRect(-4, -3, 7, 6); });
/** The hole between two books. */
const gap = (i) => part(`sp|${B}|gap${i}`, [-24, -13, 24, 13], (g) => {
  for (const [x, c] of [[-19.5, '#6b4a3a'], [13.5, '#57506e']]) tBox(g, x, -7, 6, 14, 2, c, L);
  g.fillStyle = INK; g.beginPath(); g.roundRect(-14, -9, 28, 18, 2); g.fill(); g.strokeStyle = COVERS[i]; g.lineWidth = 1.8; g.setLineDash([4, 3]); g.beginPath(); g.roundRect(-11, -6, 22, 12, 2); g.stroke(); g.setLineDash([]);
});
const spark = () => part(`sp|${B}|spark`, [-7, -7, 7, 7], (g) => { g.fillStyle = '#ffffff'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = i % 2 ? 1.5 : 6; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); });

export function drawClosing(s, ctx, env) {
  const t = enter(B, env), m = memo(s), lit = env.lit;
  s.books.forEach((b, i) => {
    const g = b.gap, gx = g.x + g.sx * 13, gy = g.y + g.sy * 13, turn = g.sx ? Math.PI / 2 : 0, mine = s.carry === b, c = COVERS[i], puls = 0.5 + 0.5 * Math.sin(t * 4 + i);
    // the gap, or the book back home
    const home = since(m, `h${i}`, b.placed, env), k = clamp01(home / 0.35);
    if (!b.placed) {
      show(ctx, lit, mine ? 0.9 : 0.45, gap(i), gx, gy, turn);
      if (lit) at(ctx, mine ? 0.9 + 0.3 * puls : 0.4, () => lay(ctx, halo(B, c), gx - g.sx * 8, gy - g.sy * 8, 0, mine ? 1.15 + 0.12 * puls : 0.62));
    } else {
      show(ctx, lit, 0.45 + 0.8 * clamp01(1 - home / 0.9), gap(i), gx, gy, turn);
      show(ctx, lit, 0.45 + 0.8 * clamp01(1 - home / 0.9), spine(i), gx - g.sx * 26 * (1 - back(k)), gy - g.sy * 26 * (1 - back(k)), turn, mix(1.35, 1, k));
      if (lit && home < 0.7) for (let j = 0; j < 5; j++) { const a = Math.atan2(-g.sy, -g.sx) + (j - 2) * 0.5, r = 10 + 34 * ease(clamp01(home / 0.7)); at(ctx, 1.6 * (1 - home / 0.7), () => lay(ctx, spark(), gx + Math.cos(a) * r, gy + Math.sin(a) * r, a, 1.1)); }
      return;
    }
    if (mine) {   // in your arms, above your head
      const up = clamp01(since(m, `c${i}`, true, env) / 0.2), y = mix(s.at.y - 6, s.at.y - 32, ease(up)) + Math.sin(t * 7) * 1.5;
      show(ctx, lit, 0.55, book(i), s.at.x, y, Math.sin(t * 3.5) * 0.1, 0.82);
      return;
    }
    m[`c${i}`] = undefined;
    const bob = Math.sin(t * 2.2 + i * 1.7) * 1.5;
    if (!lit) { fillEll(ctx, b.x + 2, b.y + 17, 17, 6, 'rgba(0,0,0,0.4)'); lay(ctx, book(i), b.x, b.y + bob, (i % 2 ? 0.16 : -0.14)); return; }
    at(ctx, s.carry ? 0.35 : 0.8 + 0.25 * puls, () => lay(ctx, halo(B, c), b.x, b.y, 0, 0.8 + 0.06 * puls)); show(ctx, true, s.carry ? 0.35 : 0.8, book(i), b.x, b.y + bob, (i % 2 ? 0.16 : -0.14));
  });
}
