// Perks offered between waves. Pure data + a seeded roller (no DOM), so it is unit-tested.
//
// Kinds:
//   perk    — normal, stackable up to `max`
//   cursed  — a trade-off: a big upside with a real cost (max 1, rarer)
//   combo   — a "Collected Works" card that unlocks once you own BOTH perks in `requires`
//   master  — a "Masterwork": one per perk, granted the moment that perk reaches 3/3. Outsized power. Never offered as a card.
// Unlocked combos always take the first card slot until taken.

import { POP_RADIUS, POP_MULT } from './status.js';
import { TRILOGY_SHARE } from './falloff.js';

// v1.23.0 balance dials (see docs/handoffs/1.23.0-balance-c.md)
export const ORBIT_DAMAGE = 2.0, STATIC_DMG = 2.0, ORBIT_RING = [70, 80, 90];   // ORBIT_RING: ring radius by Audiobook level
// v1.27.0 tuning dials: every perk level adds this much book damage (the one "numbers" dial); Spine Breaker's shelf throw rate per level; Footnotes' crit damage per level
export const PERK_DAMAGE = 0.1, NOOK_RATE = 0.25, CRIT_DMG_STEP = 0.25;

export function baseStats() {
  return {
    maxHp: 5, speed: 210, fireRate: 4, damage: 1, projectiles: 1, spread: 0.2,
    bounces: 0, pierce: 0, homing: 0, homingRange: 0, critChance: 0.05, dashCd: 0.9,
    shhhCd: 8, shhhRadius: 140, orbiters: 0, orbitDmg: 1, orbitLvl: 0, iframes: 0.8, projSpeed: 520,
    // behaviour perks (0/false = off)
    shelfBurst: 0,        // Spine Breaker: burst radius when a book hits a shelf or wall
    nook: 0,              // Spine Breaker: extra throw rate while next to a shelf
    wraps: 0,             // Bouncy Bookmark level 2: times a book can come back through the opposite edge
    bookmarkLvl: 0, trilogyLvl: 0,   // perk levels the folded-in effects key off (Bookmark L2 wraps, Trilogy L2 angled extras)
    retarget: false,      // Choose Your Own Adventure: ricochets turn toward the nearest enemy
    splitOnPierce: false, // Unreliable Narrator: piercing books split in two
    critBurst: 0,         // Annotated Edition: crits splash in this radius
    bounceBurst: false,   // Collapsing Stacks: every ricochet also bursts
    feedback: false,      // Feedback: orbiting books always zap what they hit
    inkyPaws: false,      // Inky Paws: the cat's pounces ink enemies
    irony: false,         // Irony: +10% crit chance per missing heart
    // curses
    scoreMult: 1, lanternScale: 1, enemySpeedMult: 1, fineMult: 1, shhhStun: 1,   // fineMult: story fines per room (Lights Out); shhhStun: SHHH! stun length multiplier (Loud Reader)
    // masterworks
    sagaEvery: 0, bounceAccel: 0, bookLife: 1.3, dashCharges: 1,
    critMult: 2.5, orbitPulse: false, burstMult: 1,
    marginLvl: 0,                          // angled extra books (Trilogy level 2+): 1 = two diagonal books
    lastChapter: 0, cliffhanger: false,    // Last Chapter: damage bonus per missing heart (max 3 count); Cliffhanger: +50% throw rate at 1 heart
    catLvl: 0, colony: false,              // Library Cat level 0-3; Stray Colony: a second cat, pounces stun
    crossfire: false,                      // Trilogy + Spine Breaker: the angled books burst bigger on shelves
    // status perks (v1.15.0 part A; src/status.js)
    ink: 0, inkDur: 0, chill: 0, staticChance: 0, staticLvl: 0, staticJumps: 0, staticDmg: 1, popLvl: 0, popRadius: 0, popMult: 0,
    indelible: false, finale: false, conductive: false, inkBombs: false,
  };
}

// Every perk level also adds PERK_DAMAGE book damage (replaces the old stat cards Hardcover and Speed Reader).
const perk = (o) => ({ kind: 'perk', weight: 7, ...o, apply: (s, p) => { s.damage += PERK_DAMAGE; o.apply(s, p); } });
const cursed = (o) => ({ kind: 'cursed', max: 1, weight: 3, ...o });
const combo = (o) => ({ kind: 'combo', max: 1, weight: 0, ...o });
const master = (perkId, o) => ({ kind: 'master', max: 1, weight: 0, requires: [perkId], ...o });

