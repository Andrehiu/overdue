// The wardrobe (2.2): the owner's prices, buying and wearing, what is saved, and every outfit and cover on a stub canvas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stubCanvas } from './art-stub.mjs';
import { OUTFITS, COVERS, buyItem, canBuyItem, itemsOf, kindOf, nameOfItem, normalizeWardrobe, ownsItem, priceOf, setWorn, wearItem, wearing, worn } from '../src/wardrobe.js';
import { normalizeProgress, resetProgress, recordRun, applyRenovations, runBonuses } from '../src/meta.js';
import { encodeBackup, decodeBackup } from '../src/backup.js';
import { hueOf, isEnemyHue } from '../src/palette.js';
import { baseStats } from '../src/upgrades.js';

const { calls, ctx } = stubCanvas();
const art = await import('../src/art/outfits.js');
const { drawCourier } = await import('../src/courier-art.js');
const { drawRim } = await import('../src/art/rim.js');
const { drawWho } = await import('../src/art/librarians.js');
const { perkHeadwear } = await import('../src/art/looks-rules.js');
const { cacheGet } = await import('../src/toon.js');
const L = await import('../src/art/looks.js'), { ROUND } = await import('../src/art/looks-cover.js');
const { makeCourier, courierEvent, stepCourier, poseOf } = await import('../src/courier-motion.js');

const ids = [...OUTFITS, ...COVERS].map((i) => i.id);
const rich = (fines = 20000) => ({ ...normalizeProgress(null), fines });

test('prices are the owner\'s and come to 9,000', () => {
  assert.deepEqual(OUTFITS.map((i) => i.cost), [0, 900, 900, 1200, 1200, 1500]);
  assert.deepEqual(COVERS.map((i) => i.cost), [0, 500, 500, 700, 800, 800]);
  assert.equal([...OUTFITS, ...COVERS].reduce((n, i) => n + i.cost, 0), 9000);
  assert.equal(new Set(ids).size, 12);
  assert.equal(itemsOf('outfit'), OUTFITS); assert.equal(kindOf('starry'), 'cover'); assert.equal(priceOf('sheriff'), 1200); assert.equal(nameOfItem('news'), 'Night News');
});

test('buying takes the fines once, puts it on, and a second tap changes nothing', () => {
  const p = rich(1300), a = buyItem(p, 'sheriff');
  assert.equal(a.fines, 100); assert.deepEqual(wearing(a), { outfit: 'sheriff', cover: 'plain' });
  assert.equal(buyItem(a, 'sheriff'), a); assert.equal(buyItem(a, 'comic'), a); assert.equal(buyItem(a, 'crown'), a); assert.equal(buyItem(a, 'courier'), a);
  assert.equal(p.fines, 1300); assert.equal(p.wardrobe, undefined);
  assert.ok(ownsItem(a, 'courier') && ownsItem(a, 'plain') && !ownsItem(a, 'night') && !canBuyItem(a, 'night'));
  const b = wearItem(a, 'courier'); assert.equal(wearing(b).outfit, 'courier'); assert.ok(ownsItem(b, 'sheriff'));
  assert.equal(wearItem(b, 'night'), b); assert.equal(wearItem(b, 'courier'), b);
});

test('an old save has no new field, and a damaged one is repaired', () => {
  assert.ok(!('wardrobe' in normalizeProgress(null)));
  assert.ok(!('wardrobe' in normalizeProgress({ fines: 5, wardrobe: 'x' })));
  for (const raw of [undefined, null, 3, [], { own: 'sheriff' }, { own: [] , outfit: 'sheriff' }, { own: ['crown', null, 'courier'] }]) assert.equal(normalizeWardrobe(raw), undefined);
  assert.deepEqual(normalizeWardrobe({ own: ['comic', 'crown', 'night', 'night'], outfit: 'sheriff', cover: 'comic', extra: 1 }), { own: ['night', 'comic'], outfit: 'courier', cover: 'comic' });
  assert.deepEqual(normalizeWardrobe({ own: ['comic'], outfit: 'comic', cover: 'constructor' }), { own: ['comic'], outfit: 'courier', cover: 'plain' });
});

