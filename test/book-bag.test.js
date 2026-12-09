// Book Bag (v1.18.0): kit rules, save migration, weights, doors. Pure rules, no DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const K = await import('../src/kits.js');
const M = await import('../src/meta.js');
const U = await import('../src/upgrades.js');
const D = await import('../src/doors.js');
const S = await import('../src/story.js');
const { Rng } = await import('../src/util.js');

const OLD_SAVE = { v: 1, fines: 321, lifetime: 900, unlocked: 3, best: { 1: 7, 2: 5 }, cleared: [1, 2], reno: { spines: 3, armchair: 1 } };

test('an old v1.17.0 save loads unchanged and gains empty bag fields', () => {
  const p = M.normalizeProgress(OLD_SAVE);
  for (const k of Object.keys(OLD_SAVE)) assert.deepEqual(p[k], OLD_SAVE[k], k);
  assert.deepEqual(p.kits, {}); assert.deepEqual(p.bag, []); assert.equal(p.straps, 0);
  assert.equal(p.fines, 321);
});

test('garbage and unknown ids are repaired', () => {
  const p = M.normalizeProgress({ fines: 50, kits: { cart: true, nope: true, badge: 'yes', coat: 1 }, straps: 99, bag: ['cart', 'cart', 'nope', 7, null, 'badge', 'coat'] });
  assert.deepEqual(p.kits, { cart: true });
  assert.equal(p.straps, 2);
  assert.deepEqual(p.bag, ['cart']);                       // unowned and unknown ids dropped, no duplicates
  for (const junk of [null, undefined, 5, 'x', [], { kits: 'x', bag: 'y', straps: 'z' }]) {
    const q = M.normalizeProgress(junk);
    assert.deepEqual([q.kits, q.bag, q.straps], [{}, [], 0]);
  }
});

test('the bag is trimmed to the slots owned', () => {
  const owned = { kits: { cart: true, badge: true, brace: true }, bag: ['cart', 'badge', 'brace'] };
  assert.deepEqual(M.normalizeProgress({ ...owned, straps: 0 }).bag, ['cart']);
  assert.deepEqual(M.normalizeProgress({ ...owned, straps: 1 }).bag, ['cart', 'badge']);
  assert.deepEqual(M.normalizeProgress({ ...owned, straps: 2 }).bag, ['cart', 'badge', 'brace']);
});

test('buying spends fines and unlocks in one write; prices from the spec', () => {
  const price = Object.fromEntries(K.KITS.map((k) => [k.id, k.cost]));
  assert.deepEqual(price, { lantern: 60, brace: 90, cart: 150, badge: 120, tote: 200, coat: 250, stamp: 500 });
  assert.deepEqual(K.STRAP_COSTS, [400, 900]);
  let p = M.normalizeProgress({ fines: 200, cleared: [1] });
  const q = M.buyKit(p, 'cart');
  assert.equal(q.fines, 50); assert.equal(q.kits.cart, true); assert.equal(p.fines, 200);
  assert.equal(M.buyKit(q, 'cart'), q);                    // already owned: same object
  assert.equal(M.buyKit(q, 'stamp'), q);                   // can't afford
  assert.equal(M.buyKit(q, 'satchel'), q);                 // Forbidden Satchel was dropped
  assert.equal(M.buyStrap(p), p);                          // 400 > 200
  const rich = M.normalizeProgress({ fines: 2000 });
  const s1 = M.buyStrap(rich), s2 = M.buyStrap(s1), s3 = M.buyStrap(s2);
  assert.deepEqual([s1.fines, s2.fines, s2.straps, s3], [1600, 700, 2, s2]);
  assert.equal(M.slots(s2), 3);
});

test('packing respects owned kits and slots', () => {
  let p = M.normalizeProgress({ fines: 0, kits: { cart: true, badge: true } });
  p = M.toggleBag(p, 'cart'); assert.deepEqual(p.bag, ['cart']);
  assert.deepEqual(M.toggleBag(p, 'badge').bag, ['cart']);   // 1 slot, full
  assert.deepEqual(M.toggleBag(p, 'cart').bag, []);
  assert.deepEqual(M.toggleBag(p, 'coat').bag, ['cart']);    // not owned
});

test('the bag is hidden until wing 1 is cleared', () => {
  assert.equal(M.bagUnlocked(M.normalizeProgress({})), false);
  assert.equal(M.bagUnlocked(M.normalizeProgress({ best: { 1: 7 }, unlocked: 1 })), false);
  assert.equal(M.bagUnlocked(M.normalizeProgress({ cleared: [1] })), true);
});

