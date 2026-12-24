// The playable librarians (src/librarians.js, src/small-duel.js): pure rules, no DOM. `LIB_BALANCE=1 node --test test/librarians.test.js`
// also plays the balance comparison (200 seeded rooms per librarian in a simplified room; a few seconds).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const DT = 1 / 60;
let L, U, BP, S, W;
test.before(async () => {
  [L, U, BP, S, W] = await Promise.all(['librarians', 'upgrades', 'book-progress', 'story', 'waves'].map((m) => import(`../src/${m}.js`)));
});

/** Step for `secs`, collecting every event. */
const run = (s, secs, env) => { const out = []; for (let i = 0; i < Math.round(secs / DT); i++) out.push(...L.stepLibrarian(s, DT, typeof env === 'function' ? env(i) : env)); return out; };
const at = { x: 400, y: 300 };
const dashThen = (s, extra) => { run(s, 0.17, { ...at, dashing: true }); return run(s, 0.5, { ...at, ...extra }); };

test('the courier changes no stat and no rule', () => {
  assert.deepEqual(L.applyLibrarian(U.baseStats(), 'courier'), U.baseStats());
  const s = L.newLibrarian('courier');
  const env = { ...at, enemies: [{ x: 410, y: 300, r: 10 }], pages: [{ x: 420, y: 300 }] };
  assert.deepEqual([...run(s, 0.17, { ...env, dashing: true }), ...run(s, 2, env)], []);
  assert.equal(L.tryHurl(s, 0), false);
});

test('stat changes: the Cat has 3 hearts and is faster, extra hearts add to the 3; the Janitor is a bit slower', () => {
  const cat = L.applyLibrarian(U.baseStats(), 'cat'), jan = L.applyLibrarian(U.baseStats(), 'janitor');
  assert.equal(cat.maxHp, 3);
  assert.ok(cat.speed > U.baseStats().speed * 1.1);
  cat.maxHp += 2;
  assert.equal(cat.maxHp, 5);
  assert.equal(jan.maxHp, 5);
  assert.ok(jan.speed < U.baseStats().speed);
  for (const l of L.LIBRARIANS) assert.equal(L.applyLibrarian(U.baseStats(), l.id).maxHp, l.hearts);
});

test('endless and unrescued picks fall back to the courier', () => {
  assert.equal(L.tonight('cat', 'endless', ['cat']), 'courier');
  assert.equal(L.tonight('cat', 'story', []), 'courier');
  assert.equal(L.tonight('cat', 'story', ['cat']), 'cat');
  assert.equal(L.tonight('nobody', 'story', ['nobody']), 'courier');
});

test('the Cat hisses once at the end of a DASH, scaring only what is near', () => {
  const s = L.newLibrarian('cat');
  const near = { x: 470, y: 300, r: 10, type: 'bunny' }, far = { x: 600, y: 300, r: 10, type: 'bunny' }, sunk = { x: 420, y: 300, r: 10, type: 'eel', under: true };
  const env = { enemies: [near, far, sunk] };
  assert.deepEqual(run(s, 0.17, { ...at, ...env, dashing: true }), [], 'nothing during the dash');
  const ev = run(s, 1, { ...at, ...env });
  assert.deepEqual(ev.map((e) => e.type), ['hissStart', 'hiss']);
  assert.ok(ev[0].cover >= L.TUNE.cat.windup);
  assert.deepEqual(ev[1].scared.map((v) => v.e), [near]);
  assert.ok(ev[1].scared[0].vx > 0, 'pushed away');
  assert.ok(ev[1].scared[0].t > 0);
});

test('bosses only flinch, and not again until the cooldown is over', () => {
  const s = L.newLibrarian('cat'), boss = { x: 440, y: 300, r: 40, type: 'boss' };
  const hiss = () => dashThen(s, { enemies: [boss] }).find((e) => e.type === 'hiss');
  const first = hiss();
  assert.equal(first.scared.length, 0);
  assert.equal(first.flinched.length, 1);
  assert.equal(hiss().flinched.length, 0);
  run(s, L.TUNE.cat.bossCd, at);
  assert.equal(hiss().flinched.length, 1);
});

test('the bucket fills from swept pages, hurls a fan on the next throw, and empties', () => {
  const s = L.newLibrarian('janitor'), j = L.TUNE.janitor;
  assert.equal(L.tryHurl(s, 0), false);
  const levels = [];
  let full = 0;
  for (let i = 0; i < j.bucket; i++) {
    const page = { x: 440, y: 300 };
    let pages = [page];
    const ev = [];
    for (let f = 0; f < (j.every + 0.05) / DT; f++) {   // as in the game: swept pages are removed at once
      const got = L.stepLibrarian(s, DT, { ...at, pages });
      if (got.some((e) => e.type === 'sweep')) pages = [];
      ev.push(...got);
    }
    const sweep = ev.find((e) => e.type === 'sweep');
    assert.deepEqual(sweep.pages, [page]);
    levels.push(sweep.level);
    full += ev.filter((e) => e.type === 'bucketFull').length;
  }
  assert.deepEqual(levels, [1, 2, 3, 4]);
  assert.equal(full, 1);
  assert.equal(L.librarianState(s).fill, 1);
  assert.equal(L.tryHurl(s, 1.2), true);
  assert.equal(s.bucket, 0);
  assert.equal(L.tryHurl(s, 1.2), false);
  const hurls = run(s, 1, at).filter((e) => e.type === 'hurl');
  assert.equal(hurls.length, 1);
  assert.equal(hurls[0].angles.length, j.fan);
  assert.ok(Math.abs(hurls[0].angles.reduce((a, b) => a + b, 0) / j.fan - 1.2) < 1e-9, 'centred on the aim');
});

