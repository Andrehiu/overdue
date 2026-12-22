// The Western (book 4): the quick-draw duel. Pure module (no DOM), own seeded random stream, unit-tested in test/duel.test.js.
// The player is told (DUEL_HELP): "When the bell rings, watch his hand. Tap DRAW when it drops to clear the room."
//
// STATES (view(d).state), each timed one with a progress view(d).k from 0 to 1:
//   'idle'     no duel (waiting for a calm moment, or for the player to call one)
//   'toll'     the bell, view(d).toll = 1, 2, 3 (k restarts on each toll). A tap here is SHHH!, never DRAW
//   'stepOut'  one gunslinger steps out; the button becomes DRAW (taps are ignored for DUEL.dead s)
//   'stare'    nothing moves; the length is random
//   'ring'     the ring shrinks (in a bluff it stops or jumps back)
//   'now'      the hand drops and the ring's band lights: a tap is clean until the band ends
//   'volley'   clean only: fan the hammer. One shot per enemy, the gunslinger (or boss) last
//   'result'   view(d).result = 'clean' | 'early' | 'late'
//   'over'     no more duels in this room
// GUNSLINGER (view(d).figure, names of SLINGER_STATES in src/art/western.js): 'idle' 'enter' 'stare' 'bluff' 'twitch' 'draw' 'shot' 'hit' 'defeated'.
// HAND (view(d).hand = { pose, k }, names of HAND_STATES): 'stare' (hovering, all through the honest ring) · 'bluff' (raised and open: a lie
//   is coming) · 'twitch' (low: draw now, only in 'now') · 'draw' (result). k = 0..1 as it moves into the pose.
// VOLLEY (view(d).volley, null outside 'volley'), for drawFanShot / drawFanHand / drawFanCount: { n: shots landed, of, since: s since the
//   last one, next: { id, x, y, n, of, last, boss, k: the book's flight 0..1 }, wind: 0..1 in the pause before the huge book }
// RING (view(d).ring = { r, band, broken }, null outside 'ring' / 'now'): r = radius share, 1 wide open, 0 = the perfect radius, below 0 past it;
//   the band lights while |r| <= band; broken = it is lying right now (the art's `stutter`). radius px = hit + r * (start radius - hit).
//
// EVENTS from step() / tap() / call() / cancel(), for the game to act on, in order:
//   duelStart                 stop auto-throw            throwsOn          resume auto-throw
//   freeze / unfreeze         enemies and their pages (during the tolls and draw only when the chapter freezes the crowd; always during a volley)
//   toll {n}                  ring the bell
//   shhh                      the player tapped during the tolls: do the normal SHHH! (bank)
//   stepOut {target, boss}    pick the gunslinger (target = the enemy id the player called, else null)
//   swap {button}             'draw' | 'shhh'
//   stare · ring {dur} · hand {pose} · bluff {kind} · now {window}
//   result {result, tier}
//   volleyStart {targets, times, noisy:false}     ids in shot order; times = planned s from now
//   shot {id, x, y, n, of, last, boss, coins}     beat that enemy now (kills add no noise, pay their normal coins); add `coins` to the unbanked bonus.
//                                                 boss: true = don't kill it, take bossDamage(hp, maxHp). last = the huge book
//   volleyEnd {coins, aborted}                    `coins` = the bounty left over (the last target was gone): add it too
//   enemyShot {damage, flight, dodgeable}         the gunslinger shoots first; DASH dodges it
//   noiseUp {tiers, to}       raise noise to at least `to`
//   abort {reason}            'playerDown' | 'gunslingerDown' | 'noEnemies' | 'cancelled'
//
// env (what the game passes in): { noise 0..1, roomT s, enemies (alive, including the gunslinger), stunned, bossWarning, playerDown,
//   gunslingerAlive (only read after stepOut), nearest (px to the closest enemy), roomFines, bossHp (0..1, boss room only),
//   player {x, y}, targets [{id, x, y, boss?, gunslinger?}] (every enemy on the screen), isAlive(id) (optional, read during a volley) }

import { Rng, hashString } from './util.js';

