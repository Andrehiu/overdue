import test from 'node:test';
import assert from 'node:assert/strict';
import { under } from '../src/btnfade.js';

test('a thing under a button: overlapping circles only, the dead do not count', () => {
  assert.equal(under(100, 100, 30, []), false);
  assert.equal(under(100, 100, 30, [{ x: 140, y: 100, r: 12 }]), true);
  assert.equal(under(100, 100, 30, [{ x: 143, y: 100, r: 12 }]), false);
  assert.equal(under(100, 100, 30, [{ x: 100, y: 100, r: 12, dead: true }]), false);
});
