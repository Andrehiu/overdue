// Room events (v1.29.0): picker rules, thief flee, book drop. Pure rules, no DOM.
import test from 'node:test';
import assert from 'node:assert/strict';

const load = async () => ({ ...(await import('../src/events.js')), ...(await import('../src/util.js')), ...(await import('../src/story.js')) });

test('picker: never wing 1, never elite / boss / survive, never right after an event', async () => {
  const { roomEvent, Rng } = await load();
  for (let s = 1; s <= 300; s++) {
    assert.equal(roomEvent(new Rng(s), 1, 3, 'normal', 'clear', null), null);
    for (const kind of ['elite', 'boss']) assert.equal(roomEvent(new Rng(s), 5, 4, kind, 'clear', null), null);
    assert.equal(roomEvent(new Rng(s), 5, 3, 'normal', 'survive', null), null);
    for (const prev of ['thief', 'drop']) assert.equal(roomEvent(new Rng(s), 5, 3, 'normal', 'clear', prev), null);
  }
});

test('picker: about 1 in 3 over 3,000 seeded rolls, both events appear, only known ids', async () => {
  const { roomEvent, Rng, hashString } = await load();
  const c = { thief: 0, drop: 0, none: 0 };
  for (let i = 0; i < 3000; i++) c[roomEvent(new Rng(hashString(`events:${i}:4:3`)), 4, 3, 'normal', 'clear', null) ?? 'none']++;
  const share = (c.thief + c.drop) / 3000;
  assert.ok(share > 0.3 && share < 0.37, `share ${share}`);
  assert.ok(c.thief > 400 && c.drop > 400, JSON.stringify(c));
});

test('picker: deterministic per seed', async () => {
  const { roomEvent, Rng } = await load();
  for (const s of [1, 7, 99, 123456]) {
    const a = roomEvent(new Rng(s), 6, 2, 'normal', 'clear', null), b = roomEvent(new Rng(s), 6, 2, 'normal', 'clear', null);
    assert.equal(a, b);
  }
});

test('picker: wings with real rooms never roll on elite, boss or survive rooms (story tables)', async () => {
  const { roomEvent, Rng, roomKind, roomGoal, roomsIn, WINGS } = await load();
  for (let w = 2; w <= WINGS.length; w++) for (let r = 1; r <= roomsIn(w); r++) {
    const kind = roomKind(w, r), goal = roomGoal(w, r);
    for (let s = 1; s <= 60; s++) {
      const ev = roomEvent(new Rng(s * 31 + r), w, r, kind, goal, null);
      if (kind !== 'normal' || goal !== 'clear') assert.equal(ev, null);
    }
  }
});

test('thief flees to the edge away from the player', async () => {
  const { fleeEdge } = await load();
  const W = 960, H = 540;
  // player on the left of the thief: run right
  assert.ok(fleeEdge({ x: 500, y: 270 }, { x: 100, y: 270 }, W, H).x > 900);
  // player on the right: run left
  assert.ok(fleeEdge({ x: 500, y: 270 }, { x: 900, y: 270 }, W, H).x < 60);
  // player above a thief near the bottom: the bottom edge, not back across the room
  const e = fleeEdge({ x: 500, y: 480 }, { x: 500, y: 100 }, W, H);
  assert.ok(e.y > 480 && Math.abs(e.x - 500) < 1);
});

test('thief never flees into the touch buttons or HUD corners, and its edge target is always outside them', async () => {
  const { fleeEdge, thiefBlocked } = await load();
  const W = 960, H = 540;
  assert.equal(thiefBlocked(900, 500, W, H), true);   // under DASH / SHHH
  assert.equal(thiefBlocked(60, 40, W, H), true);     // under the hearts
  assert.equal(thiefBlocked(920, 40, W, H), true);    // under the pause button
  assert.equal(thiefBlocked(480, 30, W, H), true);    // under the room label
  assert.equal(thiefBlocked(480, 270, W, H), false);
  for (let x = 60; x < W; x += 60) for (let y = 60; y < H; y += 60) for (const p of [{ x: 100, y: 100 }, { x: 800, y: 450 }, { x: 480, y: 270 }]) {
    if (thiefBlocked(x, y, W, H)) continue;
    const e = fleeEdge({ x, y }, p, W, H);
    assert.equal(thiefBlocked(e.x, e.y, W, H), false, `target ${e.x},${e.y} from ${x},${y}`);
  }
  // a thief by the bottom-right corner with the player to its left does not target the buttons
  assert.equal(thiefBlocked(...Object.values(fleeEdge({ x: 700, y: 470 }, { x: 300, y: 470 }, W, H)), W, H), false);
});

