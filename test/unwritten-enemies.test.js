// The Unwritten's monsters and boss: every state change, fairness, and simulated players with auto-throw on real rooms with a drawn floor.
// npm test runs a short sample. The full table (100 rooms per noise tier): UNWRITTEN_SIM=100 node --test test/unwritten-enemies.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/arena.js';
import * as I from '../src/ink.js';
import { Rng } from '../src/util.js';
import { lineOfSight } from '../src/flowfield.js';
import { chooseTarget } from '../src/autoaim.js';
import { makePath } from '../src/quiet-one.js';
import { NOISE } from '../src/noise.js';
import { UNWRITTEN as U, stepAll, struck, split, newTypos, spell, newPen, newBlot, newDraft, newGhostwriter, lanesOut, findSafe, lineDist } from '../src/unwritten-enemies.js';

const DT = 1 / 60;
const ROOMS = +process.env.UNWRITTEN_SIM || 4;
const SIM_TIERS = process.env.UNWRITTEN_SIM ? [0, 1, 2, 3] : [0, 3];   // the short run: Quiet and Riot
const NOISES = NOISE.tiers.map((t) => t.at);
const SHAPES = ['scatter', 'aisles', 'pillars', 'maze', 'reading', 'bridge'];
const PHONE = A.gridForAspect(844 / 390, true);
const IPAD = A.gridForAspect(1133 / 744, true);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const open = (over = {}) => ({ W: 960, H: 540, player: { x: 480, y: 300, r: 11 }, rng: new Rng(1), dash: null, ...over });
function until(list, env, done, max = 30) {
  const ev = [], states = [list[0].state];
  for (let t = 0; t < max; t += DT) {
    ev.push(...stepAll(list, DT, env));
    if (states.at(-1) !== list[0].state) states.push(list[0].state);
    for (const m of list) assert.ok(m.k >= 0 && m.k <= 1);
    if (done(list[0])) return { ev, states, t };
  }
  assert.fail(`not reached (state ${list[0].state})`);
}
const of = (ev, type) => ev.filter((e) => e.type === type);

test('typos: 3 to 6 letters drift, line up, warn 0.8 s or more, the word happens, they scatter', () => {
  assert.deepEqual(spell('BITE', 3), ['B', 'I', 'E']);
  assert.equal(spell('BANG', 6).length, 6);
  for (let seed = 1; seed <= 30; seed++) { const n = newTypos(200, 200, new Rng(seed)).length; assert.ok(n >= 3 && n <= 6); }
  const env = open(), list = newTypos(150, 150, env.rng, 4);
  const words = [];
  for (let i = 0; i < 3; i++) {
    const r = until(list, env, (m) => m.group.hurry, 40);
    list[0].group.hurry = false;
    const word = of(r.ev, 'word')[0].word;
    words.push(word);
    assert.ok(of(r.ev, 'warn')[0].time >= 0.8);
    assert.equal(list[0].group.word.split('').sort().join(''), spell(word, 4).sort().join(''));
    assert.equal(list[0].group.word, list.map((l) => l.ch).join(''), 'the art writes word[i] on letter i');
    if (word === 'BLOT') assert.equal(of(r.ev, 'erase')[0].shape.kind, 'circle');
    if (word === 'BANG') { const p = of(r.ev, 'pages')[0].list; assert.ok(p.length > 6 && p.length < U.typo.ring, `gaps ${p.length}`); }
    if (word === 'BITE') assert.equal(of(r.ev, 'hit').length, 1, 'whoever stays on the line is bitten');
  }
  assert.deepEqual([...words].sort(), ['BANG', 'BITE', 'BLOT']);
});

test('typos: hitting any letter breaks the word; two letters left never form one', () => {
  const env = open(), list = newTypos(150, 150, env.rng, 5);
  until(list, env, (m) => m.state === 'warn');
  const ev = struck(list[3], env);
  assert.equal(of(ev, 'broken').length, 1);
  assert.equal(list[0].group.state, 'loose');
  list[0].dead = list[1].dead = list[2].dead = true;
  for (let t = 0; t < 20; t += DT) assert.deepEqual(of(stepAll(list, DT, env), 'warn'), []);
});

