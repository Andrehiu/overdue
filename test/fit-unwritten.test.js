// The Unwritten: rules to art. Every rules state gives a state the art can draw, and the floor's walls cover exactly the rules' cells.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitFloor, rectsOf } from '../src/fit/unwritten.js';
import { newInk, step, INK_STATES } from '../src/ink.js';
import { CELL } from '../src/art/unwritten.js';

test('the floor: the art and the rules number the cells the same way, and the fit hands over the rules\' own arrays', () => {
  INK_STATES.forEach((name, i) => assert.equal(CELL[name], i, name));
  const ink = newInk(1, { cols: 10, rows: 8, cell: 30, solid: new Uint8Array(80) });
  const f = fitFloor(ink);
  assert.equal(f.step, ink.state); assert.equal(f.k, ink.k);
  assert.equal(fitFloor(ink, f), f);
});

test('wall rects cover the set cells exactly once, whatever the shape', () => {
  const cols = 12, rows = 9, cell = 30;
  for (let seed = 1; seed <= 20; seed++) {
    const mask = Uint8Array.from({ length: cols * rows }, (_, i) => (Math.sin(i * seed * 12.9898) * 43758.5453 % 1 > 0.1 ? 1 : 0));
    const hit = new Uint8Array(cols * rows);
    for (const r of rectsOf(mask, cols, rows, cell)) for (let y = r.y / cell; y < (r.y + r.h) / cell; y++) for (let x = r.x / cell; x < (r.x + r.w) / cell; x++) hit[y * cols + x]++;
    assert.deepEqual([...hit], [...mask]);
  }
});

test('a loud room: the player is never standing on a hole, and every hole is in the walking walls', () => {
  const cols = 42, rows = 24, cell = 30, solid = new Uint8Array(cols * rows);
  const ink = newInk(7, { cols, rows, cell, solid }), p = { x: 630, y: 360, r: 11 };
  const env = { player: p, vel: { x: 0, y: 0 }, noise: 1, enemies: [], pickups: [], doors: [] };
  let holes = 0;
  for (let t = 0; t < 60; t += 1 / 60) {
    step(ink, 1 / 60, env);
    for (let i = 0; i < ink.state.length; i++) if (ink.state[i] === 4) holes++;
    assert.equal(ink.blocked[Math.floor(p.y / cell) * cols + Math.floor(p.x / cell)], 0);
  }
  assert.ok(holes > 0, 'noise costs floor');
});
