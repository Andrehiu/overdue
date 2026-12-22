// Clockwork Archive test rooms and simulated players, shared by clockwork-enemies.test.js and clockwork-sim-*.test.js.
import * as A from '../src/arena.js';
import { Rng } from '../src/util.js';
import { lineOfSight } from '../src/flowfield.js';
import { chooseTarget, leadPoint } from '../src/autoaim.js';
import { makePath } from '../src/quiet-one.js';
import { NOISE } from '../src/noise.js';
import { createGears, updateGears, carry, bend, aimThrough } from '../src/gears.js';
import { CLOCK, step, newTick, newShark, newCrab, newCuckoo, cuckooSpot, newGrandfather, grandfatherKeepOut, safeSpot } from '../src/clockwork-enemies.js';

export const DT = 1 / 60;
export const ROOMS = +process.env.CLOCK_SIM || 6;
export const SECONDS = process.env.CLOCK_SIM ? 20 : 12;
export const SIM_TIERS = process.env.CLOCK_SIM ? [0, 1, 2, 3] : [0, 3];   // the short run: Quiet and Riot
export const NOISES = NOISE.tiers.map((t) => t.at);
export const DRY = ['scatter', 'aisles', 'pillars', 'maze', 'reading', 'bridge'];
export const PHONE = A.gridForAspect(844 / 390, true);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// ---- Simulated players ---------------------------------------------------------------------------------------------------

export function room(seed, gearsOn, noise, boss_ = false) {
  A.setGrid(...PHONE);
  const a = A.generateArena(seed, 1 + (seed % 7), 2 + (seed % 4), DRY[seed % DRY.length]);
  const path = makePath(a.solid, A.COLS, A.ROWS, A.CELL);
  const keepOut = boss_ ? [grandfatherKeepOut(A.W, A.H)] : [];
  const out = { a, path, W: A.W, H: A.H, COLS: A.COLS, ROWS: A.ROWS, CELL: A.CELL, gears: createGears(a, A.W, A.H, seed, { gears: gearsOn, keepOut }) };
  A.setGrid(32, 18);
  for (let t = 0; t < 2; t += DT) updateGears(out.gears, DT, { noise });
  return out;
}
const solidAt = (rm, x, y) => !rm.path.free(x, y);
export function freeSpot(rm, rng) { for (;;) { const s = { x: rng.float(30, rm.W - 30), y: rng.float(30, rm.H - 30) }; if (rm.path.free(s.x, s.y)) return s; } }
/** Move a body by (dx, dy), stopping at shelves and walls. */
function shift(rm, o, dx, dy, r) {
  const x = Math.min(rm.W - r, Math.max(r, o.x + dx)), y = Math.min(rm.H - r, Math.max(r, o.y + dy));
  if (rm.path.free(x, o.y)) o.x = x;
  if (rm.path.free(o.x, y)) o.y = y;
}

/** Auto-throws at chasing enemies. aim: 'helper' (aimThrough) or 'straight'. */
export function throwing(seed, gearsOn, noise, aim, seconds = 10) {
  const rm = room(seed, gearsOn, noise), rng = new Rng(500 + seed), gs = rm.gears;
  const p = { ...freeSpot(rm, rng), r: 11 };
  let goal = freeSpot(rm, rng), fireT = 0, thrown = 0, hits = 0, target = null;
  const enemies = [0, 1, 2, 3].map(() => ({ ...freeSpot(rm, rng), r: 13, pvx: 0, pvy: 0 })), books = [];
  const see = (e) => lineOfSight(rm.a.solid, rm.COLS, rm.ROWS, rm.CELL, p.x, p.y, e.x, e.y);
  for (let t = 0; t < seconds; t += DT) {
    updateGears(gs, DT, { noise });
    if (dist(p, goal) < 25) goal = freeSpot(rm, rng);
    const d = rm.path(p.x, p.y, goal.x, goal.y) || { x: (goal.x - p.x) / dist(p, goal), y: (goal.y - p.y) / dist(p, goal) };
    const c = carry(gs, p.x, p.y, p.r, DT, 210);
    shift(rm, p, d.x * 150 * DT + c.dx, d.y * 150 * DT + c.dy, 9);
    for (const e of enemies) {
      const x = e.x, y = e.y, to = rm.path(e.x, e.y, p.x, p.y) || { x: 0, y: 0 }, far = dist(e, p) > 90;
      const g = carry(gs, e.x, e.y, e.r, DT, 210);
      shift(rm, e, (far ? to.x * 80 * DT : 0) + g.dx, (far ? to.y * 80 * DT : 0) + g.dy, e.r);
      e.pvx = (e.x - x) / DT; e.pvy = (e.y - y) / DT;
    }
    if ((fireT -= DT) <= 0) {
      target = chooseTarget(p, enemies, 460, see, target);
      if (target && see(target)) {
        fireT = 0.25; thrown++;
        const L = leadPoint(target, p, 520), a = aim === 'helper' ? aimThrough(gs, p, L, 520) : Math.atan2(L.y - p.y, L.x - p.x);
        books.push({ x: p.x + Math.cos(a) * 14, y: p.y + Math.sin(a) * 14, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, life: 1.3 });
      }
    }
    for (let i = books.length - 1; i >= 0; i--) {
      const b = books[i];
      bend(gs, b, DT); b.x += b.vx * DT; b.y += b.vy * DT; b.life -= DT;
      const e = enemies.find((q) => dist(q, b) < q.r + 6);
      if (e) { hits++; Object.assign(e, freeSpot(rm, rng), { pvx: 0, pvy: 0 }); target = null; }
      if (e || b.life <= 0 || solidAt(rm, b.x, b.y)) books.splice(i, 1);
    }
  }
  return { thrown, hits };
}

