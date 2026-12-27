// The Unwritten (book 7, the last) art: The Ghostwriter, Typos, Red Pen, Blot, First Draft, the floor that draws itself, theme, cover, spine, chapters.
//
// CONTRACT (everything the game needs to know)
// Every monster:  drawX(ctx, e, env), then drawXTell(ctx, e, env) with the same e AFTER renderLights() (eyes, pale rims, warnings, words, "hit this now")
//   e   = { x, y, r, state, t, k, facing, flash, seed }   x, y = hitbox centre in world px · r = hitbox radius (art scales with it) · seed = any number (optional)
//         state = one of the lists below (unknown -> the first one) · t = seconds since the state began · k = 0..1 progress of a timed state (left out: a default length is used)
//         facing = angle in radians · flash = true while the white hit flash shows
//   env = { time, motion, look }   time = game seconds · motion = false for reduced motion · look = { x, y } the player: the pupils follow it, and every danger area leaves a clear window of 27 px round it (optional)
// The art never moves a hitbox and never reads or changes game state. It only writes e._dir (which way the figure is flipped). Reaches and radii are inputs, in world px.
//
// | draw              | default r | size at that r | states, and what the game must supply
// | drawGhostwriter   | 50        | 165 x 203 (GHOST_SCALE 0.75), arms and quill beyond | GHOST_STATES: idle write(k) alive(k) warnStrike(k) strike(k) warnErase(k) erase(k) rewrite(k) borrow(k) hit open defeated(k) reveal(k)
// |                   |           |                | e.phase 1..3 (clean page, corrected in red, torn; in 'rewrite' the NEW phase) · open = "hit it now"
// |                   |           |                | write: e.word, e.at { x, y } its middle (default x, y + 95), letters 34 apart, e.gone [bool] = shot away. ghostLettersAt(e, env) = where each one is: hit-test those
// |                   |           |                | alive: e.cast (or e.word) = what is coming; it hits when k = 1. The letters are pictures, the game sends the pages: drawLetterPage(ctx, { x, y, vx, vy, ch, r (9), t }, env) and drawLetterPageTell
// |                   |           |                |   RAIN: e.targets [{ x, y, r (32) }] · WALL: e.row { y, dir 1 | -1, gap, gapAt }, e.from, e.to { x } = its ends, letters 24 apart; the gap is marked in blue
// |                   |           |                |   SPIN: e.spin { safe: angle, half } = the quiet wedge, marked in blue; warns for its first second (e.warn), then only the red area and the wedge while the letters fly
// |                   |           |                | warnStrike + strike: e.from, e.to, e.width (22) to each side · warnErase + erase: e.target { x, y, r (80) }; set those cells to 'fading', then 'erased'
// |                   |           |                | borrow: e.borrow 'inkmaw' | 'clock', e.at, e.size (72): drawn in to k 0.4, gone at 1. inkmaw: drawn at e.at, dives, comes up out of e.target { x, y, r (60) } and hits at k = 0.7 · clock: e.sweep { x, y, len, bob, from, to } (screen angles), swings k 0.55 to 0.85
// |                   |           |                | reveal: x, y = where it ends up standing. Notes 0..0.18, held to 0.63 (e.note = two short lines), rises 0.63..0.88, off the page at 1
// |                   |           |                | EXACT BOX at r 50, px from e.x, e.y (left, top, right, bottom; quill, rim and bobbing included, all phases, motion on and off):
// |                   |           |                |   arms raised: alive -85, -153, 86, 129 · borrow after k 0.45 -85, -145, 86, 128 · idle -99, -94, 86, 132 · write (a 4-letter word) -79, -88, 142, 128 · rewrite -79, -130, 86, 134
// |                   |           |                |   hit -100, -130, 87, 134 · open -58 to 125 high, -221 to 92 wide (the dropped quill lies on the left; he is about -90 to 92) · strikes and erasing: the arm reaches to its target
// |                   |           |                | Draw him BEFORE the player. In the Tell every warning is painted over his body, arms and quill, and body and warnings leave the window round env.look
// | drawTypos         | 13        | 30 a letter    | TYPO_STATES: loose drift(k) warn(k) active(k) hit defeated(k). Pass the whole crew. Harmless until the word is done. e.word 3 to 6 letters · e.kind 'BITE' (e.line), 'BLOT' (e.mark), 'BANG' (e.line), or e.reach = a radius
// |                   |           |                |   e.letters [{ x, y, a, gone, flash }] = your own places; left out, typoLettersAt(e, env) says where they are
// | drawPen           | 15        | 34 x 78        | PEN_STATES: idle aim(k) strike(k) lifted hit defeated(k). e.from, e.to, e.width (13) to each side · penAt(e) = the nib: hit-test it in 'strike'. Take the crossed cells out of the floor
// | drawBlot          | 18        | 48 x 44        | BLOT_STATES: big split(k) small hidden rise(k) hit defeated(k). small = the same at a smaller r (10) · split: e.to [{ x, y }] x 3, blotSplitAt(e, i) = where each child is
// |                   |           |                |   e.pool { x, y, r (30) } = the ink it hides in · hidden = only the eyes show · rise = the warning before it comes out
// | drawDraft         | 14        | 52 x 60        | DRAFT_STATES: walk warn(k) dash throw(k) hit defeated(k). warn: e.copy 'walk' | 'dash' | 'throw', e.range (110) along facing
// |                   |           |                |   throw: the book itself is drawScrawl(ctx, { x, y, a, r (8), t }, env) and drawScrawlTell
//
// THE FLOOR   const f = makeFloor({ w, h, cell, cols, rows, shelves }) once a room; s = { step: Uint8Array of CELL.x, k: 0..1 of each cell's 'drawing' or 'fading' }, any mask, row by row
//   drawFloor(ctx, f, s, env)      right after the finished background (the whole library, inked), before pages, pickups and figures: it lays the paper over what is not there
//   drawFloorTell(ctx, f, s, env)  AFTER renderLights(), before the monsters' tells: the blue pencil edge, boards on their way, a thin dusty-red line and light hatching round a patch that is about to go
//   step and k are ink.state and ink.k of src/ink.js. blank = harmless paper · erased = a hole through the page: dark, with a torn pale edge. Only cells whose step changed (and their neighbours) are painted again; k costs no repaint
//   drawEraserNoise(ctx, x, y, noise, env)   HUD sign, 48 x 70, top left at x, y
//
// THE PLACE   UNWRITTEN_THEME (same shape as an entry of THEMES; floor.kind 'planks') · UNWRITTEN_WING { floorHue, rug } · CHAPTERS [{ id, name }]
//   paintFloor(g, w, h, seed) over the finished floor and paintShelf(g, x, y, w, h, seed) over each finished shelf, once, while the background is built; pencil shelves come with the paper
//   drawCover / drawSpine(ctx, x, y, w, h)   drawChapter(ctx, i 0..4, x, y, w, h)   registerArt('unwritten', UNWRITTEN_ART) hands them to src/art/shelf.js
//
// SOUND  every sound shows: the scratching pen = small arcs at the nib · rubbing = strokes and crumbs, on the floor and in the HUD sign
// REDUCED MOTION  the floor still changes, because the rules change it. Wobble, crumbs, moving dashes and bobbing stop
//
// COST (drawImage per frame, body + tell; the limits are asserted in test/art-unwritten.test.js). Every sprite is drawn once, on first use, and kept.
//                        sprites   memory    most   mean        (sprites and memory include the white flash; the boss's only for its first phase)
//   The Ghostwriter      57         8.1 MB   40     26.2        (91 sprites with all three phases, both borrowed bosses and any word; 44 in a frame with 9 falling letters)
//   Typos, three words   42         1.3 MB   35     24.9
//   60 flying letters     -          -    120    120          (and 60 short strokes)
//   Red Pen              20         1.3 MB   13      6.5
//   Blot                 16         1.1 MB   30     12.1        (30 only while it splits)
//   First Draft          13         1.2 MB    8      4.6
//   the floor, a room    21        23   MB    26     20          Sheets the size of the room, in tiles; only the used blocks are copied. Make a new one for each room and drop the old
//   cover, spine, 5 chapters 7      9.5 MB    1      1   each   (menus only)

import { TAU, INK, LIGHT, SS, spr, white, cacheGet, cacheSet, toon, tEll, tBox, tPoly, fillEll, stroke, eyeWhite, pupilSprite, dark, light } from '../toon.js';

/** Body colours: ink-black (always with the pale RIM round it), paper, or an enemy hue. Asserted in the test, with the floor and paper contrast. */
export const COL = {
  ghost: { ink: '#1d1626', fold: '#45424e', page: '#fff8e8', quill: '#e0243c', shaft: '#ffd0c8' },
  typo: { ink: '#1a1218', word: '#e0243c' },
  pen: { body: '#e0243c', cap: '#ff6b6b', nib: '#f3d9b0' },
  blot: { ink: '#1a1218', iris: '#e0243c' },
  draft: { fill: '#f6f1e4', tag: '#e0243c' },
};
/** The pale outline every ink-black figure wears, so it reads on the dark inked floor. */
export const RIM = '#d9cdf2';
/** Signs drawn over the dark. danger = "will hit here", open = "hit this now". */
export const SIGN = { danger: '#ff4d5e', eye: '#fff0ea', open: '#ffffff', dust: '#ffd9a0' };
/** The floor. paper = lit page (a tired grey-cream, so a lamp never makes it glare) · edge = blue pencil: the line you can stand behind · fade = "this bit is going" · hole, side, torn = where the eraser went right through the page: the dark below, the thickness of the paper, its torn edge. */
export const FLOOR = { paper: '#cbc4b4', pencil: '#3a3642', rule: '#6f7f9c', margin: '#a8505a', edge: '#cfe0ff', fade: '#d98088', ink: '#140a08', hole: '#07050d', side: '#8a8069', torn: '#fff1cf' };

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
  ctx.fillStyle = 'rgba(255,77,94,0.09)'; ctx.beginPath(); path(1); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = SIGN.danger; ctx.lineWidth = 2.6; ctx.stroke();
  if (k > 0.02) { ctx.fillStyle = 'rgba(255,77,94,0.24)'; ctx.beginPath(); path(k); ctx.fill(); }
}
/** Danger areas leave a clear round window over env.look (the player), so whoever stands in one is never tinted or lined over. Set by every Tell. */
let look = null; const CLEAR = 27, seeFor = (env) => { look = env.look || null; };
function spare(ctx, fn, near = true) { if (!look || !near) { fn(); return; } ctx.save(); ctx.beginPath(); ctx.rect(look.x - 3000, look.y - 3000, 6000, 6000); ctx.moveTo(look.x + CLEAR, look.y); ctx.arc(look.x, look.y, CLEAR, 0, TAU); ctx.clip('evenodd'); fn(); ctx.restore(); }
const ringArea = (ctx, x, y, r, k) => spare(ctx, () => at(ctx, x, y, 0, 1, 1, () => area(ctx, (q) => ctx.arc(0, 0, r * q, 0, TAU), k)), look && Math.hypot(look.x - x, look.y - y) < r + CLEAR + 4);
/** A lane from (x, y) along a, R long and w to each side, filling as k goes to 1. */
function lane(ctx, x, y, a, R, w, k, from = 0) { const u = look ? (look.x - x) * Math.cos(a) + (look.y - y) * Math.sin(a) : 0, v = look ? (look.y - y) * Math.cos(a) - (look.x - x) * Math.sin(a) : 0, b = CLEAR + 4; spare(ctx, () => at(ctx, x, y, a, 1, 1, () => area(ctx, (q) => ctx.roundRect(from, -w, Math.max(1, (R - from) * q), w * 2, Math.max(0, Math.min(w, (R - from) * q / 2))), k)), look && u > from - b && u < R + b && Math.abs(v) < w + b); }
function chevs(ctx, x, y, a, d0, d1, step, s = 0.8) { for (let d = d0; d <= d1; d += step) at(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, a, 1, 1, () => put(ctx, chev(), 0, 0, s)); }
/** Two small pen or eraser arcs: a sound you can see. */
function arcs(ctx, x, y, r, a, half, col, w) { ctx.lineCap = 'round'; for (const [c, n] of [[INK, w + 3.6], [col, w]]) { ctx.strokeStyle = c; ctx.lineWidth = n; ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), a - half, a + half); ctx.stroke(); } }
/** How strongly pale or coloured parts are drawn again over the dark. */
const DIM_LIFT = 0.42;