test('it survives a load, a run and a backup; Reset progress clears it', () => {
  let p = rich(); for (const id of ids) p = buyItem(p, id);
  assert.equal(p.fines, 11000);
  const again = normalizeProgress(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(wearing(again), { outfit: 'professor', cover: 'starry' }); assert.equal(again.wardrobe.own.length, 10);
  assert.deepEqual(recordRun(again, { fines: 10, mode: 'story', wing: 1, room: 7, cleared: true }).progress.wardrobe, again.wardrobe);
  const back = decodeBackup(encodeBackup({ 'overdue.progress.v1': JSON.stringify(p) }));
  assert.deepEqual(normalizeProgress(JSON.parse(back.keys['overdue.progress.v1'])).wardrobe, again.wardrobe);
  assert.equal(resetProgress(again).wardrobe, undefined);
});

test('every cover you buy keeps clear of the enemies\' pink and red (the atlas is brown: tan, never orange-red)', () => {
  for (const c of COVERS) assert.ok(c.id === 'atlas' ? hueOf(art.COVER_COLORS.atlas) > 30 : !isEnemyHue(art.COVER_COLORS[c.id]), c.id);
});

test('nothing in it changes how you play', () => {
  let p = rich(); const plain = [applyRenovations(baseStats(), p), runBonuses(p)];
  for (const id of ids) p = buyItem(p, id);
  assert.deepEqual([applyRenovations(baseStats(), p), runBonuses(p)], plain);
});

test('an outfit\'s hat gives way only to a level 3 costume with headwear', () => {
  assert.ok(perkHeadwear('popup', 3) && perkHeadwear('annotated', 3) && perkHeadwear('inkypaws', 3));
  assert.ok(!perkHeadwear('popup', 2) && !perkHeadwear('zap', 3) && !perkHeadwear(null, 0));
});

const poses = [true, false].flatMap((motion) => [null, 'throw', 'dash', 'hurt', 'cheer'].map((ev) => {
  const m = makeCourier(() => 0.5); if (ev) courierEvent(m, ev, { x: 5, y: 5, aim: 1 }, motion);
  for (let i = 0; i < 4; i++) stepCourier(m, 1 / 60, { x: 5, y: 5, vx: 90, vy: -40, aim: 1, moving: true }, motion);
  return poseOf(m, 1, motion);
}));
const count = (fn) => { const g = ctx(); fn(g); assert.equal(g.depth, 0); return g.count.drawImage; };

test('every outfit and cover draws in every pose, for as many copies as the plain courier', () => {
  const at = { x: 0, y: 0 }, all = rich(1e6), cost = (small) => { for (const q of poses) drawCourier(ctx(), at, q, 1, false, 1, small); return poses.map((q) => count((g) => drawCourier(g, at, q, 1, false, 1, small))); };
  setWorn(all); const plain = cost(false); assert.ok(plain.every((n) => n > 5));
  for (const o of OUTFITS) for (const c of COVERS) {
    setWorn(wearItem(buyItem(wearItem(buyItem(all, o.id), o.id), c.id), c.id)); assert.deepEqual(worn, { outfit: o.id, cover: c.id });
    assert.deepEqual(cost(false), plain); assert.deepEqual(cost(true), plain);
    for (const who of ['courier', 'cat', 'janitor', 'deputy', 'archivist']) drawWho(ctx(), who, true, 0, 0, 40, 40);
    for (const small of [true, false]) drawRim(ctx(), 'courier', at, poses[0], 1, 1, small);
    if (c.cost) art.flyingCover();
  }
  assert.equal(calls.nan, 0);
});

test('a bought cover stays on the book at perk levels 1 and 2; level 3, combos and the free cover are the perk\'s own book', () => {
  for (const b of L.BUILDS) for (const c of COVERS) assert.deepEqual([0, 1, 2, 3].map((l) => L.coverStays(b, l, c.id)), c.cost ? [false, true, true, false] : [false, false, false, false], `${b} ${c.id}`);
  for (const b of L.COMBO_BUILDS) for (const l of [1, 2, 3]) assert.ok(!L.coverStays(b, l, 'comic'), b);
  assert.ok(!L.coverStays(null, 0, 'comic'));
});

test('a cover with any perk, alone or with a second one, is one copy, no longer than the perk\'s own book; nothing is painted in the room', () => {
  assert.deepEqual(Object.keys(ROUND).sort(), [...L.BUILDS].sort());
  for (const b of L.BUILDS) for (const level of [1, 2]) for (const second of [null, ...(level > 1 ? L.BUILDS.filter((x) => x !== b) : [])]) for (const c of COVERS.slice(1)) {
    L.warmLookCover(b, level, second, c.id); const made = calls.canvases, s = { second, age: 0.1 };
    for (const t of [0, 0.4, 1.3]) for (const motion of [true, false]) {
      const g = ctx(), own = ctx(); L.drawLookCover(g, b, level, c.id, 5, 5, 1, t, motion, 1, s); assert.equal(g.count.drawImage, 1); assert.equal(g.depth, 0);
      if (c.id === 'comic') { L.warmLooks(b, level, 'courier', second); L.drawLookBook(own, b, level, 5, 5, 1, t, motion, 1, s); assert.equal(own.count.drawImage, 1); }
    }
    if (c.id !== 'comic') assert.equal(calls.canvases, made, `${b} ${level} ${second} ${c.id}`);
  }
  assert.equal(calls.nan, 0);
});

test('taking something off lets its sprites go', () => {
  const at = { x: 0, y: 0 }, p = buyItem(buyItem(rich(), 'night'), 'comic');
  setWorn(p); drawCourier(ctx(), at, poses[0], 0, false, 1); drawRim(ctx(), 'courier', at, poses[0], 1, 1); art.flyingCover();
  assert.ok(cacheGet('rim|courier|o:night') && cacheGet('cover|c:comic'));
  L.warmLookCover('ink', 1, null, 'comic'); assert.ok(cacheGet('lv|ink|1||0|c:comic'));
  setWorn(wearItem(wearItem(p, 'courier'), 'plain')); assert.ok(!cacheGet('lv|ink|1||0|c:comic'));
  assert.ok(!cacheGet('rim|courier|o:night') && !cacheGet('cover|c:comic'));
});
