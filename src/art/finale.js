// The end of the whole game, after The Ghostwriter falls and before the result (2.1.0): he holds out a book, the empty card, the player's stamp, and the
// morning after. Drawing and layout only; what happens when is src/ending-flow.js, the screen itself src/pictures.js.
//
// CONTRACT. Sizes are CSS px; ctx is already scaled to CSS px.
//   drawFinale(ctx, W, H, who, env)   who = librarian id (courier, cat, janitor, archivist, deputy): the one who worked tonight
//     env = { v: view() of src/ending-flow.js, t: seconds into the step, age: seconds since it opened, motion: false for reduced motion, hop: 0..1, dpr, safe: { l, r, t, b } }
//   layoutFinale(W, H, safe).stamp   { x, y, w, h } = where the stamp is tapped
//   freeFinale() when leaving.
//
// COST: each step's scene is painted once into one layer (the last one is dropped); a frame is that layer, the few moving pieces and the words. No image files,
// filters, shadowBlur, network or storage.
import { TAU, INK, GOLD, light, tEll, tBox, tPoly, toon, fillEll, stroke } from '../toon.js';
import { BOOKS, drawSpine, FONT } from './shelf.js';
import { drawWho } from './librarians.js';
import './librarians-2.js';
import { drawNightEditor } from './night-editor.js';
import { drawGhostGift } from './unwritten.js';
import { drawLibraryCard, cardHeight, stampBox } from './library-card.js';
import { HINT } from '../ending-flow.js';

