// What old and new saves have open under the books (src/book-progress.js). Saves in test/fixtures/saves are made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { normalizeBooks, isOpen, isBookOpen, isBookFinished, openWings, afterClear, addPage, addLibrarian, continueChapter } = await import('../src/book-progress.js');
const { normalizeProgress } = await import('../src/meta.js');
const { decodeBackup } = await import('../src/backup.js');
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
test("today's backup code restores with everything it had open", () => {
  // the first line marks made-up data for the privacy scan; the code is the second
  const code = readFileSync(new URL('./fixtures/saves/backup-code.txt', import.meta.url), 'utf8').split('\n')[1];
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
    for (const w of [...range(1, Math.min(18, old.unlocked)), ...old.cleared]) assert.equal(isOpen(p, w, 18), true, `unlocked ${unlocked}, wing ${w}`);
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

// ---- v1.33.0: the save keeps `books`. Unlocking is still the old rule. ----
const SAVES = ['new-player', 'mid-act1', 'wing10-cleared', 'all-18-cleared'];
const unpack = () => JSON.parse(decodeBackup(readFileSync(new URL('./fixtures/saves/backup-code.txt', import.meta.url), 'utf8').split('\n')[1]).keys['overdue.progress.v1']);
const oldSaves = () => [...SAVES.map((n) => [n, save(n)]), ['old backup code', unpack()]];

test('old saves gain `books` and keep every other field', () => {
  const want = { 'new-player': [1, 1], 'mid-act1': [6, 6], 'wing10-cleared': [11, 11], 'all-18-cleared': [18, 18], 'old backup code': [8, 8] };
  for (const [name, raw] of oldSaves()) {
    const p = normalizeProgress(raw);
    assert.deepEqual([Math.min(18, p.unlocked), p.books.opened], want[name], name);
    assert.deepEqual(p.books, { v: 1, opened: Math.min(18, p.unlocked), pages: [], librarians: [] }, name);
    for (const k of ['fines', 'lifetime', 'best', 'cleared', 'reno']) if (raw[k] !== undefined) assert.deepEqual(p[k], raw[k], `${name} ${k}`);
    assert.deepEqual(normalizeProgress(JSON.parse(JSON.stringify(p))), p, `${name}: loading again changes nothing`);
  }
});
test('everything that rewrites progress keeps `books`, and unlocking is unchanged', async () => {
  const M = await import('../src/meta.js');
  const books = { v: 1, opened: 3, pages: [5], librarians: ['cat'], later: true };
  let p = normalizeProgress({ fines: 1e6, unlocked: 3, cleared: [1, 2], books });
  const keeps = (q, what) => { assert.deepEqual(q.books, books, what); assert.deepEqual(normalizeProgress(q).books, books, `${what}, reloaded`); return q; };
  keeps(p, 'load');
  p = keeps(M.buy(p, 'spines'), 'buy');
  p = keeps(M.buyKit(p, 'cart'), 'buyKit');
  p = keeps(M.buyStrap(p), 'buyStrap');
  p = keeps(M.toggleBag(p, 'cart'), 'toggleBag');
  p = keeps(M.recordRun(p, { fines: 5, mode: 'endless' }).progress, 'endless run');
  const res = M.recordRun(p, { fines: 5, mode: 'story', wing: 3, room: 7, cleared: true });
  assert.equal(res.unlockedWing, 4);
  assert.equal(keeps(res.progress, 'wing clear').unlocked, 4);   // the old rule still unlocks
});
