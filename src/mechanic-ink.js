// Book 7, The Unwritten as a mechanic (src/mechanics.js): the floor that draws itself here, the four monsters below it.
// Rules: src/ink.js and src/unwritten-enemies.js. Art: src/art/unwritten.js, joined only through src/fit/unwritten.js.
import { W, H, CELL, COLS, ROWS } from './arena.js';
import { INK, newInk, step as stepInk, shush } from './ink.js';
import { ghostKeepOut } from './unwritten-enemies.js';
import { fitFloor, rectsOf } from './fit/unwritten.js';
import * as ART from './art/unwritten.js';
import { game, player, arena, stats, enemies, rings, pickups, settings, wingDef, isNoisy, tipSeen, markTip } from './state.js';
import { hashString, pushCircleOutOfRect } from './util.js';
import { addMechanic } from './mechanics.js';
import { resetFlow } from './nav.js';
import { pageSpot } from './torn-pages-live.js';
import * as lib from './librarian-live.js';
import { toast } from './screens.js';

export const INK_TIP = 'Noise rubs out the floor. Stay quiet and it stays.';
let R = null;   // the running room

const roomSeed = (tag) => hashString(`${tag}:${game.wingN}:${game.wave}`);
const art = { time: 0, motion: true, look: player };
export const artEnv = () => { art.time = game.time; art.motion = settings.motion; art.look = player; return art; };   // `player` is replaced every run

// ---------------------------------------------------------------- walls: the rules' masks as the game's rects
/** Walking walls from the rules (a shelf or a hole), and the two halves apart for the player's dash. */
function rebuild() {
  const { ink } = R;
  arena.wrects = rectsOf(ink.blocked, COLS, ROWS, CELL);
  R.solidRects = rectsOf(ink.solid, COLS, ROWS, CELL);
  const holes = R.holeMask;
  for (let i = 0; i < holes.length; i++) holes[i] = ink.blocked[i] && !ink.solid[i] ? 1 : 0;
  R.holeRects = rectsOf(holes, COLS, ROWS, CELL);
  resetFlow();
}
const probe = { x: 0, y: 0 };
/** What stops the player: a DASH crosses holes, and whoever is already in one (a dash just ended there) is left alone until it is drawn back. */
function playerWalls(p, fromX, fromY) {
  if (!R?.live) return null;
  if (p.dashT > 0) return R.solidRects;
  const out = R.walls;
  out.length = 0;
  for (const q of R.solidRects) out.push(q);
  for (const q of R.holeRects) { probe.x = fromX; probe.y = fromY; if (!pushCircleOutOfRect(probe, 8, q)) out.push(q); }
  return out;
}

// ---------------------------------------------------------------- the floor
/** Things the eraser never takes: what lies on the floor, the torn page, librarians' traps and whoever is trapped. */
const things = [];
function onTheFloor() {
  things.length = 0;
  for (const k of pickups) things.push(k);
  const page = pageSpot();
  if (page) things.push(page);
  const who = lib.debug.state(), plan = lib.debug.plan();
  if (who?.traps) for (const t of who.traps) things.push(t);
  if (who?.laying) things.push(who.laying);
  if (plan?.spot && plan.room === game.wave && !plan.freed) things.push(plan.spot);
  return things;
}
/** A shelf not drawn yet is still a shelf: nothing you have to reach may lie inside one (the page and golden books land on any free cell). */
function keepReachable() {
  const nudge = (k) => {
    const cx = Math.floor(k.x / CELL), cy = Math.floor(k.y / CELL);
    if (!R.shelf[cy * COLS + cx]) return;
    for (let d = 1; d < 6; d++) for (const [a, b] of [[d, 0], [-d, 0], [0, d], [0, -d]]) {
      const x = cx + a, y = cy + b;
      if (x >= 0 && y >= 0 && x < COLS && y < ROWS && !R.shelf[y * COLS + x]) { k.x = (x + 0.5) * CELL; k.y = (y + 0.5) * CELL; return; }
    }
  };
  for (const k of pickups) if (k.type === 'goldbook') nudge(k);
  const page = pageSpot();
  if (page) nudge(page);
}

