// The glue for the special rooms (2.1): one room in chapter 2 and one in chapter 4 of each book, in place of a normal room.
// It runs as the room's mechanic ('special'), INSTEAD of the book's own, so no room has to know about vines, gears or ink.
//
// THE CONTRACT: src/specials/<book>.js default-exports
//   { id, book, title, line, rule,                 line = the goal in one short sentence (the room banner); rule = the same in 2 to 4 words (stays under the timer)
//     create(rng, f, tier) -> s,                   f = makeField(arena) (specials/place.js): { W, H, cell, cols, rows, solid(x,y), spawn }
//                                                  tier 1 = chapter 2, 2 = chapter 4 (harder). All state goes in s.
//     step(s, dt, c) -> events,                    c = { player, W, H, noise, solid, wet, enemies, awake, books, heard: [{x,y,kind}], motion }
//                                                  (read only; heard = 'throw' | 'dash' | 'kill' | 'shhh' since the last step;
//                                                  awake = a monster is alive or on its way)
//     goal(s) -> { n, of, left, x, y },            the counter, seconds left, and where the next thing to do is (it glows)
//     spots(s) -> [{ shape, x, y, r | w,h, kind, state, k?, reach?, light? }],
//                                                  shape 'circle' | 'rect'; state 'next' | 'idle' | 'held' | 'done'; k = progress 0..1
//     bot(s, c) -> { x, y },                       the point a sensible player walks at next (specials/place.js route())
//   }
//   Optional: keep(s) -> shapes (as spots) nothing else may lie on; needed when the picture is bigger than its spots, or moves ·
//     quiet (the room's own monsters wait until it fails) · throws: false (your throws and companions wait, but ONLY while
//     nothing is awake: no room may send monsters at someone who can't fight back) · fightRule (the rule line while something is awake) ·
//     playerSpeed(s, x, y) · targets(s) (auto-aim) ·
//     won (the big word when it is won) · band(H) -> [y0, y1] (no shelves there) ·
//     draw(s, ctx, env): all the room's own shapes, for the artist. Called twice a frame: env.lit false = bodies on the floor,
//     env.lit true = line work over the lights (stroke style is set). env.spots = spots(s). A spot with ring: false gets no outline.
//   Events: { type: 'sound', name } · { type: 'burst', x, y, colors? } · { type: 'float', x, y, text } · { type: 'noise', v } ·
//           { type: 'spawn', cost } (monsters from the wing's mix) · { type: 'push', dx, dy } (carry the player) ·
//           { type: 'spend', book } (a thrown book is used up) · { type: 'done' } · { type: 'fail' }
// Failing costs nothing: the room goes on as a normal clear room. Winning ends it with a better pick (or double fines after a Rare door).
import { ROUND, readable } from './roomtext.js';
import { SPECIALS } from './specials/index.js';
import { thin, makeField, clearBand, keepOut, clearOf, nudge, DROP, markerAt, ARROW, HOP, TOP, lateSpawns } from './specials/place.js';
import { addMechanic } from './mechanics.js';
import { ENEMY_TYPES } from './waves.js';
import { composeExtra, layoutSeed, specialRoom, specialTier } from './story.js';
import { bookOf } from './books.js';
import { W, H, CELL, COLS } from './arena.js';
import { game, arena, player, enemies, telegraphs, books, spawnQueue, setSpawnQueue, settings, sound, UW, uiK, viewScale } from './state.js';
import { burst, floatText } from './effects.js';
import { sim } from './sim.js';
import { Rng, hashString, TAU, clamp } from './util.js';

const STRETCH = 35;   // s: the room's monsters arrive spread over at least this long
export const HARD_CAP = 80;   // s: no room runs longer

let run = null;   // { mod, s, heard, stash, over: null | 'done' | 'fail', t, rng }

/** The special room's module for this wing and room, or null (also null while its book's room isn't written yet). */
export const specialAt = (wing, room) => (room === specialRoom(wing) ? SPECIALS.find((m) => m.book === bookOf(wing)?.id) || null : null);

