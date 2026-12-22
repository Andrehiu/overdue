// Shared by test/night-editor.test.js and test/inkmaw.test.js: real boss rooms and a simulated player with auto-throw, so the two new bosses
// and today's tome boss (a copy of authorStepAI in src/bosses.js, without its summons) are measured the same way. Ordinary monsters are left out
// for all of them: "hits" are the boss's own. The player has no dash, no SHHH! and no upgrades beyond a fixed damage per book.
import * as A from '../src/arena.js';
import { lineOfSight, computeFlowField } from '../src/flowfield.js';
import { difficulty, layoutSeed, roomShape, bossRoom, curveRoom } from '../src/story.js';
import { Rng, clamp, hashString } from '../src/util.js';
import * as N from '../src/night-editor.js';
import * as I from '../src/inkmaw.js';
import * as T from '../src/noise-tide.js';

export const DT = 1 / 30, CELL = 30, SPEED = 210, REACT = 0.25;
export const SCREENS = { phone: 844 / 390, ipad: 1133 / 744 };
export const SHAPES = [...A.SHAPES, ...A.WATER_SHAPES, A.HULL_SHAPE, 'harbour'];
export const NOISE_TIERS = { quiet: 0.1, murmur: 0.4, rowdy: 0.7, riot: 0.95 };
/** Damage per book (4 books a second), so that today's bosses last about a minute. */
const BOOK = { 10: 8, 18: 11 };

export function makeRoom(screen, shape, seed, wave = 8, shelves = 4) {
  A.setGrid(...A.gridForAspect(SCREENS[screen], true));
  const arena = A.generateArena(seed, wave, shelves, shape);
  const cols = A.COLS, rows = A.ROWS, W = cols * CELL, H = rows * CELL, block = arena.walk || arena.solid;
  const free = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !block[Math.floor(y / CELL) * cols + Math.floor(x / CELL)];
  return { arena, cols, rows, cell: CELL, W, H, block, solid: arena.solid, free };
}
export const openAt = (room, x, y, r = 11) => x >= r && y >= r && x <= room.W - r && y <= room.H - r
  && [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => room.free(x + a, y + b));
export function randomSpot(room, rng) {
  for (let i = 0; i < 500; i++) { const x = rng.float(20, room.W - 20), y = rng.float(20, room.H - 20); if (openAt(room, x, y, 13)) return { x, y }; }
  return { x: room.W / 2, y: room.H / 2 };
}
const wingRoom = (screen, wing, seed) => {
  const n = bossRoom(wing);
  return makeRoom(screen, roomShape(wing, n), layoutSeed(wing, n) + seed, curveRoom(n, wing), difficulty(wing, n).shelvesPerHalf);
};

// ---- the bosses, behind one face ------------------------------------------------------------------------------------------

