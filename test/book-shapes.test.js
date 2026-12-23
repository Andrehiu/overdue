// The rooms of books 3 to 7: every new shape on every screen size, dense and sparse, and again under its own book's rule.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/arena.js';
import * as S from '../src/story.js';
import * as V from '../src/vines.js';
import * as G from '../src/gears.js';
import { clearForGears } from '../src/fit/clockwork.js';
import { longArmSpots } from '../src/horror-enemies.js';
import { computeFlowField } from '../src/flowfield.js';
import { BOOK_SHAPES, BOOK_SHAPE_NAMES } from '../src/book-shapes.js';

const ASPECTS = [844 / 390, 932 / 430, 2.2, 1133 / 744, 4 / 3, 1.43, 16 / 9, 2.0], C = A.CELL;
const grid = (a) => A.setGrid(...A.gridForAspect(a, true));
const of = (book) => BOOK_SHAPE_NAMES.filter((s) => BOOK_SHAPES[s].book === book);
/** Cells a wide walker can't get to from the middle of the room. */
const lost = (walk) => { const f = computeFlowField(walk, A.COLS, A.ROWS, A.COLS >> 1, A.ROWS >> 1, true); return Array.from(walk.keys()).filter((i) => !walk[i] && !Number.isFinite(f.dist[i])); };

test('two shapes for each of books 3 to 7; the shared shapes and the first two books are left alone', () => {
  for (const b of ['horror', 'western', 'conservatory', 'clockwork', 'unwritten']) assert.equal(of(b).length, 2, b);
  for (const s of BOOK_SHAPE_NAMES) assert.ok(![...A.SHAPES, ...A.WATER_SHAPES, A.HULL_SHAPE, 'harbour'].includes(s), s);
  for (let w = 1; w <= 18; w++) for (const s of S.WINGS[w - 1].shapes) assert.ok(!BOOK_SHAPES[s], `wing ${w}`);
});

test('the nine chapters that use them keep a pillars or reading room, and their elite and boss rooms stay open', () => {
  const plan = { 21: 'stacks booths', 24: 'mainstreet', 25: 'saloon', 29: 'beds', 31: 'parterre', 35: 'gearworks escapement', 36: 'gearworks escapement', 37: 'gearworks escapement', 42: 'brokenrows askew' };
  S.WINGS.forEach((def, i) => {
    const wing = i + 1, used = (def.shapes || []).filter((s) => BOOK_SHAPES[s]);
    assert.deepEqual(used, plan[wing]?.split(' ') || [], `wing ${wing}`);
    if (!used.length) return;
    assert.ok(def.shapes.includes('pillars') || def.shapes.includes('reading'), `wing ${wing}`);
    for (let room = 1; room <= S.roomsIn(wing); room++) if (S.roomKind(wing, room) !== 'normal') assert.ok(!BOOK_SHAPES[S.roomShape(wing, room)], `wing ${wing} room ${room}`);
  });
});

test('every shape, screen and density: all floor reachable, lanes 90 px or wider, spawn, doors and walls clear, never a fallback', () => {
  for (const asp of ASPECTS) {
    grid(asp);
    for (const shape of BOOK_SHAPE_NAMES) for (let seed = 1; seed <= 24; seed++) {
      const d = 3 + (seed % 9), a = A.generateArena(seed * 977, 1 + (seed % 9), d, shape), at = `${shape} ${A.COLS}x${A.ROWS} seed ${seed} density ${d}`;
      assert.equal(a.shape, shape, at);
      assert.deepEqual(a.solid, A.generateArena(seed * 977, 1 + (seed % 9), d, shape).solid, `${at}: same every time`);
      assert.ok(A.isConnected(a.solid) && A.isWide3(a.solid) && A.isWideLinked(a.solid) && !A.hasPinch(a.solid), `${at}: lanes`);
      assert.deepEqual(lost(a.solid), [], `${at}: unreachable floor`);
      for (let y = 0; y < A.ROWS; y++) for (let x = 0; x < A.COLS; x++) if (a.solid[A.idx(x, y)]) {
        assert.ok(x >= 3 && y >= 3 && x < A.COLS - 3 && y < A.ROWS - 3, `${at}: along the walls (doors, entry points)`);
        assert.ok(x < A.SAFE.x0 - 1 || x > A.SAFE.x1 + 1 || y < A.SAFE.y0 - 1 || y > A.SAFE.y1 + 1, `${at}: spawn zone and a cell round it`);
      }
      const cells = a.solid.reduce((n, v) => n + v, 0);
      assert.equal(a.rects.reduce((n, r) => n + (r.w * r.h) / (C * C), 0), cells, `${at}: drawn shelves are the solid ones`);
      assert.ok(cells >= 24 && cells / a.solid.length <= 0.14, `${at}: ${cells} cells of shelf`);
    }
  }
});

