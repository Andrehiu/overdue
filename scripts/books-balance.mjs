// The book balance check (stage 4 on): `node scripts/books-balance.mjs` (NOT part of npm run qa).
// 1. A few bot "campaigns" play the chapters in order on a fresh save, retrying until clear and spending every fine on the cheapest
//    Renovation, which gives the upgrades a player would own on arriving at each chapter.
// 2. Then --runs games per chapter from those saves: clear rate, the Night Editor's hits per minute, torn pages found.
//   --dist=<folder> (another build, e.g. of an older commit)  --saves=<file> (write the campaigns' saves there, or reuse them)
//   --measure=11,13 (measure only these; campaigns still play --wings in order) --loud=1 (Sunken Stacks: never SHHH!)
//   --hunt=1 (hold SHHH! until a loud page drops)  --runs=40 --campaigns=8 --wings=1,2,4,7,10 --policy=rare --human=0 --jobs=4
//   --renos=max (books 3 on: every Renovation, no campaigns)  --style=quiet|loud|lure (The Horror)
//   --json=<file> (with one --measure: every run's trace)
//   --seed=100 (the first measured game's seed)
// The door policy is 'rare' for books 1 and 2 and 'mixed' from book 3 unless --policy is given (as those books were first measured).
// One chapter per process (--measure=N with a shared --saves file): the browser dies near 350 fresh pages.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { execSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { RENOVATIONS, normalizeProgress, canBuy, buy, nextCost } from '../src/meta.js';
import { PAGES } from '../src/torn-pages.js';
import { sandbox } from './sandbox.mjs';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const arg = (name, dflt) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? dflt;
const RUNS = Number(arg('runs', 40)), CAMPAIGNS = Number(arg('campaigns', 8)), WINGS = arg('wings', '1,2,4,7,10').split(',').map(Number);
const MEASURE = arg('measure', '') ? arg('measure', '').split(',').map(Number) : WINGS, LOUD = arg('loud', '0') === '1';
const HUNT = arg('hunt', '0') === '1', POLICY = arg('policy', ''), STYLE = arg('style', 'quiet'), MAX_RENOS = arg('renos', '') === 'max', HUMAN = arg('human', '0') === '1', JOBS = Number(arg('jobs', Math.min(4, cpus().length))), TRIES = 6;

const DIST = resolve(ROOT, arg('dist', 'dist')), SAVES = arg('saves', '');
if (!process.argv.some((a) => a.startsWith('--dist='))) execSync('npm run build --silent', { cwd: ROOT, stdio: 'pipe' });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript' };
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const dir = path.startsWith('/__bot/') ? ['scripts', path.slice(7)] : path.startsWith('/src/') ? ['src', path.slice(5)] : null;
  const file = dir ? join(ROOT, ...dir) : join(DIST, 'overdue.html');
  try { if (!file.startsWith(ROOT)) throw new Error('out'); res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' }).end(await readFile(file)); }
  catch { res.writeHead(404).end(); }
}).listen(0);
let browser = await chromium.launch(), opened = 0;
/** A fresh game per run: nothing carries over, so a seed always plays the same game. */
async function fresh() {
  if (++opened % 250 === 0) { const old = browser; browser = await chromium.launch(); setTimeout(() => old.close(), 200000); }   // one browser dies near 350 pages
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  await ctx.addInitScript(sandbox);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('page error:', e.message));
  await page.goto(`http://localhost:${server.address().port}/?debug=1&events=1`);
  await page.waitForFunction(() => window.__overdue, null, { timeout: 15000, polling: 50 });
  return page;
}

const play = async (wing, progress, seed) => {
  const page = await fresh();
  const out = await page.evaluate(async ({ wing, progress, seed, policy, human, hunt, loud, style }) => {
    const m = await import('/__bot/balance-bot.mjs');
    window.__reseed((seed * 2654435761) >>> 0);
    window.__overdue.game.time = 0;
    const r = m.playRun(window.__overdue, { wing, policy, progress, human, hunt, loud, style });
    return { quiet: r.quiet, duels: r.duels, outcome: r.outcome, killer: r.record?.killer, room: r.room, errors: r.errors, taken: r.metrics?.taken || {}, bossSecs: r.bossSecs, pageSeen: r.pageSeen, pageFound: r.pageFound, warns: r.warns, wet: r.wet, frames: r.frames, trace: r.trace, time: window.__overdue.game.time, after: window.__overdue.progress };
  }, { wing, progress, seed, policy: POLICY || (wing > 18 ? 'mixed' : 'rare'), human: HUMAN, hunt: HUNT, loud: LOUD, style: STYLE });
  await page.context().close();
  return out;
};

/** Spend everything on the cheapest Renovation that can be bought. */
function shop(p) {
  for (;;) {
    const next = RENOVATIONS.filter((r) => canBuy(p, r.id)).sort((a, b) => nextCost(p, a.id) - nextCost(p, b.id))[0];
    if (!next) return p;
    p = buy(p, next.id);
  }
}

/** What happened in one room: how many entered, died there, hearts lost there by source. */
function roomReport(out, room) {
  const lost = {}; let entered = 0, died = 0;
  for (const r of out) {
    const i = r.trace.findIndex((t) => t.room === room); if (i < 0) continue;
    entered++; if (r.outcome !== 'clear' && r.room === room) died++;
    const after = r.trace[i + 1]?.taken || r.taken;
    for (const [k, v] of Object.entries(after)) { const d = v - (r.trace[i].taken[k] || 0); if (d > 0) lost[k] = (lost[k] || 0) + d; }
  }
  return `room ${room}: entered ${entered}, died ${died}, hearts lost ${JSON.stringify(Object.fromEntries(Object.entries(lost).sort((a, b) => b[1] - a[1])))}`;
}

