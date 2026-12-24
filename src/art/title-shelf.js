// The title screen's picture (2.0.1, title C "the bookshelf after closing time"): the books you have opened stand in the lamplight,
// the rest are shapes in the dark, and the Library Cat is asleep beside them. The books and the cat are the bookshelf's own drawing.
// Layout is pure (test/title-shelf.test.js); painting is on a context it is given. src/title-shelf-live.js puts it on the screen.
import { drawSpine, sleepingCat } from './shelf.js';
import { INK, fillEll, stroke, toon } from '../toon.js';

const EDGE = 8, GAP = 8, CAT_W = 62, LIT_W = 38, DIM_W = 25, LIT_GAP = 3, DIM_GAP = 2.5;
const LIT_H = { nightshift: 126, sunken: 136 }, DIM_H = [118, 132, 137, 124, 128, 136, 130];

/**
 * Where everything stands. `menu` = { left, right } of the button column, `books` = the shelf model's books (BOOKS order),
 * safe = { l, r } notch insets. Nothing stands behind the buttons; on a narrow screen everything is a size smaller.
 */
export function layoutTitleShelf(W, H, menu, books, safe = {}, lampY = null) {
  const lit = [], dim = [], plankY = Math.round(H * 0.79);
  const left = [(safe.l || 0) + EDGE, menu.left - GAP], right = [menu.right + GAP, W - (safe.r || 0) - EDGE];
  const room = (z) => Math.max(0, z[1] - z[0]);
  const opened = (b) => b.state === 'done' || b.state === 'open';
  const list = [...books.filter(opened), ...books.filter((b) => !opened(b))];
  // the biggest size at which every book finds a place (whole books only, so this steps down rather than divides)
  let u = Math.min(H / 390, W / 844, 1.5);
  for (;; u *= 0.95) {
    lit.length = 0; dim.length = 0;
    let lx = left[0] + CAT_W * u, rx = right[0], i = 0;
    for (const b of list) {
      const on = opened(b), w = (on ? LIT_W : DIM_W) * u, gap = (on ? LIT_GAP : DIM_GAP) * u;
      const h = (on ? LIT_H[b.id] ?? DIM_H[i % 7] : DIM_H[i++ % 7]) * u;
      let x = null;
      if (on && lx + w <= left[1]) { x = lx; lx += w + gap; }
      else if (rx + w <= right[1]) { x = rx; rx += w + gap; }
      else break;
      (on ? lit : dim).push({ x, w, h, id: b.id, state: b.state, done: b.done, total: b.total });
    }
    if (lit.length + dim.length === list.length || u < 0.3) break;
  }
  // the dark ones stand against the right-hand end, away from the lamp
  const spare = right[1] - Math.max(right[0], ...[...lit, ...dim].filter((s) => s.x >= right[0]).map((s) => s.x + s.w));
  if (spare > 0) for (const s of dim) if (s.x >= right[0]) s.x += spare;
  const cat = room(left) >= CAT_W * u ? { x: left[0] + 31 * u, y: plankY, s: 0.82 * u } : null;
  return { W, H, u, plankY, lit, dim, cat, lamp: { x: W / 2, y: lampY ?? 27 * u } };
}

/** The wall, the books you have opened and the plank: what the cat sleeps in front of. */
export function drawTitleBack(g, L) {
  const { W, H, u, plankY: py } = L;
  g.lineJoin = 'round'; g.lineCap = 'round';
  for (let i = 0, w = 96 * u; i * w < W; i++) { g.fillStyle = i % 2 ? '#3e281f' : '#38231b'; g.fillRect(i * w, 0, w, H); g.fillStyle = 'rgba(255,220,170,.05)'; g.fillRect(i * w, 0, 3, H); g.fillStyle = '#2f1d16'; g.fillRect(i * w - 2, 0, 2, H); }
  for (const s of L.lit) {
    g.save(); g.translate(s.x, py - s.h); g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.roundRect(5, 5, s.w, s.h - 4, 5); g.fill(); drawSpine(g, s.id, s.w, s.h, s.state, s.done, s.total); g.restore();
  }
  g.fillStyle = INK; g.fillRect(0, py - 2, W, 22); g.fillStyle = '#a56c43'; g.fillRect(0, py + 1, W, 10); g.fillStyle = '#6d4329'; g.fillRect(0, py + 11, W, 6); g.fillStyle = '#d39a68'; g.fillRect(0, py + 1, W, 2.4);
}

