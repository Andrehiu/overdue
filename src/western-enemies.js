// The Western (book 4): four monsters and the boss's three attacks. Pure rules (no DOM), unit-tested in test/western-enemies.test.js.
// The game owns the world (walls, damage, hazards, pickups, drawing); these functions own timers, states and movement.
//
// STATES: e.state uses the names of src/art/western.js; e.k = 0..1 progress, e.since = seconds in the state (the art's `t`; main.js's e.t is
// its own animation clock and is not touched), e.prev = the last state, e.facing = radians.
//   Tumblepage    'roll' (k = growth toward the next size, 1 at full size) · 'grow'. e.size = 1, 2, 3; e.spin = radians
//   Rattlespine   'slither' · 'warn' (the rattle; the line is locked) · 'strike' · 'idle'. The line: from e.lx, e.ly along e.facing, e.reach long
//   Dust Jacket   'walk' · 'warn' (wind-up) · 'kick' (the cloud appears) · 'idle'
//   Dust cloud    separate objects: c.x, c.y, c.R, c.k = age 0..1 (the art's drawDustCloud), c.ph = 'rise' | 'hang' | 'fade'
//   Paper Vulture 'circle' · 'warn' · 'dive' (k 0 up, 0.5 at the coin, 1 up again) · 'flee' (carrying). e.purse = coins it holds
//   The Fastest Pen (the object from newPen) 'idle' · 'warnFan' 'fan' · 'warnBlot' 'blot' · 'warnLasso' 'lasso'
//     with s.facing, s.tx, s.ty, s.blot (ink radius) and s.range (reach, px) for drawFastestPen

export const WESTERN_TYPES = ['tumble', 'rattler', 'dust', 'vulture'];
/** Suggested numbers, same shape as main.js DEF plus `cost` (waves.js). */
export const WESTERN_DEF = {
  tumble: { r: 10, hp: 2, speed: 70, score: 80, cost: 2 },
  rattler: { r: 12, hp: 4, speed: 60, score: 140, cost: 3.5 },
  dust: { r: 14, hp: 5, speed: 48, score: 160, cost: 4 },
  vulture: { r: 13, hp: 4, speed: 90, score: 180, cost: 3 },
};
/** Enter a state. */
function set(e, state, dur = 0) { e.prev = e.state; e.state = state; e.left = e.dur = dur; e.since = 0; e.k = 0; }
/** Count the current state down and set its progress. */
function tick(e, dt) { e.left -= dt; e.since += dt; }
const progress = (e) => { e.k = e.dur > 0 ? Math.min(1, Math.max(0, 1 - e.left / e.dur)) : 0; };
const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; };

// ---- wind: one direction for the whole room, turning every few seconds ----
export const WIND = { every: 6, turn: 1.2 };
/** Unit wind direction at room time t. `rng` draws are made once, in newWind. */
export function newWind(rng) { return { a0: rng.next() * Math.PI * 2, step: (rng.chance(0.5) ? 1 : -1) * (1.2 + rng.next()) }; }
export function windAt(w, t) {
  const n = Math.floor(t / WIND.every), k = Math.min(1, (t - n * WIND.every) / WIND.turn);
  const a = w.a0 + w.step * (n - 1 + (n ? k : 1));
  return { x: Math.cos(a), y: Math.sin(a) };
}

