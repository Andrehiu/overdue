// Book 4, The Western (wings 24-28): its chapters as data, added through NEW_BOOKS in story.js. Pure (no DOM).
// The mechanic (the duel and the four monsters) is src/mechanic-duel.js; the chapter-5 boss is src/boss-pen.js.
// Per wing: `chapter.spawnMult` scales the room budget (books are compared within themselves), `western` lists the floor marks.
import { CURVE_ACT2 } from './chapters.js';
import { WESTERN_THEME, WESTERN_WING, CHAPTERS as NAMES } from './art/western.js';
import { WESTERN_DEF, WESTERN_TYPES } from './western-enemies.js';
import { addMonster } from './monsters.js';

// Opt-in: only wings that list them in `enemyTypes`. Their step, draw and tell are added by the mechanic. `noScale`: the art's own size.
const OWN_HP = 1.3;   // the book's own monsters take longer to beat than their base numbers
const WAVE = { tumble: { unlock: 1, maxGroup: 3 }, rattler: { unlock: 2, maxGroup: 3 }, dust: { unlock: 2, maxGroup: 1 }, vulture: { unlock: 2, maxGroup: 1 } };
const BURST = { tumble: ['#ffe9dc', '#e0607a'], rattler: ['#ff7f50', '#ffeadd'], dust: ['#f08a66', '#e4e8d8'], vulture: ['#e8577a', '#fff0e6'] };
for (const type of WESTERN_TYPES) {
  const { cost, ...def } = WESTERN_DEF[type];
  addMonster(type, { def: { ...def, hp: Math.round(def.hp * OWN_HP), noScale: true }, wave: { cost, weight: 1, ...WAVE[type] }, burst: BURST[type] });
}

const wing = (i, id, extra) => ({ act: 4, id, name: NAMES[i], floorHue: WESTERN_WING.floorHue, rug: WESTERN_WING.rug, gapMult: 0.62, eliteRate: 0.7, early: 0.7, ...extra });

export const WESTERN = {
  id: 'western',
  chapter: { rooms: 9, elite: 5, boss: 9, curve: CURVE_ACT2, budgetMult: 1, unlockShift: 0, theme: 'western', mechanic: 'duel', spawnMult: 1 },
  theme: { act: 4, name: 'The Western', short: 'Book IV', blurb: 'When the bell rings, watch his hand.', colours: WESTERN_THEME },
  wings: [
    wing(0, 'highnoon', { icon: '🔔', blurb: 'A slow, honest duel. Loud pays more.', intro: 'High noon. Wait for the bell.', taunt: 'Read it and weep.', cleared: 'The street is yours.',
      shapes: ['scatter', 'pillars', 'reading', 'mainstreet'], eliteShare: 0.55, weights: { bunny: 0.32, notice: 0.34, patron: 0.23, golem: 0, worm: 0.84 }, enemyTypes: { tumble: 6.81 }, unlockShift: 1, chapter: { spawnMult: 1.53 }, western: ['drift', 'ruts'] }),
    wing(1, 'saloon', { icon: '🍺', blurb: 'He bluffs. Watch the hand, not the ring.', intro: 'Every table has a cheat.', taunt: 'Made you look.', cleared: 'Last orders.',
      shapes: ['reading', 'pillars', 'scatter', 'saloon'], eliteShare: 0.8, weights: { bunny: 0.24, notice: 0.23, patron: 0.19, golem: 0, worm: 0.54 }, enemyTypes: { tumble: 4.01, dust: 3.65 }, unlockShift: 1, chapter: { spawnMult: 1.558 }, western: ['hooves', 'drift'] }),
    wing(2, 'nighttrain', { icon: '🚂', blurb: 'The crowd no longer freezes.', intro: 'No stops until morning.', taunt: 'End of the line.', cleared: 'The train pulls in.',
      shapes: ['scatter', 'pillars', 'reading'], eliteShare: 1.15, weights: { bunny: 0.32, notice: 0.3, patron: 0.08, golem: 0, worm: 0.93 }, enemyTypes: { tumble: 3.94, rattler: 3.57, dust: 2.38 }, unlockShift: 1, chapter: { spawnMult: 1.56 }, western: ['ruts'] }),
    wing(3, 'wanted', { icon: '📜', blurb: 'From Rowdy up, hold SHHH! to call the duel.', intro: 'Your face is on the wall. Make noise.', taunt: 'Dead or overdue.', cleared: 'The poster comes down.',
      shapes: ['pillars', 'reading', 'scatter'], eliteShare: 1.3, weights: { bunny: 0.4, notice: 0.38, patron: 0.32, golem: 0.21, worm: 0.69 }, enemyTypes: { tumble: 3.51, rattler: 4.06, dust: 2.71, vulture: 3.81 }, unlockShift: 1, chapter: { spawnMult: 1.57 }, western: ['hooves', 'ruts'] }),
    wing(4, 'fastestpen', { icon: '🖊️', blurb: 'He duels three times. One of them is a lie.', intro: 'He signed every warrant. Never with his own name.', taunt: 'I strike first. Then nobody laughs.', cleared: 'Out of ink. Nobody laughed.',
      boss: 'pen', crowd: 16, shapes: ['pillars', 'reading', 'scatter'], eliteShare: 1.27, weights: { bunny: 0.43, notice: 0.41, patron: 0.31, golem: 0.18, worm: 0.67 }, enemyTypes: { tumble: 3.7, rattler: 4.31, dust: 2.87, vulture: 4.05 }, unlockShift: 2, chapter: { spawnMult: 1.765 }, western: ['drift', 'hooves', 'ruts'] }),
  ],
};
