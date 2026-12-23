// Who waits at the end of chapters 1-4 of every book: an author name and the book they wrote, to fit the look and the attack.
// Their one-line taunt is the wing's own `taunt` (src/story.js, src/book-*.js). Pure data. Nothing here is saved; endless and
// the lost chapters keep the old names in src/catalogue.js. Chapter 5 bosses name themselves (src/boss-*.js).
// Limits (test/boss-names.test.js): name 22 characters, book 28, taunt 40. No real people, no brands.
export const CHAPTER_BOSSES = {
  1: { name: 'Stella Stampwell', book: 'Due, Due and Also Due' },   // The Night Shift: a ledger that stamps DUE
  2: { name: 'Auntie Bedtime', book: 'Once Upon a Fine' },
  4: { name: 'Prof. Ibid Footnote', book: 'See Above, Volume Nine' },
  7: { name: 'Miss Dee Deadline', book: 'Due Tomorrow, Said Today' },
  11: { name: 'Soggy Bottomley', book: 'Water Damage: A Love Story' },   // The Sunken Stacks: swollen, dives and comes up beside you
  13: { name: 'Barnaby Barnacle', book: 'Stuck on You, and Others' },
  15: { name: 'The Harbourmaster', book: 'No Mooring, No Excuses' },   // his own boss: the name stays
  17: { name: 'Commodore Backwash', book: 'What the Tide Returned' },
  19: { name: 'Hush Wickworth', book: 'Who Blew Out the Lamp?' },   // The Horror: stitched shut, listens, snaps
  20: { name: 'Nanny Nightlight', book: "The Squeaky Toy's Revenge" },
  21: { name: 'Farrah Waydoor', book: 'Nearly There, and Others' },
  22: { name: 'Gnash Quietly', book: 'Dinner Makes a Noise' },
  24: { name: 'Sheriff Dusty Pages', book: 'Three Shots, One Comma' },   // The Western: a hat, a holster, three shots down a line
  25: { name: 'Ace Upsleeve', book: 'Full House, Empty Shelf' },
  26: { name: 'Conductor Cass Boose', book: 'Fares, Fines and Smoke' },
  27: { name: 'Bounty Bill Overleaf', book: 'Alive, Preferably on Time' },
  29: { name: 'Fern Overgrown', book: 'Please Do Water the Books' },   // The Overgrown Conservatory: flowers, roots, three vines
  30: { name: 'Hayley Fever', book: 'Achoo: A Life in Tissues' },
  31: { name: 'Hedley Wrongturn', book: 'Left, Left and Lost' },
  32: { name: 'Belle A. Donna', book: 'Things That Bloom at Two' },
  34: { name: 'Alma Clock', book: 'Snooze, and Other Crimes' },   // The Clockwork Archive: an alarm clock that winds up and rides round
  35: { name: 'Cardinal Index', book: 'Filed Alive, A to Z' },
  36: { name: 'Carrie Return', book: 'Sixty Words a Minute' },
  37: { name: 'Isabelle Tolls', book: 'For Whom? For You' },
  39: { name: 'Blank Frank', book: 'Untitled (Final) (2)' },   // The Unwritten: a pencil draft that rubs out the floor
  40: { name: 'Marge N. Notes', book: 'Wide Ruled, Poorly Kept' },
  41: { name: 'Rhea Daction', book: 'Mostly Struck Through' },
  42: { name: 'Ira Sure', book: 'The Version Before You' },
};
/** { name, book } for a wing that has its own, else null. */
export const chapterBoss = (wing) => CHAPTER_BOSSES[wing] || null;
/** How many of them are rogue authors (the Harbourmaster is not): the title's count adds them to the ten in the catalogue. */
export const CHAPTER_AUTHORS = Object.values(CHAPTER_BOSSES).filter((b) => b.name !== 'The Harbourmaster').length;
