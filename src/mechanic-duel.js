// Book 4, The Western as a mechanic (src/mechanics.js): the four monsters here, the quick-draw duel below them.
// Rules: src/western-enemies.js and src/duel.js. Art: src/art/western.js, joined only through src/fit/western.js.
import { ROUND, signScale } from './roomtext.js';
import { W, H, isSolidPx } from './arena.js';
import { createDuel, startRoom, step as duelStep, tap, canCall, holdCall, cancel, view, holdsRoom, invulnerable, bossDamage, DUEL, DUEL_HELP } from './duel.js';
import { newWind, windAt, tumbleStep, tumbleBounce, rattlerStep, dustStep, addCloud, cloudsStep, aimable,
  vultureStep, vultureDrop, hidesEnemy, TUMBLE, WESTERN_TYPES, WESTERN_DEF } from './western-enemies.js';
import { fitTumble, fitRattler, fitDust, fitDustCloud, fitVulture, fitDuelist, fitBell, edges, fitButton, fitRing, fitHand, fitResult, fitVolley } from './fit/western.js';
import { figure, override } from './fit/common.js';
import * as ART from './art/western.js';
import { game, player, arena, enemies, books, hazards, rings, stamps, settings, stats, sound, wingDef, canvas, btnShhh, btnDash, keys, contentRect, isNoisy, tipSeen, markTip } from './state.js';
import { Rng, hashString } from './util.js';
import { addMechanic } from './mechanics.js';
import { addMonster } from './monsters.js';
import { floatText, shake, burst } from './effects.js';
import { makeEnemy } from './enemies.js';
import { roomReward } from './story.js';
import { duelling as smallDuel } from './librarian-live.js';
import { chapterOf } from './books.js';
import { toast } from './screens.js';
import { sim } from './sim.js';

const COIN = { chance: 0.2, reach: 14, keep: 0.5 };   // a beaten monster sometimes drops a coin: what the Paper Vulture is after
const art = { time: 0, motion: true, look: player };
const still = { time: 0, motion: false, look: player };   // for whoever is frozen by a duel
let R = null;   // the running room

const roomSeed = (tag) => hashString(`${tag}:${game.seed}:${game.wingN}:${game.wave}`);
const artEnv = (frozen = false) => { const e = frozen ? still : art; e.time = game.time; e.look = player; if (!frozen) e.motion = settings.motion; return e; };   // a new run replaces the player object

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

// ---------------------------------------------------------------- the duel
const HIT = { slinger: 46, boss: 88 };   // world px: the radius the ring closes on (never over a hand)
const RESPITE = 2;                       // s after a clean draw before monsters come again
const HIT_LIFE = 1.4, TOLL_LIFE = 1.2, BOUNTY_LIFE = 1.8;
let run = null;                          // one duel object per run: its random stream and Wanted's call carry from room to room

const fighting = () => !!R?.duel && holdsRoom(R.duel);
const gunDown = () => !R.gun || R.gun.dead;
/** A duel is on: src/boss-pen.js stands still and only the draw touches him. */
export const duelRunning = () => fighting();

/** Where the canvas and the SHHH! button are, in the canvas's own CSS px (cached: read once per duel, again on resize). */
function screen() {
  if (!R.screen) {
    const c = contentRect(canvas), b = contentRect(btnShhh);
    const btn = b.width ? { x: b.left - c.left + b.width / 2, y: b.top - c.top + b.height / 2, r: b.width / 2 } : { x: c.width - 105, y: c.height - 46, r: 34 };
    const also = [];
    for (const el of [document.getElementById('btnPause'), btnDash]) {
      const q = el && contentRect(el);
      if (q?.width) also.push({ x: q.left - c.left + q.width / 2, y: q.top - c.top + q.height / 2, r: q.width / 2 });
    }
    for (const x of [40, 130]) also.push({ x, y: 30, r: 34 });                  // hearts and fines, top left
    also.push({ x: c.width / 2, y: 22, r: 44 });                                // room name and noise meter
    R.screen = { W: c.width, H: c.height, z: c.width / W, btn, also };
  }
  return R.screen;
}
const layoutAt = (g, hit, keep) => { const s = screen(); return ART.duelLayout(s.W, s.H, { x: g.x * s.z, y: g.y * s.z }, hit * s.z, s.btn, { x: player.x * s.z, y: player.y * s.z }, undefined, s.also, keep); };
/** The close-up as drawn: it also keeps off the tip's place at the bottom. The gunslinger's spot (findSpot) does not look at that. */
const closeUpAt = (g, hit) => layoutAt(g, hit, [ART.tipStrip(screen().W, screen().H)]);

