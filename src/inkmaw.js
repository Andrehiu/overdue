// Old Inkmaw, rules only: the boss of chapter 5 of The Sunken Stacks, a giant eel. Higher water makes him bolder; when the water drops he is
// left stuck on the dry floor, the moment to hit him. Pure module (no DOM), own seeded random stream, unit-tested in test/inkmaw.test.js.
// State and field names are the ones src/art/sunken.js draws. The game owns drawing, sound, HP and damage.
//
// STATES       under (swims; can't be hit) · rise (k < 0.5 warning, hurts at k 0.5) · up · warnLunge · lunge · warnSweep · sweep
//              warnSpit · spit · dive · stuck (dmg x1.5, never hurts) · defeated        ('hit' in the art is a flash, not a rules state.)
// e.under = true: can't be hit, leave out of auto-aim. e.contact is always false: he only hurts at the end of a warning.
//
// env = { W, H, player: {x, y, r}, playerVel: {x, y}, playerSpeed (unslowed), free(x, y) -> bool, slowAt(x, y) -> 0..1 (tide and his ink pools), dash,
//         level (water level 0..3), wetAt(x, y) -> bool, hpFrac }
// EVENTS       {type:'state', from, to} · {type:'warn', what, time, x, y} · {type:'hit', by, damage, x, y} · {type:'phase', phase}
//              {type:'splash', x, y} · {type:'stuck', x, y} · {type:'pool', x, y, r} · {type:'dead'}
import { clamp, Rng, hashString, angleDiff } from './util.js';
import { escapeSpot, heading } from './night-editor.js';

export const INKMAW = {
  r: 46,
  hpMult: 0.69,                                  // x the chapter's normal boss HP
  react: 0.25,
  // by water level 0..3: higher water, bolder eel
  under: [1.2, 1.0, 0.8, 0.6], rest: [0.55, 0.45, 0.35, 0.3], attacks: [3, 3, 4, 4],
  lead: 0.5,                                     // warnings aim this share of the way to where the player is heading
  swim: 320, near: 120, far: 300, margin: 60, room: 60, roomTime: 1.5,
  rise: 1.6, surface: 0.5, ring: { rx: 72, ry: 43, dy: 16 },
  lunge: { warn: 0.8, strike: 0.35, range: 420 },
  sweep: { warn: 0.9, strike: 0.5, r: 190, arc: 0.95, root: 90 },
  spit: { warn: 0.9, strike: 0.7, r: 34, count: [2, 3, 4], spread: 110 },
  pool: { time: 5, slow: 0.65 },
  dive: 0.8, stuck: 4, stuckDmg: 1.5, stuckAgain: 9, dead: 2.5,
};

export const inkmawHp = (bossHp) => Math.round(bossHp * INKMAW.hpMult);
/** Speed multiplier of his ink pools at (x, y). Multiply with the tide's. */
export const poolSlow = (e, x, y) => (e.pools.some((p) => Math.hypot(x - p.x, y - p.y) <= p.r) ? INKMAW.pool.slow : 1);

/** Is a body at (x, y) with radius r inside this attack (the object in e.tell)? */
export function inkDanger(t, x, y, r) {
  if (!t) return false;
  if (t.kind === 'rise') return ((x - t.x) / (INKMAW.ring.rx + r * 0.5)) ** 2 + ((y - t.y - INKMAW.ring.dy) / (INKMAW.ring.ry + r * 0.5)) ** 2 <= 1;
  if (t.kind === 'spit') return t.targets.some((s) => Math.hypot(x - s.x, y - s.y) <= s.r + r * 0.5);
  const dx = x - t.x, dy = y - t.y;
  if (t.kind === 'lunge') {
    const along = dx * Math.cos(t.aim) + dy * Math.sin(t.aim), side = -dx * Math.sin(t.aim) + dy * Math.cos(t.aim);
    return along > -r && along < t.len + r && Math.abs(side) <= INKMAW.r + r * 0.8;
  }
  const d = Math.hypot(dx, dy) || 1;
  return d <= INKMAW.sweep.r + r && Math.abs(angleDiff(t.aim, Math.atan2(dy, dx))) <= INKMAW.sweep.arc + Math.asin(Math.min(1, (r * 0.8) / d));
}