/** Today's tome boss: fans, then spirals, then charges and rings. */
function tome(wing, rng) {
  return (room, ctx) => {
    const d = difficulty(wing, bossRoom(wing)), hp = d.bossHp, tier = d.bossTier;
    const e = { x: room.W / 2, y: 130, r: 40, hp, t: 0, atkT: 2, spiral: 0, mode: 'idle', modeT: 0, phase: 0, trans: 0 };
    const shoot = (x, y, a, s) => ctx.pages.push({ x, y, vx: Math.cos(a) * s * d.hazardSpeed, vy: Math.sin(a) * s * d.hazardSpeed, life: 6 });
    const fan = (x, y, a, n, spread, s) => { for (let i = 0; i < n; i++) shoot(x, y, a + (i - (n - 1) / 2) * spread, s); };
    const radial = (x, y, n, s, off) => { for (let i = 0; i < n; i++) shoot(x, y, off + (i / n) * Math.PI * 2, s); };
    return {
      step(dt, env) {
        const p = env.player, frac = e.hp / hp, phase = frac > 0.66 ? 1 : frac > 0.33 ? 2 : 3;
        e.t += dt;
        if (phase !== e.phase) { if (e.phase) { e.trans = 1; e.mode = 'idle'; e.atkT = Math.max(e.atkT, 0.6); } e.phase = phase; }
        if (e.trans > 0) { e.trans -= dt; return; }
        if (Math.hypot(p.x - e.x, p.y - e.y) < e.r + p.r) ctx.hit('contact');
        const dx = p.x - e.x, dy = p.y - e.y, dist = Math.hypot(dx, dy) || 1, aim = Math.atan2(dy, dx);
        e.modeT -= dt;
        if (e.mode === 'windup') { if (e.modeT <= 0) { e.mode = 'charge'; e.modeT = 0.75; } return; }
        if (e.mode === 'charge') {
          e.x += Math.cos(e.cAim) * 430 * dt; e.y += Math.sin(e.cAim) * 430 * dt;
          const wall = e.x < e.r || e.x > room.W - e.r || e.y < e.r || e.y > room.H - e.r;
          if (wall || e.modeT <= 0) { e.mode = 'idle'; e.x = clamp(e.x, e.r, room.W - e.r); e.y = clamp(e.y, e.r, room.H - e.r); if (wall) radial(e.x, e.y, 14, 170, 0); }
          return;
        }
        const want = dist > 220 ? 1 : dist < 150 ? -1 : 0, speed = 60 * d.speedMult;
        e.x += ((dx / dist) * want * speed + Math.cos(e.t * 0.7) * 30) * dt;
        e.y += ((dy / dist) * want * speed + Math.sin(e.t * 0.9) * 20) * dt;
        e.atkT -= dt;
        if (phase === 1 && e.atkT <= 0) { e.atkT = 1.25; fan(e.x, e.y, aim, tier >= 1 ? 7 : 5, 0.22, 210); }
        if (phase === 2 && e.atkT <= 0) { e.atkT = tier >= 2 ? 0.17 : 0.14; for (const o of tier >= 2 ? [0, 2.094, 4.189] : [0, Math.PI]) shoot(e.x, e.y, e.spiral + o, 165); }
        if (phase === 2) e.spiral += dt * 2.3;
        if (phase === 3 && e.atkT <= 0) {
          if (rng.chance(0.5)) { e.mode = 'windup'; e.modeT = 0.6; e.cAim = aim; e.atkT = tier >= 1 ? 1.9 : 2.2; ctx.warn(0.6 + 0.75, (x, y, r) => inLine(e, aim, 430 * 0.75, x, y, r + e.r)); }
          else { e.atkT = 1.4; radial(e.x, e.y, tier >= 1 ? 22 : 18, 190, e.t); fan(e.x, e.y, aim, tier >= 2 ? 5 : 3, 0.15, 260); }
        }
      },
      targets: () => (e.trans > 0 ? [] : [{ x: e.x, y: e.y, r: e.r }]),
      hurt: (n) => { e.hp -= n; },
      done: () => e.hp <= 0,
    };
  };
}
function inLine(o, a, len, x, y, half) {
  const dx = x - o.x, dy = y - o.y, along = dx * Math.cos(a) + dy * Math.sin(a), side = -dx * Math.sin(a) + dy * Math.cos(a);
  return along > -half && along < len + half && Math.abs(side) <= half;
}

function editor(seed) {
  return (room, ctx) => {
    const hp = N.editorHp(difficulty(10, bossRoom(10)).bossHp);
    const env = { W: room.W, H: room.H, free: room.free, playerSpeed: SPEED };
    const e = N.newEditor(seed, env);
    let left = hp;
    return {
      e,
      step(dt, base) {
        for (const v of N.stepEditor(e, dt, { ...env, player: base.player, noise: base.noise, playerVel: base.vel, hpFrac: left / hp })) {
          if (v.type === 'warn') { const tell = e.tell; ctx.warn(v.time, (x, y, r) => N.tellDanger(tell, x, y, r)); }
          else if (v.type === 'hit') ctx.hit(v.by);
          else if (v.type === 'pages') ctx.pages.push(...v.list.map((q) => ({ ...q })));
        }
      },
      targets: () => (e.dmgMult > 0 ? [{ x: e.x, y: e.y, r: e.r }] : []),
      hurt: (n) => { left -= n * e.dmgMult; },
      done: () => left <= 0,
    };
  };
}

