// The Night Editor, rules only: the boss of chapter 5 of The Night Shift. An owl asleep at a desk that noise wakes, once per phase.
// Pure module (no DOM), own seeded random stream, unit-tested in test/night-editor.test.js. State names are the poses in src/art/night-editor.js.
// The game owns drawing, sound, HP, damage and spawning; stepEditor() returns events for it to act on.
//
// STATES       asleep (dmg x0.5, k = how awake it is) · stirring (dmg x0.5; SHHH! sends it back once per phase) · awake (rest between attacks)
//              warnPen · attackPen · warnStorm · attackStorm · warnStamp · attackStamp · settling (between phases, can't be hurt) · defeated
//              ('hit' in the art is a flash, not a rules state.)
//
// env = { W, H, player: {x, y, r}, playerVel: {x, y}, playerSpeed (unslowed), free(x, y) -> bool, slowAt(x, y) -> 0..1, dash (truthy while dashing),
//         noise (0..1), shhh (true on the step SHHH! fires), hpFrac (hp / max), noiseEffect (default true) }
// EVENTS       {type:'state', from, to} · {type:'warn', what, time, x, y} · {type:'hit', by, damage, x, y} · {type:'phase', phase}
//              {type:'woke', phase, anger, bonus} (bonus = share of the room's fines to add) · {type:'shushed'} · {type:'adds', n} (spawn ordinary monsters)
//              {type:'pages', by, list:[{x, y, vx, vy, life}]} (spawn as enemy pages; no wing speed multiplier) · {type:'thud', x, y, r} · {type:'dead'}
import { clamp, Rng, hashString, angleDiff } from './util.js';
import { NOISE, tierIndex } from './noise.js';

/** Every number in one block. Distances in px, times in s. */
export const EDITOR = {
  r: 40,
  hpMult: 0.79,                        // x the chapter's normal boss HP
  react: 0.25,                         // every attack can be escaped by a player who starts this long after the warning
  sleep: [11, 4, 4], minSleep: 1.2,    // silent sleep per phase (it always wakes by itself); noise shortens it
  wakeBoost: 3, quietAt: 0.1, loudAt: 0.9,
  stir: 1.2, settle: 1.2, sleepDmg: 0.5, phaseAt: [0.66, 0.33],
  rest: [0.6, 0.5, 0.45], haste: 0.3, // pause between attacks, shortened by anger (warnings never change)
  finesShare: 0.15,                    // x the noise tier's bonus, per wake
  addsEvery: 6, adds: 2,
  attacks: [['pen', 'stamp'], ['pen', 'stamp', 'storm'], ['pen', 'stamp', 'storm']], chain: [1, 1, 2],
  pen: { warn: 0.8, strike: 0.35, len: 440, w: 56 },
  storm: { warn: 0.9, strike: 0.9, r: 300, arc: 1.7, step: 0.11, speed: 190, gap: 92, from: 36, pageR: 5 },
  stamp: { warn: 1.0, strike: 0.4, r: 58 },
  lead: 0.4,                           // warnings aim this share of the way to where the player is heading
  dead: 1.5,
};

export const editorHp = (bossHp) => Math.round(bossHp * EDITOR.hpMult);
/** Where the desk stands. */
export const editorHome = (W, H) => ({ x: W / 2, y: Math.max(120, H * 0.27) });
const loudness = (n) => clamp((n - EDITOR.quietAt) / (EDITOR.loudAt - EDITOR.quietAt), 0, 1);

const bodyFree = (env, x, y, r) => x >= r && y >= r && x <= env.W - r && y <= env.H - r
  && (!env.free || (env.free(x - r, y) && env.free(x + r, y) && env.free(x, y - r) && env.free(x, y + r)));

/**
 * The quickest straight walk from the player to a spot where `danger(x, y, r)` is false, done within `time` seconds at the player's
 * speed with the floor's slows. { x, y, time } or null. Shared by both bosses and their tests.
 */
export function escapeSpot(danger, env, time) {
  const p = env.player, speed = env.playerSpeed || 210, r = p.r + 3;
  if (!danger(p.x, p.y, r)) return { x: p.x, y: p.y, time: 0 };
  let best = null;
  for (let k = 0; k < 32; k++) {
    const ux = Math.cos((k / 32) * Math.PI * 2), uy = Math.sin((k / 32) * Math.PI * 2);
    let t = 0;
    for (let d = 6; ; d += 6) {
      const x = p.x + ux * d, y = p.y + uy * d;
      t += 6 / (speed * (env.slowAt ? env.slowAt(x, y) : 1));
      if (t > (best ? best.time : time) || !bodyFree(env, x, y, p.r)) break;
      if (!danger(x, y, r)) { best = { x, y, time: t }; break; }
    }
  }
  return best;
}

