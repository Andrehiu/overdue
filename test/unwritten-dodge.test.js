// The Ghostwriter can always be dodged on foot: every attack, every phase, every room shape, phone and iPad, dry and with holes at Riot's cap,
// and while the pages of the attack before are still flying. The player here reacts 0.4 s after the warning and only walks (no DASH), at the
// slowest librarian's speed, along the rules' own way out; hits come from the rules' own events and from the pages.
// UNWRITTEN_SIM=100 runs 20 seeds and prints the full table; the short run uses 1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/arena.js';
import * as I from '../src/ink.js';
import { Rng } from '../src/util.js';
import { UNWRITTEN as U, newGhostwriter, ghostKeepOut, underBoss, stepAll } from '../src/unwritten-enemies.js';

const FULL = !!process.env.UNWRITTEN_SIM, SEEDS = FULL ? 20 : 1, DT = 1 / 60, REACT = 0.4, SPEED = 210 * 0.95;
const ATTACKS = ['RAIN', 'WALL', 'SPIN', 'line', 'circle', 'rise', 'swing'];
const SIZES = { phone: A.gridForAspect(2.16, true), ipad: A.gridForAspect(1.43, true) };

function makeRoom(shape, size, seed) {
  A.setGrid(...SIZES[size]);
  const a = A.generateArena(seed, 1 + (seed % 7), 2 + (seed % 4), shape), W = A.W, H = A.H, cols = A.COLS, rows = A.ROWS;
  const keep = ghostKeepOut(W, H), solid = a.solid.slice();
  for (let i = 0; i < solid.length; i++) if (Math.hypot((i % cols + 0.5) * 30 - keep.x, (((i / cols) | 0) + 0.5) * 30 - keep.y) < keep.r) solid[i] = 0;
  return { W, H, cols, rows, solid, walk: a.walk };
}

/** Somewhere the player can stand: 9 px clear of walls and shelves. */
const canStand = (ink, x, y) => x >= 9 && y >= 9 && x <= ink.cols * 30 - 9 && y <= ink.rows * 30 - 9 && [[-9, -9], [9, -9], [-9, 9], [9, 9]].every(([a, b]) => I.isClearAt(ink, x + a * 0.99, y + b * 0.99));

function spotsIn(room, rng, ink, n) {
  const out = [[9, 9], [room.W - 9, 9], [9, room.H - 9], [room.W - 9, room.H - 9]].map(([x, y]) => ({ x, y })).filter((q) => canStand(ink, q.x, q.y));
  for (let tries = 0; out.length < n && tries < 500; tries++) { const q = { x: rng.float(9, room.W - 9), y: rng.float(9, room.H - 9) }; if (canStand(ink, q.x, q.y)) out.push(q); }
  return out;
}

/** A floor for one run: every cell drawn; with `holes`, erased up to Riot's cap around a player standing at p. */
function floor(room, seed, p, holes) {
  const ink = I.newInk(seed, { cols: room.cols, rows: room.rows, cell: 30, solid: room.solid, walk: room.walk }, { ink: holes, start: p });
  if (!holes) return ink;
  const env = { player: { ...p, r: 11 }, noise: 1 };
  I.shush(ink, room.W / 2, room.H / 2, 4000, env);
  for (let t = 0; t < 14; t += 0.1) I.step(ink, 0.1, env);
  return ink;
}

