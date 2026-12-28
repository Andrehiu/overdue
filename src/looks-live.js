// The build looks in play: which look leads, and where its hits, stains and tears are. Drawing state only: nothing here
// changes the game, and nothing draws from the game's random numbers. The art and its contract: src/art/looks.js, looks-2.js.
import { game, player, stats, enemies, zaps, settings, touch, courier, isStory, fullMotion } from './state.js';
import { W, H } from './arena.js';
import { drawLastHit } from './art/entrances.js';
import { ZAP_LIFE } from './status.js';
import { poseOf } from './courier-motion.js';
import { costumeFit } from './art/librarians-2.js';
import * as moment from './look-moments.js';
import { clamp } from './util.js';
import { worn } from './wardrobe.js';
import { PLAYER } from './palette.js';
import {
  leadLook, secondLook, isCombo, looksLike, costumeOf, effectLevel, coverStays, drawLookCover, warmLookCover, warmLooks, setLookScale, lookLife, lookShake, HIT_CAP, MARK_CAP, MARK_LIFE, UNLOCK_LIFE, SPLIT_LIFE,
  drawLookMark, drawLookUnlock, drawLookHit, drawLookHitTop, drawLookBolt, drawLookBoltTop, drawLookBook,
  drawLookSplit, drawLookFloor, drawLookCourierUnder, drawLookCourierOver,
} from './art/looks.js';

import { perkHeadwear } from './art/looks-rules.js';
import { overBoss } from './clarity.js';
import { CALM, REACH, strength as calm, aged } from './attention.js';
export { setLookScale };
export const lead = { build: null, level: 0, second: null };   // second = the other strong perk, whose accent the lead's book carries (never with a combo)
const s = { crowd: 0, seed: 0, age: undefined, all: true, side: 0, who: 'courier', streak: 0, lost: 0, heartsK: 0, second: null, half: undefined };   // one bag, refilled

/** A fixed pool: the oldest entry is replaced. */
function pool(n, make) { const list = Array.from({ length: n }, make); let next = 0; return { list, take: () => { const q = list[next]; next = (next + 1) % n; q.on = true; return q; }, clear: () => { for (const q of list) q.on = false; } }; }
const hits = pool(HIT_CAP, () => ({ on: false, x: 0, y: 0, a: 0, r: 0, t: 0, seed: 0, all: true }));
const marks = pool(MARK_CAP, () => ({ on: false, x: 0, y: 0, t: 0, seed: 0 }));
const SAME_TIME = 0.1, SAME_SPOT = 16;   // s, px
let flights = new WeakMap(), splits = new WeakMap(), halves = new WeakMap(), unlock = null, count = 0, side = 0;
const m = moment.newMoments();

/** A new room: nothing stays lying about. (A level-3 moment picked between rooms still plays.) */
export function clearLooks() { hits.clear(); marks.clear(); flights = new WeakMap(); splits = new WeakMap(); halves = new WeakMap(); }

/** game.owned changed (a perk picked, a new run). */
export function syncLook() {
  const { build, level } = leadLook(game.owned), second = secondLook(game.owned);
  if (build === lead.build && level === lead.level && second === lead.second) return;
  if (level === 3 && lead.level < 3) { unlock = { build, t: null, x: 0, y: 0 }; moment.reached(m, build); }
  else if (level < 3) { unlock = null; moment.reached(m, null); }
  else { if (unlock && unlock.t === null) unlock.build = build; if (m.pending) moment.reached(m, build); }   // a combo taken before the 3/3 moment has played: the moment shows the combo
  lead.build = build; lead.level = level; s.second = lead.second = second;
  clearLooks();
  warmLooks(build, level, game.who, second);
  if (coverStays(build, level, worn.cover)) warmLookCover(build, level, second, worn.cover);
}

const is = (b) => looksLike(lead.build, b);   // this look, or a combo with it as one of its two perks
const combo = () => isCombo(lead.build), strength = () => effectLevel(lead.build, lead.level);
/** `all` = the look's full hit: for Trilogy all three books, for a combo its own effect (a pop, a zap, a crit...); its ordinary hits are smaller. */
function addHit(x, y, a, r, all = true) {
  if (strength() < 2) return false;
  if (combo()) {   // a combo's two perks often both hit at once (a book and its zap, three books side by side): one picture, the full one if any is
    const o = hits.list.find((h) => h.on && game.time - h.t < SAME_TIME && (h.x - x) ** 2 + (h.y - y) ** 2 < SAME_SPOT ** 2);
    if (o) { o.all = o.all || all; return true; }
  }
  const q = hits.take(); q.x = x; q.y = y; q.a = a; q.r = r; q.t = game.time; q.seed = ++count; q.all = all;
  const m = marks.take(); m.x = x; m.y = y; m.t = game.time; m.seed = count;
  return true;
}

