// The rogue authors' entrances and the last hit of a story room. Drawing only: when and how long is src/entrance.js and src/look-moments.js.
//   drawEntrance(ctx, q, pose, env)     the whole picture in ROOM coordinates, after the lights: q = { kind, x, y, vs, name, book, W, H, boss? }, pose = entrance.js pose()
//   drawNameCard(ctx, q, alpha, grow)   the name on the floor, in the book's own style, below where he landed
//   drawLastHit(ctx, x, y, k, W, H)     the warm finish: k 0..1
//   warmEntrance(kind, name, book)      builds the sprites (door screen). freeAuthor(kind) in authors.js gives them back.
// Cached toon sprites like authors.js; no shadowBlur, no filters, no canvases while it plays.
import { drawBookEntrance, warmBook } from './entrances-books.js';
import { ROUND, readable } from '../roomtext.js';
import { TAU, INK, GOLD, tEll, tBox, tPoly, fillEll, stroke, dark } from '../toon.js';
import { COL, TRIM, AUTHOR_LOOK, drawAuthor, part, lay, LV, leafAt, flower, barnacle, badge, cog, sketch, dateStamp } from './authors.js';

const clamp01 = (v) => (v > 0 ? (v < 1 ? v : 1) : 0), mix = (a, b, k) => a + (b - a) * k;
const back = (k) => { const c = 1.7, q = k - 1; return 1 + (c + 1) * q * q * q + c * q * q; };
const CW = 37, CH = 46;   // half the closed book
/** The common closed book: page block, back cover, front cover and spine. */
function closed(g, cover, spine, paper = TRIM.page) {
  tBox(g, -CW + 5, -CH + 6, CW * 2, CH * 2, 6, dark(cover, 0.45), LV); tBox(g, -CW + 6, -CH + 5, CW * 2 - 5, CH * 2 - 6, 3, paper, LV);
  for (let i = 0; i < 3; i++) stroke(g, [[CW - 1 + i * 1.4, -CH + 10], [CW - 1 + i * 1.4, CH - 6]], TRIM.line, 0.8);
  tBox(g, -CW, -CH, CW * 2 - 4, CH * 2 - 6, 6, cover, LV); tBox(g, -CW, -CH, 13, CH * 2 - 6, 5, spine, LV);
}
const corners = (g, col) => { for (const [x, y, sx, sy] of [[CW - 5, -CH + 1, -1, 1], [CW - 5, CH - 7, -1, -1]]) { g.fillStyle = col; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 13 * sx, y); g.lineTo(x, y + 13 * sy); g.fill(); } };
const box = [-56, -64, 58, 62];
const COVER = {
  'author-night': (g) => { closed(g, COL.night.cover, COL.night.deep); corners(g, GOLD); tBox(g, -13, -28, 34, 24, 3, TRIM.page, LV); for (const y of [-22, -16, -10]) stroke(g, [[-8, y], [16, y]], TRIM.line, 1.6); lay(g, dateStamp(), 6, 30, 0.25, 0.75); },
  'author-sunken': (g) => { g.save(); g.scale(1.1, 0.96); closed(g, COL.sunken.cover, COL.sunken.deep, COL.sunken.page); g.restore(); for (const [x, y, r, a] of [[26, -34, 9, 0.3], [12, -38, 6, -0.2], [-6, 28, 8, -0.3], [9, 33, 10, 0.1], [27, 24, 7, 0.4]]) barnacle(g, x, y, r, a); stroke(g, [[-6, -14], [4, -17], [14, -13], [24, -16]], TRIM.water, 2.4); stroke(g, [[-6, -4], [4, -7], [14, -3], [24, -6]], TRIM.water, 2.4); },
  'author-horror': (g) => { for (const s of [-1, 1]) tPoly(g, [[s * 14, -CH + 4], [s * 36, -CH - 15], [s * 33, -CH + 8]], COL.horror.cover, LV); closed(g, COL.horror.cover, COL.horror.deep); g.strokeStyle = COL.horror.rim; g.lineWidth = 1.4; g.beginPath(); g.roundRect(-CW + 1, -CH + 1, CW * 2 - 6, CH * 2 - 8, 6); g.stroke(); stroke(g, [[-20, 6], [28, 6]], COL.horror.gum, 3); for (let i = 0; i < 6; i++) { const x = -17 + i * 9; stroke(g, [[x - 3, 0], [x + 3, 12]], COL.horror.thread, 2.2); stroke(g, [[x + 3, 0], [x - 3, 12]], COL.horror.thread, 2.2); } },
  'author-western': (g) => { closed(g, COL.western.cover, COL.western.deep); g.setLineDash([6, 5]); g.strokeStyle = '#ffd9b0'; g.lineWidth = 2; g.beginPath(); g.roundRect(-18, -39, 44, 72, 6); g.stroke(); g.setLineDash([]); lay(g, badge(), 4, -8, 0, 1.6); tBox(g, -CW, 16, CW * 2 - 4, 10, 2, COL.western.belt, LV); tBox(g, -3, 13, 14, 16, 3, GOLD, LV); },
  'author-green': (g) => { closed(g, COL.green.cover, COL.green.deep); corners(g, GOLD); stroke(g, [[-30, 40], [-16, 22], [-22, 2], [-4, -14], [2, -34]], TRIM.stem, 4); for (const [x, y, a, s] of [[-17, 22, -0.5, 0.9], [-20, 4, 3.4, 0.8], [-6, -12, 0.2, 0.9], [0, -30, 3.8, 0.8]]) leafAt(g, x, y, a, s); lay(g, flower(COL.green.petalA, 6, 0), 16, 14, 0, 0.9); lay(g, flower(COL.green.petalB, 5, 0), 22, -34, 0, 0.6); },
  'author-clock': (g) => { lay(g, cog(15, 8, TRIM.brass), 34, 32); closed(g, COL.clock.cover, COL.clock.deep); corners(g, GOLD); tEll(g, 5, -6, 23, 23, COL.clock.dial, LV); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; stroke(g, [[5 + Math.cos(a) * 17, -6 + Math.sin(a) * 17], [5 + Math.cos(a) * 20, -6 + Math.sin(a) * 20]], INK, 2); } stroke(g, [[5, -6], [5, -20]], INK, 3); stroke(g, [[5, -6], [15, -1]], COL.clock.hand, 3); fillEll(g, 5, -6, 3, 3, INK); },
  'author-draft': (g) => { tPoly(g, [[-32, -40], [20, -43], [30, -30], [35, 38], [-30, 42]], COL.draft.page2, LV); tPoly(g, [[-36, -44], [14, -44], [30, -28], [30, 36], [-35, 38]], COL.draft.page, LV); sketch(g, [[-30, -36], [10, -37], [22, -24], [23, 29], [-29, 31], [-30, -36]], 3); for (const y of [-14, -4, 6, 16]) sketch(g, [[-20, y], [14, y + 1]], y + 20, 1.8, TRIM.line); stroke(g, [[-22, -24], [-6, -20], [6, -26]], COL.draft.red, 3); },
};
const cover = (kind) => part(`au|${kind.slice(7)}|closed`, box, COVER[kind]);

