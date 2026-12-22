import { TAU, INK, LIGHT, SS, spr, white, cacheGet, cacheSet, toon, tEll, tBox, tPoly, fillEll, stroke, eyeWhite, pupilSprite, dark, light } from '../toon.js';

/** Body colours: ink-black (always with the pale RIM round it), paper, or an enemy hue. Asserted in the test, with the floor and paper contrast. */
export const COL = {
  ghost: { ink: '#1d1626', fold: '#4b3a63', page: '#fff8e8', quill: '#e0243c', shaft: '#ffd0c8' },
  typo: { ink: '#1a1218', word: '#e0243c' },
  pen: { body: '#e0243c', cap: '#ff6b6b', nib: '#f3d9b0' },
  blot: { ink: '#1a1218', iris: '#e0243c' },
  draft: { fill: '#f6f1e4', tag: '#e0243c' },
};
/** The pale outline every ink-black figure wears, so it reads on the dark inked floor. */
export const RIM = '#d9cdf2';
/** Signs drawn over the dark. danger = "will hit here", open = "hit this now". */
export const SIGN = { danger: '#ff4d5e', eye: '#fff0ea', open: '#ffffff', dust: '#ffd9a0' };
/** The floor. paper = lit page (a tired grey-cream, so a lamp never makes it glare) · edge = blue pencil: the line you can stand behind · fade = "this bit is going". */
export const FLOOR = { paper: '#cbc4b4', pencil: '#3a3642', rule: '#6f7f9c', margin: '#a8505a', edge: '#cfe0ff', fade: '#ff4d5e', ink: '#140a08' };

// ---------------------------------------------------------------- small helpers (as in clockwork.js)
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);
const rnd = (i, n = 0) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
const L0 = [Math.cos(LIGHT), Math.sin(LIGHT)];
/** A cached sprite cropped to a box [x0, y0, x1, y1], d px per unit. */
function part(key, [x0, y0, x1, y1], draw, d = SS) {
  let c = cacheGet(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = Math.ceil((x1 - x0) * d); c.height = Math.ceil((y1 - y0) * d);
    c.bx = x0; c.by = y0; c.bw = x1 - x0; c.bh = y1 - y0;
    const g = c.getContext('2d'); g.scale(d, d); g.translate(-x0, -y0); g.lineJoin = g.lineCap = 'round'; draw(g); cacheSet(key, c);
  }
  return c;
}
/** The same shape in one colour, `grow` units bigger all round. Kept on the sprite itself. */
function shapeOf(c, slot, color, grow) {
  if (c[slot]) return c[slot];
  const bw = c.bw || c.half * 2, bh = c.bh || c.half * 2, bx = c.bw ? c.bx : -c.half, by = c.bw ? c.by : -c.half, d = c.width / bw, p = Math.ceil(grow * d) + (grow ? 1 : 0), o = document.createElement('canvas');
  o.width = c.width + p * 2; o.height = c.height + p * 2; const g = o.getContext('2d');
  if (grow) for (let i = 0; i < 14; i++) g.drawImage(c, p + Math.cos(i / 14 * TAU) * grow * d, p + Math.sin(i / 14 * TAU) * grow * d); else g.drawImage(c, 0, 0);
  g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, o.width, o.height);
  o.bx = bx - p / d; o.by = by - p / d; o.bw = o.width / d; o.bh = o.height / d; return (c[slot] = o);
}
const whiteOf = (c) => (c.bw ? shapeOf(c, '_w', '#fff', 0) : white(c));
const rimOf = (c) => shapeOf(c, '_rim', RIM, 1.9);
/** Draw a sprite of either kind with its origin at (x, y). fl = as a white hit flash. */
function put(ctx, c0, x = 0, y = 0, s = 1, fl = false) {
  const c = fl ? whiteOf(c0) : c0;
  if (c.bw) ctx.drawImage(c, x + c.bx * s, y + c.by * s, c.bw * s, c.bh * s); else ctx.drawImage(c, x - c.half * s, y - c.half * s, c.half * 2 * s, c.half * 2 * s);
}
/** Run fn with the origin moved, turned and scaled. */
function at(ctx, x, y, a, sx, sy, fn) { ctx.save(); ctx.translate(x, y); if (a) ctx.rotate(a); if (sx !== 1 || sy !== 1) ctx.scale(sx, sy); fn(); ctx.restore(); }
const stateOf = (e, list) => (list.includes(e.state) ? e.state : list[0]);
function dirOf(e) { const c = Math.cos(e.facing || 0); if (!e._dir || Math.abs(c) > 0.2) e._dir = c < 0 ? -1 : 1; return e._dir; }
const lookAt = (e, env, x = e.x, y = e.y) => (env.look ? Math.atan2(env.look.y - y, env.look.x - x) : e.facing || 0);
const progress = (e, len) => clamp01(e.k ?? (e.t || 0) / len);
function shadow(ctx, x, y, rx, ry) { fillEll(ctx, x, y, rx, ry, 'rgba(0,0,0,0.36)'); }
/** One live ink limb: pale rim, then black. pass 'rim' or 'body', so a whole figure can put its rims under all its parts. */
function limbLive(ctx, pts, w, pass, fl) { ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = fl ? '#fff' : pass === 'rim' ? RIM : COL.ghost.ink; ctx.lineWidth = pass === 'rim' ? w + 3.8 : w; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }
const limb = (g, p, c, w) => { stroke(g, p, INK, w + 4); stroke(g, p, c, w); };
const quad = (a, c, b, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n, v = 1 - u; return [v * v * a[0] + 2 * v * u * c[0] + u * u * b[0], v * v * a[1] + 2 * v * u * c[1] + u * u * b[1]]; });
const xEye = (g, x, y, r, w = 2.6, c = INK) => { for (const s of [-1, 1]) stroke(g, [[x - r, y - r * s], [x + r, y + r * s]], c, w); };
function swirl(g, x, y, r) { eyeWhite(g, x, y, r); g.strokeStyle = INK; g.lineWidth = Math.max(1.1, r * 0.24); g.beginPath(); for (let i = 0; i <= 20; i++) { const a = i * 0.6, q = r * 0.85 * i / 20; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.stroke(); }
/** One white eye in a mood: open, wince, daze, dead. On ink bodies the strokes are white. s = which way a wince closes. */
function eye(g, x, y, r, mood, s = 1, c = INK) {
  if (mood === 'daze') swirl(g, x, y, r * 1.1); else if (mood === 'dead') xEye(g, x, y, r * 0.75, Math.max(2.2, r * 0.4), c); else if (mood === 'wince') stroke(g, [[x - r * 0.8 * s, y - r * 0.8], [x + r * 0.7 * s, y], [x - r * 0.8 * s, y + r * 0.8]], c, Math.max(2.2, r * 0.4)); else eyeWhite(g, x, y, r);
}
/** Live pupils at a list of eyes [[x, y], ...], in the current transform. d = -1 when the figure is mirrored. */
function pupils(ctx, eyes, r, a, d = 1, iris = INK) { for (const [x, y] of eyes) put(ctx, pupilSprite(r, iris), x + Math.cos(a) * d * r * 0.36, y + r * 0.1 + Math.sin(a) * r * 0.36); }
const HOT = '#e01838';

// ---------------------------------------------------------------- drawn letters: no font to wait for. Each is a few pen strokes on a 10 x 14 grid
const arc = (cx, cy, rx, ry, a0, a1, n = 9) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
const GLYPH = {
  A: [[[0, 14], [5, 0], [10, 14]], [[2.2, 9.6], [7.8, 9.6]]], B: [[[0, 0], [0, 14]], [[0, 0], ...arc(5, 3.4, 3.9, 3.4, -90, 90), [0, 6.8]], [[4, 6.8], ...arc(5, 10.4, 4.7, 3.6, -90, 90), [0, 14]]], C: [arc(5.6, 7, 5.6, 7, -48, -312, 14)],
  D: [[[0, 0], [0, 14]], [[0, 0], ...arc(3.6, 7, 6.4, 7, -90, 90, 12), [0, 14]]], E: [[[9, 0], [0, 0], [0, 14], [9.4, 14]], [[0, 7], [7, 7]]], F: [[[9.4, 0], [0, 0]], [[0, 0], [0, 14]], [[0, 7], [7, 7]]], G: [[...arc(5.6, 7, 5.6, 7, -48, -345, 15), [10.4, 8], [6.4, 8]]],
  H: [[[0, 0], [0, 14]], [[10, 0], [10, 14]], [[0, 7], [10, 7]]], I: [[[5, 0], [5, 14]]], J: [[[7.6, 0], [7.6, 9.6], ...arc(4, 9.8, 3.6, 4.2, 0, 165)]], K: [[[0, 0], [0, 14]], [[9.6, 0], [0.4, 8]], [[3.4, 5.6], [10, 14]]], L: [[[0, 0], [0, 14], [9, 14]]],
  M: [[[0, 14], [0.6, 0], [5.4, 9], [10.2, 0], [10.8, 14]]], N: [[[0, 14], [0, 0], [10, 14], [10, 0]]], O: [arc(5, 7, 5.6, 7, -90, 270, 18)], P: [[[0, 0], [0, 14]], [[0, 0], ...arc(5, 3.9, 4.4, 3.9, -90, 90), [0, 7.8]]], Q: [arc(5, 7, 5.6, 7, -90, 270, 18), [[6, 9.6], [10.8, 14.6]]],
  R: [[[0, 0], [0, 14]], [[0, 0], ...arc(5, 3.7, 4.2, 3.7, -90, 90), [0, 7.4]], [[4.6, 7.4], [10, 14]]], S: [[...arc(5, 3.7, 4.3, 3.7, -28, -250, 9), ...arc(5, 10.4, 4.7, 3.6, -80, 150, 10)]], T: [[[-0.4, 0], [10.4, 0]], [[5, 0], [5, 14]]], U: [[[0, 0], [0, 8.6], ...arc(5, 8.8, 5, 5.2, 180, 0, 10), [10, 0]]],
  V: [[[0, 0], [5, 14], [10, 0]]], W: [[[-0.6, 0], [2.2, 14], [5, 4], [7.8, 14], [10.6, 0]]], X: [[[0, 0], [10, 14]], [[10, 0], [0, 14]]], Y: [[[0, 0], [5, 7.4], [10, 0]], [[5, 7.4], [5, 14]]], Z: [[[0.4, 0], [9.6, 0], [0, 14], [10, 14]]],
  '?': [[...arc(5, 4, 4.2, 4, -165, 60, 9), [5, 9.4]], [[5, 13.6], [5, 14]]], '!': [[[5, 0], [5, 9]], [[5, 13.6], [5, 14]]], '.': [[[5, 13.6], [5, 14]]], ' ': [], 0: [arc(5, 7, 4.6, 7, -90, 270, 16)], 1: [[[2, 3], [5.4, 0], [5.4, 14]], [[2, 14], [8.8, 14]]],
};
/** Slab feet, like an old typewriter's: at every stroke end that stands on the line or touches the top. */
for (const [c, ls] of Object.entries(GLYPH)) if (/[A-Z]/.test(c)) for (const p of ls.slice()) for (const [q, n] of [[p[0], p[1]], [p.at(-1), p.at(-2)]]) if ((q[1] === 0 || q[1] === 14) && Math.abs(n[1] - q[1]) > Math.abs(n[0] - q[0]) * 1.1 && !ls.some((o) => o !== p && o.length > 1 && [o[0], o.at(-1)].some((e) => e[0] === q[0] && e[1] === q[1]))) ls.push([[q[0] - 2, q[1]], [q[0] + 2, q[1]]]);
const GZ = 1.5;   // sprite units per grid unit: a letter stands 21 units tall
const glyphOf = (ch) => GLYPH[String(ch || '?').toUpperCase()] || GLYPH['?'];
/** Pen strokes of one letter, centred on (0, 0). k < 1 writes only the first part of it. */
function writeGlyph(g, ch, c, w, k = 1, z = GZ) {
  const ls = glyphOf(ch); g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); let left = k >= 1 ? Infinity : k * ls.reduce((a, p) => a + lenOf(p), 0), end = null;
  for (const p of ls) { if (left <= 0) break; g.moveTo((p[0][0] - 5) * z, (p[0][1] - 7) * z); end = p[0]; for (let i = 1; i < p.length && left > 0; i++) { const [ax, ay] = p[i - 1], [bx, by] = p[i], l = Math.hypot(bx - ax, by - ay), u = l ? Math.min(1, left / l) : 1; end = [ax + (bx - ax) * u, ay + (by - ay) * u]; g.lineTo((end[0] - 5) * z, (end[1] - 7) * z); left -= l; } }
  g.stroke(); return end ? [(end[0] - 5) * z, (end[1] - 7) * z] : [-5 * z, -7 * z];
}
const lenOf = (p) => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; };
/** A word in drawn letters on one line, centred. For signs, notes and covers. */
function writeWord(g, word, x, y, z, c, w, gap = 14.6) { const n = word.length; g.save(); g.translate(x, y); for (let i = 0; i < n; i++) { g.save(); g.translate((i - (n - 1) / 2) * gap * z, 0); writeGlyph(g, word[i], c, w, 1, z); g.restore(); } g.restore(); }
/** ink = a loose letter (black, pale rim) · word = part of a live word (red, dark outline) · cold = a dead one. */
const letterSpr = (ch, look) => part(`uw|abc|${String(ch || '?').toUpperCase()}|${look}`, [-15, -17, 15, 17], (g) => {
  const [rim, fill, hi] = { ink: [RIM, COL.typo.ink, '#5d4c74'], word: [INK, COL.typo.word, '#ff8a94'], cold: ['#6b6478', '#2c2734', '#4a4456'] }[look]; if (look === 'word') writeGlyph(g, ch, '#fff3ea', 11.4);
  writeGlyph(g, ch, rim, 9.4); writeGlyph(g, ch, fill, look === 'word' ? 5 : 5.4); g.translate(-0.9, -1); g.globalAlpha = 0.85; writeGlyph(g, ch, hi, 1.2);
});

