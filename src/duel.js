// The Western (book 4): the quick-draw duel. Pure module (no DOM), own seeded random stream, unit-tested in test/duel.test.js.
//
// STATES (view(d).state), each timed one with a progress view(d).k from 0 to 1:
//   'idle'     no duel (waiting for a calm moment, or for the player to call one)
//   'toll'     the bell, view(d).toll = 1, 2, 3 (k restarts on each toll). A tap here is SHHH!, never DRAW
//   'stepOut'  one gunslinger steps out; the button becomes DRAW (taps are ignored for DUEL.dead s)
//   'stare'    nothing moves; the length is random
//   'ring'     the ring shrinks
//   'now'      the clean window (opens DUEL.lead s before the ring closes); the ring keeps closing
//   'result'   view(d).result = 'clean' | 'early' | 'late'
//   'over'     no more duels in this room
// HAND (view(d).hand = { pose, k }): 'rest' · 'low' (low at the hip: honest) · 'raised' (raised and open: a bluff). k = 0..1 as it moves into the pose.
// RING (view(d).ring = { r, broken }, null outside 'ring' / 'now'): r = radius share, 1 wide open to 0 closed; broken = it is lying right now.
// RING LIE (view(d).bluff, null until it happens): 'stop' (ring freezes) · 'stutter' (ring jumps back).
//
// EVENTS from step() / tap() / call(), for the game to act on, in order:
//   duelStart                 stop auto-throw            throwsOn          resume auto-throw
//   freeze / unfreeze         other enemies and their pages (only when the chapter freezes the crowd)
//   toll {n}                  ring the bell
//   shhh                      the player tapped during the tolls: do the normal SHHH! (bank)
//   stepOut {target, boss}    pick the gunslinger (target = the enemy id the player called, else null)
//   swap {button}             'draw' | 'shhh'
//   stare · ring {dur} · hand {pose} · bluff {kind} · now {window}
//   result {result, tier}
//   hugeBook {hits, radius, speed, noisy:false}   fire it from the player through the gunslinger; its kills make no noise
//   enemyShot {damage, flight, dodgeable}         the gunslinger shoots first; DASH dodges it
//   bounty {coins, share}     add to the unbanked bonus
//   noiseUp {tiers, to}       raise noise to at least `to`
//   abort {reason}            'playerDown' | 'gunslingerDown' | 'noEnemies'
//
// env (what the game passes in): { noise 0..1, roomT s, enemies (alive, including the gunslinger), stunned, bossWarning, playerDown,
//   gunslingerAlive (only read after stepOut), nearest (px to the closest enemy), roomFines, bossHp (0..1, boss room only) }

import { Rng, hashString } from './util.js';

export const DUEL = {
  tierAt: [0, 0.3, 0.6, 0.88],             // noise tiers Quiet, Murmur, Rowdy, Riot (same marks as the noise meter)
  toll: 0.55, tolls: 3, stepOut: 0.6, dead: 0.35, result: 0.7,
  stare: [[0.8, 1.5], [0.7, 1.3], [0.6, 1.2], [0.5, 1.1]],   // [min, max] s by tier
  ring: [1.5, 1.3, 1.1, 0.9],              // s for the ring to close, by tier (x chapter ringScale)
  lead: 0.08,                              // the clean window opens this long before the ring closes
  lag: [0.3, 0.283, 0.267, 0.25],          // ... and stays open this long after it, by tier
  settle: 0.05,                            // step() calls 'late' this long after the window, so a queued tap is still judged by its own time
  stallAt: 0.82, stallMin: 0.45, handLead: 0.4,   // bluff: ring lies at stallAt closed (not before stallMin s); the hand is raised handLead s earlier
  handMove: 0.2,                           // s the hand takes to move into a pose
  hold: [0.45, 0.75],                      // 'stop' bluff: the ring stands still this long
  back: 0.12, jump: 0.28,                  // 'stutter' bluff: over `back` s the ring jumps open by `jump`, then closes again
  book: { hits: 12, radius: 28, speed: 900 },
  shot: { damage: 1, flight: 0.45 },
  bounty: [0.15, 0.25, 0.4, 0.6],          // share of the room's fines for a clean draw, by tier
  firstAt: 5, spread: 6,                   // auto duels: not before firstAt s, plus up to `spread` s at random
  calm: 110, patience: 15,                 // no enemy closer than `calm` px; after `patience` s of waiting, any distance
  callTier: 2,                             // 'player' chapters: from Rowdy the player calls it
  bossMarks: [0.75, 0.5, 0.25], bossWait: 8,   // boss duels at these health shares; a duel that can't start within bossWait s is dropped
};