function inkmaw(seed) {
  return (room, ctx) => {
    const hp = I.inkmawHp(difficulty(18, bossRoom(18)).bossHp);
    const tide = T.newNoiseTide(room, { chapter: 5, seed });
    const env = { W: room.W, H: room.H, free: room.free, playerSpeed: SPEED, wetAt: (x, y) => T.wetAt(tide, x, y) };
    const e = I.newInkmaw(seed, env);
    env.slowAt = (x, y) => T.worstSlow(tide, x, y) * I.poolSlow(e, x, y);
    let left = hp;
    ctx.slow = (x, y) => T.tideSlow(tide, x, y) * I.poolSlow(e, x, y);
    ctx.slowPlan = env.slowAt;
    return {
      e, tide,
      step(dt, base) {
        T.stepTide(tide, dt, { noise: base.noise });
        for (const v of I.stepInkmaw(e, dt, { ...env, player: base.player, level: tide.level, playerVel: base.vel, hpFrac: left / hp })) {
          if (v.type === 'warn') { const tell = e.tell; ctx.warn(v.what === 'spit' ? v.time + I.INKMAW.spit.strike : v.time, (x, y, r) => I.inkDanger(tell, x, y, r)); }
          else if (v.type === 'hit') ctx.hit(v.by);
          else if (v.type === 'stuck') ctx.clear();
        }
      },
      targets: () => (e.under ? [] : [{ x: e.x, y: e.y, r: e.r }]),
      hurt: (n) => { left -= n * e.dmgMult; },
      done: () => left <= 0,
    };
  };
}

export const BOSSES = {
  tome10: { wing: 10, make: (s) => tome(10, new Rng(s)) },
  editor: { wing: 10, make: editor },
  tome18: { wing: 18, make: (s) => tome(18, new Rng(s)) },
  inkmaw: { wing: 18, make: inkmaw },
};

// ---- one fight ------------------------------------------------------------------------------------------------------------