// ---- Tumblepage ----
export const TUMBLE = { growEvery: 4, puff: 0.4, r: [10, 16, 24], hp: [1, 2, 3.5], speed: [1, 0.85, 0.7], ease: 1.5 };   // hp and speed: x the size-1 numbers
export function tumbleInit(e) { set(e, 'roll', TUMBLE.growEvery); Object.assign(e, { size: 1, spin: 0, dx: 0, dy: 0, facing: 0, r: TUMBLE.r[0] }); }
/** Roll with the wind. Returns { mx, my, grew }: grew = the new size (scale e.hp by TUMBLE.hp[size-1] / TUMBLE.hp[size-2]), else 0. */
export function tumbleStep(e, dt, { wind, speed }) {
  if (!e.state) tumbleInit(e);
  const a = Math.min(1, TUMBLE.ease * dt);
  e.dx += (wind.x - e.dx) * a; e.dy += (wind.y - e.dy) * a;
  e.facing = Math.atan2(e.dy, e.dx);
  const v = speed * TUMBLE.speed[e.size - 1], mx = e.dx * v * dt, my = e.dy * v * dt;
  e.spin += (mx >= 0 ? 1 : -1) * Math.hypot(mx, my) / e.r;
  let grew = 0;
  if (e.size === 3) { e.since += dt; e.k = 1; return { mx, my, grew }; }
  tick(e, dt); progress(e);
  if (e.state === 'roll') { if (e.left <= 0) set(e, 'grow', TUMBLE.puff); }
  else {
    e.r = TUMBLE.r[e.size - 1] + (TUMBLE.r[e.size] - TUMBLE.r[e.size - 1]) * e.k;
    if (e.left <= 0) { e.size++; grew = e.size; set(e, 'roll', TUMBLE.growEvery); if (e.size === 3) e.k = 1; }
  }
  return { mx, my, grew };
}
/** It hit a wall with normal (nx, ny): bounce off (the wind takes over again after). */
export function tumbleBounce(e, nx, ny) { const dot = e.dx * nx + e.dy * ny; if (dot < 0) { e.dx -= 2 * dot * nx; e.dy -= 2 * dot * ny; } }

// ---- Rattlespine ----
export const STRIKE = { range: 110, len: 130, warn: 0.7, strike: 0.2, recover: 0.7, creep: [0.85, 1.55] };   // len = the art's default reach
export function rattlerInit(e, rng) { set(e, 'slither', rng.float(STRIKE.creep[0], STRIKE.creep[1])); Object.assign(e, { facing: 0, lx: e.x, ly: e.y, reach: STRIKE.len }); }
/** Returns { mx, my, warn, struck, done }. warn = { x, y, dx, dy, len, time } when the rattle starts; while 'strike' the move follows the locked line. */
export function rattlerStep(e, dt, { player, speed, rng }) {
  if (!e.state) rattlerInit(e, rng);
  const out = { mx: 0, my: 0, warn: null, struck: false, done: false };
  tick(e, dt); progress(e);
  if (e.state === 'slither') {
    const to = unit(player.x - e.x, player.y - e.y), dist = Math.hypot(player.x - e.x, player.y - e.y);
    out.mx = to.x * speed * dt; out.my = to.y * speed * dt;
    e.facing = Math.atan2(to.y, to.x);
    if (e.left <= 0 && dist <= STRIKE.range) {
      Object.assign(e, { lx: e.x, ly: e.y }); set(e, 'warn', STRIKE.warn);
      out.mx = out.my = 0; out.warn = { x: e.x, y: e.y, dx: to.x, dy: to.y, len: STRIKE.len, time: STRIKE.warn };
    }
  } else if (e.state === 'warn') { if (e.left <= 0) { set(e, 'strike', STRIKE.strike); out.struck = true; } }
  else if (e.state === 'strike') {
    const v = (STRIKE.len / STRIKE.strike) * Math.max(0, Math.min(dt, e.left + dt));
    out.mx = Math.cos(e.facing) * v; out.my = Math.sin(e.facing) * v;
    if (e.left <= 0) set(e, 'idle', STRIKE.recover);
  } else if (e.left <= 0) { set(e, 'slither', rng.float(STRIKE.creep[0], STRIKE.creep[1])); out.done = true; }
  return out;
}

