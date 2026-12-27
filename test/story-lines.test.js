import test from 'node:test';
import assert from 'node:assert/strict';
import { CUT, PAGE_LINES, LOST_BEFORE, LOST_AFTER, shiftLine, countShift, shiftCount, isStoryFlag, bossNote } from '../src/story-lines.js';
import { PAGES } from '../src/torn-pages.js';
import { LIBRARIANS } from '../src/librarians.js';
import { WINGS } from '../src/story.js';
import { CHAPTER_BOSSES } from '../src/boss-names.js';
import { normalizeTips } from '../src/upgrades.js';

test('every freed librarian has a Cut line, every torn page a line', () => {
  assert.deepEqual(Object.keys(CUT).sort(), LIBRARIANS.filter((l) => l.book).map((l) => l.id).sort());
  assert.deepEqual(Object.keys(PAGE_LINES).map(Number).sort((a, b) => a - b), Object.values(PAGES).map((p) => p.lost).sort((a, b) => a - b));
});

test('the chapter lines fit their limits', () => {
  for (const w of [1, 10, 18, 23, 28, 33, 38, 43]) { const d = WINGS[w - 1]; assert.ok(d.intro.length <= 60, d.intro); assert.ok(d.taunt.length <= 40 || w === 1, d.taunt); }
  assert.equal(WINGS[0].intro, 'Clock in. Nobody remembers hiring you.');
  assert.equal(WINGS[42].cleared, 'The page is yours.');
});

test('a lost shift: never the same line twice in a row, across both lists and after a save round trip', () => {
  let seen = ['firstrun'], last = '';
  for (let i = 0; i < 30; i++) {
    seen = countShift(seen);
    const r = shiftLine(normalizeTips({ seen }).seen, i > 17);
    assert.notEqual(r.text, last);
    assert.ok((i > 17 ? LOST_AFTER : LOST_BEFORE).some((l) => l.replace('{n}', String(shiftCount(seen))) === r.text), r.text);
    last = r.text; seen = r.seen;
  }
  assert.equal(seen.filter(isStoryFlag).length, 2, 'one count, one "said"');
  assert.equal(seen[0], 'firstrun');
});

test('an older save starts its count from the run log', () => {
  assert.equal(shiftCount(countShift([], 12)), 12);
  assert.equal(shiftCount(countShift(countShift([], 12), 50)), 13);
  assert.equal(shiftCount(countShift([], 0)), 1);
});

test('no spoiler in the Codex before The Unwritten is cleared', () => {
  assert.equal(bossNote(CHAPTER_BOSSES[1], [42]), '“Due, Due and Also Due”');
  assert.match(bossNote(CHAPTER_BOSSES[1], [43]), /one of his made-up names$/);
  assert.doesNotMatch(bossNote(CHAPTER_BOSSES[15], [43]), /made-up/);
});
