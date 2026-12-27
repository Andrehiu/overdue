// Book 6, The Clockwork Archive (wings 34-38): its chapters as data, added through NEW_BOOKS in story.js. Pure (no DOM).
// The mechanic (the gears and the four monsters) is src/mechanic-gears.js; the chapter-5 boss is src/boss-grandfather.js.
// Per wing: `gears` = the floor in that chapter (gears.js opts), `chapter.spawnMult` scales the room budget.
import { CURVE_ACT2 } from './chapters.js';
import { CLOCKWORK_THEME, CLOCKWORK_WING, CHAPTERS as NAMES } from './art/clockwork.js';
import { CLOCK } from './clockwork-enemies.js';
import { addMonster } from './monsters.js';

const OWN_HP = 1.3;   // the book's own monsters take longer to beat than their base numbers
// Opt-in: only wings that list them in `enemyTypes`. Their step, draw and tell are added by the mechanic. `noScale`: the art's own size.
const WAVE = { tick: { cost: 1.5, unlock: 1, maxGroup: 1 }, shark: { cost: 3, unlock: 1, maxGroup: 2 }, crab: { cost: 4, unlock: 2, maxGroup: 1 }, cuckoo: { cost: 2.5, unlock: 2, maxGroup: 2 } };
const BURST = { tick: ['#ff8a6b', '#fff3d6'], shark: ['#e2643c', '#fff3d6'], crab: ['#d8433c', '#fff3d6'], cuckoo: ['#ff7a4a', '#b8522e'] };
export const CLOCK_TYPES = Object.keys(WAVE);
for (const type of CLOCK_TYPES) addMonster(type, { def: { ...CLOCK.def[type], hp: Math.round(CLOCK.def[type].hp * OWN_HP), noScale: true }, wave: { weight: 1, ...WAVE[type] }, burst: BURST[type] });

const wing = (i, id, extra) => ({ act: 6, id, name: NAMES[i].name, floorHue: CLOCKWORK_WING.floorHue, rug: CLOCKWORK_WING.rug, gapMult: 0.62, unlockShift: 1, eliteRate: 0.7, early: 0.7, ...extra });

export const CLOCKWORK = {
  id: 'clockwork',
  chapter: { rooms: 9, elite: 5, boss: 9, curve: CURVE_ACT2, budgetMult: 1, unlockShift: 0, theme: 'clockwork', mechanic: 'gears', spawnMult: 1 },
  theme: { act: 6, name: 'The Clockwork Archive', short: 'Book VI', blurb: 'The floor turns. Loud speeds it up, SHHH! turns it back.', colours: CLOCKWORK_THEME },
  wings: [
    wing(0, 'clockingon', { icon: '⚙️', blurb: 'A slow gear under your feet. Stopwatches jump.', intro: 'Punch in. The floor already has.', taunt: 'You are late.', cleared: 'Clocked out.',
      shapes: ['scatter', 'pillars', 'reading'], hpBoost: 1.15, eliteShare: 0.85, weights: { bunny: 1, notice: 1.4, patron: 2.6, golem: 0, worm: 0 }, enemyTypes: { tick: 15 }, gears: { layout: 'first', count: [1, 2], pace: 0.8 }, chapter: { spawnMult: 1.27 } }),
    wing(1, 'cardroom', { icon: '🦈', blurb: 'Card Sharks swim across the gears.', intro: 'The index has teeth.', taunt: 'Filed under you.', cleared: 'Cards back in the drawer.',
      shapes: ['pillars', 'scatter', 'reading', 'gearworks', 'escapement'], hpBoost: 1.15, eliteShare: 0.55, weights: { bunny: 0.93, notice: 1.1, patron: 0.47, golem: 1.9, worm: 0 }, enemyTypes: { tick: 8.8, shark: 5.3 }, gears: { layout: 'floor' }, chapter: { spawnMult: 1.28 } }),
    wing(2, 'typingpool', { icon: '⌨️', blurb: 'A Qwerty Crab types at you. Find the gap.', intro: 'Sixty words a minute, all about you.', taunt: 'Please see attached fine.', cleared: 'The carriage stops.',
      shapes: ['reading', 'pillars', 'scatter', 'gearworks', 'escapement'], eliteShare: 0.5, weights: { bunny: 1, notice: 1.2, golem: 2.3, patron: 0.26, worm: 0 }, enemyTypes: { tick: 9.2, shark: 3.9, crab: 3.1 }, gears: { layout: 'floor' }, chapter: { spawnMult: 1.3 } }),
    wing(3, 'belfry', { icon: '🔔', blurb: 'Ride the gears. SHHH! turns the crowd away.', intro: 'The bells count you in.', taunt: 'Ding. Overdue.', cleared: 'The belfry is quiet.',
      shapes: ['scatter', 'pillars', 'reading', 'gearworks', 'escapement'], eliteShare: 0.5, weights: { bunny: 1, notice: 1.2, golem: 2.3, patron: 0.28, worm: 0 }, enemyTypes: { tick: 8.9, shark: 2.7, crab: 2.1, cuckoo: 1.4 }, gears: { layout: 'floor' }, chapter: { spawnMult: 1.301 } }),
    wing(4, 'grandfather', { icon: '🕰️', blurb: 'He strikes, he swings. Then he winds down.', intro: 'He has been counting the days since.', taunt: 'Too late. It is always too late.', cleared: 'He stopped. It was never too late.',
      boss: 'grandfather', shapes: ['pillars', 'reading', 'scatter'], eliteShare: 0.42, weights: { bunny: 1, notice: 1.2, golem: 2.7, patron: 0.57, worm: 0 }, enemyTypes: { tick: 7.1, shark: 2.1, crab: 2.1, cuckoo: 1.3 }, gears: { layout: 'floor' }, unlockShift: 2, chapter: { spawnMult: 1.305 } }),
  ],
};
