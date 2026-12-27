// Build looks (art-looks-1): what an Ink, Zap or Crit build looks like. Drawing only: no state, no timers, no particles, no Math.random.
// Shape language, so the build reads with the colour gone: INK = round blobs, ZAP = zigzags, CRIT = long straight blades.
//
// CONTRACT. `build` = 'ink' | 'zap' | 'crit', `level` = 1..3 (from leadLook). `t` = game.time (s). `motion` = settings.motion (false = still, still readable).
// Every function draws nothing when build is null or the level is too low, so call it unconditionally. Each leaves ctx as it found it.
//
//  leadLook(owned)          -> { build, level }. Ask when game.owned changes (perk picked, run start), keep the result, then warmLooks(build, level, who, second).
//                              build may also be a combo's id (COMBO_BUILDS): every call below takes it. secondLook(owned) -> the second perk's build for `s.second`, or null.
//  warmLooks(...)           Builds that look's sprites, so the first throw has no hitch.
//
//  Layer 1, FLOOR: in render() right after drawWaterLive(), BEFORE drawTelegraph(). Every warning, pickup and enemy is then drawn on top of it.
//   drawLookMark(ctx, build, level, x, y, k, seed)            level 2+. Stain left where a hit landed. k = age / MARK_LIFE (0..1). Keep a pool of MARK_CAP.
//   drawLookUnlock(ctx, build, x, y, k, motion)               the moment level 3 is reached. x, y = player. k = age / UNLOCK_LIFE.
//   drawLookHit(ctx, build, level, x, y, angle, k, r, motion) level 2+. x, y, r = the enemy hit, angle = book direction, k = age / HIT_LIFE. Pool of HIT_CAP, oldest replaced.
//                                                             Call for: ink = any book hit, zap = a hit that zaps, crit = a crit. Other hits keep today's hitFx.
//   drawLookBolt(ctx, build, level, x0, y0, x1, y1, k, seed)  zap level 2+. One per jump, enemy centre to enemy centre; replaces drawZaps(). In zaps[].pts, enemies are every 2nd point.
//  Layer 2, BOOKS: where drawThrownBook() runs today, instead of it for books with b.look (side, split and orbit books keep their own look).
//   drawLookBook(ctx, build, level, x, y, angle, t, motion, scale)   level 1+. angle = flight direction, atan2(vy, vx): these fly nose first, no spin.
//  Layer 3, COURIER: inside drawPlayer(), with the invulnerability alpha already set.
//   drawLookCourierUnder(ctx, build, level, p, pose, gs, t, motion)  level 3. Just before drawCourier().
//   drawLookCourierOver(ctx, build, level, p, pose, gs, t, motion)   level 3. Just after drawCourier(), before drawCourierAbove().
//  Layer 4, GLINT: right after renderLights(), BEFORE drawTether / drawStamp / drawEvent / texts. Same pools, same arguments. The floor hit is dimmed by the dark room;
//                  this repeats only its thin outline, additive ('lighter') and hollow, so a thin line may cross a warning for a moment but never blot it out.
//   drawLookHitTop(ctx, build, level, x, y, angle, k, r, motion)     level 2+.
//   drawLookBoltTop(ctx, build, level, x0, y0, x1, y1, k, seed)      zap level 2+.
//
// COST. Sprites are toon-cached: the count per look is in SPRITES below. Per frame: a book is 1 drawImage, a mark 1, a hit 2 with its glint (crit level 3: 4), a bolt 2,
// the unlock 9 (crit 10), the courier at most 7. No path is built per frame. Nothing goes into particles[], so the 220 cap is untouched.
//
// COMBOS and the second perk's accent live in looks-combo.js, passed on the same way; its header says what they read from `s`.
// THE OTHER NINE PERKS live in looks-2.js; every call below passes them on, and its header says what `s` (one more, last argument) may hold. The first three builds ignore `s`.
import { TAU, INK, GOLD, spr, white, toon, tEll, tBox, tPoly, fillEll, stroke, lightBucket, bucketVec } from '../toon.js';
import { LOOK_COL, MARK, blobs, quill, rnd, spikes } from './looks-base.js';
import { copySprite } from './looks-boxes.js';
import { drawTurned, clearTurned } from './looks-turned.js';
import { BUILDS_2, LOOK_PERKS_2, SPRITES_2, isLook2, lookLife2, warm2, book2, hit2, hitTop2, mark2, under2, over2, unlock2, drawLookFloor as floor2 } from './looks-2.js';
import { LOOKS2 } from './looks-2-builds.js';
import { bookC, bookPlus, hitC, hitTopC, markC, unlockC, warmC, warmPlus, drawProp, lookLifeC, fitOf } from './looks-combo.js';
import { COMBOS } from './looks-combo-art.js';
import { COMBO_PARTS, isCombo, looksLike, costumeOf, effectLevel, leadOf, secondOf } from './looks-rules.js';
export { setLookScale } from './looks-turned.js';
export { LOOK_COL } from './looks-base.js';
export { SPLIT_LIFE, lookFade, lookShake, drawLookSplit } from './looks-2.js';
export { isCombo, looksLike, costumeOf, effectLevel, coverStays } from './looks-rules.js';
import { coverBook, warmCover } from './looks-cover.js';
export const COMBO_BUILDS = Object.keys(COMBO_PARTS);