/** Where the player will be in `time` seconds if they carry on (env.playerVel), kept inside the room. */
export function heading(env, time) {
  const p = env.player, v = env.playerVel || { x: 0, y: 0 };
  return { x: clamp(p.x + v.x * time, p.r, env.W - p.r), y: clamp(p.y + v.y * time, p.r, env.H - p.r) };
}

/** Is a body at (x, y) with radius r inside this attack (the object in e.tell)? */
export function tellDanger(tell, x, y, r) {
  if (!tell) return false;
  if (tell.kind === 'stamp') return Math.hypot(x - tell.cx, y - tell.cy) <= tell.r + r * 0.5;
  const dx = x - tell.ox, dy = y - tell.oy;
  if (tell.kind === 'pen') {
    const along = dx * Math.cos(tell.aim) + dy * Math.sin(tell.aim), side = -dx * Math.sin(tell.aim) + dy * Math.cos(tell.aim);
    return along > -r && along < tell.len + r && Math.abs(side) <= tell.w / 2 + r * 0.8;
  }
  const d = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx), body = Math.asin(Math.min(1, (r * 0.8 + EDITOR.storm.pageR) / d));
  if (d > tell.r + r + 10 || Math.abs(angleDiff(tell.aim, a)) > tell.arc / 2 + body) return false;
  return !tell.gaps.some((g) => Math.abs(angleDiff(g, a)) <= tell.gapHalf - body);
}

export function newEditor(seed, env) {
  const at = editorHome(env.W, env.H);
  return { type: 'nighteditor', x: at.x, y: at.y, r: EDITOR.r, state: 'asleep', pose: 'asleep', t: 0, dur: 0, k: 0, phase: 1, anger: 0, wake: 0,
    aim: Math.PI / 2, look: Math.PI / 2, under: false, contact: false, dmgMult: EDITOR.sleepDmg, shushed: false, tell: null, chain: 0, last: null,
    addsT: EDITOR.addsEvery / 2, dead: false, rng: new Rng(hashString(`night-editor:${seed}`)) };
}

function enter(e, state, ev, dur = 0) {
  ev.push({ type: 'state', from: e.state, to: state });
  e.state = e.pose = state; e.t = 0; e.k = 0; e.dur = dur;
  e.dmgMult = state === 'asleep' || state === 'stirring' ? EDITOR.sleepDmg : state === 'settling' || state === 'defeated' ? 0 : 1;
}

/** The attack of this kind aimed at the player now. */
function plan(e, kind, env) {
  const p = heading(env, EDITOR[kind].warn * EDITOR.lead), aim = Math.atan2(p.y - e.y, p.x - e.x), o = { x: e.x, y: e.y };
  if (kind === 'pen') return { kind, ox: o.x, oy: o.y, aim, len: EDITOR.pen.len, w: EDITOR.pen.w };
  if (kind === 'stamp') return { kind, cx: p.x, cy: p.y, x: p.x - e.x, y: p.y - e.y, r: EDITOR.stamp.r, ox: o.x, oy: o.y };
  const S = EDITOR.storm, d = Math.max(90, Math.hypot(p.x - e.x, p.y - e.y)), half = Math.asin(Math.min(0.95, S.gap / 2 / d));
  const near = aim + (e.rng.chance(0.5) ? 1 : -1) * half * 1.2;   // one gap a short step from the player, one further round
  return { kind, ox: o.x, oy: o.y, aim, arc: S.arc, r: S.r, gapHalf: half, gaps: [near, near + (near > aim ? -1 : 1) * Math.max(0.7, half * 3.2)] };
}

/** Start a warning the player can get out of in time; false if no attack is fair right now. */
function attack(e, env, ev) {
  const list = EDITOR.attacks[e.phase - 1].filter((k) => k !== e.last);
  const first = e.rng.int(0, list.length - 1);
  for (let i = 0; i <= list.length; i++) {
    const kind = i < list.length ? list[(first + i) % list.length] : e.last;
    if (!kind || (kind === 'storm' && e.chain > 1)) continue;   // its pages would still be flying into the next warning
    const tell = plan(e, kind, env), warn = EDITOR[kind].warn;
    if (!escapeSpot((x, y, r) => tellDanger(tell, x, y, r), env, warn - EDITOR.react)) continue;
    e.tell = tell; e.last = kind; if (kind !== 'stamp') e.aim = tell.aim;
    const name = `warn${kind[0].toUpperCase()}${kind.slice(1)}`;
    enter(e, name, ev, warn);
    ev.push({ type: 'warn', what: kind, time: warn, x: e.x, y: e.y });
    return true;
  }
  return false;
}

