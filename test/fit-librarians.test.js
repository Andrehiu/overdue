// The librarians: the drawn reaches and moments against the rules, and every state on both sides (src/fit/librarians.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { traceCtx } from './fit-trace.mjs';
import * as L from '../src/librarians.js';
import { tapSmallDuel } from '../src/small-duel.js';
import { DUEL } from '../src/duel.js';
import * as F from '../src/fit/librarians.js';
import * as WF from '../src/fit/western.js';
const A = await import('../src/art/librarians-2.js'), One = await import('../src/art/librarians.js');

const DT = 1 / 120, src = (f) => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8'), P = { x: 400, y: 300 };
const half = (i) => Math.hypot(i.box[1][0] - i.box[0][0], i.box[1][1] - i.box[0][1]) / 2 / Math.SQRT2, first = (draw) => { const c = traceCtx(); draw(c); return c.images; };
function structuredClone2(d) { const { rng, ...rest } = d, c = structuredClone(rest); c.rng = Object.assign(Object.create(Object.getPrototypeOf(rng)), rng); return c; }
const gaps = {}, near = (name, a, b, lim = 4) => { const g = Math.abs(a - b); gaps[name] = Math.max(gaps[name] || 0, +g.toFixed(1)); assert.ok(g <= lim, `${name}: drawn ${a}, rule ${b}`); };