/** Plays the attacks in `list` one after another on one player, each asked for as soon as the one before is over. */
function duel(room, seed, ink, start, phase, list) {
  const player = { x: start.x, y: start.y, r: 11 }, v = { x: 0, y: 0 }, pages = [], results = [];
  const env = { W: room.W, H: room.H, player, playerSpeed: 210, rng: new Rng(seed * 7 + phase), hpFrac: [1, 0.5, 0.2][phase - 1],
    free: (x, y) => I.isClearAt(ink, x, y), solid: (x, y) => I.isSolidAt(ink, x, y), hole: (x, y) => I.isHoleAt(ink, x, y), dash: null };
  const boss = newGhostwriter(env);
  Object.assign(boss, { phase, state: 'idle', t: 0, dur: 1e9, queue: [] });
  let t = 0, way = null, next = null, i = 0, r = null, stuck = 0;
  const hurt = (by) => results[results.length - 1].hurt.push(by);
  while (t < 40) {
    const asking = i < list.length && !r && (boss.state === 'idle' || boss.state === 'open');
    if (asking) {
      boss.state = 'idle'; boss.t = boss.dur = 1; boss.held = 0;
      boss.queue = [U.ghost.words.includes(list[i]) ? `write:${list[i]}` : list[i]];
    }
    else if (boss.state === 'idle') boss.t = 0;   // he only attacks when this test asks
    let events = stepAll([boss], DT, env);
    if (asking && boss.state === 'write') { boss.t = boss.dur; events = events.concat(stepAll([boss], DT, env)); }
    if (asking) {
      if (boss.cast === list[i]) {
        r = { what: list[i], at: t, from: { ...player }, way: boss.way, shots: null, hurt: [], overlap: pages.length > 0 };
        results.push(r); next = { way: boss.way.slice(), at: t + REACT }; i++; stuck = 0;
      } else {
        stuck += DT;
        if (boss.state === 'write') { boss.state = 'idle'; boss.letters = []; boss.under = false; }
        if (stuck > (results.length ? 8 : 0)) break;   // a first attack is refused at once (no way out from here); later ones wait for the pages
      }
    }
    for (const e of events) {
      if (e.type === 'hit') hurt(e.by);
      if (e.type === 'pages') for (const q of e.list) {
        pages.push({ ...q, by: e.by });
        // when would this page have reached a player who never moved? (the deadline of a wall or a spin)
        if (r) for (let s = 0; s < 6; s += 0.02) if (Math.hypot(q.x + q.vx * s - r.from.x, q.y + q.vy * s - r.from.y) < 20) { r.reach = Math.min(r.reach ?? 99, t - r.at + s); break; }
      }
      if (e.type === 'erase') I.erase(ink, e.shape, { player, keep: boss.keep, noise: 1 });
    }
    I.step(ink, DT, { player, keep: boss.keep, noise: ink.on ? 1 : 0 });
    if (next && t >= next.at) { way = next.way; next = null; }
    // walk: toward the next point of the way, getting up to speed as the game does; then stand
    while (way && way.length > 1 && Math.hypot(way[0].x - player.x, way[0].y - player.y) < 7) way.shift();
    let tx = 0, ty = 0;
    if (way) { const dx = way[0].x - player.x, dy = way[0].y - player.y, d = Math.hypot(dx, dy); if (d > 0.5) { const sp = way.length > 1 ? SPEED : Math.min(SPEED, d * 14); tx = (dx / d) * sp; ty = (dy / d) * sp; } }
    const k = 1 - Math.exp(-DT * 14);
    v.x += (tx - v.x) * k; v.y += (ty - v.y) * k; player.x += v.x * DT; player.y += v.y * DT;
    t += DT;
    if (ink.on && !I.isClearAt(ink, player.x, player.y) && r) hurt('hole');
    for (let j = pages.length - 1; j >= 0; j--) {
      const q = pages[j]; q.x += q.vx * DT; q.y += q.vy * DT;
      if (Math.hypot(q.x - player.x, q.y - player.y) < player.r + 9) { hurt(q.by); pages.splice(j, 1); }
      else if (q.x < -20 || q.y < -20 || q.x > room.W + 20 || q.y > room.H + 20 || I.isSolidAt(ink, q.x, q.y)) pages.splice(j, 1);
    }
    if (r) {
      if (r.what === 'circle' && t - r.at >= U.ghost.circleWarn && !r.checked) { r.checked = true; if (Math.hypot(player.x - r.from.x, player.y - r.from.y) <= U.ghost.circleR) hurt('circle'); }
      // a gap or a wedge must not open onto a hole before its pages are past
      const end = r.way[r.way.length - 1];
      if ((r.what === 'WALL' || r.what === 'SPIN') && t - r.at < Math.min(r.reach ?? 0, 4) + 0.3)
        for (let dx = -30; dx <= 30; dx += 15) for (let dy = -45; dy <= 45; dy += 15) if (I.isHoleAt(ink, Math.max(1, Math.min(room.W - 1, end.x + dx)), Math.max(1, Math.min(room.H - 1, end.y + dy)))) { r.opened = true; }
      if (r.opened) { hurt('hole by the safe spot'); r.opened = false; r.reach = 0; }
      if (!boss.cast && boss.state !== 'write') r = null;
    }
    if (i >= list.length && !r && !pages.length) break;
  }
  return results;
}

/** Warning time and, for one attack, the walk and what was left of the warning when the player got there. */
function measure(res) {
  const len = res.way.reduce((s, q, i) => (i ? s + Math.hypot(q.x - res.way[i - 1].x, q.y - res.way[i - 1].y) : 0), 0);
  const G = U.ghost, arrive = REACT + 0.07 + len / SPEED;
  const deadline = { RAIN: G.rainWarn, line: G.lineWarn, circle: G.circleWarn, rise: G.borrow * G.blow, swing: G.borrow * G.swingFrom, WALL: G.wallWarn, SPIN: G.spinWarn }[res.what];
  const pagesDue = res.what === 'WALL' || res.what === 'SPIN';
  return { len, warn: deadline, spare: len < 1 ? Infinity : (pagesDue ? res.reach ?? Infinity : deadline) - arrive };
}

