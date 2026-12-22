// The Sunken Stacks in play (books stage 5): the tide in every room of its five main chapters, on phone, tall and iPad screens.
// Water only slows, so "reachable" is about walls and deep water; on top of that a dry way must join the middle to every side.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/arena.js';
import * as S from '../src/story.js';
import * as T from '../src/noise-tide.js';
import { bookById, chapterOf } from '../src/books.js';

const SCREENS = { phone: 844 / 390, tall: 4 / 3, ipad: 1133 / 744 };
const WINGS = bookById('sunken').main;

/** Cells reachable from `from` over the cells `ok` says yes to. */
function reach(from, ok) {
  const { COLS, ROWS } = A, seen = new Set([from]), queue = [from];
  for (let h = 0; h < queue.length; h++) {
    const i = queue[h], x = i % COLS, y = (i / COLS) | 0;
    for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      const j = b * COLS + a;
      if (a >= 0 && b >= 0 && a < COLS && b < ROWS && !seen.has(j) && ok(j)) { seen.add(j); queue.push(j); }
    }
  }
  return seen;
}

test('the five main chapters have the tide, lost chapters keep what they had, and only wing 18 has Old Inkmaw', () => {
  for (const w of WINGS) assert.match(S.WINGS[w - 1].mechanic, /^noise-tide/, `wing ${w}`);
  for (const w of bookById('sunken').lost) assert.equal(S.WINGS[w - 1].mechanic, undefined, `lost wing ${w}`);
  assert.equal(S.WINGS[14].boss, 'harbourmaster');
  assert.deepEqual(S.WINGS.flatMap((w, i) => (w.boss === 'inkmaw' ? [i + 1] : [])), [18]);
});

test('water never seals a path or starts under the player, and every side and spawn stays reachable at every level', () => {
  for (const [name, aspect] of Object.entries(SCREENS)) {
    A.setGrid(...A.gridForAspect(aspect, true));
    const { COLS, ROWS, CELL } = A;
    for (const wing of WINGS) for (let room = 1; room <= S.roomsIn(wing); room++) {
      const d = S.difficulty(wing, room), a = A.generateArena(S.layoutSeed(wing, room), room, Math.round(d.shelvesPerHalf * A.areaK()), S.roomShape(wing, room));
      const walk = a.walk || a.solid, tag = `${name} wing ${wing} room ${room} (${a.shape})`;
      const s = T.newNoiseTide({ cols: COLS, rows: ROWS, cell: CELL, solid: a.solid, block: a.walk }, { chapter: chapterOf(wing), seed: S.layoutSeed(wing, room) });
      const mid = (ROWS >> 1) * COLS + (COLS >> 1);   // the player starts here
      assert.ok(!walk[mid] && !s.depth[mid], `${tag}: the start is dry floor at every level`);
      assert.equal(s.level, 0, `${tag}: the room starts dry`);
      const open = reach(mid, (i) => !walk[i]);
      for (const [x, y] of A.edgeCells(walk)) assert.ok(open.has(y * COLS + x), `${tag}: spawn cell ${x},${y} is reachable`);
      for (let level = 1; level <= 3; level++) {
        const dry = reach(mid, (i) => !walk[i] && !(s.depth[i] && s.depth[i] <= level));
        for (const i of open) if (!(s.depth[i] && s.depth[i] <= level)) assert.ok(dry.has(i), `${tag}: dry floor in one piece at level ${level}`);
        for (let i = 0; i < walk.length; i++) if (walk[i]) assert.ok(!s.depth[i], `${tag}: the tide never floods a shelf or deep water`);
      }
      for (const [x, y] of [[0, ROWS >> 1], [COLS - 1, ROWS >> 1], [COLS >> 1, 0], [COLS >> 1, ROWS - 1]]) {
        let near = -1, best = Infinity;
        for (const i of open) { const q = (i % COLS - x) ** 2 + (((i / COLS) | 0) - y) ** 2; if (q < best) { best = q; near = i; } }
        assert.ok(!s.depth[near], `${tag}: a dry way to the side at ${x},${y}`);
      }
      assert.ok(s.depth.some(Boolean), `${tag}: there is floor to flood`);
    }
  }
});
