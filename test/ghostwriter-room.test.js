// The Ghostwriter in his own room (wing 43, the last room, phone and iPad): every attack dodged on foot from any spot, holes included.
// The floor is the real one (src/ink.js, at Riot, erasing while the attack runs), the walls are the game's rects, and the player reacts 0.4 s
// after the warning and only walks, at the slowest librarian's speed, along the rules' own way out. UNWRITTEN_SIM=1 tries more spots.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/arena.js';
import * as S from '../src/story.js';
import * as I from '../src/ink.js';
import { openStage, rectsOf, PLAYER_R } from '../src/fit/unwritten.js';
import { UNWRITTEN as U, newGhostwriter, ghostKeepOut, stepAll } from '../src/unwritten-enemies.js';
import { Rng, pushCircleOutOfRect } from '../src/util.js';

const FULL = !!process.env.UNWRITTEN_SIM, DT = 1 / 60, REACT = 0.4, SPEED = 210 * 0.95, C = A.CELL;
const ATTACKS = ['RAIN', 'WALL', 'SPIN', 'line', 'circle', 'rise', 'swing'];

function room() {
  const n = S.bossRoom(43), arena = A.generateArena(S.layoutSeed(43, n), n, Math.round(S.difficulty(43, n).shelvesPerHalf * A.areaK()), S.roomShape(43, n));
  openStage(arena, ghostKeepOut(A.W, A.H), A.COLS, C);
  return { arena, shelf: Uint8Array.from(arena.walk || arena.solid), W: A.W, H: A.H };
}

/** A floor already worn down to Riot's cap round a player at p. */
function floor(r, p, seed) {
  const ink = I.newInk(seed, { cols: A.COLS, rows: A.ROWS, cell: C, solid: r.shelf, walk: r.shelf }, { start: p });
  const env = { player: { ...p, r: PLAYER_R }, noise: 100, noiseEffect: true };
  I.shush(ink, r.W / 2, r.H / 2, 4000, env);
  for (let t = 0; t < 14; t += 0.1) I.step(ink, 0.1, env);
  return ink;
}

function spots(r, ink) {
  const out = [], step = FULL ? 90 : 200;
  const open = (x, y) => [[-9, -9], [9, -9], [-9, 9], [9, 9]].every(([a, b]) => I.isClearAt(ink, x + a, y + b));
  for (let y = 24; y < r.H - 10; y += step * 0.75) for (let x = 24; x < r.W - 10; x += step) if (open(x, y)) out.push({ x, y });
  return out;
}

/** One attack on a player at `start`: what hit them, or null if he would not start it. */
function attack(r, what, phase, start, seed) {
  const ink = floor(r, start, seed), player = { ...start, r: PLAYER_R }, hurt = [], pages = [];
  const env = { W: r.W, H: r.H, player, playerSpeed: 210, rng: new Rng(seed * 7 + phase), hpFrac: [1, 0.5, 0.2][phase - 1], dash: null,
    free: (x, y) => x >= 0 && y >= 0 && x < r.W && y < r.H && I.isClearAt(ink, x, y), solid: (x, y) => I.isSolidAt(ink, x, y), hole: (x, y) => I.isHoleAt(ink, x, y) };
  const boss = newGhostwriter(env);
  const word = U.ghost.words.includes(what);
  Object.assign(boss, { phase, state: 'idle', t: 1, dur: 1, queue: [word ? `write:${what}` : what] });
  const inkEnv = { player, noise: 100, noiseEffect: true, enemies: [], pickups: [], keep: null, doors: [], dashing: false, vel: { x: 0, y: 0 } };
  let way = null, warned = null, begun = false;
  for (let t = 0; t < 14; t += DT) {
    if (begun && boss.state === 'idle') boss.t = 0;   // one attack at a time: the pages still flying are followed to the end
    let events = stepAll([boss], DT, env);
    if (boss.state === 'write') { boss.t = boss.dur; events = events.concat(stepAll([boss], DT, env)); }
    for (const v of events) {
      if (v.type === 'hit') hurt.push(v.by);
      else if (v.type === 'pages') for (const q of v.list) pages.push({ ...q, by: v.by });
      else if (v.type === 'erase') I.erase(ink, v.shape, inkEnv);
      else if (v.type === 'warn' && !begun) { begun = true; warned = t; way = boss.way.slice(); }
    }
    if (!begun && t > 1) return null;
    for (const q of pages) {
      q.x += q.vx * DT; q.y += q.vy * DT;
      if (!q.hit && Math.hypot(q.x - player.x, q.y - player.y) < 14) { q.hit = true; hurt.push(q.by); }
    }
    if (way && t >= warned + REACT) {
      let left = SPEED * DT;
      while (left > 0 && way.length) {
        const q = way[0], d = Math.hypot(q.x - player.x, q.y - player.y), s = Math.min(left, d);
        if (d > 0) { player.x += ((q.x - player.x) / d) * s; player.y += ((q.y - player.y) / d) * s; }
        left -= s;
        if (s >= d - 1e-9) way.shift();
      }
      for (const q of rectsOf(ink.blocked, A.COLS, A.ROWS, C)) pushCircleOutOfRect(player, 9, q);
    }
    inkEnv.keep = boss.keep;
    I.step(ink, DT, inkEnv);
    if (begun && t > warned + 2 && (boss.state === 'idle' || boss.state === 'open') && pages.every((q) => q.x < -20 || q.y < -20 || q.x > r.W + 20 || q.y > r.H + 20)) break;
  }
  return hurt;
}

for (const [name, aspect] of [['phone', 844 / 390], ['iPad', 1180 / 820]]) {
  test(`${name}: every attack is walked out of in his room, from any spot, with the floor full of holes`, (t) => {
    A.setGrid(...A.gridForAspect(aspect, true));
    const r = room(), starts = spots(r, floor(r, { x: r.W / 2, y: r.H * 0.75 }, 1)), bad = [], never = [];
    let run = 0, holes = 0;
    for (const what of ATTACKS) {
      let started = 0;
      starts.forEach((p, i) => {
        const hurt = attack(r, what, 1 + (i % 3), p, i + 1);
        if (hurt === null) return;
        started++; run++;
        if (hurt.length) bad.push(`${what} phase ${1 + (i % 3)} from ${Math.round(p.x)},${Math.round(p.y)}: ${hurt.join()}`);
      });
      if (!started) never.push(what);
    }
    holes = I.goneShare(floor(r, { x: r.W / 2, y: r.H * 0.75 }, 1));
    t.diagnostic(`${run} attacks from ${starts.length} spots, ${(holes * 100).toFixed(1)}% of the floor gone`);
    assert.deepEqual(never, []);
    assert.ok(holes > 0.08, 'the floor has holes');
    assert.deepEqual(bad.slice(0, 8), []);
    assert.equal(bad.length, 0);
  });
}
