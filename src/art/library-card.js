// The library card in the back of a book: one drawing used by the card screen, the open book, the letter in the Codex and the ending. Drawing only.
//
//   drawLibraryCard(ctx, x, y, w, opts) -> the card's height     top left at x, y; w wide in the units ctx is in. Straight: rotate ctx for a tilt.
//     opts = { book: id from books.js (its name on a band in its cover's colour; none = a plain band),
//              line: what he wrote on it (its heading then says "Borrowed by: nobody", and "you" once he has signed it; the ending's empty card leaves it open), k: 0..1 how much of it is written (default 1),
//              scribble: n rows of handwriting too small to read (a card shown tiny: no letters at all, name included),
//              sign: his name under the line (after the ending),
//              stamp: 0..1 the stamp comes down (0 = none, 1 = landed), split: 0..1 its letters slide apart, OVERDUE -> O. VERDUE }
//   cardHeight(w)      stampBox(x, y, w) -> { x, y, w, h } where the landed stamp lies (for a tap)
//
// Letters are never under `min` px if opts.min is given (CSS px, when ctx is scaled to them). Nothing is stored; a card is about 30 fills and strokes.
import { INK, GOLD } from '../toon.js';
import { BOOKS } from '../books.js';
import { ROUND } from '../roomtext.js';

const PAPER = '#fff4d8', EDGE = '#d9c592', RULE = '#d8c08c', BROWN = '#5b4335', PEN = '#1f3f7a', RED = '#c0182b', PLAIN = '#8d86a8';
export const NAME = 'O. Verdue';
const RATIO = 0.62, U = 300;   // everything below is laid out on a card 300 wide
const ROW = 23, ROW0 = 87, ROWS = 5;
export const cardHeight = (w) => w * RATIO;
export const stampBox = (x, y, w) => { const k = w / U; return { x: x + 32 * k, y: y + 84 * k, w: 236 * k, h: 66 * k }; };
const clamp01 = (v) => Math.max(0, Math.min(1, v || 0));
const font = (px, w, it = '') => `${it}${w} ${px}px ${ROUND}`;

/** Break a line so that no row is wider than max. */
function rows(g, text, max) {
  const out = [];
  for (const word of text.split(' ')) { const last = out[out.length - 1], t = last === undefined ? word : `${last} ${word}`; if (last === undefined || g.measureText(t).width > max) out.push(word); else out[out.length - 1] = t; }
  return out;
}
/** The same number of rows, as even as they go: no single word left alone. */
function balanced(g, text, max) { let list = rows(g, text, max); for (let m = max - 6; m > max / 2; m -= 6) { const t = rows(g, text, m); if (t.length > list.length) break; list = t; } return list; }
function lettering(g, t, x, size) { g.lineWidth = size * 0.17; g.strokeStyle = INK; g.strokeText(t, x, size * 0.09); g.strokeText(t, x, 0); g.fillStyle = GOLD; g.fillText(t, x, 0); }

/** The stamp: the title's own lettering in a red frame. Origin = its middle. s = split. */
function drawStamp(g, s) {
  const size = 43, gap = 21 * s;
  g.font = font(size, 900); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
  const O = g.measureText('O').width, V = g.measureText('VERDUE').width, fit = Math.min(1, 212 / (O + V + 21)), half = (O + V + gap) / 2;
  g.scale(fit, fit);
  g.strokeStyle = RED; g.lineWidth = 4.6; g.beginPath(); g.roundRect(-half - 14, -31, half * 2 + 28, 62, 11); g.stroke();
  g.strokeStyle = RED; g.lineWidth = 1.6; g.beginPath(); g.roundRect(-half - 8.5, -25.5, half * 2 + 17, 51, 7); g.stroke();
  g.save(); g.translate(0, size * 0.355);
  lettering(g, 'O', -half, size); lettering(g, 'VERDUE', half - V, size);
  if (s > 0) { g.globalAlpha *= Math.min(1, s * 2); const r = 4.1 * Math.min(1, s * 1.6), x = -half + O + 7.4; g.fillStyle = INK; g.beginPath(); g.arc(x, -3.4, r + 3.6, 0, 7); g.fill(); g.fillStyle = GOLD; g.beginPath(); g.arc(x, -3.9, r, 0, 7); g.fill(); }
  g.restore();
}

