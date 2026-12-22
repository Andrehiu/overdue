// Book 5, The Overgrown Conservatory as a mechanic (src/mechanics.js): the vines here, the four monsters below them.
// Rules: src/vines.js and src/conservatory-enemies.js. Art: src/art/conservatory.js, joined only through src/fit/conservatory.js.
import { W, H, CELL, COLS, ROWS } from './arena.js';
import { newVines, step as vineStep, cut, forget, crush, blockedRects, blockedShare } from './vines.js';
import { vineView, fitVines, vineCut } from './fit/conservatory.js';
import * as ART from './art/conservatory.js';
import { game, player, arena, stats, enemies, books, cats, pickups, telegraphs, settings, sound, wingDef, isNoisy, tipSeen, markTip, orbiterPositions } from './state.js';
import { isStatusSource } from './status.js';
import { hashString } from './util.js';
import { addMechanic } from './mechanics.js';
import { resetFlow } from './nav.js';
import { toast } from './screens.js';

export const VINE_TIP = 'Your books cut the vines. Loud makes them grow.';
const ORBIT_CUT = 9, CAT_CUT = 12, PICKUP_CLEAR = 14;   // px
let R = null;   // the running room

const roomSeed = (tag) => hashString(`${tag}:${game.seed}:${game.wingN}:${game.wave}`);
const env2 = { time: 0, motion: true, look: player };
const artEnv = () => { env2.time = game.time; env2.motion = settings.motion; return env2; };

/** The vines changed shape: walkers' walls and paths follow at once. */
function rebuild() { arena.wrects = arena.rects.concat(blockedRects(R.v)); resetFlow(); }

/** Act on what the rules say happened. a = the way the thing that cut was flying. */
function handle(events, a = 0) {
  let paths = false;
  for (const e of events) {
    if (e.type === 'paths') paths = true;
    else if (e.type === 'cut') { vineCut(R.view, e, a); if (R.cutT <= 0) { sound.play('hit', 0.5); R.cutT = 0.12; } R.cuts++; }
  }
  if (paths) rebuild();
}

function vineEnv() {
  R.keep.length = 0;
  for (const t of telegraphs) R.keep.push({ x: t.x, y: t.y, r: 40 });
  return { player, enemies, pickups, keepClear: R.keep, noise: isNoisy() ? game.noise.n : 0, noiseEffect: isNoisy(), noises: R.noises, thick: game.boss?.pn?.thick || 0 };
}

/** Everything of yours that moves through a vine cuts it: thrown books, orbiting books, the cat, a dash. */
function cutting(dt) {
  const v = R.v;
  for (const b of books) {
    let x0 = b.cutX ?? b.x - b.vx * dt, y0 = b.cutY ?? b.y - b.vy * dt;
    if (Math.abs(b.x - x0) > 90 || Math.abs(b.y - y0) > 90) { x0 = b.x; y0 = b.y; }   // Bouncy Bookmark: it came in through the far wall
    b.cutX = b.x; b.cutY = b.y;
    const ev = cut(v, b, x0, y0, b.x, b.y, b.r);
    if (ev.length) handle(ev, Math.atan2(b.vy, b.vx));
  }
  const orbs = stats.orbiters ? orbiterPositions() : [];
  for (let i = 0; i < orbs.length; i++) swing(`orbit${i}`, orbs[i].x, orbs[i].y, ORBIT_CUT);
  for (let i = 0; i < cats.length; i++) swing(`cat${i}`, cats[i].x, cats[i].y, CAT_CUT);
  if (player.dashT > 0) { swing('dash', player.x + player.dx * 14, player.y + player.dy * 14, player.r + 4); R.dashing = true; }
  else if (R.dashing) { R.dashing = false; forget(v, 'dash'); R.last.delete('dash'); }
}
function swing(source, x, y, r) {
  let p = R.last.get(source);
  if (!p) R.last.set(source, (p = { x, y }));
  const far = Math.abs(x - p.x) > 90 || Math.abs(y - p.y) > 90;
  const ev = cut(R.v, source, far ? x : p.x, far ? y : p.y, x, y, r);
  if (ev.length) handle(ev, Math.atan2(y - p.y, x - p.x));
  p.x = x; p.y = y;
}

function stepVines(dt) {
  cutting(dt);
  R.cutT = Math.max(0, R.cutT - dt);
  // a pickup that fell into a closed cell (a monster died over it) is cut free: nothing is ever walled in
  for (const k of pickups) if (R.v.blocked[((k.y / CELL) | 0) * COLS + ((k.x / CELL) | 0)]) handle(crush(R.v, k.x, k.y, PICKUP_CLEAR));
  handle(vineStep(R.v, dt, vineEnv()));
  R.noises.length = 0;
  fitVines(R.v, R.view, dt, isNoisy() ? game.noise.n : 0, isNoisy());
  R.tipT -= dt;
  if (R.tipT <= 0 && !tipSeen('vines-tip')) { markTip('vines-tip'); toast(VINE_TIP, 4200, true); }
}

/** A few seconds of growth before you arrive, so the room opens with vines in it (never near you). */
function headStart(seconds) {
  const e = { player: { x: W / 2, y: H / 2, r: player.r }, noise: 0 };
  for (let t = 0; t < seconds; t += 1 / 20) vineStep(R.v, 1 / 20, e);
}

function newRoom() {
  const opts = wingDef().vines || {}, room = { cols: COLS, rows: ROWS, cell: CELL, solid: arena.solid, walk: arena.walk || arena.solid };
  const v = newVines(roomSeed('vines'), room, opts);
  return { v, view: vineView(v), art: ART.makeVines({ w: W, h: H, cell: CELL, cols: COLS, rows: ROWS, solid: arena.solid }),
    keep: [], noises: [], last: new Map(), dashing: false, cutT: 0, cuts: 0, tipT: 1.2 };
}

function drawFloor(ctx) { if (R) ART.drawVines(ctx, R.art, R.view, artEnv()); }
function drawTells(ctx) { if (R) ART.drawVinesTell(ctx, R.art, R.view, artEnv()); }

function paintFloor(g) {
  ART.paintFloor(g, W, H, (roomSeed('floor') % 97) + 1);
}

addMechanic('vines', {
  roomStart() {
    R = newRoom();
    headStart(wingDef().vines?.head ?? 9);
    arena.walk = R.v.blocked;   // the rules keep it up to date: shelves and closed cells (nav.js reads it for walls, spawns and paths)
    fitVines(R.v, R.view, 0);
    rebuild();
  },
  step(dt) { if (R) stepVines(dt); },
  noise(x, y, loud) { if (R?.v.steer && R.noises.length < 8) R.noises.push({ x, y, loud: loud ?? 1 }); },
  kill(e, src) {
    // Pop-up Book: its burst cuts too
    if (R && stats.popRadius && !(isStatusSource(src) && src !== 'pop')) handle(crush(R.v, e.x, e.y, stats.popRadius));
  },
  leave() { R = null; },   // the vine sheets (two canvases) go with it
  drawFloor,
  drawTells,
  drawHud(ctx, left = 8, top = 78) { if (R) ART.drawVineNoise(ctx, left, top, R.view, artEnv()); },
  paintFloor,
  paintShelf(g, s) { ART.paintShelf(g, s.x, s.y, s.w, s.h, (((s.x * 7 + s.y * 13) / 30) | 0) % 89 + 1); },
});

/** The running room's vines (null outside one): the debug hook, the bot and QA read it. */
export const vineRoom = () => R && { vines: R.v, share: blockedShare(R.v), cuts: R.cuts };
