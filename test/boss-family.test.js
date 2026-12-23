// Weak perk families get more damage against bosses (story only; main.js applies it).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bossFamilyMult } from '../src/story.js';

test('Multi-shot builds are untouched; a focused Ricochet or status build does more; strong perks fade the extra away', () => {
  assert.equal(bossFamilyMult({}), 1);
  assert.equal(bossFamilyMult({ trilogy: 3, plottwist: 3, footnotes: 2 }), 1);
  assert.ok(bossFamilyMult({ bookmark: 3, dewey: 3, spinebreaker: 2 }) >= 4);
  assert.ok(bossFamilyMult({ leakypen: 3, static: 3, popup: 2 }) >= 2);
  assert.equal(bossFamilyMult({ bookmark: 3, trilogy: 3, footnotes: 3 }), 1);
});
