// The glue for the special rooms (2.1): one room in chapter 2 and one in chapter 4 of each book, in place of a normal room.
// It runs as the room's mechanic ('special'), INSTEAD of the book's own, so no room has to know about vines, gears or ink.
//
// THE CONTRACT: src/specials/<book>.js default-exports
//   { id, book, title, line,                       line = the goal in one short sentence (the room banner)
//     create(rng, f, tier) -> s,                   f = makeField(arena) (specials/place.js): { W, H, cell, cols, rows, solid(x,y), spawn }
//                                                  tier 1 = chapter 2, 2 = chapter 4 (harder). All state goes in s.
//     step(s, dt, c) -> events,                    c = { player, W, H, noise, solid, wet, enemies, books, heard: [{x,y,kind}], motion }
//                                                  (read only; heard = 'throw' | 'dash' | 'kill' | 'shhh' since the last step)
//     goal(s) -> { n, of, left, x, y },            the counter, seconds left, and where the next thing to do is (it glows)
//     spots(s) -> [{ shape, x, y, r | w,h, kind, state, k?, reach?, light? }],
//                                                  shape 'circle' | 'rect'; state 'next' | 'idle' | 'held' | 'done'; k = progress 0..1
//     bot(s, c) -> { x, y },                       the point a sensible player walks at next (specials/place.js route())
//   }
//   Optional: quiet (the room's own monsters wait until it fails) · throws: false · playerSpeed(s, x, y) · targets(s) (auto-aim) · draw(s, ctx, env)
//   Events: { type: 'sound', name } · { type: 'burst', x, y, colors? } · { type: 'float', x, y, text } · { type: 'noise', v } ·
//           { type: 'spawn', cost } (monsters from the wing's mix) · { type: 'push', dx, dy } (carry the player) ·
//           { type: 'spend', book } (a thrown book is used up) · { type: 'done' } · { type: 'fail' }
// Failing costs nothing: the room goes on as a normal clear room. Winning ends it with a better pick (or double fines after a Rare door).
import { SPECIALS } from './specials/index.js';
import { makeField } from './specials/place.js';
import { addMechanic } from './mechanics.js';
import { composeExtra, layoutSeed, specialRoom, specialTier } from './story.js';
import { bookOf } from './books.js';
import { W, H, CELL, COLS } from './arena.js';
import { game, arena, player, enemies, books, spawnQueue, setSpawnQueue, settings, sound, UW } from './state.js';
import { burst, floatText } from './effects.js';
import { sim } from './sim.js';
import { Rng, hashString, TAU, clamp } from './util.js';

const STRETCH = 35;   // s: the room's monsters arrive spread over at least this long
export const HARD_CAP = 80;   // s: no room runs longer

let run = null;   // { mod, s, heard, stash, over: null | 'done' | 'fail', t, rng }

/** The special room's module for this wing and room, or null (also null while its book's room isn't written yet). */
export const specialAt = (wing, room) => (room === specialRoom(wing) ? SPECIALS.find((m) => m.book === bookOf(wing)?.id) || null : null);

/** Called by startWave once the room's spawn list is made. */
export function startSpecialRoom(mod) {
  const rng = new Rng(hashString(`special:${layoutSeed(game.wingN, game.wave)}`));
  run = { mod, s: mod.create(rng, makeField(arena), specialTier(game.wingN)), heard: [], stash: null, over: null, t: 0, rng: new Rng(hashString(`special-wake:${game.seed}:${game.wingN}:${game.wave}`)) };
  if (mod.quiet) { run.stash = spawnQueue; setSpawnQueue([]); return; }
  const last = spawnQueue.reduce((a, s) => Math.max(a, s.t), 0);
  if (last > 0 && last < STRETCH) for (const s of spawnQueue) s.t *= STRETCH / last;
}

const on = () => !!run && !run.over;
const view = () => ({ player, W, H, noise: game.noise.n, solid: run.s.f.solid, wet: (x, y) => !!arena.water && arena.water[Math.floor(y / CELL) * COLS + Math.floor(x / CELL)] === 1,
  enemies, books, heard: run.heard, motion: settings.motion });

