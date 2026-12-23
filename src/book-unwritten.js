// Book 7, The Unwritten (wings 39-43): its chapters as data, added through NEW_BOOKS in story.js. Pure (no DOM).
// The mechanic (the drawn floor and the four monsters) is src/mechanic-ink.js; the chapter-5 boss is src/boss-ghostwriter.js.
// Per wing: `ink` = the floor in that chapter (mechanic-ink.js newRoom; `extra` scales noise reinforcements), `chapter.spawnMult` scales the room budget.
import { CURVE_ACT2 } from './chapters.js';
import { UNWRITTEN_THEME, UNWRITTEN_WING, CHAPTERS as NAMES } from './art/unwritten.js';
import { UNWRITTEN } from './unwritten-enemies.js';
import { INK } from './ink.js';
import { addMonster } from './monsters.js';

// Opt-in: only wings that list them in `enemyTypes`. Their step, draw and tell are added by the mechanic. `noScale`: the art's own size.
// A 'typo' spawn is one crew of letters; 'blotling' and 'letter' are never spawned by a wave.
const WAVE = { typo: { cost: 4, unlock: 1, maxGroup: 1 }, pen: { cost: 4, unlock: 1, maxGroup: 1 }, blot: { cost: 4, unlock: 1, maxGroup: 2 }, draft: { cost: 3.5, unlock: 1, maxGroup: 2 } };
const BURST = { typo: ['#e0243c', '#fff8e8'], pen: ['#e0243c', '#ff6b6b'], blot: ['#1a1218', '#e0243c'], blotling: ['#1a1218', '#e0243c'], draft: ['#f6f1e4', '#e0243c'], letter: ['#e0243c', '#fff8e8'] };
export const INK_TYPES = Object.keys(BURST);
for (const type of INK_TYPES) addMonster(type, { def: { ...UNWRITTEN.def[type], noScale: true }, ...(WAVE[type] ? { wave: { weight: 1, ...WAVE[type] } } : {}), burst: BURST[type] });

const wing = (i, id, extra) => ({ act: 7, id, name: NAMES[i].name, floorHue: UNWRITTEN_WING.floorHue, rug: UNWRITTEN_WING.rug, gapMult: 0.62, unlockShift: 1, ...extra });

export const UNWRITTEN_BOOK = {
  id: 'unwritten',
  chapter: { rooms: 9, elite: 5, boss: 9, curve: CURVE_ACT2, budgetMult: 1, unlockShift: 0, theme: 'unwritten', mechanic: 'ink', spawnMult: 1 },
  theme: { act: 7, name: 'The Unwritten', short: 'Act VII', blurb: 'The room draws itself around you. Stay quiet and it stays.', colours: UNWRITTEN_THEME },
  wings: [
    wing(0, 'firstpage', { icon: '📄', blurb: 'Blank paper. It draws itself where you walk.', intro: 'Nothing here yet. Walk, and there will be.', taunt: 'Start anywhere.', cleared: 'One page down.',
      shapes: ['scatter', 'pillars', 'reading'], weights: { bunny: 1.3, patron: 1.2, golem: 0.8, worm: 0 }, ink: { cfg: { share: [0.01, 0.015, 0.02, 0.03], every: [4, 3, 2.4, 2] }, extra: 0.6 }, chapter: { spawnMult: 1.1 } }),
    wing(1, 'margins', { icon: '🔤', blurb: 'Typos spell trouble. Noise rubs out the floor.', intro: 'Someone is scribbling in the margin.', taunt: 'You mispelled yourself.', cleared: 'Every letter in its place.',
      shapes: ['pillars', 'scatter', 'reading'], weights: { bunny: 1.1, patron: 0.3, golem: 0, worm: 0 }, enemyTypes: { typo: 0.7 }, ink: {}, chapter: { spawnMult: 1.14 } }),
    wing(2, 'crossedout', { icon: '🖊️', blurb: 'Red Pens strike out the floor. Blots hide in it.', intro: 'Line by line, they cross you out.', taunt: 'See me.', cleared: 'Nothing left to correct.',
      shapes: ['reading', 'pillars', 'scatter'], weights: { bunny: 2, patron: 0.6, golem: 0.4, worm: 0.3 }, enemyTypes: { typo: 0.4, pen: 0.5, blot: 0.5 }, ink: {}, chapter: { spawnMult: 1.28 } }),
    wing(3, 'roughdraft', { icon: '✏️', blurb: 'The floor goes fast. Holes stop them, not your books.', intro: 'An early draft of you has other plans.', taunt: 'I was here first.', cleared: 'Draft discarded.',
      shapes: ['scatter', 'pillars', 'reading'], weights: { bunny: 1.2, patron: 0.9, golem: 0.5, worm: 0.3 }, enemyTypes: { draft: 0.4, typo: 0.3, pen: 0.2, blot: 0.2 }, ink: { rate: INK.roughRate }, gapMult: 0.7, chapter: { spawnMult: 1.29 } }),
    wing(4, 'ghostwriter', { icon: '👻', blurb: 'He wrote every author you beat.', intro: 'Somebody has been writing all of this.', taunt: 'The last line is mine.', cleared: 'The page is yours.',
      boss: 'ghostwriter', crowd: 14, shapes: ['pillars', 'reading', 'scatter'], weights: { bunny: 1, patron: 0.3, golem: 0.3, worm: 0.2 }, enemyTypes: { typo: 0.25, pen: 0.2, blot: 0.25, draft: 0.2 }, ink: {}, unlockShift: 2, chapter: { spawnMult: 1.48 } }),
  ],
};
