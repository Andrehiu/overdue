// Book 7, The Unwritten (wings 39-43): its chapters as data, added through NEW_BOOKS in story.js. Pure (no DOM).
// The mechanic (the drawn floor and the four monsters) is src/mechanic-ink.js; the chapter-5 boss is src/boss-ghostwriter.js.
// Per wing: `ink` = the floor in that chapter (mechanic-ink.js newRoom; `extra` scales noise reinforcements), `chapter.spawnMult` scales the room budget.
import { CURVE_ACT2 } from './chapters.js';
import { UNWRITTEN_THEME, UNWRITTEN_WING, CHAPTERS as NAMES } from './art/unwritten.js';
import { UNWRITTEN } from './unwritten-enemies.js';
import { INK } from './ink.js';
import { addMonster } from './monsters.js';

const OWN_HP = 1.3;   // the book's own monsters take longer to beat than their base numbers
// Opt-in: only wings that list them in `enemyTypes`. Their step, draw and tell are added by the mechanic. `noScale`: the art's own size.
// A 'typo' spawn is one crew of letters; 'blotling' and 'letter' are never spawned by a wave.
const WAVE = { typo: { cost: 4, unlock: 1, maxGroup: 1 }, pen: { cost: 4, unlock: 1, maxGroup: 1 }, blot: { cost: 4, unlock: 1, maxGroup: 2 }, draft: { cost: 3.5, unlock: 1, maxGroup: 2 } };
const BURST = { typo: ['#e0243c', '#fff8e8'], pen: ['#e0243c', '#ff6b6b'], blot: ['#1a1218', '#e0243c'], blotling: ['#1a1218', '#e0243c'], draft: ['#f6f1e4', '#e0243c'], letter: ['#e0243c', '#fff8e8'] };
export const INK_TYPES = Object.keys(BURST);
for (const type of INK_TYPES) addMonster(type, { def: { ...UNWRITTEN.def[type], hp: type === 'letter' ? UNWRITTEN.def[type].hp : Math.round(UNWRITTEN.def[type].hp * OWN_HP), noScale: true }, ...(WAVE[type] ? { wave: { weight: 1, ...WAVE[type] } } : {}), burst: BURST[type] });

const wing = (i, id, extra) => ({ act: 7, id, name: NAMES[i].name, floorHue: UNWRITTEN_WING.floorHue, rug: UNWRITTEN_WING.rug, gapMult: 0.62, unlockShift: 1, eliteRate: 0.7, early: 0.7, ...extra });

export const UNWRITTEN_BOOK = {
  id: 'unwritten',
  chapter: { rooms: 9, elite: 5, boss: 9, curve: CURVE_ACT2, budgetMult: 1, unlockShift: 0, theme: 'unwritten', mechanic: 'ink', spawnMult: 1 },
  theme: { act: 7, name: 'The Unwritten', short: 'Act VII', blurb: 'The room draws itself around you. Stay quiet and it stays.', colours: UNWRITTEN_THEME },
  wings: [
    wing(0, 'firstpage', { icon: '📄', blurb: 'Blank paper. It draws itself where you walk.', intro: 'Nothing here yet. Walk, and there will be.', taunt: 'Start anywhere.', cleared: 'One page down.',
      shapes: ['scatter', 'pillars', 'reading'], hpBoost: 1.15, eliteShare: 1, weights: { bunny: 1, notice: 1.3, patron: 2.3, golem: 3.3, worm: 0 }, enemyTypes: { blot: 9 }, ink: { cfg: { share: [0.01, 0.015, 0.02, 0.03], every: [4, 3, 2.4, 2] }, extra: 0.6 }, chapter: { spawnMult: 1.43 } }),
    wing(1, 'margins', { icon: '🔤', blurb: 'Typos spell trouble. Noise rubs out the floor.', intro: 'Someone is scribbling in the margin.', taunt: 'You mispelled yourself.', cleared: 'Every letter in its place.',
      shapes: ['pillars', 'scatter', 'reading'], hpBoost: 1.35, eliteShare: 0.65, weights: { bunny: 1, notice: 1.3, patron: 1.2, golem: 0, worm: 0 }, enemyTypes: { typo: 12, blot: 9 }, ink: {}, chapter: { spawnMult: 1.48 } }),
    wing(2, 'crossedout', { icon: '🖊️', blurb: 'Red Pens strike out the floor. Blots hide in it.', intro: 'Line by line, they cross you out.', taunt: 'See me.', cleared: 'Nothing left to correct.',
      shapes: ['reading', 'pillars', 'scatter'], eliteShare: 1, weights: { bunny: 1, notice: 1.2, patron: 0.45, golem: 0.76, worm: 0.7 }, enemyTypes: { typo: 6.2, pen: 6.3, blot: 4.8 }, ink: {}, chapter: { spawnMult: 1.66 } }),
    wing(3, 'roughdraft', { icon: '✏️', blurb: 'The floor goes fast. Holes stop them, not your books.', intro: 'An early draft of you has other plans.', taunt: 'I was here first.', cleared: 'Draft discarded.',
      shapes: ['scatter', 'pillars', 'reading', 'brokenrows', 'askew'], hpBoost: 1.2, eliteShare: 0.75, weights: { bunny: 1, notice: 1.2, patron: 0.65, golem: 0.76, worm: 0.38 }, enemyTypes: { draft: 4.6, typo: 4.7, pen: 4.3, blot: 3.8 }, ink: { rate: INK.roughRate }, gapMult: 0.7, chapter: { spawnMult: 1.675 } }),
    wing(4, 'ghostwriter', { icon: '👻', blurb: 'He wrote every author you beat.', intro: 'Somebody has been writing all of this.', taunt: 'The last line is mine.', cleared: 'The page is yours.',
      boss: 'ghostwriter', crowd: 14, shapes: ['pillars', 'reading', 'scatter'], eliteShare: 0.85, weights: { bunny: 1, notice: 1.3, patron: 1, golem: 0.68, worm: 0.35 }, enemyTypes: { typo: 4.5, pen: 4, blot: 3.5, draft: 2.6 }, ink: {}, unlockShift: 2, chapter: { spawnMult: 1.92 } }),
  ],
};