function strike(e, env, ev) {
  const t = e.tell, p = env.player;
  enter(e, `attack${t.kind[0].toUpperCase()}${t.kind.slice(1)}`, ev, EDITOR[t.kind].strike);
  if (t.kind === 'storm') {
    const S = EDITOR.storm, list = [];
    for (let a = t.aim - t.arc / 2; a <= t.aim + t.arc / 2 + 1e-9; a += S.step) {
      if (t.gaps.some((g) => Math.abs(angleDiff(g, a)) < t.gapHalf)) continue;
      list.push({ x: e.x + Math.cos(a) * S.from, y: e.y + Math.sin(a) * S.from, vx: Math.cos(a) * S.speed, vy: Math.sin(a) * S.speed, life: (S.r - S.from) / S.speed });
    }
    ev.push({ type: 'pages', by: 'storm', list });
  } else {
    if (t.kind === 'stamp') ev.push({ type: 'thud', x: t.cx, y: t.cy, r: t.r });
    if (!env.dash && tellDanger(t, p.x, p.y, p.r)) ev.push({ type: 'hit', by: t.kind, damage: 1, x: p.x, y: p.y });
  }
}

const restFor = (e) => EDITOR.rest[e.phase - 1] / (1 + EDITOR.haste * e.anger);

export function stepEditor(e, dt, env) {
  const ev = [];
  if (e.dead) return ev;
  e.t += dt;
  const noise = env.noiseEffect === false ? 0 : env.noise || 0, frac = env.hpFrac ?? 1;
  e.look = Math.atan2(env.player.y - e.y, env.player.x - e.x);
  if (frac <= 0 && e.state !== 'defeated') { e.tell = null; enter(e, 'defeated', ev, EDITOR.dead); }
  const want = frac <= EDITOR.phaseAt[1] ? 3 : frac <= EDITOR.phaseAt[0] ? 2 : 1;
  // A warned attack always finishes; then it settles back to sleep for the next phase.
  if (want > e.phase && (e.state === 'awake' || e.state === 'asleep' || e.state === 'stirring')) {
    e.phase = want; e.shushed = false; e.wake = 0; e.anger = 0; e.chain = 0; e.last = null; e.tell = null;
    ev.push({ type: 'phase', phase: want });
    enter(e, 'settling', ev, EDITOR.settle);
  }
  const s = e.state;
  if (s === 'asleep' || s === 'stirring' || s === 'settling') {
    e.addsT -= dt;
    if (e.addsT <= 0) { e.addsT = EDITOR.addsEvery; ev.push({ type: 'adds', n: EDITOR.adds }); }
  }
  if (s === 'asleep') {
    e.wake = Math.min(1, e.wake + (dt * (1 + EDITOR.wakeBoost * loudness(noise))) / EDITOR.sleep[e.phase - 1]);
    if (e.wake >= 1 && e.t >= EDITOR.minSleep) enter(e, 'stirring', ev, EDITOR.stir);
  } else if (s === 'stirring') {
    if (env.shhh && !e.shushed) { e.shushed = true; e.wake = 0; ev.push({ type: 'shushed' }); enter(e, 'asleep', ev); }
    else if (e.t >= e.dur) {
      e.anger = loudness(noise);
      ev.push({ type: 'woke', phase: e.phase, anger: e.anger, bonus: env.noiseEffect === false ? 0 : NOISE.tiers[tierIndex(noise)].bonus * EDITOR.finesShare });
      enter(e, 'awake', ev, restFor(e));
    }
  } else if (s === 'awake') {
    if (e.t >= e.dur) { e.chain = EDITOR.chain[e.phase - 1]; if (!attack(e, env, ev)) e.dur += 0.3; }
  } else if (s.startsWith('warn')) {
    if (e.t >= e.dur) strike(e, env, ev);
  } else if (s.startsWith('attack')) {
    if (e.t >= e.dur) {
      e.tell = null; e.chain--;
      if (!(e.chain > 0 && want === e.phase && attack(e, env, ev))) enter(e, 'awake', ev, restFor(e));
    }
  } else if (s === 'settling') {
    if (e.t >= e.dur) enter(e, 'asleep', ev);
  } else if (s === 'defeated') {
    if (e.t >= e.dur) { e.dead = true; ev.push({ type: 'dead' }); }
  }
  e.k = e.state === 'asleep' ? e.wake : e.dur ? clamp(e.t / e.dur, 0, 1) : 0;
  return ev;
}
