import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../src/duel.js';
import { Rng } from '../src/util.js';

const { DUEL, CHAPTERS } = D;
const DT = 1 / 60;
const crowd = (n) => [...Array.from({ length: n - 1 }, (_, i) => ({ id: i + 1, x: 100 + 50 * Math.cos(i), y: 100 + 50 * Math.sin(i * 2) })), { id: 99, x: 101, y: 101, gunslinger: true }];
const env = (o = {}) => ({ noise: 0, roomT: 30, enemies: 5, roomFines: 40, nearest: 300, gunslingerAlive: true, player: { x: 0, y: 0 }, targets: crowd(5), ...o });
const types = (ev) => ev.map((e) => e.type);
/** Step until `pred(events, view)`; returns every event seen. */
function until(d, pred, e = env(), dt = DT, max = 4000) {
  const all = [];
  for (let i = 0; i < max; i++) {
    const ev = D.step(d, dt, e);
    all.push(...ev.map((x) => ({ ...x, at: d.clock })));
    if (pred(ev, D.view(d))) return all;
  }
  assert.fail(`never got there (state ${d.state})`);
}
const to = (d, state, e) => until(d, () => d.state === state, e);
const duelAt = (chapter, noise = 0, seed = 1, opts = {}) => { const d = D.createDuel(seed, chapter, opts); to(d, 'toll', env({ noise })); return d; };
/** A tap `rel` seconds after the moment `key` of the running duel, pressed between two frames. */
function tapAt(d, key, rel, e) {
  const target = d.t[key] + rel;
  while (d.clock + DT <= target) D.step(d, DT, e);
  return D.tap(d, target - d.clock, e);
}
const result = (ev) => ev.find((x) => x.type === 'result')?.result;

test('every state in order, with its events; progress runs 0..1', () => {
  const d = D.createDuel(3, 1), seen = [], all = [];
  for (let i = 0; i < 2000 && d.state !== 'over'; i++) {
    all.push(...D.step(d, DT, env()));
    const v = D.view(d);
    assert.ok(v.k >= 0 && v.k <= 1, `${v.state} k=${v.k}`);
    assert.ok(['stare', 'bluff', 'twitch', 'draw'].includes(v.hand.pose) && v.hand.k >= 0 && v.hand.k <= 1);
    assert.ok(['idle', 'enter', 'stare', 'bluff', 'twitch', 'draw', 'shot', 'hit', 'defeated'].includes(v.figure));
    if (v.ring !== null) assert.ok(v.ring.r <= 1 && v.ring.r > -0.4 && v.ring.band > 0 && !v.ring.broken, 'an honest ring is never broken');
    const tag = v.state + (v.toll || '');
    if (seen.at(-1) !== tag) seen.push(tag);
  }
  assert.deepEqual(seen, ['toll1', 'toll2', 'toll3', 'stepOut', 'stare', 'ring', 'now', 'result', 'over']);
  assert.deepEqual(types(all), ['duelStart', 'freeze', 'toll', 'toll', 'toll', 'stepOut', 'swap', 'stare', 'ring', 'hand', 'now',
    'swap', 'result', 'unfreeze', 'throwsOn', 'enemyShot', 'noiseUp']);
  assert.equal(D.view(d).button, 'shhh');
});

test('clean: one shot per enemy, the gunslinger last; the bounty by tier, counted up shot by shot; no noise, no enemy shot', () => {
  const bounties = DUEL.tierAt.map((noise) => {
    const e = env({ noise }), d = duelAt(1, noise);
    to(d, 'ring', e);
    const { events } = tapAt(d, 'perfectAt', 0, e);
    assert.equal(result(events), 'clean');
    const all = [...events, ...to(d, 'result', e)], shots = all.filter((x) => x.type === 'shot');
    assert.deepEqual(shots.map((x) => x.id).sort((a, b) => a - b), [1, 2, 3, 4, 99]);
    assert.ok(shots.at(-1).id === 99 && shots.at(-1).last && shots.filter((x) => x.last).length === 1);
    assert.deepEqual(shots.map((x) => x.n), [1, 2, 3, 4, 5]);
    assert.ok(!types(all).includes('noiseUp') && !types(all).includes('enemyShot'));
    assert.equal(all.find((x) => x.type === 'volleyStart').noisy, false);
    assert.deepEqual(types(all.slice(-3)), ['volleyEnd', 'unfreeze', 'throwsOn']);
    return shots.reduce((a, x) => a + x.coins, 0) + all.find((x) => x.type === 'volleyEnd').coins;
  });
  assert.deepEqual(bounties, [6, 10, 16, 24]);
});