test('every rule state has an art state, and every art state is used or listed', () => {
  const body = src('librarians').match(/export function librarianState[\s\S]*?\n}/)[0], names = new Set([...body.matchAll(/\? one\('([\w-]+)'\)|\? ?\(?.*?\['([\w-]+)',/g)].map((m) => m[1] || m[2])); for (const m of body.matchAll(/\['([\w-]+)', /g)) names.add(m[1]);
  for (const m of src('small-duel').match(/const PHASE = .*/)[0].matchAll(/'(\w+)'/g)) names.add(m[1]);
  assert.deepEqual([...names].sort(), Object.keys(F.MAP.act).sort());
  const art = new Set(Object.values(A.ACTS).flat()); for (const who of ['cat', 'janitor']) for (const a of One.ACTS[who]) art.add(a); assert.deepEqual([...new Set([...Object.values(F.MAP.act), ...F.ART_ONLY.act])].sort(), [...art].sort());
  const traps = new Set([...src('librarians').matchAll(/(?:state: |state = |state === )'(lay|armed|burst|gone|\w+)'/g)].map((m) => m[1])); assert.deepEqual([...traps].sort(), Object.keys(F.MAP.trap).sort()); assert.deepEqual(Object.values(F.MAP.trap), A.TRAP_STATES);
  const fig = new Set([...src('small-duel').match(/const figure = .*/)[0].matchAll(/[?:] \(?(?:v\.result === 'clean' \? )?'(\w+)'/g)].map((m) => m[1])); fig.add('beaten'); assert.deepEqual([...fig].sort(), Object.keys(F.MAP.duelist).sort()); assert.deepEqual([...Object.values(F.MAP.duelist), ...F.ART_ONLY.duelist].sort(), [...A.DUELIST_STATES].sort());
});

test('the hiss: full reach on the very frame it scares', () => {
  const s = L.newLibrarian('cat'), f = {}; let seen = 0; for (let i = 0; i < 90; i++) {
    const ev = L.stepLibrarian(s, DT, { ...P, dashing: i < 12, enemies: [] }); F.fitLibrarian(s, f); const hit = ev.some((e) => e.type === 'hiss'), im = first((c) => One.drawHiss(c, P, f)); if (hit) { seen++; assert.equal(f.act, 'hiss'); near('hiss', half(im[0]) * 60 / 66, L.TUNE.cat.reach); } else if (!seen) assert.notEqual(f.act, 'hiss');
  } assert.equal(seen, 1);
});
test('the mop: suds along the real reach and both ends of the real arc', () => {
  const s = L.newLibrarian('janitor'), f = {}; L.stepLibrarian(s, DT, { ...P, pages: [{ x: P.x + 40, y: P.y + 20 }] }); F.fitLibrarian(s, f); assert.equal(f.act, 'sweep'); assert.equal(f.bucket, 1);
  const c = first((q) => One.drawSweepTop(q, P, f)).map((i) => [(i.box[0][0] + i.box[1][0]) / 2 - P.x, (i.box[0][1] + i.box[1][1]) / 2 - P.y]), J = L.TUNE.janitor, turn = (a) => Math.atan2(Math.sin(a - s.angle), Math.cos(a - s.angle));
  for (const [x, y] of c) near('mop reach', Math.hypot(x, y) + 5, J.reach); const a = c.map(([x, y]) => turn(Math.atan2(y, x))); near('mop arc', Math.max(...a) * J.reach, J.half * J.reach); near('mop arc', Math.min(...a) * J.reach, -J.half * J.reach);
  s.bucket = J.bucket; L.tryHurl(s, 0); for (let i = 0; i < 60; i++) { const out = L.stepLibrarian(s, DT, P).some((e) => e.type === 'hurl'); F.fitLibrarian(s, f); if (out) { assert.ok(f.k >= One.HURL_RELEASE && f.k < One.HURL_RELEASE + 0.05); return; } } assert.fail('no hurl');
});
test('traps: laid where the hands are, and full size on the frame they burst', () => {
  const s = L.newLibrarian('archivist'), f = {}, env = { ...P, moving: true, aim: 0 }; let laid = 0; for (let i = 0; i < 700; i++) { const ev = L.stepLibrarian(s, DT, env); F.fitLibrarian(s, f); if (ev.some((e) => e.type === 'trapLaid')) { laid++; assert.equal(f.act, 'lay'); assert.ok(Math.abs(f.k - A.LAY_RELEASE) < 0.04); const q = A.trapSpot(P, 0); near('trap spot', f.traps.at(-1).x, q.x); near('trap spot', f.traps.at(-1).y, q.y); } } assert.ok(laid >= 2);
  const foe = { x: f.traps[0].x + L.TUNE.archivist.reach + 9, y: f.traps[0].y, r: 10 }, ev = L.stepLibrarian(s, DT, { ...env, shushed: true, enemies: [foe] }).find((e) => e.type === 'trapBurst'); F.fitLibrarian(s, f); assert.equal(ev.hits.length, 1);
  for (const tr of f.traps) for (const draw of [A.drawTrap, A.drawTrapTop]) near('trap reach', half(first((c) => { c.rotate = () => {}; draw(c, tr, 0, true); })[0]) * 60 / 65, ev.reach);
});

test('the small duel: the ring lights exactly while a tap is clean, the button says DRAW while a tap counts, the hat, the call and the book come on time', () => {
  for (const noise of [0, 0.4, 0.7, 1]) for (let seed = 1; seed < 6; seed++) {
    const foe = { x: P.x + 150, y: P.y, r: 14, hp: 9, maxHp: 9 }, env = { ...P, enemies: [foe], noise }, s = L.newLibrarian('deputy', seed), f = {}, o = { ring: {}, btn: {}, call: {}, hat: {}, shot: {}, hand: {} }; s.charge = L.TUNE.deputy.charge; L.holdDuel(s, DUEL.callHold, env); assert.ok(s.duel);
    let lit = 0, flew = false; for (let i = 0; i < 700 && s.duel; i++) {
      L.stepLibrarian(s, DT, env); if (!s.duel) break; const v = L.duelView(s), d = s.duel.d; F.fitLibrarian(s, f); assert.ok(f.act === 'call' || f.act === 'stare' || f.act === 'draw');
      const c = structuredClone2(d), r = tapSmallDuel({ d: c, e: foe }), clean = r.events.some((e) => e.result === 'clean'), ring = WF.fitRing(d, v, foe.x, foe.y, 46, 130, o.ring);
      if (v.state !== 'volley' && v.state !== 'result') { assert.equal(!!ring?.now, clean, `${noise} ${seed} ${v.state} ${d.clock}`); if (clean) lit++; assert.equal(!!WF.fitButton(d, v, o.btn), v.button === 'draw'); assert.ok(WF.fitHand(d, v, o.hand)); }
      assert.equal(!!F.fitCalledOut(v, 0, o.call), v.state === 'stepOut' || v.state === 'stare'); assert.equal(!!F.fitDuelist(v, P, 0, o.hat), v.state !== 'stepOut'); assert.ok(v.state === 'stepOut' || o.hat.state);
      if (lit === 6 && v.state === 'now') { const q = L.tapDuel(s, 0); assert.ok(q.used); }
      const shot = F.fitShot(v, P, A.SMALL_SHOT, o.shot); if (shot) { flew = true; assert.ok(f.k >= 0.45); assert.ok(shot.x >= P.x && shot.x <= foe.x); }
    } assert.ok(lit > 3 && flew, `${noise} ${seed}: lit ${lit}, flew ${flew}`);
  }
  console.log('Librarians, largest gap in px:', JSON.stringify(gaps));
});