async function pool(jobs, fn) { let next = 0; await Promise.all(Array.from({ length: JOBS }, async () => { while (next < jobs.length) await fn(jobs[next++]); })); }

const kept = SAVES && existsSync(SAVES);
const maxed = normalizeProgress({ unlocked: 99, reno: Object.fromEntries(RENOVATIONS.map((r) => [r.id, r.max])) });
const saves = MAX_RENOS ? Object.fromEntries(MEASURE.map((w) => [w, Array(CAMPAIGNS).fill(maxed)])) : kept ? JSON.parse(readFileSync(SAVES, 'utf8')) : Object.fromEntries(WINGS.map((w) => [w, []]));
if (!kept && !MAX_RENOS) await pool(Array.from({ length: CAMPAIGNS }, (_, i) => i), async (c) => {
  let save = normalizeProgress({});
  for (const wing of WINGS) {
    saves[wing][c] = save;
    for (let t = 0; t < TRIES; t++) {
      const r = await play(wing, save, 9000 + c * 100 + wing * 7 + t);
      save = shop(normalizeProgress(r.after));
      if (r.outcome === 'clear') { console.log(`campaign ${c}: wing ${wing} after ${t + 1}`); break; }
    }
  }
});
if (SAVES && !kept && !MAX_RENOS) await writeFile(SAVES, JSON.stringify(saves));

console.log(`books balance: ${RUNS} runs per chapter, ${CAMPAIGNS} campaigns, policy ${POLICY || 'by book'}${HUMAN ? ', human-like' : ''}`);
for (const wing of MEASURE) {
  const out = [];
  await pool(Array.from({ length: RUNS }, (_, i) => i), async (i) => {
    // no torn pages in the save, so every run can find its chapter's
    const s = saves[wing][i % CAMPAIGNS], save = { ...s, books: { ...s.books, pages: [] } };
    out.push(await play(wing, save, Number(arg('seed', 100)) + i));
  });
  const n = (f) => out.filter(f).length, errors = out.flatMap((r) => r.errors || []);
  const hits = out.reduce((a, r) => a + Object.entries(r.taken).filter(([k]) => k.startsWith('boss:editor') || k.startsWith('page:editor')).reduce((x, [, v]) => x + v, 0), 0);
  const secs = out.reduce((a, r) => a + (r.bossSecs || 0), 0), renos = saves[wing].reduce((a, s) => a + Object.values(s.reno).reduce((x, y) => x + y, 0), 0) / CAMPAIGNS;
  const lost = {}; for (const r of out) for (const [k, v] of Object.entries(r.taken)) lost[k] = (lost[k] || 0) + v;
  const q = out.reduce((a, r) => ({ hits: a.hits + (r.quiet?.hits || 0), time: a.time + (r.quiet?.time || 0) }), { hits: 0, time: 0 });
  const died = {}; for (const r of out) if (r.outcome !== 'clear') died[r.room] = (died[r.room] || 0) + 1;
  if (arg('json', '')) await writeFile(arg('json', ''), JSON.stringify(out.map((r) => ({ wing, outcome: r.outcome, room: r.room, taken: r.taken, trace: r.trace, time: r.time }))));
  console.log(`wing ${wing}: clear ${n((r) => r.outcome === 'clear')}/${RUNS} · renovation levels ${renos.toFixed(1)} · died in room ${JSON.stringify(died)}`
    + ` · reached boss ${n((r) => r.bossSecs > 0)}${wing === 10 ? ` · editor hits/min ${secs ? (hits * 60 / secs).toFixed(2) : '-'} over ${Math.round(secs)} s, ${out.reduce((a, r) => a + (r.warns || 0), 0)} warnings` : ''}`
    + (out.some((r) => r.frames) ? ` · in water ${(100 * out.reduce((a, r) => a + (r.wet || 0), 0) / Math.max(1, out.reduce((a, r) => a + (r.frames || 0), 0))).toFixed(0)}%` : '')
    + ` · median ${Math.round(out.map((r) => r.time).sort((a, b) => a - b)[out.length >> 1])} s`
    + (n((r) => r.outcome === 'clear') ? ` · cleared median ${Math.round(out.filter((r) => r.outcome === 'clear').map((r) => r.time).sort((a, b) => a - b)[n((r) => r.outcome === 'clear') >> 1])} s` : '')
    + (q.time ? ` · Quiet One hits/min ${(q.hits * 60 / q.time).toFixed(2)}` : '')
    + ` · hearts lost ${Object.entries(lost).sort((a, b) => b[1] - a[1]).slice(0, arg('all', '') ? 99 : 8).map(([k, v]) => `${k} ${v}`).join(', ')}`
    + (arg('rooms', '') ? ` · ${roomReport(out, Number(arg('rooms', '')))}` : '')
    + (PAGES[wing] ? ` · page out ${n((r) => r.pageSeen)}, found ${n((r) => r.pageFound)}` : '') + (errors.length ? ` · errors ${errors.length}: ${errors[0]}` : ''));
}
await browser.close(); server.close();
