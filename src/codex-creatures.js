// The creatures of the Codex's Field Notes, and when one counts as met. Pure (no DOM), unit-tested in test/codex-creatures.test.js.
// A book's creatures are listed only once the book is built. `type` is the name the game spawns it by (`enemy:<type>` in codex.seen).
import { wingsOf } from './books.js';
import { WINGS } from './story.js';

const c = (book, type, icon, name, how) => ({ book, type, id: `enemy:${type}`, icon, name, how });
export const CREATURES = [
  c('nightshift', 'bunny', '🐰', 'Dust Bunny', 'Hops after you.'),
  c('nightshift', 'notice', '📄', 'Overdue Notice', 'Fast, zig-zagging paperwork.'),
  c('nightshift', 'patron', '📢', 'Loud Patron', 'Keeps away and shouts sound rings. Dash through them.'),
  c('nightshift', 'worm', '🐛', 'Bookworm', 'A chain. Shoot the head and the next segment takes over.'),
  c('nightshift', 'golem', '🗿', 'Late Fee Golem', 'Tanky, bursts into fines.'),
  c('sunken', 'eel', '🐍', 'Ink Eel', 'Swims under the water, then surfaces and spits a fan of pages. Only hittable while it is up.'),
  c('sunken', 'boat', '⛵', 'Paper Boat', 'Drifts on the water and drops an Overdue Notice on the walkway every few seconds. Fragile.'),
  c('horror', 'squeaker', '🐭', 'Squeaker', 'Walk around it: stepped on or hit, it squeals and gives you away.'),
  c('horror', 'longarm', '✋', 'Long Arm', 'Step out of its grabbing line when it warns you.'),
  c('horror', 'whisperer', '🤫', 'Whisperer', 'Beat it before it fills up, or it shouts.'),
  c('western', 'tumble', '🌾', 'Tumblepage', 'Hit it while it is small: it grows as it rolls with the wind.'),
  c('western', 'rattler', '🐍', 'Rattlespine', 'When it rattles, step off the line it is about to strike.'),
  c('western', 'dust', '🧥', 'Dust Jacket', 'Stay out of the dust cloud it kicks up, which hides enemies.'),
  c('western', 'vulture', '🦅', 'Paper Vulture', 'Pick up your fines before it dives, or beat it to get them back.'),
  c('conservatory', 'snapdragon', '🌺', 'Snapdragon', 'Dodge its bite, then hit it while it is stuck open.'),
  c('conservatory', 'puff', '🌼', 'Pollen Puff', 'Pop it from a distance: its cloud makes you sneeze and scatters your throws.'),
  c('conservatory', 'hog', '🦔', 'Hedge Hog', 'Get out of its rolling line, then hit it while it is dizzy.'),
  c('conservatory', 'mantis', '🦗', 'Mantiscript', 'A flat page that twitches is about to strike: keep your distance.'),
  c('clockwork', 'tick', '⏱️', 'Tick', 'If it lands on your back, DASH to throw it off before the count ends.'),
  c('clockwork', 'shark', '🦈', 'Card Shark', 'Step off its leaping line, then hit it while it is stuck.'),
  c('clockwork', 'crab', '🦀', 'Qwerty Crab', 'Slip through the gap in the row of letters it types.'),
  c('clockwork', 'cuckoo', '🐦', 'Cuckoo', 'It can only be hit while it is open and shouting.'),
  c('unwritten', 'typo', '🔤', 'Typo', 'Loose letters are harmless. Hit one before their word is done.'),
  c('unwritten', 'pen', '🖊️', 'Red Pen', 'Step off its line: what it crosses out is gone.'),
  c('unwritten', 'blot', '⚫', 'Blot', 'Splits into three small ones that hide in their ink.'),
  c('unwritten', 'draft', '📝', 'First Draft', 'It copies what you just did. Get out of the line it shows.'),
];

// Every wing has these unless its weights leave one out; the rest appear only where a wing asks for them.
const COMMON = ['bunny', 'notice', 'patron', 'worm', 'golem'];
const FLOOR = { squeaker: 'squeakers', longarm: 'arms' };   // The Horror's floor and shelf creatures are not in a room's spawn list
const inWing = (def, type) => (FLOOR[type] ? def.horror?.[FLOOR[type]] > 0
  : COMMON.includes(type) ? def.weights?.[type] !== 0 : def.enemyTypes?.[type] > 0);
/** The wings of this creature's book where it appears. */
export const appearsIn = (creature, books) => wingsOf(books.find((b) => b.id === creature.book)).filter((w) => WINGS[w - 1] && inWing(WINGS[w - 1], creature.type));
/** Seen spawning, or the save has a best room in a wing where it appears. Reads only. */
export const isMet = (creature, books, seen, best) => seen.has(creature.id) || appearsIn(creature, books).some((w) => best?.[w] > 0);
