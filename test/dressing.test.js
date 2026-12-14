// v1.26.0 dressing: Book Courier studs, HUD hearts rule, Act II wing tints, floor props. Pure rules, no DOM.
import test from 'node:test';
import assert from 'node:assert/strict';
import { studCount, heartsView } from '../src/courier.js';
import { themeFor, WING_TINTS, THEMES } from '../src/themes.js';
import { WINGS } from '../src/story.js';
import { planProps, MAX_PROPS } from '../src/props.js';
import { generateArena, setGrid, COLS, ROWS, CELL, SAFE } from '../src/arena.js';

test('satchel studs: one per kit packed, 0-3, junk ignored', () => {
  assert.equal(studCount(''), 0); assert.equal(studCount(undefined), 0);
  assert.equal(studCount('cart'), 1); assert.equal(studCount('cart,badge'), 2); assert.equal(studCount('cart,badge,coat'), 3);
  assert.equal(studCount('nonsense,cart'), 1); assert.equal(studCount('cart,badge,coat,cart,badge'), 3);
});

test('HUD hearts: always one icon per max HP, rows of 5, filled = HP, god mode capped at 15', () => {
  assert.deepEqual(heartsView(5, 3), { icons: 5, rows: 1, full: 3, more: false });
  assert.deepEqual(heartsView(1, 1), { icons: 1, rows: 1, full: 1, more: false });
  assert.deepEqual(heartsView(7, 7), { icons: 7, rows: 2, full: 7, more: false });   // 5 + 2
  assert.equal(heartsView(10, 4).rows, 2); assert.equal(heartsView(11, 4).rows, 3);
  assert.deepEqual(heartsView(15, 0), { icons: 15, rows: 3, full: 0, more: false });
  assert.deepEqual(heartsView(999, 999), { icons: 15, rows: 3, full: 15, more: true });
  assert.equal(heartsView(5, -2).full, 0);
});

test('Act II: every wing has its own stone hue and lamp tint; Act I keeps the act theme', () => {
  const act2 = WINGS.filter((w) => w.act === 2);
  assert.equal(act2.length, 8);
  const hues = act2.map((w) => themeFor(w).floor.stone[0]), glows = act2.map((w) => themeFor(w).lamp.glow);
  assert.equal(new Set(hues).size, 8, 'eight distinct floor hues'); assert.equal(new Set(glows).size, 8, 'eight distinct lamp glows');
  for (const w of act2) { const t = themeFor(w); assert.ok(WING_TINTS[w.id]); assert.equal(t.floor.water, THEMES[2].floor.water, 'water is shared'); assert.equal(t.floor.rugLine, '#c9a227'); assert.ok(t.floor.stone[1] <= 14, 'stays desaturated'); assert.deepEqual(t.floor.stone.slice(2), THEMES[2].floor.stone.slice(2), 'same lightness range'); }
  for (const w of WINGS.filter((x) => x.act === 1)) assert.equal(themeFor(w), THEMES[1]);
  assert.equal(themeFor(null), THEMES[1]);
});

test('props: deterministic, few, tucked against a shelf, never on water, spawn zone, wall ring or door lanes', () => {
  setGrid(32, 18);
  const opts = () => ({ cols: COLS, rows: ROWS, cell: CELL, safe: SAFE });
  let total = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const arenas = [generateArena(seed, 3), generateArena(seed, 3, 3, 'islands')];
    for (const a of arenas) {
      const props = planProps(a, seed, 3, opts());
      assert.deepEqual(props, planProps(a, seed, 3, opts()), 'same room, same props');
      assert.ok(props.length <= MAX_PROPS);
      total += props.length;
      for (const p of props) {
        const i = p.cy * COLS + p.cx;
        assert.ok(!a.solid[i] && !(a.water && a.water[i]), 'on a free dry cell');
        assert.ok(p.cx >= 1 && p.cy >= 1 && p.cx < COLS - 1 && p.cy < ROWS - 1, 'not on the wall ring');
        assert.ok(Math.abs(p.cx - (COLS >> 1)) > 1 && Math.abs(p.cy - (ROWS >> 1)) > 1, 'off the door lanes');
        assert.ok(!(p.cx >= SAFE.x0 - 1 && p.cx <= SAFE.x1 + 1 && p.cy >= SAFE.y0 - 1 && p.cy <= SAFE.y1 + 1), 'off the spawn zone');
        assert.ok(a.solid[(p.cy + p.side[1]) * COLS + p.cx + p.side[0]], 'touches a shelf');
        if (a.water) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) assert.ok(!a.water[(p.cy + dy) * COLS + p.cx + dx], 'not beside water');
      }
    }
  }
  assert.ok(total >= 40 * 2 * 2, `most rooms get a few props (${total})`);
});
