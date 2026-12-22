// Book 6: the drawn attack shapes against the rules, in px, and every state on both sides (src/fit/clockwork.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { traceCtx, compare, statesIn, stub } from './fit-trace.mjs';
import * as E from '../src/clockwork-enemies.js';
import * as G from '../src/gears.js';
import { Rng } from '../src/util.js';
import { figure, PLAYER_R as P, PAGE_REACH } from '../src/fit/common.js';
import * as F from '../src/fit/clockwork.js';
const C = await import('../src/art/clockwork.js');

const src = readFileSync(new URL('../src/clockwork-enemies.js', import.meta.url), 'utf8'), DT = 1 / 240;
const W = 1260, H = 570, env = (x, y, more) => ({ W, H, player: { x, y, r: P }, rng: new Rng(4), ...more }), art = { time: 1, motion: true };
const danger = (tell, f) => { const c = traceCtx(); tell(c, f, art); return c.shapes.filter((s) => s.fill === 'rgba(255,77,94,0.17)'); };
const box = (r, x = 630, y = 280) => [x - r, y - r, x + r, y + r];
const gaps = {}; const ok = (name, r) => { gaps[name] = Math.max(gaps[name] || 0, +r.gap.toFixed(1)); assert.ok(r.hits > 20 && r.drawn > 20, `${name}: ${r.hits} hits, ${r.drawn} drawn`); assert.ok(r.gap <= 4, `${name}: ${r.gap.toFixed(1)} px at ${r.at}`); };
const until = (m, state, e, s = 20) => { for (let t = 0; t < s && m.state !== state; t += DT) E.step(m, DT, e); assert.equal(m.state, state); };
/** Run a copy on with the player standing at (x, y) until `end` says stop: was it hit? */
const plays = (m, x, y, end, hit) => { const c = structuredClone(m), e = env(x, y); for (let i = 0; i < 1200 && !end(c); i++) for (const v of E.step(c, DT, e)) if (hit(v, c)) return true; return false; };

test('every rule state has an art state, and every art state is used or listed as the game\'s own', () => {
  const sets = { tick: ['export function newTick', '// ---- Card Shark', C.TICK_STATES], shark: ['export function newShark', '// ---- Qwerty', C.SHARK_STATES], crab: ['export function newCrab', '// ---- Cuckoo', C.CRAB_STATES], cuckoo: ['export function newCuckoo', '// ---- The Grandfather', C.CUCKOO_STATES], grandfather: ['export function newGrandfather', '// ---- Stepping', C.GRANDFATHER_STATES] };
  assert.deepEqual(Object.keys(sets).sort(), Object.keys(E.CLOCK.def).sort());
  for (const [who, [a, b, states]] of Object.entries(sets)) {
    const rules = statesIn(src, a, b); rules.add({ tick: 'walk', shark: 'circle', crab: 'walk', cuckoo: 'shut', grandfather: 'idle' }[who]);   // the first state, given to base()
    assert.deepEqual([...rules].sort(), Object.keys(F.MAP[who]).sort(), who); assert.deepEqual([...Object.values(F.MAP[who]), ...F.ART_ONLY[who]].sort(), [...states].sort(), `${who}: art states`);
  }
  const gear = readFileSync(new URL('../src/gears.js', import.meta.url), 'utf8'), seen = new Set([...gear.matchAll(/gs?\.state = '(\w+)'|state: '(\w+)'|state: on \? '(\w+)' : '(\w+)'/g)].flatMap((q) => q.slice(1).filter(Boolean))); assert.deepEqual([...seen].sort(), Object.keys(F.GEAR_TURNS).sort());
});

test('Tick: the disc is every place a leap can catch you from, and in the air the lane is where it goes', () => {
  const m = E.newTick(630, 280), e = env(700, 280), f = figure(); until(m, 'warn', e); m.t = m.dur - DT / 2; F.fitTick(m, f, e.player);
  ok('tick warning', compare(danger(C.drawTickTell, f), (x, y) => plays(m, x, y, (c) => c.state === 'walk', (v) => v.to === 'ride'), box(150), { step: 6 }));
  for (const d of [60, 160]) { const j = E.newTick(630, 280), at = env(690, 280); until(j, 'warn', at); until(j, 'jump', env(630 + d, 280)); const g = F.fitTick(j, figure(), at.player); ok('tick leap', compare(danger(C.drawTickTell, g), (x, y) => plays(j, x, y, (c) => c.state === 'walk', (v) => v.to === 'ride'), box(150), { step: 4 })); }
  const b = traceCtx(); C.drawTickTell(b, { ...f, state: 'thrown', count: 2 }, art); assert.ok(!b.shapes.some((s) => s.fill.startsWith('rgba(255,77,94')), 'the blast of a thrown Tick only hurts monsters: never red');
});

