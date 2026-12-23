// Shared by the special rooms' pictures (src/art/specials-<book>.js). Each exports one function, called from its room's draw(s, ctx, env):
//   env.lit false = the things on the floor, under the player and the lights · env.lit true = the same things added on top of the lights
//   ('lighter'), so they show in the dark without hiding anybody. Rules and state are src/specials/*.js; nothing here changes them.
// Cached toon sprites (keys `sp|<book>|...`): only the room you are in is kept. Red is danger and gold is an elite, so neither is used here.
import { TAU, INK, LIGHT, dark, light, cacheDrop } from '../toon.js';
import { part, lay } from './authors.js';

export { TAU, INK, dark, light, part, lay };
export { GOLD, tEll, tBox, tPoly, fillEll, stroke } from '../toon.js';
export const L = [Math.cos(LIGHT), Math.sin(LIGHT)];
export const TEAL = '#9be7dc', PALE = '#cfe8ff', PAPER = '#fff0d6', BRONZE = '#b57f45', WARM = '#ffd9a0';
export const clamp01 = (v) => (v > 0 ? (v < 1 ? v : 1) : 0), mix = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k);
export const back = (k) => { const c = 1.7, q = k - 1; return 1 + (c + 1) * q * q * q + c * q * q; };
export const rnd = (i, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

let here = '';
/** The first line of every picture: forgets the sprites of the room before, and gives the time (0 when motion is off). */
export function enter(book, env) { if (here !== book) { cacheDrop(/^sp\|/); here = book; } return env.motion ? env.time : 0; }
/** What the picture remembers about a room (when a thing changed): { } per state object, gone with it. */
const seen = new WeakMap();
export const memo = (s) => { let m = seen.get(s); if (!m) seen.set(s, (m = {})); return m; };
/** Seconds since `on` became true, 99 if it is false or motion is off (then only the finished picture shows). */
export function since(m, key, on, env) { if (!on) { m[key] = undefined; return 99; } m[key] ??= env.time; return env.motion ? env.time - m[key] : 99; }

/** Is `v` going up right now? (Remembered for 0.15 s: a fast screen draws frames in which nothing has moved.) */
export function rising(m, key, v, env) { if (v > (m[key] ?? v)) m[`${key}+`] = env.time; m[key] = v; return env.time - (m[`${key}+`] ?? -9) < 0.15; }

/** Everything drawn after this leaves the shelves free (they are walls: you must see them). Call between save and restore. */
export function aroundShelves(ctx, s, m) {
  const f = s.f, c = f.cell;
  if (!m.walls) { m.walls = []; for (let r = 0; r < f.rows; r++) for (let q = 0; q < f.cols; q++) { let n = 0; while (q + n < f.cols && f.solid((q + n + 0.5) * c, (r + 0.5) * c)) n++; if (n) { m.walls.push([q * c, r * c, n * c, c]); q += n; } } }
  ctx.beginPath(); ctx.rect(-40, -40, f.W + 80, f.H + 80); for (const w of m.walls) ctx.rect(...w); ctx.clip('evenodd');
}
/** Draws at `a` times the current alpha. */
export function at(ctx, a, draw) { const was = ctx.globalAlpha; ctx.globalAlpha = was * clamp01(a); draw(); ctx.globalAlpha = was; }
/** A sprite: on the floor as it is; over the lights as a faint copy (`glowBy`), so its colours come up out of the dark. */
export function show(ctx, lit, glowBy, c, x, y, rot, sx, sy) { if (!lit) lay(ctx, c, x, y, rot, sx, sy); else if (glowBy > 0) at(ctx, glowBy, () => lay(ctx, c, x, y, rot, sx, sy)); }
/** A soft round light, colour '#rrggbb'. */
export const halo = (book, col) => part(`sp|${book}|halo|${col}`, [-64, -64, 64, 64], (g) => { const q = g.createRadialGradient(0, 0, 2, 0, 0, 64); for (const [u, a] of [[0, 'cc'], [0.35, '66'], [1, '00']]) q?.addColorStop?.(u, col + a); g.fillStyle = q; g.fillRect(-64, -64, 128, 128); }, 1);
/** Something wide and flat: ink edge, one tone, darker below. (The round toon highlight looks wrong on it.) */
export function slab(g, path, col, y0, y1, lw = 4.4) {
  g.lineJoin = 'round'; g.beginPath(); path(g); g.strokeStyle = INK; g.lineWidth = lw; g.stroke(); g.fillStyle = col; g.fill();
  g.save(); g.clip(); const h = y1 - y0; g.fillStyle = dark(col, 0.3); g.fillRect(-2000, y1 - h * 0.28, 4000, h); g.fillStyle = light(col, 0.28); g.fillRect(-2000, y0, 4000, h * 0.12); g.restore();
}
export const rect = (x, y, w, h, r = 3) => (g) => g.roundRect(x, y, w, h, r);
