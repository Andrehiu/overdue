// The steadiest reading for one small change: a temporary build that keeps both paths behind `window.__A` (true = old),
// timed in ONE page on the same frozen peak frame, old and new in turn. Never commit the switch itself.
//   node scripts/speed/switch.mjs <checkout with the switch>     env: MODE=js for the accelerated canvas
import { buildHtml, openGame, launch } from './common.mjs';

const raster = process.env.MODE !== 'js';
const html = buildHtml(process.argv[2]);
const browser = await launch(raster);
for (const [id, wing, room] of [['wing15boss', 15, 9], ['wing17', 17, 9], ['wing10room', 10, 6]]) {
  const { page, ctx } = await openGame(browser, html);
  const r = await page.evaluate(async ({ wing, room, raster }) => {
    const o = window.__overdue; window.__reseed(99); o.drive(true); o.game.time = 0; o.unlockAll(); o.startRun('story', wing); o.startWave(room); o.god();
    for (let i = 0; i < 1440; i++) { o.stepN(1); o.player.hp = 999; }
    o.game.trauma = 0;
    const g = document.querySelector('canvas').getContext('2d'), ratios = [], olds = [];
    const time = async (a) => {
      window.__A = a; let t = 0;
      for (let i = -2; i < 10; i++) { if (!raster) await new Promise((res) => window.__raf(res)); window.__reseed(7); const t0 = window.__now(); o.render(); if (raster) g.getImageData(0, 0, 1, 1); if (i >= 0) t += window.__now() - t0; }
      return t / 10;
    };
    for (let k = 0; k < 40; k++) { let a, b; if (k % 2) { b = await time(false); a = await time(true); } else { a = await time(true); b = await time(false); } ratios.push(b / a); olds.push(a); }
    const q = (l, p) => [...l].sort((x, y) => x - y)[Math.floor(l.length * p)];
    return { old: q(olds, 0.5), mid: q(ratios, 0.5), lo: q(ratios, 0.25), hi: q(ratios, 0.75) };
  }, { wing, room, raster });
  console.log(`${id.padEnd(11)} old ${r.old.toFixed(2)} ms, new/old median of 40 pairs ${((r.mid - 1) * 100).toFixed(1)}% (middle half ${((r.lo - 1) * 100).toFixed(1)}% to ${((r.hi - 1) * 100).toFixed(1)}%)`);
  await ctx.close();
}
await browser.close();
