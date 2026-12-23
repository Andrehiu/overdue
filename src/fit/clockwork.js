// Book 6, The Clockwork Archive: rules (gears.js, clockwork-enemies.js) to art (art/clockwork.js). See fit/common.js.
//   draw, every frame:  drawTick(ctx, fitTick(m, m.fig, player), env)   (and the Tell with the same figure)
import { CLOCK } from '../clockwork-enemies.js';
import { PAGE_REACH, PLAYER_R, body, pose } from './common.js';
import { GEARS } from '../gears.js';
import { Rng, hashString } from '../util.js';

/** Rule state -> art state. */
export const MAP = {
  tick: { walk: 'walk', warn: 'warn', jump: 'jump', ride: 'ride', thrown: 'thrown', burst: 'burst' },
  shark: { circle: 'circle', warn: 'warn', leap: 'leap', stuck: 'stuck', fin: 'fin' },
  crab: { walk: 'walk', ready: 'ready', type: 'type', ding: 'ding', slide: 'slide' },
  cuckoo: { shut: 'shut', warn: 'warn', shout: 'shout' },
  grandfather: { idle: 'idle', point: 'point', sweep: 'sweep', warnChime: 'warnChime', chime: 'chime', warnWeights: 'warnWeights', weights: 'weights', stopped: 'stopped', windup: 'windup' },
};
/** Art states the rules never reach: the game's own, fit/common.js override(). */
export const ART_ONLY = { tick: ['hit', 'defeated'], shark: ['hit', 'defeated'], crab: ['hit', 'defeated'], cuckoo: ['hit', 'defeated'], grandfather: ['hit', 'defeated'] };
/** Gear state -> shows the "about to change" sign. */
export const GEAR_TURNS = { still: false, turning: false, warn: true, reversing: false };

const T = CLOCK.tick, LEAP = T.jumpSpeed * T.jump;
/** p = the player. A leap lands on you wherever you stand within LEAP + the catch, so the warning is a disc, not a lane. */
export function fitTick(m, f, p) {
  const pr = p?.r ?? PLAYER_R, land = pr + T.catch + m.r, from = f.state;
  pose(f, m, MAP.tick[m.state]); f.range = LEAP + land; f.burst = m.burst; f.count = m.count; f.pip = m.pip;
  if (m.state === 'jump') {
    const l = f.land ||= {};
    if (from !== 'jump') { const dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy), left = Math.max(0, T.jumpSpeed * (m.dur - m.t)), u = d > left ? left / d : 1; l.x = m.x + dx * u; l.y = m.y + dy * u; l.r = land; l.half = pr + T.catch; }
  }
  return f;
}
export function fitShark(m, f, p) { f.target = m.target; f.orbit = m.orbit; f.spinDir = m.spinDir; f.bite = m.r + (p?.r ?? PLAYER_R); f.hop = 14; return pose(f, m, MAP.shark[m.state]); }

const C = CLOCK.crab, HALF_PI = Math.PI / 2;
/** Until it types, the row goes by where the player is now, as planRow() will; from then on by the row itself. */
export function fitCrab(m, f, p) {
  pose(f, m, MAP.crab[m.state]); const row = m.row;
  f.line = m.line; f.ahead = C.ahead; f.dir = row ? row.dir : m.state === 'ready' ? (p.x >= m.x ? 1 : -1) : m.dir; f.rowX = row ? row.x0 : m.x;
  f.facing = row ? row.angle : m.state === 'ready' ? (p.y >= m.y ? HALF_PI : -HALF_PI) : m.facing; f.gap = row ? row.gap : undefined; f.gapHalf = C.gap / 2;
  return f;
}
/** A typed letter, waiting or in flight, for drawLetter: l = the 'letter' event or the page made from it. t = seconds since it was typed. */
export function fitLetter(l, f, t) { f.x = l.x; f.y = l.y; f.a = l.a; f.n = l.n; f.r = l.r; f.t = t; return f; }

export function fitCuckoo(m, f) { const K = CLOCK.cuckoo; f.range = m.range; f.arc = m.arc; f.pages = K.pages; f.spread = K.spread; f.half = PAGE_REACH; f.reach = 14; return pose(f, m, MAP.cuckoo[m.state]); }

const G = CLOCK.grandfather, FROM = -0.1, STEP = (Math.PI + 0.2) / (G.chimePages - 1);
/** The next strike's fan of pages: rays from..lo and hi..to are flown, the player's middle is hit within `half` px of them. */
function chimeFan(m, p, g) {
  const d = Math.max(G.chimeGap, Math.hypot(p.x - m.x, p.y - m.y)), half = Math.asin(Math.min(0.95, G.chimeGap / 2 / d));
  g.x = m.x; g.y = m.y; g.from = FROM; g.to = Math.PI - FROM; g.half = PAGE_REACH; g.r0 = m.r; g.r1 = 176;
  g.lo = FROM + STEP * Math.floor((m.gapA - half - FROM) / STEP); g.hi = FROM + STEP * Math.ceil((m.gapA + half - FROM) / STEP);
  g.k = m.state === 'chime' ? Math.min(1, m.t / G.strikeEvery - (m.struck - 1)) : m.k;
  return g;
}
export function fitGrandfather(m, f, p) {
  pose(f, m, MAP.grandfather[m.state]); f.prev = m.prev || ''; f.phase = m.phase; f.facing = Math.atan2(p.y - m.y, p.x - m.x);
  f.pivot = m.pivot; f.aim = m.aim; f.from = m.from; f.to = m.to; f.len = m.len; f.bob = m.bob; f.half = m.bob + (p.r ?? PLAYER_R); f.n = m.n; f.struck = m.struck;
  if (m.state === 'chime') f.t = Math.max(0, m.t - Math.max(0, m.struck - 1) * G.strikeEvery);   // the bell, the shake and the word start again at every strike
  f.gap = m.state === 'warnChime' || (m.state === 'chime' && m.struck < m.n) ? chimeFan(m, p, f.fan ||= {}) : null; f.rings = NONE;
  const l = f.targets ||= []; l.length = m.targets.length; for (let i = 0; i < l.length; i++) { const a = m.targets[i], b = l[i] ||= {}; b.x = a.x; b.y = a.y; b.r = a.r; b.hit = a.r + body(p, 0.5); }
  return f;
}
const NONE = [];