test('volley: at most 1.0 s with 1, 10 and 60 enemies, gaps speed up, the crowd frozen and the player safe even when the crowd moves', () => {
  for (const n of [1, 2, 3, 10, 60]) {
    const e = env({ targets: crowd(n) }), d = duelAt(3);
    to(d, 'ring', e);
    const { events } = tapAt(d, 'perfectAt', 0, e), t0 = d.clock;
    assert.ok(types(events).includes('freeze'), 'chapter 3 freezes for the volley');
    assert.ok(D.invulnerable(d) && D.view(d).frozen && D.holdsRoom(d));
    assert.deepEqual(D.tap(d, 0, e), { used: true, events: [] });
    const all = until(d, () => d.state === 'result', e, 0.001);
    const at = all.filter((x) => x.type === 'shot').map((x) => x.at - t0);
    assert.equal(at.length, n);
    assert.ok(at[0] >= 0.15 - 1e-9 && at.at(-1) <= 1.0 + 0.002, `${n}: ${at[0]}..${at.at(-1)}`);
    if (n > 2) assert.ok(at.at(-1) - at.at(-2) > 0.199, 'a pause before the huge book');
    if (n === 10) for (let i = 2; i < n - 1; i++) assert.ok(at[i] - at[i - 1] <= at[i - 1] - at[i - 2] + 0.002 || i === 2);
    assert.ok(!D.invulnerable(d));
  }
  const g = D.volleyGaps(10);
  assert.ok(Math.abs(g[1] - 0.09 * (0.65 / (8 * 0.065))) < 1e-9 || g[1] === 0.09);
  assert.ok(D.volleyGaps(60).every((x) => x > 0));
});

test('volley order: nearest first, round the room, gunslinger (or boss) last; a gone target costs no time and no bounty', () => {
  const at = (id, a, r, o = {}) => ({ id, x: r * Math.cos(a), y: r * Math.sin(a), ...o });
  const list = [at('g', 0.1, 1, { gunslinger: true }), at('c', 3, 60), at('a', 1, 20), at('b', 2, 90), at('d', -1, 50)];
  assert.deepEqual(D.volleyOrder(list, { x: 0, y: 0 }).map((t) => t.id), ['a', 'b', 'c', 'd', 'g']);
  assert.equal(D.volleyOrder([at('boss', 0, 1, { boss: true }), at('m', 1, 5)]).at(-1).id, 'boss');
  for (const gone of [[1], [1, 2, 3, 4], [99]]) {
    const e = env({ isAlive: (id) => !gone.includes(id) }), d = duelAt(1);
    to(d, 'ring', e);
    tapAt(d, 'perfectAt', 0, e);
    const t0 = d.clock, all = until(d, () => d.state === 'result', e, 0.001), shots = all.filter((x) => x.type === 'shot');
    assert.equal(shots.length, 5 - gone.length);
    assert.ok(shots[0].at - t0 < 0.155, 'the opening beat, no more');
    assert.equal(shots.reduce((a, x) => a + x.coins, 0) + all.find((x) => x.type === 'volleyEnd').coins, 6);
  }
});

test('volley interrupted: the run ends or the room changes, it ends cleanly', () => {
  for (const stop of ['playerDown', 'cancel']) {
    const e = env(), d = duelAt(3);
    to(d, 'ring', e);
    tapAt(d, 'perfectAt', 0, e);
    until(d, (ev) => ev.some((x) => x.type === 'shot'), e);
    const ev = stop === 'cancel' ? D.cancel(d) : D.step(d, DT, env({ playerDown: true }));
    assert.deepEqual(types(ev), ['volleyEnd', 'unfreeze', 'throwsOn']);
    assert.ok(ev[0].aborted && ev[0].coins === 0 && d.state === 'over' && !D.holdsRoom(d) && !D.invulnerable(d));
    assert.deepEqual(D.step(d, 1, e), []);
    assert.deepEqual(D.cancel(d), []);
  }
  const d = duelAt(1);
  assert.ok(types(D.cancel(d)).includes('unfreeze'));
});

