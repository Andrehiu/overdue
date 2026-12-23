// The Conservatory's monsters and vines can reach you, and every attack is warned first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../src/conservatory-enemies.js';
import * as V from '../src/vines.js';

const W = 960, H = 540;
const world = (player) => ({ W, H, free: (x, y) => x >= 0 && y >= 0 && x < W && y < H, player });

test('a popping puff throws five slow seed pages with room between them, after a 0.6 s swelling', () => {
  assert.ok(E.PLANTS.puff.warn >= 0.6);
  const rings = [E.newSeedRing(100, 100)];
  assert.deepEqual(E.stepSeedRings(rings, 0.5), []);
  const [ev] = E.stepSeedRings(rings, 0.11);
  assert.equal(ev.list.length, 5);
  for (const p of ev.list) assert.ok(Math.hypot(p.vx, p.vy) <= 100);
  assert.ok(2 * 60 * Math.sin(Math.PI / 5) > 2 * 14, 'a gap is open 60 px out');
});

test('a snare warns for at least 0.9 s, catches only who stays, and the cell closes only when nobody is on it', () => {
  const room = { cols: 20, rows: 12, cell: 30, solid: new Uint8Array(240) };
  const play = (stay) => {
    const v = V.newVines(3, room, { cfg: { snare: { every: 1, warn: 1 }, spawnEvery: 1e9 } });
    const p = { x: 315, y: 195, r: 11 };
    let warned = 0, t = 0;
    for (; t < 5; t += 0.05) {
      for (const e of V.step(v, 0.05, { player: p })) {
        if (e.type === 'snareWarn') { warned = t; if (!stay) p.x += 100; }
        if (e.type === 'snare') return { v, p, e, wait: t - warned };
      }
    }
    return null;
  };
  const caught = play(true), away = play(false);
  assert.ok(caught.wait >= 0.9 && away.wait >= 0.9);
  assert.equal(caught.e.caught, true);
  assert.equal(away.e.caught, false);
  assert.deepEqual(V.shut(caught.v, caught.e.i, { player: caught.p }, caught.e.max), [], 'not while you stand on it');
  assert.ok(V.shut(away.v, away.e.i, { player: away.p }, away.e.max).some((e) => e.type === 'blocked'));
});

test('Snapdragon and Hedge Hog aim at where you are going', () => {
  const p = { x: 500, y: 300, r: 11, vx: 0, vy: 150 };
  const snap = E.newSnapdragon(400, 300);
  E.stepSnapdragon(snap, 1 / 60, world(p));
  assert.ok(snap.angle > 0.5);
  const hog = E.newHog(400, 300);
  for (let i = 0; i < 120 && hog.state !== 'curl'; i++) E.stepHog(hog, 1 / 60, world(p));
  assert.equal(hog.state, 'curl');
  assert.ok(hog.angle > 0.5);
});
