// The story run that waits on this device (v2.0.1): "Continue" goes back to the room you were in.
// Written at the start of each story room, never of a fight's progress: the only things a fight changes here are hearts and
// revives, and only downwards, so closing the app can't retry anything. No DOM; storage is localStorage, and a blocked or
// broken store never breaks play. Unit-tested in test/saved-run.test.js.
import { baseStats, byId } from './upgrades.js';
import { WINGS, roomsIn } from './story.js';
import { newCounters } from './runlog.js';
import { newNoise } from './noise.js';

export const RUN_SAVE_KEY = 'overdue.run.v1';

/** Numbers of `game` that travel with the run (all plain values, lists or small objects). */
export const GAME_FIELDS = ['who', 'score', 'kills', 'bestCombo', 'playTime', 'owned', 'picks', 'renews', 'banishes', 'cards', 'flags', 'kit',
  'fines', 'paid', 'fineRate', 'snack', 'door', 'doorLog', 'prevEvent', 'eventLog', 'pageFound'];

let current = null;   // the save of the run being played, when it owns the slot (a story run outside tester mode)

const store = (fn) => { try { return fn(); } catch { return null; } };
const write = () => store(() => localStorage.setItem(RUN_SAVE_KEY, JSON.stringify(current)));

/** The start of a room. `s` = { wing, room, seed, rng, game, stats, player, noise, counters }. */
export function saveRoom(s) {
  const game = {};
  for (const k of GAME_FIELDS) game[k] = s.game[k];
  const counters = {};
  for (const [k, v] of Object.entries(s.counters)) counters[k] = ArrayBuffer.isView(v) ? Array.from(v) : v;
  // A copy, not the live objects: a later write (a hit, fines banked) must not carry the fight's progress, like its loudness, into the save.
  current = JSON.parse(JSON.stringify({ v: 1, wing: s.wing, room: s.room, seed: s.seed, rng: s.rng, hp: s.player.hp, revives: s.player.revives, throws: s.player.throws,
    stats: s.stats, game, banished: [...s.game.banished], noise: s.noise, counters }));
  write();
}
/** A hit: at most this one write. Hearts only go down; a used revive stays used (and leaves you the hearts it gave). */
export function saveHit(hp, revives, revived = false) {
  if (!current) return;
  current.hp = revived ? hp : Math.min(current.hp, hp);
  current.revives = revives;
  write();
}
/** Fines were banked: a replayed room must pay only what is above this. */
export function savePaid(paid) {
  if (!current || current.game.paid === paid) return;
  current.game.paid = paid;
  write();
}
/** Is the run being played the one that would wait? */
export const owns = () => !!current;
/** This run stops owning the slot; what is stored stays (an endless or tester shift starts). */
export function letGo() { current = null; }
/** The run being played is over (death, chapter cleared, quit). A run that owns nothing leaves the waiting one alone. */
export function endSavedRun() { if (current) dropSavedRun(); }
/** Whatever waits is gone (a new story run, Reset progress, a restored backup). */
export function dropSavedRun() { current = null; store(() => localStorage.removeItem(RUN_SAVE_KEY)); }

const int = (v, lo, hi = Number.MAX_SAFE_INTEGER) => Number.isInteger(v) && v >= lo && v <= hi;
const num = (v, lo = 0) => Number.isFinite(v) && v >= lo;
const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** Is this a save the game can use? `open(wing)` and `knownWho(id)` come from the caller's progress. */
export function validRun(r, { open = () => true, knownWho = () => true } = {}) {
  if (!obj(r) || r.v !== 1 || !int(r.wing, 1, WINGS.length) || !open(r.wing) || !int(r.room, 1, roomsIn(r.wing))) return false;
  const g = r.game;
  if (!obj(g) || !obj(r.stats) || !obj(r.noise) || !obj(r.counters) || !int(r.seed, 0) || !int(r.rng, 0) || !int(r.revives, 0, 99)) return false;
  if (!num(r.stats.maxHp, 1) || !num(r.hp, 0.25) || r.hp > 999 || !knownWho(g.who)) return false;
  if (!obj(g.owned) || !Object.entries(g.owned).every(([id, lvl]) => byId(id) && int(lvl, 1, 9))) return false;
  if (![g.picks, g.doorLog, g.eventLog, r.banished].every(Array.isArray)) return false;
  if (!['score', 'kills', 'playTime', 'fines', 'paid', 'renews', 'banishes', 'cards'].every((k) => num(g[k])) || !num(g.fineRate, 1) || !obj(g.flags)) return false;
  return Object.entries(baseStats()).every(([k, v]) => r.stats[k] === undefined || typeof r.stats[k] === typeof v);
}

/** The waiting run, or null. A broken, older or unknown one is removed without a word. */
export function waitingRun(check) {
  const raw = store(() => localStorage.getItem(RUN_SAVE_KEY));
  if (!raw) return null;
  let r = null;
  try { r = JSON.parse(raw); } catch { /* broken */ }
  if (validRun(r, check)) return r;
  store(() => localStorage.removeItem(RUN_SAVE_KEY));
  return null;
}

/** The saved stats and counters, over fresh ones so a field a later version adds is there. */
export const statsOf = (r) => Object.assign(baseStats(), r.stats);
export const noiseOf = (r) => { const s = newNoise(); for (const k in s) if (Number.isFinite(r.noise[k])) s[k] = r.noise[k]; return s; };
/** A run that waited since before 2.3.0 can hold a bonus that was never paid: it is paid now. */
export const owedOf = (r) => Math.max(0, Math.round(Number(r.noise.pot) || 0));
export function countersOf(r) {
  const c = newCounters();
  for (const [k, v] of Object.entries(r.counters)) if (k in c) c[k] = ArrayBuffer.isView(c[k]) ? c[k].constructor.from(v) : v;
  return c;
}