/** A spot for the gunslinger: open floor, a fair way from the player, where the whole ring fits on the screen and clear of the buttons. */
function findSpot() {
  const open = (x, y) => [[0, 0], [-18, 0], [18, 0], [0, -26], [0, 18]].every(([a, b]) => !isSolidPx(arena.solid, x + a, y + b));
  let best = null, score = -1e9;
  for (let i = 0; i < 80; i++) {
    const x = R.rng.float(90, W - 90), y = R.rng.float(90, H - 70);
    if (!open(x, y)) continue;
    const d = Math.hypot(x - player.x, y - player.y), L = layoutAt({ x, y }, HIT.slinger);
    const v = (L.clear ? 1000 : 0) - Math.abs(d - 230) + (L.r0 / screen().z);
    if (v > score) { score = v; best = { x, y }; }
  }
  return best || { x: W / 2, y: H / 2 };
}

function duelEnv() {
  const alive = enemies.filter((e) => !e.dead && !e.under), boss = game.boss && !game.boss.dead ? game.boss : null;
  let near = Infinity;
  for (const e of alive) if (e.type !== 'slinger') near = Math.min(near, Math.hypot(e.x - player.x, e.y - player.y));
  return {
    noise: game.noise.n, roomT: game.waveT, enemies: alive.length, stunned: smallDuel(), bossWarning: !!boss?.busy?.(), playerDown: player.hp <= 0 || game.state === 'dying',
    gunslingerAlive: !gunDown(), nearest: near, roomFines: Math.round(roomReward(game.wingN, game.wave) * stats.fineMult), bossHp: boss ? boss.hp / boss.maxHp : 1,
    player, targets: alive.map((e) => ({ id: e, x: e.x, y: e.y, elite: !!e.elite, boss: e.type === 'boss', gunslinger: e === R.gun })),
    isAlive: (e) => !e.dead,
  };
}

/** The gunslinger goes; on a call, the one who stepped out gets their own shape back. */
function leave() {
  const g = R.gun;
  if (g && g.type === 'slinger' && !g.dead) { g.dead = true; const i = enemies.indexOf(g); if (i >= 0) enemies.splice(i, 1); burst(g.x, g.y, 10, ['#ffe9dc', '#e2587a'], 90, 0.4); }
  if (R.was && !R.was.dead) enemies.push(R.was);
  R.was = R.gun = R.spot = null;
}

function stepOut(boss) {
  if (boss) { R.gun = game.boss; return; }
  const t = R.duel.target;
  if (t && !t.dead) {   // Wanted: the one you called steps out as the gunslinger
    const i = enemies.indexOf(t); if (i >= 0) enemies.splice(i, 1);
    R.was = t; R.spot = { x: t.x, y: t.y };
  }
  const g = makeEnemy('slinger', R.spot.x, R.spot.y);
  g.cr = -100;   // standing in a gunslinger never hurts
  g.ward = (src, book) => { if (src === 'duel') return false; if (book) book.life = 0; return true; };   // only the draw touches them
  R.gun = g; sound.play('spawn');
}

function clearShots() { hazards.length = 0; rings.length = 0; stamps.length = 0; }
/** The volley kills outright: no armour, no flood of new pages (main.js pays coins and adds no noise for src 'duel'). */
function beat(e) { e.edition = undefined; e.under = false; sim.damageEnemy(e, e.hp, 0, 0, false, 'duel'); if (!e.dead) sim.damageEnemy(e, e.hp + 999, 0, 0, false, 'duel'); }

