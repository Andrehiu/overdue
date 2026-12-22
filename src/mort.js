// Mort Script, the boss of chapter 5 of The Horror: rules only. Pure (no DOM), unit-tested in test/mort.test.js and test/mort-dodge.test.js.
// Books can't hurt him. Noise made beside him brings The Quiet One, and its blows do. src/boss-mort.js connects him to the game.
// State names are the art's (MORT_STATES in src/art/horror.js).
import { clamp } from './util.js';

export const MORT = {
  r: 34,
  speed: 55,                 // he drifts; far slower than The Quiet One, so he can always be caught
  keep: [150, 260],          // the distance from the player he likes
  first: 2.0,                // s before the first attack
  rest: [1.8, 1.4, 1.1],     // s between attacks, by phase
  beside: 130,               // noise this close to him carries: it is heard as his own
  loud: 0.2,                 // and it must be at least this loud (a dash is; a throw or a footstep is not)
  carry: 1.6,                // how loud The Quiet One hears it
  wait: 7,                   // s a noise beside him stays on its mind while it is busy
  hit: 1.0,                  // s he reels after a blow
  guard: 3.5,                // s after that before noise beside him carries again
  untouched: 0.45,           // the sign when a book bounces off
  quill: { warn: 0.9, time: 0.3, len: 320, from: 44, half: 12, spread: 0.34 },
  cape: { warn: 1.0, time: 0.35, r: 118 },
  pages: { warn: 0.9, time: 0.4, arc: 1.3, step: 0.16, open: 4, speed: 130 },
  hint: 15,                  // s without a blow before the one line of help
};

export function newMort(x, y) {
  return { x, y, r: MORT.r, state: 'idle', prev: 'idle', t: 0, k: 0, dur: 0, facing: Math.PI / 2, aim: Math.PI / 2, cd: MORT.first, guard: 0, baited: 0, turn: 0, gaps: [], hasHit: false, strikes: 0, fought: 0, hinted: false };
}

function to(m, state, dur, ev) {
  m.prev = m.state; m.state = state; m.t = 0; m.k = 0; m.dur = dur;
  ev.push({ type: 'state', to: state });
}

/** Would this sound beside him carry to The Quiet One? (kind 'step' and 'throw' are too soft by the game's own loudness.) */
export function besideHim(m, s, loud) {
  return m.guard <= 0 && m.state !== 'hit' && loud >= MORT.loud && Math.hypot(s.x - m.x, s.y - m.y) <= MORT.beside;
}

/** A noise beside him: The Quiet One is on its way (kept in mind until it takes it up). */
export function bait(m) { m.baited = MORT.wait; }

/** A blow from The Quiet One landed. */
export function struck(m) {
  const ev = [];
  m.strikes++; m.baited = 0; m.guard = MORT.guard;
  to(m, 'hit', MORT.hit, ev);
  return ev;
}

/** A book (or anything of the player's) touched him: it does nothing, and he shows it. Never cuts a warning short. */
export function untouched(m) {
  const ev = [];
  if (m.state === 'idle') to(m, 'untouched', MORT.untouched, ev);
  return ev;
}

/** Distance from p to the lane at angle a out of (x, y). */
function laneDist(x, y, a, p) {
  const c = Math.cos(a), s = Math.sin(a), along = clamp((p.x - x) * c + (p.y - y) * s, MORT.quill.from, MORT.quill.len);
  return Math.hypot(p.x - (x + c * along), p.y - (y + s * along));
}
export const inQuill = (m, p) => [-1, 0, 1].some((i) => laneDist(m.x, m.y, m.aim + i * MORT.quill.spread, p) <= MORT.quill.half);
export const inCape = (m, p) => Math.hypot(p.x - m.x, p.y - m.y) <= MORT.cape.r;

/** The pages' directions: a fan toward the player with two openings (`gaps` = which of its places stay empty). */
export function fanAngles(m) {
  const P = MORT.pages, n = Math.floor((2 * P.arc) / P.step) + 1, out = [];
  for (let i = 0; i < n; i++) if (!m.gaps.some((g) => i >= g && i < g + P.open)) out.push(m.aim - P.arc + i * P.step);
  return out;
}