test('a boss takes 12% and never dies of it', () => {
  assert.equal(D.bossDamage(1000, 1000), 120);
  assert.equal(D.bossDamage(100, 1000), 99);
  assert.equal(D.bossDamage(1, 1000), 0);
});

test('early: a miss, noise up one tier, no shot; late: the gunslinger shoots once', () => {
  const e = env({ noise: 0.35 });
  let d = duelAt(1, 0.35);
  to(d, 'ring', e);
  let { events } = tapAt(d, 'openAt', -0.02, e);
  assert.equal(result(events), 'early');
  assert.equal(events.find((x) => x.type === 'noiseUp').to, 0.6);
  assert.ok(!types(events).includes('enemyShot') && !types(events).includes('hugeBook') && !types(events).includes('bounty'));
  d = duelAt(1, 0.35);
  to(d, 'ring', e);
  ({ events } = tapAt(d, 'lateAt', 0.01, e));
  assert.equal(result(events), 'late');
  const shot = events.filter((x) => x.type === 'enemyShot');
  assert.equal(shot.length, 1);
  assert.ok(shot[0].damage === 1 && shot[0].dodgeable && shot[0].flight >= 0.35);
  assert.equal(D.tap(d, 0, e).used, false, 'after the result the button is SHHH! again');
});

test('the window: at least 0.30 s at the slowest, never under 0.18 s at Riot, and a tap is judged by its own time', () => {
  for (let tier = 0; tier < 4; tier++) {
    const w = DUEL.lag[tier];
    assert.ok(w >= (tier === 0 ? 0.3 : 0.18), `tier ${tier}: ${w}`);
    if (tier) assert.ok(w <= DUEL.lag[tier - 1] && DUEL.ring[tier] < DUEL.ring[tier - 1], 'louder = faster');
    const noise = DUEL.tierAt[tier], e = env({ noise });
    for (const [key, rel, want] of [['openAt', -0.001, 'early'], ['openAt', 0.001, 'clean'], ['lateAt', -0.001, 'clean'], ['lateAt', 0.001, 'late']]) {
      const d = duelAt(1, noise);
      to(d, 'ring', e);
      assert.equal(result(tapAt(d, key, rel, e).events), want, `tier ${tier} ${key} ${rel}`);
    }
  }
  // a queued tap that reaches the game just after the frame that passed the window still counts
  const d = duelAt(1), e = env();
  to(d, 'now', e);
  while (d.clock < d.t.lateAt) D.step(d, DT, e);
  assert.equal(d.state, 'now');
  assert.equal(result(D.tap(d, d.t.lateAt - d.clock - 0.005, e).events), 'clean');
});

test('tap during the tolls is SHHH!, never DRAW; a dead time follows the swap; the tier is read after the tolls', () => {
  const d = duelAt(1, 0.9), loud = env({ noise: 0.9 });
  for (const toll of [1, 2, 3]) {
    until(d, () => d.toll === toll, loud);
    const r = D.tap(d, 0.01, loud);
    assert.deepEqual(types(r.events), ['shhh']);
    assert.equal(d.state, 'toll');
  }
  to(d, 'stepOut', env({ noise: 0 }));   // SHHH! reset the noise
  assert.equal(d.tier, 0);
  const r = D.tap(d, DUEL.dead - 0.05, env());
  assert.ok(r.used && !r.events.length && d.state === 'stepOut');
  assert.equal(result(D.tap(d, DUEL.dead + 0.01, env()).events), 'early');
});

