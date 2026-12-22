// Is every librarian fair? The balance bot plays the same seeds with the same upgrades as each of them; NOT part of `npm run qa` or CI.
//   node scripts/librarian-balance.mjs [--wings=4,7] [--runs=40] [--who=courier,cat] [--renos=half,p65] [--duel=0.75]
// --renos: one preset per wing, in order. --duel: the chance the bot draws clean in the Deputy's duel.
// The bot plays worse than people: compare the librarians with each other, never read difficulty from it.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir, cpus } from 'node:os';
import { join, resolve } from 'node:path';
import { RENOVATIONS, normalizeProgress } from '../src/meta.js';
import { LIBRARIANS } from '../src/librarians.js';
import { WINGS } from '../src/story.js';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const arg = (name, dflt) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? dflt;
const wings = arg('wings', '4,7').split(',').map(Number), runs = Number(arg('runs', 40)), duel = Number(arg('duel', 0.75));
const who = arg('who', LIBRARIANS.map((l) => l.id).join(',')).split(',');
const renos = arg('renos', 'half,p65').split(',');
const SHARE = { none: 0, half: 0.5, p65: 0.65, max: 1 };
const ALL = LIBRARIANS.filter((l) => l.book).map((l) => l.id);
const save = (preset, id) => ({
  ...normalizeProgress({ unlocked: WINGS.length, reno: Object.fromEntries(RENOVATIONS.map((r) => [r.id, preset === 'max' ? r.max : r.max <= 1 ? 0 : Math.round(r.max * SHARE[preset])])) }),
  books: { v: 1, opened: WINGS.length, pages: [], librarians: ALL, who: id },
});

const tmp = mkdtempSync(join(tmpdir(), 'overdue-lib-'));
execFileSync(process.execPath, [join(ROOT, 'scripts/build.mjs'), join(tmp, 'index.html')], { stdio: 'pipe' });
const html = readFileSync(join(tmp, 'index.html'), 'utf8');
rmSync(tmp, { recursive: true, force: true });

const jobs = [];
for (const id of who) wings.forEach((wing, i) => { for (let k = 0; k < runs; k++) jobs.push({ id, wing, preset: renos[Math.min(i, renos.length - 1)], seed: wing * 1000 + k }); });
const browser = await chromium.launch(), results = [];
await Promise.all(Array.from({ length: Math.min(4, cpus().length) }, async () => {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, serviceWorkers: 'block' });
  await ctx.route('**/*', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/') return route.fulfill({ contentType: 'text/html', body: html });
    // the bot's own modules live in scripts/; it also reads the game's pure rules from src/
    const file = path.startsWith('/__bot/') ? join('scripts', path.slice(7)) : path.startsWith('/src/') ? path.slice(1) : null;
    return file && !file.includes('..') ? route.fulfill({ contentType: 'text/javascript', body: readFileSync(join(ROOT, file), 'utf8') }) : route.fulfill({ status: 404, body: '' });
  });
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const page = await ctx.newPage();
    // no animation frames and a frozen clock (as in qa/trace.mjs), so the same seed plays the same game
    await page.addInitScript(() => { try { localStorage.clear(); } catch { /* opaque page */ } window.requestAnimationFrame = () => 0; performance.now = () => 0; Date.now = () => 1700000000000; });
    await page.goto('http://overdue.test/?debug=1');
    await page.waitForFunction(() => window.__overdue, null, { polling: 50 });
    const r = await page.evaluate(async ({ wing, progress, seed, duel }) => {
      const m = await import('/__bot/balance-bot.mjs');   // before seeding: a frame drawn during an await would use up random numbers
      let a = (seed * 2654435761) >>> 0;
      Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      window.__overdue.lib.autoDuel(duel);
      const r = m.playRun(window.__overdue, { wing, policy: 'mixed', progress });
      return { outcome: r.outcome, room: r.room, who: window.__overdue.game.who, errors: r.errors, trapped: window.__overdue.ghostStat.trapped || 0 };
    }, { wing: job.wing, progress: save(job.preset, job.id), seed: job.seed, duel });
    await page.close();
    if (r.who !== job.id) throw new Error(`asked for ${job.id}, played ${r.who}`);
    results.push({ ...job, ...r });
    if (results.length % 100 === 0) console.error(`  ${results.length} runs`);
  }
  await ctx.close();
}));
await browser.close();

for (const r of results.filter((r) => r.outcome === 'error' || r.outcome === 'timeout')) console.log('  !', r.id, r.wing, r.seed, r.outcome, 'room', r.room, JSON.stringify(r.errors).slice(0, 160));
const rate = (list) => (100 * list.filter((r) => r.outcome === 'clear').length) / (list.length || 1);
const mean = (list) => list.reduce((s, r) => s + r.room, 0) / (list.length || 1);
console.log(`| Librarian | ${wings.map((w) => `Wing ${w} clear | room`).join(' | ')} | Both | vs courier | errors |`);
console.log(`|---|${wings.map(() => '---|---|').join('')}---|---|---|`);
const base = rate(results.filter((r) => r.id === 'courier'));
for (const id of who) {
  const mine = results.filter((r) => r.id === id);
  const cells = wings.map((w) => { const l = mine.filter((r) => r.wing === w); return `${rate(l).toFixed(1)}% | ${mean(l).toFixed(1)}`; });
  console.log(`| ${id} | ${cells.join(' | ')} | ${rate(mine).toFixed(1)}% | ${(rate(mine) - base >= 0 ? '+' : '') + (rate(mine) - base).toFixed(1)} | ${mine.filter((r) => r.outcome === 'error' || r.outcome === 'timeout').length} |`);
}
if (who.includes('archivist')) console.log(`monsters on a trap when the bot set them off, per Archivist run: ${(results.filter((r) => r.id === 'archivist').reduce((a, r) => a + r.trapped, 0) / results.filter((r) => r.id === 'archivist').length).toFixed(1)}`);
