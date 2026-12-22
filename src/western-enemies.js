// The Western (book 4): four monsters and the boss's three attacks. Pure rules (no DOM), unit-tested in test/western-enemies.test.js.
// The game owns the world (walls, damage, hazards, pickups, drawing); these functions own timers, states and movement.
//
// STATES (e.ph), each with a progress e.k from 0 to 1:
//   Tumblepage    'roll' (k = growth toward the next size, 1 at full size) · 'grow' (puffing up to the next size). e.size = 1, 2, 3; e.spin = radians
//   Rattlespine   'creep' · 'rattle' (warning, the line is locked) · 'strike' · 'recover'. The line: e.lx, e.ly (start), e.dx, e.dy, STRIKE.len
//   Dust Jacket   'drift' · 'kick' (wind-up) · 'rest'
//   Dust cloud    'rise' · 'hang' · 'fade' (separate objects, c.ph / c.k / c.r)
//   Paper Vulture 'circle' · 'swoop' (going for a coin) · 'climb' (back up). e.purse = coins it holds
//   The Fastest Pen 'idle' · 'warn' · 'fire', e.attack = 'sixShot' | 'lasso' | 'ring'

export const WESTERN_TYPES = ['tumble', 'rattler', 'dust', 'vulture'];
/** Suggested numbers, same shape as main.js DEF plus `cost` (waves.js). */
export const WESTERN_DEF = {
  tumble: { r: 10, hp: 2, speed: 62, score: 80, cost: 2 },
  rattler: { r: 12, hp: 4, speed: 55, score: 140, cost: 3.5 },
  dust: { r: 14, hp: 5, speed: 48, score: 160, cost: 4 },
  vulture: { r: 13, hp: 4, speed: 90, score: 180, cost: 3 },
};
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
export const TUMBLE = { growEvery: 5, puff: 0.4, r: [10, 16, 24], hp: [1, 2, 3.5], speed: [1, 0.85, 0.7], ease: 1.5 };   // hp and speed: x the size-1 numbers
export function tumbleInit(e) { Object.assign(e, { ph: 'roll', k: 0, t: 0, size: 1, spin: 0, dx: 0, dy: 0, r: TUMBLE.r[0] }); }
/** Roll with the wind. Returns { mx, my, grew }: grew = the new size (scale e.hp by TUMBLE.hp[size-1] / TUMBLE.hp[size-2]), else 0. */
export function tumbleStep(e, dt, { wind, speed }) {
  if (!e.ph) tumbleInit(e);
  const a = Math.min(1, TUMBLE.ease * dt);
  e.dx += (wind.x - e.dx) * a; e.dy += (wind.y - e.dy) * a;
  const v = speed * TUMBLE.speed[e.size - 1], mx = e.dx * v * dt, my = e.dy * v * dt;
  e.spin += (mx >= 0 ? 1 : -1) * Math.hypot(mx, my) / e.r;
  let grew = 0;
  if (e.size < 3) {
    e.t += dt;
    if (e.ph === 'roll') { e.k = Math.min(1, e.t / TUMBLE.growEvery); if (e.k >= 1) { e.ph = 'grow'; e.t = 0; e.k = 0; } }
    else {
      e.k = Math.min(1, e.t / TUMBLE.puff);
      e.r = TUMBLE.r[e.size - 1] + (TUMBLE.r[e.size] - TUMBLE.r[e.size - 1]) * e.k;
      if (e.k >= 1) { e.size++; grew = e.size; e.ph = 'roll'; e.t = 0; e.k = e.size === 3 ? 1 : 0; }
    }
  }
  return { mx, my, grew };
}
/** It hit a wall with normal (nx, ny): bounce off (the wind takes over again after). */
export function tumbleBounce(e, nx, ny) { const dot = e.dx * nx + e.dy * ny; if (dot < 0) { e.dx -= 2 * dot * nx; e.dy -= 2 * dot * ny; } }

// ---- Rattlespine ----
export const STRIKE = { range: 210, len: 240, warn: 0.7, strike: 0.25, recover: 1.0, creep: [1.2, 2.2] };
export function rattlerInit(e, rng) { Object.assign(e, { ph: 'creep', k: 0, t: rng.float(STRIKE.creep[0], STRIKE.creep[1]), dur: 0, dx: 1, dy: 0, lx: e.x, ly: e.y }); e.dur = e.t; }
/** Returns { mx, my, warn, struck, done }. warn = { x, y, dx, dy, len, time } when the rattle starts; while 'strike' the move follows the locked line. */
export function rattlerStep(e, dt, { player, speed, rng }) {
  if (!e.ph) rattlerInit(e, rng);
  const out = { mx: 0, my: 0, warn: null, struck: false, done: false };
  e.t -= dt;
  const next = (ph, dur) => { e.ph = ph; e.dur = dur; e.t = dur; };
  if (e.ph === 'creep') {
    const to = unit(player.x - e.x, player.y - e.y), dist = Math.hypot(player.x - e.x, player.y - e.y);
    out.mx = to.x * speed * dt; out.my = to.y * speed * dt;
    if (e.t <= 0 && dist <= STRIKE.range) {
      Object.assign(e, { dx: to.x, dy: to.y, lx: e.x, ly: e.y }); next('rattle', STRIKE.warn);
      out.mx = out.my = 0; out.warn = { x: e.x, y: e.y, dx: to.x, dy: to.y, len: STRIKE.len, time: STRIKE.warn };
    }
  } else if (e.ph === 'rattle') { if (e.t <= 0) { next('strike', STRIKE.strike); out.struck = true; } }
  else if (e.ph === 'strike') {
    const v = (STRIKE.len / STRIKE.strike) * Math.min(dt, e.t + dt);
    out.mx = e.dx * v; out.my = e.dy * v;
    if (e.t <= 0) next('recover', STRIKE.recover);
  } else if (e.t <= 0) { next('creep', rng.float(STRIKE.creep[0], STRIKE.creep[1])); out.done = true; }
  e.k = Math.min(1, Math.max(0, 1 - e.t / e.dur));
  return out;
}

