// The Deputy's small duel: one enemy, no bell, no bluff. Pure module (no DOM), unit-tested in test/librarians.test.js.
// The clock, the ring, the clean window, the late settle and tap()'s late-frame correction are src/duel.js's own: this file only
// lays out a shorter duel on a duel.js state and renames its events. src/librarians.js holds the charge meter and calls this.
import { DUEL, createDuel, step, tap, view, tierFor } from './duel.js';

export const SMALL = {
  call: 0.45,             // the arm comes out and YOU! pops in; then the stare
  stare: [0.3, 0.6],      // s, random. With the ring from duel.js the whole duel is 3 s or less from call to result
  reach: 260,             // px: who can be called
  elite: 0.7,             // share of an elite's max health a clean draw takes (never its last point)
  pace: 0.5,              // the others' speed while the duel runs
};

const PHASE = { stepOut: 'call', stare: 'stare', ring: 'stare', now: 'stare', volley: 'draw', result: 'draw' };

/** The strongest ordinary enemy in reach: an elite first, then the most health, then the nearest. Never a boss or the gunslinger. */
export function strongest(enemies = [], from, reach = SMALL.reach) {
  const d = (e) => Math.hypot(e.x - from.x, e.y - from.y);
  return enemies.filter((e) => !e.dead && !e.under && e.type !== 'boss' && !e.gunslinger && d(e) <= reach + (e.r || 0))
    .sort((a, b) => !!b.elite - !!a.elite || (b.hp || 0) - (a.hp || 0) || d(a) - d(b))[0] || null;
}

/** A running duel against enemy `target`. `rng` (util.js Rng) sets the stare; `noise` 0..1 sets the tier, as in The Western. */
export function createSmallDuel(rng, target, noise = 0) {
  const d = createDuel(0, 1), tier = tierFor(noise), T = DUEL.ring[tier];
  const stareAt = SMALL.call, ringAt = stareAt + rng.float(SMALL.stare[0], SMALL.stare[1]), perfectAt = ringAt + T, openAt = perfectAt - DUEL.lag[tier] / 2;
  Object.assign(d, {
    tier, state: 'stepOut', stateAt: 0, stateLen: SMALL.call, toll: DUEL.tolls, plan: { bluff: 0, frozen: false, froze: false }, target: 1,
    t: { swapAt: 0, stareAt, ringAt, T, lie: null, openAt, perfectAt, lateAt: openAt + DUEL.lag[tier] },
  });
  return { d, e: target };
}

/** duel.js events as the small duel's own. Freezing, throws, noise and coins are The Western's and are dropped. */
function translate(s, events, out) {
  for (const v of events) {
    if (v.type === 'result') {
      out.push({ type: 'duelResult', result: v.result, e: s.e });
      if (v.result === 'early') out.push({ type: 'duelShot', e: s.e, ...DUEL.shot, dodgeable: true });   // The Western only shoots on 'late'; here any miss is one hit
    } else if (v.type === 'shot') {
      const elite = !!s.e.elite, max = s.e.maxHp || s.e.hp;
      out.push({ type: 'duelClean', e: s.e, elite, damage: elite ? Math.max(0, Math.min(s.e.hp - 1, Math.round(max * SMALL.elite))) : s.e.hp });
    } else if (v.type === 'enemyShot') out.push({ type: 'duelShot', e: s.e, damage: v.damage, flight: v.flight, dodgeable: v.dodgeable });
    else if (v.type === 'stare' || v.type === 'ring' || v.type === 'now' || v.type === 'hand' || v.type === 'abort') out.push({ ...v, type: 'duelCue', cue: v.type });
  }
  return out;
}

const env = (s, down) => ({ enemies: 1, playerDown: down, gunslingerAlive: !s.e.dead, noise: 0, targets: [{ id: 1, x: s.e.x, y: s.e.y }], player: { x: 0, y: 0 } });
export const running = (s) => s.d.state !== 'over' && s.d.state !== 'idle';
/** True until the result (and a clean draw's one shot): the room is calm. The result card is not part of it. */
export const calmNow = (s) => running(s) && s.d.state !== 'result';
/** The duel was decided, so the charge is spent; an abort before that gives it back. */
export const decided = (s) => s.d.result !== null;

export function stepSmallDuel(s, dt, { down = false } = {}) {
  return translate(s, step(s.d, dt, env(s, down)), []);
}

/** DRAW was pressed `since` s after the last step. used = false: no duel to press into, so it is an ordinary SHHH!. */
export function tapSmallDuel(s, since = 0) {
  if (!running(s) || s.d.state === 'result') return { used: false, events: [] };
  const r = tap(s.d, since, env(s, false));
  return { used: r.used, events: translate(s, r.events, []) };
}

export function cancelSmallDuel(s) {
  s.d.state = 'over';
}

/**
 * What the art draws, or null. phase 'call' | 'stare' | 'draw' is the Deputy's act; figure is drawDuelist()'s state;
 * ring / hand are duel.js's view (drawDuelRing, drawHandClose); shot = the one book's flight 0..1; button 'draw' | 'shhh'.
 */
export function smallView(s) {
  if (!s || !running(s)) return null;
  const v = view(s.d);
  const figure = v.state === 'now' ? 'twitch' : v.state === 'volley' ? 'draw' : v.state === 'result' ? (v.result === 'clean' ? 'beaten' : 'draw') : 'stare';
  return { e: s.e, state: v.state, phase: PHASE[v.state], k: v.k, ring: v.ring, hand: v.hand, figure, result: v.result, shot: v.volley?.next?.k ?? null, button: v.button };
}
