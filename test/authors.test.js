// 2.1: the rogue authors' attacks (src/authors/). Fair warning, a dodge from anywhere in the room, a clean end.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setGrid, gridForAspect, generateArena, isSolidPx, SHAPES, WATER_SHAPES, HULL_SHAPE, CELL, W, H } from '../src/arena.js';
import { Rng, pushCircleOutOfRect } from '../src/util.js';
import { calm } from '../src/authors/common.js';
import night, { NIGHT, stampRadius } from '../src/authors/author-night.js';
import sunken, { SUNKEN } from '../src/authors/author-sunken.js';
import horror, { HORROR } from '../src/authors/author-horror.js';
import western, { WESTERN, shotLine } from '../src/authors/author-western.js';

const KINDS = [night, sunken, horror, western];
const DT = 1 / 120, SPEED = 210, PR = 13, REACT = 0.2;

const context = (arena, player, boss) => ({ x: boss.x, y: boss.y, r: 40, W, H, player, rng: new Rng(1), tier: 3, noise: 3, phase: 3,
  solid: (x, y) => isSolidPx(arena.solid, x, y), blocked: (x, y) => isSolidPx(arena.walk || arena.solid, x, y), wet: () => false, books: [] });

/** How far the player is from being hit by a mark (negative = it would catch them). */
function clearance(m, x, y) {
  if (['wake', 'puddle', 'splashed', 'stamped', 'heard', 'fired'].includes(m.type)) return 999;
  if (m.type === 'shot') {
    const dx = m.x2 - m.x, dy = m.y2 - m.y, t = Math.max(0, Math.min(1, ((x - m.x) * dx + (y - m.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - m.x - dx * t, y - m.y - dy * t) - (m.w / 2 + PR);
  }
  return Math.hypot(x - m.x, y - m.y) - (m.r + PR - 4);
}

function move(arena, p, dx, dy, d) {
  const q = { x: p.x, y: p.y };
  for (let i = 0; i < 4; i++) {
    q.x += dx * d / 4; q.y += dy * d / 4;
    for (const r of arena.wrects || arena.rects) pushCircleOutOfRect(q, PR, r);
    q.x = Math.max(PR, Math.min(W - PR, q.x)); q.y = Math.max(PR, Math.min(H - PR, q.y));
  }
  return q;
}

const DIRS = [[0, 0], ...Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8), Math.sin(i * Math.PI / 8)])];
/** A player who sees the marks REACT seconds late and then walks (no dash) to the safest place. */
function fight(rules, arena, start, boss) {
  const au = rules.create(), player = { x: start.x, y: start.y, r: PR }, b = { ...boss }, seen = new Map();
  let t = 0, dir = [0, 0], next = 0, warnedAt = null;
  rules.heard?.(au, 'throw', player.x, player.y);
  rules.start(au, context(arena, player, b));
  const hits = [], early = [];
  while (au.move !== 'idle' && t < 8) {
    if (rules === horror && Math.abs((t % 0.25)) < DT) rules.heard(au, 'throw', player.x, player.y);   // still throwing at it
    const danger = au.marks.filter((m) => clearance(m, -9999, -9999) !== 999);
    if (danger.length && warnedAt === null) warnedAt = t;
    if (t >= next && warnedAt !== null && t - warnedAt >= REACT) {
      next = t + 0.05;
      let best = -Infinity;
      for (const d of DIRS) {   // two legs, so a shelf corner can be walked round
        const q = move(arena, player, d[0], d[1], SPEED * 0.25);
        for (const e of DIRS) {
          const z = move(arena, q, e[0], e[1], SPEED * 0.3);
          const score = Math.min(40, ...danger.map((m) => clearance(m, z.x, z.y))) + 0.3 * Math.min(20, ...danger.map((m) => clearance(m, q.x, q.y)))
            + (d[0] === dir[0] && d[1] === dir[1] ? 0.5 : 0);
          if (score > best) { best = score; dir = d; }
        }
      }
    }
    Object.assign(player, move(arena, player, dir[0], dir[1], SPEED * DT));
    for (const v of rules.step(au, DT, context(arena, player, b))) {
      if (v.type === 'move') { b.x = v.x; b.y = v.y; }
      if (v.type === 'hit') hits.push(v);
      if (v.type === 'pages' && au.marks[0]?.type === 'shot' && clearance(au.marks[0], player.x, player.y) < 0) hits.push(v);
    }
    for (const m of au.marks) if (!seen.has(m)) seen.set(m, t);
    t += DT;
  }
  return { hits, early, au, t, seen };
}

