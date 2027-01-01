// Story mode: handmade library wings (7 rooms each in Act I, 9 in Act II), unlocked in order. Pure module (no DOM) so it is unit-tested.
//
// Structure (Archero-style): one run = one wing = 7 rooms. You pick a perk after every room.
// Room 4 is an elite room, room 7 a Rogue Author. Perks reset each run; Renovations (meta.js) don't.
//
// Difficulty rises on BOTH axes:
//   - room to room inside a wing (more enemies, tougher, faster, more elites, faster pages);
//   - wing to wing at the same room (every multiplier steps up, new enemy mixes, bosses learn patterns).
import { baseBudget, composeWave } from './waves.js';
import { hashString, Rng } from './util.js';
import { editionPlan } from './editions.js';
import { CHAPTERS, CURVE, CURVE_ACT2 } from './chapters.js';
import { bookOf, chapterOf, tierOf, setBuiltWings, EXISTING_WINGS } from './books.js';
import { registerTheme } from './themes.js';
import { baseStats, CRIT_DMG_STEP } from './upgrades.js';
import { TRILOGY_SHARE } from './falloff.js';
import { HORROR } from './book-horror.js';
import { WESTERN } from './book-western.js';
import { CONSERVATORY } from './book-conservatory.js';
import { CLOCKWORK } from './book-clockwork.js';
import { UNWRITTEN_BOOK } from './book-unwritten.js';

export { CURVE, CURVE_ACT2 };

// Rooms per wing, elite and boss room, the difficulty curve, budget multiplier, spawn-unlock shift and theme come from the wing's
// book (src/chapters.js), overridable per wing: always go through roomsIn / eliteRoom / bossRoom / curveRoom / chapterFor(wing).
// ROOMS_PER_WING / ELITE_ROOM / BOSS_ROOM and the ACT2_ values are the first two books' numbers, kept for tests and tools.
export const { rooms: ROOMS_PER_WING, elite: ELITE_ROOM, boss: BOSS_ROOM } = CHAPTERS.nightshift;
export const { rooms: ACT2_ROOMS, elite: ACT2_ELITE_ROOM, boss: ACT2_BOSS_ROOM, budgetMult: ACT2_BUDGET_MULT } = CHAPTERS.sunken;

const chapterCache = new Map();
/** The chapter data of a wing. A wing that isn't built yet takes its book's entry, else the last built wing's. */
export function chapterFor(wing) {
  let c = chapterCache.get(wing);
  if (!c) {
    const def = WINGS[wing - 1], own = CHAPTERS[bookOf(wing)?.id];
    if (def) c = { ...own, ...def.chapter };
    else c = own || (wing > WINGS.length ? chapterFor(WINGS.length) : chapterFor(1));
    chapterCache.set(wing, c);
  }
  return c;
}
export const roomsIn = (wing) => chapterFor(wing).rooms;
export const eliteRoom = (wing) => chapterFor(wing).elite;
export const bossRoom = (wing) => chapterFor(wing).boss;
export const curveRoom = (room, wing = 1) => { const c = chapterFor(wing).curve; return c[Math.min(c.length, Math.max(1, room)) - 1]; };

// Survive rooms: 30 s on the clock while enemies keep coming. Handmade per wing, never room 1, the elite
// room or the boss room; at most one per wing (v1.13.0, plain early rooms for new players). Fines are the plain room's.
export const SURVIVE_SECONDS = 30;
export const SURVIVE_BUDGET_MULT = 1.05;   // total spawn budget vs the plain room: never easier
export const SURVIVE_END = SURVIVE_SECONDS - 10;     // no spawn after this, so the last enemies still have time to be fought
// Budget shares and the time slice of the 30 s each chunk fills (thin start, heavy finish).
export const SURVIVE_CHUNKS = [{ share: 0.2, from: 0.8, to: 6 }, { share: 0.3, from: 6.5, to: 12 }, { share: 0.5, from: 12.5, to: SURVIVE_END }];
const SURVIVE_ROOMS = { 1: [3], 2: [], 3: [5], 4: [6], 5: [6], 6: [], 7: [5], 8: [3], 9: [], 10: [6], 11: [7], 12: [3], 13: [], 14: [6], 15: [] };   // wing 16 (v1.20.0) is absent: every room is "clear"
/** 'clear' (kill everything) or 'survive' (stay alive SURVIVE_SECONDS). Deterministic per wing + room. */
export const roomGoal = (wing, room) => ((SURVIVE_ROOMS[wing] || []).includes(room) ? 'survive' : 'clear');

