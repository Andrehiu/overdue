import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import * as E from '../src/western-enemies.js';
import { Rng } from '../src/util.js';

const DT = 1 / 60;
const player = { x: 400, y: 200 };
const art = readFileSync(new URL('../src/art/western.js', import.meta.url), 'utf8');
const artStates = (name) => JSON.parse(art.match(new RegExp(`export const ${name} = (\\[[^\\]]*\\])`))[1].replaceAll("'", '"'));
const known = (list, s) => assert.ok(artStates(list).includes(s), `${s} is not one of ${list}`);

test('wind is a unit vector, repeats for a seed and turns over time', () => {
  const w = E.newWind(new Rng(4));
  for (let t = 0; t < 30; t += 0.5) { const v = E.windAt(w, t); assert.ok(Math.abs(Math.hypot(v.x, v.y) - 1) < 1e-9); }
  assert.notDeepEqual(E.windAt(w, 3), E.windAt(w, 9));
  assert.deepEqual(E.windAt(E.newWind(new Rng(4)), 9), E.windAt(w, 9));
});

test('Tumblepage rolls with the wind, grows through 3 sizes and bounces', () => {
  const e = { x: 0, y: 0 }, sizes = [];
  let x = 0;
  for (let i = 0; i < 60 * 20; i++) {
    const r = E.tumbleStep(e, DT, { wind: { x: 1, y: 0 }, speed: 60 });
    x += r.mx;
    known('TUMBLE_STATES', e.state);
    if (r.grew) sizes.push(r.grew);
    assert.ok(e.k >= 0 && e.k <= 1);
  }
  assert.deepEqual(sizes, [2, 3]);
  assert.ok(x > 500 && e.r === E.TUMBLE.r[2]);
  E.tumbleBounce(e, -1, 0);
  assert.ok(e.dx < 0);
});

test('Rattlespine rattles at least 0.6 s, then strikes straight along the locked line', () => {
  const rng = new Rng(2), e = { x: 200, y: 200, t: 7 }, p = { x: 300, y: 200 };
  let warnAt = null, struckAt = null, line = null, t = 0;
  for (let i = 0; i < 60 * 10 && !(line && e.state === 'idle'); i++) {
    const r = E.rattlerStep(e, DT, { player: p, speed: 55, rng });
    t += DT; e.x += r.mx; e.y += r.my;
    known('RATTLE_STATES', e.state);
    assert.equal(e.t, 7, 'the game\'s own e.t is left alone');
    if (r.warn) { warnAt = t; line = r.warn; p.y = 600; }   // the player moves away: the line stays put
    if (r.struck) struckAt = t;
    assert.ok(e.k >= 0 && e.k <= 1);
    if (line) assert.ok(Math.abs((e.x - line.x) * line.dy - (e.y - line.y) * line.dx) < 1e-6, 'on the line');
  }
  assert.ok(E.STRIKE.warn >= 0.6 && struckAt - warnAt >= 0.6);
  assert.ok(Math.abs(Math.hypot(e.x - line.x, e.y - line.y) - line.len) < 15);
});

test('Dust Jacket kicks up clouds that rise, hang, fade and go; capped; only enemy bodies are asked about', () => {
  const rng = new Rng(3), e = { x: 100, y: 100 }, clouds = [], phases = new Set();
  for (let i = 0; i < 60 * 8 && !clouds.length; i++) { const r = E.dustStep(e, DT, { player, speed: 48, rng }); known('JACKET_STATES', e.state); if (r.cloud) E.addCloud(clouds, r.cloud.x, r.cloud.y); }
  assert.equal(clouds.length, 1);
  const { x, y } = clouds[0];
  for (let i = 0; i < 60 * 6; i++) {
    E.cloudsStep(clouds, DT);
    if (clouds[0]) { phases.add(clouds[0].ph); assert.ok(clouds[0].k >= 0 && clouds[0].k <= 1); if (clouds[0].ph === 'hang') assert.ok(E.hidesEnemy(clouds, x + 10, y) && !E.hidesEnemy(clouds, x + 200, y)); }
  }
  assert.deepEqual([...phases], ['rise', 'hang', 'fade']);
  assert.equal(clouds.length, 0);
  for (let i = 0; i < 9; i++) E.addCloud(clouds, i, 0);
  assert.equal(clouds.length, E.DUST.max);
});

test('auto-aim skips an enemy hidden by dust unless it is close', () => {
  const clouds = [{ x: 0, y: 0, R: 70 }];
  assert.ok(!E.aimable(clouds, { x: 10, y: 0 }, { x: 300, y: 0 }));
  assert.ok(E.aimable(clouds, { x: 10, y: 0 }, { x: 80, y: 0 }));
  assert.ok(E.aimable(clouds, { x: 200, y: 0 }, { x: 900, y: 0 }));
});

test('Paper Vulture takes floor coins and gives every one back when beaten', () => {
  const rng = new Rng(5), e = { x: 100, y: 100 };
  let coins = [1, 2, 3].map((id) => ({ id, x: 100 + id * 50, y: 150, value: id }));
  for (let i = 0; i < 60 * 30; i++) {
    const r = E.vultureStep(e, DT, { player, coins, rng });
    assert.ok(Number.isFinite(r.x + r.y) && e.k >= 0 && e.k <= 1);
    known('VULTURE_STATES', e.state);
    if (r.take) coins = coins.filter((c) => c.id !== r.take);
  }
  assert.equal(coins.length, 0);
  assert.equal(E.vultureDrop(e), 6);
  assert.equal(E.vultureDrop(e), 0);
});

test('The Fastest Pen: three attacks in turn, each warned 0.6 s or more; held during a duel', () => {
  const rng = new Rng(6), s = E.newPen(), env = { x: 400, y: 100, player, rng }, warns = [], fired = [];
  let t = 0, warnAt = 0;
  for (let i = 0; i < 60 * 20; i++) {
    const events = E.penStep(s, DT, env);
    known('PEN_STATES', s.state);
    for (const ev of events) {
      if (ev.type === 'warn') { warns.push(ev.attack); warnAt = t; assert.ok(ev.time >= 0.6); }
      else { if (!fired.length || t - fired.at(-1).t > 1) { assert.ok(t - warnAt >= 0.6 - 1e-9); fired.push({ t, n: 0 }); } fired.at(-1).n++; }
    }
    assert.ok(s.k >= 0 && s.k <= 1);
    t += DT;
  }
  assert.deepEqual(warns.slice(0, 6), [...E.PEN_ORDER, ...E.PEN_ORDER]);
  assert.deepEqual(fired.slice(0, 3).map((f) => f.n), [6, 1, 1], 'six shots, one lasso, one blot');
  for (let i = 0; i < 600; i++) assert.deepEqual(E.penStep(s, DT, { ...env, hold: true }), []);
});
