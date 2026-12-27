// Telling the player about the library: once on the end screen, a dot until the Library tab was opened. And what shut rooms, snacks and outfits say.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LIBRARY_FLAG, isRoomFlag, roomNews, roomFlagsNow, roomOpenedBy } from '../src/room-news.js';
import { lockedLines, snackWaits, ROOMS, PRICES } from '../src/library.js';
import { outfitNote } from '../src/wardrobe.js';
import { normalizeProgress } from '../src/meta.js';
import { bookById } from '../src/books.js';
import { isLibrarianFlag } from '../src/librarian-news.js';
import { isStoryFlag } from '../src/letter.js';

const done = (...books) => normalizeProgress({ fines: 0, cleared: books.flatMap((b) => bookById(b).main) });
const open = (p, seen) => [...new Set([...seen, ...roomFlagsNow(p)])];

test('an updating player gets the dot once, with or without a finished book', () => {
  for (const p of [done(), done('nightshift'), done('nightshift', 'sunken', 'horror')]) {
    assert.equal(roomNews(p, ['firstrun', 'whatsnew-2.0.0']), true);
    assert.equal(roomNews(p, open(p, ['firstrun'])), false);
  }
});
test('a brand-new player gets it with the first finished book, and again with each next room', () => {
  let seen = [LIBRARY_FLAG]; assert.equal(roomNews(done(), seen), false);
  const steps = [done('nightshift'), done('nightshift', 'sunken'), done('nightshift', 'sunken', 'horror')];
  for (const p of steps) { assert.equal(roomNews(p, seen), true); seen = open(p, seen); assert.equal(roomNews(p, seen), false); }
  assert.equal(roomNews(done('nightshift', 'sunken', 'horror', 'western'), seen), false, 'the Western opens no room');
});
test('the flags are their own: no librarian or story flag, and only the rooms\' are cleared by Reset progress', () => {
  const flags = roomFlagsNow(done('nightshift', 'sunken', 'horror')); assert.equal(flags.length, 4);
  for (const f of flags) assert.ok(!isLibrarianFlag(f) && !isStoryFlag(f));
  assert.deepEqual(flags.filter(isRoomFlag).length, 3); assert.ok(!isRoomFlag(LIBRARY_FLAG));
});
test('the end screen names the room only on the first clear that finishes its book, in any order', () => {
  const main = bookById('nightshift').main, last = main.at(-1);
  assert.equal(roomOpenedBy(done('nightshift'), last, true)?.id, 'cafe');
  assert.equal(roomOpenedBy(done('nightshift'), main[1], true)?.id, 'cafe', 'the missing chapter was cleared last');
  assert.equal(roomOpenedBy(done('nightshift'), last, false), null, 'a replay');
  assert.equal(roomOpenedBy(normalizeProgress({ cleared: main.slice(0, 4) }), main[3], true), null, 'not finished yet');
  assert.equal(roomOpenedBy(done('nightshift'), bookById('nightshift').lost[0], true), null, 'a lost chapter after the end');
  assert.equal(roomOpenedBy(done('western'), bookById('western').main.at(-1), true), null);
});
test('a shut room says what opens it, what the first step gives and what it costs', () => {
  for (const r of ROOMS) {
    const [how, what] = lockedLines(r.id);
    assert.ok(how.includes(bookById(r.book).name)); assert.ok(what.includes(PRICES[r.id][0].toLocaleString('en-US'))); assert.ok(what.includes(r.steps[0].split(':')[0]));
  }
  assert.equal(lockedLines('cafe')[1], 'Then 750 🪙: Night tea, +1 Reroll');
});
test('a snack that the waiting shift does not carry counts from the next shift', () => {
  assert.equal(snackWaits(null, 'biscuit'), false, 'no shift waits');
  assert.equal(snackWaits({ game: { snack: 'tea' } }, 'biscuit'), true); assert.equal(snackWaits({ game: { snack: 'tea' } }, 'tea'), false);
  assert.equal(snackWaits({ game: { snack: null } }, 'tea'), true, 'started before the Café'); assert.equal(snackWaits({ game: {} }, 'tea'), true);
  assert.equal(snackWaits({ game: { snack: 'tea' } }, null), false);
});
test('an outfit says who wears it while someone else works tonight', () => {
  assert.equal(outfitNote('sheriff', 'courier'), ''); assert.equal(outfitNote('comic', 'cat'), '', 'every librarian throws the books');
  assert.match(outfitNote('sheriff', 'cat'), /Only the Book Courier/); assert.match(outfitNote('courier', 'janitor'), /Only the Book Courier/);
});
