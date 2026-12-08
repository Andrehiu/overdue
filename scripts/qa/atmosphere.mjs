// v1.25.0 atmosphere captures (lamps, moving pair, dash, elites with Editions) + reduced-motion readings.
// Shared by `npm run qa` (atmosphere flow) and one-off before/after runs against an older build. No fixed waits: frames are awaited with rAF.
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { installTiming } from './timing.mjs';

const frames = (page, n = 2) => page.evaluate((n) => new Promise((res) => { let i = 0; const f = () => (++i >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);

/** Crop `half` game px around (x, y), or a w x h box when given. */
async function crop(page, path, x, y, w, h) {
  const box = await page.evaluate(() => { const c = document.querySelector('canvas').getBoundingClientRect(); return { l: c.left, t: c.top, k: c.width / __overdue.W, w: c.width, hh: c.height }; });
  const cx = box.l + x * box.k, cy = box.t + y * box.k, cw = Math.min(w * box.k, box.w), ch = Math.min(h * box.k, box.hh);
  await page.screenshot({ path, clip: { x: Math.max(0, cx - cw / 2), y: Math.max(0, cy - ch / 2), width: cw, height: ch } });
}

/** Crops into `${outDir}/${prefix}-<name>.png` on an iPhone 13 landscape page at 2x. Returns { shots, errors }. */
export async function captureAtmosphere(browser, device, url, outDir, prefix) {
  await mkdir(outDir, { recursive: true });
  const ctx = await browser.newContext({ ...device, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [], shots = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + (url.includes('?') ? '&' : '?') + 'debug=1');
  await page.waitForFunction(() => window.__overdue); await installTiming(page);
  const shot = async (name, x, y, w, h) => { const f = join(outDir, `${prefix}-${name}.png`); await crop(page, f, x, y, w, h); shots.push(f); };
  const room = (wing) => page.evaluate((wing) => { const O = __overdue; O.unlockAll(); O.startRun('story', wing); O.startWave(2); O.god(); O.killAll(); O.freeze(true); O.game.bannerT = 0; O.player.x = O.W / 2; O.player.y = O.H / 2; }, wing);

  // 1. a lamp (left wall) with the lantern away from it
  await room(1);
  await page.evaluate(() => { const O = __overdue; O.player.x = O.W / 2 + 120; });
  await frames(page, 3);
  { const p = await page.evaluate(() => ({ x: 26, y: __overdue.H * 0.3, w2: __overdue.W / 2, hb: __overdue.H })); await shot('lamp', p.x + 50, p.y, 190, 130); await shot('lamp-bottom', p.w2, p.hb - 50, 190, 110); }

  // 2. a moving enemy pair (patron + worm walk at the player; sampled on both bob frames)
  await room(1);
  await page.evaluate(() => { const O = __overdue; O.player.x = O.W / 2 - 150; O.player.y = O.H / 2; for (const [t, dx, dy] of [['patron', 120, -30], ['worm', 150, 40]]) { const e = O.makeEnemy(t, O.player.x + dx, O.player.y + dy); e.hp = e.maxHp = 99; } O.freeze(false); });
  await page.evaluate(() => __overdue.freeze(true)); await frames(page, 2);   // one drawn frame first: the bob reads speed between two drawn sim times
  await page.evaluate(() => { for (let i = 0; i < 40; i++) { __calm(true); __overdue.stepN(1); } }); await frames(page, 2);
  for (const n of ['a', 'b']) {
    // step until the bob frame flips so both frames are captured
    await page.evaluate((want) => { const O = __overdue; for (let i = 0; i < 60; i++) { if (Math.floor(O.enemies[0].t * 8) % 2 === want) break; __calm(true); O.stepN(1); } }, n === 'a' ? 0 : 1);
    await frames(page, 2);
    const c = await page.evaluate(() => { const l = __overdue.enemies.filter((x) => !x.dead); return { x: l.reduce((a, e) => a + e.x, 0) / l.length, y: l.reduce((a, e) => a + e.y, 0) / l.length }; });
    await shot(`pair-${n}`, c.x, c.y, 200, 130);
  }

  // 3. a dash
  await room(1);
  await page.evaluate(() => { const O = __overdue; O.player.x = O.W / 2 - 100; O.player.y = O.H / 2; O.player.dx = 1; O.player.dy = 0; for (const dx of [90, -30]) { const e = O.makeEnemy('bunny', O.player.x + dx, O.player.y + 6); e.hp = e.maxHp = 99; } O.actions.dash = true; for (let i = 0; i < Math.ceil(0.12 / O.STEP || 14); i++) { __calm(true); O.stepN(1); } });
  await frames(page, 2);
  { const p = await page.evaluate(() => ({ x: __overdue.player.x - 20, y: __overdue.player.y })); await shot('dash', p.x + 30, p.y, 200, 120); }

  // 4. elites with Editions (gold rim vs badge, pips, red warning rim)
  await page.evaluate(() => { const O = __overdue; O.killAll(); O.unlockAll(); O.startRun('story', 4); O.startWave(2); O.god(); O.killAll(); O.freeze(true); O.game.bannerT = 0; O.player.x = O.W / 2 - 200; O.player.y = O.H / 2; });
  await page.evaluate(() => {
    const O = __overdue, x0 = O.W / 2 - 80, y0 = O.H / 2;
    [['patron', 'annotated'], ['golem', 'hardback'], ['bunny', 'overdue'], ['worm', 'duedate'], ['notice', 'damp']].forEach(([t, ed], i) => {
      const e = O.makeEnemy(t, x0 + (i % 3) * 70, y0 + (i < 3 ? -34 : 34)); e.hp = e.maxHp = 99; e.elite = true; e.edition = ed; if (ed === 'hardback') { e.pips = 2; e.pipMax = 2; } if (i === 2) e.shootT = 0.2;
    });
  });
  await frames(page, 3);
  { const c = await page.evaluate(() => ({ x: __overdue.W / 2 - 10, y: __overdue.H / 2 })); await shot('elites-editions', c.x, c.y, 240, 150); }

  // 5. wing 11 water room: lamp + water edge
  await page.evaluate(() => { const O = __overdue; O.unlockAll(); O.startRun('story', 11); for (const w of [2, 3, 4, 5, 6, 7]) { O.startWave(w); if (O.arena.waterRects && O.arena.waterRects.length) break; } O.god(); O.killAll(); O.freeze(true); O.game.bannerT = 0; O.player.x = O.W / 2; O.player.y = O.H / 2; });
  await frames(page, 3);
  { const c = await page.evaluate(() => ({ x: __overdue.W / 2, y: __overdue.H / 2 })); await shot('wing11', c.x, c.y, 420, 280); await shot('wing11-lamp', 90, c.y * 0.6, 190, 130); }
  await ctx.close();
  return { shots, errors };
}

/** Reduced-motion and cost readings: dash trail copies, dust motes drawn (counted as fillRect calls in the mote colour), enemy bob. */
export async function motionReading(browser, device, url) {
  const ctx = await browser.newContext({ ...device, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(url + (url.includes('?') ? '&' : '?') + 'debug=1');
  await page.waitForFunction(() => window.__overdue); await installTiming(page);
  await page.evaluate(() => {
    window.__motes = 0; const fr = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect = function (...a) { if (this.fillStyle === 'rgba(255, 236, 196, 0.25)') window.__motes++; return fr.apply(this, a); };
  });
  const out = {};
  for (const motion of [true, false]) {
    const r = await page.evaluate(async (motion) => {
      const O = __overdue; O.setSetting && O.setSetting('motion', motion); O.settings.motion = motion;
      O.unlockAll(); O.startRun('story', 1); O.startWave(2); O.god(); O.killAll(); O.freeze(true); O.game.bannerT = 0;
      O.player.x = O.W / 2 - 100; O.player.y = O.H / 2; O.player.dx = 1; O.player.dy = 0;
      const e = O.makeEnemy('patron', O.W / 2 + 80, O.H / 2 + 60); e.hp = e.maxHp = 99;
      O.actions.dash = true; let maxTrail = 0;
      for (let i = 0; i < 12; i++) { __calm(true); O.stepN(1); maxTrail = Math.max(maxTrail, O.player.trail.length); }
      await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));   // one frame drawn first: the bob reads speed between two drawn sim times
      for (let i = 0; i < 20; i++) { __calm(true); O.stepN(1); }
      await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
      window.__motes = 0; await new Promise((res) => requestAnimationFrame(res));
      return { maxTrail, motesPerFrame: window.__motes, bobSpeed: Math.round(e._bs || 0) };
    }, motion);
    out[motion ? 'on' : 'off'] = r;
  }
  await ctx.close();
  return out;
}