// ---------------------------------------------------------------- signs shared by the whole cast
const bang = () => spr('uw|bang', 17, (g) => { for (const [c, w] of [[INK, 10], [SIGN.danger, 5.6]]) { stroke(g, [[0, -11], [0, 1]], c, w); stroke(g, [[0, 9], [0, 9.2]], c, w); } });
const star = () => spr('uw|star', 9, (g) => { const p = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 2.7 : 6.2, a = (i / 10) * TAU - Math.PI / 2; p.push([Math.cos(a) * r, Math.sin(a) * r]); } tPoly(g, p, SIGN.dust, undefined, 3); });
const chev = () => spr('uw|chev', 15, (g) => { for (const [c, w] of [[INK, 8.4], [SIGN.danger, 4.6]]) stroke(g, [[-5, -9], [5, 0], [-5, 9]], c, w); });
const markSpr = () => spr('uw|mark', 15, (g) => { for (const [c, w] of [[INK, 7.4], [SIGN.open, 3.8]]) stroke(g, [[-7, 6], [-7, -7], [6, -7]], c, w); });
function stars(ctx, x, y, r, env, t, s = 1) { for (let i = 0; i < 3; i++) { const a = (env.motion ? t * 3 : 0.5) + i * TAU / 3; put(ctx, star(), x + Math.cos(a) * r, y + Math.sin(a) * r * 0.3, s); } }
/** White corner marks round something to hit now. */
function marks(ctx, x, y, w, h, env, t, s = 1) { const o = env.motion ? 2.5 + 2.5 * Math.sin(t * 7) : 2; for (let i = 0; i < 4; i++) { const u = i % 2 ? 1 : -1, v = i > 1 ? 1 : -1; at(ctx, x + u * (w + o), y + v * (h + o), 0, -u * s, -v * s, () => put(ctx, markSpr())); } }
function warnMark(ctx, x, y, env, t, s = 1) { put(ctx, bang(), x, y, s * (env.motion ? 1.05 + 0.5 * Math.exp(-t * 9) : 1.05)); }
/** A danger area: faint, with a stronger part that grows to full as the blow comes. path(k) adds the shape at size k. */
function area(ctx, path, k) {
  ctx.fillStyle = 'rgba(255,77,94,0.2)'; ctx.beginPath(); path(1); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = SIGN.danger; ctx.lineWidth = 2.6; ctx.stroke();
  if (k > 0.02) { ctx.fillStyle = 'rgba(255,77,94,0.36)'; ctx.beginPath(); path(k); ctx.fill(); }
}
const ringArea = (ctx, x, y, r, k) => at(ctx, x, y, 0, 1, 1, () => area(ctx, (q) => ctx.arc(0, 0, r * q, 0, TAU), k));
/** A lane from (x, y) along a, R long and w to each side, filling as k goes to 1. */
function lane(ctx, x, y, a, R, w, k, from = 0) { at(ctx, x, y, a, 1, 1, () => area(ctx, (q) => ctx.roundRect(from, -w, Math.max(1, (R - from) * q), w * 2, Math.max(0, Math.min(w, (R - from) * q / 2))), k)); }
function chevs(ctx, x, y, a, d0, d1, step, s = 0.8) { for (let d = d0; d <= d1; d += step) at(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, a, 1, 1, () => put(ctx, chev(), 0, 0, s)); }
/** Two small pen or eraser arcs: a sound you can see. */
function arcs(ctx, x, y, r, a, half, col, w) { ctx.lineCap = 'round'; for (const [c, n] of [[INK, w + 3.6], [col, w]]) { ctx.strokeStyle = c; ctx.lineWidth = n; ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), a - half, a + half); ctx.stroke(); } }
/** How strongly a pale or coloured figure is drawn again over the dark layer. Ink-black parts and their rims go at RIM_LIFT. */
export const DIM_LIFT = 0.42, RIM_LIFT = 0.8;

