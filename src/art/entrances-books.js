// How the book bosses arrive (story only), each in his own way. Drawing only: when and how long is src/entrance.js, the same as the rogue authors.
//   drawBookEntrance(ctx, q, pose, env)   the whole picture in ROOM coordinates, after the lights. q as in entrances.js, with q.shade from bakeShade();
//                                         env.live(ctx) draws the boss himself at his place, so he already stands as he will when the game goes on
//   bakeShade(q, live)                    his dark outline, once, as he arrives (the room is held)
//   warmBook(kind)                        the few sprites, at the room's door. All keys start with 'be|' (freeBooks()).
// Cached sprites like entrances.js; no shadowBlur, no filters, no canvases while it plays.
import { TAU, INK, GOLD, tPoly, fillEll, stroke, cacheDrop } from '../toon.js';
import { part, lay, TRIM, LV, leafAt } from './authors.js';

const clamp01 = (v) => (v > 0 ? (v < 1 ? v : 1) : 0), mix = (a, b, k) => a + (b - a) * k, ease = (k) => 1 - (1 - k) * (1 - k);
const back = (k) => { const c = 1.7, q = k - 1; return 1 + (c + 1) * q * q * q + c * q * q; };
const span = (v, a, b) => clamp01((v - a) / (b - a));
/** foot = px from his middle down to the floor he stands on; box = what his outline needs, round his middle. */
const BODY = {
  editor: { foot: 62, box: [-120, -120, 120, 100] }, mort: { foot: 52, box: [-110, -120, 110, 80] }, pen: { foot: 62, box: [-90, -110, 90, 80] },
  perennial: { foot: 44, box: [-130, -100, 130, 80] }, grandfather: { foot: 326, box: [-150, -230, 150, 340] },
};
export const BOOK_ENTRANCES = Object.keys(BODY);
const soft = (name, col, a = 0.5) => part(`be|glow|${name}`, [-100, -100, 100, 100], (g) => { const q = g.createRadialGradient(0, 0, 6, 0, 0, 100); q?.addColorStop?.(0, `rgba(${col},${a})`); q?.addColorStop?.(0.5, `rgba(${col},${a * 0.45})`); q?.addColorStop?.(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(-100, -100, 200, 200); }, 1);
const puff = () => part('be|dust', [-14, -10, 14, 10], (g) => { fillEll(g, 0, 0, 12, 7, 'rgba(255,236,206,0.55)'); fillEll(g, -2, -2, 7, 4, 'rgba(255,246,226,0.6)'); });
const sheet = () => part('be|sheet', [-15, -19, 15, 19], (g) => { tPoly(g, [[-11, -15], [10, -14], [11, 14], [-10, 15]], TRIM.page, LV, 2.4); for (const y of [-8, -2, 4]) stroke(g, [[-6, y], [6, y + 0.4]], TRIM.line, 1.4); });
const weed = () => part('be|weed', [-24, -24, 24, 24], (g) => { for (const [c, w] of [[INK, 5], ['#c08a4e', 2.6]]) { g.strokeStyle = c; g.lineWidth = w; for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(0, 0, 19, 6 + i * 2, i * 0.9, 0, TAU); g.stroke(); } } });
const sun = () => part('be|sun', [-150, -150, 150, 150], (g) => { for (const [r, c] of [[146, 'rgba(226,96,48,0.28)'], [122, 'rgba(240,124,58,0.55)'], [98, '#f7a24e']]) fillEll(g, 0, 0, r, r, c); }, 1);
const petal = () => part('be|petal', [-14, -9, 14, 9], (g) => { g.beginPath(); g.moveTo(-10, 0); g.quadraticCurveTo(0, -9, 10, 0); g.quadraticCurveTo(0, 9, -10, 0); g.fillStyle = '#d9b8ff'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); });
const leaflet = () => part('be|leaf', [-18, -14, 18, 14], (g) => leafAt(g, -8, 0, 0, 1));

