// The playable librarians: courier (today's, unchanged), the Cat, the Janitor, the Archivist and the Deputy. Pure rules (no DOM), unit-tested in
// test/librarians.test.js. main.js connects it: applyLibrarian() on the run's stats, newLibrarian() per room, stepLibrarian()
// every frame (act on its events), tryHurl() before a throw, and the rescue functions for the trapped librarian.
// The art (src/art/librarians.js, librarians-2.js) draws from artState(); its reach numbers must stay equal to the ones here.
// The Deputy's duel is src/small-duel.js; the functions near the end of this file are all main.js needs of it.
import { specialRoom } from './story.js';
import { Rng, TAU, angleDiff, hashString } from './util.js';
import { baseStats } from './upgrades.js';
import { bookById, chapterOf } from './books.js';
import { SMALL, strongest, createSmallDuel, stepSmallDuel, tapSmallDuel, cancelSmallDuel, running, calmNow, decided, smallView } from './small-duel.js';
import { DUEL } from './duel.js';

/** Every number of the new librarians (the small duel's own are SMALL in small-duel.js). Distances are world px from the player's centre, times are seconds. */
export const TUNE = {
  cat: {
    windup: 0.08, burst: 0.22,          // after a DASH: a crouch, then the hiss. Enemies are scared at the end of the crouch.
    reach: 78,
    cover: 0.27,                        // the Cat can't be hurt from the end of the DASH through the start of the burst
    fleeT: 0.55, push: 265,             // scared enemies walk away this long (and are shoved). Shorter than the DASH recharge: no chain lock
    bossFlinch: 0.25, bossCd: 4,        // bosses only flinch, and not again for bossCd
  },
  janitor: {
    reach: 52, half: 1.0,               // the sweep arc (half angle in radians)
    every: 1.3, sweepT: 0.16,           // one sweep per `every`, pages are caught only during sweepT: the rest get through
    bucket: 4,                          // pages to fill it (level 0-4)
    hurlT: 0.28, release: 0.5,          // the hurl pose; the pages leave at this share of it
    fan: 4, spread: 0.17, damage: 1.2,  // pages thrown back (the bucket's worth), angle between them, damage in multiples of a normal book
  },
  archivist: {
    every: 2.2, max: 6,                 // s of walking between traps (the timer waits while one is laid); the oldest shuts when one more is laid
    layT: 0.35, release: 0.6,           // the laying act; the trap leaves the hands at this share of it (the art's LAY_RELEASE)
    reach: 70,                          // burst radius (the art's TRAP_REACH)
    damage: 4,                          // to each enemy caught, once per SHHH! however many traps touch it, in multiples of a normal book
    ahead: 24, door: 60,                // px in front of the player; px clear of every doorway
    burstT: 0.35, goneT: 0.4,           // how long a burst and a shut book stay drawn
  },
  deputy: {
    charge: 12,                         // beaten enemies for a full meter
  },
};

/** One block per librarian. `hearts` is the base max hearts (extra hearts add to it), `speed` multiplies move speed,
 *  `line` is what the player reads, `book` is the book that hides them, `rule` picks a rule set in RULES. */
export const LIBRARIANS = [
  { id: 'courier', name: 'Book Courier', hearts: 5, speed: 1, line: 'Steady and reliable.', book: null, rule: null },
  { id: 'cat', name: 'The Cat', hearts: 3, speed: 1.12, line: 'Faster. DASH ends in a hiss that scares enemies off.', book: 'nightshift', rule: 'hiss' },
  { id: 'janitor', name: 'The Janitor', hearts: 5, speed: 0.95, line: 'Mops pages out of the air and throws them back.', book: 'sunken', rule: 'mop' },
  { id: 'archivist', name: 'The Archivist', hearts: 5, speed: 1, line: 'Lays traps. SHHH! sets them all off.', book: 'horror', rule: 'traps' },
  { id: 'deputy', name: 'The Deputy', hearts: 5, speed: 1, line: 'Calls one enemy to a duel, in any book.', book: 'western', rule: 'duel' },
];
export const librarianById = (id) => LIBRARIANS.find((l) => l.id === id) || LIBRARIANS[0];

/** Who works this run: endless is always the courier; a story run takes the pick only if that librarian has been rescued. */
export function tonight(pick, mode, rescued = []) {
  return mode === 'story' && rescued.includes(pick) && librarianById(pick).id === pick ? pick : 'courier';
}

