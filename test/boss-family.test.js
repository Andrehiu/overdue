// Weak perk families' own damage counts for more against bosses (story only; main.js applies it).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOSS_FAMILY, ROOM_FAMILY, familyMult, bookGain, FAMILY_CAP, FAMILY_PERKS, bossFamilyMult } from '../src/story.js';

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

// The modelled damage of one source: what the books surely gain from Trilogy and Footnotes, times the family multiplier.
test('no Trilogy, Footnotes or Plot Twist level ever lowers damage, in any order', () => {
  const fams = Object.entries(FAMILY_PERKS).filter(([f]) => f !== 'multi');
  for (const [row, name] of [...Object.entries(BOSS_FAMILY).map(([n, r]) => [r, n]), [ROOM_FAMILY, 'rooms']]) for (const [f, ids] of fams) for (let total = 3; total <= 9; total++) {
    const owned = Object.fromEntries(ids.map((id, i) => [id, Math.max(0, Math.min(3, total - 3 * i))]));
    for (let t = 0; t <= 3; t++) for (let n = 0; n <= 3; n++) for (let p = 0; p <= 3; p++) for (const src of SOURCES) for (const trick of [false, true]) {
      const dmg = (o) => bookGain(o, src) * familyMult(row, o, src, trick), o = { ...owned, trilogy: t, footnotes: n, plottwist: p };
      for (const id of ['trilogy', 'footnotes', 'plottwist']) if (o[id] < 3) assert.ok(dmg({ ...o, [id]: o[id] + 1 }) >= dmg(o) - 1e-9, `${name} ${f} ${total} ${src} +${id} ${JSON.stringify(o)}`);
    }
  }
});

test('Multi-shot alone gets nothing except against the Perennial', () => {
  const multi = { trilogy: 3, plottwist: 3, footnotes: 2 };
  for (const boss of Object.keys(BOSS_FAMILY)) if (boss !== 'perennial') assert.equal(bossFamilyMult(boss, multi, 'throw', true), 1);
  assert.equal(bossFamilyMult('author-horror', { bookmark: 3 }, 'throw', true), bossFamilyMult('author', { bookmark: 3 }, 'throw', true));
});

test('rooms: a weak family hits harder with its own damage only, and Trilogy replaces the extra of books, not of the cat', () => {
  assert.equal(familyMult(ROOM_FAMILY, {}, 'orbit'), 1);
  assert.ok(familyMult(ROOM_FAMILY, { audiobook: 2 }, 'orbit') > 1.5);
  assert.equal(familyMult(ROOM_FAMILY, { audiobook: 2 }, 'throw'), 1, 'plain throws get nothing');
  assert.equal(familyMult(ROOM_FAMILY, { audiobook: 2, trilogy: 2 }, 'orbit'), familyMult(ROOM_FAMILY, { audiobook: 2 }, 'orbit'));
  assert.ok(familyMult(ROOM_FAMILY, { bookmark: 3, trilogy: 3 }, 'throw', true) < familyMult(ROOM_FAMILY, { bookmark: 3 }, 'throw', true));
});