/** One monster against a walking player. `react` = seconds after a warning before answering it (null = ignores everything). */
export function fight(kind, seed, gearsOn, noise, react, seconds = SECONDS) {
  const rm = room(seed, gearsOn, noise, kind === 'grandfather'), rng = new Rng(900 + seed), gs = rm.gears;
  const p = { ...(kind === 'grandfather' ? { x: rm.W / 2, y: rm.H * 0.55 } : freeSpot(rm, rng)), r: 11 };
  const env = { W: rm.W, H: rm.H, player: p, rng: new Rng(seed), free: rm.path.free, path: rm.path, gears: gs, dash: null, playerVel: { x: 0, y: 0 }, playerSpeed: 210, enemies: [], hpFrac: 1 };
  let far = freeSpot(rm, rng);
  for (let i = 0; i < 40 && dist(far, p) < 250; i++) far = freeSpot(rm, rng);
  const make = () => kind === 'tick' ? newTick(far.x, far.y) : kind === 'shark' ? newShark(far.x, far.y, env.rng) : kind === 'crab' ? newCrab(far.x, far.y)
    : kind === 'cuckoo' ? (() => { const s = cuckooSpot(env); return newCuckoo(s.x, s.y, env.rng); })() : newGrandfather(env);
  let m = make(), goal = freeSpot(rm, rng), warned = -1, inv = 0, hits = 0, dashT = 0, dashCd = 0, plan = null, rideT = 0;
  const pages = [], rings = [];   // rings: chime strikes on their way, with where their gap is
  const to = (spot, slack = 3) => (dist(p, spot) < slack ? { x: 0, y: 0 } : { x: (spot.x - p.x) / dist(p, spot), y: (spot.y - p.y) / dist(p, spot) });
  for (let t = 0; t < seconds; t += DT) {
    updateGears(gs, DT, { noise });
    env.hpFrac = 1 - t / (seconds * 1.1);
    if (m.dead) { far = freeSpot(rm, rng); m = make(); }
    inv = Math.max(0, inv - DT); env.inv = inv > 0; dashCd -= DT; dashT -= DT;
    if (dist(p, goal) < 25) goal = freeSpot(rm, rng);
    let dir = rm.path(p.x, p.y, goal.x, goal.y) || to(goal), speed = 150;
    const alert = react != null && warned >= 0 && t >= warned + react;
    if (react != null) {
      rideT = m.state === 'ride' ? rideT + DT : 0;
      if (rideT > 0.6 + react && dashCd <= 0) { dashCd = 0.9; dashT = 0.17; const a = rng.float(0, 7); env.dash = { x: Math.cos(a), y: Math.sin(a) }; }
      if (alert && kind === 'tick' && (m.state === 'warn' || m.state === 'jump')) { dir = to({ x: 2 * p.x - m.x, y: 2 * p.y - m.y }); speed = 210; }
      if (alert && kind === 'shark' && m.line && (m.state === 'warn' || m.state === 'leap')) {
        const L = m.line, side = Math.sign((p.x - L.x0) * -Math.sin(L.angle) + (p.y - L.y0) * Math.cos(L.angle)) || 1;
        const off = Math.abs((p.x - L.x0) * -Math.sin(L.angle) + (p.y - L.y0) * Math.cos(L.angle));
        dir = off > 40 ? { x: 0, y: 0 } : { x: -Math.sin(L.angle) * side, y: Math.cos(L.angle) * side }; speed = 210;
      }
      if (kind === 'grandfather') {
        if (alert && m.swing && (m.state === 'point' || m.state === 'sweep')) {
          if (!plan || plan.of !== m.swing) plan = { of: m.swing, spot: safeSpot({ ...m.swing, bob: m.swing.bob + 6 }, p, env, 260) || safeSpot(m.swing, p, env, 260) };
          if (plan.spot) { dir = to(plan.spot); speed = 210; }
        } else if (alert && m.state === 'warnWeights') {
          const c = m.targets.find((q) => dist(q, p) < q.r + 14);
          dir = c ? to({ x: 2 * p.x - c.x + 1, y: 2 * p.y - c.y + 1 }) : { x: 0, y: 0 }; speed = 210;
        } else {   // the gap of the next ring to arrive (shown on the clock during the warning)
          const d = dist(p, m), ring = rings.find((q) => m.r + q.v * (t - q.born) < d + 14);
          const a = ring ? ring.gap : alert && m.state === 'warnChime' ? m.gapA : null;
          if (a != null) { dir = to({ x: m.x + Math.cos(a) * d, y: m.y + Math.sin(a) * d }); speed = 210; }
        }
      }
      // the crab's row is shown while it types: walk to the gap and stay until it has gone by
      if (kind === 'crab' && alert && m.row) plan = { row: m.row, until: t + 2.5 };
      // pages: step off the line of the nearest one that is about to arrive
      let worst = null, soon = 0.55;
      for (const b of pages) {
        const v = Math.hypot(b.vx, b.vy), ahead = ((p.x - b.x) * b.vx + (p.y - b.y) * b.vy) / (v * v), off = ((p.x - b.x) * -b.vy + (p.y - b.y) * b.vx) / v;
        if (ahead > 0 && ahead < soon && Math.abs(off) < 22 && t >= b.born + react) { soon = ahead; worst = { b, off, v }; }
      }
      if (kind === 'crab' && plan && t < plan.until) {
        const off = plan.row.x0 + plan.row.dir * plan.row.gap - p.x;
        dir = Math.abs(off) < 8 ? { x: 0, y: 0 } : { x: Math.sign(off), y: 0 }; speed = 210;
      } else if (worst && kind !== 'grandfather') { const s = Math.sign(worst.off) || 1; dir = { x: (-worst.b.vy / worst.v) * s, y: (worst.b.vx / worst.v) * s }; speed = 210; }
    }
    if (dashT > 0) speed = 690, dir = env.dash; else env.dash = null;
    const c = carry(gs, p.x, p.y, p.r, DT, 210), x = p.x, y = p.y;
    shift(rm, p, dir.x * speed * DT + c.dx, dir.y * speed * DT + c.dy, 9);
    env.playerVel = { x: (p.x - x) / DT, y: (p.y - y) / DT };
    for (const e of step(m, DT, env)) {
      if (e.type === 'warn') { warned = t; if (kind !== 'crab') plan = null; }
      if (e.type === 'hit' && inv <= 0) { hits++; inv = 0.8; }
      if (e.type === 'pages') { for (const b of e.list) pages.push({ ...b, born: t, life: 6 }); if (e.by === 'chime') rings.push({ gap: e.gap, born: t, v: CLOCK.grandfather.chimeSpeed }); }
    }
    for (let i = pages.length - 1; i >= 0; i--) {
      const b = pages[i];
      bend(gs, b, DT, true); b.x += b.vx * DT; b.y += b.vy * DT; b.life -= DT;
      const got = dist(b, p) < 5 + p.r - 2 && inv <= 0 && dashT <= 0;
      if (got) { hits++; inv = 0.8; }
      if (got || b.life <= 0 || b.x < 0 || b.y < 0 || b.x > rm.W || b.y > rm.H || (solidAt(rm, b.x, b.y) && dist(b, m) > 60)) pages.splice(i, 1);
    }
  }
  return hits;
}

