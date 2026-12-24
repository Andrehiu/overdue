import test from 'node:test';
import assert from 'node:assert/strict';
import { stubCanvas } from './art-stub.mjs';

const stub = stubCanvas();
const { ROOM_W, ROOM_H, drawRoom } = await import('../src/art/library.js');
const { BOOKS } = await import('../src/books.js');

const has = (full) => ({ spines: BOOKS.map((b) => (full ? b.spine : null)), who: ['cat', 'janitor', 'archivist', 'deputy'].map((id) => ({ id, found: full })), cleared: full ? 43 : 0 });

test('every room draws in all four states, save and restore balanced', () => {
  assert.equal(ROOM_W / ROOM_H > 1, true);
  for (const id of ['cafe', 'map', 'gallery']) for (let step = 0; step <= 3; step++) for (const full of [false, true]) {
    const g = stub.ctx();
    drawRoom(g, id, step, has(full));
    assert.equal(g.depth, 0, `${id} ${step}`);
  }
  assert.equal(stub.calls.nan, 0);
});