// Special rooms (2.1): wing -> room, for chapters 2 and 4 of each book (src/special-rooms.js). In place of a normal room, never the
// first, elite or boss room and never next to a Survive room. A wing whose book has no room written yet plays it as a normal room.
export const SPECIAL_ROOMS = { 2: 5, 7: 2, 13: 3, 17: 6, 20: 3, 22: 7, 25: 3, 27: 7, 30: 3, 32: 7, 35: 3, 37: 7, 40: 3, 42: 7 };
export const specialRoom = (wing) => SPECIAL_ROOMS[wing] ?? null;
/** 1 in chapter 2, 2 (harder) in chapter 4. */
export const specialTier = (wing) => (chapterOf(wing) === 4 ? 2 : 1);

// editions (v1.21.0): the Editions this wing's enemies may carry (src/editions.js). Wings without the field have none: wing 1 (tutorial) and none other since 1.22.0.
// roomEase: { room: { budget: share, deathBurst: pages, weights } } eases one room where the bot found a spike; the room must stay harder than the one before and than the same room a wing earlier
// eliteCap: a ceiling on the random-elite chance (default 0.5); wings 14-16 sit under it so late rooms aren't wall-to-wall elites (v1.17.0)
// weights: enemy mix · unlockShift: enemy types arrive earlier · density: extra shelves per half
// shapes: the room layouts this wing uses (see arena.js) · gapMult: < 1 means less breathing room between spawn groups · eliteBonus: extra elite chance
/** The most pages an elite may burst into (house rule: every attack can be dodged). A page hits within 14 px of the player's middle
 *  (page 5 + player 11 - 2): 17 pages would still leave a gap 80 px away; capped at 8 (books 3 to 7 lost most hearts to them). test/burst.test.js. */