test('Card Shark: the whole leap is marked, not only its landing', () => {
  for (const [x, y] of [[760, 330], [560, 200]]) { const m = E.newShark(630, 280, new Rng(2)), e = env(x, y); until(m, 'warn', e); const f = F.fitShark(m, figure(), e.player); const hit = (a, b) => plays(m, a, b, (c) => c.state === 'stuck', (v) => v.type === 'hit');
    ok('shark warning', compare(danger(C.drawSharkTell, f), hit, box(330, m.x, m.y), { step: 7 })); until(m, 'leap', e); for (let i = 0; i < 40; i++) E.step(m, DT, env(0, 0)); F.fitShark(m, f, e.player); ok('shark leap', compare(danger(C.drawSharkTell, f), hit, box(330, m.x, m.y), { step: 7 })); }
});

test('Qwerty Crab: arrows mark the row that will be typed, then every letter but the gap', () => {
  const row = (f) => { const c = traceCtx(); C.drawCrabTell(c, f, art); return c.images.filter((i) => Math.abs(Math.abs(i.box[1][1] - i.box[0][1]) - 27) < 0.5 && Math.abs(i.at[1] - (f.y + Math.sin(f.facing) * (f.ahead + (f.state === 'ding' ? 22 : 0)))) < 1).map((i) => i.at[0]); };
  for (const [x, y] of [[700, 420], [500, 100]]) {
    const m = E.newCrab(630, 280), e = env(x, y), f = figure(); until(m, 'ready', e); m.t = m.dur - DT / 2; F.fitCrab(m, f, e.player); const warn = row(f), dir = f.dir, a = f.facing; assert.ok(warn.length >= 8);
    until(m, 'type', e); F.fitCrab(m, f, e.player); assert.equal(f.dir, dir); assert.equal(f.facing, a); const L = m.row.letters; until(m, 'ding', e); F.fitCrab(m, f, e.player); const ding = row(f), lo = (l) => Math.min(...l), hi = (l) => Math.max(...l);
    gaps.crabRow = Math.max(Math.abs(lo(warn) - Math.min(m.x0, m.x0 + dir * m.line)), Math.abs(hi(warn) - Math.max(m.x0, m.x0 + dir * m.line))); assert.ok(gaps.crabRow <= 4);
    for (const l of L) assert.ok(ding.some((q) => Math.abs(q - l.x) < 4), 'an arrow at every letter'); assert.equal(ding.length, L.length, 'and none in the gap');
  }
});

test('Cuckoo: the three lanes are where its pages fly', () => {
  for (const a of [0.4, 2.2, -1.2]) { const e = env(630 + Math.cos(a) * 200, 280 + Math.sin(a) * 200), m = E.newCuckoo(630, 280, new Rng(1)), f = figure(); until(m, 'warn', e); F.fitCuckoo(m, f); E.step(m, DT, e); F.fitCuckoo(m, f); const lanes = danger(C.drawCuckooTell, f); const c = structuredClone(m); let pages; for (let i = 0; i < 900 && !pages; i++) pages = E.step(c, DT, e).find((v) => v.type === 'pages')?.list;
    ok('cuckoo pages', compare(lanes, (x, y) => pages.some((p) => { const v = Math.hypot(p.vx, p.vy), t = Math.max(0, Math.min(m.range - 17, ((x - p.x) * p.vx + (y - p.y) * p.vy) / v)); return Math.hypot(x - p.x - p.vx / v * t, y - p.y - p.vy / v * t) <= PAGE_REACH; }), box(160), { step: 4, skip: (x, y) => Math.hypot(x - 630, y - 280) < 20 })); }
});

