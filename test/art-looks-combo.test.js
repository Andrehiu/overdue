// Combo looks (src/art/looks-combo.js, called through looks.js): who leads, the second perk's accent, and every draw function on a stub canvas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stubCanvas } from './art-stub.mjs';
import { isEnemyHue } from '../src/palette.js';
import { UPGRADES } from '../src/upgrades.js';
import { makeCourier, stepCourier, courierEvent, poseOf } from '../src/courier-motion.js';

const { calls, ctx } = stubCanvas();
const L = await import('../src/art/looks.js'), { COMBO_PARTS } = await import('../src/art/looks-rules.js'), { COMBOS } = await import('../src/art/looks-combo-art.js'), { costumeFit } = await import('../src/art/librarians-2.js');
const WHO = ['courier', 'cat', 'janitor', 'archivist', 'deputy'], count = (f) => { const g = ctx(); f(g); return g.count.drawImage; };
const perkOf = (b) => L.LOOK_PERKS[b][0], STATES = [{}, { crowd: 1, seed: 3, all: false, lost: 2, streak: 1 }, { half: 0 }, { half: 1 }];
const poses = [true, false].flatMap((motion) => [null, 'throw', 'hurt'].map((ev) => { const m = makeCourier(); if (ev) courierEvent(m, ev, { x: 5, y: 5, aim: 1 }, motion); for (let i = 0; i < 6; i++) stepCourier(m, 1 / 60, { x: 5, y: 5, vx: 90, vy: -40, aim: 1, moving: true }, motion); return [poseOf(m, 1, motion), motion]; }));
function all(g, b, l, extra = {}) {
  for (const st of STATES) for (const motion of [true, false]) {
    const s = { ...st, ...extra };
    for (const a of [0, -2.5]) for (const t of [0, 0.4, 1.3]) L.drawLookBook(g, b, l, 10, 20, a, t, motion, 1, s);
    for (const k of [0, 0.1, 0.5, 0.9, 0.999, 1]) { L.drawLookHit(g, b, l, 1, 2, 1, k, 24, motion, s); L.drawLookHitTop(g, b, l, 1, 2, 1, k, 24, motion, s); L.drawLookMark(g, b, l, 1, 2, k, 3, s); L.drawLookBolt(g, b, l, 0, 0, 90, 5, k, 1); L.drawLookBoltTop(g, b, l, 0, 0, 90, 5, k, 1); if (l === 3) L.drawLookUnlock(g, b, 1, 2, k, motion); }
  }
  for (const who of WHO) for (const [pose, motion] of poses) { const c = costumeFit(who, b, { x: 5, y: 5 }, pose, 1.3), s = { ...extra, who }; for (const f of [L.drawLookFloor, L.drawLookCourierUnder, L.drawLookCourierOver]) f(g, b, l, c.p, pose, c.gs, 1, motion, s); }
}

test('every combo card has a look made of its own two perks', () => {
  const cards = UPGRADES.filter((u) => u.kind === 'combo');
  assert.deepEqual(cards.map((u) => u.id).sort(), Object.keys(COMBO_PARTS).sort()); assert.deepEqual(Object.keys(COMBOS).sort(), Object.keys(COMBO_PARTS).sort());
  for (const u of cards) assert.deepEqual(COMBO_PARTS[u.id].map(perkOf).sort(), [...u.requires].sort(), u.id);
});

test('leadLook: the combo taken last leads, over any single perk, at the level of its stronger parent', () => {
  assert.deepEqual(L.leadLook({ static: 1, leakypen: 1, conductive: 1 }), { build: 'conductive', level: 1 });
  assert.deepEqual(L.leadLook({ static: 1, leakypen: 2, conductive: 1, dewey: 3, m_congress: 1 }), { build: 'conductive', level: 2 });
  assert.deepEqual(L.leadLook({ static: 3, m_powergrid: 1, leakypen: 1, conductive: 1 }), { build: 'conductive', level: 3 });
  const owned = { static: 1, leakypen: 1, popup: 1 }; owned.conductive = 1; owned.inkbombs = 1;
  assert.equal(L.leadLook(owned).build, 'inkbombs');
  const other = { static: 1, leakypen: 1, popup: 1, inkbombs: 1 }; other.conductive = 1; other.popup++;   // a level taken later does not change it
  assert.equal(L.leadLook(other).build, 'conductive');
  assert.equal(L.leadLook(JSON.parse(JSON.stringify(other))).build, 'conductive', 'the order survives a save');
  assert.deepEqual(L.leadLook({ cyoa: 1 }), { build: null, level: 0 }, 'a combo without its perks (cannot happen in play) shows nothing');
});

