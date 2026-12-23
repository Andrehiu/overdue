// The Western, chapter 5: The Fastest Pen. Three warned attacks you walk out of (rules: western-enemies.js penStep), and a quick-draw
// duel at each of his health marks (duel.js). Between duels books hurt him as usual; no hit can carry him past the next mark.
import { W, H, isSolidPx } from './arena.js';
import { newPen, penStep } from './western-enemies.js';
import { bossFloor, duelPending, view } from './duel.js';
import { fitPen, lassoHits, blotHits } from './fit/western.js';
import { figure, override } from './fit/common.js';
import * as ART from './art/western.js';
import { addBoss } from './monsters.js';
import { duelRoom, duelRunning } from './mechanic-duel.js';
import { game, player, arena, settings, sound } from './state.js';
import { Rng, hashString } from './util.js';
import { setHazPat, shootHazard } from './hazards.js';
import { burst } from './effects.js';
import { sim } from './sim.js';

export const PEN_BOSS = { r: 34, contact: 22, walk: 55, hp: 2.85, hurry: [1, 1.25, 1.5] };   // hurry: how much shorter his rests are, by health phase (never a warning)
const art = { time: 0, motion: true, look: player };
const env = () => { art.time = game.time; art.motion = settings.motion; art.look = player; return art; };   // a new run replaces the player object
/** He keeps to the middle of the room, so a duel with him always fits on the screen. */
const box = () => ({ x0: W * 0.3, x1: W * 0.7, y0: H * 0.3, y1: H * 0.62 });   // read when used: the room's size changes

function init(e) {
  e.name = 'The Fastest Pen'; e.r = PEN_BOSS.r; e.vs = 1; e.cr = PEN_BOSS.contact;
  e.hp = e.maxHp = Math.max(1, Math.round(e.maxHp * PEN_BOSS.hp));
  e.pen = newPen(); e.fig = figure(9); e.live = []; e.rng = new Rng(hashString(`pen:${game.seed}:${game.wingN}`)); e.to = null;
  e.clamp = (dmg, src) => {
    if (src === 'duel') return dmg;
    const R = duelRoom();
    if (!R?.duel) return dmg;
    return duelRunning() ? 0 : Math.min(dmg, e.hp - bossFloor(R.duel) * e.maxHp);
  };
  e.busy = () => e.pen.state !== 'idle';
  e.remains = remains;
  e.bar = '#e0455c'; e.glow = 'hsla(350, 75%, 60%, 1)';
}

/** A slow walk between spots in the middle of the room, never into a shelf. */
function walk(e, dt) {
  if (!e.to || Math.hypot(e.to.x - e.x, e.to.y - e.y) < 6) { const b = box(); e.to = { x: e.rng.float(b.x0, b.x1), y: e.rng.float(b.y0, b.y1) }; }
  const d = Math.hypot(e.to.x - e.x, e.to.y - e.y) || 1, x = e.x + ((e.to.x - e.x) / d) * PEN_BOSS.walk * dt, y = e.y + ((e.to.y - e.y) / d) * PEN_BOSS.walk * dt;
  if (isSolidPx(arena.solid, x, y + 20)) e.to = null; else { e.x = x; e.y = y; }
}

function step(e, dt, phase) {
  const R = duelRoom(), s = e.pen, d = R?.duel, dueling = duelRunning();
  e.vx = e.vy = 0;
  e.cr = dueling ? -100 : PEN_BOSS.contact;   // standing in a gunslinger never hurts
  const hold = dueling || game.bannerT > 0 || (!!d && duelPending(d, { bossHp: e.hp / e.maxHp })) || !!R?.shot;
  for (const v of penStep(s, s.state === 'idle' ? dt * PEN_BOSS.hurry[phase - 1] : dt, { x: e.x, y: e.y, player, hold })) {
    if (v.type === 'warn') sound.play('spawn');
    else if (v.type === 'shot') { setHazPat('page:pen'); shootHazard(e.x, e.y, v.angle, v.speed); sound.play('shoot'); }
    else { e.live.push({ ...v, left: v.live }); sound.play(v.type === 'blot' ? 'explode' : 'dash'); if (v.type === 'blot') burst(v.x, v.y, 14, ['#e2587a', '#2a0f18'], 150, 0.4); }
  }
  for (let i = e.live.length - 1; i >= 0; i--) {
    const a = e.live[i];
    if ((a.type === 'lasso' ? lassoHits : blotHits)(a, player)) sim.hurtPlayer(a.x, a.y, `pen:${a.type}`);
    if ((a.left -= dt) <= 0) e.live.splice(i, 1);
  }
  if (!dueling && s.state === 'idle') walk(e, dt);
  e.mode = s.state;
}

/** The art's figure for him now: the attack he is making, or the duellist. */
function pose(e, x, y) {
  const R = duelRoom(), m = { x, y, r: e.r, flash: e.flash > 0 };
  const f = fitPen(e.pen, m, e.fig, player, duelRunning() ? view(R.duel) : null, R?.duel);
  f.x = x; f.y = y; f.flash = m.flash;
  if (duelRunning()) f.facing = Math.atan2(player.y - e.y, player.x - e.x);
  return f;
}
const origin = { x: 0, y: 0 };   // drawn inside the boss frame, which is already at his place
function draw(g, e, look, white) { const f = pose(e, origin.x, origin.y); f.flash = white; ART.drawFastestPen(g, f, env()); }
function tell(g, e) { ART.drawFastestPenTell(g, pose(e, e.x, e.y), env()); }
function remains(e) {
  const f = figure(9);
  fitPen(e.pen, { x: e.x, y: e.y, r: e.r }, f, player);
  f.x = e.x; f.y = e.y; f.flash = false;
  return { at: game.time, fig: f, draw: (g, c, a, age) => ART.drawFastestPen(g, override(c, 'defeated', age), a), keep: 3 };
}

addBoss('pen', { spawnAt: () => ({ x: W / 2, y: H * 0.36 }), intro: () => ['THE FASTEST PEN', 'Nobody has ever out-drawn him.'], init, step, draw, tell });
