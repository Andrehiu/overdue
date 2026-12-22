// Book 5: the drawn attack shapes against the rules, in px, and every state on both sides (src/fit/conservatory.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { traceCtx, compare, statesIn, stub } from './fit-trace.mjs';
import * as E from '../src/conservatory-enemies.js';
import * as V from '../src/vines.js';
import { figure, override, PLAYER_R } from '../src/fit/common.js';
import * as F from '../src/fit/conservatory.js';
const C = await import('../src/art/conservatory.js');

const src = readFileSync(new URL('../src/conservatory-enemies.js', import.meta.url), 'utf8');
const W = 900, H = 600, env = (x, y, free = () => true) => ({ W, H, free, player: { x, y, r: PLAYER_R } }), P = PLAYER_R, art = { time: 1, motion: true };
/** Shapes of the danger colour that show the whole attack (not the part that fills up). */
const danger = (tell, f) => { const c = traceCtx(); tell(c, f, art); return c.shapes.filter((s) => s.fill === 'rgba(255,77,94,0.17)'); };
const box = (r, x = 450, y = 300) => [x - r, y - r, x + r, y + r];
const gaps = {}; const ok = (name, r) => { gaps[name] = +r.gap.toFixed(1); assert.ok(r.hits > 20 && r.drawn > 20, `${name}: ${r.hits} hits`); assert.ok(r.gap <= 4, `${name}: ${r.gap.toFixed(1)} px at ${r.at}`); };

test('every rule state has an art state, and every art state is used or listed as the game\'s own', () => {
  const sets = { snapdragon: ['export function newSnapdragon', '// ---- Pollen Puff', C.SNAP_STATES], puff: ['export function newPuff', '// ---- Hedge Hog', C.PUFF_STATES], hog: ['export function newHog', '// ---- Mantiscript', C.HOG_STATES], mantis: ['export function newMantis', '// ---- The Perennial', C.MANTIS_STATES], perennial: ['export function newPerennial', null, C.PERENNIAL_STATES] };
  for (const [who, [a, b, states]] of Object.entries(sets)) {
    const rules = statesIn(src, a, b); if (who === 'perennial') rules.add('regrow');   // the constant EXPOSED
    assert.deepEqual([...rules].sort(), Object.keys(F.MAP[who]).sort(), who);
    const used = new Set(Object.values(F.MAP[who]).filter(Boolean)); if (who === 'perennial') for (const l of Object.values(F.BOSS_MAP)) for (const s of l) used.add(s);
    assert.deepEqual([...used, ...F.ART_ONLY[who]].sort(), [...states].sort(), `${who}: art states`);
  }
  assert.deepEqual(Object.keys(F.BOSS_MAP), E.BOSS_ATTACKS);
  assert.equal(F.VINE_STEP.length, V.VINE_STATES.length); for (const s of F.VINE_STEP) assert.ok(C.VINE_STEPS[s]);
  assert.equal(F.VINE_STEP[V.VINE_STATES.indexOf('blocking')], C.VINE_STEPS.indexOf('blocking'));
});

/** A figure in its rule state after `s` seconds, with the player standing still at (px, py). */
function run(m, step, s, px, py, more) { const e = { ...env(px, py), ...more }, ev = []; for (let t = 0; t < s; t += 1 / 60) ev.push(...step(m, 1 / 60, e)); return ev; }
/** Does this attack hit a player at (x, y)? The rules decide: a copy of the figure takes one step from just before its blow. */
const hits = (m, step, by) => (x, y) => { const c = structuredClone({ ...m, knocked: undefined }); c.t = c.dur - 1e-6; return step(c, 1e-5, env(x, y)).some((e) => e.type === 'hit' && e.by === by); };

test('snapdragon and mantiscript: the red lane is where the bite lands, and the jaws arrive with it', () => {
  for (const [name, m, step, fit, tell] of [['snapdragon', E.newSnapdragon(450, 300), E.stepSnapdragon, F.fitSnap, C.drawSnapTell], ['mantis', E.newMantis(450, 300), E.stepMantis, F.fitMantis, C.drawMantisTell]]) for (const a of [0, 0.7, 2.5]) {
    const p = { x: 450 + Math.cos(a) * 60, y: 300 + Math.sin(a) * 60, r: P }, w = { snapdragon: 'warn', mantis: 'unfold' }[name]; m.state = m.state && name === 'mantis' ? 'flat' : 'idle'; m.t = 5; m.dur = 0;
    run(m, step, 0.05, p.x, p.y); assert.equal(m.state, w); const f = fit(m, figure(), p); ok(name, compare(danger(tell, f), hits(m, step, name), box(150)));
    m.t = m.dur - 1e-6; m.k = 1; fit(m, f, p);
    if (name === 'snapdragon') { const h = C.snapHeadAt(f, art); assert.ok(Math.abs(Math.hypot(h.x - m.x, h.y - m.y) - (m.reach - 14)) < 4, 'the jaws are out when it hits'); }
  }
});

test('hedge hog: the lane is its first straight roll, up to the shelf', () => {
  const free = (x, y) => !(x > 640 && x < 700), m = E.newHog(450, 300), p = { x: 600, y: 310, r: P }, e = { ...env(p.x, p.y), free }; m.cooldown = 0; const f = figure();
  E.stepHog(m, 1 / 60, e); assert.equal(m.state, 'curl'); F.fitHog(m, f, p, e); const lane = danger(C.drawHogTell, f);
  const c = { ...m, knocked: new Set(), t: m.dur }, track = []; while (!(c.state === 'roll' && c.bounces)) { E.stepHog(c, 1 / 240, { ...e, player: { x: -99, y: -99, r: P } }); if (c.state === 'roll' && !c.bounces) track.push([c.x, c.y]); }
  ok('hog', compare(lane, (x, y) => track.some(([a, b]) => Math.hypot(a - x, b - y) <= m.r + P * E.PLANTS.hitShare), box(260)));
});