/** Chapter settings: bluff = chance of a bluff, crowdFrozen, caller 'auto' | 'player', ringScale (>1 = slower ring), boss = the boss room's duels. */
export const CHAPTERS = {
  1: { bluff: 0, crowdFrozen: true, caller: 'auto', ringScale: 1.25 },    // High Noon
  2: { bluff: 0.7, crowdFrozen: true, caller: 'auto', ringScale: 1 },     // The Saloon
  3: { bluff: 0.35, crowdFrozen: false, caller: 'auto', ringScale: 1 },   // The Night Train
  4: { bluff: 0.35, crowdFrozen: false, caller: 'player', ringScale: 1 }, // Wanted
  5: { bluff: 0.35, crowdFrozen: false, caller: 'auto', ringScale: 1,     // The Fastest Pen
    boss: [{ bluff: 0, crowdFrozen: true }, { bluff: 1, crowdFrozen: true }, { bluff: 0, crowdFrozen: false }] },
};

const RUNNING = ['toll', 'stepOut', 'stare', 'ring', 'now'];
export const tierFor = (noise) => DUEL.tierAt.reduce((best, at, i) => ((noise || 0) >= at - 1e-9 ? i : best), 0);

/** `opts` overrides chapter settings; `duels: false` plays the book without duels. */
export function createDuel(seed, chapter = 1, opts = {}) {
  const d = { seed, chapter, cfg: { duels: true, ...(CHAPTERS[chapter] || CHAPTERS[1]), ...opts }, rng: new Rng(hashString(`duel:${seed}:${chapter}`)), lastBluff: false };
  return startRoom(d);
}

/** Call at every new room. `boss: true` in the boss room. The random stream and the no-double-bluff memory carry over. */
export function startRoom(d, { boss = false } = {}) {
  return Object.assign(d, { state: 'idle', clock: 0, stateAt: 0, stateLen: 0, boss: boss && !!d.cfg.boss, done: 0, waited: 0, plan: null,
    autoAt: DUEL.firstAt + d.rng.next() * DUEL.spread, target: null, toll: 0, tier: 0, hand: 'rest', handAt: 0, lie: null, result: null, t: null });
}

/** True while a duel runs: the room must not be finished. */
export const holdsRoom = (d) => RUNNING.includes(d.state) || d.state === 'result';
/** Is a boss duel owed right now? The game should start no new boss attack while this is true. */
export const duelPending = (d, env) => d.boss && d.cfg.duels && d.state === 'idle' && d.done < DUEL.bossMarks.length && env.bossHp <= DUEL.bossMarks[d.done] + 1e-9;
/** The boss's health share can't drop below this yet (so no duel is skipped by one big hit). 0 = no floor. */
export const bossFloor = (d) => (d.boss && d.cfg.duels && d.done < DUEL.bossMarks.length ? DUEL.bossMarks[d.done] : 0);

const blocked = (env) => !!(env.playerDown || env.stunned || env.bossWarning) || !(env.enemies > 0);

function enter(d, state, at, len) { d.state = state; d.stateAt = at; d.stateLen = len; }

function begin(d, env, target, ev) {
  const set = d.boss ? { ...d.cfg, ...d.cfg.boss[d.done] } : d.cfg;
  d.plan = { bluff: set.bluff, frozen: set.crowdFrozen, froze: false };
  Object.assign(d, { target, toll: 1, hand: 'rest', handAt: d.clock, lie: null, result: null, t: null, waited: 0 });
  enter(d, 'toll', d.clock, DUEL.toll);
  ev.push({ type: 'duelStart' });
  if (d.plan.frozen) { d.plan.froze = true; ev.push({ type: 'freeze' }); }
  ev.push({ type: 'toll', n: 1 });
}

/** Chapter 4: the player calls the duel on enemy `target`. Returns events ([] = refused: too quiet, too early, or a bad moment). */
export function call(d, env, target = null) {
  const ev = [];
  if (d.cfg.duels && d.cfg.caller === 'player' && !d.boss && d.state === 'idle' && d.done === 0
    && tierFor(env.noise) >= DUEL.callTier && env.roomT >= DUEL.firstAt && !blocked(env)) begin(d, env, target, ev);
  return ev;
}