export const DUEL = {
  tierAt: [0, 0.3, 0.6, 0.88],             // noise tiers Quiet, Murmur, Rowdy, Riot (same marks as the noise meter)
  toll: 0.55, tolls: 3, stepOut: 0.6, dead: 0.35, result: 0.7,
  stare: [[0.8, 1.5], [0.7, 1.3], [0.6, 1.2], [0.5, 1.1]],   // [min, max] s by tier
  ring: [1.5, 1.3, 1.1, 0.9],              // s for the ring to close, by tier (x chapter ringScale)
  lag: [0.3, 0.283, 0.267, 0.25],          // the clean window by tier (s): it opens as the hand drops and the ring's band lights
  settle: 0.05,                            // step() calls 'late' this long after the window, so a queued tap is still judged by its own time
  stallAt: 0.75, stallMin: 0.45, handLead: 0.4,   // bluff: ring lies at stallAt closed (not before stallMin s); the hand is raised handLead s earlier
  handMove: 0.2,                           // s the hand takes to move into a pose
  hold: [0.45, 0.75],                      // 'stop' bluff: the ring stands still this long
  back: 0.12, jump: 0.28,                  // 'stutter' bluff: over `back` s the ring jumps open by `jump`, then closes again
  volley: { beat: 0.15, from: 0.09, to: 0.04, pause: 0.2, max: 1.0 },   // gaps go from `from` to `to`; all of it, beat and pause too, within `max`
  bossHit: 0.12,                           // share of max health the boss loses to a clean draw; it can never be the last hit
  shot: { damage: 1, flight: 0.45 },
  bounty: [0.15, 0.25, 0.4, 0.6],          // share of the room's fines for a clean draw, by tier
  firstAt: 5, spread: 6,                   // auto duels: not before firstAt s, plus up to `spread` s at random
  calm: 110, patience: 15,                 // no enemy closer than `calm` px; after `patience` s of waiting, any distance
  callTier: 2,                             // 'player' chapters: from Rowdy the player calls it
  callHold: 0.4,                           // ... by holding SHHH! this long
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

export const DUEL_HELP = 'When the bell rings, watch his hand. Tap DRAW when it drops to clear the room.';

const RUNNING = ['toll', 'stepOut', 'stare', 'ring', 'now'];
export const tierFor = (noise) => DUEL.tierAt.reduce((best, at, i) => ((noise || 0) >= at - 1e-9 ? i : best), 0);

/** `opts` overrides chapter settings; `duels: false` plays the book without duels. */
export function createDuel(seed, chapter = 1, opts = {}) {
  const d = { seed, chapter, cfg: { duels: true, ...(CHAPTERS[chapter] || CHAPTERS[1]), ...opts }, rng: new Rng(hashString(`duel:${seed}:${chapter}`)), lastBluff: false, armed: true };
  return startRoom(d);
}

/** Call at every new room (after cancel() if a duel may still run). `boss: true` in the boss room. The random stream, the no-double-bluff memory and Wanted's call carry over. */
export function startRoom(d, { boss = false } = {}) {
  return Object.assign(d, { state: 'idle', clock: 0, stateAt: 0, stateLen: 0, boss: boss && !!d.cfg.boss, done: 0, waited: 0, plan: null,
    autoAt: DUEL.firstAt + d.rng.next() * DUEL.spread, target: null, toll: 0, tier: 0, hand: 'stare', handAt: 0, lie: null, result: null, t: null, volley: null, called: false });
}

/** True while a duel runs: the room must not be finished. */
export const holdsRoom = (d) => RUNNING.includes(d.state) || d.state === 'volley' || d.state === 'result';
/** Nothing may hurt the player now. */
export const invulnerable = (d) => d.state === 'volley';
/** What a clean draw does to a boss: 12% of max health, but never the last point. */
export const bossDamage = (hp, maxHp) => Math.max(0, Math.min(hp - 1, Math.round(maxHp * DUEL.bossHit)));

/** Shot order: the nearest enemy first, then on round the room from there; the gunslinger (or else the boss) last. */
export function volleyOrder(targets, from = { x: 0, y: 0 }) {
  const final = targets.find((t) => t.gunslinger) || targets.find((t) => t.boss);
  const rest = targets.filter((t) => t !== final);
  const dist = (t) => Math.hypot(t.x - from.x, t.y - from.y), ang = (t) => Math.atan2(t.y - from.y, t.x - from.x);
  if (rest.length) {
    const first = rest.reduce((a, b) => (dist(b) < dist(a) ? b : a)), a0 = ang(first);
    const turn = (t) => (t === first ? -1 : (ang(t) - a0 + Math.PI * 4) % (Math.PI * 2));
    rest.sort((a, b) => turn(a) - turn(b) || dist(a) - dist(b));
  }
  return final ? [...rest, final] : rest;
}

/** Seconds to wait before each shot of an n-target volley (the last one is the huge book). */
export function volleyGaps(n) {
  const v = DUEL.volley;
  if (n < 2) return n ? [v.beat] : [];
  const mid = Array.from({ length: n - 2 }, (_, i) => v.from + (v.to - v.from) * (n > 3 ? i / (n - 3) : 0));
  const sum = mid.reduce((a, b) => a + b, 0), k = Math.min(1, (v.max - v.beat - v.pause) / (sum || 1));
  return [v.beat, ...mid.map((g) => g * k), v.pause];
}
/** Is a boss duel owed right now? The game should start no new boss attack while this is true. */
export const duelPending = (d, env) => d.boss && d.cfg.duels && d.state === 'idle' && d.done < DUEL.bossMarks.length && env.bossHp <= DUEL.bossMarks[d.done] + 1e-9;
/** The boss's health share can't drop below this yet (so no duel is skipped by one big hit). 0 = no floor. */
export const bossFloor = (d) => (d.boss && d.cfg.duels && d.done < DUEL.bossMarks.length ? DUEL.bossMarks[d.done] : 0);

const blocked = (env) => !!(env.playerDown || env.stunned || env.bossWarning) || !(env.enemies > 0);

function enter(d, state, at, len) { d.state = state; d.stateAt = at; d.stateLen = len; }

function begin(d, env, target, ev) {
  const set = d.boss ? { ...d.cfg, ...d.cfg.boss[d.done] } : d.cfg;
  d.plan = { bluff: set.bluff, frozen: set.crowdFrozen, froze: false };
  Object.assign(d, { target, called: false, toll: 1, hand: 'stare', handAt: d.clock, lie: null, result: null, t: null, waited: 0 });
  enter(d, 'toll', d.clock, DUEL.toll);
  ev.push({ type: 'duelStart' });
  if (d.plan.frozen) { d.plan.froze = true; ev.push({ type: 'freeze' }); }
  ev.push({ type: 'toll', n: 1 });
}

/** Is a call available right now? While it is, SHHH! acts on release (a tap banks) and holding it calls the duel. */
export const canCall = (d, env) => !!(d.cfg.duels && d.cfg.caller === 'player' && !d.boss && d.state === 'idle' && d.armed
  && tierFor(env.noise) >= DUEL.callTier && env.roomT >= DUEL.firstAt && !blocked(env));

/** Who steps out on a call: the nearest elite, else the nearest enemy. Bosses never. */
export function pickTarget(targets = [], from = { x: 0, y: 0 }) {
  const dist = (t) => Math.hypot(t.x - from.x, t.y - from.y);
  return targets.filter((t) => !t.boss).sort((a, b) => !!b.elite - !!a.elite || dist(a) - dist(b))[0] || null;
}

/**
 * Call every frame while SHHH! is held, with the seconds held so far. Returns { k: 0..1 for the button, events }. The duel is called when k
 * reaches 1; the release of that same press must then not be passed to tap() or SHHH!.
 */
export function holdCall(d, held, env) {
  if (!canCall(d, env)) return { k: 0, events: [] };
  const k = clamp01(held / DUEL.callHold);
  return { k, events: k >= 1 ? call(d, env, pickTarget(env.targets, env.player)?.id ?? null) : [] };
}

/**
 * Chapter 4: the player calls the duel on enemy `target`. One call each time the noise climbs to Rowdy: it comes back only after the noise
 * has been below Rowdy again. Returns events ([] = refused: too quiet, used up, too early, or a bad moment).
 */
export function call(d, env, target = null) {
  const ev = [];
  if (canCall(d, env)) {
    begin(d, env, target, ev);
    d.armed = false; d.called = true;
  }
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
  let perfectAt = ringAt + T, lie = null;
  if (bluff) {
    const kind = rng.chance(0.5) ? 'stop' : 'stutter', stall = Math.max(DUEL.stallMin, DUEL.stallAt * T), r = stall / T;
    const hold = kind === 'stop' ? rng.float(DUEL.hold[0], DUEL.hold[1]) : DUEL.back;
    const rest = kind === 'stop' ? 1 - r : 1 - r + DUEL.jump;
    lie = { kind, at: ringAt + stall, tellAt: ringAt + stall - DUEL.handLead, r, hold };
    perfectAt = lie.at + hold + rest * T;
  }
  d.tier = tier;
  // openAt..lateAt: the hand is down, the ring's band is lit and a tap is clean; perfectAt: the middle of it
  const openAt = perfectAt - DUEL.lag[tier] / 2;
  d.t = { swapAt: at, stareAt, ringAt, T, lie, openAt, perfectAt, lateAt: openAt + DUEL.lag[tier] };
}

function pose(d, name, at, ev) { d.hand = name; d.handAt = at; ev.push({ type: 'hand', pose: name }); }

// How closed the ring is: 0 wide open, 1 the perfect radius, above 1 past it.
function closedAt(d, now) {
  const { ringAt, T, lie, perfectAt } = d.t;
  if (lie && now >= lie.at + lie.hold) return 1 - (perfectAt - now) / T;
  if (!lie || now < lie.at) return Math.max(0, (now - ringAt) / T);
  const x = now - lie.at;
  return lie.kind === 'stop' ? lie.r : lie.r - DUEL.jump * (x / lie.hold);
}

/** Leave the duel's frozen state: the crowd and the throws resume. */
function release(d, ev) {
  if (d.plan.froze) { d.plan.froze = false; ev.push({ type: 'unfreeze' }); }
  ev.push({ type: 'throwsOn' });
}

function startVolley(d, at, env, ev) {
  if (!d.plan.froze) { d.plan.froze = true; ev.push({ type: 'freeze' }); }
  const list = volleyOrder(env.targets || [], env.player), gaps = volleyGaps(list.length);
  d.volley = { queue: list.map((t, i) => ({ t, gap: gaps[i] })), prevAt: at, fired: 0, of: list.length,
    coins: Math.max(1, Math.round((env.roomFines || 0) * DUEL.bounty[d.tier])) };
  let sum = 0;
  ev.push({ type: 'volleyStart', targets: list.map((t) => t.id), times: gaps.map((g) => (sum += g)), noisy: false });
  enter(d, 'volley', at, sum);
}

function endVolley(d, at, ev, aborted) {
  ev.push({ type: 'volleyEnd', coins: aborted ? 0 : d.volley.coins, aborted });
  d.volley = null;
  release(d, ev);
  enter(d, 'result', at, DUEL.result);
}

/** Fire every shot that is due. A target that is already gone is passed over, and its wait with it. */
function runVolley(d, env, ev) {
  const v = d.volley;
  while (v.queue.length) {
    const { t, gap } = v.queue[0];
    if (env.isAlive && !env.isAlive(t.id)) {
      v.queue.shift();
      if (!v.fired && v.queue.length) v.queue[0].gap = gap;   // the opening beat stays
      continue;
    }
    if (d.clock < v.prevAt + gap - 1e-9) return;
    v.prevAt += gap;
    const coins = Math.round(v.coins / v.queue.length);
    v.coins -= coins; v.queue.shift(); v.fired++;
    ev.push({ type: 'shot', id: t.id, x: t.x, y: t.y, n: v.fired, of: v.of, last: !v.queue.length, boss: !!t.boss, coins });
  }
  endVolley(d, v.prevAt, ev, false);
}

function resolve(d, result, at, env, ev) {
  d.result = result; d.hand = 'draw'; d.handAt = at;
  d.done++;
  if (d.t) ev.push({ type: 'swap', button: 'shhh' });
  ev.push({ type: 'result', result, tier: d.tier });
  if (result === 'clean') return startVolley(d, at, env, ev);
  release(d, ev);
  enter(d, 'result', at, DUEL.result);
  const to = DUEL.tierAt[Math.min(DUEL.tierAt.length - 1, tierFor(env.noise) + 1)];
  if (result === 'late') ev.push({ type: 'enemyShot', ...DUEL.shot, dodgeable: true });
  ev.push({ type: 'noiseUp', tiers: 1, to });
}

const moreDuels = (d) => (d.boss ? d.done < DUEL.bossMarks.length : d.cfg.caller === 'player');

function abort(d, reason, ev) {
  const consumed = d.state !== 'toll';
  if (d.t) ev.push({ type: 'swap', button: 'shhh' });
  release(d, ev);
  ev.push({ type: 'abort', reason });
  if (consumed) d.done++;
  else if (d.called) d.armed = true;   // the call was never used
  d.hand = 'stare'; d.handAt = d.clock;
  enter(d, consumed && !moreDuels(d) ? 'over' : 'idle', d.clock, 0);
}

/** The run ends or the room changes: leave any duel cleanly. Returns events. */
export function cancel(d) {
  const ev = [];
  if (RUNNING.includes(d.state)) abort(d, 'cancelled', ev);
  else if (d.state === 'volley') { endVolley(d, d.clock, ev, true); enter(d, 'over', d.clock, 0); }
  return ev;
}

/** Advance by dt seconds. Returns the events of this step. */
export function step(d, dt, env) {
  const ev = [];
  if (!d.cfg.duels) return ev;
  d.clock += dt;
  if (tierFor(env.noise) < DUEL.callTier) d.armed = true;
  if (d.state === 'volley') {
    if (env.playerDown) { endVolley(d, d.clock, ev, true); enter(d, 'over', d.clock, 0); } else runVolley(d, env, ev);
    return ev;
  }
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
    } else if (d.state === 'ring' || d.state === 'now') {
      const lie = d.t.lie;
      if (lie && !d.lie && d.hand === 'stare' && now >= lie.tellAt) { pose(d, 'bluff', lie.tellAt, ev); continue; }
      if (lie && !d.lie && now >= lie.at) { d.lie = lie.kind; ev.push({ type: 'bluff', kind: lie.kind }); continue; }
      if (lie && d.lie && d.hand === 'bluff' && now >= lie.at + lie.hold) { pose(d, 'stare', lie.at + lie.hold, ev); continue; }
      if (d.state === 'ring') {
        if (now < d.t.openAt) break;
        enter(d, 'now', d.t.openAt, d.t.lateAt - d.t.openAt);
        pose(d, 'twitch', d.t.openAt, ev);
        ev.push({ type: 'now', window: d.t.lateAt - d.t.openAt });
        continue;
      }
      if (now < d.t.lateAt + DUEL.settle) break;
      resolve(d, 'late', d.t.lateAt, env, ev);
    } else if (d.state === 'result') {
      if (now < d.stateAt + d.stateLen) break;
      d.hand = 'stare';
      enter(d, moreDuels(d) ? 'idle' : 'over', now, 0);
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
  if (d.state === 'volley') return { used: true, events };   // the hammer is fanning: the press does nothing
  if (!d.cfg.duels || !RUNNING.includes(d.state)) return { used: false, events };
  const at = d.clock + since;
  if (d.state === 'toll') {
    if (at < d.stateAt + d.stateLen + (DUEL.tolls - d.toll) * DUEL.toll) events.push({ type: 'shhh' });   // later than the last toll = inside the dead time
    return { used: true, events };
  }
  if (at < d.t.swapAt + DUEL.dead) return { used: true, events };
  resolve(d, at < d.t.openAt ? 'early' : at <= d.t.lateAt + 1e-9 ? 'clean' : 'late', at, env, events);
  if (d.state === 'result') d.stateAt = d.clock;   // the result screen is timed from the frame clock
  else d.volley.prevAt = d.stateAt = d.clock;
  return { used: true, events };
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));
function ringView(d) {
  if (d.state !== 'ring' && d.state !== 'now') return null;
  const { lie, T, openAt, lateAt } = d.t;
  return { r: 1 - closedAt(d, d.clock), band: (lateAt - openAt) / 2 / T, broken: !!lie && d.clock >= lie.at && d.clock < lie.at + lie.hold };
}
function figure(d) {
  if (d.state === 'stepOut') return 'enter';
  if (d.state === 'stare' || d.state === 'ring') return d.hand;
  if (d.state === 'now') return 'twitch';
  if (d.state === 'volley') return 'draw';
  if (d.state !== 'result') return 'idle';
  if (d.result === 'clean') return d.boss ? 'hit' : 'defeated';
  return d.clock - d.stateAt < 0.25 ? 'draw' : 'shot';
}

