import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../src/duel.js';
import { Rng } from '../src/util.js';

const { DUEL, CHAPTERS } = D;
const DT = 1 / 60;
const env = (o = {}) => ({ noise: 0, roomT: 30, enemies: 5, roomFines: 40, nearest: 300, gunslingerAlive: true, ...o });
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
    assert.ok(['rest', 'low', 'raised'].includes(v.hand.pose) && v.hand.k >= 0 && v.hand.k <= 1);
    if (v.ring !== null) assert.ok(v.ring.r >= 0 && v.ring.r <= 1 && !v.ring.broken, 'an honest ring is never broken');
    const tag = v.state + (v.toll || '');
    if (seen.at(-1) !== tag) seen.push(tag);
  }
  assert.deepEqual(seen, ['toll1', 'toll2', 'toll3', 'stepOut', 'stare', 'ring', 'now', 'result', 'over']);
  assert.deepEqual(types(all), ['duelStart', 'freeze', 'toll', 'toll', 'toll', 'stepOut', 'swap', 'stare', 'ring', 'hand', 'now',
    'unfreeze', 'swap', 'throwsOn', 'result', 'enemyShot', 'noiseUp']);
  assert.equal(D.view(d).button, 'shhh');
});

test('clean: huge book, bounty by tier, no noise; no enemy shot', () => {
  const bounties = DUEL.tierAt.map((noise) => {
    const e = env({ noise }), d = duelAt(1, noise);
    to(d, 'ring', e);
    const { events } = tapAt(d, 'closeAt', 0.1, e);
    assert.equal(result(events), 'clean');
    assert.ok(!types(events).includes('noiseUp') && !types(events).includes('enemyShot'));
    assert.equal(events.find((x) => x.type === 'hugeBook').noisy, false);
    return events.find((x) => x.type === 'bounty').coins;
  });
  assert.deepEqual(bounties, [6, 10, 16, 24]);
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
    const w = DUEL.lead + DUEL.lag[tier];
    assert.ok(w >= (tier === 3 ? 0.18 : 0.3), `tier ${tier}: ${w}`);
    if (tier) assert.ok(w <= DUEL.lead + DUEL.lag[tier - 1] && DUEL.ring[tier] < DUEL.ring[tier - 1], 'louder = faster');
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
      const lie = ev.find((x) => x.type === 'bluff'), feint = ev.find((x) => x.type === 'hand' && x.pose === 'raised');
      assert.equal(!!lie, !!feint);
      assert.deepEqual(poses, lie ? ['low', 'raised', 'low'] : ['low']);
      assert.equal(rings.some((s) => s.broken), !!lie);
      if (lie) {
        assert.ok(!last, `seed ${seed}: two bluffs in a row`);
        bluffs++; kinds.add(lie.kind);
        assert.ok(d.t.lie.at - d.t.lie.tellAt >= 0.35 && d.t.lie.tellAt >= d.t.ringAt, `seed ${seed}`);
        assert.ok(lie.at - feint.at >= 0.35, `seed ${seed}: ${lie.at - feint.at}`);
        // the ring really lies: it stops or goes backwards, and the window is later than an honest ring would give
        assert.ok(rings.some((s, i) => i && s.at > d.t.lie.at && s.r >= rings[i - 1].r));
        assert.ok(d.t.openAt > d.t.ringAt + d.t.T);
      } else assert.ok(rings.every((s, i) => !i || s.r <= rings[i - 1].r), 'an honest ring only closes');
      last = !!lie;
    }
  }
  assert.ok(bluffs > 200 && kinds.size === 2, `${bluffs} ${[...kinds]}`);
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

test('Wanted: from Rowdy up the player calls it, on any enemy, once a room', () => {
  const d = D.createDuel(1, 4), loud = env({ noise: 0.7 });
  for (let i = 0; i < 1800; i++) D.step(d, DT, loud);
  assert.equal(d.state, 'idle');
  assert.deepEqual(D.call(d, env({ noise: 0.5 }), 7), [], 'too quiet');
  assert.deepEqual(D.call(d, env({ noise: 0.7, stunned: true }), 7), []);
  assert.deepEqual(types(D.call(d, loud, 7)), ['duelStart', 'toll']);
  const ev = to(d, 'stepOut', loud);
  assert.equal(ev.find((x) => x.type === 'stepOut').target, 7);
  to(d, 'over', loud);
  assert.deepEqual(D.call(d, loud, 8), []);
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
          enemies: rng.chance(0.002) ? 0 : 3, playerDown: rng.chance(0.0005), gunslingerAlive: !rng.chance(0.002), bossHp: boss ? hp : undefined });
        act(D.step(d, dt, e));
        if (rng.chance(0.01)) act(D.tap(d, rng.float(0, dt), e).events);
        if (rng.chance(0.01)) act(D.call(d, e, 1));
        held = D.holdsRoom(d) ? held + dt : 0;
        assert.ok(held < 10, `chapter ${chapter} room ${room}: held ${held}`);
      }
      if (boss) assert.ok(hp <= 0, `chapter ${chapter} room ${room}: boss stuck at ${hp}`);
      for (let i = 0; i < 600; i++) act(D.step(d, DT, env({ roomT: t, enemies: 0 })));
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
// perfect: taps as the ring closes. average: sees it close and taps 250 +- 60 ms later; in a bluff they miss the
// raised hand FOOLED of the time and tap when an honest ring would have closed. never: no tap.
const FOOLED = 0.3;
const gauss = (rng) => Math.sqrt(-2 * Math.log(1 - rng.next())) * Math.cos(2 * Math.PI * rng.next());
const react = (rng) => 0.25 + 0.06 * gauss(rng);
const PLAYERS = {
  perfect: (t) => t.closeAt,
  average: (t, rng) => (t.lie && rng.chance(FOOLED) ? t.ringAt + t.T + 0.06 * gauss(rng) : t.closeAt + react(rng)),
  never: () => null,
};
function simulate(player, tier, bluff, n = 4000) {
  const rng = new Rng(11), d = D.createDuel(2, 1, { bluff: bluff ? 1 : 0 }), e = env({ noise: DUEL.tierAt[tier] });
  const out = { clean: 0, early: 0, late: 0, bounty: 0, hits: 0 };
  for (let i = 0; i < n; i++) {
    D.startRoom(d); d.lastBluff = false;
    to(d, 'toll', e);
    until(d, () => d.state === 'stepOut', e, 0.2);
    const t = d.t, at = PLAYERS[player](t, rng);
    let ev;
    if (at === null) ev = until(d, () => d.state === 'result', e, 0.05);
    else ev = D.tap(d, at - d.clock, e).events;
    out[result(ev)]++;
    out.bounty += ev.find((x) => x.type === 'bounty')?.share || 0;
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
