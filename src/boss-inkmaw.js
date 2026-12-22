// Old Inkmaw in the game (boss of wing 18). Rules: src/inkmaw.js. Art: src/art/sunken.js. Joined by src/fit/bosses.js.
// e.ink is the rules' own object; the game's enemy follows it (place, under, damage x). The game keeps HP, damage and drawing.
import { W, H, isSolidPx } from './arena.js';
import { newInkmaw, stepInkmaw, inkmawHp, inkDanger, poolSlow, INKMAW } from './inkmaw.js';
import { escapeSpot } from './night-editor.js';
import { worstSlow, wetAt } from './noise-tide.js';
import { fitInkmaw, fitGlobs } from './fit/bosses.js';
import { figure } from './fit/common.js';
import { drawInkmaw, drawInkmawTell, drawInkPoolTell, drawInkGlob } from './art/sunken.js';
import { tideState } from './mechanic-noise-tide.js';
import { game, player, stats, settings, sound, tipSeen, markTip } from './state.js';
import { toast } from './screens.js';
import { addBoss } from './monsters.js';
import { walkGrid } from './nav.js';
import { shake, floatText, burst } from './effects.js';
import { sim } from './sim.js';

const env = {
  W: 0, H: 0, player: null, playerVel: { x: 0, y: 0 }, playerSpeed: 0, dash: false, level: 0, hpFrac: 1,
  free: (x, y) => x >= 0 && y >= 0 && x < W && y < H && !isSolidPx(walkGrid(), x, y),
  wetAt: (x, y) => { const t = tideState(); return !!t && wetAt(t, x, y); },
  slowAt: null,
};
/** What the rules need to know this step. The player's speed of travel comes from their last place, as the escape check needs. */
function look(e, dt) {
  const k = 0.4, last = e.last;
  if (dt > 0) { env.playerVel.x = env.playerVel.x * (1 - k) + ((player.x - last.x) / dt) * k; env.playerVel.y = env.playerVel.y * (1 - k) + ((player.y - last.y) / dt) * k; }
  last.x = player.x; last.y = player.y;
  env.W = W; env.H = H; env.player = player; env.playerSpeed = stats.speed; env.dash = player.dashT > 0;
  env.level = tideState()?.level || 0; env.hpFrac = e.hp / e.maxHp;
  env.slowAt = (x, y) => { const t = tideState(); return (t ? worstSlow(t, x, y) : 1) * poolSlow(e.ink, x, y); };
  return env;
}
/** For the balance bot (debug hook): the way out of the warning on the floor, or null when there is none. */
export function inkEscape() {
  const e = game.boss, tell = e?.ink?.tell;
  if (!tell || !env.player) return null;
  const to = escapeSpot((x, y, r) => inkDanger(tell, x, y, r), env, 9);
  if (!to) return null;
  const dx = to.x - player.x, dy = to.y - player.y, d = Math.hypot(dx, dy);
  return d < 1 ? null : { x: dx / d, y: dy / d, tell };
}
/** The enemy follows the rules' eel. */
function follow(e) {
  const s = e.ink;
  e.x = s.x; e.y = s.y; e.dmgMult = s.dmgMult; e.under = s.under || s.state === 'defeated'; e.mode = s.state;
}

function init(e) {
  e.name = 'Old Inkmaw';
  e.hp = e.maxHp = inkmawHp(e.maxHp);
  e.r = INKMAW.r; e.cr = -999;   // no contact damage: he only hurts at the end of a warning
  e.fixed = true;                // the rules place him: no walking, knockback or wall push
  e.ink = newInkmaw(`${game.seed}:${game.wingN}`, { W, H });
  e.last = { x: player.x, y: player.y }; env.playerVel.x = env.playerVel.y = 0;
  e.fig = figure(); e.globs = [];
  e.glow = 'rgba(80,200,190,1)'; e.bar = '#2f9db4';
  follow(e);
  if (!tipSeen('inkmaw-tip')) { markTip('inkmaw-tip'); setTimeout(() => { if (game.boss === e && game.state === 'playing') toast('Lower the water to strand him.', 3600, true); }, 2600); }
}

function step(e, dt) {
  for (const v of stepInkmaw(e.ink, dt, look(e, dt))) {
    if (v.type === 'warn') sound.play('spawn');
    else if (v.type === 'hit') sim.hurtPlayer(e.ink.x, e.ink.y, 'boss:inkmaw');
    else if (v.type === 'splash') { sound.play('dash'); shake(0.25); burst(v.x, v.y, 16, ['#9ad8e0', '#fff'], 160, 0.5); }
    else if (v.type === 'pool') burst(v.x, v.y, 8, ['#ff6f8e', '#3a1530'], 90, 0.35);
    else if (v.type === 'stuck') { sound.play('explode'); shake(0.4); floatText(v.x, v.y - 60, 'Stranded!', '#e6ff9e', 18, 1.4); }
    else if (v.type === 'dead') sim.killEnemy(e, e.lastHit);
  }
  if (!e.dead) follow(e);
}
/** At 0 HP he does not vanish: he melts first, and the rules say when he is gone. */
function dying(e, src) {
  e.hp = 0; e.lastHit = src; e.stun = 0; e.trans = 0; e.phase = 3; e.under = true;
  return true;
}

const artEnv = { time: 0, motion: true, player: null };
const lit = () => { artEnv.time = game.time; artEnv.motion = settings.motion; artEnv.player = player; return artEnv; };
function draw(ctx, e) {
  const f = fitInkmaw(e.ink, e.fig, player);
  f.flash = e.flash > 0 || (e.trans > 0 && Math.sin(e.trans * 40) > 0);
  drawInkmaw(ctx, f, lit());
}
function tell(ctx, e) {
  const a = lit();
  for (const q of e.ink.pools) drawInkPoolTell(ctx, q, a);
  drawInkmawTell(ctx, e.fig, a);
  for (const g of fitGlobs(e.ink, e.globs)) drawInkGlob(ctx, g, a);
}

addBoss('inkmaw', {
  spawnAt: () => ({ x: W / 2, y: H * 0.3 }), intro: () => ['OLD INKMAW', 'The giant eel of the Sunken Stacks'],
  init, step, dying, draw, tell, world: true,   // world: drawn in room coordinates, not in the turned boss frame
});
