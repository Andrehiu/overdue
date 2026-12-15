// Courier motion, "Punchy" preset (v1.31.0). Pure maths, no DOM, unit-tested (test/courier-motion.test.js): springs, pose timelines,
// squash and the courier's particles. The renderer (src/courier-art.js) only reads `poseOf()` and draws parts where it says.
//
// Drive it from the fixed sim step (so the 60 ms hurt freeze also freezes the courier): stepCourier(m, dt, input, motionOn), then
// courierEvent(m, 'throw' | 'dash' | 'hurt' | 'cheer', ...) at the moment the game does that thing.
// motionOn = false (Settings -> motion off): no squash, lean, sway, spin, ghosts or particles; only the white hurt flash stays (it carries information).

const TAU = Math.PI * 2;
const clamp = (v, m) => Math.max(-m, Math.min(m, v));
const REST = 9;   // a timer at REST seconds is "not running" (longer than every timeline below)

export const PUNCHY = {
  squash: 0.55,        // squash / stretch strength
  hop: 0.35,           // hop lift (x4 px = at most 1.4 px)
  satK: 84, satC: 7, satClamp: 7, satGain: 0.012, satTilt: 0.06,   // satchel spring (k 84 = 140 x 0.6)
  capK: 220, capC: 9, capGain: 0.006, capShare: 0.6,               // cap spring, applied at 0.6x
  lean: 0.025, leanMax: 3,
  feetReach: 5, armSwing: 3.5,
  breath: 0.035, idleAfter: 0.8, lookMax: 0.7,
  throwBack: 5, throwSnap: 8,
  dashStretch: 0.27, dashTime: 0.3,
  hurtRecoil: 6, hurtTime: 0.25, hurtFlash: 0.09, capBack: 1.05, starsTime: 0.75,
  cheerTime: 0.6,
  maxParts: 24, maxLoosePages: 4,
};
export const P = PUNCHY;

/** The courier's own cosmetic random numbers (a small LCG). It never touches Math.random: the balance bot seeds that, and a cosmetic roll must not shift the game's stream. */
const cosmeticRng = (seed = 12345) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

export function makeCourier(rnd = cosmeticRng()) {
  return {
    rnd, t: 0, step: 0, hop: 0, still: 0, mov: 0, vA: 0, ax: 0, ay: 0, pvx: 0, pvy: 0, havePrev: false,
    sat: { x: 0, y: 0, vx: 0, vy: 0 }, cap: { x: 0, y: 0, vx: 0, vy: 0 },
    throwT: REST, dashT: REST, hurtT: REST, cheerT: REST, capDir: 0,
    look: 0, lookS: 0, lookT: 0.8,
    parts: [],     // dust puffs and pages (world space); ONE cap of P.maxParts alive, oldest dropped first
    pose: { along: 1, vA: 0, hopLift: 0, leanX: 0, leanY: 0, recoilX: 0, recoilY: 0, shadowK: 1, feet: 0, feetOn: false, arm: 0, armX: 0,
      satX: 0, satY: 0, satTilt: 0, capX: 0, capY: 0, headTurn: 0, breath: 1, spin: 0, throwSX: 1, throwSY: 1, showBook: true, flash: false,
      capOn: true, capFly: false, capDX: 0, capDY: 0, capD: 0, capZ: 0, capRot: 0, stars: false, starPhase: 0, rot: 0 },
  };
}

/** Back to rest (new run, room start). Keeps the rng. */
export function resetCourier(m) { Object.assign(m, makeCourier(m.rnd), { pose: m.pose }); }

function spring(s, ax, ay, dt, k, c, lim) {
  s.vx += (-k * s.x - c * s.vx - ax) * dt; s.vy += (-k * s.y - c * s.vy - ay) * dt;
  s.x = clamp(s.x + s.vx * dt, lim); s.y = clamp(s.y + s.vy * dt, lim);
}
function addPart(m, p) { m.parts.push(p); while (m.parts.length > P.maxParts) m.parts.shift(); }
const loosePages = (m) => { let n = 0; for (const p of m.parts) if (p.loose) n++; return n; };