// kw = keyword tag on the card; quick = the 2-3 word gain per level; fx = the effect in a few words (goal lines)
export const UPGRADES = [
  // ---- 12 build paths: each level 1 → 2 → 3 (= Masterwork) ----
  perk({ id: 'bookmark', icon: '🔖', short: 'Bookmark', name: 'Bouncy Bookmark', kw: 'Ricochet', quick: ['+1 bounce', '+1 bounce, wraps walls', '+1 bounce'],
    desc: 'Books ricochet off shelves & walls (+1 bounce). Level 2: books that leave the room come back through the opposite wall. Each bounce hits a little softer', max: 3,
    apply: (s) => { s.bounces += 1; s.bookmarkLvl += 1; if (s.bookmarkLvl === 2) s.wraps += 1; } }),
  perk({ id: 'spinebreaker', icon: '💥', short: 'Spine Breaker', name: 'Spine Breaker', kw: 'Wall burst', quick: ['Books burst on walls', 'Bigger bursts', 'Bigger bursts'],
    desc: 'Books that hit a shelf or wall burst, hurting everything nearby. +25% throw rate next to shelves, each level', max: 3, weight: 7,
    apply: (s) => { s.shelfBurst = s.shelfBurst ? s.shelfBurst + 15 : 55; s.nook += NOOK_RATE; } }),
  perk({ id: 'plottwist', icon: '🌀', short: 'Plot Twist', name: 'Plot Twist', kw: 'Pierce', quick: ['+1 pierce', '+1 pierce', '+1 pierce'],
    desc: 'Books pierce through +1 enemy. Each pierce hits a little softer', max: 3, apply: (s) => { s.pierce += 1; } }),
  perk({ id: 'dewey', icon: '🧭', short: 'Dewey', name: 'Dewey Decimal Guidance', kw: 'Homing', quick: ['Books home in', 'Stronger homing', 'Stronger homing'],
    desc: 'Books home in on enemies. Each level turns harder and reaches further. Homing stops once a book comes back through a wall.', max: 3, weight: 6,
    apply: (s) => { s.homing += 2.4; s.homingRange = s.homingRange ? s.homingRange + 80 : 240; } }),
  perk({ id: 'trilogy', icon: '📚', short: 'Trilogy', name: 'Trilogy Box Set', kw: 'Multi-shot', quick: ['+1 book per throw', '+1 book, angled extras', '+1 book per throw'],
    desc: `+1 book per throw (extra books hit for ${Math.round(TRILOGY_SHARE * 100)}%). Level 2: two extra books fly off at an angle`, max: 3, weight: 6,
    apply: (s) => { s.projectiles += 1; s.spread = Math.max(0.14, s.spread * 0.9); s.trilogyLvl += 1; if (s.trilogyLvl === 2) s.marginLvl = 1; } }),
  perk({ id: 'audiobook', icon: '🎧', short: 'Audiobook', name: 'Audiobook Orbit', kw: 'Orbit', quick: ['2 orbiting books', '+1 orbiting book', '+1 orbiting book'],
    desc: 'Books orbit you, smacking enemies (first pick: 2 books, then +1). Each pick: +50% orbit damage', max: 3, weight: 5,
    apply: (s) => { s.orbiters = s.orbiters ? s.orbiters + 1 : 2; s.orbitDmg += 0.5; s.orbitLvl++; } }),
  perk({ id: 'leakypen', icon: '🖊️', short: 'Leaky Pen', name: 'Leaky Pen', kw: 'Ink', quick: ['Ink and slow', 'More ink, more slow', 'Most ink and slow'],
    desc: 'Hits soak enemies in ink (stacks up to 3×). Ink also slows them', max: 3, weight: 5,
    apply: (s) => { s.ink = !s.ink ? 1.5 : s.ink < 2 ? 2 : 2.5; s.inkDur = 1.5; s.chill = !s.chill ? 0.25 : s.chill < 0.3 ? 0.35 : 0.45; } }),
  perk({ id: 'static', icon: '🔌', short: 'Static Cling', name: 'Static Cling', kw: 'Zap', quick: ['Hits zap enemies', 'More zaps', 'Zaps jump 3 times'],
    desc: 'Hits sometimes zap a nearby enemy', max: 3, weight: 5,
    apply: (s) => { s.staticChance = [0.6, 0.7, 0.8][Math.min(2, s.staticLvl)]; s.staticLvl++; s.staticDmg = STATIC_DMG; s.staticJumps = s.staticLvl >= 3 ? 3 : 0; } }),
  perk({ id: 'popup', icon: '🎉', short: 'Pop-up Book', name: 'Pop-up Book', kw: 'Pop', quick: ['Kills pop', 'Bigger pops', 'Biggest pops'],
    desc: 'Defeated enemies pop, hurting enemies nearby', max: 3, weight: 5,
    apply: (s) => { s.popLvl = Math.min(3, s.popLvl + 1); s.popRadius = POP_RADIUS[s.popLvl]; s.popMult = POP_MULT[s.popLvl]; } }),
  perk({ id: 'librarycat', icon: '🐈', short: 'Library Cat', name: 'Library Cat', kw: 'Companion', quick: ['A cat pounces', 'Pounces faster, harder', 'Area pounces'],
    desc: 'A cat pounces on enemies', max: 3, weight: 5, apply: (s) => { s.catLvl += 1; } }),
  perk({ id: 'footnotes', icon: '✳️', short: 'Footnotes', name: 'Footnotes', kw: 'Crit', quick: ['+15% crit chance', '+15% crit chance', '+15% crit chance'],
    desc: '+15% chance to crit, and crits hit 25% harder', max: 3, apply: (s) => { s.critChance += 0.15; s.critMult += CRIT_DMG_STEP; } }),
  perk({ id: 'lastchapter', icon: '📉', short: 'Last Chapter', name: 'Last Chapter', kw: 'Low health', quick: ['More damage when hurt', 'Even more when hurt', 'Even more when hurt'],
    desc: 'More damage for every heart you are missing', max: 3, weight: 5, apply: (s) => { s.lastChapter = s.lastChapter ? s.lastChapter + 0.1 : 0.2; } }),

  // ---- cursed books: big upside, real cost ----
  cursed({ id: 'bannedbook', icon: '💀', short: 'Banned Book', name: 'Banned Book', kw: 'Cursed', desc: '+50% book damage, books pierce 1 enemy. Lose a third of your max hearts.', apply: (s, p) => { s.damage += 0.5; s.pierce += 1; s.maxHp = Math.max(1, s.maxHp - Math.max(1, Math.round(s.maxHp / 3))); if (p) p.hp = Math.min(p.hp, s.maxHp); } }),
  cursed({ id: 'loudreader', icon: '📢', short: 'Loud Reader', name: 'Loud Reader', kw: 'Cursed', desc: 'SHHH! is ready 3× sooner (story: a third of the noise), is 50% bigger and stuns longer. Enemies move 15% faster.', apply: (s) => { s.shhhCd /= 3; s.shhhRadius *= 1.5; s.shhhStun *= 1.5; s.enemySpeedMult *= 1.15; } }),
  cursed({ id: 'lightsout', icon: '🕯️', short: 'Lights Out', name: 'Lights Out', kw: 'Cursed', desc: '+50% fines and score. Your lantern shrinks to half.', needsLights: true, apply: (s) => { s.scoreMult *= 1.5; s.fineMult *= 1.5; s.lanternScale *= 0.5; } }),

  // ---- Collected Works: own both perks to unlock (every perk is in at least one) ----
  combo({ id: 'cyoa', icon: '🗺️', short: 'Adventure', name: 'Choose Your Own Adventure', requires: ['bookmark', 'dewey'], fx: 'bounces seek enemies', desc: 'Every ricochet turns toward the nearest enemy. +1 bounce.', apply: (s) => { s.retarget = true; s.bounces += 1; } }),
  combo({ id: 'unreliable', icon: '🎭', short: 'Narrator', name: 'Unreliable Narrator', requires: ['plottwist', 'trilogy'], fx: 'pierced books split in two', desc: 'A book that pierces an enemy splits into two.', apply: (s) => { s.splitOnPierce = true; } }),
  combo({ id: 'collapsing', icon: '🏚️', short: 'Collapsing', name: 'Collapsing Stacks', requires: ['spinebreaker', 'bookmark'], fx: 'every bounce bursts', desc: 'Every ricochet also bursts. Bounce your way through a crowd.', apply: (s) => { s.bounceBurst = true; s.bounces += 1; } }),
  combo({ id: 'annotated', icon: '🖋️', short: 'Annotated', name: 'Annotated Edition', requires: ['footnotes', 'trilogy'], fx: 'crits burst', desc: 'Critical hits burst, hurting everything nearby.', apply: (s) => { s.critBurst = 60; } }),
  combo({ id: 'crossfire', icon: '✖️', short: 'Crossfire', name: 'Crossfire', requires: ['trilogy', 'spinebreaker'], fx: 'angled books burst bigger', desc: 'The angled extra books burst 50% bigger on shelves.', apply: (s) => { s.crossfire = true; } }),
  combo({ id: 'conductive', icon: '🔋', short: 'Conductive', name: 'Conductive Ink', requires: ['static', 'leakypen'], fx: 'zaps seek inked enemies', desc: 'Zaps seek out inked enemies and spread ink.', apply: (s) => { s.conductive = true; } }),
  combo({ id: 'inkbombs', icon: '💣', short: 'Ink Bombs', name: 'Ink Bombs', requires: ['popup', 'leakypen'], fx: 'pops spread ink', desc: 'Pops spread ink onto everything they hit.', apply: (s) => { s.inkBombs = true; } }),
  combo({ id: 'feedback', icon: '📡', short: 'Feedback', name: 'Feedback', requires: ['audiobook', 'static'], fx: 'orbiting books zap', desc: 'Orbiting books zap what they hit.', apply: (s) => { s.feedback = true; } }),
  combo({ id: 'inkypaws', icon: '🖌️', short: 'Inky Paws', name: 'Inky Paws', requires: ['librarycat', 'leakypen'], fx: 'cat pounces ink enemies', desc: "The cat's pounces ink enemies.", apply: (s) => { s.inkyPaws = true; } }),
  combo({ id: 'irony', icon: '🙃', short: 'Irony', name: 'Dramatic Irony', requires: ['lastchapter', 'footnotes'], fx: '+10% crit per missing heart', desc: '+10% crit chance for every heart you are missing.', apply: (s) => { s.irony = true; } }),

  // ---- Masterworks: take a perk to 3/3 and its outsized finale comes with it ----
  master('bookmark', { id: 'm_infinite', icon: '♾️', short: 'Infinite', name: 'Infinite Bookmark', fx: '+3 bounces, books speed up', desc: '+3 bounces, and books speed up 15% with every bounce.', apply: (s) => { s.bounces += 3; s.bounceAccel = 0.15; } }),
  master('spinebreaker', { id: 'm_demolition', icon: '🧨', short: 'Demolition', name: 'Demolition Crew', fx: 'huge, hard-hitting bursts', desc: 'Shelf bursts are twice as big and hit 3× harder.', apply: (s) => { s.shelfBurst *= 2; s.burstMult *= 3; } }),
  master('plottwist', { id: 'm_twist', icon: '🎬', short: 'Twist End', name: 'Twist Ending', fx: 'books pierce everything', desc: 'Books pierce through everything.', apply: (s) => { s.pierce = 99; } }),
  master('dewey', { id: 'm_congress', icon: '🔭', short: 'Congress', name: 'Library of Congress', fx: 'near-perfect homing, double range', desc: 'Near-perfect homing, and books fly twice as far.', apply: (s) => { s.homing = Math.max(s.homing, 14); s.homingRange = Math.max(s.homingRange, 420); s.bookLife *= 2; } }),
  master('trilogy', { id: 'm_saga', icon: '🏛️', short: 'Saga', name: 'Complete Saga', fx: 'every 3rd throw fans 7 books', desc: 'Every 3rd throw adds a fan of 7 books.', apply: (s) => { s.sagaEvery = 3; } }),
  master('audiobook', { id: 'm_surround', icon: '🔊', short: 'Surround', name: 'Surround Sound', fx: 'double orbit, books block pages', desc: 'Double the orbit. Each book blocks a page, then rests 2.5s.', apply: (s) => { s.orbiters *= 2; s.orbitPulse = true; } }),
  master('leakypen', { id: 'm_indelible', icon: '✒️', short: 'Indelible', name: 'Indelible', fx: 'inked kills splash ink', desc: 'Inked enemies that die splash ink on everything nearby.', apply: (s) => { s.indelible = true; } }),
  master('static', { id: 'm_powergrid', icon: '🏭', short: 'Power Grid', name: 'Power Grid', fx: 'zaps jump 5 times', desc: 'Zaps jump 5 times.', apply: (s) => { s.staticJumps = 5; } }),
  master('popup', { id: 'm_finale', icon: '🎆', short: 'Finale', name: 'Grand Finale', fx: 'pops set off more pops', desc: 'Pops can set off more pops (one extra round).', apply: (s) => { s.finale = true; } }),
  master('librarycat', { id: 'm_colony', icon: '🐾', short: 'Stray Colony', name: 'Stray Colony', fx: 'a second cat, stunning pounces', desc: 'A second cat joins, and pounces stun.', apply: (s) => { s.colony = true; } }),
  master('footnotes', { id: 'm_biblio', icon: '📑', short: 'Biblio', name: 'Bibliography', fx: 'crits hit 5×', desc: 'Critical hits deal 5× damage.', apply: (s) => { s.critMult = Math.max(s.critMult, 5); } }),
  master('lastchapter', { id: 'm_cliffhanger', icon: '🎞️', short: 'Cliffhanger', name: 'Cliffhanger', fx: '+50% throw rate at 1 heart', desc: 'At 1 heart, you throw 50% faster.', apply: (s) => { s.cliffhanger = true; } }),
];

