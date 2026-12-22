// Book 4: the drawn attack shapes against the rules, in px, the duel's ring against a real tap, and every state on both sides (src/fit/western.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { traceCtx, compare, statesIn, stub } from './fit-trace.mjs';
import * as E from '../src/western-enemies.js';
import * as D from '../src/duel.js';
import { Rng } from '../src/util.js';
import { figure, PLAYER_R as P, PAGE_REACH, contact } from '../src/fit/common.js';
import * as F from '../src/fit/western.js';
const C = await import('../src/art/western.js');

const src = (f) => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8'), DT = 1 / 240, art = { time: 1, motion: true }, pl = (x, y) => ({ x, y, r: P });
const danger = (tell, f) => { const c = traceCtx(); tell(c, f, art); return c.shapes.filter((s) => s.fill === 'rgba(255,77,94,0.17)'); };
const box = (r, x = 450, y = 300) => [x - r, y - r, x + r, y + r];
const gaps = {}; const ok = (name, r) => { gaps[name] = Math.max(gaps[name] || 0, +r.gap.toFixed(1)); assert.ok(r.hits > 20 && r.drawn > 20, `${name}: ${r.hits} hits, ${r.drawn} drawn`); assert.ok(r.gap <= 4, `${name}: ${r.gap.toFixed(1)} px at ${r.at}`); };

