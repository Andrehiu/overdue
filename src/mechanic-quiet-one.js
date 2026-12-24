// Book 3, The Horror: The Quiet One and the floor monsters as a mechanic (src/mechanics.js). The rules are in src/quiet-one.js and
// src/horror-enemies.js, the art in src/art/horror.js, joined through src/fit/horror.js. This file feeds them sounds and draws them.
// The Quiet One is never in `enemies`: no health, no auto-aim, never blocks a room clear. Squeakers and Long Arms are furniture
// (also not in `enemies`); the Whisperer is an ordinary monster that comes with the waves (registered in src/book-horror.js).
import { W, H, CELL, COLS, ROWS } from './arena.js';
import { newQuietOne, step as quietStep, makePath, QUIET } from './quiet-one.js';
import { newSqueaker, squeakerStep, newLongArm, longArmStep, longArmSpots, longArmHittable, newWhisperer, whispererStep, LONG_ARM } from './horror-enemies.js';
import { fitQuiet, fitFlicker, fitSqueaker, fitLongArm, fitWhisperer } from './fit/horror.js';
import { figure, override } from './fit/common.js';
import * as ART from './art/horror.js';
import { NOISE } from './noise.js';
import { game, player, arena, enemies, books, puddles, rings, settings, stats, sound, isStory, isNoisy, wingDef, tipSeen, markTip } from './state.js';
import { puddleSlow } from './editions.js';
import { Rng, hashString } from './util.js';
import { addMechanic } from './mechanics.js';
import { addMonster } from './monsters.js';
import { setHazPat, fan } from './hazards.js';
import * as lib from './librarian-live.js';
import { lampList } from './render.js';
import { toast } from './screens.js';
import { shake, burst } from './effects.js';
import { sim } from './sim.js';

const STEP_EVERY = 0.4;   // s between footstep sounds while moving: its aim needs them to lead (quiet-one.js)
const KILL_LOUD = 0.8;    // in the game a monster going down carries further than the rules' default: it is what calls it to the crowd
// The Whisperer's shout throws pages at where you are going, twice (warning: its whole fill, the last step 1.4 s).
const SHOUT = { pages: 3, spread: 0.22, speed: 170 };
function shoutPages(e) {
  if (game.state !== 'playing' || lib.hushed()) return;
  const t = Math.min(1.2, Math.hypot(player.x - e.x, player.y - e.y) / SHOUT.speed);
  setHazPat('whisperer'); fan(e.x, e.y, Math.atan2(player.y + player.vy * t - e.y, player.x + player.vx * t - e.x), SHOUT.pages, SHOUT.spread, SHOUT.speed);
}
const ARM_HP = 3.75;         // x the room's health multiplier
const art = { time: 0, motion: true, look: player };
let R = null;             // the running room

/** The running room (null outside one). src/boss-mort.js reads it. */
export const quietRoom = () => R;
/** A sound in the room. `room.bait` (Mort's room) may turn it into another one. */
function say(s) { if (R) R.sounds.push(R.bait?.(s) || s); }

const roomSeed = (tag) => hashString(`${tag}:${game.seed}:${game.wingN}:${game.wave}`);

function freeSpot(rng, taken, far) {
  for (let i = 0; i < 200; i++) {
    const x = rng.float(40, W - 40), y = rng.float(40, H - 40);
    if (Math.hypot(x - W / 2, y - H / 2) < far || [[0, 0], [-14, 0], [14, 0], [0, -14], [0, 14]].some(([a, b]) => !R.path.free(x + a, y + b))) continue;
    if (taken.every((p) => Math.hypot(p.x - x, p.y - y) > 110)) return { x, y };
  }
  return null;
}

