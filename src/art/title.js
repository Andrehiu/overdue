// Title screen art, options A, B and C. Drawing and layout only, no game rules; src/pictures.js puts it behind the real buttons.
//
// CONTRACT. Sizes are CSS px; ctx is already scaled to CSS px. The buttons stay where they are, on top: the art only fills the sides and the back.
//   TITLE = the option in the game: 'A' (special delivery) | 'B' (they live in the books) | 'C' (what's under the stacks)
//   titleSteps(W, H, dpr) -> [fn(ctx)]   the still picture, as small paint jobs to run in order
//   titleMovers(W, H, dpr, low) -> [{ x, y, w, h, draw(ctx, t) }]   what moves on it: at most two, each inside its own box. low = the logo stands low
//   drawLogo(ctx, cx, bottom, w, env)  the wordmark, centred on cx, standing on `bottom`. logoFit(maxW, maxH) -> { w, h }: the biggest that fits.
//   TITLE_SKIN = CSS for the buttons (same boxes, bookshelf look), under #title.art.   freeTitle() when leaving the title.
//
// COST: the still parts are painted once, straight onto the screen's canvas. A frame touches only the movers' boxes.
// No image files, no fonts to load, no filters, no shadowBlur, no network, no storage.
import { TAU, INK, GOLD, light, dark, tEll, tBox, tPoly, toon, fillEll, stroke, eyeWhite } from '../toon.js';
import { bookOf, drawEmblem, FONT } from './shelf.js';
import { drawInkmaw } from './sunken.js';
import { drawGrandfather } from './clockwork.js';
import { drawFastestPen } from './western.js';
import { drawPerennial } from './conservatory.js';
import { drawMort } from './horror.js';
import { drawNightEditor } from './night-editor.js';

const PAPER = '#fff4d8', TEAL = '#2bb3a3', SKIN = '#f1c27d', CAP = '#2bb3a3', BRIM = '#0f4a45', BLUE = '#3f7fd6';
export const TITLE = 'A', TITLES = ['A', 'B', 'C'];   // TITLE = the owner's pick: one letter changes it

// ================================================================ cache
const cache = new Map();
/** One cached picture w x h CSS px plus pad, drawn once by draw(g) with the origin at its top-left. */
function pic(key, w, h, pad, dpr, draw) {
  const k = `${key}|${Math.round(w)}|${Math.round(h)}|${dpr}`;
  let c = cache.get(k);
  if (!c) {
    c = document.createElement('canvas'); c.width = Math.ceil((w + pad * 2) * dpr); c.height = Math.ceil((h + pad * 2) * dpr);
    Object.assign(c, { w: w + pad * 2, h: h + pad * 2, pad });
    const g = c.getContext('2d'); g.scale(dpr, dpr); g.translate(pad, pad); g.lineJoin = 'round'; g.lineCap = 'round'; draw(g);
    cache.set(k, c);
  }
  return c;
}
const blit = (ctx, c, x, y) => ctx.drawImage(c, x - c.pad, y - c.pad, c.w, c.h);
export function titleStats() { let bytes = 0; for (const c of cache.values()) bytes += c.width * c.height * 4; return { sprites: cache.size, bytes }; }
export const freeTitle = () => cache.clear();

