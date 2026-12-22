// The Horror's balance runs: node scripts/balance-horror.mjs [--wings=19,20] [--runs=40] [--styles=quiet,loud,lure] [--renos=max] [--jobs=4] [--out=balance-horror]
// The player has every Renovation by book 3: the ten main chapters before it pay about 4,000 fines on first clears alone, lost runs
// and replays pay more, and every Renovation together costs 5,186.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { execSync } from 'node:child_process';
import { readFile, mkdir, cp, writeFile } from 'node:fs/promises';
import { cpus } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { RENOVATIONS, normalizeProgress } from '../src/meta.js';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const arg = (name, dflt) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? dflt;
const OUT = join(ROOT, arg('out', 'balance-report')), SITE = join(OUT, 'site');
const RUNS = Number(arg('runs', 40)), WINGS = arg('wings', '19,20,21,22,23').split(',').map(Number), STYLES = arg('styles', 'quiet').split(',');
const JOBS = Math.max(1, Number(arg('jobs', Math.min(4, cpus().length))));
const share = { none: 0, half: 0.5, p80: 0.8, max: 1 }[arg('renos', 'max')];
const progress = normalizeProgress({ unlocked: 99, reno: Object.fromEntries(RENOVATIONS.map((r) => [r.id, Math.round(r.max * share)])) });

await mkdir(SITE, { recursive: true });
execSync('npm run build --silent', { cwd: ROOT, stdio: 'pipe' });
await cp(join(ROOT, 'dist/overdue.html'), join(SITE, 'index.html'));
await cp(join(ROOT, 'dist/version.json'), join(SITE, 'version.json'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname), bot = path.startsWith('/__bot/');
  const base = bot ? join(ROOT, 'scripts') : SITE, file = join(base, bot ? path.slice(7) : path.endsWith('/') ? 'index.html' : path);
  if (!file.startsWith(base)) { res.writeHead(403).end(); return; }
  try { const body = await readFile(file); res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' }).end(body); }
  catch { res.writeHead(404).end(); }
}).listen(0);
const URL0 = `http://localhost:${server.address().port}/?debug=1`;
const browser = await chromium.launch();
async function newPage() {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: false });
  await ctx.addInitScript(() => { try { localStorage.setItem('overdue.settings.v1', JSON.stringify({ sfx: false, music: false })); } catch { /* blocked */ } });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  await page.goto(URL0);
  await page.waitForFunction(() => window.__overdue, null, { timeout: 15000 });
  return page;
}
const jobs = [];
for (let i = 0; i < RUNS; i++) for (const wing of WINGS) for (const style of STYLES) jobs.push({ wing, style, seed: i + 1 });
const results = [];
let next = 0;
async function worker() {
  const page = await newPage();
  while (next < jobs.length) {
    const job = jobs[next++];
    const r = await page.evaluate(async ({ wing, style, seed, progress }) => {
      let a = (seed * 2654435761) >>> 0;
      Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      const m = await import('/__bot/balance-horror-bot.mjs');
      return m.playRun(window.__overdue, { wing, style, policy: 'mixed', progress });
    }, { ...job, progress });
    if (page.errors.length) r.error = page.errors.splice(0).join(' | ').slice(0, 400);
    results.push(r);
    if (results.length % 20 === 0) console.log(`  ${results.length}/${jobs.length}`);
  }
}
await Promise.all(Array.from({ length: JOBS }, worker));
await browser.close();
server.close();

const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
console.log('wing style runs clear% avgRoom QuietHits/min dmgFromIt% bossSecs(avg) errors');
for (const wing of WINGS) for (const style of STYLES) {
  const r = results.filter((x) => x.wing === wing && x.style === style), sum = (f) => r.reduce((a, x) => a + f(x), 0);
  console.log([wing, style, r.length, Math.round((100 * r.filter((x) => x.outcome === 'clear').length) / r.length), avg(r.map((x) => x.room)).toFixed(1),
    (sum((x) => x.quiet.hits) / Math.max(1, sum((x) => x.quiet.time) / 60)).toFixed(2), Math.round((100 * sum((x) => x.quiet.dealt)) / Math.max(1, sum((x) => x.quiet.all))),
    avg(r.flatMap((x) => (x.outcome === 'clear' ? x.bossKills.slice(-1) : []))).toFixed(0), r.filter((x) => x.outcome === 'error' || x.outcome === 'timeout').length].join(' '));
}
const taken = {};
for (const r of results) for (const [k, v] of Object.entries(r.taken)) taken[k] = (taken[k] || 0) + v;
console.log('hearts lost to:', Object.entries(taken).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `${k} ${v}`).join(', '));
const bad = results.find((x) => x.error);
if (bad) console.log('first error:', bad.wing, bad.error);
await writeFile(join(OUT, 'horror.json'), JSON.stringify(results));