/** Built on the first step, when the player stands at the room's start. */
function build() {
  const path = makePath(arena.walk || arena.solid, COLS, ROWS, CELL);
  R.path = path;
  R.env = { W, H, player, playerSpeed: stats.speed, noise: 0, noiseEffect: true, sounds: [], path, free: path.free, targets: [], bookHits: [], lamps: lampList().map(([x, y]) => ({ x, y })), doors: [], reduced: { motion: false }, tiers: NOISE.tiers.slice(1).map((t) => t.at) };
  R.q = newQuietOne(roomSeed('quiet'), R.env);
  R.fig = figure(1);
  R.lampFigs = R.env.lamps.map(() => ({}));
  R.flicks = R.env.lamps.map(() => ({ from: 0, to: 0, k: 0 }));
  const rng = new Rng(roomSeed('floor')), def = wingDef().horror || {}, n = game.wave;
  // the first rooms of a chapter have fewer of them
  const squeakers = Math.min(def.squeakers || 0, 1 + n), arms = Math.min(def.arms || 0, 1 + (n >> 1));
  for (let i = 0; i < squeakers; i++) {
    const p = freeSpot(rng, R.props.map((o) => o.m), 150);
    if (p) sim.discover('enemy:squeaker');   // the Codex's Field Notes
    if (p) R.props.push({ kind: 'squeaker', m: newSqueaker(p.x, p.y), fig: figure(i), aim: { x: p.x, y: p.y, r: 10, pvx: 0, pvy: 0 } });
  }
  const gaps = longArmSpots(arena.solid, COLS, ROWS, CELL).filter((g) => g.x > 40 && g.y > 40 && g.x < W - 40 && g.y < H - 40 && Math.hypot(g.x - W / 2, g.y - H / 2) > 170);
  for (let i = 0; i < arms; i++) {
    const open = gaps.filter((g) => R.props.every((o) => Math.hypot(o.m.x - g.x, o.m.y - g.y) > 130));
    if (!open.length) break;
    const g = rng.pick(open), hp = Math.round(ARM_HP * (game.diff?.hpMult || 1));
    sim.discover('enemy:longarm');
    R.props.push({ kind: 'arm', m: newLongArm(g.x, g.y, g.dx, g.dy), fig: figure(10 + i), hp, aim: { x: g.x + g.dx * 14, y: g.y + g.dy * 14, r: LONG_ARM.r, pvx: 0, pvy: 0 } });
  }
  if (!tipSeen('quiet-one')) { markTip('quiet-one'); setTimeout(() => { if (game.state === 'playing') toast('The Quiet One hunts by sound. Stay quiet, and keep out of its reach.', 4200, true); }, 1800); }
}

/** Books against the furniture: a book stops at it. */
function hitProps() {
  for (const p of R.props) {
    const m = p.m;
    p.struck = false;
    if (p.kind === 'squeaker' ? m.state === 'wound' || m.state === 'broken' : !longArmHittable(m)) continue;
    for (const b of books) {
      if (b.life <= 0 || Math.hypot(b.x - p.aim.x, b.y - p.aim.y) > p.aim.r + b.r) continue;
      b.life = 0; p.struck = true;
      if (p.kind === 'arm') { p.hp -= stats.damage * b.dmgMult * (b.share ?? 1); p.wince = 0.09; burst(b.x, b.y, 5, ['#ffd0c0', '#fff'], 100, 0.3); }
      break;
    }
  }
}

function stepProps(dt) {
  const env = { player, hit: false, defeated: false };
  for (const p of R.props) {
    env.hit = p.struck; env.defeated = p.kind === 'arm' && p.hp <= 0;
    const events = p.kind === 'squeaker' ? squeakerStep(p.m, dt, env) : longArmStep(p.m, dt, env);
    for (const e of events) {
      if (e.type === 'sound') { say(e); sound.play('ping', 1.4); }
      else if (e.type === 'hit') sim.hurtPlayer(p.m.x, p.m.y, 'longarm');
      else if (e.type === 'state' && e.to === 'warn' && p.kind === 'arm') sound.play('spawn');
    }
    p.wince = Math.max(0, (p.wince || 0) - dt); p.m.flash = p.wince > 0;
  }
}

