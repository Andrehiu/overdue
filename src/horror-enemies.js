// The Horror's three small monsters (book 3): Squeaker, Long Arm and Whisperer. Their noise is what calls The Quiet One.
// Pure rules (no DOM), unit-tested in test/horror-enemies.test.js. The game owns HP, drawing and damage.
// State names, radii and hit areas match src/art/horror.js; each monster carries { state, prev, t, k, facing } for its draw call.
// Each step returns events: {type:'state', to} · {type:'sound', x, y, loud, kind} (feed into The Quiet One's env.sounds)
// · {type:'hit', target:'player', damage} · {type:'fill', step}.
import { Rng, clamp } from './util.js';
import { SOUND } from './quiet-one.js';

export const SQUEAKER = { r: 10, warnR: 55, warn: 0.3, squeal: 1.2, every: 0.5, wound: 1.5 };
export const LONG_ARM = { r: 11, reach: 90, from: 4, past: 18, half: 15, sense: 30, warn: 0.9, grab: 0.25, hit: 0.4, rest: 1.7, damage: 1, share: 0.8 };
export const WHISPERER = { r: 14, speed: 28, step: 1.4, shout: 0.5, idle: 2, first: 1, hit: 0.3 };

/** Change state. `dur` = length of a timed state (drives k). */
function to(e, state, ev, dur = 0) {
  e.prev = e.state; e.state = state; e.t = 0; e.k = 0; e.dur = dur;
  ev.push({ type: 'state', to: state });
}
const progress = (e) => { e.k = e.dur ? Math.min(1, e.t / e.dur) : 0; };
const base = (type, x, y, r, state) => ({ type, x, y, r, state, prev: state, t: 0, k: 0, dur: 0, facing: 0 });

// ---- Squeaker: lies still; rattles when you come close; squeals when stepped on or hit; runs down and breaks. ----
export const newSqueaker = (x, y) => ({ ...base('squeaker', x, y, SQUEAKER.r, 'idle'), armed: false, squealT: 0 });

/** env = { player: {x, y, r}, hit (a book or blast touched it this step) }. 'broken' is final. */
export function squeakerStep(e, dt, env) {
  const ev = [], p = env.player, d = Math.hypot(p.x - e.x, p.y - e.y);
  e.t += dt;
  if (e.state === 'idle' || e.state === 'warn') {
    if (env.hit || d <= e.r + p.r) e.armed = true;
    if (e.state === 'idle') { if (e.armed || d <= SQUEAKER.warnR) to(e, 'warn', ev, SQUEAKER.warn); }
    else if (e.armed && e.t >= SQUEAKER.warn) { to(e, 'squeal', ev, SQUEAKER.squeal); e.squealT = 0; }
    else if (!e.armed && d > SQUEAKER.warnR) to(e, 'idle', ev);
  }
  if (e.state === 'squeal' && env.hit && e.t > dt) to(e, 'broken', ev);   // a book shuts it up early
  if (e.state === 'squeal') {
    if (e.squealT <= 0) { e.squealT += SQUEAKER.every; ev.push({ type: 'sound', x: e.x, y: e.y, loud: SOUND.squeak, kind: 'squeak' }); }
    e.squealT -= dt;
    if (e.t >= SQUEAKER.squeal) to(e, 'wound', ev, SQUEAKER.wound);
  } else if (e.state === 'wound' && e.t >= SQUEAKER.wound) to(e, 'broken', ev);
  progress(e);
  return ev;
}

// ---- Long Arm: hides in a shelf gap with its fingers showing; warns; grabs along a short straight line out of the gap. ----
export const newLongArm = (x, y, dx, dy, reach = LONG_ARM.reach) => ({ ...base('longarm', x, y, LONG_ARM.r, 'hidden'), dx, dy, facing: Math.atan2(dy, dx), reach, cd: 0, grabbed: false });

export const longArmHittable = (e) => e.state === 'hidden' || e.state === 'warn' || e.state === 'grab';

/** Is the disc p (scaled by `share`) inside the drawn warning strip: from 4 px to reach + 18 px out of the gap, 15 px each side? */
export function inGrab(e, p, share = 1) {
  const along = (p.x - e.x) * e.dx + (p.y - e.y) * e.dy, side = (p.x - e.x) * -e.dy + (p.y - e.y) * e.dx;
  const k = e.r / LONG_ARM.r;
  return Math.hypot(along - clamp(along, LONG_ARM.from, e.reach + LONG_ARM.past), side - clamp(side, -LONG_ARM.half * k, LONG_ARM.half * k)) <= p.r * share;
}