export const MAX_BURST = 8;
/** The same easing (or sharpening) on every room of a wing. Balance part 1 uses it for elite death bursts, which the threat tests don't count. */
const everyRoom = (e, more = {}) => Object.fromEntries(Array.from({ length: 9 }, (_, i) => [i + 1, { ...e, ...more[i + 1] }]));
export const WINGS = [
  { act: 1, id: 'frontdesk', shapes: ['scatter', 'reading'], icon: '🛎️', name: 'Front Desk', blurb: 'Where every shift begins. Dust bunnies and overdue notices.',
    intro: "Clock in. Nobody remembers hiring you.", taunt: "Your fines have fines now, dear.", cleared: "Front Desk quiet. The bell rings for no one.",
    weights: { golem: 0.6 }, floorHue: 25, rug: '#4a1622' },
  { act: 1, id: 'children', editions: ['annotated'], roomEase: everyRoom({ deathBurst: 8 }), shapes: ['pillars', 'scatter'], icon: '🧸', name: "Children's Wing", blurb: 'Small readers, big messes. Bunnies everywhere.',
    intro: "Story time is over. The bunnies didn't hear.", taunt: "Story time is over. Pay up.", cleared: "Nap time, finally. Every last bunny.",
    weights: { bunny: 2.4, patron: 5 }, chapter: { spawnMult: 1.3 }, floorHue: 38, rug: '#1f3d5a' },
  { act: 1, id: 'periodicals', editions: ['duedate'], shapes: ['aisles', 'scatter'], icon: '📰', name: 'Periodicals', blurb: 'Paper storms: swarms of overdue notices.',
    intro: "Yesterday's news wants a word. Several thousand words.", taunt: "Breaking news: you're done.", cleared: "Periodicals filed. Even the crossword is solved.",
    weights: { notice: 2.6 }, gapMult: 0.9, floorHue: 18, rug: '#2c3a1d' },
  { act: 1, id: 'reference', editions: ['hardback'], roomEase: everyRoom({ deathBurst: 16 }), shapes: ['reading', 'pillars'], icon: '📖', name: 'Reference Section', blurb: 'Loud patrons shout from behind the encyclopedias.',
    intro: "Loud patrons, louder opinions. Bring a SHHH!", taunt: "Ahem. As I said in footnote 4,182...", cleared: "Reference closed. Citations: needed no longer.",
    weights: { patron: 1.7, bunny: 2.4 }, unlockShift: 1, chapter: { spawnMult: 1.17 }, floorHue: 30, rug: '#3b1f4a' },
  { act: 1, id: 'stacks', editions: ['bound'], shapes: ['aisles', 'maze'], icon: '📚', name: 'The Stacks', blurb: 'Tight aisles. Bookworms burrow between the shelves.',
    intro: "Aisles so long the bookworms brought snacks.", taunt: "I've read every book in here. Twice. Through the spine.", cleared: "The Stacks stand still. Mind the worm holes.",
    weights: { worm: 2.2 }, unlockShift: 1, density: 2, floorHue: 22, rug: '#4a3216' },
  { act: 1, id: 'archive', editions: ['overdue'], shapes: ['maze', 'bridge'], icon: '🗄️', name: 'Archive', blurb: 'Late Fee Golems guard the old ledgers. Rich in fines.',
    intro: "The ledgers remember every unpaid fine. Every one.", taunt: "Your balance is overdue. Settle up.", cleared: "Archive audited. The books are balanced.",
    weights: { golem: 2.4 }, unlockShift: 3, floorHue: 210, rug: '#24324a' },
  { act: 1, id: 'studyhall', editions: ['annotated', 'overdue'], roomEase: everyRoom({ deathBurst: 14 }), shapes: ['pillars', 'aisles'], icon: '✏️', name: 'Study Hall', blurb: "Everyone's here, and nobody is quiet.",
    intro: "Finals week. Nobody is quiet. Nobody.", taunt: "Sleep is for people who are on time.", cleared: "Study Hall silent. Pencils down.",
    unlockShift: 3, gapMult: 0.85, chapter: { spawnMult: 1.1 }, floorHue: 28, rug: '#4a1f1f' },
  { act: 1, id: 'vault', editions: ['hardback', 'duedate'], shapes: ['reading', 'maze'], icon: '💎', name: 'Rare Books Vault', blurb: 'Elite collectors who fight back. Fines galore.',
    intro: "Behind glass, first editions with teeth.", taunt: "Mint condition. Unlike you, shortly.", cleared: "The Vault is sealed. Priceless, and quiet.",
    weights: { golem: 1.1 }, unlockShift: 4, eliteBonus: 0.04, floorHue: 270, rug: '#3a2050' },
  { act: 1, id: 'maproom', editions: ['bound', 'annotated'], shapes: ['pillars'], icon: '🗺️', name: 'Map Room', blurb: 'Wide open floor and nowhere to hide from the crowd.',
    intro: "Wide open floor. Nowhere to hide. Nowhere.", taunt: "You are here. Not for long.", cleared: "Map Room charted. You are, in fact, here.",
    unlockShift: 5, density: -1, gapMult: 0.8, floorHue: 160, rug: '#173d38' },
  { act: 1, id: 'restricted', editions: ['duedate', 'overdue'], boss: 'editor', roomEase: everyRoom({ deathBurst: 5 }, { 3: { budget: 0.97, weights: { patron: 0.5 } }, 5: { weights: { patron: 0.5 } } }), shapes: ['maze', 'bridge', 'aisles'], icon: '🔒', name: 'The Restricted Section', blurb: 'The last door. Everything that was banned is awake.',
    intro: "The last door. Someone is still correcting.", taunt: "Not good enough. Again.", cleared: "The red pen goes down.",
    unlockShift: 5, eliteBonus: 0.07, gapMult: 0.85, chapter: { spawnMult: 1.28 }, floorHue: 0, rug: '#3d0d14' },
  // ---- Act II: The Sunken Stacks (v1.16.0). Wings 11-20 arrive in batches; this is the first.
  // `enemyTypes` is the hook for Act II's own enemies (Ink Eel, Paper Boat: part B, see waves.js optIn): extra weights merged into `weights`.
  { act: 2, id: 'flooded', mechanic: 'noise-tide', editions: ['damp'], roomEase: everyRoom({ deathBurst: 17 }), shapes: ['causeway', 'islands', 'pillars'], icon: '🌊', name: 'The Flooded Stacks', blurb: 'The basement took on water. Stay on the stone.',
    intro: "Mind the water. The shelves were here first.", taunt: "Sink or swim. Mostly sink.", cleared: "The Flooded Stacks drain slowly. Squelch.",
    weights: { patron: 1.2, golem: 0.9 }, enemyTypes: { eel: 0.8, boat: 0.8 }, unlockShift: 5, eliteBonus: 0.07, budgetBoost: 1.25, gapMult: 0.85, chapter: { spawnMult: 1.15 }, floorHue: 196, rug: '#173a44' },
  { act: 2, id: 'cistern', editions: ['damp', 'hardback'], shapes: ['islands', 'causeway', 'reading'], icon: '🕳️', name: 'The Cistern', blurb: 'Deep water, narrow stone, and something under the surface.',
    intro: "The cistern echoes. Something answers.", taunt: "Down here, overdue means drowned.", cleared: "The Cistern is quiet. The water is not.",
    weights: { patron: 1.5, golem: 1.5, worm: 1.2 }, enemyTypes: { eel: 1, boat: 1 }, unlockShift: 6, eliteBonus: 0.14, budgetBoost: 1.22, gapMult: 0.75, chapter: { spawnMult: 1.2 }, floorHue: 190, rug: '#12343c' },
  // ---- v1.17.0: wings 13-15 (wing 16 follows below, v1.20.0). Gentle steps up from the Cistern (see budgetBoost / eliteBonus / gapMult); wing 15 ends on the Harbourmaster.
  { act: 2, id: 'tidepools', mechanic: 'noise-tide', editions: ['damp', 'annotated'], shapes: ['islands', 'causeway', 'pillars'], icon: '🐚', name: 'The Tide Pools', blurb: 'Many small islands and a lot of bridges. The eels like it.',
    intro: "Low tide. Everything that lives here is awake.", taunt: "Shallow, shallow, shallow... deep.", cleared: "The Tide Pools settle. A shell clicks shut.",
    weights: { worm: 1 }, enemyTypes: { eel: 1.3, boat: 0.8 }, unlockShift: 6, eliteBonus: 0.14, budgetBoost: 1.19, gapMult: 0.7, chapter: { spawnMult: 1.4 }, floorHue: 188, rug: '#12343c' },
  { act: 2, id: 'drydock', editions: ['bound', 'duedate'], shapes: ['causeway', 'islands', 'reading'], icon: '⚓', name: 'The Dry Dock', blurb: 'Long causeways, boats everywhere, golems on the quay.',
    intro: "The boats are in. The captain is not.", taunt: "Anchors aweigh. Fines too.", cleared: "The Dry Dock empties. Somewhere, a bell.",
    weights: { golem: 1.2, patron: 1 }, enemyTypes: { boat: 1.4, eel: 0.9 }, unlockShift: 6, eliteBonus: 0.14, eliteCap: 0.42, budgetBoost: 1.16, gapMult: 0.68, chapter: { spawnMult: 1.4 }, floorHue: 192, rug: '#103038' },
  { act: 2, id: 'harbour', editions: ['damp', 'overdue'], boss: 'harbourmaster', mechanic: 'noise-tide-harbour', roomEase: everyRoom({ deathBurst: 17 }), shapes: ['islands', 'causeway', 'reading'], icon: '🏮', name: 'The Lantern Harbour', blurb: 'The last light on the water. The Harbourmaster is on duty.',
    intro: "Lanterns lit. The harbour is open for business.", taunt: "No ship leaves with an overdue book.", cleared: "The Lantern Harbour goes dark. Quiet tide.",
    weights: { patron: 1.3, golem: 0, worm: 0, bunny: 6 }, enemyTypes: { eel: 1.1, boat: 1.2 }, unlockShift: 6, eliteBonus: 0.14, eliteCap: 0.42, budgetBoost: 1.14, gapMult: 0.66, chapter: { spawnMult: 1.8 }, floorHue: 198, rug: '#0e2c36' },
  // ---- v1.20.0: wing 16. No `boss` field: its room 9 is the usual tome boss, with this wing's bossTier.
  { act: 2, id: 'reservoir', editions: ['hardback', 'bound'], shapes: ['causeway', 'pillars', 'islands'], icon: '💧', name: 'The Reservoir', blurb: 'Still water, deep shelves, and boats that never stop circling.',
    intro: "The reservoir is full. So is your reading list.", taunt: "Every overdue book ends up here. Eventually. At the bottom.", cleared: "The Reservoir settles. The water keeps your secrets.",
    weights: { golem: 1.3, patron: 1.3, worm: 1.1 }, enemyTypes: { eel: 1.2, boat: 1.2 }, unlockShift: 6, eliteBonus: 0.14, eliteShare: 0.65, eliteCap: 0.42, budgetBoost: 1.12, gapMult: 0.64, chapter: { spawnMult: 1.7 }, floorHue: 202, rug: '#0c2830' },
  // ---- v1.30.0: wings 17-18 (Act II continues), one new thing each. No `boss` field: room 9 is the usual tome boss. `forced` = the shape of the elite and boss rooms (default: the wing's most open dry shape).
  // The Sunken Stacks' tide (src/noise-tide.js, main chapters) rises with noise and slows you. Its elite and boss rooms keep water (islands), or there would be nothing to flood.
  { act: 2, id: 'floodgates', editions: ['annotated', 'duedate'], tide: true, mechanic: 'noise-tide', forced: 'islands', shapes: ['causeway', 'islands'], icon: '🚪', name: 'The Floodgates', blurb: 'The gates are open and the tide comes in. Watch the shore.',
    intro: "The gates are open. So is your account.", taunt: "The tide returns things. Why can't you?", cleared: "The Floodgates close. The tide forgets you, for now.",
    weights: { patron: 1.3, golem: 1.2, worm: 1, bunny: 3 }, enemyTypes: { eel: 1.2, boat: 1.3 }, unlockShift: 7, eliteBonus: 0.14, eliteCap: 0.42, budgetBoost: 1.12, gapMult: 0.63, chapter: { spawnMult: 1.84 }, roomCrowd: 40, floorHue: 172, rug: '#123f3a' },
  // Wing 18's twist is the hull room (arena.js): a sunken ship's deck with masts for cover and water all round. Elite and boss rooms are on deck too.
  // Its boss is Old Inkmaw (src/boss-inkmaw.js).
  { act: 2, id: 'wreck', mechanic: 'noise-tide', boss: 'inkmaw', editions: ['bound', 'overdue'], forced: 'hull', shapes: ['hull', 'causeway', 'islands'], icon: '⛵', name: 'The Wreck', blurb: 'A sunken ship, wide open to the sea. Boats and eels have moved in.',
    intro: "The ship went down with every book he hid aboard.", taunt: "Let them sink. Nobody looks down here.", cleared: "The sea gives one book back.",
    weights: { golem: 1.3, patron: 1.2, worm: 1.1, bunny: 3 }, enemyTypes: { eel: 1.4, boat: 1.5 }, unlockShift: 7, eliteBonus: 0.14, eliteCap: 0.42, budgetBoost: 1.34, gapMult: 0.62, chapter: { spawnMult: 2.1 }, roomCrowd: 40, floorHue: 340, rug: '#3a1424' },
];

