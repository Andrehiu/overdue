// The Night Editor's rules (src/night-editor.js). The art has its own test (night-editor.test.js).
// `npm test` runs a few fights per noise tier. The full table: SIM=1 node --test test/night-editor-rules.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import * as N from '../src/night-editor.js';
import { POSES } from '../src/art/night-editor.js';
import { Rng, hashString } from '../src/util.js';
import { makeRoom, randomSpot, measure, table, fight, dodges, SHAPES, SCREENS, NOISE_TIERS, DT } from './boss-sim.mjs';

const FULL = !!process.env.SIM;
const open = { W: 1000, H: 500, player: { x: 300, y: 350, r: 11 }, playerSpeed: 210 };
/** Step for `seconds` (or until `until`), collecting events. */
function run(e, seconds, env = {}, until = () => false) {
  const log = [];
  for (let t = 0; t < seconds && !until(); t += DT) for (const v of N.stepEditor(e, DT, { ...open, ...env })) log.push({ ...v, at: t });
  return log;
}
const states = (log) => log.filter((v) => v.type === 'state').map((v) => v.to);
const wakeAt = (noise, extra = {}) => { const e = N.newEditor(1, open); return run(e, 30, { noise, ...extra }, () => e.state === 'awake').find((v) => v.type === 'woke'); };

test('asleep, stirring, awake, then warning, attack and rest; every state is a pose the art draws', () => {
  const e = N.newEditor(1, open), log = run(e, 40, { noise: 0 }), seen = states(log);
  assert.deepEqual(seen.slice(0, 2), ['stirring', 'awake']);
  assert.ok(seen[2].startsWith('warn'));
  assert.equal(seen[3], seen[2].replace('warn', 'attack'));
  for (const s of seen) assert.ok(POSES.includes(s), s);
  for (const w of log.filter((v) => v.type === 'warn')) assert.equal(w.time, N.EDITOR[w.what].warn);
  assert.ok(e.k >= 0 && e.k <= 1);
});

test('noise wakes it sooner; a silent player cannot stall it', () => {
  const quiet = wakeAt(0), mid = wakeAt(0.4), riot = wakeAt(0.95);
  assert.ok(quiet && riot.at < mid.at && mid.at < quiet.at);
  assert.ok(quiet.at <= N.EDITOR.sleep[0] + N.EDITOR.stir + 0.2);
  assert.ok(riot.at < quiet.at / 2);
  assert.equal(wakeAt(0.95, { noiseEffect: false }).at, quiet.at);
});

test('a louder wake-up is angrier and pays more; warnings stay as long', () => {
  const quiet = wakeAt(0), riot = wakeAt(0.95);
  assert.equal(quiet.anger, 0);
  assert.equal(quiet.bonus, 0);
  assert.equal(riot.anger, 1);
  assert.ok(riot.bonus > wakeAt(0.4).bonus);
  assert.equal(wakeAt(0.95, { noiseEffect: false }).bonus, 0);
  for (const noise of [0, 0.95]) for (const w of run(N.newEditor(2, open), 30, { noise }).filter((v) => v.type === 'warn')) assert.equal(w.time, N.EDITOR[w.what].warn);
});

test('asleep it takes half damage and ordinary monsters keep coming', () => {
  const e = N.newEditor(1, open);
  assert.equal(e.dmgMult, 0.5);
  assert.ok(run(e, 10).some((v) => v.type === 'adds' && v.n > 0));
});

test('SHHH! while it stirs sends it back to sleep, once per phase', () => {
  const e = N.newEditor(1, open);
  run(e, 30, {}, () => e.state === 'stirring');
  assert.ok(N.stepEditor(e, DT, { ...open, shhh: true }).some((v) => v.type === 'shushed'));
  assert.equal(e.state, 'asleep');
  run(e, 30, {}, () => e.state === 'stirring');
  N.stepEditor(e, DT, { ...open, shhh: true });
  assert.equal(e.state, 'stirring');
  run(e, 30, { hpFrac: 0.5 }, () => e.state === 'settling');
  run(e, 30, { hpFrac: 0.5 }, () => e.state === 'stirring');
  N.stepEditor(e, DT, { ...open, hpFrac: 0.5, shhh: true });
  assert.equal(e.state, 'asleep');
});