test('recording a run keeps kits, bag and straps', () => {
  const p = M.normalizeProgress({ fines: 10, kits: { cart: true }, bag: ['cart'], straps: 1, cleared: [1] });
  const { progress } = M.recordRun(p, { fines: 20, mode: 'endless' });
  assert.deepEqual([progress.kits, progress.bag, progress.straps], [{ cart: true }, ['cart'], 1]);
});

test('kit stats: gain and cost', () => {
  const s = (bag, mode = 'story') => K.applyKits(U.baseStats(), bag, mode), b = U.baseStats();
  let x = s(['lantern']); assert.equal(x.maxHp, b.maxHp - 1); assert.ok(x.lanternScale > 1);
  x = s(['cart']); assert.equal(x.dashCharges, 2); assert.ok(x.shhhCd > b.shhhCd * 1.29 && x.shhhCd < b.shhhCd * 1.31);
  x = s(['badge']); assert.ok(x.shhhRadius > b.shhhRadius * 1.39); assert.ok(x.shhhStun > 1); assert.ok(x.fireRate < b.fireRate * 0.86);
  x = s(['coat']); assert.ok(x.speed < b.speed);
  assert.equal(s([]).maxHp, b.maxHp);
});

test('story-only kits do nothing in endless (gain and cost)', () => {
  const b = U.baseStats();
  assert.deepEqual(K.applyKits(U.baseStats(), ['coat', 'tote', 'stamp'], 'endless'), b);
  assert.deepEqual(K.bagFlags(['coat', 'tote', 'stamp'], 'endless'), { brace: false, tote: false, coat: false, stamp: false });
  assert.equal(K.kitField(['coat', 'cart'], 'endless'), 'cart');
  assert.equal(K.kitField(['coat', 'cart'], 'story'), 'coat,cart');
  assert.equal(K.kitField([], 'story'), '');
});

test('Bookend Brace only changes weights: Spine Breaker normal, others 20% rarer, same pool, same combos', () => {
  for (const id of K.SHELF_PERKS) assert.ok(U.byId(id), id);
  assert.equal(K.braceWeight(U.byId('spinebreaker')), 1, 'no 2x weighting any more (v1.27.0)');
  assert.ok(K.braceWeight(U.byId('footnotes')) < 1);
  const s = U.baseStats(); K.KITS.find((k) => k.id === 'brace').apply(s); assert.equal(s.burstMult, 1.25, 'shelf bursts +25%');
  const owned = {};
  const count = (opts) => { const c = {}; const rng = new Rng(9); for (let i = 0; i < 4000; i++) for (const u of U.rollUpgrades(rng, owned, 3, opts)) c[u.id] = (c[u.id] || 0) + 1; return c; };
  const a = count({}), w = count({ weightMult: K.braceWeight });
  assert.ok(w.spinebreaker > a.spinebreaker, 'Spine Breaker keeps its weight while the rest shrink');
  assert.ok(w.footnotes < a.footnotes, 'other perks show less');
  assert.deepEqual(Object.keys(w).sort(), Object.keys(a).sort());
  // combos and Masterworks still come first when unlocked
  const full = { spinebreaker: 3 };
  assert.ok(U.rollUpgrades(new Rng(1), full, 3, { weightMult: K.braceWeight }).some((u) => u.kind === 'master'));
});

test('rolls without a weightMult are byte-identical to before', () => {
  const r1 = new Rng(5), r2 = new Rng(5);
  assert.deepEqual(U.rollUpgrades(r1, {}, 3, {}).map((u) => u.id), U.rollUpgrades(r2, {}, 3, { weightMult: undefined }).map((u) => u.id));
});

test('Due-Date Stamp: every 3rd room +1 card, +10% enemies on top of the unchanged curve', () => {
  assert.deepEqual([1, 2, 3, 4, 6, 9].map(K.stampCards), [0, 0, 1, 0, 1, 1]);
  const before = JSON.stringify(S.difficulty(4, 3));
  const d = S.difficulty(4, 3), st = K.applyStamp(d);
  assert.equal(JSON.stringify(S.difficulty(4, 3)), before);            // base curve untouched
  assert.ok(Math.abs(st.budget / d.budget - 1.1) < 1e-9);
  assert.equal(K.applyStamp(S.difficulty(4, S.bossRoom(4))).budget, S.difficulty(4, S.bossRoom(4)).budget);   // boss budget unchanged
  // "difficulty only goes up" still holds with the Stamp on: each room is harder than the previous one
  for (const w of [1, 5, 10]) for (let r = 2; r <= S.roomsIn(w); r++) {
    const a = K.applyStamp(S.difficulty(w, r - 1)), b = K.applyStamp(S.difficulty(w, r));
    if (b.kind === 'boss' || a.kind === 'boss') continue;
    assert.ok(S.threat(b) >= S.threat(a) * 0.999 || b.kind === 'elite' || a.kind === 'elite', `wing ${w} room ${r}`);
  }
});