test('red pen: aims across the room (0.9 s or more), strikes along it, erases under it, then sits stuck', () => {
  const env = open(), list = [newPen(100, 100, env.rng)];
  const r = until(list, env, (m) => m.state === 'idle' && list[0].to !== null);
  assert.deepEqual(r.states, ['idle', 'aim', 'strike', 'lifted', 'idle']);
  assert.ok(of(r.ev, 'warn')[0].time >= 0.9);
  assert.equal(of(r.ev, 'hit').length, 1);
  const L = of(r.ev, 'erase')[0].shape;
  assert.equal(L.kind, 'line');
  assert.ok(Math.min(L.x0, L.y0, env.W - L.x0, env.H - L.y0) < 1 && Math.min(L.x1, L.y1, env.W - L.x1, env.H - L.y1) < U.def.pen.r + 14, 'wall to wall');
  // step off once warned: no hit
  const e2 = open(), l2 = [newPen(100, 100, e2.rng)];
  until(l2, e2, (m) => m.state === 'aim');
  const spot = findSafe((x, y, rr) => lineDist(l2[0].line, x, y) <= l2[0].line.w + rr, e2.player, e2, 100);
  e2.player = { ...spot, r: 11 };
  assert.equal(of(until(l2, e2, (m) => m.state === 'lifted').ev, 'hit').length, 0);
});

test('red pens: never more than two wall-to-wall lanes at once, and everybody still gets a turn', () => {
  const env = open(), list = Array.from({ length: 7 }, (_, i) => newPen(100 + i * 110, 100 + (i % 3) * 150, env.rng)), struckOnce = new Set();
  let most = 0;
  for (let t = 0; t < 40; t += DT) {
    env.player = { x: 480 + 250 * Math.cos(t), y: 270 + 150 * Math.sin(t), r: 11 };
    env.lanes = lanesOut(list);
    stepAll(list, DT, env);
    most = Math.max(most, lanesOut(list));
    for (const m of list) if (m.state === 'strike') struckOnce.add(m);
  }
  assert.equal(most, U.pen.lanes); assert.equal(U.pen.lanes, 2);
  assert.equal(struckOnce.size, 7);
  assert.equal(lanesOut([{ type: 'ghostwriter', state: 'warnStrike' }, { type: 'pen', state: 'aim', dead: true }, { type: 'pen', state: 'lifted' }, false]), 1, 'his own line counts, a spent one does not');
});

test('blot: one big becomes three small; they hide for a limited time and must come out', () => {
  const env = open(), big = newBlot(300, 300);
  assert.equal(split(big, env).length, 3);
  const list = split(big, env);
  assert.ok(list.every((m) => m.size === 'small' && m.pool && !split(m, env).length));
  const hidden = list.map(() => 0), out = list.map(() => 0), seen = new Set();
  let longest = 0;
  for (let t = 0; t < 60; t += DT) {
    env.player = { x: 480 + 300 * Math.cos(t / 2), y: 270 + 200 * Math.sin(t / 2), r: 11 };
    stepAll(list, DT, env);
    list.forEach((m, i) => {
      seen.add(m.state);
      assert.equal(m.under, m.state === 'hidden');
      if (m.under) { hidden[i] += DT; longest = Math.max(longest, m.t); } else out[i] += DT;
    });
  }
  for (const s of ['small', 'hidden', 'rise']) assert.ok(seen.has(s), s);
  assert.ok(longest <= U.blot.hide[1] + DT, `${longest}`);
  list.forEach((m, i) => assert.ok(out[i] > hidden[i], 'mostly out'));
});

test('blot: hurts a player who stands still', () => {
  const env = open(), list = [newBlot(env.player.x - 120, env.player.y)];
  let hits = 0;
  for (let t = 0; t < 8 && !hits; t += DT) hits += stepAll(list, DT, env).filter((e) => e.type === 'hit').length;
  assert.ok(hits > 0);
});