/** Perks folded into another in 1.27.0 (old id → the perk that now carries its effect). The Codex copies "seen" across; see migrateCodex(). */
export const FOLDED = { interlibrary: 'bookmark', readingnook: 'spinebreaker', margin: 'trilogy', coldstorage: 'leakypen', hardcover: 'footnotes' };

/** Codex save (v1.27.0): never drops an id; a folded perk also marks the perk that now carries it as seen. Idempotent. */
export function migrateCodex(raw) {
  const seen = new Set(raw && Array.isArray(raw.seen) ? raw.seen.filter((x) => typeof x === 'string') : []);
  const found = new Set(raw && Array.isArray(raw.found) ? raw.found.filter((x) => typeof x === 'string') : []);
  for (const id of [...seen]) if (FOLDED[id]) seen.add(FOLDED[id]);
  return { seen: [...seen], found: [...found] };
}

/** Ids added in 1.15.0 that still exist: these get the NEW badge (retired ids dropped in 1.27.0). One array per release, so a release only edits here. */
export const NEW_IN_1_15 = ['leakypen', 'static', 'popup', 'lastchapter', 'librarycat',
  'm_indelible', 'm_powergrid', 'm_finale', 'm_cliffhanger', 'm_colony', 'conductive', 'inkbombs', 'crossfire'];
