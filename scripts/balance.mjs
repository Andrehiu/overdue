// OVERDUE! balance bot: `npm run balance` (NOT part of `npm run qa` or CI).
//
// Plays story wings with scripted door policies in headless Chromium and writes balance-report/report.md + report.json.
// The bot plays worse than people: compare wings and policies with each other, never read absolute difficulty from it.
//
//   npm run balance                       wings 1,4,7,10 × rare/rest/mixed × 20 runs, fresh save AND half-Renovations save
//   npm run balance -- --runs=5           quick look
//   npm run balance -- --wings=1,4        only some wings
//   npm run balance -- --renos=none|half|max|both   (default both = none+half; csv works too: --renos=none,max)
//   npm run balance -- --wings=6,7,8,9,10 --renos=max --policies=rare --runs=60
//   npm run balance -- --force-perks=dewey:3,bookmark:3   (bot only: grant perks at run start; the bot still picks the rest)
//   npm run balance -- --ban-perks=audiobook   (bot only: never pick these perks; for no-orbit baselines)
//   npm run balance -- --rooms=old|new --viewport=844x390 --out=balance-report-x   (old = pre-1.14.0 room size, debug flag)
//   npm run balance -- --policies=rare,rest --jobs=4
//   npm run balance -- --renos=p65 --human=1   (p65 = 65% of every multi-level Renovation; human = reaction delay + sloppy dodging)
//   npm run balance -- --dodge=0.8   (chance the bot notices each Patron shockwave ring; 0 = old 1.19.0 bot that never dodged them)
//   npm run balance -- --shhh=early|rowdy|riot|never   (v1.32.0: when the bot SHHHs, which banks the noise bonus; default early)
//   npm run balance -- --policies=mystery --cursed=take|walk   (always Mystery Shelf; take or walk away from its cursed book)
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { execSync } from 'node:child_process';
import { readFile, mkdir, rm, cp, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { BUILDS, buildTable, EXTRA_POLICIES, aggregate, findings, renderReport, parseForce, POLICIES, WINGS_TESTED, RENO_PRESETS } from './balance-lib.mjs';
import { RENOVATIONS, normalizeProgress } from '../src/meta.js';
import { UPGRADES } from '../src/upgrades.js';
import { roomGoal, roomKind, roomsIn, roomReward, WINGS as ALL_WINGS } from '../src/story.js';
const WINGS_ALL = ALL_WINGS.length;

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const arg = (name, dflt) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? dflt;
const OUT = join(ROOT, arg('out', 'balance-report'));
const SITE = join(OUT, 'site');
const RUNS = Math.max(1, Number(arg('runs', 20)));
const WINGS = arg('wings', WINGS_TESTED.join(',')).split(',').map(Number).filter((n) => n >= 1 && n <= WINGS_ALL);
const PICKED = arg('policies', POLICIES.join(',')).split(',').filter((p) => POLICIES.includes(p) || EXTRA_POLICIES.includes(p));
const RENOS = arg('renos', 'both') === 'both' ? ['none', 'half'] : arg('renos', 'both').split(',').filter((r) => RENO_PRESETS.includes(r));
// v1.18.0 Book Bag: --kits=none,k1,k3 packs a fixed bag on top of each Renovation preset (labels read "max+k1"). k1 = Returns Cart; k3 = Returns Cart + Shush Badge + Bookend Brace.
const KIT_BAGS = { none: [], k1: ['cart'], k3: ['cart', 'badge', 'brace'] };
const KITS_ARG = arg('kits', '').split(',').filter((k) => k in KIT_BAGS);
const SHHH = arg('shhh', 'early');
const CURSED = arg('cursed', 'take');   // Mystery Shelf cursed book: take | walk
const FORCE = parseForce(arg('force-perks', ''));
const BAN = arg('ban-perks', '').split(',').filter((x) => /^[a-z_]+$/.test(x));   // bot only: never pick these (baseline runs, e.g. no orbit)
const ROOMS_FLAG = arg('rooms', 'new') === 'old' ? '&legacyrooms=1' : '';
const [VW, VH] = arg('viewport', '1280x720').split('x').map(Number);
const HUMAN = arg('human', '0') === '1';   // human-like bot: reaction delay, sloppy dodging (v1.15.2)
const DODGE = Number(arg('dodge', 0.8));   // chance the bot notices each shockwave ring (v1.19.1)
const AIM = arg('aim', 'all');   // auto-aim variant for measuring: today | open | sticky | all (v1.15.3)
// v1.27.0: --builds=1 plays one run set per build (a perk priority list, see BUILDS in balance-lib.mjs) and writes build-table.md.
const BUILD_SET = arg('builds', '') ? BUILDS : null;
const JOBS = Math.max(1, Number(arg('jobs', Math.min(4, cpus().length))));

// A mid-game save: about half of every multi-level Renovation (one-off expensive ones, like Second Wind, not yet bought).
/** --renos=earned: each wing before this one cleared once, and the fines spent on whatever is cheapest next. */
function earned(wing) {
  let fines = 0;
  for (let w = 1; w < wing; w++) { fines += 30 + 10 * w; for (let r = 1; r <= roomsIn(w); r++) fines += roomReward(w, r); }
  const reno = {};
  for (;;) {
    const next = RENOVATIONS.filter((r) => (reno[r.id] || 0) < r.max).map((r) => [r.cost(reno[r.id] || 0), r.id]).sort((a, b) => a[0] - b[0])[0];
    if (!next || next[0] > fines) break;
    fines -= next[0]; reno[next[1]] = (reno[next[1]] || 0) + 1;
  }
  return normalizeProgress({ unlocked: WINGS_ALL, reno });
}
const saveFor = (renos, wing) => (renos === 'earned' ? earned(wing) : saves[renos]);
const saves = {
  none: normalizeProgress({ unlocked: WINGS_ALL }),
  half: normalizeProgress({ unlocked: WINGS_ALL, reno: Object.fromEntries(RENOVATIONS.map((r) => [r.id, r.max <= 1 ? 0 : Math.round(r.max / 2)])) }),
  // The owner's playtest level (v1.15.2): 65% of every multi-level Renovation, one-off ones (Catalogue, Second Wind) not bought.
  p65: normalizeProgress({ unlocked: WINGS_ALL, reno: Object.fromEntries(RENOVATIONS.map((r) => [r.id, r.max <= 1 ? 0 : Math.round(r.max * 0.65)])) }),
  max: normalizeProgress({ unlocked: WINGS_ALL, reno: Object.fromEntries(RENOVATIONS.map((r) => [r.id, r.max])) }),   // every Renovation at its top tier
};

if (KITS_ARG.length) {
  const base = RENOS.slice(); RENOS.length = 0;
  for (const r of base) for (const k of KITS_ARG) {
    const bag = KIT_BAGS[k];
    saves[`${r}+${k}`] = normalizeProgress({ ...saves[r], kits: Object.fromEntries(bag.map((id) => [id, true])), straps: Math.max(0, bag.length - 1), bag });
    RENOS.push(`${r}+${k}`);
  }
}

await rm(OUT, { recursive: true, force: true });
await mkdir(SITE, { recursive: true });
execSync('npm run build --silent', { cwd: ROOT, stdio: 'pipe' });
await cp(join(ROOT, 'dist/overdue.html'), join(SITE, 'index.html'));
await cp(join(ROOT, 'dist/version.json'), join(SITE, 'version.json'));
await cp(join(ROOT, 'icons'), join(SITE, 'icons'), { recursive: true });
await cp(join(ROOT, 'manifest.webmanifest'), join(SITE, 'manifest.webmanifest'));
const BUILD = JSON.parse(readFileSync(join(SITE, 'version.json'), 'utf8'));

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const bot = path.startsWith('/__bot/');                       // the bot's own modules live in scripts/, not in the game
  const base = bot ? join(ROOT, 'scripts') : SITE;
  const file = join(base, bot ? path.slice(7) : path.endsWith('/') ? 'index.html' : path);
  if (!file.startsWith(base)) { res.writeHead(403).end(); return; }
  try { const body = await readFile(file); res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' }).end(body); }
  catch { res.writeHead(404).end(); }
}).listen(0);
const URL0 = `http://localhost:${server.address().port}/?debug=1&events=1${ROOMS_FLAG}`;