/** One object per gear. calm = true for the whole boss fight: his warnings come first, the floor keeps only quiet arrows and the "changing" sign. */
export function fitGear(g, f, calm = false) {
  f.x = g.x; f.y = g.y; f.r = g.r; f.a = g.angle; f.w = g.speed; f.noise = g.noise; f.calm = calm; f.push = Math.abs(g.speed) * g.peak; f.turn = GEAR_TURNS[g.state] ? g.k : undefined;
  return f;
}

/** The Grandfather's clock as drawn (art/clockwork.js hood, waist, base), in world px round the middle of his dial: it blocks walking and books hit it. */
export function grandfatherCase(pivot, k = 1) {
  return [[-108, -164, 216, 248], [-82, 60, 164, 214], [-106, 254, 212, 72]].map(([x, y, w, h]) => ({ x: pivot.x + x * k, y: pivot.y + y * k, w: w * k, h: h * k }));
}

/**
 * Stand the clock on a room's floor: it blocks walkers (arena.walk / wrects), not books or sight (arena.solid); shelves under it go.
 * Changes `arena` and returns where the player should start (beside it, not inside).
 */
export function standClock(arena, pivot, H, cols, cell) {
  const box = grandfatherCase(pivot), over = (q) => box.some((c) => q.x < c.x + c.w + 20 && q.x + q.w > c.x - 20 && q.y < c.y + c.h && q.y + q.h > c.y);
  const gone = arena.rects.filter(over);
  if (gone.length) {
    arena.rects = arena.rects.filter((q) => !over(q));
    for (const q of gone) for (let y = q.y + 1; y < q.y + q.h; y += cell) for (let x = q.x + 1; x < q.x + q.w; x += cell) arena.solid[Math.floor(y / cell) * cols + Math.floor(x / cell)] = 0;
  }
  const walk = Uint8Array.from(arena.walk || arena.solid);
  for (const c of box) for (let cy = Math.floor(c.y / cell); cy * cell < c.y + c.h; cy++) for (let cx = Math.floor(c.x / cell); cx * cell < c.x + c.w; cx++)
    if (cx >= 0 && cy >= 0 && cx < cols && cy * cell < H) walk[cy * cols + cx] = 1;
  arena.walk = walk; arena.wrects = arena.rects.concat(box);
  return { x: Math.round(pivot.x - 250), y: Math.round(H * 0.7) };
}

// Where the gears go, per room kind: [x and y as shares of the room, radius in px]. 'first' teaches (one gear on the way through the
// middle, sometimes a second), 'floor' turns most of the open floor, 'clock' puts one each side of The Grandfather.
const LAYOUTS = {
  first: [
    [[0.5, 0.52, 140]],
    [[0.5, 0.52, 135], [0.19, 0.34, 115]],
    [[0.5, 0.48, 135], [0.81, 0.66, 115]],
  ],
  floor: [
    [[0.2, 0.3, 140], [0.355, 0.68, 140], [0.8, 0.3, 140], [0.645, 0.68, 140], [0.5, 0.22, 95]],
    [[0.21, 0.28, 140], [0.79, 0.28, 140], [0.5, 0.5, 140], [0.21, 0.75, 140], [0.79, 0.75, 140]],
    [[0.2, 0.7, 140], [0.355, 0.32, 140], [0.8, 0.7, 140], [0.645, 0.32, 140], [0.5, 0.78, 95]],
  ],
  clock: [
    [[0.23, 0.53, 145], [0.77, 0.53, 145], [0.5, 0.82, 95], [0.07, 0.2, 80], [0.93, 0.2, 80]],
  ],
};

/**
 * The gears of one room, and the shelves taken out to make room for them (changes `arena`: shelves only ever disappear, so no
 * path closes). kind = 'first' | 'floor' | 'clock'; the boss room passes its start spot and keepOut. Returns createGears() opts.
 */
export function clearForGears(arena, W, H, seed, kind, cols, cell) {
  const rng = new Rng(hashString(`layout:${seed}`)), list = LAYOUTS[kind], pick = list[rng.int(0, list.length - 1)];
  const flip = kind !== 'clock' && rng.chance(0.5);
  const layout = pick.map(([fx, fy, r]) => ({ x: (flip ? 1 - fx : fx) * W, y: fy * H, r }));
  const near = (q) => layout.some((g) => Math.hypot(g.x - Math.max(q.x, Math.min(q.x + q.w, g.x)), g.y - Math.max(q.y, Math.min(q.y + q.h, g.y))) < Math.min(g.r, g.x - 14, W - g.x - 14, g.y - 14, H - g.y - 14) + GEARS.shelfGap);
  const gone = arena.rects.filter(near);
  if (gone.length) {
    arena.rects = arena.rects.filter((q) => !near(q));
    for (const q of gone) for (let y = q.y + 1; y < q.y + q.h; y += cell) for (let x = q.x + 1; x < q.x + q.w; x += cell) arena.solid[Math.floor(y / cell) * cols + Math.floor(x / cell)] = 0;
  }
  return { layout };
}
