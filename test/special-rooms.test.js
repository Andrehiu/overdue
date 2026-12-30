// The special rooms of 2.1 (src/specials/): each can be won, can be failed, always ends and has everything within walking reach.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SPECIALS } from '../src/specials/index.js';
import { SPECIAL_ROOMS, roomKind, roomGoal, specialTier, difficulty } from '../src/story.js';
import { chapterOf, BOOKS } from '../src/books.js';
import { lateSpawns } from '../src/specials/place.js';
import { play, room, reachable, SCREENS, SHAPES } from './helpers/special-harness.js';
import { keepOut, clearOf, nudge, HELP, PAGE, DROP, markerAt, ARROW, HOP, thin } from '../src/specials/place.js';
import { rescueSpot } from '../src/librarians.js';
import { landingSpot } from '../src/torn-pages.js';
import { Rng } from '../src/util.js';

test('special rooms: one in chapter 2 and one in chapter 4 of every book, a plain room away from the hard ones', () => {
  const want = BOOKS.flatMap((b) => [b.main[1], b.main[3]]).sort((a, b) => a - b);
  assert.deepEqual(Object.keys(SPECIAL_ROOMS).map(Number), want);
  for (const [wing, n] of Object.entries(SPECIAL_ROOMS).map(([w, r]) => [Number(w), r])) {
    assert.ok(n > 1, `wing ${wing}: never the first room`);
    assert.equal(roomKind(wing, n), 'normal', `wing ${wing} room ${n}`);
    for (const r of [n - 1, n, n + 1]) assert.equal(roomGoal(wing, r), 'clear', `wing ${wing}: room ${n} is next to a survive room`);
    assert.equal(specialTier(wing), chapterOf(wing) === 4 ? 2 : 1);
    assert.equal(difficulty(wing, n).kind, 'normal');
  }
});

test('fewer monsters only in Bail out of chapter 2, a quarter of them, and the room is still won', () => {
  for (const mod of SPECIALS) for (const tier of [1, 2]) assert.equal(room(mod, { seed: 1, tier }).s.crowd, mod.id === 'bail' && tier === 1 ? 0.75 : undefined, `${mod.id} tier ${tier}`);
  const list = Array.from({ length: 20 }, (_, i) => i);
  assert.deepEqual(thin(list), list);
  assert.deepEqual(thin(list, 0.75), list.filter((i) => i % 4 !== 0));
  assert.equal(play(SPECIALS.find((m) => m.id === 'bail'), { seed: 1, tier: 1 }).result, 'done');
});

