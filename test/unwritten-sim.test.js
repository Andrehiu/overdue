// The Unwritten played by a simulated player with auto-throw (it never aims), on real rooms with the drawn floor and its noise.
// npm test runs a short sample. The full table (100 rooms per noise tier, about 3 min): UNWRITTEN_SIM=100 node --test test/unwritten-sim.test.js
import { timed } from '../scripts/qa/stats.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/arena.js';
import * as I from '../src/ink.js';
import { Rng } from '../src/util.js';
import { lineOfSight } from '../src/flowfield.js';
import { chooseTarget } from '../src/autoaim.js';
import { makePath } from '../src/quiet-one.js';
import { NOISE } from '../src/noise.js';
import { UNWRITTEN as U, stepAll, struck, split, newTypos, newPen, newBlot, newDraft, newGhostwriter, findSafe, lineDist } from '../src/unwritten-enemies.js';

const DT = 1 / 60;
const FULL = +process.env.UNWRITTEN_SIM || 0;
const ROOMS = FULL || 3;
// the short run keeps the whole suite quick
const TIERS = FULL ? [0, 1, 2, 3] : [0, 3];
const SECONDS = FULL ? 40 : 20;
const KINDS = ['typo', 'pen', 'blot', 'draft', 'ghostwriter'];
const SHAPES = ['scatter', 'aisles', 'pillars', 'maze', 'reading', 'bridge'];
const PHONE = A.gridForAspect(844 / 390, true);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** One room. `react`: s after a warning before answering it (null = ignores every warning and page). */
function play(kind, seed, noise, react, { seconds = SECONDS, blots = 1, clear = false, frac = null } = {}) {
  A.setGrid(...PHONE);
  const a = A.generateArena(seed, 1 + (seed % 7), 2 + (seed % 4), SHAPES[seed % SHAPES.length]), W = A.W, H = A.H, cols = A.COLS, rows = A.ROWS;
  A.setGrid(32, 18);
  const ink = I.newInk(seed, { cols, rows, cell: 30, solid: a.solid });
  const rng = new Rng(700 + seed), p = { x: W / 2, y: H / 2, r: 11 };
  const free = (x, y) => !I.isBlockedAt(ink, x, y);
  let path = makePath(ink.blocked, cols, rows, 30);
  const env = { W, H, player: p, rng: new Rng(seed), free, solid: (x, y) => I.isSolidAt(ink, x, y), path: (...q) => path(...q), dash: null, threw: null, playerVel: { x: 0, y: 0 }, playerSpeed: 210, hpFrac: 1 };
  const spot = (away = 0) => { for (let i = 0; ; i++) { const s = { x: rng.float(40, W - 40), y: rng.float(40, H - 40) }; if (!a.solid[I.cellAt(ink, s.x, s.y)] && free(s.x, s.y) && (i > 40 || dist(s, p) >= away)) return s; } };
  const hpOf = (m) => (m.type === 'ghostwriter' ? 60 : m.type === 'blot' ? (m.size === 'big' ? U.def.blot.hp : U.def.blotling.hp) : U.def[m.type].hp);
  const tough = (list) => { for (const m of list) m.hp = hpOf(m); return list; };
  const make = () => {
    const s = spot(220);
    if (kind === 'typo') { const q = spot(220); return tough([...newTypos(s.x, s.y, env.rng, 3 + (seed % 4)), ...newTypos(q.x, q.y, env.rng, 6 - (seed % 4))]); }
    if (kind === 'pen') return tough([newPen(s.x, s.y, env.rng)]);
    if (kind === 'blot') return tough(Array.from({ length: blots }, () => { const q = spot(220); return newBlot(q.x, q.y); }));
    if (kind === 'draft') return tough([newDraft(s.x, s.y, env.rng)]);
    if (kind === 'ghostwriter') return tough([newGhostwriter(env)]);
    return [];
  };
  let list = make(), goal = spot(), warned = -1, inv = 0, hits = 0, fireT = 0, dashT = 0, dashCd = 0, target = null, share = 0, steps = 0, plan = null, bossDown = false, words = 0, broken = 0;
  const books = [], pages = [];
  const inkEnv = () => ({ keep: list.find((m) => m.type === 'ghostwriter')?.keep, player: p, vel: env.playerVel, dashing: !!env.dash, enemies: list, noise });
  let t = 0;
  for (; t < seconds; t += DT) {
    if (!list.length && kind !== 'none') { if (clear) break; list = make(); }
    inv = Math.max(0, inv - DT); dashCd -= DT; dashT -= DT;
    if (dist(p, goal) < 30 || (steps % 240 === 0)) goal = spot();
    const to = (q) => (dist(p, q) < 4 ? { x: 0, y: 0 } : { x: (q.x - p.x) / dist(p, q), y: (q.y - p.y) / dist(p, q) });
    // nothing in range: go and find something
    if (!target && list.length) goal = list.reduce((b, m) => (dist(m, p) < dist(b, p) ? m : b));
    let dir = path(p.x, p.y, goal.x, goal.y) || to(goal), speed = 140;
    // keep away from whatever is closest
    let near = null;
    for (const m of list) if (!m.under && m.type !== 'ghostwriter' && (!near || dist(m, p) < dist(near, p))) near = m;
    if (near && dist(near, p) < 90) { const away = to({ x: 2 * p.x - near.x, y: 2 * p.y - near.y }), side = { x: -away.y, y: away.x }; dir = free(p.x + away.x * 30, p.y + away.y * 30) ? away : side; speed = 210; }
    if (react != null) {
      const alert = warned >= 0 && t >= warned + react;
      for (const m of list) {
        if (!alert) break;
        const lines = (m.type === 'pen' && m.state === 'aim') || (m.type === 'draft' && (m.state === 'warn' || m.state === 'dash')) || (m.type === 'typo' && m.group.kind === 'BITE' && (m.state === 'warn' || m.state === 'active')) ? m.line || m.group?.line : null;
        let danger = null;
        if (lines) danger = (x, y, r) => lineDist(lines, x, y) <= lines.w + r;
        if (m.type === 'ghostwriter') {
          if (m.cast === 'RAIN' && m.spots.length) danger = (x, y, r) => m.spots.some((s) => Math.hypot(x - s.x, y - s.y) <= s.r + r * 0.5);
          if (m.cast === 'rise' && m.state === 'borrow') danger = (x, y, r) => Math.hypot(x - m.target.x, y - m.target.y) <= m.target.r + r * 0.5;
          if (m.state === 'warnStrike') danger = (x, y, r) => lineDist(m.line, x, y) <= m.line.w + r;
          if (m.cast === 'swing' && m.sweep) danger = (x, y, r) => Math.abs(Math.hypot(x - m.sweep.x, y - m.sweep.y) - m.sweep.len) <= m.sweep.bob + r;
          if (m.cast === 'WALL' && m.row) plan = { spot: null, until: t + 3, at: m.row.gapAt };
          if (m.cast === 'SPIN' && m.spin) { const d = Math.max(90, dist(m, p)); plan = { at: null, until: t + 1.5, q: { x: m.x + Math.cos(m.spin.safe) * d, y: m.y + Math.sin(m.spin.safe) * d } }; }
        }
        if (danger) { const s = findSafe(danger, p, env, 180); if (s) { dir = to(s); speed = 210; } }
      }
      if (plan && t < plan.until) { dir = to(plan.q || { x: plan.at, y: p.y }); speed = 210; }
      else {
        let worst = null, soon = 0.55;
        for (const b of pages) {
          const v = Math.hypot(b.vx, b.vy), ahead = ((p.x - b.x) * b.vx + (p.y - b.y) * b.vy) / (v * v), off = ((p.x - b.x) * -b.vy + (p.y - b.y) * b.vx) / v;
          if (ahead > 0 && ahead < soon && Math.abs(off) < 20 && t >= b.born + react) { soon = ahead; worst = { b, off, v }; }
        }
        if (worst) { const s = Math.sign(worst.off) || 1; dir = { x: (-worst.b.vy / worst.v) * s, y: (worst.b.vx / worst.v) * s }; speed = 210; }
      }
    }
    // walled in by a hole: DASH over it
    if (dashT <= 0) env.dash = null;
    if (!env.dash && dashCd <= 0 && speed === 210 && !free(p.x + dir.x * 14, p.y + dir.y * 14) && !I.isSolidAt(ink, p.x + dir.x * 40, p.y + dir.y * 40)) { dashT = 0.17; dashCd = 0.9; env.dash = { ...dir }; }
    if (env.dash) { dir = env.dash; speed = 690; }
    const x = p.x, y = p.y, wall = env.dash ? (qx, qy) => !I.isSolidAt(ink, qx, qy) : free;
    const fits = (qx, qy) => qx > 11 && qy > 11 && qx < W - 11 && qy < H - 11 && wall(qx - 9, qy) && wall(qx + 9, qy) && wall(qx, qy - 9) && wall(qx, qy + 9);
    if (fits(p.x + dir.x * speed * DT, p.y)) p.x += dir.x * speed * DT; else goal = spot();
    if (fits(p.x, p.y + dir.y * speed * DT)) p.y += dir.y * speed * DT;
    // wedged on a corner: DASH out
    if (dist(p, { x, y }) < speed * DT * 0.2 && speed && dashCd <= 0) { const q = rng.float(0, 7); dashT = 0.17; dashCd = 0.9; env.dash = { x: Math.cos(q), y: Math.sin(q) }; }
    env.playerVel = { x: (p.x - x) / DT, y: (p.y - y) / DT };

    env.threw = null;
    if ((fireT -= DT) <= 0) {
      target = chooseTarget(p, list, 460, (m) => lineOfSight(ink.solid, cols, rows, 30, p.x, p.y, m.x, m.y), target);
      if (target) { fireT = 0.25; const q = Math.atan2(target.y - p.y, target.x - p.x); env.threw = q; books.push({ x: p.x, y: p.y, vx: Math.cos(q) * 520, vy: Math.sin(q) * 520, life: 1 }); }
    }
    for (const e of I.step(ink, DT, inkEnv())) if (e.type === 'paths') path = makePath(ink.blocked, cols, rows, 30);
    env.hpFrac = kind === 'ghostwriter' && list[0] ? Math.max(0, list.find((m) => m.type === 'ghostwriter')?.hp / 60 || 0) : 1;
    if (frac != null) { env.hpFrac = frac; for (const m of list) if (m.type === 'ghostwriter') m.hp = 60; }
    const events = stepAll(list, DT, env);
    for (let i = books.length - 1; i >= 0; i--) {
      const b = books[i];
      b.x += b.vx * DT; b.y += b.vy * DT; b.life -= DT;
      const m = list.find((q) => !q.dead && !q.under && dist(q, b) < q.r + 6);
      if (m) {
        if (m.type === 'typo' || m.type === 'letter') events.push(...struck(m, env));
        if (m.type !== 'letter') m.hp -= m.type === 'ghostwriter' ? m.dmgMult : 1;
        if (m.hp <= 0) { m.dead = true; if (m.type === 'blot') list.push(...tough(split(m, env))); if (m.type === 'ghostwriter') bossDown = true; }
      }
      if (m || b.life <= 0 || I.isSolidAt(ink, b.x, b.y)) books.splice(i, 1);
    }
    for (const e of events) {
      if (e.type === 'warn') { warned = t; plan = null; }
      if (e.type === 'word') words++;
      if (e.type === 'broken') broken++;
      if (e.type === 'hit' && inv <= 0) { hits++; inv = 0.8; }
      if (e.type === 'pages') for (const b of e.list) pages.push({ ...b, born: t });
      if (e.type === 'spawn') list.push(...tough(e.list));
      if (e.type === 'erase') for (const q of I.erase(ink, e.shape, inkEnv())) if (q.type === 'paths') path = makePath(ink.blocked, cols, rows, 30);
    }
    for (let i = pages.length - 1; i >= 0; i--) {
      const b = pages[i];
      b.x += b.vx * DT; b.y += b.vy * DT;
      const gone = b.x < 0 || b.y < 0 || b.x > W || b.y > H || I.isSolidAt(ink, b.x, b.y);
      if (!gone && dist(b, p) < p.r + 5 && inv <= 0 && !env.dash) { hits++; inv = 0.8; pages.splice(i, 1); }
      else if (gone) pages.splice(i, 1);
    }
    list = list.filter((m) => !m.dead);
    if (bossDown) { if (clear) break; bossDown = false; list = make(); }
    share += I.goneShare(ink); steps++;
  }
  return { words, broken, hits, secs: t, share: share / Math.max(1, steps), cleared: clear && !list.length };
}