test('bluffs: the hand shows it at least 0.35 s before the ring lies, over 200 seeds; never two in a row', () => {
  let bluffs = 0;
  const kinds = new Set();
  for (let seed = 1; seed <= 200; seed++) {
    const d = D.createDuel(seed, 2);
    let last = false;
    for (let room = 0; room < 4; room++) {
      D.startRoom(d);
      const e = env({ noise: DUEL.tierAt[(seed + room) % 4] });
      const rings = [], ev = [], poses = [];
      while (d.state !== 'over') {
        ev.push(...D.step(d, DT, e).map((x) => ({ ...x, at: d.clock })));
        const v = D.view(d);
        if (v.ring !== null) {
          rings.push({ at: d.clock, r: v.ring.r, broken: v.ring.broken });
          if (poses.at(-1) !== v.hand.pose) poses.push(v.hand.pose);
        }
      }
      const lie = ev.find((x) => x.type === 'bluff'), feint = ev.find((x) => x.type === 'hand' && x.pose === 'bluff');
      assert.equal(!!lie, !!feint);
      assert.deepEqual(poses, lie ? ['stare', 'bluff', 'stare', 'twitch'] : ['stare', 'twitch'], `seed ${seed}`);
      assert.equal(rings.some((s) => s.broken), !!lie);
      if (lie) {
        assert.ok(!last, `seed ${seed}: two bluffs in a row`);
        bluffs++; kinds.add(lie.kind);
        assert.ok(d.t.lie.at - d.t.lie.tellAt >= 0.35 && d.t.lie.tellAt >= d.t.ringAt, `seed ${seed}`);
        assert.ok(lie.at - feint.at >= 0.35, `seed ${seed}: ${lie.at - feint.at}`);
        // the ring really lies: it stops or goes backwards, and the window is later than an honest ring would give
        assert.ok(rings.some((s, i) => i && s.at > d.t.lie.at && s.r >= rings[i - 1].r));
        assert.ok(d.t.openAt > d.t.ringAt + d.t.T, 'a tap at the honest moment is early');
      } else assert.ok(rings.every((s, i) => !i || s.r <= rings[i - 1].r), 'an honest ring only closes');
      last = !!lie;
    }
  }
  assert.ok(bluffs > 200 && kinds.size === 2, `${bluffs} ${[...kinds]}`);
});

test('the hand drops only when the band lights: never during the ring, and a tap right then is clean', () => {
  for (let tier = 0; tier < 4; tier++) {
    const e = env({ noise: DUEL.tierAt[tier] }), d = duelAt(1, DUEL.tierAt[tier]);
    to(d, 'ring', e); until(d, () => d.state === 'now', e, 0.001);
    for (let v = D.view(d); v.state === 'now'; D.step(d, 0.001, e), v = D.view(d)) {
      assert.equal(v.hand.pose, 'twitch');
      assert.ok(Math.abs(v.ring.r) <= v.ring.band + 0.002 || d.clock > d.t.lateAt, 'band lit');
    }
    const r = duelAt(1, DUEL.tierAt[tier]);
    to(r, 'ring', e);
    for (; r.state === 'ring'; D.step(r, 0.001, e)) { const v = D.view(r); assert.ok(v.hand.pose === 'stare' && v.ring.r > v.ring.band - 0.002); }
  }
});

test('Wanted: hold SHHH! 0.4 s to call, on the nearest elite else the nearest enemy', () => {
  const targets = [{ id: 1, x: 10, y: 0 }, { id: 2, x: 90, y: 0, elite: true }, { id: 3, x: 50, y: 0, elite: true }, { id: 4, x: 1, y: 0, boss: true }];
  assert.equal(D.pickTarget(targets).id, 3);
  assert.equal(D.pickTarget(targets.slice(0, 1)).id, 1);
  const d = D.createDuel(1, 4), e = env({ noise: 0.7, targets });
  assert.ok(D.canCall(d, e) && !D.canCall(d, env({ noise: 0.4 })) && !D.canCall(D.createDuel(1, 2), e));
  assert.deepEqual(D.holdCall(d, 0.2, e), { k: 0.5, events: [] });
  const r = D.holdCall(d, 0.4, e);
  assert.ok(r.k === 1 && types(r.events)[0] === 'duelStart' && d.target === 3 && !D.canCall(d, e));
  assert.deepEqual(D.holdCall(d, 0.5, e), { k: 0, events: [] });
});

