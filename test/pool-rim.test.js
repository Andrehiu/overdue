// The deep pools' stone rim (src/pool-rim.js): it goes round every pool, on the pool's own cells only.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/arena.js';
import { RIM, poolRim, rimSides } from '../src/pool-rim.js';

const area = (l) => l.reduce((n, r) => n + r.w * r.h, 0);
const covers = (l, x, y) => l.some((r) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h);

test('every pool side and corner that meets floor has a rim, and no rim lies on a walkable cell, a shelf, a screen edge or a join', (t) => {
  const shapes = new Set(); let rooms = 0;
  t.after(() => A.setOrientation(false));
  for (const [cols, rows] of [[42, 19], [44, 22], [36, 22]]) {
    A.setGrid(cols, rows);
    for (const shape of [...A.WATER_SHAPES, 'harbour', A.HULL_SHAPE]) for (let seed = 1; seed <= 12; seed++) {
      const a = A.generateArena(seed * 31, 3, 3, shape); if (!a.water) continue;
      rooms++; shapes.add(a.shape);
      const { COLS: C, ROWS: R, CELL: Z } = A, { rim, open } = poolRim(a.water, C, R, Z), pool = a.water.reduce((n, v) => n + (v ? 1 : 0), 0);
      const dry = (x, y) => x >= 0 && y >= 0 && x < C && y < R && !a.water[y * C + x];
      assert.equal(area(rim) + area(open), pool * Z * Z, 'rim and open water fill the pools exactly');
      for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
        const px = (x + 0.5) * Z + u * (Z / 2 - RIM / 2), py = (y + 0.5) * Z + v * (Z / 2 - RIM / 2);
        const want = !!a.water[y * C + x] && ((u && dry(x + u, y)) || (v && dry(x, y + v)) || (u && v && dry(x + u, y + v)));
        assert.equal(covers(rim, px, py), !!want, `${a.shape} seed ${seed} cell ${x},${y} part ${u},${v}`);
      }
      for (const [x0, y0, x1, y1] of rimSides(a.water, C, R, Z)) assert.ok(x0 === x1 ? x0 > 0 && x0 < C * Z : y0 > 0 && y0 < R * Z, 'no side on the screen edge');
    }
  }
  assert.ok(rooms > 100 && shapes.size === 4, `${rooms} rooms, shapes ${[...shapes]}`);
});