/** Called by startWave as soon as the arena exists, before anything is drawn or routed on it. */
export function prepareArena(mod, a) { if (mod.band) clearBand(a, ...mod.band(H)); }

// A book's own monsters are moved and drawn by the book's mechanic, which is not running here (they would stand still, unseen),
// and water monsters have no water. So a special room sends only the common ones.
const common = (s) => (ENEMY_TYPES[s.type]?.optIn ? { type: 'bunny', elite: s.elite, t: s.t } : s);

/** Called by startWave once the room's spawn list is made. */
export function startSpecialRoom(mod) {
  const rng = new Rng(hashString(`special:${layoutSeed(game.wingN, game.wave)}`));
  run = { mod, s: mod.create(rng, makeField(arena), specialTier(game.wingN)), heard: [], stash: null, over: null, t: 0, rng: new Rng(hashString(`special-wake:${game.seed}:${game.wingN}:${game.wave}`)) };
  setSpawnQueue(thin(spawnQueue, run.s.crowd).map(common));
  if (mod.quiet) { run.stash = spawnQueue; setSpawnQueue([]); return; }
  const last = spawnQueue.reduce((a, s) => Math.max(a, s.t), 0);
  if (last > 0 && last < STRETCH) for (const s of spawnQueue) s.t *= STRETCH / last;
}

const on = () => !!run && !run.over;
/** Is a monster alive, announced or about to be? Then you may fight, in every special room (2.2.2). */
const awake = () => spawnQueue.length > 0 || telegraphs.length > 0 || enemies.some((e) => !e.dead);
/** The room holds your throws, and everything that fights beside you waits too. */
const holding = () => on() && run.mod.throws === false && !awake();
const ruleNow = () => (run.mod.fightRule && awake() ? run.mod.fightRule : run.mod.rule);
/** Does a dash wake something here, now? The DASH button is dimmed (it still works). */
export const dashIsNoise = () => on() && !!run.mod.quiet && !awake();
/** May a thing of this size (specials/place.js) lie here? Always true outside a special room. */
export const clearSpot = (x, y, size) => !shown() || clearOf(keepOut(run.mod, run.s), x, y, size);
/** Where a dropped heart or coffee comes to rest: never on top of what the room is about. */
export const dropSpot = (x, y) => (shown() ? nudge(run.s.f, keepOut(run.mod, run.s), x, y, DROP) : { x, y });
/** Drawn while it runs, and after it is won until the next room: the last book, valve or coupling gets to finish. */
const shown = () => !!run && run.over !== 'fail' && game.state !== 'title';
const view = () => ({ player, W, H, noise: game.noise.n, solid: run.s.f.solid, wet: (x, y) => !!arena.water && arena.water[Math.floor(y / CELL) * COLS + Math.floor(x / CELL)] === 1,
  enemies, awake: awake(), books, heard: run.heard, motion: settings.motion });

function finish(how) {
  if (run.over) return;
  run.over = how;
  if (how !== 'fail') return;
  game.bannerT = 0;   // the answer shows at once
  // The room carries on as a normal one: what was held back arrives now.
  if (run.stash) { spawnQueue.push(...lateSpawns(run.stash, game.waveT, STRETCH)); spawnQueue.sort((a, b) => a.t - b.t); run.stash = null; }
  sim.banner('NEVER MIND.', 'Clear the room.', 2);
}