export const NEW_IN_1_27 = ['feedback', 'inkypaws', 'irony'];

// What a card changes, in player words: multipliers, plain-word tiers, counts and seconds
// (no internal units like px or rad/s).
const BASE = baseStats();
const times = (k) => (v) => `×${+(v / BASE[k]).toFixed(2)}`;
const secs = (v) => `${+v.toFixed(1)}s`;
const tier = (cuts, words) => (v) => words[cuts.findIndex((c) => v <= c) === -1 ? words.length - 1 : cuts.findIndex((c) => v <= c)];
const PREVIEW = [
  ['maxHp', 'Max hearts', (v) => v],
  ['damage', 'Damage', times('damage')],
  ['fireRate', 'Throw speed', times('fireRate')],
  ['projectiles', 'Books per throw', (v) => v],
  ['bounces', 'Bounces', (v) => v],
  ['pierce', 'Enemies pierced', (v) => (v >= 99 ? 'all' : v)],
  ['homing', 'Homing', tier([0, 2.4, 4.8, 7.2], ['none', 'gentle', 'strong', 'relentless', 'perfect'])],
  ['critChance', 'Crit chance', (v) => `${Math.round(v * 100)}%`],
  ['critMult', 'Crit damage', (v) => `×${v}`],
  ['shhhCd', 'SHHH! recharge', secs],
  ['shhhRadius', 'SHHH! size', times('shhhRadius')],
  ['orbiters', 'Orbiting books', (v) => v],
  ['shelfBurst', 'Burst size', tier([0, 55, 70, 85], ['none', 'small', 'medium', 'large', 'huge'])],
  ['nook', 'Throw speed near shelves', (v) => `+${Math.round(v * 100)}%`],
  ['wraps', 'Trips through the walls', (v) => v],
  ['scoreMult', 'Score', (v) => `×${v}`],
];
export function previewChange(u, stats, player) {
  const s = { ...stats }, p = player ? { ...player } : null;
  u.apply(s, p);
  const lines = [];
  for (const [k, label, fmt] of PREVIEW) {
    if (s[k] === stats[k]) continue;
    const from = fmt(stats[k]), to = fmt(s[k]);
    if (from !== to) lines.push(`${label} ${from} → ${to}`);
  }
  if (p && player && p.hp !== player.hp && s.maxHp === stats.maxHp) lines.push(`Hearts ${player.hp} → ${p.hp}`);
  if (p && player && s.maxHp !== stats.maxHp) lines.push(`Hearts ${player.hp}/${stats.maxHp} → ${p.hp}/${s.maxHp}`);
  return lines;
}

