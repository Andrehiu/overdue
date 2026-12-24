// The seven rogue authors (art for v2.1.0): one binding per book, each with its own attack. Drawing only, no game rules.
//
// CONTRACT
//   drawAuthor(ctx, e, env)        the boss at the CURRENT origin (render.js's boss frame has already moved, scaled and shaken it). About 100 x 90 px.
//   drawAuthorMarks(ctx, e, env)   floor warnings in ROOM coordinates, called from the boss's `tell` (after the lights). Also lifts his eye over the dark.
//   drawAuthorFallen(ctx, f, env)  the beaten book, in ROOM coordinates: f = { kind, x, y, phase, t, vs }, t = seconds since he fell (FALL_S, then it lies still).
//   warmAuthor(kind)               builds that author's sprites now (door screen); else each is built on first use. freeAuthor(kind) gives them back.
//   env = { time, motion, player, look, white }: motion false = every pose holds its clearest frame. player keeps a clear window round the hero in the
//     warnings (without it: no window) and turns his eye; else look (an angle), else his last look. white (or e.flash > 0) = the pale copy that
//     render.js lays over him through faint() (src/flash.js): never draw it at full strength.
//   e.prop = which prop he wears (src/art/author-props.js, propFor), 0 or none = the plain body. f.prop the same.
//   e reads: x, y, vs, trans, phase (1..3, angrier), flash, mode + cAim (today's charge), and e.au =
//     { kind, move: 'idle' | 'tell' | 'act' | 'rest', k: 0..1, t, under, stun: 0..1, marks: [{ type, x, y, r | x2, y2, w, k }] }
//   Nothing here changes e. An unknown kind draws as author-night, an unknown mark type as a plain circle, ring (r and w) or lane (x2, y2).
//
// MARKS: red = "will hit here", true to the px you give (k = how close the hit is). The rest never hurts.
//   type     | shape                     | what it says                       type      | shape            | what it says
//   stamp    | x y r                     | DUE lands here (red)               stamped   | x y r            | the ink it left, k fades it
//   splash   | x y r                     | he comes up here (red)             splashed  | x y r            | the spray, k spreads it
//   wake     | x y [x2 y2 = tail end]    | he swims here                      puddle    | x y r            | water of his own, k = how full
//   snap     | x y r                     | the jaws close here (red)          heard     | x y              | where he last heard you
//   shot     | x y x2 y2 w               | three shots go down here (red)     fired     | x y x2 y2 w      | a shot just went, k fades it
//   vine     | x y x2 y2 w               | a vine grows here (red); shoot it  cut       | x y x2 y2 w      | the cut vine, k withers it
//   ride     | x y x2 y2 w, or x y r w   | he rolls through here (red)        quarter   | x y r            | pages burst here (red)
//   erase    | x y r w (r = outer edge)  | this ring goes (red)               erased    | x y r w          | gone; k = how much is redrawn
//   line = shot, sink = puddle (the seam's names). A stamp with done: true has landed: it draws as stamped.
//   charge   | x y x2 y2 w               | today's charge (red). Without this mark, e.mode 'windup' draws it from e.cAim.
//
// COST: cached toon sprites. A frame is at most COST.body drawImage for the figure and a few live strokes; no filters, no shadowBlur, no canvases.

import { TAU, INK, GOLD, LIGHT, cacheGet, cacheSet, cacheDrop, tEll, tBox, tPoly, toon, fillEll, stroke, light, dark } from '../toon.js';
import { PROPS, PROP_BOX, drawProp } from './author-props.js';

export const AUTHOR_KINDS = ['author-night', 'author-sunken', 'author-horror', 'author-western', 'author-green', 'author-clock', 'author-draft'];
export const MARK_TYPES = ['stamp', 'stamped', 'splash', 'splashed', 'wake', 'puddle', 'snap', 'heard', 'shot', 'fired', 'vine', 'cut', 'ride', 'quarter', 'erase', 'erased', 'charge', 'line', 'sink'];
/** The marks that can hurt. Everything else is news. */
export const RED_MARKS = ['stamp', 'splash', 'snap', 'shot', 'vine', 'ride', 'quarter', 'erase', 'charge', 'line'];
export const COST = { body: 13, strokes: 8 };
export const FALL_S = 1.5;

/** Body colours: enemy hues, black, or paper. Green is only the plants on the Conservatory's book, as on that book's monsters. */
export const COL = {
  night: { cover: '#a06a3c', deep: '#5f3a20', card: '#f0cf9e', ribbon: '#ff4d5e', knob: '#6d4a30', ink: '#8a6a4c' },
  sunken: { cover: '#5a60d2', deep: '#2c2e78', page: '#f6ecd8', page2: '#c9cdf0', shell: '#fff1dc', tongue: '#8f94ea' },
  horror: { cover: '#8053b2', deep: '#432a6c', rim: '#ecd8ff', mouth: '#2a1444', gum: '#c9a2ee', thread: '#fff0e0' },
  western: { cover: '#d2ab72', deep: '#83603a', brim: '#a9804c', belt: '#543a26', glove: '#fff1e6', pen: '#ff4d5e' },
  green: { cover: '#6ea04a', deep: '#3c6230', petalA: '#ff7aa2', petalB: '#ffa04e', petalC: '#f0489a', heart: '#ffd3a6' },
  clock: { cover: '#a27a48', deep: '#5c3f26', bell: '#d2a24c', brass: '#d2a24c', dial: '#fff3d6', hand: '#5c3f26' },
  draft: { page: '#fbf6ea', page2: '#d9d3c6', red: '#e0243c', mark: '#5d5966', rubber: '#e8a9a4' },
};
export const TRIM = { page: '#fff1e2', line: '#c98a86', brass: '#b98a34', pencil: '#3a3642', leaf: '#5da04c', leafLt: '#86c05e', stem: '#3f7a3a', water: '#d8fbff', deepWater: '#06303f' };
const SIGN = { danger: '#ff4d5e', open: '#ffffff', eye: '#fff0ea' };
/** For the game: the light round him, his health bar and his death burst. */
export const AUTHOR_LOOK = {
  'author-night': { glow: 'rgba(255,190,120,1)', bar: '#b98048', burst: ['#a06a3c', '#fff1e2'] },
  'author-sunken': { glow: 'rgba(130,140,255,1)', bar: '#7278e2', burst: ['#5a60d2', '#f6ecd8'] },
  'author-horror': { glow: 'rgba(200,140,255,1)', bar: '#9c66d4', burst: ['#8053b2', '#ecd8ff'] },
  'author-western': { glow: 'rgba(255,205,140,1)', bar: '#d2ab72', burst: ['#d2ab72', '#fff1e6'] },
  'author-green': { glow: 'rgba(190,230,130,1)', bar: '#7fb255', burst: ['#6ea04a', '#ff7aa2'] },
  'author-clock': { glow: 'rgba(255,205,120,1)', bar: '#b98f45', burst: ['#7d5a38', '#c79c50'] },
  'author-draft': { glow: 'rgba(240,238,230,1)', bar: '#a8a4b0', burst: ['#fbf6ea', '#5d5966'] },
};

// ---------------------------------------------------------------- helpers
const clamp01 = (v) => (v > 0 ? (v < 1 ? v : 1) : 0);   // NaN gives 0
const mix = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);
const out = (k) => 1 - (1 - k) * (1 - k);
const back = (k) => { const c = 1.7, q = k - 1; return 1 + (c + 1) * q * q * q + c * q * q; };
const DENS = 2.5;   // px per unit: a story room on a 3x phone shows 2.1
export const LV = [Math.cos(LIGHT), Math.sin(LIGHT)];
/** A cached sprite cropped to a box: [x0, y0, x1, y1] round its own pivot. Keys start `au|<kind>|`. */
export function part(key, [x0, y0, x1, y1], draw, d = DENS) {
  let c = cacheGet(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = Math.ceil((x1 - x0) * d); c.height = Math.ceil((y1 - y0) * d);
    c.bx = x0; c.by = y0; c.bw = x1 - x0; c.bh = y1 - y0;
    const g = c.getContext('2d'); g.scale(d, d); g.translate(-x0, -y0); g.lineJoin = g.lineCap = 'round'; draw(g); cacheSet(key, c);
  }
  return c;
}
/** The hit flash: the same sprite in one pale tone. The game lays it on at 34% (src/flash.js). */
export function tinted(c) {
  if (c._t) return c._t;
  const w = document.createElement('canvas'); w.width = c.width; w.height = c.height;
  const g = w.getContext('2d'); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.92; g.fillStyle = '#fff0ec'; g.fillRect(0, 0, w.width, w.height);
  w.bx = c.bx; w.by = c.by; w.bw = c.bw; w.bh = c.bh; return (c._t = w);
}
export const lay = (ctx, c, x = 0, y = 0, rot = 0, sx = 1, sy = sx) => { ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); if (sx !== 1 || sy !== 1) ctx.scale(sx, sy); ctx.drawImage(c, c.bx, c.by, c.bw, c.bh); ctx.restore(); };
/** A part of the figure. The second pass over the dark (c.lit) skips it: only eyes and signs are drawn there. */
const D = (c, s, x, y, rot, sx, sy) => { if (!c.lit) lay(c.g, c.flash ? tinted(s) : s, x, y, rot, sx, sy); };
const rnd = (i, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const blob = (g, pts, col, b, lw) => toon(g, (q) => { q.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) { const p = pts[i]; if (p.length === 2) q.lineTo(p[0], p[1]); else if (p.length === 4) q.quadraticCurveTo(...p); else q.bezierCurveTo(...p); } q.closePath(); }, col, { cx: b[0], cy: b[1], rx: b[2], ry: b[3] }, LV, lw);
const live = (ctx, pts, col, w) => { ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); ctx.bezierCurveTo(pts[2], pts[3], pts[4], pts[5], pts[6], pts[7]); ctx.stroke(); };