test('each phase settles back to sleep first; phase 1 uses two attacks, phase 3 chains two; then it is defeated', () => {
  const e = N.newEditor(3, open), one = run(e, 90);
  assert.deepEqual([...new Set(one.filter((v) => v.type === 'warn').map((v) => v.what))].sort(), ['pen', 'stamp']);
  const two = run(e, 60, { hpFrac: 0.5 });
  assert.equal(e.phase, 2);
  assert.ok(states(two).indexOf('settling') < states(two).indexOf('asleep'));
  const three = states(run(e, 90, { hpFrac: 0.2 }));
  assert.equal(e.phase, 3);
  assert.ok(three.some((s, i) => s.startsWith('attack') && three[i + 1]?.startsWith('warn')), 'no chain');
  const end = run(e, 5, { hpFrac: 0 });
  assert.ok(e.dead && end.some((v) => v.type === 'dead') && states(end).includes('defeated'));
});

test('it can not be hurt while settling, and never touches the player without a warning', () => {
  const e = N.newEditor(1, open);
  run(e, 1, { hpFrac: 0.5 }, () => e.state === 'settling');
  assert.equal(e.dmgMult, 0);
  assert.equal(e.contact, false);
  const on = { x: e.x, y: e.y, r: 11 };
  assert.ok(!run(e, 8, { player: on }).some((v) => v.type === 'hit'));
});

test('the storm has gaps a player fits through', () => {
  const e = N.newEditor(5, open);
  e.phase = 3;
  const pages = run(e, 90, { hpFrac: 0.2 }).find((v) => v.type === 'pages');
  const angles = pages.list.map((q) => Math.atan2(q.vy, q.vx)), steps = angles.slice(1).map((a, i) => a - angles[i]);
  assert.ok(Math.max(...steps) > N.EDITOR.storm.step * 2, 'no gap');
});

test('every attack has a safe spot the player can reach: every room shape, phone and iPad, 20 seeds, slowed too', () => {
  const seen = { pen: 0, stamp: 0, storm: 0 };
  let rooms = 0;
  for (const screen of Object.keys(SCREENS)) for (const shape of SHAPES) for (let seed = 1; seed <= 20; seed++) {
    const room = makeRoom(screen, shape, seed), rng = new Rng(hashString(`safe:${screen}:${shape}:${seed}`));
    const speed = seed % 2 ? 210 : 210 * 0.6, slowAt = seed % 4 === 0 ? () => 0.8 : undefined;
    const e = N.newEditor(seed, room), done = new Set();
    rooms++;
    for (let i = 0; i < 16 && done.size < 3; i++) {
      const player = { ...randomSpot(room, rng), r: 11 };
      const env = { W: room.W, H: room.H, free: room.free, player, playerSpeed: speed, slowAt, playerVel: { x: rng.float(-150, 150), y: rng.float(-150, 150) } };
      Object.assign(e, { phase: 2, state: 'awake', t: 0, dur: 0, tell: null, chain: 0, last: [...done][done.size - 1] || null });
      const warn = N.stepEditor(e, DT, { ...env, hpFrac: 0.5 }).find((v) => v.type === 'warn');
      if (!warn) continue;
      const tell = e.tell;
      e.chain = 0;   // one attack at a time here
      const r = dodges(room, player, (x, y, pr) => N.tellDanger(tell, x, y, pr), warn.time,
        { speed, slowAt, step: (dt) => N.stepEditor(e, dt, { ...env, hpFrac: 0.5 }), over: () => e.state === 'awake' || (e.state.startsWith('warn') && e.tell !== tell) });
      assert.equal(r.hits, 0, `${screen} ${shape} ${seed} ${warn.what}`);
      if (!done.has(warn.what)) seen[warn.what]++;
      done.add(warn.what);
    }
  }
  for (const [kind, n] of Object.entries(seen)) assert.ok(n >= rooms * 0.95, `${kind} fair in only ${n}/${rooms} rooms`);
});

test('a silent player and a Riot player can both finish; same seed, same fight', () => {
  for (const noise of [0, 0.95]) for (const answers of [true, false]) for (let n = 0; n < 2; n++) assert.ok(fight('editor', n, noise, answers).won, `noise ${noise} ${answers} ${n}`);
  assert.deepEqual(fight('editor', 3, 0.4, true), fight('editor', 3, 0.4, true));
});

test(`simulated player beside today's wing 10 boss: length within 20% at Murmur`, () => {
  const n = FULL ? 100 : 12, mine = measure('editor', n, NOISE_TIERS.murmur, true), today = measure('tome10', n, NOISE_TIERS.murmur, true);
  assert.ok(Math.abs(mine.secs / today.secs - 1) <= 0.2, `${mine.secs} s vs ${today.secs} s`);
  if (FULL) console.table(table('editor', 'tome10', n));
});
