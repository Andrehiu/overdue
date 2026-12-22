// Saves and a backup code made by the real v1.31.0 game (test/fixtures/saves/v131-*: made-up play, no personal data), loaded by
// the books rules. Players jump from 1.31 straight to 2.0: nobody may lose a wing, a fine, a renovation or a score.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { normalizeProgress, recordRun, buy } = await import('../src/meta.js');
const { openWings, isOpen, continueChapter, addPage } = await import('../src/book-progress.js');
const { encodeBackup, decodeBackup } = await import('../src/backup.js');

const file = (n) => readFileSync(new URL(`./fixtures/saves/${n}`, import.meta.url), 'utf8');
const save = (n) => JSON.parse(file(`v131-${n}.json`));
const progressOf = (keys) => JSON.parse(keys['overdue.progress.v1'] || '{}');
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const fromCode = () => { const r = decodeBackup(file('v131-backup-code.txt').split('\n')[1]); assert.equal(r.ok, true); return r.keys; };
// [wings open after the update, wing Continue starts, books.opened]
const WANT = { 'new-player': [[1], 1, 1], 'mid-act1': [range(1, 7), 7, 6], 'wing10-cleared': [range(1, 11), 11, 11], 'all-18-cleared': [range(1, 19), 19, 18], 'backup code': [range(1, 19), 19, 18] };   // book 3 is built: finishing book 2 opens its first chapter
const all = () => [...['new-player', 'mid-act1', 'wing10-cleared', 'all-18-cleared'].map((n) => [n, save(n)]), ['backup code', fromCode()]];

test('v1.31.0 saves keep every wing, fine, renovation and best room, and gain books', () => {
  for (const [name, keys] of all()) {
    const raw = progressOf(keys), p = normalizeProgress(raw), [open, cont, opened] = WANT[name];
    assert.equal(raw.books, undefined, `${name}: a 1.31 save has no books`);
    for (const k of ['fines', 'lifetime', 'best', 'cleared', 'reno', 'kits', 'straps']) if (raw[k] !== undefined) assert.deepEqual(p[k], raw[k], `${name} ${k}`);
    if (raw.unlocked !== undefined) assert.equal(p.unlocked, raw.cleared?.includes(18) ? 19 : raw.unlocked, `${name} unlocked`);   // never lowered; wing 19 now exists
    assert.equal(p.books.opened, opened, name);
    assert.deepEqual(openWings(p), open, name);
    for (const w of [...range(1, raw.unlocked || 1), ...(raw.cleared || [])]) assert.ok(isOpen(p, w), `${name}: wing ${w} was open in 1.31`);
    assert.equal(continueChapter(p), cont, name);
  }
});

test('books.opened is taken once: it survives reload, a run, a purchase, a torn page, backup and restore', () => {
  for (const [name, keys] of all()) {
    let p = normalizeProgress(progressOf(keys));
    const opened = p.books.opened, open = openWings(p);
    const reload = (q) => normalizeProgress(JSON.parse(JSON.stringify(q)));
    p = reload(p); assert.equal(p.books.opened, opened, `${name} reload`);
    p = reload(recordRun(p, { fines: 5000, mode: 'story', wing: continueChapter(p), room: 9, cleared: true }).progress);
    assert.equal(p.books.opened, opened, `${name} after a clear`);
    p = reload(buy(p, 'spines')); p = reload(addPage(p, 9));
    assert.equal(p.books.opened, opened, `${name} after a purchase and a page`);
    const code = encodeBackup({ ...keys, 'overdue.progress.v1': JSON.stringify(p) });
    const back = reload(progressOf(decodeBackup(code).keys));
    assert.deepEqual(back, p, `${name}: restore changes nothing`);
    for (const w of open) assert.ok(isOpen(back, w), `${name}: wing ${w}`);
  }
});

test('v1.31.0 scores and settings are not touched by loading', () => {
  const keys = save('all-18-cleared');
  assert.ok(keys['overdue.best.v1'], 'the fixture has an endless best');
  const back = decodeBackup(encodeBackup(keys)).keys;
  for (const k of Object.keys(back)) assert.equal(back[k], keys[k], k);
});
