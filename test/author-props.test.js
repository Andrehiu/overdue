// The chapter authors' props (src/art/author-props.js): one each, no extra drawing, no colour that belongs to the player. Their pixels are measured in QA (bossclear).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stubCanvas } from './art-stub.mjs';

const { calls, ctx } = stubCanvas();
const A = await import('../src/art/authors.js');
const { PROPS, PROP_BOX, PROP_TOP, propFor } = await import('../src/art/author-props.js');
const { CHAPTER_BOSSES } = await import('../src/boss-names.js');
const { hueOf } = await import('../src/palette.js');
const own = Object.keys(PROPS).map(Number), kindFor = (n) => A.AUTHOR_KINDS.find((k) => propFor(k, n));
const boss = (kind, prop, au = {}, more = {}) => ({ x: 400, y: 300, r: 40, vs: 1.2, phase: 1, flash: 0, prop, ...more, au: { kind, move: 'idle', k: 0, t: 1, under: false, stun: 0, marks: [], ...au } });

test('each chapter author has a prop of their own, and only on their own body', () => {
  assert.deepEqual(own, Object.keys(CHAPTER_BOSSES).map(Number).filter((n) => CHAPTER_BOSSES[n].name !== 'The Harbourmaster'));
  assert.equal(new Set(own.map((n) => PROPS[n][0])).size, own.length);
  for (const n of own) assert.equal(A.AUTHOR_KINDS.filter((k) => propFor(k, n) === n).length, 1, `${n}`);
  for (const [kind, n] of [['author-night', 3], ['author-night', 11], ['author-sunken', 15], ['author', 1], ['author-draft', undefined]]) assert.equal(propFor(kind, n), 0);
  for (const b of Object.values(PROP_BOX)) assert.ok(-b[1] <= PROP_TOP + 2);
});
test('a prop costs no extra drawing in any pose, and leaves the canvas and the boss as they were', () => {
  for (const n of own) for (const move of ['idle', 'tell', 'act', 'rest']) for (const k of [0.05, 0.4, 0.95]) for (const stun of [0, 1]) for (const phase of [1, 3]) {
    const kind = kindFor(n), env = { time: 2.3, motion: true, player: { x: 50, y: 80 } }, draws = [0, n].map((prop) => { const e = boss(kind, prop, { move, k, stun }, { phase }), was = JSON.stringify(e), c = ctx(); A.drawAuthor(c, e, env); A.drawAuthorMarks(c, e, env); assert.equal(c.depth, 0); assert.equal(JSON.stringify(e), was); return c.count.drawImage; });
    assert.ok(draws[1] <= draws[0], `${n} ${move}: ${draws}`);
  }
  assert.equal(calls.nan, 0);
});
test('his sprites are built at the door, prop and all, and given back', () => {
  for (const n of own) {
    const kind = kindFor(n); A.freeAuthor(kind); A.warmAuthor(kind, n); const built = calls.canvases;
    for (const phase of [1, 2, 3]) for (const move of ['idle', 'tell', 'act', 'rest']) for (const time of [0, 0.3, 1.1]) for (const white of [false, true]) A.drawAuthor(ctx(), boss(kind, n, { move, k: 0.5 }, { phase }), { time, motion: true, player: { x: 0, y: 0 }, white });
    A.drawAuthorFallen(ctx(), { kind, prop: n, x: 0, y: 0, phase: 2, t: 1 }, {});
    assert.equal(calls.canvases, built, `${n} built ${calls.canvases - built} more`); A.freeAuthor(kind);
  }
});
test('no prop wears the blues and teals of the player; green is only the Conservatory\'s plants', () => {
  const src = readFileSync(new URL('../src/art/author-props.js', import.meta.url), 'utf8'), strong = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); return Math.max(...c) - Math.min(...c) >= 40; };
  const plants = new Set(['#86c05e', '#5da04c', '#3f7a3a']);
  for (const hex of src.match(/#[0-9a-f]{6}/g)) if (strong(hex) && !plants.has(hex)) assert.ok(hueOf(hex) < 60 || hueOf(hex) > 265, `${hex} ${hueOf(hex)}`);
  for (const n of own) if (n < 29 || n > 32) assert.ok(![...plants].some((h) => PROPS[n][1].toString().includes(h)), `${n}`);
});