const LESSON = {
  early: 'Too early. No heart lost this first time: wait for his hand to drop.',
  late: 'Too late. No heart lost this first time: tap as soon as his hand drops.',
};
const ON = {
  duelStart() {
    R.holding = true; R.screen = null; books.length = 0; R.res = null; R.total = 0; R.toll = null;
    R.spot = R.duel.boss && game.boss ? { x: game.boss.x, y: game.boss.y } : R.duel.target ? { x: R.duel.target.x, y: R.duel.target.y } : findSpot();
    R.lesson = !tipSeen('duel-help');   // the first duel ever is a harmless lesson
    if (R.lesson) { markTip('duel-help'); toast(DUEL_HELP, 4200, true); }
    R.count++;
  },
  throwsOn() { R.holding = false; },
  freeze() { R.frozen = true; },
  unfreeze() { R.frozen = false; },
  toll() { R.rings.push({ x: R.spot.x, y: R.spot.y, at: game.time }); sound.play('ring', 0.8); },
  shhh() {},
  stepOut(v) { stepOut(v.boss); },
  swap(v) { btnShhh.style.opacity = v.button === 'draw' ? '0' : ''; R.layout = null; },
  stare() {}, ring() {}, hand() {},
  bluff() {},
  now() { sound.play('ready'); },
  result(v) {
    R.stats[v.result]++; R.res = { at: game.time };
    sound.play(v.result === 'clean' ? 'upgrade' : 'hurt');
    if (R.lesson && v.result !== 'clean') toast(LESSON[v.result], 4200, true);
  },
  volleyStart() { clearShots(); R.clouds.length = 0; books.length = 0; },
  shot(v) {
    const e = v.id, a = Math.atan2(e.y - player.y, e.x - player.x);
    R.hits.push({ x: e.x, y: e.y, angle: a, n: v.n, last: v.last, boss: v.boss, at: game.time });
    player.aim = a;
    if (v.boss) { e.trans = 0; e.chillT = e.frozenT = 0; sim.damageEnemy(e, bossDamage(e.hp, e.maxHp), 0, 0, false, 'duel'); } else beat(e);
    if (isNoisy()) game.noise.pot += v.coins; else game.fines += v.coins;
    R.total += v.coins;
    sound.play(v.last ? 'explode' : 'crit', 1 + Math.min(v.n, 12) * 0.05);
    shake(v.last ? 0.5 : 0.12);
  },
  volleyEnd(v) {
    if (isNoisy()) game.noise.pot += v.coins; else game.fines += v.coins;
    R.total += v.coins;
    if (!v.aborted) {
      for (const e of [...enemies]) if (e.type !== 'boss' && !e.dead) beat(e);   // whatever was born during the volley goes too
      R.respite = RESPITE; R.bounty = { amount: R.total, at: game.time };
    }
    clearShots(); R.was = null; R.gun = null; R.spot = null;
  },
  enemyShot(v) {
    if (R.lesson) return;   // no shot, no heart lost
    const g = R.gun || R.spot || player;
    R.shot = { x: g.x, y: g.y, t: 0, flight: v.flight, dodged: false }; sound.play('shoot');
  },
  noiseUp(v) { if (isNoisy()) game.noise.n = Math.max(game.noise.n, v.to); },
  abort() { R.shot = null; leave(); R.res = null; },
};
const handle = (events) => { for (const e of events) ON[e.type](e); };

// ---- holding SHHH! (Wanted): a tap banks on release, a hold calls the duel
let held = false;
if (typeof window !== 'undefined') {
  btnShhh.addEventListener('pointerdown', () => { held = true; });
  for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, () => { held = false; });
  addEventListener('resize', () => { if (R) R.screen = R.layout = null; });
}
const padHeld = () => { for (const g of navigator.getGamepads?.() || []) if (g && (g.buttons[1]?.pressed || g.buttons[4]?.pressed)) return true; return false; };
const isHeld = () => held || keys.has('KeyE') || keys.has('KeyQ') || padHeld() || !!R.botHold;

function pressShhh() {
  if (!R?.duel || R.bypass) return false;
  const env = duelEnv(), r = tap(R.duel, 0, env);
  if (r.used) { handle(r.events); return !r.events.some((e) => e.type === 'shhh'); }   // during the tolls it is the ordinary SHHH!
  if (canCall(R.duel, env)) { R.press = { t: 0, k: 0 }; return true; }
  return false;
}

function stepPress(dt) {
  const p = R.press;
  if (!p) return;
  if (!isHeld()) { R.press = null; R.bypass = true; sim.doShhh(); R.bypass = false; return; }   // let go early: an ordinary SHHH!
  p.t += dt;
  const env = duelEnv(), h = holdCall(R.duel, p.t, env);
  p.k = h.k;
  if (h.events.length) { R.press = null; handle(h.events); }
  else if (!canCall(R.duel, env)) R.press = null;
}

