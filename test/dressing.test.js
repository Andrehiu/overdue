// v1.26.0 dressing: Book Courier studs, HUD hearts rule, Act II wing tints, floor props. Pure rules, no DOM.
import test from 'node:test';
import assert from 'node:assert/strict';
import { studCount, heartsView, goldTipDue } from '../src/courier.js';
import { TIPS, normalizeTips } from '../src/upgrades.js';
import { themeFor, WING_TINTS, THEMES } from '../src/themes.js';
import { WINGS } from '../src/story.js';
import { planProps, MAX_PROPS } from '../src/props.js';
import { generateArena, setGrid, COLS, ROWS, CELL, SAFE } from '../src/arena.js';

test('satchel studs: one per kit packed, 0-3, junk ignored', () => {
  assert.equal(studCount(''), 0); assert.equal(studCount(undefined), 0);
  assert.equal(studCount('cart'), 1); assert.equal(studCount('cart,badge'), 2); assert.equal(studCount('cart,badge,coat'), 3);
  assert.equal(studCount('nonsense,cart'), 1); assert.equal(studCount('cart,badge,coat,cart,badge'), 3);
});

test('gold hearts: one row of five; every heart at every max health and health', () => {
  for (let max = 1; max <= 25; max++) for (let hp = -1; hp <= max + 1; hp++) {
    const { hearts, more } = heartsView(max, hp), have = Math.max(0, Math.min(max, hp)), at = `max ${max} hp ${hp}`;
    assert.equal(hearts.length, Math.min(5, max), at);
    assert.equal(more, max > 20, at);
    const sum = (k) => hearts.reduce((s, h) => s + h[k], 0);
    assert.equal(sum('cap'), Math.min(20, max), `${at}: every health point has a place`);
    assert.equal(sum('fill'), Math.min(20, have), `${at}: up to 20, each point of health shows`);
    for (let i = 0; i < hearts.length; i++) {
      assert.ok(hearts[i].fill >= 0 && hearts[i].fill <= hearts[i].cap && hearts[i].cap <= 4, at);
      if (i) assert.ok(hearts[i].fill <= hearts[i - 1].fill && hearts[i].cap <= hearts[i - 1].cap, `${at}: colours fill from the left`);
    }
    assert.ok(hearts[0].fill - hearts.at(-1).fill <= 1 || max < 5, `${at}: the top colour is lost first`);
  }
});

test('gold hearts: the colours, and a heart that lost one', () => {
  const v = (max, hp) => heartsView(max, hp).hearts.map((h) => `${h.fill}/${h.cap}`).join(' ');
  assert.equal(v(5, 3), '1/1 1/1 1/1 0/1 0/1');
  assert.equal(v(7, 7), '2/2 2/2 1/1 1/1 1/1');
  assert.equal(v(7, 6), '2/2 1/2 1/1 1/1 1/1');
  assert.equal(v(13, 9), '2/3 2/3 2/3 2/2 1/2');
  assert.equal(v(999, 999), '4/4 4/4 4/4 4/4 4/4');
});

test('gold-heart tip: once, the first time a heart is gold', () => {
  assert.equal(goldTipDue(5, false), false);
  assert.equal(goldTipDue(6, false), true);
  assert.equal(goldTipDue(6, true), false);
  assert.equal(TIPS['gold-heart'], 'Gold hearts are extra. You lose them first.');
  const seen = normalizeTips({ seen: ['gold-heart'] }).seen;
  assert.ok(seen.includes('gold-heart'), 'the save keeps it');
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
