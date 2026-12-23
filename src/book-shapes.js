// Room shapes that belong to one book (books 3 to 7, two each). Pure data and list-building: bookArena() in src/arena.js checks every wall against
// the rules and places it. Not in any chapter until a book file lists the name in `shapes`. Boss and elite rooms never pick them by themselves
// (roomShape() takes pillars, reading or scatter there).
//
// build(rng, { COLS, ROWS, SAFE, CELL }) -> { walls: [[{x, y, w, h}, ...], ...] in the order they go in (grid cells), + fields for the arena }
// mirror: true = walls are the left half and are copied to the right. Walls keep 3 cells to the room's edge and to each other, or they are left out;
// joins: true = walls may meet at a corner (brackets), never lie side by side.
import { LAYOUTS } from './gear-floors.js';

const R = (x, y, w, h) => ({ x, y, w, h });
function shuffled(rng, list) { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rng.int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; }
/** Lone shelves to fill up a dense or a tall room, after the walls that make the shape. */
function loose(rng, n, x0, x1, y0, y1, upright = 0.5) {
  return Array.from({ length: n }, () => { const up = rng.chance(upright), l = rng.int(3, 4), w = up ? 1 : l, h = up ? l : 1; return [R(rng.int(x0, Math.max(x0, x1 - w)), rng.int(y0, Math.max(y0, y1 - h)), w, h)]; });
}
/** The same wall upside down. */
const flip = (wall, ROWS) => wall.map((r) => R(r.x, ROWS - r.y - r.h, r.w, r.h));