// ======================================================================
// The drawn floor: inked library inside the line, blank paper outside it
// ======================================================================
/** Cell states. You can stand on 'inked' and 'fading' only. 'erased' plays exactly like 'blank'; it only keeps the eraser's smudges. */
export const CELL = { blank: 0, drawing: 1, inked: 2, fading: 3, erased: 4 };
export const canStand = (step) => step === CELL.inked || step === CELL.fading;
const FD = 1.5, PD = 1;   // px per world px: the sheet with the edge, and the plain paper under it
/** Once per room. room = { w, h, cell, cols, rows, shelves: [{ x, y, w, h }] }; shelves outside the ink are drawn as pencil outlines. */
export function makeFloor(room) { const n = room.cols * room.rows; return { ...room, shelves: room.shelves || [], last: new Uint8Array(n).fill(255), at: new Float32Array(n).fill(-9), was: new Uint8Array(n), paper: null, body: null, edge: null, front: [] }; }
/** A pencil line, gone over twice, never quite straight. */
function pencilLine(g, x0, y0, x1, y1, seed, a = 0.55, w = 1.3) {
  g.strokeStyle = FLOOR.pencil; g.lineWidth = w; const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l, ny = (x1 - x0) / l;
  for (let p = 0; p < 2; p++) { const o = (rnd(seed, p) - 0.5) * 2.4, b = (rnd(seed, p + 4) - 0.5) * Math.min(5, l * 0.04), e = p ? 3 + rnd(seed, 9) * 4 : 0, ux = (x1 - x0) / l * e, uy = (y1 - y0) / l * e; g.globalAlpha = p ? a * 0.55 : a; g.beginPath(); g.moveTo(x0 + nx * o - ux, y0 + ny * o - uy); g.quadraticCurveTo((x0 + x1) / 2 + nx * b, (y0 + y1) / 2 + ny * b, x1 + nx * o * 0.4 + ux, y1 + ny * o * 0.4 + uy); g.stroke(); } g.globalAlpha = 1;
}
/** A shelf that has not been inked yet: outline, a few book backs, one patch of hatching. */
export function drawPencilShelf(g, x, y, w, h, seed = 1) {
  const s = x * 0.37 + y * 0.73 + seed, hz = w >= h, len = hz ? w : h, th = hz ? h : w; g.save(); g.lineCap = 'round'; g.fillStyle = 'rgba(255,252,240,0.22)'; g.fillRect(x, y, w, h);
  for (const [a, b, c, d, i] of [[x, y, x + w, y, 1], [x + w, y, x + w, y + h, 2], [x + w, y + h, x, y + h, 3], [x, y + h, x, y, 4]]) pencilLine(g, a, b, c, d, s + i, 0.95, 2.4);
  if (hz) pencilLine(g, x + 2, y + h - 7, x + w - 2, y + h - 7, s + 5, 0.45); else pencilLine(g, x + w - 7, y + 2, x + w - 7, y + h - 2, s + 5, 0.45);
  for (let p = 7, i = 0; p < len - 8; i++) { const t = 7 + rnd(i, s) * 7, q = th * (0.2 + 0.18 * rnd(i, s + 2)); if (rnd(i, s + 1) > 0.16) { if (hz) pencilLine(g, x + p, y + q, x + p + (rnd(i, s + 3) - 0.5) * 3, y + h - 8, s + i, 0.6, 1.4); else pencilLine(g, x + q, y + p, x + w - 8, y + p + (rnd(i, s + 3) - 0.5) * 3, s + i, 0.6, 1.4); } p += t; }
  g.beginPath(); g.rect(x, y, w, h); g.clip(); for (let i = 0; i < 7; i++) { const u = (hz ? w : h) * 0.62 + i * 6; if (hz) pencilLine(g, x + u + 12, y, x + u - 8, y + h, s + i + 40, 0.3, 1); else pencilLine(g, x, y + u + 10, x + w, y + u - 8, s + i + 40, 0.3, 1); } g.restore();
}
/** The blank page: rules, a margin, what is planned in pencil, and somebody's notes. */
export function paintPaper(g, w, h, shelves = [], seed = 1) {
  g.fillStyle = FLOOR.paper; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { g.globalAlpha = 0.03 + 0.04 * rnd(i, seed); g.fillStyle = rnd(i, 3) < 0.5 ? '#fff8e6' : '#7c745f'; const x = rnd(i, 5) * w, y = rnd(i, 6) * h, r = 6 + rnd(i, 7) * 34; g.beginPath(); g.ellipse(x, y, r, r * 0.5, rnd(i, 8) * 3, 0, TAU); g.fill(); } g.globalAlpha = 1;
  g.fillStyle = FLOOR.rule; g.globalAlpha = 0.34; for (let y = 34; y < h; y += 24) g.fillRect(0, y, w, 1.4); g.fillStyle = FLOOR.margin; g.globalAlpha = 0.4; g.fillRect(96, 0, 1.6, h); g.fillRect(100, 0, 1, h); g.globalAlpha = 1;
  for (let i = 0; i * 150 < w; i++) { const x = i * 150 + 40; pencilLine(g, x, 0, x + (rnd(i, 21) - 0.5) * 60, h, i + 60, 0.1, 1); }   // construction lines
  const note = (word, x, y, z, a) => { g.save(); g.translate(x, y); g.rotate(a); g.globalAlpha = 0.62; writeWord(g, word, 0, 0, z, FLOOR.pencil, 1.9); g.restore(); };
  const free = (x, y, r) => !shelves.some((s) => x > s.x - r && x < s.x + s.w + r && y > s.y - 24 && y < s.y + s.h + 24), N = ['WALL?', 'DOOR', 'RUG', 'LAMP', 'MORE BOOKS', 'HERO', 'TOO QUIET', 'FIX THIS', 'WHO?', 'FLOOR'];
  for (let i = 0; i < N.length * 2; i++) { const x = 150 + rnd(i, seed + 30) * (w - 260), y = 40 + rnd(i, seed + 31) * (h - 80); if (!free(x, y, N[i % N.length].length * 7)) continue; note(N[i % N.length], x, y, 0.72, (rnd(i, 32) - 0.5) * 0.3); if (i % 3 === 0) { const l = N[i % N.length].length * 5.4; pencilLine(g, x - l, y + 3, x + l, y - 3, i, 0.6, 1.6); } }
  for (let i = 0; i < 5; i++) { const x = rnd(i, 41) * w, y = rnd(i, 42) * h; if (!free(x, y, 40)) continue; for (let j = 0; j < 9; j++) pencilLine(g, x + j * 5, y, x + j * 5 - 14, y + 20 + rnd(j, i) * 8, i * 10 + j, 0.24, 1); }
  for (const s of shelves) drawPencilShelf(g, s.x, s.y, s.w, s.h, seed);
}
/** Every point of the edge is pushed by the same smooth field, so neighbouring cells always meet and the line looks drawn by hand. */
const wob = (x, y) => [x + 1.7 * Math.sin(y * 0.21 + x * 0.05) + 1.1 * Math.sin(y * 0.53 + 1), y + 1.7 * Math.sin(x * 0.19 + y * 0.04 + 2) + 1.1 * Math.sin(x * 0.49)];
/** The outline of a set of cells, quarter cell by quarter cell: every corner is round. fill(points) gets the solid pieces, edge(points, normals) the line. */
function outline(f, inside, cells, fill, edge) {
  const C = f.cell, H = C / 2, on = (x, y) => inside(Math.max(0, Math.min(f.cols - 1, x)), Math.max(0, Math.min(f.rows - 1, y)));   // past the wall counts as more of the same: no line along the wall
  for (const [x, y] of cells) {
    const me = on(x, y), cx = (x + 0.5) * C, cy = (y + 0.5) * C;
    for (const [u, v] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
      const h = on(x + u, y), w = on(x, y + v), d = on(x + u, y + v), bend = () => { const p = []; for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; p.push([cx + u * Math.cos(a) * H, cy + v * Math.sin(a) * H, u * Math.cos(a), v * Math.sin(a)]); } return p; };
      if (me) {
        if (!h && !w) { const p = bend(); fill?.([[cx, cy], ...p]); edge?.(p, 1); continue; }
        fill?.([[cx, cy], [cx + u * H, cy], [cx + u * H, cy + v * H], [cx, cy + v * H]]);
        if (!h && w && !d) edge?.([[cx + u * H, cy, u, 0], [cx + u * H, cy + v * H / 2, u, 0], [cx + u * H, cy + v * H, u, 0]], 1);
        if (h && !w && !d) edge?.([[cx, cy + v * H, 0, v], [cx + u * H / 2, cy + v * H, 0, v], [cx + u * H, cy + v * H, 0, v]], 1);
      } else if (h && w && d) { const p = bend(); fill?.([[cx + u * H, cy + v * H], ...p]); edge?.(p, -1); }
    }
  }
}
const poly = (g, p, close) => { p.forEach((q, i) => { const [x, y] = wob(q[0], q[1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); if (close) g.closePath(); };
const xy = (f, i) => [i % f.cols, (i / f.cols) | 0];
const grown = (f, set) => { const o = new Set(); for (const i of set) { const [x, y] = xy(f, i); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < f.cols && Y < f.rows) o.add(Y * f.cols + X); } } return o; };
const linePath = (g, f, inside, cells) => { g.beginPath(); outline(f, inside, cells, null, (p) => poly(g, p)); };
/** Hachures: short pencil ticks on the paper side, like a cliff on a map. They say which side of the line is nothing. */
function ticks(g, f, inside, cells, len) { g.beginPath(); outline(f, inside, cells, null, (p, s) => { for (const i of p.length > 3 ? [1, 4] : [1]) { const [x, y, nx, ny] = p[i], [a, b] = wob(x, y), l = len * (0.6 + 0.8 * rnd(x * 0.3 + y)); g.moveTo(a + nx * s * 3, b + ny * s * 3); g.lineTo(a + nx * s * (3 + l), b + ny * s * (3 + l)); } }); g.stroke(); }
function smudge(g, f, i) {   // what an eraser leaves: a pale rub, ghosts of the boards, a few crumbs
  const C = f.cell, [cx, cy] = xy(f, i), q = rnd(i, 1); g.save(); g.translate((cx + 0.5) * C + (rnd(i, 2) - 0.5) * 12, (cy + 0.5) * C + (rnd(i, 3) - 0.5) * 12); g.rotate(-0.6 + q * 0.5); g.globalAlpha = 0.16 + 0.12 * q; g.fillStyle = '#efeade'; g.beginPath(); g.ellipse(0, 0, C * (0.7 + q * 0.5), C * 0.3, 0, 0, TAU); g.fill(); g.rotate(0.6 - q * 0.5);
  if (q > 0.35) { g.globalAlpha = 0.28; g.strokeStyle = '#5b5046'; g.lineWidth = 1.5; g.beginPath(); const d = (rnd(i, 4) - 0.5) * 16; g.moveTo(-C * 0.5, d); g.lineTo(C * (0.6 * q), d + 1); g.stroke(); }
  if (q > 0.72) for (let j = 0; j < 2; j++) { g.save(); g.translate((rnd(i, j + 5) - 0.5) * C, (rnd(i, j + 9) - 0.5) * C); g.rotate(rnd(i, j) * 3); g.globalAlpha = 0.8; g.fillStyle = '#4a4550'; g.beginPath(); g.roundRect(-3, -1.5, 6, 3, 1.5); g.fill(); g.fillStyle = '#dedbe2'; g.beginPath(); g.roundRect(-2.2, -0.9, 4.4, 1.6, 0.8); g.fill(); g.restore(); } g.restore();
}
/** Bring the two sheets up to date: only the cells that changed, and the ones they touch, are painted again. */
function bake(f, st, env) {
  const W = f.w, H = f.h; if (!f.paper) for (const [n, d] of [['paper', PD], ['body', FD], ['edge', FD]]) { const c = document.createElement('canvas'); c.width = Math.ceil(W * d); c.height = Math.ceil(H * d); const g = c.getContext('2d'); g.scale(d, d); g.lineJoin = g.lineCap = 'round'; f[n] = c; if (n === 'paper') paintPaper(g, W, H, f.shelves, 1); }
  const dirty = []; for (let i = 0; i < f.last.length; i++) if (f.last[i] !== st[i]) dirty.push(i); if (!dirty.length) return;
  for (const i of dirty) { f.was[i] = f.last[i] === 255 ? st[i] : f.last[i]; f.at[i] = f.last[i] === 255 ? -9 : env.time; f.last[i] = st[i]; }
  const wipe = grown(f, dirty), cells = [...grown(f, wipe)].map((i) => xy(f, i)), S = f.last, is = (fn) => (x, y) => fn(S[y * f.cols + x]), stand = is(canStand), hole = is((s) => canStand(s) || s === CELL.drawing), fading = is((s) => s === CELL.fading), coming = is((s) => s === CELL.drawing), C = f.cell;
  const open = (c) => { const g = c.getContext('2d'); g.save(); g.beginPath(); for (const i of wipe) g.rect((i % f.cols) * C, ((i / f.cols) | 0) * C, C, C); for (const i of wipe) g.clearRect((i % f.cols) * C, ((i / f.cols) | 0) * C, C, C); g.clip(); return g; };
  let g = open(f.body); g.drawImage(f.paper, 0, 0, W, H); for (const [x, y] of cells) if (S[y * f.cols + x] === CELL.erased) smudge(g, f, y * f.cols + x);
  g.strokeStyle = FLOOR.pencil; g.lineWidth = 1.8; g.globalAlpha = 0.75; ticks(g, f, stand, cells, 9); g.globalAlpha = 0.2; g.strokeStyle = '#2a2230'; g.lineWidth = 13; linePath(g, f, stand, cells); g.stroke(); g.globalAlpha = 1;
  g.globalCompositeOperation = 'destination-out'; g.beginPath(); outline(f, hole, cells, (p) => poly(g, p, true), null); g.fill(); g.lineWidth = 0.8; g.stroke(); g.globalCompositeOperation = 'source-over';
  g.strokeStyle = FLOOR.ink; g.lineWidth = 5; linePath(g, f, stand, cells); g.stroke(); g.restore();
  g = open(f.edge); g.strokeStyle = FLOOR.edge; g.globalAlpha = 0.13; g.lineWidth = 30; linePath(g, f, stand, cells); g.stroke(); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out'; g.beginPath(); outline(f, stand, cells, (p) => poly(g, p, true), null); g.fill(); g.lineWidth = 0.8; g.stroke(); g.globalCompositeOperation = 'source-over';   // a breath of light on the paper side only
  g.strokeStyle = FLOOR.edge; g.globalAlpha = 0.6; g.lineWidth = 1.7; ticks(g, f, stand, cells, 9); g.globalAlpha = 1; for (const [c, w] of [[INK, 6.6], [FLOOR.edge, 2.8]]) { g.strokeStyle = c; g.lineWidth = w; linePath(g, f, stand, cells); g.stroke(); }
  g.setLineDash([5, 6]); g.strokeStyle = FLOOR.edge; g.lineWidth = 2; g.globalAlpha = 0.8; linePath(g, f, coming, cells); g.stroke(); g.globalAlpha = 1; g.setLineDash([]);
  for (const [c, w] of [[INK, 7.4], [FLOOR.fade, 3.8]]) { g.strokeStyle = c; g.lineWidth = w; linePath(g, f, fading, cells); g.stroke(); } g.restore();
}
/** Boards go in one after the other, the pen running left and right. Adds what is still paper in cell i to the path and returns the pen's place. */
function stillPaper(g, f, i, k) {
  const C = f.cell, [cx, cy] = xy(f, i), x = cx * C, y = cy * C, N = 4, q = clamp01(k) * N, row = Math.min(N - 1, q | 0), u = Math.min(1, q - row), h = C / N, back = (row + cx + cy) % 2, a = C * u, s = 5;
  if (k >= 1) return [x + C, y + C];
  if (back) { g.moveTo(x, y + row * h); g.lineTo(x + Math.max(0, C - a + s), y + row * h); g.lineTo(x + Math.max(0, C - a - s), y + (row + 1) * h); g.lineTo(x, y + (row + 1) * h); } else { g.moveTo(x + C, y + row * h); g.lineTo(x + Math.min(C, a + s), y + row * h); g.lineTo(x + Math.min(C, a - s), y + (row + 1) * h); g.lineTo(x + C, y + (row + 1) * h); } g.closePath();
  if (row < N - 1) g.rect(x, y + (row + 1) * h, C, C - (row + 1) * h); return [x + (back ? C - a : a), y + (row + 0.5) * h];
}
const each = (f, st, want, fn) => { for (let i = 0; i < st.length; i++) if (st[i] === want) fn(i); };
/** Right after the finished background (which is the whole inked library), before pages, pickups and figures. s = { step, k }. */
export function drawFloor(ctx, f, s, env) {
  bake(f, s.step, env); let any = false; const K = (i) => (s.k ? s.k[i] : 0.5);
  each(f, s.step, CELL.drawing, () => { any = true; });
  if (any) { ctx.save(); ctx.beginPath(); each(f, s.step, CELL.drawing, (i) => stillPaper(ctx, f, i, K(i))); ctx.clip(); ctx.drawImage(f.paper, 0, 0, f.w, f.h); ctx.restore(); }
  ctx.drawImage(f.body, 0, 0, f.w, f.h);
}
const crumb = () => part('uf|crumb', [-7, -5, 7, 5], (g) => { g.fillStyle = INK; g.beginPath(); g.roundRect(-5.4, -3, 10.8, 6, 3); g.fill(); g.fillStyle = '#e4e0ea'; g.beginPath(); g.roundRect(-4, -1.7, 8, 3.4, 1.7); g.fill(); });
/** AFTER renderLights(), before the monsters' tells: the edge, boards on their way, and cells that are about to go. */
export function drawFloorTell(ctx, f, s, env) {
  if (!f.edge) return; const m = env.motion, C = f.cell, st = s.step, K = (i) => clamp01(s.k ? s.k[i] : 0.5); ctx.globalAlpha = 0.92; ctx.drawImage(f.edge, 0, 0, f.w, f.h); ctx.globalAlpha = 1; ctx.lineCap = 'round';
  // about to go: eraser strokes cross the cell out, more of them the closer it is
  let n = 0; const rub = () => { ctx.beginPath(); each(f, st, CELL.fading, (i) => { n++; const [cx, cy] = xy(f, i), q = Math.ceil(K(i) * 4 + 0.001), j = m ? Math.sin(env.time * 30 + i) * 1.1 : 0; for (let a = 0; a < q; a++) { const o = [0, 2, 1, 3][a] * C / 4 + C / 8, x = cx * C + j, y = cy * C; ctx.moveTo(x + o - 5, y + C - 6); ctx.lineTo(x + o + 5, y + 6); } }); };
  rub(); if (n) { ctx.strokeStyle = 'rgba(20,10,8,0.8)'; ctx.lineWidth = 5.6; ctx.stroke(); ctx.strokeStyle = FLOOR.fade; ctx.globalAlpha = m ? 0.78 + 0.22 * Math.sin(env.time * 12) : 0.95; ctx.lineWidth = 2.7; ctx.stroke(); ctx.globalAlpha = 1; }
  // on its way: the tip of the pen in every cell
  n = 0; ctx.beginPath(); each(f, st, CELL.drawing, (i) => { n++; const [cx, cy] = xy(f, i), k = K(i), q = k * 4, row = Math.min(3, q | 0), u = Math.min(1, q - row), back = (row + cx + cy) % 2, x = (cx + (back ? 1 - u : u)) * C, y = (cy + (row + 0.5) / 4) * C, x0 = (cx + (back ? 1 : 0)) * C; ctx.moveTo(x0 + (back ? -3 : 3), y); ctx.lineTo(x, y); ctx.moveTo(x + 2, y - 5); ctx.lineTo(x - 2, y + 5); }); if (n) { ctx.strokeStyle = FLOOR.edge; ctx.globalAlpha = 0.85; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1; }
  if (!m) return; let c = 0;   // decoration: crumbs fly where the floor has just been rubbed out
  for (let i = 0; i < st.length && c < 28; i++) { const u = (env.time - f.at[i]) / 0.5; if (u < 0 || u >= 1 || canStand(st[i]) || !canStand(f.was[i])) continue; const [cx, cy] = xy(f, i); c++; const a = rnd(i, 50) * TAU; ctx.globalAlpha = 1 - u; at(ctx, (cx + 0.5) * C + Math.cos(a) * u * 20, (cy + 0.5) * C + Math.sin(a) * u * 14 - Math.sin(u * Math.PI) * 14, a + u * 6, 1, 1, () => put(ctx, crumb())); } ctx.globalAlpha = 1;
}

// ======================================================================
// Typos: loose letters, harmless until they line up into a word
// ======================================================================
export const TYPO_STATES = ['loose', 'drift', 'warn', 'active', 'hit', 'defeated'];
const TY = 13, TYPO_GAP = 27, typoWord = (e) => { const w = String(e.word || 'OOPS').toUpperCase().slice(0, 6); return w.length < 3 ? w.padEnd(3, '?') : w; };
/** Where every letter is now, left to right: [{ x, y, a, ch, gone, flash }]. With e.letters the game's own places are used and nothing is moved. */
export function typoLettersAt(e, env = { time: 0, motion: false }) {
  const s = stateOf(e, TYPO_STATES), z = (e.r || TY) / TY, w = typoWord(e), n = w.length, L = e.letters, q = ease(progress(e, 1)), T = (env.motion ? env.time : 0) + (e.seed || 0), out = [];
  for (let i = 0; i < n; i++) {
    const g = L?.[i], sx = e.x + (i - (n - 1) / 2) * TYPO_GAP * z, far = s === 'loose' ? 1 : s === 'drift' ? 1 - q : 0, own = { gone: !!g?.gone, flash: !!(g?.flash ?? e.flash), ch: w[i] };
    if (g && g.x !== undefined) { out.push({ x: g.x, y: g.y, a: g.a || 0, ...own }); continue; }
    const a = rnd(i, 3 + (e.seed || 0)) * TAU, d = (16 + 20 * rnd(i, 7)) * z * far; let x = sx + (Math.cos(a) * d + Math.sin(T * 0.9 + i * 2) * 8 * far * z), y = e.y + Math.sin(a) * d + Math.cos(T * 1.1 + i * 1.7) * 7 * far * z, b = far * (0.35 * Math.sin(i * 2.4 + 1) + 0.14 * Math.sin(T * 2 + i));
    if (s === 'defeated') { const k = env.motion ? 1 - Math.exp(-(e.t || 0) * 7) : 1; x += Math.cos(i * 2.2) * 9 * k * z; y += (6 + 5 * rnd(i, 9)) * k * z; b = (rnd(i, 4) - 0.5) * 3.4 * k; }
    out.push({ x, y, a: b, ...own });
  }
  return out;
}
const T_EYES = [[-4.4, -4.6], [4.4, -4.6]];
const typoFace = (m) => part(`ut|face|${m}`, [-11, -13, 11, 4], (g) => { if (m === 'sly') { for (const [x, y] of T_EYES) eyeWhite(g, x, y, 3.8); stroke(g, [[-9.4, -10.6], [-1.6, -7.4]], INK, 2.6); stroke(g, [[9.4, -10.6], [1.6, -7.4]], INK, 2.6); } else T_EYES.forEach(([x, y], i) => { if (m !== 'open') fillEll(g, x, y, 4.6, 4.6, COL.typo.ink); eye(g, x, y, 3.8, m, i ? -1 : 1, '#fff'); }); });
const squig = () => part('ut|squig', [-18, -6, 18, 6], (g) => { const p = []; for (let i = 0; i <= 24; i++) p.push([-13.5 + i * 27 / 24, Math.sin(i / 24 * TAU * 2) * 2.4]); stroke(g, p, INK, 7); stroke(g, p, SIGN.danger, 3.6); });
/** Little legs, only on letters that are free. */
function typoLegs(ctx, z, i, env, run, pass, fl) { for (const u of [-1, 1]) { const f = env.motion && run ? Math.sin(env.time * run + i * 2 + (u > 0 ? Math.PI : 0)) * 3.4 : u * 1.4; limbLive(ctx, [[u * 3.6, 9], [u * 4.2 + f, 16.5], [u * 4.2 + f + 2.4, 16.5]], 2.6, pass, fl); } }
function typoAll(ctx, e, env, tell) {
  const s = stateOf(e, TYPO_STATES), z = (e.r || TY) / TY, L = typoLettersAt(e, env), t = e.t || 0, m = env.motion, live = s === 'active', q = progress(e, 0.8), run = { loose: 7, drift: 15 }[s] || 0;
  L.forEach((o, i) => {
    if (o.gone) return; const fl = !tell && o.flash, hop = m && run ? Math.abs(Math.sin(env.time * run * 0.5 + i * 1.3)) * 3 : 0, jx = m && s === 'warn' ? Math.sin(t * 50 + i * 2) * (0.6 + q * 1.4) : 0, up = live ? (m ? Math.max(0, Math.sin(t * 9 - i * 0.7)) * 5 : 2) : 0, big = z * (live ? 1.16 + (m ? 0.3 * Math.exp(-t * 7) : 0) : s === 'warn' ? 1 + 0.12 * q : 1);
    if (!tell && s !== 'defeated') shadow(ctx, o.x, o.y + 17 * z, 11 * z, 3.6 * z); if (tell && o.flash) return;
    at(ctx, o.x + jx, o.y - (hop + up) * z, o.a, big, big, () => {
      const c = letterSpr(o.ch, live ? 'word' : s === 'defeated' ? 'cold' : 'ink'); if (!live && s !== 'defeated' && s !== 'warn') { typoLegs(ctx, z, i, env, run, 'rim', fl); typoLegs(ctx, z, i, env, run, 'body', fl); }
      put(ctx, c, 0, 0, 1, fl); if (fl || live || s === 'defeated') return;
      if (s === 'hit') { put(ctx, typoFace('wince')); return; } put(ctx, typoFace(s === 'warn' ? 'sly' : 'open')); pupils(ctx, T_EYES, 3.8, s === 'drift' ? (o.x < e.x ? 0 : Math.PI) : lookAt(e, env, o.x, o.y), 1, s === 'warn' ? HOT : INK);
    });
  });
}
/** e.word (3 to 6 letters), e.letters? [{ x, y, a, gone, flash }], e.reach? = radius the finished word will hit: it shows in 'warn' and 'active'. */
export function drawTypos(ctx, e, env) { typoAll(ctx, e, env, false); }
export function drawTyposTell(ctx, e, env) {
  const s = stateOf(e, TYPO_STATES), z = (e.r || TY) / TY, t = e.t || 0, m = env.motion; if (s === 'defeated') return; const L = typoLettersAt(e, env), n = L.length, q = progress(e, 0.8), x0 = L[0].x, x1 = L[n - 1].x, yb = L.reduce((a, o) => a + o.y, 0) / n + 22 * z;
  if (s === 'warn' || s === 'active') { if (e.reach) { ctx.globalAlpha = s === 'active' ? Math.max(0.25, 1 - t * 1.6) : 1; ringArea(ctx, e.x, e.y, e.reach, s === 'warn' ? q : 1); ctx.globalAlpha = 1; } }
  if (s === 'drift') { ctx.globalAlpha = 0.35 + 0.4 * q; for (const [c, w] of [[INK, 4.6], [SIGN.dust, 2]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.setLineDash([3, 7]); ctx.beginPath(); L.forEach((o, i) => (i ? ctx.lineTo(o.x, o.y + 20 * z) : ctx.moveTo(o.x, o.y + 20 * z))); ctx.stroke(); } ctx.setLineDash([]); ctx.globalAlpha = 1; }
  typoAll(ctx, e, env, true);
  if (s === 'warn') { for (const [c, w] of [[INK, 8], [SIGN.danger, 4.4]]) stroke(ctx, [[x0 - 12 * z, yb], [mix(x0 - 11.9 * z, x1 + 12 * z, q), yb]], c, w); warnMark(ctx, (x0 + x1) / 2, yb - 62 * z, env, t, z); }   // the line under it is the clock: full = the word happens
  if (s === 'active') for (let i = 0; i < n; i++) put(ctx, squig(), mix(x0, x1, n > 1 ? i / (n - 1) : 0), yb + 3 * z + (m ? Math.sin(t * 14 + i) * 1.6 : 0), z);
}

// ======================================================================
// Blot: hit it and it becomes three, and those hide in the dark ink
// ======================================================================
export const BLOT_STATES = ['big', 'split', 'small', 'hidden', 'rise', 'hit', 'defeated'];
const B = 18, B_EYES = [[-6.4, -0.6], [6.4, -0.6]];
/** Three outlines of the same blob: shown in turn, the ink never sits still. */
const blotSpr = (n) => part(`ub|body|${n}`, [-26, -24, 26, 24], (g) => {
  const path = () => { g.beginPath(); for (let i = 0; i <= 44; i++) { const a = i / 44 * TAU, r = 18 + Math.sin(a * 5 + n * 1.5) * 2.5 + Math.sin(a * 3 - n * 0.9) * 1.8; g.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.86); } g.closePath(); };
  path(); g.fillStyle = COL.blot.ink; g.fill(); g.save(); g.clip(); g.fillStyle = '#33274a'; g.beginPath(); g.ellipse(-5, -5, 14, 10.4, -0.4, 0, TAU); g.fill(); g.fillStyle = COL.blot.ink; g.beginPath(); g.ellipse(-2, -1, 14.6, 11.4, -0.4, 0, TAU); g.fill(); g.restore(); fillEll(g, -8, -10, 5, 2.4, 'rgba(255,255,255,0.75)', -0.5); fillEll(g, -1.4, -12.6, 1.5, 1.1, 'rgba(255,255,255,0.75)');
});
const blotFace = (m) => part(`ub|face|${m}`, [-14, -12, 14, 10], (g) => { B_EYES.forEach(([x, y], i) => eye(g, x, y, 5, m, i ? -1 : 1, '#fff')); if (m === 'open') { stroke(g, [[-12, -8.4], [-2.6, -5.4]], COL.blot.ink, 3); stroke(g, [[12, -8.4], [2.6, -5.4]], COL.blot.ink, 3); } });
const blotSplat = () => part('ub|splat', [-34, -20, 34, 22], (g) => { g.fillStyle = COL.blot.ink; g.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU, r = 1 + 0.26 * Math.sin(a * 7) + 0.14 * Math.sin(a * 11 + 2); g.lineTo(Math.cos(a) * 23 * r, 4 + Math.sin(a) * 9.4 * r); } g.fill(); for (const [x, y, r] of [[-30, -4, 2.4], [29, -5, 3], [20, 17, 2.4], [-18, 17, 2]]) fillEll(g, x, y, r, r * 0.8, COL.blot.ink); fillEll(g, -8, 0, 6, 1.6, 'rgba(255,255,255,0.45)', -0.1); });
/** The three children during 'split': e.to = [{ x, y }] (left out: 120 degrees apart, 52 px out). */
export function blotSplitAt(e, i) { const q = ease(progress(e, 0.45)), z = (e.r || B) / B, p = e.to?.[i] || { x: e.x + Math.cos(i * TAU / 3 - 0.5) * 52 * z, y: e.y + Math.sin(i * TAU / 3 - 0.5) * 52 * z }; return { x: mix(e.x, p.x, q), y: mix(e.y, p.y, q) }; }
function blotOne(ctx, x, y, z, e, env, o, tell) {
  const m = env.motion, T = env.time + (e.seed || 0) + (o.i || 0) * 0.7, b = m ? Math.sin(T * 5) * 0.07 : 0, fl = !tell && !!e.flash, c = blotSpr(m ? Math.floor(T * 5) % 3 : 0), sx = z * (o.sx || 1) * (1 + b), sy = z * (o.sy || 1) * (1 - b);
  if (!tell) shadow(ctx, x, y + 14 * z, 17 * z, 5 * z); at(ctx, x, y, o.a || 0, sx, sy, () => { put(ctx, fl ? c : rimOf(c)); put(ctx, c, 0, 0, 1, fl); if (fl) return; put(ctx, blotFace(o.f || 'open')); if ((o.f || 'open') === 'open') pupils(ctx, B_EYES, 5, lookAt(e, env, x, y), 1, HOT); });
}
function blotAll(ctx, e, env, tell) {
  const s = stateOf(e, BLOT_STATES), z = (e.r || (s === 'small' ? 10 : B)) / B, t = e.t || 0, m = env.motion, d = { x: 0, y: 0 };
  if (s === 'defeated') { if (!tell) { const k = m ? 1 - Math.exp(-t * 9) : 1; at(ctx, e.x, e.y + 4 * z, 0, z * (0.7 + 0.35 * k), z * (0.7 + 0.35 * k), () => { put(ctx, e.flash ? blotSplat() : rimOf(blotSplat())); put(ctx, blotSplat(), 0, 0, 1, !!e.flash); if (!e.flash) at(ctx, 0, 2, 0, 0.9, 0.7, () => put(ctx, blotFace('dead'))); }); } return; }
  if (s === 'hidden') return;
  if (s === 'split') { const q = progress(e, 0.45), P = [0, 1, 2].map((i) => blotSplitAt(e, i)); if (q < 0.8) for (const p of ['rim', 'body']) for (const o of P) limbLive(ctx, [[e.x, e.y], [o.x, o.y]], Math.max(1, (15 - 16 * q) * z), p, !tell && !!e.flash); P.forEach((o, i) => blotOne(ctx, o.x, o.y, z * mix(0.92, 0.6, q), e, env, { i, sx: 1 + 0.25 * Math.sin(q * Math.PI), sy: 1 - 0.15 * Math.sin(q * Math.PI) }, tell)); return; }
  if (s === 'rise') { const q = progress(e, 0.6); blotOne(ctx, e.x, e.y + (1 - q) * 9 * z, z, e, env, { sy: 0.4 + 0.6 * ease(q), sx: 1.25 - 0.25 * q }, tell); return; }
  const y = m && s === 'small' ? -Math.abs(Math.sin((env.time + (e.seed || 0)) * 6)) * 7 : m ? Math.sin((env.time + (e.seed || 0)) * 2.4) * 1.5 : 0; d.y = y * z;
  blotOne(ctx, e.x, e.y + d.y, z, e, env, s === 'hit' ? { f: 'wince', sx: 1.16, sy: 0.84, a: 0.1 } : {}, tell);
}
/** 'split': the big one is gone at k = 1, put three 'small' ones at blotSplitAt(e, 0..2). 'hidden': nothing but the eyes, drawn over the dark. 'rise' = about to come out. */
export function drawBlot(ctx, e, env) { blotAll(ctx, e, env, false); }
const hidEyes = () => part('ub|hid', [-13, -8, 13, 8], (g) => { for (const x of [-5.6, 5.6]) { fillEll(g, x, 0, 5.4, 5, COL.blot.ink); fillEll(g, x, 0, 4, 3.7, '#fff'); g.fillStyle = COL.blot.ink; g.beginPath(); g.moveTo(x - 6, -6); g.lineTo(x + 6, -6); g.lineTo(x + (x < 0 ? 6 : -6), -1.4); g.lineTo(x + (x < 0 ? -6 : 6), -3.6); g.fill(); } });
export function drawBlotTell(ctx, e, env) {
  const s = stateOf(e, BLOT_STATES), z = (e.r || B) / B, t = e.t || 0, m = env.motion;
  if (s === 'hidden') { const T = env.time + (e.seed || 0) * 1.7, wink = m && T % 2.7 < 0.13 ? 0.12 : 1, k = Math.max(1, z * 1.4); at(ctx, e.x, e.y, 0, k, k * wink, () => { put(ctx, hidEyes()); pupils(ctx, [[-5.6, 0.4], [5.6, 0.4]], 3.8, lookAt(e, env), 1, HOT); }); return; }
  if (s === 'rise') { const q = progress(e, 0.6); ringArea(ctx, e.x, e.y + 6 * z, 24 * z, q); }
  if (!e.flash) blotAll(ctx, e, env, true); if (s === 'rise') warnMark(ctx, e.x, e.y - 34 * z, env, t, z);
}

