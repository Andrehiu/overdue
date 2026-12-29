// Editions (v1.21.0): pure rules, no DOM. Story only; endless must compose exactly as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Rng } from '../src/util.js';
import { HARDBACK, hardbackPips, hardbackInit, hardbackHit, hardbackStep, TETHER, segDist, tetherHit, tetherStep, bind, unbind, tethered, PUDDLE, dampStep, puddleAdd, puddleExpire, inPuddle, puddleSlow, ELIGIBLE, SURCHARGE, editionRate, editionCost, splits, splitHp, SPLIT, STAMP, stampStep, stampProgress, stampWarn, inStamp, overdueStep, overdueFill, OVERDUE, EDITIONS } from '../src/editions.js';
import { WINGS, roomsIn, difficulty, composeRoom, curveRoom, eliteRoom, STORY_PACE } from '../src/story.js';
import { composeWave, ENEMY_TYPES } from '../src/waves.js';

const EDITION_WINGS = {
  2: ['annotated'], 3: ['duedate'], 4: ['hardback'], 5: ['bound'], 6: ['overdue'], 7: ['annotated', 'overdue'], 8: ['hardback', 'duedate'], 9: ['bound', 'annotated'], 10: ['duedate', 'overdue'],
  11: ['damp'], 12: ['damp', 'hardback'], 13: ['damp', 'annotated'], 14: ['bound', 'duedate'], 15: ['damp', 'overdue'], 16: ['hardback', 'bound'], 17: ['annotated', 'duedate'], 18: ['bound', 'overdue'],
};

test('Editions on every wing but wing 1 (the tutorial)', () => {
  WINGS.forEach((w, i) => assert.deepEqual(w.editions || [], EDITION_WINGS[i + 1] || [], `wing ${i + 1}`));
  for (const w of WINGS) for (const id of w.editions || []) assert.ok(EDITIONS[id], id);
});

test('rate rises linearly from 25% (first room) to 40% (last room)', () => {
  assert.equal(editionRate(1, 7), 0.25);
  assert.ok(Math.abs(editionRate(7, 7) - 0.4) < 1e-12);
  assert.ok(Math.abs(editionRate(4, 7) - 0.325) < 1e-12);
  assert.ok(Math.abs(editionRate(9, 9) - 0.4) < 1e-12);
});

test('same seed, same Editions; a different seed rolls differently', () => {
  const run = (seed) => composeRoom(2, 3, new Rng(7), difficulty(2, 3), new Rng(seed));
  assert.deepEqual(run(11), run(11));
  assert.notDeepEqual(run(11).spawns.map((s) => s.edition), run(12).spawns.map((s) => s.edition));
});

test('Editions only on land types, only from the wing pool; never bosses', () => {
  let seen = 0;
  for (const w of Object.keys(EDITION_WINGS)) for (let r = 1; r <= roomsIn(+w); r++) for (let seed = 1; seed <= 6; seed++) {
    for (const s of composeRoom(+w, r, new Rng(seed), difficulty(+w, r), new Rng(seed * 13)).spawns) {
      if (!s.edition) continue;
      seen++;
      assert.ok(ELIGIBLE.includes(s.type), `${s.type} must not carry an Edition`);
      assert.ok(EDITION_WINGS[w].includes(s.edition), `wing ${w}: ${s.edition}`);
    }
  }
  assert.ok(seen > 100, `Editions actually roll (${seen})`);
});

test('wings without Editions, and endless, compose exactly as before (own stream, main rng untouched)', () => {
  for (let w = 1; w <= WINGS.length; w++) {
    if (EDITION_WINGS[w]) continue;
    for (let r = 1; r <= roomsIn(w); r += 2) {
      const d = difficulty(w, r), a = composeRoom(w, r, new Rng(5), d, new Rng(1)), b = composeRoom(w, r, new Rng(5), d, new Rng(999));
      assert.deepEqual(a, b);
      assert.ok(a.spawns.every((s) => !s.edition));
    }
  }
  for (let wave = 1; wave <= 12; wave++) assert.ok(composeWave(wave, new Rng(wave)).spawns.every((s) => !s.edition));
  // A no-edition wing is plain composeWave with the old options: same spawns, and the main rng is left in the same state.
  const d = difficulty(1, 2), def = WINGS[0], r1 = new Rng(9), r2 = new Rng(9);
  const room = composeRoom(1, 2, r1, d, new Rng(1));
  const old = composeWave(curveRoom(2, 1), r2, { boss: false, weights: { ...def.weights, ...def.enemyTypes }, unlockShift: def.unlockShift || 0, gapMult: d.gapMult * STORY_PACE, eliteChance: d.eliteChance, budget: d.budget });
  assert.deepEqual(room, old);
  assert.equal(r1.next(), r2.next());
});

