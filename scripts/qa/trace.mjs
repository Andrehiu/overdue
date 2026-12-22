// Live trace: the safety net for moving enemy and boss code, which the pure recording (scripts/record-fixed.mjs) can't see.
// Plays every wing (a normal room, the elite room, the boss) and endless waves 3, 5 and 10 headless, with a seeded
// Math.random, a frozen clock, fixed 1/120 s steps and scripted input, the player kept alive. Once per game second it
// records a hash of the world plus readable counts.
//   node scripts/qa/trace.mjs --record <file>    write a baseline
//   node scripts/qa/trace.mjs --compare <file>   replay and name the first second (and fields) that differ, per room
//   options: --jobs=N (default 4 or the CPU count) · --only=<part of a case name>, e.g. --only="wing 15"
//   --pixels also draws the frame every 5th game second and hashes the canvas (for moving drawing code; record and compare with the same flag)
// Build cases play the 12 perks at 3/3 with their Masterworks (and the combos those unlock), and noise at Riot with a SHHH!.
// Needs the ?debug=1 hooks (window.__overdue). Same commit and browser => identical files.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir, cpus } from 'node:os';
import { join, resolve } from 'node:path';
import { roomsIn, eliteRoom, bossRoom } from '../../src/story.js';

const ROOT = resolve(new URL('../..', import.meta.url).pathname);
const WINGS = 18;                       // the wings that exist today
const ENDLESS = [3, 5, 10];
const SECONDS = { normal: 40, elite: 40, boss: 90, endless: 40 };
const bossDamageMult = (wing) => (wing >= 5 ? 10 : 3);   // no perks are picked: this gets the bosses through their later phases
const VIEW = { width: 844, height: 390 };
const ORIGIN = 'http://overdue.test';   // never leaves the machine: every request is answered below

const args = process.argv.slice(2);
const opt = (name) => { const i = args.findIndex((a) => a === `--${name}` || a.startsWith(`--${name}=`)); if (i < 0) return null; return args[i].includes('=') ? args[i].slice(args[i].indexOf('=') + 1) : args[i + 1]; };
const recordTo = opt('record'), compareWith = opt('compare'), only = opt('only'), pixels = args.includes('--pixels');
if (!recordTo === !compareWith) { console.error('Use exactly one of --record <file> or --compare <file>'); process.exit(2); }
const JOBS = Number(opt('jobs')) || Math.min(4, cpus().length);
const baseline = compareWith ? JSON.parse(readFileSync(compareWith, 'utf8')) : null;

// Each build takes its perks to 3/3 (which grants the Masterwork), then the combos they unlock. Together: all 12 perks.
const BUILDS = [
  { name: 'ricochet', perks: ['bookmark', 'spinebreaker', 'dewey', 'cyoa', 'collapsing'], rooms: [[6, 6, 'normal'], [10, 7, 'boss']], wave: 7 },
  { name: 'multishot', perks: ['plottwist', 'trilogy', 'footnotes', 'spinebreaker', 'unreliable', 'annotated', 'crossfire'], rooms: [[8, 4, 'elite'], [14, 8, 'normal']], wave: 10 },
  { name: 'ink', perks: ['audiobook', 'static', 'leakypen', 'conductive', 'feedback'], rooms: [[12, 9, 'boss'], [17, 8, 'normal']], wave: 9 },
  { name: 'cat', perks: ['popup', 'librarycat', 'leakypen', 'inkbombs', 'inkypaws'], rooms: [[15, 5, 'elite'], [18, 6, 'normal']], wave: 8 },
  { name: 'hurt', perks: ['lastchapter', 'footnotes', 'popup', 'irony'], rooms: [[9, 6, 'normal']], wave: 6, lowHp: true },   // at 1 heart and never hit: Cliffhanger, Irony
  { name: 'riot', perks: ['trilogy', 'leakypen'], rooms: [[7, 4, 'elite'], [10, 7, 'boss'], [15, 9, 'boss'], [17, 9, 'boss']], wave: 10, riot: true },
];

