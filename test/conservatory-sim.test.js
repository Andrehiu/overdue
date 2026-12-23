// A simulated player with auto-throw (it never aims at vines) in Conservatory rooms: are vines ever in the way of finishing?
// `npm test` runs a few rooms per noise tier. The full table: SIM=1 node --test test/conservatory-sim.test.js
import { timed } from '../scripts/qa/stats.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as V from '../src/vines.js';
import * as E from '../src/conservatory-enemies.js';
import * as A from '../src/arena.js';
import { computeFlowField, lineOfSight } from '../src/flowfield.js';
import { Rng, clamp, angleDiff } from '../src/util.js';

const FULL = !!process.env.SIM;
const ROOMS = FULL ? 100 : 5, LIMIT = 120, DT = 1 / 30, CELL = 30;
const NOISE = { quiet: 0.1, murmur: 0.4, rowdy: 0.7, riot: 0.95 };
const SHAPES = ['scatter', 'aisles', 'pillars', 'maze', 'reading', 'bridge'];
// Tough enough that monsters live long enough to attack (a book does 1 damage, 4 throws a second).
const HP = { walker: 10, snapdragon: 18, puff: 1, hog: 30, mantis: 16 };
const BOSS_HP = 90, REACT = 0.3;   // s before the simulated player moves out of a warning

