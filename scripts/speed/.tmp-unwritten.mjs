// Frame time: a 30-enemy room of each Unwritten chapter against a plain wing 18 room (no water), CPU slowed 4x. Alternating samples.
import { buildHtml, openGame, launch } from './common.mjs';
const SAMPLES = +process.env.SAMPLES || 5, FRAMES = 180, RASTER = process.env.MODE === 'raster';
const CASES = [{ id: 'wing18dry', wing: 18, room: 6 }, { id: 'ch2', wing: 40, room: 6 }, { id: 'ch3', wing: 41, room: 6 }, { id: 'ch4', wing: 42, room: 6 }, { id: 'boss', wing: 43, room: 9 }];
const run = async ({ c, frames, raster }) => {
  const o = window.__overdue, g = o.game;
  window.__reseed(99); o.drive(true); g.time = 0; o.unlockAll(); o.startRun('story', c.wing); o.startWave(c.room); o.god();
  const seen = new Set();
  for (let i = 0; i < 120 * 12; i++) { g.noise.n = 40; o.stepN(1); o.player.hp = 999; for (const e of o.enemies) if (!['boss', 'letter', 'cat', 'boat', 'eel', 'blotling'].includes(e.type)) seen.add(e.type); }
  const types = [...seen]; if (!types.length) types.push('bunny');
  let n = 0;
  const hold = () => {
    let guard = 0;
    while (o.enemies.length < 30 && guard++ < 60) { const a = Math.random() * 6.283, d = 150 + Math.random() * 250; o.makeEnemy(types[n++ % types.length], o.W / 2 + Math.cos(a) * d, o.H / 2 + Math.sin(a) * d * 0.6); }
    o.player.hp = o.stats.maxHp = 999; g.freeze = 0; g.noise.n = 40;
    if (c.wing === 18) { const t = o.noiseTide?.(); if (t) { t.level = 0; t.wait = 999; g.noise.n = 0; } }
  };
  const ctx = document.querySelector('canvas').getContext('2d'), upd = [], draw = [];
  for (let i = -40; i < frames; i++) {
    hold();
    if (!raster) await new Promise((r) => window.__raf(r));
    const t0 = window.__now(); o.stepN(2); const t1 = window.__now(); o.render(); if (raster) ctx.getImageData(0, 0, 1, 1); const t2 = window.__now();
    if (i >= 0) { upd.push(t1 - t0); draw.push(t2 - t1); }
  }
  const med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
  const sheet = o.inkRoom?.sheet; let px = 0;
  for (const t of sheet?.tiles || []) px += t.body.width * t.body.height + t.edge.width * t.edge.height;
  if (sheet?.paper) px += sheet.paper.width * sheet.paper.height;
  return { upd: med(upd), draw: med(draw), mb: px * 4 / 1048576, state: g.state, types: types.join() };
};
const html = buildHtml('/home/user/overdue');
const browser = await launch(RASTER);
const res = Object.fromEntries(CASES.map((c) => [c.id, []]));
for (let s = 0; s < SAMPLES; s++) for (const c of s % 2 ? [...CASES].reverse() : CASES) {
  const { page, ctx, errors } = await openGame(browser, html);
  const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  res[c.id].push(await page.evaluate(run, { c, frames: FRAMES, raster: RASTER }));
  if (errors.length) console.log(errors[0]);
  await ctx.close();
}
const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
for (const c of CASES) { const r = res[c.id], u = med(r.map((x) => x.upd)), d = med(r.map((x) => x.draw)); console.log(c.id.padEnd(10), 'upd', u.toFixed(2), 'draw', d.toFixed(2), 'frame', (u + d).toFixed(2), 'sheets MB', r[0].mb.toFixed(1), r[0].state, r[0].types); }
await browser.close();