function handle(ev) {
  if (ev.type === 'sound') sound.play(ev.name);
  else if (ev.type === 'burst') burst(ev.x, ev.y, 14, ev.colors || ['#9be7dc', '#ffffff'], 140, 0.5);
  else if (ev.type === 'float') floatText(ev.x, ev.y, ev.text, '#cfe8ff', 16, 1);
  else if (ev.type === 'noise') game.noise.n = clamp(game.noise.n + ev.v, 0, 1);
  else if (ev.type === 'spawn') {
    composeExtra(game.wingN, game.wave, run.rng, game.diff, ev.cost).map(common).forEach((s, i) => spawnQueue.push({ type: s.type, elite: s.elite, t: game.waveT + 0.2 + i * 0.2 }));
    spawnQueue.sort((a, b) => a.t - b.t);
  } else if (ev.type === 'push') { player.x = clamp(player.x + ev.dx, 9, W - 9); player.y = clamp(player.y + ev.dy, 9, H - 9); }
  else if (ev.type === 'spend') { const i = books.indexOf(ev.book); if (i >= 0) books.splice(i, 1); }
  else if (ev.type === 'done') finish('done');
  else if (ev.type === 'fail') finish('fail');
}

// ---- drawing: plain shapes, never the red of danger or the gold of elites ----
const COL = { next: '#9be7dc', idle: '#7d93b8', held: '#cfe8ff', done: '#5f7f78' };
const FILL = '#35566a';

function path(ctx, p, grow = 0) {
  ctx.beginPath();
  if (p.shape === 'rect') ctx.rect(p.x - p.w / 2 - grow, p.y - p.h / 2 - grow, p.w + grow * 2, p.h + grow * 2);
  else ctx.arc(p.x, p.y, p.r + grow, 0, TAU);
}

const env = (lit, spots) => ({ lit, spots, time: game.time, motion: settings.motion });

function drawFloor(ctx) {
  if (!shown()) return;
  const spots = run.mod.spots(run.s);
  ctx.save();
  if (run.mod.draw) run.mod.draw(run.s, ctx, env(false, spots));
  else for (const p of spots) { path(ctx, p); ctx.fillStyle = FILL; ctx.fill(); }
  ctx.restore();
}

/** After the lights, added on top so nothing underneath is hidden: every live spot shows in the dark and the next one glows. */
function drawLit(ctx) {
  if (!shown()) return;
  const pulse = settings.motion ? 0.5 + 0.5 * Math.sin(game.time * 5) : 0.6, spots = run.mod.spots(run.s);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of spots) if (p.light) { const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.light); g.addColorStop(0, 'rgba(190,215,255,0.5)'); g.addColorStop(1, 'rgba(190,215,255,0)'); ctx.fillStyle = g; ctx.fillRect(p.x - p.light, p.y - p.light, p.light * 2, p.light * 2); }
  if (run.mod.draw) { ctx.globalAlpha = 0.55; ctx.lineWidth = 2; ctx.strokeStyle = '#8fa6cf'; run.mod.draw(run.s, ctx, env(true, spots)); }
  for (const p of spots) {
    if (p.ring === false || p.state === 'done' || p.kind === 'water') continue;
    ctx.strokeStyle = COL[p.state] || COL.idle;
    ctx.globalAlpha = p.state === 'next' ? 0.6 + 0.4 * pulse : 0.7; ctx.lineWidth = p.state === 'next' ? 3.5 : 2;
    path(ctx, p, p.state === 'next' ? 3 + 4 * pulse : 1); ctx.stroke();
    if (p.reach && p.state === 'next') { ctx.globalAlpha = 0.25; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p.x, p.y, p.reach, 0, TAU); ctx.stroke(); }
    if (p.k > 0) { ctx.globalAlpha = 1; ctx.lineWidth = 4; ctx.strokeStyle = '#cfe8ff'; ctx.beginPath(); ctx.arc(p.x, p.y, (p.r || 12) + 8, -Math.PI / 2, -Math.PI / 2 + TAU * p.k); ctx.stroke(); }
  }
  ctx.restore();
}