export const BOOK_SHAPES = {
  // ---- 3 The Horror
  // Narrow stacks: tall shelves joined in pairs at one end. Each pair is a dead end three cells wide: a corner to hide in, or be found in.
  stacks: { book: 'horror', mirror: true, build(rng, { COLS, ROWS, SAFE }) {
    const half = COLS >> 1, top = 3, bot = ROWS - 4, mid = ROWS >> 1, up = rng.chance(0.5), walls = [];
    const len = Math.min(bot - top + 1, 13), long = rng.int(Math.ceil(len * 0.6), len - 3);
    const pair = (x, y, h, shut) => [R(x, y, 1, h), R(x + 4, y, 1, h), R(x + 1, shut === 'top' ? y : y + h - 1, 3, 1)];
    walls.push(up ? pair(3, top, long, 'top') : pair(3, bot - long + 1, long, 'bottom'));
    if (SAFE.x0 >= 15) walls.push(up ? [R(11, bot - long + 1, 1, long)] : [R(11, top, 1, long)]);
    const low = [R(half - 5, bot, 4, 1), R(half - 5, bot - 1, 1, 1)];
    walls.push(up ? low : flip(low, ROWS), up ? [R(3, bot, 5, 1)] : [R(3, top, 5, 1)], up ? flip(low, ROWS) : low);
    walls.push([R(SAFE.x0 - 4, up ? top : mid + 2, 1, 4)]);
    return { walls: walls.concat(loose(rng, 30, 3, half - 1, 3, ROWS - 3, 0.8)) };
  } },
  // Reading booths along both long walls, open to the wall side, and one long bare corridor between them.
  booths: { book: 'horror', mirror: true, build(rng, { COLS, ROWS, SAFE }) {
    const half = COLS >> 1, spine = Math.min(5, SAFE.y0 - 1), end = SAFE.x0 - 2, walls = [];
    const row = (x, n) => [R(x, spine, n * 4 + 1, 1), ...Array.from({ length: n + 1 }, (_, i) => R(x + i * 4, 3, 1, spine - 3))];
    const n = Math.max(1, Math.floor((end - 4) / 4)), x = 3 + rng.int(0, Math.max(0, end - 4 - n * 4)), first = rng.chance(0.5);
    const a = row(x, n), b = flip(row(x, n), ROWS), c = [R(half - 3, 3, 3, 1)];
    walls.push(first ? a : b, first ? b : a, first ? c : flip(c, ROWS));
    return { walls: walls.concat(loose(rng, 24, 3, end, spine + 4, ROWS - spine - 4, 0.3)) };
  } },
  // ---- 4 The Western
  // Main street: shop fronts on both sides of a straight, empty street. Two have porches that open onto it: cover beside the line of fire, never on it.
  mainstreet: { book: 'western', mirror: true, build(rng, { COLS, ROWS, SAFE }) {
    const half = COLS >> 1, deep = SAFE.y0 - 1 - 3, walls = [], w = Math.min(7, SAFE.x0 - 6), x = rng.int(3, 4), low = rng.chance(0.5);
    const porch = [R(x, 3, w, 1), R(x, 4, 1, deep - 1), R(x + w - 1, 4, 1, deep - 1)];
    const shop = [R(3, 3, 4, 2)], shop2 = [R(10, 3, 4, 2)], front = [R(half - 4, 3, 4, 1)];
    const top = (g) => (low ? flip(g, ROWS) : g), under = (g) => (low ? g : flip(g, ROWS));
    walls.push(top(porch), under(shop), under(shop2), top(front), top([R(x + w + 3, 3, 1, Math.min(3, deep))]), under(front));
    return { walls: walls.concat(loose(rng, 20, 3, half - 1, 3, SAFE.y0 - 2, 0.2), loose(rng, 20, 3, half - 1, SAFE.y1 + 3, ROWS - 3, 0.2)) };
  } },
  // The saloon: a long bar with its ends turned in, and square tables in two staggered rows.
  saloon: { book: 'western', mirror: true, build(rng, { COLS, ROWS, SAFE }) {
    const half = COLS >> 1, up = rng.chance(0.5), start = SAFE.x0 - rng.int(5, 6), at = (g) => (up ? g : flip(g, ROWS)), walls = [];
    walls.push(at([R(start, 3, half - start, 1), R(start, 4, 1, 2)]));
    const y0 = SAFE.y1 + 2, tables = [];
    for (let k = 0, y = y0; y + 2 <= ROWS - 3; y += 5, k++) for (let x = 3 + (k % 2) * 3; x + 2 <= half - 1; x += 5) tables.push([R(x, y, 2, 2)]);
    const side = [[R(3, 6, 2, 2)], [R(3, 3, 3, 1)], [R(start - 3, 8, 2, 2)], [R(8, 9, 2, 2)]];
    walls.push(...shuffled(rng, tables).slice(0, 3).map(at), ...side.map(at), ...tables.map(at));
    return { walls: walls.concat(loose(rng, 16, 3, half - 1, 3, ROWS - 3)) };
  } },
  // ---- 5 The Overgrown Conservatory
  // Raised beds in rows, two cells deep, with a clear band through the middle where the vines have to come out into the open.
  beds: { book: 'conservatory', mirror: true, build(rng, { COLS, ROWS, SAFE }) {
    const half = COLS >> 1, h = Math.max(3, SAFE.y0 - 3), walls = [], xs = [];
    for (let x = 3 + rng.int(0, 1); x + 2 <= half - 1; x += 5) xs.push(x);
    const col = (x, short) => { const over = x + 2 > SAFE.x0 - 2; return R(x, 3, 2, over ? SAFE.y0 - 4 : Math.max(2, h - (short ? rng.int(1, 2) : 0))); };
    const a = xs.map((x, i) => [col(x, i % 2)]), b = xs.map((x, i) => flip([col(x, !(i % 2))], ROWS));
    for (let i = 0; i < xs.length; i++) walls.push(...(rng.chance(0.5) ? [a[i], b[i]] : [b[i], a[i]]));
    return { walls: walls.concat(loose(rng, 20, 3, SAFE.x0 - 2, SAFE.y0 + 2, SAFE.y1 - 1, 0)) };
  } },
  // A formal garden: hedges cut into corners, one inside the other, all turned towards the middle.
  parterre: { book: 'conservatory', mirror: true, build(rng, { COLS, ROWS, SAFE }) {
    const half = COLS >> 1, mid = ROWS >> 1, arm = Math.max(3, mid - 1 - 3), w = rng.int(7, 8), first = rng.chance(0.5), walls = [];
    const outer = [R(3, 3, w, 1), R(3, 4, 1, arm - 1)], inner = [R(7, 7, Math.max(2, SAFE.x0 - 2 - 7), 1), ...(mid - 2 > 8 ? [R(7, 8, 1, mid - 2 - 8)] : [])], cap = [R(half - 5, 3, 3, 1)];
    for (const g of [outer, inner, cap]) walls.push(first ? g : flip(g, ROWS), first ? flip(g, ROWS) : g);
    return { walls: walls.concat(loose(rng, 20, 3, half - 1, 3, ROWS - 3)) };
  } },
  // ---- 6 The Clockwork Archive (both bring their gear floor along: arena.gearFloor, read by clearForGears() in src/fit/clockwork.js)
  // Five wheels like the pips on a die, with long shelves set in the gaps between them.
  gearworks: { book: 'clockwork', mirror: true, joins: true, build: (rng, grid) => ({ gearFloor: 1, walls: betweenGears(rng, grid, 1, 0.35) }) },
  // A zigzag of wheels from wall to wall, with upright shelves standing in the notches like the teeth of an escapement.
  escapement: { book: 'clockwork', mirror: true, joins: true, build(rng, grid) { const n = rng.chance(0.5) ? 0 : 2; return { gearFloor: n, walls: betweenGears(rng, grid, n, 0.8) }; } },
  // ---- 7 The Unwritten (not mirrored: nobody finished drawing them)
  // Rows that break off, start again further on, or were never drawn.
  brokenrows: { book: 'unwritten', mirror: false, build(rng, { COLS, ROWS }) {
    const rows = [], n = Math.floor((ROWS - 7) / 4) + 1, off = rng.int(0, ROWS - 7 - (n - 1) * 4);
    for (let i = 0; i < n; i++) {
      let x = 3 + rng.int(0, 5);
      const y = 3 + off + i * 4;
      while (x < COLS - 5) { const w = Math.min(rng.int(2, 8), COLS - 3 - x); if (w > 1) rows.push([R(x, y, w, 1)]); x += w + 3 + (rng.chance(0.3) ? rng.int(2, 5) : 0); }
    }
    return { walls: shuffled(rng, rows).concat(loose(rng, 30, 3, COLS - 3, 3, ROWS - 3, 0.7)) };
  } },
  // A room drawn askew: every shelf runs downhill in steps, all the same way.
  askew: { book: 'unwritten', mirror: false, build(rng, { COLS, ROWS, SAFE }) {
    const down = rng.chance(0.5), walls = [];
    const steps = (x, y, n, l) => { const g = Array.from({ length: n }, (_, i) => R(x + i * (l - 1), y + i, l, 1)); return down ? g : g.map((r) => R(COLS - r.x - r.w, r.y, r.w, r.h)); };
    const n = Math.max(3, Math.min(5, SAFE.y0 - 3)), l = 4, mid = COLS >> 1;
    walls.push(steps(4 + rng.int(0, 2), 4, n, l), steps(mid - 1 + rng.int(0, 2), ROWS - 4 - n, n, l), steps(mid + rng.int(0, 2), 3, 3, l), steps(5 + rng.int(0, 2), ROWS - 7, 3, l));
    for (let i = 0; i < 40; i++) walls.push(steps(rng.int(3, COLS - 12), rng.int(3, ROWS - 6), rng.int(2, 3), l));
    return { walls };
  } },
};
export const BOOK_SHAPE_NAMES = Object.keys(BOOK_SHAPES);

