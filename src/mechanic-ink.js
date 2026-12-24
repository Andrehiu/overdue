// Book 7, The Unwritten as a mechanic (src/mechanics.js): the floor that draws itself here, the four monsters below it.
// Rules: src/ink.js and src/unwritten-enemies.js. Art: src/art/unwritten.js, joined only through src/fit/unwritten.js.
import { ROUND, readable } from './roomtext.js';
import { W, H, CELL, COLS, ROWS } from './arena.js';
import { newInk, step as stepInk, shush, erase, isClearAt, isHoleAt, isSolidAt } from './ink.js';
import { ghostKeepOut, newTypos, newPen, newBlot, newDraft, split, struck, stepAll, lanesOut } from './unwritten-enemies.js';
import { fitFloor, rectsOf, openStage, fitTypos, fitPen, fitBlot, fitDraft } from './fit/unwritten.js';
import { figure, override } from './fit/common.js';
import * as ART from './art/unwritten.js';
import { game, player, arena, stats, enemies, rings, pickups, hazards, settings, sound, spawnQueue, telegraphs, wingDef, isNoisy, tipSeen, markTip, hooks } from './state.js';
import { Rng, hashString, pushCircleOutOfRect } from './util.js';
import { addMechanic, mech, MECHANICS } from './mechanics.js';
import { cacheDrop } from './toon.js';
import { addMonster } from './monsters.js';
import { makeEnemy } from './enemies.js';
import { shootHazard, setHazPat } from './hazards.js';
import { burst, shake } from './effects.js';
import { sim } from './sim.js';
import { stepStoryEnd } from './story-end.js';
import { resetFlow, seek } from './nav.js';
import { pageSpot } from './torn-pages-live.js';
import * as lib from './librarian-live.js';
import { toast } from './screens.js';

/** The book's own sprites, dropped when you leave it (the cover and chapter pictures, 'uwx|', stay with the menus). */
const OWN_ART = /^(u[bdghpt]|uw)\|/;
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
// ---------------------------------------------------------------- the four monsters
const solidAt = (x, y) => isSolidAt(R.ink, x, y);
const vel2 = { x: 0, y: 0 }, dashDir = { x: 0, y: 0 };
/** The rules' view of the room (unwritten-enemies.js, `env`). */
export const monsterEnv = {
  W, H, player, playerVel: vel2, playerSpeed: 210, rng: null, dash: null, threw: null, fireRate: 4, hpFrac: 1,
  free: (x, y) => x >= 0 && y >= 0 && x < W && y < H && isClearAt(R.ink, x, y),
  hole: (x, y) => isHoleAt(R.ink, x, y),
  solid: solidAt,
  path: (x0, y0, x1, y1) => { if (Math.hypot(x1 - player.x, y1 - player.y) > 30) return null; const s = seek({ x: x0, y: y0 }); return { x: s.x, y: s.y }; },
};
export function refreshEnv() {
  const e = monsterEnv;
  e.W = W; e.H = H; e.player = player; e.rng = R.rng; e.playerSpeed = stats.speed; vel2.x = player.vx; vel2.y = player.vy;
  dashDir.x = player.dx; dashDir.y = player.dy; e.dash = player.dashT > 0 ? dashDir : null; e.threw = R.threw;
  e.fireRate = stats.fireRate * stats.projectiles; e.hpFrac = game.boss ? game.boss.hp / game.boss.maxHp : 1;
  return e;
}

/** Enemy pages at the rules' own speed (shootHazard scales by the room's hazardSpeed, so take it out first). own = drawn here, not as a page. */
function rulePages(list, pat, own) {
  setHazPat(pat);
  for (const p of list) {
    const n = hazards.length;
    shootHazard(p.x, p.y, Math.atan2(p.vy, p.vx), Math.hypot(p.vx, p.vy) / (game.diff?.hazardSpeed || 1));
    if (hazards.length === n) return;
    const h = hazards[n];
    h.straight = true;
    if (own) { h.own = own; h.letter = p.ch; h.born = game.time; h.r = p.r ?? h.r; }
  }
}
/** What a monster's (or the boss's) step said happened. */
export function act(events, e) {
  for (const v of events) {
    if (v.type === 'hit') sim.hurtPlayer(v.x, v.y, v.by, !!e?.elite);
    else if (v.type === 'warn') sound.play('spawn');
    else if (v.type === 'pages') { rulePages(v.list, `page:${v.by}`, v.by === 'draft' ? 'scrawl' : v.list[0]?.ch ? 'glyph' : null); sound.play('shoot'); }
    else if (v.type === 'erase') { if (R?.live) applyInk(erase(R.ink, v.shape, refreshInkEnv(), v.stay)); }
    else if (v.type === 'word') sound.play('ring');
    else if (v.type === 'broken') sound.play('ping', 0.8);
    else if (v.type === 'thud') { shake(0.15); burst(v.x, v.y, 8, ['#fff3d6', '#1d1626'], 110, 0.4); }
  }
}