// ======================================================================
// The drawn floor: inked library inside the line, blank paper outside it
// ======================================================================
/** Cell states, the same numbers as INK_STATES in src/ink.js. 'blank' = paper: harmless, it is drawn as you come near. 'erased' = a hole. */
export const CELL = { blank: 0, drawing: 1, inked: 2, fading: 3, erased: 4 };
/** Is there finished floor here? (Walking is the rules' business: src/ink.js lets you onto 'drawing' too.) */
export const canStand = (step) => step === CELL.inked || step === CELL.fading;
const FD = 1.5, PD = 1;   // px per world px: the sheet with the edge, and the plain paper under it
/** Once per room. room = { w, h, cell, cols, rows, shelves: [{ x, y, w, h }] }; shelves outside the ink are drawn as pencil outlines. */
export function makeFloor(room) { const n = room.cols * room.rows; return { ...room, shelves: room.shelves || [], last: new Uint8Array(n).fill(255), at: new Float32Array(n).fill(-9), was: new Uint8Array(n), paper: null, tiles: null, runs: null }; }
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
  const had = []; for (let i = 0; i < N.length * 2; i++) { const x = 150 + rnd(i, seed + 30) * (w - 260), y = 40 + rnd(i, seed + 31) * (h - 80); const l0 = N[i % N.length].length * 7; if (!free(x, y, l0) || had.some(([a, b, c]) => Math.abs(a - x) < c + l0 && Math.abs(b - y) < 34)) continue; had.push([x, y, l0]); note(N[i % N.length], x, y, 0.72, (rnd(i, 32) - 0.5) * 0.3); if (i % 3 === 0) { const l = N[i % N.length].length * 5.4; pencilLine(g, x - l, y + 3, x + l, y - 3, i, 0.6, 1.6); } }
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
function ticks(g, f, inside, cells, len) { g.beginPath(); outline(f, inside, cells, null, (p, s) => { for (const i of p.length > 3 ? [1, 4] : [1]) { const [x, y, nx, ny] = p[i], [a, b] = wob(x, y), l = len * (0.6 + 0.8 * rnd(x * 0.3 + y)), o = 3 * Math.sign(len); g.moveTo(a + nx * s * o, b + ny * s * o); g.lineTo(a + nx * s * (o + l), b + ny * s * (o + l)); } }); g.stroke(); }
/** Bring the two sheets up to date: only the cells that changed, and the ones they touch, are painted again. */
function bake(f, st, env) {
  const W = f.w, H = f.h, sheet = (x, y, w, h, d) => { const c = document.createElement('canvas'); c.width = Math.ceil(w * d); c.height = Math.ceil(h * d); const g = c.getContext('2d'); g.scale(d, d); g.translate(-x, -y); g.lineJoin = g.lineCap = 'round'; return c; };
  if (!f.paper) {   // the two sheets are in tiles, because the browser copies a whole canvas after any change to it. Each tile has one cell to spare on its right and bottom, for the overlap in copy()
    f.paper = sheet(0, 0, W, H, PD); paintPaper(f.paper.getContext('2d'), W, H, f.shelves, 1); f.tiles = [];
    for (let y0 = 0; y0 < f.rows; y0 += TILE) for (let x0 = 0; x0 < f.cols; x0 += TILE) { const x1 = Math.min(f.cols - 1, x0 + TILE), y1 = Math.min(f.rows - 1, y0 + TILE), x = x0 * f.cell, y = y0 * f.cell, w = Math.min(W, (x1 + 1) * f.cell) - x, h = Math.min(H, (y1 + 1) * f.cell) - y; f.tiles.push({ x0, y0, x1, y1, x, y, w, h, body: sheet(x, y, w, h, FD), edge: sheet(x, y, w, h, FD) }); }
  }
  const dirty = []; for (let i = 0; i < f.last.length; i++) if (f.last[i] !== st[i]) dirty.push(i); if (!dirty.length) return;
  for (const i of dirty) { f.was[i] = f.last[i] === 255 ? st[i] : f.last[i]; f.at[i] = f.last[i] === 255 ? -9 : env.time; f.last[i] = st[i]; }
  // one box per changed patch: clear it, clip to it once, paint every outline that passes through it as one joined line
  const S = f.last, C = f.cell, is = (fn) => (x, y) => fn(S[y * f.cols + x]), stand = is(canStand), solid = is((s) => canStand(s) || s === CELL.erased), hole = is((s) => canStand(s) || s === CELL.drawing), fading = is((s) => s === CELL.fading), coming = is((s) => s === CELL.drawing), gone = is((s) => s === CELL.erased);
  for (const [a0, b0, a1, b1] of patches(f, dirty)) for (const T of f.tiles) {
    const x0 = Math.max(a0, T.x0), y0 = Math.max(b0, T.y0), x1 = Math.min(a1, T.x1), y1 = Math.min(b1, T.y1); if (x0 > x1 || y0 > y1) continue;
    const X = x0 * C, Y = y0 * C, BW = Math.min(W, (x1 + 1) * C) - X, BH = Math.min(H, (y1 + 1) * C) - Y, cells = []; for (let y = Math.max(0, y0 - 1); y <= Math.min(f.rows - 1, y1 + 1); y++) for (let x = Math.max(0, x0 - 1); x <= Math.min(f.cols - 1, x1 + 1); x++) cells.push([x, y]);
    const has = (fn) => cells.some(([x, y]) => fn(x, y)), open = (c) => { const g = c.getContext('2d'); g.save(); g.beginPath(); g.rect(X, Y, BW, BH); g.clearRect(X, Y, BW, BH); g.clip(); return g; }, shape = (g, fn) => { g.beginPath(); outline(f, fn, cells, (p) => poly(g, p, true), null); }, cut = (g, fn) => { g.globalCompositeOperation = 'destination-out'; fn(); g.globalCompositeOperation = 'source-over'; };
    const holes = has(gone), line = (g, fn, list) => { linePath(g, f, fn, cells); for (const [c, w] of list) { g.strokeStyle = c; g.lineWidth = w; g.stroke(); } };
    let g = open(T.body); g.drawImage(f.paper, X * PD, Y * PD, BW * PD, BH * PD, X, Y, BW, BH);
    if (has(solid)) { g.strokeStyle = FLOOR.pencil; g.lineWidth = 1.8; g.globalAlpha = 0.75; ticks(g, f, solid, cells, 9); g.globalAlpha = 0.2; line(g, solid, [['#2a2230', 13]]); g.globalAlpha = 1; }
    if (has(hole)) cut(g, () => { shape(g, hole); g.fill(); g.lineWidth = 0.8; g.stroke(); });
    if (holes) { shape(g, gone); g.fillStyle = FLOOR.side; g.fill(); g.save(); g.clip(); g.translate(0, 8); shape(g, gone); g.fillStyle = FLOOR.hole; g.fill(); g.lineWidth = 1; g.strokeStyle = FLOOR.hole; g.stroke(); g.restore(); }   // straight through the page: its thickness, then the dark
    if (has(solid)) line(g, stand, [[FLOOR.ink, 5]]); g.restore();
    g = open(T.edge);
    if (has(solid)) { g.globalAlpha = 0.13; line(g, solid, [[FLOOR.edge, 30]]); g.globalAlpha = 1; cut(g, () => { shape(g, solid); g.fill(); g.lineWidth = 0.8; g.stroke(); });   // a breath of light on the paper side only
      g.strokeStyle = FLOOR.edge; g.globalAlpha = 0.6; g.lineWidth = 1.7; ticks(g, f, solid, cells, 9); g.globalAlpha = 1; line(g, solid, [[INK, 6.6], [FLOOR.edge, 2.8]]); }
    if (has(coming)) { g.setLineDash([5, 6]); g.globalAlpha = 0.8; line(g, coming, [[FLOOR.edge, 2]]); g.globalAlpha = 1; g.setLineDash([]); }
    // both quieter than any attack: one thin line round the whole patch
    if (has(fading)) { cut(g, () => line(g, fading, [[INK, 7]])); line(g, fading, [['rgba(20,10,8,0.7)', 4.4], [FLOOR.fade, 1.9]]); }
    if (holes) { cut(g, () => { shape(g, gone); g.fill(); g.lineWidth = 7; g.stroke(); }); shape(g, gone); g.fillStyle = 'rgba(7,5,13,0.55)'; g.fill(); g.save(); g.clip(); g.globalAlpha = 0.5; g.translate(0, 5); line(g, gone, [[FLOOR.side, 4]]); g.restore(); line(g, gone, [['rgba(20,10,8,0.7)', 4.2], [FLOOR.torn, 1.7]]); }
    g.restore();
  }
  mark(f, S); f.ver = (f.ver || 0) + 1;
}
/** The changed cells as a few boxes [x0, y0, x1, y1], one cell of margin round them; boxes that touch become one if that wastes little. */
function patches(f, dirty) {
  const B = []; for (const i of dirty) { const [x, y] = xy(f, i); let b = [Math.max(0, x - 1), Math.max(0, y - 1), Math.min(f.cols - 1, x + 1), Math.min(f.rows - 1, y + 1)];
    for (let j = 0; j < B.length; j++) { const o = B[j], u = [Math.min(b[0], o[0]), Math.min(b[1], o[1]), Math.max(b[2], o[2]), Math.max(b[3], o[3])], size = (q) => (q[2] - q[0] + 1) * (q[3] - q[1] + 1); if (size(u) <= size(b) + size(o)) { b = u; B.splice(j, 1); j = -1; } } B.push(b); }
  return B;
}
/** Which blocks of BLOCK x BLOCK cells have anything on each sheet: only those are copied each frame. Inside the inked floor both sheets are empty. */
const BLOCK = 4, TILE = 12;
function mark(f, S) {
  const N = Math.ceil(f.cols / BLOCK), M = Math.ceil(f.rows / BLOCK); f.runs = { body: [], edge: [] };
  const busy = (bx, by, sheet) => { const x0 = bx * BLOCK - 1, y0 = by * BLOCK - 1; let a = -1; for (let y = Math.max(0, y0); y <= Math.min(f.rows - 1, y0 + BLOCK + 1); y++) for (let x = Math.max(0, x0); x <= Math.min(f.cols - 1, x0 + BLOCK + 1); x++) { const v = S[y * f.cols + x]; if (a < 0) a = v; else if (v !== a) return true; } return sheet === 'body' ? a === CELL.blank || a === CELL.erased : a === CELL.erased; };
  for (const sheet of ['body', 'edge']) { let above = []; for (let y = 0; y < M; y++) { const row = []; for (let x = 0; x < N; x++) if (busy(x, y, sheet)) { const l = row.at(-1); if (l && l[2] === x - 1) l[2] = x; else row.push([x, y, x, y]); } const next = []; for (const q of row) { const o = above.find((v) => v[0] === q[0] && v[2] === q[2]); if (o) { o[3] = y; next.push(o); } else { f.runs[sheet].push(q); next.push(q); } } above = next; } }
}
/** The canvas's scale and whole-pixel offset, or null (turned view, test stubs): then the tiles are scaled straight on as before. */
function upright(ctx) { const m = ctx.getTransform?.(); return m && m.a > 0 && !m.b && !m.c && ctx.canvas?.width > 4 ? { s: m.a, x: Math.round(m.e), y: Math.round(m.f) } : null; }
/** The runs of one sheet, tile by tile. `lap`: a pixel of overlap where blocks meet, so no seam shows. */
function pieces(f, sheet, lap, fn) {
  const C = f.cell; for (const [a, b, u, v] of f.runs[sheet]) for (const T of f.tiles) {
    const x0 = Math.max(a * BLOCK, T.x0), y0 = Math.max(b * BLOCK, T.y0), x1 = Math.min((u + 1) * BLOCK, T.x0 + TILE), y1 = Math.min((v + 1) * BLOCK, T.y0 + TILE); if (x0 >= x1 || y0 >= y1) continue;
    const x = x0 * C, y = y0 * C, w = Math.min(f.w, x1 * C + lap) - x, h = Math.min(f.h, y1 * C + lap) - y; if (w > 0 && h > 0) fn(T, x, y, w, h);
  }
}
const blit = (g, T, sheet, x, y, w, h) => g.drawImage(T[sheet], (x - T.x) * FD, (y - T.y) * FD, w * FD, h * FD, x, y, w, h);
/** Scaling the tiles every frame was the dearest thing in the room, so they are put together once per change at screen size and copied pixel for pixel. */
function copy(ctx, f, sheet, lap) {
  if (!f.runs[sheet].length) return;
  const at = upright(ctx); if (!at) return pieces(f, sheet, lap, (T, x, y, w, h) => blit(ctx, T, sheet, x, y, w, h));
  const s = at.s, q = (f.screen ||= {})[sheet] ||= { canvas: document.createElement('canvas') };
  if (q.ver !== f.ver || q.s !== s) {
    if (q.s !== s) { q.canvas.width = Math.ceil(f.w * s); q.canvas.height = Math.ceil(f.h * s); }
    const g = q.canvas.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, q.canvas.width, q.canvas.height); g.setTransform(s, 0, 0, s, 0, 0);
    pieces(f, sheet, lap, (T, x, y, w, h) => blit(g, T, sheet, x, y, w, h)); q.ver = f.ver; q.s = s;
  }
  const C = f.cell * BLOCK * s, W = q.canvas.width, H = q.canvas.height;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.beginPath();
  for (const [a, b, u, v] of f.runs[sheet]) { const x = Math.floor(a * C), y = Math.floor(b * C); ctx.rect(at.x + x, at.y + y, Math.ceil((u + 1) * C + lap * s) - x, Math.ceil((v + 1) * C + lap * s) - y); }
  ctx.clip(); ctx.drawImage(q.canvas, at.x, at.y); ctx.restore();   // one copy through the runs: nothing is laid twice, the empty middle is skipped
}
/** Give the sheets' memory back when the room is left. */
export function freeFloor(f) { for (const c of [f.paper, ...Object.values(f.screen || {}).map((q) => q.canvas)]) if (c) c.width = c.height = 0; f.screen = null; }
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
  if (any) { ctx.save(); ctx.beginPath(); each(f, s.step, CELL.drawing, (i) => stillPaper(ctx, f, i, K(i))); ctx.fillStyle = f.sheet || (f.sheet = ctx.createPattern?.(f.paper, 'no-repeat') || FLOOR.paper); ctx.fill(); ctx.restore(); }   // PD is 1: the pattern lies exactly on the paper
  copy(ctx, f, 'body', 1);
}
const crumb = () => part('uf|crumb', [-7, -5, 7, 5], (g) => { g.fillStyle = INK; g.beginPath(); g.roundRect(-5.4, -3, 10.8, 6, 3); g.fill(); g.fillStyle = '#e4e0ea'; g.beginPath(); g.roundRect(-4, -1.7, 8, 3.4, 1.7); g.fill(); });
/** AFTER renderLights(), before the monsters' tells: the edge, boards on their way, and cells that are about to go. */
export function drawFloorTell(ctx, f, s, env) {
  if (!f.tiles) return; const m = env.motion, C = f.cell, st = s.step, K = (i) => clamp01(s.k ? s.k[i] : 0.5); ctx.globalAlpha = 0.92; copy(ctx, f, 'edge', 0); ctx.globalAlpha = 1; ctx.lineCap = 'round';
  // about to go: light pencil strokes cross the patch out, more of them the closer it is. Quieter than any attack
  let n = 0; ctx.beginPath(); each(f, st, CELL.fading, (i) => { n++; const [cx, cy] = xy(f, i), q = Math.min(4, Math.ceil(K(i) * 4 + 0.001)), x = cx * C, y = cy * C; for (let a = 0; a < q; a++) { const o = [0, 2, 1, 3][a] * C / 4 + C / 8; ctx.moveTo(x + o - 5, y + C - 4); ctx.lineTo(x + o + 5, y + 4); } });
  if (n) { ctx.strokeStyle = FLOOR.fade; ctx.globalAlpha = 0.5; ctx.lineWidth = 1.5; ctx.stroke(); ctx.globalAlpha = 1; }
  // on its way: the tip of the pen in every cell
  n = 0; ctx.beginPath(); each(f, st, CELL.drawing, (i) => { n++; const [cx, cy] = xy(f, i), k = K(i), q = k * 4, row = Math.min(3, q | 0), u = Math.min(1, q - row), back = (row + cx + cy) % 2, x = (cx + (back ? 1 - u : u)) * C, y = (cy + (row + 0.5) / 4) * C, x0 = (cx + (back ? 1 : 0)) * C; ctx.moveTo(x0 + (back ? -3 : 3), y); ctx.lineTo(x, y); ctx.moveTo(x + 2, y - 5); ctx.lineTo(x - 2, y + 5); }); if (n) { ctx.strokeStyle = FLOOR.edge; ctx.globalAlpha = 0.85; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1; }
  if (!m) return; let c = 0; ctx.beginPath();   // decoration: crumbs fly where the floor has just been rubbed out, all in one path
  for (let i = 0; i < st.length && c < 28; i++) { const u = (env.time - f.at[i]) / 0.5; if (u < 0 || u >= 1 || canStand(st[i]) || !canStand(f.was[i])) continue; const [cx, cy] = xy(f, i), a = rnd(i, 50) * TAU, l = 3.4 * (1 - u), x = (cx + 0.5) * C + Math.cos(a) * u * 20, y = (cy + 0.5) * C + Math.sin(a) * u * 14 - Math.sin(u * Math.PI) * 14; c++; ctx.moveTo(x - Math.cos(a + u * 6) * l, y - Math.sin(a + u * 6) * l); ctx.lineTo(x + Math.cos(a + u * 6) * l, y + Math.sin(a + u * 6) * l); }
  if (c) for (const [col, w] of [[INK, 5.6], ['#e4e0ea', 3]]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); }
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
/** Letters that stand closer than usual are drawn a little smaller, so the word still reads. */
const crowd = (L, z) => { const a = L.filter((o) => !o.gone); return a.length < 2 ? 1 : Math.max(0.78, Math.min(1, Math.hypot(a[1].x - a[0].x, a[1].y - a[0].y) / (TYPO_GAP * z))); };
function typoAll(ctx, e, env, tell) {
  const s = stateOf(e, TYPO_STATES), z = (e.r || TY) / TY, L = typoLettersAt(e, env), t = e.t || 0, m = env.motion, live = s === 'active', q = progress(e, 0.8), run = { loose: 7, drift: 15 }[s] || 0, tight = live || s === 'warn' ? crowd(L, z) : 1;
  L.forEach((o, i) => {
    if (o.gone) return; const fl = !tell && o.flash, hop = m && run ? Math.abs(Math.sin(env.time * run * 0.5 + i * 1.3)) * 3 : 0, jx = m && s === 'warn' ? Math.sin(t * 50 + i * 2) * (0.6 + q * 1.4) : 0, up = live ? (m ? Math.max(0, Math.sin(t * 9 - i * 0.7)) * 5 : 2) : 0, big = z * tight * (live ? 1.16 + (m ? 0.3 * Math.exp(-t * 7) : 0) : s === 'warn' ? 1 + 0.12 * q : 1);
    if (!tell && s !== 'defeated') shadow(ctx, o.x, o.y + 17 * z, 11 * z, 3.6 * z); if (tell && o.flash) return;
    at(ctx, o.x + jx, o.y - (hop + up) * z, o.a, big, big, () => {
      const c = letterSpr(o.ch, live ? 'word' : s === 'defeated' ? 'cold' : 'ink'); if (!live && s !== 'defeated' && s !== 'warn') { typoLegs(ctx, z, i, env, run, 'rim', fl); typoLegs(ctx, z, i, env, run, 'body', fl); }
      put(ctx, c, 0, 0, 1, fl); if (fl || live || s === 'defeated') return;
      if (s === 'hit') { put(ctx, typoFace('wince')); return; } put(ctx, typoFace(s === 'warn' ? 'sly' : 'open')); pupils(ctx, T_EYES, 3.8, s === 'drift' ? (o.x < e.x ? 0 : Math.PI) : lookAt(e, env, o.x, o.y), 1, s === 'warn' ? HOT : INK);
    });
  });
}
/** e.word (3 to 6 letters), e.letters? [{ x, y, a, gone, flash }]. What it will do shows in 'warn': e.kind 'BITE' + e.line { x0, y0, x1, y1, w } = the lane it lunges along ·
 *  'BLOT' + e.mark { x, y, r } = where the floor goes · 'BANG' + e.line = letters fly out all round, but not along the line · or e.reach = a radius round the word. */
