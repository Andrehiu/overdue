// Same-look check for the water (Sunken Stacks): the same frozen frame in two checkouts at every level, rising and falling, in an
// ordinary room, a boss room and with ink pools. Prints the largest channel difference and how many pixels differ by more than 8.
//   node scripts/speed/water-look.mjs <old checkout> [new checkout = .] [out dir = qa-report/water]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildHtml, openGame, launch } from './common.mjs';

const [oldRoot, newRoot = '.', out = 'qa-report/water'] = process.argv.slice(2);
// [name, level, dir, k, seconds of animation time]
const WATER = [['l1', 1, 0, 0, 0.3], ['l2', 2, 0, 0, 0.4], ['l2-other-half', 2, 0, 0, 2.3], ['l3', 3, 0, 0, 1.1], ['rise0-1', 0, 1, 0.5, 0.8], ['rise1-2', 1, 1, 0.3, 1.4],
  ['rise2-3', 2, 1, 0.75, 0.2], ['fall3-2', 3, -1, 0.4, 2.6], ['fall2-1', 2, -1, 0.8, 0.9], ['fall1-0', 1, -1, 0.5, 1.7], ['dry', 0, 0, 0, 0.5]];
const ROOMS = [['room', 15, 6], ['boss-ink', 18, 9]];

async function frames(html, browser, wing, room) {
  const { page, ctx, errors } = await openGame(browser, html);
  await page.evaluate(({ wing, room }) => {
    const o = window.__overdue; window.__reseed(4242); o.drive(true); o.game.time = 0; o.unlockAll(); o.startRun('story', wing); o.startWave(room); o.god();
    for (let i = 0; i < 1200; i++) { o.stepN(1); o.player.hp = 999; }
    o.game.trauma = 0; o.game.bannerT = 0;
    const b = o.game.boss; if (b?.ink) { b.ink.pools.length = 0; for (const [x, y] of [[0.3, 0.4], [0.55, 0.65], [0.7, 0.3]]) b.ink.pools.push({ x: o.W * x, y: o.H * y, r: 34, k: 0.2, t: 2 }); }
    window.__t0 = o.game.time;
  }, { wing, room });
  const shots = [];
  for (const [, level, dir, k, at] of WATER) {
    shots.push(await page.evaluate(({ level, dir, k, at }) => {
      const o = window.__overdue, t = o.noiseTide(); Object.assign(t, { level, dir, k, phase: dir > 0 ? 'rising' : dir < 0 ? 'falling' : 'hold', wait: 999 });
      o.game.time = window.__t0 + at;
      for (let i = 0; i < 8; i++) { window.__reseed(5); o.render(); }   // the baked sheets arrive one a frame
      return document.querySelector('canvas').toDataURL();
    }, { level, dir, k, at }));
  }
  if (errors.length) throw new Error(errors[0]);
  await ctx.close();
  return shots;
}

mkdirSync(out, { recursive: true });
const html = [buildHtml(oldRoot), buildHtml(newRoot)], browser = await launch(true), tool = await (await browser.newContext()).newPage();
let worst = 0;
for (const [name, wing, room] of ROOMS) {
  const [a, b] = [await frames(html[0], browser, wing, room), await frames(html[1], browser, wing, room)];
  for (let i = 0; i < WATER.length; i++) {
    const d = await tool.evaluate(async ([x, y]) => {
      const load = async (u) => { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
      const p = await load(x), q = await load(y); let max = 0, over = 0, sum = 0;
      for (let i = 0; i < p.length; i += 4) { const v = Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])); if (v > max) max = v; if (v > 8) over++; sum += v; }
      return { max, over, mean: sum / (p.length / 4) };
    }, [a[i], b[i]]);
    worst = Math.max(worst, d.max);
    console.log(`${name.padEnd(9)} ${WATER[i][0].padEnd(14)} max ${d.max} · pixels over 8: ${d.over} · mean ${d.mean.toFixed(2)}`);
    for (const [tag, url] of [['old', a[i]], ['new', b[i]]]) writeFileSync(join(out, `${name}-${WATER[i][0]}-${tag}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }
}
console.log(`largest difference: ${worst}`);
await browser.close();