/** Who can be picked: those found, or in tester mode everyone, without their being saved as found. */
export const roster = (found = [], tester = false) => (tester ? LIBRARIANS.map((l) => l.id) : found);
/** The save after a pick. A tester's pick is never saved, so the save reads as before once tester mode is off. */
export const savePick = (progress, id, tester = false) => (tester ? progress : { ...progress, books: { ...progress.books, who: id } });

/** Change a fresh stats object (baseStats()) for this librarian, before Renovations and kits. The courier changes nothing. */
export function applyLibrarian(stats, id) {
  const l = librarianById(id), hearts = l.hearts - baseStats().maxHp;
  if (hearts) stats.maxHp = Math.max(1, stats.maxHp + hearts);
  if (l.speed !== 1) stats.speed *= l.speed;
  return stats;
}

// ---------------------------------------------------------------- state
/** Seconds each one-off act lasts (for the art's progress). `run` and `idle` loop. */
export const ACT_TIME = { throw: 0.3, dash: 0.17, shush: 0.35, hurt: 0.3, down: 0.8, cheer: 0.8, run: 0.5, idle: 2 };

/** A fresh state per room (traps and a duel end with the room). `seed` only matters to the Deputy's stare. */
export function newLibrarian(id, seed = 0) {
  const l = librarianById(id);
  return {
    id: l.id, rule: l.rule, t: 0, moving: false, wasDashing: false,
    acts: {},                                      // act name -> seconds since it started
    hissT: -1, hissed: false, cover: 0, bossCd: 0,  // Cat
    bucket: 0, mopCd: 0, sweepT: -1, angle: 0, hurlT: -1, hurled: false, hurlAim: 0,   // Janitor
    traps: [], walked: 0, laying: null,            // Archivist: traps oldest first; laying = the one still in the hands
    charge: 0, duel: null, rng: new Rng(hashString(`deputy:${seed}`)),   // Deputy
  };
}