// ---------------------------------------------------------------- the eye they all share: the Ghostwriter's own mark
const ER = 16;
export const ball = (tone) => part(`au|all|ball|${tone}`, [-22, -22, 22, 22], (g) => {
  fillEll(g, 0, 0, ER + 2.6, ER + 2.6, INK); fillEll(g, 0, 0, ER, ER, tone);
  g.save(); g.beginPath(); g.arc(0, 0, ER, 0, TAU); g.clip(); g.strokeStyle = 'rgba(90,20,50,0.22)'; g.lineWidth = 7; g.beginPath(); g.arc(3, 4, ER + 1.5, 0, TAU); g.stroke();
  for (const [a, l] of [[0.5, 5], [2.5, 6], [3.5, 4], [5.8, 5]]) stroke(g, [[Math.cos(a) * ER, Math.sin(a) * ER], [Math.cos(a + 0.12) * (ER - l), Math.sin(a + 0.12) * (ER - l)]], 'rgba(224,36,60,0.55)', 1); g.restore();
});
export const iris = (col) => part(`au|all|iris|${col}`, [-11, -11, 11, 11], (g) => {
  fillEll(g, 0, 0, 9, 9, INK); fillEll(g, 0, 0, 7.6, 7.6, col); fillEll(g, 1.2, 1.8, 5.6, 5.2, light(col, 0.35)); fillEll(g, 0, 0, 4, 4.6, INK); fillEll(g, -2.8, -3.2, 2.3, 2.3, '#fff'); fillEll(g, 2.6, 3, 1, 1, '#fff');
});
const LIDS = ['calm', 'angry1', 'angry2', 'angry3', 'shut', 'dizzy', 'cross'];
/** What lies over the eye: a lid in the cover's colour, or a whole other eye. */
export const lid = (kind, col) => part(`au|all|lid|${kind}|${col}`, [-24, -24, 24, 24], (g) => {
  if (kind === 'dizzy') { g.strokeStyle = INK; g.lineWidth = 2.8; g.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU * 2.4, r = 1 + i / 60 * 12; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); return; }
  if (kind === 'cross') { for (const s of [-1, 1]) stroke(g, [[-7.5 * s, -7.5], [7.5 * s, 7.5]], INK, 5); return; }
  const full = kind === 'shut', c = light(col, 0.12);
  g.save(); g.beginPath(); g.arc(0, 0, ER + 2.6, 0, TAU); g.clip();
  if (full) { g.fillStyle = INK; g.fillRect(-24, -24, 48, 48); fillEll(g, 0, 0, ER, ER, c); fillEll(g, -5, -7, 5, 2.6, light(col, 0.4)); }
  else {
    const [o, m] = { calm: [-6, -7], angry1: [-10, -4], angry2: [-12, -2], angry3: [-15, 0] }[kind];   // outer and middle height: the V deepens
    g.beginPath(); g.moveTo(-24, -26); g.lineTo(24, -26); g.lineTo(20, o); g.quadraticCurveTo(9, mix(o, m, 0.85), 0, m); g.quadraticCurveTo(-9, mix(o, m, 0.85), -20, o); g.closePath(); g.fillStyle = c; g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
    g.strokeStyle = INK; g.lineWidth = 2.6; g.beginPath(); g.arc(0, 0, ER + 1.3, Math.PI, TAU); g.stroke();
    fillEll(g, -6, -12, 4, 1.8, light(col, 0.4), -0.3);
  }
  g.restore();
  if (kind === 'shut') { g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.arc(0, -4, 11, 0.4, Math.PI - 0.4); g.stroke(); }
});
/** The eye, looking at the player. Drawn again over the dark, so it is always the brightest thing on him. o = { s, lid, col, iris, tone, rot } */
function eye(c, x, y, o) {
  const g = c.g, tone = o.tone || '#fff8ee', kind = o.lid || (c.dead ? 'cross' : c.stun ? 'dizzy' : c.move === 'rest' ? 'calm' : `angry${c.p}`), s = o.s || 1;
  if (c.lit && (c.flash || c.dead)) return;
  g.save(); g.translate(x, y); if (s !== 1) g.scale(s, s);
  const b = ball(tone), f = c.flash ? tinted : (q) => q; if (c.lit) g.globalAlpha = o.lift ?? 0.75;
  g.drawImage(f(b), b.bx, b.by, b.bw, b.bh);
  if (!c.flash && !['dizzy', 'cross', 'shut'].includes(kind)) { const q = iris(c.p === 3 ? '#ff1f3d' : o.iris), a = c.look - (o.rot || 0); lay(g, q, Math.cos(a) * 6.4, Math.sin(a) * 5.4 + (kind === 'calm' ? 1.5 : 1)); }
  const l = lid(kind, o.col); lay(g, f(l), 0, 0, kind === 'dizzy' && c.motion ? c.time * 5 : 0);
  g.restore();
}
const star = () => part('au|all|star', [-10, -10, 10, 10], (g) => tPoly(g, Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 3.2 : 7.6, a = -Math.PI / 2 + i * TAU / 10; return [Math.cos(a) * r, Math.sin(a) * r]; }), GOLD, LV, 3.2));
const page = () => part('au|all|page', [-12, -14, 12, 14], (g) => { tPoly(g, [[-8, -10], [7, -11], [9, 9], [-7, 11]], TRIM.page, LV, 3.6); for (const y of [-5, -1, 3]) stroke(g, [[-4, y], [5, y - 0.6]], TRIM.line, 1.5); });
/** Ink cracks from phase 2, more in phase 3: drawn into the cover sprites, so they cost nothing. */
function wear(g, p, list, col = INK) { for (let i = 0; i < list.length && i < (p - 1) * 2; i++) { const [x, y, a, s] = list[i]; g.save(); g.translate(x, y); g.rotate(a); stroke(g, [[0, 0], [5 * s, 3 * s], [8 * s, -1 * s], [14 * s, 3 * s]], col, 2.2); stroke(g, [[8 * s, -1 * s], [10 * s, -6 * s]], col, 1.6); g.restore(); } }
const lines = (g, x0, x1, y0, n, gap, col = TRIM.line, w = 1.5, tilt = 0) => { for (let i = 0; i < n; i++) stroke(g, [[x0, y0 + i * gap], [i % 3 === 2 ? mix(x0, x1, 0.65) : x1, y0 + i * gap + tilt]], col, w); };

// ======================================================================
// The Night Shift: a library ledger. A card in its pocket, a date stamp on a ribbon
// ======================================================================
const N = COL.night;
/** Half an open book, spine at x = 0, going right (d = 1) or left (-1). */
function openHalf(g, d, cover, paper, lw) {
  blob(g, [[0, -31], [d * 24, -42, d * 50, -38], [d * 52, 30], [d * 25, 28, 0, 38]], cover, [d * 26, -2, 27, 38], lw);
  for (const [x, y, s] of [[50, -37, 1], [51.4, 30, -1]]) { g.beginPath(); g.moveTo(d * x, y); g.lineTo(d * (x - 10), y); g.lineTo(d * x, y + s * 10); g.closePath(); g.fillStyle = GOLD; g.fill(); }
  for (let i = 2; i >= 0; i--) { const o = i * 1.6; g.beginPath(); g.moveTo(0, -27 + o); g.quadraticCurveTo(d * 22, -37 + o, d * (42 + o), -32 + o); g.lineTo(d * (43 + o), 24 + o); g.quadraticCurveTo(d * 22, 22 + o, 0, 32); g.closePath(); g.fillStyle = i ? dark(paper, 0.2 + i * 0.08) : paper; g.fill(); if (i === 0) { g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke(); } }
  const s = g.createLinearGradient(0, 0, d * 20, 0); s?.addColorStop?.(0, 'rgba(70,20,30,0.5)'); s?.addColorStop?.(1, 'rgba(70,20,30,0)'); g.fillStyle = s || 'rgba(70,20,30,0.1)'; g.fillRect(d < 0 ? -20 : 0, -34, 20, 64);
}
const nightL = (p) => part(`au|night|L${p}`, [-58, -48, 6, 44], (g) => {   // the date-due slip
  openHalf(g, -1, N.cover, TRIM.page); g.fillStyle = N.cover; g.beginPath(); g.moveTo(-39, -26); g.lineTo(-17, -29); g.lineTo(-17, -22); g.lineTo(-39, -19); g.fill();
  for (let i = 0; i < 5; i++) { const y = -13 + i * 7.6; stroke(g, [[-40, y + 4], [-17, y + 3]], '#d8bd98', 1); if (i < 4) { stroke(g, [[-38, y], [-31, y - 0.6]], i === 3 ? N.knob : N.ink, 2.6); stroke(g, [[-26, y - 0.8], [-19, y - 1.2]], i > 1 ? N.knob : N.ink, 2.6); } }
  stroke(g, [[-28.6, -17], [-28.6, 21]], '#d8bd98', 1); wear(g, p, [[-50, -22, 0.7, 0.8], [-34, 12, -0.4, 0.8], [-46, 14, -1, 0.7], [-22, -30, 1.6, 0.8]]);
});
const nightR = (p) => part(`au|night|R${p}`, [-6, -72, 58, 44], (g) => {   // the pocket, with its card up like a flag
  g.save(); g.translate(31, -30); g.rotate(0.13); tBox(g, -10, -34, 20, 46, 2, '#fff6e6', LV); stroke(g, [[-6, -28], [6, -28]], N.knob, 3); lines(g, -6, 6, -22, 4, 4.6, N.knob, 1.6); g.restore();
  openHalf(g, 1, N.cover, TRIM.page);
  tPoly(g, [[15, -8], [22, -9], [28, -3], [34, -10], [41, -10], [41, 18], [15, 21]], N.card, LV, 3); stroke(g, [[19, 8], [37, 6]], N.knob, 2); stroke(g, [[19, 13], [31, 12]], N.knob, 1.6); lines(g, 15, 40, -26, 3, 5);
  wear(g, p, [[44, 2, 2, 0.8], [20, -30, 0.6, 0.8], [36, 22, -2.4, 0.8], [6, 20, -0.6, 0.8]]);
});
const spineOf = (key, cover, band, h = 39) => part(`au|${key}|spine`, [-12, -h - 6, 12, h + 6], (g) => { tBox(g, -7, -h, 14, h * 2, 4, cover, LV); for (const y of [-h + 6, h - 6]) stroke(g, [[-5, y], [5, y]], band, 2.6); });
/** At rest the whole book is one sprite that breathes; the halves only come apart to swing. */
const nightSpine = (w) => (w ? part(`au|night|spine${w}`, PROP_BOX.night, (g) => { lay(g, spineOf('night', N.deep, GOLD)); drawProp(g, w); }) : spineOf('night', N.deep, GOLD));
const nightBook = (p, w) => part(`au|night|book${p}|${w}`, w ? PROP_BOX.night : [-58, -72, 58, 48], (g) => { lay(g, nightL(p)); lay(g, nightR(p)); lay(g, nightSpine(w)); });
const dateStamp = () => part('au|night|stamp', [-24, -46, 24, 14], (g) => {   // pivot = its rubber face
  tBox(g, -4.5, -30, 9, 16, 3, N.knob, LV); tEll(g, 0, -34, 9, 8, N.cover, LV); tBox(g, -17, -17, 34, 13, 4, N.knob, LV); g.fillStyle = GOLD; g.fillRect(-15, -13, 30, 2.6);
  tBox(g, -15, -5, 30, 9, 2, N.ribbon, LV); for (const x of [-9, -3, 3, 9]) stroke(g, [[x, -2.6], [x, 1.4]], '#7a0f1c', 2);
});
function rigNight(c) {
  const { k, move } = c, s = c.side, beat = move === 'act' ? (k * 3) % 1 : 0, q = move === 'tell' ? back(k) : move === 'act' ? 1 : 0;
  const slam = move === 'act' ? (beat < 0.35 ? ease(beat / 0.35) : 1 - ease((beat - 0.35) / 0.65)) : 0;
  const flap = c.sw(4.2, 0.07) - 0.2 * q + 0.42 * slam + (c.stun || c.dead ? 0.3 : 0);
  let x = mix(56, 40, q) + slam * 14, y = mix(-6, -56, q) + slam * 78 + c.sw(2.4, 3), a = mix(0.25, -0.5, q) + slam * 0.6 + c.sw(1.9, 0.12);
  if (c.stun || c.dead) { x = 54; y = 42; a = 1.5; }
  if (!c.lit) for (const [col, w] of [[INK, 8], [N.ribbon, 4.4]]) live(c.g, [0, -36, s * 14, -66, s * (x - 4), y - 74, s * x, y - 34], col, w);
  if (move === 'tell' || move === 'act' || c.stun || c.dead) { D(c, nightL(c.p), 0, 0, -flap); D(c, nightR(c.p), 0, 0, flap); D(c, nightSpine(c.w)); } else D(c, nightBook(c.p, c.w), 0, 0, 0, 1 + c.sw(4.2, 0.025), 1 - c.sw(4.2, 0.015));
  eye(c, 0, -2, { col: N.cover, iris: '#ff8a3d' });
  D(c, dateStamp(), s * x, y, s * a, 1.1);
}