test('a denser room keeps every shelf of a sparser one', () => {
  grid(844 / 390);
  for (const shape of BOOK_SHAPE_NAMES) for (let seed = 1; seed <= 20; seed++) {
    const thin = A.generateArena(seed, 4, 4, shape).solid, full = A.generateArena(seed, 4, 9, shape).solid;
    assert.ok(thin.every((v, i) => !v || full[i]), `${shape} seed ${seed}`);
  }
});

test('The Horror: hiding places in both, and shelves a Long Arm can reach out of', () => {
  for (const asp of [844 / 390, 4 / 3]) {
    grid(asp);
    for (const shape of of('horror')) for (let seed = 1; seed <= 20; seed++) {
      const a = A.generateArena(seed, 4, 5, shape), solid = (x, y) => a.solid[A.idx(x, y)];
      const spots = longArmSpots(a.solid, A.COLS, A.ROWS, C).filter((g) => Math.hypot(g.x - A.W / 2, g.y - A.H / 2) > 170);
      assert.ok(spots.length > 0, `${shape} seed ${seed}: a place for an arm`);
      let nooks = 0;   // floor with a shelf within three cells on three sides
      for (let y = 3; y < A.ROWS - 3; y++) for (let x = 3; x < A.COLS - 3; x++) if (!solid(x, y)) {
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => [1, 2, 3].some((k) => x + dx * k < A.COLS && y + dy * k < A.ROWS && y + dy * k >= 0 && solid(x + dx * k, y + dy * k)));
        if (near.length === 3) nooks++;
      }
      assert.ok(nooks >= 4, `${shape} seed ${seed}: ${nooks} cells to hide in`);
    }
  }
});

test('The Western: from anywhere across the middle of the room there is a duel line 140 to 330 px long with nothing in it', () => {
  for (const asp of [844 / 390, 4 / 3]) {
    grid(asp);
    for (const shape of of('western')) for (let seed = 1; seed <= 20; seed++) {
      const a = A.generateArena(seed, 4, 7, shape), free = (x, y) => [[0, 0], [-18, 0], [18, 0], [0, -26], [0, 18]].every(([p, q]) => !A.isSolidPx(a.solid, x + p, y + q));
      const clear = (x, y, u, v) => { for (let k = 0; k <= 40; k++) if (A.isSolidPx(a.solid, x + ((u - x) * k) / 40, y + ((v - y) * k) / 40)) return false; return true; };
      for (let y = (A.SAFE.y0 - 1) * C; y <= (A.SAFE.y1 + 2) * C; y += 40) for (let x = 45; x < A.W - 30; x += 75) {
        if (a.rects.some((q) => Math.hypot(x - Math.max(q.x, Math.min(q.x + q.w, x)), y - Math.max(q.y, Math.min(q.y + q.h, y))) < 9)) continue;   // nobody can stand there
        let ok = false;
        for (let d = 140; d <= 330 && !ok; d += 38) for (let t = 0; t < 6.28 && !ok; t += 0.08) { const u = x + Math.cos(t) * d, v = y + Math.sin(t) * d; ok = u > 90 && v > 90 && u < A.W - 90 && v < A.H - 70 && free(u, v) && clear(x, y, u, v); }
        assert.ok(ok, `${shape} seed ${seed}: no line from ${x},${y}`);
      }
    }
    for (let seed = 1; seed <= 20; seed++) { const a = A.generateArena(seed, 4, 9, 'mainstreet'); for (let y = A.SAFE.y0; y <= A.SAFE.y1; y++) for (let x = 0; x < A.COLS; x++) assert.equal(a.solid[A.idx(x, y)], 0, `seed ${seed}: the street is empty`); }
  }
});