export function newInkmaw(seed, env) {
  const e = { type: 'inkmaw', x: env.W / 2, y: env.H * 0.3, r: INKMAW.r, state: 'under', t: 0, dur: INKMAW.under[0], k: 0, phase: 1, level: 0,
    facing: Math.PI / 2, under: true, contact: false, dmgMult: 1, tell: null, spot: null, base: null, range: INKMAW.lunge.range,
    tail: null, sweepR: INKMAW.sweep.r, arc: INKMAW.sweep.arc, targets: [], pools: [], left: 0, last: null, bit: false, stuckCd: 0, dead: false,
    rng: new Rng(hashString(`inkmaw:${seed}`)) };
  return e;
}

const UNDER = new Set(['under', 'rise', 'dive']);
function enter(e, state, ev, dur = 0) {
  ev.push({ type: 'state', from: e.state, to: state });
  e.state = state; e.t = 0; e.k = 0; e.dur = dur; e.bit = false;
  e.under = UNDER.has(state);
  e.dmgMult = state === 'stuck' ? INKMAW.stuckDmg : 1;
}
const open = (env, x, y, r) => x >= r && y >= r && x <= env.W - r && y <= env.H - r
  && (!env.free || [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => env.free(x + a, y + b)));
const bite = (e, env, ev, by) => { if (!e.bit && !env.dash) { e.bit = true; ev.push({ type: 'hit', by, damage: 1, x: env.player.x, y: env.player.y }); } };
const fair = (tell, env, time) => !!escapeSpot((x, y, r) => inkDanger(tell, x, y, r), env, time - INKMAW.react);

/** A place to surface: on open floor, a fair way from the player, only while the player has floor to get away over. */
function surfaceSpot(e, env) {
  const p = env.player;
  if (!escapeSpot((x, y) => Math.hypot(x - p.x, y - p.y) < INKMAW.room, env, INKMAW.roomTime)) return null;
  for (let i = 0; i < 60; i++) {
    const a = e.rng.float(0, Math.PI * 2), d = e.rng.float(INKMAW.near, INKMAW.far);
    const x = clamp(p.x + Math.cos(a) * d, INKMAW.margin, env.W - INKMAW.margin), y = clamp(p.y + Math.sin(a) * d, INKMAW.margin, env.H - INKMAW.margin);
    if (Math.hypot(x - p.x, y - p.y) < INKMAW.near * 0.8 || !open(env, x, y, 24)) continue;
    if (!fair({ kind: 'rise', x, y }, env, INKMAW.rise * INKMAW.surface)) continue;
    return { x, y };
  }
  return null;
}

function plan(e, kind, env) {
  const A = INKMAW[kind], p = heading(env, (kind === 'spit' ? A.warn + A.strike : A.warn) * INKMAW.lead), aim = Math.atan2(p.y - e.y, p.x - e.x);
  if (kind === 'lunge') {
    let len = 0;
    for (let l = 20; l <= INKMAW.lunge.range; l += 20) if (e.x + Math.cos(aim) * l >= 0 && e.x + Math.cos(aim) * l <= env.W && e.y + Math.sin(aim) * l >= 0 && e.y + Math.sin(aim) * l <= env.H) len = l;
    return { kind, x: e.x, y: e.y, aim, len };
  }
  if (kind === 'sweep') {
    const side = e.rng.chance(0.5) ? 0.7 : -0.7, x = clamp(e.x + Math.cos(aim + side) * INKMAW.sweep.root, 0, env.W), y = clamp(e.y + Math.sin(aim + side) * INKMAW.sweep.root, 0, env.H);
    if (Math.hypot(p.x - x, p.y - y) > INKMAW.sweep.r) return null;   // out of the tail's reach: pick something else
    return { kind, x, y, aim: Math.atan2(p.y - y, p.x - x) };
  }
  const S = INKMAW.spit, targets = [{ x: p.x, y: p.y, r: S.r }];
  for (let i = 1; i < S.count[e.phase - 1]; i++) {
    const a = e.rng.float(0, Math.PI * 2);
    targets.push({ x: clamp(p.x + Math.cos(a) * S.spread, S.r, env.W - S.r), y: clamp(p.y + Math.sin(a) * S.spread, S.r, env.H - S.r), r: S.r });
  }
  return { kind, targets };
}