// ---------------------------------------------------------------- the name, in the book's own style
const CARD = { w: 440, h: 92 }, HW = CARD.w / 2, HH = CARD.h / 2;
const wobble = (n, seed, amp) => { const pts = [], r = (i) => { const v = Math.sin(i * 91.7 + seed * 47.3) * 9999; return (v - Math.floor(v) - 0.5) * 2 * amp; }; let i = 0;
  for (let k = 0; k <= n; k++) pts.push([mix(-HW, HW, k / n), -HH + r(i++)]); for (let k = 1; k < 4; k++) pts.push([HW + r(i++), mix(-HH, HH, k / 4)]); for (let k = n; k >= 0; k--) pts.push([mix(-HW, HW, k / n), HH + r(i++)]); for (let k = 3; k > 0; k--) pts.push([-HW + r(i++), mix(-HH, HH, k / 4)]); return pts; };
/** Flat card stock: ink edge, one tone, a darker lower rim. (A toon part's round highlight looks wrong on something this wide.) */
function stock(g, col, pts, r = 5) {
  const path = () => { g.beginPath(); if (pts) { pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); } else g.roundRect(-HW, -HH, CARD.w, CARD.h, r); };
  g.lineJoin = 'round'; path(); g.strokeStyle = INK; g.lineWidth = 9; g.stroke(); g.fillStyle = dark(col, 0.2); g.fill(); g.save(); path(); g.clip(); g.translate(0, -5); g.fillStyle = col; path(); g.fill(); g.restore();
}
const frame = (g, col, w, inset, r = 4) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.roundRect(-HW + inset, -HH + inset, CARD.w - inset * 2, CARD.h - inset * 2, r); g.stroke(); };
/** ink = the name, soft = the title; tilt = how it was put down. */
const PAPER = {
  'author-night': { ink: '#b3213f', soft: '#5a2233', tilt: -0.035, back(g) { stock(g, TRIM.page, null, 5); frame(g, '#c22f4d', 5, 8); frame(g, '#c22f4d', 1.6, 14, 2); } },
  'author-sunken': { ink: '#6d1c47', soft: '#7a3a5a', tilt: 0.02, back(g) { stock(g, COL.sunken.page, wobble(14, 2, 5)); for (const y of [-28, 30]) { g.strokeStyle = 'rgba(184,64,126,0.4)'; g.lineWidth = 3; g.beginPath(); for (let x = -HW + 16; x < HW - 16; x += 4) g.lineTo(x, y + Math.sin(x * 0.09) * 4); g.stroke(); } for (const [x, y, r] of [[-HW + 10, -HH + 10, 11], [-HW + 28, -HH + 5, 7], [HW - 12, HH - 8, 12], [HW - 32, HH - 3, 8]]) barnacle(g, x, y, r); } },
  'author-horror': { ink: '#ffe3da', soft: '#ffb9b0', tilt: -0.02, back(g) { stock(g, '#241020', wobble(18, 5, 8)); for (const s of [-1, 1]) for (const y of [-26, -9, 8, 25]) { const x = s * (HW - 14); stroke(g, [[x - 6, y - 5], [x + 6, y + 5]], COL.horror.thread, 2.4); stroke(g, [[x + 6, y - 5], [x - 6, y + 5]], COL.horror.thread, 2.4); } } },
  'author-western': { ink: '#5a2413', soft: '#7c3b1c', tilt: 0.03, back(g) { stock(g, '#f3d3a0', wobble(10, 7, 4)); frame(g, '#8f4526', 3, 11, 2); for (const [x, y] of [[-HW + 12, -HH + 12], [HW - 12, -HH + 12], [-HW + 12, HH - 12], [HW - 12, HH - 12]]) { fillEll(g, x, y, 4.5, 4.5, INK); fillEll(g, x - 1, y - 1, 2.4, 2.4, '#d9b48a'); } } },
  'author-green': { ink: '#7c2219', soft: '#6a3a22', tilt: -0.025, back(g) { stock(g, '#fbe6cb', null, 14); frame(g, '#c94a35', 2.4, 9, 9); for (const s of [-1, 1]) { leafAt(g, s * (HW - 20), HH - 12, s > 0 ? 3.7 : -0.55, 1.1); leafAt(g, s * (HW - 14), HH - 16, s > 0 ? 4.4 : -1.25, 0.9); lay(g, flower(s > 0 ? COL.green.petalB : COL.green.petalA, 5, 0), s * (HW - 12), HH - 10, 0, 0.8); } } },
  'author-clock': { ink: '#4a2412', soft: '#6a3a1c', tilt: 0, back(g) { lay(g, cog(20, 9, TRIM.brass), HW - 4, -HH + 6); lay(g, cog(15, 8, TRIM.brass), -HW + 2, HH - 6); stock(g, '#f7dca6', null, 4); for (let i = 0; i < 17; i++) { g.fillStyle = i % 5 === 2 ? COL.clock.hand : 'rgba(74,36,18,0.32)'; g.fillRect(-HW + 24 + i * 24, -HH + 8, 7, 9); g.fillStyle = 'rgba(74,36,18,0.32)'; g.fillRect(-HW + 24 + i * 24, HH - 17, 7, 9); } } },
  'author-draft': { ink: '#2f2b38', soft: '#a3162c', tilt: 0.015, back(g) { stock(g, COL.draft.page, wobble(9, 9, 3)); for (const y of [-26, -6, 14, 34]) stroke(g, [[-HW + 14, y], [HW - 14, y]], 'rgba(90,120,170,0.3)', 1.4); stroke(g, [[-HW + 34, -HH + 6], [-HW + 34, HH - 6]], 'rgba(224,36,60,0.5)', 1.6); sketch(g, [[-HW + 8, -HH + 8], [HW - 8, -HH + 8], [HW - 8, HH - 8], [-HW + 8, HH - 8], [-HW + 8, -HH + 8]], 4, 1.8); } },
};
function fitText(g, text, font, size, max) { g.font = font(size); const w = g.measureText(text)?.width || 0; if (w > max) g.font = font(readable(Math.floor(size * max / w))); }
const card = (kind, name, book, own) => part(own ? `be|card|${name}` : `au|${kind.slice(7)}|card|${name}`, [-HW - 26, -HH - 18, HW + 26, HH + 18], (g) => {
  const P = PAPER[kind], title = own ? book : `“${book}”`; P.back(g); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = P.ink; fitText(g, name, (s) => `800 ${s}px ${ROUND}`, 36, CARD.w - 76); g.fillText(name, 0, book ? -12 : 0, CARD.w - 60);
  if (book) { g.fillStyle = P.soft; fitText(g, title, (s) => `italic 700 ${s}px ${ROUND}`, 22, CARD.w - 84); g.fillText(title, 0, 20, CARD.w - 60); }
}, 2);
/** A book boss (no title of his own: the line under his name) uses his book's paper. */
const BOOK_PAPER = { editor: 'author-night', inkmaw: 'author-sunken', mort: 'author-horror', pen: 'author-western', perennial: 'author-green', grandfather: 'author-clock' };
export const NAMED_BOSSES = Object.keys(BOOK_PAPER);
const known = (kind) => (PAPER[kind] ? kind : BOOK_PAPER[kind] || 'author-night');
export const CARD_DROP = 122;   // px below him
/** A card's box with its trimmings, from its middle (world px). c.k = its size, 1 unless the room is too narrow for it. */
export const cardBox = ({ x, y, k = 1 }) => ({ x: x - (HW + 14) * k, y: y - (HH + 12) * k, w: (HW * 2 + 28) * k, h: (HH * 2 + 24) * k });
/** What the card keeps off: the player, and the boss's own body with the parts that tell what he will do: The Grandfather's whole case
 *  (his pendulum hangs in it), and Old Inkmaw's length behind him, who comes in from the far side of the player. */