test('the pollen cloud: the rim is where sneezing starts, from its first moment to its last', () => {
  for (const t of [0.01, 1, 2.45]) { const c = { x: 450, y: 300, r: 55, t, dur: 2.5, k: t / 2.5 }, f = F.fitCloud(c, {}, { r: P }); let far = 0; for (let d = 0; d < 90; d += 0.5) if (E.stepClouds([{ ...c }], E.newSneeze(), 1e-4, env(450 + d, 300)).length) far = d; gaps.pollen = Math.abs(far - f.r); assert.ok(gaps.pollen <= 4);
    const g = traceCtx(); C.drawPollenTell(g, f, art); assert.ok(g.images.length && g.images.every((i) => Math.abs(Math.hypot(i.at[0] - 450, i.at[1] - 300) - f.r) < 1), 'the curls sit on the rim'); }
});

test('the Perennial: lash, seeds and thorns are drawn where they hit, in the warning and while they last', () => {
  for (const life of [1, 2, 3]) {
    const e = env(520, 380), b = E.newPerennial(3, 450, 300, 100, e), f = figure(); b.life = life; for (let i = 0; i < 600 && b.state !== 'warn'; i++) E.stepPerennial(b, 1 / 60, e); const name = b.attack, own = (x, y) => Math.hypot(x - 450, y - 300) < 30;
    F.fitPerennial(b, f, e.player); assert.equal(f.state, F.BOSS_MAP[name][0]); const warn = danger(C.drawPerennialTell, f);
    const c = () => structuredClone({ ...b, rng: null }), hit = (k) => (x, y) => { const q = c(); q.state = 'attack'; q.dur = E.PLANTS.boss[name].attack; q.t = q.dur * k; q.hitDone = false; return E.stepPerennial(q, 1e-6, env(x, y)).some((v) => v.type === 'hit'); };
    if (name !== 'thorns') ok(name, compare(warn, hit(0.01), box(290), { step: 4, skip: own }));
    else ok('thorns, all of its way', compare(warn, (x, y) => { const d = Math.hypot(x - 450, y - 300), T = E.PLANTS.boss.thorns; return [0.001, 0.999, (d - T.from) / (T.to - T.from)].some((k) => k > 0 && k < 1 && hit(k)(x, y)); }, box(336), { step: 7, skip: own }));
    for (const k of [0.02, 0.5, 0.97]) { const q = c(); q.state = 'attack'; q.dur = E.PLANTS.boss[name].attack; q.t = q.dur * k; q.hitDone = true; E.stepPerennial(q, 1e-6, e); F.fitPerennial(q, f, e.player); assert.equal(f.state, F.BOSS_MAP[name][1]); ok(`${name} attack`, compare(danger(C.drawPerennialTell, f), hit(k), box(336), { step: 5, skip: own })); }
  }
});

test('the boss\'s roots, lives and vines come through as they are', () => {
  const e = env(500, 500), b = E.newPerennial(3, 450, 300, 100, e), f = figure(); b.state = 'idle'; E.hurtPerennial(b, 999); assert.equal(F.fitPerennial(b, f, e.player).state, 'wilt'); run(b, E.stepPerennial, 1.3, 500, 500); assert.equal(F.fitPerennial(b, f, e.player).state, 'exposed'); assert.equal(C.perennialRoots(f), b.roots);
  const v = V.newVines(4, { cols: 30, rows: 20, cell: 30, solid: new Uint8Array(600) }), s = F.vineView(v), seen = new Set();
  for (let i = 0; i < 60 * 40; i++) { const ev = V.step(v, 1 / 60, { player: { x: 450, y: 300, r: P }, noise: 1 }); F.fitVines(v, s, 1 / 60, 1);
    for (const q of ev) if (q.type === 'warn') assert.ok(s.step[q.i] === 3 && s.k[q.i] >= C.CLOSING && s.k[q.i] < C.CLOSING + 0.05, 'the closing sign starts with the rule\'s warning'); for (const j of v.list) { const n = V.VINE_STATES[v.state[j]]; seen.add(n); assert.equal(s.step[j] === 4, !!v.blocked[j], 'drawn closed = closed'); assert.equal(s.step[j] === 3 && s.k[j] >= C.CLOSING, n === 'budding'); } }
  for (const q of V.crush(v, 60, 60, 200)) F.vineCut(s, q, 1); F.fitVines(v, s, 1 / 60, 1); assert.ok(s.cuts.length); assert.equal(s.noise, 1); for (const q of s.cuts) assert.equal(s.step[Math.floor(q.y / 30) * 30 + Math.floor(q.x / 30)], 0); F.fitVines(v, s, 1, 0); assert.equal(s.cuts.length, 0); assert.equal(s.noise, 0); assert.ok(seen.has('budding') && seen.has('blocking'));
});

test('warnings leave the player\'s window clear, and a hit or a defeat is the game\'s to set', () => {
  const c = traceCtx(), arcs = []; c.clip = (rule) => arcs.push(rule); C.drawSnapTell(c, { x: 450, y: 300, r: 15, state: 'warn', k: 0.5, facing: 0 }, { ...art, look: { x: 500, y: 300 } }); assert.deepEqual(arcs, ['evenodd']);
  const f = override(F.fitPuff(E.newPuff(1, 2), figure()), 'defeated', 0.25); assert.deepEqual([f.state, f.k], ['defeated', 0.5]); C.drawPuff(traceCtx(), f, art); assert.equal(stub.calls.nan, 0); console.log('Conservatory, largest gap in px:', JSON.stringify(gaps));
});
