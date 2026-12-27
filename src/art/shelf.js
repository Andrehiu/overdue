// The bookshelf (art for v2.0.0): the story menu, the open book, torn pages and the "Overdue 2.0" notice. Drawing and layout only, no game rules.
//
// CONTRACT. Sizes are CSS px; ctx must already be scaled to CSS px. W, H = the area to fill (a landscape phone or iPad). Nothing here scrolls.
//   Every screen is drawn on one canvas; its buttons are real, invisible <button>s laid on top by mountHits, so taps, keyboard and VoiceOver work.
//   env = { t: seconds, motion: false for reduced motion, dpr: canvas density, safe: { l, r, t, b } notch insets }. Redraw on change; animate only if motion.
//
//   layoutShelf(W, H, safe)  -> { u, back, fines, spines[7], plankY, go, ... } rects       drawShelf(ctx, W, H, model, env)        shelfHits(L, model)
//     model = { fines, books: [{ id, state: 'done' | 'open' | 'locked' | 'soon', done, total }] x7 in BOOKS order, cont: { chapter, name }, msg, sel }
//     msg replaces "Pick a book" (why a book is locked); sel = index of the pressed book (it lifts). Hit ids: 'back', 'go', 'b0'..'b6'.
//   layoutBook(W, H, safe, nLost)  -> rects       drawOpenBook(ctx, W, H, book, env)       bookHits(L, book)
//     book = { id, rule?, fines, chapters: [{ id, name, state: 'cleared' | 'new' | 'locked', best? }] x5, lost: [{ id, name, found }], sel: 'c2' | 'l0', hint? }
//     best = 'Room 4/7'; hint = two short lines shown instead of the lost-chapter heading and count.
//     env.open 0..1 = the opening (cover comes forward, then the spread opens); draw the shelf first while it is < 1; OPEN_S seconds. Hit ids: 'back', 'start', 'c0'.., 'l0'...
//   drawSpine(g, id, w, h, state, done, total)   drawCover(g, id, w, h)   drawPicture(g, id, w, h)   drawEmblem(g, id, x, y, size)     top-left at the origin (emblem: centre)
//     ids: books in BOOKS, pictures = wing ids of src/story.js. Books 3-7 have a spine only: registerArt(bookId, { cover(g, w, h), pictures: { id: fn(g) in 120 x 80 } }).
//   drawTornPage(ctx, x, y, env)      the floor pickup, about 32 x 38 world px (glow 64); a coin is 18
//   drawLostFound(ctx, W, H, o, env)  in play: a strip under the HUD, LOST_S seconds, o = { t, id, name, found, total }. Never covers the middle of the room.
//   drawLostCard(ctx, x, y, w, h, o, env)   the same news on the end screen, any size from 240 x 72; o.t runs the page into its slot once
//   layoutNotice(W, H, safe)   drawNotice(ctx, W, H, env, copy?)   noticeHits(L)   the one-time 2.0 notice. Hit id: 'shelf'. copy defaults to NOTICE.
//   mountHits(host, hits, onTap)      host is position: relative over the canvas; keeps focus across calls. SHELF_CSS: add it to the page once.
//   warmShelf(dpr)                    builds the shared sprites.   shelfStats() -> { sprites, bytes }.   freeShelf() drops the full-screen layers when leaving the menus.
//   The game supplies: progress and which book is open, the "seen" flag of the notice (a new additive key), sounds, starting the chapter.
//
// COST: each screen is painted once into a cached layer per state (key = everything that shows). A frame is then 1 drawImage plus 2 small sparkles per finished book (3 on the notice).
// The torn page is 2 drawImage + 2 sparkle fills. No image files, no filters, no shadowBlur, no network, no storage.

import { drawLibraryCard } from './library-card.js';
import { ENDING_OFFER } from '../letter.js';
import { BOOKS as LIST, isBuilt } from '../books.js';
import { WINGS } from '../story.js';
import { TAU, INK, GOLD, light, dark, tEll, tBox, tPoly, toon, fillEll, stroke, eyeWhite } from '../toon.js';
import { catAsleep } from './cat.js';

export const FONT = 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", Nunito, Inter, Arial, system-ui, sans-serif';
const CREAM = '#f3ead2', PAPER = '#fff4d8', PAPER2 = '#f0dfb6', BROWN = '#2a1a14', SOFT = '#5b4335', TEAL = '#2bb3a3', TEALINK = '#081f1c';
export const OPEN_S = 0.5, LOST_S = 2.6;

/** The books in shelf order, as drawn: names, rules and colours come from src/books.js. h = spine height share; lines = the short
 *  spine title (the full name is on the cover and the open book). */
const LOOK = { nightshift: [['The Night', 'Shift'], 0.93], sunken: [['The Sunken', 'Stacks'], 1], horror: [['The', 'Horror'], 0.89], western: [['The', 'Western'], 0.97],
  conservatory: [['The Overgrown', 'Conservatory'], 0.99], clockwork: [['The Clockwork', 'Archive'], 0.93], unwritten: [['The', 'Unwritten'], 0.94] };
export const BOOKS = LIST.map((b) => ({ id: b.id, name: b.name, rule: b.rule, color: b.spine, lines: LOOK[b.id][0], h: LOOK[b.id][1] }));
export const bookOf = (id) => BOOKS.find((b) => b.id === id) || BOOKS[0];
const AUTHOR = 'O. Verdue';
export const SPINE_STATES = ['done', 'open', 'locked', 'soon'];
export const ROW_STATES = ['cleared', 'new', 'locked'];
/** Chapters and lost chapters of the built books, as [picture id, name]: lists from src/books.js, wings from src/story.js. */
export const CHAPTERS = Object.fromEntries(LIST.filter((b) => isBuilt(b)).map((b) => {
  const rows = (wings) => wings.map((w) => [WINGS[w - 1].id, WINGS[w - 1].name]);
  return [b.id, { chapters: rows(b.main), lost: rows(b.lost) }];
}));
export const NOTICE = {
  title: 'Overdue 2.0', sub: 'The library has grown.', button: 'See the books',
  lines: [['Seven books', 'Story mode is now a shelf of books, five chapters each.'], ['Noise', 'Louder pays more, wakes more.'], ['Librarians', 'Find them, then play as them.'],
    ['Special rooms', 'Each book has its own challenge. Win it for a better perk.']],
};

// ================================================================ cache and small helpers
const cache = new Map();
let density = 2;
/** One cached picture of w x h px (plus pad all round), drawn once by draw(g) with the origin at its top-left. */
function pic(key, w, h, pad, draw, group = 'art') {
  const k = `${key}|${Math.round(w * 4)}|${Math.round(h * 4)}|${density}`;
  let c = cache.get(k);
  if (!c) {
    c = document.createElement('canvas'); c.width = Math.ceil((w + pad * 2) * density); c.height = Math.ceil((h + pad * 2) * density);
    c.w = w; c.h = h; c.pad = pad; c.group = group;
    const g = c.getContext('2d'); g.scale(density, density); g.translate(pad, pad); g.lineJoin = 'round'; g.lineCap = 'round'; draw(g);
    cache.set(k, c);
  }
  return c;
}
const blit = (ctx, c, x, y, s = 1) => ctx.drawImage(c, x - c.pad * s, y - c.pad * s, (c.w + c.pad * 2) * s, (c.h + c.pad * 2) * s);
/** Full-screen layers: only the newest two are kept (shelf + open book), so states never pile up in memory. */
function layer(key, W, H, draw) {
  const c = pic(key, W, H, 0, draw, 'layer');
  c.used = ++layerN;
  const all = [...cache].filter(([, v]) => v.group === 'layer').sort((a, b) => b[1].used - a[1].used);
  for (const [k] of all.slice(2)) cache.delete(k);
  return c;
}
let layerN = 0;
const setDensity = (env) => { density = Math.max(1, Math.min(3, env.dpr || 2)); };
export function shelfStats() { let bytes = 0; for (const c of cache.values()) bytes += c.width * c.height * 4; return { sprites: cache.size, bytes }; }
export function freeShelf() { for (const [k, c] of [...cache]) if (c.group === 'layer') cache.delete(k); }

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, k) => a + (b - a) * k;
const easeOut = (k) => 1 - (1 - k) ** 3;
const rrect = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const circ = (g, x, y, r, c) => fillEll(g, x, y, r, r, c);
/** Text that always fits: shrinks to `max` px wide. a: 'left' | 'center' | 'right'; ol = ink outline width. Returns the size used. */
/** The size at which `width(size)` fits `max`. Measured again after each step: the iPhone's rounded font gets relatively wider as it gets smaller, so one cut in proportion is too little. */
export function fitSize(width, size, max) {
  for (let i = 0; i < 8; i++) { const m = width(size); if (m <= max) break; size *= Math.min(0.995, max / m); }
  return size;
}
function txt(g, s, x, y, size, col, { a = 'left', w = 700, max = 0, ol = 0 } = {}) {
  g.font = `${w} ${size}px ${FONT}`;
  if (max) size = fitSize((q) => { g.font = `${w} ${q}px ${FONT}`; return g.measureText(s).width; }, size, max);
  g.textAlign = a; g.textBaseline = 'alphabetic';
  if (ol) { g.strokeStyle = INK; g.lineWidth = ol; g.lineJoin = 'round'; g.strokeText(s, x, y); }
  g.fillStyle = col; g.fillText(s, x, y);
  return size;
}
/** Break text into lines no wider than max at this size. */
function wrap(g, s, size, w, max, tight) {
  g.font = `${w} ${size}px ${FONT}`;
  const out = []; let cur = '';
  for (const word of s.split(' ')) { const n = cur ? `${cur} ${word}` : word; if (cur && g.measureText(n).width > max) { out.push(cur); cur = word; } else cur = n; }
  out.push(cur);
  if (out.length > 1 && !tight) for (let m = max * 0.95; m > max * 0.5; m -= max * 0.05) { const o = wrap(g, s, size, w, m, true); if (o.length > out.length) break; if (g.measureText(o[o.length - 1]).width > max * 0.36) return o; }   // no single word left on the last line
  return out;
}
/** Flat toon block for menus: ink outline, a shadow lip at the bottom, a highlight line at the top. */
function slab(g, x, y, w, h, r, c, lw = 3) {
  rrect(g, x, y, w, h, r); g.fillStyle = dark(c, 0.36); g.fill();
  g.save(); g.clip(); rrect(g, x, y, w, h - Math.max(3, h * 0.09), r); g.fillStyle = c; g.fill();
  g.fillStyle = light(c, 0.4); rrect(g, x + r * 0.7, y + lw * 0.5 + 2.2, w - r * 1.4, 2.6, 1.3); g.fill(); g.restore();
  rrect(g, x, y, w, h, r); g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
}
function button(g, r, label, c = TEAL, ink = TEALINK, size = 17) {
  slab(g, r.x, r.y, r.w, r.h, 12, c); txt(g, label, r.x + r.w / 2, r.y + r.h / 2 + size * 0.32, size, ink, { a: 'center', w: 800, max: r.w - 22 });
}
const tick = (g, x, y, r) => { circ(g, x, y, r + 1.6, INK); circ(g, x, y, r, GOLD); stroke(g, [[x - r * 0.45, y + r * 0.02], [x - r * 0.1, y + r * 0.4], [x + r * 0.5, y - r * 0.38]], INK, r * 0.28); };
function padlock(g, x, y, s) {
  for (const [c, w] of [[INK, 0.3], ['#d9d3c3', 0.15]]) { g.strokeStyle = c; g.lineWidth = s * w; g.beginPath(); g.moveTo(x - s * 0.28, y); g.lineTo(x - s * 0.28, y - s * 0.3); g.arc(x, y - s * 0.3, s * 0.28, Math.PI, 0); g.lineTo(x + s * 0.28, y); g.stroke(); }
  toon(g, (q) => q.roundRect(x - s * 0.46, y - s * 0.12, s * 0.92, s * 0.72, s * 0.14), '#e8b23a', { cx: x, cy: y + s * 0.24, rx: s * 0.46, ry: s * 0.36 }, undefined, s * 0.14);
  circ(g, x, y + s * 0.18, s * 0.11, INK); stroke(g, [[x, y + s * 0.2], [x, y + s * 0.38]], INK, s * 0.09);
}
function chain(g, x0, y0, x1, y1, s) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(d / (s * 0.8))), a = Math.atan2(y1 - y0, x1 - x0);
  for (let i = 0; i <= n; i++) {
    g.save(); g.translate(lerp(x0, x1, i / n), lerp(y0, y1, i / n)); g.rotate(a);
    for (const [c, w] of [[INK, 0.48], ['#cfc8b6', 0.22]]) { g.strokeStyle = c; g.lineWidth = s * w; if (i % 2) { g.beginPath(); g.moveTo(-s * 0.42, 0); g.lineTo(s * 0.42, 0); } else rrect(g, -s * 0.52, -s * 0.27, s * 1.04, s * 0.54, s * 0.27); g.stroke(); }
    g.restore();
  }
}
/** Outline of a page torn along its bottom edge. */
function tornPath(g, x, y, w, h) {
  const n = 6, d = h * 0.13;
  g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h - d);
  for (let i = 1; i < n; i++) g.lineTo(x + w - (w * i) / n, y + h - (i % 2 ? 0 : d * 1.25));
  g.lineTo(x, y + h - d * 0.6); g.closePath();
}

