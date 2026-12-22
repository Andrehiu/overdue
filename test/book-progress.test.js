// What old and new saves have open under the books (src/book-progress.js). Saves in test/fixtures/saves are made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { normalizeBooks, isOpen, isBookOpen, isBookFinished, openWings, afterClear, addPage, addLibrarian, continueChapter } = await import('../src/book-progress.js');
const { normalizeProgress } = await import('../src/meta.js');
const { encodeBackup, decodeBackup } = await import('../src/backup.js');
const { WINGS } = await import('../src/story.js');

const save = (name) => JSON.parse(readFileSync(new URL(`./fixtures/saves/${name}.json`, import.meta.url), 'utf8'));
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
/** What the game would hold after loading: the old normaliser, then the books. */
const load = (raw) => ({ ...normalizeProgress(raw), books: normalizeBooks(raw) });
const open = (p, count = 18) => openWings(p, count);

test('new player: only wing 1, Continue starts it', () => {
  const p = load(save('new-player'));
  assert.deepEqual(open(p), [1]); assert.equal(continueChapter(p, 18), 1);
  assert.equal(isBookOpen(p, 'nightshift'), true); assert.equal(isBookOpen(p, 'sunken'), false); assert.equal(isBookFinished(p, 'nightshift'), false);
});
test('mid Act I: nothing is lost, and the next main chapter is offered', () => {
  const p = load(save('mid-act1'));
  assert.deepEqual(open(p), range(1, 7));   // 1-6 as before; 7 (chapter 4) because chapter 3 is cleared
  assert.equal(continueChapter(p, 18), 7);
});
test('wing 10 cleared opens The Sunken Stacks', () => {
  const p = load(save('wing10-cleared'));
  assert.deepEqual(open(p), range(1, 11));
  assert.equal(isBookFinished(p, 'nightshift'), true); assert.equal(isBookOpen(p, 'sunken'), true); assert.equal(continueChapter(p, 18), 11);
});
test('all 18 cleared: everything stays open, and The Horror opens as soon as it is built', () => {
  const p = load(save('all-18-cleared'));
  assert.deepEqual(open(p), range(1, 18));
  assert.equal(isBookOpen(p, 'horror', 18), false); assert.equal(continueChapter(p, 18), 18);
  assert.equal(isOpen(p, 19, 23), true); assert.equal(isOpen(p, 20, 23), false); assert.equal(isBookOpen(p, 'horror', 23), true); assert.equal(continueChapter(p, 23), 19);
  assert.equal(isOpen(p, 19, 19), false, 'a half-built book stays shut');
});
// The privacy scan bans committed backup codes, so the fixture holds the made-up save plus the checksum and length of the code
// today's game makes from it. Rebuilding it byte for byte proves this is the same code a player could have copied today.
test("today's backup code restores with everything it had open", () => {
  const f = save('backup');
  const code = encodeBackup(f.keys);
  assert.equal(code.length, f.length);
  assert.ok(code.endsWith(`.${f.checksum}`), 'the backup format changed: codes copied before this change may not restore');
  const r = decodeBackup(code);
  assert.equal(r.ok, true);
  const p = load(JSON.parse(r.keys['overdue.progress.v1']));
  assert.equal(p.books.opened, 8);
  assert.deepEqual(open(p), [...range(1, 8), 10]);   // 10 (chapter 5) because chapter 4 (wing 7) is cleared
});
test('every old save keeps every wing it could play', () => {
  for (let unlocked = 1; unlocked <= 18; unlocked++) for (const cleared of [[], range(1, unlocked - 1), [unlocked]]) {
    const old = normalizeProgress({ unlocked, cleared });
    const p = load({ unlocked, cleared });
    for (const w of [...range(1, old.unlocked), ...old.cleared]) assert.equal(isOpen(p, w, 18), true, `unlocked ${unlocked}, wing ${w}`);
  }
});
test('the snapshot is taken once: clearing chapter 3 does not open lost chapter 5', () => {
  let p = load({ unlocked: 4, cleared: [1, 2, 3] });
  assert.equal(p.books.opened, 4);
  p = afterClear(p, 4);
  p = load(p);   // next app start: the old normaliser raises `unlocked` to 5
  assert.equal(p.unlocked, 5);
  assert.equal(p.books.opened, 4);
  assert.equal(isOpen(p, 5, 18), false); assert.equal(isOpen(p, 7, 18), true);
});
test('afterClear on a save without books snapshots before adding the clear', () => {
  const p = afterClear({ unlocked: 4, cleared: [1, 2] }, 4);
  assert.equal(p.books.opened, 4); assert.deepEqual(p.cleared, [1, 2, 4]);
});
test('a lost chapter opens by its torn page; librarians are kept once', () => {
  let p = load({});
  assert.equal(isOpen(p, 5, 18), false);
  p = addPage(p, 5); p = addPage(p, 5); p = addPage(p, 4); p = addPage(p, 99);
  assert.deepEqual(p.books.pages, [5]); assert.equal(isOpen(p, 5, 18), true); assert.equal(isOpen(p, 4, 18), false);
  p = addLibrarian(p, 'ada'); p = addLibrarian(p, 'ada'); p = addLibrarian(p, 7);
  assert.deepEqual(p.books.librarians, ['ada']);
});
test('Continue: main first, then lost, then replay', () => {
  const p = addPage({ cleared: [1, 2, 4, 7, 10], unlocked: 1, books: { opened: 1 } }, 3);
  assert.equal(continueChapter(p, 10), 3);
  assert.equal(continueChapter({ cleared: range(1, 18) }, 18), 18);
});
test('damaged and tampered saves: no crash, sane result, idempotent', () => {
  for (const [name, raw] of Object.entries(save('damaged'))) {
    const books = normalizeBooks(raw);
    assert.ok(books.opened >= 1 && books.opened <= 18, name);
    assert.deepEqual(normalizeBooks({ ...(raw && typeof raw === 'object' ? raw : {}), books }), books, name);
    assert.ok(continueChapter(raw, 18) >= 1, name);
    assert.ok(open(raw).every((w) => w >= 1 && w <= WINGS.length), name);
  }
  const d = save('damaged');
  assert.equal(normalizeBooks(d['numbers-as-text']).opened, 7);
  assert.deepEqual(normalizeBooks(d['bad-books']), { v: 1, opened: 5, pages: [3], librarians: ['ada'] });
});
test('fields from a newer version survive', () => {
  const b = normalizeBooks(save('damaged')['newer-version']);
  assert.equal(b.v, 7); assert.equal(b.opened, 2); assert.deepEqual(b.bookmarks, { a: 1 });
});
test('fixtures load twice to the same books', () => {
  for (const name of ['new-player', 'mid-act1', 'wing10-cleared', 'all-18-cleared']) {
    const p = load(save(name));
    assert.deepEqual(load(p).books, p.books, name);
  }
});