export function drawLibraryCard(ctx, x, y, w, opts = {}) {
  const g = ctx, k = w / U, H = U * RATIO, book = BOOKS.find((b) => b.id === opts.book), min = (opts.min || 0) / k;
  g.save(); g.translate(x, y); g.scale(k, k); g.lineJoin = g.lineCap = 'round'; g.textBaseline = 'alphabetic';
  // the card: ink edge, paper, a darker foot, as on the book's pages
  const shape = () => { g.beginPath(); g.roundRect(2, 2, U - 4, H - 4, 11); };
  shape(); g.fillStyle = PAPER; g.fill(); g.save(); g.clip();
  g.fillStyle = EDGE; g.fillRect(0, H - 8, U, 8);
  g.fillStyle = book?.spine || PLAIN; g.fillRect(0, 0, U, 41); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(0, 3, U, 5); g.fillStyle = INK; g.fillRect(0, 40, U, 3);
  // empty rows, and one column for the dates nobody wrote
  g.fillStyle = RULE; for (let i = 0; i < ROWS; i++) g.fillRect(16, ROW0 + i * ROW, U - 32, 1.6);
  g.fillStyle = 'rgba(192,24,43,0.45)'; g.fillRect(16, 64.5, U - 32, 1.8);
  g.restore(); shape(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
  // the hole it hung on
  g.fillStyle = INK; g.beginPath(); g.arc(U - 23, 21.5, 7, 0, 7); g.fill();
  if (book && !opts.scribble) {
    let px = 20; g.font = font(px, 900); const m = g.measureText(book.name).width; if (m > 236) { px *= 236 / m; g.font = font(px, 900); }
    g.textAlign = 'left'; g.lineWidth = px * 0.3; g.strokeStyle = INK; g.strokeText(book.name, 16, 22 + px * 0.36); g.fillStyle = PAPER; g.fillText(book.name, 16, 22 + px * 0.36);
  }
  for (let i = 0; i < (opts.scribble || 0); i++) { g.strokeStyle = PEN; g.lineWidth = 6.5; g.beginPath(); for (let q = 0; q <= (i ? 14 : 22); q++) g[q ? 'lineTo' : 'moveTo'](22 + q * 11, 92 + i * 40 + (q % 2 ? -8 : 5)); g.stroke(); }
  if (!opts.scribble) { g.font = font(Math.max(12.5, min), 800); g.textAlign = 'left'; g.fillStyle = BROWN; g.fillText(!opts.line ? 'Borrowed by' : opts.sign ? 'Borrowed by: you' : 'Borrowed by: nobody', 16, 59.5); }
  if (opts.line) {
    let px = Math.max(19, min), list; g.textAlign = 'left';
    do { g.font = font(px, 700, 'italic '); list = balanced(g, opts.line, U - 34); px -= 0.5; } while (list.length > (opts.sign ? 3 : 4) && px > min);
    let left = Math.round(opts.line.length * (opts.k === undefined ? 1 : clamp01(opts.k)));
    g.fillStyle = PEN; list.forEach((t, i) => { if (left > 0) g.fillText(t.slice(0, left), 18, ROW0 - 5 + i * ROW); left -= t.length + 1; });
  }
  if (opts.sign) { g.font = font(Math.max(20, min), 800, 'italic '); g.textAlign = 'right'; g.fillStyle = RED; g.fillText(NAME, U - 20, ROW0 - 5 + 4 * ROW); g.lineWidth = 2; g.strokeStyle = RED; const n = g.measureText(NAME).width; g.beginPath(); g.moveTo(U - 20 - n, ROW0 + 4 * ROW + 1); g.quadraticCurveTo(U - 20 - n * 0.4, ROW0 + 4 * ROW - 4, U - 18, ROW0 + 4 * ROW); g.stroke(); }
  const s = clamp01(opts.stamp);
  if (s > 0) {   // falls from above (0..0.7), lands, and settles
    const fall = Math.min(1, s / 0.7), z = s < 0.7 ? 1 + 0.8 * (1 - fall * fall) : 1 - 0.07 * Math.sin(Math.min(1, (s - 0.7) / 0.3) * Math.PI);
    g.translate(150, 118); g.rotate(-0.07); g.scale(z, z); drawStamp(g, clamp01(opts.split));
  }
  g.restore();
  return w * RATIO;
}