// ======================================================================
// Red Pen: strikes a line right through the room. What it crosses out is gone
// ======================================================================
export const PEN_STATES = ['idle', 'aim', 'strike', 'lifted', 'hit', 'defeated'];
const P0 = COL.pen, P_EYES = [[-4.6, -11], [4.6, -11]], PEN_L = 23;
const penBody = (m) => part(`up|body|${m}`, [-14, -44, 14, 30], (g) => {
  tPoly(g, [[-7, 8], [7, 8], [1.6, 22], [-1.6, 22]], P0.nib, L0, 4); fillEll(g, 0, 21.4, 2.6, 3.4, INK); fillEll(g, 0, 21, 1.7, 2.5, P0.body);
  tBox(g, -7.5, -30, 15, 39, 4, P0.body, L0); g.fillStyle = light(P0.body, 0.45); g.beginPath(); g.roundRect(-5.4, -24, 2.4, 29, 1.2); g.fill(); tBox(g, -8.5, -38, 17, 11, 3.5, P0.cap, L0); stroke(g, [[9.4, -35], [10.4, -20]], INK, 5.4); stroke(g, [[9.4, -35], [10.4, -20]], P0.cap, 2.4); penFace(g, m);
});
function penFace(g, m) { const k = { hit: 'wince', daze: 'daze', dead: 'dead' }[m] || 'open'; if (k !== 'open') g.lineCap = 'round'; P_EYES.forEach(([x, y], i) => eye(g, x, y, 4.4, k, i ? -1 : 1, k === 'open' ? INK : '#fff')); if (k === 'open') { stroke(g, [[-10, -18.4], [-1.8, -14.6]], INK, 2.9); stroke(g, [[10, -18.4], [1.8, -14.6]], INK, 2.9); } if (m === 'yell') { fillEll(g, 0, 0, 4, 3.6, INK); fillEll(g, 0, 1.4, 2.2, 1.6, '#ffd0c8'); } else if (m === 'daze') { fillEll(g, 0, 0, 2.6, 3, INK); } else stroke(g, m === 'calm' ? [[-3.4, -1.4], [3.8, -2.8]] : [[-4, 0], [-1.4, -2], [1.4, 0], [4, -2]], INK, 2.2); }
const penGlow = (m) => part(`up|glow|${m}`, [-14, -22, 14, 6], (g) => penFace(g, m));
const penWreck = () => part('up|wreck', [-36, -20, 36, 24], (g) => { g.fillStyle = INK; const pool = (d) => { g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, r = 1 + 0.18 * Math.sin(a * 5) + 0.1 * Math.sin(a * 8 + 1); g.lineTo(2 + Math.cos(a) * (24 * r + d), 9 + Math.sin(a) * (9 * r + d)); } g.fill(); }; pool(2.2); g.fillStyle = P0.body; pool(0);
  g.save(); g.translate(-11, 4); g.rotate(-1.15); g.beginPath(); g.rect(-20, -46, 40, 45); g.clip(); put(g, penBody('dead'), 0, 14); g.restore(); g.save(); g.translate(14, 5); g.rotate(-1.9); tPoly(g, [[-7, -9], [-3, -4], [0, -10], [4, -5], [7, -10], [7, 6], [-7, 6]], P0.body, L0, 4); tPoly(g, [[-7, 6], [7, 6], [1.6, 19], [-1.6, 19]], P0.nib, L0, 4); g.restore(); });