/** The greedy player above can walk itself into a dead end, so a failed start is searched properly: is there ANY walk that isn't hit? */
function escapeExists(rules, arena, start, boss) {
  const au = rules.create(), player = { x: start.x, y: start.y, r: PR }, ACT = 18;   // 0.15 s per choice
  rules.heard?.(au, 'throw', player.x, player.y);
  rules.start(au, context(arena, player, boss));
  let beam = [{ au, player, b: { ...boss }, score: 0 }];
  for (let turn = 0; turn < 50 && beam.length; turn++) {
    const next = new Map();
    for (const node of beam) for (const d of turn === 0 ? [[0, 0]] : DIRS) {
      const n = { au: structuredClone(node.au), player: { ...node.player }, b: { ...node.b } };
      let hit = false;
      for (let i = 0; i < ACT && !hit && n.au.move !== 'idle'; i++) {
        Object.assign(n.player, move(arena, n.player, d[0], d[1], SPEED * DT));
        for (const v of rules.step(n.au, DT, context(arena, n.player, n.b))) {
          if (v.type === 'move') { n.b.x = v.x; n.b.y = v.y; }
          if (v.type === 'hit') hit = true;
        }
      }
      if (hit) continue;
      if (n.au.move === 'idle') return true;
      n.score = Math.min(60, ...n.au.marks.map((m) => clearance(m, n.player.x, n.player.y)));
      const key = `${Math.round(n.player.x / 12)},${Math.round(n.player.y / 12)}`;
      if (!next.has(key) || next.get(key).score < n.score) next.set(key, n);
    }
    beam = [...next.values()].sort((a, b) => b.score - a.score).slice(0, 80);
  }
  return false;
}

const rooms = () => {
  const out = [];
  for (const aspect of [4 / 3, 2.16]) for (const shape of [...SHAPES, ...WATER_SHAPES, HULL_SHAPE]) out.push({ aspect, shape });
  return out;
};