/** New books live in their own files: each is { id (books.js), chapter (chapters.js fields), wings: [...], theme?: {act, name, short, blurb, colours} }.
 *  Import it above and add it here, in wing-number order (the first one's wings are 19 onwards). */
const NEW_BOOKS = [HORROR, WESTERN, CONSERVATORY, CLOCKWORK, UNWRITTEN_BOOK];
export function addBook(b) {
  CHAPTERS[b.id] = b.chapter;
  WINGS.push(...b.wings);
  if (b.theme) registerTheme(b.chapter.theme, b.theme.colours, b.theme);
  setBuiltWings(WINGS.length);
  chapterCache.clear();
}
NEW_BOOKS.forEach(addBook);

/** Which act a wing belongs to (1 or 2; later acts add more). */
export const actOf = (wing) => (WINGS[wing - 1] || WINGS[0]).act || 1;
export const WINGS_PER_ACT = 10;

export const roomKind = (wing, room) => (room === bossRoom(wing) ? 'boss' : room === eliteRoom(wing) ? 'elite' : 'normal');

/**
 * Every number that makes a room hard. Endless mode uses the same base curve for `room`, so wing 1
 * plays like the first ten endless waves; each later wing multiplies on top.
 */
// v1.14.0: enemy HP per wing used to compound 1 + 0.22w with the budget (wing 8 needed ~6x the damage per second of wing 1).
// The first two steps stay as they were; later wings climb more gently so the late game is reachable. Never decreases.
// v1.28.1: late step 0.05 -> 0.08 (wing 7 +7% HP, wing 10 +12%, wing 16 +22%) after 1.27.x perks made the late wings too easy. Wings 1-2 unchanged. (0.10 was tried: W7 clear 43.6% vs 45.4%, within noise, so not worth the untested wing 16 +33%.)
export const HP_EARLY_STEP = 0.22, HP_LATE_STEP = 0.08;
export const BUDGET_EARLY_STEP = 0.08, BUDGET_LATE_STEP = 0.05;
// Difficulty tiers (books.js tierOf): wings 1-18 are tiers 0-17 with the numbers above. Beyond tier 17, speed, page speed, spawn gaps,
// elites, boss patterns and budget stay at wing 18's level, and only health climbs, evenly, to END_HP at the last chapter (tier 42, wing 43).
export const TOP_TIER = EXISTING_WINGS - 1, END_TIER = 42, END_HP = 3;
const capTier = (t) => Math.min(t, TOP_TIER);
export const wingBudget = (t) => 1 + BUDGET_EARLY_STEP * Math.min(capTier(t), 2) + BUDGET_LATE_STEP * Math.max(0, capTier(t) - 2);
export function wingHp(t) {
  const hp = 1 + HP_EARLY_STEP * Math.min(capTier(t), 2) + HP_LATE_STEP * Math.max(0, capTier(t) - 2);
  return t <= TOP_TIER ? hp : hp + (END_HP - hp) * Math.min(1, (t - TOP_TIER) / (END_TIER - TOP_TIER));
}
/** The tier that everything except health is scaled by: the wing's tier, at most wing 18's. */
export const paceTier = (wing) => capTier(tierOf(wing) ?? Math.max(0, wing - 1));
export const BOSS_BUDGET_STEP = 0.08;
// v1.15.2: story enemies (and bosses) have 5% less HP in every wing. A flat factor, so the curve still only goes up. Endless doesn't use difficulty().
export const STORY_HP_MULT = 0.95;