test('thief heading points away from the player, wobbles, and is a unit vector', async () => {
  const { thiefHeading } = await load();
  const t = { x: 500, y: 270 }, p = { x: 300, y: 270 }, edge = { x: 944, y: 270 };
  const seen = new Set();
  for (let k = 0; k < 40; k++) {
    const h = thiefHeading(t, p, edge, k * 0.2);
    assert.ok(Math.abs(Math.hypot(h.x, h.y) - 1) < 1e-9);
    assert.ok(h.x > 0.5, 'moves away from the player');
    seen.add(Math.round(h.y * 100));
  }
  assert.ok(seen.size > 5, 'the wobble changes the heading');
});

test('thief constants: 3 hits, 10 s, ~1.4x speed, spawns ~3 s in, fines x3', async () => {
  const { THIEF, thiefOpen } = await load();
  assert.deepEqual([THIEF.hp, THIEF.escapeT, THIEF.speedMult, THIEF.spawnT, THIEF.fineMult], [3, 10, 1.4, 3, 3]);
  assert.equal(thiefOpen({ kind: 'thief', done: false }), true);
  assert.equal(thiefOpen({ kind: 'thief', done: true }), false);
  assert.equal(thiefOpen({ kind: 'drop', done: false }), false);
  assert.equal(thiefOpen(null), false);
});

test('book drop needs exactly 5 of 6; 4 is nothing', async () => {
  const { dropWins, dropReachable, dropOpen, dropTime, DROP } = await load();
  assert.equal(DROP.count, 6);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(dropWins), [false, false, false, false, false, true, true]);
  // six books fall over 10 s, starting 2 s in
  assert.equal(dropTime(0), 2); assert.equal(dropTime(5), 12);
  // 5 is still reachable while enough books are left to fall or lie on the floor
  assert.equal(dropReachable(0, 6, 0), true);
  assert.equal(dropReachable(2, 1, 2), true);     // 2 + 1 + 2 = 5
  assert.equal(dropReachable(2, 1, 1), false);    // only 4 possible: the room stops waiting
  assert.equal(dropReachable(5, 0, 0), false);    // already won
  assert.equal(dropOpen({ kind: 'drop', done: false, got: 1, fell: 6, floor: 3 }), false);
  assert.equal(dropOpen({ kind: 'drop', done: false, got: 1, fell: 3, floor: 2 }), true);
  assert.equal(dropOpen({ kind: 'drop', done: true, got: 1, fell: 3, floor: 2 }), false);
});

test('pick label counts every stacked bonus pick plus the normal one', async () => {
  const { pickProgress } = await load();
  // Mystery + Book drop stacked: 2 bonus picks queued, then the normal pick = 3 in all
  assert.deepEqual(pickProgress(2, 0), { n: 1, total: 3 });
  assert.deepEqual(pickProgress(1, 3), { n: 2, total: 3 });
  assert.deepEqual(pickProgress(0, 3), { n: 3, total: 3 });
  // one bonus pick (as before): 1 of 2, 2 of 2
  assert.deepEqual(pickProgress(1, 0), { n: 1, total: 2 });
  assert.deepEqual(pickProgress(0, 2), { n: 2, total: 2 });
});

test('thief lingers 3 s once the room is clear; auto-aim yields to enemies within 150 px', async () => {
  const { THIEF, THIEF_YIELD } = await load();
  assert.equal(THIEF.lingerT, 3); assert.equal(THIEF_YIELD, 150);
});

test('run log: events are additive, optional and ignored by old readers', async () => {
  const { buildRecord, pushRun, normalizeRuns, encodeStats, decodeStats } = await import('../src/runlog.js');
  const base = { version: '1.29.0', mode: 'story', wing: 3, room: 4, result: 'd', counters: null };
  const plain = buildRecord(base);
  assert.equal('ev' in plain, false, 'no field when nothing happened');
  const rec = buildRecord({ ...base, events: [{ r: 2, k: 'thief', o: 'caught' }, { r: 4, k: 'drop', o: 6 }] });
  assert.deepEqual(rec.ev, [{ r: 2, k: 'thief', o: 'caught' }, { r: 4, k: 'drop', o: 6 }]);
  assert.equal(rec.v, 1);
  const back = decodeStats(encodeStats(pushRun([], rec)));
  assert.equal(back.ok, true);
  assert.deepEqual(back.runs[0].ev, rec.ev);
  assert.equal(normalizeRuns([plain, rec]).length, 2);
});
