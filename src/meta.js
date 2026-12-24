// Late fees: permanent progression between runs. Pure module (no DOM) so it is unit-tested.
//
// Every run earns fines (🪙): coins from Late Fee Golems, cleared rooms and waves, bosses, and a
// one-time bonus for each wing's first clear. Fines are banked when a run ends, win or lose, and buy
// Renovations: permanent upgrades that apply to every run, story and endless.
//
// Saved under its own key (PROGRESS_KEY) so no existing save is touched.
import { roomsIn, WINGS, firstClearBonus } from './story.js';
import { normalizeBooks, afterClear, openWings } from './book-progress.js';
import { normalizeLibrary, snackOf } from './library.js';
import { normalizeWardrobe } from './wardrobe.js';
import { KITS, kitById, cleanBag, slotsFor, STRAP_COSTS, MAX_STRAPS } from './kits.js';

export const PROGRESS_KEY = 'overdue.progress.v1';

const geo = (base, growth) => (lvl) => Math.round(base * Math.pow(growth, lvl));
const list = (...costs) => (lvl) => costs[lvl];

// `apply(stats, lvl)` changes in-run stats; `run` keys are read by the run setup instead.
export const RENOVATIONS = [
  { id: 'spines', icon: '📕', name: 'Reinforced Spines', gain: '+10% book damage', at: (n) => `+${10 * n}% book damage`, max: 10, cost: geo(25, 1.32),
    apply: (s, n) => { s.damage += 0.1 * n; } },
  { id: 'armchair', icon: '🛋️', name: 'Comfy Armchair', gain: '+1 max heart', at: (n) => `+${n} max heart${n > 1 ? 's' : ''}`, max: 3, cost: list(80, 220, 480),
    apply: (s, n) => { s.maxHp += n; } },
  { id: 'chute', icon: '📮', name: 'Book Return Chute', gain: '+8% throw speed', at: (n) => `+${Math.round((Math.pow(1.08, n) - 1) * 100)}% throw speed`, max: 5, cost: geo(35, 1.45),
    apply: (s, n) => { s.fireRate *= Math.pow(1.08, n); } },
  { id: 'shoes', icon: '👟', name: 'Quiet Shoes', gain: '+5% move speed', at: (n) => `+${5 * n}% move speed`, max: 5, cost: geo(30, 1.4),
    apply: (s, n) => { s.speed *= 1 + 0.05 * n; } },
  { id: 'catalogue', icon: '🗃️', name: 'Bigger Card Catalogue', gain: '4 perk choices instead of 3', at: () => '4 perk choices instead of 3', max: 1, cost: list(300) },
  { id: 'headstart', icon: '🎒', name: 'Head Start', gain: 'Choose your first perk before room 1', at: (n) => `Choose your first ${n > 1 ? `${n} perks` : 'perk'} before room 1`, max: 2, cost: list(120, 360) },
  { id: 'librarycard', icon: '🪪', name: 'Library Card', gain: '+1 Banish every shift', at: (n) => `+${n} Banish every shift`, max: 2, cost: list(60, 180) },
  { id: 'renewals', icon: '🔄', name: 'Renewal Desk', gain: '+1 Reroll every shift', at: (n) => `+${n} Reroll every shift`, max: 2, cost: list(90, 260) },
  { id: 'collector', icon: '🪙', name: 'Fine Collector', gain: '+20% fines earned', at: (n) => `+${20 * n}% fines earned`, max: 5, cost: geo(50, 1.5) },
  { id: 'secondwind', icon: '💫', name: 'Second Wind', gain: 'Once per shift, get back up with 2 hearts', at: () => 'Once per shift, get back up with 2 hearts', max: 1, cost: list(450) },
];
/** Card text: what you get now and what the next level adds, in plain player words (no new saved data). */
export function renoText(r, lvl) {
  if (lvl >= r.max) return `Maxed: ${r.at(r.max)}`;
  return `Now: ${lvl ? r.at(lvl) : 'none'} → Next: ${r.at(lvl + 1)}`;
}
export const renoById = (id) => RENOVATIONS.find((r) => r.id === id);

