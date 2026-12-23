// The Conservatory's monsters and boss (book 5): pure rules, no DOM.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../src/conservatory-enemies.js';
import { Rng } from '../src/util.js';

const W = 960, H = 540;
const world = (more = {}) => ({ W, H, free: (x, y) => x >= 0 && y >= 0 && x < W && y < H, player: { x: 480, y: 270, r: 11 }, ...more });
const DT = 1 / 60;
/** Step `m` for `secs`, collecting events with their time; `each` runs after every step. */
function run(step, m, secs, env, each) {
  const out = [];
  for (let t = 0; t < secs; t += DT) {
    for (const e of step(m, DT, env)) out.push({ ...e, at: t });
    assert.ok(m.k >= 0 && m.k <= 1, `${m.type} ${m.state} k ${m.k}`);
    each?.(t);
  }
  return out;
}
const states = (ev) => ev.filter((e) => e.type === 'state').map((e) => e.to);
const gap = (ev, a, b) => ev.find((e) => e.type === 'state' && e.to === b).at - ev.find((e) => e.type === 'state' && e.to === a).at;

test('snapdragon: warns 0.6 s or more, bites along a line, is stuck and open, and never moves', () => {
  const m = E.newSnapdragon(400, 270), env = world();
  const ev = run(E.stepSnapdragon, m, 4, env, () => assert.equal(m.damageMult, m.state === 'stuck' ? 1 : E.PLANTS.snapdragon.closed));
  assert.deepEqual(states(ev).slice(0, 4), ['warn', 'bite', 'stuck', 'recover']);
  assert.ok(gap(ev, 'warn', 'bite') >= 0.6);
  assert.equal(ev.filter((e) => e.type === 'hit' && e.at < 2).length, 1);
  assert.deepEqual([m.x, m.y], [400, 270]);
  // step aside during the warning and it misses
  const n = E.newSnapdragon(400, 270), e2 = world();
  const ev2 = run(E.stepSnapdragon, n, 2, e2, () => { if (n.state === 'warn') e2.player = { x: 400, y: 350, r: 11 }; });
  assert.ok(states(ev2).includes('bite') && !ev2.some((e) => e.type === 'hit'));
});

test('ambushers are placed away from the start and doors; a snapdragon beside what it guards', () => {
  const env = world({ start: { x: 480, y: 270 }, doors: [{ x: 20, y: 270 }, { x: 940, y: 270 }], guards: [{ x: 150, y: 80 }] });
  for (let seed = 1; seed <= 50; seed++) {
    for (const p of [E.placeSnapdragon(seed, env), E.placeMantis(seed, env)]) {
      assert.ok(Math.hypot(p.x - 480, p.y - 270) >= E.PLANTS.safe);
      for (const d of env.doors) assert.ok(Math.hypot(p.x - d.x, p.y - d.y) >= E.PLANTS.doorClear);
    }
    const s = E.placeSnapdragon(seed, env);
    assert.ok(Math.hypot(s.x - 150, s.y - 80) <= E.PLANTS.snapdragon.guardFar + 1e-6);
  }
});

test('puff: drifts harmlessly, pops once when touched or beaten, and its cloud makes throws scatter for about 2 s', () => {
  const m = E.newPuff(300, 270), env = world();
  const d0 = 180;
  run(E.stepPuff, m, 1, env);
  assert.ok(Math.hypot(m.x - 480, m.y - 270) < d0 && !m.dead);
  const ev = run(E.stepPuff, m, 12, env);
  assert.equal(ev.filter((e) => e.type === 'pop').length, 1);
  assert.ok(!ev.some((e) => e.type === 'hit'));
  assert.equal(E.popPuff(m).length, 0);

  const clouds = [], sneeze = E.newSneeze(), rng = new Rng(1);
  E.addCloud(clouds, ev.find((e) => e.type === 'pop'));
  assert.equal(E.scatterAngle(sneeze, rng), 0);
  let sneezing = 0, starts = 0, longest = 0, run1 = 0;
  for (let t = 0; t < 30; t += DT) {
    if (clouds.length < 4) E.addCloud(clouds, { x: 480, y: 270, r: 55, dur: 2.5 });   // a player who never leaves the pollen
    starts += E.stepClouds(clouds, sneeze, DT, env).length;
    assert.ok(sneeze.left <= E.PLANTS.puff.sneeze && sneeze.k >= 0 && sneeze.k <= 1 && clouds.length <= E.PLANTS.puff.maxClouds);
    if (sneeze.left > 0) { sneezing += DT; run1 += DT; assert.ok(Math.abs(E.scatterAngle(sneeze, rng)) <= E.PLANTS.puff.scatter); } else run1 = 0;
    longest = Math.max(longest, run1);
  }
  assert.ok(starts >= 2 && longest <= 2.05 && sneezing / 30 < 0.6, `${starts} ${longest} ${sneezing}`);
});

