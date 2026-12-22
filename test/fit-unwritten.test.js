// The Unwritten: rules to art. Every rules state gives a state the art can draw, and the floor's walls cover exactly the rules' cells.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitFloor, rectsOf, fitTypos, fitPen, fitBlot, fitDraft, MAP, ART_ONLY } from '../src/fit/unwritten.js';
import { newTypos, newPen, newBlot, newDraft, split, stepAll } from '../src/unwritten-enemies.js';
import { Rng } from '../src/util.js';
import { newInk, step, INK_STATES } from '../src/ink.js';
import * as ART from '../src/art/unwritten.js';
const { CELL } = ART;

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

// ---------------------------------------------------------------- the monsters
const TYPES = { typo: ART.TYPO_STATES, pen: ART.PEN_STATES, blot: ART.BLOT_STATES, draft: ART.DRAFT_STATES };

test('every monster state the rules can reach has a drawable art state', () => {
  for (const [type, states] of Object.entries(TYPES)) {
    for (const s of Object.values(MAP[type])) assert.ok(states.includes(s), `${type}: ${s}`);
    for (const s of ART_ONLY[type]) assert.ok(states.includes(s), `${type}: ${s}`);
  }
});

test('a long fight: every state the rules pass through is mapped and every figure has finite numbers', () => {
  const rng = new Rng(7), player = { x: 420, y: 240, r: 11 };
  const env = { W: 844, H: 480, player, playerVel: { x: 0, y: 0 }, playerSpeed: 210, rng, dash: null, threw: null, fireRate: 4, hpFrac: 1 };
  const crew = newTypos(200, 120, rng, 4), pen = newPen(600, 120, rng), blot = newBlot(150, 350), draft = newDraft(600, 350, rng);
  let list = [...crew, pen, blot, draft];
  const seen = { typo: new Set(), pen: new Set(), blot: new Set(), draft: new Set() }, figs = new Map();
  for (let i = 0; i < 60 * 90; i++) {
    const t = i / 60;
    player.x = 420 + Math.cos(t * 0.7) * 150; player.y = 240 + Math.sin(t * 1.1) * 100;
    env.threw = i % 90 === 0 ? 0 : null;
    env.dash = i % 300 < 10 ? { x: 1, y: 0 } : null;
    stepAll(list, 1 / 60, env);
    if (i === 60 * 30) list = list.filter((m) => m !== blot).concat(split(blot, env));
    for (const m of list) {
      let f = figs.get(m);
      if (!f) figs.set(m, f = {});
      if (m.type === 'typo') fitTypos(m.group, f, player);
      else ({ pen: fitPen, blot: fitBlot, draft: fitDraft })[m.type](m, f, player);
      assert.ok(TYPES[m.type].includes(f.state), `${m.type}: ${m.state} -> ${f.state}`);
      for (const k of ['x', 'y', 'r', 't', 'k']) assert.ok(Number.isFinite(f[k]), `${m.type} ${f.state}: ${k} = ${f[k]}`);
      seen[m.type].add(f.state);
    }
  }
  for (const [type, map] of Object.entries(MAP)) for (const s of Object.values(map)) assert.ok(seen[type].has(s), `${type} never reached ${s}`);
});

test('BANG: the line shown in the warning is where the gap opens', () => {
  const rng = new Rng(3), player = { x: 420, y: 240, r: 11 };
  const env = { W: 844, H: 480, player, playerVel: { x: 0, y: 0 }, rng, dash: null, threw: null };
  const list = newTypos(200, 120, rng, 4), g = list[0].group;
  g.next = 2;   // BANG
  let line = null, pages = null;
  for (let i = 0; i < 600 && !pages; i++) {
    for (const v of stepAll(list, 1 / 60, env)) if (v.type === 'pages') pages = v.list;
    if (g.state === 'warn') line = { ...g.line };
  }
  assert.ok(pages && line);
  const a = Math.atan2(line.y1 - line.y0, line.x1 - line.x0);
  for (const p of pages) {
    const off = Math.abs(Math.atan2(Math.sin(Math.atan2(p.vy, p.vx) - a), Math.cos(Math.atan2(p.vy, p.vx) - a)));
    assert.ok(off > 0.1, 'no page flies down the shown line');
  }
});