/** The line a pen has drawn so far, from A to B, w to each side. k = how much of it is there. Used by Red Pen and by the boss. */
function crossedOut(ctx, A, B, w, k, a = 1) {
  if (k <= 0 || a <= 0) return; const dx = B.x - A.x, dy = B.y - A.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, N = 14; ctx.globalAlpha *= a; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [c, q] of [[INK, w * 0.95 + 4], [P0.body, w * 0.95], ['#ff8a94', w * 0.18]]) { ctx.strokeStyle = c; ctx.lineWidth = q; for (const o of [-0.4, 0.4]) { ctx.beginPath(); for (let i = 0; i <= N; i++) { const u = i / N * k, j = o * w * (c === '#ff8a94' ? 1.25 : 1) + Math.sin(i * 1.9 + o * 5) * w * 0.09; const x = A.x + dx * u + nx * j, y = A.y + dy * u + ny * j; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke(); } } ctx.globalAlpha = 1;
}
/** The strike warning: the whole lane, dashes along its middle, and the pen's way. */
function strikeWarn(ctx, A, B, w, k, env) {
  const a = Math.atan2(B.y - A.y, B.x - A.x), D = Math.hypot(B.x - A.x, B.y - A.y); lane(ctx, A.x, A.y, a, D, w, k); ctx.setLineDash([12, 10]); ctx.lineDashOffset = env.motion ? -env.time * 40 : 0; stroke(ctx, [[A.x, A.y], [B.x, B.y]], '#ffd3d8', 2.2); ctx.setLineDash([]); ctx.lineDashOffset = 0; chevs(ctx, A.x, A.y, a, 26, D - 16, Math.max(44, D / 7), Math.min(1.2, w / 14)); arcs(ctx, A.x, A.y, 9, 0, Math.PI, SIGN.danger, 2.6);
}
const lineOf = (e) => ({ A: e.from || { x: e.x, y: e.y }, B: e.to || { x: e.x + Math.cos(e.facing || 0) * 240, y: e.y + Math.sin(e.facing || 0) * 240 } });
/** Where the nib is: on the line during 'strike' (hit-test the pen here), at its end when 'lifted', else at (x, y + 21 r / 15). */
export function penAt(e) { const s = stateOf(e, PEN_STATES), { A, B } = lineOf(e), q = s === 'strike' ? ease(progress(e, 0.5)) : 1; return s === 'strike' || s === 'lifted' ? { x: mix(A.x, B.x, q), y: mix(A.y, B.y, q) } : { x: e.x, y: e.y + PEN_L * (e.r || 15) / 15 }; }
function penPose(e, env) {
  const s = stateOf(e, PEN_STATES), z = (e.r || 15) / 15, t = e.t || 0, m = env.motion, T = env.time + (e.seed || 0), q = progress(e, { aim: 0.9, strike: 0.5 }[s] || 1), { A, B } = lineOf(e), d = s === 'aim' || s === 'strike' || s === 'lifted' ? (B.x >= A.x ? 1 : -1) : dirOf(e), o = { s, z, q, d, f: 'calm', a: -0.42 * d, x: e.x, y: e.y, up: m ? Math.abs(Math.sin(T * 4.4)) * 3 : 1 };
  if (s === 'aim') { o.f = 'yell'; o.a = mix(-0.42, -0.85, ease(q)) * d; o.x += m ? Math.sin(t * 48) * 1.2 : 0; o.up = 5 + 6 * q; }
  if (s === 'strike' || s === 'lifted') { const p = penAt(e); o.a = s === 'strike' ? -0.62 * d : -0.2 * d + (m ? Math.sin(t * 5) * 0.12 : 0); o.up = s === 'strike' ? (m ? Math.abs(Math.sin(t * 60)) * 1.4 : 0) : 15 + (m ? Math.sin(t * 5) * 2 : 0); o.f = s === 'strike' ? 'yell' : 'daze'; o.x = p.x + Math.sin(o.a) * PEN_L * z; o.y = p.y - Math.cos(o.a) * PEN_L * z; }
  if (s === 'hit') { o.f = 'hit'; o.a = 0.2 * d; o.up = 5; }
  return o;
}
const penFig = (ctx, o, fn) => at(ctx, o.x, o.y - o.up * o.z, o.a, o.z, o.z, fn);
/** aim, strike, lifted: e.from and e.to = the line { x, y }, e.width (13) = how far it reaches to each side. In 'strike' the pen is drawn at penAt(e), in 'lifted' above the line's end. */
export function drawPen(ctx, e, env) {
  const o = penPose(e, env), { s, z } = o, fl = !!e.flash, { A, B } = lineOf(e), w = e.width ?? 13; if (s === 'defeated') { put(ctx, penWreck(), e.x, e.y, z * (env.motion ? 1 + 0.2 * Math.exp(-(e.t || 0) * 9) : 1), fl); return; }
  if (s === 'strike') crossedOut(ctx, A, B, w, ease(o.q)); if (s === 'lifted') crossedOut(ctx, A, B, w, 1, clamp01(1 - (e.t || 0) * 1.4));
  shadow(ctx, o.x, o.y + PEN_L * z, (13 - o.up * 0.2) * z, 4.4 * z); penFig(ctx, o, () => { put(ctx, penBody(o.f), 0, 0, 1, fl); if (!fl && (o.f === 'calm' || o.f === 'yell')) pupils(ctx, P_EYES, 4.4, lookAt(e, env) - o.a, 1, o.f === 'yell' ? HOT : INK); });
}
export function drawPenTell(ctx, e, env) {
  const o = penPose(e, env), { s, z, q } = o, t = e.t || 0, { A, B } = lineOf(e), w = e.width ?? 13; if (s === 'defeated') return;
  if (s === 'aim') strikeWarn(ctx, A, B, w, q, env); if (s === 'strike') { ctx.globalAlpha = 0.35; lane(ctx, A.x, A.y, Math.atan2(B.y - A.y, B.x - A.x), Math.hypot(B.x - A.x, B.y - A.y), w, 0); ctx.globalAlpha = 1; crossedOut(ctx, A, B, w, ease(q)); } if (s === 'lifted') crossedOut(ctx, A, B, w, 1, clamp01(1 - t * 1.4) * 0.7);
  if (!e.flash) penFig(ctx, o, () => { ctx.globalAlpha = s === 'idle' || s === 'hit' ? DIM_LIFT + 0.1 : 0.85; put(ctx, penBody(o.f)); ctx.globalAlpha = 1; put(ctx, penGlow(o.f)); if (o.f === 'calm' || o.f === 'yell') pupils(ctx, P_EYES, 4.4, lookAt(e, env) - o.a, 1, o.f === 'yell' ? HOT : INK); });
  if (s === 'aim') warnMark(ctx, o.x + 26 * z * o.d, o.y - 34 * z, env, t, z); if (s === 'strike') { const p = penAt(e); for (const r of [13, 21]) arcs(ctx, p.x, p.y, r * z, Math.PI / 2 - o.d * 0.9, 0.5, SIGN.dust, 2.4); }   // the scratch of the pen, seen
  if (s === 'lifted') { stars(ctx, o.x, o.y - 46 * z - o.up, 14 * z, env, t, z); marks(ctx, o.x + 2 * o.d * z, o.y - 8 * z - o.up, 22 * z, 34 * z, env, t); }
}

