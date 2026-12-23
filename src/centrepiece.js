// Which centrepiece lies in the middle of a story room (src/art/centrepieces.js draws it). Pure (no DOM), unit-tested.
// Each book has its own list; rooms walk through it in order, so two neighbouring rooms never match and some have none.
// Endless mode never asks: it keeps the rug.
import { bookOf } from './books.js';

const NONE = null;
export const PIECES = {
  nightshift: ['rug', 'desk', 'mat', 'rug', NONE],
  sunken: ['compass', 'grate', NONE, 'waves'],
  horror: ['ring', 'boards', NONE, 'chair'],
  western: ['cowhide', 'wheels', NONE, 'table'],
  conservatory: ['pond', 'roots', NONE, 'stones'],
  clockwork: ['dial', 'rails', NONE, 'plate'],
  unwritten: ['sketch', 'coffee', NONE, 'plan'],
};

/** The centrepiece of a story room, or null for a bare floor. In books 3 to 7 the boss room is bare: the boss is the centrepiece. */
export function pieceFor(wing, room, rooms) {
  const book = bookOf(wing), list = PIECES[book?.id];
  if (!list) return 'rug';
  const at = (n) => list[(wing - book.main[0] + n - 1) % list.length];
  if (room < rooms || !(book.main[0] > 18)) return at(room) === NONE && room === rooms - 1 && book.main[0] > 18 ? at(room + 1) : at(room);
  return NONE;
}