// ================================================================ emblems
const EMBLEMS = {   // drawn in a 40 px box centred on the origin
  nightshift(g) { toon(g, (q) => { q.arc(0, 0, 15, 0.75, 0.75 + Math.PI * 1.45); q.arc(6.5, -4, 11.5, 5.05, 1.35, true); q.closePath(); }, GOLD, { cx: -3, cy: 1, rx: 14, ry: 15 }, undefined, 4); tPoly(g, starPts(9, -5, 6.5, 2.8), '#fff4d8', undefined, 3); },
  sunken(g) { for (let i = 0; i < 2; i++) for (const [c, w] of [[INK, 9], ['#bff3ea', 4.6]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let x = -15; x <= 15; x += 1) { const y = 6 + i * 9 + Math.sin(x * 0.42 + i) * 3; if (x === -15) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); } tPoly(g, [[-12, -6], [12, -6], [7, 1], [-7, 1]], PAPER, undefined, 3.4); tPoly(g, [[-1, -7], [-1, -18], [9, -8]], GOLD, undefined, 3.2); },
  horror(g) { toon(g, (q) => { q.moveTo(-12, 14); q.lineTo(-12, -3); q.arc(0, -4, 12, Math.PI, 0); q.lineTo(12, 14); q.lineTo(7, 9); q.lineTo(3.5, 15); q.lineTo(-1, 9); q.lineTo(-6, 15); q.closePath(); }, '#e9e2ff', { cx: 0, cy: 0, rx: 12, ry: 16 }, undefined, 4); for (const s of [-1, 1]) fillEll(g, s * 4.8, -4, 3, 4, INK); fillEll(g, 0, 4.5, 2.4, 3.2, INK); },
  western(g) { const c = '#6fc06a'; for (const [x, y, w, h] of [[-15, -5, 7, 13], [8, -9, 7, 14]]) tBox(g, x, y, w, h, 3.5, c); tBox(g, -13, 3, 25, 6, 3, c); tBox(g, -5.5, -17, 11, 33, 5.5, c); for (const y of [-10, -2, 8]) stroke(g, [[0, y], [0, y + 3]], dark(c, 0.5), 1.8); },
  conservatory(g) { for (const [r, s] of [[-0.75, 0.85], [0.75, 0.85], [0, 1]]) { g.save(); g.translate(0, 13); g.rotate(r); g.scale(s, s); toon(g, (q) => { q.moveTo(0, 0); q.quadraticCurveTo(-13, -14, 0, -30); q.quadraticCurveTo(13, -14, 0, 0); }, '#a6e08a', { cx: 0, cy: -15, rx: 8, ry: 15 }, undefined, 4); stroke(g, [[0, -4], [0, -22]], '#3f7a35', 1.8); g.restore(); } },
  clockwork(g) { toon(g, (q) => { for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, r = i % 4 < 2 ? 16.5 : 12; for (const o of [-0.13, 0.13]) q.lineTo(Math.cos(a + o) * r, Math.sin(a + o) * r); } q.closePath(); }, '#ffe08a', { cx: 0, cy: 0, rx: 16, ry: 16 }, undefined, 4); circ(g, 0, 0, 7, INK); circ(g, 0, 0, 4.6, '#fff4d8'); stroke(g, [[0, 0], [0, -3.2]], INK, 1.8); stroke(g, [[0, 0], [2.6, 1]], INK, 1.8); },
  unwritten(g) { g.save(); g.rotate(0.6); toon(g, (q) => { q.moveTo(0, 12); q.quadraticCurveTo(-11, -4, 0, -19); q.quadraticCurveTo(11, -4, 0, 12); }, '#8f7bff', { cx: 0, cy: -4, rx: 7, ry: 15 }, undefined, 4); stroke(g, [[0, -12], [0, 17]], INK, 2.2); g.restore(); stroke(g, [[-14, 16], [-4, 16]], INK, 2.4); },
};
function starPts(x, y, R, r, n = 5) { return Array.from({ length: n * 2 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / n, d = i % 2 ? r : R; return [x + Math.cos(a) * d, y + Math.sin(a) * d]; }); }
export function drawEmblem(g, id, x, y, size) { g.save(); g.translate(x, y); g.scale(size / 40, size / 40); (EMBLEMS[id] || EMBLEMS.nightshift)(g); g.restore(); }

// ================================================================ spines
/** `next`: the book Continue would open wears a "Next" tag instead of the bookmark. `signed`: his name at the foot of the title, after the ending. */
export function drawSpine(g, id, w, h, state, done = 0, total = 5, next = false, signed = false) {
  const b = bookOf(id), u = w / 78, pale = id === 'unwritten';
  if (state === 'soon') {   // not built: an empty dashed slot with a pencil note, clearly not a book yet
    rrect(g, 0, 0, w, h, 7 * u); g.fillStyle = '#3a2821'; g.fill(); g.setLineDash([9 * u, 7 * u]); g.strokeStyle = '#a58a76'; g.lineWidth = 3 * u; g.stroke(); g.setLineDash([]);
    g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2); txt(g, 'Coming later', 0, 6 * u, 18 * u, '#d2bba8', { a: 'center', max: h - 30 }); g.restore();
    return;
  }
  if (state === 'done') for (let i = 0; i < 4; i++) { rrect(g, -13 * u + i * 3 * u, -13 * u + i * 3 * u, w + 26 * u - i * 6 * u, h + 13 * u - i * 3 * u, 16 * u); g.fillStyle = 'rgba(255,213,74,0.16)'; g.fill(); }
  const c = b.color;
  rrect(g, 0, 0, w, h, [11 * u, 11 * u, 4 * u, 4 * u]); g.fillStyle = c; g.fill();
  g.save(); g.clip();
  g.fillStyle = dark(c, 0.32); g.fillRect(w * 0.76, 0, w, h); g.fillStyle = dark(c, 0.16); g.fillRect(w * 0.64, 0, w * 0.12, h);   // the rounded spine turns away from the lamp
  g.fillStyle = light(c, 0.45); rrect(g, 7 * u, 6 * u, 6 * u, h - 12 * u, 3 * u); g.fill();
  const band = pale ? '#c8a24a' : GOLD;
  for (const y of [12, 60]) { g.fillStyle = INK; g.fillRect(0, y * u - 1.6 * u, w, 7.6 * u); g.fillStyle = band; g.fillRect(0, y * u, w * 0.72, 4.4 * u); g.fillStyle = dark(band, 0.35); g.fillRect(w * 0.72, y * u, w, 4.4 * u); }
  g.fillStyle = INK; g.fillRect(0, h - 51.6 * u, w, 7.6 * u); g.fillStyle = band; g.fillRect(0, h - 50 * u, w * 0.72, 4.4 * u); g.fillStyle = dark(band, 0.35); g.fillRect(w * 0.72, h - 50 * u, w, 4.4 * u);
  g.restore();
  drawEmblem(g, id, w / 2 - (state === 'open' ? 8 * u : 0), 38.5 * u, 36 * u);
  if (signed && state !== 'locked') txt(g, AUTHOR, w / 2, h - 57 * u, 14.5 * u, pale ? '#c0182b' : '#fff', { a: 'center', w: 800, max: w - 8 * u, ol: pale ? 0 : 3.4 * u });
  const y0 = 66 * u, y1 = h - (state === 'locked' ? 61 : signed ? 73 : 55) * u, len = y1 - y0 - 3 * u;
  g.save(); g.translate(w / 2, (y0 + y1) / 2); g.rotate(-Math.PI / 2);
  // all lines share one size: the largest that lets the longest one fit
  g.font = `800 100px ${FONT}`; const wide = Math.max(...b.lines.map((s) => g.measureText(s).width)), n = b.lines.length, fs = Math.min(24 * u, (len / wide) * 100, (w * 0.84) / (n * 1.1));
  b.lines.forEach((s, i) => txt(g, s, 0, (i - (n - 1) / 2) * fs * 1.1 + fs * 0.34, fs, pale ? BROWN : '#fff', { a: 'center', w: 800, ol: pale ? 0 : 4 * u }));
  g.restore();
  if (state === 'locked') {
    rrect(g, 0, 0, w, h, [11 * u, 11 * u, 4 * u, 4 * u]); g.fillStyle = 'rgba(16,8,10,0.3)'; g.fill();
  }
  rrect(g, 0, 0, w, h, [11 * u, 11 * u, 4 * u, 4 * u]); g.strokeStyle = INK; g.lineWidth = 3.6 * u; g.stroke();
  if (state === 'locked') {
    const s = 11.5 * u;
    chain(g, -3 * u, h - 60 * u, w + 3 * u, h - 9 * u, s); chain(g, w + 3 * u, h - 60 * u, -3 * u, h - 9 * u, s);   // low on the spine, so the title stays readable
    padlock(g, w / 2, h - 36 * u, 35 * u);
  } else if (state === 'done') tick(g, w / 2, h - 23 * u, 15 * u);
  else {
    slab(g, 6 * u, h - 39 * u, w - 12 * u, 29 * u, 8 * u, PAPER, 2.6 * u); txt(g, `${done} of ${total}`, w / 2, h - 19 * u, 17 * u, BROWN, { a: 'center', w: 800, max: w - 18 * u });
    if (!next) toon(g, (q) => { const x = w - 25 * u; q.moveTo(x, -14 * u); q.lineTo(x + 18 * u, -14 * u); q.lineTo(x + 18 * u, 27 * u); q.lineTo(x + 9 * u, 19 * u); q.lineTo(x, 27 * u); q.closePath(); }, '#ffe08a', { cx: w - 16 * u, cy: 6 * u, rx: 9 * u, ry: 20 * u }, undefined, 3.4 * u);   // the bookmark
  }
  if (next) { slab(g, 5 * u, -17 * u, w - 10 * u, 27 * u, 8 * u, GOLD, 3 * u); txt(g, 'Next', w / 2, 2.5 * u, 18 * u, BROWN, { a: 'center', w: 900, max: w - 18 * u }); }
}

