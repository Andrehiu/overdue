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
  S.addBook({ id: 'horror', chapter: { ...CHAPTERS.sunken, rooms: 5, elite: 3, boss: 5, curve: [1, 4, 5, 8, 10], theme: 'horror' },
    theme: { act: 3, name: 'The Horror', short: 'Act III', blurb: 'Quiet.', colours }, wings: [wing('h1'), wing('h2', { chapter: { boss: 6, rooms: 6, curve: [1, 2, 4, 5, 8, 10] } })] });
  assert.equal(S.WINGS.length, 20);
  assert.deepEqual([S.roomsIn(19), S.eliteRoom(19), S.bossRoom(19), S.curveRoom(2, 19)], [5, 3, 5, 4]);
  assert.deepEqual([S.roomsIn(20), S.eliteRoom(20), S.bossRoom(20)], [6, 3, 6]);
  assert.equal(S.roomKind(20, 6), 'boss');
  assert.equal(themeFor(S.WINGS[18], S.chapterFor(19).theme).wall, '#000001');
  assert.equal(S.roomsIn(18), 9, 'earlier wings keep theirs');
});
