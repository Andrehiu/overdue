// Weak perk families' own damage counts for more against bosses (story only; main.js applies it).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOSS_FAMILY, ROOM_FAMILY, familyMult, FAMILY_CAP, FAMILY_PERKS, bossFamilyMult } from '../src/story.js';

const SOURCES = ['throw', 'crit', 'burst', 'ink', 'zap', 'pop', 'orbit', 'cat', 'shhh', 'duel', 'other', 'quiet', 'dash'];
const all = (lvl) => Object.fromEntries(Object.values(FAMILY_PERKS).flat().map((id) => [id, lvl]));

test('every multiplier is between 1 and the cap, and SHHH!, duels and the rest never get one', () => {
  for (const boss of Object.keys(BOSS_FAMILY)) for (const src of SOURCES) for (const trick of [false, true]) {
    const m = bossFamilyMult(boss, all(3), src, trick);
    assert.ok(m >= 1 && m <= FAMILY_CAP, `${boss} ${src} ${m}`);
    if (['shhh', 'duel', 'other', 'quiet', 'dash'].includes(src)) assert.equal(m, 1);
  }
});

test('a family gains only on its own sources: Bookmarks do nothing for the cat, ink or a straight book', () => {
  const bounce = { bookmark: 3, dewey: 3, spinebreaker: 2 };
  assert.ok(bossFamilyMult('inkmaw', bounce, 'throw', true) > 3);
  for (const src of ['cat', 'orbit', 'ink', 'zap', 'pop']) assert.equal(bossFamilyMult('inkmaw', bounce, src), 1);
  assert.equal(bossFamilyMult('inkmaw', bounce, 'throw', false), 1);
  assert.ok(bossFamilyMult('inkmaw', { leakypen: 3 }, 'ink') > 2);
});

test('Multi-shot is untouched except against the Perennial, and its picks fade the others out', () => {
  const multi = { trilogy: 3, plottwist: 3, footnotes: 2 };
  for (const boss of Object.keys(BOSS_FAMILY)) if (boss !== 'perennial') assert.equal(bossFamilyMult(boss, multi, 'throw', true), 1);
  assert.equal(bossFamilyMult('editor', { bookmark: 3, trilogy: 2 }, 'throw', true), 1);
  assert.equal(bossFamilyMult('author-horror', { bookmark: 3 }, 'throw', true), bossFamilyMult('author', { bookmark: 3 }, 'throw', true));
});

test('rooms: a weak family hits harder with its own damage only, and Multi-shot takes the extra away', () => {
  assert.equal(familyMult(ROOM_FAMILY, {}, 'orbit'), 1);
  assert.ok(familyMult(ROOM_FAMILY, { audiobook: 2 }, 'orbit') > 1.5);
  assert.equal(familyMult(ROOM_FAMILY, { audiobook: 2 }, 'throw'), 1, 'plain throws get nothing');
  assert.equal(familyMult(ROOM_FAMILY, { audiobook: 2, trilogy: 2 }, 'orbit'), 1);
});