const bodies = [], vel = { x: 0, y: 0 };
export const inkEnv = { player, vel, dashing: false, enemies: bodies, pickups: things, keep: null, doors: [], noise: 0, noiseEffect: true };
/** Fill in what changes: the player, what stands and lies on the floor, and the noise. */
export function refreshInkEnv() {
  inkEnv.player = player; vel.x = player.vx; vel.y = player.vy; inkEnv.dashing = player.dashT > 0;
  bodies.length = 0;
  for (const e of enemies) if (e.type !== 'letter') bodies.push(e);
  if (game.event?.th?.hp > 0) bodies.push(game.event.th);
  onTheFloor();
  inkEnv.keep = game.boss?.keep || null;
  inkEnv.noise = game.noise.n; inkEnv.noiseEffect = isNoisy();
  return inkEnv;
}
function applyInk(events) {
  let paths = false;
  for (const v of events) {
    if (v.type === 'paths') paths = true;
    else if (v.type === 'warn' && !tipSeen('ink-tip')) { markTip('ink-tip'); toast(INK_TIP, 4200, true); }
  }
  if (paths) rebuild();
}
function stepRoom(dt) {
  if (!R.live) return;
  applyInk(stepInk(R.ink, dt, refreshInkEnv()));
  keepReachable();
}

function newRoom() {
  const boss = game.diff?.kind === 'boss' && wingDef().boss === 'ghostwriter';
  if (boss) {   // no shelf where he stands (books must reach him)
    const k = ghostKeepOut(W, H), over = (q) => Math.hypot(Math.max(q.x, Math.min(k.x, q.x + q.w)) - k.x, Math.max(q.y, Math.min(k.y, q.y + q.h)) - k.y) < k.r;
    const gone = arena.rects.filter(over);
    if (gone.length) {
      arena.rects = arena.rects.filter((q) => !over(q));
      for (const q of gone) for (let y = q.y + 1; y < q.y + q.h; y += CELL) for (let x = q.x + 1; x < q.x + q.w; x += CELL) arena.solid[Math.floor(y / CELL) * COLS + Math.floor(x / CELL)] = 0;
    }
  }
  return { boss, live: false, ink: null, shelf: Uint8Array.from(arena.walk || arena.solid), sheet: null, floor: {}, holeMask: new Uint8Array(COLS * ROWS), holeRects: [], solidRects: [], walls: [] };
}

/** The room is drawn (with its shelves inked): from here on the rules own the floor. Called once the player is placed. */
function placed(p) {
  if (!R) return;
  const def = wingDef().ink || {};
  R.ink = newInk(roomSeed('ink'), { cols: COLS, rows: ROWS, cell: CELL, solid: R.shelf, walk: R.shelf }, { start: { x: p.x, y: p.y }, rate: def.rate, cfg: def.cfg, ink: def.on !== false });
  R.sheet = ART.makeFloor({ w: W, h: H, cell: CELL, cols: COLS, rows: ROWS, shelves: arena.rects });
  R.live = true;
  arena.solid = R.ink.solid; arena.walk = R.ink.blocked;   // books, pages and sight see drawn shelves; walkers see shelves and holes
  rebuild();
}

/** SHHH!: everything inside the ring is drawn again at once. */
function noise(x, y, loud, kind) {
  if (!R?.live || kind !== 'shhh') return;
  const ring = rings.findLast((g) => g.friendly);
  applyInk(shush(R.ink, x, y, ring?.max ?? stats.shhhRadius, refreshInkEnv()));
}

// ---------------------------------------------------------------- drawing
function drawGround(ctx) { if (R?.live) ART.drawFloor(ctx, R.sheet, fitFloor(R.ink, R.floor), artEnv()); }
function drawLit(ctx) { if (R?.live) ART.drawFloorTell(ctx, R.sheet, fitFloor(R.ink, R.floor), artEnv()); }

addMechanic('ink', {
  roomStart() { R = newRoom(); },
  placed,
  step(dt) { if (R) stepRoom(dt); },
  noise,
  playerWalls,
  leave() {
    for (const t of R?.sheet?.tiles || []) { t.body.width = 0; t.edge.width = 0; }   // free the sheets at once (about 23 MB a room)
    if (R?.sheet?.paper) R.sheet.paper.width = 0;
    R = null;
  },
  drawGround,
  drawLit,
  drawHud(ctx, left = 8, top = 78) { if (R?.live) ART.drawEraserNoise(ctx, left, top, R.ink.level, artEnv()); },
  paintFloor(g) { ART.paintFloor(g, W, H, (roomSeed('floor') % 97) + 1); },
  paintShelf(g, s) { ART.paintShelf(g, s.x, s.y, s.w, s.h, (((s.x * 7 + s.y * 13) / 30) | 0) % 89 + 1); },
});

/** The running room's floor (null outside one): the boss, the debug hook, the bot and QA read it. */
export const inkRoom = () => R?.live ? R : null;