test('the mop is not a shield: pages outside the arc or between sweeps get through', () => {
  const j = L.TUNE.janitor, s = L.newLibrarian('janitor');
  const front = { x: 430, y: 300 }, behind = { x: 355, y: 300 }, out = { x: 400 + j.reach + 5, y: 300 };
  const ev = run(s, DT, { ...at, pages: [front, behind, out] });
  assert.deepEqual(ev.find((e) => e.type === 'sweep').pages, [front]);

  // a steady stream of pages flying at the Janitor at today's page speed
  const t = L.newLibrarian('janitor');
  let pages = [], sent = 0, through = 0, caught = 0;
  for (let i = 0; i < 60 * 20; i++) {
    if (i % 20 === 0) { pages.push({ x: 600, y: 300 }); sent++; }
    for (const h of pages) h.x -= 150 * DT;
    through += pages.filter((h) => h.x <= 411).length;
    pages = pages.filter((h) => h.x > 411);
    for (const e of L.stepLibrarian(t, DT, { ...at, pages })) if (e.type === 'sweep') { caught += e.pages.length; pages = pages.filter((h) => !e.pages.includes(h)); }
  }
  assert.ok(caught > 0 && through > 0, `caught ${caught}, through ${through} of ${sent}`);
  assert.ok(through / sent > 0.3);
});

test('state for the art: names, progress 0-1, and the real reach', () => {
  const s = L.newLibrarian('cat');
  const seen = new Set();
  const look = (env, n = 1) => { for (let i = 0; i < n; i++) { L.stepLibrarian(s, DT, { ...at, ...env }); const st = L.librarianState(s); assert.ok(st.k >= 0 && st.k <= 1, `${st.name} ${st.k}`); seen.add(st.name); } };
  look({}); look({ moving: true }); look({ threw: true }); look({ dashing: true }, 10); look({}, 30); look({ shushed: true }); look({ hurt: true }); look({ cheer: true }); look({ down: true }, 90);
  const j = L.newLibrarian('janitor');
  L.stepLibrarian(j, DT, { ...at, pages: [{ x: 430, y: 300 }] });
  seen.add(L.librarianState(j).name);
  assert.equal(L.librarianState(j).reach, L.TUNE.janitor.reach);
  j.bucket = L.TUNE.janitor.bucket; L.tryHurl(j, 0);
  seen.add(L.librarianState(j).name);
  for (const n of ['idle', 'run', 'throw', 'dash', 'hiss-windup', 'hiss', 'sweep', 'hurl', 'shush', 'hurt', 'down', 'cheer']) assert.ok(seen.has(n), n);
});

test('the art hears one hiss act with the burst at half way', () => {
  const s = L.newLibrarian('cat');
  run(s, 0.17, { ...at, dashing: true });
  let burst = null;
  for (let i = 0; i < 30 && !burst; i++) if (L.stepLibrarian(s, DT, at).some((e) => e.type === 'hiss')) burst = L.artState(s);
  assert.equal(burst.act, 'hiss');
  assert.ok(burst.k >= 0.5 && burst.k < 0.6, `k ${burst.k}`);
});

const kinds = (wing) => Array.from({ length: 7 }, (_, i) => S.roomKind(wing, i + 1));

test('rescue: seeded, only in their book, never the boss room or chapter 1, none once rescued', () => {
  const rooms = new Set();
  for (let seed = 0; seed < 200; seed++) {
    const p = L.planRescue(seed, 2, kinds(2), []);
    assert.equal(p.id, 'cat');
    assert.deepEqual(p, L.planRescue(seed, 2, kinds(2), []));
    assert.ok(p.room >= 2 && kinds(2)[p.room - 1] !== 'boss', `room ${p.room}`);
    rooms.add(p.room);
  }
  assert.ok(rooms.size > 3);
  assert.equal(L.planRescue(1, 13, kinds(13), []).id, 'janitor');
  assert.equal(L.planRescue(1, 1, kinds(1), []), null);
  assert.equal(L.planRescue(1, 11, kinds(11), []), null);
  assert.equal(L.planRescue(1, 3, kinds(3), []), null, 'lost chapter');
  assert.equal(L.planRescue(1, 2, kinds(2), ['cat']), null);
});

test('rescue spot is seeded, on free floor and away from doors and the player', () => {
  const room = { W: 960, H: 540, free: (x, y) => !(x > 400 && x < 500), doors: [{ x: 960, y: 270 }], player: { x: 480, y: 270 } };
  for (let seed = 0; seed < 100; seed++) {
    const p = L.rescueSpot(seed, room);
    assert.deepEqual(p, L.rescueSpot(seed, room));
    assert.ok(room.free(p.x, p.y));
    assert.ok(Math.hypot(p.x - 960, p.y - 270) >= L.RESCUE.door);
    assert.ok(Math.hypot(p.x - 480, p.y - 270) >= L.RESCUE.player);
  }
  assert.equal(L.rescueSpot(1, { ...room, free: () => false }), null);
});