function stepShot(dt) {
  const s = R.shot;
  if (!s) return;
  s.t += dt;
  if (player.dashT > 0) s.dodged = true;   // a DASH at any moment of its flight dodges it
  if (s.t < s.flight) return;
  R.shot = null;
  if (s.dodged) floatText(player.x, player.y - 30, 'DODGED', '#9be7dc', 15, 0.8); else sim.hurtPlayer(s.x, s.y, 'duel');
}

function stepDuel(dt) {
  stepPress(dt);
  if (R.botTap != null && R.duel.clock + dt >= R.botTap) { const r = tap(R.duel, R.botTap - R.duel.clock, duelEnv()); R.botTap = null; handle(r.events); }   // the balance bot's draw, judged at its own moment
  handle(duelStep(R.duel, dt, duelEnv()));
  stepShot(dt);
  if (invulnerable(R.duel)) player.inv = Math.max(player.inv, 0.25);
  R.respite = Math.max(0, R.respite - dt);
  if (R.gun && !fighting() && !R.shot) { if (R.gun.type === 'slinger') leave(); else R.gun = R.spot = null; }   // a lost duel: the gunslinger walks off, the boss fights on
  if (R.gun?.type === 'slinger') R.gun.vx = R.gun.vy = 0;
}

// ---- drawing
addMonster('slinger', {
  def: { r: 15, hp: 6, speed: 0, score: 250, noScale: true }, burst: ['#ffe9dc', '#e2587a'],
  step() {},
  draw(ctx, e) { if (R) ART.drawGunslinger(ctx, slingerPose(e), artEnv()); },
  tell(ctx, e) { if (R) ART.drawGunslingerTell(ctx, slingerPose(e), artEnv()); },
});
function slingerPose(e) {
  const f = e.fig ||= figure(7);
  fitDuelist(R.duel, view(R.duel), e, f);
  f.facing = Math.atan2(player.y - e.y, player.x - e.x); f.flash = e.flash > 0; f.dusty = hidesEnemy(R.clouds, e.x, e.y);
  return f;
}

const O = { ring: {}, bell: {}, btn: {}, hand: {}, res: {}, vol: {} };

/** World px, over the lights: toll rings, the ring round the gunslinger, the clean draw, their shot. */
function drawWorld(ctx) {
  const env = artEnv(), v = view(R.duel);
  if (R.gun && fighting() && v.state !== 'volley') spotlight(ctx, R.gun, R.duel.boss ? HIT.boss : HIT.slinger);
  for (let i = R.rings.length - 1; i >= 0; i--) {
    const g = R.rings[i], k = (game.time - g.at) / TOLL_LIFE;
    if (k >= 1) R.rings.splice(i, 1); else ART.drawTollRing(ctx, { x: g.x, y: g.y, k, R: Math.max(W, H) * 0.8 }, env);
  }
  if (R.gun && v.ring) {
    const hit = R.duel.boss ? HIT.boss : HIT.slinger;
    R.layout ||= closeUpAt(R.gun, hit);
    const r = fitRing(R.duel, v, R.gun.x, R.gun.y, hit, R.layout.r0 / screen().z, O.ring);
    if (r) ART.drawDuelRing(ctx, r, env);
  }
  const t = v.volley?.next?.id;
  const q = fitVolley(v, player, O.vol, t?.type === 'vulture' && t.fig ? ART.vultureHeight(t.fig, env) : 0);
  if (q) { if (q.hand.n !== undefined) ART.drawFanHand(ctx, q.hand, env); if (q.shot) ART.drawFanShot(ctx, q.shot, env); }
  for (let i = R.hits.length - 1; i >= 0; i--) {
    const h = R.hits[i], age = game.time - h.at;
    if (age > HIT_LIFE) { R.hits.splice(i, 1); continue; }
    if (h.last) ART.drawSlam(ctx, { x: h.x, y: h.y, angle: h.angle, k: age / 1.2, boss: h.boss, r: h.boss ? 34 : 18, hero: player }, env);
    else ART.drawFanHit(ctx, { x: h.x, y: h.y, angle: h.angle, k: age / HIT_LIFE, n: h.n, r: 18, hero: player }, env);
  }
  if (q) ART.drawFanCount(ctx, player.x + 60, player.y - 50, q.count, env);
  if (R.bounty) {
    const age = game.time - R.bounty.at;
    // under the player: the streak and other words come up above them
    if (age > BOUNTY_LIFE) R.bounty = null; else ART.drawBounty(ctx, player.x, player.y + 84 < H - 60 ? player.y + 84 : Math.max(90, player.y - 110), { amount: R.bounty.amount, t: age }, env);
  }
  if (R.shot) drawShot(ctx, R.shot);
}