function finish(how) {
  if (run.over) return;
  run.over = how;
  if (how !== 'fail') return;
  // The room carries on as a normal one: what was held back arrives now.
  if (run.stash) { for (const s of run.stash) spawnQueue.push({ ...s, t: game.waveT + 1 + s.t }); spawnQueue.sort((a, b) => a.t - b.t); run.stash = null; }
  sim.banner(run.mod.title.toUpperCase(), 'Never mind. Clear the room.', 2);
}

function handle(ev) {
  if (ev.type === 'sound') sound.play(ev.name);
  else if (ev.type === 'burst') burst(ev.x, ev.y, 14, ev.colors || ['#9be7dc', '#ffffff'], 140, 0.5);
  else if (ev.type === 'float') floatText(ev.x, ev.y, ev.text, '#cfe8ff', 16, 1);
  else if (ev.type === 'noise') game.noise.n = clamp(game.noise.n + ev.v, 0, 1);
  else if (ev.type === 'spawn') {
    composeExtra(game.wingN, game.wave, run.rng, game.diff, ev.cost).forEach((s, i) => spawnQueue.push({ type: s.type, elite: s.elite, t: game.waveT + 0.2 + i * 0.2 }));
    spawnQueue.sort((a, b) => a.t - b.t);
  } else if (ev.type === 'push') { player.x = clamp(player.x + ev.dx, 9, W - 9); player.y = clamp(player.y + ev.dy, 9, H - 9); }
  else if (ev.type === 'spend') { const i = books.indexOf(ev.book); if (i >= 0) books.splice(i, 1); }
  else if (ev.type === 'done') finish('done');
  else if (ev.type === 'fail') finish('fail');
}

// ---- drawing: plain shapes, never the red of danger or the gold of elites ----
const COL = { next: '#9be7dc', idle: '#7d93b8', held: '#cfe8ff', done: '#5f7f78' };
const FILL = { water: 'rgba(60,120,200,0.34)', car: '#6a5f92', book: '#8fb8ff', gap: '#2b4a63', board: 'rgba(150,120,95,0.55)', valve: '#35566a', candle: '#e8eefc', coupling: '#59708a' };

function path(ctx, p, grow = 0) {
  ctx.beginPath();
  if (p.shape === 'rect') ctx.rect(p.x - p.w / 2 - grow, p.y - p.h / 2 - grow, p.w + grow * 2, p.h + grow * 2);
  else ctx.arc(p.x, p.y, p.r + grow, 0, TAU);
}

function drawFloor(ctx) {
  if (!on() || game.state === 'title') return;
  for (const p of run.mod.spots(run.s)) {
    path(ctx, p);
    ctx.fillStyle = FILL[p.kind] || '#35566a'; ctx.fill();
    if (p.kind === 'water') continue;
    ctx.lineWidth = 2; ctx.strokeStyle = COL[p.state] || COL.idle; ctx.stroke();
  }
  run.mod.draw?.(run.s, ctx, { time: game.time, motion: settings.motion });
}

/** The few lines that say what a shape is: a book's spine, a valve's wheel, a board's seam, a candle's flame, a car's wheels. */
function mark(ctx, p) {
  const { x, y } = p;
  ctx.beginPath();
  if (p.kind === 'book') { ctx.moveTo(x - p.w / 2 + 4, y - p.h / 2); ctx.lineTo(x - p.w / 2 + 4, y + p.h / 2); ctx.moveTo(x - 1, y - 4); ctx.lineTo(x + p.w / 2 - 3, y - 4); }
  else if (p.kind === 'valve') for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI, c = Math.cos(a) * p.r, s = Math.sin(a) * p.r; ctx.moveTo(x - c, y - s); ctx.lineTo(x + c, y + s); }
  else if (p.kind === 'board') { ctx.moveTo(x - p.w / 2, y); ctx.lineTo(x + p.w / 2, y); }
  else if (p.kind === 'candle') { ctx.moveTo(x, y - p.r - 2); ctx.quadraticCurveTo(x + 5, y - p.r - 9, x, y - p.r - (p.state === 'done' ? 16 : 7)); }
  else if (p.kind === 'car') for (const u of [-0.32, -0.16, 0.16, 0.32]) { ctx.moveTo(x + u * p.w + 7, y + p.h / 2); ctx.arc(x + u * p.w, y + p.h / 2, 7, 0, TAU); }
  else if (p.kind === 'coupling') { ctx.moveTo(x - 17, y); ctx.lineTo(x + 17, y); }
  ctx.stroke();
}