// ================================================================ chapter pictures (120 x 80)
const sky = (g, a, b, y0 = 0, y1 = 80) => { const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, y0, 120, y1 - y0); };
const glow = (g, x, y, r, c = '255,205,110', a = 0.6) => { const q = g.createRadialGradient(x, y, 1, x, y, r); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
const flat = (g, pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
const bx = (g, x, y, w, h, r, c) => toon(g, (q) => q.roundRect(x, y, w, h, r), c, { cx: x + w / 2, cy: y + h / 2, rx: w / 2, ry: h / 2 }, undefined, 3);
const BK = ['#3f7fd6', '#e0a93a', '#2bb3a3', '#c9524f', '#8f7bff', '#e8dcc0'];
/** A bookcase front: outlined frame with rows of coloured books. */
function rack(g, x, y, w, h, rows, seed = 0, wood = '#7a4a2c') {
  g.fillStyle = INK; g.fillRect(x - 1.8, y - 1.8, w + 3.6, h + 3.6); g.fillStyle = wood; g.fillRect(x, y, w, h);
  const rh = h / rows;
  for (let r = 0; r < rows; r++) {
    g.fillStyle = dark(wood, 0.6); g.fillRect(x + 2.5, y + r * rh + 2.5, w - 5, rh - 4);
    let bxx = x + 3.5, i = seed + r * 5; while (bxx < x + w - 6) { const bw = 4 + ((i * 7) % 4), bh = (rh - 5.5) * (0.72 + ((i * 5) % 4) * 0.09); g.fillStyle = BK[i % BK.length]; g.fillRect(bxx, y + (r + 1) * rh - 1.5 - bh, Math.min(bw, x + w - 3.5 - bxx), bh); bxx += bw + 1; i++; }
  }
}
function wave(g, y, c, amp = 2, f = 0.16, ph = 0, y1 = 80) { g.fillStyle = c; g.beginPath(); g.moveTo(0, y1); for (let x = 0; x <= 120; x += 3) g.lineTo(x, y + Math.sin(x * f + ph) * amp); g.lineTo(120, y1); g.closePath(); g.fill(); }
const boat = (g, x, y, s, c = PAPER, sail = GOLD) => { g.save(); g.translate(x, y); g.scale(s, s); tPoly(g, [[-1, -2], [-1, -18], [12, -3]], sail, undefined, 3); tPoly(g, [[-15, 0], [15, 0], [9, 8], [-9, 8]], c, undefined, 3); g.restore(); };
const book = (g, x, y, w, h, c, r = 0) => { g.save(); g.translate(x, y); g.rotate(r); bx(g, -w / 2, -h / 2, w, h, 1.5, c); g.fillStyle = PAPER; g.fillRect(-w / 2 + 2, h / 2 - 3, w - 4, 2); g.restore(); };
const lamp = (g, x, y, c = '#3fae7a') => { glow(g, x, y + 6, 26); stroke(g, [[x, y], [x, y + 16]], INK, 4.4); stroke(g, [[x, y], [x, y + 16]], GOLD, 2); toon(g, (q) => { q.moveTo(x - 11, y + 3); q.quadraticCurveTo(x, y - 12, x + 11, y + 3); q.closePath(); }, c, { cx: x, cy: y - 2, rx: 11, ry: 6 }, undefined, 3); };

const PICTURES = {
  frontdesk(g) {
    sky(g, '#1c3560', '#3a5b8c'); glow(g, 26, 22, 46); rack(g, 74, 4, 40, 44, 3, 1);
    flat(g, [[0, 52], [120, 52], [120, 80], [0, 80]], '#8a5a3a'); g.fillStyle = INK; g.fillRect(0, 50, 120, 2.6); flat(g, [[0, 53], [120, 53], [120, 58], [0, 58]], '#b57a4c');
    lamp(g, 20, 32); bx(g, 42, 45, 40, 7, 3, '#7a4a2c');
    toon(g, (q) => { q.arc(62, 45, 17, Math.PI, 0); q.closePath(); }, GOLD, { cx: 62, cy: 37, rx: 17, ry: 9 }, undefined, 3.4); tEll(g, 62, 25, 4, 3.4, GOLD, undefined, 0, 3);
    for (const [a, b, c, d] of [[37, 24, 31, 19], [44, 15, 41, 8], [87, 24, 93, 19]]) stroke(g, [[a, b], [c, d]], PAPER, 2.6);
  },
  children(g) {
    sky(g, '#ffd98a', '#ffb86b'); for (let i = 0; i < 5; i++) tPoly(g, [[4 + i * 24, 3], [22 + i * 24, 3], [13 + i * 24, 16]], BK[i], undefined, 2.4);
    flat(g, [[0, 62], [120, 62], [120, 80], [0, 80]], '#5a9bd6'); g.fillStyle = INK; g.fillRect(0, 60.6, 120, 2);
    const c = '#b97b45';   // the teddy
    for (const s of [-1, 1]) { tEll(g, 60 + s * 14, 22, 7, 7, c, undefined, 0, 3); tEll(g, 60 + s * 19, 56, 6, 9, c, undefined, -s * 0.5, 3); tEll(g, 60 + s * 12, 71, 8, 6.5, c, undefined, 0, 3); }
    tEll(g, 60, 58, 17, 16, c, undefined, 0, 3); tEll(g, 60, 34, 19, 17, c, undefined, 0, 3); fillEll(g, 60, 41, 8, 6, '#f1d3a4'); fillEll(g, 60, 38, 3.2, 2.4, INK);
    for (const s of [-1, 1]) { eyeWhite(g, 60 + s * 8, 30, 4.4); fillEll(g, 60 + s * 7.4, 31, 2.2, 2.6, INK); }
    for (const [x, y, t, cc] of [[14, 56, 'A', '#e0523f'], [30, 60, 'B', '#2bb3a3'], [94, 57, 'C', '#8f7bff']]) { bx(g, x - 9, y - 1, 18, 18, 2, cc); txt(g, t, x, y + 13, 14, '#fff', { a: 'center', w: 900 }); }
  },
  reference(g) {
    sky(g, '#3a2350', '#6a4378'); glow(g, 86, 30, 44);
    flat(g, [[0, 66], [120, 66], [120, 80], [0, 80]], '#7a4a2c'); g.fillStyle = INK; g.fillRect(0, 64, 120, 2.6);
    ['A', 'B', 'C', 'D', 'E'].forEach((t, i) => { const h = 44 + (i % 2) * 6, x = 6 + i * 17; bx(g, x, 64 - h, 16, h, 2, ['#2f6fc0', '#c9524f'][i % 2]); g.fillStyle = GOLD; g.fillRect(x + 1.6, 64 - h + 8, 13, 2); g.fillRect(x + 1.6, 54, 13, 2); txt(g, t, x + 8, 46, 14, GOLD, { a: 'center', w: 900 }); });
    stroke(g, [[98, 52], [111, 70]], INK, 11); stroke(g, [[98, 52], [111, 70]], '#a86f38', 6);
    circ(g, 86, 36, 21, INK); circ(g, 86, 36, 18.5, GOLD); circ(g, 86, 36, 14.6, INK); circ(g, 86, 36, 13.4, '#d8f2ff');
    fillEll(g, 86, 37, 10, 8, '#fff'); circ(g, 87, 38, 6, '#2f6fc0'); circ(g, 88, 38.5, 3, INK); stroke(g, [[76, 30], [80, 26]], '#fff', 2.6);
  },
  studyhall(g) {
    sky(g, '#16264a', '#33517e'); bx(g, 44, 4, 32, 32, 2, '#6fa3d8'); circ(g, 64, 16, 6, '#fff4d8'); g.fillStyle = INK; g.fillRect(59, 4, 2, 32); g.fillRect(44, 19, 32, 2);
    flat(g, [[0, 50], [120, 50], [120, 80], [0, 80]], '#4a2f22');
    for (const [x, y, s] of [[22, 40, 0.8], [98, 40, 0.8], [60, 48, 1.3]]) { g.save(); g.translate(x, y); g.scale(s, s); bx(g, -23, 8, 46, 7, 2, '#a8683f'); bx(g, -19, 15, 6, 12, 1, '#7a4a2c'); bx(g, 13, 15, 6, 12, 1, '#7a4a2c'); lamp(g, -9, -9); flat(g, [[3, 7], [10, 3], [18, 7]], PAPER); g.strokeStyle = INK; g.lineWidth = 1.6; g.beginPath(); g.moveTo(2, 7); g.lineTo(10, 2.6); g.lineTo(19, 7); g.stroke(); g.restore(); }
  },
  restricted(g) {
    sky(g, '#2a0a18', '#5a1626'); glow(g, 60, 36, 50, '255,70,70', 0.4);
    for (const [x, y, r] of [[28, 30, 5], [84, 22, 4], [95, 52, 5]]) for (const s of [0, 1]) { fillEll(g, x + s * r * 2.6, y, r, r * 0.8, '#ffcf4a'); fillEll(g, x + s * r * 2.6, y, r * 0.3, r * 0.75, INK); }
    for (let i = 0; i < 8; i++) { const x = 6 + i * 15.4; stroke(g, [[x, 6], [x, 80]], INK, 7.4); stroke(g, [[x, 6], [x, 80]], '#8b8ea2', 4); stroke(g, [[x - 1, 8], [x - 1, 78]], '#c4c7d6', 1.2); }
    for (const y of [10, 72]) { stroke(g, [[0, y], [120, y]], INK, 8.4); stroke(g, [[0, y], [120, y]], '#8b8ea2', 5); }
glow(g, 60, 42, 34, '255,120,90', 0.75); g.save(); g.translate(60, 43); g.rotate(-0.1);   // a banned book squeezing out between the bars, awake (no padlock here: that means "locked" in the rows)
    bx(g, -24, -27, 48, 54, 4, '#a01f36'); g.fillStyle = GOLD; for (const [x, y] of [[-21, -24], [14, -24], [-21, 17], [14, 17]]) g.fillRect(x, y, 7, 7); for (const q of [-1, 1]) { eyeWhite(g, q * 10, -6, 7.4); circ(g, q * 9, -4.6, 3.4, INK); stroke(g, [[q * 18, -17], [q * 4, -11.5]], INK, 4); }
    flat(g, [[-15, 7], [15, 7], [11, 19], [-11, 19]], INK); for (let i = 0; i < 4; i++) flat(g, [[-13 + i * 7, 7.5], [-7.5 + i * 7, 7.5], [-10.2 + i * 7, 13]], '#fff4d8'); g.restore();
  },
  periodicals(g) {
    sky(g, '#34502c', '#6f8f4a'); for (const [x, y, r] of [[18, 18, -0.5], [100, 16, 0.4], [104, 50, -0.3]]) { g.save(); g.translate(x, y); g.rotate(r); bx(g, -9, -7, 18, 14, 1, PAPER); for (const q of [-3, 0, 3]) stroke(g, [[-6, q], [6, q]], '#8a7a66', 1.4); g.restore(); }
    for (let i = 0; i < 3; i++) bx(g, 22 - i * 2, 70 - i * 6, 74 + i * 3, 7, 2, i % 2 ? '#e2d3ae' : PAPER);
    g.save(); g.translate(58, 36); g.rotate(-0.07); bx(g, -31, -27, 62, 50, 2, PAPER); txt(g, 'NEWS', 0, -9, 19, INK, { a: 'center', w: 900 }); g.fillStyle = INK; g.fillRect(-26, -5, 52, 2.4); g.fillStyle = '#7a9ac0'; g.fillRect(-26, 1, 24, 17); for (let i = 0; i < 5; i++) { g.fillStyle = '#8a7a66'; g.fillRect(3, 1.5 + i * 3.8, i % 2 ? 18 : 23, 2); } g.restore();
  },
  stacks(g) {
    sky(g, '#1f1612', '#3c281c'); glow(g, 60, 34, 34);
    for (const s of [-1, 1]) for (let i = 2; i >= 0; i--) { const x = 60 + s * (18 + (2 - i) * 15), h = [66, 52, 40][i] + 14; rack(g, x - (s < 0 ? 15 : 0), 40 - h / 2, 15, h, 4, i * 3 + (s > 0 ? 2 : 0), ['#8a5634', '#74472b', '#5c3822'][i]); }
    flat(g, [[48, 60], [72, 60], [96, 80], [24, 80]], '#7a3b2e');
    for (const [x, y, r] of [[56, 72, 6], [60, 64, 7], [62, 54, 8]]) tEll(g, x, y, r, r, '#ff8fb1', undefined, 0, 3); for (const s of [-1, 1]) { eyeWhite(g, 62 + s * 4, 51, 3.4); circ(g, 62 + s * 4, 51.6, 1.7, INK); }   // a bookworm in the aisle
  },
  archive(g) {
    sky(g, '#1f2c44', '#3f5a80'); glow(g, 60, 10, 46);
    for (let i = 0; i < 4; i++) { const x = 5 + i * 28.5; bx(g, x, 10, 26, 66, 2, i % 2 ? '#5f7ea8' : '#7592b8'); for (let j = 0; j < 3; j++) { g.strokeStyle = INK; g.lineWidth = 1.8; g.strokeRect(x + 3, 14 + j * 20.5, 20, 17); g.fillStyle = GOLD; g.fillRect(x + 9, 21 + j * 20.5, 8, 3); } }
    bx(g, 58, 50, 36, 22, 2, '#8fabd0'); for (let i = 0; i < 4; i++) { g.save(); g.translate(64 + i * 8, 48); g.rotate((i - 1.5) * 0.1); bx(g, -5, -13, 11, 18, 1, i % 2 ? '#ffe2a0' : PAPER); g.restore(); } bx(g, 56, 52, 40, 20, 2, '#7592b8'); g.fillStyle = GOLD; g.fillRect(68, 60, 16, 4);
  },
  vault(g) {
    sky(g, '#2b1a44', '#54357c'); circ(g, 48, 41, 35, INK); circ(g, 48, 41, 32.5, '#9aa0b8'); circ(g, 48, 41, 32.5, 'rgba(0,0,0,0.12)'); circ(g, 46, 39, 28, '#b9bfd4'); circ(g, 48, 41, 21, INK); circ(g, 48, 41, 18.6, '#7f86a2');
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; circ(g, 48 + Math.cos(a) * 27, 41 + Math.sin(a) * 27, 2.4, INK); }
    for (let i = 0; i < 3; i++) { const a = i * TAU / 6 + 0.3; stroke(g, [[48 - Math.cos(a) * 14, 41 - Math.sin(a) * 14], [48 + Math.cos(a) * 14, 41 + Math.sin(a) * 14]], INK, 6); stroke(g, [[48 - Math.cos(a) * 14, 41 - Math.sin(a) * 14], [48 + Math.cos(a) * 14, 41 + Math.sin(a) * 14]], GOLD, 3); } tEll(g, 48, 41, 5, 5, GOLD, undefined, 0, 3);
    glow(g, 98, 40, 30, '160,230,255', 0.7); tPoly(g, [[84, 33], [91, 24], [106, 24], [113, 33], [98.5, 54]], '#8fe6ff', undefined, 3.4); stroke(g, [[84, 33], [113, 33]], INK, 1.8); stroke(g, [[93, 33], [98.5, 52], [104, 33], [98.5, 25], [93, 33]], INK, 1.6);
  },
  maproom(g) {
    sky(g, '#173d38', '#2f6b5c'); bx(g, 10, 7, 100, 60, 2, '#ecd6a0'); tBox(g, 5, 3, 110, 7, 3.5, '#8a5a3a'); tBox(g, 5, 65, 110, 7, 3.5, '#8a5a3a');
    flat(g, [[20, 22], [38, 16], [52, 24], [46, 38], [30, 42], [18, 34]], '#8cbf7a'); flat(g, [[68, 34], [86, 24], [102, 32], [98, 52], [78, 56], [66, 46]], '#8cbf7a');
    g.setLineDash([5, 4]); g.strokeStyle = SOFT; g.lineWidth = 3; g.beginPath(); g.moveTo(30, 30); g.quadraticCurveTo(52, 60, 84, 40); g.stroke(); g.setLineDash([]);
    stroke(g, [[79, 34], [91, 46]], '#c0182b', 5); stroke(g, [[91, 34], [79, 46]], '#c0182b', 5); tEll(g, 30, 27, 6, 6, '#3f7fd6', undefined, 0, 3); circ(g, 30, 27, 2.2, '#fff');
  },
  flooded(g) {
    sky(g, '#123a48', '#1d6470'); glow(g, 60, 8, 48); rack(g, 6, 6, 34, 70, 4, 2); rack(g, 80, 6, 34, 70, 4, 5); lamp(g, 60, 10, GOLD);
    g.globalAlpha = 0.78; wave(g, 45, '#2fa8a0', 2.4); g.globalAlpha = 0.6; wave(g, 58, '#157a80', 2.6, 0.13, 2); g.globalAlpha = 1;
    book(g, 46, 46, 20, 10, '#e0a93a', -0.2); book(g, 72, 52, 22, 11, '#c9524f', 0.18); g.strokeStyle = '#bff3ea'; g.lineWidth = 2; for (const [x, y] of [[46, 53], [72, 60]]) { g.beginPath(); g.ellipse(x, y, 15, 2.6, 0, 0.1, Math.PI - 0.1); g.stroke(); }
  },
  tidepools(g) {
    sky(g, '#ffcf8a', '#8fd6cf', 0, 40); wave(g, 28, '#2fa8a0', 1.6); wave(g, 50, '#1f8a8c', 2.2, 0.12, 1);
    for (const [x, y, rx, ry] of [[26, 44, 20, 9], [92, 38, 17, 7], [66, 66, 30, 11]]) { tEll(g, x, y, rx, ry, '#8d8a86', undefined, 0, 3); fillEll(g, x - 1, y - 2.4, rx * 0.72, ry * 0.5, '#5fc7c4'); }
    tPoly(g, starPts(66, 61, 12, 5.2), '#ff8a5c', undefined, 3); for (const s of [-1, 1]) circ(g, 66 + s * 2.4, 60, 1.2, INK);
    toon(g, (q) => { q.moveTo(18, 42); q.quadraticCurveTo(14, 28, 27, 27); q.quadraticCurveTo(40, 28, 36, 42); q.closePath(); }, '#ffd3ce', { cx: 27, cy: 35, rx: 11, ry: 8 }, undefined, 3); for (const x of [22, 27, 32]) stroke(g, [[27, 40], [x, 30]], '#c97f86', 1.6);
  },
  harbour(g) {
    sky(g, '#152148', '#3a4f86', 0, 52); circ(g, 98, 14, 7, '#fff4d8'); wave(g, 50, '#1d5f78', 1.6); boat(g, 82, 52, 1.05);
    g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 8); g.quadraticCurveTo(40, 22, 80, 4); g.stroke();
    for (const [x, y, c] of [[14, 16, '#ffb347'], [38, 18, '#ffd54a'], [62, 14, '#ffb347']]) { glow(g, x, y + 7, 19); bx(g, x - 6.5, y, 13, 14, 5, c); g.fillStyle = INK; g.fillRect(x - 3.5, y - 2, 7, 2.6); g.fillRect(x - 3.5, y + 13.4, 7, 2.6); g.fillStyle = 'rgba(255,205,110,0.5)'; g.fillRect(x - 4, 58, 8, 2); g.fillRect(x - 2.6, 63, 5.2, 2); }
    for (const x of [6, 28, 50]) bx(g, x, 60, 6, 22, 1, '#6d4329'); bx(g, -4, 56, 66, 8, 1, '#a8683f'); for (const x of [14, 32, 48]) stroke(g, [[x, 57], [x, 63]], dark('#a8683f', 0.5), 1.6);
  },
  floodgates(g) {
    sky(g, '#2f5b66', '#6fa6a0'); bx(g, -4, 12, 128, 50, 1, '#8d9aa0'); for (let i = 0; i < 3; i++) for (let j = 0; j < 7; j++) stroke(g, [[j * 20 + (i % 2) * 10 - 6, 18 + i * 5], [j * 20 + (i % 2) * 10 + 6, 18 + i * 5]], '#6d797f', 1.4);
    for (const x of [22, 60, 98]) { toon(g, (q) => { q.moveTo(x - 13, 64); q.lineTo(x - 13, 40); q.arc(x, 40, 13, Math.PI, 0); q.lineTo(x + 13, 64); q.closePath(); }, '#0f3a44', { cx: x, cy: 46, rx: 13, ry: 18 }, undefined, 3); flat(g, [[x - 10, 42], [x + 10, 42], [x + 16, 72], [x - 16, 72]], '#4fd0c6'); for (const o of [-5, 1, 6]) stroke(g, [[x + o, 45], [x + o * 1.4, 66]], '#d7fbf4', 2); }
    for (const x of [22, 60, 98]) { bx(g, x - 14, 26, 28, 13, 2, '#c98a45'); circ(g, x, 32.5, 4.4, INK); circ(g, x, 32.5, 2.4, GOLD); } wave(g, 68, '#2fa8a0', 2.6); wave(g, 74, '#bff3ea', 1.6, 0.3); wave(g, 76.5, '#1f8a8c', 1.6, 0.3);
  },
  wreck(g) {
    sky(g, '#1c6a86', '#0b2c44'); for (const [a, b] of [[18, 34], [58, 80], [96, 108]]) flat(g, [[a, 0], [b, 0], [b - 24, 80], [a - 30, 80]], 'rgba(190,240,240,0.13)');
    g.save(); g.translate(62, 50); g.rotate(-0.2); stroke(g, [[4, 0], [4, -44]], INK, 8); stroke(g, [[4, 0], [4, -44]], '#a8683f', 4.4); stroke(g, [[-14, -32], [22, -32]], INK, 6); stroke(g, [[-14, -32], [22, -32]], '#a8683f', 3); tPoly(g, [[-12, -31], [20, -31], [15, -10], [8, -15], [2, -8], [-8, -13]], '#d9cfb4', undefined, 3);
    tPoly(g, [[-46, -6], [44, -6], [32, 21], [-32, 21]], '#8a5634', undefined, 3.4); stroke(g, [[-40, 3], [39, 3]], dark('#8a5634', 0.5), 2); stroke(g, [[-35, 12], [35, 12]], dark('#8a5634', 0.5), 2); for (const x of [-22, 0, 22]) { circ(g, x, 4, 6, INK); circ(g, x, 4, 4, x ? '#0b2c44' : GOLD); } g.restore();
    flat(g, [[0, 70], [30, 66], [70, 72], [120, 65], [120, 80], [0, 80]], '#c9a86a'); for (const [x, y, r] of [[104, 30, 3], [100, 20, 2], [107, 12, 2.6]]) { g.strokeStyle = '#d7fbf4'; g.lineWidth = 1.8; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); }
  },
  cistern(g) {
    sky(g, '#0d2730', '#1d4a54'); for (const x of [30, 90]) { glow(g, x, 22, 26, '120,230,220', 0.3); toon(g, (q) => { q.moveTo(x - 20, 62); q.lineTo(x - 20, 30); q.arc(x, 30, 20, Math.PI, 0); q.lineTo(x + 20, 62); q.closePath(); }, '#0a1c24', { cx: x, cy: 36, rx: 20, ry: 26 }, undefined, 3); }
    for (const x of [2, 60, 118]) { bx(g, x - 7, 14, 14, 52, 1, '#6f8a8c'); bx(g, x - 10, 10, 20, 7, 1, '#8aa6a6'); } wave(g, 56, '#15707a', 1.8); wave(g, 66, '#0e4c58', 1.8, 0.12, 2);
    for (const s of [-1, 1]) { fillEll(g, 60 + s * 11, 68, 8, 5.4, INK); fillEll(g, 60 + s * 11, 68, 6.4, 4, '#ffcf4a'); fillEll(g, 60 + s * 11, 68, 1.8, 3.8, INK); }
  },
  drydock(g) {
    sky(g, '#4c6d80', '#a9bfb8'); stroke(g, [[96, 60], [96, 6], [66, 6]], INK, 8); stroke(g, [[96, 60], [96, 6], [66, 6]], '#c98a45', 4.4); stroke(g, [[70, 7], [70, 16]], INK, 2.4);
    flat(g, [[0, 64], [120, 64], [120, 80], [0, 80]], '#5b6d70'); g.fillStyle = INK; g.fillRect(0, 62, 120, 2.4); for (const x of [26, 46, 66]) bx(g, x - 3, 46, 6, 20, 1, '#7a4a2c');
    tPoly(g, [[6, 26], [86, 26], [72, 50], [20, 50]], '#2f6fc0', undefined, 3.4); stroke(g, [[11, 33], [82, 33]], PAPER, 3); for (const x of [30, 46, 62]) { circ(g, x, 41, 4, INK); circ(g, x, 41, 2.4, GOLD); }
    for (const [c, w] of [[INK, 8], ['#c4ccd4', 4]]) { stroke(g, [[104, 42], [104, 72]], c, w); stroke(g, [[97, 48], [111, 48]], c, w * 0.9); g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(104, 62, 11, 0.2, Math.PI - 0.2); g.stroke(); g.beginPath(); g.arc(104, 38, 3.4, 0, TAU); g.lineWidth = w * 0.7; g.stroke(); }
  },
  reservoir(g) {
    sky(g, '#0f1f3c', '#2c4f7c', 0, 40); circ(g, 84, 17, 11, '#fff4d8'); circ(g, 80, 14, 2, '#e2d3ae'); circ(g, 88, 20, 1.6, '#e2d3ae'); flat(g, [[0, 40], [20, 26], [44, 38], [62, 28], [92, 40], [120, 30], [120, 44], [0, 44]], '#132a44');
    flat(g, [[0, 40], [120, 40], [120, 80], [0, 80]], '#1b5474'); for (const [y, w] of [[46, 20], [52, 14], [58, 17], [64, 10]]) { rrect(g, 84 - w / 2, y, w, 3, 1.5); g.fillStyle = 'rgba(255,244,216,0.75)'; g.fill(); }
    g.strokeStyle = 'rgba(191,243,234,0.7)'; g.lineWidth = 2.2; for (const r of [1, 1.45]) { g.beginPath(); g.ellipse(40, 63, 22 * r, 7 * r, 0, 0, TAU); g.stroke(); } boat(g, 40, 57, 1.1);
  },
};
export const PICTURE_IDS = Object.keys(PICTURES);
const extra = {};   // art from other sessions, per book
export function registerArt(bookId, art) { extra[bookId] = { ...extra[bookId], ...art, pictures: { ...(extra[bookId] || {}).pictures, ...art.pictures } }; cache.clear(); }
const pictureFn = (id) => PICTURES[id] || Object.values(extra).map((e) => e.pictures?.[id]).find(Boolean);
/** A chapter picture, cropped to fill w x h (no frame). An id without art yet gets a plain page with a "?" so a menu never breaks. */
export function drawPicture(g, id, w, h) {
  const s = Math.max(w / 120, h / 80), fn = pictureFn(id);
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.translate((w - 120 * s) / 2, (h - 80 * s) / 2); g.scale(s, s); g.lineJoin = 'round'; g.lineCap = 'round';
  if (fn) fn(g); else { sky(g, '#d9c69a', '#b9a273'); txt(g, '?', 60, 56, 46, SOFT, { a: 'center', w: 900 }); }
  g.restore();
}
function framed(g, id, x, y, w, h, r = 6, lw = 2.6) {
  g.save(); rrect(g, x, y, w, h, r); g.clip(); g.translate(x, y); drawPicture(g, id, w, h); g.restore();
  rrect(g, x, y, w, h, r); g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
}

