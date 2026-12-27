// Book 3, The Horror (wings 19-23): its chapters as data, added through NEW_BOOKS in story.js. Pure (no DOM).
// The mechanic (The Quiet One and the floor monsters) is src/mechanic-quiet-one.js; the chapter-5 boss is src/mort.js + src/boss-mort.js.
// Per wing: `chapter.spawnMult` scales the room budget (books are compared within themselves, not against the wing before them),
// `horror` says what lies on the floor and in the shelves of each room.
import { CURVE_ACT2 } from './chapters.js';
import { HORROR_THEME, HORROR_WING, CHAPTERS as NAMES } from './art/horror.js';
import { addMonster } from './monsters.js';
import { WHISPERER } from './horror-enemies.js';

// The Whisperer arrives with the waves (opt-in: only wings that list it in `enemyTypes`); its step, draw and tell are added by the mechanic.
addMonster('whisperer', { def: { r: WHISPERER.r, hp: 6, speed: WHISPERER.speed, score: 160, noScale: true }, wave: { cost: 3, unlock: 1, weight: 1, maxGroup: 1 }, burst: ['#ffd0d4', '#e8364f'] });

const wing = (i, id, extra) => ({ act: 3, id, name: NAMES[i], floorHue: HORROR_WING.floorHue, rug: HORROR_WING.rug, gapMult: 0.62, eliteRate: 0.7, early: 0.7, ...extra });

export const HORROR = {
  id: 'horror',
  chapter: { rooms: 9, elite: 5, boss: 9, curve: CURVE_ACT2, budgetMult: 1, unlockShift: 0, theme: 'horror', mechanic: 'quiet-one', spawnMult: 1 },
  theme: { act: 3, name: 'The Horror', short: 'Book III', blurb: 'Something in the dark hunts by sound. Nothing can kill it.', colours: HORROR_THEME },
  wings: [
    wing(0, 'lightslow', { icon: '🕯️', blurb: 'Stay quiet and it wanders past.', intro: 'Lights low. Something is listening.', taunt: 'Shh. I heard that.', cleared: 'The lamps hold. For now.',
      shapes: ['reading', 'pillars', 'scatter'], eliteShare: 1.4, weights: { bunny: 0.1, notice: 0.13, patron: 0.5, golem: 0, worm: 1.7 }, enemyTypes: { whisperer: 4 }, unlockShift: 0, chapter: { spawnMult: 1.76 }, horror: { squeakers: 0, arms: 1 } }),
    wing(1, 'childrenscorner', { icon: '🐭', blurb: 'The toys on the floor give you away.', intro: "Mind the toys. They squeak.", taunt: 'Play time is never over.', cleared: 'Every last toy, silent.',
      shapes: ['pillars', 'scatter', 'reading'], eliteShare: 1.2, weights: { bunny: 0.1, notice: 0.13, patron: 0.5, golem: 0, worm: 1.7 }, enemyTypes: { whisperer: 4 }, unlockShift: 0, chapter: { spawnMult: 1.77 }, horror: { squeakers: 6, arms: 2 } }),
    wing(2, 'longcorridor', { icon: '🚪', blurb: 'Long aisles, long arms, and every kill is heard.', intro: 'A long way to the far door.', taunt: 'You are nearly there. Nearly.', cleared: 'The corridor ends after all.',
      shapes: ['reading', 'pillars', 'aisles', 'stacks', 'booths'], eliteShare: 0.85, weights: { bunny: 0.1, notice: 0.13, patron: 0.27, golem: 0, worm: 0.9 }, enemyTypes: { whisperer: 3 }, unlockShift: 0, chapter: { spawnMult: 1.775 }, horror: { squeakers: 2, arms: 3 } }),
    wing(3, 'bait', { icon: '🪤', blurb: 'Lead it into the crowd. Its blows do not choose.', intro: 'So hungry for noise. Feed it them.', taunt: 'Come closer. All of you.', cleared: 'Nothing left to feed it.',
      shapes: ['reading', 'pillars', 'scatter'], eliteShare: 1.4, weights: { bunny: 0.1, notice: 0.13, patron: 0.5, golem: 0.2, worm: 1.7 }, enemyTypes: { whisperer: 4 }, unlockShift: 0, chapter: { spawnMult: 1.78 }, horror: { squeakers: 3, arms: 2 } }),
    wing(4, 'author', { icon: '🖋️', blurb: 'Books cannot touch Mort Script. Noise can.', intro: 'The author will see you now.', taunt: 'Nobody listened. So now they scream.', cleared: 'The End. He said it himself.',
      boss: 'mort', crowd: 14, shapes: ['reading', 'pillars', 'scatter'], eliteShare: 1.2, weights: { bunny: 0.19, notice: 0.18, patron: 0.62, golem: 0.17, worm: 0.5 }, enemyTypes: { whisperer: 3.7 }, unlockShift: 1, chapter: { spawnMult: 2.27 }, horror: { squeakers: 3, arms: 3 } }),
  ],
};