test('clearing the room frees them once, and the save keeps them after a loss', () => {
  const plan = L.planRescue(7, 2, kinds(2), []);
  assert.deepEqual(L.rescueCleared(plan, plan.room + 1), []);
  const ev = L.rescueCleared(plan, plan.room);
  assert.deepEqual(ev, [{ type: 'rescued', id: 'cat' }]);
  assert.deepEqual(L.rescueCleared(plan, plan.room), []);
  let progress = BP.addLibrarian({ unlocked: 2, cleared: [1] }, ev[0].id);   // saved at once; the run is then lost: nothing clears wing 2
  progress = { ...progress, books: BP.normalizeBooks(progress) };
  assert.deepEqual(progress.books.librarians, ['cat']);
  assert.equal(L.planRescue(8, 2, kinds(2), progress.books.librarians), null);
});

// ---------------------------------------------------------------- the Archivist
const walk = (s, secs, extra = {}) => run(s, secs, (i) => ({ x: 100 + i * 2, y: 300, moving: true, ...extra }));
const foe = (x, y, more = {}) => ({ x, y, r: 10, type: 'bunny', hp: 3, maxHp: 3, ...more });

test('the new librarians: hearts, where they hide, lines the choice screen shows, and the art\'s trap numbers', () => {
  assert.equal(L.applyLibrarian(U.baseStats(), 'archivist').maxHp, 5);
  assert.equal(L.applyLibrarian(U.baseStats(), 'deputy').maxHp, 5);
  const art = readFileSync(new URL('../src/art/librarians-2.js', import.meta.url), 'utf8');
  for (const l of L.LIBRARIANS.slice(3)) assert.ok(art.includes(`'${l.id}', {`) && art.includes(`line: '${l.line}', book: '${l.book}'`), l.id);
  assert.ok(art.includes(`TRAP_REACH = ${L.TUNE.archivist.reach}, LAY_RELEASE = ${L.TUNE.archivist.release}`));
  for (let seed = 0; seed < 50; seed++) {
    assert.equal(L.planRescue(seed, 20, kinds(20), []).id, 'archivist');
    assert.equal(L.planRescue(seed, 25, kinds(25), []).id, 'deputy');
  }
  assert.equal(L.planRescue(1, 19, kinds(19), []), null);
  assert.equal(L.planRescue(1, 24, kinds(24), []), null);
});

test('traps: laid while walking only, six at most, and the oldest shuts when a seventh is laid', () => {
  const a = L.TUNE.archivist, s = L.newLibrarian('archivist');
  run(s, 10, at);
  assert.equal(s.traps.length, 0, 'standing still lays nothing');
  const ev = walk(s, (a.every + a.layT) * a.max + 1, { enemies: [foe(100, 300)] });
  const laid = ev.filter((e) => e.type === 'trapLaid');
  assert.equal(laid.length, a.max);
  assert.deepEqual([...new Set(ev.map((e) => e.type))], ['trapLaid'], 'a trap never hurts by itself');
  const first = { x: s.traps[0].x, y: s.traps[0].y };
  const more = walk(s, a.every + a.layT);
  assert.deepEqual(more.filter((e) => e.type === 'trapShut'), [{ type: 'trapShut', ...first }]);
  assert.equal(s.traps.filter((t) => t.state === 'armed').length, a.max);
});

test('SHHH! sets every trap off at once, in the real radius, and none stays armed', () => {
  const a = L.TUNE.archivist, s = L.newLibrarian('archivist');
  run(s, (a.every + a.layT) * 3 + 0.5, (i) => ({ x: 100 + i * 0.2, y: 300, moving: true }));   // slow: the radii overlap
  const [one, two] = s.traps;
  const inOne = foe(one.x + a.reach + 9, one.y), outside = foe(one.x - a.reach - 11, one.y), inBoth = foe((one.x + two.x) / 2, one.y + 5, { type: 'boss' }), sunk = foe(one.x, one.y, { under: true });
  const ev = L.stepLibrarian(s, DT, { x: one.x, y: one.y, shushed: true, enemies: [inOne, outside, inBoth, sunk] });
  const boom = ev.find((e) => e.type === 'trapBurst');
  assert.equal(boom.traps.length, 3);
  assert.equal(boom.reach, a.reach);
  assert.deepEqual(boom.hits.map((h) => h.e), [inOne, inBoth], 'once each, and never the player');
  assert.equal(boom.hits[0].damage, a.damage);
  assert.ok(s.traps.every((t) => t.state === 'burst'));
  assert.ok(L.librarianState(s).traps.every((t) => t.r === a.reach && t.k >= 0 && t.k <= 1));
  run(s, 1, at);
  assert.equal(s.traps.length, 0);
});

test('a trap still in the hands goes off too', () => {
  const a = L.TUNE.archivist, s = L.newLibrarian('archivist');
  for (let i = 0; i < 400 && !s.laying; i++) walk(s, DT);
  assert.equal(L.librarianState(s).name, 'lay');
  assert.equal(L.artState(s).act, 'lay');
  const ev = L.stepLibrarian(s, DT, { ...at, shushed: true });
  assert.equal(ev.find((e) => e.type === 'trapBurst').traps.length, 1);
  assert.equal(L.artState(s).act, 'shush', 'the new art says shush');
  run(s, a.every, at);
  assert.equal(s.traps.length, 0);
});

