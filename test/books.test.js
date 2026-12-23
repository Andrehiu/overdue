// The seven books' lists and helpers (src/books.js). Pure data, no DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { BOOKS, wingsOf, isBuilt, bookOf, chapterOf, isLost, nextChapter, tierOf, countWord, STORY_CAP } = await import('../src/books.js');
const { WINGS } = await import('../src/story.js');

test('seven books hold wings 1-43 exactly once, five main chapters each', () => {
  assert.equal(BOOKS.length, 7);
  const all = BOOKS.flatMap(wingsOf).sort((a, b) => a - b);
  assert.deepEqual(all, Array.from({ length: 43 }, (_, i) => i + 1));
  for (const b of BOOKS) { assert.equal(b.main.length, 5); assert.ok(b.name && b.rule.endsWith('.')); assert.match(b.spine, /^#[0-9a-f]{6}$/); }
  assert.equal(new Set(BOOKS.map((b) => b.id)).size, 7);
  assert.equal(new Set(BOOKS.map((b) => b.spine)).size, 7);
});
test('bookOf, chapterOf, isLost', () => {
  assert.equal(bookOf(4).id, 'nightshift'); assert.equal(bookOf(16).id, 'sunken'); assert.equal(bookOf(19).id, 'horror'); assert.equal(bookOf(44), null);
  assert.equal(chapterOf(4), 3); assert.equal(chapterOf(18), 5); assert.equal(chapterOf(5), null); assert.equal(chapterOf(0), null);
  assert.equal(isLost(5), true); assert.equal(isLost(4), false); assert.equal(isLost(99), false);
});
test('nextChapter follows book order and stops at what is built', () => {
  assert.equal(nextChapter(1), 2); assert.equal(nextChapter(2), 4); assert.equal(nextChapter(5), 7);
  assert.equal(nextChapter(10), 11); assert.equal(nextChapter(9), 10); assert.equal(nextChapter(16), 17);
  assert.equal(nextChapter(18, 18), null); assert.equal(nextChapter(18, 23), 19); assert.equal(nextChapter(43, 43), null); assert.equal(nextChapter(99), null);
});
test('a book is built only when all its wings exist', () => {
  assert.equal(isBuilt(BOOKS[0]), true); assert.equal(isBuilt(BOOKS[1]), true);
  assert.equal(isBuilt(BOOKS[2], 22), false); assert.equal(isBuilt(BOOKS[2], 23), true);
  assert.ok(WINGS.length >= 18);
});
test('tiers: wing - 1 for existing wings, stored for new ones', () => {
  assert.equal(tierOf(1), 0); assert.equal(tierOf(18), 17); assert.equal(tierOf(19), 18); assert.equal(tierOf(43), 42); assert.equal(tierOf(99), null);
  for (let w = 1; w <= 43; w++) assert.ok(Number.isInteger(tierOf(w)), `wing ${w} has a tier`);
});
test('menu texts that name how many books or chapters there are agree with the data', async () => {
  const { NOTICE } = await import('../src/art/shelf.js');
  const { WORDS } = await import('../src/art/finale.js');
  const books = countWord(BOOKS.length), chapters = countWord(BOOKS[0].main.length);
  assert.equal(STORY_CAP, `books of ${chapters} chapters`);
  assert.equal(NOTICE.lines[0][0].toLowerCase(), `${books} books`); assert.match(NOTICE.lines[0][1], new RegExp(`\\b${chapters} chapters`));
  assert.match(WORDS.sub, new RegExp(`\\b${books} books`));
});
