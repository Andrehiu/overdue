// Build looks 2 (art-looks-2): the other nine perks. Same rules and same calls as src/art/looks.js, which passes these builds on, so the game only imports looks.js.
//
// BUILDS_2 = 'bookmark' | 'spinebreaker' | 'plottwist' | 'dewey' | 'trilogy' | 'audiobook' | 'popup' | 'librarycat' | 'lastchapter' (the perk ids). Levels as in looks.js.
//
// EXTRA STATE. Every looks.js call takes one more, last argument `s`: one plain object the game keeps and refills. Every field may be missing; the first three builds ignore it.
//   crowd   0..1, how full the room is: fades hits, glints, marks and paths (books, enemies and the librarian stay). For Ink, Zap and Crit multiply ctx.globalAlpha by lookFade(s) yourself.
//   seed    a number fixed per hit: which paper figure pops up, which note is played. drawLookHit / drawLookHitTop.
//   age     popup: seconds since this book was thrown (it opens in flight; missing = open). drawLookBook.
//   all     trilogy: false = one book of the three hit (three small bars); anything else = all three hit ("THE END"). drawLookHit / Top.
//   side    plottwist: number of throws so far; the coat swaps its black and white side on each. Missing = it swaps by itself every 1.6 s. Courier calls.
//   who     trilogy: 'courier' | 'cat' | 'janitor', whose two ghosts throw along. Courier calls.
//   streak  popup: 0..1, how far the paper wings are unfolded (kill streak / the streak that opens them fully). Courier calls.
//   lost    lastchapter: hearts lost, 0, 1, 2, 3 or more; heartsK = lost / (all hearts - 1), 0..1, how bright. Courier and floor calls.
//   beat    audiobook: 0..1 through the current beat, if the music can say. Missing = two beats a second. Floor call.
//
// WHEN TO CALL drawLookHit (+ Top): bookmark, dewey, audiobook = a book hits an enemy · spinebreaker = a book bursts on a shelf or wall (angle = the book's flight) · plottwist = a book pierces
//   · trilogy = see `all` · popup = a kill pops, at the pop, not at the enemy hit · librarycat = the cat pounces · lastchapter = a hit thrown with a heart missing.
//   Hits last lookLife(build), not HIT_LIFE: k = age / lookLife(build).
//
// CALLS looks.js did not have (all drawn from looks.js too; each does nothing for other builds or lower levels):
//  Layer 1, FLOOR:
//   drawLookPath(ctx, build, level, pts, k, motion, s)            bookmark level 2+. pts = [x0, y0, x1, y1, ...]: throw, each bounce, end. k = age / PATH_LIFE. Pool of PATH_CAP, at most PATH_PTS points used.
//   drawLookFloor(ctx, build, level, p, pose, gs, t, motion, s)   level 3, before everything else of the librarian: audiobook beat, spinebreaker footfall, lastchapter glow.
//  With the ENEMIES:
//   drawLookSplit(ctx, build, level, x, y, r, angle, k, motion, draw)   plottwist level 2+, instead of drawEnemy(e) while k < 1 (k = age / SPLIT_LIFE). draw = () => drawEnemy(e), called twice, once per
//                                                             half. The halves never part by more than 4 px a side, and the enemy is drawn whole when k >= 1, for other builds and with reduced motion.
//  Layer 2, BOOKS: orbiting books call drawLookBook(ctx, 'audiobook', level, o.x, o.y, o.a, t, motion, scale) with the orbit rest alpha set, so the records are what circles the librarian.
//  Layer 4, GLINT: drawLookPathTop(...)                       same arguments as drawLookPath.
//  lookShake(build, level, pose, motion)  -> px to add to the camera's y this frame (spinebreaker level 3, a footfall, at most 0.9; 0 with reduced motion).
//
// COST. Sprites are toon-cached once each: the count per look is in SPRITES_2 (level 3, one librarian). A book is 1 drawImage in every look. Measured numbers: node scripts/art/looks-2-preview.mjs --cost.
import { spr, white, lightBucket, bucketVec } from '../toon.js';
import { drawTurned } from './looks-turned.js';
import { LOOKS2, blit } from './looks-2-builds.js';