test('budget-neutral: every wing and room spends no more than its v1.20.0 budget, Edition surcharges included', () => {
  for (let w = 1; w <= WINGS.length; w++) for (let r = 1; r <= roomsIn(w); r++) for (let seed = 1; seed <= 4; seed++) {
    const d = difficulty(w, r);
    const { spawns } = composeRoom(w, r, new Rng(seed), d, new Rng(seed + 100));
    const spent = spawns.filter((s) => s.type !== 'boss').reduce((n, s) => n + editionCost(ENEMY_TYPES[s.type].cost, s.edition), 0);
    assert.ok(spent <= d.budget + 1e-9, `wing ${w} room ${r} seed ${seed}: spent ${spent.toFixed(2)} > budget ${d.budget.toFixed(2)}`);
  }
});

test('elites in an Edition wing carry its Edition (when the budget covers it)', () => {
  let elites = 0, withEd = 0;
  for (let seed = 1; seed <= 20; seed++) for (const s of composeRoom(7, 4, new Rng(seed), difficulty(7, 4), new Rng(seed)).spawns) if (s.elite && s.type !== 'worm') { elites++; if (s.edition) withEd++; }
  assert.ok(elites > 20 && withEd / elites >= 0.9, `${withEd}/${elites}`);
});

test('Annotated: 2 copies at 60% size and 30% HP; copies never split', () => {
  assert.equal(SPLIT.count, 2); assert.equal(SPLIT.size, 0.6);
  assert.equal(splitHp(10), 3); assert.equal(splitHp(1), 1);
  assert.equal(splits({ edition: 'annotated' }), true);
  assert.equal(splits({ edition: 'annotated', copy: true }), false);
  assert.equal(splits({ edition: 'duedate' }), false);
  assert.equal(splits({}), false);
});

test('Due Date: the stamp goes off once, after 1.2 s, radius 40', () => {
  const s = { x: 100, y: 100, t: 0, done: false };
  assert.equal(stampStep(s, 1.0), false);
  assert.equal(stampStep(s, 0.19), false);
  assert.equal(stampStep(s, 0.02), true);
  assert.equal(stampStep(s, 1), false, 'only once');
  assert.ok(inStamp(s, 139, 100) && !inStamp(s, 141, 100));
  assert.equal(STAMP.dur, 1.2);
});

test('Overdue: +50% speed once, after 6 s; the badge fills over the 6 s', () => {
  const e = { edition: 'overdue' };
  assert.equal(overdueStep(e, 5.9), false); assert.ok(Math.abs(overdueFill(e) - 5.9 / 6) < 1e-9);
  assert.equal(overdueStep(e, 0.2), true); assert.equal(overdueFill(e), 1);
  assert.equal(overdueStep(e, 5), false, 'trips once');
  assert.equal(overdueStep({ edition: 'annotated' }, 99), false);
  assert.equal(OVERDUE.speedMult, 1.5);
});

test('surcharge is +20% of the type cost', () => {
  assert.equal(SURCHARGE, 0.2);
  assert.equal(editionCost(5, 'overdue'), 6); assert.equal(editionCost(5), 5);
});

test('Due Date: countdown fraction runs 0 -> 1 over 1.2 s, warns in the last 0.25 s', () => {
  const s = { t: 0, done: false };
  assert.equal(stampProgress(s), 0);
  s.t = 0.6; assert.ok(Math.abs(stampProgress(s) - 0.5) < 1e-9);
  assert.equal(stampWarn(s), false);
  s.t = 0.96; assert.equal(stampWarn(s), true);
  s.t = 1.2; assert.equal(stampProgress(s), 1);
  s.t = 5; assert.equal(stampProgress(s), 1, 'clamped');
  assert.equal(stampWarn({ t: 1.1, done: true }), false);
});