const mean = (l) => l.reduce((s, v) => s + v, 0) / l.length;
const median = (l) => l.slice().sort((a, b) => a - b)[l.length >> 1];
const row = (t, ...cells) => t.diagnostic(cells.join(' | '));

test('share of floor erased while playing, by noise tier', (t) => {
  row(t, 'tier', 'mean share erased', 'cap');
  let last = 0;
  for (const tier of TIERS) {
    const share = mean(Array.from({ length: ROOMS }, (_, i) => play('none', i + 1, NOISE.tiers[tier].at, 0.25).share));
    row(t, `loud ${NOISE.tiers[tier].at}`, `${(share * 100).toFixed(1)}%`, `${I.INK.share[tier] * 100}%`);
    assert.ok(share > last && share <= I.INK.share[tier]);
    last = share;
  }
});

test('hits per minute, per monster: answering warnings after 0.25 s beats ignoring them', (t) => {
  row(t, 'monster', 'tier', 'answers /min', 'ignores /min');
  for (const kind of KINDS) {
    const totals = [0, 0];
    for (const tier of FULL ? TIERS : [3]) {   // the short run: Riot only (the slowest test here)
      const rooms = kind === 'pen' || kind === 'draft' ? Math.max(ROOMS, 8) : ROOMS;   // the two that are asserted on
      const run = (react) => { let h = 0, s = 0; for (let i = 1; i <= rooms; i++) { const r = play(kind, i, NOISE.tiers[tier].at, react); h += r.hits; s += r.secs; } return (h / s) * 60; };
      const a = run(0.25), b = run(null);
      totals[0] += a; totals[1] += b;
      row(t, kind, `loud ${NOISE.tiers[tier].at}`, a.toFixed(1), b.toFixed(1));
    }
    if (kind !== 'typo' && kind !== 'blot') assert.ok(totals[1] > 0, `${kind} can hurt`);   // a moving, throwing player rarely lets those two touch: unwritten-enemies.test.js
    // Blots only hurt by touch; Typos and the Ghostwriter aim where you were, so a player on the move dodges much of it either way
    if (kind === 'pen' || kind === 'draft') assert.ok(totals[0] < totals[1], `${kind}: ${totals}`);
  }
});