/** answers = the player moves out of warnings (REACT s after they appear) and sidesteps pages; otherwise it only keeps its distance. */
export function fight(name, n, noise, answers, limit = 240) {
  const def = BOSSES[name], screen = n % 2 ? 'phone' : 'ipad', rng = new Rng(hashString(`fight:${name}:${n}`));
  const room = wingRoom(screen, def.wing, n % 10);
  const player = { ...randomSpot(room, rng), r: 11 };
  let inv = 0, throwT = 0, t = 0, hits = 0, warns = [], goal = 0, move = { x: 0, y: 0 }, turn = rng.chance(0.5) ? 1 : -1, dealt = 0;
  const ctx = {
    pages: [], slow: () => 1, slowPlan: null,
    hit: () => { if (inv <= 0) { inv = 1; hits++; } },
    warn: (time, danger) => warns.push({ at: t, end: t + time, danger }),
    clear: () => { warns = []; },
  };
  const boss = def.make(n + 1)(room, ctx);
  const books = [], fields = new Map();
  const cellAt = (x, y) => clamp(Math.floor(y / CELL), 0, room.rows - 1) * room.cols + clamp(Math.floor(x / CELL), 0, room.cols - 1);
  const path = (to) => {
    const key = cellAt(to.x, to.y);
    let f = fields.get(key);
    if (!f) fields.set(key, (f = computeFlowField(room.block, room.cols, room.rows, key % room.cols, (key / room.cols) | 0, true)));
    const i = cellAt(player.x, player.y);
    return f.dirX[i] || f.dirY[i] ? { x: f.dirX[i], y: f.dirY[i] } : null;
  };

  for (; t < limit && !boss.done(); t += DT) {
    inv -= DT;
    const target = boss.targets()[0];
    warns = warns.filter((w) => w.end + 0.1 > t);
    const seen = answers ? warns.filter((w) => t - w.at >= REACT) : [];
    const inSeen = (x, y) => seen.some((w) => w.danger(x, y, player.r + 3));
    if ((goal -= DT) <= 0) {
      goal = 0.1;
      const slow = ctx.slow(player.x, player.y);
      let best = -1e9;
      for (let k = 0; k <= 16; k++) {
        const x = k === 16 ? 0 : Math.cos((k / 16) * Math.PI * 2), y = k === 16 ? 0 : Math.sin((k / 16) * Math.PI * 2);
        const px = player.x + x * 45, py = player.y + y * 45;
        if (k < 16 && !openAt(room, player.x + x * 14, player.y + y * 14, player.r)) continue;
        let score = openAt(room, px, py, player.r) ? 0 : -60;
        if (target) {
          const d = Math.hypot(target.x - px, target.y - py), a = Math.atan2(player.y - target.y, player.x - target.x);
          score -= Math.abs(d - 210) * 0.5;
          if (d < target.r + player.r + 24) score -= 500;   // nobody walks into the boss
          score += (-Math.sin(a) * x + Math.cos(a) * y) * turn * 15;   // circle it
          if (!lineOfSight(room.solid, room.cols, room.rows, CELL, px, py, target.x, target.y)) score -= 40;
        }
        score -= Math.max(0, 70 - Math.min(px, py, room.W - px, room.H - py));
        if (answers) {
          if (inSeen(px, py)) score -= 1000;
          for (const q of ctx.pages) {
            for (let u = 0.1; u <= 0.45; u += 0.07) {
              const s = Math.min(u, 45 / (SPEED * slow)), d = Math.hypot(q.x + q.vx * u - (player.x + x * SPEED * slow * s), q.y + q.vy * u - (player.y + y * SPEED * slow * s));
              if (u < q.life && d < player.r + 8) { score -= 200 * (1 - u); break; }
            }
          }
        }
        if (score > best) { best = score; move = { x, y }; }
      }
      if (rng.chance(0.03)) turn = -turn;
      if (target && t - dealt > 3 && Math.hypot(target.x - player.x, target.y - player.y) > 120) move = path(target) || move;
      if (target && t - dealt > 6 && t % 6 > 4) move = { x: Math.cos(t * 2), y: Math.sin(t * 2) };   // still nothing: shuffle about   // nothing hit for a while: walk round the shelf
    }
    let go = move;
    if (inSeen(player.x, player.y)) {
      const w = seen.find((s) => s.danger(player.x, player.y, player.r + 3));
      const env = { W: room.W, H: room.H, free: room.free, player, playerSpeed: SPEED, slowAt: ctx.slowPlan || undefined };
      const spot = N.escapeSpot(w.danger, env, 2);
      if (spot) { const d = Math.hypot(spot.x - player.x, spot.y - player.y) || 1; go = { x: (spot.x - player.x) / d, y: (spot.y - player.y) / d }; }
    }
    const speed = SPEED * ctx.slow(player.x, player.y);
    if (openAt(room, player.x + go.x * speed * DT, player.y, player.r - 2)) player.x += go.x * speed * DT;
    if (openAt(room, player.x, player.y + go.y * speed * DT, player.r - 2)) player.y += go.y * speed * DT;

    if ((throwT -= DT) <= 0 && target) {
      throwT = 0.25;
      const a = Math.atan2(target.y - player.y, target.x - player.x);
      books.push({ x: player.x, y: player.y, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, life: 1.3 });
    }
    boss.step(DT, { player, noise, vel: { x: go.x * speed, y: go.y * speed } });
    const now = boss.targets()[0];
    for (let i = books.length - 1; i >= 0; i--) {
      const b = books[i];
      b.x += b.vx * DT; b.y += b.vy * DT; b.life -= DT;
      const gone = b.life <= 0 || !(b.x >= 0 && b.y >= 0 && b.x < room.W && b.y < room.H) || room.solid[cellAt(b.x, b.y)];
      if (now && Math.hypot(now.x - b.x, now.y - b.y) <= now.r + 8) { boss.hurt(BOOK[def.wing]); dealt = t; books.splice(i, 1); }
      else if (gone) books.splice(i, 1);
    }
    for (let i = ctx.pages.length - 1; i >= 0; i--) {
      const q = ctx.pages[i];
      q.x += q.vx * DT; q.y += q.vy * DT; q.life -= DT;
      const hit = Math.hypot(q.x - player.x, q.y - player.y) < player.r + 5;
      if (hit) ctx.hit('page');
      if (hit || q.life <= 0 || !(q.x >= 0 && q.y >= 0 && q.x < room.W && q.y < room.H) || room.solid[cellAt(q.x, q.y)]) ctx.pages.splice(i, 1);
    }
  }
  return { won: boss.done(), time: t, hits };
}