test('traps go on real floor only and never on a door', () => {
  const a = L.TUNE.archivist, door = { x: 400, y: 300 }, free = (x, y) => y < 310 && x < 600;
  const s = L.newLibrarian('archivist'), spots = [];
  for (let i = 0; i < 60 * 40; i++) {
    const x = 200 + (i % 500), env = { x, y: 300, moving: true, aim: i % 120 < 60 ? 0 : Math.PI / 2, free, doors: [door] };
    spots.push(...L.stepLibrarian(s, DT, env).filter((e) => e.type === 'trapLaid'));
  }
  assert.ok(spots.length > 8);
  for (const p of spots) assert.ok(free(p.x, p.y) && Math.hypot(p.x - door.x, p.y - door.y) >= a.door, `${p.x} ${p.y}`);
  const none = L.newLibrarian('archivist');
  walk(none, 10, { free: () => false });
  assert.equal(none.traps.length, 0);
});

// ---------------------------------------------------------------- the Deputy
const full = () => { const s = L.newLibrarian('deputy', 1); L.stepLibrarian(s, DT, { ...at, beaten: 99 }); return s; };
const crowd = () => [foe(450, 300), foe(480, 300, { hp: 9, maxHp: 9 }), foe(400, 200, { type: 'boss', hp: 400, maxHp: 400 }), foe(900, 300, { hp: 99 })];
/** Hold SHHH! until the duel is called. */
const callIt = (s, env) => { for (let f = 1; f < 60; f++) { const r = L.holdDuel(s, f * DT, env); if (r.events.length) return r.events; L.stepLibrarian(s, DT, env); } return []; };
/** Press DRAW when the duel's clock reaches `at(t)` (null = never), as a late frame would report it. */
function play(s, env, when) {
  const ev = [], t = s.duel.d.t, press = when && when(t);
  for (let i = 0; i < 600 && s.duel; i++) {
    const d = s.duel.d;
    if (when && d.result === null && d.clock + DT > press) { const r = L.tapDuel(s, press - d.clock); assert.equal(r.used, true); ev.push(...r.events); when = null; }
    ev.push(...L.stepLibrarian(s, DT, env));
  }
  return ev;
}
const mid = (t) => (t.openAt + t.lateAt) / 2;

test('the meter fills with beaten enemies; a tap never calls a duel and a hold calls the strongest ordinary enemy', () => {
  const s = L.newLibrarian('deputy'), env = { ...at, enemies: crowd() };
  assert.equal(L.holdDuel(s, 1, env).events.length, 0, 'empty meter');
  const half = L.stepLibrarian(s, DT, { ...env, beaten: L.TUNE.deputy.charge / 2 });
  assert.equal(L.librarianState(s).charge, 0.5);
  assert.deepEqual([...half, ...L.stepLibrarian(s, DT, { ...env, beaten: 99 })], [{ type: 'duelReady' }]);
  assert.equal(L.canDuel(s, env), true);
  const tapped = L.holdDuel(s, 0.1, env);
  assert.ok(tapped.k > 0 && tapped.k < 1);
  assert.equal(tapped.events.length, 0);
  assert.equal(s.duel, null);
  assert.equal(L.tapDuel(s, 0).used, false, 'the tap is an ordinary SHHH!');
  assert.deepEqual(callIt(s, env), [{ type: 'duelStart', e: env.enemies[1] }]);
  assert.equal(L.librarianState(s).charge, 0);
  assert.equal(L.holdDuel(s, 1, env).events.length, 0);
});

test('never on a boss, never out of reach, never during The Western\'s own duel', () => {
  const s = full(), boss = crowd()[2];
  for (const env of [{ ...at, enemies: [boss] }, { ...at, enemies: [foe(900, 300)] }, { ...at, enemies: crowd(), bigDuel: true }, { ...at, enemies: [] }]) {
    assert.equal(L.canDuel(s, env), false);
    assert.equal(callIt(s, env).length, 0);
  }
  callIt(s, { ...at, enemies: crowd() });
  const ev = L.stepLibrarian(s, DT, { ...at, enemies: crowd(), bigDuel: true });
  assert.ok(ev.some((e) => e.type === 'duelEnd'));
  assert.equal(s.charge, L.TUNE.deputy.charge, 'the charge comes back');
});

test('a clean draw beats only the called enemy; an elite loses most of its health instead', () => {
  for (const elite of [false, true]) {
    const s = full(), e = foe(450, 300, { elite, hp: 20, maxHp: 20 }), env = { ...at, enemies: [e, foe(460, 300)] };
    callIt(s, env);
    const ev = play(s, env, mid);
    assert.equal(ev.find((v) => v.type === 'duelResult').result, 'clean');
    const hit = ev.filter((v) => v.type === 'duelClean');
    assert.equal(hit.length, 1);
    assert.equal(hit[0].e, e);
    assert.equal(hit[0].damage, elite ? 14 : 20);
    assert.equal(ev.filter((v) => v.type === 'duelShot').length, 0);
    assert.equal(ev.at(-1).type, 'duelEnd');
  }
});

