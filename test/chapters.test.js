// Chapter data (src/chapters.js): rooms, elite and boss room, curve, budget, unlock shift and theme come from the wing's book.
import { test } from 'node:test';
import assert from 'node:assert/strict';
const S = await import('../src/story.js');
const { CHAPTERS } = await import('../src/chapters.js');
const { THEMES, themeFor } = await import('../src/themes.js');

test('wings 1-10 are The Night Shift chapters, 11-18 The Sunken Stacks, with the old numbers', () => {
  for (let w = 1; w <= 18; w++) {
    const c = S.chapterFor(w), act2 = w > 10;
    assert.deepEqual([c.rooms, c.elite, c.boss, c.budgetMult, c.theme, c.unlockShift], act2 ? [9, 5, 9, 1.15, 2, 0] : [7, 4, 7, 1, 1, 0], `wing ${w}`);
    assert.equal(c.curve, act2 ? S.CURVE_ACT2 : S.CURVE);
    assert.equal(c.theme, S.actOf(w));
  }
});
test('a book added from its own file brings its wings, chapter data and theme; a wing can override a field', () => {
  const colours = { ...THEMES[2], wall: '#000001' };
  const wing = (id, extra = {}) => ({ ...S.WINGS[17], act: 3, id, ...extra });
  S.WINGS.length = 38;   // every book is built now: take The Unwritten out again to add a stand-in for it
  const n = S.WINGS.length, next = n + 1;
  S.addBook({ id: 'unwritten', chapter: { ...CHAPTERS.sunken, rooms: 5, elite: 3, boss: 5, curve: [1, 4, 5, 8, 10], theme: 'test-book' },
    theme: { act: 4, name: 'The Unwritten', short: 'Act VII', blurb: 'Dry.', colours }, wings: [wing('w1'), wing('w2', { chapter: { boss: 6, rooms: 6, curve: [1, 2, 4, 5, 8, 10] } })] });
  assert.equal(S.WINGS.length, n + 2);
  assert.deepEqual([S.roomsIn(next), S.eliteRoom(next), S.bossRoom(next), S.curveRoom(2, next)], [5, 3, 5, 4]);
  assert.deepEqual([S.roomsIn(next + 1), S.eliteRoom(next + 1), S.bossRoom(next + 1)], [6, 3, 6]);
  assert.equal(S.roomKind(next + 1, 6), 'boss');
  assert.equal(themeFor(S.WINGS[n], S.chapterFor(next).theme).wall, '#000001');
  assert.equal(S.roomsIn(18), 9, 'earlier wings keep theirs');
});
