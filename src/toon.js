// Toon renderer (v1.31.0, Cast redesign R1). The shared look of the cast: every part is a path + a base colour, cached ONCE into an
// offscreen canvas with an ink outline, a shadow side (base darkened 32%) and a highlight (base lightened 50%) toward the lamps.
// Canvas only, no DOM beyond document.createElement('canvas'). Nothing here runs per frame except the tiny put / pupil helpers.
//
// Light comes from the upper-left in WORLD space (LIGHT). Bodies that never rotate bake it in. Bodies that rotate (the courier to
// the aim, the patron to the player, a worm head to its heading) are cached per 8 light angles (`lightBucket`): the highlight moves in
// 45 degree steps instead of spinning with the sprite. That is 8 small sprites per part instead of a per-frame gradient or a clip.

export const TAU = Math.PI * 2;
export const INK = '#140a08';
export const TOON_LW = 4.4;              // outline stroke width in logical px: about 2.2 px shows outside the fill = about 1.5 css px at phone scale (story rooms draw at 0.57 x 1.2 for enemies)
export const GOLD = '#ffd54a';
export const RED = '#ff4d5e';
export const SS = 3;                     // sprite pixel density (3x covers a 3x iPhone)
export const LIGHT = -2.4;               // world angle the light comes FROM-side toward (up and to the left)

// ---------------------------------------------------------------- colour
const rgbOf = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
/** Base colour mixed toward near-black by `a` (shadow side). */
export const dark = (hex, a = 0.32) => toHex(rgbOf(hex).map((v, i) => v + ([10, 6, 8][i] - v) * a));
/** Base colour mixed toward warm white by `a` (highlight). */
export const light = (hex, a = 0.5) => toHex(rgbOf(hex).map((v, i) => v + ([255, 250, 235][i] - v) * a));

// ---------------------------------------------------------------- sprite cache
const cache = new Map();
export const cacheGet = (k) => cache.get(tag + k);
export const cacheSet = (k, v) => cache.set(tag + k, v);
/** Free every sprite whose key matches (a book's own art, on leaving it). */
export const cacheDrop = (re) => { for (const k of cache.keys()) if (re.test(k)) cache.delete(k); };
let dens = SS, tag = '';                 // what sprites are drawn at now, and the key prefix that keeps detailed copies apart
/** Runs fn with sprites drawn at `d` px per unit (never fewer than SS), kept apart from the room's: a picture shown larger than in play stays sharp. */
export function inDetail(d, fn) {
  if (d <= SS) return fn();
  dens = Math.min(16, Math.ceil(d)); tag = `hi${dens}|`;
  try { return fn(); } finally { dens = SS; tag = ''; }
}
/** Frees the detailed copies (the menu that showed them has closed). */
export const dropDetail = () => cacheDrop(/^hi\d+\|/);
export function canvas(half) {
  const c = document.createElement('canvas');
  c.width = c.height = Math.ceil(half * 2 * dens);
  c.half = half;
  return c;
}
/** Render `draw(g)` centred at (0,0) into a cached offscreen canvas of side 2*half. */
export function spr(name, half, draw) {
  const key = tag + name;
  let c = cache.get(key);
  if (!c) {
    c = canvas(half);
    const g = c.getContext('2d');
    g.scale(dens, dens); g.translate(half, half);
    g.lineJoin = 'round'; g.lineCap = 'round';
    draw(g);
    cache.set(key, c);
  }
  return c;
}
/** Same shape filled with one colour (hit flash = white, elite outline = gold/red). */
export function tint(src, color) {
  const c = canvas(src.half), g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  return c;
}
export const white = (c) => c._w || (c._w = tint(c, '#fff'));
/** Silhouette grown by `grow` px in `color` (drawn 16 times around a ring, once, lazily). */
export function outlineOf(c, color, grow = 2.5) {
  const half = c.half + grow + 1, o = canvas(half), g = o.getContext('2d');
  const off = (half - c.half) * dens;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    g.drawImage(c, off + Math.cos(a) * grow * dens, off + Math.sin(a) * grow * dens);
  }
  g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, o.width, o.height);
  return o;
}
export const goldOf = (c) => c._g || (c._g = outlineOf(c, GOLD, 2));
export const redOf = (c) => c._r || (c._r = outlineOf(c, RED));
export function put(ctx, c, s = 1) { ctx.drawImage(c, -c.half * s, -c.half * s, c.half * 2 * s, c.half * 2 * s); }

// ---------------------------------------------------------------- light
/** Which of 8 light directions (0..7) a part rotated by `rot` sees, from the world light. */
export const lightBucket = (rot) => (Math.round((((LIGHT - rot) % TAU) + TAU) % TAU / (TAU / 8)) % 8);
/** Unit vector (in the part's own frame) toward the light for bucket b. */
export const bucketVec = (b) => [Math.cos(b * TAU / 8), Math.sin(b * TAU / 8)];
const WORLD_L = [Math.cos(LIGHT), Math.sin(LIGHT)];   // exact world direction, for the parts that never rotate