export const heroBox = (p) => ({ x: p.x - 34, y: p.y - 46, w: 68, h: 80 });
export function bodyBoxes(kind, x, y, hero = null) {
  if (kind === 'grandfather') return [{ x: x - 112, y: y - 164, w: 224, h: 490 }];
  const own = { x: x - 60, y: y - 70, w: 120, h: 130 }; if (kind !== 'inkmaw' || !hero) return [own];
  const a = Math.atan2(y - hero.y, x - hero.x); return [own, ...[60, 120, 180, 240, 300, 360].map((d) => ({ x: x + Math.cos(a) * d - 42, y: y + Math.sin(a) * d - 42, w: 84, h: 84 }))];
}
const shared = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
/** His name card's middle and size: below him, or beside him where he is tall or the player stands there; smaller where a side is too narrow. Fixed as he arrives. */
export function cardSpot(kind, x, y, hero, W, H) {
  const fit = (cx, cy, k = 1) => ({ x: Math.max((HW + 20) * k, Math.min(W - (HW + 20) * k, cx)), y: Math.max(HH + 60, Math.min(H - HH - 14, cy)), k }), keep = bodyBoxes(kind, x, y, hero), body = keep[0], tall = kind === 'grandfather';
  const beside = (side, cy) => { const room = side < 0 ? body.x : W - body.x - body.w, k = Math.max(0.7, Math.min(1, (room - 8) / (HW * 2 + 34))), half = (HW + 14) * k + 4; return fit(side < 0 ? body.x - half : body.x + body.w + half, cy, k); };
  const y0 = kind === 'grandfather' ? y + 142 : y + CARD_DROP, spots = tall ? [beside(1, y0), beside(-1, y0), beside(1, y0 - 120), beside(-1, y0 - 120)] : [fit(x, y0)];
  if (hero && !tall) { const over = HW + 14 + 35; spots.push(fit(hero.x - over, y0), fit(hero.x + over, y0), beside(-1, y), beside(1, y), beside(-1, y0), beside(1, y0), beside(-1, y0 + 120), beside(1, y0 + 120)); }
  if (hero) keep.push(heroBox(hero));
  let best = spots[0], least = Infinity;
  for (const c of spots) { const b = cardBox(c), n = keep.reduce((t, q) => t + shared(b, q), 0); if (n < least) { best = c; least = n; } if (!n) break; }
  return best;
}
/** grow 0..1 = the stamp coming down. */
export function drawNameCard(ctx, q, alpha = 1, grow = 1) {
  if (alpha <= 0 || grow <= 0) return; const kind = known(q.kind), was = ctx.globalAlpha, { x, y, k = 1 } = q.card || cardSpot(q.kind, q.x, q.y, null, q.W, q.H);
  ctx.globalAlpha = was * alpha * clamp01(grow * 2); lay(ctx, card(kind, q.name, q.book, kind !== q.kind && !!BOOK_PAPER[q.kind]), x, y, PAPER[kind].tilt, k * mix(1.5, 1, grow * grow)); ctx.globalAlpha = was;
}