// ======================================================================
// The Sunken Stacks: a book the water got into. Swollen fan of pages, barnacles, a dripping bookmark
// ======================================================================
const W = COL.sunken;
const barnacle = (g, x, y, r, a = 0) => { g.save(); g.translate(x, y); g.rotate(a); tPoly(g, [[-r, r * 0.7], [-r * 0.5, -r * 0.7], [r * 0.5, -r * 0.7], [r, r * 0.7]], W.shell, LV, 2.6); fillEll(g, 0, -r * 0.6, r * 0.46, r * 0.26, W.deep); for (const u of [-0.45, 0.1, 0.55]) stroke(g, [[u * r * 0.7, -r * 0.2], [u * r * 1.2, r * 0.55]], '#c98a86', 1); g.restore(); };
const swollen = (p) => part(`au|sunken|fan${p}`, [-66, -56, 66, 28], (g) => {   // the pages, fanned out by the water
  const n = 15;
  for (const back0 of [1, 0]) for (let j = 0; j < n; j++) {
    const i = j % 2 ? n - 1 - (j >> 1) : j >> 1; if ((i % 2 === 0) !== !!back0) continue;
    const a = mix(-Math.PI + 0.02, -0.02, i / (n - 1)), len = 53 + 5 * rnd(i, p) - (p === 3 && i % 5 === 2 ? 13 : 0);
    g.save(); g.translate(0, 14); g.rotate(a); blob(g, [[0, -3], [len * 0.5, -10, len * 0.72, -7], [len, -11, len + 2, -3], [len - 4, 1, len + 1, 5], [len * 0.9, 10, len * 0.7, 7], [len * 0.5, 8, 0, 3]], back0 ? W.page2 : W.page, [len * 0.55, 0, len * 0.5, 9], 3.4);
    stroke(g, [[24, -1], [len * 0.7, -2], [len - 8, 1]], '#a3a6cc', 1.4); g.restore();
  }
});
const sunkenTop = (w) => part(`au|sunken|top${w}`, PROP_BOX.sunken, (g) => { lay(g, crown(), 33, -29, 0.7); drawProp(g, w); });
const hull = (p, w = 0) => (w ? part(`au|sunken|hull${p}|${w}`, PROP_BOX.ring, (g) => { lay(g, hull(p)); drawProp(g, w); }) : part(`au|sunken|hull${p}`, [-66, -14, 66, 50], (g) => {   // the covers, curled up like a shell
  blob(g, [[-60, -6], [-62, 40, 0, 42], [62, 40, 60, -6], [50, 14, 26, 12], [0, 24, -26, 12], [-50, 14, -60, -6]], W.cover, [0, 24, 56, 18]);
  for (const s of [-1, 1]) { stroke(g, [[s * 54, 8], [s * 40, 24], [s * 20, 32]], W.deep, 2.2); stroke(g, [[s * 47, 6], [s * 36, 17]], light(W.cover, 0.35), 2.4); fillEll(g, s * 30, 28, 2.6, 2, W.deep); }
  tBox(g, -9, 8, 18, 33, 5, W.deep, LV); for (const y of [30, 36]) stroke(g, [[-6, y], [6, y]], '#e0a24a', 2);
  barnacle(g, -46, 9, 8, -0.5); barnacle(g, -35, 17, 6, -0.2); barnacle(g, -53, 0, 5, -0.8); barnacle(g, 42, 13, 7, 0.4); barnacle(g, 52, 4, 5, 0.7);
  wear(g, p, [[-26, 24, 0.4, 0.9], [20, 28, -0.6, 0.9], [34, 22, 0.6, 0.7], [-14, 34, -2.6, 0.7]]);
}));
const crown = () => part('au|sunken|crust', [-18, -14, 22, 14], (g) => { barnacle(g, -6, 2, 9, -0.2); barnacle(g, 7, 3, 7, 0.25); barnacle(g, 1, 7, 5); });
const tongue = () => part('au|sunken|tongue', [-10, -4, 12, 42], (g) => { blob(g, [[-6, 0], [6, 0], [10, 14, 4, 24], [2, 30, 7, 37], [0, 32], [-7, 38], [-3, 26, -4, 22], [-9, 12, -6, 0]], W.tongue, [0, 17, 7, 18], 3.6); stroke(g, [[-1, 5], [1, 14], [-1, 24]], '#c9cdf6', 1.8); });
const drip = () => part('au|sunken|drip', [-6, -8, 6, 6], (g) => { g.beginPath(); g.moveTo(0, -7); g.quadraticCurveTo(5, -1, 3.4, 2); g.arc(0, 1.6, 3.6, 0.2, Math.PI - 0.2); g.quadraticCurveTo(-5, -1, 0, -7); g.fillStyle = TRIM.water; g.strokeStyle = TRIM.deepWater; g.lineWidth = 1.6; g.fill(); g.stroke(); });
const foam = (half) => part(`au|sunken|foam${half}`, [-72, -16, 72, 20], (g) => { if (half) { g.beginPath(); g.rect(-72, half > 0 ? 0 : -16, 144, half > 0 ? 20 : 16); g.clip(); } for (const [c, w] of [[TRIM.deepWater, 8], [TRIM.water, 3.6]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= 48; i++) { const a = i / 48 * TAU, r = 1 + 0.05 * Math.sin(a * 7); g.lineTo(Math.cos(a) * 62 * r, Math.sin(a) * 11 * r); } g.closePath(); g.stroke(); } });
const shade = () => part('au|sunken|shade', [-64, -26, 64, 26], (g) => { fillEll(g, 0, 0, 58, 19, 'rgba(60,14,48,0.55)'); fillEll(g, 0, 0, 44, 13, 'rgba(120,30,84,0.5)'); });
function rigSunken(c) {
  const { k, move, g } = c, t = c.time;
  if (c.under) { D(c, shade(), 0, 4, 0, 1 + c.sw(5, 0.04), 1); if (!c.lit) for (const r of [0, 0.5]) { const q = c.motion ? (t * 0.8 + r) % 1 : 0.4 + r * 0.6; g.globalAlpha = 0.7 * (1 - q); lay(g, foam(0), 0, 4, 0, 0.5 + q * 0.5); g.globalAlpha = 1; } return; }
  const up = move === 'act' ? back(clamp01(c.t / 0.3)) : 1, sink = move === 'tell' ? ease(clamp01((k - 0.25) / 0.75)) : 1 - Math.min(1, up), puff = move === 'tell' ? Math.sin(clamp01(k / 0.4) * Math.PI) * 0.12 : c.sw(2.2, 0.025);
  const wet = move === 'tell' || move === 'act', low = c.stun || c.dead ? 0.8 : 1, y = sink * 74 - (up > 1 ? (up - 1) * 90 : 0);
  if (wet) D(c, foam(-1), 0, 24, 0, 1 + c.sw(9, 0.03));
  g.save(); if (wet) { g.beginPath(); g.rect(-90, -140, 180, 164); g.ellipse(0, 24, 62, 11, 0, 0, Math.PI); g.clip(); }
  g.translate(0, y); g.scale(1 + puff, (1 + puff) * low);
  D(c, swollen(c.p), 0, 0, 0, 1 + c.sw(2.2, 0.02), 1); if (c.w && c.w !== 11) D(c, sunkenTop(c.w)); else D(c, crown(), 33, -29, 0.7);
  if (!wet) D(c, tongue(), 0, 34, c.sw(2.6, 0.16));
  D(c, hull(c.p, c.w === 11 ? 11 : 0)); eye(c, 0, -4, { s: 1.12, col: W.cover, iris: '#ffb52e', tone: '#fff3e0' }); g.restore();
  if (wet) D(c, foam(1), 0, 24, 0, 1 + c.sw(9, 0.03));
  else for (const [x, o] of [[-3, 0], [-48, 0.55], [46, 0.3]]) { const q = c.motion ? (t * 0.9 + o) % 1 : 0.3; if (!c.lit) { g.globalAlpha = 1 - q * q; D(c, drip(), x, (x === -3 ? 74 : 30) + q * 26); g.globalAlpha = 1; } }
}

// ======================================================================
// The Horror: black, stitched shut, one eye. A trap that listens
// ======================================================================
const H = COL.horror, MOUTH = 13;
const teethOf = (g, y, d, n, w, h, seed) => { for (let i = 0; i < n; i++) { const x = mix(-w, w, (i + 0.5) / n), b = w / n * 0.98; tPoly(g, [[x - b, y], [x + b, y], [x + (rnd(i, seed) - 0.5) * 4, y + d * h * (0.75 + 0.4 * rnd(i, seed + 3))]], i % 2 ? TRIM.page : '#ffd9c8', LV, 2.6); } };
const rimmed = (g, pts, b) => { g.beginPath(); pts.forEach((p, i) => (i ? (p.length === 2 ? g.lineTo(...p) : g.quadraticCurveTo(...p)) : g.moveTo(...p))); g.closePath(); g.strokeStyle = INK; g.lineWidth = 8.6; g.stroke(); g.strokeStyle = H.rim; g.lineWidth = 4.4; g.stroke(); blob(g, pts, H.cover, b, 1.6); };
const jawTop = (p, w) => part(`au|horror|top${p}|${w}`, w ? PROP_BOX.horror : [-56, -72, 56, 40], (g) => {
  drawProp(g, w);
  teethOf(g, MOUTH - 4, 1, 8, 32, 17, p);
  // the corners have peeled up into horns
  rimmed(g, [[-37, MOUTH], [-36, -36], [-40, -46, -52, -62], [-28, -56, -20, -48], [0, -44, 20, -48], [28, -56, 52, -62], [40, -46, 36, -36], [37, MOUTH], [0, MOUTH - 5, -37, MOUTH]], [0, -20, 36, 34]);
  g.strokeStyle = '#9468c4'; g.lineWidth = 2.2; g.beginPath(); g.roundRect(-29, -39, 58, 60, 5); g.save(); g.beginPath(); g.rect(-40, -60, 80, 60 + MOUTH - 6); g.clip(); g.beginPath(); g.roundRect(-29, -39, 58, 60, 5); g.stroke(); g.restore();
  for (const s of [-1, 1]) { stroke(g, [[s * 46, -57], [s * 34, -48]], '#b58ad8', 2.4); fillEll(g, s * 23, -33, 2.4, 2.4, H.rim); }
  wear(g, p, [[-26, -8, -0.5, 1], [14, -36, 0.5, 0.9], [18, 2, -0.9, 0.9], [-24, -32, 0.6, 0.7]], H.gum);
});
const jawLow = (p) => part(`au|horror|low${p}`, [-48, -20, 48, 60], (g) => {
  teethOf(g, MOUTH - 7, -1, 7, 30, 15, p + 7);
  rimmed(g, [[-37, MOUTH], [0, MOUTH - 5, 37, MOUTH], [36, 40], [26, 44, 22, 41], [10, 47, 4, 42], [-8, 47, -14, 42], [-24, 46, -36, 40]], [0, 28, 36, 17]);
  for (const x of [-24, -8, 10, 25]) stroke(g, [[x, 32], [x + 1, 38]], '#9468c4', 2);
  g.strokeStyle = '#9468c4'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-29, 18); g.lineTo(-29, 31); g.lineTo(29, 31); g.lineTo(29, 18); g.stroke();
});
const throat = () => part('au|horror|throat', [-36, -30, 36, 30], (g) => { tEll(g, 0, 0, 31, 24, H.mouth, LV); for (const r of [24, 17, 10]) { g.strokeStyle = r === 17 ? '#7a4ab0' : '#160a26'; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 2, r, r * 0.76, 0, 0, TAU); g.stroke(); } });
const stitches = (loose) => part(`au|horror|stitch${loose}`, [-46, -14, 46, 16], (g) => {
  for (let i = 0; i < 7; i++) { const x = mix(-31, 31, i / 6), y = -3 * Math.sin((i + 0.5) / 7 * Math.PI); for (const [c, w] of [[INK, 6.4], [H.thread, 3]]) { if (loose) { stroke(g, [[x - 3, y - 7], [x + (i % 2 ? 3 : -1), y - 1]], c, w); continue; } stroke(g, [[x - 3.6, y - 7], [x + 3.6, y + 7]], c, w); stroke(g, [[x + 3.6, y - 7], [x - 3.6, y + 7]], c, w); } }
});
function rigHorror(c) {
  const { k, move, g } = c;
  // tell: shut and gone in the dark but for the eye. act: the stitches burst
  const hide = move === 'tell' ? ease(clamp01(k / 0.25)) : 0, snap = move === 'act' ? (k < 0.3 ? out(k / 0.3) : k < 0.55 ? 1 : 1 - ease((k - 0.55) / 0.45)) : 0, strain = move === 'idle' && c.motion ? Math.max(0, Math.sin(c.time * 1.7)) ** 6 * 0.12 : 0, gap = Math.max(snap, strain, c.dead ? 0.5 : c.stun ? 0.25 : 0);
  const o = gap * 21, tr = hide && c.motion ? Math.sin(c.time * 50) * 0.8 * hide : 0;
  g.save(); g.translate(tr, 0); g.scale(1 - hide * 0.12 + snap * 0.14, 1 - hide * 0.06 + snap * 0.1); if (!c.lit) g.globalAlpha = 1 - hide * 0.86;
  if (gap > 0.02) D(c, throat(), 0, MOUTH + 1, 0, 1, Math.min(1.15, gap * 1.3 + 0.1));
  D(c, jawLow(c.p), 0, o * 0.8, snap * 0.05 * c.side); D(c, jawTop(c.p, c.w), 0, -o, -snap * 0.09 * c.side);
  if (gap < 0.2) D(c, stitches(0), 0, MOUTH); else D(c, stitches(1), 0, MOUTH - o);
  if (!c.lit) g.globalAlpha = 1;
  if (hide && c.lit) { g.globalAlpha = 0.5 * hide; const h = halo(); lay(g, h, 0, -17, 0, 1 + c.sw(8, 0.06)); g.globalAlpha = 1; }
  eye(c, 0, -17 - o, { s: 1.06 + hide * 0.12, col: '#8252b4', iris: '#ff3b4e', tone: '#ffe9dc', lift: 0.75 + 0.25 * hide, lid: hide > 0.5 && !c.flash && !c.stun ? 'angry3' : undefined }); g.restore();
}
const halo = () => part('au|horror|halo', [-44, -44, 44, 44], (g) => { const q = g.createRadialGradient(0, 0, 12, 0, 0, 44); q?.addColorStop?.(0, 'rgba(255,60,80,0.8)'); q?.addColorStop?.(1, 'rgba(255,60,80,0)'); g.fillStyle = q || 'rgba(255,60,80,0.2)'; g.fillRect(-44, -44, 88, 88); });