test('hedge hog: curls 0.6 s or more, rolls one straight leg, knocks friends, breaks vines, ends dizzy', () => {
  const env = world({ player: { x: 600, y: 270, r: 11 }, friends: [{ id: 'f', x: 520, y: 272, r: 11 }] });
  const m = E.newHog(440, 270);
  const ev = run(E.stepHog, m, 6, env, () => {
    assert.ok(m.x >= m.r && m.x <= W - m.r && m.y >= m.r && m.y <= H - m.r);
    assert.ok(m.bounces <= E.PLANTS.hog.maxBounces + 1);
  });
  assert.deepEqual(states(ev).slice(0, 4), ['curl', 'roll', 'dizzy', 'walk']);
  assert.ok(gap(ev, 'curl', 'roll') >= 0.6);
  assert.equal(ev.filter((e) => e.type === 'knock' && e.at < 3.5).length, 1);
  assert.equal(ev.filter((e) => e.type === 'hit' && e.at < 3.5).length, 1);
  assert.ok(ev.some((e) => e.type === 'crush'));
  // a shelf ends the roll: nothing it does is ever unwarned
  const boxed = world({ free: (x, y) => x > 300 && x < 660 && y > 150 && y < 390, player: { x: 600, y: 270, r: 11 } });
  const n = E.newHog(440, 270);
  let away = 0;
  const two = run(E.stepHog, n, 4, boxed, () => { if (n.state === 'roll') { if (n.vx < 0) away++; assert.ok(n.x > 300 && n.x < 660); } });
  assert.ok(away === 0 && gap(two, 'roll', 'dizzy') < 1.2, 'it stops dizzy at the shelf instead of bouncing back');
});

test('mantiscript: lies flat with a tell, unfolds 0.6 s or more, strikes, folds, and never creeps into the start or a door', () => {
  const env = world({ player: { x: 460, y: 270, r: 11 } });
  const m = E.newMantis(400, 270);
  let told = 0;
  const ev = run(E.stepMantis, m, 5, env, () => { if (m.twitch > 0) told++; });
  assert.deepEqual(states(ev).slice(0, 4), ['unfold', 'strike', 'fold', 'flat']);
  assert.ok(gap(ev, 'unfold', 'strike') >= 0.6);
  assert.ok(ev.find((e) => e.type === 'state').at >= E.PLANTS.mantis.lie - 2 * DT);
  assert.ok(told > 0 && ev.some((e) => e.type === 'hit'));
  const start = { x: 480, y: 270 }, far = world({ start, doors: [{ x: 20, y: 270 }] }), n = E.newMantis(800, 270);
  run(E.stepMantis, n, 40, far, () => assert.ok(Math.hypot(n.x - start.x, n.y - start.y) >= E.PLANTS.safe));
  assert.equal(n.state, 'flat');
});

const boss = (env, hp = 100) => E.newPerennial(7, 480, 200, hp, env);
const until = (b, env, state, secs = 30) => {
  const ev = [];
  for (let t = 0; t < secs && b.state !== state; t += DT) ev.push(...E.stepPerennial(b, DT, env));
  assert.equal(b.state, state);
  return ev;
};

test('perennial: three lives, one attack each, warnings 0.6 s or more, thicker vines each time', () => {
  const env = world({ player: { x: 480, y: 330, r: 11 } }), b = boss(env);
  for (let life = 1; life <= 3; life++) {
    until(b, env, 'idle');
    assert.equal(b.life, life);
    assert.equal(b.thick, life - 1);
    const ev = run(E.stepPerennial, b, 14, env);
    const warns = ev.filter((e) => e.type === 'warn');
    assert.ok(warns.length >= 2 && warns.every((e) => e.attack === E.BOSS_ATTACKS[life - 1] && e.time >= 0.6));
    assert.ok(ev.some((e) => e.type === 'hit'), `life ${life} lands on a player who stands still`);
    assert.ok(E.hurtPerennial(b, 1e9).some((e) => e.type === 'death'));
    assert.equal(E.hurtPerennial(b, 10).length, 0);
    until(b, env, 'regrow');
    assert.equal(E.perennialTargets(b).filter((t) => t.kind === 'root').length, 4);
    if (life < 3) until(b, env, 'bloom');
  }
});