// "Just the gain": one short line per change, in player words (option B on the perk card).
const pct = (x) => `${Math.round(x * 100)}%`;
const GAIN = [
  ['maxHp', (a, b) => (b > a ? `+${b - a} max heart${b - a > 1 ? 's' : ''}` : `−${a - b} max heart${a - b > 1 ? 's' : ''}`)],
  ['damage', (a, b) => `${b > a ? '+' : '−'}${pct(Math.abs(b - a) / BASE.damage)} damage`],
  ['fireRate', (a, b) => `+${pct(b / a - 1)} throw speed`],
  ['projectiles', (a, b) => `+${b - a} book per throw (extra books hit for ${Math.round(TRILOGY_SHARE * 100)}%)`],
  ['bounces', (a, b) => `+${b - a} bounce${b - a > 1 ? 's' : ''}. Each bounce hits a little softer`],
  ['pierce', (a, b) => (b >= 99 ? 'Books pierce everything, each hit a little softer' : `Pierce +${b - a} enemy. Each pierce hits a little softer`)],
  ['homing', (a, b) => (a === 0 ? 'Books home in on enemies. Homing stops once a book comes back through a wall' : b > 10 ? 'Perfect homing' : 'Stronger homing, longer reach')],
  ['critChance', (a, b) => `+${pct(b - a)} crit chance`],
  ['critMult', (a, b) => (b - a < 1 ? `+${Math.round((b - a) * 100)}% crit damage` : `Crits hit ×${b}`)],
  ['shhhCd', (a, b) => (a / b >= 2 ? `SHHH! ready ${+(a / b).toFixed(1)}× sooner` : `SHHH! ready ${pct(1 - b / a)} sooner`)],
  ['shhhRadius', (a, b) => `+${pct(b / a - 1)} SHHH! size`],
  ['orbitDmg', (a, b) => `+${pct(b - a)} orbit damage`],
  ['orbitLvl', (a, b) => (b >= 2 ? 'Wider ring' : '')],
  ['orbiters', (a, b) => (a > 0 && b === a * 2 ? 'Doubles your orbiting books' : `+${b - a} orbiting book${b - a > 1 ? 's' : ''}`)],
  ['shelfBurst', (a, b) => (a === 0 ? 'Books burst when they hit shelves' : 'Bigger shelf bursts')],
  ['nook', (a, b) => `+${pct(b - a)} throw speed next to shelves`],
  ['wraps', (a, b) => (a === 0 ? 'Books come back through the walls' : `+${b - a} trip through the walls`)],
  ['marginLvl', (a, b) => 'Two extra books fly off at an angle'],
  ['lastChapter', (a, b) => `+${pct(b)} damage per missing heart (up to 3)`],
  ['catLvl', (a, b) => (b === 1 ? 'A cat pounces on enemies for 2× damage every 1.6 seconds' : b === 2 ? 'Pounces 30% more often and hit 50% harder' : 'Pounces hit everything nearby')],
  ['ink', (a, b) => (a === 0 ? `Hits soak enemies in ink: +${pct(b)} damage over 1.5s. Ink stacks up to 3×` : `Ink deals +${pct(b)} of a hit over 1.5s`)],
  ['chill', (a, b) => (a === 0 ? `Ink slows enemies ${pct(b)}` : `Ink slows ${pct(b)}`)],
  ['staticChance', (a, b) => (a === 0 ? `${pct(b)} of hits zap a nearby enemy for ${STATIC_DMG === 2 ? 'double' : `${+STATIC_DMG.toFixed(2)}×`} damage` : `${pct(b)} of hits zap`)],
  ['staticJumps', (a, b) => `Zaps jump ${b} times`],
  ['popRadius', (a, b) => (a === 0 ? 'Defeated enemies pop, hurting enemies nearby' : 'Bigger pops')],
  ['popMult', (a, b) => (a === 0 ? '' : 'Pops hit twice as hard')],
  ['scoreMult', (a, b) => `+${pct(b / a - 1)} score`],
  ['fineMult', (a, b) => `+${pct(b / a - 1)} fines`],
  ['shhhStun', (a, b) => `+${pct(b / a - 1)} SHHH! stun time`],
  ['enemySpeedMult', (a, b) => `Enemies ${pct(b / a - 1)} faster`],
  ['lanternScale', (a, b) => 'Your lantern shrinks to half'],
];
export function gainText(u, stats, player) {
  const s = { ...stats }, p = player ? { ...player } : null;
  u.apply(s, p);
  const out = [];
  for (const [k, fmt] of GAIN) {
    if (s[k] === stats[k] || (k === 'damage' && u.kind === 'perk')) continue;   // a perk's +10% damage is a footnote, not a gain line
    const t = fmt(stats[k], s[k]); if (t) out.push(t);
  }
  const healed = p && player ? p.hp - player.hp - Math.max(0, s.maxHp - stats.maxHp) : 0;
  if (p && player && p.hp > player.hp && s.maxHp === stats.maxHp) out.push(`Heals ${p.hp - player.hp}`);
  else if (healed > 0) out.push(`heals ${healed}`);
  return out;
}

