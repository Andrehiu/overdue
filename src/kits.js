// The Book Bag (v1.18.0): permanent kits bought with fines, packed before a run. Pure module (no DOM), unit-tested.
//
// Each kit has a gain and a cost (a trade-off). `apply(stats)` changes in-run stats like a Renovation does;
// the rest are flags read by main.js through bagFlags(). `story: true` kits need doors or elite rooms, so they do
// nothing at all in endless (gain and cost both), which keeps endless waves and Hall of Fame scores comparable.

/** Bookend Brace (v1.27.0): you start with Spine Breaker, so it is offered at normal weight; every other perk shows 20% less often. */
export const SHELF_PERKS = ['spinebreaker'];
export const BRACE_SHELF = 1, BRACE_OTHER = 0.8, BRACE_BURST = 1.25;
export const STAMP_EVERY = 3, STAMP_ENEMIES = 1.1;

// id · icon · name · gain (plain words, shown on the card) · price (the trade-off, second line) · cost in fines
export const KITS = [
  { id: 'lantern', icon: '🔦', name: 'Night Owl Lantern', gain: 'Bigger lantern: see enemies coming', price: '−1 max heart', cost: 60,
    apply: (s) => { s.lanternScale *= 1.6; s.maxHp = Math.max(1, s.maxHp - 1); } },
  { id: 'brace', icon: '🧱', name: 'Bookend Brace', gain: 'Start with Spine Breaker 1/3; shelf bursts hit 25% harder', price: 'Other perks show up less often', cost: 90,
    apply: (s) => { s.burstMult *= BRACE_BURST; } },
  { id: 'cart', icon: '🏃', name: 'Returns Cart', gain: 'Dash twice in a row', price: 'SHHH! takes 30% longer to ready (story: 30% more noise)', cost: 150,
    apply: (s) => { s.dashCharges += 1; s.shhhCd *= 1.3; } },
  { id: 'badge', icon: '🤐', name: 'Shush Badge', gain: 'SHHH! reaches 40% further and stuns 30% longer', price: '−15% throw speed', cost: 120,
    apply: (s) => { s.shhhRadius *= 1.4; s.shhhStun *= 1.3; s.fireRate *= 0.85; } },
  { id: 'tote', icon: '🎲', name: 'Gambler’s Tote', gain: 'Cursed Mystery prizes are half as common', price: 'Break Rooms show up less often', cost: 200, story: true },
  { id: 'coat', icon: '🩹', name: 'Patched Coat', gain: 'Heal-or-heart choice after Rare Books rooms too', price: '−10% move speed', cost: 250, story: true,
    apply: (s) => { s.speed *= 0.9; } },
  { id: 'stamp', icon: '📏', name: 'Due-Date Stamp', gain: 'Every 3rd room: +1 perk choice', price: 'Rooms carry 10% more enemies', cost: 500, story: true },
];
export const kitById = (id) => KITS.find((k) => k.id === id);

/** Slot straps: the 1st strap gives a 2nd slot, the 2nd a 3rd. Cost of the next strap (null when both are owned). */
export const STRAP_COSTS = [400, 900];
export const MAX_STRAPS = STRAP_COSTS.length;
export const slotsFor = (straps) => 1 + Math.max(0, Math.min(MAX_STRAPS, straps | 0));

/** A clean bag: one entry per slot, a kit id or null for an empty slot (so a kit keeps its slot position). Known, owned,
 *  unique ids only; trailing empties are trimmed, so a bag with no gaps is the plain id list v1.18.0 saved. Old builds drop
 *  the nulls on load (they only lose the gap), so the saved shape stays `bag: [id…]`. */
export function cleanBag(raw, owned = {}, straps = 0) {
  const out = [];
  for (const id of (Array.isArray(raw) ? raw : []).slice(0, slotsFor(straps))) out.push(typeof id === 'string' && kitById(id) && owned[id] && !out.includes(id) ? id : null);
  while (out.length && out[out.length - 1] === null) out.pop();
  return out;
}

/** The kits that actually work in this mode (story-only kits are inert in endless). */
export const activeKits = (bag, mode) => (bag || []).map(kitById).filter((k) => k && (mode === 'story' || !k.story));

/** Apply the packed kits' stat changes to a stats object (after Renovations). */
export function applyKits(stats, bag, mode) {
  for (const k of activeKits(bag, mode)) if (k.apply) k.apply(stats);
  return stats;
}

/** Flags main.js reads for the kits that aren't plain stats. */
export function bagFlags(bag, mode) {
  const has = (id) => activeKits(bag, mode).some((k) => k.id === id);
  return { brace: has('brace'), tote: has('tote'), coat: has('coat'), stamp: has('stamp') };
}

/** Card weight multiplier for rollUpgrades (Bookend Brace). Never changes what a card does, only how often it shows. */
export function braceWeight(u) { return SHELF_PERKS.includes(u.id) ? BRACE_SHELF : BRACE_OTHER; }

/** Due-Date Stamp: rooms 3, 6, 9… offer one extra perk card. */
export const stampCards = (room) => (room > 0 && room % STAMP_EVERY === 0 ? 1 : 0);

/** Due-Date Stamp: 10% more enemies on top of a room's difficulty (never touches the base curve; bosses keep their own budget). */
export function applyStamp(diff) {
  if (!diff || diff.kind === 'boss') return diff;
  return { ...diff, budget: diff.budget * STAMP_ENEMIES };
}

/** Patched Coat: does clearing a room entered through this door offer the heal-or-heart choice? (The elite room always does; the coat adds Rare Books rooms.) */
export const coatHeals = (doorId) => doorId === 'rare';

/**
 * Heal-or-heart (v1.27.0): after this cleared room, does the player choose "Full heal" or "+1 max heart"? It replaces the automatic Reading break and
 * Patched Coat hearts. Story: after the elite room, and after Rare Books rooms with the Coat (the boss room ends the wing, so nothing is offered
 * there). Endless: after every boss wave (every 5th).
 */
export function healPickDue({ story, wave, isElite, wingEnd, coat, door }) {
  if (story) return !wingEnd && (!!isElite || (!!coat && coatHeals(door)));
  return wave > 0 && wave % 5 === 0;
}

/** The kit field of a Hall of Fame entry: the active kit ids as one string (additive; old entries have none). */
export const kitField = (bag, mode) => activeKits(bag, mode).map((k) => k.id).join(',');
/** Read a stored kit field back: only known ids, at most 3. */
export const cleanKitField = (v) => (typeof v === 'string' ? v.split(',').filter((id) => kitById(id)).slice(0, 3).join(',') : '');
