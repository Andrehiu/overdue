// Weak perk families get more damage against bosses (story only; main.js applies it).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOSS_FAMILY, bossFamilyMult } from '../src/story.js';

const MULTI = { trilogy: 3, plottwist: 3, footnotes: 2 }, BOUNCE = { bookmark: 3, dewey: 3, spinebreaker: 2 };

test('no build is ever weakened, and Multi-shot gains only against the Perennial', () => {
  for (const boss of Object.keys(BOSS_FAMILY)) {
    assert.equal(bossFamilyMult(boss, {}), 1);
    assert.ok(bossFamilyMult(boss, BOUNCE) >= 1);
    if (boss !== 'perennial') assert.equal(bossFamilyMult(boss, MULTI), 1);
  }
});

test('a focused Ricochet build does more; Multi-shot picks fade the extra away; rogue authors share one row', () => {
  assert.ok(bossFamilyMult('ghostwriter', BOUNCE) > 5);
  assert.equal(bossFamilyMult('author-horror', BOUNCE), bossFamilyMult('author', BOUNCE));
  assert.ok(bossFamilyMult('author-horror', BOUNCE) > 3);
  assert.equal(bossFamilyMult('editor', { bookmark: 3, trilogy: 3, footnotes: 3 }), 1);
});