for (const rules of KINDS) {
  test(`${rules.kind}: a walking player can dodge it from anywhere, in every room shape`, () => {
    const bad = [];
    for (const { aspect, shape } of rooms()) {
      setGrid(...gridForAspect(aspect, true));
      const arena = generateArena(7, 9, 6, shape);
      for (let y = 1; y < H / CELL; y += 4) for (let x = 1; x < W / CELL; x += 4) {
        const start = { x: x * CELL + CELL / 2, y: y * CELL + CELL / 2 };
        if (isSolidPx(arena.walk || arena.solid, start.x, start.y)) continue;
        const r = fight(rules, arena, start, { x: W / 2, y: 130 });
        if (r.hits.length && !(rules !== western && escapeExists(rules, arena, start, { x: W / 2, y: 130 }))) bad.push(`${shape} ${aspect.toFixed(2)} ${x},${y}`);
        assert.equal(r.au.move, 'idle', 'the attack ends');
        assert.equal(r.au.marks.length, 0);
        assert.equal(r.au.under, false);
      }
    }
    assert.deepEqual(bad, []);
  });

  test(`${rules.kind}: standing still is punished, never sooner than 0.6 s after the warning`, () => {
    setGrid(...gridForAspect(2.16, true));
    const arena = { solid: new Uint8Array(4000), rects: [] }, au = rules.create(), player = { x: W / 2, y: H - 80, r: PR };
    rules.heard?.(au, 'throw', player.x, player.y);
    rules.start(au, context(arena, player, { x: W / 2, y: 130 }));
    let t = 0, shown = null, hit = null;
    while (au.move !== 'idle' && t < 8) {
      const ev = rules.step(au, DT, context(arena, player, { x: W / 2, y: 130 }));
      t += DT;
      if (shown === null && au.marks.some((m) => clearance(m, player.x, player.y) < 0)) shown = t;
      if (hit === null && ev.some((v) => v.type === 'hit' || v.type === 'pages')) hit = t;
    }
    assert.notEqual(shown, null, 'a mark was on the player');
    assert.notEqual(hit, null, 'it lands on a player who does not move');
    assert.ok(hit - shown >= 0.6 - DT, `${(hit - shown).toFixed(2)} s of warning`);
  });

  test(`${rules.kind}: cancelled mid-attack it leaves nothing behind`, () => {
    setGrid(...gridForAspect(2.16, true));
    const arena = { solid: new Uint8Array(4000), rects: [] }, player = { x: 200, y: 400, r: PR }, au = rules.create();
    rules.start(au, context(arena, player, { x: 500, y: 130 }));
    for (let i = 0; i < 100; i++) rules.step(au, DT, context(arena, player, { x: 500, y: 130 }));
    calm(au);
    assert.deepEqual([au.move, au.marks.length, au.under, au.stun], ['idle', 0, false, 0]);
  });
}

test('night: three stamps 0.45 s apart, wider when the room is Rowdy or a Riot', () => {
  assert.deepEqual([NIGHT.stamps, NIGHT.gap], [3, 0.45]);
  assert.ok(NIGHT.warn >= 0.6);
  assert.ok(stampRadius(0) < stampRadius(2) && stampRadius(2) < stampRadius(3));
});

test('sunken: under water it can\'t be hit, and flooded floor makes the splash wider', () => {
  setGrid(...gridForAspect(2.16, true));
  const arena = { solid: new Uint8Array(4000), rects: [] }, player = { x: 300, y: 400, r: PR };
  for (const wet of [false, true]) {
    const au = sunken.create(), c = () => ({ ...context(arena, player, { x: 500, y: 130 }), wet: () => wet });
    sunken.start(au, c());
    let under = false;
    while (au.move !== 'idle' && !au.marks.some((m) => m.type === 'splash')) { sunken.step(au, DT, c()); under ||= au.under; }
    assert.ok(under);
    assert.equal(au.marks[0].r, wet ? SUNKEN.wetR : SUNKEN.r);
  }
});

test('horror: SHHH! fools it, so it snaps at nothing', () => {
  setGrid(...gridForAspect(2.16, true));
  const arena = { solid: new Uint8Array(4000), rects: [] }, player = { x: 300, y: 400, r: PR }, au = horror.create(), c = () => context(arena, player, { x: 500, y: 130 });
  horror.start(au, c());
  horror.step(au, DT, c());
  horror.heard(au, 'shhh', 300, 400);
  const ev = [];
  while (au.move !== 'idle') ev.push(...horror.step(au, DT, c()));
  assert.ok(!ev.some((v) => v.type === 'hit' || v.type === 'move'));
  assert.ok(HORROR.locked >= 0.6);
});

test('western: the line stops at the first shelf', () => {
  setGrid(...gridForAspect(2.16, true));
  assert.ok(WESTERN.warn - WESTERN.aim >= 0.6);
  const shelf = { x: 300, y: 0, w: 30, h: H };
  const c = { x: 100, y: 200, W, H, solid: (x) => x >= shelf.x && x < shelf.x + shelf.w };
  assert.ok(shotLine(c, 0).x2 < shelf.x);
  assert.ok(shotLine({ ...c, x: 310 }, 0).x >= shelf.x + shelf.w);   // hovering over a shelf: the shot starts past it
});
