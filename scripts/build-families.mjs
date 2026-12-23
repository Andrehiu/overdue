// How long does each perk family take against a boss? (NOT part of npm run qa; needs npm run build)
//   node scripts/build-families.mjs --mode=boss|author|crowd|full --wings=28,34 [--fam=multi,bounce] [--seeds=4] [--jobs=4] [--dist=dist]
// boss/author: the boss room alone, 8 perk levels of one family, all Renovations, hearts held 2 short of full (no deaths). crowd: damage/s in room 6.
// full: whole chapters, the bot's perk picks steered to the family (--fam=normal: not steered), reporting clears.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { cpus } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { RENOVATIONS, normalizeProgress } from '../src/meta.js';
import { sandbox } from './sandbox.mjs';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
export const FAMILIES = { multi: ['trilogy', 'plottwist', 'footnotes'], bounce: ['bookmark', 'dewey', 'spinebreaker'], status: ['leakypen', 'static', 'popup'], pet: ['audiobook', 'librarycat', 'lastchapter'], normal: [],
  petbounce: ['librarycat', 'bookmark', 'audiobook'], inkbounce: ['leakypen', 'bookmark', 'static'], multibounce: ['trilogy', 'bookmark', 'dewey'],
  allround: ['trilogy', 'bookmark', 'leakypen', 'audiobook', 'footnotes', 'dewey', 'static', 'librarycat'] };   // three perks: 3 + 3 + 2 levels
const MODE = arg('mode', 'boss'), WINGS = arg('wings', '10,18,23,28,33,38,43').split(',').map(Number), FAMS = arg('fam', 'multi,bounce,status,pet').split(',');
const SEEDS = +arg('seeds', 4), JOBS = +arg('jobs', Math.min(4, cpus().length)), DIST = resolve(ROOT, arg('dist', 'dist'));
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const dir = path.startsWith('/__bot/') ? ['scripts', path.slice(7)] : path.startsWith('/src/') ? ['src', path.slice(5)] : null;
  try { res.writeHead(200, { 'Content-Type': ['.js', '.mjs'].includes(extname(dir?.[1] || '')) ? 'text/javascript' : 'text/html' }).end(await readFile(dir ? join(ROOT, ...dir) : join(DIST, 'overdue.html'))); }
  catch { res.writeHead(404).end(); }
}).listen(0);
const browser = await chromium.launch();
const progress = normalizeProgress({ unlocked: 99, reno: Object.fromEntries(RENOVATIONS.map((r) => [r.id, r.max])) });

async function play(wing, fam, seed) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  await ctx.addInitScript(sandbox);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('page error:', e.message));
  await page.goto(`http://localhost:${server.address().port}/?debug=1&events=1`);
  await page.waitForFunction(() => window.__overdue, null, { timeout: 15000, polling: 50 });
  const out = await page.evaluate(async ({ wing, progress, seed, mode, perks, ban }) => {
    const bot = await import('/__bot/balance-bot.mjs'), books = await import('/__bot/bot-books.mjs'), { roomsIn } = await import('/src/story.js'), o = window.__overdue;
    window.__reseed((seed * 2654435761) >>> 0); o.game.time = 0;
    if (mode === 'full') {
      const r = bot.playRun(o, { wing, policy: 'mixed', progress, build: perks, ban });
      return { clear: r.outcome === 'clear', room: r.room, time: r.time, boss: r.bossSecs || 0, errors: r.errors };
    }
    o.drive(true); o.setProgress(progress);
    if (mode === 'author') o.startAuthor('author-horror', wing);
    else { o.startRun('story', wing); o.startWave(mode === 'crowd' ? 6 : roomsIn(wing)); }
    for (let i = 0; i < 8 && perks.length; i++) o.grant(perks[i % perks.length]);
    const play = books.playFor(wing), mem = {}, book = play && ((mv) => play(o, mv, mem, { careless: '0', style: 'quiet' }));
    let prev = null, seen = false, t = 0;
    const dealt = () => Object.values(o.runCounters.dealt).reduce((a, b) => a + b, 0), before = dealt();
    while (t < (mode === 'crowd' ? 40 : 420) && o.game.state === 'playing') {
      o.player.hp = Math.max(1, o.stats.maxHp - 2);
      prev = bot.think(o, prev, false, book); o.stepN(4); t += 1 / 30;
      const b = o.enemies.find((e) => e.type === 'boss');
      if (b) seen = true; else if (seen) break;
    }
    const b = o.enemies.find((e) => e.type === 'boss');
    return { t, seen, left: b ? b.hp / b.maxHp : 0, dps: (dealt() - before) / t, by: { ...(o.runCounters.bossDealt || {}) }, thrown: o.runCounters.thrown, hit: o.runCounters.thrownHit, errors: [] };
  }, { wing, progress, seed, mode: MODE, perks: FAMILIES[fam] || [], ban: fam === 'nomulti' ? FAMILIES.multi : [] });   // nomulti: the normal bot, never taking a Multi-shot card if it can help it
  await ctx.close();
  return out;
}

const jobs = WINGS.flatMap((w) => FAMS.map((f) => [w, f])), results = new Map();
let next = 0;
await Promise.all(Array.from({ length: JOBS }, async () => {
  while (next < jobs.length) {
    const [w, f] = jobs[next++], out = [];
    for (let s = 0; s < SEEDS; s++) out.push(await play(w, f, 100 + s));
    const med = (k) => out.map((r) => r[k]).sort((a, b) => a - b)[out.length >> 1];
    results.set(`${w} ${f}`, MODE === 'full' ? `clear ${out.filter((r) => r.clear).length}/${SEEDS} · died in rooms ${out.filter((r) => !r.clear).map((r) => r.room).sort((a, b) => a - b).join(',')} · boss fights ${out.filter((r) => r.boss > 0).length}, lost there ${out.filter((r) => r.boss > 0 && !r.clear).length}, boss s ${Math.round(out.reduce((a, r) => a + r.boss, 0))} · run s ${out.reduce((a, r) => a + r.time, 0)}`
      : MODE === 'crowd' ? `dps ${Math.round(med('dps'))}` : `time ${Math.round(med('t'))} s · left ${Math.round(100 * med('left'))}%`);
    if (arg('by', '')) console.log(`  ${w} ${f} boss damage ${JSON.stringify(out[0].by)} · thrown ${out[0].thrown}, hit ${out[0].hit}`);
    console.log(`wing ${w} ${f} · ${results.get(`${w} ${f}`)}${out.some((r) => r.errors?.length) ? ' · errors ' + out.flatMap((r) => r.errors)[0] : ''}`);
  }
}));
await browser.close(); server.close();