test('the volley view feeds the art: each book flies to its landing, the huge one winds up first', () => {
  const e = env({ targets: crowd(4) }), d = duelAt(1);
  to(d, 'ring', e);
  tapAt(d, 'perfectAt', 0, e);
  let wound = 0, landed = 0, prev = null;
  while (d.state === 'volley') {
    const v = D.view(d).volley;
    assert.ok(v.next.k >= 0 && v.next.k <= 1 && v.of === 4 && v.n + 1 === v.next.n);
    if (v.next.last) wound = Math.max(wound, v.wind); else assert.equal(v.wind, 0);
    if (prev && prev.next.n === v.next.n) assert.ok(v.next.k >= prev.next.k);
    prev = v;
    for (const x of D.step(d, 0.002, e)) if (x.type === 'shot') { landed++; assert.equal(x.id, v.next.id); }
  }
  assert.ok(landed === 4 && wound === 1 && D.view(d).volley === null);
});

test('when it starts: not in the first 5 s, not while stunned, during a boss warning or with no enemy; calm first, but not for ever', () => {
  const never = (e) => { const d = D.createDuel(1, 1); for (let i = 0; i < 1800; i++) D.step(d, DT, e); assert.equal(d.state, 'idle'); };
  never(env({ roomT: 4.9 })); never(env({ stunned: true })); never(env({ bossWarning: true })); never(env({ enemies: 0 })); never(env({ playerDown: true }));
  for (let seed = 1; seed < 50; seed++) assert.ok(D.createDuel(seed, 1).autoAt >= 5);
  const d = D.createDuel(1, 1);
  for (let i = 0; i < 600; i++) D.step(d, DT, env({ nearest: 40 }));
  assert.equal(d.state, 'idle', 'an enemy is on top of you');
  to(d, 'toll', env({ nearest: 40 }));
});

test('Wanted: from Rowdy up the player calls it, on any enemy, once each time the noise climbs there', () => {
  const d = D.createDuel(1, 4), loud = env({ noise: 0.7 });
  for (let i = 0; i < 1800; i++) D.step(d, DT, loud);
  assert.equal(d.state, 'idle');
  assert.deepEqual(D.call(d, env({ noise: 0.5 }), 7), [], 'too quiet');
  assert.deepEqual(D.call(d, env({ noise: 0.7, stunned: true }), 7), []);
  assert.deepEqual(types(D.call(d, loud, 7)), ['duelStart', 'toll']);
  const ev = to(d, 'stepOut', loud);
  assert.equal(ev.find((x) => x.type === 'stepOut').target, 7);
  to(d, 'idle', loud);
  assert.deepEqual(D.call(d, loud, 8), [], 'used up while it stays loud');
  D.startRoom(d);
  assert.deepEqual(D.call(d, loud, 8), [], 'a new room does not give it back');
  D.step(d, DT, env({ noise: 0.5, stunned: true }));   // (stunned, so no duel comes by itself)
  assert.equal(D.call(d, loud, 8).length, 2, 'it dropped and climbed back');
  to(d, 'idle', loud);
  to(D.createDuel(1, 4), 'toll', env({ noise: 0.1 }));   // below Rowdy it comes by itself
  assert.deepEqual(D.call(D.createDuel(1, 1), loud, 1), [], 'other chapters have no call');
});

test('a death on either side mid-duel unfreezes everything', () => {
  for (const state of ['toll', 'stepOut', 'stare', 'ring', 'now']) for (const [bad, reason] of [[{ playerDown: true }, 'playerDown'], [{ enemies: 0 }, 'noEnemies'], [{ gunslingerAlive: false }, 'gunslingerDown']]) {
    if (state === 'toll' && reason === 'gunslingerDown') continue;   // nobody has stepped out yet
    const d = duelAt(1);
    to(d, state);
    const ev = D.step(d, DT, env(bad));
    assert.ok(types(ev).includes('unfreeze') && types(ev).includes('throwsOn'), `${state} ${reason}`);
    assert.equal(ev.find((x) => x.type === 'abort').reason, reason);
    assert.ok(!D.holdsRoom(d) && !D.view(d).frozen && D.view(d).button === 'shhh');
  }
});