export function bakeShade(q, live) {
  cacheDrop(/^be\|shade/); const b = BODY[q.kind]; if (!b) return null;
  return part('be|shade', b.box, (g) => { g.save(); g.translate(-q.x, -q.y); live(g); g.restore(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 1; g.fillStyle = '#0b0714'; g.fillRect(b.box[0], b.box[1], b.box[2] - b.box[0], b.box[3] - b.box[1]); g.globalCompositeOperation = 'source-over'; }, 1.5);
}
/** Draw `fn` scaled by (sx, sy) about the floor point under him, moved by (dx, dy). */
function about(ctx, q, foot, sx, sy, dx, dy, fn) { ctx.save(); ctx.translate(q.x + dx, q.y + foot + dy); ctx.scale(sx, sy); ctx.translate(-q.x, -q.y - foot); fn(ctx); ctx.restore(); }
const dust = (ctx, q, foot, since, a, n = 12, wide = 1) => { if (since <= 0 || since >= 0.55) return; const d = since / 0.55, o = ease(d); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * Math.PI; ctx.globalAlpha = a * (1 - d); lay(ctx, puff(), q.x + Math.cos(t) * (50 + 90 * o) * wide, q.y + foot - Math.sin(t) * 16 * o - 4 * (i % 2), 0, 1 + 1.1 * o); } };
const eyes = (ctx, x, y, gap, r, col, open) => { for (const s of [-1, 1]) { fillEll(ctx, x + s * gap, y, r, Math.max(0.5, r * 0.62 * open), col); fillEll(ctx, x + s * gap, y, r * 0.38, Math.max(0.3, r * 0.5 * open), '#fff'); } };

