// Book 5 in its own rooms: every chapter and room of the Conservatory, 5 seeds each (225 rooms), at top noise, on a landscape phone
// grid. At every check there is a way from where you stand to every edge cell monsters arrive on that was reachable in the bare room.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as V from '../src/vines.js';
import * as A from '../src/arena.js';
import * as F from '../src/flowfield.js';
import * as S from '../src/story.js';

const WINGS = [29, 30, 31, 32, 33];

test('never sealed: 225 Conservatory rooms at Riot, with each chapter\'s own vines, a walking player and no cuts', () => {
  A.setGrid(...A.gridForAspect(844 / 390, true));
  const cols = A.COLS, rows = A.ROWS, C = A.CELL;
  let rooms = 0, most = 0, share = 0;
  for (const wing of WINGS) for (let room = 1; room <= S.roomsIn(wing); room++) for (let seed = 1; seed <= 5; seed++) {
    const a = A.generateArena(S.layoutSeed(wing, room), room, Math.round(S.difficulty(wing, room).shelvesPerHalf * A.areaK()), S.roomShape(wing, room));
    const walk = a.walk || a.solid, v = V.newVines(seed * 97 + wing * 13 + room, { cols, rows, cell: C, solid: a.solid, walk }, S.WINGS[wing - 1].vines);
    const player = { x: A.W / 2, y: A.H / 2, r: 11 }, start = () => [(player.x / C) | 0, (player.y / C) | 0];
    const reach = (grid) => F.computeFlowField(grid, cols, rows, ...start(), true).dist;
    let want = A.edgeCells(walk).map(([x, y]) => y * cols + x);
    const bare = reach(walk);
    want = want.filter((i) => Number.isFinite(bare[i]));
    const rng = (k) => ((seed * 9301 + wing * 331 + room * 77 + k * 49297) % 233280) / 233280;
    let to = { ...player };
    for (let n = 1; n <= 600; n++) {   // 2 minutes, in steps of 0.2 s
      if (n % 25 === 0) to = { x: rng(n) * A.W, y: rng(n + 7) * A.H };
      const d = Math.hypot(to.x - player.x, to.y - player.y) || 1, x = player.x + ((to.x - player.x) / d) * 30, y = player.y + ((to.y - player.y) / d) * 30;
      if (!v.blocked[((y / C) | 0) * cols + ((x / C) | 0)]) { player.x = x; player.y = y; }
      V.step(v, 0.2, { noise: 1, player });
      if (n % 100) continue;
      const dist = reach(v.blocked), lost = want.filter((i) => !v.blocked[i] && !Number.isFinite(dist[i]));
      assert.deepEqual(lost, [], `wing ${wing} room ${room} seed ${seed} step ${n}`);
      assert.ok(V.blockedShare(v) <= Math.max(...[v.cfg.maxBlocked].flat()) + 1e-9);
    }
    rooms++; most = Math.max(most, V.blockedShare(v)); share += V.blockedShare(v);
  }
  assert.ok(rooms >= 200 && most > 0.05, `${rooms} rooms, most closed ${most}`);
  console.log(`# ${rooms} rooms at Riot: closed share of the floor on average ${(share / rooms * 100).toFixed(1)}%, at worst ${(most * 100).toFixed(1)}%`);
});

test('chapters 1 to 4: vines and a few Puffs, more Puffs, then hedges and Snapdragons, then the Hog and Mantiscript in a garden that hears you', async () => {
  const { Rng } = await import('../src/util.js');
  const seen = (wing) => {
    const types = new Set();
    for (let room = 1; room <= S.roomsIn(wing); room++) for (let seed = 1; seed <= 30; seed++) for (const s of S.composeRoom(wing, room, new Rng(seed)).spawns) types.add(s.type);
    return ['snapdragon', 'puff', 'hog', 'mantis'].filter((t) => types.has(t));
  };
  assert.deepEqual(seen(29), ['puff']);
  assert.deepEqual(seen(30), ['snapdragon', 'puff']);
  assert.deepEqual(seen(31), ['snapdragon', 'puff']);
  assert.deepEqual(seen(32), ['snapdragon', 'puff', 'hog', 'mantis']);
  assert.deepEqual(seen(33), ['snapdragon', 'puff', 'hog', 'mantis']);
  assert.ok(S.WINGS[28].vines.cfg.spawnEvery > V.VINES.spawnEvery, 'chapter 1 grows slowly');
  assert.ok(S.WINGS[30].vines.walls && S.WINGS[31].vines.steer);
});