// ================================================================ covers (150 x 200)
const COVERS = {
  nightshift(g) {   // the owl editor asleep on a stack of books under the moon
    const q = g.createLinearGradient(0, 0, 0, 200); q.addColorStop(0, '#1b3f86'); q.addColorStop(1, '#3f86d8'); g.fillStyle = q; g.fillRect(0, 0, 150, 200);
    glow(g, 75, 108, 74, '255,226,150', 0.5); circ(g, 75, 106, 43, '#fff1c4'); circ(g, 60, 92, 6, '#efdca2'); circ(g, 96, 122, 5, '#efdca2');
    for (const [x, y, r] of [[18, 78, 4], [132, 86, 5], [26, 132, 3.4], [128, 140, 3]]) tPoly(g, starPts(x, y, r * 1.6, r * 0.7), GOLD, undefined, 1.6);
    for (const [y, w, c, o] of [[182, 104, '#c9524f', 0], [168, 90, '#e0a93a', 4], [154, 78, '#2bb3a3', -3]]) { bx(g, 75 - w / 2 + o, y, w, 14, 2.5, c); g.fillStyle = PAPER; g.fillRect(75 + w / 2 + o - 12, y + 3, 10, 8); }
    const f = '#7a3f66', L = undefined; for (const s of [-1, 1]) tPoly(g, [[75 + s * 8, 104], [75 + s * 25, 94], [75 + s * 25, 116]], f, L, 3);
    tEll(g, 75, 134, 28, 22, f, L, 0, 3.4); tEll(g, 75, 116, 27, 18, '#94507c', L, 0, 3.4); for (const s of [-1, 1]) { tEll(g, 75 + s * 11, 117, 12, 12, '#ffd2b8', L, 0, 2.4); g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.arc(75 + s * 11, 115, 6.5, 0.35, Math.PI - 0.35); g.stroke(); tEll(g, 75 + s * 25, 139, 8, 14, '#94507c', L, s * 0.3, 3); }
    tPoly(g, [[70, 120], [80, 120], [75, 129]], '#ff9a3d', L, 2.6);
    toon(g, (p) => { p.moveTo(56, 106); p.quadraticCurveTo(58, 80, 80, 82); p.quadraticCurveTo(102, 85, 105, 104); p.quadraticCurveTo(96, 94, 94, 106); p.closePath(); }, '#ff8fb1', { cx: 80, cy: 95, rx: 24, ry: 12 }, L, 3.2); bx(g, 53, 102, 44, 7, 3.5, '#ffe3ee'); tEll(g, 105, 107, 5, 5, '#ffe3ee', L, 0, 3);
    for (const [x, y, s] of [[116, 92, 11], [126, 76, 15]]) txt(g, 'Z', x, y, s, '#fff', { w: 900, ol: 4 });
  },
  sunken(g) {   // a lantern going down among drowned shelves, a paper boat far above
    const q = g.createLinearGradient(0, 90, 0, 200); q.addColorStop(0, '#35c0b0'); q.addColorStop(1, '#0a3b4c'); g.fillStyle = '#ffd79a'; g.fillRect(0, 0, 150, 104); g.fillStyle = q; g.beginPath(); g.moveTo(0, 200); for (let x = 0; x <= 150; x += 3) g.lineTo(x, 97 + Math.sin(x * 0.13) * 3); g.lineTo(150, 200); g.closePath(); g.fill();
    for (const [a, b] of [[20, 40], [70, 100], [122, 138]]) flat(g, [[a, 100], [b, 100], [b - 34, 200], [a - 44, 200]], 'rgba(230,255,246,0.14)');
    boat(g, 118, 95, 0.95);
    g.save(); g.translate(30, 146); g.rotate(-0.16); rack(g, -20, -40, 38, 100, 5, 1, '#3f6a5c'); g.restore(); g.save(); g.translate(128, 158); g.rotate(0.14); rack(g, -18, -34, 36, 90, 5, 4, '#3f6a5c'); g.restore();
    glow(g, 78, 134, 52, '255,226,130', 0.75); g.strokeStyle = INK; g.lineWidth = 2.4; g.beginPath(); g.moveTo(108, 103); g.quadraticCurveTo(92, 108, 79, 116); g.stroke();
    g.save(); g.translate(0, 8); g.beginPath(); g.arc(78, 112, 7, Math.PI, 0); g.lineWidth = 4; g.stroke(); bx(g, 67, 111, 22, 7, 2, '#c98a45'); bx(g, 65, 118, 26, 30, 5, '#ffe08a'); fillEll(g, 78, 135, 5, 8, '#ff9a3d'); fillEll(g, 78, 138, 2.6, 4.4, '#fff4d8'); for (const x of [71, 85]) stroke(g, [[x, 120], [x, 146]], INK, 1.8); bx(g, 64, 147, 28, 7, 2, '#c98a45'); g.restore();
    const e = (x) => 178 + Math.sin(x * 0.075) * 8; for (const [c, w] of [[INK, 17], ['#ff8a5c', 11.5]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let x = 22; x <= 112; x += 3) g[x === 22 ? 'moveTo' : 'lineTo'](x, e(x)); g.stroke(); } tEll(g, 116, e(114), 11, 9, '#ff8a5c', undefined, 0, 3.4); eyeWhite(g, 118, e(114) - 3, 4); circ(g, 116.5, e(114) - 3, 2, INK);
  },
};
export const COVER_IDS = Object.keys(COVERS);
/** His name on a plate at the foot of a cover, after the ending. */
export function signCover(g, w) { const u = w / 150; g.save(); g.scale(u, u); slab(g, 33, 172, 84, 20, 5, PAPER, 2.6); txt(g, AUTHOR, 75, 187, 14.5, '#c0182b', { a: 'center', w: 900 }); g.restore(); }
/** The front cover, 3:4 (width decides the scale). Books without a cover yet get a plain one in their colour with the emblem. */
export function drawCover(g, id, w, h = w * 4 / 3) {
  const b = bookOf(id), s = w / 150, fn = extra[id]?.cover;
  if (fn) { fn(g, w, h); return; }
  g.save(); g.scale(s, h / 200); rrect(g, 0, 0, 150, 200, [4, 10, 10, 4]); g.save(); g.clip();
  if (COVERS[id]) COVERS[id](g); else { g.fillStyle = b.color; g.fillRect(0, 0, 150, 200); drawEmblem(g, id, 75, 128, 74); }
  const y0 = 12, pale = !COVERS[id] && id === 'unwritten';
  b.name.replace(/^The /, '').split(' ').reduce((ls, word) => { const last = ls[ls.length - 1]; if (last && (last + word).length < 6) ls[ls.length - 1] = `${last} ${word}`; else ls.push(word); return ls; }, ['The']).forEach((t, i) => txt(g, t, 75, i ? y0 + 12 + i * 27 : y0 + 9, i ? 28 : 14, pale ? BROWN : i ? GOLD : '#fff', { a: 'center', w: 900, max: 126, ol: pale ? 0 : i ? 6 : 4 }));
  g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(0, 0, 9, 200); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(11, 0, 2, 200); g.restore();
  rrect(g, 0, 0, 150, 200, [4, 10, 10, 4]); g.strokeStyle = INK; g.lineWidth = 4.4; g.stroke(); g.restore();
}