// ---- Dust Jacket ----
export const DUST = { kick: 0.6, rest: 1.2, every: [3.5, 5], rise: 0.5, hang: 3, fade: 0.8, r: 70, max: 3 };
export function dustInit(e, rng) { Object.assign(e, { ph: 'drift', k: 0, t: rng.float(1.5, 3), dur: 0 }); e.dur = e.t; }
/** Returns { mx, my, cloud } (cloud = { x, y } to add with newCloud). It keeps about 150 px from the player. */
export function dustStep(e, dt, { player, speed, rng }) {
  if (!e.ph) dustInit(e, rng);
  const out = { mx: 0, my: 0, cloud: null };
  e.t -= dt;
  if (e.ph === 'drift') {
    const to = unit(player.x - e.x, player.y - e.y), want = Math.hypot(player.x - e.x, player.y - e.y) > 150 ? 1 : -0.5;
    out.mx = to.x * want * speed * dt; out.my = to.y * want * speed * dt;
    if (e.t <= 0) { e.ph = 'kick'; e.t = e.dur = DUST.kick; }
  } else if (e.ph === 'kick') { if (e.t <= 0) { out.cloud = { x: e.x, y: e.y }; e.ph = 'rest'; e.t = e.dur = DUST.rest; } }
  else if (e.t <= 0) { e.ph = 'drift'; e.t = e.dur = rng.float(DUST.every[0], DUST.every[1]); }
  e.k = Math.min(1, Math.max(0, 1 - e.t / e.dur));
  return out;
}
/** Add a cloud to the room's list (the oldest goes when there are DUST.max). */
export function addCloud(clouds, x, y) { if (clouds.length >= DUST.max) clouds.shift(); clouds.push({ x, y, t: 0, ph: 'rise', k: 0, r: 0 }); }
/** Age the clouds; finished ones are removed. They outlive the Dust Jacket that made them. */
export function cloudsStep(clouds, dt) {
  for (let i = clouds.length - 1; i >= 0; i--) {
    const c = clouds[i]; c.t += dt;
    if (c.t < DUST.rise) { c.ph = 'rise'; c.k = c.t / DUST.rise; c.r = DUST.r * c.k; }
    else if (c.t < DUST.rise + DUST.hang) { c.ph = 'hang'; c.k = (c.t - DUST.rise) / DUST.hang; c.r = DUST.r; }
    else if (c.t < DUST.rise + DUST.hang + DUST.fade) { c.ph = 'fade'; c.k = (c.t - DUST.rise - DUST.hang) / DUST.fade; c.r = DUST.r; }
    else clouds.splice(i, 1);
  }
}
/** Is an ENEMY at (x, y) hidden by dust? Ask only for enemy bodies: shots, warnings, coins and the player are always drawn on top. */
export const hidesEnemy = (clouds, x, y) => clouds.some((c) => (x - c.x) ** 2 + (y - c.y) ** 2 < c.r * c.r);