/** The Library Cat; `breath` 0..1 lifts its back a little. */
export function drawTitleCat(g, L, breath = 0) {
  const c = L.cat; if (!c) return;
  g.save(); g.translate(c.x, c.y); g.scale(1 + breath * 0.02, 1 + breath * 0.07); sleepingCat(g, 0, 0, c.s); g.restore();
}

/** Night: everything darkens away from the one lamp. Then the lamp itself and the books not opened yet. */
export function drawTitleNight(g, L) {
  const { W, H, u, plankY: py, lamp: { x: lx, y: by } } = L;
  const q = g.createRadialGradient(lx, H * 0.2, 2, lx, H * 0.2, W * 0.56);
  [[0, 'rgba(255,190,100,.34)'], [0.42, 'rgba(120,70,40,.08)'], [0.74, 'rgba(12,6,10,.42)'], [1, 'rgba(8,4,8,.74)']].forEach(([k, c]) => q.addColorStop(k, c));
  g.fillStyle = q; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(12,6,6,.5)'; g.fillRect(0, py + 20, W, H);
  g.lineJoin = 'round'; g.lineCap = 'round';
  stroke(g, [[lx, -4], [lx, by - 14 * u]], INK, 6 * u); stroke(g, [[lx, -4], [lx, by - 14 * u]], '#b98a16', 2.6 * u);
  fillEll(g, lx, by + 1, 9 * u, 6 * u, '#fff4d8'); toon(g, (p) => { p.moveTo(lx - 27 * u, by); p.quadraticCurveTo(lx - 20 * u, by - 20 * u, lx, by - 20 * u); p.quadraticCurveTo(lx + 20 * u, by - 20 * u, lx + 27 * u, by); p.closePath(); }, '#3fae7a', { cx: lx, cy: by - 9 * u, rx: 27 * u, ry: 11 * u }, undefined, 4 * u);
  for (const s of L.dim) {
    const { x, w, h } = s;
    g.fillStyle = INK; g.beginPath(); g.roundRect(x - 2, py - h - 2, w + 4, h + 2, 6); g.fill(); g.fillStyle = '#21140f'; g.beginPath(); g.roundRect(x, py - h, w, h - 2, 5); g.fill();
    g.fillStyle = '#2d1c15'; g.fillRect(x + w * 0.2, py - h + 5, 3, h - 12); g.fillStyle = '#3a2a16'; for (const k of [0.12, 0.34, 0.86]) g.fillRect(x, py - h + h * k, w, 2.5);
  }
}

// ---- the quiet touches: now and then, one at a time. Nothing else on this screen moves. ----
export const QUIET = { every: [20, 30], s: { blink: 3.4, breath: 4 } };
const ease = (k) => { const x = Math.max(0, Math.min(1, k)); return x * x * (3 - 2 * x); };
const inout = (k, e) => Math.min(ease(k / e), ease((1 - k) / e));
/** Two slow breaths, 0..1 over k = 0..1. */
export const breathAt = (k) => (k > 0 && k < 1 ? Math.sin(k * Math.PI * 2) ** 2 : 0);
/** A pair of eyes in the dark between the books that are still shut: they open, blink once and go. t = seconds into it. */
export function drawBlink(g, L, t) {
  const d = L.dim.at(-1); if (!d) return;
  const { u } = L, s = QUIET.s.blink, x = d.x + d.w / 2, y = L.plankY - d.h * 0.62;
  const o = t > 1.7 && t < 2.05 ? 1 - inout((t - 1.7) / 0.35, 0.5) : inout(t / s, 0.16);
  if (o < 0.03) return;
  for (const e of [-1, 1]) { fillEll(g, x + e * 5.5 * u, y, 3.6 * u, 2.9 * o * u, 'rgba(214,186,112,.6)'); fillEll(g, x + (e * 5.5 + 0.7) * u, y, 0.9 * u, 2.4 * o * u, 'rgba(9,7,15,.9)'); }
}