export function drawTypos(ctx, e, env) { typoAll(ctx, e, env, false); }
export function drawTyposTell(ctx, e, env) {
  seeFor(env);
  const s = stateOf(e, TYPO_STATES), z = (e.r || TY) / TY, t = e.t || 0, m = env.motion; if (s === 'defeated') return; const all = typoLettersAt(e, env), L = all.filter((o) => !o.gone), n = L.length, q = progress(e, 0.8); if (!n) return;
  const A = L[0], B = L[n - 1], D = Math.hypot(B.x - A.x, B.y - A.y), ux = D > 1 ? (B.x - A.x) / D : 1, uy = D > 1 ? (B.y - A.y) / D : 0, sg = ux < 0 ? -1 : 1, on = (d, o) => [A.x + ux * d - uy * o * sg, A.y + uy * d + ux * o * sg];   // along the word, and o below it
  if (s === 'warn' || s === 'active') {
    ctx.globalAlpha = s === 'active' ? Math.max(0.25, 1 - t * 1.6) : 1; const l = e.line, w = s === 'warn' ? q : 1, a = l ? Math.atan2(l.y1 - l.y0, l.x1 - l.x0) : e.facing || 0;
    if (e.mark) ringArea(ctx, e.mark.x, e.mark.y, e.mark.r || 46, w); else if (e.kind === 'BITE' && l) { const R = Math.hypot(l.x1 - l.x0, l.y1 - l.y0); lane(ctx, l.x0, l.y0, a, R, l.w || 12, w); chevs(ctx, l.x0, l.y0, a, 30, R - 10, 40, 0.8); }
    else if (e.kind === 'BANG') { const c = L[n >> 1]; for (const [col, lw] of [[INK, 7], [SIGN.danger, 3.6]]) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i < 16; i++) { const b = i / 16 * TAU, off = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))); if (off < 0.5 || off > Math.PI - 0.5) continue; ctx.moveTo(c.x + Math.cos(b) * 40 * z, c.y + Math.sin(b) * 40 * z); ctx.lineTo(c.x + Math.cos(b) * (46 + 26 * w) * z, c.y + Math.sin(b) * (46 + 26 * w) * z); } ctx.stroke(); } }
    else if (e.reach) ringArea(ctx, e.x, e.y, e.reach, w); ctx.globalAlpha = 1;
  }
  if (s === 'drift') { ctx.globalAlpha = 0.35 + 0.4 * q; for (const [c, w] of [[INK, 4.6], [SIGN.dust, 2]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.setLineDash([3, 7]); ctx.beginPath(); L.forEach((o, i) => (i ? ctx.lineTo(o.x, o.y + 20 * z) : ctx.moveTo(o.x, o.y + 20 * z))); ctx.stroke(); } ctx.setLineDash([]); ctx.globalAlpha = 1; }
  typoAll(ctx, e, env, true);
  if (s === 'warn') { for (const [c, w] of [[INK, 8], [SIGN.danger, 4.4]]) stroke(ctx, [on(-12 * z, 22 * z), on(mix(-11.9 * z, D + 12 * z, q), 22 * z)], c, w); const p = on(D / 2, -40 * z); warnMark(ctx, p[0], p[1], env, t, z); }   // the line under it is the clock: full = the word happens
  if (s === 'active') for (let i = 0; i < n; i++) { const p = on(n > 1 ? D * i / (n - 1) : 0, 25 * z); at(ctx, p[0], p[1] + (m ? Math.sin(t * 14 + i) * 1.6 : 0), Math.atan2(uy * sg, ux * sg), z, z, () => put(ctx, squig())); }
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
const blotPool = () => part('ub|pool', [-38, -34, 38, 34], (g) => { g.fillStyle = COL.blot.ink; g.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU, r = 30 * (1 + 0.07 * Math.sin(a * 5 + 1) + 0.05 * Math.sin(a * 9)); g.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.9); } g.fill(); fillEll(g, -10, -14, 9, 2.6, 'rgba(255,255,255,0.3)', -0.3); }, 2);
function blotInk(ctx, e, tell) {
  if (e.pool && ['small', 'hidden', 'rise'].includes(e.state)) { const k = (e.pool.r || 30) / 30; if (tell) ctx.globalAlpha = 0.34; put(ctx, rimOf(blotPool()), e.pool.x, e.pool.y, k); if (!tell) put(ctx, blotPool(), e.pool.x, e.pool.y, k); else { ctx.globalAlpha = 0.8; put(ctx, blotPool(), e.pool.x, e.pool.y, k); } ctx.globalAlpha = 1; }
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
/** 'split': the big one is gone at k = 1, put three 'small' ones at blotSplitAt(e, 0..2). e.pool { x, y, r (30) } = the dark ink it hides in. 'hidden': only the eyes show, over the dark. 'rise' = about to come out. */
export function drawBlot(ctx, e, env) { blotInk(ctx, e, false); blotAll(ctx, e, env, false); }
const hidEyes = () => part('ub|hid', [-13, -8, 13, 8], (g) => { for (const x of [-5.6, 5.6]) { fillEll(g, x, 0, 5.4, 5, COL.blot.ink); fillEll(g, x, 0, 4, 3.7, '#fff'); g.fillStyle = COL.blot.ink; g.beginPath(); g.moveTo(x - 6, -6); g.lineTo(x + 6, -6); g.lineTo(x + (x < 0 ? 6 : -6), -1.4); g.lineTo(x + (x < 0 ? -6 : 6), -3.6); g.fill(); } });
export function drawBlotTell(ctx, e, env) {
  seeFor(env);
  const s = stateOf(e, BLOT_STATES), z = (e.r || B) / B, t = e.t || 0, m = env.motion;
  blotInk(ctx, e, true); if (s === 'hidden') { const T = env.time + (e.seed || 0) * 1.7, wink = m && T % 2.7 < 0.13 ? 0.12 : 1, k = Math.max(1, z * 1.4); at(ctx, e.x, e.y, 0, k, k * wink, () => { put(ctx, hidEyes()); pupils(ctx, [[-5.6, 0.4], [5.6, 0.4]], 3.8, lookAt(e, env), 1, HOT); }); return; }
  if (s === 'rise') { const q = progress(e, 0.6); ringArea(ctx, e.x, e.y + 6 * z, 24 * z, q); }
  if (!e.flash) blotAll(ctx, e, env, true); if (s === 'rise') warnMark(ctx, e.x, e.y - 34 * z, env, t, z);
}

// ======================================================================
// Red Pen: strikes a line right through the room. What it crosses out is gone
// ======================================================================
export const PEN_STATES = ['idle', 'aim', 'strike', 'lifted', 'hit', 'defeated'];
const DRY = '#4a2634', DRY2 = '#7a4a58', P0 = COL.pen, P_EYES = [[-4.6, -11], [4.6, -11]], PEN_L = 23;
const penBody = (m) => part(`up|body|${m}`, [-14, -44, 14, 30], (g) => {
  tPoly(g, [[-7, 8], [7, 8], [1.6, 22], [-1.6, 22]], P0.nib, L0, 4); fillEll(g, 0, 21.4, 2.6, 3.4, INK); fillEll(g, 0, 21, 1.7, 2.5, P0.body);
  tBox(g, -7.5, -30, 15, 39, 4, P0.body, L0); g.fillStyle = light(P0.body, 0.45); g.beginPath(); g.roundRect(-5.4, -24, 2.4, 29, 1.2); g.fill(); tBox(g, -8.5, -38, 17, 11, 3.5, P0.cap, L0); stroke(g, [[9.4, -35], [10.4, -20]], INK, 5.4); stroke(g, [[9.4, -35], [10.4, -20]], P0.cap, 2.4); penFace(g, m);
});
function penFace(g, m) { const k = { hit: 'wince', daze: 'daze', dead: 'dead' }[m] || 'open'; if (k !== 'open') g.lineCap = 'round'; P_EYES.forEach(([x, y], i) => eye(g, x, y, 4.4, k, i ? -1 : 1, k === 'open' ? INK : '#fff')); if (k === 'open') { stroke(g, [[-10, -18.4], [-1.8, -14.6]], INK, 2.9); stroke(g, [[10, -18.4], [1.8, -14.6]], INK, 2.9); } if (m === 'yell') { fillEll(g, 0, 0, 4, 3.6, INK); fillEll(g, 0, 1.4, 2.2, 1.6, '#ffd0c8'); } else if (m === 'daze') { fillEll(g, 0, 0, 2.6, 3, INK); } else stroke(g, m === 'calm' ? [[-3.4, -1.4], [3.8, -2.8]] : [[-4, 0], [-1.4, -2], [1.4, 0], [4, -2]], INK, 2.2); }
const penGlow = (m) => part(`up|glow|${m}`, [-14, -22, 14, 6], (g) => penFace(g, m));
const penWreck = () => part('up|wreck', [-58, -30, 48, 28], (g) => { g.fillStyle = INK; const pool = (d) => { g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, r = 1 + 0.18 * Math.sin(a * 5) + 0.1 * Math.sin(a * 8 + 1); g.lineTo(2 + Math.cos(a) * (24 * r + d), 9 + Math.sin(a) * (9 * r + d)); } g.fill(); }; pool(2.2); g.fillStyle = P0.body; pool(0);
  g.save(); g.translate(-11, 4); g.rotate(-1.15); g.beginPath(); g.rect(-20, -46, 40, 45); g.clip(); put(g, penBody('dead'), 0, 14); g.restore(); g.save(); g.translate(14, 5); g.rotate(-1.9); tPoly(g, [[-7, -9], [-3, -4], [0, -10], [4, -5], [7, -10], [7, 6], [-7, 6]], P0.body, L0, 4); tPoly(g, [[-7, 6], [7, 6], [1.6, 19], [-1.6, 19]], P0.nib, L0, 4); g.restore(); });
/** The line a pen has drawn so far, from A to B, w to each side. k = how much of it is there. Used by Red Pen and by the boss. */
function crossedOut(ctx, A, B, w, k, a = 1, dry = false) {   // dry = the blow is over: old dark ink, never the red of danger
  if (k <= 0 || a <= 0) return; const dx = B.x - A.x, dy = B.y - A.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, N = 14; ctx.globalAlpha *= a; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [c, q] of [[INK, w * 0.95 + 4], [dry ? DRY : P0.body, w * 0.95], [dry ? DRY2 : '#ff8a94', w * 0.18]]) { ctx.strokeStyle = c; ctx.lineWidth = q; for (const o of [-0.4, 0.4]) { ctx.beginPath(); for (let i = 0; i <= N; i++) { const u = i / N * k, j = o * w * (q < w * 0.5 ? 1.25 : 1) + Math.sin(i * 1.9 + o * 5) * w * 0.09; const x = A.x + dx * u + nx * j, y = A.y + dy * u + ny * j; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke(); } } ctx.globalAlpha = 1;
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
  if (s === 'strike') crossedOut(ctx, A, B, w, ease(o.q)); if (s === 'lifted') crossedOut(ctx, A, B, w, 1, clamp01(1 - (e.t || 0) * 1.4) * 0.8, true);
  shadow(ctx, o.x, o.y + PEN_L * z, (13 - o.up * 0.2) * z, 4.4 * z); penFig(ctx, o, () => { put(ctx, penBody(o.f), 0, 0, 1, fl); if (!fl && (o.f === 'calm' || o.f === 'yell')) pupils(ctx, P_EYES, 4.4, lookAt(e, env) - o.a, 1, o.f === 'yell' ? HOT : INK); });
}
export function drawPenTell(ctx, e, env) {
  seeFor(env);
  const o = penPose(e, env), { s, z, q } = o, t = e.t || 0, { A, B } = lineOf(e), w = e.width ?? 13; if (s === 'defeated') return;
  if (s === 'aim') strikeWarn(ctx, A, B, w, q, env); if (s === 'strike') { ctx.globalAlpha = 0.35; lane(ctx, A.x, A.y, Math.atan2(B.y - A.y, B.x - A.x), Math.hypot(B.x - A.x, B.y - A.y), w, 0); ctx.globalAlpha = 1; crossedOut(ctx, A, B, w, ease(q)); }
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
  seeFor(env);
  const o = draftPose(e, env), { s, z, q } = o, a = e.facing || 0, t = e.t || 0, c = COPY.includes(e.copy) ? e.copy : 'dash'; if (s === 'defeated') return;
  if (s === 'warn' && c !== 'walk' && (e.range ?? 110) > 0) { const D = e.range ?? 110; lane(ctx, e.x, e.y, a, D, e.half ?? (c === 'dash' ? 14 : 7) * z, q, 18 * z); chevs(ctx, e.x, e.y, a, 36 * z, D - 12, 28, c === 'dash' ? 0.75 : 0.5); }
  if (s === 'dash') for (const w of [-9, 0, 9]) { const p = (u) => [e.x - Math.cos(a) * u * z - Math.sin(a) * w * z, e.y - Math.sin(a) * u * z + Math.cos(a) * w * z]; stroke(ctx, [p(26), p(w ? 48 : 62)], INK, 5); stroke(ctx, [p(26), p(w ? 48 : 62)], D0.fill, 2); }
  if (!e.flash) { ctx.globalAlpha = 0.66; draftFig(ctx, e, o, false); ctx.globalAlpha = 1; }
  if (s === 'warn') { const x = e.x - 25 * z * o.d, y = e.y - 50 * z; put(ctx, bubble(c), x, y, z * (env.motion ? 1 + 0.4 * Math.exp(-t * 9) : 1)); ctx.lineCap = 'butt'; ctx.strokeStyle = c === 'walk' ? LEAD : SIGN.danger; ctx.lineWidth = 3.4 * z; ctx.beginPath(); ctx.arc(x, y, 21.5 * z, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.02, q)); ctx.stroke(); ctx.lineCap = 'round'; }   // the ring fills in the second it is late by
}

