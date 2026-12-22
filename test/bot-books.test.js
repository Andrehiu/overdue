// The balance bot's per-book play (scripts/bot-books.mjs): the walk around shelves.
import test from 'node:test';
import assert from 'node:assert/strict';
const { walkTo, playFor, playNightShift, playSunken, playHorror } = await import('../scripts/bot-books.mjs');

test('walkTo goes round a wall, and every Night Shift wing has a way to play it', () => {
  const o = { W: 600, H: 300, player: { x: 75, y: 165 }, isSolid: (x, y) => x > 270 && x < 300 && y > 60 };
  const d = walkTo(o, 525, 165);
  assert.ok(d.y < 0, 'heads for the gap at the top');
  assert.equal(walkTo({ ...o, isSolid: (x) => x > 270 && x < 300 }, 525, 165), null);
  for (const w of [1, 5, 10]) assert.equal(playFor(w), playNightShift);
  assert.equal(playFor(11), playSunken);
  assert.equal(playFor(19), playHorror);
});