const RULES = {
  hiss: {
    step(s, dt, env, dashEnded, ev) {
      const c = TUNE.cat;
      s.bossCd = Math.max(0, s.bossCd - dt);
      s.cover = Math.max(0, s.cover - dt);
      if (env.dashing) { s.hissT = -1; return; }     // a new DASH cancels the hiss in progress; it hisses when that one ends
      if (dashEnded) { s.hissT = 0; s.hissed = false; s.cover = c.cover; ev.push({ type: 'hissStart', cover: c.cover }); }
      else if (s.hissT >= 0) s.hissT += dt;
      if (s.hissT < 0) return;
      if (!s.hissed && s.hissT >= c.windup) {
        s.hissed = true;
        const scared = [], flinched = [];
        for (const e of env.enemies || []) {
          if (e.dead || e.under) continue;
          const dx = e.x - env.x, dy = e.y - env.y, d = Math.hypot(dx, dy) || 1;
          if (d >= c.reach + (e.r || 0)) continue;
          if (e.type === 'boss') { if (s.bossCd <= 0) flinched.push({ e, t: c.bossFlinch }); }
          else scared.push({ e, t: c.fleeT, vx: (dx / d) * c.push, vy: (dy / d) * c.push });
        }
        if (flinched.length) s.bossCd = c.bossCd;
        ev.push({ type: 'hiss', x: env.x, y: env.y, reach: c.reach, scared, flinched });
      }
      if (s.hissT >= c.windup + c.burst) s.hissT = -1;
    },
  },
  traps: {
    step(s, dt, env, dashEnded, ev) {
      const a = TUNE.archivist;
      for (const tr of s.traps) if (tr.state === 'burst' || tr.state === 'gone') tr.age += dt;
      s.traps = s.traps.filter((tr) => !(tr.state === 'burst' && tr.age >= a.burstT) && !(tr.state === 'gone' && tr.age >= a.goneT));
      if (s.laying) layStep(s, dt, env, ev);
      else if (s.moving && !env.dashing && !env.down) {
        s.walked += dt;
        const spot = s.walked >= a.every && !env.shushed && trapPlace(env);
        if (spot) {
          s.walked = 0;
          s.laying = { x: spot.x, y: spot.y, state: 'lay', t: 0, age: 0, placed: false };
          s.traps.push(s.laying);
          s.acts.lay = 0;
        }
      }
      if (env.shushed) burst(s, env, ev);
    },
  },
  duel: {
    step(s, dt, env, dashEnded, ev) {
      const full = TUNE.deputy.charge;
      if (!s.duel) {   // no charge from kills made while a duel runs
        const was = s.charge;
        s.charge = Math.min(full, s.charge + (env.beaten || 0));
        if (was < full && s.charge === full) ev.push({ type: 'duelReady' });
        return;
      }
      if ((env.bigDuel || env.down) && !decided(s.duel)) return void cancelDuel(s, ev);   // a clean draw already made still lands
      ev.push(...stepSmallDuel(s.duel, dt));
      settle(s, ev);
    },
  },
  mop: {
    step(s, dt, env, dashEnded, ev) {
      const j = TUNE.janitor, pages = env.pages || [];
      s.mopCd = Math.max(0, s.mopCd - dt);
      if (s.hurlT >= 0) {
        s.hurlT += dt;
        if (!s.hurled && s.hurlT >= j.hurlT * j.release) {
          s.hurled = true;
          const angles = Array.from({ length: j.fan }, (_, i) => s.hurlAim + (i - (j.fan - 1) / 2) * j.spread);
          ev.push({ type: 'hurl', x: env.x, y: env.y, angles, damage: j.damage });
        }
        if (s.hurlT >= j.hurlT) s.hurlT = -1;
      }
      if (s.sweepT >= 0) { s.sweepT += dt; if (s.sweepT > j.sweepT) s.sweepT = -1; }
      if (s.sweepT < 0 && s.mopCd <= 0 && s.hurlT < 0) {
        let best = null, bd = Infinity;
        for (const h of pages) {
          const d = Math.hypot(h.x - env.x, h.y - env.y);
          if (d <= j.reach && d < bd) { bd = d; best = h; }
        }
        if (best) { s.sweepT = 0; s.mopCd = j.every; s.angle = Math.atan2(best.y - env.y, best.x - env.x); ev.push({ type: 'sweepStart', angle: s.angle }); }
      }
      if (s.sweepT < 0) return;
      const swept = pages.filter((h) => {
        const dx = h.x - env.x, dy = h.y - env.y;
        return Math.hypot(dx, dy) <= j.reach && Math.abs(angleDiff(s.angle, Math.atan2(dy, dx))) <= j.half;
      });
      if (!swept.length) return;
      const was = s.bucket;
      s.bucket = Math.min(j.bucket, s.bucket + swept.length);
      ev.push({ type: 'sweep', pages: swept, level: s.bucket });
      if (was < j.bucket && s.bucket === j.bucket) ev.push({ type: 'bucketFull' });
    },
  },
};

/** Where the hands put a trap down: just in front, else underfoot. Null = no floor here that is clear of the doors. */
function trapPlace(env) {
  const a = TUNE.archivist, free = env.free || (() => true);
  const ok = (p) => free(p.x, p.y) && !(env.doors || []).some((d) => Math.hypot(p.x - d.x, p.y - d.y) < a.door);
  const ahead = env.aim === undefined ? null : { x: env.x + Math.cos(env.aim) * a.ahead, y: env.y + Math.sin(env.aim) * a.ahead };
  return ahead && ok(ahead) ? ahead : ok(env) ? { x: env.x, y: env.y } : null;
}

/** The trap follows the hands until the release, is put down there, and is armed when the act ends. */
function layStep(s, dt, env, ev) {
  const a = TUNE.archivist, tr = s.laying;
  tr.t += dt;
  if (!tr.placed) {
    const spot = trapPlace(env);
    if (spot) { tr.x = spot.x; tr.y = spot.y; }
    if (tr.t >= a.layT * a.release) {   // if nothing is free now, it stays at the last good spot
      tr.placed = true;
      const armed = s.traps.filter((o) => o.state === 'armed');
      if (armed.length >= a.max) { armed[0].state = 'gone'; armed[0].age = 0; ev.push({ type: 'trapShut', x: armed[0].x, y: armed[0].y }); }
      ev.push({ type: 'trapLaid', x: tr.x, y: tr.y });
    }
  }
  if (tr.t >= a.layT) { tr.state = 'armed'; s.laying = null; }
}