test('every rule state has an art state, and every art state is used or listed', () => {
  const w = src('western-enemies'), sets = { tumble: ['// ---- Tumblepage', '// ---- Rattlespine', C.TUMBLE_STATES], rattler: ['// ---- Rattlespine', '// ---- Dust Jacket', C.RATTLE_STATES], dust: ['// ---- Dust Jacket', '// ---- Paper Vulture', C.JACKET_STATES], vulture: ['// ---- Paper Vulture', '// ---- The Fastest Pen', C.VULTURE_STATES], pen: ['// ---- The Fastest Pen', null, C.PEN_STATES] };
  for (const [who, [a, b, states]] of Object.entries(sets)) {
    const text = w.slice(w.indexOf(a), b ? w.indexOf(b) : undefined), rules = new Set([...text.matchAll(/\bset\(\w+, '(\w+)'/g)].map((q) => q[1])); if (who === 'pen') for (const q of E.PEN_ORDER) { rules.add(q); rules.add(`warn${q[0].toUpperCase()}${q.slice(1)}`); }
    assert.deepEqual([...rules].sort(), Object.keys(F.MAP[who]).sort(), who); assert.deepEqual([...Object.values(F.MAP[who]), ...F.ART_ONLY[who]].sort(), [...states].sort(), `${who}: art states`);
  }
  const d = src('duel'), fig = new Set([...d.slice(d.indexOf('function figure(d)'), d.indexOf('function volleyView')).matchAll(/(?:return|\?|:) '(\w+)'/g)].map((q) => q[1])), hands = new Set([...d.matchAll(/pose\(d, '(\w+)'|hand(?::| =) '(\w+)'/g)].map((q) => q[1] || q[2])); for (const h of hands) if (h !== 'draw') fig.add(h);
  assert.deepEqual([...fig].sort(), Object.keys(F.MAP.duelist).sort()); assert.deepEqual([...F.ART_ONLY.duelist, ...Object.values(F.MAP.duelist)].sort(), [...C.SLINGER_STATES].sort()); for (const s of fig) assert.ok(C.PEN_STATES.includes(s), 'the boss has every duel pose');
  assert.deepEqual([...hands].sort(), Object.keys(F.MAP.hand).sort()); assert.deepEqual(Object.values(F.MAP.hand).sort(), [...C.HAND_STATES].sort()); assert.deepEqual(Object.values(F.MAP.result).sort(), [...C.RESULTS].sort()); assert.deepEqual([...statesIn(d), ...[...d.matchAll(/enter\(d, .*?'(\w+)'/g)].map((q) => q[1])].filter((s, i, l) => l.indexOf(s) === i && !hands.has(s)).concat('stare').sort(), ['idle', 'now', 'over', 'result', 'ring', 'stare', 'stepOut', 'toll', 'volley'], 'a new duel state needs its picture in fit/western.js');
});

test('Rattlespine: the strip is where the strike runs you over, and the drawn head is on the hitbox', () => {
  for (const a of [0, 0.8, -2.2]) {
    const m = { x: 450, y: 300, r: 12 }, rng = new Rng(3), go = (e, p, dt = DT) => { const o = E.rattlerStep(e, dt, { player: p, speed: 0, rng }); e.x += o.mx; e.y += o.my; }, aim = pl(450 + Math.cos(a) * 80, 300 + Math.sin(a) * 80); for (let i = 0; i < 900 && m.state !== 'warn'; i++) go(m, aim); assert.equal(m.state, 'warn');
    const hit = (x, y) => { const e = { ...m }, p = pl(x, y); while (e.state === 'warn') go(e, p); while (e.state === 'strike') { go(e, p); if (Math.hypot(e.x - x, e.y - y) < contact(e, p)) return true; } return false; };
    m.k = 1; m.left = DT / 2; ok('rattler warning', compare(danger(C.drawRattlespineTell, F.fitRattler(m, figure(), pl(0, 0))), hit, box(170), { step: 6 }));
    while (m.state !== 'strike' || m.k < 0.5) go(m, aim); const f = F.fitRattler(m, figure(), pl(0, 0)); ok('rattler strike', compare(danger(C.drawRattlespineTell, f), (x, y) => hit(x, y), box(170), { step: 6 })); assert.ok(Math.abs(f.back - 65) < 6);
    const c = traceCtx(); C.drawRattlespine(c, f, art); assert.ok(c.images.some((i) => Math.hypot(i.at[0] - m.x, i.at[1] - m.y) < 1), 'the head'); assert.ok(c.images.some((i) => Math.hypot((i.box[0][0] + i.box[1][0]) / 2 - m.lx, (i.box[0][1] + i.box[1][1]) / 2 - m.ly) < 3), 'the coil stays where it struck from');
  }
});

const pen = (state, a = 0.5, d = 140) => { const s = E.newPen(), at = { x: 450, y: 300 }, p = pl(450 + Math.cos(a) * d, 300 + Math.sin(a) * d); let ev = []; for (let i = 0; i < 9000 && s.state !== state; i++) ev = E.penStep(s, DT, { ...at, player: p }); assert.equal(s.state, state); return [s, { ...at, r: 34 }, p, ev]; };
test('The Fastest Pen: lasso and ink are drawn where they catch you, from the last moment of the warning to the end', () => {
  for (const a of [0.5, 3, -1.3]) for (const [name, hits, tell] of [['Lasso', F.lassoHits, 'lasso'], ['Blot', F.blotHits, 'blot']]) {
    const [s, m, p] = pen(`warn${name}`, a); let e; while (!e) e = E.penStep(s, DT, { x: 450, y: 300, player: pl(0, 0) }).find((v) => v.type === tell); const f = F.fitPen(s, m, figure(), p), hit = (x, y) => hits(e, pl(x, y)); ok(tell, compare(danger(C.drawFastestPenTell, f), hit, box(300), { step: 5 }));
    f.state = `warn${name}`; f.k = 1; ok(`${tell} warning`, compare(danger(C.drawFastestPenTell, f), hit, box(300), { step: 5 }));
  }
});
/** Between two pages next to each other the way through is under 2.6 px to each side at the end of the fan: too thin to walk, so it is drawn closed. */
const slit = (x, y, l) => { const r = Math.hypot(x - 450, y - 300), a = Math.atan2(y - 300, x - 450), gap = E.PEN.attacks.fan.spread; return r > 150 && r < 184 && l.some((p) => a >= p.angle && a <= p.angle + gap && l.some((q) => Math.abs(q.angle - p.angle - gap) < 1e-6)); };
test('The Fastest Pen: the fan is where the pages still to come will fly', () => {
  const [s, m, p] = pen('warnFan', 0.5), f = figure(), all = [], live = { ...s }; for (let i = 0; i < 900 && live.state !== 'idle'; i++) all.push(...E.penStep(live, DT, { x: 450, y: 300, player: p }).filter((v) => v.type === 'shot')); assert.equal(all.length, E.PEN.attacks.fan.shots);
  for (let n = 0; n < all.length; n++) {
    if (n) while (s.state !== 'fan' || s.shot < n) E.penStep(s, DT, { x: 450, y: 300, player: p }); F.fitPen(s, m, f, p); const left = all.slice(n), hit = (x, y) => left.some((e) => { const c = Math.cos(e.angle), q = Math.sin(e.angle), u = Math.max(0, Math.min(170, (x - 450) * c + (y - 300) * q)); return Math.hypot(x - 450 - c * u, y - 300 - q * u) <= PAGE_REACH; }) || slit(x, y, left);
    ok('pen fan', compare(danger(C.drawFastestPenTell, f), hit, box(200), { step: 4, skip: (x, y) => Math.hypot(x - 450, y - 300) < 52 }));
  }
});

test('dust: the cloud is as wide as the rules hide, all its life; its warning is not red; the vulture marks the coin', () => {
  const cl = []; E.addCloud(cl, 450, 300); const f = {}; let worst = 0;
  while (cl.length) { E.cloudsStep(cl, 0.05); if (!cl.length) break; F.fitDustCloud(cl[0], f); const c = traceCtx(); C.drawDustCloud(c, f, { time: 1, motion: false }); if (cl[0].R < 20) continue; const puffs = c.images.map((i) => [(i.box[0][0] + i.box[1][0]) / 2, (i.box[0][1] + i.box[1][1]) / 2, (i.box[1][0] - i.box[0][0]) / 2 * 36 / 42]); worst = Math.max(worst, Math.abs(Math.max(...puffs.map(([x, , r]) => x + r)) - 450 - cl[0].R)); if (cl[0].ph !== 'fade') assert.ok(!(f.k > f.fadeAt)); }
  gaps.dustEdge = +worst.toFixed(1);
  const m = { x: 450, y: 300, r: 14, state: 'warn', since: 0.3, k: 0.5, facing: 0 }; assert.equal(danger(C.drawDustJacketTell, F.fitDust(m, figure())).length, 0); assert.equal(F.fitDust(m, figure()).range, E.DUST.r);
  const v = { x: 450, y: 300, r: 13, state: 'warn', since: 0.3, k: 0.5, tx: 500, ty: 350 }, c = traceCtx(), rings = []; c.arc = (x, y) => rings.push([x, y]); C.drawVultureTell(c, F.fitVulture(v, figure()), art); assert.ok(rings.some(([x, y]) => x === 500 && y === 350)); assert.equal(danger(C.drawVultureTell, F.fitVulture(v, figure())).length, 0);
});

const env = (noise, o = {}) => ({ noise, roomT: 30, enemies: 5, roomFines: 40, nearest: 300, gunslingerAlive: true, player: { x: 0, y: 0 }, targets: [{ id: 1, x: 90, y: 0 }, { id: 2, x: 0, y: 120 }, { id: 9, x: -200, y: 50, gunslinger: true }], ...o });
test('the duel: the ring lights in exactly the moments when a tap is clean, on every tier, honest or bluff', () => {
  const lit = (o) => { const c = stub.ctx(); let on = false; const p = new Proxy(c, { get: (q, k) => (typeof q[k] === 'function' ? q[k].bind(q) : q[k]), set: (q, k, v) => { if (k === 'strokeStyle' && v === '#22b8a0') on = true; q[k] = v; return true; } }); C.drawDuelRing(p, o, art); return on; }; let seen = 0;
  for (const noise of [0, 0.4, 0.7, 0.95]) for (const chapter of [1, 2, 3]) for (let seed = 1; seed < 6; seed++) {
    const d = D.createDuel(seed, chapter), e = env(noise), o = {}, b = {}; for (let i = 0; i < 9000 && d.state !== 'result' && d.state !== 'over'; i++) {
      D.step(d, 0.004, e); const v = D.view(d), r = F.fitRing(d, v, 0, 0, 46, 130, o), h = F.fitHand(d, v, {}), btn = F.fitButton(d, v, b); if (btn) assert.equal(btn.k >= 0.5, D.tap(structuredClone2(d), 0, e).events.some((q) => q.type === 'result'), 'DRAW shows exactly when a tap counts'); if (!r) continue;
      const clean = D.tap(structuredClone2(d), 0, e).events.some((q) => q.result === 'clean'); assert.equal(lit(r), clean, `${v.state} r ${r.r.toFixed(1)}`); assert.equal(h.state === 'twitch', d.state === 'now'); seen += clean ? 1 : 0; if (r.stutter) assert.ok(!clean);
    }
  }
  assert.ok(seen > 1000);
});
/** A copy of the duel to tap on, its random stream included. */
function structuredClone2(d) { const { rng, ...rest } = d, c = structuredClone(rest); c.rng = Object.assign(Object.create(Object.getPrototypeOf(rng)), rng); return c; }

test('the duel, start to end: bell, button, hand, figure and result all come from the view; a clean draw\'s book arrives on its shot', () => {
  const d = D.createDuel(3, 1), e = env(0.4), bell = {}, fig = figure(), vol = {}, seen = new Set(); let tolls = 0;
  while (d.state !== 'now') { D.step(d, DT, e); const v = D.view(d), b = F.fitBell(d, v, bell); if (b) { tolls = Math.max(tolls, b.tolls); assert.ok(b.drop >= 0 && b.drop <= 1 && b.tt >= 0); } F.fitDuelist(d, v, { x: 1, y: 2, r: 15 }, fig); seen.add(fig.state); assert.ok(F.edges(v) >= 0 && F.edges(v) <= 1); assert.equal(F.fitResult(d, v, {}), null); }
  assert.equal(tolls, 3); assert.deepEqual([...seen], ['idle', 'enter', 'stare', 'twitch']); D.tap(d, 0.02, e); let shots = 0, last = null; assert.equal(D.view(d).state, 'volley');
  while (d.state === 'volley') { const ev = D.step(d, DT, e).filter((q) => q.type === 'shot'); for (const s of ev) { shots++; const k = last.k, D0 = Math.hypot(last.to.x, last.to.y); assert.equal(last.n, s.n); assert.equal(last.last, s.last); assert.equal(last.to.x, s.x); assert.ok((1 - k) * (D0 - 42) < (D0 - 42) * 0.12, `the book is there: ${k}`); } const o = F.fitVolley(D.view(d), { x: 0, y: 0 }, vol); last = o?.shot && { ...o.shot, to: { ...o.shot.to } }; if (o) assert.ok(o.hand.wind >= 0); }
  assert.equal(shots, 3); assert.equal(F.fitResult(d, D.view(d), {}).kind, 'clean'); F.fitDuelist(d, D.view(d), { x: 0, y: 0, r: 15 }, fig); assert.equal(fig.state, 'defeated');
  for (const r of ['early', 'late']) { const q = D.createDuel(3, 1); while (q.state !== (r === 'early' ? 'ring' : 'result')) D.step(q, DT, e); if (r === 'early') D.tap(q, 0, e); assert.equal(F.fitResult(q, D.view(q), {}).kind, r); for (let i = 0; i < 80; i++) D.step(q, DT, e); assert.equal(F.fitDuelist(q, D.view(q), { x: 0, y: 0, r: 15 }, fig).state, 'shot'); }
  console.log('Western, largest gap in px:', JSON.stringify(gaps)); assert.equal(stub.calls.nan, 0);
});
