// The playable librarians (src/librarians.js): pure rules, no DOM. `LIB_BALANCE=1 node --test test/librarians.test.js`
// also plays the balance comparison (200 seeded rooms per librarian in a simplified room; a few seconds).
import test from 'node:test';
import assert from 'node:assert/strict';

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

// ---------------------------------------------------------------- balance comparison (opt-in)
// An open room (no shelves, no boss), today's enemy numbers, and one bot with a playing style per librarian. It compares
// the three against each other only: it says nothing about how hard the real game is.
const FOE = { bunny: { r: 11, hp: 2, speed: 88 }, notice: { r: 10, hp: 1, speed: 150 }, patron: { r: 14, hp: 5, speed: 70 }, worm: { r: 9, hp: 8, speed: 105 }, golem: { r: 22, hp: 14, speed: 42 } };
const RW = 960, RH = 540;

function playRoom(id, seed, { Rng }, o) {
  const rng = new Rng(seed * 7919 + 1), bot = new Rng(seed * 131 + 5);
  const stats = L.applyLibrarian(U.baseStats(), id), lib = L.newLibrarian(id);
  const wave = o.waves[seed % o.waves.length];
  const spawns = W.composeWave(wave, rng, { boss: false, eliteChance: o.elite, budget: W.waveBudget(wave) * o.budget }).spawns;
  const p = { x: RW / 2, y: RH / 2, hp: stats.maxHp, inv: 0, fireT: 0, dashT: 0, dashCd: 0, shhhT: 0, dx: 1, dy: 0 };
  let enemies = [], pages = [], rings = [], books = [], t = 0, hits = 0, mx = 0, my = 0, think = 0;
  const hurt = () => { if (p.inv > 0 || p.dashT > 0) return false; p.hp--; hits++; p.inv = stats.iframes; return true; };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  while (p.hp > 0 && t < 90 && (spawns.length || enemies.length)) {
    t += DT;
    while (spawns.length && spawns[0].t <= t) {
      const s = spawns.shift(), d = FOE[s.type];
      let x, y;
      do { const side = rng.int(0, 3); x = side < 2 ? rng.float(20, RW - 20) : side === 2 ? 20 : RW - 20; y = side >= 2 ? rng.float(20, RH - 20) : side ? 20 : RH - 20; } while (Math.hypot(x - p.x, y - p.y) < 260);
      const k = s.elite ? 2.2 : 1;
      enemies.push({ type: s.type, elite: !!s.elite, x, y, r: s.elite ? d.r * 1.25 : d.r, hp: Math.round(d.hp * (1 + 0.08 * (wave - 1)) * k), speed: d.speed * (1 + 0.015 * wave), t: rng.float(0, 6), atk: rng.float(1.5, 3), shot: 1.2 + rng.float(0, 3), flee: 0, stun: 0, vx: 0, vy: 0 });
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
    if (p.shhhT <= 0 && enemies.filter((e) => dist(p, e) < 110).length >= 3) {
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
    for (const e of L.stepLibrarian(lib, DT, { x: p.x, y: p.y, dashing: p.dashT > 0, shushed: shush, enemies, pages })) {
      if (e.type === 'hissStart') p.inv = Math.max(p.inv, e.cover);
      else if (e.type === 'hiss') for (const s of e.scared) { s.e.flee = s.t; s.e.vx += s.vx; s.e.vy += s.vy; s.e.atk = Math.max(s.e.atk, 1.6); s.e.shot = Math.max(s.e.shot, 1.2); }
      else if (e.type === 'sweep') pages = pages.filter((h) => !e.pages.includes(h));
      else if (e.type === 'hurl') for (const a of e.angles) books.push({ x: e.x, y: e.y, vx: Math.cos(a) * stats.projSpeed, vy: Math.sin(a) * stats.projSpeed, life: stats.bookLife, dmg: stats.damage * e.damage });
    }
    if (near && p.fireT <= 0) {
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
      e.t += DT;
      const k = Math.exp(-DT * 6); e.vx *= k; e.vy *= k;
      if (e.stun > 0) e.stun -= DT;
      else if (e.flee > 0) { e.flee -= DT; vx = -sx * e.speed; vy = -sy * e.speed; }
      else {
        if (e.type === 'bunny') { const hop = 0.55 + 0.75 * Math.abs(Math.sin(e.t * 7)); vx = sx * e.speed * hop; vy = sy * e.speed * hop; }
        else if (e.type === 'patron') {
          const dir = d < 190 ? -1 : d > 260 ? 1 : 0, st = Math.sin(e.t * 0.8) > 0 ? 1 : -1;
          vx = (sx * dir - sy * st * 0.6) * e.speed; vy = (sy * dir + sx * st * 0.6) * e.speed;
          if ((e.atk -= DT) <= 0) { e.atk = 3 - wave * 0.06; rings.push({ x: e.x, y: e.y, r: e.r, v: 140 }); }
        } else { vx = sx * e.speed; vy = sy * e.speed; }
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
    enemies = enemies.filter((e) => e.hp > 0);
  }
  return { cleared: p.hp > 0 && !spawns.length && !enemies.length, hits, t };
}
const TAU_ = Math.PI * 2;
const SIM = { waves: [4, 6, 7, 8, 9], budget: 1.3, elite: 0.2, shootEvery: 2.5, range: 170, janRange: 120, noise: 1.5, spray: 0.12 };

test('balance comparison', { skip: !process.env.LIB_BALANCE }, async () => {
  const util = await import('../src/util.js');
  const opts = { ...SIM, ...JSON.parse(process.env.LIB_SIM || '{}') };
  if (process.env.LIB_TUNE) for (const [k, v] of Object.entries(JSON.parse(process.env.LIB_TUNE))) Object.assign(L.TUNE[k], v);
  const rows = {};
  for (const id of ['courier', 'cat', 'janitor']) {
    let cleared = 0, hits = 0, secs = 0;
    for (let seed = 0; seed < 200; seed++) { const r = playRoom(id, seed, util, opts); cleared += r.cleared ? 1 : 0; hits += r.hits; secs += r.t; }
    rows[id] = { clearedPct: cleared / 2, hitsPerMin: +((hits / secs) * 60).toFixed(2), secsPerRoom: +(secs / 200).toFixed(1) };
  }
  console.table(rows);
});