test('a clean draw already made still lands if The Western\'s duel starts at once', () => {
  const s = full(), env = { ...at, enemies: crowd() };
  callIt(s, env);
  while (s.duel.d.state !== 'now') L.stepLibrarian(s, DT, env);
  L.tapDuel(s, 0);
  assert.equal(run(s, 0.5, { ...env, bigDuel: true }).filter((e) => e.type === 'duelClean').length, 1);
});

test('early, late and no draw are each one hit, and nothing is beaten', () => {
  for (const [when, result] of [[(t) => t.openAt - 0.2, 'early'], [(t) => t.lateAt + 0.02, 'late'], [null, 'late']]) {
    const s = full(), env = { ...at, enemies: crowd() };
    callIt(s, env);
    const ev = play(s, env, when);
    assert.equal(ev.find((v) => v.type === 'duelResult').result, result);
    const shots = ev.filter((v) => v.type === 'duelShot');
    assert.equal(shots.length, 1, result);
    assert.equal(shots[0].damage, 1);
    assert.equal(ev.filter((v) => v.type === 'duelClean').length, 0);
  }
});

test('the duel is 3 s or less from call to result, and the room is calm only while it runs', () => {
  for (let seed = 0; seed < 100; seed++) {
    for (const noise of [0, 0.4, 0.7, 1]) {
      const s = L.newLibrarian('deputy', seed), env = { ...at, enemies: crowd(), noise };
      L.stepLibrarian(s, DT, { ...env, beaten: 99 });
      assert.equal(L.duelCalm(s).running, false);
      callIt(s, env);
      assert.deepEqual(L.duelCalm(s), { running: true, pace: 0.5, noSpawn: true, noShoot: true, noThrow: true });
      let secs = 0;
      while (s.duel.d.result === null) { L.stepLibrarian(s, DT, env); secs += DT; assert.ok(secs < 4); }
      assert.ok(secs <= 3, `${secs} at noise ${noise}`);
      assert.equal(L.duelCalm(s).running, false);
    }
  }
});

test('the art hears call, stare and draw, and the ring comes from The Western\'s duel', () => {
  const s = full(), env = { ...at, enemies: crowd() };
  callIt(s, env);
  const acts = [], figures = [];
  let ring = false;
  for (let i = 0; i < 400 && s.duel; i++) {
    const v = L.duelView(s);
    acts.push(L.artState(s).act); figures.push(v.figure); ring ||= !!v.ring;
    if (s.duel.d.state === 'now' && s.duel.d.result === null) L.tapDuel(s, 0);
    L.stepLibrarian(s, DT, env);
  }
  assert.deepEqual([...new Set(acts)], ['call', 'stare', 'draw']);
  assert.deepEqual([...new Set(figures)], ['stare', 'twitch', 'draw', 'beaten']);
  assert.ok(ring);
  assert.equal(L.duelView(s), null);
});

test('same seed, same duel; going down gives the charge back', () => {
  const layout = (seed) => { const s = L.newLibrarian('deputy', seed); L.stepLibrarian(s, DT, { ...at, beaten: 99 }); callIt(s, { ...at, enemies: crowd() }); return s; };
  assert.deepEqual(layout(5).duel.d.t, layout(5).duel.d.t);
  assert.notDeepEqual(layout(5).duel.d.t, layout(6).duel.d.t);
  const s = layout(5);
  assert.deepEqual(L.cancelDuel(s), [{ type: 'duelEnd' }]);
  assert.equal(L.librarianState(s).charge, 1);
  callIt(s, { ...at, enemies: crowd() });
  L.stepLibrarian(s, DT, { ...at, enemies: crowd(), down: true });
  assert.equal(s.duel, null);
});

// ---------------------------------------------------------------- balance comparison (opt-in)
// An open room (no shelves, no boss), today's enemy numbers, and one bot with a playing style per librarian. It compares
// the three against each other only: it says nothing about how hard the real game is.
const FOE = { bunny: { r: 11, hp: 2, speed: 88 }, notice: { r: 10, hp: 1, speed: 150 }, patron: { r: 14, hp: 5, speed: 70 }, worm: { r: 9, hp: 8, speed: 105 }, golem: { r: 22, hp: 14, speed: 42 } };
const RW = 960, RH = 540;