export const BUILDS_2 = Object.keys(LOOKS2);
export const LOOK_PERKS_2 = Object.fromEntries(Object.entries({
  bookmark: 'm_infinite', spinebreaker: 'm_demolition', plottwist: 'm_twist', dewey: 'm_congress', trilogy: 'm_saga', audiobook: 'm_surround', popup: 'm_finale', librarycat: 'm_colony', lastchapter: 'm_cliffhanger',
}).filter(([b]) => LOOKS2[b]).map(([b, m]) => [b, [b, m]]));
export const PATH_LIFE = 0.55, PATH_CAP = 8, PATH_PTS = 6, SPLIT_LIFE = 0.26;
const NONE = {}, HIT_HALF = 56;
/** Distinct sprites per look at level 3 with one librarian (test: warmLooks builds exactly these, and nothing is built while drawing). A hurt flash adds a white copy of the parts on show. */
export const SPRITES_2 = Object.fromEntries(BUILDS_2.map((b) => [b, countOf(LOOKS2[b])]));
function countOf(B) {
  const sum = (o, f) => Object.values(o || {}).reduce((n, v) => n + f(v), 0);
  return B.book.frames + sum(B.hits, (h) => h[0]) + sum(B.glints, (h) => h[0]) + 2 + sum(B.path, () => 2) + sum(B.parts, ([, lit, n]) => (typeof n === 'function' ? n('courier').length : n) * (lit ? 8 : 1));
}
export const isLook2 = (b) => !!b && Object.hasOwn(LOOKS2, b);
export const lookLife2 = (b) => LOOKS2[b].life;
/** How strong effects are drawn in a crowded room: 1 when empty, 0.35 when full. */
export const lookFade = (s = NONE) => 1 - 0.65 * Math.max(0, Math.min(1, s.crowd || 0));

// ---------------------------------------------------------------- sprites
const bookSprite = (b, level, f) => { const k = LOOKS2[b].book; return spr(`l2|${b}|book|${level}|${f}`, k.half, (g) => { g.translate(k.back, 0); k.draw(g, level, f); }); };
const hitSprite = (b, name, v) => spr(`l2|${b}|hit|${name}|${v}`, LOOKS2[b].hits[name][2] || HIT_HALF, (g) => LOOKS2[b].hits[name][1](g, v));
const glintSprite = (b, name, v) => spr(`l2|${b}|glint|${name}|${v}`, LOOKS2[b].hits[name][2] || HIT_HALF, (g) => LOOKS2[b].glints[name][1](g, v));
const markSprite = (b, v) => spr(`l2|${b}|mark|${v}`, 20, (g) => LOOKS2[b].mark(g, v));
const pathSprite = (b, name, thin) => { const q = LOOKS2[b].path[name]; return spr(`l2|${b}|path|${name}|${+thin}`, q[0], (g) => q[1](g, thin)); };
const partSprite = (b, name, v, light) => { const [half, lit, , draw] = LOOKS2[b].parts[name], n = lit ? light : 0; return spr(`l2|${b}|part|${name}|${v}|${n}`, half, (g) => draw(g, lit ? bucketVec(n) : [0, 0], v)); };