/** Spawn-gap multiplier: a wing keeps the tightest pacing of any wing before it (<1 = more pressure). */
const rawGap = (w) => Math.max(0.65, Math.min(...WINGS.slice(0, w + 1).map((x) => x.gapMult || 1)) * (1 - 0.015 * w));
/** v1.19.0: from wing 4 on, only GAP_EASE of the squeeze beyond wing 3's pacing is kept (late wings: 0.65 becomes ~0.78), so non-combo
 *  builds keep up. Monotone and equal to wing 3 at its own edge, so wing order stays harder; wings 1-3 untouched. Story only (endless uses composeWave directly). */
export const GAP_EASE = 0.55;
export const easeGap = (g, g3, w) => (w >= 3 ? g3 - (g3 - g) * GAP_EASE : g);
export function difficulty(wing, room) {
  const tier = tierOf(wing) ?? Math.max(0, wing - 1), w = capTier(tier), r = curveRoom(room, wing);   // r: position on the old 10-room curve
  const def = WINGS[wing - 1] || WINGS[WINGS.length - 1];
  // Past the top tier the budget and elite dials are wing 18's, not the new wing's own.
  const past = tier > TOP_TIER, dials = past ? WINGS[TOP_TIER] : def, dialWing = past ? TOP_TIER + 1 : wing;
  const kind = roomKind(wing, room);
  const goal = roomGoal(wing, room);
  const base = baseBudget(r);
  const budgetMult = wingBudget(w) * (dials.budgetBoost || 1) * chapterFor(dialWing).budgetMult * (chapterFor(wing).spawnMult || 1);   // per-wing tuning dial (budgetBoost, Act II): never below 1, so wings only get harder
  const budget = base * budgetMult * (def.roomEase?.[room]?.budget || 1) * (kind === 'boss' ? 0.35 : kind === 'elite' ? 0.75 : 1) * (goal === 'survive' ? SURVIVE_BUDGET_MULT : 1);
  return {
    wing, room, kind, goal, pos: r,
    budget,
    hpMult: (1 + 0.08 * (r - 1)) * wingHp(tier) * STORY_HP_MULT,
    speedMult: (1 + Math.min(0.35, r * 0.015)) * (1 + 0.02 * w),
    eliteChance: kind === 'elite' ? 1 : Math.min(dials.eliteCap || 0.5, 0.025 * w + 0.008 * (r - 1) + Math.max(...WINGS.slice(0, w + 1).map((x) => x.eliteBonus || 0))),
    hazardSpeed: 1 + 0.03 * w + 0.01 * (r - 1),
    // Spawn pressure never relaxes: a wing keeps the tightest pacing of any wing before it.
    gapMult: easeGap(rawGap(w), rawGap(2), w),
    eliteShootEvery: Math.max(1.5, 3.2 - 0.15 * w),
    deathBurst: Math.min(MAX_BURST, def.roomEase?.[room]?.deathBurst ?? (w >= 3 ? 2 + w : 0)),          // from wing 4, elites burst into pages when they go down
    bossTier: Math.floor(w / 3),             // 0..3: bosses learn a new pattern every 3 wings
    bossHp: kind === 'boss' ? Math.round(330 * wingHp(tier) * STORY_HP_MULT * (1 + BOSS_BUDGET_STEP * w) * Math.max(1, chapterFor(wing).spawnMult || 1)) : 0,
    shelvesPerHalf: Math.max(1, Math.min(7, 2 + Math.floor((r + 1) / 2) + (def.density || 0))),
  };
}

