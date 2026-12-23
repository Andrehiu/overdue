// What stopped you, by its shown name, for the end screen. `src` is the id of the last heart's source (game.lastHit). Pure; nothing is saved.
import { CREATURES } from './codex-creatures.js';

const NAMES = Object.fromEntries(CREATURES.map((c) => [c.type, c.name]));
const OTHER = { tether: 'Bound Together', stamp: 'A date stamp', ring: 'A sound ring', quiet: 'The Quiet One', duel: 'The duel', 'page:eel': NAMES.eel, 'page:elite': 'An elite’s page', 'page:elite-burst': 'An elite’s page' };

/** `boss`: the shown name of the room's boss when the heart was lost ('' outside boss rooms). '' = nothing to say. */
export function stoppedBy(src, boss = '', elite = false) {
  if (!src) return '';
  if (NAMES[src]) return elite ? `Elite ${NAMES[src]}` : NAMES[src];
  if (OTHER[src] && !(boss && src === 'ring')) return OTHER[src];
  if (boss) return boss;   // boss attacks, their pages, roots, letters
  return src.startsWith('page:') ? 'A flying page' : '';
}
