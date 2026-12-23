// First against second Masterwork (2.3), same chapter, seeds and save: `node scripts/masterworks-balance.mjs` (NOT part of npm run qa).
// Every game starts with the perk at 3/3 (so its Masterwork is there from room 1) and the bot picks the rest. Clear rates must be within 7 points.
//   --perks=bookmark,trilogy (default: all)  --wings=7,20,30  --runs=40  --renos=none,max,max (none|half|max per wing: saves where the bot wins some and loses some)  --seed=100  --only=first|second  --jobs=4
//   --keep=<file>: games of the FIRST Masterworks are written there and reused, so only the second ones are played again while tuning
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { execSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { RENOVATIONS, normalizeProgress } from '../src/meta.js';
import { SECONDS } from '../src/second-masterworks.js';
import { sandbox } from './sandbox.mjs';

const ROOT = resolve(new URL('..', import.meta.url).pathname), arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const PERKS = arg('perks', SECONDS.map((u) => u.requires[0]).join(',')).split(','), WINGS = arg('wings', '7,20,30').split(',').map(Number), RUNS = Number(arg('runs', 40)), SEED = Number(arg('seed', 100));
const JOBS = Number(arg('jobs', Math.min(4, cpus().length))), KINDS = arg('only', '') ? [arg('only', '')] : ['first', 'second'], SHARE = arg('renos', 'none,max,max').split(',').map((r) => ({ none: 0, half: 0.5, max: 1 })[r]);
const saves = Object.fromEntries(WINGS.map((w, i) => [w, normalizeProgress({ unlocked: 99, reno: Object.fromEntries(RENOVATIONS.map((r) => [r.id, Math.floor(r.max * (SHARE[i] ?? SHARE.at(-1)))])) })]));
execSync('npm run build --silent', { cwd: ROOT, stdio: 'pipe' });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript' };
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname), dir = path.startsWith('/__bot/') ? ['scripts', path.slice(7)] : path.startsWith('/src/') ? ['src', path.slice(5)] : ['dist', 'overdue.html'], file = join(ROOT, ...dir);
  try { if (!file.startsWith(ROOT)) throw new Error('out'); res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' }).end(await readFile(file)); } catch { res.writeHead(404).end(); }
}).listen(0);
let browser = await chromium.launch(), pages = 0;
async function play(perk, kind, wing, seed) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } }); await ctx.addInitScript(sandbox); const page = await ctx.newPage(); page.on('pageerror', (e) => console.log('page error:', perk, kind, e.message));
  await page.goto(`http://localhost:${server.address().port}/?debug=1&events=1`); await page.waitForFunction(() => window.__overdue, null, { timeout: 30000, polling: 50 });
  const r = await page.evaluate(async ({ perk, kind, wing, seed, progress, policy }) => {
    const m = await import('/__bot/balance-bot.mjs'), o = window.__overdue; window.__reseed((seed * 2654435761) >>> 0); o.game.time = 0; if (kind === 'second') o.second(perk);
    const q = m.playRun(o, { wing, policy, progress, force: [[perk, 3]] }); return { clear: q.outcome === 'clear', room: q.room, errors: q.errors || [] };
  }, { perk, kind, wing, seed, progress: saves[wing], policy: wing > 18 ? 'mixed' : 'rare' });
  await ctx.close(); return r;
}
const KEEP = arg('keep', ''), kept = new Map(KEEP && existsSync(KEEP) ? readFileSync(KEEP, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
const jobs = []; for (const perk of PERKS) for (const wing of WINGS) for (const kind of KINDS) for (let i = 0; i < RUNS; i++) jobs.push({ perk, wing, kind, seed: SEED + i });
const out = new Map(), t0 = Date.now(); let next = 0;
const pct = (l) => 100 * l.filter((r) => r.clear).length / l.length, room = (l) => l.reduce((a, r) => a + r.room, 0) / l.length;
/** One line per perk, as soon as its last game is in. */
function report(perk) {
  if (WINGS.some((w) => KINDS.some((k) => (out.get(`${perk} ${w} ${k}`) || []).length < RUNS))) return;
  const all = Object.fromEntries(KINDS.map((k) => [k, WINGS.flatMap((w) => out.get(`${perk} ${w} ${k}`))]));
  console.log(`${perk.padEnd(13)} ${WINGS.map((w) => `wing ${w}: ${KINDS.map((k) => { const l = out.get(`${perk} ${w} ${k}`); return `${pct(l).toFixed(0)}% (room ${room(l).toFixed(1)})`; }).join(' / ')}`).join('  ')}  ALL ${KINDS.map((k) => `${pct(all[k]).toFixed(0)}%`).join(' / ')}${KINDS.length > 1 ? `  second ${(pct(all.second) - pct(all.first)).toFixed(0)} points` : ''}`);
}
// a fresh browser every 200 games: one dies near 350 fresh pages
while (next < jobs.length) { const end = Math.min(jobs.length, next + 200); await Promise.all(Array.from({ length: JOBS }, async () => { while (next < end) { const j = jobs[next++], id = `${j.perk} ${j.wing} ${j.seed}`, old = j.kind === 'first' && kept.get(id), r = old || await play(j.perk, j.kind, j.wing, j.seed), k = `${j.perk} ${j.wing} ${j.kind}`; if (KEEP && j.kind === 'first' && !old) appendFileSync(KEEP, JSON.stringify([id, r]) + '\n'); out.set(k, [...(out.get(k) || []), r]); pages += old ? 0 : 1; report(j.perk); } })); if (next < jobs.length) { await browser.close(); browser = await chromium.launch(); } }
const errs = [...out.values()].flat().flatMap((r) => r.errors); console.log(`${pages} games in ${((Date.now() - t0) / 1000).toFixed(0)} s${errs.length ? ` · ERRORS ${errs.length}: ${errs[0]}` : ''}`);
await browser.close(); server.close();
