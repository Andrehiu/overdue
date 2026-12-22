// Book 3: the drawn attack shapes against the rules, in px, and every state on both sides (src/fit/horror.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { traceCtx, compare, statesIn, stub } from './fit-trace.mjs';
import * as Q from '../src/quiet-one.js';
import * as E from '../src/horror-enemies.js';
import { figure, PLAYER_R as P } from '../src/fit/common.js';
import * as F from '../src/fit/horror.js';
const C = await import('../src/art/horror.js');

const src = (f) => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8'), art = { time: 1, motion: true };
const danger = (tell, f) => { const c = traceCtx(); tell(c, f, art); return c.shapes.filter((s) => s.fill === 'rgba(255,77,94,0.17)'); };
const box = (r, x = 450, y = 300) => [x - r, y - r, x + r, y + r];
const gaps = {}; const ok = (name, r) => { gaps[name] = Math.max(gaps[name] || 0, +r.gap.toFixed(1)); assert.ok(r.hits > 20 && r.drawn > 20, `${name}: ${r.hits} hits`); assert.ok(r.gap <= 4, `${name}: ${r.gap.toFixed(1)} px at ${r.at}`); };

test('every rule state has an art state, and every art state is used', () => {
  const h = src('horror-enemies'), sets = { quiet: [src('quiet-one'), 'export function step', null, C.QUIET_STATES], squeaker: [h, '// ---- Squeaker', '// ---- Long Arm', C.SQUEAKER_STATES], longarm: [h, '// ---- Long Arm', '// ---- Whisperer', C.ARM_STATES], whisperer: [h, '// ---- Whisperer', null, C.WHISPER_STATES] };
  assert.deepEqual(Object.keys(sets).sort(), Object.keys(F.MAP).sort());
  for (const [who, [text, a, b, states]] of Object.entries(sets)) {
    const rules = statesIn(text, a, b); if (who === 'quiet') for (const s of Q.QUIET_STATES) rules.add(s); if (who === 'squeaker') rules.add('idle'); if (who === 'longarm') rules.add('hidden'); if (who === 'whisperer') for (const s of ['idle', 'fill1', 'fill2', 'fill3']) rules.add(s);   // given to base(), or built from e.fill
    assert.deepEqual([...rules].sort(), Object.keys(F.MAP[who]).sort(), who); assert.deepEqual(Object.values(F.MAP[who]).sort(), [...states].sort(), `${who}: art states`);
  }
  const w = E.newWhisperer(100, 100, 3), seen = new Set(); for (let i = 0; i < 900; i++) { E.whispererStep(w, 1 / 60, { W: 900, H: 600 }); seen.add(w.state); } for (const s of seen) assert.ok(F.MAP.whisperer[s]); assert.equal(seen.size, 5);
});

test('The Quiet One: the fan on the floor is where the blow lands, and it lands with the arms out', () => {
  for (const a of [0, 0.7, -2.5]) {
    const env = (x, y) => ({ W: 900, H: 600, player: { x, y, r: P }, sounds: [] }), q = Q.newQuietOne(3, env(450 + Math.cos(a) * 60, 300 + Math.sin(a) * 60)); Object.assign(q, { x: 450, y: 300, state: 'reach', dur: Q.QUIET.reach, t: 0.4, k: 0.6, angle: a, facing: a, aim: { x: 1, y: 1 } });
    const hit = (x, y) => { const c = { ...q, t: q.dur, prints: [], lampCd: [] }; return Q.step(c, 1e-6, env(x, y)).some((e) => e.type === 'hit' && e.target === 'player'); };
    ok('quiet one', compare(danger(C.drawQuietTell, F.fitQuiet(q, figure(), { r: P })), hit, box(100)));
  }
});

test('Long Arm: the strip is where the grab lands, before it and while it lasts', () => {
  for (const [dx, dy] of [[1, 0], [0, -1]]) {
    const m = E.newLongArm(450, 300, dx, dy), f = figure(), at = (x, y) => ({ player: { x, y, r: P } }); E.longArmStep(m, 1 / 60, at(450 + dx * 60, 300 + dy * 60)); assert.equal(m.state, 'warn');
    const hit = (x, y) => { const c = { ...m, t: c0() }; return E.longArmStep(c, 1e-6, at(x, y)).some((e) => e.type === 'hit'); }, c0 = () => (m.state === 'warn' ? m.dur : m.t);
    ok('long arm', compare(danger(C.drawArmTell, F.fitLongArm(m, f, { r: P })), hit, box(130))); m.t = m.dur - 1e-6; m.k = 1; F.fitLongArm(m, f, { r: P }); assert.ok(C.armLength(f, art) >= m.reach - 1, 'the hand is out when it hits');
    E.longArmStep(m, 1e-3, at(0, 0)); assert.equal(m.state, 'grab'); assert.ok(C.armLength(F.fitLongArm(m, f, { r: P }), art) >= m.reach - 1); ok('long arm grab', compare(danger(C.drawArmTell, f), hit, box(130)));
  }
});

test('a squeal and a shout only call: no danger area, and lamps flicker by the rules\' own measure', () => {
  for (const [tell, state] of [[C.drawSqueakerTell, 'squeal'], [C.drawWhisperTell, 'shout']]) assert.equal(danger(tell, { x: 450, y: 300, r: 12, state, t: 0.2, k: 0.2 }).length, 0);
  const l = {}; assert.equal(F.fitFlicker({ x: 0, y: 0 }, { x: 160, y: 0 }, l).k, 0.5); assert.equal(F.fitFlicker({ x: 0, y: 0 }, { x: 900, y: 0 }, l).k, 0); assert.equal(stub.calls.nan, 0);
  console.log('Horror, largest gap in px:', JSON.stringify(gaps));
});