for (const mod of SPECIALS) {
  test(`${mod.id}: the bot wins on 20 seeds, both chapters, on phones and iPad`, () => {
    for (const tier of [1, 2]) for (let seed = 1; seed <= 20; seed++) {
      const r = play(mod, { seed, tier, shape: SHAPES[seed % 3], screen: SCREENS[seed % SCREENS.length] });
      assert.equal(r.result, 'done', `tier ${tier} seed ${seed}: ${r.result} at ${r.t.toFixed(0)} s`);
      assert.ok(r.t < 75, `tier ${tier} seed ${seed} took ${r.t.toFixed(0)} s`);
    }
  });
  test(`${mod.id}: a perfect bot needs about 30-40 s, so a person needs 45-60`, () => {
    for (const tier of [1, 2]) {
      const t = [];
      for (let seed = 1; seed <= 20; seed++) t.push(play(mod, { seed, tier, shape: SHAPES[seed % 3], screen: SCREENS[seed % SCREENS.length] }).t);
      t.sort((a, b) => a - b);
      assert.ok(t[10] >= 30 && t[10] <= 40, `tier ${tier} median ${t[10].toFixed(1)} s (${t[0].toFixed(1)}-${t[19].toFixed(1)})`);
      assert.ok(t[0] >= 25 && t[19] <= 46, `tier ${tier} spread ${t[0].toFixed(1)}-${t[19].toFixed(1)} s`);
    }
  });
  test(`${mod.id}: standing still fails, and wandering always ends`, () => {
    for (const tier of [1, 2]) {
      const idle = play(mod, { seed: 3, tier }, () => null);
      assert.equal(idle.result, 'fail');
      assert.ok(idle.t >= 15 && idle.t <= 75, `idle ends at ${idle.t.toFixed(0)} s`);
      let a = 0;
      const wander = play(mod, { seed: 5, tier }, (s, c) => { a += 0.03; return { x: c.W / 2 + Math.cos(a) * c.W * 0.4, y: c.H / 2 + Math.sin(a * 1.7) * c.H * 0.4 }; });
      assert.ok(wander.result, 'ends');
    }
  });
  test(`${mod.id}: every spot can be walked to in every shape used`, () => {
    for (const shape of SHAPES) for (const screen of SCREENS) for (let seed = 1; seed <= 20; seed++) for (const tier of [1, 2]) {
      const { f, s } = room(mod, { seed, tier, shape, screen });
      const g = mod.goal(s);
      for (const p of mod.spots(s)) {
        if (['water', 'car', 'coupling', 'root', 'vine', 'gear', 'ink'].includes(p.kind)) continue;
        const at = p.kind === 'gap' ? { x: p.x, y: p.y } : p;
        assert.ok(reachable(f, at, p.reach || 24), `${shape} ${seed}: ${p.kind} at ${Math.round(p.x)},${Math.round(p.y)}`);
        assert.ok(p.x > 0 && p.x < f.W && p.y > 60 && p.y < f.H, `${p.kind} on screen, under the strip`);
      }
      assert.ok(g.of >= 3 && g.n === 0 && g.left >= 15 && g.left <= 75);
    }
  });
  test(`${mod.id}: reduced motion changes nothing in the rules, and a seed always builds the same room`, () => {
    const a = play(mod, { seed: 7, tier: 2 }), b = play(mod, { seed: 7, tier: 2 }, mod.bot, { motion: false });
    assert.equal(a.t, b.t);
    assert.deepEqual(room(mod, { seed: 9 }).s.f.spawn, room(mod, { seed: 9 }).s.f.spawn);
    assert.deepEqual(mod.spots(room(mod, { seed: 9 }).s), mod.spots(room(mod, { seed: 9 }).s));
  });
}

test('train: the couplings are beside the track the whole way, in every shape', () => {
  const mod = SPECIALS.find((m) => m.id === 'train');
  for (const shape of SHAPES) for (const screen of SCREENS) for (let seed = 1; seed <= 20; seed++) {
    const { f, s } = room(mod, { seed, shape, screen });
    assert.ok(s.lane > f.H * 0.28 && s.lane < f.H * 0.45, 'upper middle');
    for (let x = 30; x < f.W - 30; x += 30) assert.ok(reachable(f, { x, y: s.lane + 34 }, 20), `${shape} ${seed} x ${x}`);
  }
});

test("candles: a dash or a creaking board wakes something, and enough of it ends the room", () => {
  const mod = SPECIALS.find((m) => m.id === 'candles');
  const r = play(mod, { seed: 2 }, () => null, { heard: (t) => (Math.floor(t * 60) % 90 === 0 ? [{ kind: 'dash' }] : []) });
  assert.equal(r.result, 'fail');
  assert.equal(r.events.filter((e) => e.type === 'spawn').length, 5);
  assert.ok(r.t < 15);
  assert.equal(play(mod, { seed: 2 }, () => null, { heard: () => [{ kind: 'throw' }] }).events.filter((e) => e.type === 'spawn').length, 0);
});

/** "Don't wake it" step by step: `awake` = what the glue would say, `heard` = the noises of that step. */
function candleRoom(tier = 1) {
  const mod = SPECIALS.find((m) => m.id === 'candles'), { f, s } = room(mod, { seed: 2, tier }), player = { ...f.spawn };
  return { mod, s, player, step(secs, { awake = false, heard = [] } = {}) { const out = []; for (let i = 0; i < Math.max(1, Math.round(secs * 60)); i++) out.push(...mod.step(s, 1 / 60, { player, W: f.W, H: f.H, enemies: [], awake, heard: i ? [] : heard.map((kind) => ({ kind })), motion: true })); return out; } };
}
const wakes = (ev) => ev.filter((e) => e.type === 'spawn').length;