/** Combos this card would complete, given what you already own. */
export function comboHints(u, owned = {}) {
  if (u.kind !== 'perk') return [];
  return UPGRADES.filter((c) => c.kind === 'combo' && !owned[c.id] && c.requires.includes(u.id) && !owned[u.id])
    .map((c) => ({ combo: c, partner: byId(c.requires.find((r) => r !== u.id)), ready: c.requires.every((r) => r === u.id || owned[r]) }))
    .filter((h) => h.ready);
}

/**
 * Every combo this perk belongs to that you haven't taken yet, with its partner and whether you own the
 * partner already (then taking this card unlocks the combo).
 */
export function comboPartners(u, owned = {}) {
  if (u.kind !== 'perk') return [];
  return UPGRADES.filter((c) => c.kind === 'combo' && !owned[c.id] && c.requires.includes(u.id))
    .map((c) => { const partner = byId(c.requires.find((r) => r !== u.id)); return { combo: c, partner, partnerOwned: !!owned[partner.id] }; })
    .sort((a, b) => b.partnerOwned - a.partnerOwned);
}

/** Combos you're half-way to: one of the two perks owned, combo not taken. For the pause screen. */
export function combosInReach(owned = {}) {
  return UPGRADES.filter((c) => c.kind === 'combo' && !owned[c.id])
    .map((c) => ({ combo: c, have: c.requires.filter((r) => owned[r]).map(byId), need: c.requires.filter((r) => !owned[r]).map(byId) }))
    .filter((x) => x.have.length > 0)
    .sort((a, b) => a.need.length - b.need.length);
}