// ---- Paper Vulture ----
export const VULTURE = { orbit: 90, turn: 1.1, every: [2.5, 4], swoop: 0.7, climb: 0.6, drift: 0.35 };   // always hittable, so it can never stall a room
export function vultureInit(e, rng) { Object.assign(e, { ph: 'circle', k: 0, t: rng.float(VULTURE.every[0], VULTURE.every[1]), dur: 0, a: rng.next() * Math.PI * 2, cx: e.x, cy: e.y, purse: 0, coin: null }); e.dur = e.t; }
/** env: { player, coins: [{id, x, y, value}] on the floor, rng }. Returns { x, y, take } : the new position and the coin id it grabbed (remove it), else null. */
export function vultureStep(e, dt, { player, coins = [], rng }) {
  if (!e.ph) vultureInit(e, rng);
  let { x, y } = e, take = null;
  e.t -= dt;
  const ring = () => ({ x: e.cx + Math.cos(e.a) * VULTURE.orbit, y: e.cy + Math.sin(e.a) * VULTURE.orbit });
  if (e.ph === 'circle') {
    e.a += VULTURE.turn * dt;
    e.cx += (player.x - e.cx) * VULTURE.drift * dt; e.cy += (player.y - e.cy) * VULTURE.drift * dt;
    const p = ring(), pull = Math.min(1, 4 * dt);
    x += (p.x - x) * pull; y += (p.y - y) * pull;
    if (e.t <= 0 && coins.length) {
      const near = coins.reduce((b, c) => (Math.hypot(c.x - x, c.y - y) < Math.hypot(b.x - x, b.y - y) ? c : b));
      Object.assign(e, { ph: 'swoop', coin: near.id, fx: x, fy: y, tx: near.x, ty: near.y }); e.t = e.dur = VULTURE.swoop;
    }
  } else {
    const k = Math.min(1, 1 - e.t / e.dur), to = e.ph === 'swoop' ? { x: e.tx, y: e.ty } : ring();
    x = e.fx + (to.x - e.fx) * k; y = e.fy + (to.y - e.fy) * k;
    if (e.t <= 0 && e.ph === 'swoop') {
      const c = coins.find((q) => q.id === e.coin);   // gone if the player got there first
      if (c) { e.purse += c.value; take = c.id; }
      Object.assign(e, { ph: 'climb', coin: null, fx: x, fy: y }); e.t = e.dur = VULTURE.climb;
    } else if (e.t <= 0) { e.ph = 'circle'; e.t = e.dur = rng.float(VULTURE.every[0], VULTURE.every[1]); }
  }
  e.k = Math.min(1, Math.max(0, 1 - e.t / e.dur));
  e.x = x; e.y = y;
  return { x, y, take };
}
/** It was beaten: everything it took comes back. Returns the coin value to drop at its position (0 if none) and empties the purse. */
export function vultureDrop(e) { const n = e.purse || 0; e.purse = 0; return n; }

// ---- The Fastest Pen: the boss between his duels ----
export const PEN = {
  gap: 1.6,
  attacks: {
    sixShot: { warn: 0.7, shots: 6, spread: 0.18, speed: 230, gapShots: 0.09 },   // six aimed pages, one after another
    lasso: { warn: 0.8, len: 900, width: 28, live: 0.3 },                          // a straight line through the player
    ring: { warn: 0.9, pages: 20, speed: 170, gapPages: 3 },                       // a ring with a hole to slip through
  },
};
export const PEN_ORDER = ['sixShot', 'lasso', 'ring'];
export function newPen() { return { ph: 'idle', k: 0, t: PEN.gap, dur: PEN.gap, i: 0, attack: null, aim: 0, shot: 0, hole: 0 }; }
/**
 * env: { x, y, player, hold (a duel is running or owed: start nothing), rng }. Returns events:
 *   {type:'warn', attack, time, x, y, aim, hole}   draw the warning (lasso: a line along `aim`; ring: `hole` = angle of the gap)
 *   {type:'shot', angle, speed}                    one page (sixShot and ring)
 *   {type:'lasso', x, y, aim, len, width, live}    the line is live for `live` s
 */
export function penStep(s, dt, { x, y, player, hold, rng }) {
  const ev = [];
  if (hold) { s.ph = 'idle'; s.t = s.dur = PEN.gap; s.k = 0; s.attack = null; return ev; }
  s.t -= dt;
  if (s.ph === 'idle' && s.t <= 0) {
    s.attack = PEN_ORDER[s.i++ % PEN_ORDER.length];
    const a = PEN.attacks[s.attack];
    s.aim = Math.atan2(player.y - y, player.x - x);
    s.hole = s.aim + (rng.chance(0.5) ? 0.7 : -0.7);
    s.ph = 'warn'; s.t = s.dur = a.warn;
    ev.push({ type: 'warn', attack: s.attack, time: a.warn, x, y, aim: s.aim, hole: s.hole });
  } else if (s.ph === 'warn' && s.t <= 0) {
    const a = PEN.attacks[s.attack];
    s.ph = 'fire'; s.shot = 0;
    if (s.attack === 'lasso') { s.t = s.dur = a.live; ev.push({ type: 'lasso', x, y, aim: s.aim, len: a.len, width: a.width, live: a.live }); }
    else if (s.attack === 'ring') {
      s.t = s.dur = 0.2;
      const each = (Math.PI * 2) / a.pages;
      for (let i = 0; i < a.pages; i++) {
        const angle = s.hole + i * each;
        if (Math.min(i, a.pages - i) > a.gapPages / 2) ev.push({ type: 'shot', angle, speed: a.speed });
      }
    } else s.t = s.dur = a.shots * a.gapShots;
  } else if (s.ph === 'fire') {
    if (s.attack === 'sixShot') {
      const a = PEN.attacks.sixShot;
      while (s.shot < a.shots && s.dur - s.t >= s.shot * a.gapShots) { ev.push({ type: 'shot', angle: s.aim + (s.shot % 2 ? 1 : -1) * Math.ceil(s.shot / 2) * a.spread, speed: a.speed }); s.shot++; }
    }
    if (s.t <= 0) { s.ph = 'idle'; s.t = s.dur = PEN.gap; s.attack = null; }
  }
  s.k = Math.min(1, Math.max(0, 1 - s.t / s.dur));
  return ev;
}
