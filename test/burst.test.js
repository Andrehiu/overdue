// Every attack can be dodged: an elite's burst always leaves a gap a player fits through close to the elite.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const CLOSE = 80;                                 // px from the elite: the gap must be open here

test('the hit sizes the burst limit is worked out from: page 5 px, player 11 px, 2 px of grace', () => {
  assert.match(src('hazards.js'), /vy: Math\.sin\(a\) \* s, r: 5,/);
  assert.match(src('state.js'), /vx: 0, vy: 0, r: 11, hp: 5/);
  assert.match(src('main.js'), /\(h\.r \+ player\.r - 2\) \*\* 2 && player\.inv/);
});

test('the story cap on an elite burst is 8 pages (auto-aim picks when it dies, so the player cannot choose the distance)', async () => {
  assert.equal((await import('../src/story.js')).MAX_BURST, 8);
});

test('no room of any wing bursts its elites into so many pages that the gap is shut 80 px away', async () => {
  const { WINGS, roomsIn, difficulty } = await import('../src/story.js');
  const reach = 5 + 11 - 2;                        // a page hits within this far of the player's middle
  for (let w = 1; w <= WINGS.length; w++) for (let r = 1; r <= roomsIn(w); r++) {
    const n = difficulty(w, r).deathBurst;
    assert.ok(n <= 8, `wing ${w} room ${r}: ${n} pages`);
    if (n) assert.ok(2 * CLOSE * Math.sin(Math.PI / n) >= 2 * reach, `wing ${w} room ${r}: ${n} pages`);
  }
});
