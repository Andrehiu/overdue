// Which portrait a menu shows (src/art/menu-foes.js): the author in his own chapter wears his prop.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stubCanvas } from './art-stub.mjs';
stubCanvas();
const { foeFor } = await import('../src/art/menu-foes.js');
test('a rogue author\'s portrait carries his chapter\'s prop, everyone else\'s is plain', () => {
  assert.equal(foeFor('boss:author', 'author-western', 24), 'author-western#24'); assert.equal(foeFor('', 'author-night', 7), 'author-night#7');
  assert.equal(foeFor('', 'author-night', 24), 'author-night', 'not in somebody else\'s chapter'); assert.equal(foeFor('boss:author', 'author'), 'author'); assert.equal(foeFor('boss:pen', 'pen', 28), 'fastestpen'); assert.equal(foeFor('eel', 'inkmaw', 18), 'eel'); assert.equal(foeFor('', '', 3), 'slip');
});
