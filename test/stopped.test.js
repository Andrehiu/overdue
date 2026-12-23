import test from 'node:test';
import assert from 'node:assert/strict';
import { stoppedBy } from '../src/stopped.js';

test('the end screen names the last source of damage', () => {
  assert.equal(stoppedBy('bunny'), 'Dust Bunny');
  assert.equal(stoppedBy('golem', '', true), 'Elite Late Fee Golem');
  assert.equal(stoppedBy('boss:charge', 'The Night Editor'), 'The Night Editor');
  assert.equal(stoppedBy('page:fan', 'Ada Vellum'), 'Ada Vellum');
  assert.equal(stoppedBy('page:elite', 'Ada Vellum'), 'An elite’s page');
  assert.equal(stoppedBy('bunny', 'The Ghostwriter'), 'Dust Bunny');   // a boss's helpers keep their own name
  assert.equal(stoppedBy('ring'), 'A sound ring');
  assert.equal(stoppedBy('tether'), 'Bound Together');
  assert.equal(stoppedBy('page:elsewhere'), 'A flying page');
  assert.equal(stoppedBy(null), '');
});