test('the room is held only while a duel runs', () => {
  const d = D.createDuel(1, 1);
  assert.ok(!D.holdsRoom(d));
  to(d, 'toll'); assert.ok(D.holdsRoom(d));
  to(d, 'result'); assert.ok(D.holdsRoom(d));
  to(d, 'over'); assert.ok(!D.holdsRoom(d));
});

test('the boss duels three times at his health marks: honest, bluff, crowd moving', () => {
  const d = D.createDuel(5, 5);
  D.startRoom(d, { boss: true });
  const seen = [];
  for (const [i, mark] of DUEL.bossMarks.entries()) {
    assert.equal(D.bossFloor(d), mark);
    for (let k = 0; k < 600; k++) D.step(d, DT, env({ bossHp: mark + 0.01 }));
    assert.equal(d.state, 'idle', 'not before the mark');
    for (let k = 0; k < 600; k++) D.step(d, DT, env({ bossHp: mark, roomT: 4 }));
    assert.equal(d.state, 'idle', 'not in the first 5 s');
    const e = env({ bossHp: mark });
    assert.ok(D.duelPending(d, e));
    const ev = until(d, () => d.state === 'result', e);
    seen.push({ bluff: types(ev).includes('bluff'), frozen: types(ev).includes('freeze') });
    assert.equal(D.bossFloor(d), DUEL.bossMarks[i + 1] || 0, 'the huge book may take him to the next mark');
    to(d, i < 2 ? 'idle' : 'over', e);
  }
  assert.deepEqual(seen, [{ bluff: false, frozen: true }, { bluff: true, frozen: true }, { bluff: false, frozen: false }]);
  // a duel that can't start is dropped after bossWait, so the boss can always be finished
  D.startRoom(d, { boss: true });
  for (let k = 0; k < 60 * 30; k++) D.step(d, DT, env({ bossHp: D.bossFloor(d), bossWarning: true }));
  assert.equal(D.bossFloor(d), 0);
});

test('off switch: duels false', () => {
  const d = D.createDuel(1, 5, { duels: false });
  D.startRoom(d, { boss: true });
  for (let i = 0; i < 1800; i++) assert.deepEqual(D.step(d, DT, env({ bossHp: 0.1, noise: 1 })), []);
  assert.deepEqual(D.call(d, env({ noise: 1 })), []);
  assert.ok(!D.holdsRoom(d) && D.bossFloor(d) === 0 && !D.tap(d, 0, env()).used);
});

test('no soft lock: 200 rooms per chapter with random play, noise, deaths and frame times', () => {
  for (const chapter of Object.keys(CHAPTERS).map(Number)) {
    const rng = new Rng(chapter), d = D.createDuel(chapter, chapter);
    let duels = 0;
    for (let room = 0; room < 200; room++) {
      const boss = chapter === 5 && room % 4 === 0;
      D.startRoom(d, { boss });
      let held = 0, hp = 1, t = 0, frozen = 0;
      const act = (ev) => { for (const x of ev) { if (x.type === 'freeze') frozen++; if (x.type === 'unfreeze') frozen--; if (x.type === 'duelStart') duels++; assert.ok(frozen === 0 || frozen === 1); } };
      while (t < 90 && !(boss && hp <= 0)) {
        const dt = rng.chance(0.02) ? 0.2 : DT;
        t += dt;
        hp = Math.max(D.bossFloor(d), hp - (boss ? dt / 40 : 0));
        const e = env({ roomT: t, noise: rng.next(), nearest: rng.float(0, 400), stunned: rng.chance(0.05), bossWarning: rng.chance(0.05),
          targets: crowd(1 + Math.floor(rng.next() * 20)), isAlive: () => !rng.chance(0.05), enemies: rng.chance(0.002) ? 0 : 3, playerDown: rng.chance(0.0005), gunslingerAlive: !rng.chance(0.002), bossHp: boss ? hp : undefined });
        act(D.step(d, dt, e));
        if (rng.chance(0.01)) act(D.tap(d, rng.float(0, dt), e).events);
        if (rng.chance(0.001)) act(D.cancel(d));
        if (rng.chance(0.01)) act(D.call(d, e, 1));
        held = D.holdsRoom(d) ? held + dt : 0;
        assert.ok(held < 10, `chapter ${chapter} room ${room}: held ${held}`);
      }
      if (boss) assert.ok(hp <= 0, `chapter ${chapter} room ${room}: boss stuck at ${hp}`);
      for (let i = 0; i < 600; i++) act(D.step(d, DT, env({ roomT: t, enemies: 0 })));
      act(D.cancel(d));
      assert.ok(!D.holdsRoom(d) && frozen === 0, `chapter ${chapter} room ${room}`);
    }
    assert.ok(duels > 100, `chapter ${chapter}: ${duels}`);
  }
});