const NAMES = { lunge: ['warnLunge', 'lunge'], sweep: ['warnSweep', 'sweep'], spit: ['warnSpit', 'spit'] };
/** Start a warned attack the player can get out of in time; false if none is fair right now. */
function attack(e, env, ev) {
  const kinds = ['lunge', 'sweep', 'spit'], first = e.rng.int(0, 2);
  for (let i = 0; i < 3; i++) {
    const kind = kinds[(first + i) % 3];
    if (kind === e.last) continue;
    const t = plan(e, kind, env), A = INKMAW[kind];
    if (!t || !fair(t, env, kind === 'spit' ? A.warn + A.strike : A.warn)) continue;
    e.tell = t; e.last = kind;
    if (kind === 'lunge') { e.facing = t.aim; e.range = t.len; e.base = { x: e.x, y: e.y }; e.tail = null; }
    else if (kind === 'sweep') { e.facing = t.aim; e.tail = { x: t.x, y: t.y }; }
    else { e.targets = t.targets; e.facing = Math.atan2(t.targets[0].y - e.y, t.targets[0].x - e.x); }
    enter(e, NAMES[kind][0], ev, A.warn);
    ev.push({ type: 'warn', what: kind, time: A.warn, x: e.x, y: e.y });
    return true;
  }
  return false;
}

/** The water has dropped: he is left on the dry floor. */
function beach(e, env, ev) {
  const p = env.player, dry = (x, y) => open(env, x, y, 24) && !env.wetAt?.(x, y);
  let at = !e.under && e.state !== 'lunge' && dry(e.x, e.y) && Math.hypot(e.x - p.x, e.y - p.y) > 90 ? { x: e.x, y: e.y } : null;
  for (let i = 0; i < 60 && !at; i++) {
    const a = e.rng.float(0, Math.PI * 2), d = e.rng.float(110, 240), x = clamp(p.x + Math.cos(a) * d, INKMAW.margin, env.W - INKMAW.margin), y = clamp(p.y + Math.sin(a) * d, INKMAW.margin, env.H - INKMAW.margin);
    if (dry(x, y) && Math.hypot(x - p.x, y - p.y) > 90) at = { x, y };
  }
  if (!at) return false;
  e.x = at.x; e.y = at.y; e.tell = e.spot = null; e.base = e.tail = null; e.targets = []; e.facing = Math.atan2(p.y - e.y, p.x - e.x);
  e.stuckCd = INKMAW.stuck + INKMAW.stuckAgain;
  enter(e, 'stuck', ev, INKMAW.stuck);
  ev.push({ type: 'stuck', x: e.x, y: e.y });
  return true;
}