/** The one you are duelling stands out of the crowd: a warm pool of light at their feet. */
function spotlight(ctx, g, r) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(g.x, g.y + (r > 60 ? 26 : 14)); ctx.scale(1, 0.45);
  const q = ctx.createRadialGradient(0, 0, 4, 0, 0, r * 1.2);
  q.addColorStop(0, 'rgba(255,214,120,0.35)'); q.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = q; ctx.beginPath(); ctx.arc(0, 0, r * 1.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,120,0.8)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r * 0.75, 0, Math.PI * 2); ctx.stroke(); ctx.restore();   // a floor ring: easy to spot in a crowd
}

/** The gunslinger's shot: a red nib with its own trail, homing on the player for the whole flight. */
function drawShot(ctx, s) {
  const k = Math.min(1, s.t / s.flight), x = s.x + (player.x - s.x) * k, y = s.y - 20 * (1 - k) + (player.y - s.y + 20 * (1 - k)) * k, a = Math.atan2(player.y - y, player.x - x);
  ctx.save(); ctx.lineCap = 'round';
  for (const [w, c] of [[12, '#1a0c10'], [7, '#ff4d5e'], [2.5, '#ffd0bc']]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * 34, y - Math.sin(a) * 34); ctx.lineTo(x, y); ctx.stroke(); }
  ctx.restore();
}

/** Screen space, over the HUD: the dark edges, the bell, the hand, DRAW and the result. */
function drawHud(ctx) {
  const d = R.duel, v = view(d), env = artEnv(), call = d.cfg.caller === 'player' && !d.boss && (R.press || canCall(d, duelEnv()));
  btnShhh.classList.toggle('tolling', v.state === 'toll');   // the button under "BANK NOW" keeps a readable label (game.css)
  document.getElementById('toast')?.classList.toggle('duel', v.state !== 'idle');   // a tip then stays off the bell and the hand (game.css)
  if (v.state === 'idle' && !call && !R.res) return;
  const s = screen(), k = canvas.width / s.W;
  ctx.save(); ctx.setTransform(k, 0, 0, k, 0, 0);
  const dim = edges(v) * (d.plan?.frozen ? 1 : 0.35);   // the crowd still moves (chapters 3 to 5): its attacks must stay visible
  if (dim) ART.drawEdges(ctx, s.W, s.H, dim, env);
  const bell = fitBell(d, v, O.bell);
  if (bell) { bell.s = Math.min(1, s.H / 375); ART.drawBell(ctx, s.W / 2, 0, bell, env); }
  if (v.state === 'toll') ART.drawBankNow(ctx, s.btn.x, s.btn.y, s.btn.r, { t: d.clock }, env);
  if (R.gun && v.state !== 'volley' && v.state !== 'result') {
    const h = fitHand(d, v, O.hand);
    if (h) { R.layout ||= closeUpAt(R.gun, d.boss ? HIT.boss : HIT.slinger); const at = R.layout.hand; ART.drawHandClose(ctx, at.x, at.y, at.w, at.h, h, env); }
  }
  const b = fitButton(d, v, O.btn, held);
  if (b) ART.drawDrawButton(ctx, s.btn.x, s.btn.y, s.btn.r, b, env);
  const res = fitResult(d, v, O.res);
  if (res) ART.drawDuelResult(ctx, s.W / 2, Math.min(136, s.H * 0.32), res, env);
  if (call) drawCall(ctx, s.btn, R.press?.k || 0);
  ctx.restore();
}