/** each: (ctx, q, p, env, a) with a = the alpha to draw at. p.drop, p.open, p.card 0..1, p.since = seconds since he landed. */
const SCENE = {
  // Somebody left the lamp on: it flickers, holds, and there the owl lies over its desk while the last pages settle.
  editor(ctx, q, p, env, a) {
    const k = env.motion ? p.drop : 1, on = k > 0.92 ? 1 : k > 0.55 ? 0.15 : k > 0.3 ? 0.8 : 0;
    if (on > 0) { ctx.globalAlpha = a * on; lay(ctx, soft('lamp', '255,196,110', 0.75), q.x, q.y + 10, 0, 2.4, 1.7); }
    if (p.open < 0.5) { ctx.globalAlpha = a * (0.35 + 0.65 * on); lay(ctx, q.shade, q.x, q.y); }
    ctx.globalAlpha = a * (p.open > 0 ? clamp01(p.open * 2) : 0); if (p.open > 0) about(ctx, q, BODY.editor.foot, 1, 1 + 0.03 * Math.sin(p.open * Math.PI), 0, 0, env.live);
    for (let i = 0; i < 9; i++) { const f = span(p.drop * 0.5 + p.open * 0.5, i * 0.05, 0.6 + i * 0.05), side = i % 2 ? 1 : -1; if (f <= 0) continue;
      ctx.globalAlpha = a * Math.min(1, f * 3); lay(ctx, sheet(), q.x + side * (70 + i * 17) + Math.sin(f * 7 + i) * 26 * (1 - f), q.y + 60 + (i % 3) * 17 - (1 - ease(f)) * 230, side * (0.4 + i * 0.3) + (1 - f) * 2.4, 0.9); }
  },
  // Two eyes in the dark, too far up. Then the shadow they belong to stoops, and it is only a man in a cape. Only.
  mort(ctx, q, p, env, a) {
    const rise = ease(p.drop), foot = BODY.mort.foot, shrink = p.open < 0.5 ? 1 - ease(p.open * 2) : 0, big = mix(1, 1.28, shrink) * mix(0.6, 1, rise);
    ctx.globalAlpha = a; fillEll(ctx, q.x, q.y + foot, 120 * rise, 26 * rise, '#07040d');
    ctx.globalAlpha = a * rise * 0.8; lay(ctx, soft('mort', '150,90,230', 0.7), q.x, q.y - 40, 0, 2.6);
    if (p.open < 0.5) { ctx.globalAlpha = a; about(ctx, q, foot, big * mix(0.55, 1, rise), big * rise, 0, 0, (g) => lay(g, q.shade, q.x, q.y)); eyes(ctx, q.x, q.y + foot - 104 * big * rise, 13 * big, 7 * big, '#ff4d5e', span(p.drop, 0.35, 0.8)); }
    else { const w = back(clamp01((p.open - 0.5) * 2)); ctx.globalAlpha = a; about(ctx, q, foot, w, mix(0.88, 1, clamp01(w)), 0, 0, env.live); }
    if (p.open > 0.4 && p.open < 1) { ctx.globalAlpha = a * 0.5 * (1 - (p.open - 0.4) / 0.6); lay(ctx, soft('gasp', '226,200,255', 0.9), q.x, q.y, 0, 3.4); }
  },
  // High noon: the sun behind him, a slow walk in from the right, a tumbleweed going the other way.
  pen(ctx, q, p, env, a) {
    const foot = BODY.pen.foot, walk = env.motion ? clamp01(p.drop * 0.45 + p.open * 0.55) : 1, x = (1 - walk) * 330, bob = walk < 1 ? Math.abs(Math.sin(walk * Math.PI * 4)) * 7 : 0, face = span(walk, 0.8, 1);
    ctx.globalAlpha = a * p.drop; lay(ctx, soft('noon', '255,150,70', 0.6), q.x, q.y + 6, 0, 3.4, 2.1); lay(ctx, sun(), q.x, q.y - 8 + (1 - ease(p.drop)) * 90, 0, 1);
    ctx.globalAlpha = a * p.drop; ctx.fillStyle = '#2a140f'; ctx.fillRect(q.x - 330, q.y + foot, 660, 5);
    ctx.globalAlpha = a; if (face < 1) about(ctx, q, foot, 1, 1, x, -bob, (g) => lay(g, q.shade, q.x, q.y));
    if (face > 0) { ctx.globalAlpha = a * face; env.live(ctx); }
    if (walk > 0 && walk < 1) for (let i = 0; i < 4; i++) { const at = (i + 0.5) / 4, d = (walk - at) * 5; if (d > 0 && d < 1) { ctx.globalAlpha = a * (1 - d); for (const s of [-1, 1]) lay(ctx, puff(), q.x + (1 - at) * 330 + s * 16 * d, q.y + foot - 8 * d, 0, 1 + d); } }
    const roll = p.drop * 0.3 + p.open * 0.35 + p.card * 0.35; ctx.globalAlpha = a * p.drop; lay(ctx, weed(), q.x - 330 + roll * 250, q.y + foot + 12 - Math.abs(Math.sin(roll * 9)) * 26, roll * 11, 1);
    if (p.card > 0 && p.card < 1) { ctx.globalAlpha = a * Math.sin(p.card * Math.PI); for (const [w, c] of [[7, INK], [3.5, '#fff6d8']]) { stroke(ctx, [[q.x + 14, q.y - 66], [q.x + 50, q.y - 66]], c, w); stroke(ctx, [[q.x + 32, q.y - 86], [q.x + 32, q.y - 46]], c, w); } }
  },
  // A seed falls, and a whole year of growing takes half a second.
  perennial(ctx, q, p, env, a) {
    const foot = BODY.perennial.foot, y = q.y + foot, grow = p.open > 0 ? back(clamp01(p.open)) : 0;
    ctx.globalAlpha = a * (0.4 * p.drop + 0.6 * clamp01(grow)); lay(ctx, soft('spring', '190,150,255', 0.7), q.x, q.y, 0, 1 + 1.6 * clamp01(grow), 0.8 + 1.4 * clamp01(grow));
    if (p.since > 0) for (let i = 0; i < 9; i++) { const t = Math.PI * (0.02 + i / 8 * 0.96), l = ease(clamp01(p.since / 0.5)) * (120 + (i % 3) * 34), pts = []; for (let j = 0; j <= 5; j++) { const u = j / 5; pts.push([q.x + Math.cos(t) * l * u + Math.sin(u * 7 + i) * 7, y + Math.sin(t) * l * u * 0.42]); }
      ctx.globalAlpha = a; stroke(ctx, pts, INK, 9); stroke(ctx, pts, '#7fae4c', 4.5); if (l > 60) lay(ctx, leaflet(), pts[4][0], pts[4][1], t + (i % 2 ? 0.8 : -0.8), 0.9); }
    if (p.open <= 0) { const f = p.drop * p.drop; ctx.globalAlpha = a * p.drop; lay(ctx, soft('seed', '255,240,190', 0.9), q.x, y - (1 - f) * 300, 0, 0.5); fillEll(ctx, q.x, y - 8 - (1 - f) * 300, 11, 14, INK); fillEll(ctx, q.x, y - 8 - (1 - f) * 300, 8, 11, '#c98f55'); }
    else { ctx.globalAlpha = a; about(ctx, q, foot, Math.max(0.03, grow * (0.7 + 0.3 * clamp01(p.open))), Math.max(0.03, grow), 0, 0, env.live); }
    if (p.open > 0.45) { const o = clamp01((p.open - 0.45) * 0.9 + p.card * 0.5), l = 1 - o; if (l > 0) for (let i = 0; i < 14; i++) { const t = i / 14 * TAU + 0.2, r = 30 + ease(o) * (110 + (i % 3) * 26); ctx.globalAlpha = a * Math.min(1, l * 2); lay(ctx, petal(), q.x + Math.cos(t) * r, q.y - 14 + Math.sin(t) * r * 0.8 + 40 * o * o, t + o * 3, 1.1); } }
  },
  // He is put down, all at once. The room rings; then his face lights up, and he is looking at you.
  grandfather(ctx, q, p, env, a) {
    const foot = BODY.grandfather.foot, fall = 1 - p.drop * p.drop, sq = p.since > 0 && p.since < 0.2 ? Math.sin(p.since / 0.2 * Math.PI) * 0.05 : 0;
    ctx.globalAlpha = a * p.drop * 0.8; fillEll(ctx, q.x, q.y + foot, mix(60, 150, p.drop), mix(10, 26, p.drop), '#000');
    const lit = p.open; ctx.globalAlpha = a * p.drop * (1 - 0.6 * lit); lay(ctx, soft('dial', '255,214,130', 0.85), q.x, q.y + 60, 0, 3.6, 3.8); ctx.globalAlpha = a; if (p.drop > 0 && lit < 1) about(ctx, q, foot, 1 + sq, 1 - sq, 0, -fall * 620, (g) => lay(g, q.shade, q.x, q.y));
    dust(ctx, q, foot, p.since, a, 16, 1.7);
    if (lit > 0) { ctx.globalAlpha = a * 0.9 * Math.min(1, lit * 2); lay(ctx, soft('dial', '255,214,130', 0.85), q.x, q.y - 60, 0, 1.6 + 0.8 * lit); ctx.globalAlpha = a * clamp01(lit * 1.4); env.live(ctx); }
    if (p.since > 0) for (let i = 0; i < 3; i++) { const o = (p.since - i * 0.26) / 0.9; if (o <= 0 || o >= 1) continue; const r = 90 + 250 * ease(o); ctx.globalAlpha = a * (1 - o); for (const [c, w] of [[INK, 9], [GOLD, 4.5]]) { ctx.strokeStyle = c; ctx.lineWidth = w * (1 - o) + 0.8; ctx.beginPath(); ctx.arc(q.x, q.y - 60, r, 0, TAU); ctx.stroke(); } }
  },
};
export function drawBookEntrance(ctx, q, p, env) {
  const was = ctx.globalAlpha, seen = was * (1 - p.fade);
  ctx.globalAlpha = 0.78 * p.dim * seen; ctx.fillStyle = '#06040f'; ctx.fillRect(-20, -20, q.W + 40, q.H + 40);
  if (p.drop > 0 && q.shade) SCENE[q.kind](ctx, q, p, env, seen);
  ctx.globalAlpha = was;
}
const GLOWS = { editor: [['lamp', '255,196,110', 0.75]], mort: [['mort', '150,90,230', 0.7], ['gasp', '226,200,255', 0.9]], pen: [['noon', '255,150,70', 0.6]], perennial: [['spring', '190,150,255', 0.7], ['seed', '255,240,190', 0.9]], grandfather: [['dial', '255,214,130', 0.85]] };
export function warmBook(kind) { for (const g of GLOWS[kind] || []) soft(...g); if (kind === 'editor') sheet(); if (kind === 'pen') { sun(); weed(); puff(); } if (kind === 'perennial') { petal(); leaflet(); } if (kind === 'grandfather') puff(); }
export const freeBooks = () => cacheDrop(/^be\|/);