/**
 * One number for "how hard is this room", used by the tests to prove the curve only goes up.
 * Elites count as ~2.2 enemies (more HP, and they shoot); bosses add their HP.
 */
export function threat(d) {
  return (d.budget * d.hpMult * (1 + 1.2 * d.eliteChance * (d.eliteHpMult || 1)) + d.bossHp / 4) * d.speedMult * d.hazardSpeed;
}

const mix = (def, room) => ({ ...def.weights, ...def.enemyTypes, ...def.roomEase?.[room]?.weights });

/** A wing's `eliteShare` thins the random elites of its ordinary rooms (their pages and bursts were most of the hearts lost); the elite room stays all elite. */
const eliteOf = (def, d) => (d.eliteChance >= 1 ? 1 : d.eliteChance * (def.eliteShare ?? 1));

export const SCARE_ROOM = 3;

/** Spawn gaps of the ordinary story rooms, next to what difficulty() says (2.2.1: rooms felt slow). Survive and special rooms have their own timeline, endless never sees it. */
export const STORY_PACE = 0.7;
/** Does the room run on its spawn list alone? Then it goes at STORY_PACE and catches up when nearly empty (src/spawn-pace.js). */
export const ownPace = (wing, room) => roomGoal(wing, room) !== 'survive' && room !== specialRoom(wing);