const arrowK = () => Math.max(uiK, 1 / viewScale);   // never under 16 px on the screen
const arrow = () => markerAt(run.mod, run.s, W, H, arrowK(), Math.max(TOP, 82 * uiK));
/** The one arrow all seven rooms share, over the monsters, their flashes and the numbers. */
function drawMarker(ctx) {
  const m = on() && game.state !== 'title' && arrow(); if (!m) return;
  const hop = settings.motion ? HOP * Math.abs(Math.sin(game.time * 4.5)) : 0;
  ctx.save(); ctx.translate(m.x, m.y - m.dir * hop * arrowK()); ctx.scale(arrowK(), arrowK() * m.dir);
  ctx.beginPath(); for (const [x, y] of [[0, 0], [-10, -9], [-4, -9], [-4, -ARROW], [4, -ARROW], [4, -9], [10, -9]]) ctx.lineTo(x, y); ctx.closePath();
  ctx.lineJoin = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = '#0c1420'; ctx.stroke(); ctx.lineWidth = 2; ctx.strokeStyle = '#e9fffa'; ctx.stroke(); ctx.fillStyle = '#35dcc6'; ctx.fill();
  ctx.restore();
}

const BONUS = { jump: 3, secs: 2 };   // the timer went up by more than `jump` s (a wagon cut loose): shown beside it for `secs`
/** The one counter in the top strip, and the rule under it. */
function drawHud(ctx) {
  if (!on() || game.state !== 'playing') return;
  const g = run.mod.goal(run.s), t = Math.ceil(g.left);
  const text = `${run.mod.title}  ${g.n}/${g.of}  ·  ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  ctx.save();
  ctx.font = `800 ${readable(15 * uiK) / uiK}px ${ROUND}`; ctx.textAlign = 'center';
  ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.strokeText(text, UW / 2, 45);
  ctx.fillStyle = '#cfe8ff'; ctx.fillText(text, UW / 2, 45);
  const rule = ruleNow(); if (rule) { ctx.strokeText(rule, UW / 2, 61); ctx.fillStyle = COL.next; ctx.fillText(rule, UW / 2, 61); }
  if (run.bonus && game.time - run.bonus.at < BONUS.secs) { const x = UW / 2 + ctx.measureText(text).width / 2 + 12; ctx.textAlign = 'left'; ctx.strokeText(run.bonus.text, x, 45); ctx.fillStyle = COL.next; ctx.fillText(run.bonus.text, x, 45); }
  ctx.restore();
}

addMechanic('special', {
  step(dt) {
    if (!on()) return;
    run.t += dt; const before = run.mod.goal(run.s).left;
    const events = run.mod.step(run.s, dt, view());
    run.heard.length = 0;
    for (const ev of events) handle(ev);
    const up = run.mod.goal(run.s).left - before; if (up > BONUS.jump) run.bonus = { text: `+${Math.round(up)} s`, at: game.time };
    if (run.t >= HARD_CAP) finish('fail');
  },
  noise(x, y, loud, kind) { if (on()) run.heard.push({ x, y, kind }); },
  leave() { run = null; },
  canFinish: () => !run || run.over === 'fail',
  throwsOn: () => !holding(),
  calm: holding,
  playerSpeed: (x, y) => (on() && run.mod.playerSpeed ? run.mod.playerSpeed(run.s, x, y) : 1),
  targets: () => (on() && run.mod.targets ? run.mod.targets(run.s) : []),
  ownsStrip: () => on(),
  ruleLine: () => on() && !!run.mod.rule,   // what hangs under the room's name then starts lower (render.js)
  goalSpot: () => (on() ? arrow()?.spot || null : null),
  specialDone: () => run?.over === 'done',
  wonWord: () => (run?.over === 'done' ? run.mod.won || 'DONE!' : null),
  drawFloor, drawLit, drawMarker, drawHud,
});

/** For the debug hook and the balance bot. */
export const specialState = () => run && { id: run.mod.id, rule: ruleNow(), awake: awake(), holding: holding(), over: run.over, t: run.t, s: run.s, goal: run.mod.goal(run.s), spots: run.mod.spots(run.s), marker: on() ? arrow() : null, bot: () => run.mod.bot(run.s, view()) };
