// The story's opening and the letter: the lines on the library cards in the back of the seven books (words: docs/plans/story.md).
// Pure module (no DOM), unit-tested in test/letter.test.js. Screens: src/letter-screen.js; the card itself: src/art/library-card.js.
import { BOOKS, bookOf } from './books.js';
import { isBookFinished } from './book-progress.js';

/** The opening: three pictures (src/art/opening.js), at most two short lines each. */
export const OPENING = ['Every night, seven books wake up.', 'Nobody has ever borrowed them. They’ve noticed.', 'You work the night shift. Put them back to sleep.'];
/** One line per book, written on the card in its back when its last chapter is cleared. In shelf order they are one letter. */
export const LETTER = {
  nightshift: 'I wrote a book and signed it. They put it in the returns bin.',
  sunken: 'So I hid the next one under another name. It sank.',
  horror: 'I read one out loud. Somebody said SHHH!',
  western: 'After that, I struck first.',
  conservatory: 'Every spring I sent them out. Every spring they came back.',
  clockwork: 'Then it felt too late.',
  unwritten: 'So I wrote someone who works nights, and opens every book.',
};
// Ids in the tips store (overdue.tips.v1). All start with "story-": Reset progress clears them (the story is told again); Settings' "Show tips again" keeps them.
export const OPENING_FLAG = 'story-opening', ENDING_FLAG = 'story-ending';   // the ending marks ENDING_FLAG once its last line was shown: from then on the letter is signed
export const isStoryFlag = (id) => typeof id === 'string' && id.startsWith('story-');

/** True = the opening comes before this chapter. Never in Endless, for a shift that was waiting, or a second time. */
export const openingDue = ({ story = false, resume = false, seen = [] } = {}) => story && !resume && !seen.includes(OPENING_FLAG);
/** The book whose card is shown now, or null: its fifth chapter was cleared for the first time and the book is finished. */
export function cardDue({ story = false, wing = 0, first = false, progress = {} } = {}) {
  const book = story && first ? bookOf(wing) : null;
  return book && book.main.includes(wing) && isBookFinished(progress, book.id) ? book.id : null;
}
/** His name stands under it only once the ending has told it. */
export const isSigned = (progress, seen = []) => isBookFinished(progress, 'unwritten') && seen.includes(ENDING_FLAG);
/** The Unwritten is finished and the ending was never seen (closed before the stamp, or finished before 2.1.0): its open book offers it. */
export const endingPending = (progress, seen = []) => isBookFinished(progress, 'unwritten') && !seen.includes(ENDING_FLAG);
export const ENDING_OFFER = 'He’s still holding out a book.';
/** The card in the back of this book, or null while the book isn't finished. */
export const cardOf = (progress, bookId, seen = []) => (LETTER[bookId] && isBookFinished(progress, bookId) ? { book: bookId, line: LETTER[bookId], sign: bookId === 'unwritten' && isSigned(progress, seen) } : null);
/** The card's seconds: it slides in, the line writes itself, and a tap puts it away only once the whole line has stood there for `stand`: the last throws of a fight are taps too. */
export const CARD = { arm: 0.45, from: 0.45, write: 1.4, stand: 0.8 };
/** When the whole line is there: by itself, or from the tap (`shown`, or null) that completed it. */
export const cardFull = (shown = null, moves = true) => Math.min(shown ?? Infinity, moves ? CARD.from + CARD.write : 0);
/** A tap t seconds into the card: null (nothing), 'show' (the rest of the line at once) or 'close'. */
export function cardTap(t, shown = null, moves = true) {
  const full = cardFull(shown, moves);
  if (t < CARD.arm) return null;
  return t < full ? 'show' : t >= full + CARD.stand ? 'close' : null;
}
/** The letter for the Codex: every book in order, with its line once earned. */
export const letterRows = (progress) => BOOKS.map((b) => ({ id: b.id, book: b.name, line: isBookFinished(progress, b.id) ? LETTER[b.id] : null }));