/** The spawn list for a story room. Layout seeds are fixed per wing+room; spawns vary with the run seed. `d` = difficulty with a door applied. */
export function composeRoom(wing, room, rng, d = difficulty(wing, room), edRng = new Rng(hashString(`editions:${wing}:${room}`))) {
  const def = WINGS[wing - 1];
  const opts = { boss: d.kind === 'boss', weights: mix(def, room), unlockShift: def.unlockShift ?? chapterFor(wing).unlockShift, gapMult: d.gapMult * (ownPace(wing, room) ? STORY_PACE : 1), eliteChance: eliteOf(def, d) };
  const plan = editionPlan(def, room, roomsIn(wing), edRng);   // v1.21.0 Editions: own seeded stream, so the main rng is untouched
  if (plan) opts.edition = plan;
  const pos = curveRoom(room, wing);
  if (d.goal !== 'survive') {
    const wave = composeWave(pos, rng, { ...opts, budget: d.budget });
    if (def.early) {   // the wing's own monsters come sooner (`early` scales their spawn times)
      for (const s of wave.spawns) if (def.enemyTypes?.[s.type]) s.t = +(s.t * def.early).toFixed(3);
      wave.spawns.sort((a, b) => a.t - b.t);
    }
    return wave;
  }
  // Survive: a rising siege. The total budget is split into three chunks weighted toward the end (20% / 30% / 50%),
  // and each chunk's spawn times are fitted into its own slice of the timer, so the same enemies arrive in a
  // thin trickle first and a crush last. Every spawn lands before SURVIVE_END, never at the buzzer.
  const spawns = [];
  SURVIVE_CHUNKS.forEach(({ share, from, to }) => {
    const part = composeWave(pos, rng, { ...opts, budget: d.budget * share }).spawns;
    if (!part.length) return;
    const t0 = part[0].t, span = part[part.length - 1].t - t0;
    // Stretch or squeeze the chunk to fill its slice (a lone group sits in the middle of it).
    const k = span < 1 ? 1 : (to - from) / span, start = span < 1 ? (from + to - span) / 2 : from;
    for (const s of part) spawns.push({ ...s, t: +Math.min(SURVIVE_END, start + (s.t - t0) * k).toFixed(3) });
  });
  spawns.sort((a, b) => a.t - b.t);
  // One early scare: a single elite halfway through the third room of the first chapter (a Survive room).
  if (wing === 1 && room === SCARE_ROOM) spawns[spawns.length >> 1].elite = true;
  return { wave: pos, boss: false, spawns };
}

/** Extra monsters (a special room that fails, or wakes something): one group of about `cost`, themed like the room. The caller passes its own rng, so nothing else shifts. */
export function composeExtra(wing, room, rng, d, cost) {
  const def = WINGS[wing - 1];
  return composeWave(curveRoom(room, wing), rng, { boss: false, budget: cost, weights: mix(def, room), unlockShift: def.unlockShift ?? chapterFor(wing).unlockShift, eliteChance: eliteOf(def, d) }).spawns;
}

/** Seed for a room's shelf layout: the same every time you play it, like a handmade level. */
export const layoutSeed = (wing, room) => 7919 * wing + 104729 * room;

const forcedRoom = (wing, room) => room === eliteRoom(wing) || room === bossRoom(wing);

/** An open, dry shape for a special room. */
export const openShape = (wing) => ['pillars', 'reading'].find((x) => (WINGS[wing - 1] || WINGS[0]).shapes.includes(x)) || 'scatter';

/**
 * Which layout shape a story room uses. Fixed per wing + room. Elite and boss rooms take the wing's
 * most open shape (pillars, else reading, else scatter); other rooms never repeat the previous room's shape.
 */
export function roomShape(wing, room) {
  const list = (WINGS[wing - 1] || WINGS[0]).shapes;
  if (room === bossRoom(wing) && (WINGS[wing - 1] || {}).boss === 'harbourmaster') return 'harbour';   // v1.17.0: the Harbourmaster's channels
  if (forcedRoom(wing, room)) return (WINGS[wing - 1] || {}).forced || ['pillars', 'reading'].find((x) => list.includes(x)) || 'scatter';   // Act II elite / boss rooms: the most open shape too (never water-heavy)
  const start = hashString(`shape:${layoutSeed(wing, room)}`) % list.length;
  const prev = room > 1 ? roomShape(wing, room - 1) : null;
  const next = forcedRoom(wing, room + 1) ? roomShape(wing, room + 1) : null;
  const order = list.map((_, i) => list[(start + i) % list.length]);
  return order.find((x) => x !== prev && x !== next) || order.find((x) => x !== prev) || order[0];
}