// ---------------------------------------------------------------- the toon part
/**
 * Draw one part: ink outline, base fill, shadow side, a lit body and a highlight spot toward the light.
 * `path(g)` adds the shape to the current path; `b` = { cx, cy, rx, ry } is its rough bounds; `L` = unit light vector in the part's frame.
 */
export function toon(g, path, base, b, L = WORLD_L, lw = TOON_LW) {
  g.beginPath(); path(g);
  g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
  g.fillStyle = base; g.fill();
  if (b.rx < 2.2 || b.ry < 2.2) return;   // too small to carry shading
  g.save();
  g.beginPath(); path(g); g.clip();
  g.fillStyle = dark(base); g.fillRect(b.cx - b.rx - 4, b.cy - b.ry - 4, b.rx * 2 + 8, b.ry * 2 + 8);
  g.fillStyle = base; g.beginPath();
  g.ellipse(b.cx + L[0] * b.rx * 0.2, b.cy + L[1] * b.ry * 0.22, b.rx * 0.98, b.ry * 0.98, 0, 0, TAU); g.fill();
  g.fillStyle = light(base); g.beginPath();
  g.ellipse(b.cx + L[0] * b.rx * 0.45, b.cy + L[1] * b.ry * 0.5, b.rx * 0.3, b.ry * 0.2, 0, 0, TAU); g.fill();
  g.restore();
}
export const tEll = (g, x, y, rx, ry, base, L, rot = 0, lw) => toon(g, (q) => q.ellipse(x, y, rx, ry, rot, 0, TAU), base, { cx: x, cy: y, rx, ry }, L, lw);
export const tBox = (g, x, y, w, h, r, base, L) => toon(g, (q) => q.roundRect(x, y, w, h, r), base, { cx: x + w / 2, cy: y + h / 2, rx: w / 2, ry: h / 2 }, L);
export function tPoly(g, pts, base, L, lw) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  toon(g, (q) => { pts.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.closePath(); }, base, { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, rx: (x1 - x0) / 2, ry: (y1 - y0) / 2 }, L, lw);
}
/** A flat (unshaded) dot or ellipse. */
export function fillEll(g, x, y, rx, ry, c, rot = 0) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU); g.fill(); }
export function stroke(g, pts, c, w) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }

// ---------------------------------------------------------------- faces
/** Eye socket + white (no pupil): the pupil is a separate cached sprite drawn live so it can look at the player. */
export function eyeWhite(g, x, y, r) {
  fillEll(g, x, y, r + 1.2, r * 1.15 + 1.2, INK);
  fillEll(g, x, y, r, r * 1.15, '#fff');
}
/** Pupil with a glint (cached; the iris colour is the only variable: ink for plain eyes, red for angry / elite). */
export function pupilSprite(r, iris = INK) {
  return spr(`pupil|${r}|${iris}`, r + 1, (g) => {
    fillEll(g, 0, 0, r * 0.52, r * 0.58, iris);
    fillEll(g, -r * 0.18, -r * 0.25, r * 0.16, r * 0.16, '#fff');
  });
}
/** Draw a pupil at the eye centre (x, y), shifted by (lx, ly) = unit look vector, in the current transform. */
export function pupilAt(ctx, p, x, y, lx, ly, r) {
  const o = r * 0.5;
  ctx.drawImage(p, x + lx * o - p.half, y + ly * o - p.half, p.half * 2, p.half * 2);
}
/** Draws `draw` into g with lines grown all round it, widest first: [[4.4, INK], [2.7, pale]]. Only for building a sprite of box [x0, y0, x1, y1] at d px a unit: the canvases it takes are let go. */
export function ringed(g, [x0, y0, x1, y1], d, draw, rims) {
  const w = x1 - x0, h = y1 - y0;
  const sheet = (fn) => { const c = document.createElement('canvas'), q = c.getContext('2d'); c.width = Math.ceil(w * d); c.height = Math.ceil(h * d); q.scale(d, d); q.translate(-x0, -y0); q.lineJoin = q.lineCap = 'round'; fn(q); return c; };
  const raw = sheet(draw);
  for (const [r, col] of rims) g.drawImage(sheet((q) => { for (let i = 0; i < 24; i++) q.drawImage(raw, x0 + Math.cos(i / 24 * TAU) * r, y0 + Math.sin(i / 24 * TAU) * r, w, h); q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(x0, y0, w, h); }), x0, y0, w, h);
  g.drawImage(raw, x0, y0, w, h);
}