/** Shelves that hug the gears of one floor: clear of every wheel, the longest that fit first. `upright` = the chance to prefer standing ones. */
function betweenGears(rng, { COLS, ROWS, SAFE, CELL }, n, upright) {
  const W = COLS * CELL, H = ROWS * CELL, half = COLS >> 1, list = [];
  const gears = LAYOUTS.floor[n].map(([fx, fy, r]) => { const x = fx * W, y = fy * H; return { x, y, r: Math.min(r, x - 14, W - x - 14, y - 14, H - y - 14) + 15 }; });
  const gap = (q, g) => Math.hypot(g.x - Math.max(q.x * CELL, Math.min((q.x + q.w) * CELL, g.x)), g.y - Math.max(q.y * CELL, Math.min((q.y + q.h) * CELL, g.y))) - g.r;
  for (const up of [true, false]) for (let l = 1; l <= 8; l++) for (const t of [1, 2]) {
    const w = up ? t : l, h = up ? l : t;
    for (let y = 3; y + h <= ROWS - 3; y++) for (let x = 3; x + w <= half; x++) {
      if (x + w > half - 2 && x + w < half) continue;   // across the seam, or clear of it
      const q = R(x, y, w, h), gaps = gears.map((g) => gap(q, g));
      if (gaps.some((d) => d < 0) || (x + w > SAFE.x0 && x <= SAFE.x1 && y + h > SAFE.y0 && y <= SAFE.y1)) continue;
      list.push({ q, score: Math.min(l, 6) + (t === 1 ? 1.5 : 0) + (up === upright > 0.5 ? 3 : 0) + gaps.filter((d) => d < 40).length + rng.float(0, 2.5) });
    }
  }
  list.sort((a, b) => b.score - a.score);
  return [...list.slice(0, 220), ...shuffled(rng, list.slice(220)).slice(0, 160)].map((s) => [s.q]);   // then anything that still fits: a 4:3 screen has little room between the wheels
}
