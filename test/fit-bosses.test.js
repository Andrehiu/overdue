// Books 1 and 2, the bosses and the tide: the drawn attack shapes against the rules, in px, and every state on both sides (src/fit/bosses.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { traceCtx, compare, stub } from './fit-trace.mjs';
import * as N from '../src/night-editor.js';
import * as I from '../src/inkmaw.js';
import * as T from '../src/noise-tide.js';
import { makeRoom, SHAPES } from './boss-sim.mjs';
import { figure, PLAYER_R as P, PAGE_REACH } from '../src/fit/common.js';
import * as F from '../src/fit/bosses.js';
const NA = await import('../src/art/night-editor.js'), SA = await import('../src/art/sunken.js');

const src = (f) => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8'), DT = 1 / 240, art = { time: 1, motion: true }, W = 1260, H = 570;
const env = (x, y, o) => ({ W, H, player: { x, y, r: P }, playerSpeed: 210, playerVel: { x: 0, y: 0 }, noise: 0.9, level: 2, hpFrac: 1, ...o });
const RED = /rgba\(255,77,94,0\.(?:09|1[67])\)/, red = (draw) => { const c = traceCtx(); draw(c); return c.shapes.filter((s) => RED.test(s.fill)); };
const gaps = {}; const ok = (name, r) => { gaps[name] = Math.max(gaps[name] || 0, +r.gap.toFixed(1)); assert.ok(r.hits > 15 && r.drawn > 15, `${name}: ${r.hits} hits, ${r.drawn} drawn`); assert.ok(r.gap <= 4, `${name}: ${r.gap.toFixed(1)} px at ${r.at}`); };
const clone = (e) => { const { rng, ...rest } = e, c = structuredClone(rest); c.rng = Object.assign(Object.create(Object.getPrototypeOf(rng)), rng); return c; };

