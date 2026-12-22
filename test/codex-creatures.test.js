import test from 'node:test';
import assert from 'node:assert/strict';

const { WINGS } = await import('../src/story.js');
const { BOOKS, isBuilt } = await import('../src/books.js');
const { CREATURES, appearsIn, isMet } = await import('../src/codex-creatures.js');
const built = (c) => isBuilt(BOOKS.find((b) => b.id === c.book), WINGS.length);

test('every creature of a built book can be discovered: some wing of its book has it', () => {
  assert.deepEqual(CREATURES.filter((c) => built(c) && !appearsIn(c, BOOKS).length).map((c) => c.name), []);
});

test('a best room in a wing where it appears counts as met; other books and an empty save do not', () => {
  const by = (type) => CREATURES.find((c) => c.type === type), none = new Set();
  assert.equal(isMet(by('bunny'), BOOKS, none, {}), false);
  assert.equal(isMet(by('bunny'), BOOKS, none, { 1: 3 }), true);
  assert.equal(isMet(by('eel'), BOOKS, none, { 1: 7 }), false);
  assert.equal(isMet(by('eel'), BOOKS, none, { 11: 2 }), true);
  assert.equal(isMet(by('eel'), BOOKS, new Set(['enemy:eel']), {}), true);
});

test('unbuilt books add nothing and break nothing', () => {
  for (const c of CREATURES.filter((x) => !built(x))) { assert.deepEqual(appearsIn(c, BOOKS), []); assert.equal(isMet(c, BOOKS, new Set(), { 1: 7 }), false); }
});