export function stepInkmaw(e, dt, env) {
  const ev = [];
  if (e.dead) return ev;
  e.t += dt; e.stuckCd = Math.max(0, e.stuckCd - dt);
  for (const q of e.pools) { q.t += dt; q.k = q.t / INKMAW.pool.time; }
  e.pools = e.pools.filter((q) => q.k < 1);
  const p = env.player, level = clamp(env.level || 0, 0, 3), fell = level < e.level, frac = env.hpFrac ?? 1;
  e.level = level;
  if (frac <= 0 && e.state !== 'defeated') { e.tell = null; e.targets = []; enter(e, 'defeated', ev, INKMAW.dead); e.under = false; }
  const want = frac <= 0.33 ? 3 : frac <= 0.66 ? 2 : 1;
  if (want > e.phase && e.state !== 'defeated') { e.phase = want; ev.push({ type: 'phase', phase: want }); }
  if (fell && !e.stuckCd && e.state !== 'defeated' && beach(e, env, ev)) return ev;

  const s = e.state;
  if (s === 'under') {
    const at = e.spot || { x: p.x, y: p.y }, d = Math.hypot(at.x - e.x, at.y - e.y), v = Math.min(INKMAW.swim * dt, e.spot ? d : Math.max(0, d - 160));
    if (d > 1e-6) { e.x += ((at.x - e.x) / d) * v; e.y += ((at.y - e.y) / d) * v; e.facing = Math.atan2(at.y - e.y || 0, at.x - e.x || 1e-6); }
    if (e.t >= e.dur && !e.spot && !(e.spot = surfaceSpot(e, env))) e.t = e.dur - 0.25;   // look again shortly
    if (e.spot && Math.hypot(e.spot.x - e.x, e.spot.y - e.y) < 2) {
      const tell = { kind: 'rise', x: e.spot.x, y: e.spot.y };   // checked again: the player has moved while he swam
      if (fair(tell, env, INKMAW.rise * INKMAW.surface)) {
        e.tell = tell; e.facing = Math.atan2(p.y - e.y, p.x - e.x); e.base = e.tail = null;
        enter(e, 'rise', ev, INKMAW.rise);
        ev.push({ type: 'warn', what: 'rise', time: INKMAW.rise * INKMAW.surface, x: e.x, y: e.y });
      }
      e.spot = null;
    }
  } else if (s === 'rise') {
    if (e.under && e.t >= e.dur * INKMAW.surface) {
      e.under = false; ev.push({ type: 'splash', x: e.x, y: e.y });
      if (inkDanger(e.tell, p.x, p.y, p.r)) bite(e, env, ev, 'rise');
      e.tell = null;
    }
    if (e.t >= e.dur) { e.left = INKMAW.attacks[level]; e.last = null; enter(e, 'up', ev, INKMAW.rest[level]); e.under = false; }
  } else if (s === 'up') {
    e.facing = Math.atan2(p.y - e.y, p.x - e.x);
    if (e.t >= e.dur) {
      if (e.left > 0 && attack(e, env, ev)) e.left--;
      else enter(e, 'dive', ev, INKMAW.dive);
    }
  } else if (s.startsWith('warn')) {
    if (e.t >= e.dur) {
      const kind = e.tell.kind;
      enter(e, NAMES[kind][1], ev, INKMAW[kind].strike);
    }
  } else if (s === 'lunge') {
    const t = e.tell, u = Math.min(1, e.t / e.dur), l = t.len * u;
    e.x = t.x + Math.cos(t.aim) * l; e.y = t.y + Math.sin(t.aim) * l;
    if (inkDanger({ ...t, len: l }, p.x, p.y, p.r)) bite(e, env, ev, 'lunge');
    if (u >= 1) { e.x = t.x; e.y = t.y; e.tell = null; e.base = null; enter(e, 'up', ev, INKMAW.rest[level]); }
  } else if (s === 'sweep') {
    const t = e.tell, u = Math.min(1, e.t / e.dur), now = -INKMAW.sweep.arc + 2 * INKMAW.sweep.arc * u * u * (3 - 2 * u);
    const at = angleDiff(t.aim, Math.atan2(p.y - t.y, p.x - t.x));
    if (inkDanger(t, p.x, p.y, p.r) && (at <= now || u >= 1)) bite(e, env, ev, 'sweep');
    if (u >= 1) { e.tell = null; e.tail = null; enter(e, 'up', ev, INKMAW.rest[level]); }
  } else if (s === 'spit') {
    if (e.t >= e.dur) {
      if (inkDanger(e.tell, p.x, p.y, p.r)) bite(e, env, ev, 'spit');
      for (const q of e.targets) { e.pools.push({ x: q.x, y: q.y, r: q.r, t: 0, k: 0 }); ev.push({ type: 'pool', x: q.x, y: q.y, r: q.r }); }
      e.tell = null; e.targets = [];
      enter(e, 'up', ev, INKMAW.rest[level]);
    }
  } else if (s === 'stuck') {
    if (e.t >= e.dur) enter(e, 'dive', ev, INKMAW.dive);
  } else if (s === 'dive') {
    if (e.t >= e.dur) enter(e, 'under', ev, INKMAW.under[level]);
  } else if (s === 'defeated') {
    if (e.t >= e.dur) { e.dead = true; ev.push({ type: 'dead' }); }
  }
  e.k = e.dur ? clamp(e.t / e.dur, 0, 1) : 0;
  return ev;
}