/** One room. Chapter 1: vines + walkers; 2: + puffs; 3: + hogs, hedge walls; 4: + mantiscripts, noise steers; 5: the Perennial. */
function room(n, noise) {
  const chapter = (n % 5) + 1, rng = new Rng(1000 + n);
  const [cols, rows] = A.gridForAspect(n % 2 ? 844 / 390 : 1133 / 744, true);
  A.setGrid(cols, rows);
  const arena = A.generateArena(n + 1, 4, 4, chapter === 5 ? 'pillars' : SHAPES[n % SHAPES.length]);
  const walk = arena.walk || arena.solid, W = cols * CELL, H = rows * CELL;
  const v = V.newVines(n + 1, { cols, rows, cell: CELL, solid: arena.solid, walk }, { walls: chapter === 3, steer: chapter === 4 });
  const free = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !walk[Math.floor(y / CELL) * cols + Math.floor(x / CELL)];
  const player = { x: W / 2, y: H / 2, r: 11 }, start = { x: W / 2, y: H / 2 };
  const doors = [{ x: 0, y: H / 2 }, { x: W, y: H / 2 }];
  const open = { free: (x, y) => x >= 0 && y >= 0 && x < W && y < H && !v.blocked[Math.floor(y / CELL) * cols + Math.floor(x / CELL)], W, H };
  const env = { W, H, free, player, start, doors, friends: [] };

  const fields = new Map();   // flow fields on the vine-blocked grid, dropped whenever the blocking cells change
  const field = (x, y) => {
    const cx = clamp(Math.floor(x / CELL), 0, cols - 1), cy = clamp(Math.floor(y / CELL), 0, rows - 1), key = cy * cols + cx;
    let f = fields.get(key);
    if (!f) { if (fields.size > 40) fields.clear(); fields.set(key, (f = computeFlowField(v.blocked, cols, rows, cx, cy, true))); }
    return f;
  };
  const cellAt = (x, y) => Math.floor(y / CELL) * cols + Math.floor(x / CELL);
  env.path = (x0, y0, x1, y1) => { const f = field(x1, y1), i = cellAt(x0, y0); return f.dirX[i] || f.dirY[i] ? { x: f.dirX[i], y: f.dirY[i] } : null; };

  const spot = (far = 220) => {
    for (let i = 0; i < 400; i++) {
      const p = { x: rng.float(20, W - 20), y: rng.float(20, H - 20) };
      if (E.fits(env, p.x, p.y, 15) && Math.hypot(p.x - start.x, p.y - start.y) > far) return p;
    }
    return { x: 45, y: 45 };
  };
  const foes = [];
  const add = (kind, m) => foes.push({ id: foes.length, kind, m, hp: HP[kind] });
  const walker = () => { const p = spot(); add('walker', { x: p.x, y: p.y, r: 11, damageMult: 1 }); };
  let boss = null;
  if (chapter === 5) {
    boss = E.newPerennial(n + 1, W / 2, H / 4, BOSS_HP, env);
    for (let i = 0; i < 2; i++) walker();
  } else {
    for (let i = 0; i < 6; i++) walker();
    if (chapter >= 2) {
      const at = E.placeSnapdragon(n + 1, { ...env, guards: [spot()] });
      if (at) add('snapdragon', E.newSnapdragon(at.x, at.y));
      for (let i = 0; i < 2; i++) { const p = spot(); add('puff', E.newPuff(p.x, p.y, i)); }
    }
    if (chapter === 3) for (let i = 0; i < 2; i++) { const p = spot(); add('hog', E.newHog(p.x, p.y)); }
    if (chapter === 4) for (let i = 0; i < 2; i++) { const p = E.placeMantis(n * 7 + i, env); if (p) add('mantis', E.newMantis(p.x, p.y, i)); }
  }

  const books = [], clouds = [], sneeze = E.newSneeze();
  const stats = { t: 0, unreachable: 0, blocked: 0, peak: 0, samples: 0, hits: {}, present: {}, cleared: false, at: {} };
  let inv = 0, throwT = 0, dashCd = 0, dashT = 0, dash = null, goalT = 0, move = { x: 0, y: 0 }, dealt = 0;
  const hit = (by) => { if (inv > 0 || dashT > 0) return; inv = 0.8; stats.hits[by] = (stats.hits[by] || 0) + 1; };
  const targets = () => [
    ...foes.filter((f) => f.hp > 0).map((f) => ({ x: f.m.x, y: f.m.y, r: f.m.r, f })),
    ...(boss && !boss.dead ? E.perennialTargets(boss) : []),
  ];

  /** Would the player be caught at q by a warning it has had time to see? */
  const danger = (q) => foes.some(({ kind, m, hp }) => hp > 0 && (
    (kind === 'snapdragon' && m.state === 'warn' && m.t > REACT && E.inLine(m.x, m.y, m.angle, m.reach, m.width, q, 1))
    || (kind === 'mantis' && m.state === 'unfold' && m.t > REACT && E.inLine(m.x, m.y, m.angle, m.reach, m.width, q, 1))
    || (kind === 'hog' && ((m.state === 'curl' && m.t > REACT) || m.state === 'roll') && E.inLine(m.x, m.y, m.angle, 260, m.r * 2, q, 1))))
    || (!!boss?.hazard && (boss.state === 'attack' || (boss.state === 'warn' && boss.t > REACT)) && (
      (boss.attack === 'lash' && E.inLine(boss.hazard.x, boss.hazard.y, boss.hazard.angle, boss.hazard.len, boss.hazard.width, q, 1))
      || (boss.attack === 'seeds' && boss.hazard.spots.some((c) => Math.hypot(c.x - q.x, c.y - q.y) <= c.r + 4))
      || (boss.attack === 'thorns' && Math.abs(angleDiff(boss.hazard.gapAngle, Math.atan2(q.y - boss.hazard.y, q.x - boss.hazard.x))) > boss.hazard.gapHalf * 0.7
        && Math.hypot(q.x - boss.hazard.x, q.y - boss.hazard.y) - boss.hazard.r > -20 && Math.hypot(q.x - boss.hazard.x, q.y - boss.hazard.y) - boss.hazard.r < 90)));

  for (; stats.t < LIMIT; stats.t += DT) {
    const all = targets();
    if (!all.length && (!boss || boss.dead)) { stats.cleared = true; break; }
    inv -= DT; dashCd -= DT; dashT -= DT;

    const bodies = foes.filter((f) => f.hp > 0).map((f) => f.m);
    if (boss && !boss.dead) bodies.push(boss, ...boss.roots.filter((r) => !r.cut));
    for (const e of V.step(v, DT, { player, enemies: bodies, doors, noise, noises: [{ x: player.x, y: player.y, loud: noise }], thick: boss?.thick || 0 })) {
      if (e.type === 'paths') fields.clear();
    }

    // the player: keep away from what is close, otherwise walk the flow field towards the nearest target
    if ((goalT -= DT) <= 0) {
      goalT = 0.15;
      const near = all.map((t) => ({ t, d: Math.hypot(t.x - player.x, t.y - player.y) })).sort((a, b) => a.d - b.d)[0];
      move = { x: 0, y: 0 };
      const stale = stats.t - dealt > 3;   // nothing hit for a while: a shelf corner is in the way, so go round to it
      if (near && near.d < 130 && !(stale && near.d > 60)) {
        let best = -1e9;
        for (let k = 0; k < 16; k++) {
          const x = Math.cos((k / 16) * Math.PI * 2), y = Math.sin((k / 16) * Math.PI * 2), px = player.x + x * 70, py = player.y + y * 70;
          if (!open.free(px, py) || !open.free(player.x + x * 30, player.y + y * 30)) continue;
          const score = Math.min(...all.map((t) => Math.hypot(t.x - px, t.y - py))) - Math.hypot(px - W / 2, py - H / 2) * 0.15;
          if (score > best) { best = score; move = { x, y }; }
        }
        if (near.d < 45 && dashCd <= 0) { dash = { ...move }; dashT = 0.17; dashCd = 0.9; V.forget(v, 'dash'); }
      } else if (near && (stale || near.d > 260 || !lineOfSight(arena.solid, cols, rows, CELL, player.x, player.y, near.t.x, near.t.y))) {
        move = env.path(player.x, player.y, near.t.x, near.t.y) || move;
        if (stale && (stats.t % 6) > 4) { const a = stats.t * 2; move = { x: Math.cos(a), y: Math.sin(a) }; }   // still nothing: shuffle about
      }
    }
    if (dashT <= 0 && danger(player)) {
      for (let k = 0; k < 16; k++) {
        const x = Math.cos((k / 16) * Math.PI * 2), y = Math.sin((k / 16) * Math.PI * 2), q = { x: player.x + x * 55, y: player.y + y * 55, r: player.r };
        if (open.free(q.x, q.y) && !danger(q)) { move = { x, y }; goalT = 0.1; break; }
      }
    }
    const going = dashT > 0 ? dash : move, speed = dashT > 0 ? 690 : 210, was = { x: player.x, y: player.y };
    const nx = player.x + going.x * speed * DT, ny = player.y + going.y * speed * DT;
    if (dashT > 0) V.cut(v, 'dash', was.x, was.y, nx, ny, 11);
    if (open.free(nx, player.y)) player.x = clamp(nx, 9, W - 9);
    if (open.free(player.x, ny)) player.y = clamp(ny, 9, H - 9);

    // auto-throw at the nearest thing in sight (else nearest); it knows nothing about vines
    if ((throwT -= DT) <= 0 && all.length) {
      throwT = 0.25;
      const by = all.map((t) => ({ t, d: Math.hypot(t.x - player.x, t.y - player.y), seen: lineOfSight(arena.solid, cols, rows, CELL, player.x, player.y, t.x, t.y) }))
        .sort((a, b) => b.seen - a.seen || a.d - b.d)[0].t;
      const a = Math.atan2(by.y - player.y, by.x - player.x) + E.scatterAngle(sneeze, rng);
      books.push({ x: player.x, y: player.y, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, life: 1.3 });
    }
    for (let i = books.length - 1; i >= 0; i--) {
      const b = books[i], x = b.x + b.vx * DT, y = b.y + b.vy * DT;
      V.cut(v, b, b.x, b.y, x, y, 6);
      b.x = x; b.y = y; b.life -= DT;
      let gone = b.life <= 0 || A.isSolidPx(arena.solid, b.x, b.y);
      for (const t of targets()) {
        if (gone || Math.hypot(t.x - b.x, t.y - b.y) > t.r + 6) continue;
        gone = true; dealt = stats.t;
        if (t.kind === 'boss') E.hurtPerennial(boss, 1);
        else if (t.kind === 'root') E.hurtRoot(boss, t.i, 1);
        else {
          t.f.hp -= t.f.m.damageMult;
          if (t.f.hp <= 0 && t.f.kind === 'puff') for (const e of E.popPuff(t.f.m)) if (e.type === 'pop') E.addCloud(clouds, e);
        }
      }
      if (gone) books.splice(i, 1);
    }

    env.friends = foes.filter((f) => f.hp > 0 && f.kind !== 'hog').map((f) => ({ id: f.id, x: f.m.x, y: f.m.y, r: f.m.r }));
    for (const f of foes) {
      if (f.hp <= 0) continue;
      const m = f.m;
      let ev = [];
      if (f.kind === 'walker') {
        const d = env.path(m.x, m.y, player.x, player.y);
        if (d) { if (open.free(m.x + d.x * 80 * DT, m.y)) m.x += d.x * 80 * DT; if (open.free(m.x, m.y + d.y * 80 * DT)) m.y += d.y * 80 * DT; }
        if (Math.hypot(m.x - player.x, m.y - player.y) < m.r + player.r) hit('walker');
      } else ev = { snapdragon: E.stepSnapdragon, puff: E.stepPuff, hog: E.stepHog, mantis: E.stepMantis }[f.kind](m, DT, env);
      for (const e of ev) {
        if (e.type === 'hit') hit(e.by);
        else if (e.type === 'pop') { E.addCloud(clouds, e); f.hp = 0; }
        else if (e.type === 'crush') for (const c of V.crush(v, e.x, e.y, e.r)) { if (c.type === 'paths') fields.clear(); }
        else if (e.type === 'knock') { const o = foes[e.id].m, x = o.x + e.dx * 30, y = o.y + e.dy * 30; if (foes[e.id].kind !== 'snapdragon' && open.free(x, y)) { o.x = x; o.y = y; } }
      }
    }
    if (boss && !boss.dead) for (const e of E.stepPerennial(boss, DT, env)) if (e.type === 'hit') hit('perennial');
    for (const e of E.stepClouds(clouds, sneeze, DT, env)) if (e.type === 'sneeze') stats.hits.sneeze = (stats.hits.sneeze || 0) + 1;

    // measures
    for (const f of foes) if (f.hp > 0) stats.present[f.kind] = (stats.present[f.kind] || 0) + DT;
    if (boss && !boss.dead) stats.present.perennial = (stats.present.perennial || 0) + DT;
    for (const s of [20, 45]) if (stats.at[s] === undefined && stats.t >= s) stats.at[s] = V.blockedShare(v);
    stats.blocked += V.blockedShare(v); stats.peak = Math.max(stats.peak, V.blockedShare(v)); stats.samples++;
    const left = targets();
    if (left.length) { const f = field(player.x, player.y); if (!left.some((t) => Number.isFinite(f.dist[cellAt(t.x, t.y)]))) stats.unreachable += DT; }
  }
  return stats;
}