// ======================================================================
// The Western: tooled leather, a star, a holster. Its cover curls like a hat brim, and it stands in boots
// ======================================================================
const Q = COL.western;
const legs = () => part('au|western|legs', [-46, -8, 46, 30], (g) => {
  for (const s of [-1, 1]) {
    for (const [c, w] of [[INK, 13], [Q.deep, 8.4]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(s * 15, -4); g.quadraticCurveTo(s * 29, 4, s * 21, 13); g.stroke(); }   // bow legs
    blob(g, [[s * 14, 6], [s * 27, 5], [s * 27, 14], [s * 42, 15, s * 41, 24], [s * 14, 24]], Q.belt, [s * 26, 15, 14, 9], 3.6); stroke(g, [[s * 15, 24], [s * 40, 24]], INK, 3.4); stroke(g, [[s * 16, 9], [s * 26, 8]], Q.cover, 2.2);
    lay(g, star(), s * 11, 19, 0.3, 0.62);   // spur
  }
});
const leather = (p, armed, w) => part(`au|western|body${p}${armed}|${w}`, w ? PROP_BOX.western : [-65, -59, 65, 47], (g) => {
  if (armed) lay(g, butt(), 38, 16, 0.2);
  blob(g, [[-23, -34], [-27, -57, -12, -55], [-2, -48, 0, -48], [2, -48, 12, -55], [27, -57, 23, -34]], Q.brim, [0, -44, 23, 11]); drawProp(g, w);   // the headband of the spine, dented like a crown
  tBox(g, -28, -30, 70, 73, 4, Q.deep, LV); tBox(g, -30, -30, 68, 70, 3, TRIM.page, LV); for (const x of [34.6, 36.6]) stroke(g, [[x, -26], [x, 36]], TRIM.line, 1); for (const y of [37.4]) stroke(g, [[-26, y], [35, y]], TRIM.line, 1);   // back cover and page block
  tBox(g, -33, -34, 65, 69, 5, Q.cover, LV);
  g.setLineDash([4, 4]); g.strokeStyle = '#ffd6b0'; g.lineWidth = 1.8; g.beginPath(); g.roundRect(-27, -24, 54, 54, 4); g.stroke(); g.setLineDash([]);
  for (const s of [-1, 1]) { g.strokeStyle = Q.deep; g.lineWidth = 2; g.beginPath(); g.arc(s * 19, 24, 6, s < 0 ? -1.6 : -3.2, s < 0 ? 1.4 : 0.1); g.stroke(); }   // tooling
  blob(g, [[-62, -48], [-50, -30, -30, -34], [0, -28, 30, -34], [50, -30, 62, -48], [62, -20, 34, -22], [0, -16, -34, -22], [-62, -20, -62, -48]], Q.brim, [0, -30, 58, 12]);   // the curled brim
  stroke(g, [[-54, -34], [-34, -27], [0, -23], [34, -27], [54, -34]], light(Q.brim, 0.3), 1.8); stroke(g, [[-20, -38], [0, -34], [20, -38]], Q.belt, 4);
  wear(g, p, [[-31, -4, 0.6, 1], [18, 12, -0.5, 0.9], [-24, 28, -0.6, 0.8], [30, -12, 2.4, 0.8]]);
  lay(g, belt()); lay(g, badge(), -21, -13, 0, 0.92);
});
const belt = () => part('au|western|belt', [-44, -4, 50, 48], (g) => {
  tPoly(g, [[-36, 6], [36, 16], [35, 25], [-36, 15]], Q.belt, LV, 3.4); for (const x of [-29, -21, -13, 11, 19]) { const y = 10.6 + x * 0.14; stroke(g, [[x, y - 3], [x, y + 4]], INK, 5); stroke(g, [[x, y - 3], [x, y + 4]], GOLD, 2.6); }
  g.save(); g.translate(-1, 15); g.rotate(0.14); tBox(g, -7, -6.5, 14, 13, 2, GOLD, LV); g.fillStyle = Q.belt; g.fillRect(-3, -2.6, 6, 5.2); g.restore();
  blob(g, [[26, 12], [46, 16], [45, 34], [40, 45, 33, 41], [27, 32, 26, 12]], Q.deep, [36, 27, 10, 15], 3.6); stroke(g, [[30, 20], [41, 22]], '#ffd6b0', 1.8); stroke(g, [[32, 34], [38, 35]], '#ffd6b0', 1.6);   // holster, on the outline
});
const badge = () => part('au|western|badge', [-14, -14, 14, 14], (g) => { tPoly(g, Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 5 : 10.5, a = -Math.PI / 2 + i * TAU / 10; return [Math.cos(a) * r, Math.sin(a) * r]; }), GOLD, LV, 3.4); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5; fillEll(g, Math.cos(a) * 10, Math.sin(a) * 10, 2, 2, '#fff3b0'); } fillEll(g, 0, 0, 2.6, 2.6, TRIM.brass); });
const butt = () => part('au|western|butt', [-10, -16, 14, 8], (g) => { blob(g, [[-4, 4], [-3, -6], [2, -12, 9, -10], [8, -3, 5, 4]], Q.pen, [2, -3, 7, 8], 3.2); });
const gun = () => part('au|western|gun', [-16, -18, 46, 20], (g) => {   // a fountain pen that is a revolver, aimed along +x
  tBox(g, 4, -9, 24, 9, 2.5, Q.pen, LV); tPoly(g, [[28, -9], [42, -4.5], [28, 0]], '#f3d9b0', LV, 3); stroke(g, [[30, -4.5], [38, -4.5]], INK, 1.6); tEll(g, 10, -2, 7, 6.6, '#a83a50', LV, 0, 3); for (const a of [0, 2.1, 4.2]) fillEll(g, 10 + Math.cos(a) * 3.4, -2 + Math.sin(a) * 3.2, 1.5, 1.5, INK);
  tEll(g, -1, 3, 10, 9.4, Q.glove, LV); for (const y of [0, 5]) stroke(g, [[3, y], [9, y]], '#d9a08c', 2); stroke(g, [[-9, -2], [-7, 9]], Q.pen, 3);
});
const hand = () => part('au|western|hand', [-16, -14, 16, 18], (g) => { tEll(g, 0, -1, 10, 9, Q.glove, LV); for (const x of [-6, 0, 6]) tEll(g, x, 8, 3.2, 5.4, Q.glove, LV, 0, 2.8); fillEll(g, 0, 1, 7, 5, Q.glove); stroke(g, [[-8, -7], [8, -7]], Q.pen, 3); });
const muzzle = () => part('au|western|muzzle', [-8, -20, 34, 20], (g) => { tPoly(g, [[0, 0], [9, -6], [8, -16], [17, -7], [31, -8], [22, 0], [31, 8], [17, 7], [8, 16], [9, 6]], '#ffe08a', LV, 3); fillEll(g, 10, 0, 6, 4, '#fff'); });
function rigWestern(c) {
  const { k, move, g } = c, s = c.side, on = move === 'tell' || move === 'act', q = move === 'tell' ? back(clamp01(k / 0.4)) : move === 'act' ? 1 : 0, beat = (k * 3) % 1, kick = move === 'act' ? Math.max(0, 1 - beat / 0.55) : 0, a = c.aim;
  D(c, legs(), 0, 38 - (c.dead ? 6 : 0), 0, 1 + 0.12 * q, 1);
  g.save(); g.translate(-Math.cos(a) * kick * 5, 4 * q + c.bob * 0.4 - Math.sin(a) * kick * 3); if (c.motion && move === 'idle') g.rotate(Math.sin(c.time * 1.8) * 0.05); if (s < 0) g.scale(-1, 1);
  D(c, leather(c.p, !on && !c.dead ? 1 : 0, c.w)); if (s < 0) g.scale(-1, 1);
  eye(c, 3 * s, -6, { col: Q.cover, iris: '#ffb52e' });
  if (!c.dead) {
    if (on) { const f = Math.cos(a) < 0 ? -1 : 1, d = mix(20, 47, q) - kick * 9, x = Math.cos(a) * d + s * 8 * (1 - Math.abs(Math.cos(a))), y = Math.sin(a) * d * 0.8 + 3; const b = a - f * kick * 0.22; D(c, gun(), x, y, b, 1.12, 1.12 * f); if (kick > 0.3 && c.lit) lay(g, muzzle(), x + Math.cos(b) * 46 + Math.sin(b) * 5 * f, y + Math.sin(b) * 46 - Math.cos(b) * 5 * f, b, 0.7 + kick * 0.5); }
    else D(c, hand(), s * (c.stun ? 48 : 47 + c.sw(9, 1.4)), c.stun ? 30 : 6 + c.sw(2.6, 2.4), s * -0.3);
  }
  g.restore();
}

// ======================================================================
// The Overgrown Conservatory: a book gone to seed. Flowers between the pages, roots out of the spine
// ======================================================================
const G = COL.green;
const leafAt = (g, x, y, a, s, col = TRIM.leaf) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); blob(g, [[0, 0], [10, -11, 25, 0], [10, 11, 0, 0]], col, [12, 0, 12, 6], 3.2 / s); stroke(g, [[3, 0], [19, 0]], TRIM.stem, 1.6); g.restore(); };
const greenHalf = (d, p) => part(`au|green|half${d}${p}`, [d < 0 ? -64 : -8, -50, d < 0 ? 8 : 64, 48], (g) => {
  openHalf(g, d, G.cover, '#f7e8c2'); lines(g, d * 14, d * 38, -20, 6, 6.4, '#c9a06a', 1.6, d * 0.4);
  if (d < 0) { g.strokeStyle = INK; for (const [c, w] of [[INK, 6], [TRIM.stem, 3]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-3, 30); g.bezierCurveTo(-26, 34, -24, 8, -40, 8); g.bezierCurveTo(-58, 6, -50, -18, -56, -26); g.stroke(); } leafAt(g, -27, 20, 2.6, 0.75); leafAt(g, -40, 9, 0.9, 0.7, TRIM.leafLt); leafAt(g, -52, -8, 3.5, 0.6); }
  else { for (const [x, y, r] of [[40, 27, 8], [49, 23, 6], [31, 30, 5]]) { stroke(g, [[x, y + 1], [x, y + 8]], INK, 6); stroke(g, [[x, y + 1], [x, y + 8]], '#ffe2d0', 3); blob(g, [[x - r, y + 2], [x - r, y - r, x, y - r], [x + r, y - r, x + r, y + 2]], G.petalB, [x, y - 2, r, r * 0.8], 3); fillEll(g, x - r * 0.3, y - r * 0.3, 1.6, 1.3, '#fff3dc'); } leafAt(g, 46, -30, -0.4, 0.7); leafAt(g, 20, 14, 0.3, 0.55, TRIM.leafLt); }
  wear(g, p, [[d * 40, 4, d > 0 ? 2.6 : 0.4, 0.8], [d * 18, -30, 1, 0.8], [d * 30, 16, -1, 0.8], [d * 46, -20, 1.6, 0.7]]);
});
const foliage = () => part('au|green|leaves', [-52, -56, 52, 14], (g) => {
  for (const [x, y] of [[-26, -36], [4, -44], [31, -33]]) for (const [c, w] of [[INK, 6.4], [TRIM.stem, 3.2]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x * 0.2, 6); g.quadraticCurveTo(x * 0.3, -20, x, y); g.stroke(); }
  for (const [x, y, a, s, l] of [[-10, -14, -2.9, 1.5], [10, -14, -0.25, 1.5], [-14, -20, -2.4, 1.3, 1], [16, -20, -0.8, 1.3, 1], [-4, -22, -1.9, 1.25], [8, -24, -1.2, 1.2, 1]]) leafAt(g, x, y, a, s, l ? TRIM.leafLt : TRIM.leaf);
});
const flower = (col, n, wilt) => part(`au|green|fl${col}${wilt}`, [-22, -22, 22, 22], (g) => {
  for (let i = 0; i < n; i++) { const a = i / n * TAU, r = wilt ? 7 : 10; tEll(g, Math.cos(a) * r, Math.sin(a) * r, wilt ? 6 : 8, 5.8, wilt ? dark(col, 0.22) : col, LV, a, 3); }
  tEll(g, 0, 0, 6.4, 6.4, G.heart, LV, 0, 2.6); for (const [x, y] of [[-2, -1], [2, 1], [0, 3]]) fillEll(g, x, y, 1, 1, G.cover);
});
const greenBook = (p, sad) => part(`au|green|book${p}${sad}`, [-66, -56, 66, 58], (g) => { const v = (sad ? -0.12 : 0.3) * 0.55; lay(g, greenHalf(-1, p), 0, 0, v, 0.96, 1); lay(g, greenHalf(1, p), 0, 0, -v, 0.96, 1); lay(g, spineOf('green', G.deep, TRIM.leafLt)); });
const HEADS = [[G.petalA, 6, -28, -38, 1.05, -29, 30], [G.petalB, 7, 33, -35, 0.95, 27, 26]];
const bouquet = (sad) => part(`au|green|bouquet${sad}`, sad ? [-78, -40, 82, 14] : [-52, -60, 54, 12], (g) => { lay(g, foliage(), 0, 0, 0, 1, sad ? 0.65 : 1); for (const [col, n, x, y, z, dx, dy] of HEADS) lay(g, flower(col, n, sad), x + sad * dx, y + sad * dy, 0.3, z); });
const roots = () => part('au|green|roots', [-38, -6, 38, 34], (g) => { for (const [c, w] of [[INK, 1], [G.petalA, 0.5]]) for (const [x, y, b] of [[-30, 22, -22], [-13, 29, -4], [2, 24, 8], [16, 30, 10], [31, 20, 26]]) { g.strokeStyle = c === INK ? INK : '#7a5a34'; g.lineWidth = 9 * w + (c === INK ? 0 : 0.4); g.beginPath(); g.moveTo(x * 0.18, 0); g.quadraticCurveTo(b, 6, x, y); g.stroke(); } });
const soil = () => part('au|green|soil', [-54, -14, 54, 18], (g) => { for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; tEll(g, Math.cos(a) * 39, Math.sin(a) * 8 + 2, 8 + 4 * rnd(i), 5 + 2 * rnd(i, 2), i % 3 ? '#5f4a30' : '#7a6040', LV, 0, 3); } });
const tall = (w) => part(`au|green|tall${w}`, PROP_BOX.green, (g) => { drawProp(g, w); });
function rigGreen(c) {
  const { k, move, g } = c, q = move === 'tell' ? ease(k) : move === 'act' ? 1 : 0, sad = c.stun || c.dead ? 1 : 0;
  const pull = move === 'act' && c.motion ? Math.sin(c.time * 30) * 1.2 : 0;
  g.save(); g.translate(pull, q * 9 + sad * 4);
  D(c, roots(), 0, 34, c.sw(1.7, 0.06), 1 + q * 0.35, 1 + q * 0.25); if (q > 0.1) D(c, soil(), 0, 48, 0, 0.6 + q * 0.5, 0.5 + q * 0.5);
  D(c, bouquet(sad), 0, -8, c.sw(1.6, 0.05), 1 + q * 0.06);
  // the tall head nods out of step, and turns while he pulls; all three droop when a vine is cut
  if (c.w) D(c, tall(c.w), sad * 6, sad * 8 + c.sw(2.8, 1), sad * 0.18 + c.sw(1.7, 0.03)); else D(c, flower(G.petalC, 6, sad), 4 + sad * 14 + c.sw(2.2, 2), -57 + sad * 14 + c.sw(2.8, 1.6), c.sw(1.7, 0.2) + (q && c.motion ? c.time * 3 * q : 0), 1.2 * (1 + q * 0.12));
  D(c, greenBook(c.p, sad), 0, 0, 0, 1 + c.sw(2.4, 0.02) - q * 0.05, 1 - c.sw(2.4, 0.015) + q * 0.05);
  eye(c, 0, 0, { col: G.cover, iris: '#ffa02e', tone: '#fff6dc' }); g.restore();
}