/** What the noise bonus paid until 2.2.2, now part of the room pay: [last wing of the book, x]. Measured: 30 bot runs a chapter. */
const PAY_BOOKS = [[10, 1.2], [18, 1.04], [23, 1.12], [33, 1], [43, 1.08]];
const PLAIN = { normal: (w) => 1.6 * (3 + w), elite: (w) => 1.25 * (10 + w * 3), boss: (w) => 0.9 * (25 + w * 8) };
/** Fines (🪙) for clearing a room; a later chapter never pays less than an earlier one. First clears of a wing pay a one-time bonus on top. */
export function roomReward(wing, room) {
  const plain = PLAIN[roomKind(wing, room)] || PLAIN.normal;
  let pay = 0;
  for (const [last, x] of PAY_BOOKS) { pay = Math.max(pay, plain(Math.min(wing, last)) * x); if (wing <= last) break; }
  return Math.round(pay);
}
export const firstClearBonus = (wing) => 30 + 10 * wing;

// Perk families are unequal, so story monsters take more from a weak family's OWN damage.
// STORY ONLY (endless scores stay comparable). One row per boss: extra damage per perk level held. bounce: books that bounced or
// homed, and shelf bursts; status: ink, zap, pop; pet: orbiting books and the cat; multi: every book. SHHH!, duels and the rest never
// get it. FAMILY_CAP is the most one source can be multiplied. No perk level may ever lower a build's damage, so the extra only fades
// where more books (Trilogy) or crits (Footnotes) replace it, and only as fast as they do (bookGain). Measured with scripts/build-families.mjs.
export const FAMILY_PERKS = {
  multi: ['trilogy', 'plottwist', 'footnotes'], bounce: ['bookmark', 'dewey', 'spinebreaker'],
  status: ['leakypen', 'static', 'popup'], pet: ['audiobook', 'librarycat', 'lastchapter'],
};
export const FAMILY_CAP = 6;
export const BOSS_FAMILY = {
  author:        { bounce: 0.35, status: 0.3 },   // every rogue author
  editor:        { bounce: 0.45, status: 0.4 },
  harbourmaster: { bounce: 0.65, status: 0.4 },
  inkmaw:        { bounce: 0.6, status: 0.4 },
  mort:          {},                              // The Quiet One already evens the families out
  pen:           { bounce: 0.55, status: 0.2 },
  perennial:     { bounce: 0.75, status: 0.4, pet: 0.15, multi: 0.15 },   // the one boss Multi-shot is slowest against
  grandfather:   { bounce: 0.65, status: 0.4 },
  ghostwriter:   { bounce: 0.65, status: 0.4, pet: 0.1 },
};
// The same for the ordinary monsters of a story room, where the weak families mostly die (extra damage per perk level held).
const BASE = baseStats();
export const ROOM_FAMILY = { bounce: 1.8, status: 0.4, pet: 0.45 };
const SOURCE_FAMILY = { burst: 'bounce', ink: 'status', zap: 'status', pop: 'status', orbit: 'pet', cat: 'pet' };
/** `trick`: a thrown book that bounced, or one that homes. */
export function bossFamilyMult(boss, owned, src, trick = false) {
  return familyMult(BOSS_FAMILY[String(boss).split('-')[0]] || {}, owned, src, trick);
}
/** How much more a book build surely deals thanks to Trilogy and Footnotes: half of the extra books land, and the average crit. */
export function bookGain(owned, src) {
  if (src !== 'throw' && src !== 'crit' && src !== 'burst') return 1;   // ink, zaps, pops, orbit and the cat gain nothing sure
  const books = 1 + (owned.trilogy || 0) * TRILOGY_SHARE / 2;
  if (src === 'burst') return books;
  const n = owned.footnotes || 0, avg = (chance, mult) => 1 + chance * (mult - 1);
  return books * avg(BASE.critChance + 0.15 * n, BASE.critMult + CRIT_DMG_STEP * n) / avg(BASE.critChance, BASE.critMult);
}
/** The multiplier for one hit, from a row of BOSS_FAMILY or ROOM_FAMILY. */
export function familyMult(row, owned, src, trick = false) {
  const levels = (f) => FAMILY_PERKS[f].reduce((a, id) => a + (owned[id] || 0), 0);
  const book = src === 'throw' || src === 'crit', fam = book ? (trick ? 'bounce' : null) : SOURCE_FAMILY[src];
  const full = Math.min(FAMILY_CAP, 1 + (fam ? (row[fam] || 0) * levels(fam) : 0));   // what the family gets on its own
  return Math.min(FAMILY_CAP, Math.max(1, full / bookGain(owned, src)) + (book ? (row.multi || 0) * levels('multi') : 0));
}