// ======================================================================
// First Draft: an early sketch of you, one second late
// ======================================================================
export const DRAFT_STATES = ['walk', 'warn', 'dash', 'throw', 'hit', 'defeated'];
const D0 = COL.draft, LEAD = '#2a2230', LINE = '#6b6575';
/** A shape in pencil: paper fill, then the outline gone over twice. n = which of three drawings of it (the lines never sit still). */
function sketch(g, pts, n, fill = D0.fill, w = 1.9) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill(); for (let p = 0; p < 2; p++) { g.strokeStyle = p ? LINE : LEAD; g.lineWidth = p ? w * 0.6 : w; g.beginPath(); pts.forEach(([x, y], i) => { const a = x + (rnd(i + p * 40, n) - 0.5) * 2, b = y + (rnd(i + p * 40, n + 7) - 0.5) * 2; if (i) g.lineTo(a, b); else g.moveTo(a, b); }); g.closePath(); g.stroke(); } }
const oval = (x, y, rx, ry, n = 15) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * TAU) * rx, y + Math.sin(i / n * TAU) * ry]), hatch = (g, x, y, w, h, n, seed, c = LINE) => { g.strokeStyle = c; g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i < n; i++) { const u = x + w * i / (n - 1) + (rnd(i, seed) - 0.5) * 1.6; g.moveTo(u + 3, y); g.lineTo(u - 1, y + h); } g.stroke(); };
const tagSpr = () => part('ud|tag', [-4, -8, 34, 9], (g) => { g.fillStyle = INK; g.beginPath(); g.roundRect(-3, -7, 35, 15, 3); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(-1, -5, 31, 11, 2); g.fill(); 'V0.1'.split('').forEach((c, i) => { g.save(); g.translate([4, 12.4, 18.6, 24.6][i], 0.5); writeGlyph(g, c, D0.tag, 1.9, 1, 0.56); g.restore(); }); });
/** Head and body, seen from the front, standing up: the player is only ever seen from above. */
const draftBody = (m, n) => part(`ud|body|${m}|${n}`, [-26, -36, 30, 24], (g) => {
  sketch(g, [[9, 2], [21, 3], [20, 16], [10, 15]], n + 3, '#ddd6c6'); hatch(g, 12, 6, 7, 7, 4, n); sketch(g, oval(0, 9, 10, 11), n + 5); hatch(g, -6, 3, 12, 13, 6, n + 1); sketch(g, oval(0, -9, 12, 11.4), n);
  for (let i = 0; i < 9; i++) stroke(g, [[-10 + i * 2.5 + rnd(i, n) * 1.4, -14], [-9 + i * 2.4, -21 + Math.abs(i - 4) * 0.9 + rnd(i, n + 2) * 1.4]], i % 2 ? LINE : LEAD, 1.9); stroke(g, [[-20, -13.4 + rnd(n, 1)], [12, -14.6 + rnd(n, 2)]], LEAD, 2.8); draftFace(g, m, n);
  g.strokeStyle = LINE; g.lineWidth = 0.9; g.globalAlpha = 0.6; g.beginPath(); g.moveTo(0, -24); g.lineTo(0, 21); g.moveTo(-14, -9); g.lineTo(14, -9); g.stroke(); g.globalAlpha = 1;   // the construction lines nobody rubbed out
});
function draftFace(g, m, n) { if (m === 'dead' || m === 'hit') { eye(g, -5, -8, 3, m === 'hit' ? 'wince' : 'dead', 1, LEAD); eye(g, 4.6, -8.6, 2.4, m === 'hit' ? 'wince' : 'dead', -1, LEAD); } else { fillEll(g, -5, -8.4, 2.5, 3.2, LEAD); fillEll(g, 4.4, -9.2, 1.8, 2.3, LEAD); fillEll(g, -5.8, -9.4, 0.8, 0.9, '#fff'); if (m === 'mean') { stroke(g, [[-9.6, -13], [-2, -10.6]], LEAD, 1.9); stroke(g, [[8.6, -13.4], [2, -11.4]], LEAD, 1.9); } } stroke(g, m === 'mean' ? [[-5, -1.4], [-2, -3], [1, -1.2], [4, -3.4]] : [[-6, -3.4], [-2.6, 0.2 + rnd(n, 4)], [1, -0.4], [5, -4]], LEAD, 1.8); }
const draftCrump = () => spr('ud|ball', 26, (g) => { const p = Array.from({ length: 13 }, (_, i) => { const a = i / 13 * TAU, r = 15 + rnd(i, 5) * 5; return [Math.cos(a) * r, Math.sin(a) * r * 0.8 + 4]; }); sketch(g, p, 2); for (const [a, b, c, d] of [[-12, 0, -3, 6], [-3, 6, 8, -5], [8, -5, 14, 5], [-3, 6, 0, 15], [-8, -6, 2, -2]]) stroke(g, [[a, b], [c, d]], LINE, 1.6); g.save(); g.translate(0, 9); g.scale(0.9, 0.9); draftFace(g, 'dead', 1); g.restore(); });
const doodleBook = () => part('ud|book', [-9, -10, 9, 10], (g) => { sketch(g, [[-5.4, -7], [5.4, -6.4], [5, 7], [-5.8, 6.4]], 4); stroke(g, [[-3, -3], [3, 3.4]], D0.tag, 2); stroke(g, [[3, -3], [-3, 3]], D0.tag, 2); });
/** What it throws: a badly drawn book. q = { x, y, a, r (8), t }. The Tell goes after the lights. */
export function drawScrawl(ctx, q, env) { const z = (q.r || 8) / 8; at(ctx, q.x, q.y, (q.a || 0) + (env.motion ? (q.t ?? env.time) * 9 : 0), z, z, () => { put(ctx, shapeOf(doodleBook(), '_red', SIGN.danger, 2.2)); put(ctx, doodleBook()); }); }
export function drawScrawlTell(ctx, q, env) { ctx.globalAlpha = 0.8; drawScrawl(ctx, q, env); ctx.globalAlpha = 1; }
const COPY = ['walk', 'dash', 'throw'];
/** The thought: your last move, drawn badly. */
const bubble = (c) => part(`ud|think|${c}`, [-22, -20, 22, 28], (g) => { fillEll(g, -9, 23, 3.6, 3.2, INK); fillEll(g, -9, 23, 2, 1.7, '#fff'); fillEll(g, -5, 17, 5, 4.4, INK); fillEll(g, -5, 17, 3.3, 2.8, '#fff'); fillEll(g, 0, 0, 19, 16.4, INK); fillEll(g, 0, 0, 16.6, 14, '#fff'); if (c === 'throw') put(g, doodleBook(), 5, 0, 0.9); const R = SIGN.danger; if (c === 'throw') { stroke(g, [[-11, -3], [-5, -3]], R, 2.2); stroke(g, [[-12, 3], [-5, 3]], R, 2.2); } else { const n = c === 'dash' ? 2 : 1; stroke(g, [[-9, 0], [8, 0]], c === 'dash' ? R : LEAD, 3.4); for (let i = 0; i < n; i++) stroke(g, [[3 - i * 7, -6], [9 - i * 7, 0], [3 - i * 7, 6]], c === 'dash' ? R : LEAD, 3.4); } });
function draftPose(e, env) {
  const s = stateOf(e, DRAFT_STATES), z = (e.r || 14) / 14, t = e.t || 0, m = env.motion, T = env.time + (e.seed || 0), d = dirOf(e), q = progress(e, { warn: 1, dash: 0.35, throw: 0.4 }[s] || 1), o = { s, z, d, q, n: m ? Math.floor(T * 7) % 3 : 0, step: 0, f: 'calm', a: 0, sx: 1, sy: 1, y: 0, arm: [[-16, 10], [16, 10]], x: 0 };
  if (s === 'walk') { o.step = m ? Math.sin(T * 9) : 0.5; o.y = m ? -Math.abs(o.step) * 2.4 : 0; o.arm = [[-17, 9 + o.step * 3], [17, 9 - o.step * 3]]; }
  if (s === 'warn') { o.f = 'mean'; o.x = m ? Math.sin(t * 46) * 1.1 : 0; o.sy = 1 - 0.1 * q; o.sx = 1 + 0.06 * q; o.arm = [[-15, 2], [15, 2]]; }
  if (s === 'dash') { o.f = 'mean'; o.a = 0.3 * d; o.sx = 1.16; o.sy = 0.92; o.step = 1.5; o.arm = [[-18, -2], [-14 * d, 4]]; }
  if (s === 'throw') { o.f = 'mean'; const u = q < 0.3 ? -q / 0.3 : Math.min(1, (q - 0.3) / 0.15) * 2 - 1; o.a = 0.14 * u * d; o.arm = [[-15 * d, 9], [(6 + 16 * u) * d, -6 - (1 - Math.abs(u)) * 12]]; }
  if (s === 'hit') { o.f = 'hit'; o.a = -0.22 * d; o.arm = [[-18, -4], [18, -6]]; }
  return o;
}
function draftFig(ctx, e, o, fl) {
  at(ctx, e.x + o.x, e.y + o.y * o.z, o.a, o.z * o.sx, o.z * o.sy, () => {
    const line = (p, w = 2) => { for (const [c, q] of [[fl ? '#fff' : D0.fill, w + 3.6], [fl ? '#fff' : LEAD, w]]) stroke(ctx, p, c, q); };
    for (const u of [-1, 1]) line([[u * 4, 17], [u * 5 + u * o.step * 4, 26], [u * 5 + u * o.step * 4 + 4 * o.d, 26]]); o.arm.forEach(([x, y], i) => { const u = i ? 1 : -1; line([[u * 8, 5], [(u * 8 + x) / 2, (5 + y) / 2 + 2], [x, y]]); }); if (!fl && o.s === 'throw' && o.q < 0.45) at(ctx, o.arm[1][0], o.arm[1][1] - 5, 0.3, 1, 1, () => put(ctx, doodleBook()));
    put(ctx, draftBody(o.f, o.n), 0, 0, 1, fl); if (!fl) { stroke(ctx, [[11, -15], [17, -21]], LEAD, 1.3); at(ctx, 17, -23, -0.12, 1, 1, () => put(ctx, tagSpr())); }
  });
}
/** facing = the way it dashes or throws. warn: e.copy = 'walk' | 'dash' | 'throw' (what you did a second ago), e.range (110) = how far the copied dash or throw goes (0 or walk: no line). */
export function drawDraft(ctx, e, env) {
  const o = draftPose(e, env), { s, z } = o, fl = !!e.flash, a = e.facing || 0; if (s === 'defeated') { shadow(ctx, e.x, e.y + 17 * z, 18 * z, 5 * z); put(ctx, draftCrump(), e.x, e.y, z * (env.motion ? 1 + 0.4 * Math.exp(-(e.t || 0) * 8) : 1), fl); return; }
  shadow(ctx, e.x, e.y + 26 * z, 15 * z, 4.6 * z); if (s === 'dash') for (const i of [2, 1]) { ctx.globalAlpha = 0.5 - i * 0.16; put(ctx, draftBody('mean', i), e.x - Math.cos(a) * 17 * i * z, e.y - Math.sin(a) * 17 * i * z, z); ctx.globalAlpha = 1; } draftFig(ctx, e, o, fl);
}
export function drawDraftTell(ctx, e, env) {
  const o = draftPose(e, env), { s, z, q } = o, a = e.facing || 0, t = e.t || 0, c = COPY.includes(e.copy) ? e.copy : 'dash'; if (s === 'defeated') return;
  if (s === 'warn' && c !== 'walk' && (e.range ?? 110) > 0) { const D = e.range ?? 110; lane(ctx, e.x, e.y, a, D, (c === 'dash' ? 14 : 7) * z, q, 18 * z); chevs(ctx, e.x, e.y, a, 36 * z, D - 12, 28, c === 'dash' ? 0.75 : 0.5); }
  if (s === 'dash') for (const w of [-9, 0, 9]) { const p = (u) => [e.x - Math.cos(a) * u * z - Math.sin(a) * w * z, e.y - Math.sin(a) * u * z + Math.cos(a) * w * z]; stroke(ctx, [p(26), p(w ? 48 : 62)], INK, 5); stroke(ctx, [p(26), p(w ? 48 : 62)], D0.fill, 2); }
  if (!e.flash) { ctx.globalAlpha = 0.66; draftFig(ctx, e, o, false); ctx.globalAlpha = 1; }
  if (s === 'warn') { const x = e.x - 25 * z * o.d, y = e.y - 50 * z; put(ctx, bubble(c), x, y, z * (env.motion ? 1 + 0.4 * Math.exp(-t * 9) : 1)); ctx.lineCap = 'butt'; ctx.strokeStyle = c === 'walk' ? LEAD : SIGN.danger; ctx.lineWidth = 3.4 * z; ctx.beginPath(); ctx.arc(x, y, 21.5 * z, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.02, q)); ctx.stroke(); ctx.lineCap = 'round'; }   // the ring fills in the second it is late by
}