/**
 * "Your build" chips: one per owned upgrade (master, combo, perk, cursed). `linked` = this perk forms a
 * not-yet-owned combo with a perk in `offered` (the cards on screen), so the strip can point at it.
 */
export function buildChips(owned = {}, offered = []) {
  const order = { master: 0, combo: 1, perk: 2, cursed: 3 };
  const offeredPerks = offered.filter((o) => o.kind === 'perk');
  return Object.entries(owned).map(([id, lvl]) => ({ u: byId(id), lvl })).filter((o) => o.u)
    .sort((a, b) => order[a.u.kind] - order[b.u.kind])
    .map(({ u, lvl }) => ({
      id: u.id, icon: u.icon, short: u.short, name: u.name, kind: u.kind, lvl, max: u.max,
      linked: u.kind === 'perk' && offeredPerks.some((o) => o.id !== u.id
        && comboPartners(o, owned).some((x) => x.partner.id === u.id)),
    }));
}

/** Level pips for a card: ●●○ */
export const pips = (lvl, max) => '●'.repeat(lvl) + '○'.repeat(Math.max(0, max - lvl));

export const byId = (id) => UPGRADES.find((u) => u.id === id);

/** Combo cards whose two required perks are owned and which aren't taken yet. */
export function unlockedCombos(owned = {}) {
  return UPGRADES.filter((u) => u.kind === 'combo' && !owned[u.id] && u.requires.every((r) => owned[r]));
}

/** The Masterwork a perk leads to (or undefined). */
export const masterworkFor = (perkId) => UPGRADES.find((u) => u.kind === 'master' && u.requires[0] === perkId);

/**
 * Take one upgrade (every route goes through here): applies it, and a perk that reaches its max grants its Masterwork at once, only once.
 * Changes `owned`, `stats` and `player`; returns the Masterwork just granted, or null.
 */
export function takeUpgrade(u, owned, stats, player) {
  owned[u.id] = (owned[u.id] || 0) + 1;
  u.apply(stats, player);
  const m = u.kind === 'perk' && owned[u.id] >= u.max ? masterworkFor(u.id) : null;
  if (!m || owned[m.id]) return null;
  owned[m.id] = 1;
  m.apply(stats, player);
  return m;
}

/** Slightly favour a perk that completes a combo with one you already own, so pairs land in a 15-20 pick run. */
export const PARTNER_BIAS = 1.3;
export function partnerBias(u, owned = {}) {
  if (u.kind !== 'perk') return 1;
  const hit = UPGRADES.some((c) => c.kind === 'combo' && !owned[c.id] && c.requires.includes(u.id)
    && c.requires.some((r) => r !== u.id && owned[r]));
  return hit ? PARTNER_BIAS : 1;
}

/** A perk you own below max is offered more, indexed by owned level (0/3, 1/3, 2/3), so more runs reach a Masterwork. Cursed books are exempt. */
export const OWNED_BIAS = [1, 2.5, 4];
export const ownedBias = (u, owned = {}) => (u.kind === 'perk' ? OWNED_BIAS[owned[u.id] || 0] ?? 1 : 1);

/** The first chapter of the first book deals no cursed books: a new player's first choice is three gains. */
export const noCursedDeal = (mode, wing) => mode === 'story' && wing === 1;
/** Nor does a Mystery Shelf there, until that chapter has been cleared once. */
export const noCursedPrize = (mode, wing, cleared = []) => noCursedDeal(mode, wing) && !cleared.includes(1);

/**
 * Draw `n` distinct cards. An unlocked combo always takes the first slot;
 * the rest are weighted by rarity. `ctx.lights` = whether dynamic lighting is on.
 */
export function rollUpgrades(rng, owned = {}, n = 3, ctx = {}) {
  const out = [];
  const banned = ctx.banned || new Set(), exclude = ctx.exclude || new Set();
  const specials = unlockedCombos(owned).filter((u) => !exclude.has(u.id));
  if (specials.length && !ctx.noSpecial) out.push(rng.pick(specials));
  const pool = UPGRADES.filter((u) => u.kind !== 'combo' && u.kind !== 'master' && (owned[u.id] || 0) < u.max
    && !(u.needsLights && ctx.lights === false) && !banned.has(u.id) && !exclude.has(u.id)
    && !(ctx.noCursed && u.kind === 'cursed'));   // free perks and the first chapter: never cursed books
  while (out.length < n && pool.length) {
    const pick = rng.weighted(pool.map((u) => ({ u, w: u.weight * partnerBias(u, owned) * ownedBias(u, owned) * (ctx.weightMult ? ctx.weightMult(u) : 1) })), 'w').u;
    out.push(pick);
    pool.splice(pool.indexOf(pick), 1);
  }
  return out;
}