/** Give a newly arrived enemy its rules (e.w): the game owns x, y and hp, the rules own states and timers. */
function adopt(e) {
  e.fig = figure(R.seq++);
  e.cr = -100;   // only their attacks hurt
  e.born = game.time;
  if (e.w) return;
  if (e.type === 'typo') {
    const boss = game.diff?.kind === 'boss';
    const crew = newTypos(e.x, e.y, R.rng, boss ? R.rng.int(3, 4) : undefined);
    crew[0].x = e.x; crew[0].y = e.y; e.w = crew[0];
    for (const w of crew.slice(1)) R.born.push({ type: 'typo', w });
  } else if (e.type === 'pen') e.w = newPen(e.x, e.y, R.rng);
  else if (e.type === 'draft') e.w = newDraft(e.x, e.y, R.rng);
  else e.w = newBlot(e.x, e.y);
}
/** The other letters of a crew, and the small blots out of a big one: they arrive after the loop that made them. */
function hatch() {
  if (!R.born.length) return;
  for (const b of R.born) {
    const e = makeEnemy(b.type, b.w.x, b.w.y, { w: b.w, copy: true });
    adopt(e);
    if (b.type === 'typo') dress(e);
  }
  R.born.length = 0;
}
/** Letters and drafts are placed by their rules alone: no game movement, pushing or separation. */
function dress(e) { e.fixed = true; e.ghostT = 1e9; e.w.e = e; }

const sync = (e) => { const w = e.w; w.x = e.x; w.y = e.y; w.r = e.r; w.flash = e.flash > 0; return w; };
/** A crew moves as one: the first of its letters to be stepped in a frame steps them all. */
function stepCrew(e, dt) {
  const g = e.w.group;
  if (g.at === game.time) return;
  g.at = game.time;
  const crew = g.letters.filter((l) => !l.dead);
  for (const l of crew) if (l.e) sync(l.e);
  act(stepAll(crew, dt, refreshEnv()), e);
  for (const l of crew) if (l.e && !(l.e.stun > 0)) { l.e.x = l.x; l.e.y = l.y; }
}
function stepMonsterOf(e, dt, m) {
  if (!e.fig) { adopt(e); if (e.type === 'typo' || e.type === 'draft') dress(e); }
  if (e.type === 'typo') { stepCrew(e, dt); return; }
  const w = sync(e), x = e.x, y = e.y;
  act(stepAll([w], dt, refreshEnv()), e);
  if (e.type === 'draft') { e.x = w.x; e.y = w.y; return; }
  e.under = w.under;
  const exact = e.type === 'pen' ? w.state !== 'idle' : w.state === 'hidden' || w.state === 'rise';
  e.float = e.type === 'pen' ? w.state === 'strike' || w.state === 'lifted' : w.state === 'hidden';
  if (e.float || e.under) { e.ghostT = 0.2; e.vx = e.vy = 0; }
  if (exact) { e.x = w.x; e.y = w.y; m.x = m.y = 0; } else { m.x = (w.x - x) / dt; m.y = (w.y - y) / dt; }
}