function strikeTargets() {
  const list = R.env.targets;
  list.length = 0;
  for (const e of enemies) if (!e.dead && !e.under) list.push({ id: e, x: e.x, y: e.y, r: e.r, kind: e.type === 'boss' ? 'boss' : 'enemy' });
}

function react(events) {
  const q = R.q;
  for (const e of events) {
    if (e.type === 'hit' && e.target === 'player') { if (!(player.inv > 0 || player.dashT > 0)) game.quiet.hits++; sim.hurtPlayer(q.x, q.y, 'quiet'); }
    else if (e.type === 'hit') {
      const t = e.id, d = Math.hypot(t.x - q.x, t.y - q.y) || 1;
      sim.damageEnemy(t, e.frac * t.maxHp, ((t.x - q.x) / d) * 220, ((t.y - q.y) / d) * 220, false, 'quiet');
    } else if (e.type === 'warn') sound.play('spawn');
    else if (e.type === 'strike') { shake(0.25); sound.play('explode', 0.6); rings.push({ x: e.x, y: e.y, r: 16, max: QUIET.sweep, speed: 420, friendly: true, life: 1, color: '255,225,216' }); }
    else if (e.type === 'flicker') Object.assign(R.flicks[e.lamp], { from: R.t + e.in, to: R.t + e.in + e.dur, k: e.k });
  }
}

function step(dt) {
  if (!R.q) build();
  const env = R.env, q = R.q;
  R.t += dt;
  R.stepT -= dt;
  if (R.stepT <= 0 && Math.hypot(player.vx, player.vy) > 40 && !(player.dashT > 0)) { R.stepT = STEP_EVERY; say({ x: player.x, y: player.y, kind: 'step' }); }
  hitProps();
  stepProps(dt);
  env.bookHits.length = 0;
  if (q.pushCd <= 0) for (const b of books) if (b.life > 0 && Math.hypot(b.x - q.x, b.y - q.y) < q.r + b.r) { env.bookHits.push({ dx: b.vx, dy: b.vy }); b.life = 0; break; }
  env.playerSpeed = stats.speed * (puddles.length ? puddleSlow(puddles, player.x, player.y, player.r) : 1);
  env.noise = game.noise.n; env.noiseEffect = isNoisy(); env.reduced.motion = !settings.motion;
  if (q.state === 'reach') strikeTargets(); else env.targets.length = 0;
  env.sounds = R.sounds;
  const events = quietStep(q, dt, env);
  R.sounds = [];   // kills made by the blow are heard next step
  react(events);
}

/** Figures that stand on the floor: drawn under the monsters and the player, so nothing covers them. */
function drawFigures(ctx) {
  if (!R?.q) return;
  art.time = game.time; art.motion = settings.motion; art.look = player;
  for (const p of R.props) {
    if (p.kind === 'squeaker') ART.drawSqueaker(ctx, fitSqueaker(p.m, p.fig), art);
    else ART.drawLongArm(ctx, fitLongArm(p.m, p.fig, player), art);
  }
  ART.drawQuietOne(ctx, fitQuiet(R.q, R.fig, player), art);
  for (let i = R.corpses.length - 1; i >= 0; i--) {
    const c = R.corpses[i], age = game.time - c.at;
    if (age > c.keep) R.corpses.splice(i, 1);
    else c.draw(ctx, c.fig, art, age);
  }
}

/** Everything that must read in the dark: ink footprints, flickering lamps, eyes, warnings and sound signs. */
function drawSigns(ctx) {
  if (!R?.q) return;
  for (const p of R.q.prints) ART.drawFootprint(ctx, p, art);
  R.env.lamps.forEach((l, i) => {
    const f = fitFlicker(R.q, l, R.lampFigs[i]), path = R.flicks[i];
    if (R.t >= path.from && R.t < path.to) f.k = Math.max(f.k, path.k);
    if (f.k > 0.02) ART.drawLampFlicker(ctx, f, art);
  });
  for (const p of R.props) (p.kind === 'squeaker' ? ART.drawSqueakerTell : ART.drawArmTell)(ctx, p.fig, art);
  ART.drawQuietTell(ctx, R.fig, art);
}