test(`simulated player, ${ROOMS} rooms per noise tier: rooms get finished and vines do not cut it off`, () => {
  const table = [];
  for (const [tier, noise] of Object.entries(NOISE)) {
    const sum = { t: 0, unreachable: 0, blocked: 0, samples: 0, peak: 0, cleared: 0, hits: {}, present: {}, at20: [], at45: [] };
    for (let n = 0; n < ROOMS; n++) {
      const s = room(n, noise);
      for (const k of ['t', 'unreachable', 'blocked', 'samples']) sum[k] += s[k];
      for (const x of [20, 45]) if (s.at[x] !== undefined) sum[`at${x}`].push(s.at[x]);
      sum.peak = Math.max(sum.peak, s.peak); sum.cleared += s.cleared;
      for (const k of ['hits', 'present']) for (const [name, x] of Object.entries(s[k])) sum[k][name] = (sum[k][name] || 0) + x;
    }
    const perMin = (name) => (sum.present[name] ? +(((sum.hits[name] || 0) * 60) / sum.present[name]).toFixed(2) : '-');
    const mean = (a) => (a.length ? `${((100 * a.reduce((x, y) => x + y, 0)) / a.length).toFixed(1)}%` : '-');
    const row = {
      tier, cleared: `${sum.cleared}/${ROOMS}`, avgSecs: +(sum.t / ROOMS).toFixed(1), blockedAvg: `${((100 * sum.blocked) / sum.samples).toFixed(1)}%`,
      blockedAt20s: mean(sum.at20), blockedAt45s: mean(sum.at45), blockedPeak: `${(100 * sum.peak).toFixed(1)}%`, unreachable: `${((100 * sum.unreachable) / sum.t).toFixed(2)}%`,
      walker: perMin('walker'), snapdragon: perMin('snapdragon'), hog: perMin('hog'), mantis: perMin('mantis'), perennial: perMin('perennial'),
      sneezesPerPuffMin: sum.present.puff ? +(((sum.hits.sneeze || 0) * 60) / sum.present.puff).toFixed(2) : '-',
    };
    table.push(row);
    const share = sum.unreachable / sum.t;
    if (tier === 'quiet') assert.ok(share < 0.02, `quiet unreachable ${share}`);
    if (tier === 'riot') assert.ok(share < 0.08, `riot unreachable ${share}`);
    if (FULL) assert.ok(sum.cleared >= ROOMS * 0.95, `${tier} cleared ${sum.cleared}`);
    else assert.ok(sum.cleared >= ROOMS - 1, `${tier} cleared ${sum.cleared}`);
  }
  if (FULL) console.table(table);
});