export const BUILDS = ['ink', 'zap', 'crit', ...BUILDS_2];
export const HIT_LIFE = 0.28, MARK_LIFE = 2.5, UNLOCK_LIFE = 0.9, HIT_CAP = 16, MARK_CAP = 24;
/** Perk and Masterwork behind each build. */
export const LOOK_PERKS = { ink: ['leakypen', 'm_indelible'], zap: ['static', 'm_powergrid'], crit: ['footnotes', 'm_biblio'], ...LOOK_PERKS_2 };
/** How long this build's hit stays (s). */
export const lookLife = (build) => (isCombo(build) ? lookLifeC(build) : isLook2(build) ? lookLife2(build) : HIT_LIFE);
const C = LOOK_COL, MID = [0, 0];   // MID light: sprites that turn freely are lit from the middle, so no 8 light copies
const BOOK_FRAMES = 3, BOOK_BACK = 6, BOOK_BAND = 15, SLASH_BAND = 22, BOLT_BAND = 15;

/** The most distinct sprites one look can build at level 3 (8 light copies of each turning costume part). A hurt flash adds a white copy of the parts on show. */
export const SPRITES = { ink: 32, zap: 39, crit: 32, ...SPRITES_2 };

// ---------------------------------------------------------------- which build leads
/** { build, level }: the combo taken last, or without one the strongest perk (a tie goes to the one taken first). Owning the Masterwork is level 3. */
export const leadLook = (owned = {}) => leadOf(owned, LOOK_PERKS);
/** The second perk whose accent the lead's book carries (`s.second`), or null. */
export const secondLook = (owned = {}) => secondOf(owned, LOOK_PERKS);