// ================================================================ the shelf screen
const insets = (W, safe = {}) => ({ l: Math.max(safe.l || 0, 12), r: Math.max(safe.r || 0, 12), t: safe.t || 0, b: Math.max((safe.b || 0) * 0.6, 8) });
/** The header row shared by the shelf and the open book. */
function header(W, H, safe) {
  const s = insets(W, safe), u = Math.min(W / 844, H / 390), y = Math.max(s.t, Math.round(12 * u));
  return { s, u, back: { x: s.l + 6, y, w: Math.max(84, 92 * Math.min(u, 1.3)), h: 44 }, fines: { x: W - s.r - 8, y: y + 22 }, bottom: y + 44 };
}
/** Where Back is on every screen that has one (src/bookshelf.js puts the HTML menus' button there too). */
export const backBox = (W, H, safe) => header(W, H, safe).back;
export function layoutShelf(W, H, safe) {
  const L = header(W, H, safe), { s, u } = L, avail = W - s.l - s.r, tall = H / W > 0.6;
  const tipH = 38 * Math.min(Math.max(u, 1), 1.35), plankH = 20 * u, gapY = Math.max(7, 9 * u);
  L.tip = { w: 240 * Math.max(1, Math.min(u, 1.35)), h: tipH, y: H - s.b - tipH - (tall ? H * 0.045 : 0) }; L.tip.x = (W - L.tip.w) / 2;   // one line of text under the plank
  L.plankH = plankH; L.plankY = L.tip.y - gapY - plankH - (tall ? H * 0.02 : 0);
  const sw = Math.min((avail * 0.93) / 7.85, 78 * u * (tall ? 1.3 : 1)), gap = sw * 0.141, x0 = (s.l + W - s.r) / 2 - (sw * 7 + gap * 6) / 2;
  const sh = Math.min(L.plankY - L.bottom - 20 * u, sw * (tall ? 3.75 : 3.13));
  L.spines = BOOKS.map((b, i) => ({ x: x0 + i * (sw + gap), y: L.plankY - sh * b.h, w: sw, h: sh * b.h }));
  L.titleY = tall ? (L.bottom + L.plankY - sh) / 2 + 4 : L.back.y + 31; L.titleSize = tall ? 34 * u : 24;
  L.W = W; L.H = H; return L;
}
/** The book the keyboard and gamepad start on: the one with the Next tag, else the first. */
export const mainBook = (model) => `b${Math.max(0, model.books.findIndex((b) => b.id === model.next))}`;
export function shelfHits(L, model) {
  const say = { done: 'finished', open: 'open', locked: 'locked', soon: 'coming later' };
  return [{ id: 'back', label: 'Title', ...L.back }, ...model.books.map((b, i) => ({ id: `b${i}`, label: `${b.state === 'soon' ? 'A later book' : bookOf(b.id).name}, ${say[b.state]}${b.state === 'open' ? `, ${b.done} of ${b.total} chapters` : ''}${b.id === model.next ? ', next' : ''}`, ...L.spines[i] }))];
}
const drawHeader = (g, L, back, fines) => {
  button(g, L.back, back, '#6b4636', CREAM, 17);
  txt(g, String(fines ?? 0), L.fines.x, L.fines.y + 7, 20, GOLD, { a: 'right', w: 800, ol: 4 });
  const x = L.fines.x - g.measureText(String(fines ?? 0)).width - 18; circ(g, x, L.fines.y, 11, INK); circ(g, x, L.fines.y, 9, GOLD); g.strokeStyle = '#b98a16'; g.lineWidth = 1.8; g.beginPath(); g.arc(x, L.fines.y, 5.4, 0, TAU); g.stroke();
};
function wall(g, W, H, u) {   // warm panelled wall
  g.fillStyle = '#35211a'; g.fillRect(0, 0, W, H);
  const w = 96 * u; for (let i = 0; i * w < W; i++) { g.fillStyle = i % 2 ? '#3e281f' : '#38231b'; g.fillRect(i * w, 0, w - 3 * u, H); g.fillStyle = 'rgba(255,220,170,0.05)'; g.fillRect(i * w, 0, 3 * u, H); }
}
function shelfScene(g, W, H, L, m) {
  const { u } = L, S0 = L.spines[0], S6 = L.spines[6], k = S0.w / 78;
  wall(g, W, H, u);
  const lx = S0.x + S0.w * 3.02, ly = L.bottom - 26 * u;   // the lamp hangs over the books you can open
  const tall = H / W > 0.6, by = tall ? L.bottom + 6 * u : ly, R = Math.max(W * 0.42, H * 0.6);
  const q = g.createRadialGradient(lx, by + R * 0.3, 10, lx, by + R * 0.3, R); q.addColorStop(0, 'rgba(255,197,107,0.6)'); q.addColorStop(0.5, 'rgba(255,180,90,0.24)'); q.addColorStop(1, 'rgba(255,180,90,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(0,0,0,0.3)'; for (let i = 0; i < 7; i++) if (m.books[i].state !== 'soon') { const s = L.spines[i]; rrect(g, s.x + 8 * k, s.y + 8 * k, s.w, s.h - 6 * k, 8 * k); g.fill(); }
  // plank
  g.fillStyle = INK; g.fillRect(0, L.plankY - 2, W, L.plankH + 5); g.fillStyle = '#a56c43'; g.fillRect(0, L.plankY + 1, W, L.plankH * 0.62); g.fillStyle = '#6d4329'; g.fillRect(0, L.plankY + 1 + L.plankH * 0.62, W, L.plankH * 0.38); g.fillStyle = '#d39a68'; g.fillRect(0, L.plankY + 1, W, 2.4 * u);
  g.fillStyle = 'rgba(12,6,6,0.42)'; g.fillRect(0, L.plankY + L.plankH + 3, W, H);
  // the lamp
  stroke(g, [[lx, -4], [lx, by - 14 * u]], INK, 6 * u); stroke(g, [[lx, -4], [lx, by - 14 * u]], '#b98a16', 2.6 * u);
  fillEll(g, lx, by + 1 * u, 9 * u, 6 * u, '#fff4d8'); toon(g, (p) => { p.moveTo(lx - 27 * u, by); p.quadraticCurveTo(lx - 20 * u, by - 20 * u, lx, by - 20 * u); p.quadraticCurveTo(lx + 20 * u, by - 20 * u, lx + 27 * u, by); p.closePath(); }, '#3fae7a', { cx: lx, cy: by - 9 * u, rx: 27 * u, ry: 11 * u }, undefined, 4 * u);
  // props in the side margins, only where there is room
  const left = S0.x - L.s.l, right = W - L.s.r - S6.x - S6.w;
  if (left > 56 * u) sleepingCat(g, L.s.l + left / 2 - 2 * u, L.plankY, Math.min(1, left / (74 * u)) * u);
  if (right > 50 * u) globe(g, W - L.s.r - right / 2 + 2 * u, L.plankY, Math.min(1, right / (70 * u)) * u);
  m.books.forEach((b, i) => { const s = L.spines[i]; if (i === m.sel) return; g.save(); g.translate(s.x, s.y); drawSpine(g, b.id, s.w, s.h, b.state, b.done, b.total, b.id === m.next, m.signed); g.restore(); });
  drawHeader(g, L, 'Title', m.fines);
  const cx = tall ? Math.max(W / 2, lx + 150 * u) : W / 2, room = Math.min(W - 2 * (L.back.x + L.back.w) - 24, L.fines.x - 90 - cx > 0 ? 2 * (L.fines.x - 90 - cx) : 300);
  if (m.msg) { const y = tall ? L.titleY - 10 * u : L.back.y + 22; g.font = `700 17px ${FONT}`; const w = Math.min(room, g.measureText(m.msg).width + 34); rrect(g, cx - w / 2, y - 21, w, 42, 12); g.fillStyle = INK; g.fill(); g.strokeStyle = GOLD; g.lineWidth = 2; g.stroke(); txt(g, m.msg, cx, y + 6, 17, GOLD, { a: 'center', max: w - 24 }); }
  else txt(g, 'Choose a book', Math.max(W / 2, lx + (tall ? 144 : 128) * u), L.titleY, L.titleSize, CREAM, { a: 'center', w: 800, ol: 5 });
  txt(g, 'Tap a book to see its chapters', W / 2, L.tip.y + L.tip.h / 2 + 6, 16 * Math.min(1.35, Math.max(1, u)), CREAM, { a: 'center', w: 700, max: L.tip.w, ol: 4 });
}
/** The Library Cat, asleep on the end of the shelf: stands on y, about 60 wide at s = 1. The title screen uses it too. */
export function sleepingCat(g, x, y, s) { g.save(); g.translate(x, y); g.scale(s, s); catAsleep(g); g.restore(); }
function globe(g, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s); tBox(g, -14, -7, 28, 7, 3, '#8a5a3a'); stroke(g, [[0, -8], [0, -16]], INK, 7); stroke(g, [[0, -8], [0, -16]], GOLD, 3.4);
  g.strokeStyle = INK; g.lineWidth = 7; g.beginPath(); g.arc(0, -37, 25, -0.9, 2.3); g.stroke(); g.strokeStyle = GOLD; g.lineWidth = 3.4; g.stroke(); tEll(g, 0, -37, 20, 20, '#3f8fc9', undefined, 0, 4);
  g.save(); g.beginPath(); g.arc(0, -37, 19, 0, TAU); g.clip(); flat(g, [[-20, -48], [-8, -53], [-2, -44], [-8, -34], [-14, -28], [-20, -34]], '#7fc27a'); flat(g, [[4, -40], [14, -46], [20, -36], [14, -24], [6, -28]], '#7fc27a'); g.restore(); g.restore();
}
export function drawShelf(ctx, W, H, model, env = {}) {
  setDensity(env);
  const L = layoutShelf(W, H, env.safe), m = model, s = env.safe || {}, key = `shelf|${s.l}|${s.r}|${s.t}|${s.b}|${JSON.stringify(m)}`;
  blit(ctx, layer(key, W, H, (g) => shelfScene(g, W, H, L, m)), 0, 0);
  const motion = env.motion !== false, t = env.t || 0;
  if (m.sel != null && L.spines[m.sel]) {   // the pressed book is pulled up
    const b = m.books[m.sel], r = L.spines[m.sel], up = 8 * L.u;
    blit(ctx, pic(`spine|${b.id}|${b.state}|${b.done}|${b.total}|${b.id === m.next}|${!!m.signed}`, r.w, r.h, 16 * L.u, (g) => drawSpine(g, b.id, r.w, r.h, b.state, b.done, b.total, b.id === m.next, m.signed)), r.x, r.y - up);
  }
  if (motion) {   // live piece: two slow sparkles on each finished book
    m.books.forEach((b, i) => { if (b.state !== 'done' || i === m.sel) return; const r = L.spines[i]; for (let j = 0; j < 2; j++) { const q = (t * 0.35 + j * 0.5 + i * 0.13) % 1; sparkle(ctx, r.x + r.w * (j ? 1.06 : -0.05), r.y + r.h * (0.16 + 0.5 * ((j * 0.55 + Math.floor(t * 0.35 + j * 0.5)) % 1)), 7 * L.u * Math.sin(q * Math.PI)); } });
  }
  return L;
}
function sparkle(ctx, x, y, r, c = '#fff4c8') { if (r < 0.6) return; ctx.fillStyle = c; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, d = i % 2 ? r * 0.28 : r; ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } ctx.closePath(); ctx.fill(); }