function playRoom(id, seed, { Rng }, o) {
  const rng = new Rng(seed * 7919 + 1), bot = new Rng(seed * 131 + 5);
  const stats = L.applyLibrarian(U.baseStats(), id), lib = L.newLibrarian(id, seed);
  const wave = o.waves[seed % o.waves.length];
  const spawns = W.composeWave(wave, rng, { boss: false, eliteChance: o.elite, budget: W.waveBudget(wave) * o.budget }).spawns;
  const p = { x: RW / 2, y: RH / 2, hp: stats.maxHp, inv: 0, fireT: 0, dashT: 0, dashCd: 0, shhhT: 0, dx: 1, dy: 0 };
  let enemies = [], pages = [], rings = [], books = [], t = 0, hits = 0, mx = 0, my = 0, think = 0;
  let beaten = 0, held = 0, drawAt = null, shots = [], called = 0, clean = 0, trapHits = 0;
  const skill = o.skill || 'use';   // 'use' | 'never' | 'plain' (the Archivist pressing SHHH! only as the courier would)
  const hurt = () => { if (p.inv > 0 || p.dashT > 0) return false; p.hp--; hits++; p.inv = stats.iframes; return true; };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  while (p.hp > 0 && t < 90 && (spawns.length || enemies.length)) {
    t += DT;
    while (spawns.length && spawns[0].t <= t) {
      const s = spawns.shift(), d = FOE[s.type];
      let x, y;
      do { const side = rng.int(0, 3); x = side < 2 ? rng.float(20, RW - 20) : side === 2 ? 20 : RW - 20; y = side >= 2 ? rng.float(20, RH - 20) : side ? 20 : RH - 20; } while (Math.hypot(x - p.x, y - p.y) < 260);
      const k = s.elite ? 2.2 : 1;
      const hp = Math.round(d.hp * (1 + 0.08 * (wave - 1)) * k);
      enemies.push({ type: s.type, elite: !!s.elite, x, y, r: s.elite ? d.r * 1.25 : d.r, hp, maxHp: hp, speed: d.speed * (1 + 0.015 * wave), t: rng.float(0, 6), atk: rng.float(1.5, 3), shot: 1.2 + rng.float(0, 3), flee: 0, stun: 0, vx: 0, vy: 0 });
    }
    let near = null, nd = Infinity;
    for (const e of enemies) { const d = dist(p, e); if (d < nd) { nd = d; near = e; } }

    // the bot
    let dash = false, shush = false;
    think -= DT;
    if (think <= 0) {
      think = 0.17;
      const shooter = id === 'janitor' ? enemies.filter((e) => e.elite).sort((a, b) => dist(p, a) - dist(p, b))[0] : null;
      let best = -Infinity;
      for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * TAU_, vx = i === 16 ? 0 : Math.cos(a), vy = i === 16 ? 0 : Math.sin(a);
        const q = { x: p.x + vx * stats.speed * 0.3, y: p.y + vy * stats.speed * 0.3 };
        let sc = bot.float(0, o.noise);
        sc -= Math.max(0, 70 - Math.min(q.x, RW - q.x)) * 0.1 + Math.max(0, 70 - Math.min(q.y, RH - q.y)) * 0.1;
        for (const e of enemies) sc -= Math.max(0, 90 - (dist(q, e) - e.r)) * 0.12;
        for (const h of pages) { const d = Math.hypot(q.x - h.x - h.vx * 0.3, q.y - h.y - h.vy * 0.3); sc -= Math.max(0, 50 - d) * (id === 'janitor' && lib.mopCd < 0.2 ? 0.03 : 0.15); }
        for (const g of rings) if (Math.abs(Math.hypot(q.x - g.x, q.y - g.y) - (g.r + g.v * 0.2)) < 20) sc -= 3;
        const tgt = shooter || near;
        if (tgt) sc -= Math.abs(dist(q, tgt) - (shooter ? o.janRange : o.range)) * 0.02;
        if (sc > best) { best = sc; mx = vx; my = vy; }
      }
    }
    if (p.dashCd <= 0 && p.dashT <= 0) {
      const crowd = enemies.filter((e) => dist(p, e) < 190);
      if (id === 'cat' && crowd.length >= 2 && p.hp > 1) {   // into the crowd
        const cx = crowd.reduce((s, e) => s + e.x, 0) / crowd.length, cy = crowd.reduce((s, e) => s + e.y, 0) / crowd.length, d = Math.hypot(cx - p.x, cy - p.y) || 1;
        dash = true; p.dx = (cx - p.x) / d; p.dy = (cy - p.y) / d;
      } else if (near && nd < near.r + 40 && bot.chance(0.15)) { dash = true; p.dx = (p.x - near.x) / nd; p.dy = (p.y - near.y) / nd; }
    }
    if (dash) { p.dashT = 0.17; p.dashCd = stats.dashCd; }
    // the two new skills
    const lenv = { x: p.x, y: p.y, enemies, noise: 0.4 };
    let want = enemies.filter((e) => dist(p, e) < 110).length >= 3;
    if (id === 'archivist' && skill === 'never') want = false;
    if (id === 'archivist' && skill === 'use') {   // SHHH! when the crowd is over the traps (or on top of the player)
      const armed = lib.traps.filter((tr) => tr.state === 'armed');
      const over = enemies.filter((e) => armed.some((tr) => dist(e, tr) <= L.TUNE.archivist.reach + e.r)).length;
      want ||= over >= 2 || (over >= 1 && enemies.length <= 2);
    }
    if (id === 'deputy' && skill === 'use') {
      if (L.canDuel(lib, lenv)) {
        held += DT;
        const got = L.holdDuel(lib, held, lenv).events;
        if (got.length) { held = 0; called++; const tm = lib.duel.d.t; drawAt = (tm.openAt + tm.lateAt) / 2 + (bot.float(-1, 1) + bot.float(-1, 1)) * o.react; }
        want = false;   // the button is being held
      }
      if (lib.duel) {
        want = false;
        if (drawAt !== null && lib.duel.d.clock >= drawAt) { drawAt = null; act(L.tapDuel(lib, 0).events); }
      }
    }
    if (p.shhhT <= 0 && want) {
      shush = true; p.shhhT = stats.shhhCd;
      for (const e of enemies) if (dist(p, e) < stats.shhhRadius + e.r) { const d = dist(p, e) || 1; e.vx += ((e.x - p.x) / d) * 420; e.vy += ((e.y - p.y) / d) * 420; e.stun = 1.5; e.hp -= 1; }
      pages = pages.filter((h) => dist(p, h) >= stats.shhhRadius);
    }
    p.inv = Math.max(0, p.inv - DT); p.dashCd -= DT; p.shhhT -= DT; p.fireT -= DT;
    const sp = stats.speed * (p.dashT > 0 ? 3.3 : 1);
    p.x = Math.min(RW - 9, Math.max(9, p.x + (p.dashT > 0 ? p.dx : mx) * sp * DT));
    p.y = Math.min(RH - 9, Math.max(9, p.y + (p.dashT > 0 ? p.dy : my) * sp * DT));
    if (p.dashT > 0) p.dashT -= DT;

    // the librarian
    act(L.stepLibrarian(lib, DT, { x: p.x, y: p.y, moving: !!(mx || my), aim: near ? Math.atan2(near.y - p.y, near.x - p.x) : 0, dashing: p.dashT > 0, shushed: shush, enemies, pages, beaten, noise: 0.4 }));
    beaten = 0;
    const calm = L.duelCalm(lib);
    if (calm.noSpawn) for (const s of spawns) s.t += DT;
    shots = shots.filter((h) => { if ((h.t -= DT) > 0) return true; if (p.dashT <= 0) hurt(); return false; });
    function act(events) { for (const e of events) {
      if (e.type === 'hissStart') p.inv = Math.max(p.inv, e.cover);
      else if (e.type === 'hiss') for (const s of e.scared) { s.e.flee = s.t; s.e.vx += s.vx; s.e.vy += s.vy; s.e.atk = Math.max(s.e.atk, 1.6); s.e.shot = Math.max(s.e.shot, 1.2); }
      else if (e.type === 'sweep') pages = pages.filter((h) => !e.pages.includes(h));
      else if (e.type === 'trapBurst') for (const h of e.hits) { h.e.hp -= stats.damage * h.damage; trapHits++; }
      else if (e.type === 'duelClean') { e.e.hp -= e.damage; clean++; }
      else if (e.type === 'duelShot') shots.push({ t: e.flight });
      else if (e.type === 'hurl') for (const a of e.angles) books.push({ x: e.x, y: e.y, vx: Math.cos(a) * stats.projSpeed, vy: Math.sin(a) * stats.projSpeed, life: stats.bookLife, dmg: stats.damage * e.damage });
    } }
    if (near && p.fireT <= 0 && !calm.noThrow) {
      p.fireT = 1 / stats.fireRate;
      const lead = Math.min(0.6, nd / stats.projSpeed) * 0.5, a = Math.atan2(near.y + (near.py || 0) * lead - p.y, near.x + (near.px || 0) * lead - p.x);
      if (!L.tryHurl(lib, a)) { const aa = a + bot.float(-o.spray, o.spray); books.push({ x: p.x, y: p.y, vx: Math.cos(aa) * stats.projSpeed, vy: Math.sin(aa) * stats.projSpeed, life: stats.bookLife, dmg: stats.damage }); }
    }

    // the world
    for (const b of books) {
      b.life -= DT; b.x += b.vx * DT; b.y += b.vy * DT;
      const e = enemies.find((v) => v.hp > 0 && Math.hypot(v.x - b.x, v.y - b.y) < v.r + 6);
      if (e) { e.hp -= b.dmg; b.life = 0; e.vx += b.vx * 0.15; e.vy += b.vy * 0.15; }
    }
    books = books.filter((b) => b.life > 0);
    for (const e of enemies) {
      const ox = e.x, oy = e.y, d = dist(p, e) || 1, sx = (p.x - e.x) / d, sy = (p.y - e.y) / d;
      let vx = 0, vy = 0;
      const speed = e.speed * calm.pace;
      if (calm.noShoot) { e.atk += DT; e.shot += DT; }
      e.t += DT;
      const k = Math.exp(-DT * 6); e.vx *= k; e.vy *= k;
      if (e.stun > 0) e.stun -= DT;
      else if (e.flee > 0) { e.flee -= DT; vx = -sx * speed; vy = -sy * speed; }
      else {
        if (e.type === 'bunny') { const hop = 0.55 + 0.75 * Math.abs(Math.sin(e.t * 7)); vx = sx * speed * hop; vy = sy * speed * hop; }
        else if (e.type === 'patron') {
          const dir = d < 190 ? -1 : d > 260 ? 1 : 0, st = Math.sin(e.t * 0.8) > 0 ? 1 : -1;
          vx = (sx * dir - sy * st * 0.6) * speed; vy = (sy * dir + sx * st * 0.6) * speed;
          if ((e.atk -= DT) <= 0) { e.atk = 3 - wave * 0.06; rings.push({ x: e.x, y: e.y, r: e.r, v: 140 }); }
        } else { vx = sx * speed; vy = sy * speed; }
        if (e.elite && (e.shot -= DT) <= 0) { e.shot = o.shootEvery * rng.float(0.8, 1.2); const a = Math.atan2(p.y - e.y, p.x - e.x); for (let i = -1; i <= 1; i++) pages.push({ x: e.x, y: e.y, vx: Math.cos(a + i * 0.2) * 150, vy: Math.sin(a + i * 0.2) * 150 }); }
      }
      e.x = Math.min(RW - e.r, Math.max(e.r, e.x + (vx + e.vx) * DT)); e.y = Math.min(RH - e.r, Math.max(e.r, e.y + (vy + e.vy) * DT));
      e.px = (e.x - ox) / DT; e.py = (e.y - oy) / DT;
      if (dist(p, e) < 11 + e.r - 3) hurt();
    }
    pages = pages.filter((h) => {
      h.x += h.vx * DT; h.y += h.vy * DT;
      if (Math.hypot(h.x - p.x, h.y - p.y) < 14 && p.inv <= 0 && p.dashT <= 0) { hurt(); return false; }
      return h.x > -20 && h.x < RW + 20 && h.y > -20 && h.y < RH + 20;
    });
    rings = rings.filter((g) => { g.r += g.v * DT; if (Math.abs(dist(p, g) - g.r) < 11.5) hurt(); return g.r < 157; });
    beaten = enemies.filter((e) => e.hp <= 0).length;
    enemies = enemies.filter((e) => e.hp > 0);
  }
  return { cleared: p.hp > 0 && !spawns.length && !enemies.length, hits, t, called, clean, trapHits };
}
const TAU_ = Math.PI * 2;
const SIM = { waves: [4, 6, 7, 8, 9], budget: 1.3, elite: 0.2, shootEvery: 2.5, range: 170, janRange: 120, noise: 1.5, spray: 0.12, react: 0.11 };

