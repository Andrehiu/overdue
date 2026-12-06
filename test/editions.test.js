// Editions (v1.21.0): pure rules, no DOM. Story only; endless must compose exactly as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Rng } from '../src/util.js';
import { ELIGIBLE, SURCHARGE, editionRate, editionCost, splits, splitHp, SPLIT, STAMP, stampStep, stampProgress, stampWarn, inStamp, overdueStep, overdueFill, OVERDUE, EDITIONS } from '../src/editions.js';
import { WINGS, roomsIn, difficulty, composeRoom, curveRoom } from '../src/story.js';
import { composeWave, ENEMY_TYPES } from '../src/waves.js';

const EDITION_WINGS = { 2: ['annotated'], 3: ['duedate'], 6: ['overdue'], 7: ['annotated', 'overdue'], 10: ['duedate', 'overdue'] };

test('this release: Editions on wings 2, 3, 6, 7, 10 only', () => {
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
  const old = composeWave(curveRoom(2, 1), r2, { boss: false, weights: { ...def.weights, ...def.enemyTypes }, unlockShift: def.unlockShift || 0, gapMult: d.gapMult, eliteChance: d.eliteChance, budget: d.budget });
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