/** After the lights, added on top so nothing underneath is hidden: every live spot shows in the dark and the next one glows. */
function drawLit(ctx) {
  if (!on() || game.state === 'title') return;
  const pulse = settings.motion ? 0.5 + 0.5 * Math.sin(game.time * 5) : 0.6;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of run.mod.spots(run.s)) {
    if (p.kind === 'water') {   // the water's edge
      ctx.globalAlpha = 0.55; ctx.fillStyle = '#4f8fe0'; ctx.fillRect(p.x - p.w / 2, p.y - p.h / 2, p.w, 3); continue;
    }
    if (p.light) { const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.light); g.addColorStop(0, 'rgba(190,215,255,0.5)'); g.addColorStop(1, 'rgba(190,215,255,0)'); ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(p.x - p.light, p.y - p.light, p.light * 2, p.light * 2); }
    ctx.strokeStyle = p.kind === 'car' ? '#8f86b8' : COL[p.state] || COL.idle;
    ctx.globalAlpha = p.state === 'done' ? 0.25 : p.kind === 'board' ? 0.45 : 0.75; ctx.lineWidth = 2;
    mark(ctx, p);
    if (p.state === 'done') continue;
    if (p.kind === 'car') { path(ctx, p); ctx.stroke(); continue; }
    ctx.globalAlpha = p.state === 'next' ? 0.6 + 0.4 * pulse : p.kind === 'board' ? 0.4 : 0.7; ctx.lineWidth = p.state === 'next' ? 3.5 : 2;
    path(ctx, p, p.state === 'next' ? 3 + 4 * pulse : 1); ctx.stroke();
    if (p.reach && p.state === 'next') { ctx.globalAlpha = 0.25; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p.x, p.y, p.reach, 0, TAU); ctx.stroke(); }
    if (p.k > 0) { ctx.globalAlpha = 1; ctx.lineWidth = 4; ctx.strokeStyle = '#cfe8ff'; ctx.beginPath(); ctx.arc(p.x, p.y, (p.r || 12) + 8, -Math.PI / 2, -Math.PI / 2 + TAU * p.k); ctx.stroke(); }
  }
  ctx.restore();
}

/** The one counter in the top strip. */
function drawHud(ctx) {
  if (!on() || game.state !== 'playing') return;
  const g = run.mod.goal(run.s), t = Math.ceil(g.left);
  const text = `${run.mod.title}  ${g.n}/${g.of}  ·  ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  ctx.save();
  ctx.font = '700 15px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.strokeText(text, UW / 2, 45);
  ctx.fillStyle = '#cfe8ff'; ctx.fillText(text, UW / 2, 45);
  ctx.restore();
}

addMechanic('special', {
  step(dt) {
    if (!on()) return;
    run.t += dt;
    const events = run.mod.step(run.s, dt, view());
    run.heard.length = 0;
    for (const ev of events) handle(ev);
    if (run.t >= HARD_CAP) finish('fail');
  },
  noise(x, y, loud, kind) { if (on()) run.heard.push({ x, y, kind }); },
  leave() { run = null; },
  canFinish: () => !run || run.over === 'fail',
  throwsOn: () => !(on() && run.mod.throws === false),
  playerSpeed: (x, y) => (on() && run.mod.playerSpeed ? run.mod.playerSpeed(run.s, x, y) : 1),
  targets: () => (on() && run.mod.targets ? run.mod.targets(run.s) : []),
  ownsStrip: () => on(),
  specialDone: () => run?.over === 'done',
  drawFloor, drawLit, drawHud,
});

/** For the debug hook and the balance bot. */
export const specialState = () => run && { id: run.mod.id, over: run.over, t: run.t, s: run.s, goal: run.mod.goal(run.s), bot: () => run.mod.bot(run.s, view()) };