function maybeStart(d, dt, env, ev) {
  if (d.boss) {
    if (!duelPending(d, env) || env.roomT < DUEL.firstAt) return;
    if (!blocked(env)) return begin(d, env, null, ev);
    d.waited += dt;
    if (d.waited >= DUEL.bossWait) { d.done++; d.waited = 0; }   // never hold the boss fight hostage
    return;
  }
  if (d.done > 0 || env.roomT < d.autoAt || blocked(env)) return;
  if (d.cfg.caller === 'player' && tierFor(env.noise) >= DUEL.callTier) return;   // loud enough: the player decides
  d.waited += dt;
  if (env.nearest !== undefined && env.nearest < DUEL.calm && d.waited < DUEL.patience) return;
  begin(d, env, null, ev);
}

// The whole duel after the tolls is laid out at step-out, in clock time, so a tap is judged against fixed moments, never against frames.
function layout(d, at, env) {
  const tier = tierFor(env.noise), rng = d.rng, T = DUEL.ring[tier] * d.cfg.ringScale;
  const stareAt = at + DUEL.stepOut, ringAt = stareAt + rng.float(DUEL.stare[tier][0], DUEL.stare[tier][1]);
  const bluff = !d.lastBluff && d.plan.bluff > 0 && rng.chance(d.plan.bluff);
  d.lastBluff = bluff;
  let closeAt = ringAt + T, lie = null;
  if (bluff) {
    const kind = rng.chance(0.5) ? 'stop' : 'stutter', stall = Math.max(DUEL.stallMin, DUEL.stallAt * T), r = stall / T;
    const hold = kind === 'stop' ? rng.float(DUEL.hold[0], DUEL.hold[1]) : DUEL.back;
    const rest = kind === 'stop' ? 1 - r : 1 - r + DUEL.jump;
    lie = { kind, at: ringAt + stall, tellAt: ringAt + stall - DUEL.handLead, r, hold };
    closeAt = lie.at + hold + rest * T;
  }
  d.tier = tier;
  d.t = { swapAt: at, stareAt, ringAt, T, lie, openAt: closeAt - DUEL.lead, closeAt, lateAt: closeAt + DUEL.lag[tier] };
}

function pose(d, name, at, ev) { d.hand = name; d.handAt = at; ev.push({ type: 'hand', pose: name }); }

// How closed the ring is, 0..1.
function closedAt(d, now) {
  const { ringAt, T, lie, closeAt } = d.t;
  if (now >= closeAt) return 1;
  if (!lie || now < lie.at) return Math.max(0, (now - ringAt) / T);
  const x = now - lie.at;
  if (x < lie.hold) return lie.kind === 'stop' ? lie.r : lie.r - DUEL.jump * (x / lie.hold);
  return Math.min(1, (lie.kind === 'stop' ? lie.r : lie.r - DUEL.jump) + (x - lie.hold) / T);
}

/** Leave the duel's frozen state: the crowd and the throws resume, the button goes back. */
function release(d, ev) {
  if (d.plan.froze) { d.plan.froze = false; ev.push({ type: 'unfreeze' }); }
  if (d.t) ev.push({ type: 'swap', button: 'shhh' });
  ev.push({ type: 'throwsOn' });
}

function resolve(d, result, at, env, ev) {
  release(d, ev);
  d.result = result; d.hand = 'rest'; d.handAt = at;
  d.done++;
  enter(d, 'result', at, DUEL.result);
  ev.push({ type: 'result', result, tier: d.tier });
  if (result === 'clean') {
    const share = DUEL.bounty[d.tier];
    ev.push({ type: 'hugeBook', ...DUEL.book, noisy: false });
    ev.push({ type: 'bounty', share, coins: Math.max(1, Math.round((env.roomFines || 0) * share)) });
  } else {
    const to = DUEL.tierAt[Math.min(DUEL.tierAt.length - 1, tierFor(env.noise) + 1)];
    if (result === 'late') ev.push({ type: 'enemyShot', ...DUEL.shot, dodgeable: true });
    ev.push({ type: 'noiseUp', tiers: 1, to });
  }
}

function abort(d, reason, ev) {
  const consumed = d.state !== 'toll';
  release(d, ev);
  ev.push({ type: 'abort', reason });
  if (consumed) d.done++;
  d.hand = 'rest'; d.handAt = d.clock;
  enter(d, consumed && !d.boss ? 'over' : 'idle', d.clock, 0);
}