const browser = await chromium.launch();
async function newPage() {
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH } });
  await ctx.addInitScript(() => { try { localStorage.setItem('overdue.settings.v1', JSON.stringify({ sfx: false, music: false })); } catch { /* blocked */ } });
  const page = await ctx.newPage();
  page.pageErrors = [];
  page.on('pageerror', (e) => page.pageErrors.push(e.message));
  await page.goto(URL0);
  await page.waitForFunction(() => window.__overdue, null, { timeout: 15000 });
  return page;
}

const jobs = [];
for (const renos of RENOS) for (const wing of WINGS) for (const policy of PICKED) for (const build of BUILD_SET ? Object.keys(BUILD_SET) : ['']) for (let i = 0; i < RUNS; i++) jobs.push({ renos, wing, policy, build, seed: i + 1 });
// Interleave so a stopped batch still has every cell partly filled.
const order = jobs.map((j, i) => ({ j, k: i % RUNS, i })).sort((a, b) => a.k - b.k || a.i - b.i).map((x) => x.j);
console.log(`balance: ${order.length} runs (${RENOS.join('+')} × wings ${WINGS.join(',')} × ${PICKED.join('/')} × ${RUNS}), ${JOBS} in parallel, v${BUILD.version}`);

const results = [];
const started = Date.now();
let next = 0;
async function worker(id) {
  let page = await newPage();
  while (next < order.length) {
    const job = order[next++];
    let r;
    try {
      r = await page.evaluate(async ({ wing, policy, progress, force, ban, build, buildName, seed, cursed, human, aim, dodge, shhh }) => {
        // Seeded randomness: run k of a cell gets the same seed in every batch, so old-vs-new room size compares like with like.
        let a = (seed * 2654435761) >>> 0;
        Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
        const m = await import('/__bot/balance-bot.mjs');
        return m.playRun(window.__overdue, { wing, policy, progress, force, ban, build, buildName, cursed, human, aim, dodge, shhh });
      }, { wing: job.wing, policy: job.policy, progress: saveFor(job.renos, job.wing), force: FORCE, ban: BAN, build: BUILD_SET ? BUILD_SET[job.build] : [], buildName: job.build, seed: job.seed, cursed: CURSED, human: HUMAN, aim: AIM, dodge: DODGE, shhh: SHHH });
      if (page.pageErrors.length) { r.errors = [...(r.errors || []), ...page.pageErrors.splice(0)]; }
    } catch (e) {
      r = { wing: job.wing, policy: job.policy, outcome: 'error', room: 0, hearts: 0, fines: 0, time: 0, errors: [String(e.message || e).slice(0, 200)] };
      try { await page.context().close(); } catch { /* gone */ }
      page = await newPage();
    }
    results.push({ renos: job.renos, ...r });
    if (results.length % 10 === 0 || results.length === order.length) {
      const el = (Date.now() - started) / 1000;
      console.log(`  ${results.length}/${order.length} runs · ${Math.round(el)}s elapsed · ~${Math.round(el / results.length * (order.length - results.length))}s left`);
    }
  }
  await page.context().close();
}
await Promise.all(Array.from({ length: JOBS }, (_, i) => worker(i)));
await browser.close();
server.close();