// ======================================================================
// The Ghostwriter: a tall ink ghost with a page for a face. It writes the fight, and you can shoot the words
// ======================================================================
export const GHOST_STATES = ['idle', 'write', 'alive', 'warnStrike', 'strike', 'warnErase', 'erase', 'rewrite', 'borrow', 'hit', 'open', 'defeated', 'reveal'];
/** The three words it knows, and what each one does. Any other word just swells and shakes where it was written. */
export const GHOST_WORDS = { RAIN: 'rain', WALL: 'wall', SPIN: 'spin' };
export const BORROWED = ['inkmaw', 'clock'];
const G0 = COL.ghost, GU = 28, FACE_Y = -39, GROUND = 62, NIB = 25, WZ = 1.45, WGAP = 34;
/** How big he is drawn, about his middle: 1 = 220 x 270 at r 50, 0.75 = 165 x 203. Only the figure: hitbox, words, letters, warnings, targets and borrowed bosses keep their sizes. */
export const GHOST_SCALE = 0.75;
const figK = (e) => (e.r || 50) / GU * GHOST_SCALE;   // figure units: the owner's drawing, hitbox middle at (0, -10)
const GDUR = { write: 1.8, alive: 1.4, warnStrike: 1, strike: 0.45, warnErase: 1.2, erase: 1.2, rewrite: 1.8, borrow: 2.6, defeated: 2, reveal: 3.4 };
const robePath = (q) => { q.moveTo(-34, -30); q.bezierCurveTo(-34, -88, 34, -88, 36, -30); q.bezierCurveTo(46, 4, 56, 30, 61, 54); q.quadraticCurveTo(0, 66, -57, 54); q.bezierCurveTo(-52, 30, -46, 6, -34, -30); q.closePath(); };
const robe = () => part('ug|robe', [-62, -80, 66, 66], (g) => {
  g.beginPath(); robePath(g); g.fillStyle = G0.ink; g.fill(); g.save(); g.clip(); g.fillStyle = '#33274a'; g.beginPath(); g.ellipse(-16, -30, 26, 48, 0.12, 0, TAU); g.fill(); g.fillStyle = G0.ink; g.beginPath(); g.ellipse(-9, -22, 27, 52, 0.12, 0, TAU); g.fill();
  for (const s of [-1, 1]) for (const [a, w] of [[0, 3], [13, 2.2]]) { g.strokeStyle = G0.fold; g.lineWidth = w; g.beginPath(); g.moveTo(s * (18 + a * 0.5), a - 4); g.bezierCurveTo(s * (24 + a), 20, s * (28 + a), 34, s * (30 + a), 56); g.stroke(); } g.restore(); g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.ellipse(-19, -62, 7, 3, -0.8, 0, TAU); g.fill();
}, 2.5);
/** The ragged hem, in two halves that bob against each other. */
const HEM = [[-45, -3, 40], [-24, 19, 52]];
const hem = (n) => part(`ug|hem|${n}`, [-62, -10, 68, 30], (g) => { g.fillStyle = G0.ink; for (const [j, x] of HEM[n].entries()) at(g, x, 0, 0, 0.92, 0.84 + 0.26 * rnd(j + n * 3, 3), () => { g.beginPath(); g.moveTo(-12, -8); g.quadraticCurveTo(-9, 8, -5, 17); g.quadraticCurveTo(0, 32, 5, 17); g.quadraticCurveTo(9, 8, 12, -8); g.closePath(); g.fill(); }); }, 2.5);
/** A red goose quill. Held at (0, 0), nib at (0, NIB), feather up. */
const quill = () => part('ug|quill', [-22, -92, 24, 30], (g) => {
  const f = (q) => { q.moveTo(0, -8); q.quadraticCurveTo(-16, -26, -12, -48); q.lineTo(-7, -46); q.lineTo(-11, -56); q.quadraticCurveTo(-7, -80, 14, -88); q.quadraticCurveTo(20, -66, 15, -48); q.lineTo(9, -47); q.lineTo(14, -40); q.quadraticCurveTo(12, -20, 0, -8); q.closePath(); };
  toon(g, f, G0.quill, { cx: 1, cy: -48, rx: 16, ry: 40 }, L0, 5); g.strokeStyle = dark(G0.quill, 0.35); g.lineWidth = 1.5; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(1 + i * 1.2, -24 - i * 9); g.lineTo(-7 + i * 1.6, -33 - i * 9); g.moveTo(1 + i * 1.2, -24 - i * 9); g.lineTo(10 + i, -34 - i * 9); g.stroke(); }
  const p = quad([0, 16], [-1, -30], [11, -78], 10); stroke(g, p, INK, 5.4); stroke(g, p, G0.shaft, 2.6); tPoly(g, [[-3, 13], [3, 13], [0, 25]], '#f3d9b0', L0, 3.4); fillEll(g, 0, 23.6, 1.4, 2.4, G0.quill);
});
const hand = () => part('ug|hand', [-13, -12, 13, 12], (g) => { tEll(g, 0, 0, 9, 8, G0.page, L0); for (const y of [-2.6, 1.2]) stroke(g, [[-7.6, y], [-2.4, y + 0.6]], INK, 1.5); });
const rubber = () => part('ug|rubber', [-20, -16, 20, 18], (g) => { g.rotate(-0.25); tBox(g, -15, -9, 30, 19, 4, '#ff9aa8', L0); tBox(g, -15, -9, 17, 19, 3, '#fff3ea', L0); for (const x of [-11, -6]) stroke(g, [[x, -6], [x, 7]], G0.quill, 1.8); });
const EYE = [[-8.4, -4.6], [8.4, -4.6]];
/** The page. Phase 2 is corrected in red, phase 3 is torn. Eyes are ink, so it is always clear which side is up. */
const facePage = (m, ph) => part(`ug|face|${m}|${ph}`, [-27, -30, 27, 30], (g) => {
  const e = ph > 2 ? [[-21, -20], [-15, -23], [-8, -18], [0, -23], [7, -19], [15, -23], [21, -21], [19, -6], [22, 3], [19, 12], [21, 23], [11, 19], [4, 24], [-4, 19], [-12, 23], [-20, 20], [-18, 8], [-22, -4]] : [[-21, -23], [14, -23], [21, -16], [21, 23], [-21, 23]]; tPoly(g, e, G0.page, L0, 4.4);
  if (ph < 3) { g.fillStyle = '#d8cdb8'; g.beginPath(); g.moveTo(14, -23); g.lineTo(14, -16); g.lineTo(21, -16); g.closePath(); g.fill(); stroke(g, [[14, -22], [14, -16], [20, -16]], INK, 1.4); } for (let s = 0; s < 3; s++) stroke(g, [[-14, 11 + s * 4], [14 - s * 6, 11 + s * 4]], 'rgba(60,40,60,0.34)', 1.5);
  if (ph > 1) { stroke(g, [[-16, 12], [13, 9.6]], G0.quill, 2); stroke(g, [[-14, 18], [2, 15]], G0.quill, 1.8); g.strokeStyle = G0.quill; g.lineWidth = 1.7; g.beginPath(); g.ellipse(9, 18, 6, 3.4, -0.2, 0, TAU); g.stroke(); } if (ph > 2) { fillEll(g, 14, -15, 3.4, 2.8, G0.ink); fillEll(g, 9.6, -18, 1.4, 1.3, G0.ink); }
  const c = G0.ink, tear = () => { stroke(g, [[-8.4, 1], [-8.4, 6]], c, 2.6); fillEll(g, -8.4, 8, 2.3, 2.9, c); };
  if (m === 'wince' || m === 'daze' || m === 'dead') { EYE.forEach(([x, y], i) => (m === 'daze' ? swirl(g, x, y, 6.6) : eye(g, x, y, 6, m, i ? -1 : 1, c))); if (m === 'daze') { fillEll(g, 0, 8, 3.6, 4.4, c); } tear(); return; }
  if (m === 'end') { for (const [x, y] of EYE) { g.strokeStyle = c; g.lineWidth = 2.4; g.beginPath(); g.arc(x, y - 2, 5, 0.2, Math.PI - 0.2); g.stroke(); } writeWord(g, 'THE', 0, 5, 0.42, c, 1.7); writeWord(g, 'END', 0, 14, 0.42, c, 1.7); return; }
  if (m === 'none') return; for (const [i, [x, y]] of EYE.entries()) { const s = i ? 1 : -1; fillEll(g, x, y, 5.2, 7.6, c); if (m === 'angry') { g.fillStyle = G0.page; g.beginPath(); g.moveTo(x - 8, y - 9.4); g.lineTo(x + 8, y - 9.4); g.lineTo(x + 8, y - (s > 0 ? 7.4 : 1.8)); g.lineTo(x - 8, y - (s > 0 ? 1.8 : 7.4)); g.fill(); stroke(g, [[x - s * 7, y - 2.4], [x + s * 7, y - 8]], c, 2.8); } if (m === 'write') { g.fillStyle = G0.page; g.fillRect(x - 7, y - 9, 14, 6.4); stroke(g, [[x - 6, y - 2.6], [x + 6, y - 2.6]], c, 2.4); } }
  if (m === 'angry') { g.fillStyle = c; g.beginPath(); g.moveTo(-6, 6.6); g.quadraticCurveTo(0, 1.4, 7, 6); g.quadraticCurveTo(0, 12, -6, 6.6); g.fill(); } tear();
});
const glint = (n) => spr(`ug|glint|${n}`, 4, (g) => fillEll(g, 0, 0, n > 2 ? 2.5 : 1.9, n > 2 ? 2.9 : 2.3, n > 2 ? '#ff4d5e' : G0.quill));
// ---------------------------------------------------------------- its words
const wordOf = (e) => String(e.word || (GHOST_WORDS[e.cast] ? e.cast : 'RAIN')).toUpperCase().slice(0, 7), kindOf = (e) => GHOST_WORDS[wordOf(e)], atOf = (e) => e.at || { x: e.x, y: e.y + 95 };
const NOG = { beginPath() {}, moveTo() {}, lineTo() {}, stroke() {} };
const rainOf = (e) => e.targets || (e.spots?.length ? e.spots : null) || [0, 1, 2, 3, 4].map((i) => ({ x: e.x - 140 + i * 70, y: e.y + 210 + (i % 2) * 44 })), rowOf = (e) => ({ y: atOf(e).y, dir: 1, gap: 110, gapAt: e.x + 60, spacing: 24, x0: e.from?.x ?? e.x - 235, x1: e.to?.x ?? e.x + 235, ...e.row }), spinOf = (e) => ({ safe: Math.PI / 2, half: 0.6, ...e.spin });
const spinQ = (e) => clamp01(e.t === undefined ? (e.k ?? 0) / 0.28 : e.t / (e.warn ?? 1));   // SPIN warns for its first second, then the letters fly
/** Where every letter of its word is: [{ x, y, z: height, a, ch, r, gone }]. 'write': hit-test these, e.gone = [true, ...] for letters shot away. 'alive': pictures only, they show what is coming. */
export function ghostLettersAt(e, env = { time: 0, motion: false }) {
  const s = stateOf(e, GHOST_STATES), w = wordOf(e), n = w.length, kind = kindOf(e), c = atOf(e), q = progress(e, GDUR[s] || 1), out = [], add = (x, y, i, o) => out.push({ x, y, z: 0, a: 0, ch: w[i % n], r: 12, gone: false, live: s === 'alive', written: 1, ...o }), home = (i) => c.x + (i - (n - 1) / 2) * WGAP; if (s !== 'write' && s !== 'alive') return out;
  if (s === 'write' || !kind) { for (let i = 0; i < n; i++) add(home(i), c.y, i, { gone: !!e.gone?.[i], written: s === 'write' ? clamp01(q * (n + 0.4) - i) : 1, z: s === 'alive' ? (env.motion ? Math.max(0, Math.sin((e.t || 0) * 9 - i * 0.8)) * 7 : 3) : 0 }); return out; }
  if (kind === 'rain') rainOf(e).forEach((p, i) => { const up = ease(clamp01(q / 0.4)), dn = clamp01((q - 0.55) / 0.45); add(mix(home(i % n), p.x, up), mix(c.y, p.y, up), i, { z: 170 * up * (1 - dn * dn), a: (i % 2 ? 0.2 : -0.2) * (1 - dn) }); });
  if (kind === 'wall') { const R = rowOf(e); for (let x = R.x0 + R.spacing / 2, i = 0; x < R.x1; x += R.spacing, i++) if (Math.abs(x - R.gapAt) >= R.gap / 2) add(x, R.y, i, { r: 9 }); }
  if (kind === 'spin' && spinQ(e) < 1) { const S = spinOf(e), R = 78 * ease(clamp01(q * 6)), T = env.motion ? (e.t || 0) * 0.32 : 0; for (let i = 0; i < n; i++) { const a = S.safe + S.half + 0.2 + ((i / n + T) % 1) * (TAU - 2 * S.half - 0.4); add(e.x + Math.cos(a) * R, e.y + Math.sin(a) * R, i); } }
  return out;
}
/** The wall in pieces of 8 or 4 letters, 24 px apart: one sprite each. */
const brick = (n) => part(`ug|brick|${n}`, [-14, -16, n * 24 - 10, 16], (g) => { for (let i = 0; i < n; i++) at(g, i * 24, 0, 0, 0.86, 0.86, () => put(g, letterSpr('WALL'[i % 4], 'word'))); }, 2.5);
function ghostWord(ctx, e, env, tell) {
  const L = ghostLettersAt(e, env), s = stateOf(e, GHOST_STATES), kind = kindOf(e), m = env.motion, t = e.t || 0, q = progress(e, GDUR.alive);
  if (s === 'alive' && kind === 'wall') { if (!tell) return; const R = rowOf(e), j = m ? Math.sin(t * 46) * 1.4 * q : 0, up = ease(clamp01(q * 4)); for (let i = 0; i < L.length;) { const fits = (c) => R.spacing === 24 && L[i].ch === 'W' && L[i + c - 1] && L[i + c - 1].x - L[i].x < c * 24 - 23, c = fits(8) ? 8 : fits(4) ? 4 : 1; if (c > 1) at(ctx, L[i].x, R.y + j, 0, 1, up, () => put(ctx, brick(c))); else at(ctx, L[i].x, R.y + j, 0, 0.86, 0.86 * up, () => put(ctx, letterSpr(L[i].ch, 'word'))); i += c; } return; }
  for (const [i, o] of L.entries()) {
    if (o.gone || o.written <= 0) continue; if (!tell) { if (o.live) shadow(ctx, o.x, o.y + 18, 15 - o.z * 0.04, 5); continue; }   // the letters themselves shine: drawn once, over the dark
    const z = WZ * (o.live ? 1.06 : o.written < 1 ? 1 : 1 + (m ? 0.05 * Math.sin(t * 9 + i) : 0));
    at(ctx, o.x, o.y - o.z, o.a, z, z, () => {
      if (o.written < 1) { for (const [c, w] of [[INK, 9.4], ['#fff3ea', 7], [G0.quill, 4.6]]) writeGlyph(ctx, o.ch, c, w, o.written); return; }
      put(ctx, letterSpr(o.ch, 'word')); if (o.live && L.length < 8) { put(ctx, typoFace('sly'), 0, 0, 0.9); if (L.length < 7) pupils(ctx, T_EYES.map(([x, y]) => [x * 0.9, y * 0.9]), 3.4, lookAt(e, env, o.x, o.y), 1, HOT); }
    });
  }
}
/** Blue pencil = safe, as on the floor: the gap in the wall, the quiet wedge of the spin. */
const blue = (ctx, ...lines) => { for (const [c, w] of [[INK, 7], [FLOOR.edge, 3.4]]) for (const l of lines) stroke(ctx, l, c, w); };
/** 'alive' = the word is coming: what it will hit, filling up until it does. */
function wordWarn(ctx, e, env, q, front) {   // front = over the figure: the wall crosses him, and the way out must never hide behind him
  const kind = kindOf(e);
  if (kind === 'rain' && !front) for (const p of rainOf(e)) ringArea(ctx, p.x, p.y, p.r || 32, q);
  if (kind === 'wall' && front) { const R = rowOf(e), d = R.dir < 0 ? -1 : 1, g = R.gap / 2; for (const [a, b] of [[R.x0, R.gapAt - g - 6], [R.gapAt + g + 6, R.x1]]) if (b - a > 20) lane(ctx, a, R.y, 0, b - a, (e.width || 9) + 6, q); spare(ctx, () => { for (let i = 0; i < 4; i++) { const x = R.x0 + (R.x1 - R.x0) * (i + 0.5) / 4; if (Math.abs(x - R.gapAt) > g + 14) at(ctx, x, R.y + d * (34 + (env.motion ? ((e.t || 0) * 40) % 14 : 6)), d * Math.PI / 2, 1, 1, () => put(ctx, chev())); } });
    blue(ctx, ...[-1, 1].map((u) => [[R.gapAt + u * (g - 14), R.y - d * 16], [R.gapAt + u * (g - 4), R.y - d * 16], [R.gapAt + u * (g - 4), R.y + d * 58], [R.gapAt + u * (g - 14), R.y + d * 58]])); }
  if (kind === 'spin') { const S = spinOf(e), k = spinQ(e), R = 250, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), p = (a, r) => [e.x + Math.cos(a) * r, e.y + Math.sin(a) * r];
    if (front) { blue(ctx, ...[-1, 1].map((u) => [p(S.safe + u * (S.half - 0.05), 70), p(S.safe + u * (S.half - 0.05), R), p(S.safe + u * (S.half - 0.12), R)])); return; }
    spare(ctx, () => { ctx.globalAlpha = 0.16; ctx.fillStyle = SIGN.danger; ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.arc(e.x, e.y, k < 1 ? 60 + (R - 60) * k : R, S.safe + S.half, S.safe - S.half + TAU); ctx.closePath(); ctx.fill(); }); ctx.globalAlpha = 1;   // the arms sweep all of this
    if (k >= 1) return; const far = 60 + (R - 60) * k;   // three arms of letters: each flies straight out, and the hand turns 1.5 rad/s while they do 120 px/s
    const arms = () => { ctx.beginPath(); for (let i = 0; i < 3; i++) for (let r = 74; r <= far; r += 30) { const a = i * TAU / 3 - (r - 50) * 0.0125; if (Math.abs(wrap(a - S.safe)) < S.half + 0.06) continue; const [x, y] = p(a, r), [u, v] = [Math.cos(a), Math.sin(a)]; ctx.moveTo(x - u * 6 - v * 9, y - v * 6 + u * 9); ctx.lineTo(x + u * 5, y + v * 5); ctx.lineTo(x - u * 6 + v * 9, y - v * 6 - u * 9); } };
    ctx.lineCap = ctx.lineJoin = 'round'; for (const [c, w] of [[INK, 8], [SIGN.danger, 4.4]]) { arms(); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); } ctx.globalAlpha = 1;
  }
}
/** A page from its words: a flying letter. q = { x, y, vx, vy, ch, r (9), t, a }. One picture and one short streak behind it in the Tell, after the lights: cheap enough for 60. */
export function drawLetterPage(ctx, q, env) { const z = (q.r || 9) / 9 * 0.86; at(ctx, q.x, q.y, q.a ?? (env?.motion && q.t ? Math.sin(q.t * 9) * 0.16 : 0), z, z, () => put(ctx, letterSpr(q.ch || 'A', 'word'))); }
export function drawLetterPageTell(ctx, q, env) { const v = Math.hypot(q.vx || 0, q.vy || 0); if (v > 1) stroke(ctx, [[q.x - q.vx / v * 14, q.y - q.vy / v * 14], [q.x - q.vx / v * 25, q.y - q.vy / v * 25]], SIGN.danger, 3); drawLetterPage(ctx, q, env); }
// ---------------------------------------------------------------- borrowed bosses: only an outline, in ink
const lineArt = (g, path, w = 2.6, c = RIM) => { g.beginPath(); path(g); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
const BORROW = {
  /** Old Inkmaw as in src/art/sunken.js, in ink: (0, 0) = where the neck leaves the page, snout toward +x. */
  inkmaw(g) {
    const N = quad([0, 22], [-46, -34], [-4, -78], 16), H = [
      (q) => { q.moveTo(-22, -100); q.lineTo(-34, -120); q.lineTo(-19, -128); q.lineTo(-9, -110); q.lineTo(-10, -133); q.lineTo(7, -135); q.lineTo(10, -112); q.lineTo(17, -130); q.lineTo(32, -125); q.lineTo(26, -104); q.closePath(); },   // the crest: drowned books
      (q) => { q.moveTo(-14, -64); q.quadraticCurveTo(30, -58, 70, -60); q.quadraticCurveTo(80, -52, 66, -43); q.lineTo(60, -41); q.lineTo(57, -24); q.lineTo(50, -40); q.lineTo(42, -16); q.lineTo(34, -39); q.lineTo(26, -24); q.lineTo(19, -42); q.quadraticCurveTo(-8, -46, -14, -64); q.closePath(); },   // the jaw and its beard of torn pages
      (q) => { q.moveTo(-30, -78); q.bezierCurveTo(-34, -124, 18, -128, 44, -118); q.bezierCurveTo(74, -106, 94, -90, 90, -72); q.quadraticCurveTo(84, -62, 66, -63); q.quadraticCurveTo(40, -66, 22, -62); q.quadraticCurveTo(-24, -44, -30, -78); q.closePath(); }];   // a deep head with a blunt snout
    for (const [c, w] of [[RIM, 6], [G0.ink, 0]]) { stroke(g, N, c, 40 + w); for (const h of H) { g.beginPath(); h(g); g.fillStyle = g.strokeStyle = c; g.fill(); if (w) { g.lineWidth = w; g.stroke(); } } }
    for (const h of H) lineArt(g, h, 2.2); g.save(); g.beginPath(); H[2](g); g.fillStyle = G0.ink; g.fill(); g.restore(); lineArt(g, H[2], 3);
    for (const [x, y] of [[34, -65], [49, -64.6], [64, -63.4], [78, -65]]) tPoly(g, [[x - 4, y - 1], [x + 4, y - 1], [x + 3, y + 5], [x, y + 11], [x - 3, y + 5]], '#fff6ea', L0, 2);   // pen nibs for teeth
    for (let i = 3; i < 13; i += 2) { const [x, y] = N[i]; stroke(g, [[x + 6, y + 3], [x + 17, y + 1]], RIM, 1.8); }   // page edges down his belly
    fillEll(g, 80, -86, 2.6, 2, RIM); for (const [x, y, u] of [[-20, -84, 2.6], [-14, -74, 2], [-22, -70, 1.6]]) fillEll(g, x, y, u, u, RIM);
    for (const c of [G0.ink, '#fff6ea']) stroke(g, [[78, -60], [86, -48], [83, -36]], c === G0.ink ? RIM : c, c === G0.ink ? 5 : 2.4);   // the ribbon tongue
  },
  clock(g) { const box = (x, y, w, h) => { g.fillStyle = G0.ink; g.fillRect(x, y, w, h); lineArt(g, (q) => q.rect(x, y, w, h), 3); }; box(-26, -14, 52, 64); box(-32, 48, 64, 12); box(-34, -50, 68, 40); g.fillStyle = G0.ink; g.beginPath(); g.moveTo(-38, -48); g.lineTo(0, -70); g.lineTo(38, -48); g.closePath(); g.fill(); lineArt(g, (q) => { q.moveTo(-38, -48); q.lineTo(0, -70); q.lineTo(38, -48); q.closePath(); }, 3); fillEll(g, 0, -28, 21, 21, G0.ink); lineArt(g, (q) => q.arc(0, -28, 21, 0, TAU), 3); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; stroke(g, [[Math.cos(a) * 18, -28 + Math.sin(a) * 18], [Math.cos(a) * 16, -28 + Math.sin(a) * 16]], RIM, 1.6); } for (const s of [-1, 1]) lineArt(g, (q) => { q.moveTo(0, -20); q.quadraticCurveTo(s * 10, -26, s * 18, -17); q.quadraticCurveTo(s * 9, -13, 0, -20); }, 2.4); lineArt(g, (q) => q.rect(-18, -4, 36, 46), 1.8); },
};
const borrowSpr = (n) => part(`ug|borrow|${n}`, n === 'inkmaw' ? [-62, -146, 104, 48] : [-72, -76, 72, 72], BORROW[n]);
const B_EYE = { inkmaw: [[10, -92], [43, -95]], clock: [[-8, -33], [8, -33]] };
const inkPool = () => part('ug|pool', [-66, -30, 66, 30], (g) => { g.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU, u = 1 + 0.06 * Math.sin(a * 5) + 0.05 * Math.sin(a * 9 + 1); g.lineTo(Math.cos(a) * 54 * u, Math.sin(a) * 21 * u); } g.closePath(); g.fillStyle = G0.ink; g.fill(); g.strokeStyle = RIM; g.lineWidth = 2.6; g.stroke(); fillEll(g, -18, -9, 12, 2.4, 'rgba(255,255,255,0.35)', -0.08); }, 2);
/** Him, `up` (0..1) of the way out of the ink at (x, y), cut off at the ink's edge. */
function eelOut(ctx, x, y, z, d, up, e, env) {
  ctx.save(); ctx.beginPath(); ctx.rect(x - 130 * z, y - 190 * z, 260 * z, 190 * z); ctx.ellipse(x, y, 40 * z, 13 * z, 0, 0, Math.PI); ctx.clip();
  at(ctx, x, y + (1 - up) * 150 * z, 0, d * z, z, () => { put(ctx, borrowSpr('inkmaw')); for (const [i, [u, v]] of B_EYE.inkmaw.entries()) { const r = i ? 9 : 12; fillEll(ctx, u, v, r + 2, r + 2, INK); fillEll(ctx, u, v, r, r, '#fff'); const a = lookAt(e, env, x, y - 90 * z); put(ctx, pupilSprite(6, HOT), u + Math.cos(a) * 3 * d, v + Math.sin(a) * 3); } tPoly(ctx, [[-10, -108], [2, -112], [12, -108], [24, -104], [26, -98], [10, -99], [-8, -102]], '#fff1ea', L0, 3); tPoly(ctx, [[33, -103], [44, -109], [57, -109], [56, -104], [44, -101], [34, -98]], '#fff1ea', L0, 3); }); ctx.restore();
}
/** 'inkmaw': the quill draws him at e.at (k 0..0.4), he dives into the page, and comes up out of the mark e.target at k = 0.7, when it hits. */
function rising(ctx, e, env, tell) {
  const q = progress(e, GDUR.borrow), c = e.at || { x: e.x - 190, y: e.y + 60 }, z = (e.size ?? 72) / 72, p = e.target || { x: c.x + 130, y: c.y + 60, r: 60 }, R = p.r || 60, m = env.motion, d = p.x < c.x ? -1 : 1, by = c.y + 60 * z, out = clamp01((q - 0.88) / 0.12), a0 = ctx.globalAlpha;
  if (q < 0.56) { const k = clamp01(q / 0.4), gone = clamp01((q - 0.42) / 0.12); ctx.globalAlpha = a0 * (1 - clamp01((q - 0.5) / 0.06)); put(ctx, inkPool(), c.x, by, z * Math.max(0.2, k)); ctx.save(); ctx.beginPath(); ctx.rect(c.x - 130 * z, by - 145 * z, 260 * z, 170 * z * k); ctx.clip(); eelOut(ctx, c.x, by, z, d, 1 - gone * gone, e, env); ctx.restore(); }
  if (q > 0.44) { const w = clamp01((q - 0.44) / 0.2), up = clamp01((q - 0.64) / 0.06); ctx.globalAlpha = a0 * (1 - out); if (!tell || up > 0) put(ctx, inkPool(), p.x, p.y + 8, R / 60 * (0.25 + 0.75 * w)); /* until he is out, nothing covers whoever stands on the mark */ if (up > 0) eelOut(ctx, p.x, p.y + 8, z, -d, ease(up) * (1 - out), e, env); else if (tell) for (let i = 0; i < 4; i++) { const b = m ? (env.time * 1.6 + i * 0.27) % 1 : 0.5; fillEll(ctx, p.x + [-38, 32, 42, -34][i], p.y + [4, 20, -4, -12][i] - b * 14, 2 + 3 * b, 2 + 3 * b, RIM); }
    if (tell && up >= 1 && q < 0.88) for (const a of [0.2, Math.PI - 0.2]) arcs(ctx, p.x, p.y + 8, R * (m ? 0.8 + (q - 0.7) * 2 : 1.05), a, 0.5, SIGN.dust, 3.4); }
  ctx.globalAlpha = a0;
}
/** 'clock' with e.sweep { x, y, len, bob, from, to } (screen angles): the clock hangs at (x, y), the whole lane is marked, and the bob swings along it from k = 0.55 to 0.85. */
const sweepA = (S, q) => mix(S.from ?? S.a0, S.to ?? S.a1, ease(clamp01((q - 0.55) / 0.3)));
function swingLane(ctx, S, q) {
  const a0 = S.from ?? S.a0, a1 = S.to ?? S.a1, lo = Math.min(a0, a1), hi = Math.max(a0, a1), w = S.bob || 56, k = clamp01(q / 0.55), p = () => { ctx.beginPath(); ctx.arc(S.x, S.y, S.len + w, lo, hi); ctx.arc(S.x, S.y, Math.max(1, S.len - w), hi, lo, true); ctx.closePath(); }; ctx.globalAlpha = 0.3; p(); ctx.fillStyle = SIGN.danger; ctx.fill(); ctx.globalAlpha = 0.34; ctx.beginPath(); ctx.arc(S.x, S.y, S.len, lo, hi); ctx.lineCap = 'butt'; ctx.strokeStyle = SIGN.danger; ctx.lineWidth = Math.max(1, 2 * w * k); ctx.stroke(); ctx.globalAlpha = 1; p(); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = SIGN.danger; ctx.lineWidth = 2.6; ctx.stroke();
  for (const u of [0.25, 0.5, 0.75]) { const a = mix(a0, a1, u); at(ctx, S.x + Math.cos(a) * S.len, S.y + Math.sin(a) * S.len, a + (a1 > a0 ? 1 : -1) * Math.PI / 2, 1.2, 1.2, () => put(ctx, chev())); }
}
/** Where the borrowed blow lands: over everything but the player. */
function borrowWarn(ctx, e, q) {
  const c = e.at || { x: e.x - 190, y: e.y + 60 }, p = e.target || { x: c.x + 130, y: c.y + 60 }; if (e.borrow === 'clock' && e.sweep) { if (q < 0.86) spare(ctx, () => swingLane(ctx, e.sweep, q)); } else if (q < 0.7) ringArea(ctx, p.x, p.y, p.r || 60, clamp01(q / 0.7));
}
/** e.borrow, e.at (its middle), e.size (72 = half its height), e.target { x, y, r (60) } where its one blow lands, at k = 0.7. Drawn in k 0..0.4, washed out from 0.88. */
function borrowed(ctx, e, env, tell) {
  const n = 'clock'; if (e.borrow !== n) { rising(ctx, e, env, tell); return; } const q = progress(e, GDUR.borrow), c = e.at || { x: e.x - 190, y: e.y + 60 }, z = (e.size ?? 72) / 72, p = e.target || { x: c.x + 130, y: c.y + 90 }, m = env.motion, k = clamp01(q / 0.4), u = clamp01((q - 0.45) / 0.25), out = clamp01((q - 0.88) / 0.12), hitT = ease(u) ** 2; const S = e.sweep;
  ctx.globalAlpha = 1 - out; if (!tell) shadow(ctx, c.x, c.y + 62 * z, 50 * z * k, 11 * z);
  ctx.save(); ctx.beginPath(); ctx.rect(c.x - 90 * z, c.y - 90 * z, 180 * z, (14 + 166 * k) * z); ctx.clip(); put(ctx, borrowSpr(n), c.x, c.y, z); if (k > 0.5) for (const [x, y] of B_EYE[n]) at(ctx, c.x + x * z, c.y + y * z, 0, z, z, () => { fillEll(ctx, 0, 0, 7, 8, '#fff'); put(ctx, pupilSprite(6, HOT), Math.cos(lookAt(e, env, c.x, c.y)) * 2, Math.sin(lookAt(e, env, c.x, c.y)) * 2); }); ctx.restore();
  if (q > 0.36) { const g = clamp01((q - 0.36) / 0.09); let pts; if (S) { const a = Number.isFinite(e.bobA) ? e.bobA : sweepA(S, q), l = S.len * (0.25 + 0.75 * g); pts = [[c.x, c.y], [S.x + Math.cos(a) * l, S.y + Math.sin(a) * l]]; } else { const a0 = Math.atan2(p.x - c.x, Math.max(20, p.y - c.y)), l = Math.hypot(p.x - c.x, p.y - c.y) * (0.4 + 0.6 * g), a = mix(a0 - 1.5 * Math.sign(a0 || 1), a0, hitT); pts = [[c.x, c.y], [c.x + Math.sin(a) * l, c.y + Math.cos(a) * l]]; }
    const w = 5 * z, E = pts.at(-1), bob = S ? (S.bob || 56) : 18.6 * z; for (const pass of ['rim', 'body']) { limbLive(ctx, pts, w, pass); fillEll(ctx, E[0], E[1], bob + (pass === 'rim' ? 2.4 : 0), bob + (pass === 'rim' ? 2.4 : 0), pass === 'rim' ? RIM : G0.ink); } fillEll(ctx, E[0], E[1], bob * 0.42, bob * 0.42, HOT); if (tell && !S && u >= 1 && q < 0.86) for (const a of [0.4, Math.PI - 0.4]) arcs(ctx, p.x, p.y, (p.r || 60) * (m ? 0.6 + (q - 0.7) * 2.6 : 0.9), a, 0.5, SIGN.dust, 3.4); }
  ctx.globalAlpha = 1;
}
// ---------------------------------------------------------------- the figure
const erT = (e) => e.target || { x: e.x - 120, y: e.y + 170, r: 80 };
function ghostPose(e, env) {
  const s = stateOf(e, GHOST_STATES), k = figK(e), t = e.t || 0, m = env.motion, T = env.time + (e.seed || 0), q = progress(e, GDUR[s] || 1), ph = Math.max(1, Math.min(3, e.phase || 1)), loc = (p) => [(p.x - e.x) / k, (p.y - e.y) / k - 10], tip = (p, a) => { const [x, y] = loc(p); return [x + Math.sin(a) * NIB, y - Math.cos(a) * NIB]; };
  const o = { s, k, q, ph, y: m ? Math.sin(T * 1.2) * 4 : 0, lean: 0, sx: 1, sy: 1, hand: [-58 + (m ? Math.sin(T * 1.7) * 3 : 0), 12], qa: 0.12 + (m ? Math.sin(T * 1.7) * 0.05 : 0), hand2: null, tool: 'quill', f: 'calm', fa: m ? Math.sin(T * 0.9) * 0.04 : 0, fx: 0, fy: 0, fsx: 1, d: 0 };
  if (s === 'write') { o.f = 'write'; o.y = 0; const L = ghostLettersAt(e, env), i = Math.max(0, L.findIndex((l) => l.written < 1)), l = L[L.every((v) => v.written >= 1) ? L.length - 1 : i], p = writeGlyph(NOG, l.ch, '', 1, Math.min(0.999, l.written)), up = l.written <= 0 ? 8 : 0; o.qa = 0.32 + (m ? Math.sin(t * 22) * 0.06 : 0); o.hand = tip({ x: l.x + p[0] * WZ, y: l.y + p[1] * WZ - up }, o.qa); o.fa = -0.08; }
  if (s === 'alive') { o.f = 'angry'; o.y = 0; o.hand = [-50, -44]; o.qa = 0.5; o.hand2 = [54, -40]; o.sy = 1.04; }
  if (s === 'warnStrike') { o.f = 'angry'; const { A } = lineOf(e), h = tip(A, -0.5), w = ease(q); o.hand = [mix(-58, h[0], w), mix(12, h[1] - 16, w) - Math.sin(w * Math.PI) * 30]; o.qa = mix(0.1, -0.5 * Math.sign(lineOf(e).B.x - A.x || 1), w); o.x = m ? Math.sin(t * 40) * 0.6 : 0; o.y = 0; }
  if (s === 'strike') { o.f = 'angry'; const { A, B } = lineOf(e), u = ease(q); o.qa = 0.5 * Math.sign(B.x - A.x || 1); o.hand = tip({ x: mix(A.x, B.x, u), y: mix(A.y, B.y, u) }, o.qa); o.lean = 0.05 * Math.sign(B.x - A.x || 1); o.y = 0; }
  if (s === 'warnErase' || s === 'erase') { o.f = 'angry'; o.tool = 'rubber'; o.y = 0; const c = erT(e), R = (c.r || 80) + 16 * k, a = Math.atan2(e.y - c.y, e.x - c.x || 0.01) + (s === 'erase' ? (m ? Math.sin(t * 9) : 0.4) * 0.8 : 0), l = loc({ x: c.x + Math.cos(a) * R, y: c.y + Math.sin(a) * R });   // round the rim, on his side: whoever stands in the circle stays in sight
    o.hand = s === 'erase' ? l : [mix(-58, l[0], ease(q)), mix(12, l[1], ease(q)) - Math.sin(q * Math.PI) * 26]; }
  if (s === 'rewrite') { o.f = 'none'; const u = clamp01(q * 1.05); o.sx = 1 - 0.1 * Math.sin(u * Math.PI); o.sy = 1 + 0.07 * Math.sin(u * Math.PI); o.fsx = Math.max(0.04, Math.abs(1 - u * 2)); o.ph = u < 0.5 ? Math.max(1, ph - 1) : ph; o.f = u < 0.42 ? 'dead' : u < 0.6 ? 'none' : u < 0.8 ? 'calm' : 'angry'; o.hand = [mix(-44, 14, Math.sin(u * Math.PI)), -20]; o.hand2 = [48, -8]; o.qa = 0.5; }
  if (s === 'borrow') { o.f = q < 0.4 ? 'write' : 'angry'; const p = e.at || { x: e.x - 190, y: e.y + 60 }, u = q < 0.4 ? q / 0.4 : 1; o.qa = 0.3; o.y = 0; if (q < 0.4) o.hand = tip({ x: p.x + (m ? Math.sin(t * 19) : 0) * 40, y: p.y + (-60 + 120 * u) }, o.qa); else { o.hand = [-52, -36]; o.hand2 = [52, -38]; } }
  if (s === 'hit') { o.f = 'wince'; o.lean = 0.07; o.y = 2; o.hand = [-54, -14]; o.qa = -0.3; o.fa = 0.12; }
  if (s === 'open') { o.f = 'daze'; o.tool = null; o.sy = 0.84; o.sx = 1.06; o.y = 0; o.hand = [-52, 44]; o.hand2 = [54, 46]; o.lean = m ? Math.sin(t * 2.2) * 0.04 : -0.03; o.fa = 0.2 + (m ? Math.sin(t * 2.2 + 1) * 0.07 : 0); o.fx = 3; o.fy = 7; }
  return o;
}
const ghostFig = (ctx, e, o, fn) => at(ctx, e.x + (o.x || 0) * o.k, e.y + (10 + o.y) * o.k, 0, o.k, o.k, () => { ctx.translate(0, GROUND); if (o.lean) ctx.rotate(o.lean); ctx.scale(o.sx, o.sy); ctx.translate(0, -GROUND); fn(); });
const armPts = (from, to, side) => quad(from, [(from[0] + to[0]) / 2 + side * 6, Math.min(from[1], to[1]) + Math.abs(to[0] - from[0]) * 0.02 - 8], to, 12);
function drips(ctx, env, o, pass, fl) { for (const n of [0, 1]) at(ctx, 0, 52, 0, 1, 0.8 + (o.ph - 1) * 0.14 + (env.motion ? Math.sin(env.time * 3 + n * Math.PI) * 0.18 : 0), () => put(ctx, pass === 'rim' && !fl ? rimOf(hem(n)) : hem(n), 0, 0, 1, fl)); }
/** Ink first (all the rims, then all the black), then page, hands and tool. pageA = how strongly the pale parts are drawn. */
function ghostBody(ctx, e, env, o, fl, pageA) {
  const arms = [[[-27, -8], o.hand, -1]]; if (o.hand2) arms.push([[28, -8], o.hand2, 1]); const a0 = ctx.globalAlpha;
  if (!fl) { drips(ctx, env, o, 'rim'); put(ctx, rimOf(robe())); for (const [a, b, s] of arms) limbLive(ctx, armPts(a, b, s), 15, 'rim'); } drips(ctx, env, o, 'body', fl); put(ctx, robe(), 0, 0, 1, fl);
  ctx.globalAlpha = a0 * pageA; at(ctx, o.fx, FACE_Y + o.fy, o.fa, o.fsx, 1, () => { put(ctx, facePage(o.f, o.ph), 0, 0, 1, fl); if (!fl && 'calm angry write'.includes(o.f)) { const l = lookAt(e, env, e.x, e.y - 30 * o.k), g = glint(o.ph); for (const [x, y] of EYE) put(ctx, g, x + Math.cos(l) * 1.9, y + (o.f === 'calm' ? 0 : 1.6) + Math.sin(l) * (o.f === 'calm' ? 3 : 1.6)); } }); ctx.globalAlpha = a0;
  for (const [a, b, s] of arms) limbLive(ctx, armPts(a, b, s), 15, 'body', fl);
  if (typeof o.tool === 'function') o.tool(ctx); if (o.tool === 'quill') at(ctx, o.hand[0], o.hand[1], o.qa, 1, 1, () => put(ctx, quill(), 0, 0, 1, fl)); if (o.tool === 'rubber') put(ctx, rubber(), o.hand[0] - 3, o.hand[1] + 8, 1, fl); ctx.globalAlpha = a0 * pageA; for (const [, b] of arms) put(ctx, hand(), b[0], b[1], 1, fl); ctx.globalAlpha = a0;
}
/** Rubbing out: pale strokes to and fro, wider as k grows. The floor itself goes through drawFloor. */
function rubbing(ctx, c, q, env, tell) { const R = c.r || 80, N = 9; ctx.beginPath(); for (let i = 0; i <= Math.ceil(N * q); i++) { const u = i / N, y = c.y - R * 0.8 + u * R * 1.6, w = Math.sqrt(Math.max(0, R * R - (y - c.y) ** 2)) * 0.86; const x = c.x + (i % 2 ? w : -w); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = FLOOR.paper; ctx.globalAlpha = tell ? 0.2 : 0.8; ctx.lineWidth = tell ? 5 : R * 0.2; ctx.stroke(); ctx.globalAlpha = 1; if (tell) for (let i = 0; i < 9; i++) { const a = rnd(i, 60) * TAU, u = env.motion ? (env.time * 1.9 + i / 9) % 1 : 0.5, d = R * (0.3 + 0.8 * u); ctx.globalAlpha = 1 - u * 0.8; at(ctx, c.x + Math.cos(a) * d, c.y + Math.sin(a) * d * 0.8 - Math.sin(u * Math.PI) * 16, a + u * 5, 1.4, 1.4, () => put(ctx, crumb())); } ctx.globalAlpha = 1; }
const revealPage = () => part('ug|leaf', [-74, -92, 74, 78], (g) => { const e = [[-68, -84], [66, -86], [69, 70], [-66, 72], [-68, -84]]; g.beginPath(); e.forEach(([x, y]) => g.lineTo(x, y)); g.fillStyle = '#e9e2d0'; g.fill(); stroke(g, e, INK, 5); g.fillStyle = 'rgba(60,40,60,0.16)'; g.beginPath(); g.moveTo(66, -84); g.lineTo(67, 68); g.lineTo(-64, 70); g.lineTo(-64, 63); g.quadraticCurveTo(56, 62, 57, -84); g.fill(); g.strokeStyle = 'rgba(90,120,170,0.35)'; g.lineWidth = 1.2; for (let y = -70; y < 66; y += 11) { g.beginPath(); g.moveTo(-64, y); g.lineTo(65, y); g.stroke(); } stroke(g, [[-22, -83], [-21, 70]], G0.quill, 1.8); for (let i = 0; i < 9; i++) stroke(g, [[-14, -66 + i * 11], [58 - rnd(i, 2) * 26, -66 + i * 11]], 'rgba(60,45,70,0.5)', 1.8); }, 2);
/** The margin voice: notes are written in the margin (k 0..0.18) and held to be read, then their ink runs together and stands up (0.63..0.88), and it steps off the page. e.note = two short lines. */
function reveal(ctx, e, env, tell) {
  const q = progress(e, GDUR.reveal), k = figK(e), N = e.note || ['IT WAS', 'ME'], w = clamp01(q / 0.18), up = ease(clamp01((q - 0.63) / 0.25)), away = clamp01((q - 0.88) / 0.12), m = env.motion;
  at(ctx, e.x, e.y + 10 * k, 0, k, k, () => { ctx.globalAlpha = (tell ? 0.6 : 1) * (1 - away * 0.75); at(ctx, 6 + away * 16, 0, away * 0.12, 1, 1, () => put(ctx, revealPage())); ctx.globalAlpha = 1 - up; const all = N.join('').length; let i = 0; N.forEach((line, r) => { [...line].forEach((ch, j) => { const d = clamp01(w * (all + 0.5) - i++); if (d > 0) at(ctx, -10 + j * 9.4, -52 + r * 19, -0.05, 0.55, 0.55, () => writeGlyph(ctx, ch, G0.quill, 4, d)); }); });
    if (up < 0.5 && q > 0.63) { ctx.globalAlpha = 1; for (let j = 0; j < 4; j++) limbLive(ctx, [[-52 + j * 9, -40], [-46 + j * 4, -20 + 50 * clamp01((q - 0.63) / 0.15) + rnd(j) * 8]], 3.4, 'body'); } ctx.globalAlpha = 1; });
  if (up > 0) { const o = ghostPose({ ...e, state: 'idle' }, env); o.sx = Math.max(0.05, up); o.x = -42 * (1 - up); o.sy = 0.5 + 0.5 * up; o.y = m ? o.y * up : 0; o.f = up < 0.8 ? 'none' : 'calm'; o.tool = up > 0.9 ? 'quill' : null; ghostFig(ctx, e, o, () => ghostBody(ctx, e, env, o, !tell && e.flash, tell ? 0.8 : 1)); }
}
/** He has lost: he sinks to the floor, whole, lays the quill down in front of him and looks at you. The rings and drops of ink round him come slower and die away. */
function ghostEnd(ctx, e, env, tell) {
  const q = env.motion ? progress(e, GDUR.defeated) : 1, k = figK(e), d = ease(clamp01(q / 0.42)), calm = clamp01(q / 0.8), t = q * GDUR.defeated, o = ghostPose({ ...e, state: 'open' }, { ...env, motion: false });
  Object.assign(o, { f: d < 0.4 ? 'wince' : 'calm', lean: 0.07 * (1 - d) * Math.cos(t * 9), sy: 1 - 0.2 * d, sx: 1 + 0.07 * d, y: 10 * d, fa: mix(0.14, 0.03, d), fx: 0, fy: mix(0, 4, d), hand: [mix(-56, -50, d), mix(-6, 46, d)], hand2: [mix(56, 50, d), mix(-2, 48, d)] });
  if (!tell) {
    shadow(ctx, e.x, e.y + (GROUND + 16) * k, 66 * k, 13 * k);
    if (calm < 1) at(ctx, e.x, e.y + (GROUND + 14) * k, 0, k, 0.3 * k, () => { for (let i = 0; i < 3; i++) { const u = (Math.sqrt(q) * 2.2 + i / 3) % 1; ctx.globalAlpha = (1 - u) * (1 - calm); ctx.strokeStyle = G0.ink; ctx.lineWidth = 9 * (1 - u) + 2; ctx.beginPath(); ctx.arc(0, 0, 70 + u * 74, 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1; });
  }
  ghostFig(ctx, e, o, () => ghostBody(ctx, e, { ...env, time: 0, motion: false }, o, false, 1));
  const f = ease(clamp01(q / 0.36)); at(ctx, e.x + mix(-56, 34, f) * k, e.y + mix(4, GROUND + 42, f) * k, mix(0.1, -1.45, f), k, k, () => put(ctx, quill()));
  if (tell && env.motion && calm < 1) for (let i = 0; i < 9; i++) { const a = -Math.PI * (0.08 + 0.84 * rnd(i, 71)), u = clamp01(q / (0.3 + 0.4 * rnd(i, 72))), r = 62 + 46 * u; if (u >= 1) continue; const x = e.x + Math.cos(a) * r * k, y = e.y + (Math.sin(a) * 74 * Math.sin(u * Math.PI) + 60 * u) * k, z = (3 + 3 * rnd(i, 73)) * k; fillEll(ctx, x, y, z + 1.6, z + 1.6, RIM); fillEll(ctx, x, y, z, z, G0.ink); }
}
/** Size and inputs: see the contract at the top. Order: its word and the borrowed boss first, then the figure, so the pen is always on top. */
export function drawGhostwriter(ctx, e, env) {
  const s = stateOf(e, GHOST_STATES); if (s === 'reveal') { reveal(ctx, e, env, false); return; } if (s === 'defeated') { ghostEnd(ctx, e, env, false); return; }
  const o = ghostPose(e, env), k = o.k; shadow(ctx, e.x, e.y + (GROUND + 14) * k, 60 * k * o.sx, 12 * k); if (s === 'strike') { const { A, B } = lineOf(e); crossedOut(ctx, A, B, e.width ?? 22, ease(o.q)); } if (s === 'erase') rubbing(ctx, erT(e), o.q, env, false);
  const over = s === 'borrow' && (e.borrow === 'clock' ? !!e.sweep : o.q > 0.45); if (s === 'borrow' && !over) borrowed(ctx, e, env, false); ghostWord(ctx, e, env, false); if (s === 'open') at(ctx, e.x - 78 * k, e.y + (10 + GROUND + 4) * k, -1.4, k, k, () => put(ctx, quill())); ghostFig(ctx, e, o, () => ghostBody(ctx, e, env, o, !!e.flash, 1)); if (over) borrowed(ctx, e, env, false);   // the clock hangs where he stands: it goes in front of him
}
/** The ending: he stands there and holds something out in both hands. e = { x, y, r, look, out: 0..1 } · held(ctx) draws it round (0, 0), half its width = `half` (figure units, 1.5 = r 56) · face 'calm' or 'end' (eyes shut, smiling) · front: only what he holds and his hands, over a desk he stands behind. */
export function drawGhostGift(ctx, e, env, held, { half = 20, face = 'calm', front = false } = {}) {
  const o = ghostPose({ ...e, state: 'idle', phase: 1 }, { time: 0, ...env }), q = e.out ?? 1, y = 14 + 20 * q; o.f = face; o.fa = held ? 0.05 : -0.04; o.fy = held ? 3 : 0;
  if (held) { o.hand = [-half * (0.7 + 0.3 * q), y + 6]; o.hand2 = [half * (0.7 + 0.3 * q), y + 6]; o.tool = (g) => at(g, 0, y, 0, 0.7 + 0.3 * q, 0.7 + 0.3 * q, () => held(g)); } else { o.tool = null; o.hand = [-40, 26]; o.hand2 = [42, 26]; }
  ghostFig(ctx, e, o, () => { if (!front) return ghostBody(ctx, e, { time: 0, ...env, look: e.look }, o, false, 1); if (held) o.tool(ctx); for (const p of [o.hand, o.hand2]) put(ctx, hand(), p[0], p[1]); });
}
export function drawGhostwriterTell(ctx, e, env) {
  seeFor(env);
  const s = stateOf(e, GHOST_STATES), t = e.t || 0, m = env.motion; if (s === 'reveal') { reveal(ctx, e, env, true); return; } if (s === 'defeated') { ghostEnd(ctx, e, env, true); return; } const o = ghostPose(e, env), k = o.k, q = o.q;
  const over = s === 'borrow' && (e.borrow === 'clock' ? !!e.sweep : o.q > 0.45), body = (a) => spare(ctx, () => ghostFig(ctx, e, o, () => ghostBody(ctx, e, env, o, false, a))), copyOf = () => (e.borrow === 'clock' && e.sweep ? borrowed(ctx, e, env, true) : spare(ctx, () => borrowed(ctx, e, env, true)));
  if (s === 'strike') { const { A, B } = lineOf(e); crossedOut(ctx, A, B, e.width ?? 22, ease(q)); } if (s === 'borrow' && !over) copyOf();
  if (!e.flash) { if (s === 'open') { ctx.globalAlpha = 0.7; at(ctx, e.x - 78 * k, e.y + (10 + GROUND + 4) * k, -1.4, k, k, () => put(ctx, quill())); ctx.globalAlpha = 1; } body(s === 'open' ? 1 : 0.82); }
  // every warning goes over him, whole: body, arms and quill never hide where the blow lands or the way out
  if (s === 'warnStrike') { const { A, B } = lineOf(e); strikeWarn(ctx, A, B, e.width ?? 22, q, env); }
  if (s === 'warnErase') { const c = erT(e); ringArea(ctx, c.x, c.y, c.r || 80, q); } if (s === 'erase') { const c = erT(e); ringArea(ctx, c.x, c.y, c.r || 80, 0); spare(ctx, () => rubbing(ctx, c, q, env, true)); }
  // the bob swings over its lane; the eel stays under his mark
  if (s === 'borrow') { const clock = e.borrow === 'clock'; if (clock) borrowWarn(ctx, e, q); if (over) copyOf(); if (!clock) borrowWarn(ctx, e, q); }
  if (s === 'alive') { wordWarn(ctx, e, env, q); wordWarn(ctx, e, env, q, true); } ghostWord(ctx, e, env, true);
  if (s === 'rewrite') { const W = 'REWRITE'; for (let i = 0; i < W.length; i++) { const a = (m ? t * 2.4 : 0.4) + i / W.length * TAU; at(ctx, e.x + Math.cos(a) * 62 * k, e.y + Math.sin(a) * 24 * k, Math.sin(a) * 0.2, 1.1, 1.1, () => put(ctx, letterSpr(W[i], 'ink'))); } }
  if (s === 'write' && q < 1) { const n = [e.x + o.hand[0] * k - Math.sin(o.qa) * NIB * k, e.y + (10 + o.y + o.hand[1]) * k + Math.cos(o.qa) * NIB * k]; for (const r of [9, 16]) arcs(ctx, n[0], n[1], r, Math.PI * 0.6, 0.45, SIGN.dust, 2); }   // the scratch of the pen, seen
  if (s === 'warnStrike' || s === 'warnErase') warnMark(ctx, e.x + 44 * k, e.y - 74 * k, env, t, 1.5);
  if (s === 'open') { stars(ctx, e.x, e.y - 64 * k, 30 * k, env, t, 1.5); marks(ctx, e.x, e.y + 2 * k, 60 * k, 62 * k, env, t, 1.5); }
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
/** HUD sign, 48 x 70, top left at x, y: a square of floor and an eraser. The louder you are, the more of the square is rubbed out; from 0.6 its edge turns red and shakes. */
export function drawEraserNoise(ctx, x, y, noise, env) {
  const n = clamp01(noise || 0), hot = n >= 0.6, m = env.motion, sh = hot && m ? Math.sin(env.time * 40) * 1.2 : 0, top = 50 - 34 * (1 - n);
  put(ctx, part('uh|card', [0, 0, 48, 70], (g) => { tBox(g, 3, 4, 42, 60, 4, FLOOR.paper, L0, null, 5); g.save(); g.beginPath(); g.rect(5, 6, 38, 56); g.clip(); stroke(g, [[9, 16], [39, 16.6], [39, 57], [9, 56.6], [9, 16]], FLOOR.pencil, 1.4); for (let i = 0; i < 3; i++) stroke(g, [[9, 26 + i * 10], [39, 26 + i * 10]], 'rgba(58,54,66,0.5)', 1); g.restore(); }), x, y);
  if (n < 1) { ctx.save(); ctx.beginPath(); ctx.rect(x, y + 14, 48, 0.1 + (1 - n) * 45); ctx.clip(); put(ctx, part(`uh|tile|${hot}`, [6, 12, 42, 62], (g) => { g.fillStyle = '#4f3a26'; g.fillRect(9, 16, 30, 41); for (let i = 0; i < 4; i++) stroke(g, [[9, 26 + i * 10], [39, 26 + i * 10]], INK, 1.6); g.strokeStyle = INK; g.lineWidth = 5; g.strokeRect(9, 16, 30, 41); g.strokeStyle = hot ? FLOOR.fade : FLOOR.edge; g.lineWidth = 2.4; g.strokeRect(9, 16, 30, 41); }), x, y); ctx.restore(); }
  put(ctx, rubber(), x + 24 + (m && n > 0.08 ? Math.sin(env.time * (5 + n * 22)) * (3 + n * 9) : 6) + sh, y + 14 + (1 - n) * 44, 0.72);
}
// ---------------------------------------------------------------- pictures
export const CHAPTERS = [{ id: 'firstpage', name: 'First Page' }, { id: 'margins', name: 'The Margins' }, { id: 'crossedout', name: 'Crossed Out' }, { id: 'roughdraft', name: 'The Rough Draft' }, { id: 'ghostwriter', name: 'The Ghostwriter' }];
const STILL = { time: 0.4, motion: false }, SPINE = '#e9e0c8';
const figure = (g, draw, tell, e) => { const env = { ...STILL, look: e.look }, q = { t: 1, k: 0.5, facing: 0, ...e }; draw(g, q, env); if (tell) tell(g, q, env); };
function glowAt(g, x, y, r, col, a = 1) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; }
function dim(g, x, y, r, a = 0.62) { const q = g.createRadialGradient(x, y, r * 0.35, x, y, r); q.addColorStop(0, 'rgba(10,6,24,0)'); q.addColorStop(1, `rgba(10,6,24,${a})`); g.fillStyle = q; g.fillRect(0, 0, 240, 340); }
/** A room of blank paper: ruled sheet, a pencil horizon, pencil boards running to it. */
function paperRoom(g, w, y0, h) {
  g.fillStyle = FLOOR.paper; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(40,34,56,0.14)'; g.fillRect(0, 0, w, y0); g.fillStyle = FLOOR.rule; g.globalAlpha = 0.3; for (let y = 10; y < h; y += 11) g.fillRect(0, y, w, 0.9); g.globalAlpha = 1; pencilLine(g, 0, y0, w, y0, 3, 0.8, 1.4);
  for (let i = -8; i <= 8; i++) pencilLine(g, w / 2 + i * 24, y0, w / 2 + i * 64, h, i + 40, 0.3, 1);
}
/** The part of it that is inked: a real wall and real boards inside a wobbly outline, with the bright edge. */
function inkedRoom(g, w, y0, h, path) {
  g.save(); g.beginPath(); path(g); g.clip(); const q = g.createLinearGradient(0, 0, 0, y0); q.addColorStop(0, '#1f1a30'); q.addColorStop(1, '#3a3148'); g.fillStyle = q; g.fillRect(0, 0, w, y0); g.fillStyle = '#57402a'; g.fillRect(0, y0, w, h - y0); g.strokeStyle = '#1a0f0a'; g.lineWidth = 1.8;
  for (let i = -8; i <= 8; i++) { g.beginPath(); g.moveTo(w / 2 + i * 24, y0); g.lineTo(w / 2 + i * 64, h); g.stroke(); } for (let i = 0; i < 26; i++) { const a = (rnd(i, 71) * 16 | 0) - 8, u = 0.1 + rnd(i, 72) * 0.85, x = w / 2 + a * mix(24, 64, u); g.beginPath(); g.moveTo(x, mix(y0, h, u)); g.lineTo(x + mix(24, 64, u), mix(y0, h, u)); g.stroke(); } g.fillStyle = 'rgba(0,0,0,0.34)'; g.fillRect(0, y0, w, 4); g.restore();
  g.lineJoin = 'round'; for (const [c, l] of [[INK, 5.4], [FLOOR.edge, 2.2]]) { g.beginPath(); path(g); g.strokeStyle = c; g.lineWidth = l; g.stroke(); }
}
const blobPath = (cx, cy, rx, ry, seed = 1) => (q) => { for (let i = 0; i <= 26; i++) { const a = i / 26 * TAU, r = 1 + (rnd(i % 26, seed) - 0.5) * 0.16; const x = cx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r; if (i) q.lineTo(x, y); else q.moveTo(x, y); } q.closePath(); };
/** A bookcase seen from the front. inked = 0..1 from the left, the rest is still pencil. */
function bookcase(g, x, y, w, h, rows, inked = 1, seed = 1) {
  const rh = (h - 5) / rows; stroke(g, [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]], FLOOR.pencil, 1.3); for (let r = 0; r < rows; r++) { const b = y + (r + 1) * rh; pencilLine(g, x, b, x + w, b, seed + r, 0.7, 1.1); for (let a = x + 4; a < x + w - 5; a += 5 + rnd(a, r) * 3) pencilLine(g, a, b, a + 0.6, b - rh * (0.5 + rnd(a, 5) * 0.32), a, 0.5, 0.9); }
  if (inked <= 0) return; const cut = inked < 1 ? 7 : -8; g.save(); g.beginPath(); g.moveTo(x - 6, y - 6); g.lineTo(x + w * inked + 8, y - 6); g.lineTo(x + w * inked - cut, y + h + 6); g.lineTo(x - 6, y + h + 6); g.closePath(); g.clip(); g.fillStyle = INK; g.fillRect(x - 3, y - 3, w + 6, h + 6); g.fillStyle = '#6a573a'; g.fillRect(x, y, w, h); g.fillStyle = '#93805a'; g.fillRect(x, y, w, 2.6);
  for (let r = 0; r < rows; r++) { const b = y + (r + 1) * rh; g.fillStyle = '#14101c'; g.fillRect(x + 3, b - rh + 5, w - 6, rh - 5); for (let a = x + 4, n = 0; a < x + w - 8; n++) { const bw = 4 + rnd(n, r + seed) * 3.4, bh = (rh - 5) * (0.6 + rnd(n, r + 9) * 0.34); g.fillStyle = INK; g.fillRect(a - 0.6, b - bh - 0.8, bw + 1.2, bh + 0.8); g.fillStyle = UNWRITTEN_THEME.books[(n * 5 + r * 3 + seed) % 12]; g.fillRect(a + 0.3, b - bh, bw - 0.6, bh); a += bw + 0.8; } } g.restore();
}
/** A small courier seen from the front, for the pictures only: the player's own colours. */
function tinyCourier(g, x, y, s, dir = 1) {
  g.save(); g.translate(x, y); g.scale(s * dir, s); shadow(g, 0, 13, 10, 3); for (const q of [-4, 4]) tEll(g, q, 11, 3.6, 2.6, '#7a4a22'); tEll(g, -8, 2, 5, 6, '#8a5a2b'); toon(g, (q) => q.roundRect(-7, -6, 14, 17, 5), '#2bb3a3', { cx: 0, cy: 2, rx: 7, ry: 9 });
  tEll(g, 0, -13, 8.6, 8.4, '#f1c27d'); for (const q of [-2, 4.4]) { eyeWhite(g, q, -12, 2.5); fillEll(g, q + 0.8, -11.6, 1.3, 1.5, INK); } toon(g, (q) => { q.moveTo(-9, -15); q.quadraticCurveTo(-8, -25, 1, -24); q.quadraticCurveTo(9, -23, 9, -15); q.closePath(); }, '#46d1be', { cx: 0, cy: -19, rx: 9, ry: 5 }); tEll(g, 7, -15, 6, 2, '#0d3d37'); g.restore();
}
const note = (g, s, x, y, z, a = 0, c = FLOOR.pencil, w = 2.2) => at(g, x, y, a, 1, 1, () => writeWord(g, s, 0, 0, z, c, w));
const lantern = (g, x, y) => glowAt(g, x, y, 62, 'rgba(255,214,140,0.5)');
const SCENES = [
  (g) => {   // First Page: one small island of ink
    paperRoom(g, 240, 62, 150); bookcase(g, 22, 14, 52, 62, 3, 0, 3); bookcase(g, 176, 16, 48, 60, 3, 0, 8); note(g, 'DOOR?', 200, 7.6, 0.5); inkedRoom(g, 240, 62, 150, blobPath(116, 98, 66, 46, 5)); bookcase(g, 88, 22, 58, 58, 3, 0.62, 2); lantern(g, 112, 104); tinyCourier(g, 112, 116, 1.4);
    for (const [x, y, a] of [[190, 108, 0.1], [204, 122, -0.2], [48, 112, 0.2]]) pencilLine(g, x - 14, y, x + 14, y + a * 20, x, 0.5, 1.2); at(g, 190, 96, 0.5, 0.62, 0.62, () => put(g, quill())); pencilLine(g, 178, 110, 160, 122, 9, 0.9, 1.6); dim(g, 116, 88, 170, 0.5);
  },
  (g) => {   // The Margins: the ruled line, notes that talk back, and loose letters crossing over
    paperRoom(g, 240, 40, 150); g.fillStyle = FLOOR.margin; g.globalAlpha = 0.8; g.fillRect(80, 0, 2, 150); g.fillRect(84, 0, 1, 150); g.globalAlpha = 1; inkedRoom(g, 240, 40, 150, (q) => { q.moveTo(92, -6); for (let i = 0; i <= 12; i++) q.lineTo(94 + (i % 2 ? 7 : 0) + rnd(i, 2) * 5, i * 13.4 - 4); q.lineTo(250, 160); q.lineTo(250, -6); q.closePath(); }); bookcase(g, 118, 8, 48, 50, 3, 1, 4); bookcase(g, 178, 8, 50, 50, 3, 1, 7);
    for (const [s, y] of [['TOO', 20], ['LOUD', 35]]) note(g, s, 38, y, 0.9, -0.05, COL.ghost.quill, 3.4); for (const x of [30, 48]) { fillEll(g, x, 66, 5.4, 7.6, COL.ghost.ink); fillEll(g, x + 2, 67.4, 1.9, 2.5, COL.ghost.quill); } stroke(g, [[26, 84], [52, 84]], COL.ghost.ink, 2.2); pencilLine(g, 14, 104, 66, 102, 6, 0.6); pencilLine(g, 14, 116, 58, 114, 7, 0.6);
    lantern(g, 192, 106); tinyCourier(g, 192, 116, 1.4, -1); figure(g, drawTypos, drawTyposTell, { x: 112, y: 112, r: 15, state: 'warn', k: 0.8, word: 'BITE', facing: 0, look: { x: 190, y: 110 } }); dim(g, 130, 80, 185, 0.5);
  },
  (g) => {   // Crossed Out: whole shelves gone under one red line
    paperRoom(g, 240, 58, 150); inkedRoom(g, 240, 58, 150, (q) => { q.moveTo(-6, -6); q.lineTo(168, -6); for (let i = 0; i <= 12; i++) q.lineTo(172 - i * 5 + (i % 2 ? 8 : -3), i * 13.4 - 2); q.lineTo(-6, 160); q.closePath(); }); bookcase(g, 14, 10, 58, 60, 3, 1, 5); bookcase(g, 92, 10, 58, 60, 3, 1, 9); bookcase(g, 184, 12, 46, 58, 3, 0, 2);
    crossedOut(g, { x: 6, y: 26 }, { x: 150, y: 56 }, 8, 1); figure(g, drawPen, drawPenTell, { x: 178, y: 60, r: 20, state: 'strike', k: 1, width: 11, from: { x: 60, y: 146 }, to: { x: 178, y: 88 }, look: { x: 50, y: 116 } }); lantern(g, 48, 108); tinyCourier(g, 48, 116, 1.4, -1); dim(g, 116, 86, 180, 0.52);
  },
  (g) => {   // The Rough Draft: the same pose, on the other side of the line
    paperRoom(g, 240, 54, 150); inkedRoom(g, 240, 54, 150, (q) => { q.moveTo(-6, -6); for (let i = 0; i <= 12; i++) q.lineTo(120 + (i % 2 ? 7 : -5), i * 13.4 - 4); q.lineTo(-6, 160); q.closePath(); }); bookcase(g, 24, 8, 70, 58, 3, 1, 6); bookcase(g, 146, 8, 70, 58, 3, 0, 6); lantern(g, 70, 104); tinyCourier(g, 70, 112, 1.9);
    figure(g, drawDraft, drawDraftTell, { x: 166, y: 112, r: 18, state: 'walk', facing: Math.PI, look: { x: 70, y: 100 } }); put(g, draftCrump(), 218, 136, 0.55); put(g, draftCrump(), 134, 140, 0.42); dim(g, 120, 86, 180, 0.46);
  },
  (g) => {   // The Ghostwriter: it is still writing
    paperRoom(g, 240, 70, 150); inkedRoom(g, 240, 70, 150, blobPath(70, 124, 84, 42, 8)); figure(g, drawGhostwriter, null, { x: 166, y: 76, r: 24, state: 'alive', word: '....', gone: [1, 1, 1, 1], look: { x: 60, y: 130 } });
    note(g, 'THE EN', 42, 24, 0.96, -0.06, INK, 6.6); note(g, 'THE EN', 42, 24, 0.96, -0.06, COL.ghost.quill, 3.6); lantern(g, 62, 118); tinyCourier(g, 62, 126, 1.35); dim(g, 120, 78, 178, 0.5);
  },
];
/** A picture drawn once at SS px per unit, then only one drawImage. */
function picture(key, w, h, draw) { return part(key, [0, 0, w, h], (g) => { g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw(g); }, SS); }
export function drawChapter(ctx, i, x, y, w, h) { const n = Math.max(0, Math.min(4, i | 0)); ctx.drawImage(picture(`uwx|ch${n}`, 240, 150, SCENES[n]), x, y, w, h); }
/** Blank paper boards. The title is only half inked: the rest of it is still pencil. */
export function drawCover(ctx, x, y, w, h) {
  ctx.drawImage(picture('uwx|cover', 240, 336, (g) => {
    g.fillStyle = SPINE; g.fillRect(0, 0, 240, 336); g.fillStyle = FLOOR.rule; g.globalAlpha = 0.22; for (let i = 14; i < 336; i += 13) g.fillRect(20, i, 220, 1); g.globalAlpha = 1; g.fillStyle = '#241c30'; g.fillRect(0, 0, 18, 336); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(18, 0, 2, 336); for (const o of [0, 5]) for (const [a, b, c, d] of [[30 + o, 14 + o, 228 - o, 14 + o], [228 - o, 14 + o, 228 - o, 322 - o], [228 - o, 322 - o, 30 + o, 322 - o], [30 + o, 322 - o, 30 + o, 14 + o]]) pencilLine(g, a, b, c, d, a + b + o, o ? 0.5 : 0.85, o ? 1.1 : 1.8);
    g.save(); const p = blobPath(129, 210, 86, 90, 4); g.save(); g.translate(0, 90); inkedRoom(g, 240, 150, 260, blobPath(129, 120, 86, 90, 4)); g.restore(); g.beginPath(); p(g); g.clip(); bookcase(g, 48, 150, 46, 90, 4, 1, 3); bookcase(g, 166, 150, 46, 90, 4, 1, 8); glowAt(g, 129, 190, 100, 'rgba(232,226,255,0.34)'); g.restore();
    figure(g, drawGhostwriter, null, { x: 136, y: 214, r: 33, state: 'idle', look: { x: 134, y: 400 } }); note(g, 'THE', 129, 38, 1.25, 0, INK, 4.6);
    const W = 'UNWRITTEN'; for (let i = 0; i < 9; i++) at(g, 48 + i * 20.3, 74, 0, 1, 1, () => { if (i < 5) { writeGlyph(g, W[i], INK, 4.4, 1, 1.6); return; } writeGlyph(g, W[i], FLOOR.pencil, 5, 1, 1.6); writeGlyph(g, W[i], SPINE, 3, 1, 1.6); });
  }), x, y, w, h);
}
export function drawSpine(ctx, x, y, w, h) {
  ctx.drawImage(picture('uwx|spine', 78, 216, (g) => {
    g.fillStyle = SPINE; g.fillRect(0, 0, 78, 216); g.fillStyle = '#fffaf0'; g.fillRect(5, 0, 11, 216); g.fillStyle = dark(SPINE, 0.24); g.fillRect(60, 0, 18, 216); for (const b of [12, 146, 204]) { g.fillStyle = '#241c30'; g.fillRect(0, b - 2, 78, 5); pencilLine(g, 0, b + 7, 78, b + 7, b, 0.8, 1.4); }
    const W = 'UNWRITTEN'; g.save(); g.translate(39, 79); g.rotate(-Math.PI / 2); for (let i = 0; i < 9; i++) at(g, (i - 4) * 12.6, 0, 0, 1, 1, () => { writeGlyph(g, W[i], i < 5 ? INK : FLOOR.pencil, i < 5 ? 2.8 : 1.2, 1, 1.05); }); g.restore(); put(g, facePage('calm', 1), 34, 177, 0.82); for (const [a, b] of EYE) put(g, glint(1), 34 + a * 0.82, 178 + b * 0.82, 0.82); at(g, 60, 186, 0.3, 0.44, 0.44, () => put(g, quill())); g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(0, 0, 78, 216);
  }), x, y, w, h);
}
/** For registerArt('unwritten', UNWRITTEN_ART) in src/art/shelf.js. */
export const UNWRITTEN_ART = { cover: (g, w, h) => drawCover(g, 0, 0, w, h), pictures: Object.fromEntries(CHAPTERS.map((c, i) => [c.id, (g) => drawChapter(g, i, 0, 0, 120, 80)])) };