test('Patched Coat heals after the elite room and Rare Books rooms only', () => {
  assert.equal(K.coatHeals('rare'), true);   // the elite room always offers the choice; the coat adds Rare Books rooms
  assert.equal(K.coatHeals('rest'), false);
  assert.equal(K.coatHeals(null), false);
});

test('Gambler’s Tote: offers without it never change; with it some Break Rooms become Stacks', () => {
  let rests = 0, restsTote = 0;
  for (let seed = 1; seed <= 200; seed++) for (const room of [2, 3]) {
    const base = D.doorOffer(seed, 4, room), same = D.doorOffer(seed, 4, room, { fewRest: false });
    assert.deepEqual(base, same);
    const tote = D.doorOffer(seed, 4, room, { fewRest: true });
    assert.equal(tote.length, base.length);
    rests += base.filter((d) => d === 'rest').length; restsTote += tote.filter((d) => d === 'rest').length;
    base.forEach((d, i) => { if (tote[i] !== d) { assert.equal(d, 'rest'); assert.equal(tote[i], 'stacks'); } });
  }
  assert.ok(restsTote < rests * 0.7, `${restsTote} vs ${rests}`);
});

test('Gambler’s Tote rerolls a cursed Mystery prize once (fewer curses, never new ones without it)', () => {
  let cursed = 0, cursedTote = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const a = D.mysteryPrize(seed, 3, 4), same = D.mysteryPrize(seed, 3, 4, {}, { reroll: false });
    assert.deepEqual(a, same);
    const b = D.mysteryPrize(seed, 3, 4, {}, { reroll: true });
    if (a.kind === 'cursed') cursed++;
    if (b.kind === 'cursed') cursedTote++;
    if (a.kind === 'perk') assert.deepEqual(b, a);
  }
  assert.ok(cursedTote < cursed * 0.7, `${cursedTote} vs ${cursed}`);
});

test('Hall of Fame kit field only keeps known ids', () => {
  assert.equal(K.cleanKitField('cart,badge'), 'cart,badge');
  assert.equal(K.cleanKitField('cart,<script>,x'), 'cart');
  assert.equal(K.cleanKitField(undefined), '');
  assert.equal(K.cleanKitField(5), '');
});

test('slots keep their position: gaps allowed, v1.18.0 bags load unchanged', () => {
  // a v1.18.0 save (plain id list, no gaps) round-trips exactly, through JSON like localStorage
  const v118 = { v: 1, fines: 10, lifetime: 10, unlocked: 2, best: {}, cleared: [1], reno: {}, kits: { cart: true, badge: true, coat: true }, straps: 2, bag: ['cart', 'badge', 'coat'] };
  const p = M.normalizeProgress(JSON.parse(JSON.stringify(v118)));
  assert.deepEqual(p.bag, ['cart', 'badge', 'coat']);
  assert.deepEqual(M.normalizeProgress(JSON.parse(JSON.stringify(p))), p);
  // a kit packed with slot 1 empty stays in slot 2
  const base = { ...p, bag: [] };
  const a = M.toggleBag(base, 'badge');                         // first empty slot is slot 1
  assert.deepEqual(a.bag, ['badge']);
  const gap = { ...p, bag: [null, 'badge'] };
  assert.deepEqual(M.normalizeProgress(JSON.parse(JSON.stringify(gap))).bag, [null, 'badge']);   // survives a save
  // emptying slot 1 does not shift slot 2; trailing empties are trimmed
  assert.deepEqual(M.toggleBag({ ...p, bag: ['cart', 'badge'] }, 'cart').bag, [null, 'badge']);
  assert.deepEqual(M.toggleBag({ ...p, bag: ['cart', 'badge'] }, 'badge').bag, ['cart']);
  // packing fills the gap; a full bag refuses
  assert.deepEqual(M.toggleBag({ ...p, bag: [null, 'badge'] }, 'coat').bag, ['coat', 'badge']);
  assert.deepEqual(M.toggleBag({ ...p, bag: ['cart', 'badge', 'coat'] }, 'brace').bag, ['cart', 'badge', 'coat']);
  // gaps are harmless to the rules, and an old build's loader (drops non-strings) still accepts the saved array
  assert.deepEqual(K.activeKits([null, 'cart'], 'story').map((k) => k.id), ['cart']);
  assert.equal(K.kitField([null, 'cart'], 'story'), 'cart');
  assert.deepEqual(JSON.parse(JSON.stringify([null, 'badge'])).filter((x) => typeof x === 'string'), ['badge']);
});