// ---- Dust Jacket ----
export const DUST = { warn: 0.6, kick: 0.3, rest: 0.65, every: [2.5, 3.5], rise: 0.5, hang: 3, fade: 0.8, r: 70, max: 3, aimNear: 90 };
export function dustInit(e, rng) { set(e, 'walk', rng.float(1.5, 3)); e.facing = 0; }
/** Returns { mx, my, cloud } (cloud = { x, y } to add with addCloud). It keeps about 150 px from the player. */
export function dustStep(e, dt, { player, speed, rng }) {
  if (!e.state) dustInit(e, rng);
  const out = { mx: 0, my: 0, cloud: null };
  tick(e, dt); progress(e);
  e.facing = Math.atan2(player.y - e.y, player.x - e.x);
  if (e.state === 'walk') {
    const to = unit(player.x - e.x, player.y - e.y), want = Math.hypot(player.x - e.x, player.y - e.y) > 150 ? 1 : -0.5;
    out.mx = to.x * want * speed * dt; out.my = to.y * want * speed * dt;
    if (e.left <= 0) set(e, 'warn', DUST.warn);
  } else if (e.left > 0) return out;
  else if (e.state === 'warn') { out.cloud = { x: e.x, y: e.y }; set(e, 'kick', DUST.kick); }
  else if (e.state === 'kick') set(e, 'idle', DUST.rest);
  else set(e, 'walk', rng.float(DUST.every[0], DUST.every[1]));
  return out;
}
const CLOUD_LIFE = DUST.rise + DUST.hang + DUST.fade;
/** Add a cloud to the room's list (the oldest goes when there are DUST.max). */
export function addCloud(clouds, x, y) { if (clouds.length >= DUST.max) clouds.shift(); clouds.push({ x, y, t: 0, ph: 'rise', k: 0, R: 0 }); }
/** Age the clouds; finished ones are removed. They outlive the Dust Jacket that made them. */
export function cloudsStep(clouds, dt) {
  for (let i = clouds.length - 1; i >= 0; i--) {
    const c = clouds[i]; c.t += dt;
    if (c.t >= CLOUD_LIFE) { clouds.splice(i, 1); continue; }
    c.k = c.t / CLOUD_LIFE;
    c.ph = c.t < DUST.rise ? 'rise' : c.t < DUST.rise + DUST.hang ? 'hang' : 'fade';
    c.R = DUST.r * Math.min(1, c.t / DUST.rise);
  }
}
/** Is an ENEMY at (x, y) hidden by dust? Ask only for enemy bodies: shots, warnings, coins and the player are always drawn on top. */
export const hidesEnemy = (clouds, x, y) => clouds.some((c) => (x - c.x) ** 2 + (y - c.y) ** 2 < c.R * c.R);

/** May auto-aim take the enemy at e? Not when dust hides it, unless it is within DUST.aimNear px of the player. */
export const aimable = (clouds, e, player) => !hidesEnemy(clouds, e.x, e.y) || Math.hypot(e.x - player.x, e.y - player.y) <= DUST.aimNear;

// ---- Paper Vulture ----
export const VULTURE = { orbit: 90, turn: 1.1, every: [1.8, 2.9], warn: 0.5, dive: 1.0, flee: 0.8, drift: 0.35 };   // always hittable, so it can never stall a room
export function vultureInit(e, rng) { set(e, 'circle', rng.float(VULTURE.every[0], VULTURE.every[1])); Object.assign(e, { a: rng.next() * Math.PI * 2, cx: e.x, cy: e.y, purse: 0, coin: null, grabbed: false, facing: 0 }); }
/** env: { player, coins: [{id, x, y, value}] on the floor, rng }. Returns { x, y, take } : the new position and the coin id it grabbed (remove it), else null. */
export function vultureStep(e, dt, { player, coins = [], rng }) {
  if (!e.state) vultureInit(e, rng);
  let { x, y } = e, take = null;
  tick(e, dt); progress(e);
  const ring = () => ({ x: e.cx + Math.cos(e.a) * VULTURE.orbit, y: e.cy + Math.sin(e.a) * VULTURE.orbit });
  const wait = () => rng.float(VULTURE.every[0], VULTURE.every[1]);
  if (e.state === 'circle' || e.state === 'flee') {
    e.a += VULTURE.turn * dt;
    e.cx += (player.x - e.cx) * VULTURE.drift * dt; e.cy += (player.y - e.cy) * VULTURE.drift * dt;
    const p = ring(), pull = Math.min(1, 4 * dt);
    x += (p.x - x) * pull; y += (p.y - y) * pull;
    if (e.left <= 0 && e.state === 'flee') set(e, 'circle', wait());
    else if (e.left <= 0 && coins.length) {
      const near = coins.reduce((b, c) => (Math.hypot(c.x - x, c.y - y) < Math.hypot(b.x - x, b.y - y) ? c : b));
      Object.assign(e, { coin: near.id, tx: near.x, ty: near.y }); set(e, 'warn', VULTURE.warn);
    }
  } else if (e.state === 'warn') {
    if (e.left <= 0) { Object.assign(e, { fx: x, fy: y, grabbed: false }); set(e, 'dive', VULTURE.dive); }
  } else {
    const k = e.k, back = ring();
    if (k < 0.5) { x = e.fx + (e.tx - e.fx) * k * 2; y = e.fy + (e.ty - e.fy) * k * 2; }
    else {
      if (!e.grabbed) {
        e.grabbed = true;
        const c = coins.find((q) => q.id === e.coin);   // gone if the player got there first
        if (c) { e.purse += c.value; take = c.id; }
      }
      x = e.tx + (back.x - e.tx) * (k - 0.5) * 2; y = e.ty + (back.y - e.ty) * (k - 0.5) * 2;
    }
    if (e.left <= 0) { e.coin = null; if (e.purse) set(e, 'flee', VULTURE.flee); else set(e, 'circle', wait()); }
  }
  if (Math.hypot(x - e.x, y - e.y) > 0.01) e.facing = Math.atan2(y - e.y, x - e.x);
  e.x = x; e.y = y;
  return { x, y, take };
}
/** It was beaten: everything it took comes back. Returns the coin value to drop at its position (0 if none) and empties the purse. */
export function vultureDrop(e) { const n = e.purse || 0; e.purse = 0; return n; }

