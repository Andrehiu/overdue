// The opening: seven books restless on their shelf at night, in three pictures. Drawing and layout only; the words come from src/letter.js.
//
//   drawOpening(ctx, W, H, { step: 0..2, t: seconds in this picture, motion, dpr, safe: { l, r, t, b }, line, tap })   sizes in CSS px
//   freeOpening() when leaving
//
// COST: the room is painted once per picture; each book is a sprite (asleep and awake); a frame is about 20 drawImage and the caption.
import { TAU, INK, GOLD, light, dark, tEll, fillEll, stroke } from '../toon.js';
import { BOOKS, drawEmblem, sleepingCat } from './shelf.js';
import { drawWho } from './librarians.js';
import { drawFoe } from './menu-foes.js';
import { drawLibraryCard } from './library-card.js';
import { ROUND } from '../roomtext.js';

const PAPER = '#fff4d8', EDGE = '#d9c592', BROWN = '#2a1a14';
const cache = new Map();
export const freeOpening = () => cache.clear();
function sprite(key, w, h, pad, d, draw) {
  let c = cache.get(key);
  if (!c) { c = document.createElement('canvas'); c.width = Math.ceil((w + pad * 2) * d); c.height = Math.ceil((h + pad * 2) * d); const g = c.getContext('2d'); g.scale(d, d); g.translate(pad, pad); g.lineJoin = g.lineCap = 'round'; draw(g); cache.set(key, c); }
  return c;
}
const at = (g, x, y, r, s, fn) => { g.save(); g.translate(x, y); if (r) g.rotate(r); g.scale(s, s); fn(g); g.restore(); };
const clamp01 = (v) => Math.max(0, Math.min(1, v));
function glow(g, x, y, r, rgb, a) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }

// one temper per book: eye size, how low the brow sits, the mouth
const FACE = { nightshift: [14, 0.42, 'teeth'], sunken: [15, 0.2, 'wave'], horror: [16, 0.1, 'howl'], western: [13, 0.55, 'flat'], conservatory: [14, 0.3, 'tongue'], clockwork: [15, 0.35, 'teeth'], unwritten: [14, 0.25, 'howl'] };
const BW = 78, BH = 236;
/** A book's spine with a face: BW wide, its own height, standing on y = h. awake: 0 asleep, 1 awake, 2 furious. */
function book(g, b, awake) {
  const h = BH * b.h, c = b.color, box = () => { g.beginPath(); g.roundRect(0, 0, BW, h, [11, 11, 4, 4]); };
  box(); g.fillStyle = c; g.fill(); g.save(); g.clip();
  g.fillStyle = dark(c, 0.16); g.fillRect(50, 0, 10, h); g.fillStyle = dark(c, 0.32); g.fillRect(59, 0, 20, h); g.fillStyle = light(c, 0.45); g.beginPath(); g.roundRect(7, 6, 6, h - 12, 3); g.fill();
  for (const y of [12, 60, h - 34]) { g.fillStyle = INK; g.fillRect(0, y - 1.6, BW, 7.6); g.fillStyle = b.id === 'unwritten' ? '#c8a24a' : GOLD; g.fillRect(0, y, BW, 4.4); }
  g.restore(); drawEmblem(g, b.id, BW / 2, 38.5, 36);
  const [r, brow, mouth] = FACE[b.id], y = 60 + (h - 94) * 0.36;
  if (!awake) {
    for (const x of [21, 57]) { g.strokeStyle = INK; g.lineWidth = 4.4; g.beginPath(); g.arc(x, y - 3, 10, 0.25, Math.PI - 0.25); g.stroke(); }
    fillEll(g, 39, y + 27, 6, 4.4, INK);
  } else {
    for (const [i, x] of [[0, 21], [1, 57]]) {
      tEll(g, x, y, r + 2, r + 3, '#fffdf2', undefined, 0, 4);
      fillEll(g, x + (i ? -2.6 : 2.6), y + 2, r * 0.42, r * 0.46, INK); fillEll(g, x + (i ? -4.4 : 0.8), y - 1, 2, 2, '#fff');
      const lid = awake > 1 ? Math.max(0.42, brow) : brow, s = i ? -1 : 1;   // the brow leans in, over the eye
      stroke(g, [[x - s * 17, y - r - 6 + lid * 2], [x + s * 14, y - r + 4 + lid * 14]], INK, 8.5);
    }
    const m = y + 40;
    if (mouth === 'flat' && awake < 2) stroke(g, [[25, m + 1], [38, m - 3], [54, m + 2]], INK, 5);
    else if (mouth === 'wave' && awake < 2) stroke(g, [[20, m], [29, m - 6], [38, m], [47, m - 6], [57, m]], INK, 5);
    else {
      const mh = awake > 1 ? 22 : 14, tall = mouth === 'howl', lips = () => { g.beginPath(); if (tall) g.ellipse(39, m + 4, 14, mh * 0.9, 0, 0, TAU); else { g.moveTo(17, m - 8); g.quadraticCurveTo(39, m - 2, 61, m - 8); g.quadraticCurveTo(58, m + mh, 39, m + mh); g.quadraticCurveTo(20, m + mh, 17, m - 8); } };
      lips(); g.fillStyle = '#5a0f1c'; g.fill(); g.save(); g.clip(); g.fillStyle = '#fffdf2';
      if (!tall) for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(17 + i * 11, m - 10); g.lineTo(28 + i * 11, m - 10); g.lineTo(22.5 + i * 11, m + 5); g.fill(); }
      if (tall || mouth === 'tongue') fillEll(g, 39, m + mh, 11, 8, '#ff6b81'); g.restore(); lips(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
    }
  }
  box(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
}
const zed = (g, x, y, s, a) => { g.globalAlpha = clamp01(a); at(g, x, y, -0.12, s, () => { for (const [c, w] of [[INK, 7], [PAPER, 3.2]]) stroke(g, [[-5, -6], [5, -6], [-5, 6], [5, 6]], c, w); }); g.globalAlpha = 1; };

export function layoutOpening(W, H, safe = {}) {
  const u = Math.min(W / 844, H / 390), l = Math.max(safe.l || 0, 12), r = Math.max(safe.r || 0, 12), b = Math.max((safe.b || 0) * 0.7, 8), ch = 74 * u, cw = Math.min(W - l - r, 640 * u);
  return { W, H, u, cap: { x: (l + W - r) / 2 - cw / 2, y: H - b - ch, w: cw, h: ch }, floor: H - b - ch - 16 * u, top: (safe.t || 0) + 8 };
}
/** Where the seven books stand: the third picture has them further back. */
function row(L, step) {
  const { W, u } = L, tall = L.floor / u > 340, k = u * [1.02, 1.12, 0.74][step] * (tall ? 1.12 : 1), gap = [9, 3, 6][step] * u, total = 7 * BW * k + 6 * gap, k2 = Math.min(1, (W - 24) / total);
  const base = step === 2 ? L.floor - 84 * u : L.floor;
  return BOOKS.map((b, i) => ({ b, x: W / 2 - (total * k2) / 2 + i * (BW * k + gap) * k2, y: base, k: k * k2 }));
}
function room(g, L, step) {
  const { W, H, u } = L, base = row(L, step)[0].y;
  g.fillStyle = '#1d1630'; g.fillRect(0, 0, W, H); const pw = 96 * u; for (let i = 0; i * pw < W; i++) { g.fillStyle = i % 2 ? '#271d3c' : '#221935'; g.fillRect(i * pw, 0, pw - 3 * u, H); }
  if (step === 0) {   // the moon looks in
    const mx = W * 0.5, my = Math.max(L.top + 64 * u, base * 0.24); glow(g, mx, my, 330 * u, '150,180,255', 0.55);
    g.fillStyle = INK; g.beginPath(); g.roundRect(mx - 124 * u, -20, 248 * u, my + 86 * u, 12 * u); g.fill(); g.fillStyle = '#5a4030'; g.beginPath(); g.roundRect(mx - 120 * u, -20, 240 * u, my + 82 * u, 10 * u); g.fill(); g.fillStyle = '#33508f'; g.fillRect(mx - 108 * u, 0, 216 * u, my + 50 * u);
    for (const [x, y] of [[-80, -30], [-60, 18], [70, -34], [88, 6], [-92, 34], [50, 32]]) fillEll(g, mx + x * u, my + y * u, 1.8 * u, 1.8 * u, '#dfe8ff');
    fillEll(g, mx, my, 32 * u, 32 * u, '#fff6d0'); fillEll(g, mx + 9 * u, my - 6 * u, 6 * u, 6 * u, '#eadfae'); fillEll(g, mx - 11 * u, my + 9 * u, 4 * u, 4 * u, '#eadfae'); g.fillStyle = '#5a4030'; g.fillRect(mx - 108 * u, my + 40 * u, 216 * u, 8 * u);
  } else if (step === 1) { glow(g, W / 2, base - 120 * u, 460 * u, '255,90,70', 0.42); }
  else { glow(g, W * 0.3, base - 20 * u, 420 * u, '255,205,110', 0.75); }
  // the shelf
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, base + 12 * u, W, 14 * u); g.fillStyle = INK; g.fillRect(0, base - 2, W, 18 * u); g.fillStyle = '#8a5a3a'; g.fillRect(0, base + 1, W, 11 * u); g.fillStyle = '#b57c50'; g.fillRect(0, base + 1, W, 3 * u);
  g.fillStyle = '#140d1c'; g.fillRect(0, base + 16 * u, W, H);
  if (step === 2) { g.fillStyle = '#4a3040'; g.fillRect(0, L.floor - 30 * u, W, H); g.fillStyle = '#5c3c48'; g.fillRect(0, L.floor - 30 * u, W, 4 * u); glow(g, W * 0.3, L.floor, 300 * u, '255,205,110', 0.4); }
  if (step === 0) sleepingCat(g, W / 2 + 380 * u, base - 1, 0.9 * u);
  if (step === 1) for (const s of [-1, 1]) at(g, s < 0 ? 0 : W, 0, 0, s * u, () => { g.scale(1, s); g.strokeStyle = 'rgba(230,225,245,0.4)'; g.lineWidth = 2; for (const a of [0.15, 0.6, 1.05, 1.42]) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 110, Math.sin(a) * 110); g.stroke(); } for (const q of [36, 66, 96]) { g.beginPath(); g.moveTo(Math.cos(0.15) * q, Math.sin(0.15) * q); for (const [a, b] of [[0.38, 0.6], [0.82, 1.05], [1.23, 1.42]]) g.quadraticCurveTo(Math.cos(a) * q * 0.86, Math.sin(a) * q * 0.86, Math.cos(b) * q, Math.sin(b) * q); g.stroke(); } });
}
function wrap(g, s, max) { const out = ['']; for (const w of s.split(' ')) { const t = out[out.length - 1], n = t ? `${t} ${w}` : w; if (t && g.measureText(n).width > max) out.push(w); else out[out.length - 1] = n; } return out; }
function caption(g, L, line, step, tap) {
  const { x, y, w, h } = L.cap, { u } = L;
  g.beginPath(); g.roundRect(x + 3, y + 5, w, h, 12 * u); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fill(); g.beginPath(); g.roundRect(x, y, w, h, 12 * u); g.fillStyle = EDGE; g.fill(); g.beginPath(); g.roundRect(x, y, w, h - 4 * u, 12 * u); g.fillStyle = PAPER; g.fill(); g.beginPath(); g.roundRect(x, y, w, h, 12 * u); g.strokeStyle = INK; g.lineWidth = 3.6; g.stroke();
  const size = Math.max(15, 21 * u), side = 96 * u; g.font = `800 ${size}px ${ROUND}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = BROWN;
  const [a, b] = line.split(/(?<=\.) /), rows = b ? [a, b] : wrap(g, line, w - side * 2); rows.forEach((t, i) => g.fillText(t, x + w / 2, y + h / 2 - 2 * u + size * (0.36 + (i - (rows.length - 1) / 2) * 1.25)));
  for (let i = 0; i < 3; i++) { fillEll(g, x + (26 + i * 17) * u, y + h / 2 - 2 * u, 5.5 * u, 5.5 * u, INK); fillEll(g, x + (26 + i * 17) * u, y + h / 2 - 2 * u, 3.4 * u, 3.4 * u, i === step ? GOLD : '#c9b483'); }
  if (tap > 0) { g.globalAlpha = tap; const cx = x + w - 34 * u, cy = y + h / 2 - 2 * u, z = 10 * u; for (const [c, q] of [[INK, 9], [GOLD, 4.5]]) stroke(g, [[cx - z * 0.5, cy - z], [cx + z * 0.6, cy], [cx - z * 0.5, cy + z]], c, q * u); g.globalAlpha = 1; }
}
/** env.line = the words, env.tap = 0..1 how clearly the "go on" arrow shows. */
export function drawOpening(ctx, W, H, env = {}) {
  const step = Math.max(0, Math.min(2, env.step | 0)), d = Math.max(1, Math.min(3, env.dpr || 2)), L = layoutOpening(W, H, env.safe), { u } = L, move = env.motion !== false, t = env.t || 0, g = ctx;
  const size = `${W}|${H}|${d}`; if (cache.get('size') !== size) { cache.clear(); cache.set('size', size); }
  g.lineJoin = g.lineCap = 'round'; g.drawImage(sprite(`room${step}`, W, H, 0, d, (q) => room(q, L, step)), 0, 0, W, H);
  const books = row(L, step);
  books.forEach(({ b, x, y, k }, i) => {
    const h = BH * b.h, wakes = 0.7 + [3, 0, 5, 1, 6, 2, 4][i] * 0.32, slept = step === 2 && i === 0;
    const awake = slept ? 0 : step === 0 ? +(move ? t > wakes : i % 2 === 1 || i === 2) : step === 1 ? 2 : 1, c = sprite(`${b.id}${awake}|${k.toFixed(3)}`, BW, h, 6, d * k, (q) => book(q, b, awake));
    let r = 0, lift = 0, s = 1;
    if (move && awake) {
      const since = step === 0 ? t - wakes : 9, w = step === 1 ? 1 : 0.55; r = Math.sin(t * (7 + i % 3) + i * 1.7) * 0.022 * w; lift = Math.max(0, Math.sin(t * (3.1 + (i % 4) * 0.4) + i * 2)) ** 6 * 9 * w;
      if (since < 0.4) lift += Math.sin((since / 0.4) * Math.PI) * 20;
    } else if (move) s = 1 + Math.sin(t * 2 + i) * 0.006;
    if (step === 1) { r += (i - 3) * 0.018 * (move ? Math.min(1, t * 3) : 1); s *= move ? 0.94 + 0.06 * Math.min(1, t * 4) : 1; }   // they lean in, at you
    g.save(); g.translate(x + (BW * k) / 2, y - lift * u); g.rotate(r); g.scale(k, k * s); g.drawImage(c, -BW / 2 - 6, -h - 6, BW + 12, h + 12); g.restore();
    if (!awake) for (let n = 0; n < 2; n++) { const q = move ? (t * 0.45 + n / 2 + i * 0.3) % 1 : 0.3 + n * 0.35; zed(g, x + BW * k * (0.62 + q * 0.34), y - (h + 8 + q * 30) * k, (0.7 + q * 0.6) * k, move ? Math.sin(q * Math.PI) * 1.5 : 1); }
  });
  if (step === 1) {   // the card in the back: nobody's name on it
    const cw = 212 * u, sway = move ? Math.sin(t * 1.7) * 0.02 : 0, dy = move ? (1 - Math.min(1, t * 2.5)) ** 2 * 200 * u : 0;
    g.save(); g.translate(W / 2 + 196 * u, L.floor - 48 * u + dy); g.rotate(0.07 + sway); drawLibraryCard(g, -cw / 2, -cw * 0.31, cw, { min: 11.5 }); g.restore();
  }
  if (step === 2) {   // you, and what got out
    const n = 226 * u, hop = move ? Math.abs(Math.sin(t * 2.4)) * 3 * u : 0;
    for (const [type, x, y, s, f] of [['notice', 0.56, -6, 88, 0], ['bunny', 0.69, 8, 96, 1], ['snapdragon', 0.83, -8, 112, 2], ['cuckoo', 0.95, 10, 82, 3]]) {
      const px = s * u, c = sprite(`foe-${type}`, px, px, 4, d, (q) => drawFoe(q, type, px, px, d)), j = move ? Math.abs(Math.sin(t * 3 + f * 1.3)) * 10 * u : 0, cx = W / 2 + (x - 0.5) * 844 * u - px / 2;
      fillEll(g, cx + px / 2, L.floor + y * u - 2 * u, px * 0.34, 5 * u, 'rgba(10,4,16,0.4)'); g.drawImage(c, cx - 4, L.floor + y * u - px - j - 4, px + 8, px + 8);
    }
    const me = sprite('me', n, n, 4, d, (q) => drawWho(q, 'courier', true, 0, 0, n, n, d)); g.drawImage(me, W / 2 - 262 * u - n / 2 - 4, L.floor - n * 0.93 + hop - 4, n + 8, n + 8);
    g.fillStyle = '#140d1c'; g.fillRect(0, L.floor + 14 * u, W, H);
  }
  if (env.line) caption(g, L, env.line, step, move ? (env.tap ?? 1) : +((env.tap ?? 1) > 0));
  return L;
}
