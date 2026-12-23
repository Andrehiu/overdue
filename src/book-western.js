// Book 4, The Western (wings 24-28): its chapters as data, added through NEW_BOOKS in story.js. Pure (no DOM).
// The mechanic (the duel and the four monsters) is src/mechanic-duel.js; the chapter-5 boss is src/boss-pen.js.
// Per wing: `chapter.spawnMult` scales the room budget (books are compared within themselves), `western` lists the floor marks.
import { CURVE_ACT2 } from './chapters.js';
import { WESTERN_THEME, WESTERN_WING, CHAPTERS as NAMES } from './art/western.js';
import { WESTERN_DEF, WESTERN_TYPES } from './western-enemies.js';
import { addMonster } from './monsters.js';

// Opt-in: only wings that list them in `enemyTypes`. Their step, draw and tell are added by the mechanic. `noScale`: the art's own size.
const WAVE = { tumble: { unlock: 1, maxGroup: 3 }, rattler: { unlock: 2, maxGroup: 2 }, dust: { unlock: 2, maxGroup: 1 }, vulture: { unlock: 2, maxGroup: 1 } };
const BURST = { tumble: ['#ffe9dc', '#e0607a'], rattler: ['#ff7f50', '#ffeadd'], dust: ['#f08a66', '#e4e8d8'], vulture: ['#e8577a', '#fff0e6'] };
for (const type of WESTERN_TYPES) {
  const { cost, ...def } = WESTERN_DEF[type];
  addMonster(type, { def: { ...def, noScale: true }, wave: { cost, weight: 1, ...WAVE[type] }, burst: BURST[type] });
}

const wing = (i, id, extra) => ({ act: 4, id, name: NAMES[i], floorHue: WESTERN_WING.floorHue, rug: WESTERN_WING.rug, gapMult: 0.62, ...extra });

export const WESTERN = {
  id: 'western',
  chapter: { rooms: 9, elite: 5, boss: 9, curve: CURVE_ACT2, budgetMult: 1, unlockShift: 0, theme: 'western', mechanic: 'duel', spawnMult: 1 },
  theme: { act: 4, name: 'The Western', short: 'Act IV', blurb: 'When the bell rings, watch his hand.', colours: WESTERN_THEME },
  wings: [
    wing(0, 'highnoon', { icon: '🔔', blurb: 'A slow, honest duel. Loud pays more.', intro: 'High noon. Wait for the bell.', taunt: 'Read it and weep.', cleared: 'The street is yours.',
      shapes: ['scatter', 'pillars', 'reading'], weights: { bunny: 0.52, notice: 0.68, patron: 1, golem: 0, worm: 1.5 }, enemyTypes: { tumble: 3.5 }, unlockShift: 1, chapter: { spawnMult: 1.55 }, western: ['drift', 'ruts'] }),
    wing(1, 'saloon', { icon: '🍺', blurb: 'He bluffs. Watch the hand, not the ring.', intro: 'Every table has a cheat.', taunt: 'Made you look.', cleared: 'Last orders.',
      shapes: ['reading', 'pillars', 'scatter'], weights: { bunny: 0.37, notice: 0.33, patron: 0.47, golem: 0, worm: 0.7 }, enemyTypes: { tumble: 2.7, dust: 3.3 }, unlockShift: 1, chapter: { spawnMult: 1.58 }, western: ['hooves', 'drift'] }),
    wing(2, 'nighttrain', { icon: '🚂', blurb: 'The crowd no longer freezes.', intro: 'No stops until morning.', taunt: 'End of the line.', cleared: 'The train pulls in.',
      shapes: ['scatter', 'pillars', 'reading'], weights: { bunny: 0.45, notice: 0.41, patron: 0.34, golem: 0, worm: 1.7 }, enemyTypes: { tumble: 3.6, rattler: 1.6, dust: 2.4 }, unlockShift: 1, chapter: { spawnMult: 1.74 }, western: ['ruts'] }),
    wing(3, 'wanted', { icon: '📜', blurb: 'From Rowdy up, hold SHHH! to call the duel.', intro: 'Your face is on the wall. Make noise.', taunt: 'Dead or overdue.', cleared: 'The poster comes down.',
      shapes: ['pillars', 'reading', 'scatter'], weights: { bunny: 0.45, notice: 0.4, patron: 0.7, golem: 0.21, worm: 0.74 }, enemyTypes: { tumble: 2.1, rattler: 2.1, dust: 2, vulture: 2.6 }, unlockShift: 1, chapter: { spawnMult: 1.78 }, western: ['hooves', 'ruts'] }),
    wing(4, 'fastestpen', { icon: '🖊️', blurb: 'He duels three times. One of them is a lie.', intro: 'He signed every warrant himself.', taunt: 'Faster than your excuses.', cleared: 'Out of ink.',
      boss: 'pen', crowd: 16, shapes: ['pillars', 'reading', 'scatter'], weights: { bunny: 0.55, notice: 0.6, patron: 0.7, golem: 0.18, worm: 0.74 }, enemyTypes: { tumble: 2.3, rattler: 1.8, dust: 1.85, vulture: 2.1 }, unlockShift: 2, chapter: { spawnMult: 1.82 }, western: ['drift', 'hooves', 'ruts'] }),
  ],
};