// ======================================================================
// The Clockwork Archive: brass covers, two bells, a wind-up key. The eye is the dial, and the hand never stops
// ======================================================================
const C = COL.clock;
const cogPath = (q, r, n, d) => { for (let i = 0; i < n * 4; i++) { const a = i / (n * 4) * TAU, u = i % 4 < 2 ? r : r - d; q.lineTo(Math.cos(a) * u, Math.sin(a) * u); } q.closePath(); };
const cog = (r, n, col) => part(`au|clock|cog${r}${col}`, [-r - 4, -r - 4, r + 4, r + 4], (g) => { toon(g, (q) => cogPath(q, r, n, r * 0.22), col, { cx: 0, cy: 0, rx: r, ry: r }, LV, 3.6); fillEll(g, 0, 0, r * 0.42, r * 0.42, INK); fillEll(g, 0, 0, r * 0.26, r * 0.26, GOLD); });
const casing = (p) => part(`au|clock|case${p}`, [-46, -46, 50, 46], (g) => {
  tBox(g, -26, -35, 66, 72, 4, TRIM.page, LV); for (const x of [36.6, 34]) stroke(g, [[x, -30], [x, 31]], TRIM.line, 1.2);   // page block
  tBox(g, -36, -39, 70, 78, 7, C.cover, LV); g.strokeStyle = C.deep; g.lineWidth = 3; g.beginPath(); g.roundRect(-30, -33, 58, 66, 4); g.stroke();
  for (const [x, y] of [[-30, -33], [28, -33], [-30, 33], [28, 33]]) { const sx = Math.sign(x), sy = Math.sign(y); tPoly(g, [[x + sx * 5, y + sy * 5], [x + sx * 5, y - sy * 11], [x - sx * 11, y + sy * 5]], C.brass, LV, 2.8); fillEll(g, x + sx * 1.4, y + sy * 1.4, 2.2, 2.2, GOLD); }
  tEll(g, -1, 0, 30, 30, C.brass, LV); fillEll(g, -1, 0, 25.4, 25.4, INK); fillEll(g, -1, 0, 24, 24, C.dial);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, r = i % 3 ? 21.6 : 20; stroke(g, [[-1 + Math.cos(a) * r, Math.sin(a) * r], [-1 + Math.cos(a) * 23, Math.sin(a) * 23]], INK, i % 3 ? 1.6 : 3); }
  wear(g, p, [[-34, 16, 0.8, 0.8], [14, -36, 0.6, 0.8], [8, 34, -0.4, 0.7], [-28, -20, -0.6, 0.6]]);
});
const bells = () => part('au|clock|bells', [-42, -30, 42, 18], (g) => {
  for (const [c, w] of [[INK, 7], [TRIM.brass, 3]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-18, 2); g.quadraticCurveTo(0, -40, 18, 2); g.stroke(); }
  for (const s of [-1, 1]) { g.save(); g.translate(s * 20, 0); g.rotate(s * 0.42); stroke(g, [[0, 4], [0, 12]], INK, 7); blob(g, [[-15, 3], [-15, -17, 0, -17], [15, -17, 15, 3]], C.bell, [0, -6, 15, 10]); fillEll(g, 0, -17.6, 3, 3, INK); fillEll(g, 0, -17.6, 1.6, 1.6, GOLD); g.restore(); }
});
const hammer = () => part('au|clock|hammer', [-10, -22, 10, 6], (g) => { stroke(g, [[0, 2], [0, -13]], INK, 6); stroke(g, [[0, 2], [0, -13]], GOLD, 2.6); tBox(g, -7, -19, 14, 8, 3, C.deep, LV); });
const key = () => part('au|clock|key', [-26, -4, 26, 44], (g) => {   // pivot = where it enters the cover, bow at +y (turned to the side when drawn)
  tBox(g, -4, 0, 8, 20, 2, TRIM.brass, LV); for (const s of [-1, 1]) { tEll(g, s * 12, 28, 11.4, 12, C.brass, LV, 0, 4); fillEll(g, s * 12, 28, 5.6, 6, INK); } tBox(g, -5, 18, 10, 18, 3, C.brass, LV);
});
const tick = () => part('au|clock|hand', [-8, -28, 8, -12], (g) => { tPoly(g, [[-4, -15], [0, -26], [4, -15]], C.hand, LV, 2.6); });
const topOf = (w) => part(`au|clock|top${w}`, PROP_BOX.clock, (g) => { lay(g, bells(), -1, -39); drawProp(g, w); });
function rigClock(c) {
  const { k, move, g } = c, t = c.time, wind = move === 'tell' ? k : 0, go = move === 'act', spin = go ? t * 11 : move === 'tell' ? -k * k * 5 : t * 0.9, sad = c.stun || c.dead;
  const shake = c.motion && wind > 0.3 ? Math.sin(t * 60) * wind * 1.6 : 0, lean = go ? 0.2 * c.rideSide : 0;
  const keyA = go ? -t * 16 : wind ? wind * TAU * 2.25 : c.motion ? Math.floor(t) * 0.5 + ease(clamp01((t % 1) * 4)) * 0.5 : 0.4;
  g.save(); g.translate(shake, wind * 4 - (go && c.motion ? Math.abs(Math.sin(t * 13)) * 3 : 0)); if (lean) g.rotate(lean); g.scale(1 + wind * 0.06, 1 - wind * 0.08);
  D(c, cog(20, 9, C.deep), -34, 24, sad ? 0.2 : spin); D(c, cog(15, 8, '#b98f45'), 28, -34, sad ? 0.5 : -spin * 1.3);
  // the key: turning seen from the side, so its bow opens and closes
  const w = c.motion || wind ? Math.cos(keyA) : 0.9; D(c, key(), 38, 4, -Math.PI / 2, Math.abs(w) < 0.16 ? 0.16 * (w < 0 ? -1 : 1) : w, 1.06);
  D(c, cog(11, 7, '#b98f45'), -18, 41, spin * 1.8); D(c, cog(11, 7, '#b98f45'), 19, 41, spin * 1.8);
  const ring = sad ? 0.2 : c.motion && (go || wind > 0.7) ? Math.sin(t * 55) * 0.07 : 0; if (c.w) D(c, topOf(c.w), 0, 0, ring * 0.4); else D(c, bells(), -1, -39, ring); if (!c.w) D(c, hammer(), -1, -42, sad ? 0.8 : c.motion && (go || wind > 0.7) ? Math.sin(t * 55) * 0.6 : 0);
  D(c, casing(c.p));
  const step = c.motion && !sad ? (go ? t * 9 : Math.floor(t * 2) + ease(clamp01((t * 2 % 1) * 5))) * TAU / 12 : 0.7; eye(c, -1, 0, { col: C.cover, iris: '#ff6a2e', tone: C.dial, s: 0.98 }); D(c, tick(), -1, 0, wind ? -wind * 8 : step);
  g.restore();
}