/** SHHH!: every trap goes off, the one still in the hands too. */
function burst(s, env, ev) {
  const a = TUNE.archivist, set = s.traps.filter((tr) => tr.state === 'armed' || tr.state === 'lay');
  s.laying = null;
  delete s.acts.lay;
  if (!set.length) return;
  for (const tr of set) { tr.state = 'burst'; tr.age = 0; }
  const hits = (env.enemies || []).filter((e) => !e.dead && !e.under && set.some((tr) => Math.hypot(e.x - tr.x, e.y - tr.y) <= a.reach + (e.r || 0)))
    .map((e) => ({ e, damage: a.damage }));
  ev.push({ type: 'trapBurst', traps: set.map((tr) => ({ x: tr.x, y: tr.y })), reach: a.reach, hits });
}

/** After the duel moved: spend or give back the charge, and drop it once it is over. */
function settle(s, ev) {
  if (!s.duel || running(s.duel)) return;
  if (!decided(s.duel)) s.charge = TUNE.deputy.charge;
  s.duel = null;
  ev.push({ type: 'duelEnd' });
}

/**
 * Advance one frame. `env` (all optional except x, y):
 *   x, y       the player
 *   moving, dashing (player.dashT > 0)
 *   threw, shushed, hurt, down, cheer   true on the frame it happened (down may stay true)
 *   enemies    live list ({x, y, r, type, dead, under; the duel also reads hp, maxHp, elite, gunslinger}); pages = enemy pages in the air ({x, y})
 *   Archivist: aim (radians), free(x, y) = real floor, doors [{x, y}]
 *   Deputy:    beaten = enemies beaten since the last frame; bigDuel = true while The Western's duel runs or can be called
 * Returns events; `e` and `pages` are the caller's own objects:
 *   {type:'hissStart', cover}                  give the player `cover` s of invulnerability
 *   {type:'hiss', x, y, reach, scared:[{e, t, vx, vy}], flinched:[{e, t}]}
 *        scared: shove by vx, vy, walk away from the player for t s, and drop the wind-up (ring / shot timers restart)
 *        flinched (bosses): a t s flinch only; keep its attack timers
 *   {type:'sweepStart', angle} {type:'sweep', pages, level}   remove these pages at once (a page left in the list counts again)
 *   {type:'bucketFull'}
 *   {type:'hurl', x, y, angles, damage}        throw one page per angle, each doing `damage` x a normal book
 *   {type:'trapLaid', x, y} {type:'trapShut', x, y}
 *   {type:'trapBurst', traps, reach, hits:[{e, damage}]}   hurt each `e` by `damage` x a normal book; never the player
 *   {type:'duelReady'} {type:'duelStart', e}   duelStart (from holdDuel): stop the auto-throw
 *   {type:'duelCue', cue:'stare'|'ring'|'now'|'hand'|'abort'}   for sounds
 *   {type:'duelResult', result:'clean'|'early'|'late', e}
 *   {type:'duelClean', e, elite, damage}       take `damage` health from `e` (an ordinary enemy: all of it), no one else
 *   {type:'duelShot', e, damage, flight, dodgeable}   a missed draw: `e` fires; it lands after `flight` s unless DASHed
 *   {type:'duelEnd'}                           resume the auto-throw
 */
export function stepLibrarian(s, dt, env) {
  const ev = [];
  s.t += dt;
  s.moving = !!env.moving;
  for (const k in s.acts) { s.acts[k] += dt; if (k !== 'down' && s.acts[k] >= ACT_TIME[k]) delete s.acts[k]; }
  const dashStarted = !!env.dashing && !s.wasDashing, dashEnded = !env.dashing && s.wasDashing;
  s.wasDashing = !!env.dashing;
  if (dashStarted) s.acts.dash = 0;
  if (dashEnded) delete s.acts.dash;
  if (env.threw && s.hurlT < 0) s.acts.throw = 0;
  if (env.shushed) s.acts.shush = 0;
  if ('lay' in s.acts && (env.hurt || env.down)) delete s.acts.lay;   // the pose only: the trap is still laid
  if (env.hurt) s.acts.hurt = 0;
  if (env.cheer) s.acts.cheer = 0;
  if (env.down) s.acts.down ??= 0; else delete s.acts.down;
  if (s.rule) RULES[s.rule].step(s, dt, env, dashEnded, ev);
  return ev;
}

/** Janitor: call when a throw is due, BEFORE throwing. true = the bucket was full and this throw is the hurl (skip the normal one). */
export function tryHurl(s, aim) {
  if (s.rule !== 'mop' || s.bucket < TUNE.janitor.bucket || s.hurlT >= 0) return false;
  s.bucket = 0; s.hurlT = 0; s.hurled = false; s.hurlAim = aim; s.sweepT = -1;
  delete s.acts.throw;
  return true;
}