function sweep(holes) {
  const stats = Object.fromEntries(ATTACKS.map((a) => [a, { tried: 0, cast: 0, warn: 0, walk: 0, spare: Infinity, hurt: [] }]));
  for (const shape of A.SHAPES) for (const size of Object.keys(SIZES)) for (let seed = 1; seed <= SEEDS; seed++) {
    const room = makeRoom(shape, size, seed), rng = new Rng(seed * 31 + shape.length), dry = floor(room, seed, { x: room.W / 2, y: room.H * 0.7 }, false);
    const spots = spotsIn(room, rng, dry, holes ? 6 : 10);
    spots.forEach((p, k) => {
      for (let phase = 1; phase <= 3; phase++) for (const what of ATTACKS) {
        if (holes && (k + phase) % 3) continue;   // a third of the pairs: making holes is the slow part
        const ink = floor(room, seed * 100 + k, p, holes);
        if (!canStand(ink, p.x, p.y)) continue;
        const s = stats[what]; s.tried++;
        const [res] = duel(room, seed, ink, p, phase, [what]);
        if (!res) continue;
        const m = measure(res);
        s.cast++; s.warn = m.warn; s.walk = Math.max(s.walk, m.len); s.spare = Math.min(s.spare, m.spare);
        if (res.hurt.length) s.hurt.push(`${shape} ${size} seed ${seed} phase ${phase} at ${p.x | 0},${p.y | 0}: ${res.hurt[0]}`);
      }
    });
  }
  return stats;
}

function report(t, stats) {
  t.diagnostic('attack | warning s | longest walk px | time to spare s | started / tried | hurt');
  for (const [what, s] of Object.entries(stats)) t.diagnostic([what, s.warn.toFixed(2), s.walk.toFixed(0), s.spare.toFixed(2), `${s.cast}/${s.tried}`, s.hurt.length].join(' | '));
  for (const [what, s] of Object.entries(stats)) {
    assert.deepEqual(s.hurt.slice(0, 3), [], `${what}: ${s.hurt.length} of ${s.cast}`);
    assert.ok(s.cast >= s.tried * 0.8, `${what}: started only ${s.cast} of ${s.tried}`);
  }
}

test('every Ghostwriter attack can be walked out of, from anywhere, in every room shape', (t) => report(t, sweep(false)));

test('the same with holes in the floor at Riot\'s cap: the way out never crosses one', (t) => report(t, sweep(true)));

test('the same while the pages of the attack before are still flying', (t) => {
  let pairs = 0, overlapped = 0, asked = 0;
  const bad = [];
  for (const shape of A.SHAPES) for (const size of Object.keys(SIZES)) for (let seed = 1; seed <= SEEDS; seed++) {
    const room = makeRoom(shape, size, seed), rng = new Rng(seed * 17 + shape.length);
    for (const p of spotsIn(room, rng, floor(room, seed, { x: room.W / 2, y: room.H * 0.7 }, false), 5)) {
      for (let phase = 1; phase <= 3; phase++) for (const first of ['WALL', 'SPIN']) for (const second of ATTACKS) {
        const res = duel(room, seed, floor(room, seed, p, false), p, phase, [first, second]);
        if (!res.length) continue;
        asked++;
        if (res.length === 2) { pairs++; if (res[1].overlap) overlapped++; }
        for (const r of res) if (r.hurt.length) bad.push(`${shape} ${size} seed ${seed} phase ${phase} at ${p.x | 0},${p.y | 0}, ${first} then ${second}: ${r.what} ${r.hurt[0]}`);
      }
    }
  }
  t.diagnostic(`${pairs} of ${asked} pairs started, ${overlapped} with pages still in the air, ${bad.length} hurt`);
  assert.deepEqual(bad.slice(0, 3), [], `${bad.length} of ${asked}`);
  assert.ok(pairs >= asked * 0.8 && overlapped > pairs * 0.2);
});

test('no safe spot is under the boss', () => {
  for (const size of Object.keys(SIZES)) for (let seed = 1; seed <= 6; seed++) {
    const room = makeRoom('scatter', size, seed), rng = new Rng(seed), ink = floor(room, seed, { x: room.W / 2, y: room.H * 0.7 }, false);
    const at = newGhostwriter({ W: room.W, H: room.H });
    for (const p of spotsIn(room, rng, ink, 12).concat({ x: at.x, y: at.y + 60 })) for (const what of ATTACKS) {
      const [res] = duel(room, seed, floor(room, seed, p, false), p, 3, [what]);
      if (!res) continue;
      const end = res.way[res.way.length - 1];
      assert.ok(!underBoss(at, end.x, end.y), `${what}: safe spot ${end.x | 0},${end.y | 0}`);
    }
  }
});