/** Advance by dt seconds. Returns the events of this step. */
export function step(d, dt, env) {
  const ev = [];
  if (!d.cfg.duels) return ev;
  d.clock += dt;
  if (RUNNING.includes(d.state)) {
    const reason = env.playerDown ? 'playerDown' : !(env.enemies > 0) ? 'noEnemies'
      : d.t && env.gunslingerAlive === false ? 'gunslingerDown' : null;
    if (reason) { abort(d, reason, ev); return ev; }
  }
  if (d.state === 'idle') { maybeStart(d, dt, env, ev); return ev; }
  // Walk through every boundary this step passed, in order (a long frame skips nothing).
  for (let guard = 0; guard < 16; guard++) {
    const now = d.clock;
    if (d.state === 'toll') {
      const end = d.stateAt + d.stateLen;
      if (now < end) break;
      if (d.toll < DUEL.tolls) { d.toll++; enter(d, 'toll', end, DUEL.toll); ev.push({ type: 'toll', n: d.toll }); continue; }
      layout(d, end, env);
      enter(d, 'stepOut', end, DUEL.stepOut);
      ev.push({ type: 'stepOut', target: d.target, boss: d.boss }, { type: 'swap', button: 'draw' });
    } else if (d.state === 'stepOut') {
      if (now < d.t.stareAt) break;
      enter(d, 'stare', d.t.stareAt, d.t.ringAt - d.t.stareAt);
      ev.push({ type: 'stare' });
    } else if (d.state === 'stare') {
      if (now < d.t.ringAt) break;
      enter(d, 'ring', d.t.ringAt, d.t.openAt - d.t.ringAt);
      ev.push({ type: 'ring', dur: d.t.T });
      pose(d, 'low', d.t.ringAt, ev);
    } else if (d.state === 'ring' || d.state === 'now') {
      const lie = d.t.lie;
      if (lie && !d.lie && d.hand === 'low' && now >= lie.tellAt) { pose(d, 'raised', lie.tellAt, ev); continue; }
      if (lie && !d.lie && now >= lie.at) { d.lie = lie.kind; ev.push({ type: 'bluff', kind: lie.kind }); continue; }
      if (lie && d.lie && d.hand === 'raised' && now >= lie.at + lie.hold) { pose(d, 'low', lie.at + lie.hold, ev); continue; }
      if (d.state === 'ring') {
        if (now < d.t.openAt) break;
        enter(d, 'now', d.t.openAt, d.t.lateAt - d.t.openAt);
        ev.push({ type: 'now', window: d.t.lateAt - d.t.openAt });
        continue;
      }
      if (now < d.t.lateAt + DUEL.settle) break;
      resolve(d, 'late', d.t.lateAt, env, ev);
    } else if (d.state === 'result') {
      if (now < d.stateAt + d.stateLen) break;
      const more = d.boss && d.done < DUEL.bossMarks.length;
      enter(d, more ? 'idle' : 'over', now, 0);
    } else break;
  }
  return ev;
}

/**
 * The DRAW / SHHH! button was pressed. `since` = seconds between the last step() and the press itself (from the input event's time stamp).
 * Returns { used, events }. used = false: no duel is running, so the press is an ordinary SHHH!.
 */
export function tap(d, since, env) {
  const events = [];
  if (!d.cfg.duels || !RUNNING.includes(d.state)) return { used: false, events };
  const at = d.clock + since;
  if (d.state === 'toll') {
    if (at < d.stateAt + d.stateLen + (DUEL.tolls - d.toll) * DUEL.toll) events.push({ type: 'shhh' });   // later than the last toll = inside the dead time
    return { used: true, events };
  }
  if (at < d.t.swapAt + DUEL.dead) return { used: true, events };
  resolve(d, at < d.t.openAt ? 'early' : at <= d.t.lateAt + 1e-9 ? 'clean' : 'late', at, env, events);
  d.stateAt = d.clock;   // the result screen is timed from the frame clock
  return { used: true, events };
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));
function ringView(d) {
  if (d.state !== 'ring' && d.state !== 'now') return null;
  const lie = d.t.lie;
  return { r: 1 - closedAt(d, d.clock), broken: !!lie && d.clock >= lie.at && d.clock < lie.at + lie.hold };
}

/** What to draw. k = progress of the current timed state (0 in 'idle', 1 in 'over'). */
export function view(d) {
  const k = d.state === 'over' ? 1 : d.stateLen > 0 ? clamp01((d.clock - d.stateAt) / d.stateLen) : 0;
  return { state: d.state, k, toll: d.state === 'toll' ? d.toll : 0, tier: d.tier, ring: ringView(d),
    hand: { pose: d.hand, k: clamp01((d.clock - d.handAt) / DUEL.handMove) }, bluff: d.lie, result: d.result, button: RUNNING.includes(d.state) && d.t ? 'draw' : 'shhh', frozen: !!(d.plan?.froze && RUNNING.includes(d.state)) };
}
