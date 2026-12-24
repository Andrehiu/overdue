import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { smallest, setRoomText, readable, signScale, ROUND } from '../src/roomtext.js';

test('words in a room: 11 px or more, 10 on the smallest phones', () => {
  assert.equal(smallest(844), 11); assert.equal(smallest(1180), 11); assert.equal(smallest(667), 10);
  for (const [width, scale] of [[844, 0.574], [667, 0.459], [1180, 1]]) {
    setRoomText(width, scale);
    for (const px of [7, 9, 13, 14, 40]) {
      assert.ok(readable(px) * scale >= smallest(width) - 1e-9 && readable(px) >= px);
      assert.ok(px * signScale(px, 0.8) * scale >= smallest(width) - 1e-9 && signScale(px, 0.8) >= 0.8);
    }
  }
  setRoomText(844, Infinity);   // no floor left behind for other tests
});

test('the canvas and the page name the same typeface', () => {
  assert.ok(readFileSync(new URL('../src/game.css', import.meta.url), 'utf8').includes(`--round: ${ROUND};`));
});
