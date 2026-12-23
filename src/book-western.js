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
      shapes: ['scatter', 'pillars', 'reading'], weights: { bunny: 1.2, patron: 0.3, golem: 0 }, enemyTypes: { tumble: 1.2 }, unlockShift: 1, chapter: { spawnMult: 1.18 }, western: ['drift', 'ruts'] }),
    wing(1, 'saloon', { icon: '🍺', blurb: 'He bluffs. Watch the hand, not the ring.', intro: 'Every table has a cheat.', taunt: 'Made you look.', cleared: 'Last orders.',
      shapes: ['reading', 'pillars', 'scatter'], weights: { bunny: 0.8, patron: 0.5, golem: 0 }, enemyTypes: { tumble: 1, dust: 0.6 }, unlockShift: 1, chapter: { spawnMult: 1.2 }, western: ['hooves', 'drift'] }),
    wing(2, 'nighttrain', { icon: '🚂', blurb: 'The crowd no longer freezes.', intro: 'No stops until morning.', taunt: 'End of the line.', cleared: 'The train pulls in.',
      shapes: ['scatter', 'pillars', 'reading'], weights: { bunny: 1, patron: 0.3, golem: 0, worm: 2.5 }, enemyTypes: { tumble: 2, rattler: 0.4, dust: 0.5 }, unlockShift: 2, chapter: { spawnMult: 1.201 }, western: ['ruts'] }),
    wing(3, 'wanted', { icon: '📜', blurb: 'From Rowdy up, hold SHHH! to call the duel.', intro: 'Your face is on the wall. Make noise.', taunt: 'Dead or overdue.', cleared: 'The poster comes down.',
      shapes: ['pillars', 'reading', 'scatter'], weights: { bunny: 1.1, patron: 0.5, golem: 0.2 }, enemyTypes: { tumble: 0.8, rattler: 0.8, dust: 0.5, vulture: 0.8 }, unlockShift: 1, chapter: { spawnMult: 1.21 }, western: ['hooves', 'ruts'] }),
    wing(4, 'fastestpen', { icon: '🖊️', blurb: 'He duels three times. One of them is a lie.', intro: 'He signed every warrant himself.', taunt: 'Faster than your excuses.', cleared: 'Out of ink.',
      boss: 'pen', crowd: 16, shapes: ['pillars', 'reading', 'scatter'], weights: { bunny: 0.8, patron: 0.5, golem: 0.3 }, enemyTypes: { tumble: 0.8, rattler: 0.8, dust: 0.5, vulture: 0.6 }, unlockShift: 2, chapter: { spawnMult: 1.36 }, western: ['drift', 'hooves', 'ruts'] }),
  ],
};