// ---------------------------------------------------------------- what happened. Each returns true when the look drew the hit itself.
/** A book left the hand. `main` = one of the straight books of a throw; `group` = the object those books share. */
export function lookThrown(b, group) {
  if (!lead.build) return;
  flights.set(b, { group, missing: player.hp < stats.maxHp, hit: false, turned: false });
}
export function lookBookHit(b, e, crit) {
  const f = flights.get(b), a = Math.atan2(b.vy, b.vx);
  if (combo()) return addHit(e.x, e.y, a, e.r, fullHit(f, crit));
  if (is('ink') || is('bookmark') || is('dewey') || is('audiobook') || (is('crit') && crit) || (is('lastchapter') && f?.missing)) return addHit(e.x, e.y, a, e.r);
  if (is('trilogy')) {
    const g = f?.group;
    if (g && !f.hit) { f.hit = true; g.hit++; }
    return addHit(e.x, e.y, a, e.r, !!g && g.n > 1 && g.hit >= g.n);
  }
  return false;
}
/** Did this book hit bring the combo's own effect? The others have theirs elsewhere: a zap, a pop, a pounce, a pierce, a shelf. */
function fullHit(f, crit) {
  switch (lead.build) {
    case 'cyoa': return !!f?.turned;              // it bounced and turned on this enemy
    case 'annotated': return crit;
    case 'irony': return crit && player.hp < stats.maxHp;
    default: return false;
  }
}
/** An orbiting book or a pouncing cat hit: the builds whose hit covers them. */
export function lookOrbitHit(x, y, e, crit) {
  if (is('ink') || is('audiobook') || (is('crit') && crit)) return addHit(e.x, e.y, Math.atan2(e.y - y, e.x - x), e.r, !combo() || lead.build === 'feedback');
  return false;
}
export function lookPounce(x, y, e) { return is('librarycat') && addHit(e.x, e.y, Math.atan2(e.y - y, e.x - x), e.r); }
export function lookZap(e) { return is('zap') && addHit(e.x, e.y, Math.atan2(e.y - player.y, e.x - player.x), e.r); }
export function lookPop(x, y) { return is('popup') && addHit(x, y, 0, 14); }
export function lookWall(b, x, y) { if (is('spinebreaker')) addHit(x, y, Math.atan2(b.vy, b.vx), 14, lead.build !== 'crossfire' || !!b.margin); }
export function lookPierce(b, e) {
  if (!is('plottwist') || strength() < 2) return false;
  const a = Math.atan2(b.vy, b.vx);
  splits.set(e, { a, t: game.time });
  return addHit(e.x, e.y, a, e.r);
}
export function lookBounce(b) { const f = flights.get(b); if (f) f.turned = true; }

// ---------------------------------------------------------------- drawing
function refill() {
  s.crowd = clamp((enemies.length - 8) / 32, 0, 1);
  s.side = player.throws; s.streak = clamp(game.combo / 10, 0, 1);
  s.lost = Math.max(0, Math.ceil(stats.maxHp - player.hp)); s.heartsK = clamp(s.lost / Math.max(1, stats.maxHp - 1), 0, 1);
  s.age = undefined; s.half = undefined; s.all = true; s.who = game.who;
}
let share = 1;   // this effect's share of the budget (src/attention.js), set once a frame by render()
export const setShare = (v) => { share = v; };
export const liveHits = () => { let n = 0; const life = lead.build ? lookLife(lead.build) : 1; for (const q of hits.list) if (q.on && game.time - q.t < life) n++; return n; };
/** Draw one effect at its calm size and strength. The look's own fade for a full room is off: the budget does that. */
function calmly(ctx, kind, x, y, draw) {
  const z = CALM[kind].z, crowd = s.crowd; s.crowd = 0;
  ctx.save(); ctx.globalAlpha *= calm(kind, share); ctx.translate(x, y); ctx.scale(z, z); ctx.translate(-x, -y); draw(); ctx.restore(); s.crowd = crowd;
}
const age = (q, life) => (q.on ? (game.time - q.t) / life : 1);