// ======================================================================
// The place: theme, floor and shelf dressing, cover, spine, chapter pictures
// ======================================================================
/** Same shape as an entry of THEMES in themes.js. The inside is a real library, inked and washed: sepia boards, a green rug, many-coloured books. */
export const UNWRITTEN_THEME = {
  act: 1, name: 'The Unwritten',
  floor: { kind: 'planks', rugLine: '#c9a94e' },
  shelf: { shadow: '#1b1626', body: '#4f4330', top: '#84744f', face: '#15111c', faceLine: 'rgba(240,232,210,0.16)', inside: '#0f0c15', end: '#857757', rim: '#d8cfe6' },
  books: ['#4b7fa8', '#4a8a63', '#b08d3c', '#5f5aa0', '#2f8f86', '#8a97a8', '#3f6a8f', '#7d9a5a', '#cfc7b0', '#4a5f86', '#8f8a5a', '#5d7d88'],
  lamp: { base: '#1b1626', bulb: '#fffbe8', glow: 'rgba(232,226,200,0.46)', brass: '#7f7a86', brassHi: '#c9c4d2', halo: 'rgba(245,240,220,0.3)' },
  wall: '#0c0912',
};
export const UNWRITTEN_WING = { floorHue: 34, rug: '#1f5a50' };
/** Paint over the finished floor while the background is built (once per room): pen lines along the boards, hatching, a few blots. The inside is a drawing too. */
export function paintFloor(g, w, h, seed = 1) {
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.lineCap = 'round'; g.strokeStyle = '#120b16';
  for (let j = 0; j * 18 < h; j++) { g.globalAlpha = 0.5; g.lineWidth = 1.7; g.beginPath(); for (let x = 0; x <= w; x += 30) { const y = j * 18 + 1.3 * Math.sin(x * 0.03 + j * 2) + 0.7 * Math.sin(x * 0.11 + j); if (x) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
  for (let i = 0; i < w * h / 9000; i++) { const x = rnd(i, seed) * w, y = Math.floor(rnd(i, seed + 1) * h / 18) * 18, n = 4 + (rnd(i, 3) * 6 | 0); g.globalAlpha = 0.34; g.lineWidth = 1.2; g.beginPath(); for (let k = 0; k < n; k++) { g.moveTo(x + k * 5, y + 3); g.lineTo(x + k * 5 - 6, y + 15); } g.stroke(); }
  for (let i = 0; i < w * h / 90000; i++) { const x = rnd(i, seed + 7) * w, y = rnd(i, seed + 8) * h, r = 4 + rnd(i, 9) * 8; fillEll(g, x, y, r, r * 0.8, '#120b16'); for (let k = 0; k < 5; k++) fillEll(g, x + Math.cos(k * 1.3 + i) * r * 1.7, y + Math.sin(k * 1.3 + i) * r * 1.4, 1.4, 1.3, '#120b16'); } g.restore(); g.globalAlpha = 1;
}
/** Go over a finished shelf in pen: a double outline that misses the corners, and hatching on the dark side. Inside its own rectangle, 2 px over. */
export function paintShelf(g, x, y, w, h, seed = 1) {
  g.save(); g.lineCap = 'round'; const s = x + y * 1.7 + seed; for (const [c, lw, o] of [['#120b16', 4, 0], [UNWRITTEN_THEME.shelf.rim, 1.4, 1.6]]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); for (const [a, b, u, v, i] of [[x, y, x + w, y, 1], [x + w, y, x + w, y + h, 2], [x + w, y + h, x, y + h, 3], [x, y + h, x, y, 4]]) { const ux = Math.sign(u - a), uy = Math.sign(v - b), d = -uy * o, e = ux * o; g.moveTo(a + d - ux * 2, b + e - uy * 2); g.quadraticCurveTo((a + u) / 2 + d + (rnd(s, i) - 0.5) * 3 * Math.abs(uy), (b + v) / 2 + e + (rnd(s, i) - 0.5) * 3 * Math.abs(ux), u + d + ux * 2, v + e + uy * 2); } g.stroke(); }
  g.beginPath(); g.rect(x, y, w, h); g.clip(); g.strokeStyle = 'rgba(12,8,18,0.5)'; g.lineWidth = 1.3; g.beginPath(); if (w >= h) for (let i = 0; i < w / 7; i++) { g.moveTo(x + i * 7 + 5, y + h - 11); g.lineTo(x + i * 7, y + h); } else for (let i = 0; i < h / 7; i++) { g.moveTo(x + w - 11, y + i * 7 + 5); g.lineTo(x + w, y + i * 7); } g.stroke(); g.restore();
}
