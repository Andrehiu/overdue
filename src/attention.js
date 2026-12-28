// Who gets the eye in a busy fight, in one order for every effect. Pure: the numbers and the budget; drawn by src/render.js and src/looks-live.js.
//   1 danger   enemy shots and warnings: full strength, drawn last, and the only thing in red with a pale edge
//   2 you      the rim round the librarian
//   3 pickup   hearts first, then the rest
//   4 monster
//   5 book     your books in flight: yours, but calmer in a full room
//   6 effect   your hits, marks, sparks, rings, glow, shake: short, small, see-through, and less of each the more there are
import { isEnemyHue } from './palette.js';

export const RANK = ['danger', 'you', 'pickup', 'monster', 'book', 'effect'];
/** At rest: a = strength, z = size, life = share of its old lifetime. `floor` = what a full room leaves of the strength. */
export const CALM = {
  book:  { a: 1,    z: 1,    life: 1,    floor: 0.72 },
  hit:   { a: 0.6,  z: 0.6,  life: 0.8,  floor: 0.45 },   // a perk look's hit
  glint: { a: 0.3,  z: 0.6,  life: 0.8,  floor: 0.3 },    // its outline, drawn over the dark
  bolt:  { a: 0.8,  z: 1,    life: 1,    floor: 0.5 },
  mark:  { a: 0.4,  z: 0.7,  life: 0.6,  floor: 0.3 },    // a stain on the floor
  spark: { a: 0.65, z: 0.85, life: 0.7,  floor: 0.35 },   // particles, scraps of paper, hit rings
  ring:  { a: 0.55, z: 1,    life: 1,    floor: 0.45 },
  white: { a: 0.55, z: 1,    life: 1,    floor: 0.55 },   // the white of a monster you hit: a tint, never a blank shape
  glow:  { a: 0.45, z: 1,    life: 1,    floor: 0.4 },
};
/** How far from its spot a look's hit, stain and bolt paint at most, at those sizes, in room pixels (test/looks-reach.test.js measures every look). */
export const REACH = { hit: 120, mark: 40, bolt: 30 };
/** Glows in one place add up to a white hole, so they share what two may have. */
export const glowEach = (n) => Math.min(1, 2 / Math.max(n, 1));
export const SHAKE = 8;        // px at full trauma (was 14)
export const BUDGET = { full: 10, spark: 1 / 14, scrap: 1 / 6, book: 1 / 5, foe: 1 / 4, shot: 1 / 4 };   // up to `full` things' worth, effects are at rest strength
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** How much is going on: hits, bolts and rings count one each, small things a part of one. */
export const loadOf = (n) => (n.hits || 0) + (n.rings || 0) + (n.sparks || 0) * BUDGET.spark + (n.scraps || 0) * BUDGET.scrap + (n.books || 0) * BUDGET.book + (n.foes || 0) * BUDGET.foe + (n.shots || 0) * BUDGET.shot;
/** Each one's share of the budget: 1 up to BUDGET.full, then less and less. */
export const shareOf = (load) => Math.min(1, BUDGET.full / Math.max(load, 1e-6));
/** Strength of a kind of effect at a share: never under a*floor. */
export const strength = (kind, share) => CALM[kind].a * (CALM[kind].floor + (1 - CALM[kind].floor) * clamp01(share));
/** Share of its old lifetime it still shows: down to 0.7 of the rest value in a full room. */
export const lasts = (kind, share) => CALM[kind].life * (0.7 + 0.3 * clamp01(share));
/** Age 0..1 -> the age it is drawn at; 1 or more = not drawn. */
export const aged = (kind, k, share) => k / lasts(kind, share);
/** Follows the share smoothly, so nothing blinks when three hits land at once. */
export const follow = (now, to, dt) => now + (to - now) * clamp01(dt * 5);

const PAPER = '#e6dcc4', seen = new Map();
/** Red, pink and orange mean danger. A harmless spark that asks for them is paper. */
export function harmless(color) {
  if (!color || color[0] !== '#') return color;
  let c = seen.get(color);
  if (c === undefined) { const six = color.length === 4 ? '#' + [...color.slice(1)].map((v) => v + v).join('') : color; seen.set(color, (c = isEnemyHue(six) && !OURS(six) ? PAPER : color)); }
  return c;
}
const hex = (rgb) => '#' + rgb.split(',').map((v) => (+v).toString(16).padStart(2, '0')).join('');
/** The same for a ring's 'r,g,b'. */
export const harmlessRing = (rgb) => (harmless(hex(rgb)) === PAPER ? '230,220,196' : rgb);
/** Violet to 280 degrees is ink, ours since v1.15.0 although isEnemyHue starts at 270. */
function OURS(c) { const n = parseInt(c.slice(1), 16), r = n >> 16, b = n & 255; return b > r * 1.2; }

/** Pickups: s = size (world px), halo = radius and strength of the light behind it, beat = pulses a second. A heart you need beats harder. */
export const PICKUP = { heart: { s: 27, halo: 27, glow: 0.5, beat: 1.3 }, need: { s: 31, halo: 34, glow: 0.7, beat: 1.8 }, other: { s: 20, halo: 20, glow: 0.3, beat: 0.8 } };
export const LAST = 3;   // s: it blinks before it goes
export const pickupLook = (type, hp, maxHp) => (type !== 'heart' ? PICKUP.other : hp <= maxHp / 2 ? PICKUP.need : PICKUP.heart);
/** Strength at `life` s left: blinks four times a second in the last three, never fully gone. */
export const blink = (life, t) => (life >= LAST ? 1 : Math.floor(t * 8) % 2 ? 0.25 : 1);