test('perennial: cut roots weaken the next life; cutting them all after the third ends it', () => {
  const env = world(), b = boss(env);
  until(b, env, 'idle');
  assert.equal(E.hurtRoot(b, 0, 99).length, 0);   // covered while it lives
  for (let life = 1; life <= 3; life++) {
    until(b, env, 'idle');
    E.hurtPerennial(b, 1e9);
    until(b, env, 'regrow');
    if (life < 3) { E.hurtRoot(b, 0, 99); E.hurtRoot(b, 1, 99); until(b, env, 'bloom'); assert.equal(b.maxHp, 100 - 2 * 8); }
  }
  let ev = [];
  for (let i = 0; i < 4; i++) ev = E.hurtRoot(b, i, 99);
  assert.ok(ev.some((e) => e.type === 'dead') && b.dead && b.state === 'dead');
});

test('perennial: beatable without touching a root, after one small last bloom', () => {
  const env = world(), b = boss(env);
  const deaths = [];
  for (let t = 0; t < 120 && !b.dead; t += DT) {
    E.stepPerennial(b, DT, env);
    if (b.state === 'idle') { deaths.push(b.maxHp); E.hurtPerennial(b, 1e9); }
  }
  assert.ok(b.dead);
  assert.deepEqual(deaths, [100, 100, 100, 25]);
});

test('puff: it swells for 0.4 s before it bursts, and whoever reacts 0.4 s late still walks out of the cloud', () => {
  const env = world({ player: { x: 300, y: 270, r: 11 } }), p = env.player, m = E.newPuff(320, 270), clouds = [], sneeze = E.newSneeze();
  const ev = [];
  let t = 0, warned = -1, popped = -1;
  for (; t < 3; t += DT) {
    if (warned >= 0 && t - warned >= 0.4) p.x -= 190 * DT;   // walking away, after reacting
    for (const e of E.stepPuff(m, DT, env)) { ev.push(e); if (e.type === 'warn') warned = t; if (e.type === 'pop') { popped = t; E.addCloud(clouds, e); } }
    for (const e of E.stepClouds(clouds, sneeze, DT, env)) ev.push(e);
  }
  assert.ok(warned >= 0 && popped - warned >= 0.4 - 1e-6 && ev.filter((e) => e.type === 'pop').length === 1);
  assert.ok(!ev.some((e) => e.type === 'sneeze'), 'out of it in time');
});

test('The Perennial: the thorn ring opens where you can walk to, else straight at you', () => {
  for (let seed = 1; seed <= 200; seed++) {
    // a wall of something below the boss: the gap must not be placed round the far side of it
    const open = (x, y) => !(x > 520 && x < 540 && y > 200);
    const env = world({ player: { x: 450, y: 420, r: 11 }, open }), b = E.newPerennial(seed, 480, 270, 100, env);
    b.life = 3;
    for (let i = 0; i < 600 && b.state !== 'warn'; i++) E.stepPerennial(b, DT, env);
    const h = b.hazard, p = env.player, d = Math.hypot(p.x - b.x, p.y - b.y), at = Math.atan2(p.y - b.y, p.x - b.x);
    for (let k = 1; k <= 8; k++) { const a = at + ((h.gapAngle - at) * k) / 8; assert.ok(open(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d), `seed ${seed}: the walk to the gap is clear`); }
  }
});

test('The Perennial comes up somewhere else at both phase changes, away from the player and never in a shelf', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const env = world({ player: { x: 480, y: 420, r: 11 } }), b = E.newPerennial(seed, 480, 160, 100, env);
    for (let life = 1; life <= 2; life++) {
      until(b, env, 'idle');
      const old = { x: b.x, y: b.y };
      E.hurtPerennial(b, 1e9);
      until(b, env, 'regrow');
      assert.deepEqual({ x: b.x, y: b.y }, old, 'it moves only when it blooms again');
      const ev = until(b, env, 'bloom');
      assert.equal(ev.filter((e) => e.type === 'moved').length, 1, `seed ${seed} life ${life + 1}`);
      assert.ok(Math.hypot(b.x - old.x, b.y - old.y) >= E.PLANTS.boss.hop);
      assert.ok(Math.hypot(b.x - env.player.x, b.y - env.player.y) >= E.PLANTS.safe);
      assert.ok(E.fits(env, b.x, b.y, b.r));
    }
  }
});
