// The Horror's three small monsters (book 3): Squeaker, Long Arm and Whisperer. Their noise is what calls The Quiet One.
// Pure rules (no DOM), unit-tested in test/horror-enemies.test.js. The game owns HP, drawing and damage.
// Each step returns events: {type:'state', to} · {type:'sound', x, y, loud, kind} (feed into The Quiet One's env.sounds)
// · {type:'hit', target:'player', damage} · {type:'fill', step}.
import { Rng, clamp } from './util.js';
import { SOUND } from './quiet-one.js';

export const SQUEAKER = { r: 9, warnR: 55, warn: 0.3, squeal: 1.2, every: 0.5, rundown: 1.5 };
export const LONG_ARM = { r: 12, length: 110, width: 16, sense: 30, fingers: 0.5, warn: 0.6, grab: 0.25, rest: 2.5, damage: 1 };
export const WHISPERER = { r: 13, speed: 28, fill: 1.4, steps: 3, warn: 0.6, rest: 3 };

const to = (e, state, ev) => { e.state = state; e.t = 0; ev.push({ type: 'state', to: state }); };

// ---- Squeaker: lies still; twitches when you come close; squeals when stepped on or hit; then runs down. ----
export const newSqueaker = (x, y) => ({ type: 'squeaker', x, y, r: SQUEAKER.r, state: 'still', t: 0, armed: false, squealT: 0 });

/** env = { player: {x, y, r}, hit (a book or blast touched it this step) }. 'spent' is final: remove it. */
export function squeakerStep(e, dt, env) {
  const ev = [], p = env.player, d = Math.hypot(p.x - e.x, p.y - e.y);
  e.t += dt;
  if (e.state === 'still' || e.state === 'warn') {
    if (env.hit || d <= e.r + p.r) e.armed = true;
    if (e.state === 'still') { if (e.armed || d <= SQUEAKER.warnR) to(e, 'warn', ev); }
    else if (e.armed && e.t >= SQUEAKER.warn) { to(e, 'squeal', ev); e.squealT = 0; }
    else if (!e.armed && d > SQUEAKER.warnR) to(e, 'still', ev);
  }
  if (e.state === 'squeal') {
    if (e.squealT <= 0) { e.squealT += SQUEAKER.every; ev.push({ type: 'sound', x: e.x, y: e.y, loud: SOUND.squeak, kind: 'squeak' }); }
    e.squealT -= dt;
    if (e.t >= SQUEAKER.squeal) to(e, 'rundown', ev);
  } else if (e.state === 'rundown' && e.t >= SQUEAKER.rundown) to(e, 'spent', ev);
  return ev;
}

// ---- Long Arm: hides in a shelf gap; fingers show, it warns, then grabs along a short straight line out of the gap. ----
export const newLongArm = (x, y, dx, dy) => ({ type: 'longarm', x, y, dx, dy, r: LONG_ARM.r, state: 'hidden', t: 0, grabbed: false });

export const longArmHittable = (e) => e.state === 'fingers' || e.state === 'warn' || e.state === 'grab';

/** Distance from point p to the arm's grab line. */
export function reachDistance(e, p) {
  const k = clamp((p.x - e.x) * e.dx + (p.y - e.y) * e.dy, 0, LONG_ARM.length);
  return Math.hypot(p.x - e.x - e.dx * k, p.y - e.y - e.dy * k);
}

/** env = { player: {x, y, r}, hit (beats the grab back into the gap) }. */
export function longArmStep(e, dt, env) {
  const ev = [], p = env.player, d = reachDistance(e, p);
  e.t += dt;
  if (env.hit && longArmHittable(e)) { to(e, 'rest', ev); return ev; }
  if (e.state === 'hidden' && d <= p.r + LONG_ARM.width / 2 + LONG_ARM.sense) to(e, 'fingers', ev);
  else if (e.state === 'fingers' && e.t >= LONG_ARM.fingers) to(e, 'warn', ev);
  else if (e.state === 'warn' && e.t >= LONG_ARM.warn) { to(e, 'grab', ev); e.grabbed = false; }
  else if (e.state === 'rest' && e.t >= LONG_ARM.rest) to(e, 'hidden', ev);
  if (e.state === 'grab') {
    if (!e.grabbed && d <= p.r + LONG_ARM.width / 2) { e.grabbed = true; ev.push({ type: 'hit', target: 'player', damage: LONG_ARM.damage }); }
    if (e.t >= LONG_ARM.grab) to(e, 'rest', ev);
  }
  return ev;
}

/** Gaps for Long Arms: shelf faces with a clear straight line in front. Returns [{x, y, dx, dy}] in px. */
export function longArmSpots(solid, cols, rows, cell) {
  const out = [], need = Math.ceil(LONG_ARM.length / cell);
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

// ---- Whisperer: floats over shelves, fills in 3 steps, then shouts. Beat it first (the game removes it) and there is no shout. ----
export function newWhisperer(x, y, seed) {
  return { type: 'whisperer', x, y, r: WHISPERER.r, state: 'filling', t: 0, fill: 0, goal: null, rng: new Rng(seed) };
}

/** env = { W, H }. */
export function whispererStep(e, dt, env) {
  const ev = [];
  e.t += dt;
  if (!e.goal || Math.hypot(e.goal.x - e.x, e.goal.y - e.y) < 8) e.goal = { x: e.rng.float(40, env.W - 40), y: e.rng.float(40, env.H - 40) };
  if (e.state !== 'warn') {
    const d = Math.hypot(e.goal.x - e.x, e.goal.y - e.y) || 1;
    e.x += ((e.goal.x - e.x) / d) * WHISPERER.speed * dt; e.y += ((e.goal.y - e.y) / d) * WHISPERER.speed * dt;
  }
  if (e.state === 'filling' && e.t >= WHISPERER.fill) {
    e.t = 0; e.fill++; ev.push({ type: 'fill', step: e.fill });
    if (e.fill >= WHISPERER.steps) to(e, 'warn', ev);
  } else if (e.state === 'warn' && e.t >= WHISPERER.warn) {
    ev.push({ type: 'sound', x: e.x, y: e.y, loud: SOUND.shout, kind: 'shout' });
    e.fill = 0; to(e, 'rest', ev);
  } else if (e.state === 'rest' && e.t >= WHISPERER.rest) to(e, 'filling', ev);
  return ev;
}