test('balance comparison', { skip: !process.env.LIB_BALANCE }, async () => {
  const util = await import('../src/util.js');
  const opts = { ...SIM, ...JSON.parse(process.env.LIB_SIM || '{}') };
  if (process.env.LIB_TUNE) for (const [k, v] of Object.entries(JSON.parse(process.env.LIB_TUNE))) Object.assign(L.TUNE[k], v);
  const rows = {};
  for (const [name, id, skill] of [['courier', 'courier'], ['cat', 'cat'], ['janitor', 'janitor'], ['archivist', 'archivist'], ['archivist plain SHHH!', 'archivist', 'plain'], ['archivist never', 'archivist', 'never'], ['deputy', 'deputy'], ['deputy never', 'deputy', 'never']]) {
    let cleared = 0, hits = 0, secs = 0, called = 0, clean = 0, trapHits = 0;
    for (let seed = 0; seed < 200; seed++) { const r = playRoom(id, seed, util, { ...opts, skill }); cleared += r.cleared ? 1 : 0; hits += r.hits; secs += r.t; called += r.called; clean += r.clean; trapHits += r.trapHits; }
    rows[name] = { clearedPct: cleared / 2, hitsPerMin: +((hits / secs) * 60).toFixed(2), secsPerRoom: +(secs / 200).toFixed(1), duels: +(called / 200).toFixed(2), clean: +(clean / 200).toFixed(2), trapHits: +(trapHits / 200).toFixed(1) };
  }
  console.table(rows);
});

