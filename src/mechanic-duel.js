// Book 4, The Western as a mechanic (src/mechanics.js): the four monsters here, the quick-draw duel below them.
// Rules: src/western-enemies.js and src/duel.js. Art: src/art/western.js, joined only through src/fit/western.js.
import { W, H, isSolidPx } from './arena.js';
import { newWind, windAt, tumbleStep, tumbleBounce, rattlerStep, dustStep, addCloud, cloudsStep, aimable,
  vultureStep, vultureDrop, TUMBLE, WESTERN_TYPES, WESTERN_DEF } from './western-enemies.js';
import { fitTumble, fitRattler, fitDust, fitDustCloud, fitVulture } from './fit/western.js';
import { figure, override } from './fit/common.js';
import * as ART from './art/western.js';
import { game, player, arena, settings, sound, wingDef } from './state.js';
import { Rng, hashString } from './util.js';
import { addMechanic } from './mechanics.js';
import { addMonster } from './monsters.js';
import { floatText } from './effects.js';

const COIN = { chance: 0.2, reach: 14, keep: 0.5 };   // a beaten monster sometimes drops a coin: what the Paper Vulture is after
const art = { time: 0, motion: true, look: player };
const still = { time: 0, motion: false, look: player };   // for whoever is frozen by a duel
let R = null;   // the running room

const roomSeed = (tag) => hashString(`${tag}:${game.seed}:${game.wingN}:${game.wave}`);
const artEnv = (frozen = false) => { const e = frozen ? still : art; e.time = game.time; if (!frozen) e.motion = settings.motion; return e; };

// ---------------------------------------------------------------- the four monsters
const FIT = { tumble: [fitTumble, ART.drawTumblepage, ART.drawTumblepageTell], rattler: [fitRattler, ART.drawRattlespine, ART.drawRattlespineTell],
  dust: [fitDust, ART.drawDustJacket, ART.drawDustJacketTell], vulture: [fitVulture, ART.drawVulture, ART.drawVultureTell] };

/** The rule object rides on the enemy as e.w: the game owns x, y, r and hp; the rules own states and timers. */
function rules(e) {
  if (!e.w) { e.w = { x: e.x, y: e.y, r: e.r }; e.fig = figure(R ? R.seq++ : 0); e.scale = e.r / WESTERN_DEF[e.type].r; }
  e.w.x = e.x; e.w.y = e.y; e.w.r = e.r / e.scale; e.w.flash = e.flash > 0;
  return e.w;
}

const STEP = {
  tumble(e, w, dt, m) {
    // collideWorld stopped it short of where the wind was taking it: it hit something, so bounce
    if (w.want) { const nx = e.x - w.want.x, ny = e.y - w.want.y, d = Math.hypot(nx, ny); if (d > 0.8 && !e.vx && !e.vy) tumbleBounce(w, nx / d, ny / d); }
    const out = tumbleStep(w, dt, { wind: windAt(R.wind, R.t), speed: e.speed });
    if (out.grew) { const k = TUMBLE.hp[out.grew - 1] / TUMBLE.hp[out.grew - 2]; e.hp *= k; e.maxHp *= k; }
    e.r = w.r * e.scale;
    m.x = out.mx / dt; m.y = out.my / dt;
    const want = (w.want ||= { x: 0, y: 0 }); want.x = e.x + out.mx; want.y = e.y + out.my;
  },
  rattler(e, w, dt, m) {
    const out = rattlerStep(w, dt, { player, speed: e.speed, rng: R.rng });
    if (out.warn) {   // the line stops at a shelf
      const v = out.warn;
      let len = 0;
      while (len < v.len) { const x = v.x + v.dx * (len + 8), y = v.y + v.dy * (len + 8); if (x < 0 || y < 0 || x > W || y > H || isSolidPx(arena.solid, x, y)) break; len += 8; }
      w.reach = Math.min(v.len, len); w.gone = 0; sound.play('spawn');
    }
    if (w.state === 'strike') {   // the head runs down the locked line, never past its end
      w.gone = Math.min(w.reach, w.gone + Math.hypot(out.mx, out.my));
      e.x = w.lx + Math.cos(w.facing) * w.gone; e.y = w.ly + Math.sin(w.facing) * w.gone; e.vx = e.vy = 0;
    } else { m.x = out.mx / dt; m.y = out.my / dt; }
  },
  dust(e, w, dt, m) {
    const out = dustStep(w, dt, { player, speed: e.speed, rng: R.rng });
    if (out.cloud) { addCloud(R.clouds, out.cloud.x, out.cloud.y); sound.play('shoot'); }
    m.x = out.mx / dt; m.y = out.my / dt;
  },
  vulture(e, w, dt) {
    const out = vultureStep(w, dt, { player, coins: R.coins, rng: R.rng });
    e.x = out.x; e.y = out.y; e.float = true; e.ghostT = 1; e.vx = e.vy = 0;
    if (out.take !== null) { R.coins.splice(R.coins.findIndex((c) => c.id === out.take), 1); sound.play('pickup'); R.vultures.add(e); }
    // it flies: only the low part of a dive can touch you
    e.cr = w.state === 'dive' && w.k > 0.3 && w.k < 0.7 ? e.r : -100;
  },
};