test('candles: a creak wakes something once; the fight wakes nothing more, whatever you do; then it is quiet again', () => {
  for (const tier of [1, 2]) {
    const r = candleRoom(tier), [b1, b2, b3] = r.s.boards, speed = () => r.mod.playerSpeed(r.s);
    r.step(1); assert.ok(speed() < 0.6);
    Object.assign(r.player, { x: b1.x, y: b1.y }); assert.equal(wakes(r.step(0)), 1); assert.equal(speed(), 1, 'full speed at once');
    assert.equal(wakes(r.step(3, { awake: true })), 0); assert.equal(speed(), 1);
    Object.assign(r.player, { x: b2.x, y: b2.y }); assert.equal(wakes(r.step(2, { awake: true, heard: ['dash', 'kill', 'throw', 'shhh'] })), 0, 'a board, a dash, a kill');
    assert.equal(wakes(r.step(0, { heard: ['kill', 'shhh', 'dash'] })), 0, 'the SHHH! or dash that beats the last one'); assert.ok(speed() < 0.6, 'quiet again');
    assert.equal(wakes(r.step(3)), 0, 'standing on the board from the fight'); assert.equal(r.s.woke, 1);
    Object.assign(r.player, { x: b3.x, y: b3.y }); assert.equal(wakes(r.step(0)), 1, 'the next board creaks as before');
  }
});

test('candles: a candle keeps its progress in a fight, the timer runs on, and the last wake still ends the room', () => {
  for (const tier of [1, 2]) {
    const r = candleRoom(tier), v = r.s.candles[0], at = { x: v.x, y: v.y }, away = { ...r.player };
    Object.assign(r.player, at); r.step(1); const k = v.k; assert.ok(k > 0.3 && k < 1);
    r.step(4, { awake: true }); assert.equal(v.k, k, 'not lit during the fight'); Object.assign(r.player, away); r.step(4, { awake: true }); assert.equal(v.k, k, 'and not lost'); assert.ok(r.s.t > 8.9);
    let ev = []; for (let i = 0; i < 10 && !r.s.over; i++) { ev.push(...r.step(0, { heard: ['dash'] })); if (!r.s.over) ev.push(...r.step(2, { awake: true }), ...r.step(1)); }
    assert.equal(wakes(ev), tier === 1 ? 5 : 4); assert.equal(ev.at(-1).type, 'fail');
    const slow = candleRoom(tier); assert.equal(slow.step(75, { awake: true }).at(-1).type, 'fail', 'one that never goes away: the timer still ends the room');
  }
});

test('a trapped librarian, a torn page and a dropped heart never lie on what a room is about: 50 seeds a room, every shape and screen', () => {
  for (const mod of SPECIALS) for (let seed = 1; seed <= 50; seed++) for (const screen of SCREENS) for (const shape of SHAPES) {
    const tier = 1 + (seed % 2), { f, s, arena } = room(mod, { seed, tier, shape, screen }), shapes = keepOut(mod, s), at = `${mod.id} ${shape} ${screen.toFixed(2)} seed ${seed}`;
    const spot = rescueSpot(seed, { W: f.W, H: f.H, player: f.spawn, free: (x, y) => !f.solid(x, y) && clearOf(shapes, x, y, HELP) });
    assert.ok(spot && clearOf(shapes, spot.x, spot.y, HELP), `${at}: no clear place for the trapped librarian and the HELP! sign`);
    const page = landingSpot({ walk: arena.walk || arena.solid, cols: f.cols, rows: f.rows, cell: f.cell, x: f.spawn.x, y: f.spawn.y, rng: new Rng(seed), clear: (x, y) => clearOf(shapes, x, y, PAGE) });
    assert.ok(clearOf(shapes, page.x, page.y, PAGE), `${at}: the page lies on something`);
    for (const p of shapes) {
      const d = nudge(f, shapes, p.x, p.y, DROP);
      assert.ok(clearOf(shapes, d.x, d.y, DROP) && !f.solid(d.x, d.y), `${at}: a heart dropped on ${Math.round(p.x)},${Math.round(p.y)} stays there`);
    }
  }
});

