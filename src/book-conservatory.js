// Book 5, The Overgrown Conservatory (wings 29-33): its chapters as data, added through NEW_BOOKS in story.js. Pure (no DOM).
// The mechanic (the vines and the four monsters) is src/mechanic-vines.js; the chapter-5 boss is src/boss-perennial.js.
// Per wing: `vines` = how they grow in that chapter (vines.js opts; `cfg` overrides VINES), `chapter.spawnMult` scales the room budget.
import { CURVE_ACT2 } from './chapters.js';
import { CONSERVATORY_THEME, CONSERVATORY_WING, CHAPTERS as NAMES } from './art/conservatory.js';
import { addMonster } from './monsters.js';

// Opt-in: only wings that list them in `enemyTypes`. Their step, draw and tell are added by the mechanic. `noScale`: the art's own size.
const PLANT_DEF = {
  snapdragon: { r: 15, hp: 6, speed: 1, score: 160 },   // rooted: speed is only there so it can shoot as an elite
  puff: { r: 12, hp: 1, speed: 34, score: 90 },
  hog: { r: 15, hp: 10, speed: 55, score: 220 },
  mantis: { r: 14, hp: 5, speed: 28, score: 170 },
};
const WAVE = { snapdragon: { cost: 3, unlock: 1, maxGroup: 2 }, puff: { cost: 1.5, unlock: 1, maxGroup: 2 }, hog: { cost: 4, unlock: 2, maxGroup: 1 }, mantis: { cost: 2.5, unlock: 2, maxGroup: 2 } };
const BURST = { snapdragon: ['#ff7f8f', '#c8f08a'], puff: ['#fff0b0', '#e8a0c0'], hog: ['#8ecb52', '#f2ffd2'], mantis: ['#f6ecd0', '#c8f08a'] };
for (const type of Object.keys(PLANT_DEF)) addMonster(type, { def: { ...PLANT_DEF[type], noScale: true }, wave: { weight: 1, ...WAVE[type] }, burst: BURST[type] });

const wing = (i, id, extra) => ({ act: 5, id, name: NAMES[i].name, floorHue: CONSERVATORY_WING.floorHue, rug: CONSERVATORY_WING.rug, gapMult: 0.62, unlockShift: 1, ...extra });

export const CONSERVATORY = {
  id: 'conservatory',
  chapter: { rooms: 9, elite: 5, boss: 9, curve: CURVE_ACT2, budgetMult: 1, unlockShift: 0, theme: 'conservatory', mechanic: 'vines', spawnMult: 1 },
  theme: { act: 5, name: 'The Overgrown Conservatory', short: 'Act V', blurb: 'Your books cut the vines. Loud makes them grow.', colours: CONSERVATORY_THEME },
  wings: [
    wing(0, 'glasshouse', { icon: '🌱', blurb: 'Vines creep in from the walls. Throw and they fall.', intro: 'Somebody watered the reference shelves.', taunt: 'Grow up.', cleared: 'Pruned.',
      shapes: ['scatter', 'pillars', 'reading'], weights: { bunny: 1, notice: 1.2, patron: 3.4, golem: 0, worm: 0 }, enemyTypes: { puff: 7.7 }, vines: { cfg: { spawnEvery: 2.4, maxBlocked: [0.05, 0.07, 0.12, 0.16] } }, chapter: { spawnMult: 1.215 } }),
    wing(1, 'pollen', { icon: '🌼', blurb: 'Pollen Puffs. A sneeze scatters your books.', intro: 'Bring a handkerchief.', taunt: 'Bless you. Pay up.', cleared: 'The air clears.',
      shapes: ['pillars', 'scatter', 'reading'], weights: { bunny: 1, notice: 1.1, patron: 1.8, golem: 0, worm: 0 }, enemyTypes: { puff: 11 }, vines: {}, chapter: { spawnMult: 1.22 } }),
    wing(2, 'hedgemaze', { icon: '🌿', blurb: 'Hedges close the short ways. Old readers return.', intro: 'The short cut grew over.', taunt: 'Lost? Overdue.', cleared: 'You found the way out.',
      shapes: ['aisles', 'pillars', 'reading'], weights: { bunny: 1, notice: 1.1, patron: 1.3, golem: 1.3, worm: 1.4 }, enemyTypes: { snapdragon: 5.8, puff: 6.5 }, vines: { walls: true }, chapter: { spawnMult: 1.23 } }),
    wing(3, 'nightgarden', { icon: '🌙', blurb: 'Vines follow noise. They hold monsters back too.', intro: 'The garden listens at night.', taunt: 'Quiet, you.', cleared: 'Moonset.',
      shapes: ['scatter', 'reading', 'pillars'], weights: { bunny: 1, notice: 1, patron: 2.4, golem: 0.7, worm: 0.75 }, enemyTypes: { puff: 5, snapdragon: 3.5, hog: 3, mantis: 3.2 }, vines: { steer: true }, unlockShift: 2, chapter: { spawnMult: 1.36 } }),
    wing(4, 'perennial', { icon: '🌹', blurb: 'It comes back until its roots are cut.', intro: 'Every spring it is back. So is its fine.', taunt: 'See you next spring.', cleared: 'Pulled up by the roots.',
      boss: 'perennial', shapes: ['pillars', 'reading', 'scatter'], weights: { bunny: 1, notice: 1, patron: 3, golem: 1.2, worm: 0.35 }, enemyTypes: { puff: 3.9, snapdragon: 2.6, hog: 2.4, mantis: 2.7 }, vines: {}, unlockShift: 1, chapter: { spawnMult: 1.55 } }),
  ],
};
