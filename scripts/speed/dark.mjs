// What the moonlit edge costs: 60 monsters standing in the dark, the same picture drawn by an old and a new checkout, alternating.
//   node scripts/speed/dark.mjs <old checkout> [new checkout = .]     env: ROUNDS (6), FRAMES (30), THROTTLE (2), MODE=raster|js, ONLY=wing,wing
// raster (default): CPU canvas with a 1 px read after each frame, so filling the pixels counts. js: the time to issue the frame, one a real animation frame. No GPU here, so phone numbers differ.
import { buildHtml, openGame, launch } from './common.mjs';

const ROUNDS = +process.env.ROUNDS || 6, FRAMES = +process.env.FRAMES || 30, THROTTLE = +process.env.THROTTLE || 2, RASTER = process.env.MODE !== 'js';
const ROOMS = [[1, 5, ['bunny', 'notice', 'patron', 'golem', 'worm']], [27, 6, ['bunny', 'patron', 'tumble', 'rattler', 'dust', 'vulture']], [32, 6, ['bunny', 'patron', 'snapdragon', 'puff', 'hog']], [37, 6, ['bunny', 'patron', 'tick', 'crab']]].filter(([w]) => !process.env.ONLY || process.env.ONLY.split(',').includes(String(w)));

const setUp = ([wing, room, types]) => {
  const o = window.__overdue; window.__reseed(7); o.drive(true); o.unlockAll(); o.startRun('story', wing); o.startWave(room); o.god(); o.stepN(30); o.killAll(); o.enemies.length = 0; o.texts.length = 0; o.game.bannerT = 0;
  o.player.x = o.W * 0.1; o.player.y = o.H * 0.88; let lead = null;
  for (let i = 0; i < 60; i++) {   // rows across the dark middle band, between the lamps
    const type = types[i % types.length], x = o.W * (0.26 + 0.5 * ((i % 12) / 11)), y = o.H * (0.12 + 0.7 * (Math.floor(i / 12) / 4)), e = o.makeEnemy(type, x, y);
    e.elite = false; e.t = i * 0.13; if (type === 'worm') { e.leader = lead; if (lead) { e.x = lead.x + 14; e.y = lead.y + 4; } lead = i % 25 === 24 ? null : e; }
  }
  o.stepN(1); for (let i = 0; i < 15; i++) { o.game.time += 1 / 60; o.render(); }
  return { foes: o.enemies.length, dark: o.enemies.filter((e) => e._dark > 0.05).length };
};
const frames = async ([n, raster]) => {
  const o = window.__overdue, ctx = document.querySelector('canvas').getContext('2d'), t = [];
  for (let i = 0; i < n; i++) { o.game.time += 1 / 60; if (!raster) await new Promise((r) => window.__raf(r)); const a = window.__now(); o.render(); if (raster) ctx.getImageData(0, 0, 1, 1); t.push(window.__now() - a); }
  return t.sort((a, b) => a - b)[n >> 1];
};
const [oldRoot, newRoot = '.'] = process.argv.slice(2), html = [buildHtml(oldRoot), buildHtml(newRoot)], browser = await launch(RASTER), median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
console.log(`${RASTER ? 'raster' : 'js'}, CPU slowed ${THROTTLE}x, median ms per frame, old -> new`);
for (const r of ROOMS) {
  const pages = []; for (const h of html) { const { page, ctx, errors } = await openGame(browser, h); const info = await page.evaluate(setUp, r); await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: THROTTLE }); pages.push({ page, ctx, errors, info, ms: [] }); }
  for (let i = 0; i < ROUNDS; i++) for (const k of i % 2 ? [1, 0] : [0, 1]) pages[k].ms.push(await pages[k].page.evaluate(frames, [FRAMES, RASTER]));
  const [a, b] = pages.map((p) => median(p.ms)); console.log(`wing ${r[0]}: ${a.toFixed(2)} -> ${b.toFixed(2)} (${((b / a - 1) * 100).toFixed(1)}%)  monsters ${pages[1].info.foes}, with an edge ${pages[1].info.dark}`);
  for (const p of pages) { if (p.errors.length) throw new Error(p.errors[0]); await p.ctx.close(); }
}
await browser.close();