// ---------------------------------------------------------------- the entrance
const glow = (kind) => part(`au|${kind.slice(7)}|gleam`, [-100, -100, 100, 100], (g) => { const c = AUTHOR_LOOK[kind].glow, q = g.createRadialGradient(0, 0, 8, 0, 0, 100); q?.addColorStop?.(0, c.replace(/1\)$/, '0.5)')); q?.addColorStop?.(1, c.replace(/1\)$/, '0)')); g.fillStyle = q; g.fillRect(-100, -100, 200, 200); }, 1);
const mote = () => part('au|all|dust', [-14, -10, 14, 10], (g) => { fillEll(g, 0, 0, 12, 7, 'rgba(255,236,206,0.55)'); fillEll(g, -2, -2, 7, 4, 'rgba(255,246,226,0.6)'); });
const actor = { x: 0, y: 0, vs: 1, phase: 1, flash: 0, au: { kind: '', move: 'idle', k: 0, t: 0, under: false, stun: 0, marks: [] } };
export function drawEntrance(ctx, q, p, env) {
  if (q.shade) { drawBookEntrance(ctx, q, p, env); env.hero?.(); drawNameCard(ctx, q, 1, p.card); return; }
  const kind = known(q.kind), was = ctx.globalAlpha, seen = 1 - p.fade, s = q.vs || 1;
  ctx.globalAlpha = was * 0.62 * p.dim * seen; ctx.fillStyle = '#06040f'; ctx.fillRect(-20, -20, q.W + 40, q.H + 40);
  if (p.drop > 0) {
    const fall = 1 - p.drop * p.drop, land = clamp01(p.since / 0.16), squash = p.since > 0 && p.since < 0.16 ? Math.sin(land * Math.PI) * 0.16 : 0;
    ctx.globalAlpha = was * seen * p.drop; lay(ctx, glow(kind), q.x, q.y, 0, 1.5 + 0.4 * p.open);
    ctx.globalAlpha = was * seen * (0.2 + 0.35 * p.drop); fillEll(ctx, q.x, q.y + 46 * s, mix(20, 48, p.drop) * s, mix(6, 14, p.drop) * s, '#000');
    ctx.globalAlpha = was * seen;
    // it opens: the cover turns edge-on, then he unfolds from it
    if (p.open < 0.5) { const turn = Math.cos(p.open * Math.PI); lay(ctx, cover(kind), q.x, q.y + 4 * s - fall * 330 + squash * 34, fall * 0.5, s * (1 + squash) * Math.max(0.04, turn), s * (1 - squash)); }
    else { const w = back(clamp01((p.open - 0.5) * 2)); ctx.save(); ctx.translate(q.x, q.y); ctx.scale(s * Math.max(0.04, w), s * mix(0.9, 1, clamp01(w))); actor.x = q.x; actor.y = q.y; actor.vs = s; actor.au.kind = kind; drawAuthor(ctx, q.boss || actor, env);   // the boss himself, so he already faces the way he will
      ctx.restore(); }
    if (p.since > 0 && p.since < 0.45) { const d = p.since / 0.45; for (let i = 0; i < 10; i++) { const a = (i + 0.5) / 10 * Math.PI, o = 1 - (1 - d) * (1 - d); ctx.globalAlpha = was * seen * (1 - d); lay(ctx, mote(), q.x + Math.cos(a) * (46 + 62 * o) * s, q.y + (46 - Math.sin(a) * 8 - 14 * o * (i % 2)) * s, 0, (0.7 + 0.8 * o) * s); } }
  }
  ctx.globalAlpha = was; env.hero?.(); drawNameCard(ctx, q, 1, p.card);
}