// ---------------------------------------------------------------- the Deputy's small duel
/** Can SHHH! be held to call a duel now? `env` as for stepLibrarian. */
export function canDuel(s, env) {
  return s.rule === 'duel' && !s.duel && s.charge >= TUNE.deputy.charge && !env.bigDuel && !env.down && !env.stunned && !!strongest(env.enemies, env);
}

/**
 * Call every frame while SHHH! is held, with the seconds held so far: { k: 0..1 for the button, events }. As in The Western, while
 * canDuel() SHHH! acts on release: a tap is the normal SHHH!; once k reaches 1 the duel is called and that release must do nothing.
 */
export function holdDuel(s, held, env) {
  if (!canDuel(s, env)) return { k: 0, events: [] };
  const k = Math.min(1, Math.max(0, held / DUEL.callHold));
  if (k < 1) return { k, events: [] };
  const e = strongest(env.enemies, env);
  s.duel = createSmallDuel(s.rng, e, env.noise);
  s.charge = 0;
  return { k, events: [{ type: 'duelStart', e }] };
}

/** The DRAW / SHHH! button was pressed `since` s after the last stepLibrarian(). used = false: an ordinary SHHH!. */
export function tapDuel(s, since) {
  if (!s.duel) return { used: false, events: [] };
  return tapSmallDuel(s.duel, since);
}

/** Leave the duel (the room or run ends, The Western's duel starts). The charge comes back if nothing was decided. */
export function cancelDuel(s, ev = []) {
  if (s.duel) { cancelSmallDuel(s.duel); settle(s, ev); }
  return ev;
}

/** What the game holds back right now: { running, pace (multiply enemy speed), noSpawn, noShoot, noThrow }. */
export function duelCalm(s) {
  const on = !!s.duel && calmNow(s.duel);
  return { running: on, pace: on ? SMALL.pace : 1, noSpawn: on, noShoot: on, noThrow: on };
}

/** The ring, hand and duellist to draw (see smallView in small-duel.js), or null. */
export const duelView = (s) => smallView(s.duel);

/**
 * What the art draws: { name, k (0..1), level (bucket 0-4), fill (0..1), angle (sweep direction), reach, half, charge, traps }.
 * name: idle run throw dash hiss-windup hiss sweep hurl lay call stare draw shush hurt down cheer. reach/half are the real ones.
 * charge = the duel meter 0..1 (drawDuelReady). traps = [{x, y, state: 'lay'|'armed'|'burst'|'gone', k, r}] (drawTrap, drawTrapTop).
 */
export function librarianState(s) {
  const c = TUNE.cat, j = TUNE.janitor, t = TUNE.archivist, d = duelView(s), a = s.acts, one = (name) => [name, Math.min(1, a[name] / ACT_TIME[name])];
  const [name, k] = 'down' in a ? one('down') : 'cheer' in a ? one('cheer') : 'hurt' in a ? one('hurt')
    : s.hurlT >= 0 ? ['hurl', Math.min(1, s.hurlT / j.hurlT)]
    : 'dash' in a ? one('dash')
    : s.hissT >= 0 ? (s.hissed ? ['hiss', Math.min(1, Math.max(0, s.hissT - c.windup) / c.burst)] : ['hiss-windup', Math.min(1, s.hissT / c.windup)])
    : 'shush' in a ? one('shush')
    : s.sweepT >= 0 ? ['sweep', Math.min(1, s.sweepT / j.sweepT)]
    : d ? [d.phase, d.k]
    : s.laying ? ['lay', Math.min(1, s.laying.t / t.layT)]
    : 'throw' in a ? one('throw')
    : s.moving ? ['run', (s.t / ACT_TIME.run) % 1] : ['idle', (s.t / ACT_TIME.idle) % 1];
  return {
    name, k, level: s.bucket, fill: s.bucket / j.bucket, angle: s.angle,
    reach: { hiss: c.reach, mop: j.reach, traps: t.reach, duel: SMALL.reach }[s.rule] || 0, half: s.rule === 'mop' ? j.half : 0,
    charge: s.rule === 'duel' ? s.charge / TUNE.deputy.charge : 0,
    traps: s.traps.map((tr) => ({
      x: tr.x, y: tr.y, state: tr.state, r: t.reach,
      k: tr.state === 'lay' ? Math.min(1, tr.t / t.layT) : tr.state === 'burst' ? Math.min(1, tr.age / t.burstT) : tr.state === 'gone' ? Math.min(1, tr.age / t.goneT) : 0,
    })),
  };
}