const boss = (state, phase = 1, px = 700, py = 430) => { const e = env(px, py, { hpFrac: [1, 0.5, 0.2][phase - 1] }), m = E.newGrandfather(e); until(m, state, e, 60); return [m, e, F.fitGrandfather(m, figure(), e.player)]; };
test('The Grandfather\'s pendulum: the strip is where the bob hits, and the drawn bob is where the rules have it', () => {
  for (const [x, y] of [[630, 420], [420, 300], [900, 380]]) {
    const [m, e, f] = boss('point', 1, x, y), hit = (a, b) => plays(m, a, b, (c) => c.state === 'idle', (v) => v.type === 'hit'); ok('pendulum warning', compare(danger(C.drawGrandfatherTell, f), hit, [180, 100, 1080, 640], { step: 16 }));
    until(m, 'sweep', e); while (m.state === 'sweep' && m.k < 0.95) { E.step(m, DT, env(0, 0)); if (m.state !== 'sweep') break; F.fitGrandfather(m, f, e.player); const p = C.pendulumAt(f, art); gaps.bob = Math.max(gaps.bob || 0, Math.hypot(p.x - m.x - Math.cos(m.at) * m.len, p.y - m.y - Math.sin(m.at) * m.len)); assert.equal(p.r, m.bob); }
    assert.ok(gaps.bob < 2, `${gaps.bob}`);
  }
});
test('The Grandfather\'s weights: true circles, and they land on the hit', () => {
  const [m, e, f] = boss('warnWeights', 3); ok('weights', compare(danger(C.drawGrandfatherTell, f), (x, y) => plays(m, x, y, (c) => c.state === 'weights', (v) => v.type === 'hit'), box(220, 700, 430), { step: 5 }));
  const foot = () => { const c = traceCtx(), q = f.targets[0]; C.drawGrandfather(c, f, art); return Math.max(...c.images.filter((i) => Math.abs((i.box[0][0] + i.box[1][0]) / 2 - q.x) < 1 && Math.abs(i.box[1][0] - i.box[0][0] - 64 * q.r / 36) < 1).map((i) => i.box[1][1] - 20 * q.r / 36)); };
  m.t = m.dur - 1e-6; m.k = 1; F.fitGrandfather(m, f, e.player); assert.ok(Math.abs(foot() - f.targets[0].y) < 1, 'down at the moment of the hit'); m.k = 0.85; F.fitGrandfather(m, f, e.player); assert.ok(foot() < f.targets[0].y - 100, 'and not before');
});
test('The Grandfather\'s chime: the fan is where the pages of the next strike fly, the gap where none does', () => {
  for (const phase of [1, 2]) for (const [x, y] of [[700, 430], [480, 260], [900, 300]]) {
    const [m, e, f] = boss('warnChime', phase, x, y); for (let n = 0; n < m.n; n++) {
      const fan = danger(C.drawGrandfatherTell, f), c = structuredClone({ ...m }); let pages; const e2 = env(x, y, { hpFrac: e.hpFrac }); for (let i = 0; i < 900 && !pages; i++) pages = E.step(c, DT, e2).find((v) => v.type === 'pages')?.list;
      ok('chime', compare(fan, (a, b) => pages.some((p) => { const v = Math.hypot(p.vx, p.vy), t = ((a - p.x) * p.vx + (b - p.y) * p.vy) / v; return t >= 0 && Math.hypot(a - p.x - p.vx / v * t, b - p.y - p.vy / v * t) <= PAGE_REACH; }), box(190, m.x, m.y), { step: 4, skip: (a, b) => { const d = Math.hypot(a - m.x, b - m.y); return d < 62 || d > 174; } }));
      const was = m.struck; while (m.struck === was) E.step(m, DT, e); F.fitGrandfather(m, f, e.player); assert.equal(!!f.gap, m.struck < m.n);
    }
  }
});

test('gears: the sign for a change shows only while the rules warn, and arrow heads go by how hard the floor pushes', () => {
  const gs = G.createGears({ rects: [] }, W, H, 3), f = gs.list.map(() => ({})), fit = (calm) => gs.list.forEach((g, i) => F.fitGear(g, f[i], calm)); fit(); assert.ok(f.every((g) => g.turn === undefined)); G.updateGears(gs, 0.01, { noise: 0 }); fit(); assert.ok(f.every((g, i) => g.turn === undefined && g.r === gs.list[i].r && g.a === gs.list[i].angle && g.w === gs.list[i].speed));
  const heads = (g) => { const c = traceCtx(); let n = 0; const was = c.lineTo; c.lineTo = (...a) => { n++; was(...a); }; C.drawGearTell(c, g, art); return n / 12; }; for (let i = 0; i < 2; i++) heads(f[0]); assert.ok(f.every((g) => heads(g) === 1), 'quiet: one head'); for (let i = 0; i < 200; i++) G.updateGears(gs, 0.02, { noise: 1 }); fit(true); assert.ok(f.every((g) => g.push > 60)); for (const g of f) assert.ok(heads(g) >= 2);
  G.reverseGears(gs); let warned = 0; for (let i = 0; i < 200; i++) { G.updateGears(gs, 0.02, { noise: 0 }); fit(); if (f[0].turn !== undefined) { warned++; assert.equal(gs.state, 'warn'); } } assert.ok(Math.abs(warned * 0.02 - G.GEARS.warn) < 0.05);
  console.log('Clockwork, largest gap in px:', JSON.stringify(gaps)); assert.equal(stub.calls.nan, 0);
});
