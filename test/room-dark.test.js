// How dark each book's rooms are (DARK in src/themes.js, drawn by renderLights()). The owner chose brighter rooms for 2.0.0.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DARK, roomDark } from '../src/themes.js';
import { BOOKS } from '../src/books.js';

test('every book, and endless, is 0.5 dark; The Horror is darker than the rest; The Unwritten is as it was; Lights Out keeps the old dark', () => {
  assert.equal(roomDark(null), 0.5, 'endless');
  for (const { id } of BOOKS) {
    assert.equal(roomDark(id), { horror: 0.66, unwritten: 0.8 }[id] ?? 0.5, id);
    assert.equal(roomDark(id, true), 0.8, `${id} with Lights Out`);
  }
  assert.ok(roomDark('horror') > roomDark('nightshift') + 0.1);
  for (const k of Object.keys(DARK)) assert.ok(['room', 'title', 'lightsOut', 'lastPhase'].includes(k) || BOOKS.some((b) => b.id === k), `${k} is a book id`);
});
