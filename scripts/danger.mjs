// How dangerous is one monster kind? A room holding only N of it, the balance bot playing, hearts not running out.
//   node scripts/danger.mjs [--kinds=puff,hog] [--n=4] [--seconds=60] [--runs=8]      (needs a build: npm run build)
// Per minute one of them is alive: attacks started (warnings) and hearts it takes; and how many die before their first warning.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { RENOVATIONS, normalizeProgress } from '../src/meta.js';
import { sandbox } from './sandbox.mjs';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const KINDS = arg('kinds', 'bunny,notice,elite,snapdragon,puff,hog,mantis').split(',');
const WING = { tick: 36, shark: 36, crab: 36, cuckoo: 36, pen: 41, blot: 41, draft: 41 };
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const dir = path.startsWith('/__bot/') ? ['scripts', path.slice(7)] : path.startsWith('/src/') ? ['src', path.slice(5)] : null;
  try { res.writeHead(200, { 'Content-Type': ['.js', '.mjs'].includes(extname(dir?.[1] || '')) ? 'text/javascript' : 'text/html' }).end(await readFile(dir ? join(ROOT, ...dir) : join(ROOT, 'dist/overdue.html'))); }
  catch { res.writeHead(404).end(); }
}).listen(0);
const browser = await chromium.launch();
const progress = normalizeProgress({ unlocked: 99, reno: Object.fromEntries(RENOVATIONS.map((r) => [r.id, r.max])) });

for (const kind of KINDS) {
  const sum = { secs: 0, alive: 0, warns: 0, hits: 0, born: 0, died: 0, early: 0 };
  for (let run = 0; run < +arg('runs', 8); run++) {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
    await ctx.addInitScript(sandbox);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.log('page error:', e.message));
    await page.goto(`http://localhost:${server.address().port}/?debug=1`);
    await page.waitForFunction(() => window.__overdue, null, { timeout: 15000, polling: 50 });
    const r = await page.evaluate(async ({ kind, progress, seed, n, seconds, wing }) => {
      const bot = await import('/__bot/balance-bot.mjs'), books = await import('/__bot/bot-books.mjs'), o = window.__overdue;
      window.__reseed(seed); o.drive(true); o.setProgress(progress); o.startRun('story', wing); o.startWave(3);
      const type = kind === 'elite' ? 'bunny' : kind, seen = new Map(), out = { secs: 0, alive: 0, warns: 0, hits: 0, born: 0, died: 0, early: 0 };
      const WARN = ['warn', 'curl', 'unfold', 'aim', 'ready'];
      let prev = null;
      const play = books.playFor(wing), mem = {}, book = play && ((mv) => play(o, mv, mem, { careless: '0', style: 'quiet' }));   // walks out of warnings, as in the balance runs
      for (let step = 0; step < seconds * 30 && o.game.state === 'playing'; step++) {
        o.clearSpawns(); o.player.hp = 999;
        let mine = 0;
        for (const e of o.enemies) if (seen.has(e) && !e.dead) mine++;
        for (let tries = 0; mine < n && tries < 40; tries++) {
          const x = 30 + Math.random() * (o.W - 60), y = 30 + Math.random() * (o.H - 60);
          if (o.isSolid(x, y) || Math.hypot(x - o.player.x, y - o.player.y) < 220) continue;
          const e = o.makeEnemy(type, x, y, kind === 'elite' ? { elite: true } : {});
          seen.set(e, { state: null, warns: 0 }); out.born++; mine++;
        }
        prev = bot.think(o, prev, false, book);
        o.stepN(4);
        out.secs += 1 / 30;
        for (const [e, m] of seen) {
          if (m.gone) continue;
          if (e.dead) { m.gone = true; out.died++; if (!m.warns) out.early++; continue; }
          out.alive += 1 / 30;
          const s = e.w?.state ?? null;
          if (s !== m.state && WARN.includes(s)) { m.warns++; out.warns++; }
          m.state = s;
        }
      }
      out.hits = Object.values(o.runCounters.taken).reduce((a, b) => a + b, 0);
      out.by = { ...o.runCounters.taken };
      return out;
    }, { kind, progress, seed: 1000 + run * 77, n: +arg('n', 4), seconds: +arg('seconds', 60), wing: WING[kind] || 31 });
    await ctx.close();
    for (const k of Object.keys(sum)) if (k !== 'by') sum[k] += r[k];
    for (const [k, v] of Object.entries(r.by)) (sum.by ||= {})[k] = (sum.by[k] || 0) + v;
  }
  const m = sum.alive / 60;
  console.log(`${kind.padEnd(11)} warnings/min alive ${(sum.warns / m).toFixed(2)} · hearts/min alive ${(sum.hits / m).toFixed(3)} · hearts/room-minute ${(sum.hits / (sum.secs / 60)).toFixed(2)} · mean life ${(sum.alive / Math.max(1, sum.born)).toFixed(1)} s · died before a warning ${sum.died ? Math.round((100 * sum.early) / sum.died) : 0}% · ${JSON.stringify(sum.by || {})}`);
}
await browser.close(); server.close();