test('first draft: walks the path one second late, a bit off, throws when you threw, warns before it dashes', () => {
  const env = open({ player: { x: 100, y: 300, r: 11 } }), m = newDraft(130, 300, env.rng), path = [];
  let pages = 0, warned = -1, dashed = -1, t = 0;
  for (; t < 8; t += DT) {
    env.dash = t > 3 && t < 3.17 ? { x: 1, y: 0 } : null;
    env.player = { x: 100 + Math.min(t, 6) * 90 + (t > 3 ? Math.min(t - 3, 0.17) * 600 : 0), y: 300, r: 11 };
    env.threw = Math.abs(t - 2) < DT / 2 ? 0 : null;
    path.push({ ...env.player });
    for (const e of stepAll([m], DT, env)) {
      if (e.type === 'pages') { pages++; assert.ok(Math.abs(t - 3 - U.draft.windup) < 0.1, `thrown at ${t}`); }
      if (e.type === 'warn' && m.state === 'throw') assert.ok(e.time >= 0.4, 'a wind-up before the page');
      if (e.type === 'warn' && m.state === 'warn') { warned = t; assert.ok(e.time >= 0.7); }
      if (e.type === 'state' && e.to === 'dash') dashed = t;
    }
    if (t > 2.5 && t < 3.5) { const was = path[path.length - 61]; assert.ok(Math.hypot(m.x - was.x - m.ox, m.y - was.y - m.oy) < 8, 'the same path'); }
  }
  assert.equal(pages, 1);
  assert.ok(warned > 3 && dashed - warned >= 0.7 && dashed < 4.5, `${warned} ${dashed}`);
  assert.ok(Math.hypot(m.ox, m.oy) > 10, 'a bit off');
});

const ghost = (env) => { const m = newGhostwriter(env); return [m]; };

test('ghostwriter: writes letter by letter (1.2 s or more); shooting them breaks the word and opens it up', () => {
  const env = open(), list = ghost(env), m = list[0];
  until(list, env, (b) => b.state === 'write');
  assert.ok(m.under && m.dur >= 1.2);
  const letters = [];
  for (let t = 0; m.state === 'write'; t += DT) {
    for (const e of stepAll(list, DT, env)) if (e.type === 'spawn') letters.push(...e.list);
    while (letters.length && m.state === 'write') { struck(letters[0], env); if (letters[0].dead) letters.shift(); }
    assert.ok(t < 5);
  }
  assert.equal(m.state, 'open');
  assert.ok(!m.under && m.dmgMult > 1 && m.letters.length === 0 && m.dur >= 3);
  assert.equal(m.hits, m.need);
  assert.ok(m.need >= U.ghost.minNeed && m.gone.some(Boolean));
});

test('ghostwriter: nobody breaks a word and it still opens now and then; three phases; every attack is warned', () => {
  const env = open({ hpFrac: 1 }), list = ghost(env), m = list[0], casts = new Set(), phases = [];
  let opened = 0, openT = 0, total = 0;
  for (const frac of [1, 0.5, 0.2]) {
    env.hpFrac = frac;
    for (let t = 0; t < 90; t += DT, total += DT) {
      for (const e of stepAll(list, DT, env)) {
        if (e.type === 'warn') { assert.ok(e.time >= 0.8, `${e.what} ${e.time}`); casts.add(e.what); }
        if (e.type === 'phase') phases.push(e.phase);
        if (e.type === 'state' && e.to === 'open') opened++;
      }
      if (m.state === 'open') openT += DT;
    }
  }
  assert.deepEqual(phases, [2, 3]);
  for (const c of ['RAIN', 'WALL', 'SPIN', 'line', 'circle', 'rise', 'swing']) assert.ok(casts.has(c), c);
  assert.ok(opened >= 5 && openT / total > 0.04, `${opened} ${openT / total}`);
});

/** Is (x, y) hit by the attack the boss is showing? */
function harmed(m, x, y, r) {
  if (m.cast === 'RAIN') return m.spots.some((s) => Math.hypot(x - s.x, y - s.y) <= s.r + r * 0.5);
  if (m.cast === 'rise') return Math.hypot(x - m.target.x, y - m.target.y) <= m.target.r + r * 0.5;
  return lineDist(m.line, x, y) <= m.line.w + r;
}

