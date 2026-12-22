// The Quiet One's test rooms and simulated players, shared by quiet-one.test.js and quiet-one-players-1/2.test.js.
import assert from 'node:assert/strict';
import * as A from '../src/arena.js';
import { Rng } from '../src/util.js';
import { SOUND, step, newQuietOne, makePath, inWedge } from '../src/quiet-one.js';

export const DT = 1 / 30;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const SHAPES = ['scatter', 'aisles', 'pillars', 'maze', 'reading', 'bridge'];
const PHONE = A.gridForAspect(844 / 390, true);
export const snd = (x, y, kind) => ({ x, y, kind, loud: SOUND[kind] });

/** A real story room, its path function, and an env with the player in the centre. */
export function room(seed) {
  A.setGrid(...PHONE);
  const a = A.generateArena(seed, 1 + (seed % 7), 3 + (seed % 5), SHAPES[seed % SHAPES.length]);
  const solid = a.walk || a.solid, path = makePath(solid, A.COLS, A.ROWS, A.CELL);
  const env = { W: A.W, H: A.H, player: { x: A.W / 2, y: A.H / 2, r: 11 }, path, free: path.free, noise: 0, sounds: [] };
  A.setGrid(32, 18);
  return env;
}
// ---- Simulated players ----
const FOUND = 150;   // "found" = a strike lands within this many px of the player
// Each walks the room at random. `react` = seconds after a warning before stepping out of the circle (null = ignores it).
const PLAYERS = {
  quiet: { walk: 110, stepEvery: 0.4, killEvery: 0, dashEvery: 0, shhhEvery: 0, noise: 0, react: 0.25 },
  careless: { walk: 150, stepEvery: 0.4, killEvery: 2.5, killDist: [40, 160], dashEvery: 3, shhhEvery: 15, noise: 0.45, react: null },
  'careless, dodges': { walk: 150, stepEvery: 0.4, killEvery: 2.5, killDist: [40, 160], dashEvery: 3, shhhEvery: 15, noise: 0.45, react: 0.3 },
  loud: { walk: 190, stepEvery: 0.3, killEvery: 0.7, killDist: [30, 120], dashEvery: 2, shhhEvery: 20, noise: 0.95, react: null },
  'loud, stands still': { walk: 0, stepEvery: 0.3, killEvery: 0.7, killDist: [30, 120], dashEvery: 2, shhhEvery: 20, noise: 0.95, react: null },
  'loud, dodges': { walk: 190, stepEvery: 0.3, killEvery: 0.7, killDist: [30, 120], dashEvery: 2, shhhEvery: 20, noise: 0.95, react: 0.3 },
};

function play(cfg, seed, seconds = 60) {
  const env = room(seed), p = env.player, rng = new Rng(1000 + seed), q = newQuietOne(seed, env);
  const freeSpot = () => { for (;;) { const s = { x: rng.float(30, env.W - 30), y: rng.float(30, env.H - 30) }; if (env.free(s.x, s.y)) return s; } };
  let goal = freeSpot(), hits = 0, warns = 0, found = false, dodge = null, next = 0, last = null;
  const gaps = [];
  const due = (every) => every && rng.chance(DT / every);
  for (let t = 0; t < seconds; t += DT) {
    if (dist(p, goal) < 25) goal = freeSpot();
    let dir = env.path(p.x, p.y, goal.x, goal.y) || { x: (goal.x - p.x) / (dist(p, goal) || 1), y: (goal.y - p.y) / (dist(p, goal) || 1) };
    let speed = cfg.walk;
    if (dodge && t >= dodge.at) {
      if (inWedge(dodge, dodge.angle, p, 1.2)) {
        const side = Math.sin(Math.atan2(p.y - dodge.y, p.x - dodge.x) - dodge.angle) >= 0 ? 1 : -1;
        dir = { x: -Math.sin(dodge.angle) * side, y: Math.cos(dodge.angle) * side }; speed = 210;
      } else speed = 0;
    }
    p.x = Math.min(env.W - 11, Math.max(11, p.x + dir.x * speed * DT)); p.y = Math.min(env.H - 11, Math.max(11, p.y + dir.y * speed * DT));
    const sounds = [];
    if ((next -= DT) <= 0) { next = cfg.stepEvery; sounds.push(snd(p.x, p.y, 'step')); }
    if (due(cfg.killEvery)) {
      const a = rng.float(0, Math.PI * 2), r = rng.float(...cfg.killDist);
      sounds.push(snd(Math.min(env.W, Math.max(0, p.x + Math.cos(a) * r)), Math.min(env.H, Math.max(0, p.y + Math.sin(a) * r)), 'kill'));
    }
    if (due(cfg.dashEvery)) sounds.push(snd(p.x, p.y, 'dash'));
    if (due(cfg.shhhEvery)) sounds.push(snd(p.x, p.y, 'shhh'));
    env.sounds = sounds; env.noise = cfg.noise;
    for (const e of step(q, DT, env)) {
      if (e.type === 'warn') { warns++; if (last != null) gaps.push(t - last); last = t; if (cfg.react != null) dodge = { x: e.x, y: e.y, angle: e.angle, at: t + cfg.react }; }
      if (e.type === 'strike') { dodge = null; if (dist(e, p) <= FOUND) found = true; }
      if (e.type === 'hit' && e.target === 'player') hits++;
    }
    if (q.state !== 'reach' && q.state !== 'strike') dodge = null;
  }
  return { hits, warns, found, gaps };
}

export function sim(name, rooms) {
  let hits = 0, warns = 0, found = 0, hit = 0;
  const gaps = [];
  for (let seed = 1; seed <= rooms; seed++) {
    const r = play(PLAYERS[name], seed);
    hits += r.hits; warns += r.warns; gaps.push(...r.gaps); if (r.found) found++; if (r.hits) hit++;
  }
  return { player: name, rooms, 'hits/min': +(hits / rooms).toFixed(2), 'warnings/min': +(warns / rooms).toFixed(2), 'rooms found %': Math.round((100 * found) / rooms), 'rooms hit %': Math.round((100 * hit) / rooms),
    'gap min s': gaps.length ? +Math.min(...gaps).toFixed(1) : null, 'gap median s': gaps.length ? +gaps.sort((a, b) => a - b)[gaps.length >> 1].toFixed(1) : null };
}

/** The players of one file: their table, checked for the gap between warnings. */
export function tableOf(t, names, rooms = 100) {
  const table = names.map((n) => sim(n, rooms));
  for (const row of table) { t.diagnostic(JSON.stringify(row)); assert.ok(row['gap min s'] == null || row['gap min s'] >= 4, `${row.player}: warnings ${row['gap min s']}s apart`); }
  return Object.fromEntries(table.map((r) => [r.player, r]));
}