/** env = { player: {x, y, r}, hit (beats the grab back into the gap), defeated (the game took its last HP) }. */
export function longArmStep(e, dt, env) {
  const ev = [], p = env.player;
  e.t += dt; e.cd = Math.max(0, e.cd - dt);
  if (e.state === 'defeated') return ev;
  if (env.defeated) to(e, 'defeated', ev);
  else if (env.hit && longArmHittable(e)) to(e, 'hit', ev, LONG_ARM.hit);
  else if (e.state === 'hit' && e.t >= LONG_ARM.hit) { to(e, 'hidden', ev); e.cd = LONG_ARM.rest; }
  else if (e.state === 'hidden' && e.cd <= 0 && inGrab(e, { x: p.x, y: p.y, r: p.r + LONG_ARM.sense })) to(e, 'warn', ev, LONG_ARM.warn);
  else if (e.state === 'warn' && e.t >= LONG_ARM.warn) { to(e, 'grab', ev, LONG_ARM.grab); e.grabbed = false; }
  if (e.state === 'grab') {
    if (!e.grabbed && inGrab(e, p, LONG_ARM.share)) { e.grabbed = true; ev.push({ type: 'hit', target: 'player', damage: LONG_ARM.damage }); }
    if (e.t >= LONG_ARM.grab) { to(e, 'hidden', ev); e.cd = LONG_ARM.rest; }
  }
  progress(e);
  return ev;
}

/** Gaps for Long Arms: shelf faces with a clear straight line in front. Returns [{x, y, dx, dy}] in px. */
export function longArmSpots(solid, cols, rows, cell) {
  const out = [], need = Math.ceil(LONG_ARM.reach / cell);
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? 1 : solid[y * cols + x]);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (!solid[y * cols + x]) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let k = 1;
      while (k <= need && !at(x + dx * k, y + dy * k)) k++;
      if (k > need) out.push({ x: (x + 0.5 + dx * 0.5) * cell, y: (y + 0.5 + dy * 0.5) * cell, dx, dy });
    }
  }
  return out;
}

// ---- Whisperer: floats over shelves, fills in 3 steps, then shouts. Beat it first and there is no shout. ----
export function newWhisperer(x, y, seed) {
  return { ...base('whisperer', x, y, WHISPERER.r, 'idle'), dur: WHISPERER.first, fill: 0, goal: null, back: null, rng: new Rng(seed) };
}

/** env = { W, H, hit, defeated }. The third step (fill3) is the warning. */
export function whispererStep(e, dt, env) {
  const ev = [];
  e.t += dt;
  if (e.state === 'defeated') return ev;
  if (env.defeated) { to(e, 'defeated', ev); return ev; }
  if (env.hit && e.state !== 'hit') {   // a flinch: it carries on filling afterwards
    e.back = { state: e.state, t: e.t, dur: e.dur };
    to(e, 'hit', ev, WHISPERER.hit);
  }
  if (!e.goal || Math.hypot(e.goal.x - e.x, e.goal.y - e.y) < 8) e.goal = { x: e.rng.float(40, env.W - 40), y: e.rng.float(40, env.H - 40) };
  if (e.state !== 'fill3' && e.state !== 'shout') {
    const d = Math.hypot(e.goal.x - e.x, e.goal.y - e.y) || 1;
    e.facing = Math.atan2(e.goal.y - e.y, e.goal.x - e.x);
    e.x += ((e.goal.x - e.x) / d) * WHISPERER.speed * dt; e.y += ((e.goal.y - e.y) / d) * WHISPERER.speed * dt;
  }
  if (e.t >= e.dur) {
    if (e.state === 'hit') { const b = e.back; to(e, b.state, ev, b.dur); e.t = b.t; }
    else if (e.state === 'idle' || e.state === 'fill1' || e.state === 'fill2') {
      e.fill++; to(e, `fill${e.fill}`, ev, WHISPERER.step); ev.push({ type: 'fill', step: e.fill });
    } else if (e.state === 'fill3') {
      to(e, 'shout', ev, WHISPERER.shout);
      ev.push({ type: 'sound', x: e.x, y: e.y, loud: SOUND.shout, kind: 'shout' });
    } else { e.fill = 0; to(e, 'idle', ev, WHISPERER.idle); }
  }
  progress(e);
  return ev;
}