const FIT = { pen: fitPen, blot: fitBlot, blotling: fitBlot, draft: fitDraft };
const DRAW = { pen: [ART.drawPen, ART.drawPenTell], blot: [ART.drawBlot, ART.drawBlotTell], blotling: [ART.drawBlot, ART.drawBlotTell], draft: [ART.drawDraft, ART.drawDraftTell] };
const posed = (e) => { sync(e); const f = FIT[e.type](e.w, e.fig, player); f.x = e.x; f.y = e.y; f.r = e.r; f.flash = e.flash > 0; return f; };
const SPLIT = 0.45;
function paint(ctx, e, tell) {
  if (!R || !e.fig) return;
  if (e.type === 'typo') {
    const g = e.w.group;
    if (e.w !== g.letters.find((l) => !l.dead)) return;   // one picture for the crew
    for (const l of g.letters) if (l.e) l.flash = l.e.flash > 0;
    const f = fitTypos(g, g.fig ||= figure(e.fig.seed), player);
    (tell ? ART.drawTyposTell : ART.drawTypos)(ctx, f, artEnv());
  } else if (!(e.type === 'blotling' && game.time - e.born < SPLIT)) DRAW[e.type][tell ? 1 : 0](ctx, posed(e), artEnv());
}
const monster = { step(e, dt, m) { if (R?.live && dt > 0) stepMonsterOf(e, dt, m); }, draw(ctx, e) { paint(ctx, e, false); }, tell(ctx, e) { paint(ctx, e, true); } };
for (const type of ['typo', 'pen', 'blot', 'blotling', 'draft']) addMonster(type, monster);

/** A book (or anything) landed: a letter of a word being warned or done breaks it. */
function hit(e) { if (R?.live && e.type === 'typo' && e.w) act(struck(e.w, refreshEnv()), e); }
function kill(e) {
  if (e.type === 'boss') { e.remains?.(e); return; }   // the Ghostwriter: boss-ghostwriter.js
  if (!R?.live || !e.fig) return;
  if (e.w) e.w.dead = true;
  if (e.type === 'typo') return;
  const big = e.type === 'blot';
  const f = posed(e);
  if (big) for (const w of split(e.w, refreshEnv())) R.born.push({ type: 'blotling', w });
  R.corpses.push({ at: game.time, fig: f, draw: DRAW[e.type][0], keep: big ? SPLIT : 0.5, state: big ? 'split' : 'defeated' });
  if (big) f.to = e.w.to;
}
/** First Draft copies your throws: note the angle, the throw itself stays the game's. */
function threw(p) { if (R) R.threw = p.aim; return false; }

