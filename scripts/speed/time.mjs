// Old against new, alternating on one machine: ms per frame for the game update and the drawing, at peak.
//   node scripts/speed/time.mjs <old checkout> [new checkout = .]     env: SAMPLES (7), FRAMES (180), THROTTLE (4), ONLY=case,case, ENEMIES (each case has its own)
// MODE=js (default): accelerated canvas, one real animation frame per render; `draw` is the page's own time to issue the frame.
// MODE=raster: CPU canvas with a 1 px read after each frame, so `draw` includes filling the pixels.
// No GPU here, so phone numbers will differ.
import { buildHtml, openGame, launch } from './common.mjs';

const BUILD = ['trilogy', 'trilogy', 'trilogy', 'spinebreaker', 'spinebreaker', 'spinebreaker', 'bookmark', 'bookmark', 'bookmark', 'm_saga', 'crossfire', 'm_demolition', 'm_infinite'];
const CASES = [
  { id: 'wing15boss', mode: 'story', wing: 15, room: 9, enemies: 30 },
  { id: 'wing17flood', mode: 'story', wing: 17, room: 9, enemies: 20, flood: true },
  { id: 'wing18boss', mode: 'story', wing: 18, room: 9, enemies: 20, flood: true },
  { id: 'wave15stack', mode: 'endless', wing: 1, room: 15, enemies: 20, perks: BUILD },
];
const SAMPLES = +process.env.SAMPLES || 7, FRAMES = +process.env.FRAMES || 180, THROTTLE = +process.env.THROTTLE || 4;
for (const c of CASES) c.enemies = +process.env.ENEMIES || c.enemies;
const RASTER = process.env.MODE === 'raster';

const run = async ({ c, frames, raster }) => {
  const o = window.__overdue, g = o.game;
  window.__reseed(99);
  o.drive(true); g.time = 0; o.unlockAll(); o.startRun(c.mode, c.wing); o.startWave(c.room); o.god();
  for (const id of c.perks || []) o.grant(id);
  const seen = new Set();
  for (let i = 0; i < 120 * 12; i++) { o.stepN(1); o.player.hp = 999; for (const e of o.enemies) if (e.type !== 'boss' && !e.dead) seen.add(e.type); }
  const types = [...seen].filter((t) => t !== 'cat' && t !== 'boat'); if (!types.length) types.push('bunny');
  const boss = () => o.enemies.find((e) => e.type === 'boss' && !e.dead);
  let n = 0;
  const hold = () => {
    let guard = 0;
    while (o.enemies.length < c.enemies && guard++ < 60) { const a = Math.random() * 6.283, d = 150 + Math.random() * 250; const e = o.makeEnemy(types[n++ % types.length], o.W / 2 + Math.cos(a) * d, o.H / 2 + Math.sin(a) * d); e.hp = e.maxHp = Math.max(e.maxHp, 60); }
    const b = boss(); if (b && b.hp < b.maxHp * 0.4) b.hp = b.maxHp * 0.65;
    o.player.hp = o.stats.maxHp = 999; g.freeze = 0; if (c.flood) { o.setTide?.(8.5); const t = o.noiseTide?.(); if (t) { t.level = 2; t.dir = 0; t.phase = 'hold'; t.t = 0; t.wait = 999; } }   // hold the water up (old timed tide, or the noise tide)
  };
  const cv = document.querySelector('canvas'), ctx = cv.getContext('2d');
  const upd = [], draw = []; let pages = 0, foes = 0;
  for (let i = -40; i < frames; i++) {
    hold();
    if (!raster) await new Promise((r) => window.__raf(r));
    const t0 = window.__now(); o.stepN(2); const t1 = window.__now(); o.render(); if (raster) ctx.getImageData(0, 0, 1, 1); const t2 = window.__now();
    if (i >= 0) { upd.push(t1 - t0); draw.push(t2 - t1); pages += o.counts().hazards; foes += o.counts().enemies; }
  }
  const med = (a) => a.sort((x, y) => x - y)[a.length >> 1], mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  return { upd: med(upd), draw: med(draw), drawMean: mean(draw), pages: pages / frames, foes: foes / frames, state: g.state };
};

const [oldRoot, newRoot = '.'] = process.argv.slice(2);
const only = process.env.ONLY;
const html = [buildHtml(oldRoot), buildHtml(newRoot)];
const browser = await launch(RASTER);
const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
console.log(`${RASTER ? 'raster' : 'js'} mode, CPU slowed ${THROTTLE}x, ${SAMPLES} samples of ${FRAMES} frames, median ms/frame (old -> new)`);
for (const c of CASES.filter((x) => !only || only.split(',').includes(x.id))) {
  const res = [[], []];
  for (let s = 0; s < SAMPLES; s++) {
    for (const k of s % 2 ? [1, 0] : [0, 1]) {
      const { page, ctx, errors } = await openGame(browser, html[k]);
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
      res[k].push(await page.evaluate(run, { c, frames: FRAMES, raster: RASTER }));
      if (errors.length) throw new Error(errors[0]);
      await ctx.close();
    }
  }
  const m = (k, f) => median(res[k].map((r) => r[f]));
  const line = (f) => `${f} ${m(0, f).toFixed(2)} -> ${m(1, f).toFixed(2)} (${((m(1, f) / m(0, f) - 1) * 100).toFixed(1)}%)`;
  console.log(`${c.id.padEnd(12)} ${line('upd')} · ${line('draw')} · ${line('drawMean')} · enemies ${m(0, 'foes').toFixed(0)}/${m(1, 'foes').toFixed(0)} pages ${m(0, 'pages').toFixed(0)}/${m(1, 'pages').toFixed(0)} ${res[0][0].state}`);
}
await browser.close();
