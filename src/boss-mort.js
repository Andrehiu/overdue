// Mort Script in the game: his rules (src/mort.js) wired to The Quiet One's room (src/mechanic-quiet-one.js) and the art.
import { W, H } from './arena.js';
import { MORT, newMort, mortStep, besideHim, bait, struck, untouched, fanAngles } from './mort.js';
import { SOUND } from './quiet-one.js';
import { addBoss } from './monsters.js';
import { quietRoom } from './mechanic-quiet-one.js';
import { drawMort, drawMortTell, SIGN } from './art/horror.js';
import { figure, override } from './fit/common.js';
import { game, player, settings, sound } from './state.js';
import { Rng, hashString } from './util.js';
import { setHazPat, shootHazard } from './hazards.js';
import { toast } from './screens.js';
import { burst } from './effects.js';
import { sim } from './sim.js';

const HINT = "Books can't hurt him. Bring the noise to him.";
const art = { time: 0, motion: true, look: player };
const near = { x: 0, y: 0 };   // drawn inside the boss frame, which is already at his place
const COMING = new Set(['listen', 'notice', 'hunt', 'reach']);

/** The Quiet One strikes him, or a book bounces: returns true when `src` must do nothing to him. */
function ward(e, src, book) {
  if (src === 'quiet') { struck(e.m); burst(e.x, e.y - 30, 14, ['#ffe2d8', '#ff4d5e'], 200, 0.5); sound.play('crit'); return false; }
  untouched(e.m);
  if (book) {
    const dx = book.x - e.x, dy = book.y - e.y, d = Math.hypot(dx, dy) || 1, s = Math.hypot(book.vx, book.vy);
    book.vx = (dx / d) * s; book.vy = (dy / d) * s; book.x = e.x + (dx / d) * (e.r + book.r + 2); book.y = e.y + (dy / d) * (e.r + book.r + 2);
    book.life = Math.min(book.life, 0.25);
    burst(book.x, book.y, 4, ['#fff1ea', '#ffd9a0'], 90, 0.25); sound.play('ping', 0.7);
  }
  return true;
}

function init(e) {
  e.name = 'Mort Script'; e.r = MORT.r; e.vs = 1; e.cr = 22;
  e.m = newMort(e.x, e.y); e.fig = figure(5); e.rng = new Rng(hashString(`mort:${game.seed}:${game.wingN}`));
  e.ward = (src, book) => ward(e, src, book);
  e.remains = mortRemains;
  e.bar = '#e0455c'; e.glow = 'hsla(350, 75%, 60%, 1)';
}

/** Noise beside him is heard as his own: The Quiet One comes for him. */
function listen(e, room) {
  room.bait = (s) => {
    if (e.dead || s.kind === 'step' || s.kind === 'throw' || s.kind === 'bait' || !besideHim(e.m, s, s.loud ?? SOUND[s.kind] ?? 0)) return null;
    bait(e.m);
    return { x: e.m.x, y: e.m.y, loud: MORT.carry, kind: 'bait' };
  };
}

function step(e, dt, phase) {
  const m = e.m, room = quietRoom(), q = room?.q;
  if (room && !room.bait) listen(e, room);
  m.x = e.x; m.y = e.y;
  const taken = q?.target?.kind === 'bait' && COMING.has(q.state);
  if (q && m.baited > 0 && !taken && m.guard <= 0) room.sounds.push({ x: m.x, y: m.y, loud: MORT.carry, kind: 'bait' });   // it was busy: it has not forgotten
  if (taken) m.baited = 0;
  for (const v of mortStep(m, dt, { W, H, player, rng: e.rng, free: room?.path?.free, coming: taken, phase })) {
    if (v.type === 'hit') sim.hurtPlayer(m.x, m.y, `mort:${m.kind}`);
    else if (v.type === 'pages') { setHazPat('page:mort'); for (const a of v.angles) shootHazard(v.x, v.y, a, v.speed); sound.play('shoot'); }
    else if (v.type === 'hint') toast(HINT, 4200, true);
    else if (v.type === 'state' && v.to.startsWith('warn')) sound.play('spawn');
    else if (v.type === 'state' && v.to === 'scared') sound.play('ring');
  }
  e.x = m.x; e.y = m.y; e.mode = m.state;
}

/** The art's figure for him now. */
function pose(e, f, x, y) {
  const m = e.m;
  f.x = x; f.y = y; f.r = m.r; f.prev = m.prev; f.state = m.state; f.t = m.t; f.k = m.k;
  f.facing = m.state === 'idle' || m.state === 'untouched' || m.state === 'scared' || m.state === 'hit' ? m.facing : m.aim;
  f.range = m.state === 'warnCape' || m.state === 'cape' ? MORT.cape.r : m.state === 'warnQuill' || m.state === 'quill' ? MORT.quill.len : 180;
  return f;
}

function draw(g, e, look, white) {
  art.time = game.time; art.motion = settings.motion; art.look = player;
  const f = pose(e, e.fig, near.x, near.y);
  f.flash = white;
  drawMort(g, f, art);
}

/** Over the dark layer: the art's warnings, and before the pages fly, the lines they will take (so the openings show in time). */
function tell(g, e) {
  art.time = game.time; art.motion = settings.motion; art.look = player;
  if (e.m.state === 'warnPages') {
    g.save(); g.strokeStyle = SIGN.danger; g.globalAlpha = 0.25 + 0.5 * e.m.k; g.lineWidth = 3; g.setLineDash([10, 9]);
    for (const a of fanAngles(e.m)) { g.beginPath(); g.moveTo(e.x + Math.cos(a) * 46, e.y + Math.sin(a) * 46); g.lineTo(e.x + Math.cos(a) * 260, e.y + Math.sin(a) * 260); g.stroke(); }
    g.restore();
  }
  drawMortTell(g, pose(e, e.fig, e.x, e.y), art);
}

/** His last pose, kept by the room after the game has removed him. */
export function mortRemains(e) {
  const f = figure(5);
  pose(e, f, e.x, e.y);
  return { at: game.time, fig: f, draw: (g, c, a, age) => drawMort(g, override(c, 'defeated', age), a), keep: 3 };
}

addBoss('mort', { spawnAt: () => ({ x: W / 2, y: 140 }), intro: () => ['MORT SCRIPT', 'He wrote this. Every word.'], init, step, draw, tell });