test('same seed = same run', () => {
  const run = (seed) => {
    const d = D.createDuel(seed, 2), log = [];
    for (let room = 0; room < 10; room++) { D.startRoom(d); for (let i = 0; i < 1200; i++) for (const e of D.step(d, DT, env({ noise: (room % 4) * 0.3 }))) log.push([i, e.type, e.kind, e.pose]); }
    return JSON.stringify(log);
  };
  assert.equal(run(9), run(9));
  assert.notEqual(run(9), run(10));
});

// ---- Simulated players. A player is what they do with each duel: the time they tap (or null). ----
// perfect: taps mid-band. average: reacts only to the hand ("tap when it drops"), 250 +- 60 ms after it drops; in a
// bluff they ignore the raised hand FOOLED of the time and tap when an honest ring would have been perfect. never: no tap.
const FOOLED = 0.3;
const gauss = (rng) => Math.sqrt(-2 * Math.log(1 - rng.next())) * Math.cos(2 * Math.PI * rng.next());
const react = (rng) => 0.25 + 0.06 * gauss(rng);
const PLAYERS = {
  perfect: (t) => t.perfectAt,
  average: (t, rng) => (t.lie && rng.chance(FOOLED) ? t.ringAt + t.T + 0.06 * gauss(rng) : t.openAt + react(rng)),
  never: () => null,
};
function simulate(player, tier, bluff, n = 4000) {
  const rng = new Rng(11), d = D.createDuel(2, 1, { bluff: bluff ? 1 : 0 }), e = env({ noise: DUEL.tierAt[tier] });
  const out = { clean: 0, early: 0, late: 0, bounty: 0, hits: 0 };
  for (let i = 0; i < n; i++) {
    D.cancel(d); D.startRoom(d); d.lastBluff = false;
    to(d, 'toll', e);
    until(d, () => d.state === 'stepOut', e, 0.2);
    const t = d.t, at = PLAYERS[player](t, rng);
    let ev;
    if (at === null) ev = until(d, () => d.state === 'result', e, 0.05);
    else ev = D.tap(d, at - d.clock, e).events;
    out[result(ev)]++;
    if (result(ev) === 'clean') out.bounty += DUEL.bounty[tier];
    out.hits += ev.filter((x) => x.type === 'enemyShot').length;
  }
  for (const k in out) out[k] /= n;
  return out;
}

test('simulated players: the average player is clean about 80% at Quiet and about 50% at Riot', () => {
  const rows = [];
  for (const player of Object.keys(PLAYERS)) for (const bluff of [false, true]) for (let tier = 0; tier < 4; tier++) {
    const r = simulate(player, tier, bluff);
    rows.push({ player, duel: bluff ? 'bluff' : 'honest', tier: ['Quiet', 'Murmur', 'Rowdy', 'Riot'][tier], ...r });
    if (player === 'perfect') assert.equal(r.clean, 1);
    if (player === 'never') { assert.equal(r.late, 1); assert.equal(r.hits, 1, 'at most one hit per duel'); assert.equal(r.bounty, 0); }
    if (player === 'average' && !bluff && tier === 0) assert.ok(Math.abs(r.clean - 0.8) < 0.04, `Quiet ${r.clean}`);
    if (player === 'average' && !bluff && tier === 3) assert.ok(Math.abs(r.clean - 0.5) < 0.04, `Riot ${r.clean}`);
    if (player === 'average' && bluff) assert.ok(Math.abs(r.early - FOOLED) < 0.04, `bluff early ${r.early}`);
  }
  if (process.env.DUEL_TABLE) console.table(rows);
});