function cases() {
  const list = [];
  for (let wing = 1; wing <= WINGS; wing++) {
    // the last room before the boss that is neither elite nor boss: the widest enemy mix
    let normal = roomsIn(wing) - 1;
    while (normal === eliteRoom(wing) || normal === bossRoom(wing)) normal--;
    for (const [kind, room] of [['normal', normal], ['elite', eliteRoom(wing)], ['boss', bossRoom(wing)]]) list.push({ name: `wing ${wing} ${kind} (room ${room})`, mode: 'story', wing, room, kind });
  }
  for (const wave of ENDLESS) list.push({ name: `endless wave ${wave}`, mode: 'endless', wing: 1, room: wave, kind: 'endless' });
  for (const b of BUILDS) {
    for (const [wing, room, kind] of b.rooms) {
      list.push({ name: `build ${b.name} wing ${wing} room ${room}`, mode: 'story', wing, room, kind, perks: b.perks, riot: b.riot, lowHp: b.lowHp });
    }
    list.push({ name: `build ${b.name} endless wave ${b.wave}`, mode: 'endless', wing: 1, room: b.wave, kind: 'endless', perks: b.perks, lowHp: b.lowHp });
  }
  return list.map((c, i) => ({ ...c, seed: 1000 + i, seconds: SECONDS[c.kind] })).filter((c) => !only || c.name.includes(only));
}

/** Runs before the game's own scripts: seeded randomness, a frozen clock, no animation frames, a fresh save. */
function sandbox() {
  let a = 1;
  window.__reseed = (s) => { a = s >>> 0; };
  Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  performance.now = () => 0;
  Date.now = () => 1700000000000;
  window.requestAnimationFrame = () => 0;   // nothing moves unless the trace steps it
  try { localStorage.clear(); localStorage.setItem('overdue.settings.v1', JSON.stringify({ sfx: false, music: false })); } catch { /* blocked */ }
}

/** In the page: play one case in one synchronous go (no timer can run in between) and return one record per game second. */
function play({ mode, wing, room, kind, seed, seconds, bossDamage, perks, riot, lowHp, pixels }) {
  const o = window.__overdue, g = o.game;
  window.__reseed(seed);
  o.drive(true);
  g.time = 0;
  o.startRun(mode, wing);
  o.startWave(room);
  o.god();
  if (kind === 'boss') o.stats.damage *= bossDamage;
  for (const id of perks || []) for (let i = 0; i < (['cyoa', 'collapsing', 'unreliable', 'annotated', 'crossfire', 'conductive', 'feedback', 'inkbombs', 'inkypaws', 'irony'].includes(id) ? 1 : 3); i++) o.grant(id);
  const hurt = () => { if (lowHp) { o.player.hp = 1; o.player.inv = 1e9; o.stats.maxHp = 5; } };
  hurt();
  const r = (v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v ?? null);
  const fnv = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(16).padStart(8, '0'); };
  const xy = (list) => list.map((q) => [r(q.x), r(q.y), r(q.vx), r(q.vy), r(q.r)]);
  const sum = (obj) => r(Object.values(obj || {}).reduce((s, v) => s + (typeof v === 'number' ? v : 0), 0));
  const snap = (t) => {
    const p = o.player, c = o.counts(), boss = o.enemies.find((e) => e.type === 'boss'), a = o.arena;
    const types = {};
    for (const e of o.enemies) types[e.type] = (types[e.type] || 0) + 1;
    const world = [
      [r(p.x), r(p.y), r(p.vx), r(p.vy), r(p.hp), r(p.aim), r(p.dashT), r(p.shhhT)],
      o.enemies.map((e) => [e.type, r(e.x), r(e.y), r(e.hp), !!e.elite, e.edition || '', e.mode || '', !!e.under]),
      xy(o.hazards), xy(o.books), xy(o.rings), xy(o.puddles), xy(o.stamps), xy(o.pickupsList()), xy(o.cats),
      [g.state, g.kills, r(g.score), r(g.fines), g.tidePh, g.event?.kind || ''],
      [a.shape, fnv(Array.from(a.walk || a.solid).join(''))],
    ];
    if (perks) world.push(xy(o.zaps.map((z) => ({ x: z.pts[0], y: z.pts[1], r: z.pts.length }))), [r(g.noise.n), r(g.noise.pot), g.noise.banked, g.noise.shushes], o.counts().flashes);
    return {
      t, hash: fnv(JSON.stringify(world)), state: g.state,
      enemies: c.enemies, types: Object.keys(types).sort().map((k) => `${k}:${types[k]}`).join(' '),
      enemyHp: r(o.enemies.reduce((s, e) => s + e.hp, 0)), enemyX: r(o.enemies.reduce((s, e) => s + e.x, 0)), enemyY: r(o.enemies.reduce((s, e) => s + e.y, 0)),
      bossHp: boss ? r(boss.hp) : null, hazards: c.hazards, rings: c.rings, books: c.books, puddles: o.puddles.length, stamps: o.stamps.length,
      kills: g.kills, dealt: sum(o.runCounters.dealt), taken: sum(o.runCounters.taken), playerX: r(p.x), playerY: r(p.y),
    };
  };
  const out = [snap(0)];
  const picture = () => { o.render(); return fnv(document.querySelector('canvas').toDataURL()); };
  const STEPS = 12;   // the scripted input changes 10 times a second
  for (let i = 0; i < seconds * 10; i++) {
    if (g.state !== 'playing' && g.state !== 'waveclear') break;
    const t = i / 10;
    o.setBotInput({ x: Math.cos(t * 0.8), y: Math.sin(t * 0.8) });   // a wide circle
    if (i % 40 === 15) o.actions.dash = true;
    if (i % 70 === 35) { o.actions.shhh = true; if (riot) g.noise.n = 1; }
    if (riot && i % 70 === 5) g.noise.n = 0.95;   // kills and pages at Riot before the SHHH!
    o.stepN(STEPS);
    if (i % 10 === 9) {
      const s = snap((i + 1) / 10);
      if (pixels && i % 50 === 49) s.px = picture();
      out.push(s); o.player.hp = 999; hurt();
    }
  }
  if (out[out.length - 1].state !== g.state) out.push(snap('end'));
  o.setBotInput(null);
  o.drive(false);
  return out;
}