test('words: the Ghostwriter\'s happen about half the time, the Typos\' often enough, against a plain build', (t) => {
  row(t, 'who', 'happen', 'broken', 'share happening', 'hits/min answering');
  const n = FULL ? 100 : 12;
  for (const [who, kind, frac] of [['ghost phase 1', 'ghostwriter', 1], ['ghost phase 2', 'ghostwriter', 0.5], ['ghost phase 3', 'ghostwriter', 0.2], ['typos', 'typo', null]]) {
    let w = 0, b = 0, h = 0, s = 0;
    for (let i = 1; i <= n; i++) { const r = play(kind, i, 0.1, 0.25, { frac, seconds: 30 }); w += r.words; b += r.broken; h += r.hits; s += r.secs; }
    const share = w / (w + b);
    row(t, who, w, b, `${(share * 100).toFixed(0)}%`, ((h / s) * 60).toFixed(1));
    assert.ok(share > (kind === 'typo' ? 0.2 : 0.3) && share < 0.75, `${who}: ${share}`);
  }
});

test('a room of Blots and a Ghostwriter can always be finished', (t) => {
  row(t, 'room', 'tier', 'cleared', 'median s', 'worst s');
  for (const [kind, opts] of [['blot', { blots: 4 }], ['ghostwriter', {}], ['typo', {}]]) for (const tier of TIERS) {
    const runs = Array.from({ length: ROOMS }, (_, i) => play(kind, i + 1, NOISE.tiers[tier].at, 0.25, { ...opts, clear: true, seconds: 240 }));
    const secs = runs.map((r) => r.secs);
    row(t, kind, `loud ${NOISE.tiers[tier].at}`, `${runs.filter((r) => r.cleared || r.secs < 240).length}/${ROOMS}`, median(secs).toFixed(0), Math.max(...secs).toFixed(0));
    assert.ok(runs.every((r) => r.secs < 240), `${kind} tier ${tier}: ${secs}`);
  }
});