function volleyView(d) {
  if (d.state !== 'volley') return null;
  const v = d.volley, head = v.queue[0], since = Math.max(0, d.clock - v.prevAt);
  if (!head) return { n: v.fired, of: v.of, since, next: null, wind: 0 };
  const { t, gap } = head, last = v.queue.length === 1, f = clamp01(since / gap);
  const wind = last && v.of > 1 ? clamp01(f / 0.6) : 0, k = last && v.of > 1 ? clamp01((f - 0.6) / 0.4) : f;   // the pause: wind up, then fly
  return { n: v.fired, of: v.of, since, wind, next: { id: t.id, x: t.x, y: t.y, n: v.fired + 1, of: v.of, last, boss: !!t.boss, k } };
}

/** What to draw. k = progress of the current timed state (0 in 'idle', 1 in 'over'). */
export function view(d) {
  const k = d.state === 'over' ? 1 : d.stateLen > 0 ? clamp01((d.clock - d.stateAt) / d.stateLen) : 0;
  return { state: d.state, k, toll: d.state === 'toll' ? d.toll : 0, tier: d.tier, ring: ringView(d), figure: figure(d), volley: volleyView(d),
    hand: { pose: d.hand, k: clamp01((d.clock - d.handAt) / DUEL.handMove) }, bluff: d.lie, result: d.result, button: RUNNING.includes(d.state) && d.t ? 'draw' : 'shhh', frozen: !!(d.plan?.froze && (RUNNING.includes(d.state) || d.state === 'volley')) };
}