test('The Conservatory: vines at Riot never seal anything off, hedges and night garden included', () => {
  for (const asp of [844 / 390, 1133 / 744]) {
    grid(asp);
    for (const shape of of('conservatory')) for (const wing of [29, 31, 32]) for (let seed = 1; seed <= 4; seed++) {
      const a = A.generateArena(seed * 31, 4, 4 + seed, shape), v = V.newVines(seed * 97 + wing, { cols: A.COLS, rows: A.ROWS, cell: C, solid: a.solid, walk: a.solid }, S.WINGS[wing - 1].vines);
      const player = { x: A.W / 2, y: A.H / 2, r: 11 };
      let most = 0;
      for (let n = 1; n <= 500; n++) {
        V.step(v, 0.2, { noise: 1, player });
        if (n % 50) continue;
        most = Math.max(most, V.blockedShare(v));
        assert.deepEqual(lost(v.blocked).filter((i) => !v.blocked[i]), [], `${shape} wing ${wing} seed ${seed} step ${n}`);
      }
      assert.ok(most > 0.02, `${shape} wing ${wing} seed ${seed}: they do grow (${most})`);
    }
  }
});

test('The Clockwork Archive: the rooms bring their own gear floor, no shelf is taken out for it, and no gear pushes into a shelf', () => {
  for (const asp of [844 / 390, 4 / 3]) {
    grid(asp);
    for (const shape of of('clockwork')) for (let seed = 1; seed <= 12; seed++) for (const kind of ['floor', 'first']) {
      const a = A.generateArena(seed, 4, 6, shape), before = Uint8Array.from(a.solid), at = `${shape} ${kind} ${A.COLS}x${A.ROWS} seed ${seed}`;
      const floor = clearForGears(a, A.W, A.H, seed * 13, kind, A.COLS, C), gs = G.createGears(a, A.W, A.H, seed * 13, { ...floor });
      assert.deepEqual(lost(a.solid), [], `${at}: unreachable`);
      if (kind === 'floor') {
        assert.deepEqual(a.solid, before, `${at}: shelves removed`);
        let open = 0, on = 0;
        for (let y = C / 2; y < A.H; y += C / 2) for (let x = C / 2; x < A.W; x += C / 2) if (!A.isSolidPx(a.solid, x, y)) { open++; if (G.gearAt(gs, x, y)) on++; }
        if (asp > 2) assert.ok(on / open >= 0.35, `${at}: ${on / open} turns`);
      }
      for (let i = 0; i < 30; i++) G.updateGears(gs, 0.1, { noise: 1, walkSpeed: 210 });
      const inShelf = (x, y) => a.rects.some((q) => Math.hypot(x - Math.max(q.x, Math.min(q.x + q.w, x)), y - Math.max(q.y, Math.min(q.y + q.h, y))) < 8.99);
      for (const g of gs.list) for (let d = 8; d < g.r; d += 12) for (let t = 0; t < 6.28; t += 0.3) {
        const x = g.x + Math.cos(t) * d, y = g.y + Math.sin(t) * d;
        if (inShelf(x, y)) continue;
        const p = G.carry(gs, x, y, 9, 1 / 60, 210);
        assert.ok(!inShelf(x + p.dx, y + p.dy), `${at}: pushed into a shelf`);
      }
    }
  }
});

// The Unwritten's two (brokenrows, askew) run in test/ink.test.js: floor under the player always real, nothing sealed, every noise level.