test('the arrow sits on the next goal of every room, on screen and off the HUD, and goes when the room is over', () => {
  for (const mod of SPECIALS) for (const screen of SCREENS) for (const tier of [1, 2]) {
    const { f, s } = room(mod, { seed: 3, tier, shape: SHAPES[0], screen }), p = { ...f.spawn }, seen = new Set(), k = 2.2; let missing = 0, frames = 0;
    for (let i = 0; i < 80 * 30 && !s.over; i++) {
      const c = { player: p, W: f.W, H: f.H, noise: 0, solid: f.solid, wet: () => false, enemies: [], books: [], heard: [], motion: true }, to = mod.bot(s, c), d = Math.hypot(to.x - p.x, to.y - p.y), v = 210 * (mod.playerSpeed?.(s, p.x, p.y) ?? 1) / 30;
      if (d > 1) { p.x += (to.x - p.x) / d * Math.min(d, v); p.y += (to.y - p.y) / d * Math.min(d, v); }
      for (const e of mod.step(s, 1 / 30, c)) if (e.type === 'push') { p.x += e.dx; p.y += e.dy; }
      if (s.over) break;
      const m = markerAt(mod, s, f.W, f.H, k), g = mod.goal(s); frames++;
      if (!m) { missing++; assert.ok(mod.id === 'train' && !mod.spots(s).some((q) => q.state === 'next' && q.x < f.W + 17), `${mod.id}: no arrow though the goal can be seen`); continue; }
      seen.add(g.n);
      assert.ok(m.spot.state === 'next' || m.spot.kind === 'brake', `${mod.id}: ${m.spot.kind} is ${m.spot.state}`);
      if (mod.id !== 'train') assert.ok(Math.hypot(m.spot.x - g.x, m.spot.y - g.y) < 45, `${mod.id}: arrow on ${m.spot.kind}, ${Math.round(Math.hypot(m.spot.x - g.x, m.spot.y - g.y))} px from the goal`);
      const [y0, y1] = m.dir > 0 ? [m.y - (ARROW + HOP) * k, m.y] : [m.y, m.y + (ARROW + HOP) * k];
      assert.ok(y0 >= 95 && y1 <= f.H && m.x >= 10 * k && m.x <= f.W - 10 * k, `${mod.id}: arrow at ${Math.round(m.x)}, ${Math.round(y0)}..${Math.round(y1)}`);
    }
    assert.ok(s.over && seen.size === mod.goal(s).of, `${mod.id}: an arrow for each of its goals (${[...seen]})`);
    assert.equal(markerAt(mod, s, f.W, f.H, k), null, `${mod.id}: gone when the room is over`);
    assert.ok(missing < frames * (mod.id === 'train' ? 0.7 : 0.001));
  }
});

test('every special room has a rule of 2 to 4 words for the line under its timer', () => {
  for (const m of SPECIALS) for (const rule of [m.rule, m.fightRule ?? m.rule]) { const n = rule.split(' ').length; assert.ok(n >= 2 && n <= 4 && rule.length <= 26, `${m.id}: ${rule}`); }
});

test("a failed quiet room's monsters come in spread out, never all at once", () => {
  const out = lateSpawns(Array.from({ length: 47 }, (_, i) => ({ type: 'bunny', t: (i / 47) * 8 })), 20, 35);
  assert.equal(out.length, 47);
  assert.ok(out[0].t >= 21 && out[46].t > 50);
  assert.ok(out.filter((s) => s.t < 26).length <= 8, 'few in the first 5 s');
  const together = lateSpawns([{ t: 0 }, { t: 0 }, { t: 0 }], 0, 30);
  assert.deepEqual(together.map((s) => s.t), [1, 11, 21]);
});