// ---------------------------------------------------------------- the end of the story
export const ENDING = { fallen: 2.4, lines: ['Every author you beat was him.', 'There is nobody left to write it.', 'The page is yours now.'], every: 1, dur: 5.8 };
/** The Ghostwriter has fallen: his last scene (fig = his picture), then the closing lines. The room is not cleared until they are done. */
export function startEnding(fig) {
  if (!R || R.ending) return;
  spawnQueue.length = 0; telegraphs.length = 0;
  R.ending = { t: 0, fig, done: false };
  hooks.bossFell?.();   // the chapter is won here: saved now, not after the closing lines
  if (typeof addEventListener !== 'function') return;
  const end = R.ending, skip = () => { if (end.t > 0.4) end.done = true; };   // not the tap that was already aiming
  addEventListener('pointerdown', skip, { capture: true });
  addEventListener('keydown', skip, { capture: true });
  end.off = () => { removeEventListener('pointerdown', skip, { capture: true }); removeEventListener('keydown', skip, { capture: true }); };
}
function stepEnding(dt) {
  const end = R.ending;
  game.bannerT = 0;   // no banner over his last scene (the chapter's own comes after)
  player.inv = Math.max(player.inv, 0.5);
  stepStoryEnd(end, dt, ENDING.dur, { lists: [R.born, enemies, spawnQueue, telegraphs, hazards], event: game.event });
  if (end.done) { end.off?.(); end.off = null; }
}
function drawEnding(ctx) {
  const end = R.ending;
  if (!end) return;
  const a = artEnv(), f = end.fig;
  f.t = end.t; f.k = Math.min(1, end.t / ENDING.fallen);
  ART.drawGhostwriter(ctx, f, a); ART.drawGhostwriterTell(ctx, f, a);
  const from = ENDING.fallen;
  if (end.done || end.t < from) return;   // over (run out or tapped through): the chapter's banner and stats get a clean room
  ctx.save();
  ctx.fillStyle = `rgba(7,5,13,${Math.min(0.72, (end.t - from) * 1.5)})`; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 ${readable(22)}px ${ROUND}`; ctx.fillStyle = '#fff3d6';
  ENDING.lines.forEach((line, i) => {
    const k = Math.max(0, Math.min(1, (end.t - from - i * ENDING.every) * 2.5));
    if (k > 0) { ctx.globalAlpha = k; ctx.fillText(line, W / 2, H / 2 + (i - (ENDING.lines.length - 1) / 2) * 34); }
  });
  ctx.restore();
}

function stepRoom(dt) {
  if (R.ending) stepEnding(dt);   // before `live`: his scene always runs out
  if (!R.live) return;
  for (const e of enemies) if (!e.fig && (FIT[e.type] || e.type === 'typo')) { adopt(e); if (e.type === 'typo' || e.type === 'draft') dress(e); }
  hatch();
  R.threw = null;
  applyInk(stepInk(R.ink, dt, refreshInkEnv()));
  keepReachable();
}

function newRoom() {
  const boss = game.diff?.kind === 'boss' && wingDef().boss === 'ghostwriter';
  if (boss) openStage(arena, ghostKeepOut(W, H), COLS, CELL);
  return { boss, live: false, ink: null, extra: wingDef().ink?.extra ?? 1, shelf: Uint8Array.from(arena.walk || arena.solid),
    rng: new Rng(hashString(`ink:${game.seed}:${game.wingN}:${game.wave}`)), seq: 1, born: [], corpses: [], threw: null, ending: null, sheet: null, floor: {}, holeMask: new Uint8Array(COLS * ROWS), holeRects: [], solidRects: [], walls: [] };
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
const page = {};
/** The pages drawn here: a Draft's scrawled book, a letter of a word. */
function eachPage(tell) {
  return (ctx) => {
    const a = artEnv();
    for (const h of hazards) {
      if (h.own !== 'scrawl' && h.own !== 'glyph') continue;
      page.x = h.x; page.y = h.y; page.vx = h.vx; page.vy = h.vy; page.ch = h.letter; page.r = h.r; page.t = game.time - h.born; page.a = undefined;
      if (h.own === 'scrawl') { page.a = 0; page.r = 8; (tell ? ART.drawScrawlTell : ART.drawScrawl)(ctx, page, a); }
      else (tell ? ART.drawLetterPageTell : ART.drawLetterPage)(ctx, page, a);
    }
  };
}
const pages = eachPage(false), pageTells = eachPage(true);
function drawFloorOver(ctx) {
  if (!R?.live) return;
  const a = artEnv();
  for (let i = R.corpses.length - 1; i >= 0; i--) {
    const c = R.corpses[i], age = game.time - c.at;
    if (age > c.keep) { R.corpses.splice(i, 1); continue; }
    override(c.fig, c.state, age, c.keep);
    c.draw(ctx, c.fig, a);
  }
}
function drawLit(ctx) { if (R?.live) { ART.drawFloorTell(ctx, R.sheet, fitFloor(R.ink, R.floor), artEnv()); pageTells(ctx); } }

addMechanic('ink', {
  roomStart() { R = newRoom(); },
  placed,
  // `extra` scales the room's noise reinforcements (chapter 1 calls fewer); set here, after the room's noise has started
  step(dt) {
    if (!R) return;
    if (R.extra !== 1) { game.noise.extra *= R.extra; R.extra = 1; }
    monsterEnv.lanes = lanesOut(enemies.map((e) => !e.dead && (e.gw || e.type === 'pen' && e.w)));
    stepRoom(dt);
  },
  noise,
  playerWalls,
  hit,
  kill,
  throw: threw,
  leave() {
    R?.ending?.off?.();
    for (const t of R?.sheet?.tiles || []) { t.body.width = 0; t.edge.width = 0; }   // free the sheets at once (about 23 MB a room)
    if (R?.sheet) ART.freeFloor(R.sheet);
    R = null;
    queueMicrotask(() => { if (mech !== MECHANICS.ink) cacheDrop(OWN_ART); });   // the next room may be this book's too
  },
  drawGround,
  drawFloor: drawFloorOver,
  drawOver: pages,
  drawLit,
  drawAbove(ctx) { if (R?.live) drawEnding(ctx); },
  canFinish: () => !R?.ending || R.ending.done,
  holdSpawns: () => !!R?.ending,
  drawHud(ctx, left = 8, top = 78) { if (R?.live) ART.drawEraserNoise(ctx, left, top, R.ink.level, artEnv()); },
  paintFloor(g) { ART.paintFloor(g, W, H, (roomSeed('floor') % 97) + 1); },
  paintShelf(g, s) { ART.paintShelf(g, s.x, s.y, s.w, s.h, (((s.x * 7 + s.y * 13) / 30) | 0) % 89 + 1); },
});

/** The running room's floor (null outside one): the boss, the debug hook, the bot and QA read it. */
export const inkRoom = () => R?.live ? R : null;