const rows = aggregate(results);
const meta = { date: new Date().toISOString().slice(0, 10), runsPerCell: RUNS, version: BUILD.version, force: FORCE.map(([i, n]) => `${i}:${n}`).join(',') || 'none', rooms: ROOMS_FLAG ? 'old (pre-1.14.0)' : 'new', viewport: `${VW}x${VH}`, wings: WINGS, policies: PICKED, shhh: SHHH, renos: RENOS, seconds: Math.round((Date.now() - started) / 1000) };
const errs = results.filter((r) => r.outcome === 'error');
await writeFile(join(OUT, 'report.md'), renderReport(rows, { ...meta, roomInfo: (room, wing) => ({ goal: roomGoal(wing, room), kind: roomKind(wing, room) }) }) + (errs.length ? `\n## Errors\n\n${errs.length} run(s) failed to play and are excluded above:\n\n${[...new Set(errs.flatMap((r) => r.errors || []))].slice(0, 10).map((e) => `- ${e}`).join('\n')}\n` : ''));
if (BUILD_SET) {
  const kinds = Object.fromEntries(UPGRADES.map((u) => [u.id, u.kind]));
  const P = (v) => `${Math.round(v * 100)}%`;
  const L = [`# Build table (v${BUILD.version}, ${RUNS} runs per cell)`, '', '| Build | Wing | Runs | Picks/run | ≥1 Masterwork | ≥1 Combo | Clear |', '|---|---|---|---|---|---|---|'];
  for (const t of buildTable(results.map((r) => ({ ...r })), kinds).sort((a, b) => a.wing - b.wing || a.build.localeCompare(b.build))) L.push(`| ${t.build} | W${t.wing} | ${t.runs} | ${t.picks.toFixed(1)} | ${P(t.masterPct)} | ${P(t.comboPct)} | ${P(t.clearPct)} |`);
  await writeFile(join(OUT, 'build-table.md'), L.join('\n') + '\n');
  console.log(L.join('\n'));
}
await writeFile(join(OUT, 'report.json'), JSON.stringify({ meta, rows, findings: findings(rows), results }, null, 1));
console.log(`\nWrote ${OUT}/report.md and report.json in ${meta.seconds}s (${results.length} runs, ${errs.length} errors).`);