test('Hardback: a direct hit breaks a pip, an indirect (bounced / pierced) hit glances off and breaks nothing', () => {
  const e = hardbackInit({ edition: 'hardback' });
  assert.equal(e.pips, 2);
  assert.equal(hardbackHit(e, true), 'glance'); assert.equal(e.pips, 2, 'a bounced / pierced book never breaks a pip');
  assert.equal(hardbackHit(e, true), 'glance'); assert.equal(e.pips, 2);
  assert.equal(hardbackHit(e, false), 'block'); assert.equal(e.pips, 1, 'a direct hit does');
  assert.equal(hardbackHit(e, false), 'block', 'hits inside the 0.25 s grace are absorbed');
  assert.equal(e.pips, 1, '...without costing a second pip');
  hardbackStep(e, HARDBACK.grace + 0.01);
  assert.equal(hardbackHit(e, false), 'block'); assert.equal(e.pips, 0);
  hardbackStep(e, 0.3);
  assert.equal(hardbackHit(e, false), 'pass', 'no pips left: damage goes through');
  assert.equal(hardbackHit(e, true), 'pass', 'an indirect hit also does once the armour is gone');
  assert.equal(hardbackHit({ edition: 'annotated' }, false), 'pass');
  assert.equal(hardbackHit({}, true), 'pass');
});

test('Hardback: pips grow back one at a time after 4 s with no hits; any hit restarts the clock', () => {
  const e = hardbackInit({ edition: 'hardback' });
  hardbackHit(e, false); hardbackStep(e, 0.3); hardbackHit(e, false);
  assert.equal(e.pips, 0);
  assert.equal(hardbackStep(e, 3.9), false); assert.equal(e.pips, 0);
  hardbackHit(e, false);   // a hit (it goes through, no pips) restarts the clock
  assert.equal(hardbackStep(e, 3.9), false); assert.equal(e.pips, 0);
  assert.equal(hardbackStep(e, 0.2), true); assert.equal(e.pips, 1, 'first pip back after 4 s');
  assert.equal(hardbackStep(e, 3.9), false); assert.equal(e.pips, 1);
  assert.equal(hardbackStep(e, 0.2), true); assert.equal(e.pips, 2, 'second pip another 4 s later');
  assert.equal(hardbackStep(e, 10), false); assert.equal(e.pips, 2, 'never past 2');
  assert.equal(hardbackStep({ edition: 'duedate' }, 10), false);
});

test('Bound Together: segment hit test, stretch timer, bind / unbind', () => {
  const a = { x: 0, y: 0 }, b = { x: 100, y: 0 };
  assert.ok(Math.abs(segDist(50, 20, 0, 0, 100, 0) - 20) < 1e-9);
  assert.ok(Math.abs(segDist(-30, 40, 0, 0, 100, 0) - 50) < 1e-9, 'past the end: distance to the endpoint');
  assert.equal(segDist(5, 5, 7, 7, 7, 7), Math.hypot(2, 2), 'zero-length segment');
  assert.ok(tetherHit(a, b, 50, 6, 11), 'player circle r 11 on the line');
  assert.ok(!tetherHit(a, b, 50, 12, 11), 'clear of it');
  assert.ok(!tetherHit(a, b, 150, 0, 11), 'beyond the end');
  const p = { x: 0, y: 0 }, q = { x: 300, y: 0 };
  assert.equal(tetherStep(p, q, 1.9), false); assert.equal(tetherStep(p, q, 0.2), true, 'snaps after 2 s apart');
  q.x = 200; assert.equal(tetherStep(p, q, 0.1), false); assert.equal(p.farT, 0, 'back in range resets the timer');
  assert.equal(TETHER.maxDist, 260);
});

test('Bound Together: killing one frees the other; a tether needs two living partners', () => {
  const a = { x: 0, y: 0 }, b = { x: 10, y: 0 };
  bind(a, b);
  assert.ok(tethered(a) && tethered(b)); assert.ok(a.lead && !b.lead);
  b.dead = true; assert.ok(!tethered(a), 'a dead partner is no tether');
  const c = { x: 0, y: 0 }, d = { x: 10, y: 0 };
  bind(c, d);
  assert.equal(unbind(c), d, 'the survivor is returned (it gets +40%)');
  assert.equal(d.mate, null); assert.equal(c.mate, null);
  assert.equal(unbind(c), null, 'nobody left to free');
  assert.equal(TETHER.speedMult, 1.4);
});