// ---------------------------------------------------------------- helpers
const frameAt = (t, fps, n, motion) => (motion ? Math.floor(Math.max(0, t) * fps) % n : 0);
const blit = (ctx, c, x, y, s = 1) => ctx.drawImage(c, x - c.half * s, y - c.half * s, c.half * 2 * s, c.half * 2 * s);
/** Sprite at (x, y), turned and scaled, at `alpha` of the current alpha. `band` = half height of the part worth copying: long thin art skips its empty top and bottom (a third off the paint time of 100 books). */
function stamp(ctx, c, x, y, rot, sx = 1, sy = sx, alpha = 1, band = c.half) {
  ctx.save(); ctx.globalAlpha *= Math.max(0, Math.min(1, alpha)); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sx, sy);
  copySprite(ctx, c, band);
  ctx.restore();
}
// ---------------------------------------------------------------- books
const BOOK = {
  ink(g, level, f) {   // a book sunk in a fat ink drop, shedding drops
    for (let i = 0, n = level + 1; i < n; i++) { const x = -14 - i * 4.8 - f * 1.4; tEll(g, x, ((i + f) % 2 ? 2.6 : -2.6), 3.4 - i * 0.5, 3.1 - i * 0.5, C.ink, MID, 0, 3); }
    toon(g, (q) => { q.moveTo(-15, 0); q.quadraticCurveTo(-5, -9.5, 4, -9.2); q.arc(4, 0, 9.2, -Math.PI / 2, Math.PI / 2); q.quadraticCurveTo(-5, 9.5, -15, 0); }, C.ink, { cx: 2, cy: 0, rx: 12, ry: 9.2 }, [-0.3, 0]);
    g.fillStyle = INK; g.fillRect(-1.8, -4.4, 9.8, 8.8); g.fillStyle = C.page; g.fillRect(-0.6, -3.2, 7.4, 6.4);
    g.fillStyle = C.inkDeep; g.fillRect(-0.6, -3.2, 2.2, 6.4); fillEll(g, 5.6, -2.4, 2.6, 2.2, C.ink);
  },
  zap(g, level, f) {   // a lightning bolt with a book riding in the bend
    const j = [0, 1.8, -1.6][f], k = level * 1.6;
    tPoly(g, [[21, -1 + j * 0.4], [6, -10], [5, -4.4], [-9, -10 - j], [-8, -3.4], [-20 - k, -1 + j], [-5, 10], [-4, 4.4], [8, 10 - j], [7, 3.4]], C.zap, MID);
    g.fillStyle = INK; g.fillRect(-4.6, -4, 9.2, 8); g.fillStyle = C.page; g.fillRect(-3.4, -2.8, 6.8, 5.6); g.fillStyle = C.zapDeep; g.fillRect(-3.4, -2.8, 2.2, 5.6);
    if (level > 1) stroke(g, [[12, -8 - j], [15, -11 + j], [18, -8]], C.zapPale, 1.6);
    if (level > 2) stroke(g, [[-14, 8 + j], [-18, 11], [-21, 7 - j]], C.zapPale, 1.6);
  },
  crit(g, level, f) {   // a narrow book turned into a dart: gold nib in front, feather behind
    const len = 4 + level * 5 + f * 1.5;
    g.globalAlpha = 0.75; tPoly(g, [[-14, -1.8], [-14 - len, 0], [-14, 1.8]], C.quill, MID, 0.1); g.globalAlpha = 1;
    tPoly(g, [[-5, -3], [-19, -8], [-15, 0], [-19, 8], [-5, 3]], C.quill, MID, 4);
    tBox(g, -8, -5.4, 15, 10.8, 1.6, C.coat, MID);
    g.fillStyle = GOLD; g.fillRect(-5, -5, 1.6, 10); g.fillStyle = C.page; g.fillRect(-1.2, -2.8, 5.4, 5.6);
    tPoly(g, [[6, -7.4], [24, 0], [6, 7.4]], C.quill, MID, 4); stroke(g, [[9, 0], [16, 0]], INK, 1.2);
  },
};
const bookSprite = (b, level, f) => spr(`lk|book|${b}|${level}|${f}`, 31, (g) => { g.translate(BOOK_BACK, 0); BOOK[b](g, level, f); });   // the trail makes it back-heavy, so the art sits forward in a smaller sprite
/** A single look's book as looks-2-builds.js describes one. */
const bookOf = (b) => (isLook2(b) ? LOOKS2[b].book : { half: 31, back: BOOK_BACK, band: BOOK_BAND, frames: BOOK_FRAMES, draw: BOOK[b] });
/** Pixels copied for one book, averaged over every flight direction (game px squared): what 100 books in the air cost. For the tests: no look may cost over 10% more than the dearest single one. */
export function bookArea(build, level, second = null) {
  const k = isCombo(build) ? COMBOS[build].book : second ? fitOf(build, level, second, bookOf(build)) : bookOf(build), h = k.half, b = Math.min(k.band, h); let sum = 0;
  for (let i = 0; i < 96; i++) { const c = Math.abs(Math.cos((i / 96) * TAU)), s = Math.abs(Math.sin((i / 96) * TAU)); sum += 4 * (h * c + b * s) * (h * s + b * c); }
  return sum / 96;
}
export function drawLookBook(ctx, build, level, x, y, angle, t = 0, motion = true, scale = 1, s) {
  if (!build || level < 1) return;
  if (isCombo(build)) return bookC(ctx, build, level, x, y, angle, t, motion, scale, s);
  if (s && s.second) return bookPlus(ctx, build, level, s.second, bookOf(build), x, y, angle, t, motion, scale);
  if (isLook2(build)) return book2(ctx, build, level, x, y, angle, t, motion, scale, s);
  const back = BOOK_BACK * scale;
  const c = bookSprite(build, level, frameAt(t + x * 0.003, 12, BOOK_FRAMES, motion)), bx = x - Math.cos(angle) * back, by = y - Math.sin(angle) * back;
  if (!drawTurned(ctx, c, bx, by, angle, scale, BOOK_BAND)) stamp(ctx, c, bx, by, angle, scale, scale, 1, BOOK_BAND);
}
/** The same moment with a bought cover on the book: the perk's effect round it (looks-cover.js). For coverStays() only. */
export function drawLookCover(ctx, build, level, id, x, y, angle, t = 0, motion = true, scale = 1, s = {}) {
  const q = coverBook(build, level, s.second || null, bookOf(build), id, x, t, motion, s), rot = q.spin ? (motion ? t * q.spin : 0.6) : angle, bx = x - Math.cos(rot) * q.back * scale, by = y - Math.sin(rot) * q.back * scale;
  if (!drawTurned(ctx, q.c, bx, by, rot, scale, q.band)) stamp(ctx, q.c, bx, by, rot, scale, scale, 1, q.band);
}
export const warmLookCover = (build, level, second, id) => warmCover(build, level, second, bookOf(build), id);