// ======================================================================
// The Unwritten: a first draft. Pencil lines, no cover, one corner rubbed out
// ======================================================================
const F = COL.draft, P2 = TRIM.pencil;
/** A hand-drawn line: two passes that do not quite agree. */
const sketch = (g, pts, seed, w = 2.2, col = P2, over = 3) => { for (const n of [0, 1]) { g.strokeStyle = col; g.lineWidth = n ? w * 0.6 : w; g.beginPath(); pts.forEach(([x, y], i) => { const j = pts.length - 1, u = i === 0 ? -1 : i === j ? 1 : 0, o = pts[u < 0 ? 1 : j - 1] || pts[0], l = Math.hypot(x - o[0], y - o[1]) || 1, e = u ? over * (0.5 + rnd(i, seed + n)) : 0; g.lineTo(x + (x - o[0]) / l * e + (rnd(i, seed + n * 5) - 0.5) * 2.4, y + (y - o[1]) / l * e + (rnd(i + 9, seed + n * 5) - 0.5) * 2.4); }); g.stroke(); } };
/** Two drawings of the same sheets (v 0 | 1): swapped a few times a second, so the pencil lines boil. */
const sheets = (p, v) => part(`au|draft|sheets${p}${v}`, [-66, -56, 66, 54], (g) => {
  for (const [x, y, a, c] of [[-8, 5, -0.2, F.page2], [9, 7, 0.17, F.page2]]) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = INK; g.beginPath(); g.rect(-45, -33, 90, 68); g.fill(); g.fillStyle = c; g.fillRect(-43, -31, 86, 64); const s = v * 20 + (a > 0 ? 7 : 3); sketch(g, [[-43, -31], [43, -31]], s); sketch(g, [[43, -31], [43, 33]], s + 1); sketch(g, [[43, 33], [-43, 33]], s + 2); sketch(g, [[-43, 33], [-43, -31]], s + 3); lines(g, -36, 30, 24, 2, 5, '#a89c92', 1.6); g.restore(); }
  g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(17, -60); g.quadraticCurveTo(22, -20, 33, -14); g.quadraticCurveTo(42, -5, 70, -2); g.lineTo(70, -60); g.fill(); g.restore();
  // the top spread: the right corner is gone
  const L = [[0, -31], [-24, -42, -49, -36], [-48, 32], [-24, 28, 0, 37]], R = [[0, 37], [24, 28, 48, 32], [49, 2], [40, -4, 33, -14], [22, -18, 20, -30], [16, -36, 0, -31]];
  for (const S of [L, R]) { g.beginPath(); S.forEach((q, i) => (i ? (q.length === 2 ? g.lineTo(...q) : g.quadraticCurveTo(...q)) : g.moveTo(...q))); g.closePath(); g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); }
  for (const S of [L, R]) { g.beginPath(); S.forEach((q, i) => (i ? (q.length === 2 ? g.lineTo(...q) : g.quadraticCurveTo(...q)) : g.moveTo(...q))); g.closePath(); g.fillStyle = F.page; g.fill(); }
  const s = v * 40; sketch(g, [[0, -31], [-24, -39], [-49, -36]], s + 1); sketch(g, [[-49, -36], [-48, 32]], s + 2); sketch(g, [[-48, 32], [-24, 30], [0, 37]], s + 3); sketch(g, [[0, 37], [24, 30], [48, 32]], s + 4); sketch(g, [[48, 32], [49, 2]], s + 5); sketch(g, [[20, -33], [0, -31]], s + 6); sketch(g, [[0, -31], [0, 37]], s + 7, 1.8);
  // the artist's guide lines run straight past the edges
  g.globalAlpha = 0.75; for (const q of [[[-58, -35], [60, -35]], [[49, -48], [49, 46]], [[-58, 32], [58, 32]], [[-49, -48], [-49, 46]]]) sketch(g, q, s + 11, 1.1, '#c3b9c9', 0); g.globalAlpha = 1;
  // what is left of the corner: dotted, smudged, crumbs
  g.setLineDash([3, 5]); g.strokeStyle = '#efe3ee'; g.lineWidth = 2; g.beginPath(); g.moveTo(22, -35); g.lineTo(49, -36); g.lineTo(49, 0); g.stroke(); g.setLineDash([]);
  for (const [x, y, r] of [[27, -22, 2.2], [40, -12, 2.6], [34, -28, 1.7], [44, -24, 1.5], [25, -29, 1.3]]) fillEll(g, x, y, r, r * 0.7, F.rubber, x);
  // writing, crossed out
  for (const [x0, x1, y] of [[-41, -20, -26], [-41, -24, -18], [-41, -26, -2], [-41, -23, 6], [-41, -14, 22], [22, 41, 8], [21, 40, 16], [14, 38, 24]]) { g.strokeStyle = '#8d8390'; g.lineWidth = 1.9; g.beginPath(); for (let x = x0; x <= x1; x += 2.4) g.lineTo(x, y + Math.sin(x * 1.7 + v * 2 + y) * 1.5); g.stroke(); }
  for (const [a, b] of [[[-43, -21], [-21, -25]], [[20, 17], [42, 14]], [[-42, 24], [-13, 20]]]) stroke(g, [a, b], F.mark, 2.8);
  if (p > 1) { g.strokeStyle = F.mark; g.lineWidth = 2.6; g.beginPath(); g.ellipse(-32, 2, 14, 9, -0.1, 0.4, TAU + 0.9); g.stroke(); } if (p > 2) for (const q of [[[-46, 28], [-26, -34], [-18, 27], [-4, -28]], [[24, 30], [32, -10], [44, 28]]]) stroke(g, q, 'rgba(70,66,80,0.75)', 2.8);
});
const scribble = (v) => part(`au|draft|ring${v}`, [-28, -28, 28, 28], (g) => { g.strokeStyle = P2; g.lineWidth = 2.2; g.beginPath(); for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU * 3 + v * 2, r = 19.6 + Math.sin(a * 2.3 + v) * 1.8 + (i / 90) * 1.6; g.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.98); } g.stroke(); for (let i = 0; i < 6; i++) { const a = -2.6 + i * 0.42; stroke(g, [[Math.cos(a) * 20, Math.sin(a) * 20], [Math.cos(a) * 26, Math.sin(a) * 26]], P2, 2); } });
const pencil = () => part('au|draft|pencil', [-14, -46, 14, 46], (g) => {   // rubber end down at +y, tip up
  tPoly(g, [[-6, -26], [0, -42], [6, -26]], '#ffd9b0', LV, 3.4); tPoly(g, [[-2.4, -35.6], [0, -42], [2.4, -35.6]], INK, LV, 1); tBox(g, -6.5, -27, 13, 46, 1.5, F.red, LV); stroke(g, [[-2, -24], [-2, 16]], '#ff8a8f', 2);
  tBox(g, -7.5, 18, 15, 8, 2, '#e9ddc6', LV); stroke(g, [[-6, 22], [6, 22]], P2, 1.2); tBox(g, -7, 26, 14, 15, 5, F.rubber, LV);
});
const scribbleTop = (v, w) => part(`au|draft|ring${v}|${w}`, PROP_BOX.draft, (g) => { lay(g, scribble(v)); drawProp(g, w); });
function rigDraft(c) {
  const { k, move, g } = c, v = c.motion ? Math.floor(c.time * 5) % 2 : 0, q = move === 'tell' ? ease(clamp01(k / 0.35)) : move === 'act' ? 1 : 0, sad = c.stun || c.dead, s = c.side;
  // the pencil turns rubber-end down and circles: the ring it is about to rub out
  const a = c.motion ? c.time * (move === 'act' ? 9 : 5) : 0.8, x = mix(s * 57, Math.cos(a) * 66, q), y = mix(-4 + c.sw(2.2, 4), 22 + Math.sin(a) * 26, q), behind = q > 0.5 && Math.sin(a) < 0, tilt = sad ? 1.35 * s : mix(s * 0.35 + c.sw(1.6, 0.1), Math.cos(a) * -0.35, q);
  if (behind) D(c, pencil(), x, y - 24, tilt, 0.95);
  g.save(); if (move === 'act' && c.motion) g.translate(Math.sin(c.time * 40) * 1.5, 0); D(c, sheets(c.p, v), 0, 0, c.sw(1.5, 0.03) + (sad ? 0.06 : 0), 1, 1 + c.sw(3, 0.02)); D(c, c.w ? scribbleTop(v, c.w) : scribble(v), 0, -1);
  eye(c, 0, -1, { col: '#d9cbbd', iris: F.red, s: 1.02 }); g.restore();
  if (!behind) D(c, pencil(), sad ? s * 50 : x, sad ? 34 : y - 24 * q, tilt, 0.95);
}

// ======================================================================
// Putting him together
// ======================================================================
const RIG = { 'author-night': rigNight, 'author-sunken': rigSunken, 'author-horror': rigHorror, 'author-western': rigWestern, 'author-green': rigGreen, 'author-clock': rigClock, 'author-draft': rigDraft };
const kindOf = (e) => { const k = e.au?.kind || e.kind || e.bossKind; return RIG[k] ? k : 'author-night'; };
const sides = new WeakMap();   // which side he faces: kept while the player is nearly above or below, so nothing flips back and forth
function sideOf(e, a) { const x = Math.cos(a), was = sides.get(e) || (x < 0 ? -1 : 1), s = Math.abs(x) > 0.2 ? (x < 0 ? -1 : 1) : was; sides.set(e, s); return s; }
const looks = new WeakMap(), typeOf = (m) => (m.type === 'line' ? 'shot' : m.type === 'sink' ? 'puddle' : m.type === 'stamp' && m.done ? 'stamped' : m.type);
const pose = {};   // one pose object, refilled each call: nothing is allocated per frame
function poseOf(ctx, e, env, lit) {
  const c = pose, u = e.au || {}, p = env.player, motion = env.motion !== false;
  c.g = ctx; c.w = PROPS[e.prop] ? e.prop : 0; c.lit = lit; c.motion = motion; c.time = motion ? env.time ?? e.t ?? 0 : 0; c.move = ['tell', 'act', 'rest'].includes(u.move) ? u.move : 'idle';
  c.k = motion ? clamp01(u.k) : c.move === 'tell' ? Math.max(0.75, clamp01(u.k)) : c.move === 'act' ? 0.4 : clamp01(u.k); c.t = u.t ?? 9; c.p = Math.max(1, Math.min(3, Math.round(e.phase || 1)));
  c.under = !!u.under; c.stun = u.stun > 0 ? u.stun : 0; c.dead = false; c.flash = !!env.white || e.flash > 0;
  if (c.stun) { c.move = 'idle'; c.under = false; }
  c.look = p ? Math.atan2(p.y - (e.y || 0), p.x - (e.x || 0)) : env.look ?? looks.get(e) ?? Math.PI / 2; looks.set(e, c.look); c.side = sideOf(e, c.look);
  const m = u.marks; let line = null; if (m) for (let i = 0; i < m.length; i++) if (m[i].x2 !== undefined && ['line', 'shot', 'fired', 'ride'].includes(m[i].type)) { line = m[i]; break; }
  c.aim = line ? Math.atan2(line.y2 - line.y, line.x2 - line.x) : c.look; c.rideSide = line ? (line.x2 < line.x ? -1 : 1) : c.side; if (line && line.type !== 'ride') c.side = Math.cos(c.aim) < 0 ? -1 : 1;
  c.sw = motion && !c.stun ? swing : still; c.bob = c.sw(2.6, 2.4); return c;
}
const swing = (hz, a) => Math.sin(pose.time * hz) * a, still = () => 0;
function figure(c, kind) {
  const g = c.g; g.save();
  if (c.stun) { g.translate(0, 5); g.rotate(-0.13 * c.side + (c.motion ? Math.sin(c.time * 7) * 0.04 : 0)); }
  if (kind !== 'author-western' && !c.under && !(kind === 'author-sunken' && (c.move === 'tell' || c.move === 'act'))) g.translate(0, c.bob);
  RIG[kind](c); g.restore();
  if (c.stun && c.lit) for (let i = 0; i < 3; i++) { const a = (c.motion ? c.time * 3.4 : 0.6) + i * TAU / 3; lay(g, star(), Math.cos(a) * 42, -58 + Math.sin(a) * 9, a, 1.1); }
}
export function drawAuthor(ctx, e, env = {}) { const c = poseOf(ctx, e, env, false); if (!c.flash) drawGround(ctx, e, c.motion); figure(c, kindOf(e)); }

/** The beaten book. It jumps, lands flat with its eye crossed out, and its pages come down round it. */
export function drawAuthorFallen(ctx, f, env = {}) {
  const motion = env.motion !== false, t = motion ? Math.max(0, f.t || 0) : 9, kind = kindOf(f), c = poseOf(ctx, f, { ...env, player: null, look: undefined, white: false }, false);
  c.dead = true; c.move = 'idle'; c.sw = still; c.bob = 0; c.side = 1;
  const u = clamp01(t / 0.45), land = t < 0.45 ? 0 : Math.max(0, 1 - (t - 0.45) / 0.25), h = Math.sin(u * Math.PI) * 46, flat = ease(clamp01((t - 0.3) / 0.2)), s = f.vs || 1;
  ctx.save(); ctx.translate(f.x, f.y); ctx.scale(s, s);
  for (let i = 0; i < 6; i++) { const q = clamp01((t - 0.1) / (0.7 + 0.12 * i)); if (q <= 0) continue; const a = i / 6 * TAU + 0.4, d = 34 + 42 * out(q) * (0.7 + 0.5 * rnd(i, 4)); lay(ctx, page(), Math.cos(a) * d * 1.15, 20 + Math.sin(a) * d * 0.55 - Math.sin(q * Math.PI) * 60, a + q * 5 * (i % 2 ? 1 : -1), 0.85); }
  ctx.translate(0, 14 * flat - h); ctx.rotate((1 - flat) * u * -0.5 + flat * 0.14); ctx.scale(1 + land * 0.14 + flat * 0.04, mix(1, 0.72, flat) - land * 0.12);
  RIG[kind](c); ctx.restore();
}