function attack(m, env, phase, ev) {
  const d = Math.hypot(env.player.x - m.x, env.player.y - m.y);
  const kinds = d < MORT.cape.r ? ['cape', 'quill', 'cape', 'pages'] : ['quill', 'pages', 'quill', 'pages'];
  const kind = kinds[m.turn++ % kinds.length];
  m.aim = m.facing = Math.atan2(env.player.y - m.y, env.player.x - m.x);
  m.hasHit = false;
  if (kind === 'pages') {
    const n = Math.floor((2 * MORT.pages.arc) / MORT.pages.step) + 1, mid = n >> 1, off = env.rng.int(1, 2);
    m.gaps = [mid - off - MORT.pages.open, mid + off];   // one opening either side of the player, never straight at them
  }
  const name = kind === 'quill' ? 'warnQuill' : kind === 'cape' ? 'warnCape' : 'warnPages';
  to(m, name, MORT[kind].warn, ev);
  m.kind = kind;
}

function walk(m, env, dt) {
  const p = env.player, d = Math.hypot(p.x - m.x, p.y - m.y) || 1;
  const want = d > MORT.keep[1] ? 1 : d < MORT.keep[0] ? -1 : 0;
  m.facing = Math.atan2(p.y - m.y, p.x - m.x);
  if (!want) return;
  const nx = clamp(m.x + ((p.x - m.x) / d) * want * MORT.speed * dt, 80, env.W - 80), ny = clamp(m.y + ((p.y - m.y) / d) * want * MORT.speed * dt, 90, env.H - 70);
  if (!env.free || env.free(nx, ny)) { m.x = nx; m.y = ny; }
}

/**
 * One step. env = { W, H, player: {x, y, r}, rng (int), free?(x, y), coming: The Quiet One is on its way to him, phase: 1..3 }.
 * Events: {type:'state', to} · {type:'hit', target:'player'} · {type:'pages', x, y, angles, speed} · {type:'hint'}.
 */
export function mortStep(m, dt, env) {
  const ev = [], phase = env.phase || 1, p = env.player;
  m.t += dt; m.guard = Math.max(0, m.guard - dt); m.baited = Math.max(0, m.baited - dt); m.fought += dt;
  if (!m.hinted && !m.strikes && m.fought >= MORT.hint) { m.hinted = true; ev.push({ type: 'hint' }); }
  const coming = (env.coming || m.baited > 0) && m.state !== 'hit';
  if (coming && m.state !== 'scared') to(m, 'scared', 0, ev);
  const hurt = () => { if (!m.hasHit) { m.hasHit = true; ev.push({ type: 'hit', target: 'player' }); } };
  switch (m.state) {
    case 'idle':
      walk(m, env, dt);
      if ((m.cd -= dt) <= 0) attack(m, env, phase, ev);
      break;
    case 'untouched':
      if ((m.cd -= dt) <= -1) m.cd = 0;
      if (m.t >= m.dur) to(m, 'idle', 0, ev);
      break;
    case 'scared':   // he cowers where he is: The Quiet One must reach him
      if (!coming) { to(m, 'idle', 0, ev); m.cd = MORT.rest[phase - 1]; }
      break;
    case 'hit':
      if (m.t >= m.dur) { to(m, 'idle', 0, ev); m.cd = MORT.rest[phase - 1]; }
      break;
    case 'warnQuill':
    case 'warnCape':
    case 'warnPages':
      if (m.t >= m.dur) {
        to(m, m.kind, MORT[m.kind].time, ev);
        if (m.kind === 'pages') ev.push({ type: 'pages', x: m.x, y: m.y, angles: fanAngles(m), speed: MORT.pages.speed });
      }
      break;
    case 'quill':
      if (inQuill(m, p)) hurt();
      if (m.t >= m.dur) { to(m, 'idle', 0, ev); m.cd = MORT.rest[phase - 1]; }
      break;
    case 'cape':
      if (inCape(m, p)) hurt();
      if (m.t >= m.dur) { to(m, 'idle', 0, ev); m.cd = MORT.rest[phase - 1]; }
      break;
    case 'pages':
      if (m.t >= m.dur) { to(m, 'idle', 0, ev); m.cd = MORT.rest[phase - 1]; }
      break;
  }
  m.k = m.dur ? Math.min(1, m.t / m.dur) : 0;
  return ev;
}
