// Book 5, The Overgrown Conservatory (wings 29-33): its chapters as data, added through NEW_BOOKS in story.js. Pure (no DOM).
// The mechanic (the vines and the four monsters) is src/mechanic-vines.js; the chapter-5 boss is src/boss-perennial.js.
// Per wing: `vines` = how they grow in that chapter (vines.js opts; `cfg` overrides VINES), `chapter.spawnMult` scales the room budget.
import { CURVE_ACT2 } from './chapters.js';
import { CONSERVATORY_THEME, CONSERVATORY_WING, CHAPTERS as NAMES } from './art/conservatory.js';
import { addMonster } from './monsters.js';

const OWN_HP = 1.3;   // the book's own monsters take longer to beat than their base numbers
// Opt-in: only wings that list them in `enemyTypes`. Their step, draw and tell are added by the mechanic. `noScale`: the art's own size.
const PLANT_DEF = {
  snapdragon: { r: 15, hp: 6, speed: 1, score: 160 },   // rooted: speed is only there so it can shoot as an elite
  puff: { r: 12, hp: 1, speed: 34, score: 90 },
  hog: { r: 15, hp: 10, speed: 55, score: 220 },
  mantis: { r: 14, hp: 5, speed: 28, score: 170 },
};
const WAVE = { snapdragon: { cost: 3, unlock: 1, maxGroup: 2 }, puff: { cost: 1.5, unlock: 1, maxGroup: 2 }, hog: { cost: 4, unlock: 2, maxGroup: 1 }, mantis: { cost: 2.5, unlock: 2, maxGroup: 2 } };
const BURST = { snapdragon: ['#ff7f8f', '#c8f08a'], puff: ['#fff0b0', '#e8a0c0'], hog: ['#8ecb52', '#f2ffd2'], mantis: ['#f6ecd0', '#c8f08a'] };
for (const type of Object.keys(PLANT_DEF)) addMonster(type, { def: { ...PLANT_DEF[type], hp: Math.round(PLANT_DEF[type].hp * OWN_HP), noScale: true }, wave: { weight: 1, ...WAVE[type] }, burst: BURST[type] });

const wing = (i, id, extra) => ({ act: 5, id, name: NAMES[i].name, floorHue: CONSERVATORY_WING.floorHue, rug: CONSERVATORY_WING.rug, gapMult: 0.62, unlockShift: 1, eliteRate: 0.7, early: 0.7, ...extra });

export const CONSERVATORY = {
  id: 'conservatory',
  chapter: { rooms: 9, elite: 5, boss: 9, curve: CURVE_ACT2, budgetMult: 1, unlockShift: 0, theme: 'conservatory', mechanic: 'vines', spawnMult: 1 },
  theme: { act: 5, name: 'The Overgrown Conservatory', short: 'Book V', blurb: 'Your books cut the vines. Loud makes them grow.', colours: CONSERVATORY_THEME },
  wings: [
    wing(0, 'glasshouse', { icon: '🌱', blurb: 'Vines creep in from the walls. Throw and they fall.', intro: 'Somebody watered the reference shelves.', taunt: 'Grow up.', cleared: 'Pruned.',
      shapes: ['scatter', 'pillars', 'reading', 'beds'], hpBoost: 1.35, eliteShare: 1, weights: { bunny: 1, notice: 1.3, patron: 2.5, golem: 0, worm: 0 }, enemyTypes: { puff: 16 }, vines: { cfg: { snare: { every: 5, warn: 1 }, spawnEvery: 2.4, maxBlocked: [0.05, 0.07, 0.12, 0.16] } }, chapter: { spawnMult: 1.579 } }),
    wing(1, 'pollen', { icon: '🌼', blurb: 'Pollen Puffs. A sneeze scatters your books.', intro: 'Bring a handkerchief.', taunt: 'Bless you. Pay up.', cleared: 'The air clears.',
      shapes: ['pillars', 'scatter', 'reading'], hpBoost: 1.35, eliteShare: 0.65, weights: { bunny: 1, notice: 1.2, patron: 1.2, golem: 0, worm: 0 }, roomEase: { 1: { weights: { snapdragon: 0 } }, 2: { weights: { snapdragon: 0 } } }, enemyTypes: { puff: 14.3, snapdragon: 4.8 }, vines: { cfg: { snare: { every: 6, warn: 1 } } }, chapter: { spawnMult: 1.586 } }),
    wing(2, 'hedgemaze', { icon: '🌿', blurb: 'Hedges close the short ways. Old readers return.', intro: 'The short cut grew over.', taunt: 'Lost? Overdue.', cleared: 'You found the way out.',
      shapes: ['aisles', 'pillars', 'reading', 'parterre'], hpBoost: 1.55, eliteShare: 0.2, weights: { bunny: 1, notice: 1.3, patron: 0.64, worm: 1, golem: 1.1 }, enemyTypes: { snapdragon: 9, puff: 9.9 }, vines: { cfg: { snare: { every: 5, warn: 1 } }, walls: true }, chapter: { spawnMult: 1.598 } }),
    wing(3, 'nightgarden', { icon: '🌙', blurb: 'Vines follow noise. They hold enemies back too.', intro: 'The garden listens at night.', taunt: 'Quiet, you.', cleared: 'Moonset.',
      shapes: ['scatter', 'reading', 'pillars'], hpBoost: 1.35, eliteShare: 0.25, weights: { bunny: 1, notice: 1.1, patron: 0.74, golem: 0.63, worm: 0.66 }, enemyTypes: { puff: 9, snapdragon: 7.5, hog: 8, mantis: 7 }, vines: { cfg: { snare: { every: 5, warn: 1 } }, steer: true }, unlockShift: 2, chapter: { spawnMult: 1.766 } }),
    wing(4, 'perennial', { icon: '🌹', blurb: 'It comes back until its roots are cut.', intro: "Every spring he sends it out. Every spring it's back.", taunt: 'Returned again. See you next spring.', cleared: 'Pulled up by the roots. One bud left.',
      boss: 'perennial', shapes: ['pillars', 'reading', 'scatter'], hpBoost: 1.35, eliteShare: 0.27, weights: { bunny: 1, patron: 1.6, notice: 1.1, golem: 1.1, worm: 0.3 }, enemyTypes: { puff: 5.3, snapdragon: 3.5, hog: 4.3, mantis: 3.6 }, vines: { cfg: { snare: { every: 5, warn: 1 } } }, unlockShift: 1, chapter: { spawnMult: 2 } }),
  ],
};