// ================================================================ the open book
export function layoutBook(W, H, safe, nLost = 5) {
  const L = header(W, H, safe), { s, u } = L, tall = H / W > 0.6, y = L.bottom + Math.max(4, 6 * u), h = H - y - s.b;
  const w = Math.min(W - s.l - s.r - 12, h * 2.5), x = (s.l + W - s.r) / 2 - w / 2, e = Math.max(7, 9 * u);
  L.board = { x, y, w, h };
  const pw = w / 2 - e, ph = h - e * 2, pad = Math.max(6, 11 * u);
  L.left = { x: x + e, y: y + e, w: pw, h: ph }; L.right = { x: x + w / 2, y: y + e, w: pw, h: ph };
  const gap = tall ? 12 : 3 + 2 * Math.min(1, Math.max(0, u - 0.8) * 5), rx = L.right.x + pad + 4 * u, rw = pw - pad * 2 - 4 * u, rh = (ph - pad * 2 - gap * 4) / 5;
  L.rows = Array.from({ length: 5 }, (_, i) => ({ x: rx, y: L.right.y + pad + i * (rh + gap), w: rw, h: rh })); L.gap = gap;
  const ix = L.left.x + pad + 6 * u, iw = pw - pad * 2 - 12 * u; L.inner = { x: ix, w: iw };
  const btnH = Math.max(46, 50 * Math.min(1.35, u)); L.start = { x: ix, y: L.left.y + ph - pad - btnH - 2, w: iw, h: btnH };
  const n = Math.max(1, nLost), sq = Math.max(44, Math.min((iw - 6 * (n - 1)) / n, 60 * u * (tall ? 1.35 : 1))), sg = n > 1 ? Math.min(14 * u, (iw - sq * n) / (n - 1)) : 0;
  L.foundY = L.start.y - Math.max(7, 9 * u); L.fs = tall ? 19 : Math.max(13, 15 * Math.min(1.2, u));
  const sy = L.foundY - L.fs * 0.95 - Math.max(3, 5 * u) - sq; L.lost = Array.from({ length: nLost }, (_, i) => ({ x: ix + i * (sq + sg), y: sy, w: sq, h: sq })); L.lostY = sy - Math.max(5, 7 * u);
  L.titleY = L.left.y + pad + 26 * Math.min(1.5, u); L.tall = tall;
  // the library card of a finished book: small, above the lost chapters where a book has them, else on the free part of the page
  if (nLost) { const cw = Math.max(76, Math.min(100 * u, iw * 0.24)), ch = cw * 0.62; L.card = { x: ix + iw - cw, y: sy - 8 - ch, w: cw, h: ch, mini: true }; }
  else { const pic = L.lostY - 15 * u - L.titleY - 70 * u > 90, top = pic ? L.lostY - 22 * u : L.titleY + 62 * Math.min(1.3, u), room = L.start.y - top - 14 * u, ch = Math.min(room, iw * 0.62 * 0.92); L.card = { x: ix + (iw - ch / 0.62) / 2, y: top + (L.start.y - top - ch) / 2, w: ch / 0.62, h: ch }; }
  // an ending not seen yet stands where the card is (only The Unwritten, which has no lost chapters): one line and one button
  if (!nLost) { const bw = Math.min(iw, Math.max(220, 240 * Math.min(1.3, u))), bh = Math.max(46, 48 * Math.min(1.3, u)); L.offer = { x: ix + (iw - bw) / 2, y: Math.min(L.start.y - bh - 12, L.card.y + L.card.h / 2 + 4), w: bw, h: bh }; }
  return L;
}
const locksWhy = (book) => { const i = book.chapters.findIndex((c) => c.state === 'locked'); return i > 0 ? `Clear chapter ${i} first` : 'Locked'; };
const selOf = (book) => { const i = +String(book.sel || 'c0').slice(1); return String(book.sel)[0] === 'l' ? book.lost[i] && { ...book.lost[i], state: book.lost[i].found ? 'new' : 'locked' } : book.chapters[i]; };
const startLabel = (book) => { const c = selOf(book) || book.chapters[0]; return c.state === 'locked' ? (String(book.sel)[0] === 'l' ? 'Not found yet' : locksWhy(book)) : `${book.resume ? 'Continue' : 'Start'}: ${c.name}`; };
export function bookHits(L, book) {
  const say = { cleared: 'cleared', new: 'new', locked: 'locked' };
  return [{ id: 'back', label: 'Books', ...L.back }, ...book.lost.map((l, i) => ({ id: `l${i}`, label: l.found ? `Lost chapter ${l.name}, found` : 'A lost chapter, not found yet', ...L.lost[i] })),
    ...(book.ending ? [{ id: 'ending', label: `${ENDING_OFFER} Watch the ending`, ...L.offer }] : []), ...(book.card ? [{ id: 'card', label: `The card in the back: ${book.card.line}`, ...L.card }] : []), { id: 'start', label: startLabel(book), ...L.start }, ...book.chapters.map((c, i) => ({ id: `c${i}`, label: `Chapter ${i + 1}, ${c.name}, ${say[c.state]}`, x: L.rows[i].x, y: L.rows[i].y - L.gap / 2, w: L.rows[i].w, h: L.rows[i].h + L.gap }))];
}
function spread(g, L, color) {   // cover board, page edges, two curved pages
  const { board: b, left: l, right: r, u } = L, m = b.x + b.w / 2, d = 9 * u;
  rrect(g, b.x + 5, b.y + 7, b.w, b.h - 3, 14); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fill(); slab(g, b.x, b.y, b.w, b.h, 14, color, 4);
  for (const [o, c] of [[3, '#d9c592'], [0, PAPER]]) { g.beginPath(); g.moveTo(l.x, l.y + o); g.quadraticCurveTo(l.x + l.w * 0.6, l.y - d * 0.5 + o, m, l.y + d * 0.6 + o); g.quadraticCurveTo(r.x + r.w * 0.4, r.y - d * 0.5 + o, r.x + r.w, r.y + o); g.lineTo(r.x + r.w, r.y + r.h - 3 + o); g.quadraticCurveTo(r.x + r.w * 0.4, r.y + r.h - d * 0.7 + o, m, r.y + r.h + o * 0.4); g.quadraticCurveTo(l.x + l.w * 0.6, l.y + l.h - d * 0.7 + o, l.x, l.y + l.h - 3 + o); g.closePath(); g.fillStyle = c; g.fill(); g.strokeStyle = INK; g.lineWidth = 2.6; g.stroke(); }
  const q = g.createLinearGradient(m - 30 * u, 0, m + 30 * u, 0); q.addColorStop(0, 'rgba(120,80,30,0)'); q.addColorStop(0.5, 'rgba(120,80,30,0.38)'); q.addColorStop(1, 'rgba(120,80,30,0)'); g.fillStyle = q; g.fillRect(m - 30 * u, l.y + d * 0.7, 60 * u, l.h - d * 0.9);
}
function lostSquare(g, r, l, on) {
  const { x, y, w, h } = r;
  if (l.found) {
    g.save(); g.beginPath(); tornPath(g, x, y, w, h); g.clip(); g.fillStyle = PAPER; g.fillRect(x, y, w, h); g.translate(x + 3, y + 3); drawPicture(g, l.id, w - 6, h * 0.8); g.restore();
    g.beginPath(); tornPath(g, x, y, w, h); g.strokeStyle = on ? TEAL : INK; g.lineWidth = on ? 6 : 2.8; g.stroke(); if (on) { g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); } tick(g, x + w - 7, y + 7, 7.5);
  } else { g.beginPath(); tornPath(g, x, y, w, h); g.fillStyle = 'rgba(160,120,60,0.14)'; g.fill(); g.setLineDash([5, 4]); g.strokeStyle = '#8a7150'; g.lineWidth = 2.6; g.stroke(); g.setLineDash([]); txt(g, '?', x + w / 2, y + h * 0.64, h * 0.48, '#7a6040', { a: 'center', w: 800 }); if (on) { g.beginPath(); tornPath(g, x, y, w, h); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); } }
}
export function chapterRow(g, r, i, c, on, color) {
  const { x, y, w, h } = r, lock = c.state === 'locked', fs = Math.min(27, Math.max(15.5, h * 0.36)), z = Math.min(1.45, Math.max(1, h / 54)), th = h - 8, tw = Math.min(th * 1.5, w * 0.3), base = on ? color : lock ? '#e0cfa6' : PAPER2, pale = on && color === '#e9e0c8';
  slab(g, x, y, w, h, 10, base, on ? 3.6 : 2); if (!on) { rrect(g, x, y, w, h, 10); g.strokeStyle = lock ? '#a08a68' : '#7a6040'; g.lineWidth = 2; g.stroke(); }
  framed(g, c.id, x + 5, y + 3.4, tw, th, 7, 2.2);
  if (lock) { g.save(); rrect(g, x + 5, y + 3.4, tw, th, 7); g.clip(); g.fillStyle = 'rgba(58,40,33,0.72)'; g.fillRect(x, y, tw + 10, h); g.restore(); padlock(g, x + 5 + tw / 2, y + h / 2 - th * 0.06, th * 0.62); }
  // the tag's left edge, from its own measured width: the name ends 8 px before it
  const say = c.state === 'locked' ? 'Locked' : c.state === 'new' ? c.best : '', tx = x + tw + 15;
  g.font = `800 ${14 * z}px ${FONT}`; const tagX = x + w - (say ? 11 + g.measureText(say).width : (c.state === 'cleared' ? 34 : 55.2) * z);
  const name = `${i + 1}. ${c.name}`, room = tagX - 8 - tx, fit = (s, q) => fitSize((v) => { g.font = `800 ${v}px ${FONT}`; return g.measureText(s).width; }, q, room);
  let lines = [name], size = fit(name, fs);
  if (size < 13.5) for (const m of name.matchAll(/ /g)) {   // too small on one line: two lines, broken where the type stays biggest ("5." keeps its word)
    const two = [name.slice(0, m.index), name.slice(m.index + 1)], q = Math.min(...two.map((s) => fit(s, Math.min(fs, h * 0.36))));
    if (two[0].length > 2 && q > size) { lines = two; size = q; }
  }
  lines.forEach((s, k) => txt(g, s, tx, y + h / 2 + size * (0.34 + (k - (lines.length - 1) / 2) * 1.04), size, on && !pale ? '#fff' : lock ? '#6f5a3e' : BROWN, { w: 800, ol: on && !pale ? 3.6 : 0 }));
  if (c.state === 'cleared') tick(g, x + w - 20 * z, y + h / 2 - 1, 11 * z);
  else if (c.state === 'new' && c.best) txt(g, c.best, x + w - 10, y + h / 2 + 5, 14 * z, on && !pale ? '#fff' : BROWN, { a: 'right', w: 800, ol: on && !pale ? 3 : 0 });
  else if (c.state === 'new') { slab(g, x + w - 54 * z, y + h / 2 - 13 * z, 46 * z, 24 * z, 8, GOLD, 2.4); txt(g, 'New', x + w - 31 * z, y + h / 2 + 4 * z, 14.5 * z, INK, { a: 'center', w: 800 }); }
  else txt(g, 'Locked', x + w - 11, y + h / 2 + 5, 14 * z, '#6f5a3e', { a: 'right', w: 700 });
  if (on) { const m = y + h / 2; tPoly(g, [[x - 7, m - 9], [x + 5, m], [x - 7, m + 9]], GOLD, undefined, 3.4); }
}
function bookScene(g, W, H, L, m) {
  const b = bookOf(m.id), { u, inner: q } = L;
  wall(g, W, H, u); glow2(g, W * 0.36, H * 0.4, Math.max(W * 0.5, H * 0.7)); spread(g, L, b.color);
  const ts = Math.min(1.5, u), fs = txt(g, b.name, q.x, L.titleY, 30 * ts, BROWN, { w: 800, max: q.w }), rs = Math.max(15, 18.5 * Math.min(1.3, u));
  const lines = wrap(g, m.rule ?? b.rule, rs, 600, q.w); let y = L.titleY + rs * 0.35 + fs * 0.42;
  for (const s of lines) { txt(g, s, q.x, (y += rs * 0.82), rs, SOFT, { w: 600 }); y += rs * 0.36; }
  const limit = (L.lost.length ? L.lostY : L.start.y) - L.fs - 4;   // the note is left out where the page has no room (small phones)
  if (m.note && y + L.fs * 1.25 <= limit) txt(g, m.note, q.x, (y += L.fs * 1.25), L.fs, SOFT, { w: 800, max: m.card && L.card.mini ? q.w - L.card.w - 10 : q.w });
  const top = y + 4 * u, room = L.lostY - 15 * u - top, c = selOf(m) || m.chapters[0];
  if (room > 90) framed(g, c.id, q.x, top + 8, q.w, room - 22, 10, 4);   // iPad: the selected chapter's picture fills the page
  if (L.lost.length) {
    txt(g, m.hint ? m.hint[0] : 'Lost chapters', q.x, L.lostY, L.fs + 1, SOFT, { w: 800, max: q.w }); m.lost.forEach((l, i) => lostSquare(g, L.lost[i], l, m.sel === `l${i}`));
    txt(g, m.hint ? m.hint[1] : `${m.lost.filter((l) => l.found).length} of ${m.lost.length} torn pages found`, q.x, L.foundY, L.fs, SOFT, { w: 600, max: q.w });
  }
  if (m.card) { const r = L.card; g.save(); g.translate(r.x + r.w / 2, r.y + r.h / 2); g.rotate(r.mini ? 0.07 : -0.025); g.fillStyle = 'rgba(60,35,10,0.28)'; rrect(g, -r.w / 2 + 3, -r.h / 2 + 5, r.w, r.h, r.w * 0.04); g.fill(); drawLibraryCard(g, -r.w / 2, -r.h / 2, r.w, r.mini ? { scribble: 2, book: m.id } : { ...m.card, min: 11 }); g.restore(); }
  if (m.ending) { const r = L.offer, size = Math.max(15, 19 * Math.min(1.3, u)); txt(g, ENDING_OFFER, r.x + r.w / 2, r.y - Math.max(10, 12 * u), size, BROWN, { a: 'center', w: 800, max: q.w }); button(g, r, 'Watch the ending', GOLD, INK, 18 * Math.min(1.25, Math.max(0.92, u))); }
  const off = c.state === 'locked'; button(g, L.start, startLabel(m), off ? '#b9a684' : TEAL, off ? '#4a3a2a' : TEALINK, 18 * Math.min(1.25, Math.max(0.92, u)));
  m.chapters.forEach((ch, i) => chapterRow(g, L.rows[i], i, ch, m.sel === `c${i}`, b.color));
  drawHeader(g, L, 'Books', m.fines);
}
const glow2 = (g, x, y, r) => { const q = g.createRadialGradient(x, y, 10, x, y, r); q.addColorStop(0, 'rgba(255,197,107,0.45)'); q.addColorStop(1, 'rgba(255,197,107,0)'); g.fillStyle = q; g.fillRect(0, 0, 9999, 9999); };
export function drawOpenBook(ctx, W, H, book, env = {}) {
  setDensity(env);
  const L = layoutBook(W, H, env.safe, book.lost.length), s = env.safe || {}, k = env.motion === false ? 1 : clamp01(env.open ?? 1), b = L.board;
  const c = layer(`book|${s.l}|${s.r}|${s.t}|${s.b}|${JSON.stringify(book)}`, W, H, (g) => bookScene(g, W, H, L, book));
  if (k >= 1) { blit(ctx, c, 0, 0); return L; }
  ctx.fillStyle = `rgba(10,5,6,${0.6 * Math.min(1, k * 2)})`; ctx.fillRect(0, 0, W, H);
  if (k < 0.55) {   // the cover comes forward off the shelf
    const q = easeOut(k / 0.55), h = b.h, w = h * 0.72, i = BOOKS.findIndex((x) => x.id === book.id), from = layoutShelf(W, H, env.safe).spines[Math.max(0, i)], sc = lerp(from.h / h, 1, q);
    const cover = pic(`cover|${book.id}`, w, h, 4, (g) => drawCover(g, book.id, w, h)); ctx.save(); ctx.translate(lerp(from.x + from.w / 2, W / 2, q), lerp(from.y + from.h / 2, b.y + h / 2, q)); ctx.scale(sc * lerp(from.w / (from.h * 0.72), 1, q), sc); blit(ctx, cover, -w / 2, -h / 2); ctx.restore();
  } else {   // and the spread opens out from the middle
    const q = lerp(0.4, 1, easeOut((k - 0.55) / 0.45)), hw = (b.w / 2 + 8) * q; ctx.save(); ctx.beginPath(); ctx.rect(b.x - 8, b.y - 8, b.w + 20, b.h + 20); ctx.clip(); ctx.translate(W / 2, 0); ctx.scale(hw / (b.w / 2 + 8), 1); ctx.translate(-W / 2, 0); blit(ctx, c, 0, 0); ctx.restore();
  }
  return L;
}