for (const type of WESTERN_TYPES) {
  const [fit, draw, tell] = FIT[type];
  const pose = (e) => { const f = fit(rules(e), e.fig, player); f.x = e.x; f.y = e.y; f.r = e.r; f.flash = e.flash > 0; return f; };
  addMonster(type, {
    step(e, dt, m) { if (R && dt > 0) STEP[type](e, rules(e), dt, m); },
    draw(ctx, e) { if (!e.w) return; draw(ctx, pose(e), artEnv(R?.frozen)); },
    tell(ctx, e) { if (!e.w) return; tell(ctx, pose(e), artEnv(R?.frozen)); },
  });
}

// ---------------------------------------------------------------- the room: wind, clouds, coins
function dropCoin(x, y, value) { R.coins.push({ id: R.seq++, x: Math.max(16, Math.min(W - 16, x)), y: Math.max(16, Math.min(H - 16, y)), value }); }

function collect(c) { game.fines += c.value; floatText(c.x, c.y - 12, `+${c.value} 🪙`, '#ffd54a', 12, 0.7); }

/** Nothing is ever lost: what still lies on the floor, and what the vultures carry, comes to you as the room ends. */
function payCoins() {
  let n = R.coins.reduce((a, c) => a + c.value, 0);
  for (const e of R.vultures) if (e.w) n += vultureDrop(e.w);
  R.coins.length = 0;
  if (n) { game.fines += n; floatText(player.x, player.y - 44, `+${n} 🪙 picked up`, '#ffd54a', 14, 1.2); }
}

function stepRoom(dt) {
  R.t += dt;
  cloudsStep(R.clouds, dt);
  for (let i = R.coins.length - 1; i >= 0; i--) {
    const c = R.coins[i];
    if (Math.hypot(c.x - player.x, c.y - player.y) < player.r + COIN.reach) { collect(c); sound.play('pickup'); R.coins.splice(i, 1); }
  }
}

function coinDot(ctx, c) {
  const y = c.y + (settings.motion ? Math.sin(game.time * 4 + c.id) * 1.5 : 0);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(c.x, c.y + 6, 7, 2.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd54a'; ctx.strokeStyle = '#2a1a08'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(c.x, y, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#a87410'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(c.x, y, 3.4, 0, Math.PI * 2); ctx.stroke();
}

function drawFloor(ctx) {
  if (!R) return;
  for (const c of R.coins) coinDot(ctx, c);
  for (let i = R.corpses.length - 1; i >= 0; i--) {
    const c = R.corpses[i], age = game.time - c.at;
    if (age > COIN.keep) R.corpses.splice(i, 1);
    else c.draw(ctx, override(c.fig, 'defeated', age, COIN.keep), artEnv());
  }
}

/** Dust hides monsters, never a shot or the player: drawn right after the monsters. */
function drawOver(ctx) {
  if (!R) return;
  for (const c of R.clouds) ART.drawDustCloud(ctx, fitDustCloud(c, (c.fig ||= {})), artEnv(R.frozen));
}

/** Sand drifts, wheel ruts and hoof prints, baked into the floor (never solid). */
function paintFloor(g) {
  const kinds = wingDef().western || ART.DECALS, rng = new Rng(roomSeed('decals'));
  for (let i = 0; i < 9; i++) ART.drawFloorDecal(g, rng.pick(kinds), rng.float(70, W - 70), rng.float(60, H - 60), rng.float(0.8, 1.2));
}

function newRoom() {
  return { t: 0, seq: 1, rng: new Rng(roomSeed('western')), wind: newWind(new Rng(roomSeed('wind'))), clouds: [], coins: [], corpses: [], vultures: new Set(), frozen: false };
}

addMechanic('duel', {
  roomStart() { R = newRoom(); },
  step(dt) { if (R) stepRoom(dt); },
  roomEnd() { if (R) payCoins(); },
  aimable: (e) => !R || aimable(R.clouds, e, player),
  kill(e) {
    if (!R) return;
    if (e.type === 'vulture') { R.vultures.delete(e); const n = e.w ? vultureDrop(e.w) : 0; if (n) dropCoin(e.x, e.y, n); }
    else if (e.type !== 'boss' && e.type !== 'slinger' && e.type !== 'coin' && !(e.type === 'worm' && e.leader) && R.rng.chance(COIN.chance)) dropCoin(e.x, e.y, 1);
    if (FIT[e.type] && e.w) { const [fit, draw] = FIT[e.type], fig = fit(e.w, figure(e.fig.seed), player); fig.x = e.x; fig.y = e.y; fig.flash = false; R.corpses.push({ at: game.time, fig, draw }); }
  },
  drawFloor,
  drawOver,
  paintFloor,
});