test('Bound Together spawns as a pair (same type, same time) and pays for both; an elite partner is normal (except in the all-elite room)', () => {
  let pairs = 0;
  for (const wing of [5, 9, 14, 16]) for (let r = 1; r <= roomsIn(wing); r++) for (let seed = 1; seed <= 6; seed++) {
    const { spawns } = composeRoom(wing, r, new Rng(seed), difficulty(wing, r), new Rng(seed * 7));
    spawns.forEach((s, i) => {
      if (s.pair === 1) {
        pairs++;
        const m = spawns.find((o, j) => j !== i && o.pair === 2 && o.t === s.t && o.type === s.type);
        assert.ok(m, `wing ${wing} room ${r}: pair partner`);
        assert.ok(m.edition === 'bound' && (!m.elite || r === eliteRoom(wing)), 'the partner is a normal enemy (an elite room: elite too)');
      }
    });
    assert.equal(spawns.filter((s) => s.pair === 1).length, spawns.filter((s) => s.pair === 2).length);
    assert.ok(spawns.every((s) => s.edition !== 'bound' || ELIGIBLE.includes(s.type)));
  }
  assert.ok(pairs > 30, `pairs actually roll (${pairs})`);
  const d = difficulty(5, 3), { spawns } = composeRoom(5, 3, new Rng(3), d, new Rng(4));
  const spent = spawns.filter((s) => s.type !== 'boss').reduce((n, s) => n + editionCost(ENEMY_TYPES[s.type].cost, s.edition), 0);
  assert.ok(spent <= d.budget + 1e-9, 'a pair is 2 enemies, each with the surcharge');
});

test('Damp: a puddle every 0.4 s, 1.5 s life, cap 12 (oldest first), slows the player 30%', () => {
  const e = { edition: 'damp' };
  assert.equal(dampStep(e, 0.39), false); assert.equal(dampStep(e, 0.02), true); assert.equal(dampStep(e, 0.3), false);
  assert.equal(dampStep({ edition: 'hardback' }, 9), false, 'never on other Editions');
  const list = [];
  for (let i = 0; i < 20; i++) puddleAdd(list, i * 50, 0);
  assert.equal(list.length, PUDDLE.cap); assert.equal(list[0].x, 8 * 50, 'the oldest 8 went first');
  assert.equal(PUDDLE.cap, 12);
  puddleExpire(list, 1.4); assert.equal(list.length, 12);
  puddleExpire(list, 0.2); assert.equal(list.length, 0, 'gone after 1.5 s');
  puddleAdd(list, 100, 100);
  assert.ok(inPuddle(list, 110, 100) && !inPuddle(list, 140, 100));
  assert.equal(puddleSlow(list, 100, 100, 11), 0.7); assert.equal(puddleSlow(list, 300, 300, 11), 1);
  assert.equal(PUDDLE.r, 14);
});

test('new Editions never roll on ineligible types (water enemies, coins, bosses)', () => {
  for (const wing of [4, 5, 11, 12, 15, 16]) for (let r = 1; r <= roomsIn(wing); r++) for (let seed = 1; seed <= 5; seed++)
    for (const s of composeRoom(wing, r, new Rng(seed), difficulty(wing, r), new Rng(seed + 50)).spawns) if (s.edition) assert.ok(ELIGIBLE.includes(s.type), `${s.type} in wing ${wing}`);
});

test('Hardback: a critical direct hit breaks every pip at once (no damage); a bounced crit still glances', () => {
  const e = hardbackInit({ edition: 'hardback' });
  assert.equal(hardbackHit(e, true, true), 'glance'); assert.equal(e.pips, 2);
  assert.equal(hardbackHit(e, false, true), 'block'); assert.equal(e.pips, 0, 'all pips gone');
  hardbackStep(e, 0.3);
  assert.equal(hardbackHit(e, false, false), 'pass');
  const f = hardbackInit({ edition: 'hardback' }); f.pips = 1;
  assert.equal(hardbackHit(f, false, true), 'block'); assert.equal(f.pips, 0);
  const g = hardbackInit({ edition: 'hardback' });
  hardbackHit(g, false, false);
  assert.equal(hardbackHit(g, false, true), 'block'); assert.equal(g.pips, 1, 'inside the grace a crit is just absorbed');
});

test('Hardback pips: 2 on wings 4, 8 and 16, 1 pip on wings 11-15; a 1-pip enemy regrows to 1, never 2', () => {
  for (let w = 1; w <= 16; w++) assert.equal(hardbackPips(w), w >= 11 && w <= 15 ? 1 : 2, `wing ${w}`);
  for (const w of [4, 8, 16]) assert.ok(WINGS[w - 1].editions.includes('hardback') && hardbackPips(w) === 2);
  for (const w of [12]) assert.ok(WINGS[w - 1].editions.includes('hardback') && hardbackPips(w) === 1);
  const e = hardbackInit({ edition: 'hardback' }, hardbackPips(12));
  assert.equal(e.pips, 1);
  assert.equal(hardbackHit(e, false), 'block'); assert.equal(e.pips, 0);
  hardbackStep(e, 0.3); hardbackStep(e, 4.1); assert.equal(e.pips, 1);
  hardbackStep(e, 10); assert.equal(e.pips, 1);
});