// ================================================================ torn page: pickup and "Lost chapter found"
// Teal, cream and gold only: a big pale page standing in a teal halo. Coins are small gold discs and enemy pages small red squares, so size, shape and colour all differ.
const HALO = '110,240,222';
const pageArt = (g, w, h) => {   // the page itself, centred: a drop cap, lines and a map scrap, torn along the bottom
  g.beginPath(); tornPath(g, -w / 2, -h / 2, w, h); g.strokeStyle = INK; g.lineWidth = 4.6; g.stroke(); g.fillStyle = '#fffbe9'; g.fill();
  g.save(); g.clip(); g.fillStyle = '#d6ead9'; g.fillRect(w * 0.26, -h / 2, w, h); g.restore();
  g.fillStyle = '#14806f'; rrect(g, -w * 0.36, -h * 0.38, w * 0.3, h * 0.27, 1.5); g.fill(); circ(g, -w * 0.21, -h * 0.245, w * 0.075, '#fffbe9');
  for (const [x, y, l] of [[0.02, -0.33, 0.3], [0.02, -0.2, 0.3], [-0.36, -0.01, 0.68], [-0.36, 0.12, 0.56]]) stroke(g, [[w * x, h * y], [w * (x + l), h * y]], '#14806f', w * 0.07);
};
const pagePic = () => pic('tornpage', 80, 80, 0, (g) => { g.translate(40, 40); for (const [r, a] of [[38, 0.22], [30, 0.3]]) { const q = g.createRadialGradient(0, 0, 4, 0, 0, r); q.addColorStop(0, `rgba(${HALO},${a * 2})`); q.addColorStop(1, `rgba(${HALO},0)`); g.fillStyle = q; g.fillRect(-40, -40, 80, 80); } g.strokeStyle = `rgba(${HALO},0.95)`; g.lineWidth = 2.6; g.beginPath(); g.ellipse(0, 20, 22, 7.5, 0, 0, TAU); g.stroke(); });
const pageOnly = () => pic('tornpage2', 48, 52, 0, (g) => { g.translate(24, 26); g.rotate(-0.12); pageArt(g, 30, 36); });
export function drawTornPage(ctx, x, y, env = {}) {
  const motion = env.motion !== false, t = env.t || 0, bob = motion ? Math.sin(t * 2.6) * 2.5 : 0;
  ctx.save(); ctx.translate(x, y); blit(ctx, pagePic(), -40, -40); blit(ctx, pageOnly(), -24, -29 + bob);
  for (let i = 0; i < 2; i++) sparkle(ctx, i ? 19 : -20, (i ? -20 : -4) + bob, motion ? 7 * Math.abs(Math.sin(t * 1.9 + i * 1.6)) : 6, '#ffffff'); ctx.restore();
}
/** The news panel: the found page slides in from the left, the count beside it. */
function lostPanel(ctx, x, y, w, h, o, k) {
  const c = pic(`lost|${o.id}|${o.name}|${o.found}|${o.total}`, w, h, 12, (g) => {
    slab(g, 0, 0, w, h, 14, '#12463f', 3.4); rrect(g, 5, 5, w - 10, h - 10, 10); g.strokeStyle = `rgba(${HALO},0.8)`; g.lineWidth = 2; g.stroke();
    const px = h * 0.99, fs = Math.min(h * 0.25, 26), mw = w - px - 9; txt(g, 'Lost chapter found', px, h * 0.33, Math.max(11, fs * 0.88), '#9be7dc', { w: 800, max: mw });
    txt(g, o.name, px, h * 0.64, fs * 1.25, '#fff', { w: 800, max: mw, ol: 4 });
    const n = o.total, d = Math.min(h * 0.14, mw / (n * 1.4 + 13)); for (let i = 0; i < n; i++) { const cx = px + d * 0.5 + i * d * 1.4; g.beginPath(); g.rect(cx - d * 0.45, h * 0.74, d * 0.9, d * 1.02); g.fillStyle = i < o.found ? GOLD : 'rgba(255,255,255,0.12)'; g.fill(); g.strokeStyle = i < o.found ? INK : '#9be7dc'; g.lineWidth = 1.8; g.stroke(); }
    txt(g, `${o.found} of ${n} torn pages`, px + n * d * 1.4 + 3, h * 0.74 + d * 0.95, Math.max(11, fs * 0.78), CREAM, { w: 600, max: mw - n * d * 1.4 - 3 });
  });
  blit(ctx, c, x, y);
  const pg = pic(`lostpg|${o.id}`, h * 0.78, h * 0.86, 6, (g) => { const W = h * 0.78, H = h * 0.86; g.beginPath(); tornPath(g, 0, 0, W, H); g.fillStyle = '#fffbe9'; g.fill(); g.save(); g.clip(); g.translate(W * 0.07, W * 0.07); drawPicture(g, o.id, W * 0.86, H * 0.74); g.restore(); g.beginPath(); tornPath(g, 0, 0, W, H); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); });
  const q = easeOut(k); ctx.save(); ctx.translate(x + h * 0.52 - (1 - q) * h * 0.9, y + h * 0.5 - (1 - q) * h * 0.25); ctx.rotate(lerp(-0.9, -0.06, q)); ctx.globalAlpha = Math.min(1, k * 4); blit(ctx, pg, -h * 0.39, -h * 0.43); ctx.restore(); ctx.globalAlpha = 1;
  const f = clamp01((k - 0.7) / 0.3); if (f > 0 && f < 1) for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.4; sparkle(ctx, x + h * 0.52 + Math.cos(a) * h * (0.4 + 0.3 * f), y + h * 0.5 + Math.sin(a) * h * (0.4 + 0.3 * f), 8 * (1 - f)); }
}
export function drawLostFound(ctx, W, H, o, env = {}) {
  setDensity(env);
  const motion = env.motion !== false, t = o.t ?? 1, s = insets(W, env.safe), u = Math.min(1.5, Math.min(W / 844, H / 390)), h = Math.max(62, 72 * u), w = Math.min(W - s.l - s.r - 24, 340 * Math.max(0.86, u));
  if (t < 0 || t > LOST_S) return;
  const inn = motion ? easeOut(clamp01(t / 0.3)) : 1, out = motion ? clamp01((LOST_S - t) / 0.3) : 1, x = (W - w) / 2, y = Math.max(s.t, 0) + 54 * Math.max(0.9, u);
  ctx.save(); ctx.globalAlpha = 1; ctx.translate(0, (1 - Math.min(inn, out)) * -(y + h + 20)); lostPanel(ctx, x, y, w, h, o, motion ? clamp01((t - 0.15) / 0.55) : 1); ctx.restore();
}
export function drawLostCard(ctx, x, y, w, h, o, env = {}) { setDensity(env); lostPanel(ctx, x, y, w, h, o, env.motion === false ? 1 : clamp01((o.t ?? 9) / 0.7)); }