test('secondLook: the next highest at level 2 or more, never with a combo', () => {
  assert.equal(L.secondLook(), null); assert.equal(L.secondLook({ dewey: 3 }), null); assert.equal(L.secondLook({ dewey: 3, m_congress: 1 }), null);
  assert.equal(L.secondLook({ dewey: 3, leakypen: 1 }), null); assert.equal(L.secondLook({ dewey: 3, leakypen: 2 }), 'ink');
  assert.equal(L.secondLook({ leakypen: 2, dewey: 2 }), 'dewey'); assert.equal(L.secondLook({ leakypen: 2, static: 2, dewey: 3 }), 'ink'); assert.equal(L.secondLook({ leakypen: 2, static: 3, dewey: 3 }), 'dewey');
  assert.equal(L.secondLook({ static: 3, leakypen: 3, conductive: 1, dewey: 3 }), null);
});

test('every draw function runs for every combo and level, and leaves the canvas as it found it; nothing is built while drawing', () => {
  for (const b of L.COMBO_BUILDS) for (const l of [1, 2, 3]) {
    for (const who of WHO) L.warmLooks(b, l, who);
    const g = ctx(), was = calls.canvases; g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    for (const [p] of poses) p.flash = false;   // the hurt flash makes its white copies when it is needed, as the costumes do
    all(g, b, l); assert.equal(g.depth, 0, `${b} ${l}`); assert.equal(g.globalCompositeOperation, 'source-over');
    assert.equal(calls.canvases, was, `${b} ${l}: a sprite was built mid-frame`);
  }
  assert.equal(calls.nan, 0);
});

test('a combo is there in full from level 1: one image a book, its own hit, two different halves; the costume and prop wait for 3/3', () => {
  const [[pose]] = poses, P = { x: 0, y: 0 }, wear = (b, l, s) => count((g) => { for (const f of [L.drawLookFloor, L.drawLookCourierUnder, L.drawLookCourierOver]) f(g, b, l, P, pose, 1, 1, true, s); });
  for (const b of L.COMBO_BUILDS) {
    assert.equal(count((g) => L.drawLookBook(g, b, 1, 0, 0, 0)), 1); for (const f of [L.drawLookHit, L.drawLookHitTop]) assert.ok(count((g) => f(g, b, 1, 0, 0, 0, 0.2)) > 0, b);
    assert.equal(wear(b, 2), 0); assert.equal(wear(b, 3), wear(COMBO_PARTS[b][0], 3) + 1, b); assert.ok(L.lookLife(b) >= 0.2 && L.lookLife(b) <= 0.7);
  }
  const seen = (half) => { const g = ctx(); let c; g.drawImage = (v) => { c = v; }; L.drawLookBook(g, 'unreliable', 1, 0, 0, 0, 0, true, 1, { half }); return c; };
  assert.notEqual(seen(0), seen(1)); assert.notEqual(seen(0), seen(undefined));
});

test('an accent: every pair draws one image a book, warmed ahead, and one prop at 3/3; without a second perk nothing changes', () => {
  const [[pose]] = poses, P = { x: 0, y: 0 };
  for (const b of L.BUILDS) for (const second of L.BUILDS) if (b !== second) {
    L.warmLooks(b, 3, 'courier', second); const was = calls.canvases;
    for (const t of [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6]) assert.equal(count((g) => L.drawLookBook(g, b, 3, 0, 0, 1, t, true, 1, { second })), 1);
    assert.equal(count((g) => L.drawLookCourierUnder(g, b, 3, P, pose, 1, 1, true, { second })), count((g) => L.drawLookCourierUnder(g, b, 3, P, pose, 1, 1, true, {})) + 1);
    assert.equal(calls.canvases, was, `${b}+${second}`);
  }
  assert.equal(calls.nan, 0);
});

test('cost: 100 combo or accented books copy at most 10% more pixels than the dearest single look', () => {
  const most = Math.max(...L.BUILDS.map((b) => L.bookArea(b, 3))), over = [];
  for (const b of L.COMBO_BUILDS) for (const l of [1, 2, 3]) over.push([b + l, L.bookArea(b, l) / most]);
  for (const b of L.BUILDS) for (const c of L.BUILDS) if (b !== c) over.push([`${b}+${c}`, L.bookArea(b, 3, c) / most]);
  over.sort((u, v) => v[1] - u[1]); console.log('dearest', over.slice(0, 6).map(([n, v]) => `${n} ${v.toFixed(2)}`).join(', '), '· combo', over.find(([n]) => /\d$/.test(n)));
  assert.deepEqual(over.filter(([, v]) => v > 1.1), []);
});

test('no enemy hue typed into the drawing code, and no random numbers', () => {
  for (const f of ['looks-combo.js', 'looks-combo-art.js', 'looks-base.js']) { const src = readFileSync(new URL(`../src/art/${f}`, import.meta.url), 'utf8'); for (const hex of src.match(/#[0-9a-f]{6}\b/gi) || []) assert.ok(!isEnemyHue(hex), `${f} ${hex}`); assert.ok(!/Math\.random\(/.test(src)); }
});