/** Layer 1: stains, the unlock moment, hits and bolts, under every warning, pickup and enemy. */
export function drawLooksFloor(ctx) {
  const { build, level } = lead; if (!build) return;
  refill();
  const motion = settings.motion, was = ctx.globalAlpha;
  for (const q of marks.list) { const k = aged('mark', age(q, MARK_LIFE), share); if (k < 1) calmly(ctx, 'mark', q.x, q.y, () => drawLookMark(ctx, build, level, q.x, q.y, k, q.seed, s)); }
  eachHit(ctx, drawLookHit);
  eachBolt(ctx, drawLookBolt);
  ctx.globalAlpha = was;
  if (m.costume) showpiece(ctx, false);
  else if (unlock && game.state === 'playing') {
    if (unlock.t === null) { unlock.t = game.time; unlock.x = player.x; unlock.y = player.y; moment.reached(m, null); }   // 3/3 in the middle of a room: no hold
    const k = (game.time - unlock.t) / UNLOCK_LIFE;
    if (k < 1) drawLookUnlock(ctx, unlock.build, unlock.x, unlock.y, k, motion); else unlock = null;
  }
}
const onFloor = [];
/** Where drawLooksFloor() will draw this frame, as boxes [x0, y0, x1, y1]; null = a large effect, anywhere. */
export function looksOnFloor() {
  onFloor.length = 0; if (!lead.build) return onFloor;
  if (m.costume || unlock) return null;
  const add = (x, y, u, v, r) => onFloor.push([Math.min(x, u) - r, Math.min(y, v) - r, Math.max(x, u) + r, Math.max(y, v) + r]), life = lookLife(lead.build);
  for (const q of marks.list) if (aged('mark', age(q, MARK_LIFE), share) < 1) add(q.x, q.y, q.x, q.y, REACH.mark);
  for (const q of hits.list) if (aged('hit', age(q, life), share) < 1) add(q.x, q.y, q.x, q.y, REACH.hit);
  if (ownBolts()) for (const { pts: p } of zaps) for (let i = 0; i + 5 < p.length; i += 4) add(p[i], p[i + 1], p[i + 4], p[i + 5], REACH.bolt);
  return onFloor;
}
/** The last blow of a story room, over the dark. */
export function drawWarmHit(ctx) { if (m.warm) drawLastHit(ctx, m.warm.x, m.warm.y, m.warm.t / moment.WARM_LIFE, W, H); }
/** Layer 4: the thin outlines again, above the dark. */
export function drawLooksTop(ctx) {
  const { build, level } = lead; if (!build) return;
  const was = ctx.globalAlpha;
  eachHit(ctx, drawLookHitTop, true);
  eachBolt(ctx, drawLookBoltTop);
  if (m.costume) showpiece(ctx, true);
  ctx.globalAlpha = was;
}
function eachHit(ctx, draw, top = false) {   // the top outlines fade over a boss, or they pile up on his face
  const life = lookLife(lead.build), was = ctx.globalAlpha;
  for (const q of hits.list) { const kind = top ? 'glint' : 'hit', k = aged(kind, age(q, life), share); if (k >= 1) continue; s.seed = q.seed; s.all = q.all; if (top) ctx.globalAlpha = was * overBoss(q.x, q.y, game.boss); calmly(ctx, kind, q.x, q.y, () => draw(ctx, lead.build, lead.level, q.x, q.y, q.a, k, q.r, settings.motion, s)); }
  ctx.globalAlpha = was;
}
/** Zap level 2+ draws its own bolts in place of drawZaps(). */
export const ownBolts = () => is('zap') && strength() > 1;
function eachBolt(ctx, draw) {
  if (!ownBolts()) return;
  const was = ctx.globalAlpha; ctx.globalAlpha = was * calm('bolt', share);
  for (const z of zaps) { const p = z.pts, k = clamp(1 - z.life / ZAP_LIFE, 0, 0.99); for (let i = 0; i + 5 < p.length; i += 4) draw(ctx, lead.build, lead.level, p[i], p[i + 1], p[i + 4], p[i + 5], k, i / 4 + ((p[0] | 0) & 1)); }
  ctx.globalAlpha = was;
}

