// Same-look check: the same seed and the same frozen frame in two checkouts, at pixel ratio 2, on 12 scenes.
//   node scripts/speed/look.mjs <old checkout> [new checkout = .] [out dir = qa-report/look]
// Prints the largest and mean channel difference per scene; writes <scene>-old.png, -new.png and -diff.png (difference x8).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildHtml, openGame, launch } from './common.mjs';

const BUILD = ['trilogy', 'trilogy', 'trilogy', 'plottwist', 'plottwist', 'plottwist', 'footnotes', 'footnotes', 'footnotes', 'audiobook', 'audiobook', 'bookmark', 'bookmark', 'spinebreaker', 'dewey', 'm_saga', 'm_twist', 'm_biblio', 'unreliable', 'annotated'];
const STATUS = ['leakypen', 'leakypen', 'leakypen', 'static', 'static', 'static', 'popup', 'popup', 'popup', 'conductive', 'inkbombs', 'librarycat', 'librarycat', 'librarycat'];
export const SCENES = [
  ...[1, 7, 11, 15, 17, 18].map((w) => ({ name: `wing${w}`, mode: 'story', wing: w, room: 5, secs: 8 })),
  { name: 'boss15', mode: 'endless', wing: 1, room: 15, secs: 14 },
  { name: 'fullbuild', mode: 'story', wing: 10, room: 6, secs: 9, perks: [...BUILD, ...STATUS] },
  { name: 'title' },
  { name: 'perks', mode: 'endless', wing: 1, room: 6, secs: 5, then: 'perks' },
  { name: 'pause', mode: 'story', wing: 15, room: 5, secs: 6, then: 'pause' },
  { name: 'gameover', mode: 'story', wing: 9, room: 5, secs: 6, then: 'die' },
];

async function shoot(page, sc) {
  await page.evaluate((s) => {
    const o = window.__overdue, g = o.game;
    window.__reseed(4242);
    if (s.mode) {
      o.drive(true); g.time = 0; o.unlockAll(); o.startRun(s.mode, s.wing); o.startWave(s.room); o.god();
      for (const id of s.perks || []) o.grant(id);
      for (let i = 0; i < s.secs * 10; i++) {
        const t = i / 10;
        o.setBotInput({ x: Math.cos(t * 0.8), y: Math.sin(t * 0.8) });
        if (i % 40 === 15) o.actions.dash = true;
        o.stepN(12); o.player.hp = 999;
        if (i % 5 === 4) o.render();   // the sprite caches and the dash trail warm up as in play
      }
      o.setBotInput(null);
      g.trauma = 0;
      if (s.then === 'perks') o.showUpgrades();
      if (s.then === 'pause') document.querySelector('[data-act=pause]')?.click();
      if (s.then === 'die') { o.die(); o.stepN(120 * 4); }
    }
    g.time = 100; window.__reseed(7);
    o.render();
  }, sc);
  await page.waitForTimeout(sc.then ? 900 : 100);   // DOM screens finish their entry animation
  // the frame must be there: a blank canvas would compare equal to a blank canvas
  // (the pixels are read in the same call: a delayed re-layout resizes the canvas, which clears it)
  const { colours, png } = await page.evaluate(() => {
    window.__reseed(7); window.__overdue.render();
    const c = document.querySelector('canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, seen = new Set();
    for (let i = 0; i < d.length; i += 4 * 101) seen.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
    return { colours: seen.size, png: c.toDataURL() };
  });
  if (colours < 50) throw new Error(`${sc.name}: the canvas is blank (${colours} colours)`);
  // Play scenes are the canvas itself (read straight from it: a page screenshot can catch it before it is presented).
  // Menu scenes also have DOM on top, so they are page screenshots; the toast is timer-driven and the version label carries the commit.
  if (sc.name !== 'title' && !sc.then) return Buffer.from(png.split(',')[1], 'base64');
  await page.addStyleTag({ content: '#toast, .version-label { visibility: hidden !important; }' });
  await page.evaluate(() => { window.__reseed(7); window.__overdue.render(); });
  return page.screenshot({ animations: 'disabled', caret: 'hide' });
}

async function diff(page, a, b) {
  return page.evaluate(async ([a64, b64]) => {
    const load = (d) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = `data:image/png;base64,${d}`; });
    const [ia, ib] = await Promise.all([load(a64), load(b64)]);
    const c = document.createElement('canvas'); c.width = ia.width; c.height = ia.height;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(ia, 0, 0); const da = g.getImageData(0, 0, c.width, c.height).data;
    g.clearRect(0, 0, c.width, c.height); g.drawImage(ib, 0, 0); const db = g.getImageData(0, 0, c.width, c.height);
    let max = 0, sum = 0, changed = 0, big = 0;
    for (let i = 0; i < da.length; i += 4) {
      let m = 0;
      for (let k = 0; k < 3; k++) { const d = Math.abs(da[i + k] - db.data[i + k]); sum += d; if (d > m) m = d; db.data[i + k] = Math.min(255, d * 8); }
      db.data[i + 3] = 255;
      if (m) changed++; if (m > 16) big++; if (m > max) max = m;
    }
    g.putImageData(db, 0, 0);
    const px = da.length / 4;
    return { max, mean: sum / (px * 3), changed: changed / px, big, png: c.toDataURL().split(',')[1] };
  }, [a.toString('base64'), b.toString('base64')]);
}

const [oldRoot, newRoot = '.', out = 'qa-report/look'] = process.argv.slice(2);
const only = process.env.ONLY;
mkdirSync(out, { recursive: true });
const html = [buildHtml(oldRoot), buildHtml(newRoot)];
const browser = await launch(true);   // CPU canvas: the frame is finished when render() returns, so the screenshot can't catch a half-painted one
console.log('scene       max  mean     changed%  pixels>16');
for (const sc of SCENES.filter((s) => !only || only.split(',').includes(s.name))) {
  const shots = [];
  for (const h of html) {
    const { page, ctx, errors } = await openGame(browser, h);
    shots.push(await shoot(page, sc));
    if (errors.length) throw new Error(`${sc.name}: ${errors[0]}`);
    await ctx.close();
  }
  const { page, ctx } = await openGame(browser, html[0]);
  const d = await diff(page, shots[0], shots[1]);
  await ctx.close();
  writeFileSync(join(out, `${sc.name}-old.png`), shots[0]); writeFileSync(join(out, `${sc.name}-new.png`), shots[1]);
  writeFileSync(join(out, `${sc.name}-diff.png`), Buffer.from(d.png, 'base64'));
  console.log(`${sc.name.padEnd(10)} ${String(d.max).padStart(4)}  ${d.mean.toFixed(4).padStart(7)}  ${(d.changed * 100).toFixed(2).padStart(7)}  ${d.big}`);
}
await browser.close();