const int = (v, lo, hi) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo; };

/** A clean progress object from whatever was saved (missing, old or tampered data is repaired). */
export function normalizeProgress(raw) {
  const p = raw && typeof raw === 'object' ? raw : {};
  const reno = {};
  for (const r of RENOVATIONS) { const n = int(p.reno?.[r.id], 0, r.max); if (n) reno[r.id] = n; }
  const best = {}, cleared = [];
  for (let w = 1; w <= WINGS.length; w++) {
    const b = int(p.best?.[w], 0, roomsIn(w)); if (b) best[w] = b;
    if (Array.isArray(p.cleared) && p.cleared.includes(w)) cleared.push(w);
  }
  const unlocked = Math.max(1, int(p.unlocked, 1, WINGS.length), Math.min(WINGS.length, (cleared.length ? Math.max(...cleared) : 0) + 1));
  // v1.18.0 Book Bag (additive): owned kits, straps (extra slots) and the packed bag. Old saves simply have none.
  const kits = {};
  for (const k of KITS) if (p.kits && typeof p.kits === 'object' && p.kits[k.id] === true) kits[k.id] = true;
  const straps = int(p.straps, 0, MAX_STRAPS);
  const bag = cleanBag(p.bag, kits, straps);
  // Books (additive, v1.33.0): what the old rules had open is kept for good, and unlocking is by books (src/book-progress.js).
  // It is taken from `raw`, so anything that rewrites progress must spread the whole object.
  const wardrobe = normalizeWardrobe(p.wardrobe);   // outfits and book covers (additive, 2.2): only there once something is owned
  // The library (2.2, additive and optional): there only once something has been restored.
  const library = normalizeLibrary(p);
  return { v: 1, fines: int(p.fines, 0, 1e9), lifetime: int(p.lifetime, 0, 1e9), unlocked, best, cleared, reno, kits, straps, bag, books: normalizeBooks(raw), ...(library ? { library } : {}), ...(wardrobe && { wardrobe }) };
}

export const level = (progress, id) => progress.reno[id] || 0;
export const nextCost = (progress, id) => { const r = renoById(id), n = level(progress, id); return n >= r.max ? null : r.cost(n); };
export const canBuy = (progress, id) => { const c = nextCost(progress, id); return c !== null && progress.fines >= c; };

/** Buy one level. Returns a new progress object (or the same one if it can't be bought). */
export function buy(progress, id) {
  if (!canBuy(progress, id)) return progress;
  const cost = nextCost(progress, id);
  return { ...progress, fines: progress.fines - cost, reno: { ...progress.reno, [id]: level(progress, id) + 1 } };
}

// ---- Book Bag (v1.18.0) ----
/** The bag stays hidden until the first clear of wing 1. */
export const bagUnlocked = (progress) => progress.cleared.includes(1);
export const slots = (progress) => slotsFor(progress.straps);
export const strapCost = (progress) => (progress.straps >= MAX_STRAPS ? null : STRAP_COSTS[progress.straps]);

/** Buy a kit: spends the fines and unlocks it in one write. Same object back if it can't be bought. */
export function buyKit(progress, id) {
  const k = kitById(id);
  if (!k || progress.kits[id] || progress.fines < k.cost) return progress;
  return { ...progress, fines: progress.fines - k.cost, kits: { ...progress.kits, [id]: true } };
}
/** Buy the next strap (one more slot). */
export function buyStrap(progress) {
  const c = strapCost(progress);
  if (c === null || progress.fines < c) return progress;
  return { ...progress, fines: progress.fines - c, straps: progress.straps + 1 };
}
/** Pack or unpack a kit. A kit goes into the first empty slot (gaps count) and stays there; unpacking leaves a gap.
 *  Packing into a full bag does nothing (unpack one first). */