test('every rule state has an art state, and every art state is used or listed', () => {
  const e = src('night-editor'), i = src('inkmaw'), ed = new Set(['asleep', ...[...e.matchAll(/enter\(e, '(\w+)'/g)].map((q) => q[1])]), ink = new Set(['under', ...[...i.matchAll(/enter\(e, '(\w+)'/g)].map((q) => q[1])]);
  for (const k of new Set(N.EDITOR.attacks.flat())) for (const w of ['warn', 'attack']) ed.add(`${w}${k[0].toUpperCase()}${k.slice(1)}`); for (const q of i.match(/const NAMES = .*/)[0].matchAll(/'(\w+)'/g)) ink.add(q[1]);
  assert.deepEqual([...ed].sort(), Object.keys(F.MAP.editor).sort()); assert.deepEqual([...Object.values(F.MAP.editor), ...F.ART_ONLY.editor].sort(), [...NA.POSES].sort());
  assert.deepEqual([...ink].sort(), Object.keys(F.MAP.inkmaw).sort()); assert.deepEqual([...Object.values(F.MAP.inkmaw), ...F.ART_ONLY.inkmaw].sort(), [...SA.INKMAW_STATES].sort());
  assert.deepEqual([...new Set([...src('noise-tide').matchAll(/(?:set\(s, |phase: )'(\w+)'/g)].map((q) => q[1]))].sort(), Object.keys(F.TIDE_DIR).sort());
});

/** The boss at the last moment of his first `state`, with the player at (x, y). */
const editor = (state, x, y, seed = 1) => { const v = env(x, y, { hpFrac: 0.5 }); for (let s = seed; s < seed + 40; s++) { const e = N.newEditor(s, v); for (let t = 0; t < 40; t += DT) { N.stepEditor(e, DT, v); if (e.state === state && e.dur - e.t < DT * 1.5) return [e, v]; } } throw new Error(state); };
test('The Night Editor: pen and stamp are drawn where they hit, up to the moment they hit and not after', () => {
  for (const [x, y] of [[700, 420], [430, 300]]) for (const [state, kind] of [['warnPen', 'pen'], ['warnStamp', 'stamp']]) {
    const [e, v] = editor(state, x, y), o = F.fitEditorTell(e, v.player, {}), shapes = red((c) => { c.translate(e.x, e.y); NA.drawEditorTell(c, o.kind, o, art); }), hit = (a, b) => { const c = clone(e); for (let i = 0; i < 3; i++) if (N.stepEditor(c, DT, env(a, b, { hpFrac: 0.5 })).some((q) => q.type === 'hit')) return true; return false; };
    const at = kind === 'pen' ? [e.x - 480, e.y - 480, e.x + 480, e.y + 480] : [x - 90, y - 90, x + 90, y + 90]; ok(kind, compare(shapes, hit, at, { step: kind === 'pen' ? 14 : 4 })); while (e.state === state) N.stepEditor(e, DT, v); assert.equal(F.fitEditorTell(e, v.player, {}), null); assert.equal(F.fitEditorHit(e, {}).kind, kind);
  }
});
test('The Night Editor: the storm\'s fans are where its pages fly, open at the gaps', () => {
  let opened = 0;
  for (const [x, y] of [[700, 420], [430, 300], [640, 260]]) {
    const [e, v] = editor('warnStorm', x, y), o = F.fitEditorTell(e, v.player, {}), shapes = red((c) => { c.translate(e.x, e.y); NA.drawEditorTell(c, o.kind, o, art); }); let pages; const c = clone(e); while (!pages) pages = N.stepEditor(c, DT, v).find((q) => q.type === 'pages')?.list; assert.ok(o.nFans >= 1 && o.nFans <= 3); if (o.nFans > 1) opened++;
    const near = (a, b) => pages.some((p) => { const s = Math.hypot(p.vx, p.vy), u = Math.max(0, Math.min(p.life * s, ((a - p.x) * p.vx + (b - p.y) * p.vy) / s)); return Math.hypot(a - p.x - p.vx / s * u, b - p.y - p.vy / s * u) <= PAGE_REACH; });
    // near the end two neighbouring pages leave a slit of at most 2.8 px a side between them: too thin to walk, drawn closed
    const slit = (a, b) => { const r = Math.hypot(a - e.x, b - e.y), q = Math.atan2(b - e.y, a - e.x); return r > 240 && r < 314 && pages.some((p, i) => { const n = pages[i + 1]; if (!n) return false; const l = Math.atan2(p.vy, p.vx), h = Math.atan2(n.vy, n.vx), w = Math.atan2(Math.sin(h - l), Math.cos(h - l)), m = Math.atan2(Math.sin(q - l), Math.cos(q - l)); return w < 0.12 && m >= 0 && m <= w; }); };
    ok('storm', compare(shapes, (a, b) => near(a, b) || slit(a, b), [e.x - 330, e.y - 330, e.x + 330, e.y + 330], { step: 7, skip: (a, b) => Math.hypot(a - e.x, b - e.y) < 52 }));
  }
  assert.ok(opened > 0);
});

const ink = (state, x, y, k = 1, o = {}) => { const v = env(x, y, o); for (let s = 1; s < 60; s++) { const e = I.newInkmaw(s, v); for (let t = 0; t < 30; t += DT) { I.stepInkmaw(e, DT, v); if (e.state === state && e.t >= e.dur * k - DT * 1.5) return [e, v]; } } throw new Error(state); };
test('Old Inkmaw: every warning is drawn where the blow lands, and stays while it can', () => {
  const plays = (e, a, b, state) => { const c = clone(e), v = env(a, b); for (let i = 0; i < 700; i++) { if (I.stepInkmaw(c, DT, v).some((q) => q.type === 'hit')) return true; if (c.state !== e.state && c.state !== state) return false; if (state === 'rise' && !c.under) return false; } return false; };
  for (const [x, y] of [[630, 300], [300, 400]]) for (const [name, warn, strike, k] of [['rise', 'rise', 'rise', 0.5], ['lunge', 'warnLunge', 'lunge', 1], ['sweep', 'warnSweep', 'sweep', 1], ['spit', 'warnSpit', 'spit', 1]]) {
    const [e, v] = ink(warn, x, y, k), f = F.fitInkmaw(e, figure(), v.player), t = e.tell, mid = t.targets ? t.targets[0] : t, R = { rise: 100, lunge: 450, sweep: 220, spit: 170 }[name], step = { rise: 5, lunge: 17, sweep: 9, spit: 8 }[name], box = [mid.x - R, mid.y - R, mid.x + R, mid.y + R];
    ok(name, compare(red((c) => SA.drawInkmawTell(c, f, art)), (a, b) => plays(e, a, b, strike), box, { step })); if (name === 'rise') continue;
    while (e.state !== strike) I.stepInkmaw(e, DT, v); I.stepInkmaw(e, DT, v); F.fitInkmaw(e, f, v.player); ok(`${name} strike`, compare(red((c) => SA.drawInkmawTell(c, f, art)), (a, b) => plays(e, a, b, strike), box, { step }));
  }
});
test('Old Inkmaw: the tip of his snout is where the lunge bites; ink lands when the rules say; pools are as wide as they slow', () => {
  const [e, v] = ink('lunge', 700, 420, 0.6), f = F.fitInkmaw(e, figure(), v.player), a = e.facing;
  const c2 = traceCtx(), was = c2.translate; let snout = null; c2.translate = (x, y) => { was(x, y); if (y === 18) { const m = c2.getTransform(); snout = [m.a * 130 + m.e, m.b * 130 + m.f]; } }; SA.drawInkmaw(c2, f, art); gaps.snout = +Math.abs((snout[0] - e.x) * Math.cos(a) + (snout[1] - e.y) * Math.sin(a) - P).toFixed(1); assert.ok(gaps.snout <= 12, `${gaps.snout}`);
  const [s, w] = ink('spit', 700, 420, 1), g = F.fitGlobs(s, []); assert.equal(g.length, s.targets.length); assert.ok(g[0].k > 0.99 && g[0].x === s.targets[0].x); assert.ok(F.fitInkmaw(s, figure(), w.player).landing > 0.99); while (s.state === 'spit') I.stepInkmaw(s, DT, w); assert.equal(F.fitGlobs(s, g).length, 0);
  const p = s.pools[0], b = traceCtx(); SA.drawInkPool(b, { ...p, t: 9 }, { time: 0, motion: false }); const [[x0, y0], [x1, y1]] = b.images[0].box; gaps.pool = Math.max(Math.abs((x1 - x0) / 2 * 40 * 1.12 / 56 - p.r), Math.abs((y1 - y0) / 2 * 40 * 0.86 / 46 - p.r)).toFixed(1) * 1; assert.ok(gaps.pool <= 4, `${gaps.pool}`);
});

test('the tide: the drawn water is where the rules slow you, on every room shape and level', () => {
  for (const shape of SHAPES) {
    const room = makeRoom('phone', shape, 3), s = T.newNoiseTide(room, { chapter: 5, seed: 3 }), tide = SA.makeTide(F.tideRoom(s)); for (let level = 1; level <= 3; level++) {
      s.level = level; const shape2 = SA.waterEdge(tide, level); let bad = 0, n = 0, far = 0;
      const drawn = (x, y) => { let on = false; for (const l of shape2) for (let i = 0; i < l.length; i++) { const [x0, y0] = l[i], [x1, y1] = l[(i + 1) % l.length]; if ((y0 > y) !== (y1 > y) && x < x0 + (y - y0) / (y1 - y0) * (x1 - x0)) on = !on; } return on; }, W0 = room.cols * room.cell, H0 = room.rows * room.cell;
      const edge = (x, y) => { let d = 1e9; for (const l of shape2) for (const [a, b] of l) d = Math.min(d, Math.hypot(a - x, b - y)); return d; };
      for (let y = 15; y < H0; y += 23) for (let x = 15; x < W0; x += 23) { const i = Math.floor(y / room.cell) * room.cols + Math.floor(x / room.cell); if (room.block[i]) continue; n++; if (drawn(x, y) !== T.wetAt(s, x, y)) { bad++; far = Math.max(far, edge(x, y)); } }
      assert.ok(far <= 15, `${shape} ${level}: ${far.toFixed(1)} px, ${bad} of ${n}`); for (let i = 0; i < room.block.length; i++) if (!room.block[i]) { const x = (i % room.cols + 0.5) * room.cell, y = (Math.floor(i / room.cols) + 0.5) * room.cell; assert.equal(drawn(x, y), T.wetAt(s, x, y), `${shape} ${level}: the middle of the cell at ${x},${y}`); } gaps.tide = Math.max(gaps.tide || 0, +far.toFixed(1)); gaps.tideWrongShare = Math.max(gaps.tideWrongShare || 0, +(bad / n).toFixed(3));
    }
    for (const [phase, dir] of Object.entries(F.TIDE_DIR)) { const q = T.newNoiseTide(room, { chapter: 5, seed: 3 }); for (let i = 0; i < 9000 && q.phase !== phase; i++) T.stepTide(q, 1 / 60, { noise: 1 }); assert.equal(q.phase, phase); assert.equal(q.dir, dir); }
  }
  console.log('Bosses and tide, largest gap in px:', JSON.stringify(gaps)); assert.equal(stub.calls.nan, 0);
});
