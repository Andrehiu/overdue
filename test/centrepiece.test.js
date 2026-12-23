// The middle of the room: which piece lies where, and that every piece stays flat, dull and inside the spawn zone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PIECES, pieceFor } from '../src/centrepiece.js';
import { WINGS, roomsIn, bossRoom } from '../src/story.js';
import { BOOKS, bookOf } from '../src/books.js';
import { DRAW, drawCentrepiece } from '../src/art/centrepieces.js';
import { isEnemyHue } from '../src/palette.js';
import { stubCanvas } from './art-stub.mjs';

test('every book has at least two pieces of its own, no two books share one, and every piece can be drawn', () => {
  assert.deepEqual(Object.keys(PIECES), BOOKS.map((b) => b.id));
  const all = Object.values(PIECES).flatMap((l) => [...new Set(l.filter(Boolean))]);
  assert.equal(new Set(all).size, all.length);
  for (const [id, l] of Object.entries(PIECES)) assert.ok(new Set(l.filter(Boolean)).size >= 2 && l.includes(null), id);
  assert.deepEqual(all.filter((n) => n !== 'rug').sort(), Object.keys(DRAW).sort());
});

test('neighbouring rooms never match, every chapter has a bare room and at least two pieces, only the Night Shift has the rug', () => {
  for (let w = 1; w <= WINGS.length; w++) {
    const n = roomsIn(w), row = Array.from({ length: n }, (_, i) => pieceFor(w, i + 1, n));
    for (let i = 1; i < n; i++) assert.notEqual(row[i], row[i - 1], `wing ${w}: ${row}`);
    assert.ok(row.includes(null) && new Set(row.filter(Boolean)).size >= 2, `wing ${w}: ${row}`);
    assert.equal(row.includes('rug'), bookOf(w).id === 'nightshift', `wing ${w}`);
    if (w > 18) assert.equal(row[bossRoom(w) - 1], null, `wing ${w}: the boss has the floor`);
  }
  assert.equal(pieceFor(1, 1, roomsIn(1)), 'rug', 'the first room of the game keeps the red rug');
});

test('pieces stay inside the 240 x 180 spawn zone, balance their saves and draw no bad numbers', () => {
  const { calls, ctx } = stubCanvas();
  for (const name of Object.keys(DRAW)) for (let seed = 1; seed <= 30; seed++) {
    const g = ctx(), seen = []; let turned = 0;
    const spy = new Proxy(g, { get: (o, k) => (...a) => {
      if (k === 'rotate') turned = 1; if (k === 'restore') turned = 0;
      if (!turned && (k === 'moveTo' || k === 'lineTo')) seen.push(a);
      if (!turned && (k === 'arc' || k === 'ellipse')) { const ry = k === 'arc' ? a[2] : a[3], m = a[4] && k === 'ellipse' ? Math.max(a[2], ry) : 0; seen.push([a[0] - (m || a[2]), a[1] - (m || ry)], [a[0] + (m || a[2]), a[1] + (m || ry)]); }
      if (!turned && k === 'roundRect') seen.push([a[0], a[1]], [a[0] + a[2], a[1] + a[3]]);
      return o[k](...a);
    }, set: (o, k, v) => { o[k] = v; return true; } });
    drawCentrepiece(spy, name, 0, 0, seed);
    assert.equal(g.depth, 0, name);
    for (const [x, y] of seen) assert.ok(Math.abs(x) <= 120 && Math.abs(y) <= 90, `${name} seed ${seed}: ${x},${y}`);
  }
  assert.equal(calls.nan, 0);
});

test('colours: nothing bright (pickups, warnings) and no enemy red', () => {
  const src = readFileSync(new URL('../src/art/centrepieces.js', import.meta.url), 'utf8');
  for (const hex of src.match(/#[0-9a-f]{6}/g)) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    assert.ok(0.3 * r + 0.59 * g + 0.11 * b < 140, `${hex} is too bright for the floor`);
    assert.ok(!isEnemyHue(hex), `${hex} is an enemy's hue`);
  }
});