// ---- v1.11.0: teach perks as players progress (pure helpers; main.js only renders them) ----

/** Why a Collected Work card is on offer ("because you own ..."). '' for other cards. */
export function specialReason(u, owned = {}) {
  const tag = (x) => `${x.icon} ${x.short}`;
  if (u.kind === 'combo') return `because you own ${u.requires.map((r) => tag(byId(r))).join(' + ')}`;
  return '';
}

/**
 * Level text for a perk card. `from` pips are shown only when you already own the perk ("●●○ → ●●●").
 * `mw`: 'near' = this pick makes 2/3, 'finale' = this pick makes 3/3 (flags for the card's look; the Masterwork itself is named by goalLine()).
 */
export function levelInfo(u, owned = {}) {
  if (u.kind === 'combo') return { pips: 'Collected Work', mw: null };
  if (!(u.max > 1)) return { pips: 'One-time', mw: null };
  const cur = owned[u.id] || 0, next = cur + 1;
  const text = cur > 0 ? `${pips(cur, u.max)} → ${pips(next, u.max)}` : pips(next, u.max);
  const m = u.kind === 'perk' ? masterworkFor(u.id) : null;
  return { pips: text, mw: m && next === u.max ? 'finale' : m && next === u.max - 1 ? 'near' : null };
}

/** The keyword tag on a card ("Ricochet", "Combo"). */
export const tagOf = (u) => (u.kind === 'combo' ? 'Combo' : u.kw || '');

/** The 2-3 word gain on a card: one phrase per level for perks; combos say what they are. */
export function quickGain(u, owned = {}) {
  if (u.kind === 'perk') return u.quick[Math.min(u.max, (owned[u.id] || 0) + 1) - 1];
  return u.kind === 'combo' ? 'New combo' : '';
}

/**
 * The ONE goal line on a card: the closest payoff. Masterwork now (this pick makes 3/3) › a combo this pick completes
 * › the Masterwork path. Partners are named by keyword, never by perk name. Combo cards say what they do.
 * -> { kind: 'now' | 'combo' | 'path' | 'effect' | '', text }
 */
export function goalLine(u, owned = {}) {
  if (u.kind === 'combo') return { kind: 'effect', text: u.desc };
  if (u.kind !== 'perk') return { kind: '', text: '' };
  const m = masterworkFor(u.id);
  if (m && (owned[u.id] || 0) + 1 === u.max) return { kind: 'now', text: `Grants Masterwork ${m.name}: ${m.fx}` };
  const ready = comboHints(u, owned)[0];
  if (ready) return { kind: 'combo', text: `+ ${ready.partner.kw} → ${ready.combo.fx}` };
  if (m) return { kind: 'path', text: `${u.max}/${u.max} → ${m.name}: ${m.fx}` };
  return { kind: '', text: '' };
}

export const TIPS = {
  'perk-stack': 'Perks stack to ●●●, and every level adds +10% book damage. Max one and its Masterwork comes with it.',
  'special-unlocked': 'Unlocked cards always take the first slot until you pick them.',
  'combo-pair': 'Two perks that pair unlock a Collected Work (a perk combo).',
  'masterwork-near': "One more level and this perk's Masterwork is yours.",
  codex: '📚 Added to your Library Codex (title screen)',
  'gold-heart': 'Gold hearts are extra. You lose them first.',
};
const TIP_ORDER = ['perk-stack', 'special-unlocked', 'combo-pair', 'masterwork-near'];

/** Saved tips: `{ seen: [ids] }`. Missing or damaged saves read as "nothing seen yet". */
export function normalizeTips(raw) {
  const seen = raw && Array.isArray(raw.seen) ? raw.seen.filter((id) => typeof id === 'string') : [];
  return { seen: [...new Set(seen)] };
}

/** The one tip to show above these cards (or null): the first applicable one the player hasn't seen yet. */
export function perkTip(cards, owned = {}, seen = []) {
  const has = {
    'perk-stack': true,
    'special-unlocked': cards.some((u) => u.kind === 'combo'),
    'combo-pair': cards.some((u) => comboPartners(u, owned).some((x) => x.partnerOwned)),
    'masterwork-near': cards.some((u) => levelInfo(u, owned).mw === 'near'),
  };
  const id = TIP_ORDER.find((t) => has[t] && !seen.includes(t));
  return id ? { id, text: TIPS[id] } : null;
}