test('a tester shift can pick anyone and changes nothing in the save', async () => {
  const { roster, savePick, tonight, LIBRARIANS } = await import('../src/librarians.js');
  const { normalizeProgress } = await import('../src/meta.js');
  const save = normalizeProgress(null), before = JSON.stringify(save);
  assert.deepEqual(roster(save.books.librarians, false), save.books.librarians);
  assert.equal(roster(save.books.librarians, true).length, LIBRARIANS.length);
  for (const { id } of LIBRARIANS) {
    assert.equal(tonight(id, 'story', roster(save.books.librarians, true)), id);
    assert.equal(savePick(save, id, true), save);
  }
  assert.equal(JSON.stringify(save), before);
  assert.deepEqual(save.books.librarians, []);
  assert.equal(savePick(save, 'cat').books.who, 'cat', 'outside tester mode the pick is saved as before');
  assert.equal(tonight('cat', 'story', roster(save.books.librarians)), 'courier', 'and an unfound pick falls back');
});

test('nobody is trapped in a special room; every other room keeps its turn, and nobody is lost', async () => {
  const { specialRoom, roomsIn } = await import('../src/story.js'), whole = (w) => Array.from({ length: roomsIn(w) }, (_, i) => S.roomKind(w, i + 1));
  for (const [wing, room] of [[2, 5], [7, 2], [13, 3], [17, 6], [20, 3], [22, 7], [25, 3], [27, 7]]) {
    assert.equal(specialRoom(wing), room); if (!L.planRescue(1, wing, whole(wing), [])) continue;
    const seen = new Set(), all = roomsIn(wing) - 1;
    for (let seed = 0; seed < 400; seed++) { const p = L.planRescue(seed, wing, whole(wing), []); assert.ok(p && p.room !== room, `wing ${wing} seed ${seed}`); seen.add(p.room); }
    assert.equal(seen.size, all - 2, `wing ${wing}: rooms 2 to ${all} but ${room}`);
  }
});