// ======================================================================
// Floor marks (room coordinates, after the lights)
// ======================================================================
/** Is the player's window anywhere near this mark? A round clip is the dearest thing here, so it is only made when it shows. */
function near(p, m) {
  if (m.rx) return true;
  const pad = CLEAR + 12; if (m.x2 === undefined) return Math.hypot(p.x - m.x, p.y - m.y) < (m.r || 40) * 1.3 + pad + 40;
  const x = m.x2 - m.x, y = m.y2 - m.y, u = clamp01(((p.x - m.x) * x + (p.y - m.y) * y) / (x * x + y * y || 1)); return Math.hypot(m.x + x * u - p.x, m.y + y * u - p.y) < (m.w || 24) * 0.7 + pad;
}
const CLEAR = 27;   // a clear round window over the player, as in every boss's warnings: whoever stands in one is never tinted or lined over
/** One clip a frame for all the marks, kept to their common box: a mask per mark, the size of the canvas, was most of three vines' cost. */
function spare(ctx, p, list, fn) {
  if (!p || !list.some((m) => near(p, m))) return fn();
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const m of list) {
    const pad = 60 + (m.r || m.w || 40), rx = m.rx || 0, ry = m.ry || rx, x2 = m.x2 ?? m.x, y2 = m.y2 ?? m.y;
    x0 = Math.min(x0, m.x - rx - pad, x2 - pad); y0 = Math.min(y0, m.y - ry - pad, y2 - pad - 170); x1 = Math.max(x1, m.x + rx + pad, x2 + pad); y1 = Math.max(y1, m.y + ry + pad, y2 + pad);   // 170: the stamp falls from above
  }
  ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.moveTo(p.x + CLEAR, p.y); ctx.arc(p.x, p.y, CLEAR, 0, TAU); ctx.clip('evenodd'); fn(); ctx.restore();
}
/** The one red shape: faint and true to the px, with a stronger part that fills it as the hit comes. path(u) adds the shape at size u. */
function area(ctx, path, k, rule = 'nonzero') {
  ctx.beginPath(); path(1); ctx.fillStyle = 'rgba(255,77,94,0.17)'; ctx.fill(rule); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = SIGN.danger; ctx.lineWidth = 2.6; ctx.stroke();
  if (k > 0.02) { ctx.beginPath(); path(k); ctx.fillStyle = 'rgba(255,77,94,0.34)'; ctx.fill(rule); }
}
const chev = () => part('au|all|chev', [-14, -16, 14, 16], (g) => { for (const [c, w] of [[INK, 9], [SIGN.danger, 5]]) stroke(g, [[-6, -10], [6, 0], [-6, 10]], c, w); });
const due = () => part('au|night|due', [-46, -26, 46, 26], (g) => { g.rotate(-0.14); g.strokeStyle = SIGN.danger; g.lineWidth = 4; g.beginPath(); g.roundRect(-38, -17, 76, 34, 5); g.stroke(); g.fillStyle = SIGN.danger; g.font = '900 28px ui-rounded, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DUE', 0, 1.5); }, 3);
const fin = () => part('au|sunken|fin', [-22, -40, 22, 8], (g) => { for (const [a, l] of [[-0.62, 24], [0.62, 24], [-0.3, 31], [0.3, 31], [0, 36]]) { g.save(); g.rotate(a); tPoly(g, [[-3, 2], [-6, -l * 0.8], [0, -l], [6, -l * 0.8], [3, 2]], a === 0 || Math.abs(a) > 0.5 ? W.page : W.page2, LV, 3.2); g.restore(); } });
const pool = () => part('au|sunken|pool', [-54, -54, 54, 54], (g) => { const path = (s) => { g.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU, r = s * (1 + 0.05 * Math.sin(a * 5) + 0.03 * Math.sin(a * 8 + 1)); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); }; path(47); g.fillStyle = 'rgba(17,93,112,0.6)'; g.fill(); g.strokeStyle = TRIM.deepWater; g.lineWidth = 6; g.stroke(); g.strokeStyle = TRIM.water; g.lineWidth = 2.4; g.stroke(); g.globalAlpha = 0.5; for (const [x, y] of [[-16, -12], [10, 6], [-8, 22], [18, -22]]) { g.beginPath(); g.moveTo(x - 9, y); g.quadraticCurveTo(x - 4, y - 5, x, y); g.quadraticCurveTo(x + 4, y + 5, x + 9, y); g.stroke(); } });
const jaw = () => part('au|horror|jaw', [-58, -58, 58, 6], (g) => {   // half a ring of page teeth, radius 50, points inward
  for (let i = 0; i < 9; i++) { const a = -Math.PI + (i + 0.5) / 9 * Math.PI, w = 0.15, r = 52, q = 27 + 7 * rnd(i, 2); tPoly(g, [[Math.cos(a - w) * r, Math.sin(a - w) * r], [Math.cos(a) * (r + 2), Math.sin(a) * (r + 2)], [Math.cos(a + w) * r, Math.sin(a + w) * r], [Math.cos(a) * q, Math.sin(a) * q]], i % 2 ? TRIM.page : '#ffd9c8', LV, 3); }
});
const ear = () => part('au|horror|ear', [-24, -24, 24, 24], (g) => { for (const [c, w] of [[INK, 6.4], ['#ffb9c2', 2.8]]) for (const r of [8, 15]) for (const s of [0, Math.PI]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, s - 0.7, s + 0.7); g.stroke(); } fillEll(g, 0, 0, 4, 4, INK); fillEll(g, 0, 0, 2.4, 2.4, '#ffb9c2'); });
const sight = () => part('au|western|sight', [-20, -20, 20, 20], (g) => { for (const [c, w] of [[INK, 6.4], [SIGN.danger, 3]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, 0, 10, 0, TAU); g.stroke(); for (let i = 0; i < 4; i++) { const a = i * TAU / 4; stroke(g, [[Math.cos(a) * 7, Math.sin(a) * 7], [Math.cos(a) * 16, Math.sin(a) * 16]], c, w); } } });
const vineTip = () => part('au|green|tip', [-14, -18, 28, 18], (g) => { blob(g, [[-8, -7], [8, -15, 22, 0], [8, 15, -8, 7]], G.petalA, [6, 0, 14, 10], 4); stroke(g, [[2, 0], [18, 0]], INK, 2.4); for (const s of [-1, 1]) stroke(g, [[-6, s * 4], [-11, s * 12]], TRIM.stem, 4); });
const knot = () => part('au|green|knot', [-24, -24, 24, 24], (g) => { for (const [c, w] of [[INK, 8], [SIGN.open, 4]]) for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.4; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, 0, 17, a, a + 0.8); g.stroke(); } });   // white corner arcs: hit this now
const burstPages = () => part('au|clock|pages', [-24, -24, 24, 24], (g) => { for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * TAU / 6); g.translate(0, -13); tPoly(g, [[-4, -6], [4, -6], [4, 5], [-4, 5]], '#ff3b4e', LV, 2.8); g.restore(); } g.save(); toon(g, (q) => cogPath(q, 9, 7, 2.4), C.cover, { cx: 0, cy: 0, rx: 9, ry: 9 }, LV, 3); fillEll(g, 0, 0, 3, 3, INK); g.restore(); });

/** Draw along the lane from (x, y) to (x2, y2): fn gets its length, with +x running down it. */
function along(ctx, m, fn) { const x = (m.x2 ?? m.x) - m.x, y = (m.y2 ?? m.y) - m.y, L = Math.hypot(x, y); if (L < 1) return; ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(Math.atan2(y, x)); fn(L); ctx.restore(); }
const lane = (ctx, m, k) => along(ctx, m, (L) => { const w = (m.w || 24) / 2; area(ctx, (u) => ctx.roundRect(0, -w, L * u, w * 2, Math.min(w, 10, L * u / 2)), k); });
function chevrons(ctx, m, c, s = 1) { along(ctx, m, (L) => { const n = Math.min(7, Math.max(1, Math.floor(L / 95))), z = Math.min(s, (m.w || 24) / 30); for (let i = 0; i < n; i++) { ctx.globalAlpha = c.motion ? 0.35 + 0.65 * clamp01(Math.sin(c.time * 9 - i * 1.1)) : 0.95; lay(ctx, chev(), (i + 0.5) * L / n, 0, 0, z); } ctx.globalAlpha = 1; }); }
const disc = (ctx, m, k) => { ctx.save(); ctx.translate(m.x, m.y); area(ctx, (u) => ctx.arc(0, 0, Math.max(1, (m.r || 30) * u), 0, TAU), k); ctx.restore(); };
/** A band from r - w to r, filling from its inner edge. */
const ring = (ctx, m, k) => { const r = m.r || 90, i = Math.max(1, r - (m.w || r * 0.5)); ctx.save(); ctx.translate(m.x, m.y); area(ctx, (u) => { ctx.arc(0, 0, mix(i, r, u), 0, TAU); ctx.moveTo(i, 0); ctx.arc(0, 0, i, 0, TAU, true); }, k, 'evenodd'); ctx.restore(); };

const OVAL_N = 48;
function oval(ctx, m, k, c) {
  const h = (m.w || 40) / 2, t0 = m.t0 ?? 0, t1 = m.t1 ?? TAU, span = t1 - t0, n = Math.max(2, Math.ceil(OVAL_N * Math.abs(span) / TAU));
  const at = (i, off) => { const a = t0 + span * i / n, x = Math.cos(a) * m.rx, y = Math.sin(a) * m.ry, nx = Math.cos(a) * m.ry, ny = Math.sin(a) * m.rx, l = Math.hypot(nx, ny) || 1; return [m.x + x + nx / l * off, m.y + y + ny / l * off]; };
  ctx.beginPath(); for (let i = 0; i <= n; i++) ctx.lineTo(...at(i, h)); for (let i = n; i >= 0; i--) ctx.lineTo(...at(i, -h)); ctx.closePath();
  ctx.fillStyle = 'rgba(255,77,94,0.17)'; ctx.fill(); ctx.strokeStyle = SIGN.danger; ctx.lineWidth = 2; ctx.stroke();
  const count = Math.round(8 * Math.abs(span) / TAU), turn = Math.sign(span) || 1;
  for (let j = 0; j < count; j++) {
    const i = (j + 0.5) / count * n, [x, y] = at(i, 0), [x2, y2] = at(i + 0.5 * turn * Math.sign(span), 0);
    ctx.globalAlpha = c.motion ? 0.35 + 0.65 * clamp01(Math.sin(c.time * 9 - j * 1.1)) : 0.95; lay(ctx, chev(), x, y, Math.atan2(y2 - y, x2 - x), Math.min(1, h / 22)); ctx.globalAlpha = 1;
  }
}