// ================================================================ the "Overdue 2.0" notice
export function layoutNotice(W, H, safe) {
  const s = insets(W, safe), u = Math.min(W / 844, H / 390), tall = H / W > 0.6, m = Math.max(8, 12 * u), h = Math.min(H - s.t - s.b - m, 366 * u * (tall ? 1.35 : 1)), w = Math.min(W - s.l - s.r - 8, 750 * u * 1.02, h * 2.4);
  const L = { W, H, u: Math.min(w / 750, h / 354), board: { x: (s.l + W - s.r) / 2 - w / 2, y: s.t + (H - s.t - s.b - h) / 2 + m * 0.2, w, h } }, b = L.board, e = 9 * L.u;
  L.left = { x: b.x + e, y: b.y + e, w: w / 2 - e, h: h - e * 2 }; L.right = { x: b.x + w / 2, y: b.y + e, w: w / 2 - e, h: h - e * 2 };
  const bh = Math.max(48, 54 * L.u), p = 20 * L.u; L.shelf = { x: L.right.x + p, y: L.right.y + L.right.h - p * 0.7 - bh, w: L.right.w - p * 2, h: bh };
  const top = L.right.y + p * 0.7, lh = (L.shelf.y - top - 8 * L.u) / NOTICE.lines.length; L.lines = NOTICE.lines.map((_, i) => ({ x: L.shelf.x, y: top + i * lh, w: L.shelf.w, h: lh })); return L;
}
export const noticeHits = (L, copy = NOTICE) => [{ id: 'shelf', label: copy.button, ...L.shelf }];
const noticeIcon = [
  (g) => { [[-15, -0.28, '#2f6fc0', 'nightshift'], [0, 0, '#1f9a8c', 'sunken'], [15, 0.28, '#6a4fb0', 'horror']].forEach(([x, r, c, e]) => { g.save(); g.translate(x, Math.abs(r) * 14); g.rotate(r); bx(g, -9, -23, 18, 44, 3, c); g.fillStyle = GOLD; g.fillRect(-7.5, 10, 15, 3); drawEmblem(g, e, 0, -8, 15); g.restore(); }); },
  (g) => { for (const s of [1, 2, 3]) for (const [c, w] of [[INK, 7], [s === 3 ? '#ff6b4a' : s === 2 ? '#ffb347' : GOLD, 3.6]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(-13, 2, 9 + s * 8.6, -0.72, 0.72); g.stroke(); } g.save(); g.translate(-14, 2); g.rotate(-0.3); book(g, 0, 0, 25, 31, '#3f7fd6'); g.restore(); for (const [x, y] of [[-30, -18], [-14, -26]]) stroke(g, [[x + 3, y + 4], [x, y]], INK, 3); },
  (g) => { for (const [x, y, s, cap, skin, hair] of [[-17, 3, 0.86, '#8f7bff', '#8d5a3b', '#2a1a14'], [17, 3, 0.86, '#7bd88f', '#f3d3ae', '#b5743a'], [0, 0, 1.06, '#46d1be', '#f1c27d', '#3a2418']]) { g.save(); g.translate(x, y); g.scale(s, s); tEll(g, 0, 20, 14, 10, cap, undefined, 0, 3.4); tEll(g, 0, 1, 12.5, 12.5, hair, undefined, 0, 3.4); fillEll(g, 0, 3.6, 10, 9.4, skin); for (const q of [-1, 1]) { eyeWhite(g, q * 4.4, 3, 2.9); circ(g, q * 4.2, 3.5, 1.6, INK); } g.strokeStyle = INK; g.lineWidth = 1.7; g.beginPath(); g.arc(0, 7, 2.6, 0.3, Math.PI - 0.3); g.stroke(); toon(g, (p) => { p.moveTo(-13, -4); p.quadraticCurveTo(-11, -17, 0, -17); p.quadraticCurveTo(11, -17, 13, -4); p.closePath(); }, cap, { cx: 0, cy: -10, rx: 13, ry: 7 }, undefined, 3.2); circ(g, 0, -10, 2.2, GOLD); g.restore(); } },
  (g) => { bx(g, -19, -25, 38, 50, 5, '#8a5a3a'); g.fillStyle = '#1d1424'; rrect(g, -12, -18, 24, 43, 3); g.fill(); g.fillStyle = 'rgba(255,213,74,0.28)'; g.fill();   // an open door with a star in it
    g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 6.2 : 14; g.lineTo(Math.cos(a) * r, 2 + Math.sin(a) * r); } g.closePath(); g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); g.fillStyle = GOLD; g.fill(); },
];
/** One of the four notice icons (0 books, 1 noise, 2 librarians, 3 special rooms), 64 px box centred at x, y at size 64. */
export function drawNoticeIcon(g, i, x, y, size) { g.save(); g.translate(x, y); g.scale(size / 64, size / 64); noticeIcon[i](g); g.restore(); }
function noticeScene(g, W, H, L, copy) {
  const { u, left: l, right: r } = L; g.fillStyle = 'rgba(8,4,8,0.82)'; g.fillRect(0, 0, W, H); glow2(g, W / 2, H * 0.4, W * 0.5);
  spread(g, { board: L.board, left: l, right: r, u }, '#8a3f5e');
  const cx = l.x + l.w * 0.49, iw = l.w - 34 * u, [a, n] = [copy.title.replace(/\s*\S+$/, ''), copy.title.split(' ').pop()];
  // a night-blue plate holds the title, the seven books stand on its sill
  const px = l.x + 13 * u, py = l.y + 13 * u, pw = l.w - 28 * u, ph = l.h - 28 * u; rrect(g, px, py, pw, ph, 12 * u); g.save(); g.clip(); const q = g.createLinearGradient(0, py, 0, py + ph); q.addColorStop(0, '#16305f'); q.addColorStop(1, '#3f6fb0'); g.fillStyle = q; g.fillRect(px, py, pw, ph);
  const q2 = g.createRadialGradient(cx, py + ph * 0.42, 6, cx, py + ph * 0.42, pw * 0.6); q2.addColorStop(0, 'rgba(255,220,140,0.55)'); q2.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = q2; g.fillRect(px, py, pw, ph);
  const sill = py + ph - 16 * u; g.fillStyle = INK; g.fillRect(px, sill - 2, pw, 20 * u); g.fillStyle = '#a56c43'; g.fillRect(px, sill, pw, 20 * u); g.fillStyle = '#d39a68'; g.fillRect(px, sill, pw, 3 * u);
  const sw = (pw - 30 * u) / 7.7, sh = Math.min(sw * 2.9, ph * 0.38); BOOKS.forEach((b, i) => { const h = sh * b.h, x = px + 15 * u + i * sw * 1.12, y = sill - h; g.fillStyle = b.color; rrect(g, x, y, sw, h, [5 * u, 5 * u, 1, 1]); g.fill(); g.fillStyle = dark(b.color, 0.32); g.fillRect(x + sw * 0.72, y + 3 * u, sw * 0.28, h - 3 * u); g.fillStyle = light(b.color, 0.45); g.fillRect(x + sw * 0.12, y + 5 * u, sw * 0.09, h - 9 * u); g.fillStyle = i === 6 ? '#c8a24a' : GOLD; g.fillRect(x, y + h * 0.42, sw, 3 * u); g.fillRect(x, y + h * 0.82, sw, 3 * u); drawEmblem(g, b.id, x + sw / 2, y + h * 0.22, sw * 0.72); g.strokeStyle = INK; g.lineWidth = 3 * u; rrect(g, x, y, sw, h, [5 * u, 5 * u, 1, 1]); g.stroke(); });
  g.restore(); rrect(g, px, py, pw, ph, 12 * u); g.strokeStyle = INK; g.lineWidth = 3.4 * u; g.stroke();
  const free = sill - sh - py, f = Math.min(1.35, free / (172 * u)) * u, ty = py + (free - 150 * f) / 2;   // the title block sits centred above the books
  txt(g, a, cx, ty + 38 * f, 44 * f, '#fff', { a: 'center', w: 900, max: iw * 0.86, ol: 9 * f }); txt(g, n, cx, ty + 110 * f, 84 * f, GOLD, { a: 'center', w: 900, max: iw * 0.8, ol: 12 * f }); txt(g, copy.sub, cx, ty + 142 * f, 17 * f, CREAM, { a: 'center', w: 700, max: iw * 0.9, ol: 4 * f });
  // each line is as tall as its words; what is left over is shared out between them
  const ic = Math.min(40 * u, L.lines[0].h * 0.92), x = L.shelf.x + ic + 8 * u, mw = L.shelf.w - ic - 8 * u, room = L.lines[0].h * L.lines.length;
  let fs = Math.max(13.5, 15.5 * u), items, tallest;
  const measure = () => { items = copy.lines.map(([t, s]) => { const ls = wrap(g, s, fs, 600, mw); return { t, ls, h: 21 * u + ls.length * fs * 1.22 }; }); tallest = items.reduce((n, o) => n + o.h, 0); };
  for (measure(); tallest > room - 8 && fs > 11; measure()) fs = Math.max(11, fs - 0.5);   // only the smallest phones (568x320) need this
  const gap = (room - tallest) / items.length;
  let y0 = L.lines[0].y + gap / 2;
  items.forEach(({ t, ls, h }, i) => { drawNoticeIcon(g, i, L.shelf.x + ic / 2, y0 + h / 2, ic); let y = y0 + 17 * u; txt(g, t, x, y, 21 * u, BROWN, { w: 800, max: mw }); for (const q3 of ls) txt(g, q3, x, (y += fs * 1.22), fs, SOFT, { w: 600, max: mw }); y0 += h + gap; });
  button(g, L.shelf, copy.button, TEAL, TEALINK, 20 * u);
}
export function drawNotice(ctx, W, H, env = {}, copy = NOTICE) {
  setDensity(env);
  const s = env.safe || {}, L = layoutNotice(W, H, env.safe), c = layer(`notice|${s.l}|${s.r}|${s.t}|${s.b}|${JSON.stringify(copy)}`, W, H, (g) => noticeScene(g, W, H, L, copy)); blit(ctx, c, 0, 0);
  if (env.motion !== false) { const t = env.t || 0, l = L.left; for (let i = 0; i < 3; i++) { const q = (t * 0.4 + i / 3) % 1; sparkle(ctx, l.x + l.w * [0.13, 0.86, 0.8][i], l.y + l.h * [0.3, 0.16, 0.46][i], 9 * L.u * Math.sin(q * Math.PI)); } }
  return L;
}

// ================================================================ tap targets
export const SHELF_CSS = `
.art-hits{position:absolute;inset:0;pointer-events:none}
.art-hits button.art-hit,.art-hits button.art-hit:hover{position:absolute;margin:0;padding:0;border:0;border-radius:12px;background:none;transform:none;transition:none;pointer-events:auto;cursor:pointer;min-width:44px;min-height:44px;color:transparent;font-size:1px;overflow:hidden}
.art-hits button.art-hit:focus{outline:none}
.art-hits button.art-hit:focus-visible{outline:4px solid #ffd54a;outline-offset:2px}`;
/** Lay real buttons over the drawing. Call again after every redraw that moves or renames something; focus stays on the same id. */
export function mountHits(host, hits, onTap) {
  let box = host.querySelector('.art-hits');
  if (!box) { box = document.createElement('div'); box.className = 'art-hits'; host.appendChild(box); }
  box.onclick = (e) => { const b = e.target.closest('button'); if (b) onTap(b.dataset.id); };
  const old = new Map([...box.children].map((b) => [b.dataset.id, b]));
  for (const h of hits) {
    let b = old.get(h.id); old.delete(h.id);
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'art-hit'; b.dataset.id = h.id; }
    b.setAttribute('aria-label', h.label); Object.assign(b.style, { left: `${h.x}px`, top: `${h.y}px`, width: `${h.w}px`, height: `${h.h}px` });
    if (b.parentNode !== box) box.appendChild(b);
  }
  for (const b of old.values()) b.remove();
}
export function warmShelf(dpr = 2) { setDensity({ dpr }); pagePic(); pageOnly(); return shelfStats(); }
