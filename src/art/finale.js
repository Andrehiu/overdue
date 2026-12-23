// The end of the whole game: one full-screen picture after The Ghostwriter falls, before the stats (not wired in yet). Drawing and layout only.
//
// CONTRACT. Sizes are CSS px; ctx is already scaled to CSS px.
//   drawFinale(ctx, W, H, who, env)   who = librarian id (courier, cat, janitor, archivist, deputy): the one who worked tonight
//     env = { t: seconds since it opened, motion: false for reduced motion, dpr, safe: { l, r, t, b } }
//   tapCounts(t)   true once a tap may go on to the stats (TAP_AFTER seconds, so the last shot of the fight never skips it). "Tap to go on" shows then.
//   freeFinale() when leaving.
//
// COST: painted once into one layer; a frame is 1 full drawImage, 6 dust motes and the line of text. No image files, filters, shadowBlur, network or storage.
import { TAU, INK, GOLD, light, dark, tEll, tBox, tPoly, toon, fillEll, stroke } from '../toon.js';
import { BOOKS, drawSpine, FONT } from './shelf.js';
import { drawWho } from './librarians.js';
import './librarians-2.js';
import { drawNightEditor } from './night-editor.js';

const PAPER = '#fff4d8', CREAM = '#f3ead2';
export const TAP_AFTER = 1, WORDS = { title: 'The library is quiet', sub: 'All seven books are back on the shelf.', tap: 'Tap to go on' };
export const tapCounts = (t) => t >= TAP_AFTER;