const poolK = (m, k) => (m.r || 50) / 48 * (0.3 + 0.7 * out(k));
const holePath = (ctx, m) => { const r = m.r || 90, i = m.w ? Math.max(1, r - m.w) : 0; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); if (i) { ctx.moveTo(i, 0); ctx.arc(0, 0, i, 0, TAU, true); } };
/** What lies on the floor UNDER him (his pool). A rubbed-out floor is the ink's own to draw: it skips cells, so a full black ring would lie. Called from drawAuthor, whose origin is his centre and whose scale is e.vs. */
function drawGround(ctx, e, motion) {
  const list = e.au?.marks; if (!list) return;
  for (let i = 0; i < list.length; i++) {
    const m = list[i], type = typeOf(m); if (type !== 'puddle') continue; const k = motion ? clamp01(m.k ?? 1) : 0.5, s = 1 / (e.vs || 1);
    ctx.save(); ctx.scale(s, s); ctx.translate(m.x - (e.x || 0), m.y - (e.y || 0));
    ctx.globalAlpha = 0.95; lay(ctx, pool(), 0, 0, 0, poolK(m, k));
    ctx.restore();
  }
}
const MARK = {
  stamp(ctx, m, k, c) {
    disc(ctx, m, k); const z = (m.r || 40) / 44, fall = clamp01((k - 0.72) / 0.28);
    ctx.globalAlpha = 0.35 + 0.5 * k; lay(ctx, due(), m.x, m.y, 0, z * mix(1.25, 0.92, ease(k))); ctx.globalAlpha = 1;
    if (fall > 0) lay(ctx, dateStamp(), m.x, m.y - (1 - fall * fall) * 170, c.motion ? (1 - fall) * 0.4 : 0, z * 2);
  },
  stamped(ctx, m, k) { const z = (m.r || 40) / 44; ctx.globalAlpha = 0.6 * (1 - k); lay(ctx, due(), m.x, m.y, 0, z); ctx.globalAlpha = Math.max(0, 1 - k * 2.5); ctx.strokeStyle = '#ffd0d5'; ctx.lineWidth = 1 + 5 * (1 - k); ctx.beginPath(); ctx.arc(m.x, m.y, (m.r || 40) * (1 + 0.3 * k), 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; },
  splash(ctx, m, k, c) {
    disc(ctx, m, k); const r = m.r || 60; ctx.strokeStyle = TRIM.water; ctx.lineWidth = 2.6; ctx.beginPath();
    for (let i = 0; i < 6; i++) { const b = c.motion ? (c.time * 1.6 + i * 0.37) % 1 : 0.3 + i * 0.1, x = m.x + Math.sin(i * 2.4) * r * 0.55, y = m.y + r * 0.35 - b * r * 0.7, q = 3 + b * 7 * (0.5 + k); ctx.moveTo(x + q, y); ctx.arc(x, y, q, 0, TAU); } ctx.stroke();
  },
  splashed(ctx, m, k) { const r = (m.r || 60) * (0.7 + 0.45 * out(k)); ctx.globalAlpha = 1 - k; ctx.strokeStyle = TRIM.water; ctx.lineWidth = 2 + 7 * (1 - k); ctx.beginPath(); ctx.arc(m.x, m.y, r, 0, TAU); ctx.stroke(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.3; lay(ctx, drip(), m.x + Math.cos(a) * r * 1.05, m.y + Math.sin(a) * r * 0.9 - Math.sin(k * Math.PI) * 34, 0, 1.5 - 0.5 * k); } ctx.globalAlpha = 1; },
  wake(ctx, m, k, c) {
    const x = m.x2 !== undefined ? m.x - m.x2 : 0, y = m.y2 !== undefined ? m.y - m.y2 : 0, L = Math.hypot(x, y);
    if (L > 4) { ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(Math.atan2(y, x)); const w = Math.min(34, 10 + L * 0.16), z = c.motion ? Math.sin(c.time * 12) * 2 : 0; ctx.lineCap = 'round'; ctx.beginPath(); for (const s of [-1, 1]) for (const [q, o] of [[1, 1], [0.6, 0.5]]) { ctx.moveTo(-6, s * 5); ctx.quadraticCurveTo(-L * q * 0.4, s * (w * o + z), -L * q, s * (w * o * 1.25 - z)); } ctx.strokeStyle = TRIM.deepWater; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = TRIM.water; ctx.lineWidth = 2.6; ctx.stroke(); ctx.restore(); }
    lay(ctx, fin(), m.x, m.y + 2, x < 0 ? -0.22 : x > 0 ? 0.22 : 0, 1.1); lay(ctx, foam(0), m.x, m.y + 4, 0, 0.36 + (c.motion ? Math.sin(c.time * 8) * 0.03 : 0));
  },
  puddle(ctx, m, k) { ctx.globalAlpha = 0.3; lay(ctx, pool(), m.x, m.y, 0, poolK(m, k)); ctx.globalAlpha = 1; },   // a glint of the pool drawGround has laid
  snap(ctx, m, k, c) {   // page teeth close round the ring from both sides
    disc(ctx, m, k); const z = (m.r || 50) / 50, o = (1 - ease(k)) * 16 + (c.motion ? Math.sin(c.time * 22) * 1.2 * k : 0);
    lay(ctx, jaw(), m.x, m.y - o, 0, z); lay(ctx, jaw(), m.x, m.y + o, Math.PI, z);
  },
  heard(ctx, m, k, c) { ctx.globalAlpha = 0.95 - 0.5 * k; lay(ctx, ear(), m.x, m.y, 0, 1 + (c.motion ? Math.sin(c.time * 7) * 0.12 : 0)); ctx.globalAlpha = 1; },
  shot(ctx, m, k, c) { lane(ctx, m, k); along(ctx, m, (L) => { for (let i = 0; i < 3; i++) { const q = clamp01(k * 3 - i); if (q > 0) { ctx.globalAlpha = q; lay(ctx, chev(), 78 + i * 20 > L ? L * 0.5 : 78 + i * 20, 0, 0, Math.min(1, (m.w || 20) / 22)); } } ctx.globalAlpha = 1; }); lay(ctx, sight(), m.x2 ?? m.x, m.y2 ?? m.y, c.motion ? c.time * 2 : 0, mix(1.6, 1, ease(k))); },   // three ticks load one by one
  fired(ctx, m, k) { along(ctx, m, (L) => { ctx.globalAlpha = 1 - k; const w = (m.w || 20) * 0.5 * (1 - k * 0.6); ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.moveTo(L * k * 0.6, 0); ctx.lineTo(L, -w / 2); ctx.lineTo(L, w / 2); ctx.fill(); ctx.globalAlpha = 1; }); if (k < 0.5) lay(ctx, star(), m.x2 ?? m.x, m.y2 ?? m.y, k * 3, 1.6 - k); },
  vine(ctx, m, k, c) { thinLane(ctx, m); cane(ctx, m, k, 0, c); },
  cut(ctx, m, k, c) { ctx.globalAlpha = 1 - k; cane(ctx, m, 1, 1, c); ctx.globalAlpha = 1; },
  ride(ctx, m, k, c) { if (m.rx) oval(ctx, m, k, c); else if (m.x2 !== undefined) { lane(ctx, m, k); chevrons(ctx, m, c); } else { ring(ctx, m, k); const mid = (m.r || 90) - (m.w || 40) / 2; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + (c.motion ? c.time * 1.4 : 0); lay(ctx, chev(), m.x + Math.cos(a) * mid, m.y + Math.sin(a) * mid, a + Math.PI / 2, 0.9); } } },
  quarter(ctx, m, k, c) { disc(ctx, m, k); lay(ctx, burstPages(), m.x, m.y, c.motion ? c.time * (1 + 3 * k) : 0.3, (0.75 + 0.25 * k) * Math.min(1.5, (m.r || 34) / 32)); },
  erase(ctx, m, k, c) {
    if (m.w) ring(ctx, m, k); else disc(ctx, m, k);
    // rubbing-out strokes sweep round the band, and the rubber leads them
    const r = m.r || 90, w = m.w || r, mid = r - w / 2, a0 = -Math.PI / 2, n = Math.floor(28 * clamp01(k)); ctx.strokeStyle = '#ffd0d5'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath();
    for (let i = 0; i < n; i++) { const a = a0 + i / 28 * TAU, d = w * 0.3; ctx.moveTo(m.x + Math.cos(a - 0.05) * (mid - d), m.y + Math.sin(a - 0.05) * (mid - d)); ctx.lineTo(m.x + Math.cos(a + 0.07) * (mid + d), m.y + Math.sin(a + 0.07) * (mid + d)); } ctx.globalAlpha = 0.6; ctx.stroke(); ctx.globalAlpha = 1;
    const a = a0 + clamp01(k) * TAU; lay(ctx, pencil(), m.x + Math.cos(a) * mid, m.y + Math.sin(a) * mid - 38, c.motion ? Math.sin(c.time * 26) * 0.16 : 0.1, 1);
  },
  erased(ctx, m, k) {   // the pencil edge of the hole (the hole itself is under everyone: drawGround); as k grows the floor is hatched back in
    const r = m.r || 90, a = 1 - ease(clamp01((k - 0.75) / 0.25)); ctx.save(); ctx.translate(m.x, m.y); holePath(ctx, m); ctx.globalAlpha = a; ctx.strokeStyle = '#cfe0ff'; ctx.lineWidth = 2.4; ctx.stroke();
    if (k > 0.35) { ctx.clip('evenodd'); ctx.beginPath(); const n = Math.floor(r / 7 * clamp01((k - 0.35) / 0.45)); for (let j = 0; j < n; j++) { const x = -r * 1.42 + j * 20; ctx.moveTo(x - r, r); ctx.lineTo(x + r, -r); } ctx.globalAlpha = 0.6 * a; ctx.lineWidth = 1.8; ctx.stroke(); } ctx.restore(); ctx.globalAlpha = 1;
  },
  charge(ctx, m, k, c) { lane(ctx, m, k); chevrons(ctx, m, c, 1.3); },
};
/** The red lane as three rects: the same px as lane(), at under half the price. */
function thinLane(ctx, m) { along(ctx, m, (L) => { const w = (m.w || 24) / 2; ctx.fillStyle = 'rgba(255,77,94,0.17)'; ctx.fillRect(0, -w, L, w * 2); ctx.fillStyle = SIGN.danger; ctx.fillRect(0, -w - 1.3, L, 2.6); ctx.fillRect(0, w - 1.3, L, 2.6); ctx.fillRect(L - 2.6, -w, 2.6, w * 2); }); }
function cane(ctx, m, k, dead, c) {
  along(ctx, m, (L) => {
    const len = L * clamp01(k), a = ctx.globalAlpha; if (len < 4) return;
    ctx.fillStyle = INK; ctx.fillRect(0, -6, len, 12); ctx.fillStyle = dead ? '#8a5a48' : '#c23a50'; ctx.fillRect(0, -3.8, len, 7.6); ctx.fillStyle = dead ? '#b07a60' : '#ee7286'; ctx.fillRect(0, -2.6, len, 1.8);
    // thorns, side by side in turn, one path for all of them
    ctx.beginPath(); for (let x = 12, i = 0; x < len - 8; x += 22, i++) { const s = i % 2 ? 1 : -1, y = dead ? Math.sin(i * 2) * 3 : 0; ctx.moveTo(x - 5, y + s * 4); ctx.lineTo(x + 3, y + s * 12.5); ctx.lineTo(x + 6, y + s * 4); } ctx.fillStyle = dead ? '#cf8f6a' : '#ffe2d0'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke();
    if (dead) return;
    lay(ctx, vineTip(), len, 0, 0, 0.75 * (1 + (c.motion ? Math.sin(c.time * 14) * 0.08 : 0))); if (len > 90) { ctx.globalAlpha = a * (c.motion ? 0.7 + 0.3 * Math.sin(c.time * 8) : 1); lay(ctx, knot(), len * 0.5, 0, c.motion ? c.time : 0, 1); ctx.globalAlpha = a; }
  });
}
/** What an unknown type gets: the plain red shape its numbers describe. */
const plain = (ctx, m, k) => (m.x2 !== undefined ? lane(ctx, m, k) : m.w && m.r ? ring(ctx, m, k) : disc(ctx, m, k));
/** Marks that begin at him stop at his outline [x, y, w, h], so his own lane never tints him. Every other warning is painted over him, so he never hides one. */
const OWN = ['ride', 'charge', 'shot', 'vine', 'cut'];
const BOX = { 'author-night': [-50, -40, 100, 78], 'author-sunken': [-56, -40, 112, 80], 'author-horror': [-38, -48, 76, 92], 'author-western': [-38, -56, 80, 112], 'author-green': [-52, -52, 104, 98], 'author-clock': [-38, -56, 82, 106], 'author-draft': [-48, -36, 96, 74] };
const cutLane = { type: '', x: 0, y: 0, x2: 0, y2: 0, w: 0, k: 0 };
/** The same lane from where it leaves his outline: the tip, the end and the px it has grown stay where the rules put them. */
function fromHim(e, m, k, kind) {
  const [bx, by, bw, bh] = BOX[kind], s = e.vs || 1, dx = m.x2 - m.x, dy = m.y2 - m.y, L = Math.hypot(dx, dy); if (L < 1) return m;
  const x0 = e.x + bx * s, y0 = e.y + by * s, x1 = x0 + bw * s, y1 = y0 + bh * s, u = clamp01(((e.x - m.x) * dx + (e.y - m.y) * dy) / (L * L)), px = m.x + dx * u, py = m.y + dy * u;
  if (px < x0 || px > x1 || py < y0 || py > y1) return m;
  const v = Math.min(0.96, u + Math.min(dx > 0 ? (x1 - px) / dx : dx < 0 ? (x0 - px) / dx : 9, dy > 0 ? (y1 - py) / dy : dy < 0 ? (y0 - py) / dy : 9));
  cutLane.type = m.type; cutLane.x = m.x + dx * v; cutLane.y = m.y + dy * v; cutLane.x2 = m.x2; cutLane.y2 = m.y2; cutLane.w = m.w; cutLane.k = clamp01((k - v) / (1 - v)); return cutLane;
}
const windup = { type: 'charge', x: 0, y: 0, x2: 0, y2: 0, w: 60, k: 0 };
export function drawAuthorMarks(ctx, e, env = {}) {
  const c = poseOf(ctx, e, env, true), kind = kindOf(e), list = e.au?.marks || [], hero = env.player;
  const one = (m) => { const type = typeOf(m), raw = m.done ? 0.25 : clamp01(m.k ?? 1), red = RED_MARKS.includes(type) || !MARK[type], k = c.motion ? raw : red ? Math.max(0.6, raw) : Math.min(0.5, raw); const q = m.x2 !== undefined && OWN.includes(type) && !c.under ? fromHim(e, m, k, kind) : m; if (type === 'puddle' && !c.under) return; (MARK[type] || plain)(ctx, q, q === m ? k : q.k, c); };
  if (list.length) spare(ctx, hero, list, () => { for (let i = 0; i < list.length; i++) one(list[i]); });
  if (e.mode === 'windup' && Number.isFinite(e.cAim) && !list.some((m) => m.type === 'charge')) {   // today's charge: 0.6 s of warning, 430 px/s for 0.75 s
    windup.x = e.x; windup.y = e.y; windup.x2 = e.x + Math.cos(e.cAim) * 323; windup.y2 = e.y + Math.sin(e.cAim) * 323; windup.w = (e.r || 40) * 2; windup.k = clamp01(1 - (e.modeT ?? 0.3) / 0.6); spare(ctx, hero, [windup], () => one(windup));
  }
  if (c.under && kind === 'author-sunken') return;   // the horror's eye is all that shows of him
  // his eye again, over the dark: the same frame render.js gives the figure
  ctx.save(); ctx.translate(e.x || 0, e.y || 0); const s = e.vs || 1; if (s !== 1) ctx.scale(s, s); figure(c, kind); ctx.restore();
}

/** Every pose once on a 1 px canvas builds every sprite he needs. */
export function warmAuthor(kind, prop = 0) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1; const g = cv.getContext('2d'), env = { time: 0.4, motion: true, player: { x: 30, y: 60 } };
  const types = { 'author-night': ['stamp'], 'author-sunken': ['wake', 'puddle', 'splashed'], 'author-horror': ['snap', 'heard'], 'author-western': ['shot', 'fired'], 'author-green': ['vine', 'cut'], 'author-clock': ['ride', 'quarter'], 'author-draft': ['erase'] }[kind] || [];
  for (const phase of [1, 2, 3]) for (const time of [0.05, 0.25]) for (const [move, k, stun, flash] of [['idle', 0, 0, 0], ['tell', 0.9, 0, 0], ['act', 0.05, 0, 0], ['act', 0.4, 0, 0], ['rest', 0.5, 0, 0], ['rest', 0.5, 0, 1], ['idle', 0, 1, 0], ['idle', 0, 0, 1], ['tell', 0.9, 0, 1], ['act', 0.4, 0, 1]]) {
    const e = { x: 0, y: 0, phase, flash, prop, au: { kind, move, k, t: 1, stun, under: false, marks: types.map((type) => ({ type, x: 0, y: 0, r: 40, ...(['shot', 'fired', 'vine', 'cut', 'ride'].includes(type) ? { x2: 200, y2: 0, w: 24 } : {}), k: 0.9 })) } };
    env.time = time; drawAuthor(g, e, env); drawAuthorMarks(g, e, env);
  }
  drawAuthorFallen(g, { kind, prop, x: 0, y: 0, phase: 3, t: 2 }, env); if (kind === 'author-sunken') drawAuthor(g, { x: 0, y: 0, au: { kind, move: 'act', under: true } }, env);
}
export const freeAuthor = (kind) => cacheDrop(new RegExp(`^au\\|${String(kind).replace('author-', '')}\\|`));
export { LIDS, leafAt, flower, barnacle, badge, cog, sketch, dateStamp };   // for src/art/entrances.js
