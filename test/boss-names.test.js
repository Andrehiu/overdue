// The names of the bosses of chapters 1-4 (src/boss-names.js): one each, short, no doubles, and nothing of theirs in a save.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { CHAPTER_BOSSES, CHAPTER_AUTHORS, chapterBoss } = await import('../src/boss-names.js');
const { WINGS } = await import('../src/story.js');
const { BOOKS } = await import('../src/books.js');
const { CATALOGUE } = await import('../src/catalogue.js');
const { migrateCodex } = await import('../src/upgrades.js');
const { encodeBackup, decodeBackup } = await import('../src/backup.js');
const wings = BOOKS.flatMap((b) => b.main.slice(0, 4));

test('chapters 1-4 of every book have a boss with a name, a book and a taunt; nobody else does', () => {
  assert.equal(wings.length, 28);
  assert.deepEqual(Object.keys(CHAPTER_BOSSES).map(Number).sort((a, b) => a - b), [...wings].sort((a, b) => a - b));
  for (const w of wings) {
    const b = chapterBoss(w), taunt = WINGS[w - 1].taunt;
    for (const [k, v, max] of [['name', b.name, 22], ['book', b.book, 28], ['taunt', taunt, 40]]) assert.ok(v && v.trim() === v && v.length <= max, `chapter ${w} ${k}: "${v}" (${v?.length})`);
  }
  for (const b of BOOKS) assert.equal(chapterBoss(b.main[4]), null, 'chapter 5 names itself');
  assert.equal(chapterBoss(undefined), null);
});
test('no doubles: not with each other, not with the ten old authors or their titles', () => {
  const all = Object.values(CHAPTER_BOSSES), low = (l) => l.map((s) => s.toLowerCase());
  const names = low([...all.map((b) => b.name), ...CATALOGUE.authors.map((a) => a.name)]), books = low([...all.map((b) => b.book), ...CATALOGUE.books.map((b) => b.title)]), taunts = low(wings.map((w) => WINGS[w - 1].taunt));
  for (const l of [names, books, taunts]) assert.equal(new Set(l).size, l.length, l.filter((x, i) => l.indexOf(x) !== i).join());
  assert.equal(CHAPTER_AUTHORS, 27, 'all but the Harbourmaster');
});
test('an old save goes round unchanged, and holds no author names, old or new', () => {
  const names = [...Object.values(CHAPTER_BOSSES), ...CATALOGUE.authors].map((b) => b.name);
  for (const n of ['new-player', 'mid-act1', 'wing10-cleared', 'all-18-cleared']) {
    const keys = JSON.parse(readFileSync(new URL(`./fixtures/saves/v131-${n}.json`, import.meta.url), 'utf8')), codex = JSON.parse(keys['overdue.codex.v1'] || '{}');
    const back = decodeBackup(encodeBackup(keys)); assert.equal(back.ok, true); assert.deepEqual(JSON.parse(back.keys['overdue.codex.v1'] || '{}'), codex);
    const now = migrateCodex(codex); for (const k of ['seen', 'found']) for (const id of codex[k] || []) assert.ok(now[k].includes(id), `${n}: lost ${id}`);
    for (const name of names) assert.ok(!JSON.stringify(keys['overdue.codex.v1'] || '').includes(name), `${n}: ${name}`);
  }
});