export function toggleBag(progress, id) {
  if (!progress.kits[id]) return progress;
  const bag = progress.bag.slice(), at = bag.indexOf(id);
  if (at >= 0) bag[at] = null;
  else {
    const n = slots(progress); let i = 0;
    while (i < n && bag[i]) i++;
    if (i >= n) return progress;
    bag[i] = id;
  }
  return { ...progress, bag: cleanBag(bag, progress.kits, progress.straps) };
}

/** Apply every owned Renovation to a fresh baseStats() object. */
export function applyRenovations(stats, progress) {
  for (const r of RENOVATIONS) if (r.apply && level(progress, r.id)) r.apply(stats, level(progress, r.id));
  return stats;
}

/** Run-setup bonuses that aren't stats. The Café's snack is for story runs only: endless stays as it was. */
export function runBonuses(progress, mode) {
  const snack = mode === 'story' ? snackOf(progress)?.id : null;
  return {
    cards: 3 + level(progress, 'catalogue'),
    startPerks: level(progress, 'headstart'),
    banishes: 1 + level(progress, 'librarycard') + (snack === 'biscuit' ? 1 : 0),
    renews: level(progress, 'renewals') + (snack === 'tea' ? 1 : 0),
    revives: level(progress, 'secondwind'),
    fineMult: (1 + 0.2 * level(progress, 'collector')) * (snack === 'toast' ? 1.1 : 1),
  };
}

/** Settings → Reset progress: a clean save, except that a 2.0 notice already closed stays closed. */
export const resetProgress = (progress) => {
  const clean = normalizeProgress(null);
  return progress?.books?.notice ? { ...clean, books: { ...clean.books, notice: true } } : clean;
};

/** Open everything (debug and QA): the old `unlocked` and the books' snapshot, which is what decides. */
export const unlockEverything = (progress) => ({ ...progress, unlocked: WINGS.length, books: { ...normalizeBooks(progress), opened: WINGS.length } });

/**
 * Bank a finished run. `run` = { fines (before the collector bonus), mode, wing?, room?, cleared? }.
 * A wing's first clear adds its one-time bonus. Returns { progress, banked, firstClear, unlockedWing (newly opened, or null) }.
 */
export function recordRun(progress, run) {
  let p = { ...progress, best: { ...progress.best }, cleared: [...progress.cleared] };
  let banked = Math.max(0, Math.round((run.fines || 0) * (run.fineMult ?? runBonuses(progress, run.mode).fineMult)));
  let firstClear = false, unlockedWing = null;
  if (run.mode === 'story' && run.wing >= 1 && run.wing <= WINGS.length) {
    p.best[run.wing] = Math.max(p.best[run.wing] || 0, Math.min(roomsIn(run.wing), run.room || 0));
    if (run.cleared && !p.cleared.includes(run.wing)) {
      firstClear = true;
      banked += firstClearBonus(run.wing);
      const before = openWings(p);
      p = afterClear(p, run.wing);   // takes the books' snapshot first, so a clear never widens it
      unlockedWing = openWings(p).find((w) => w !== run.wing && !before.includes(w)) ?? null;
      // The old field is still kept up to date (nothing decides by it any more), so the save reads right on an older build.
      if (run.wing < WINGS.length && p.unlocked <= run.wing) p.unlocked = run.wing + 1;
    }
  }
  p.fines += banked; p.lifetime += banked;
  return { progress: p, banked, firstClear, unlockedWing };
}

/**
 * Bank a run in steps (each cleared room or wave, the page hidden or closed, then the end), so closing the game keeps what was earned.
 * `run` is the whole run so far, as for recordRun; `paid` is what earlier steps added. Only the difference is added, so the total
 * is exactly one recordRun's (never rounded per room). `banked` stays the whole run's figure; `paid` goes to the next step.
 */
export function bankStep(progress, run, paid = 0) {
  const res = recordRun(progress, run), add = Math.max(0, res.banked - paid), back = res.banked - add;
  res.progress.fines -= back; res.progress.lifetime -= back;
  return { ...res, paid: paid + add };
}
