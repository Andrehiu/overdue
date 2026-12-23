// Book 6, The Clockwork Archive (wings 34-38): its chapters as data, added through NEW_BOOKS in story.js. Pure (no DOM).
// The mechanic (the gears and the four monsters) is src/mechanic-gears.js; the chapter-5 boss is src/boss-grandfather.js.
// Per wing: `gears` = the floor in that chapter (gears.js opts), `chapter.spawnMult` scales the room budget.
import { CURVE_ACT2 } from './chapters.js';
import { CLOCKWORK_THEME, CLOCKWORK_WING, CHAPTERS as NAMES } from './art/clockwork.js';
import { CLOCK } from './clockwork-enemies.js';
import { addMonster } from './monsters.js';

// Opt-in: only wings that list them in `enemyTypes`. Their step, draw and tell are added by the mechanic. `noScale`: the art's own size.
const WAVE = { tick: { cost: 1.5, unlock: 1, maxGroup: 1 }, shark: { cost: 3, unlock: 1, maxGroup: 2 }, crab: { cost: 4, unlock: 2, maxGroup: 1 }, cuckoo: { cost: 2.5, unlock: 2, maxGroup: 2 } };
const BURST = { tick: ['#ff8a6b', '#fff3d6'], shark: ['#e2643c', '#fff3d6'], crab: ['#d8433c', '#fff3d6'], cuckoo: ['#ff7a4a', '#b8522e'] };
export const CLOCK_TYPES = Object.keys(WAVE);
for (const type of CLOCK_TYPES) addMonster(type, { def: { ...CLOCK.def[type], noScale: true }, wave: { weight: 1, ...WAVE[type] }, burst: BURST[type] });

const wing = (i, id, extra) => ({ act: 6, id, name: NAMES[i].name, floorHue: CLOCKWORK_WING.floorHue, rug: CLOCKWORK_WING.rug, gapMult: 0.62, unlockShift: 1, ...extra });

export const CLOCKWORK = {
  id: 'clockwork',
  chapter: { rooms: 9, elite: 5, boss: 9, curve: CURVE_ACT2, budgetMult: 1, unlockShift: 0, theme: 'clockwork', mechanic: 'gears', spawnMult: 1 },
  theme: { act: 6, name: 'The Clockwork Archive', short: 'Act VI', blurb: 'The floor turns. Loud speeds it up, SHHH! turns it back.', colours: CLOCKWORK_THEME },
  wings: [
    wing(0, 'clockingon', { icon: '⚙️', blurb: 'A slow gear under your feet. Stopwatches jump.', intro: 'Punch in. The floor already has.', taunt: 'You are late.', cleared: 'Clocked out.',
      shapes: ['scatter', 'pillars', 'reading'], weights: { bunny: 1.4, patron: 0.4, golem: 0, worm: 0 }, enemyTypes: { tick: 0.25 }, gears: { layout: 'first', count: [1, 2], pace: 0.8 }, chapter: { spawnMult: 0.93 } }),
    wing(1, 'cardroom', { icon: '🦈', blurb: 'Card Sharks swim across the gears.', intro: 'The index has teeth.', taunt: 'Filed under you.', cleared: 'Cards back in the drawer.',
      shapes: ['pillars', 'scatter', 'reading'], weights: { bunny: 1, patron: 0.3, golem: 0, worm: 0 }, enemyTypes: { shark: 1.3, tick: 0.45 }, gears: { layout: 'floor' }, chapter: { spawnMult: 0.935 } }),
    wing(2, 'typingpool', { icon: '⌨️', blurb: 'A Qwerty Crab types at you. Find the gap.', intro: 'Sixty words a minute, all about you.', taunt: 'Please see attached fine.', cleared: 'The carriage stops.',
      shapes: ['reading', 'pillars', 'scatter'], weights: { bunny: 1.3, patron: 0.2, golem: 0, worm: 0 }, enemyTypes: { crab: 0.35, shark: 0.35, tick: 0.3 }, gears: { layout: 'floor' }, chapter: { spawnMult: 0.938 } }),
    wing(3, 'belfry', { icon: '🔔', blurb: 'Ride the gears. SHHH! turns the crowd away.', intro: 'The bells count you in.', taunt: 'Ding. Overdue.', cleared: 'The belfry is quiet.',
      shapes: ['scatter', 'pillars', 'reading'], weights: { bunny: 1.4, patron: 0.15, golem: 0, worm: 0.1 }, enemyTypes: { cuckoo: 0.22, tick: 0.35, shark: 0.3, crab: 0.22 }, gears: { layout: 'floor' }, chapter: { spawnMult: 0.943 } }),
    wing(4, 'grandfather', { icon: '🕰️', blurb: 'He strikes, he swings. Then he winds down.', intro: 'He has been counting your days.', taunt: 'Time is up.', cleared: 'He stopped. So did the fine.',
      boss: 'grandfather', shapes: ['pillars', 'reading', 'scatter'], weights: { bunny: 1.1, patron: 0.3, golem: 0, worm: 0.2 }, enemyTypes: { cuckoo: 0.25, tick: 0.25, shark: 0.3, crab: 0.25 }, gears: { layout: 'floor' }, unlockShift: 2, chapter: { spawnMult: 0.975 } }),
  ],
};