// ---- The Fastest Pen: the boss between his duels ----
export const PEN = {
  gap: 1.6,
  attacks: {
    fan: { warn: 0.7, shots: 6, spread: 0.18, speed: 230, gapShots: 0.09 },   // six aimed pages, one after another
    lasso: { warn: 0.8, len: 260, width: 28, live: 0.3 },                      // a straight line at the player
    blot: { warn: 0.9, r: 46, live: 0.3 },                                     // ink lands where the player stood
  },
};
export const PEN_ORDER = ['fan', 'lasso', 'blot'];
const WARN = { fan: 'warnFan', lasso: 'warnLasso', blot: 'warnBlot' };
export function newPen() { const s = { i: 0, attack: null, shot: 0, facing: 0, tx: 0, ty: 0, blot: PEN.attacks.blot.r, range: 170 }; set(s, 'idle', PEN.gap); return s; }
/**
 * env: { x, y, player, hold (a duel is running or owed: start nothing) }. Returns events:
 *   {type:'warn', attack, time, x, y, aim, tx, ty, range}   draw the warning (s.state, s.k, s.tx... are what drawFastestPen needs)
 *   {type:'shot', angle, speed}                    one page of the fan
 *   {type:'lasso', x, y, aim, len, width, live}    the line is live for `live` s
 *   {type:'blot', x, y, r, live}                   the ink lands
 */
export function penStep(s, dt, { x, y, player, hold }) {
  const ev = [];
  if (hold) { if (s.state !== 'idle' || s.since) set(s, 'idle', PEN.gap); s.attack = null; return ev; }
  tick(s, dt);
  if (s.state === 'idle') {
    if (s.left <= 0) {
      s.attack = PEN_ORDER[s.i++ % PEN_ORDER.length];
      const a = PEN.attacks[s.attack];
      s.facing = Math.atan2(player.y - y, player.x - x);
      Object.assign(s, { tx: player.x, ty: player.y, range: a.len || 170 });
      set(s, WARN[s.attack], a.warn);
      ev.push({ type: 'warn', attack: s.attack, time: a.warn, x, y, aim: s.facing, tx: s.tx, ty: s.ty, range: s.range });
    }
  } else if (s.state === WARN[s.attack]) {
    if (s.left <= 0) {
      const a = PEN.attacks[s.attack];
      set(s, s.attack, s.attack === 'fan' ? a.shots * a.gapShots : a.live);
      s.shot = 0;
      if (s.attack === 'lasso') ev.push({ type: 'lasso', x, y, aim: s.facing, len: a.len, width: a.width, live: a.live });
      else if (s.attack === 'blot') ev.push({ type: 'blot', x: s.tx, y: s.ty, r: a.r, live: a.live });
    }
  } else {
    if (s.state === 'fan') {
      const a = PEN.attacks.fan;
      while (s.shot < a.shots && s.since >= s.shot * a.gapShots) { ev.push({ type: 'shot', angle: s.facing + (s.shot % 2 ? 1 : -1) * Math.ceil(s.shot / 2) * a.spread, speed: a.speed }); s.shot++; }
    }
    if (s.left <= 0) { set(s, 'idle', PEN.gap); s.attack = null; }
  }
  progress(s);
  return ev;
}