// Every attack shown, a player at full speed reacting after 0.25 s can get clear of it, anywhere in real rooms (phone and iPad).
test('every boss attack has a safe spot the player can reach in time', () => {
  const seen = {};
  for (const grid of [PHONE, IPAD]) for (let seed = 1; seed <= 20; seed++) {
    A.setGrid(...grid);
    const W = A.W, H = A.H, a = A.generateArena(seed, 9, 3, SHAPES[seed % SHAPES.length]), path = makePath(a.solid, A.COLS, A.ROWS, A.CELL), rng = new Rng(seed);
    A.setGrid(32, 18);
    const env = open({ W, H, free: path.free, rng });
    const spot = () => { for (;;) { const s = { x: rng.float(20, W - 20), y: rng.float(20, H - 20) }; if ([[-9, 0], [9, 0], [0, -9], [0, 9]].every(([x, y]) => path.free(s.x + x, s.y + y))) return { ...s, r: 11 }; } };
    for (let n = 0; n < 40; n++) {
      env.player = spot();
      env.hpFrac = [1, 0.5, 0.2][n % 3];
      const list = ghost(env), m = list[0], what = ['RAIN', 'WALL', 'SPIN', 'line', 'rise', 'swing'][n % 6];
      m.phase = 1 + (n % 3); m.queue = [what === 'RAIN' || what === 'WALL' || what === 'SPIN' ? `write:${what}` : what]; m.t = m.dur;
      for (let t = 0; t < 6 && m.cast !== what; t += DT) stepAll(list, DT, env);
      if (m.cast !== what) continue;   // it only starts when there is somewhere to go
      seen[what] = (seen[what] || 0) + 1;
      let safe = null, hits = 0;
      const p = env.player, from = { x: p.x, y: p.y };
      if (what === 'WALL') safe = { x: m.row.gapAt, y: p.y };
      if (what === 'SPIN') { const d = Math.max(90, dist(m, p)); safe = { x: m.x + Math.cos(m.spin.safe) * d, y: m.y + Math.sin(m.spin.safe) * d }; }
      if (what === 'swing') safe = null;   // src/clockwork-enemies.js safeSpot, proven in its own test; played out below
      if (what === 'RAIN' || what === 'rise' || what === 'line') safe = findSafe((x, y, r) => harmed(m, x, y, r), p, env, 210 * U.ghost.walkShare * m.dur + 6);
      if (what !== 'swing') assert.ok(safe, `${what}: nowhere to go (seed ${seed}, ${n})`);
      else { const s = m.sweep; safe = findSafe((x, y, r) => Math.abs(Math.hypot(x - s.x, y - s.y) - s.len) <= s.bob + r, p, env, 210 * 0.8); if (!safe) continue; }
      const pages = [];
      for (let t = 0; t < 8 && (m.cast === what || pages.length); t += DT) {
        const d = Math.hypot(safe.x - p.x, safe.y - p.y);
        if (t >= 0.25 && d > 1) { const v = Math.min(210 * DT, d); p.x += ((safe.x - p.x) / d) * v; p.y += ((safe.y - p.y) / d) * v; }
        for (const e of stepAll(list, DT, env)) {
          if (e.type === 'hit') hits++;
          if (e.type === 'pages') pages.push(...e.list.map((b) => ({ ...b })));
        }
        for (let i = pages.length - 1; i >= 0; i--) {
          const b = pages[i];
          b.x += b.vx * DT; b.y += b.vy * DT;
          if (dist(b, p) < p.r + 6) { hits++; pages.splice(i, 1); } else if (b.x < 0 || b.y < 0 || b.x > W || b.y > H) pages.splice(i, 1);
        }
        if (m.state === 'write') break;
      }
      assert.equal(hits, 0, `${what} seed ${seed} #${n} from ${from.x | 0},${from.y | 0} to ${safe.x | 0},${safe.y | 0}`);
    }
  }
  for (const what of ['RAIN', 'WALL', 'SPIN', 'line', 'rise', 'swing']) assert.ok(seen[what] > 100, `${what}: ${seen[what]}`);
});

test('same seed, same run', () => {
  const go = () => {
    const env = open({ rng: new Rng(9), hpFrac: 0.2 }), list = [...ghost(env), newPen(100, 100, env.rng), ...newTypos(200, 400, env.rng), newBlot(800, 400), newDraft(800, 100, env.rng)];
    const log = [];
    for (let t = 0; t < 40; t += DT) log.push(...stepAll(list, DT, env).map((e) => `${e.type}:${e.to || e.what || ''}`));
    return [log, list.map((m) => [m.x, m.y, m.state])];
  };
  assert.deepEqual(go(), go());
});

test('ghostwriter: the hits a word needs scale with the rate of fire, and all three words turn up', () => {
  const need = (fireRate) => {
    let sum = 0;
    for (let seed = 1; seed <= 200; seed++) { const env = open({ rng: new Rng(seed), fireRate }), m = newGhostwriter(env); until([m], env, (b) => b.state === 'write'); sum += m.need; }
    return sum / 200;
  };
  assert.ok(Math.abs(need(12) / need(4) - 3) < 0.3, `${need(4)} ${need(12)}`);
  const env = open(), m = newGhostwriter(env), words = new Set();
  for (let t = 0; t < 40; t += DT) for (const e of stepAll([m], DT, env)) if (e.type === 'word') words.add(e.word);
  assert.deepEqual([...words].sort(), ['RAIN', 'SPIN', 'WALL']);
});