// ================================================================ small helpers
const limb = (g, pts, c, w) => { stroke(g, pts, INK, w + 5); stroke(g, pts, c, w); stroke(g, pts.map(([x, y]) => [x - w * 0.16, y - w * 0.18]), light(c, 0.22), w * 0.26); };
const at = (g, x, y, r, s, fn) => { g.save(); g.translate(x, y); if (r) g.rotate(r); g.scale(s, Math.abs(s)); fn(g); g.restore(); };
function pool(g, x, y, r, rgb, a) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(0.5, `rgba(${rgb},${a * 0.4})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
function sky(g, W, H, a, b) { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, W, H); }
const eyes = (g, y, dx, r, lx = 0, ly = 0, iris = INK) => { for (const s of [-1, 1]) { eyeWhite(g, s * dx, y, r); fillEll(g, s * dx + lx * r * 0.4, y + ly * r * 0.4, r * 0.55, r * 0.62, iris); fillEll(g, s * dx + lx * r * 0.4 - r * 0.2, y + ly * r * 0.4 - r * 0.25, r * 0.18, r * 0.18, '#fff'); } };
/** A closed book, w x h, seen from the front, centred. */
function book(g, w, h, c) {
  toon(g, (q) => q.roundRect(-w / 2, -h / 2, w, h, 3), c, { cx: 0, cy: 0, rx: w / 2, ry: h / 2 });
  g.fillStyle = PAPER; g.fillRect(-w / 2 + 3, h / 2 - 5, w - 5, 3.4); g.fillStyle = GOLD; g.fillRect(-w / 2 + 2.2, -h * 0.26, w - 4.4, 2.6);
}
/** An open book flapping through the air: two page wings and a coloured cover. */
function flyer(g, c, flap = 0.5) {
  for (const s of [-1, 1]) { g.save(); g.scale(s, 1); g.rotate(-flap * 0.7); tPoly(g, [[0, 4], [30, -3], [32, 17], [0, 22]], c); tPoly(g, [[0, 0], [27, -7], [28.5, 11], [0, 17]], PAPER, undefined, 3); for (const y of [2, 7]) stroke(g, [[5, y], [23, y - 5]], '#bfa77a', 1.8); g.restore(); }
  stroke(g, [[0, 0], [0, 20]], INK, 2.4);
}
const page = (g, s = 1) => { tPoly(g, [[-8 * s, -10 * s], [7 * s, -11 * s], [9 * s, 9 * s], [-7 * s, 11 * s]], PAPER, undefined, 3); for (const y of [-4, 0, 4]) stroke(g, [[-4 * s, y * s], [4 * s, y * s - 0.6]], '#bfa77a', 1.5); };
function rack(g, x, y, w, h, rows, seed, wood = '#5a3a26') {   // a bookcase full of spines, muted so the figures in front stand out
  g.fillStyle = INK; g.beginPath(); g.roundRect(x - 3, y - 3, w + 6, h + 6, 5); g.fill(); g.fillStyle = wood; g.beginPath(); g.roundRect(x, y, w, h, 3); g.fill();
  const rh = (h - 6) / rows, C = ['#2c4a78', '#7a3a4c', '#2f6b5c', '#8a6a34', '#54407c', '#3d5f7e'];
  for (let r = 0; r < rows; r++) {
    const y0 = y + 6 + r * rh; g.fillStyle = dark(wood, 0.68); g.fillRect(x + 6, y0, w - 12, rh - 6);
    for (let bx = x + 9, i = seed + r * 5; bx < x + w - 17; i++) { const bw = 9 + ((i * 7) % 5), bh = (rh - 9) * (0.7 + ((i * 5) % 4) * 0.09); if ((i * 11 + seed) % 9 > 1) { const c = C[(i * 5 + r) % C.length]; g.fillStyle = INK; g.fillRect(bx - 1, y0 + rh - 7 - bh, bw + 2, bh + 1); g.fillStyle = c; g.fillRect(bx, y0 + rh - 6 - bh, bw, bh); g.fillStyle = light(c, 0.25); g.fillRect(bx + 1.4, y0 + rh - 4 - bh, 1.8, bh - 4); g.fillStyle = GOLD; g.globalAlpha = 0.55; g.fillRect(bx, y0 + rh - 1 - bh, bw, 2); g.globalAlpha = 1; } bx += bw + 1.6; }
    g.fillStyle = light(wood, 0.16); g.fillRect(x + 3, y0 + rh - 6, w - 6, 3);
  }
}

// ================================================================ the logo: our own round letters, so it looks the same on every phone
const LET = {   // centre lines in a 100-high box, drawn with a 27-wide round pen; [advance, path]
  O: [80, (g) => { g.ellipse(39, 50, 26, 37, 0, 0, TAU); }],
  V: [77, (g) => { g.moveTo(13, 13); g.lineTo(38, 86); g.lineTo(63, 13); }],
  E: [68, (g) => { g.moveTo(54, 13); g.lineTo(14, 13); g.lineTo(14, 87); g.lineTo(54, 87); g.moveTo(14, 50); g.lineTo(47, 50); }],
  R: [77, (g) => { g.moveTo(14, 87); g.lineTo(14, 13); g.lineTo(33, 13); g.bezierCurveTo(68, 13, 68, 57, 33, 57); g.lineTo(18, 57); g.moveTo(37, 58); g.lineTo(60, 87); }],
  D: [80, (g) => { g.moveTo(14, 13); g.lineTo(14, 87); g.lineTo(26, 87); g.bezierCurveTo(79, 87, 79, 13, 26, 13); g.closePath(); }],
  U: [77, (g) => { g.moveTo(13, 13); g.lineTo(13, 53); g.bezierCurveTo(13, 98.5, 62, 98.5, 62, 53); g.lineTo(62, 13); }],
  '!': [30, (g) => { g.moveTo(15, 13); g.lineTo(15, 56); g.moveTo(15, 87); g.lineTo(15, 87.1); }],
};
const WORD = [...'OVERDUE!'], TILT = [-0.05, 0.03, -0.025, 0.035, -0.03, 0.03, -0.035, 0.1], RISE = [0, -5, 1, -4, 1, -4, 0, -5], GAP = 5;
const WIDE = WORD.reduce((n, c) => n + LET[c][0] + GAP, 0) - GAP, PADX = 16, HIGH = 132;
const RATIO = HIGH / (WIDE + PADX * 2);
export function logoFit(maxW, maxH) { const w = Math.min(maxW, maxH / RATIO); return { w, h: w * RATIO }; }
function paintLogo(g, w) {
  g.scale(w / (WIDE + PADX * 2), w / (WIDE + PADX * 2)); g.translate(PADX, 14);
  const each = (fn) => { let x = 0; WORD.forEach((c, i) => { const [a, p] = LET[c]; g.save(); g.translate(x + a / 2, 50 + RISE[i]); g.rotate(TILT[i]); g.translate(-a / 2, -50); fn(p, c === '!' ? '#ff6b81' : GOLD); g.restore(); x += a + GAP; }); };
  const pen = (p, c, lw, dx = 0, dy = 0) => { g.save(); g.translate(dx, dy); g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); p(g); g.stroke(); g.restore(); };
  each((p) => { pen(p, 'rgba(0,0,0,0.35)', 42, 5, 13); });
  each((p) => { pen(p, INK, 42); pen(p, INK, 42, 0, 8); });   // ink first for the whole word, so no letter cuts into the next
  each((p, c) => {
    pen(p, dark(c, 0.38), 27, 0, 7); pen(p, c, 27);
    g.save(); g.beginPath(); g.rect(-20, -20, 130, 64); g.clip(); pen(p, light(c, 0.72), 5, -5.5, -5.5); g.restore();
  });
}
export function drawLogo(ctx, cx, bottom, w, env = {}) { const c = pic('logo', w, w * RATIO, 0, env.dpr || 2, (g) => paintLogo(g, w)); blit(ctx, c, cx - w / 2, bottom - w * RATIO); }

// ================================================================ hero figures, drawn big (the in-game sprites are made for 30 px)
/** The Book Courier, whole, mid-throw to the right. Feet at the origin, about 176 units tall. */
export function heroCourier(g) {
  const navy = '#33508a', shoe = '#7a4a2c';
  limb(g, [[-8, -50], [-30, -32], [-54, -12]], navy, 15); at(g, -58, -8, 0.7, 1, () => tEll(g, 2, 0, 14, 7.5, shoe));   // back leg pushes off
  limb(g, [[10, -50], [32, -36], [30, -10]], navy, 15); tEll(g, 36, -6, 16, 8, shoe);
  at(g, -40, -66, 0.35, 1, () => { tBox(g, -20, -14, 38, 32, 7, '#8a5a2b'); tBox(g, -20, -14, 38, 15, 6, '#a56c38'); fillEll(g, -1, 1, 3, 3, GOLD); });   // satchel swings behind
  limb(g, [[-14, -92], [-42, -94], [-56, -112]], TEAL, 13);   // back arm holds the next books
  at(g, -62, -128, -0.25, 1, () => { at(g, 4, -10, 0.1, 1, () => book(g, 34, 13, '#c9524f')); at(g, 0, 3, 0, 1, () => book(g, 38, 14, BLUE)); }); tEll(g, -57, -115, 7.5, 7.5, SKIN);
  toon(g, (q) => { q.moveTo(-20, -44); q.quadraticCurveTo(-26, -88, -8, -106); q.quadraticCurveTo(20, -114, 30, -94); q.quadraticCurveTo(26, -64, 20, -42); q.quadraticCurveTo(0, -36, -20, -44); q.closePath(); }, TEAL, { cx: 3, cy: -74, rx: 26, ry: 34 });
  stroke(g, [[22, -98], [-20, -58]], INK, 8); stroke(g, [[22, -98], [-20, -58]], '#5a3818', 5);
  at(g, 14, -134, 0.06, 1.42, () => {   // the head: same face and cap as the portrait
    tEll(g, 0, -4, 20, 20, SKIN); eyes(g, -3, 8.5, 5.8, 0.7, -0.15);
    toon(g, (q) => { q.moveTo(-1, 5); q.quadraticCurveTo(8, 8, 15, 3); q.quadraticCurveTo(13, 15, 5, 14); q.quadraticCurveTo(-1, 12, -1, 5); q.closePath(); }, '#8a2030', { cx: 7, cy: 9, rx: 1, ry: 1 }, undefined, 2.4);
    toon(g, (q) => { q.moveTo(-21, -11); q.quadraticCurveTo(-21, -36, 0, -36); q.quadraticCurveTo(20, -36, 21, -11); q.closePath(); }, CAP, { cx: 0, cy: -22, rx: 21, ry: 13 }); tEll(g, 6, -11.5, 24, 4.6, BRIM); fillEll(g, 4, -25, 3.6, 3.6, GOLD);
  });
  limb(g, [[22, -92], [50, -88], [74, -100]], TEAL, 14); limb(g, [[72, -99], [76, -102]], SKIN, 9); tEll(g, 81, -105, 8.5, 8.5, SKIN); for (const [x, y] of [[90, -113], [93, -106], [90, -99]]) limb(g, [[84, -105], [x, y]], SKIN, 3.4);
}
/** The dust bunny, big. Centre at the origin, about 30 wide. */
function heroBunny(g, look = [-0.9, 0.2], leap = 0.3) {
  const c = '#ffbdd5';
  for (const s of [-1, 1]) at(g, s * 6, -13, s * leap, 1, () => { tEll(g, 0, -14, 6, 16, c); fillEll(g, 0, -14, 2.8, 10.5, '#ff5c8a'); });
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; tEll(g, Math.cos(a) * 16, Math.sin(a) * 14, 6.5, 6.5, c, undefined, 0, 3.6); } fillEll(g, 0, 0, 17.5, 15.5, c); fillEll(g, 4, 7, 11, 6, dark(c, 0.14)); fillEll(g, -7, -9, 6, 3.4, light(c, 0.7), -0.4);
  eyes(g, -2, 7, 5.4, look[0], look[1], '#c0182b'); stroke(g, [[-13, -9.5], [-3.5, -6.5]], INK, 2.6); stroke(g, [[13, -9.5], [3.5, -6.5]], INK, 2.6);
  toon(g, (q) => { q.moveTo(-5, 6); q.quadraticCurveTo(0, 4, 5, 6); q.quadraticCurveTo(4, 13, 0, 13); q.quadraticCurveTo(-4, 13, -5, 6); q.closePath(); }, '#7a1d32', { cx: 0, cy: 8, rx: 1, ry: 1 }, undefined, 2.2); g.fillStyle = '#fff'; g.fillRect(-2.6, 5.6, 2.3, 3); g.fillRect(0.3, 5.6, 2.3, 3);
}
/** The overdue notice, big: an angry letter with one eye and a red stamp. */
function heroNotice(g, look = [-0.9, 0.2]) {
  tPoly(g, [[-21, -27], [11, -27], [22, -16], [22, 24], [13, 20], [6, 27], [-2, 20], [-10, 27], [-21, 21]], '#ffd3ce'); tPoly(g, [[11, -27], [22, -16], [11, -16]], '#e8a09a', undefined, 3);
  for (const y of [13]) stroke(g, [[-14, y - 1], [-4, y - 1]], '#d98f8a', 2.4);
  eyeWhite(g, -2, -8, 10); fillEll(g, -2 + look[0] * 4, -8 + look[1] * 4, 5, 5.6, '#c0182b'); fillEll(g, -2 + look[0] * 4, -8 + look[1] * 4, 2.6, 3, INK); fillEll(g, -5 + look[0] * 4, -11, 1.9, 1.9, '#fff'); stroke(g, [[-14, -22], [9, -16]], INK, 4);
  at(g, 7, 11, -0.2, 1, () => { g.fillStyle = '#c0182b'; g.beginPath(); g.roundRect(-13, -7.5, 26, 15, 2.5); g.fill(); g.font = `900 12px ${FONT}`; g.textAlign = 'center'; g.fillStyle = '#ffd3ce'; g.fillText('DUE', 0, 4.4); });
}
/** The late fee golem's top half: stacked red books with glowing eyes and long arms reaching out. */
function heroGolem(g) {
  for (const s of [-1, 1]) { limb(g, [[s * 34, 26], [s * 56, 14], [s * 62, -14]], '#a02a3a', 13); at(g, s * 63, -24, s * 0.2, 1, () => { book(g, 26, 22, '#ea5a4a'); }); }
  at(g, 0, 40, 0.02, 1, () => book(g, 78, 30, '#a02a3a')); at(g, 2, 14, -0.03, 1, () => book(g, 72, 28, '#c93a46'));
  at(g, 0, -14, 0.03, 1, () => { book(g, 64, 32, '#ea5a4a'); g.fillStyle = INK; g.beginPath(); g.roundRect(-25, -9, 50, 17, 7); g.fill(); for (const s of [-1, 1]) { fillEll(g, s * 11, 0, 8, 6, '#ffcf4a'); fillEll(g, s * 11 - 3, 1, 2.4, 4.4, INK); stroke(g, [[s * 21, -11], [s * 4, -5]], INK, 4); } });
  at(g, 2, -41, -0.05, 1, () => book(g, 48, 20, '#f06a3a')); for (const [x, r] of [[-12, -0.3], [16, 0.25]]) at(g, x, -56, r, 1, () => tPoly(g, [[-3, 6], [-3, -14], [4, -14], [4, 6]], '#e8b23a', undefined, 3));
}
/** A bookworm coming out of a gap: head at the origin, body trailing back along pts. */
function heroWorm(g, pts, look) {
  for (let i = pts.length - 1; i >= 0; i--) tEll(g, pts[i][0], pts[i][1], 13.5 - i * 0.8, 13.5 - i * 0.8, i % 2 ? '#d6537a' : '#e86a8a');
  tEll(g, 0, 0, 17, 16, '#ff8fb1'); eyes(g, -4, 7.4, 5.8, look[0], look[1]); toon(g, (q) => { q.moveTo(-9, 5); q.quadraticCurveTo(0, 9, 9, 5); q.quadraticCurveTo(6, 15, 0, 15); q.quadraticCurveTo(-6, 15, -9, 5); q.closePath(); }, '#7a1d32', { cx: 0, cy: 9, rx: 1, ry: 1 }, undefined, 2.4);
  for (const x of [-4.4, 1]) { g.fillStyle = '#fff'; g.fillRect(x, 7, 3.6, 3.6); }
}

/** The side zones beside the buttons: u = scale, L and R = middle x of each, w = their width. The returning player's menu is the widest: 312 px at 844. */
function zones(W, H) { const u = Math.min(W / 844, H / 390), m = Math.max(312 * u, H / W > 0.6 ? W * 0.405 : 0), w = (W - m) / 2; return { u, w, L: w / 2, R: W - w / 2, z: Math.min(w / 258, H / 390), mid: W / 2, tall: H / W > 0.6 }; }
/** The middle is calmer and darker, so the words on it always read. */
function hush(g, W, H, rgb, a) { const q = g.createLinearGradient(0, 0, W, 0); q.addColorStop(0.2, `rgba(${rgb},0)`); q.addColorStop(0.34, `rgba(${rgb},${a})`); q.addColorStop(0.66, `rgba(${rgb},${a})`); q.addColorStop(0.8, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(0, 0, W, H); }

// ================================================================ A: special delivery. The courier throws, the shelf bursts
function backA(g, W, H, Z) {
  const { u, z, L, R } = Z, fy = H - 46 * z;
  sky(g, W, H, '#182a5c', '#2f5794');
  for (let i = 0; i * 74 * u < W; i++) { g.fillStyle = 'rgba(255,255,255,0.03)'; g.fillRect(i * 74 * u, 0, 37 * u, H); }
  // a tall moonlit window behind the courier
  const ww = 150 * z, wx = L - ww * 0.62, wy = Math.max(18 * z, H * 0.05), wh = fy - wy - 40 * z;
  const arch = (d) => { g.beginPath(); g.moveTo(wx - d, wy + wh + d); g.lineTo(wx - d, wy + ww / 2); g.arc(wx + ww / 2, wy + ww / 2, ww / 2 + d, Math.PI, 0); g.lineTo(wx + ww + d, wy + wh + d); g.closePath(); };
  arch(9 * z); g.fillStyle = INK; g.fill(); arch(6 * z); g.fillStyle = '#6b4636'; g.fill(); arch(0); g.fillStyle = '#4b7fc4'; g.fill();
  g.save(); g.clip(); pool(g, wx + ww * 0.3, wy + ww * 0.42, ww, '255,244,216', 0.5); fillEll(g, wx + ww * 0.3, wy + ww * 0.42, 19 * z, 19 * z, PAPER); fillEll(g, wx + ww * 0.34, wy + ww * 0.45, 4 * z, 4 * z, '#e8d7ac');
  for (const [x, y] of [[0.7, 0.28], [0.84, 0.5], [0.6, 0.16], [0.12, 0.8]]) fillEll(g, wx + ww * x, wy + ww * y, 1.7 * z, 1.7 * z, PAPER);
  g.fillStyle = '#27497f'; for (let i = 0; i < 7; i++) { const bw = ww / 6, h = wh * (0.18 + ((i * 7) % 5) * 0.035); g.fillRect(wx + i * bw - 6, wy + wh - h, bw + 1, h); g.fillStyle = '#ffd98a'; g.fillRect(wx + i * bw + 3, wy + wh - h + 7 * z, 3.4 * z, 4.6 * z); g.fillStyle = '#27497f'; } g.restore();
  for (const [x0, y0, x1, y1] of [[wx + ww / 2, wy, wx + ww / 2, wy + wh], [wx, wy + wh * 0.5, wx + ww, wy + wh * 0.5]]) stroke(g, [[x0, y0], [x1, y1]], '#6b4636', 5 * z);
  // the floor
  g.fillStyle = INK; g.fillRect(0, fy - 3, W, 6); g.fillStyle = '#8a5638'; g.fillRect(0, fy, W, H); g.fillStyle = '#a56c43'; g.fillRect(0, fy + 1, W, 3 * z); g.fillStyle = 'rgba(0,0,0,0.18)'; for (let i = 0; i < 14; i++) g.fillRect(i * W / 13 - (i % 2) * 9, fy + 3, 2.4, H);
  // the bookcase on the right, split open in the middle
  const rw = Math.min(Z.w * 1.02, 262 * z), rx = W - rw + 14 * z, ry = Math.max(8, H * 0.03);
  rack(g, rx, ry, rw, fy - ry, Z.tall ? 6 : 4, 3, '#6b4636');
  pool(g, R, H * 0.5, 170 * z, '255,190,90', 0.55);
  const by = fy - 158 * z, n = 15, star = (r, s) => Array.from({ length: n * 2 }, (_, i) => { const a = i / (n * 2) * TAU, q = i % 2 ? r * 0.74 : r * (0.94 + 0.1 * Math.sin(i * s)); return [R + 6 * z + Math.cos(a) * q * 1.04, by + Math.sin(a) * q]; });
  tPoly(g, star(116 * z, 3), '#8a5a3a', undefined, 6 * z); g.fillStyle = '#ffd98a'; g.beginPath(); star(101 * z, 3).forEach(([x, y]) => g.lineTo(x, y)); g.fill(); g.fillStyle = '#ffb347'; g.beginPath(); star(82 * z, 5).forEach(([x, y]) => g.lineTo(x, y)); g.fill();
  hush(g, W, H, '16,26,62', 0.5);
}
/** A's pictures from back to front: [key, w, h, x, y, scale, draw, bob?]. The two with a bob = [ax, fx, ay, fy] move (the book in flight, a jumping bunny); the rest is painted once. */
function partsA(W, H, Z, low = false) {   // low = the logo stands lower (a new player's short menu): the book flies over it
  const { z, L, R } = Z, fy = H - 46 * z;
  return [
    ['golem', 170, 150, R + 8 * z, fy - 152 * z, 1.12, (g) => heroGolem(g)],
    ['worm', 120, 90, R + 76 * z, fy - 246 * z, 1, (g) => { g.translate(-26, 8); heroWorm(g, [[17, 8], [32, 3], [44, -9], [48, -24]], [-0.8, 0.5]); }],
    ['notice', 80, 80, R - 92 * z, fy - 118 * z, 1.12, (g) => { g.rotate(-0.22); heroNotice(g); }],
    ['bunny2', 70, 90, R - 36 * z, fy - 30 * z, 1.2, (g) => { g.translate(0, 16); heroBunny(g, [-0.8, -0.5], 0.5); }],
    ['bits', 270, 90, R + 4 * z, fy - 18 * z, 1, (g) => { at(g, 34, 10, 0.12, 1, () => book(g, 46, 14, BLUE)); at(g, 40, -4, -0.1, 1, () => book(g, 40, 13, '#e0a93a')); at(g, 88, 6, -0.5, 1, () => book(g, 42, 15, '#8f7bff')); at(g, -84, 14, 0.3, 1, () => page(g, 1.1)); at(g, 116, -18, -0.4, 1, () => page(g, 1)); }],
    ['hero', 220, 220, L - 26 * z, fy - 94 * z, 1.2, (g) => { g.translate(0, 100); fillEll(g, -10, 0.8, 68, 6.7, 'rgba(10,8,24,0.4)'); heroCourier(g); }],
    ['bunny1', 70, 90, R - 84 * z, fy - 214 * z, 1.12, (g) => { g.translate(0, 16); g.rotate(-0.25); heroBunny(g); }, [0, 1, 5, 3]],
    ['book', 130, 70, L + (low ? 84 : 92) * z, fy - (low ? 256 : 196) * z, 1.05, (g) => { for (const [y, l] of [[-12, 34], [2, 48], [15, 30]]) { stroke(g, [[-22, y + 6], [-22 - l, y + 10]], '#bfe9ff', 3.4); } g.translate(20, -4); g.rotate(-0.25); flyer(g, BLUE, 0.7); }, [3, 5, 4, 4]],
  ];
}
const spotA = (z, [, w, h, x, y, s, , bob], t = 0) => ({ x: x - w * z * s / 2 + (bob ? Math.sin(t * bob[1]) * bob[0] * z : 0), y: y - h * z * s / 2 + (bob ? Math.sin(t * bob[3]) * bob[2] * z : 0) });
function stepsA(W, H, d) {   // painted straight onto the screen's canvas: nothing is kept but what moves
  const Z = zones(W, H), { z } = Z, still = partsA(W, H, Z).filter((p) => !p[7]);
  return [(ctx) => backA(ctx, W, H, Z), ...still.map((p) => (ctx) => { const o = spotA(z, p); ctx.save(); ctx.translate(o.x, o.y); ctx.scale(z * p[5], z * p[5]); ctx.translate(p[1] / 2, p[2] / 2); p[6](ctx); ctx.restore(); })];
}
function moversA(W, H, d, low) {
  const Z = zones(W, H), { z } = Z;
  return partsA(W, H, Z, low).filter((p) => p[7]).map((p) => {
    const [key, w, h, , , s, draw, bob] = p, k = z * s, o = spotA(z, p), c = pic(`A|${key}`, w * k, h * k, 0, d, (g) => { g.scale(k, k); g.translate(w / 2, h / 2); draw(g); }), px = bob[0] * z + 1, py = bob[2] * z + 1;
    return { x: o.x - px, y: o.y - py, w: w * k + px * 2, h: h * k + py * 2, draw(ctx, t) { const q = spotA(z, p, t); blit(ctx, c, q.x, q.y); } };
  });
}

// ================================================================ B: they live in the books. Three books a side, a boss looking out of each
const HOME = { nightshift: [-1, -46, 1, 46], sunken: [-1, -58, 0, 70], horror: [-1, 56, 0, 80], conservatory: [1, 40, 1, 46], western: [1, -58, 0, 80], clockwork: [1, 60, 0, 66] };   // side, x from its middle, upper plank?, height
const IN_B = Object.keys(HOME), planks = (Z, H) => [H - 40 * Z.z, H - 232 * Z.z];
const boxB = (Z, H, id) => { const [side, dx, up, h] = HOME[id], w = (up ? 92 : 88) * Z.z; return { x: (side < 0 ? Z.L : Z.R) + dx * Z.z - w / 2, y: planks(Z, H)[up] - h * Z.z, w, h: h * Z.z }; };
function backB(g, W, H, Z) {
  const { u, z, L, R } = Z;
  g.fillStyle = '#35211a'; g.fillRect(0, 0, W, H); const pw = 96 * u; for (let i = 0; i * pw < W; i++) { g.fillStyle = i % 2 ? '#3e281f' : '#38231b'; g.fillRect(i * pw, 0, pw - 3 * u, H); }
  for (const x of [L, R]) pool(g, x, H - 200 * z, 250 * z, '255,197,107', 0.6);
  if (Z.tall) for (const x of [L, R]) rack(g, x - 128 * z, 70 * z, 256 * z, H - 480 * z, Math.max(2, Math.round((H / z - 480) / 62)), x > L ? 4 : 1, '#5a3a26');
}
/** The book a boss lives in: a short fat spine, emblem only (the full spines with their names are on the bookshelf itself). */
function homeB(g, id, w, h, z) {
  const c = bookOf(id).color; g.beginPath(); g.roundRect(0, 0, w, h, [11 * z, 11 * z, 4 * z, 4 * z]); g.fillStyle = c; g.fill(); g.save(); g.clip();
  g.fillStyle = dark(c, 0.16); g.fillRect(w * 0.68, 0, w, h); g.fillStyle = dark(c, 0.32); g.fillRect(w * 0.82, 0, w, h); g.fillStyle = light(c, 0.45); g.beginPath(); g.roundRect(6 * z, 6 * z, 5 * z, h - 12 * z, 3 * z); g.fill();
  for (const y of [11 * z, h - 17 * z]) { g.fillStyle = INK; g.fillRect(0, y - 1.6 * z, w, 8 * z); g.fillStyle = GOLD; g.fillRect(0, y, w * 0.72, 4.8 * z); g.fillStyle = dark(GOLD, 0.35); g.fillRect(w * 0.72, y, w, 4.8 * z); }
  g.restore(); g.beginPath(); g.roundRect(0, 0, w, h, [11 * z, 11 * z, 4 * z, 4 * z]); g.strokeStyle = INK; g.lineWidth = 4 * z; g.stroke(); drawEmblem(g, id, w / 2, h / 2 + 1 * z, Math.min(w * 0.72, h * 0.52));
}
/** What else stands on the upper planks: a leaning pile and a lamp. */
function extrasB(g, L, R, y, z) {
  at(g, L + 58 * z, y, 0, z, () => { at(g, 0, -8, 0, 1, () => book(g, 66, 15, '#c9524f')); at(g, 5, -23, 0.02, 1, () => book(g, 56, 14, '#e0a93a')); at(g, -3, -37, -0.03, 1, () => book(g, 60, 13, BLUE)); });
  at(g, R - 70 * z, y, 0, z, () => { tEll(g, 0, -4, 20, 5, '#b98a16'); stroke(g, [[0, -8], [0, -40]], INK, 8); stroke(g, [[0, -8], [0, -40]], GOLD, 4); fillEll(g, 0, -38, 11, 7, PAPER); toon(g, (p) => { p.moveTo(-30, -40); p.quadraticCurveTo(-24, -66, 0, -66); p.quadraticCurveTo(24, -66, 30, -40); p.closePath(); }, '#3fae7a', { cx: 0, cy: -52, rx: 30, ry: 14 }); });
}
function frontB(g, W, H, Z) {
  const { z, L, R } = Z, [py, uy] = planks(Z, H);
  const board = (x, y, w) => { g.fillStyle = INK; g.fillRect(x - 3, y - 2, w + 6, 20 * z); g.fillStyle = '#a56c43'; g.fillRect(x, y + 1, w, 11 * z); g.fillStyle = '#6d4329'; g.fillRect(x, y + 11 * z, w, 5 * z); g.fillStyle = '#d39a68'; g.fillRect(x, y + 1, w, 2.4 * z); };
  for (const x of [L, R]) { for (const s of [-1, 1]) tPoly(g, [[x + s * 92 * z, uy + 12 * z], [x + s * 66 * z, uy + 12 * z], [x + s * 92 * z, uy + 36 * z]], '#8a5a3a', undefined, 4 * z); board(x - 122 * z, uy, 244 * z); }
  extrasB(g, L, R, uy, z);
  for (const id of IN_B) { const b = boxB(Z, H, id); g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.roundRect(b.x + 6 * z, b.y + 10 * z, b.w, b.h - 10 * z, 8 * z); g.fill(); g.save(); g.translate(b.x, b.y); homeB(g, id, b.w, b.h, z); g.restore(); }
  board(0, py, W); g.fillStyle = 'rgba(12,6,6,0.5)'; g.fillRect(0, py + 18 * z, W, H);
  hush(g, W, H, '26,14,12', 0.45);
}
const still = (Z, x, y) => ({ time: 1, motion: false, look: { x, y }, player: { x, y } });
/** Each boss as one picture that ends at the top of its book. s = its size there. */
const PEEK = {
  nightshift: (g, e) => at(g, 0, 0, 0, 1.4, () => drawNightEditor(g, { pose: 'awake', phase: 1, t: 1, k: 1, look: 0.6 }, e)),
  sunken: (g, e) => drawInkmaw(g, { x: -32, y: 12, r: 33, state: 'up', t: 1, facing: 0.3, phase: 1, level: 0, coils: [{ x: -900, y: 0, s: 0.1 }] }, e),
  horror: (g, e) => drawMort(g, { x: -4, y: 8, r: 46, state: 'idle', t: 1, phase: 1 }, e),
  western: (g, e) => drawFastestPen(g, { x: 6, y: 14, r: 46, state: 'idle', t: 1, phase: 1 }, e),
  conservatory: (g, e) => drawPerennial(g, { x: 0, y: -14, r: 40, state: 'idle', t: 1, phase: 1 }, e),
  clockwork: (g, e) => drawGrandfather(g, { x: 0, y: -28, r: 29, state: 'idle', t: 1, phase: 1 }, e),
};
function drawB(ctx, W, H, env) {
  const Z = zones(W, H), { z } = Z, d = env.dpr, t = env.motion === false ? 0 : env.t || 0;
  blit(ctx, pic('B|back', W, H, 0, d, (g) => { backB(g, W, H, Z); }), 0, 0);
  IN_B.forEach((id, i) => {
    const b = boxB(Z, H, id), pw = 200 * z, ph = 210 * z, x = b.x + b.w / 2, up = env.motion === false ? 0 : (Math.sin(t * 1.3 + i * 1.9) - 1) * 4 * z;
    const c = pic(`B|${id}`, pw, ph, 0, d, (g) => { g.scale(z, z); g.translate(100, 170); PEEK[id](g, still(Z, HOME[id][0] * -400, 60)); });
    blit(ctx, c, x - pw / 2, b.y - ph + 40 * z - up);
  });
  blit(ctx, pic('B|front', W, H, 0, d, (g) => frontB(g, W, H, Z)), 0, 0);
}

// ================================================================ C: what's under the stacks. Old Inkmaw round the whole screen, one small boat with a lantern
function backC(g, W, H, Z) {
  const { u, z, R, L } = Z, wl = H * (Z.tall ? 0.81 : 0.7);
  sky(g, W, H, '#0a1830', '#17506a');
  for (let i = 0, n = Math.ceil(W / (118 * z)); i <= n; i++) { const x = i * 118 * z - 30 * z, h = H * (0.78 - ((i * 7) % 4) * 0.05); g.globalAlpha = 0.5; rack(g, x, H - h - 60 * z, 96 * z, h, Math.round(h / (52 * z)), i * 3, '#1d4256'); g.globalAlpha = 1; }
  const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, 'rgba(8,18,40,0.5)'); q.addColorStop(1, 'rgba(14,66,88,0.6)'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  pool(g, R, H * 0.42, 260 * z, '120,230,220', 0.42);
  g.fillStyle = '#12647a'; g.fillRect(0, wl, W, H); g.fillStyle = '#0e4c62'; g.fillRect(0, wl + (H - wl) * 0.45, W, H);
  g.fillStyle = '#5fd0cc'; g.fillRect(0, wl, W, 2.4 * z);
  for (let i = 0; i < 26; i++) { g.globalAlpha = 0.25 + (i % 3) * 0.12; g.fillStyle = '#8fe6e0'; g.beginPath(); g.roundRect((i * 157) % W, wl + 12 * z + ((i * 53) % Math.max(1, H - wl - 16 * z)), (18 + (i * 7) % 26) * z, 2.6 * z, 1.3 * z); g.fill(); } g.globalAlpha = 1;
}
function beastC(g, W, H, Z) {
  const { z, L, R, mid } = Z, wl = H * (Z.tall ? 0.81 : 0.7);
  drawInkmaw(g, { x: R + 38 * z, y: wl - 34 * 1.5 * z, r: 46 * 1.5 * z, state: 'up', t: 1, facing: Math.PI, phase: 2, level: 2,
    coils: [{ x: L - 20 * z, y: wl - 12 * z, s: 0.92 }, { x: mid - 70 * z, y: wl - 18 * z, s: 1.15 }, { x: mid + 118 * z, y: wl - 6 * z, s: 0.8 }], tail: { x: L - 96 * z, y: wl + 10 * z } }, { time: 1, motion: false, look: { x: L, y: H * 0.9 }, player: { x: L, y: H * 0.9 } });
  hush(g, W, H, '8,26,48', 0.62);
  const q = g.createLinearGradient(0, H - 90 * z, 0, H); q.addColorStop(0, 'rgba(6,24,44,0)'); q.addColorStop(1, 'rgba(6,24,44,0.55)'); g.fillStyle = q; g.fillRect(0, H - 90 * z, W, 90 * z);
}
/** The courier in a paper boat, lantern held up. Water line at the origin, about 110 units tall. */
function boatman(g) {
  tBox(g, -9, -56, 18, 34, 7, TEAL); limb(g, [[4, -48], [22, -56]], TEAL, 8);
  stroke(g, [[24, -60], [24, -52]], INK, 4); tBox(g, 16, -53, 16, 20, 4, '#ffcf4a'); stroke(g, [[16, -43], [32, -43]], INK, 2); tEll(g, 24, -60, 5, 5, SKIN);
  at(g, 0, -72, 0, 0.92, () => { tEll(g, 0, -4, 20, 20, SKIN); eyes(g, -4, 8, 6, 0.7, -0.6); tEll(g, 4, 8, 3.4, 4, '#8a2030', undefined, 0, 2.4); toon(g, (q) => { q.moveTo(-21, -11); q.quadraticCurveTo(-20, -36, 0, -36); q.quadraticCurveTo(20, -36, 21, -11); q.closePath(); }, CAP, { cx: 0, cy: -22, rx: 21, ry: 13 }); tEll(g, 4, -12, 23, 4.6, BRIM); fillEll(g, 2, -25, 3.6, 3.6, GOLD); });
  tPoly(g, [[-46, -28], [-14, -22], [14, -22], [46, -28], [28, 8], [-28, 8]], PAPER); for (const y of [-12, -4]) stroke(g, [[-26, y], [26 - (y + 12), y]], '#bfa77a', 2.2);
}
function drawC(ctx, W, H, env) {
  const Z = zones(W, H), { z, L } = Z, d = env.dpr, t = env.motion === false ? 0 : env.t || 0, wl = H * (Z.tall ? 0.81 : 0.7);
  blit(ctx, pic('C|all', W, H, 0, d, (g) => { backC(g, W, H, Z); beastC(g, W, H, Z); }), 0, 0);
  const x = L + 34 * z, y = H - 46 * z + Math.sin(t * 1.4) * 2.5 * z, f = 1 + Math.sin(t * 7) * 0.02 + Math.sin(t * 11.3) * 0.015;
  const G = pic('C|glow', 260 * z, 260 * z, 0, 1, (g) => pool(g, 130 * z, 130 * z, 130 * z, '255,205,110', 0.8)); ctx.drawImage(G, x + 24 * z - 130 * z * f, y - 44 * z - 130 * z * f, 260 * z * f, 260 * z * f);
  blit(ctx, pic('C|boat', 130 * z, 140 * z, 0, d, (g) => { g.scale(z, z); g.translate(65, 122); boatman(g); }), x - 65 * z, y - 122 * z);
  blit(ctx, pic('C|foam', 150 * z, 34 * z, 0, d, (g) => { g.scale(z, z); g.beginPath(); g.moveTo(12, 14); for (let i = 0; i <= 12; i++) g.quadraticCurveTo(12 + i * 10 - 5, i % 2 ? 9 : 15, 12 + i * 10, 13); g.lineTo(140, 24); g.quadraticCurveTo(75, 34, 8, 24); g.closePath(); g.fillStyle = '#0e4c62'; g.fill(); g.strokeStyle = '#d7fbf4'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i <= 12; i++) g[i ? 'quadraticCurveTo' : 'moveTo'](...(i ? [12 + i * 10 - 5, i % 2 ? 7 : 16] : []), 12 + i * 10, 12); g.stroke(); }), x - 75 * z, H - 53 * z);
}

/** The still picture as a list of small paint jobs, fn(ctx), to run in order (one a frame keeps the buttons quick). */
export const titleSteps = (W, H, dpr = 2, which = TITLE) => (which === 'A' ? stepsA(W, H, dpr) : [(ctx) => { (which === 'B' ? drawB : drawC)(ctx, W, H, { dpr, motion: false, t: 0 }); freeTitle(); }]);
/** What moves on it, at most two: { x, y, w, h: the box it stays in, draw(ctx, t) }. Paint them last; t = 0 is their place in the still picture. */
export const titleMovers = (W, H, dpr = 2, low = false, which = TITLE) => (which === 'A' ? moversA(W, H, dpr, low) : []);

/** The buttons in the bookshelf's look. Only colours, corners and the typeface: the boxes keep their size and place. */
export const TITLE_SKIN = `
#title.art{background:none;backdrop-filter:none}
#title.art .logo{color:transparent;text-shadow:none;animation:none}#title.art .logo span{color:transparent}
#title.art,#title.art button{font-family:${FONT}}
#title.art .tag{color:#fff4d8;font-weight:800;letter-spacing:.09em;text-shadow:0 0 3px #140a08,0 2px 0 #140a08,1px 1px 0 #140a08,-1px 1px 0 #140a08,1px -1px 0 #140a08,-1px -1px 0 #140a08}
#title.art button{background:linear-gradient(#80543f,#80543f 3px,#6b4636 3px,#6b4636 calc(100% - 4px),#432a20 calc(100% - 4px));border:2px solid #140a08;border-radius:.7em;color:#fff4d8;font-weight:700}
#title.art button .cap{color:#e9d3b4;opacity:1}
#title.art button:hover,#title.art button:focus-visible{border-color:#ffd54a;box-shadow:0 0 0 2px #ffd54a}
#title.art button.primary{background:linear-gradient(#8fe0d5,#8fe0d5 3px,#2bb3a3 3px,#2bb3a3 calc(100% - 4px),#1a776c calc(100% - 4px));color:#081f1c}#title.art button.primary .cap{color:#0a2f2a}
#title.art .touch-hint,#title.art .muted,#title.art .blurb{color:#fff4d8;opacity:.95;text-shadow:0 1px 2px #140a08,0 0 3px #140a08}
#title.art .blurb{max-width:25em}
`;