addMechanic('quiet-one', {
  roomStart() {
    R = { q: null, t: 0, stepT: 0, sounds: [], props: [], corpses: [], bait: null };
    if (game.quiet?.run !== game.seed) game.quiet = { run: game.seed, hits: 0, dealt: 0, all: 0, time: 0 };   // bot and QA numbers, one per run
  },
  step(dt) { step(dt); game.quiet.time += dt; },
  leave() { R = null; },   // or quietRoom() would go on answering in the next book's rooms
  targets: quietTargets,
  noise(x, y, loud, kind) { say({ x, y, loud: loud ?? (kind === 'kill' ? KILL_LOUD : undefined), kind }); },
  hit(e, dmg, src) { const d = Math.max(0, Math.min(dmg, e.hp + dmg)); game.quiet.all += d; if (src === 'quiet') game.quiet.dealt += d; },
  kill(e) {
    if (!R) return;
    if (e.type === 'whisperer' && e.w) R.corpses.push({ at: game.time, fig: fitWhisperer(e.w, figure(3), player), keep: 1.4, draw: (g, f, a, age) => ART.drawWhisperer(g, override(f, 'defeated', age), a) });
    else if (e.remains) R.corpses.push(e.remains(e));
  },
  drawFloor: drawFigures,
  litToo: () => (R?.q ? R.toys ||= R.props.filter((p) => p.kind === 'squeaker').map((p) => Object.assign(p.fig, { type: 'squeaker', paint: (g, f) => ART.drawSqueaker(g, f, art) })) : null),
  drawAbove: drawSigns,
});

/** What auto-aim may also throw at (main.js, mech.targets): a squeaking toy (a hit shuts it) and an arm that is out. Idle toys are never aimed at. */
function quietTargets() {
  const out = [];
  if (R) for (const p of R.props) if (p.kind === 'squeaker' ? p.m.state === 'squeal' : p.m.state === 'warn' || p.m.state === 'grab') out.push(p.aim);
  return out;
}

// ---- The Whisperer: an ordinary monster that floats over shelves; src/horror-enemies.js decides where it goes and when it shouts. ----
addMonster('whisperer', {
  step(e, dt, m) {
    if (!e.w) { e.w = newWhisperer(e.x, e.y, hashString(`whisper:${game.seed}:${game.wave}:${enemies.length}`)); e.fig = figure(enemies.length); e.lastHp = e.hp; e.float = true; }
    const w = e.w, hit = e.hp < e.lastHp;
    e.lastHp = e.hp;
    w.x = e.x; w.y = e.y; w.r = e.r;
    for (const ev of whispererStep(w, dt, { W, H, hit })) {
      if (ev.type === 'sound' && isStory()) say(ev);
      if (ev.type === 'sound') { shoutPages(e); e.echo = true; }
      else if (e.echo && ev.type === 'state' && ev.to === 'idle') { e.echo = false; shoutPages(e); } // the echo: a second volley as the shout ends
    }
    if (dt > 0) { m.x = ((w.x - e.x) / dt) * (e.speed / 28); m.y = ((w.y - e.y) / dt) * (e.speed / 28); }
  },
  draw(ctx, e) {
    if (!e.w) return;
    art.time = game.time; art.motion = settings.motion; art.look = player;
    const f = fitWhisperer(e.w, e.fig, player);
    f.x = e.x; f.y = e.y; f.r = e.r; f.flash = e.flash > 0;
    ART.drawWhisperer(ctx, f, art);
  },
  tell(ctx, e) { if (e.w) ART.drawWhisperTell(ctx, e.fig, art); },
});
