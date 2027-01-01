// "How this book works": two pages per book, the first time a player starts a room of it (the screen: src/page-screen.js, the pictures: src/page-pics.js).
// Pure module (no DOM), unit-tested in test/book-pages.test.js. The words must stay true to the rules: upgrades.js (shhhCd), noise-tide.js, quiet-one.js, duel.js, vines.js, gears.js, ink.js.
import { bookOf } from './books.js';

/** Per book: the left page (what happens), the right page (what you do). tag = the corner label, pic = a key of PICS. */
export const BOOK_PAGES = {
  nightshift: [{ tag: 'Move', pic: '1a', text: 'Your books fly by themselves. Keep moving and clear the room.' }, { tag: 'SHHH!', pic: '1b', text: 'SHHH! pushes them back. Wait a moment and it is ready again.' }],
  sunken: [{ tag: 'Loud', pic: '2a', text: 'Water rises to the green arrows, faster when loud. It slows you.' }, { tag: 'SHHH!', pic: '2b', text: 'Each SHHH! lets the water down one mark.' }],
  horror: [{ tag: 'Loud', pic: '3a', text: 'The Quiet One hunts by sound. Even SHHH! calls it.' }, { tag: 'Quiet', pic: '3b', text: 'Nothing can kill it. Go quiet and walk away.' }],
  western: [{ tag: 'Wait', pic: '4a', text: 'The bell rings: a duel! Watch his hand, and wait.' }, { tag: 'Now!', pic: '4b', text: 'His hand drops? Tap DRAW to clear the room.' }],
  conservatory: [{ tag: 'Loud', pic: '5a', text: 'Vines close your path, and grow faster when you are loud.' }, { tag: 'Throw', pic: '5b', text: 'Your books cut them. Throw to get through.' }],
  clockwork: [{ tag: 'Loud', pic: '6a', text: 'The floor turns and carries you. Loud makes it faster.' }, { tag: 'SHHH!', pic: '6b', text: 'SHHH! makes it turn the other way.' }],
  unwritten: [{ tag: 'Loud', pic: '7a', text: 'Loud rubs out the floor. Red lines go next.' }, { tag: 'SHHH!', pic: '7b', text: 'SHHH! draws the floor back around you.' }],
};
/** The id in the tips store (overdue.tips.v1) once a book's pages were read. */
export const pagesFlag = (book) => `pages-${book}`;

/**
 * Which book's pages this room opens with, or null.
 * room = { story, wing, guide (the guided first room), boss, special (a special room), back (a waiting shift, back on the Paused screen), mechanic (this wing's), seen: [tip ids] }
 * A room that must not be covered leaves the pages for the next one.
 */
export function pagesDue({ story = false, wing = 0, guide = false, boss = false, special = false, back = false, mechanic = null, seen = [] } = {}) {
  const book = story ? bookOf(wing) : null;
  if (!book || !BOOK_PAGES[book.id] || guide || boss || special || back) return null;
  if (book.id !== 'nightshift' && !mechanic) return null;   // a lost chapter without the book's rule
  return seen.includes(pagesFlag(book.id)) ? null : book.id;
}