/** One sim step. `in` = { x, y, vx, vy, aim, moving }: the player's position, velocity (px/s), aim angle and whether the thumb is on the stick. */
export function stepCourier(m, dt, inp, motionOn) {
  m.t += dt; m.throwT += dt; m.dashT += dt; m.hurtT += dt; m.cheerT += dt;
  const sp = Math.hypot(inp.vx, inp.vy);
  if (!motionOn) {   // everything that moves stands still; timers above keep running so the hurt flash still ends
    m.sat.x = m.sat.y = m.sat.vx = m.sat.vy = m.cap.x = m.cap.y = m.cap.vx = m.cap.vy = 0; m.parts.length = 0; m.mov = 0; m.hop = 0; m.havePrev = false; return;
  }
  m.mov = Math.min(1, sp / 60);
  if (sp > 5) m.vA = Math.atan2(inp.vy, inp.vx);
  m.still = sp < 5 ? m.still + dt : 0;
  // spring input = the player's acceleration (clamped), so turning and stopping swing the satchel and cap
  if (m.havePrev) { m.ax = clamp((inp.vx - m.pvx) / dt, 900); m.ay = clamp((inp.vy - m.pvy) / dt, 900); } else { m.ax = m.ay = 0; }
  m.pvx = inp.vx; m.pvy = inp.vy; m.havePrev = true;
  spring(m.sat, m.ax * P.satGain, m.ay * P.satGain, dt, P.satK, P.satC, P.satClamp);
  spring(m.cap, m.ax * P.capGain, m.ay * P.capGain, dt, P.capK, P.capC, P.satClamp);
  // footsteps: the hop is |sin(step)|, step advances with distance
  m.step += dt * sp * 0.105; m.hop = Math.abs(Math.sin(m.step));
  // idle: the head alone looks around now and then
  m.lookT -= dt;
  if (m.lookT < 0) { m.lookT = 0.8 + m.rnd(); m.look = m.still > P.idleAfter ? (m.rnd() - 0.5) * 2 * P.lookMax : 0; }
  m.lookS += (m.look - m.lookS) * Math.min(1, dt * 10);
  if (m.still <= P.idleAfter) m.look = 0;
  // loose pages shake out of the satchel while you move (at most 4 alive)
  if (inp.moving && sp > 30 && m.rnd() < dt * 1.3 && loosePages(m) < P.maxLoosePages) {
    const b = inp.aim + Math.PI;
    addPart(m, { k: 'page', loose: true, x: inp.x + Math.cos(b) * 14, y: inp.y + Math.sin(b) * 14, vx: -inp.vx * 0.15 + (m.rnd() - 0.5) * 20, vy: -inp.vy * 0.15 + (m.rnd() - 0.5) * 20, r: m.rnd() * 6, life: 1.1, max: 1.1 });
  }
  const drag = Math.exp(-dt * 3.6);   // the 0.94-per-frame drag at 60 Hz
  for (let i = m.parts.length - 1; i >= 0; i--) {
    const p = m.parts[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= drag; p.vy *= drag; if (p.k === 'page') p.r += dt * 4; p.life -= dt;
    if (p.life <= 0) m.parts.splice(i, 1);
  }
}

/** The game did something: 'throw' | 'dash' (needs x, y) | 'hurt' (needs aim) | 'cheer' (needs x, y). */
export function courierEvent(m, kind, e = {}, motionOn = true) {
  if (kind === 'hurt') { m.hurtT = 0; if (motionOn) m.capDir = (e.aim || 0) + Math.PI + (m.rnd() - 0.5); return; }
  if (!motionOn) return;
  if (kind === 'throw') m.throwT = 0;
  else if (kind === 'dash') {
    m.dashT = 0;
    for (let i = 0; i < 6; i++) { const a = m.rnd() * TAU; addPart(m, { k: 'dust', x: e.x, y: e.y + 8, vx: Math.cos(a) * 20, vy: Math.sin(a) * 14, r: 2 + m.rnd() * 2, life: 0.45, max: 0.45 }); }
  } else if (kind === 'cheer') {
    m.cheerT = 0;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; addPart(m, { k: 'page', x: e.x, y: e.y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, r: m.rnd() * 6, life: 1, max: 1 }); }
  }
}