/** Means over `n` fights. */
export function measure(name, n, noise, answers) {
  let time = 0, hits = 0, won = 0;
  for (let i = 0; i < n; i++) { const f = fight(name, i, noise, answers); time += f.time; hits += f.hits; won += f.won; }
  return { won, secs: +(time / n).toFixed(1), hitsPerMin: +((hits * 60) / time).toFixed(2) };
}

/** The full table for one new boss beside today's: SIM=1. */
export function table(mine, theirs, n) {
  const rows = [];
  for (const [tier, noise] of Object.entries(NOISE_TIERS)) for (const boss of [theirs, mine]) {
    const a = measure(boss, n, noise, true), b = measure(boss, n, noise, false);
    rows.push({ tier, boss, won: `${a.won + b.won}/${2 * n}`, secs: a.secs, hitsPerMin: a.hitsPerMin, secsIgnoring: b.secs, hitsPerMinIgnoring: b.hitsPerMin });
  }
  return rows;
}

// ---- the safe-spot check ----------------------------------------------------------------------------------------------

/** The player stands until REACT after a warning, walks straight to the safe spot at their current speed (slows included), and must not be hit. */
export function dodges(room, player, danger, time, { speed, slowAt, step, over }) {
  const env = { W: room.W, H: room.H, free: room.free, player: { ...player }, playerSpeed: speed, slowAt };
  const spot = N.escapeSpot(danger, env, time - REACT);
  if (!spot) return { spot: null, hits: 1 };
  const pages = [];
  let hits = 0, t = 0;
  for (; t < 6 && (!over() || pages.length); t += DT) {
    const d = Math.hypot(spot.x - player.x, spot.y - player.y);
    if (t > REACT && d > 0) {
      const v = Math.min(d, speed * (slowAt ? slowAt(player.x, player.y) : 1) * DT);
      player.x += ((spot.x - player.x) / d) * v; player.y += ((spot.y - player.y) / d) * v;
    }
    if (!over()) for (const e of step(DT)) {
      if (e.type === 'hit') hits++;
      if (e.type === 'pages') pages.push(...e.list.map((q) => ({ ...q })));
    }
    for (let i = pages.length - 1; i >= 0; i--) {
      const q = pages[i];
      q.x += q.vx * DT; q.y += q.vy * DT; q.life -= DT;
      const hit = Math.hypot(q.x - player.x, q.y - player.y) < player.r + 5;
      if (hit) hits++;
      if (hit || q.life <= 0) pages.splice(i, 1);
    }
  }
  return { spot, hits };
}
