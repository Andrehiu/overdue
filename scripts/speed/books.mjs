// Every book against the live game's wing 18, by time.mjs's method (CPU canvas, 1 px read per frame, CPU slowed), samples alternating.
//   node scripts/speed/books.mjs <live checkout> [new checkout = .]    env: SAMPLES (5), FRAMES (60), THROTTLE (4), ONLY=clockwork,sunken
import { buildHtml, openGame, launch } from './common.mjs';

const SAMPLES = +process.env.SAMPLES || 5, FRAMES = +process.env.FRAMES || 60, THROTTLE = +process.env.THROTTLE || 4;
// [book, its wing: the last chapter]; room 9 is the boss, room 6 an ordinary busy one. Both sides hold 20 enemies.
const BOOKS = [['sunken', 18], ['horror', 23], ['western', 28], ['conservatory', 33], ['clockwork', 38], ['unwritten', 43]];
const ROOMS = [['boss', 9], ['busy', 6]];

export const run = async ({ wing, room, frames }) => {
  const o = window.__overdue, g = o.game;
  window.__reseed(99);
  o.drive(true); g.time = 0; o.unlockAll(); o.startRun('story', wing); o.startWave(room); o.god();
  const seen = new Set();
  for (let i = 0; i < 120 * 12; i++) { o.stepN(1); o.player.hp = 999; for (const e of o.enemies) if (e.type !== 'boss' && !e.dead) seen.add(e.type); }
  const types = [...seen].filter((t) => !['cat', 'boat', 'letter'].includes(t)); if (!types.length) types.push('bunny');
  let n = 0;
  const hold = () => {
    let guard = 0;
    while (o.enemies.length < 20 && guard++ < 40) { const a = Math.random() * 6.283, d = 150 + Math.random() * 250; const e = o.makeEnemy(types[n++ % types.length], o.W / 2 + Math.cos(a) * d, o.H / 2 + Math.sin(a) * d); if (e) e.hp = e.maxHp = Math.max(e.maxHp, 60); }
    const b = o.enemies.find((e) => e.type === 'boss' && !e.dead); if (b && b.hp < b.maxHp * 0.4) b.hp = b.maxHp * 0.65;
    o.player.hp = o.stats.maxHp = 999; g.freeze = 0;
    o.setTide?.(8.5); const t = o.noiseTide?.(); if (t) { t.level = 2; t.dir = 0; t.phase = 'hold'; t.t = 0; t.wait = 999; }
  };
  const ctx = document.querySelector('canvas').getContext('2d'), upd = [], draw = [];
  for (let i = -20; i < frames; i++) {
    hold();
    const t0 = window.__now(); o.stepN(2); const t1 = window.__now(); o.render(); ctx.getImageData(0, 0, 1, 1); const t2 = window.__now();
    if (i >= 0) { upd.push(t1 - t0); draw.push(t2 - t1); }
  }
  const med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
  return { frame: med(upd) + med(draw), draw: med(draw), foes: o.counts().enemies, state: g.state };
};

const [oldRoot, newRoot = '.'] = process.argv.slice(2);
const html = [buildHtml(oldRoot), buildHtml(newRoot)];
const browser = await launch(true);
const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
const only = process.env.ONLY?.split(',');
console.log(`raster, CPU slowed ${THROTTLE}x, ${SAMPLES} alternating samples of ${FRAMES} frames, median ms per frame (live wing 18 -> book, ratio)`);
for (const [book, wing] of BOOKS.filter(([b]) => !only || only.includes(b))) {
  for (const [kind, room] of ROOMS) {
    const res = [[], []];
    for (let s = 0; s < SAMPLES; s++) for (const k of s % 2 ? [1, 0] : [0, 1]) {
      const { page, ctx, errors } = await openGame(browser, html[k]);
      await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
      res[k].push(await page.evaluate(run, { wing: k ? wing : 18, room, frames: FRAMES }));
      if (errors.length) throw new Error(errors[0]);
      await ctx.close();
    }
    const [a, b] = res.map((r) => median(r.map((x) => x.frame)));
    console.log(`${book.padEnd(12)} ${kind} ${a.toFixed(1)} -> ${b.toFixed(1)}  ${(b / a).toFixed(2)}x  (${res[0][0].state}/${res[1][0].state}, foes ${res[0][0].foes}/${res[1][0].foes})`);
  }
}
await browser.close();