/** Pose for this frame (the same object every call). `aim` = the courier's aim angle. */
export function poseOf(m, aim, motionOn) {
  const o = m.pose;
  o.flash = m.hurtT < P.hurtFlash;
  o.rot = aim;
  if (!motionOn) {   // neutral
    o.along = 1; o.vA = 0; o.hopLift = 0; o.leanX = o.leanY = o.recoilX = o.recoilY = 0; o.shadowK = 1; o.feet = 0; o.feetOn = false; o.arm = 0; o.armX = 0;
    o.satX = o.satY = o.satTilt = o.capX = o.capY = 0; o.headTurn = 0; o.breath = 1; o.spin = 0; o.throwSX = o.throwSY = 1; o.showBook = true;
    o.capOn = true; o.capFly = false; o.stars = false; return o;
  }
  const mov = m.mov, sq = P.squash, hopA = m.hop * P.hop * mov;
  o.vA = m.vA; o.hopLift = hopA * 4; o.shadowK = 1 - hopA * 0.2;
  o.leanX = clamp(m.pvx * P.lean, P.leanMax); o.leanY = clamp(m.pvy * P.lean, P.leanMax);
  let along = 1 + sq * mov * (0.1 * m.hop - 0.07 * (1 - m.hop));
  if (m.dashT < P.dashTime) along += P.dashStretch * Math.sin(m.dashT / P.dashTime * Math.PI);
  o.along = along;
  o.feetOn = mov > 0.08; o.feet = Math.sin(m.step) * P.feetReach;
  // recoil: 6 px opposite the aim over 250 ms
  const re = m.hurtT < P.hurtTime ? 1 - m.hurtT / P.hurtTime : 0;
  o.recoilX = -Math.cos(aim) * P.hurtRecoil * re || 0; o.recoilY = -Math.sin(aim) * P.hurtRecoil * re || 0;   // (|| 0: no negative zero)
  // cheer spin (ease-out)
  const sk = m.cheerT < P.cheerTime ? m.cheerT / P.cheerTime : 1;
  o.spin = m.cheerT < P.cheerTime ? (1 - (1 - sk) ** 3) * TAU : 0;
  const rot = aim + o.spin; o.rot = rot;
  // throw: wind-up -5 (0-70 ms), snap to +8 (70-120 ms), settle to 0 by 300 ms; the book in hand is hidden until 350 ms
  const k = m.throwT; let ax = 0, s = 0;
  if (k < 0.3) ax = k < 0.07 ? -P.throwBack * (k / 0.07) : k < 0.12 ? -P.throwBack + (P.throwBack + P.throwSnap) * ((k - 0.07) / 0.05) : P.throwSnap * (1 - (k - 0.12) / 0.18);
  if (k < 0.2) s = k < 0.07 ? -0.06 * (k / 0.07) : 0.1 * Math.max(0, 1 - (k - 0.07) / 0.13);
  o.armX = ax; o.throwSX = 1 + s * sq; o.throwSY = 1 - s * 0.6 * sq; o.showBook = !(k > 0.07 && k < 0.35);
  o.arm = Math.sin(m.step) * P.armSwing * mov;
  // satchel and cap springs, into the puppet's frame
  const c = Math.cos(-rot), sn = Math.sin(-rot);
  o.satX = m.sat.x * c - m.sat.y * sn; o.satY = m.sat.x * sn + m.sat.y * c; o.satTilt = clamp(o.satY * P.satTilt, 0.4);
  o.capX = (m.cap.x * c - m.cap.y * sn) * P.capShare; o.capY = (m.cap.x * sn + m.cap.y * c) * P.capShare;
  // idle: breathing and the head turning
  const idle = m.still > P.idleAfter;
  o.breath = idle ? 1 + Math.sin(m.t * 3.2) * P.breath : 1; o.headTurn = idle ? m.lookS : 0;
  // hurt: the cap pops off along an arc and hops back on by 1.05 s
  const t = m.hurtT;
  o.capFly = t < P.capBack; o.capOn = !o.capFly;
  if (o.capFly) {
    let d, z;
    if (t < 0.55) { d = t / 0.55 * 16; z = Math.sin(t / 0.55 * Math.PI) * 16; } else if (t < 0.8) { d = 16; z = 0; } else { const q = (t - 0.8) / 0.25; d = 16 * (1 - q); z = Math.sin(q * Math.PI) * 8; }
    o.capDX = Math.cos(m.capDir); o.capDY = Math.sin(m.capDir); o.capD = d; o.capZ = z; o.capRot = t * 9;
  }
  o.stars = t < P.starsTime; o.starPhase = m.t * 7;
  return o;
}

/** Is the shared particle list within its cap? (used by tests and the debug hooks) */
export const aliveParts = (m) => m.parts.length;