// ---------------------------------------------------------------- the last hit of a room
const warm = () => part('au|all|warm', [-128, -128, 128, 128], (g) => { const q = g.createRadialGradient(0, 0, 6, 0, 0, 128); for (const [at, c] of [[0, 'rgba(255,240,205,0.95)'], [0.25, 'rgba(255,196,110,0.6)'], [0.6, 'rgba(255,150,70,0.2)'], [1, 'rgba(255,130,60,0)']]) q?.addColorStop?.(at, c); g.fillStyle = q; g.fillRect(-128, -128, 256, 256); }, 1);
const leaf = () => part('au|all|leaflet', [-9, -7, 9, 7], (g) => { tPoly(g, [[-7, -4], [6, -5], [7, 4], [-6, 5]], TRIM.page, LV, 2); stroke(g, [[-3, 0], [4, -0.5]], TRIM.line, 1.2); });
/** A lamp's warmth from the last blow: it fills the room a little, a gold ring runs out, and pages settle. k = 0..1. */
export function drawLastHit(ctx, x, y, k, W, H) {
  if (!(k >= 0 && k < 1)) return; const was = ctx.globalAlpha, o = 1 - (1 - k) ** 3, left = 1 - k, op = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = was * 0.13 * left; ctx.fillStyle = '#ffb060'; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = was * 0.85 * left; lay(ctx, warm(), x, y, 0, 0.7 + 0.9 * o); ctx.globalCompositeOperation = op || 'source-over';
  ctx.globalAlpha = was * left; for (const [c, w] of [[INK, 7], [GOLD, 3.6]]) { ctx.strokeStyle = c; ctx.lineWidth = w * left + 0.6; ctx.beginPath(); ctx.arc(x, y, 16 + 92 * o, 0, TAU); ctx.stroke(); }
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.35, r = (30 + 14 * (i % 3)) * o + 10; ctx.globalAlpha = was * Math.min(1, left * 2.2); lay(ctx, leaf(), x + Math.cos(a) * r * 1.5, y + Math.sin(a) * r * 1.1 + 12 * k * k, a + k * 2.4, 1.05); }
  ctx.globalAlpha = was;
}
/** Builds every sprite once, so nothing hitches when he comes. */
export function warmEntrance(kind, name, book) { if (BOOK_PAPER[kind]) { warmBook(kind); if (name) card(known(kind), name, book, true); warm(); leaf(); return; } const k = known(kind); cover(k); glow(k); mote(); if (name) card(k, name, book); warm(); leaf(); }