const started = Date.now();
const tmp = mkdtempSync(join(tmpdir(), 'overdue-trace-'));
let html, browser;
const results = {}, errors = [];
try {
  execFileSync(process.execPath, [join(ROOT, 'scripts/build.mjs'), join(tmp, 'index.html')], { stdio: 'pipe' });
  html = readFileSync(join(tmp, 'index.html'), 'utf8');
  browser = await chromium.launch();
  const queue = cases().sort((a, b) => b.seconds - a.seconds || a.seed - b.seed);   // long rooms first
  if (!queue.length) throw new Error(`no case matches --only=${only}`);
  await Promise.all(Array.from({ length: JOBS }, async () => {
    const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1, serviceWorkers: 'block' });
    await ctx.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.origin === ORIGIN && url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: html });
      return route.fulfill({ status: 404, body: '' });
    });
    await ctx.addInitScript(sandbox);
    const page = await ctx.newPage();
    let current = '';
    page.on('pageerror', (e) => errors.push(`${current}: ${e.message}`));
    for (let c = queue.shift(); c; c = queue.shift()) {
      current = c.name;
      await page.goto(`${ORIGIN}/?debug=1&events=1`);   // a fresh page per case, so no state carries over
      await page.waitForFunction(() => window.__overdue, null, { polling: 50, timeout: 20000 });
      try { results[c.name] = await page.evaluate(play, { ...c, bossDamage: bossDamageMult(c.wing), pixels }); }
      catch (e) { errors.push(`${c.name}: ${e.message.split('\n')[0]}`); }
    }
    await ctx.close();
  }));
} finally {
  await browser?.close();
  rmSync(tmp, { recursive: true, force: true });
}

const names = cases().map((c) => c.name).filter((n) => results[n]);
const seconds = names.reduce((s, n) => s + results[n].length - 1, 0);
const took = `${names.length} rooms, ${seconds} game seconds in ${((Date.now() - started) / 1000).toFixed(1)} s (${JOBS} pages)`;
if (errors.length) { console.error(`Trace FAILED, page errors:\n  ${errors.slice(0, 10).join('\n  ')}`); process.exit(1); }

if (recordTo) {
  const body = names.map((n) => `${JSON.stringify(n)}:[\n${results[n].map((s) => JSON.stringify(s)).join(',\n')}\n]`).join(',\n');
  writeFileSync(recordTo, `{\n${body}\n}\n`);
  console.log(`Recorded ${took} -> ${recordTo}`);
} else {
  const bad = [];
  const expected = Object.keys(baseline).filter((n) => !only || n.includes(only));
  for (const n of new Set([...expected, ...names])) {
    const was = baseline[n], now = results[n];
    if (!was || !now) { bad.push(`${n}: ${was ? 'not played now' : 'not in the baseline'}`); continue; }
    for (let i = 0; i < Math.max(was.length, now.length); i++) {
      const a = was[i], b = now[i];
      if (a && b && JSON.stringify(a) === JSON.stringify(b)) continue;
      const fields = a && b ? Object.keys({ ...a, ...b }).filter((k) => a[k] !== b[k]).map((k) => `${k} ${JSON.stringify(a[k])} -> ${JSON.stringify(b[k])}`) : [a ? 'ended earlier' : 'ran longer'];
      bad.push(`${n}, second ${(a || b).t}: ${fields.join(', ')}`);
      break;
    }
  }
  if (bad.length) { console.error(`Trace DIFFERS in ${bad.length} rooms (first difference of each):\n  ${bad.join('\n  ')}\n${took}`); process.exit(1); }
  console.log(`Trace identical: ${took}`);
}