test('a step with 60 monsters and the floor at Riot costs under 0.3 ms', (t) => {
  A.setGrid(...PHONE);
  const a = A.generateArena(3, 4, 4, 'aisles'), W = A.W, H = A.H, ink = I.newInk(3, { cols: A.COLS, rows: A.ROWS, cell: 30, solid: a.solid });
  A.setGrid(32, 18);
  const rng = new Rng(4), p = { x: W / 2, y: H / 2, r: 11 };
  const env = { W, H, player: p, rng, free: (x, y) => !I.isBlockedAt(ink, x, y), solid: (x, y) => I.isSolidAt(ink, x, y), hole: (x, y) => I.isHoleAt(ink, x, y), dash: null, threw: null };
  const at = () => [rng.float(30, W - 30), rng.float(30, H - 30)];
  const list = [];
  for (let i = 0; i < 6; i++) list.push(...newTypos(...at(), rng, 4));
  for (let i = 0; i < 12; i++) list.push(newPen(...at(), rng), newBlot(...at()), newDraft(...at(), rng));
  list.length = 60;
  const run = (n) => {
    for (let i = 0; i < n; i++) {
      p.x = W / 2 + Math.cos(i / 90) * 200; p.y = H / 2 + Math.sin(i / 70) * 120;
      env.threw = i % 15 ? null : 0;
      I.step(ink, DT, { player: p, enemies: list, noise: 1 });
      for (const e of stepAll(list, DT, env)) if (e.type === 'erase') I.erase(ink, e.shape, { player: p, enemies: list });
    }
  };
  run(600);
  const { ms, runs } = timed(() => { const t0 = performance.now(); run(3000); return (performance.now() - t0) / 3000; }, 0.3);
  t.diagnostic(`${ms.toFixed(3)} ms per step (${list.length} monsters, runs: ${runs})`);
  assert.ok(ms < 0.3, `${ms} ms (runs: ${runs})`);
});