const PAPER = '#fff4d8', CREAM = '#f3ead2', BOARD = '#8d86a8';   // the book he holds out has no name on it: the seven on the shelf have theirs, and a line on their card
let layer = null, layerKey = '', gift = null, giftKey = '';
export const freeFinale = () => { layer = gift = null; layerKey = giftKey = ''; };
const at = (g, x, y, r, s, fn) => { g.save(); g.translate(x, y); if (r) g.rotate(r); g.scale(s, s); fn(g); g.restore(); };
function glow(g, x, y, r, rgb, a) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(0.5, `rgba(${rgb},${a * 0.4})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
function txt(g, s, x, y, size, col, ol, max, w = 900) { g.font = `${w} ${size}px ${FONT}`; const m = g.measureText(s).width; if (m > max) { size *= max / m; g.font = `${w} ${size}px ${FONT}`; } g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = ol; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); }

export function layoutFinale(W, H, safe = {}) {
  const u = Math.min(W / 844, H / 390), tall = H / W > 0.6, l = Math.max(safe.l || 0, 14), r = Math.max(safe.r || 0, 14), deskY = H - 84 * u - (tall ? H * 0.04 : 0);
  const top = (safe.t || 0) + (tall ? H * 0.09 : 0), titleY = top + 36 * u, big = tall ? 1.3 : 1, tapY = H - Math.max((safe.b || 0) * 0.7, 10) - 6 * u;
  // the card lies in the middle, the stamp on its pad to the right of it; both keep clear of the words above and the hint below
  const y0 = titleY + 20 * u, room = tapY - 24 * u - y0, w = Math.min(room / cardHeight(1), (W - l - r) * 0.52, 470 * u), h = cardHeight(w), card = { x: W / 2 - w / 2 - 52 * u, y: y0 + (room - h) / 2, w, h };
  const s = 128 * u, free = W - r - card.x - w, stamp = { x: card.x + w + Math.min(26 * u, (free - s) / 2), y: card.y + h / 2 - s * 0.56, w: s, h: s * 1.12 };
  return { W, H, u, tall, l, r, deskY, titleY, line: 27 * u, card, stamp, who: { size: 190 * u * big, x: W / 2 - 58 * u * big, y: deskY + 14 * u }, him: { x: W / 2 + 74 * u * big, k: 1.02 * u * big }, gift: { x: W / 2, k: (tall ? 1.9 : 1.52) * u }, tapY };
}

/** A dust bunny asleep in a ball: ears down, eyes shut. */
function napBunny(g) {
  const c = '#ffbdd5'; for (const s of [-1, 1]) at(g, s * 13, -14, s * 2.1, 1, () => { tEll(g, 0, -10, 5, 13, c); fillEll(g, 0, -10, 2.3, 8.5, '#ff5c8a'); });
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; tEll(g, Math.cos(a) * 16, -11 + Math.sin(a) * 10, 6, 6, c, undefined, 0, 3.4); } fillEll(g, 0, -11, 17, 11.5, c); fillEll(g, -5, -16, 6, 3, light(c, 0.7));
  for (const s of [-1, 1]) { g.strokeStyle = INK; g.lineWidth = 2.6; g.beginPath(); g.arc(s * 6.5, -12, 3.6, 0.2, Math.PI - 0.2); g.stroke(); } fillEll(g, 0, -6.4, 2, 1.5, '#c0182b');
}
const zed = (g, x, y, s) => at(g, x, y, -0.12, s, () => { for (const [c, w] of [[INK, 7], [PAPER, 3.2]]) stroke(g, [[-5, -6], [5, -6], [-5, 6], [5, 6]], c, w); });
function mug(g) {
  g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.arc(15, -14, 8, -1.4, 1.4); g.stroke(); g.strokeStyle = '#e0523f'; g.lineWidth = 4.4; g.stroke(); tBox(g, -14, -28, 28, 28, 5, '#e0523f'); fillEll(g, 0, -27, 11.5, 3.4, INK); fillEll(g, 0, -27, 9.8, 2.4, '#5a3018');
  for (const [x, a] of [[-5, 0.55], [5, 0.4]]) { g.globalAlpha = a; g.strokeStyle = PAPER; g.lineWidth = 3.6; g.beginPath(); g.moveTo(x, -35); g.quadraticCurveTo(x - 8, -44, x, -52); g.quadraticCurveTo(x + 7, -59, x, -67); g.stroke(); } g.globalAlpha = 1;
}
/** The reading room behind the front desk: by night (he holds out the book) or at sunrise (the last words). */
function readingRoom(g, W, H, who, L, night) {
  const { u, deskY, tall } = L, cx = W / 2;
  g.fillStyle = '#6b4030'; g.fillRect(0, 0, W, H); const pw = 96 * u; for (let i = 0; i * pw < W; i++) { g.fillStyle = i % 2 ? '#75483a' : '#6d4334'; g.fillRect(i * pw, 0, pw - 3 * u, H); }
  // the great window: its arch frames the librarian like a halo of dawn
  const wy = tall ? deskY - 210 * u : deskY - 150 * u, R = 204 * u, arch = (d) => { g.beginPath(); g.moveTo(cx - R - d, H); g.lineTo(cx - R - d, wy); g.arc(cx, wy, R + d, Math.PI, 0); g.lineTo(cx + R + d, H); g.closePath(); };
  arch(13 * u); g.fillStyle = INK; g.fill(); arch(9.5 * u); g.fillStyle = '#a56c43'; g.fill(); arch(0); g.fillStyle = INK; g.fill(); arch(-2.5 * u);
  g.save(); g.clip(); const top = wy - R, q = g.createLinearGradient(0, top, 0, deskY); (night ? [[0, '#141b45'], [0.6, '#2c3f86'], [1, '#5868b4']] : [[0, '#5a6fc0'], [0.38, '#e88f9c'], [0.68, '#ffbf7a'], [1, '#ffe6a0']]).forEach(([k, c]) => q.addColorStop(k, c)); g.fillStyle = q; g.fillRect(0, 0, W, H);
  const sy = deskY - 78 * u; if (night) { glow(g, cx, wy, 220 * u, '214,222,255', 0.6); fillEll(g, cx, wy, 118 * u, 118 * u, '#c9d2ff'); fillEll(g, cx, wy, 110 * u, 110 * u, '#e9ecff'); for (const [x, y, r] of [[-168, 40, 2.4], [-128, 96, 1.8], [150, 66, 2.6], [176, 120, 1.8], [118, 24, 2]]) fillEll(g, cx + x * u, top + y * u, r * u, r * u, PAPER); } else { g.fillStyle = 'rgba(255,246,210,0.26)'; for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, b = a + 0.16; g.beginPath(); g.moveTo(cx, sy); g.lineTo(cx + Math.cos(a) * R * 2, sy + Math.sin(a) * R * 2); g.lineTo(cx + Math.cos(b) * R * 2, sy + Math.sin(b) * R * 2); g.fill(); }
  glow(g, cx, sy, 230 * u, '255,250,220', 0.95); fillEll(g, cx, sy, 104 * u, 104 * u, '#fff3b8');
  } for (const [x, y, s] of night ? [] : [[-138, 0.46, 1], [140, 0.4, 0.8], [166, 0.6, 0.55]]) { const y0 = top + (deskY - top) * y; g.fillStyle = 'rgba(255,244,226,0.85)'; for (const [a, b, r] of [[-20, 2, 11], [0, -5, 16], [20, 2, 12]]) { g.beginPath(); g.arc(cx + (x + a * s) * u, y0 + b * s * u, r * s * u, 0, TAU); g.fill(); } }
  for (let i = 0; i < 12; i++) { const bw = R * 2 / 12, h = (30 + ((i * 7) % 5) * 11) * u; g.fillStyle = night ? '#1d2658' : '#c56a6a'; g.fillRect(cx - R + i * bw, deskY - h, bw + 1, h); g.fillStyle = night && i % 3 ? '#1d2658' : '#ffe6a0'; for (let k = 0; k < 2; k++) g.fillRect(cx - R + i * bw + (8 + k * 13) * u, deskY - h + 8 * u, 5 * u, 7 * u); }
  g.restore();
  // seven finished books: four on the left, three on the right with an owl who may sleep at last
  const side = (cx - R - 13 * u), sw = Math.min(46 * u, (side - Math.min(L.l, 30 * u)) / 4.35), sh = 148 * u * (tall ? 1.15 : 1), py = deskY - 40 * u;
  const plank = (x, w) => { g.fillStyle = INK; g.fillRect(x - 3, py - 2, w + 6, 19 * u); g.fillStyle = '#a56c43'; g.fillRect(x, py + 1, w, 11 * u); g.fillStyle = '#6d4329'; g.fillRect(x, py + 11 * u, w, 4 * u); g.fillStyle = '#d39a68'; g.fillRect(x, py + 1, w, 2.4 * u); };
  glow(g, side / 2, py - sh / 2, 170 * u, '255,214,130', 0.5); glow(g, W - side / 2, py - sh / 2, 170 * u, '255,214,130', 0.5);
  plank(-6, side + 2); plank(W - side - 0, side + 6);
  BOOKS.forEach((b, i) => { const left = i < 4, h = sh * b.h, step = sw * 1.05, x = left ? side - 5 * u - (4 - i) * step : W - side + 7 * u + (i - 4) * step; g.save(); g.translate(x, py - h); drawSpine(g, b.id, sw, h, 'done', 5, 5, false, !night); g.restore(); });
  const ox = W - side + 7 * u + 3 * sw * 1.05, free = W - ox; if (free > 34 * u) at(g, ox + Math.min(free * 0.48, 36 * u), py - 44 * Math.min(0.52 * u, free / 145), 0, Math.min(0.52 * u, free / 145), () => { drawNightEditor(g, { pose: 'asleep', phase: 1, t: 1, k: 1, look: 1.4 }, { time: 1, t: 1, motion: false }); });
  // the front desk
  const n = L.who.size; if (!night) {
    glow(g, cx, L.who.y - n * 0.5, n * 0.7, '255,250,225', 0.55); drawGhostGift(g, { x: L.him.x, y: deskY - 48 * L.him.k, r: L.him.k * 28 / 0.75 }, { motion: false }, null, { face: 'end' });   // he stayed
    drawWho(g, who, true, L.who.x - n / 2, L.who.y - n * 0.95, n, n);
  } else { g.fillStyle = 'rgba(12,8,26,0.5)'; g.beginPath(); g.rect(0, 0, W, H); g.moveTo(cx + R, H); g.lineTo(cx + R, wy); g.arc(cx, wy, R, 0, Math.PI, true); g.lineTo(cx - R, H); g.closePath(); g.fill('evenodd'); }   // the lamps are out
  g.fillStyle = INK; g.fillRect(0, deskY - 3, W, H); g.fillStyle = '#b5703f'; g.fillRect(0, deskY, W, 32 * u); g.fillStyle = '#dc9c62'; g.fillRect(0, deskY, W, 3 * u); g.fillStyle = '#70402a'; g.fillRect(0, deskY + 32 * u, W, H); g.fillStyle = INK; g.fillRect(0, deskY + 31 * u, W, 3);
  for (let i = -5; i < 6; i++) { g.strokeStyle = 'rgba(20,10,8,0.35)'; g.lineWidth = 3 * u; g.beginPath(); g.roundRect(cx + i * 160 * u - 70 * u + 80 * u, deskY + 42 * u, 140 * u, H, 8 * u); g.stroke(); }
  if (night) { g.fillStyle = 'rgba(12,8,26,0.45)'; g.fillRect(0, deskY - 3, W, H); return; }
  at(g, cx - 190 * u, deskY + 17 * u, 0, 1.12 * u, () => { fillEll(g, 0, 0, 26, 5, 'rgba(20,10,8,0.3)'); napBunny(g); zed(g, 26, -36, 0.8); zed(g, 38, -52, 1.1); });
  at(g, cx - 122 * u, deskY + 19 * u, 0, 0.92 * u, () => { fillEll(g, 0, 0, 22, 4, 'rgba(20,10,8,0.3)'); mug(g); });
  at(g, cx - 292 * u, deskY + 20 * u, 0, u, () => { tEll(g, 0, -2, 25, 5, '#8a5a3a'); toon(g, (p) => { p.arc(0, -6, 20, Math.PI, 0); p.closePath(); }, GOLD, { cx: 0, cy: -14, rx: 20, ry: 11 }); tEll(g, 0, -29, 4.4, 3.6, GOLD); });
}
/** The front desk from above, under one lamp: the open back of the book, where the card lives, and the ink pad. */
function deskTop(g, W, H, L) {
  const { u, card: c, stamp: s } = L, pad = 26 * u, x = c.x - pad, y = Math.max(-20 * u, c.y - pad), w = c.w + pad * 2, h = c.h + pad * 2 + (c.y - pad - y);
  g.fillStyle = '#70402a'; g.fillRect(0, 0, W, H); const ph = 74 * u; for (let i = 0; i * ph < H; i++) { g.fillStyle = i % 2 ? '#7a4830' : '#74432c'; g.fillRect(0, i * ph, W, ph - 3 * u); }
  glow(g, c.x + c.w / 2 + 40 * u, c.y + c.h / 2, Math.max(W, H) * 0.62, '255,206,130', 0.55);
  // left: the last pages; right: the inside of the back cover
  g.fillStyle = 'rgba(10,5,8,0.4)'; g.beginPath(); g.roundRect(x - w * 0.62, y + 9 * u, w * 1.62 + 8 * u, h, 12 * u); g.fill();
  const slab = (a, b, m, n, q, col) => { g.beginPath(); g.roundRect(a, b, m, n, q); g.fillStyle = col; g.fill(); g.strokeStyle = INK; g.lineWidth = 3 * u; g.stroke(); };
  slab(x - w * 0.62, y, w * 1.62, h, 12 * u, BOARD); slab(x - w * 0.6, y + 9 * u, w * 0.6, h - 18 * u, 5 * u, '#f3e7c6'); slab(x, y + 9 * u, w - 9 * u, h - 18 * u, 5 * u, '#c9b184');
  for (let i = 1; i < 9; i++) stroke(g, [[x - w * 0.56, y + 9 * u + (h - 18 * u) * i / 9], [x - w * 0.06, y + 9 * u + (h - 18 * u) * i / 9]], '#cdb98c', 2 * u);
  const q = g.createLinearGradient(x - 26 * u, 0, x + 26 * u, 0); q.addColorStop(0, 'rgba(60,34,20,0)'); q.addColorStop(0.5, 'rgba(60,34,20,0.5)'); q.addColorStop(1, 'rgba(60,34,20,0)'); g.fillStyle = q; g.fillRect(x - 26 * u, y + 9 * u, 52 * u, h - 18 * u);
  // the ink pad
  const px = s.x + s.w / 2, py = s.y + s.h * 0.84; tBox(g, px - 54 * u, py - 22 * u, 108 * u, 44 * u, 8 * u, '#8a5a3a'); tBox(g, px - 45 * u, py - 15 * u, 90 * u, 28 * u, 6 * u, '#7a1f3a');
  const v = g.createRadialGradient(c.x + c.w / 2, H / 2, Math.min(W, H) * 0.45, c.x + c.w / 2, H / 2, Math.max(W, H) * 0.75); v.addColorStop(0, 'rgba(12,6,10,0)'); v.addColorStop(1, 'rgba(12,6,10,0.62)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
}
/** The library's stamp: a round wooden grip on a brass neck and a wide foot. (0, 0) = where it touches; 100 wide. */
function stampTool(g) {
  tBox(g, -48, -26, 96, 24, 6, '#7a4a2c'); tBox(g, -44, -7, 88, 9, 3, '#c0182b'); tBox(g, -11, -58, 22, 36, 4, GOLD); tBox(g, -20, -36, 40, 12, 5, '#a56c43');
  toon(g, (p) => { p.moveTo(-13, -54); p.bezierCurveTo(-34, -66, -30, -104, 0, -104); p.bezierCurveTo(30, -104, 34, -66, 13, -54); p.closePath(); }, '#c9524f', { cx: 0, cy: -80, rx: 25, ry: 24 }, undefined, 4.4); fillEll(g, -9, -90, 6, 4, 'rgba(255,255,255,0.7)', -0.5);
}
const canvasOf = (w, h, d, draw) => { const c = document.createElement('canvas'); c.width = Math.ceil(w * d); c.height = Math.ceil(h * d); const g = c.getContext('2d'); g.scale(d, d); g.lineJoin = 'round'; g.lineCap = 'round'; draw(g); return c; };

export function drawFinale(ctx, W, H, who, env = {}) {
  const v = env.v, d = Math.max(1, Math.min(3, env.dpr || 2)), L = layoutFinale(W, H, env.safe), { u } = L, t = env.t || 0, age = env.age || 0, motion = env.motion !== false, scene = v.step === 'offer' ? 'night' : v.step === 'dawn' ? 'dawn' : 'desk';
  const key = `${scene}|${W}|${H}|${d}|${who}|${JSON.stringify(env.safe || 0)}`;
  if (key !== layerKey) { layer = canvasOf(W, H, d, (g) => (scene === 'desk' ? deskTop(g, W, H, L) : readingRoom(g, W, H, who, L, scene === 'night'))); layerKey = key; }
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (v.shake) ctx.translate(Math.sin(age * 90) * 5 * u * v.shake, Math.cos(age * 77) * 7 * u * v.shake);
  ctx.drawImage(layer, 0, 0, W, H);
  if (scene === 'night') him(ctx, L, d, t, age, motion);
  if (scene === 'desk') {
    const { card: c, stamp: s } = L; drawLibraryCard(ctx, c.x, c.y, c.w, { stamp: v.stamp, split: v.split }); const b = stampBox(c.x, c.y, c.w);
    const hop = motion && v.step === 'card' ? Math.max(0, Math.sin((env.hop || 0) * Math.PI)) * 14 * u + Math.max(0, Math.sin(t * 3.2)) ** 6 * 5 * u : 0, k = v.tool, z = s.w / 100, x0 = s.x + s.w / 2, y0 = s.y + s.h * 0.88 - hop;
    if (v.step === 'card') glow(ctx, x0, y0 - 46 * z, 92 * u, '255,226,140', 0.28 + (motion ? 0.14 * Math.sin(t * 3.2) : 0.14));
    at(ctx, x0 + (b.x + b.w / 2 - x0) * k, y0 + (b.y + b.h - y0) * k - Math.sin(k * Math.PI) * 70 * u, -0.06 * k, z * (1 + (b.w / s.w * 1.06 - 1) * k), () => stampTool(ctx));
  }
  if (motion && scene === 'dawn') for (let i = 0; i < 6; i++) { const q = (age * 0.06 + i / 6) % 1; ctx.globalAlpha = 0.6 * Math.sin(q * Math.PI); fillEll(ctx, W / 2 + (Math.sin(i * 2.4) * 180 + Math.sin(age * 0.5 + i) * 12) * u, L.deskY - q * 190 * u, 2 * u, 2 * u, PAPER); }
  ctx.restore();
  // the words
  const max = W - 2 * Math.max(L.l, L.r) - 20, last = scene === 'dawn';
  v.lines.forEach((l, i) => { if (l.a > 0) { ctx.globalAlpha = l.a; txt(ctx, l.s, W / 2, L.titleY + i * L.line + (last ? 6 * u : 0), (last ? 38 : 22) * u, i ? CREAM : PAPER, (last ? 9 : 6) * u, max, 900); } });
  ctx.globalAlpha = v.hint; if (v.hint > 0) txt(ctx, HINT[v.step], v.step === 'card' ? L.stamp.x + L.stamp.w / 2 : W / 2, v.step === 'card' ? Math.min(L.tapY, L.stamp.y + L.stamp.h + 30 * u) : L.tapY, 17 * u, GOLD, 5 * u, W * 0.6, 800);
  if (motion && v.step !== 'name' && t < 0.35) { ctx.globalAlpha = 1 - t / 0.35; ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H); }
  ctx.globalAlpha = 1; return L;
}
/** The Ghostwriter behind the desk: he breathes, looks at you and holds out the book. */
function him(ctx, L, d, t, age, motion) {
  const { u } = L, k = L.gift.k, w = 50, h = w * 1.3, key = `${k}|${d}`;
  if (key !== giftKey) { gift = canvasOf(w, h, k * d, (g) => blankCover(g, w, h)); giftKey = key; }
  const q = motion ? Math.max(0, Math.min(1, (t - 0.3) / 0.9)) : 1, out = q * q * (3 - 2 * q), y = L.deskY - 58 * k;
  glow(ctx, L.gift.x, y - 20 * k, 130 * k, '232,236,255', 0.3);
  const e = { x: L.gift.x, y, r: k * 28 / 0.75, look: { x: L.gift.x, y: y + 900 }, out }, env = { time: age, motion }, held = (g) => {
    g.rotate(-0.05); g.fillStyle = INK; g.beginPath(); g.roundRect(-w / 2 - 2.4, -h / 2 - 2.4, w + 4.8, h + 4.8, 4); g.fill(); g.drawImage(gift, -w / 2, -h / 2, w, h);
  };
  drawGhostGift(ctx, e, env, held, { half: w / 2 + 3 });
  const s = Math.floor((L.deskY - 3) * d); ctx.drawImage(layer, 0, s, layer.width, layer.height - s, 0, s / d, layer.width / d, (layer.height - s) / d);   // the desk stands in front of him, the book over it
  drawGhostGift(ctx, e, env, held, { half: w / 2 + 3, front: true });
}
/** A plain book: a frame and a plate for a title that nobody has written. */
function blankCover(g, w, h) {
  g.fillStyle = BOARD; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(20,10,30,0.28)'; g.fillRect(0, 0, 4.5, h); g.fillStyle = light(BOARD, 0.35); g.fillRect(5.2, 0, 1, h);
  g.strokeStyle = GOLD; g.lineWidth = 1.3; g.strokeRect(9, 5, w - 13, h - 10); g.fillStyle = INK; g.fillRect(12.4, 14.4, w - 19.8, 17.2); g.fillStyle = PAPER; g.fillRect(14, 16, w - 23, 14);
}