test('a step of a room full of vines takes under 0.3 ms on average', () => {
  A.setGrid(48, 23);
  const a = A.generateArena(3, 4, 4, 'scatter');
  const v = V.newVines(1, { cols: 48, rows: 23, cell: CELL, solid: a.solid }, { cfg: { cover: 1 } });
  const env = { player: { x: -999, y: -999, r: 11 }, noise: 1, enemies: Array.from({ length: 40 }, (_, i) => ({ x: 30 + i * 35, y: 45 + (i % 9) * 70, r: 12 })) };
  for (let i = 0; i < 3000; i++) V.step(v, 0.1, env);
  let times = [];
  const measure = () => {
    times = [];
    for (let i = 0; i < 2000; i++) {
      if (i % 3 === 0) V.crush(v, (i * 53) % 1440, (i * 31) % 690, 25);   // keep it churning: regrowth, warnings, connectivity checks
      const t0 = performance.now();
      V.step(v, 1 / 60, env);
      times.push(performance.now() - t0);
    }
    times.sort((x, y) => x - y);
    return times.reduce((s, x) => s + x, 0) / times.length;
  };
  const { ms: avg, runs } = timed(measure, 0.3);
  if (FULL) console.log(`full room: ${v.list.length} vine cells of ${v.free}; step avg ${avg.toFixed(3)} ms (runs: ${runs}), p99 ${times[1980].toFixed(3)} ms, max ${times[1999].toFixed(3)} ms`);
  assert.ok(avg < 0.3, `avg ${avg} (runs: ${runs})`);
});