let layer = null, layerKey = '';
export const freeFinale = () => { layer = null; layerKey = ''; };
const at = (g, x, y, r, s, fn) => { g.save(); g.translate(x, y); if (r) g.rotate(r); g.scale(s, s); fn(g); g.restore(); };
function glow(g, x, y, r, rgb, a) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(0.5, `rgba(${rgb},${a * 0.4})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
function txt(g, s, x, y, size, col, ol, max, w = 900) { g.font = `${w} ${size}px ${FONT}`; const m = g.measureText(s).width; if (m > max) { size *= max / m; g.font = `${w} ${size}px ${FONT}`; } g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = ol; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); }

export function layoutFinale(W, H, safe = {}) {
  const u = Math.min(W / 844, H / 390), tall = H / W > 0.6, l = Math.max(safe.l || 0, 14), r = Math.max(safe.r || 0, 14), deskY = H - 84 * u - (tall ? H * 0.04 : 0);
  const top = (safe.t || 0) + (tall ? H * 0.1 : 0), titleY = top + 42 * u, big = tall ? 1.3 : 1;
  return { W, H, u, tall, l, r, deskY, titleY, subY: titleY + 24 * u, who: { size: 196 * u * big, x: W / 2, y: deskY + 14 * u }, tapY: H - Math.max((safe.b || 0) * 0.7, 10) - 6 * u };
}

/** A dust bunny asleep in a ball: ears down, eyes shut. */
function napBunny(g) {
  const c = '#ffbdd5'; for (const s of [-1, 1]) at(g, s * 13, -14, s * 2.1, 1, () => { tEll(g, 0, -10, 5, 13, c); fillEll(g, 0, -10, 2.3, 8.5, '#ff5c8a'); });
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; tEll(g, Math.cos(a) * 16, -11 + Math.sin(a) * 10, 6, 6, c, undefined, 0, 3.4); } fillEll(g, 0, -11, 17, 11.5, c); fillEll(g, -5, -16, 6, 3, light(c, 0.7));
  for (const s of [-1, 1]) { g.strokeStyle = INK; g.lineWidth = 2.6; g.beginPath(); g.arc(s * 6.5, -12, 3.6, 0.2, Math.PI - 0.2); g.stroke(); } fillEll(g, 0, -6.4, 2, 1.5, '#c0182b');
}
const zed = (g, x, y, s) => at(g, x, y, -0.12, s, () => { for (const [c, w] of [[INK, 7], [PAPER, 3.2]]) stroke(g, [[-5, -6], [5, -6], [-5, 6], [5, 6]], c, w); });
/** What is left of the Ghostwriter: his last page, finished, with the red quill laid across it. */
function lastPage(g) {
  for (const s of [-1, 1]) { g.save(); g.scale(s, 1); tPoly(g, [[0, 0], [50, -7], [58, 15], [0, 23]], '#6a56a8'); tPoly(g, [[0, -4], [47, -11], [53, 9], [0, 17]], PAPER, undefined, 3.4); g.restore(); }
  stroke(g, [[0, -4], [0, 17]], INK, 2.6); for (const y of [0, 5, 10]) stroke(g, [[-41, y - 5], [-8, y]], '#bfa77a', 1.8);
  at(g, 25, 2, -0.12, 1, () => { g.font = `italic 900 11.5px ${FONT}`; g.textAlign = 'center'; g.fillStyle = INK; g.fillText('The End', 0, 3); stroke(g, [[-15, 7], [15, 6]], '#c0182b', 2); });
  at(g, 66, -6, 0.75, 1, () => { stroke(g, [[0, 24], [0, -10]], INK, 5); stroke(g, [[0, 24], [0, -10]], '#ffd3ce', 2.2); toon(g, (q) => { q.moveTo(0, 10); q.quadraticCurveTo(-13, -8, 1, -32); q.quadraticCurveTo(12, -8, 0, 10); }, '#e0344a', { cx: 0, cy: -10, rx: 8, ry: 18 }, undefined, 3.6); });
}
function mug(g) {
  g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.arc(15, -14, 8, -1.4, 1.4); g.stroke(); g.strokeStyle = '#e0523f'; g.lineWidth = 4.4; g.stroke(); tBox(g, -14, -28, 28, 28, 5, '#e0523f'); fillEll(g, 0, -27, 11.5, 3.4, INK); fillEll(g, 0, -27, 9.8, 2.4, '#5a3018');
  for (const [x, a] of [[-5, 0.55], [5, 0.4]]) { g.globalAlpha = a; g.strokeStyle = PAPER; g.lineWidth = 3.6; g.beginPath(); g.moveTo(x, -35); g.quadraticCurveTo(x - 8, -44, x, -52); g.quadraticCurveTo(x + 7, -59, x, -67); g.stroke(); } g.globalAlpha = 1;
}
function paint(g, W, H, who, L) {
  const { u, deskY, tall } = L, cx = W / 2;
  // the reading room at sunrise
  g.fillStyle = '#6b4030'; g.fillRect(0, 0, W, H); const pw = 96 * u; for (let i = 0; i * pw < W; i++) { g.fillStyle = i % 2 ? '#75483a' : '#6d4334'; g.fillRect(i * pw, 0, pw - 3 * u, H); }
  // the great window: its arch frames the librarian like a halo of dawn
  const wy = tall ? deskY - 210 * u : deskY - 150 * u, R = 204 * u, arch = (d) => { g.beginPath(); g.moveTo(cx - R - d, H); g.lineTo(cx - R - d, wy); g.arc(cx, wy, R + d, Math.PI, 0); g.lineTo(cx + R + d, H); g.closePath(); };
  arch(13 * u); g.fillStyle = INK; g.fill(); arch(9.5 * u); g.fillStyle = '#a56c43'; g.fill(); arch(0); g.fillStyle = INK; g.fill(); arch(-2.5 * u);
  g.save(); g.clip(); const top = wy - R, q = g.createLinearGradient(0, top, 0, deskY); q.addColorStop(0, '#5a6fc0'); q.addColorStop(0.38, '#e88f9c'); q.addColorStop(0.68, '#ffbf7a'); q.addColorStop(1, '#ffe6a0'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  const sy = deskY - 78 * u; g.fillStyle = 'rgba(255,246,210,0.26)'; for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, b = a + 0.16; g.beginPath(); g.moveTo(cx, sy); g.lineTo(cx + Math.cos(a) * R * 2, sy + Math.sin(a) * R * 2); g.lineTo(cx + Math.cos(b) * R * 2, sy + Math.sin(b) * R * 2); g.fill(); }
  glow(g, cx, sy, 230 * u, '255,250,220', 0.95); fillEll(g, cx, sy, 104 * u, 104 * u, '#fff3b8');
  for (const [x, y, s] of [[-138, 0.46, 1], [140, 0.4, 0.8], [166, 0.6, 0.55]]) { const y0 = top + (deskY - top) * y; g.fillStyle = 'rgba(255,244,226,0.85)'; for (const [a, b, r] of [[-20, 2, 11], [0, -5, 16], [20, 2, 12]]) { g.beginPath(); g.arc(cx + (x + a * s) * u, y0 + b * s * u, r * s * u, 0, TAU); g.fill(); } }
  for (let i = 0; i < 12; i++) { const bw = R * 2 / 12, h = (30 + ((i * 7) % 5) * 11) * u; g.fillStyle = '#c56a6a'; g.fillRect(cx - R + i * bw, deskY - h, bw + 1, h); g.fillStyle = '#ffe6a0'; for (let k = 0; k < 2; k++) g.fillRect(cx - R + i * bw + (8 + k * 13) * u, deskY - h + 8 * u, 5 * u, 7 * u); }
  g.restore();
  // seven finished books: four on the left, three on the right with an owl who may sleep at last
  const side = (cx - R - 13 * u), sw = Math.min(46 * u, (side - Math.min(L.l, 30 * u)) / 4.35), sh = 148 * u * (tall ? 1.15 : 1), py = deskY - 40 * u;
  const plank = (x, w) => { g.fillStyle = INK; g.fillRect(x - 3, py - 2, w + 6, 19 * u); g.fillStyle = '#a56c43'; g.fillRect(x, py + 1, w, 11 * u); g.fillStyle = '#6d4329'; g.fillRect(x, py + 11 * u, w, 4 * u); g.fillStyle = '#d39a68'; g.fillRect(x, py + 1, w, 2.4 * u); };
  glow(g, side / 2, py - sh / 2, 170 * u, '255,214,130', 0.5); glow(g, W - side / 2, py - sh / 2, 170 * u, '255,214,130', 0.5);
  plank(-6, side + 2); plank(W - side - 0, side + 6);
  BOOKS.forEach((b, i) => { const left = i < 4, h = sh * b.h, step = sw * 1.05, x = left ? side - 5 * u - (4 - i) * step : W - side + 7 * u + (i - 4) * step; g.save(); g.translate(x, py - h); drawSpine(g, b.id, sw, h, 'done', 5, 5); g.restore(); });
  const ox = W - side + 7 * u + 3 * sw * 1.05, free = W - ox; if (free > 34 * u) at(g, ox + Math.min(free * 0.48, 36 * u), py - 44 * Math.min(0.52 * u, free / 145), 0, Math.min(0.52 * u, free / 145), () => { drawNightEditor(g, { pose: 'asleep', phase: 1, t: 1, k: 1, look: 1.4 }, { time: 1, t: 1, motion: false }); });
  // the front desk
  const n = L.who.size; glow(g, cx, L.who.y - n * 0.5, n * 0.7, '255,250,225', 0.55);
  drawWho(g, who, true, L.who.x - n / 2, L.who.y - n * 0.95, n, n);
  g.fillStyle = INK; g.fillRect(0, deskY - 3, W, H); g.fillStyle = '#b5703f'; g.fillRect(0, deskY, W, 32 * u); g.fillStyle = '#dc9c62'; g.fillRect(0, deskY, W, 3 * u); g.fillStyle = '#70402a'; g.fillRect(0, deskY + 32 * u, W, H); g.fillStyle = INK; g.fillRect(0, deskY + 31 * u, W, 3);
  for (let i = -5; i < 6; i++) { g.strokeStyle = 'rgba(20,10,8,0.35)'; g.lineWidth = 3 * u; g.beginPath(); g.roundRect(cx + i * 160 * u - 70 * u + 80 * u, deskY + 42 * u, 140 * u, H, 8 * u); g.stroke(); }
  at(g, cx - 190 * u, deskY + 17 * u, 0, 1.12 * u, () => { fillEll(g, 0, 0, 26, 5, 'rgba(20,10,8,0.3)'); napBunny(g); zed(g, 26, -36, 0.8); zed(g, 38, -52, 1.1); });
  at(g, cx + 176 * u, deskY + 8 * u, 0, 1.12 * u, () => { fillEll(g, 0, 19, 60, 6, 'rgba(20,10,8,0.3)'); lastPage(g); });
  at(g, cx - 122 * u, deskY + 19 * u, 0, 0.92 * u, () => { fillEll(g, 0, 0, 22, 4, 'rgba(20,10,8,0.3)'); mug(g); });
  at(g, cx - 292 * u, deskY + 20 * u, 0, u, () => { tEll(g, 0, -2, 25, 5, '#8a5a3a'); toon(g, (p) => { p.arc(0, -6, 20, Math.PI, 0); p.closePath(); }, GOLD, { cx: 0, cy: -14, rx: 20, ry: 11 }); tEll(g, 0, -29, 4.4, 3.6, GOLD); });
  // the words
  const room = W - 2 * Math.max(L.l, L.r) - 20; txt(g, WORDS.title, cx, L.titleY, 40 * u, PAPER, 9 * u, room); txt(g, WORDS.sub, cx, L.subY, 17 * u, CREAM, 5 * u, room, 800);
}
export function drawFinale(ctx, W, H, who, env = {}) {
  const d = Math.max(1, Math.min(3, env.dpr || 2)), L = layoutFinale(W, H, env.safe), key = `${W}|${H}|${d}|${who}|${JSON.stringify(env.safe || 0)}`, { u } = L, t = env.t || 0, motion = env.motion !== false;
  if (key !== layerKey) { layer = document.createElement('canvas'); layer.width = Math.ceil(W * d); layer.height = Math.ceil(H * d); const g = layer.getContext('2d'); g.scale(d, d); g.lineJoin = 'round'; g.lineCap = 'round'; paint(g, W, H, who, L); layerKey = key; }
  ctx.drawImage(layer, 0, 0, W, H);
  if (motion) for (let i = 0; i < 6; i++) { const q = (t * 0.06 + i / 6) % 1; ctx.globalAlpha = 0.6 * Math.sin(q * Math.PI); fillEll(ctx, W / 2 + (Math.sin(i * 2.4) * 180 + Math.sin(t * 0.5 + i) * 12) * u, L.deskY - q * 190 * u, 2 * u, 2 * u, PAPER); }
  ctx.globalAlpha = motion ? Math.max(0, Math.min(1, (t - TAP_AFTER) / 0.3)) : tapCounts(t) ? 1 : 0;
  if (ctx.globalAlpha > 0) txt(ctx, WORDS.tap, W / 2, L.tapY, 17 * u, GOLD, 5 * u, W * 0.6, 800);
  ctx.globalAlpha = 1; return L;
}