/** Wanted: the button says it can call a duel, and fills while it is held. */
function drawCall(ctx, b, k) {
  const y = b.y - b.r - 18, x = b.x - 34;   // left of the button: DASH sits above and to the right
  const z = signScale(12); ctx.save(); ctx.translate(x + 52, y + 11); ctx.scale(z, z); ctx.translate(-x - 52, -y - 11);
  ctx.fillStyle = 'rgba(7,16,18,0.85)'; ctx.beginPath(); ctx.roundRect(x - 52, y - 11, 104, 22, 11); ctx.fill();
  ctx.fillStyle = '#ffd54a'; ctx.font = `800 12px ${ROUND}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('HOLD: DUEL', x, y);
  ctx.textBaseline = 'alphabetic'; ctx.restore();
  ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.001, k)); ctx.stroke();
}

/** The running room's duel (null outside one): src/boss-pen.js, the debug hook, the bot and QA read it. */
export const duelRoom = () => R;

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
    const keep = c.keep || COIN.keep;
    if (age > keep) R.corpses.splice(i, 1);
    else c.draw(ctx, override(c.fig, 'defeated', age, keep), artEnv(), age);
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
  return { duel: null, gun: null, was: null, spot: null, shot: null, press: null, res: null, bounty: null, screen: null, layout: null, holding: false, respite: 0, total: 0, count: 0, bypass: false, botHold: false, botTap: null,
    stats: { clean: 0, early: 0, late: 0 }, rings: [], hits: [], t: 0, seq: 1, rng: new Rng(roomSeed('western')), wind: newWind(new Rng(roomSeed('wind'))), clouds: [], coins: [], corpses: [], vultures: new Set(), frozen: false };
}

addMechanic('duel', {
  roomStart(n) {
    R = newRoom();
    btnShhh.style.opacity = ''; btnShhh.classList.remove('tolling');
    const chapter = chapterOf(game.wingN) || 1, key = `${game.seed}:${game.wingN}`;
    if (run?.key !== key || n === 1) run = { key, duel: createDuel(game.seed, chapter) };
    R.duel = startRoom(run.duel, { boss: game.diff?.kind === 'boss' });
    if (run.duel.cfg.caller === 'player' && !tipSeen('duel-call')) { markTip('duel-call'); const room = R; setTimeout(() => { if (R === room && game.state === 'playing') toast('Make it Rowdy, then hold SHHH! to call a duel.', 4200, true); }, 2600); }
  },
  step(dt) { if (R) { stepRoom(dt); stepDuel(dt); } },
  hidesTitle: () => !!R?.duel && !!fitBell(R.duel, view(R.duel), O.bell),   // the bell hangs there
  leave() { btnShhh.style.opacity = ''; btnShhh.classList.remove('tolling'); R = null; },
  roomEnd() { if (!R) return; handle(cancel(R.duel)); if (R.gun) leave(); payCoins(); btnShhh.style.opacity = ''; btnShhh.classList.remove('tolling'); },
  shhh: pressShhh,
  bigDuel: () => !!R?.duel && (fighting() || !!R.press || canCall(R.duel, duelEnv())),   // the Deputy's small duel never overlaps the room's
  throwsOn: () => !R?.holding,
  canFinish: () => !R || (!fighting() && !R.gun && !R.shot),
  frozen: () => !!R?.frozen,
  holdSpawns: () => !!R && (fighting() || R.respite > 0),
  aimable: (e) => !R || (e.type !== 'slinger' && aimable(R.clouds, e, player)),
  kill(e) {
    if (!R) return;
    if (e.type === 'vulture') { R.vultures.delete(e); const n = e.w ? vultureDrop(e.w) : 0; if (n) dropCoin(e.x, e.y, n); }
    else if (e.type !== 'boss' && e.type !== 'slinger' && e.type !== 'coin' && !(e.type === 'worm' && e.leader) && R.rng.chance(COIN.chance)) dropCoin(e.x, e.y, 1);
    if (FIT[e.type] && e.w) { const [fit, draw] = FIT[e.type], fig = fit(e.w, figure(e.fig.seed), player); fig.x = e.x; fig.y = e.y; fig.flash = false; R.corpses.push({ at: game.time, fig, draw }); }
    else if (e.type === 'boss') { if (e.remains) R.corpses.push(e.remains(e)); }
    else if (e.type === 'slinger') R.corpses.push({ at: game.time, fig: { ...slingerPose(e), flash: false }, draw: ART.drawGunslinger });
  },
  drawFloor,
  drawOver,
  drawAbove(ctx) { if (R) drawWorld(ctx); },
  drawHud(ctx) { if (R) drawHud(ctx); },
  paintFloor,
});