/** What a thrown book wears: 'cover' = the cover you bought with the lead perk round it, 'look' = the lead perk's own book, null = as before (side, split and saga books keep their own look, but for the two combos about them). */
export function thrownWears(b) {
  if (!lead.build || !(b.child && lead.build === 'unreliable') && (!b.look || (b.margin && lead.build !== 'crossfire') || b.child)) return null;   // Crossfire is about the angled books, so they wear the look too
  return b.color === PLAYER.book && coverStays(lead.build, lead.level, worn.cover) ? 'cover' : 'look';
}
/** Layer 2: a thrown book in the lead look. False = draw it as before. */
export function drawLookThrown(ctx, b) {
  const wears = thrownWears(b); if (!wears) return false;
  s.half = undefined; s.age = b.age;
  if (b.child) {   // Unreliable: the split book's two halves fly on as two different halves
    if (!halves.has(b)) halves.set(b, side++ & 1);
    s.half = halves.get(b);
  }
  const angle = Math.atan2(b.vy, b.vx);
  if (wears === 'cover') drawLookCover(ctx, lead.build, lead.level, worn.cover, b.x, b.y, angle, game.time, settings.motion, b.scale || 1, s);
  else drawLookBook(ctx, lead.build, lead.level, b.x, b.y, angle, game.time, settings.motion, b.scale || 1, s);
  return true;
}
/** Audiobook: the records are what circles the librarian. */
export function drawLookOrbiter(ctx, o, scale) {
  if (!is('audiobook')) return false;
  drawLookBook(ctx, lead.build, lead.level, o.x, o.y, s.second ? o.a + Math.PI / 2 : o.a, game.time, settings.motion, scale, s);
  return true;
}
/** Plot Twist: an enemy a book has just gone through is drawn torn in two. */
export function drawSplitEnemy(ctx, e, draw) {
  const q = is('plottwist') && splits.get(e), k = q ? (game.time - q.t) / SPLIT_LIFE : 1;
  if (k < 1) drawLookSplit(ctx, 'plottwist', strength(), e.x, e.y, e.r, q.a, k, settings.motion, () => draw(e)); else draw(e);
}

// ---------------------------------------------------------------- the slow moments (rules: look-moments.js)
/** A new room, before anything moves: a 3/3 picked since the last one gets its moment. */
export function lookRoomStart() { moment.roomStart(m); if (m.costume) unlock = null; }
export function lookKilled(e) { moment.killed(m, e, game.time); }
/** The room is cleared: slow the killing blow and draw the look's hit on it in full. */
export function lookCleared() {
  const k = moment.cleared(m, game.time, isStory() ? fullMotion() : settings.motion, isStory(), game.timeScale < 1);
  if (k && lead.build) addHit(k.x, k.y, Math.atan2(k.y - player.y, k.x - player.x), k.r);
}
/** Real seconds -> the share of them the simulation gets. */
export const lookRate = (dt) => moment.rate(m, dt);
export const lookSkip = () => moment.skip(m);
/** The room is being held still for the 3/3 moment (QA reads this instead of timing it). */
export const lookHolding = () => !!m.costume;
if (typeof addEventListener === 'function') for (const type of ['pointerdown', 'keydown']) addEventListener(type, lookSkip, { capture: true });

/** The costume moment: the unlock burst, then one big slow book that is only a picture, so it can harm nothing. */
function showpiece(ctx, top) {
  const { build, t } = m.costume, motion = settings.motion, a = player.aim || 0;
  const fly = motion ? clamp((t - 0.2) / 1, 0, 1) : 0.6, d = 36 + 190 * fly, x = player.x + Math.cos(a) * d, y = player.y + Math.sin(a) * d;
  if (!top) { drawLookUnlock(ctx, build, player.x, player.y, motion ? t / moment.MOMENT_LIFE : 0.5, motion); if (fly < 1) { s.age = fly; drawLookBook(ctx, build, 3, x, y, a, t, motion, 2.2, s); } }
  if (fly >= 1) { s.seed = 1; s.all = true; (top ? drawLookHitTop : drawLookHit)(ctx, build, 3, x, y, a, clamp((t - 1.2) / 0.4, 0, 0.99), 26, motion, s); }
}

// ---------------------------------------------------------------- the librarian (level 3)
export function drawLooksUnderfoot(ctx, pose, gs) { if (lead.level > 2) { refill(); drawLookFloor(ctx, lead.build, lead.level, player, pose, gs, game.time, settings.motion, s); } }
/** Where the costume sits on whoever is playing: the courier's own spot, or the fit for this librarian. */
const fitted = (pose, gs) => (game.who === 'courier' ? { p: player, gs } : costumeFit(game.who, lead.build, player, pose, gs));
export function drawLooksUnder(ctx, pose, gs) { const c = fitted(pose, gs); drawLookCourierUnder(ctx, lead.build, lead.level, c.p, pose, c.gs, game.time, settings.motion, s); }
export function drawLooksOver(ctx, pose, gs) { const c = fitted(pose, gs); drawLookCourierOver(ctx, lead.build, lead.level, c.p, pose, c.gs, game.time, settings.motion, s); }
/** A perk's hood, crown or headphones are on. */
export const looksHeadwear = () => perkHeadwear(lead.build, lead.level);
/** Spine Breaker's footfall: px to add to the camera's y. */
export const looksShake = () => (costumeOf(lead.build) === 'spinebreaker' && lead.level > 2 && (game.state === 'playing' || game.state === 'waveclear') ? lookShake('spinebreaker', lead.level, poseOf(courier, player.aim, settings.motion), settings.motion) : 0);