/** As stamp() in looks.js: sprite at (x, y), turned and scaled, at `alpha` of the current alpha; `band` skips the empty top and bottom of long thin art. */
function stamp(ctx, c, x, y, rot, sx = 1, sy = sx, alpha = 1, band = c.half) {
  const h = c.half, k = c.width / (h * 2);
  ctx.save(); ctx.globalAlpha *= Math.max(0, Math.min(1, alpha)); ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.scale(sx, sy);
  if (band < h) ctx.drawImage(c, 0, (h - band) * k, c.width, band * 2 * k, -h, -band, h * 2, band * 2); else blit(ctx, c, 0, 0);
  ctx.restore();
}
function additive(ctx, draw) { const was = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter'; draw(); ctx.globalCompositeOperation = was; }

// ---------------------------------------------------------------- books
export function book2(ctx, b, level, x, y, angle, t = 0, motion = true, scale = 1, s = NONE) {
  const k = LOOKS2[b].book, back = k.back * scale, rot = k.spin ? (motion ? t * k.spin : 0.6) : angle;
  const f = k.frame ? k.frame(s, motion) : motion ? Math.floor(Math.max(0, t + x * 0.003) * 12) % k.frames : 0;
  const c = bookSprite(b, level, f), bx = x - Math.cos(rot) * back, by = y - Math.sin(rot) * back;
  if (!drawTurned(ctx, c, bx, by, rot, scale, k.band)) stamp(ctx, c, bx, by, rot, scale, scale, 1, k.band);
}

// ---------------------------------------------------------------- hits
const q = {};   // the one hit being placed, reused
function hitAt(ctx, top, b, level, x, y, angle, k, r, motion, s) {
  const B = LOOKS2[b];
  q.x = x; q.y = y; q.angle = angle; q.k = k; q.motion = motion; q.s = s; q.level = level; q.size = Math.min(1.5, r / 14) * (level > 2 ? 1.2 : 0.95); q.seed = Math.abs(Math.round(s.seed || 0));
  q.grow = motion ? Math.min(1, 0.45 + k * 3.4) : 1; q.fade = (k < 0.6 ? 1 : (1 - k) / 0.4) * lookFade(s);
  B.place((name, v, px, py, rot, sx, sy, alpha, band) => {
    if (top && !B.glints[name]) return;
    stamp(ctx, top ? glintSprite(b, name, v) : hitSprite(b, name, v), px, py, rot, sx, sy, alpha, band);
  }, q);
}
export function hit2(ctx, b, level, x, y, angle, k, r = 14, motion = true, s = NONE) { if (level > 1 && k < 1) hitAt(ctx, false, b, level, x, y, angle, k, r, motion, s); }
export function hitTop2(ctx, b, level, x, y, angle, k, r = 14, motion = true, s = NONE) { if (level > 1 && k < 1) additive(ctx, () => hitAt(ctx, true, b, level, x, y, angle, k, r, motion, s)); }
export function mark2(ctx, b, level, x, y, k, seed = 0, s = NONE) {
  if (level < 2 || k >= 1) return; const z = level > 2 ? 1.35 : 1;
  stamp(ctx, markSprite(b, seed & 1), x, y, 0, z * (seed & 2 ? -1 : 1), z, 0.75 * Math.min(1, (1 - k) * 2) * lookFade(s));
}

// ---------------------------------------------------------------- the ribbon's path
function pathAt(ctx, thin, b, level, pts, k, motion, s) {
  if (!isLook2(b) || !LOOKS2[b].path || level < 2 || k >= 1 || !pts) return;
  const strip = pathSprite(b, 'strip', thin), knot = pathSprite(b, 'knot', thin), a = (k < 0.5 ? 1 : (1 - k) * 2) * lookFade(s) * (thin ? 0.7 : 1), w = (level > 2 ? 1.2 : 1) * (motion ? 1 - k * 0.45 : 1);
  const from = Math.max(0, pts.length - PATH_PTS * 2);   // a book that bounced for long keeps only its last corners
  for (let i = from; i + 3 < pts.length; i += 2) {
    const dx = pts[i + 2] - pts[i], dy = pts[i + 3] - pts[i + 1], d = Math.hypot(dx, dy); if (d < 6) continue;
    stamp(ctx, strip, pts[i] + dx / 2, pts[i + 1] + dy / 2, Math.atan2(dy, dx), d / 120, w, a, 7);
  }
  for (let i = from + 2; i + 3 < pts.length; i += 2) stamp(ctx, knot, pts[i], pts[i + 1], 0, w, w, a);
}
export function drawLookPath(ctx, b, level, pts, k, motion = true, s = NONE) { pathAt(ctx, false, b, level, pts, k, motion, s); }
export function drawLookPathTop(ctx, b, level, pts, k, motion = true, s = NONE) { additive(ctx, () => pathAt(ctx, true, b, level, pts, k, motion, s)); }

// ---------------------------------------------------------------- an enemy torn in two
const TEAR = [-1, -0.62, -0.3, 0.05, 0.4, 0.7, 1];
export function drawLookSplit(ctx, b, level, x, y, r, angle, k, motion, draw) {
  if (b !== 'plottwist' || level < 2 || !motion || !(k < 1)) { draw(); return; }
  const gap = Math.sin(Math.PI * Math.min(1, 0.25 + k * 0.75)) * (level > 2 ? 4 : 3), R = r * 2.6, c = Math.cos(angle), n = Math.sin(angle);
  for (const side of [-1, 1]) {   // clip along a jagged tear on the book's line, slide that half off, draw the enemy
    ctx.save(); ctx.translate(-n * gap * side, c * gap * side); ctx.beginPath();
    TEAR.forEach((u, i) => { const a = u * R, o = (i % 2 ? 1 : -1) * r * 0.16; const px = x + c * a - n * o, py = y + n * a + c * o; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
    ctx.lineTo(x + c * R - n * R * side, y + n * R + c * R * side); ctx.lineTo(x - c * R - n * R * side, y - n * R + c * R * side); ctx.closePath(); ctx.clip();
    draw(); ctx.restore();
  }
}

// ---------------------------------------------------------------- the librarian (level 3)
const o = {   // one reused bag for the builds' under / over / floor
  /** Same moves as drawCourier(): lean, hop, squash, turn, throw, breath. `at` draws parts in here, following the hurt flash. */
  body(draw) {
    const { ctx, p, pose, gs } = o;
    ctx.save();
    ctx.translate(p.x + pose.recoilX + pose.leanX, p.y + pose.recoilY + pose.leanY - pose.hopLift); ctx.scale(gs, gs);
    ctx.rotate(pose.vA); ctx.scale(pose.along, 1 / pose.along); ctx.rotate(pose.rot - pose.vA); ctx.scale(pose.throwSX * pose.breath, pose.throwSY * pose.breath);
    draw(); ctx.restore();
  },
  part(name, v = 0) { const c = partSprite(o.b, name, v, lightBucket(o.pose.rot)); return o.pose.flash ? white(c) : c; },
  at(name, v, x, y, rot = 0, sx = 1, sy = sx, alpha = 1) { const c = o.part(name, v); if (!rot && sx === 1 && sy === 1 && alpha === 1) blit(o.ctx, c, x, y); else stamp(o.ctx, c, x, y, rot, sx, sy, alpha); },
  /** In world space, not in the body's frame. */
  free(name, v, x, y, rot = 0, sx = 1, sy = sx, alpha = 1) { stamp(o.ctx, partSprite(o.b, name, v, 0), x, y, rot, sx, sy, alpha); },
  /** Move to the head: what is drawn next turns with it. */
  head() { o.ctx.translate(2.5, 0); if (o.pose.headTurn) o.ctx.rotate(o.pose.headTurn); },
};
function wear(when, ctx, b, level, p, pose, gs, t, motion, s) {
  const B = LOOKS2[b]; if (level < 3 || !B[when]) return;
  o.ctx = ctx; o.b = b; o.p = p; o.pose = pose; o.gs = gs; o.t = t; o.motion = motion; o.s = s; B[when](o);
}
export function under2(ctx, b, level, p, pose, gs = 1, t = 0, motion = true, s = NONE) { wear('under', ctx, b, level, p, pose, gs, t, motion, s); }
export function over2(ctx, b, level, p, pose, gs = 1, t = 0, motion = true, s = NONE) { wear('over', ctx, b, level, p, pose, gs, t, motion, s); }
export function drawLookFloor(ctx, b, level, p, pose, gs = 1, t = 0, motion = true, s = NONE) { if (isLook2(b)) wear('floor', ctx, b, level, p, pose, gs, t, motion, s); }
/** How hard a foot is landing right now, 0..1 (the feet pass each other as the hop touches down). */
export const footfall = (pose) => (pose.feetOn ? Math.max(0, 1 - Math.abs(pose.feet) / 1.3) : 0);
o.footfall = footfall;
export const lookShake = (b, level, pose, motion) => (b === 'spinebreaker' && level > 2 && motion ? footfall(pose) * 0.9 : 0);

// ---------------------------------------------------------------- the unlock moment
export function unlock2(ctx, b, x, y, k, motion = true) {
  if (k >= 1) return;
  const { hit: [name, v, spin], bit, pair } = LOOKS2[b].unlock, e = motion ? 1 - (1 - k) ** 3 : 0.8, a = k < 0.6 ? 1 : (1 - k) / 0.4;
  for (const d of pair ? [-1, 1] : [0]) stamp(ctx, hitSprite(b, name, d > 0 ? 1 : v), x, y + d * (pair || 0) * e, motion ? spin * e : 0, 0.9 + 1.4 * e, undefined, a * 0.8);
  const c = partSprite(b, bit, 0, 0);
  for (let i = 0; i < 8; i++) { const d = (i / 8) * Math.PI * 2 + 0.2, r = 40 + 92 * e; stamp(ctx, c, x + Math.cos(d) * r, y + Math.sin(d) * r * 0.85, LOOKS2[b].unlock.upright ? 0 : d, 1.15, undefined, a); }
}

/** Build every sprite a look needs, for one librarian. */
export function warm2(b, level, who = 'courier') {
  const B = LOOKS2[b];
  for (let f = 0; f < B.book.frames; f++) bookSprite(b, level, f);
  if (level < 2) return;
  for (const [name, [n]] of Object.entries(B.hits)) for (let v = 0; v < n; v++) { hitSprite(b, name, v); if (B.glints[name]) glintSprite(b, name, v); }
  markSprite(b, 0); markSprite(b, 1);
  if (B.path) for (const name of Object.keys(B.path)) { pathSprite(b, name, false); pathSprite(b, name, true); }
  if (level < 3) return;
  for (const [name, [, lit, n]] of Object.entries(B.parts)) for (const v of typeof n === 'function' ? n(who) : Array.from({ length: n }, (_, i) => i)) for (let i = 0; i < (lit ? 8 : 1); i++) partSprite(b, name, v, i);
}