// ---------------------------------------------------------------- hits (behind the enemy, reaching out past it)
const HIT = {
  ink(g) {
    const l = [[0, 0, 21]];
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, r = 20 + rnd(i + 2) * 9; l.push([Math.cos(a) * r, Math.sin(a) * r, 5 + rnd(i) * 4]); }
    toon(g, blobs(l), C.ink, { cx: 0, cy: 0, rx: 33, ry: 33 });
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.4; tEll(g, Math.cos(a) * 39, Math.sin(a) * 39, 3.6, 3.6, C.ink, undefined, 0, 3); }
  },
  zap(g) {
    tPoly(g, spikes(9, 17, 45, 5), C.zap, MID); tPoly(g, spikes(9, 12, 29, 5), C.zapPale, MID, 0.1);
  },
  crit(g) {   // a crescent cut, facing +x
    g.translate(0, 6);
    toon(g, (q) => { q.moveTo(-53, 9); q.quadraticCurveTo(0, -31, 53, 9); q.quadraticCurveTo(0, -1, -53, 9); }, C.quill, { cx: 0, cy: -3, rx: 1, ry: 1 }, MID);
    toon(g, (q) => { q.moveTo(-40, 1.5); q.quadraticCurveTo(0, -25, 40, 1.5); q.quadraticCurveTo(0, -8, -40, 1.5); }, C.steel, { cx: 0, cy: -8, rx: 1, ry: 1 }, MID, 0.1);
  },
};
const hitSprite = (b) => spr(`lk|hit|${b}`, 56, HIT[b]);
/** The same hit as a thin hollow line, for the pass above the dark. */
const GLINT = {
  ink(g) { for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, d = 20 + rnd(i + 2) * 9, q = 5 + rnd(i) * 4; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, q, a - 1.35, a + 1.35); g.stroke(); } },
  zap(g) { const p = spikes(9, 17, 45, 5); g.lineJoin = 'miter'; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke(); },
  crit(g) { g.translate(0, 6); for (const [m, w] of [[-31, 2.4], [-26, 1.2]]) { g.lineWidth = w; g.beginPath(); g.moveTo(-53, 9); g.quadraticCurveTo(0, m, 53, 9); g.stroke(); } g.globalCompositeOperation = 'destination-out'; fillEll(g, 0, -6, 13, 13, '#000'); },   // a gap in the middle: the enemy's own face stays clear
};
const GLINT_COL = { ink: C.inkPale, zap: C.zap, crit: C.quill };
const glintSprite = (b) => spr(`lk|glint|${b}`, 56, (g) => { g.strokeStyle = GLINT_COL[b]; g.lineWidth = 2; GLINT[b](g); });
function hitAt(ctx, c, build, level, x, y, angle, k, r, motion) {
  const size = Math.min(1.5, r / 14) * (level > 2 ? 1.25 : 1), grow = motion ? Math.min(1, 0.45 + k * 2.6) : 1, a = k < 0.55 ? 1 : (1 - k) / 0.45;
  if (build === 'crit') {
    const s = size * 1.25;
    stamp(ctx, c, x, y, angle - 0.8, s * grow, s, a, SLASH_BAND);
    if (level > 2) stamp(ctx, c, x, y, angle + 0.8, s * grow, -s, a, SLASH_BAND);
  } else stamp(ctx, c, x, y, build === 'zap' && motion && k > 0.3 ? angle + 0.35 : angle, size * grow * 0.95, undefined, a);
}
export function drawLookHit(ctx, build, level, x, y, angle, k, r = 14, motion = true, s) {
  if (isCombo(build)) return hitC(ctx, build, level, x, y, angle, k, r, motion, s);
  if (isLook2(build)) return hit2(ctx, build, level, x, y, angle, k, r, motion, s);
  if (build && level > 1 && k < 1) hitAt(ctx, hitSprite(build), build, level, x, y, angle, k, r, motion);
}
/** Run `draw` with additive blending: it adds light and hides nothing. */
function additive(ctx, draw) { const was = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter'; draw(); ctx.globalCompositeOperation = was; }
export function drawLookHitTop(ctx, build, level, x, y, angle, k, r = 14, motion = true, s) {
  if (isCombo(build)) return hitTopC(ctx, build, level, x, y, angle, k, r, motion, s);
  if (isLook2(build)) return hitTop2(ctx, build, level, x, y, angle, k, r, motion, s);
  if (build && level > 1 && k < 1) additive(ctx, () => hitAt(ctx, glintSprite(build), build, level, x, y, angle, k, r, motion));
}

// ---------------------------------------------------------------- the jumping bolt: three lengths, two shapes, stretched to fit
const BOLT_LEN = [50, 100, 150];
/** `inked` = Conductive Ink's bolt: drops of ink hang on it. */
const boltSprite = (i, v, thin = false, inked = false) => spr(`lk|${thin ? 'thin' : inked ? 'inked' : 'bolt'}|${i}|${v}`, BOLT_LEN[i] / 2 + 6, (g) => {
  const L = BOLT_LEN[i], n = 3 + i * 3, p = [[-L / 2, 0]];
  for (let j = 1; j < n; j++) p.push([-L / 2 + (L * j) / n, (j % 2 ? -1 : 1) * (v ? -1 : 1) * (5 + rnd(j + i * 7 + v) * 4)]);
  p.push([L / 2, 0]);
  g.lineJoin = 'miter';
  if (thin) { stroke(g, p, C.zap, 2.2); return; }
  stroke(g, p, INK, 9); stroke(g, p, C.zap, 5.4); stroke(g, p, C.zapPale, 1.8);
  if (inked) for (let j = 1; j < n; j += 2) tEll(g, p[j][0], p[j][1], 4.6, 4.2, C.ink, MID, 0, 3);
});
function boltAt(ctx, thin, build, level, x0, y0, x1, y1, k, seed) {
  if (!looksLike(build, 'zap') || effectLevel(build, level) < 2 || k >= 1) return;
  const d = Math.hypot(x1 - x0, y1 - y0); if (d < 4) return;
  const i = d < 75 ? 0 : d < 125 ? 1 : 2;
  stamp(ctx, boltSprite(i, seed & 1, thin, build === 'conductive'), (x0 + x1) / 2, (y0 + y1) / 2, Math.atan2(y1 - y0, x1 - x0), d / BOLT_LEN[i], level > 2 ? 1.25 : 1, k < 0.5 ? 1 : (1 - k) * 2, BOLT_BAND);
}
export function drawLookBolt(ctx, build, level, x0, y0, x1, y1, k, seed = 0) { boltAt(ctx, false, build, level, x0, y0, x1, y1, k, seed); }
export function drawLookBoltTop(ctx, build, level, x0, y0, x1, y1, k, seed = 0) { additive(ctx, () => boltAt(ctx, true, build, level, x0, y0, x1, y1, k, seed)); }

// ---------------------------------------------------------------- floor marks (flat, dull, no outline: scenery, not a warning)
const markSprite = (b, v) => spr(`lk|mark|${b}|${v}`, 20, (g) => MARK[b](g, v));
export function drawLookMark(ctx, build, level, x, y, k, seed = 0, s) {
  if (isCombo(build)) return markC(ctx, build, level, x, y, k, seed, s);
  if (isLook2(build)) return mark2(ctx, build, level, x, y, k, seed, s);
  if (!build || level < 2 || k >= 1) return;
  stamp(ctx, markSprite(build, seed & 1), x, y, build === 'crit' ? (seed % 7) * 0.45 : 0, (level > 2 ? 1.35 : 1) * (seed & 2 ? -1 : 1), level > 2 ? 1.35 : 1, 0.75 * Math.min(1, (1 - k) * 2));
}

// ---------------------------------------------------------------- the librarian (level 3)
const dropSprite = () => spr('lk|drop', 6, (g) => tEll(g, 0, 0, 3, 3.6, C.ink, undefined, 0, 3));
const quillSprite = () => spr('lk|quill', 17, (g) => quill(g, 28, 5));
const sparkSprite = (f) => spr(`lk|spark|${f}`, 15, (g) => { g.rotate(f * 0.5); 
  for (const [col, w] of [[INK, 5.4], [C.zap, 2.8]]) for (let i = 0; i < 3; i++) {   // three little forks off each hand
    const a = i * 2.1 - 0.6, u = Math.cos(a), v = Math.sin(a), at = (d, o) => [u * d - v * o, v * d + u * o];
    stroke(g, [at(3, 0), at(7, 3), at(8, -2), at(13, 1)], col, w);
  }
});
const arcSprite = (f) => spr(`lk|arc|${f}`, 18, (g) => {   // hand to hand, bowed forward
  const p = [[-1, -12], [6, -8 - f], [1, -4], [9, 0 + f * 2], [2, 4], [6, 8 + f], [-1, 12]];
  stroke(g, p, INK, 5.6); stroke(g, p, C.zap, 3); stroke(g, p, C.zapPale, 1);
});
/** Costume parts turn with the courier, so they are cached per 8 light directions like the courier itself. */
const PART = {
  cloak: [41, (g, L) => {   // ragged, dripping hem behind the shoulders
    const hem = [[-25, -15, 5.4], [-31, -7, 4], [-27, 1, 5.6], [-32, 9, 3.8], [-24, 15.5, 5.2]];
    toon(g, (q) => { q.moveTo(9, 14); q.quadraticCurveTo(-6, 24, -25, 20); q.lineTo(-25, -20); q.quadraticCurveTo(-6, -24, 9, -14); q.closePath(); blobs(hem)(q); }, C.cloak, { cx: -9, cy: 0, rx: 23, ry: 22 }, L);
    for (const y of [-11, 11]) stroke(g, [[-4, y * 0.9], [-22, y * 1.15]], C.inkDeep, 2);
  }],
  mantle: [22, (g, L) => {   // over the shoulders, open for the head
    toon(g, (q) => { q.ellipse(-2, 0, 11, 16.5, 0, 0, TAU); q.closePath(); q.moveTo(9, 0); q.arc(2, 0, 7, 0, TAU, true); }, C.ink, { cx: -2, cy: 0, rx: 11, ry: 16.5 }, L);
  }],
  hood: [18, (g, L) => {
    toon(g, (q) => { q.moveTo(5.5, -8.4); q.quadraticCurveTo(-5, -13, -15, 0); q.quadraticCurveTo(-5, 13, 5.5, 8.4); q.quadraticCurveTo(1.2, 0, 5.5, -8.4); }, C.ink, { cx: -3, cy: 0, rx: 10, ry: 9.5 }, L);
    stroke(g, [[-11, 0], [-2, 0]], C.inkDeep, 1.6); fillEll(g, -5, -4.4, 2.4, 1.3, C.inkPale, -0.5);
  }],
  coat: [36, (g, L) => {   // two long tails, gold edge
    const half = (s) => (q) => { q.moveTo(8, 0); q.lineTo(8, s * 15); q.quadraticCurveTo(-8, s * 21, -31, s * 19); q.lineTo(-22, s * 9); q.lineTo(-24, s * 3); q.closePath(); };
    for (const s of [-1, 1]) {
      toon(g, half(s), GOLD, { cx: -10, cy: s * 10, rx: 1, ry: 1 }, L, 5);
      g.save(); g.translate(-9 * 0.26, s * 10 * 0.24); g.scale(0.74, 0.76); toon(g, half(s), C.coat, { cx: -10, cy: s * 10, rx: 20, ry: 10 }, L, 0.1); g.restore();
    }
  }],
  trim: [22, (g, L) => {   // epaulettes
    for (const s of [-1, 1]) { tEll(g, -1, s * 13, 6.5, 4.6, GOLD, L, 0, 3.4); stroke(g, [[-5, s * 15], [3, s * 15]], C.cut, 1.1); }
  }],
  plume: [24, (g, L) => {   // in the cap, and gone while the cap is knocked off
    toon(g, (q) => { q.moveTo(2, -4); q.quadraticCurveTo(-8, -15, -20, -7); q.quadraticCurveTo(-14, -6, -15, -1); q.quadraticCurveTo(-7, -4, 2, -1); q.closePath(); }, C.quill, { cx: -9, cy: -6, rx: 11, ry: 5 }, L, 3.6);
  }],
  glove: [9, (g, L) => { tEll(g, 0, 0, 5, 5, C.zap, L, 0, 3.4); }],
  sash: [34, (g, L) => { tPoly(g, [[7, -15], [-6, -25], [-7, -17], [-22, -21], [-17, -11], [-29, -7], [-19, 0], [-29, 7], [-17, 11], [-22, 21], [-7, 17], [-6, 25], [7, 15]], C.spike, L); g.lineJoin = 'miter'; stroke(g, [[-2, -14], [-12, -14], [-9, -7], [-20, -5], [-13, 0], [-20, 5], [-9, 7], [-12, 14], [-2, 14]], C.zapDeep, 2.4); }],
};
const COSTUME = 0.84;   // cloak, spikes and coat tails stay close to the body and duller than it: the hitbox does not grow, so the look must not suggest it does
const costume = (name, b) => spr(`lk|${name}|${b}`, PART[name][0], (g) => PART[name][1](g, bucketVec(b)));
/** Same moves as drawCourier() in courier-art.js, so the costume follows lean, hop, squash, throw, recoil, spin and breathing. */
function inPose(ctx, p, pose, gs, draw) {
  ctx.save();
  ctx.translate(p.x + pose.recoilX + pose.leanX, p.y + pose.recoilY + pose.leanY - pose.hopLift);
  ctx.scale(gs, gs);
  ctx.rotate(pose.vA); ctx.scale(pose.along, 1 / pose.along); ctx.rotate(pose.rot - pose.vA);
  ctx.scale(pose.throwSX * pose.breath, pose.throwSY * pose.breath);
  const b = lightBucket(pose.rot);
  draw((name) => { const c = costume(name, b); return pose.flash ? white(c) : c; });
  ctx.restore();
}
/** Quills circle the courier, thin and see-through so they never read as body; half are drawn under, half over, by where they are on the ring. */
function quills(ctx, p, gs, t, motion, front) {
  const c = quillSprite(), a0 = motion ? t * 2.6 : 0.6;
  for (let i = 0; i < 4; i++) {
    const a = a0 + (i / 4) * TAU, s = Math.sin(a);
    if (s >= 0 === front) stamp(ctx, c, p.x + Math.cos(a) * 28 * gs, p.y + s * 24 * gs, a + Math.PI / 2, gs * 0.8, gs * 0.6, 0.6);
  }
}
/** Level 3: the lead's costume (a combo's first perk), plus one prop of the second perk. */
export function drawLookCourierUnder(ctx, build, level, p, pose, gs = 1, t = 0, motion = true, s) {
  if (!build || level < 3) return;
  costumeUnder(ctx, costumeOf(build), level, p, pose, gs, t, motion, s);
  const prop = isCombo(build) ? COMBO_PARTS[build][1] : s && s.second;
  if (prop) drawProp(ctx, prop, p, pose, gs, t, motion);
}
export function drawLookCourierOver(ctx, build, level, p, pose, gs = 1, t = 0, motion = true, s) { costumeOver(ctx, costumeOf(build), level, p, pose, gs, t, motion, s); }
export function drawLookFloor(ctx, build, level, p, pose, gs = 1, t = 0, motion = true, s) { floor2(ctx, costumeOf(build), level, p, pose, gs, t, motion, s); }
function costumeUnder(ctx, build, level, p, pose, gs, t, motion, s) {
  if (isLook2(build)) return under2(ctx, build, level, p, pose, gs, t, motion, s);
  if (!build || level < 3) return;
  if (build === 'crit') quills(ctx, p, gs, t, motion, false);
  inPose(ctx, p, pose, gs, (part) => {
    const c = part(build === 'ink' ? 'cloak' : build === 'zap' ? 'sash' : 'coat'), sway = motion ? 1 + Math.sin(t * 7) * 0.05 : 1;
    ctx.translate(pose.satX * 0.5, pose.satY * 0.5); ctx.scale(sway * COSTUME, COSTUME);   // the tail swings with the satchel spring
    blit(ctx, c, 0, 0);
  });
  if (build !== 'ink') return;
  const d = dropSprite();   // drops falling off the hem, in world space
  for (let i = 0; i < 3; i++) {
    const k = motion ? (t * 1.1 + i / 3) % 1 : 0.35, a = pose.rot + Math.PI + (i - 1) * 0.55;
    stamp(ctx, d, p.x + Math.cos(a) * 28 * gs, p.y + Math.sin(a) * 28 * gs + k * 13, 0, 1.15 - k * 0.5, undefined, 1 - k * 0.6);
  }
}
function costumeOver(ctx, build, level, p, pose, gs, t, motion, s) {
  if (isLook2(build)) return over2(ctx, build, level, p, pose, gs, t, motion, s);
  if (!build || level < 3) return;
  inPose(ctx, p, pose, gs, (part) => {
    if (build === 'ink') {
      blit(ctx, part('mantle'), 0, 0);
      ctx.translate(2.5, 0); ctx.rotate(pose.headTurn);
      if (pose.capOn) blit(ctx, part('hood'), pose.capX, pose.capY); else blit(ctx, part('hood'), -9, 0, 0.8);   // hurt: the cap flies, the hood drops to the neck
    } else if (build === 'zap') {
      const f = frameAt(t, 10, 2, motion), hx = 11 + pose.armX, ox = 7.6 + pose.arm;   // hand positions of drawCourier()
      blit(ctx, arcSprite(f), (hx + ox) / 2 + 3, -1);
      blit(ctx, sparkSprite(f), hx, 11.5); blit(ctx, sparkSprite(1 - f), ox, -12.5);
      blit(ctx, part('glove'), hx, 11.5); blit(ctx, part('glove'), ox, -12.5);
    } else {
      blit(ctx, part('trim'), 0, 0);
      if (pose.capOn) blit(ctx, part('plume'), pose.capX, pose.capY);
    }
  });
  if (build === 'crit') quills(ctx, p, gs, t, motion, true);
}

// ---------------------------------------------------------------- the unlock moment: the build's own hit, huge, under everyone's feet
export function drawLookUnlock(ctx, build, x, y, k, motion = true) {
  if (isCombo(build)) return unlockC(ctx, build, x, y, k, motion);
  if (isLook2(build)) return unlock2(ctx, build, x, y, k, motion);
  if (!build || k >= 1) return;
  const e = motion ? 1 - (1 - k) ** 3 : 0.8, a = k < 0.6 ? 1 : (1 - k) / 0.4, big = 0.9 + 1.5 * e;
  stamp(ctx, hitSprite(build), x, y, build === 'crit' ? -0.6 : 0, big, undefined, a * 0.8);
  if (build === 'crit') stamp(ctx, hitSprite(build), x, y, 0.6, big, -big, a * 0.8, SLASH_BAND);
  const c = build === 'ink' ? dropSprite() : build === 'zap' ? sparkSprite(0) : quillSprite(), s = build === 'ink' ? 2.2 : 1.3;
  for (let i = 0; i < 8; i++) { const d = (i / 8) * TAU + 0.2, r = 34 + 96 * e; stamp(ctx, c, x + Math.cos(d) * r, y + Math.sin(d) * r * 0.85, build === 'crit' ? d : 0, s, undefined, a); }
}

/** Build every sprite a look needs. Call it once when the look changes. */
export function warmLooks(build, level, who, second = null) {
  clearTurned();
  if (!build || level < 1) return;
  if (isCombo(build)) {
    warmC(build, level);
    warmOne(costumeOf(build), effectLevel(build, level), who);
    if (looksLike(build, 'bookmark')) warmOne('bookmark', 2, who);   // the ribbon a book has flown
    if (looksLike(build, 'zap')) { warmOne('zap', 2, who); if (build === 'conductive') for (let i = 0; i < 3; i++) for (let v = 0; v < 2; v++) boltSprite(i, v, false, true); }
    return;
  }
  warmOne(build, level, who);
  if (second) warmPlus(build, level, second, bookOf(build));
}
function warmOne(build, level, who) {
  if (isLook2(build)) return warm2(build, level, who);
  for (let f = 0; f < BOOK_FRAMES; f++) bookSprite(build, level, f);
  if (level < 2) return;
  hitSprite(build); glintSprite(build); markSprite(build, 0); markSprite(build, 1);
  if (build === 'zap') for (let i = 0; i < 3; i++) for (let v = 0; v < 2; v++) { boltSprite(i, v); boltSprite(i, v, true); }
  if (level < 3) return;
  if (build === 'ink') dropSprite(); else if (build === 'crit') quillSprite(); else for (let f = 0; f < 2; f++) { sparkSprite(f); arcSprite(f); }
  for (const name of { ink: ['cloak', 'mantle', 'hood'], zap: ['sash', 'glove'], crit: ['coat', 'trim', 'plume'] }[build]) for (let b = 0; b < 8; b++) costume(name, b);
}