/** librarianState() in the words of the art's contract: one `hiss` act (burst at k = 0.5), `shhh` for shush, null for idle / run / throw.
 *  The Archivist and the Deputy (librarians-2.js) take the state's own names, throw and shush included. */
export function artState(s) {
  const st = librarianState(s);
  if (s.rule === 'traps' || s.rule === 'duel') return { act: st.name === 'idle' || st.name === 'run' ? null : st.name, k: st.k, fill: st.fill, reach: st.reach, half: st.half };
  const act = st.name === 'hiss-windup' || st.name === 'hiss' ? 'hiss' : st.name === 'shush' ? 'shhh' : st.name === 'idle' || st.name === 'run' || st.name === 'throw' ? null : st.name;
  const k = st.name === 'hiss-windup' ? st.k / 2 : st.name === 'hiss' ? 0.5 + st.k / 2 : st.k;
  return { act, k, fill: st.fill, reach: st.reach, half: st.half };
}

// ---------------------------------------------------------------- rescue
export const RESCUE = {
  fromChapter: 2,      // the book's first chapter never holds one (chapter 1 of Night Shift is the tutorial)
  firstRoom: 2,        // nor a wing's first room
  door: 140,           // px clear of every doorway
  player: 200,         // px clear of where the player starts
  edge: 70,            // px clear of the walls
};

/**
 * Which room of this run holds a trapped librarian: { id, room } or null. Seeded: same run seed + wing = same room.
 * `kinds` = the wing's room kinds in order ('normal' | 'elite' | 'boss'); `rescued` = progress.books.librarians.
 */
export function planRescue(runSeed, wing, kinds, rescued = []) {
  const chapter = chapterOf(wing);
  if (!chapter || chapter < RESCUE.fromChapter) return null;
  const who = LIBRARIANS.find((l) => l.book && !rescued.includes(l.id) && bookById(l.book)?.main.includes(wing));
  if (!who) return null;
  const rooms = kinds.map((kind, i) => ({ kind, room: i + 1 })).filter((r) => r.kind !== 'boss' && r.room >= RESCUE.firstRoom);
  if (!rooms.length) return null;
  const rng = new Rng(hashString(`rescue:${runSeed}:${wing}`)), room = rng.pick(rooms).room, special = specialRoom(wing);
  if (room !== special) return { id: who.id, room };
  const rest = rooms.filter((r) => r.room !== special);   // never two goals at once: only a pick of the special room is drawn again
  return rest.length ? { id: who.id, room: rng.pick(rest).room } : null;
}

/**
 * Where they stand: a seeded free spot away from the doors, the walls and the player. `free(x, y)` = walkable floor.
 * If the room is too tight for the distances, the free spot farthest from the doors and player is used; null if nothing is free.
 */
export function rescueSpot(runSeed, { W, H, free, doors = [], player }) {
  const rng = new Rng(hashString(`spot:${runSeed}`)), m = RESCUE.edge;
  let best = null, bs = -Infinity;
  for (let i = 0; i < 200; i++) {
    const p = { x: m + rng.next() * (W - 2 * m), y: m + rng.next() * (H - 2 * m) };
    if (!free(p.x, p.y) || p.y < H * 0.22 || (p.x > W * 0.78 && p.y > H * 0.55)) continue;   // not under the top HUD or the DASH and SHHH! buttons
    let slack = player ? Math.hypot(p.x - player.x, p.y - player.y) - RESCUE.player : Infinity;
    for (const d of doors) slack = Math.min(slack, Math.hypot(p.x - d.x, p.y - d.y) - RESCUE.door);
    if (slack >= 0) return p;
    if (slack > bs) { bs = slack; best = p; }
  }
  return best;
}

/** The room was cleared: [{type:'rescued', id}] once, if it held someone. Save it at once (addLibrarian), so a later loss keeps them. */
export function rescueCleared(plan, room) {
  if (!plan || plan.freed || room !== plan.room) return [];
  plan.freed = true;
  return [{ type: 'rescued', id: plan.id }];
}
