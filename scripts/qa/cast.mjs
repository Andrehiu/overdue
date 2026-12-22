// v1.31.0 cast captures: the five regulars (bunny, notice, patron, worm, golem) normal + elite at phone size, inside the lantern and out in the dark,
// plus the courier idle / mid-throw / mid-dash / hurt with the cap off. Shared by `npm run qa` (cast flow) and one-off before/after runs against an
// older build (the courier shots are skipped when the build has no `__overdue.courier` hook). No fixed waits: frames are awaited with rAF.
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { installTiming } from './timing.mjs';

const frames = (page, n = 2) => page.evaluate((n) => new Promise((res) => { let i = 0; const f = () => (++i >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);

async function crop(page, path, x0, y0, x1, y1) {
  const clip = await page.evaluate(([a, b, c, d]) => { const r = document.querySelector('canvas').getBoundingClientRect(), s = r.width / __overdue.W; return { x: r.left + a * s, y: r.top + b * s, width: (c - a) * s, height: (d - b) * s }; }, [x0, y0, x1, y1]);
  await page.screenshot({ path, clip });
}

/** Freeze the sim, then lay out the five regulars (row 1) and their elites (row 2) around the player at (px, py). */
async function lineup(page, px, py) {
  await page.evaluate(([px, py]) => {
    const O = __overdue;
    O.unlockAll(); O.startRun('endless'); O.god(); O.killAll(); O.game.bannerT = 0; O.freeze(true);
    O.player.x = px; O.player.y = py; O.player.inv = 99; O.player.aim = 0;
    const row = (y, elite) => {
      const mk = (type, x, extra = {}) => { const e = O.makeEnemy(type, x, y, { elite, ...extra }); e.speed = 0; e.atkT = 99; e.shootT = 99; e.t = 0.12; return e; };
      mk('bunny', px - 62); mk('notice', px - 22, { t: 0.05 }); mk('patron', px + 24); mk('golem', px + 84);
      let prev = mk('worm', px - 112, { head: true });   // head at the left end, 5 trailing segments going left
      for (let i = 0; i < 5; i++) { prev = O.makeEnemy('worm', px - 112 - 15 * (i + 1), y, { leader: prev }); prev.speed = 0; prev.t = 0.12; }
    };
    row(py - 46, false); row(py + 46, true);
    for (const e of O.enemies) { e.vx = e.vy = 0; }
  }, [px, py]);
  await frames(page, 3);
  await page.evaluate(() => { __overdue.game.bannerT = 0; }); await frames(page, 2);
}

/** Crops into `${outDir}/${prefix}-<name>.png` on an iPhone 13 landscape page at 2x. Returns { shots, errors }. */
export async function captureCast(browser, device, url, outDir, prefix) {
  await mkdir(outDir, { recursive: true });
  const ctx = await browser.newContext({ ...device, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [], shots = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + (url.includes('?') ? '&' : '?') + 'debug=1');
  await page.waitForFunction(() => window.__overdue); await installTiming(page);
  const shot = async (name, ...box) => { const f = join(outDir, `${prefix}-${name}.png`); await crop(page, f, ...box); shots.push(f); };
  const dim = await page.evaluate(() => ({ W: __overdue.W, H: __overdue.H }));
  const px = 270, py = dim.H / 2;
  // 1. the line-up next to the player, inside the lantern
  await lineup(page, px, py);
  await shot('lineup', px - 150, py - 95, px + 170, py + 95);
  // 2. the same line-up out in the dark: the player far away, the row between the lamps at the top of the room
  const DY = 128;
  await page.evaluate(([W, H, dx, dy]) => { const O = __overdue; O.player.x = W - 70; O.player.y = H - 50; O.game.bannerT = 0; for (const e of O.enemies) { e.x += dx; e.y += dy; } }, [dim.W, dim.H, dim.W / 2 - px, DY - py]);
  await frames(page, 3); await page.evaluate(() => { __overdue.game.bannerT = 0; }); await frames(page, 2);
  await shot('dark', dim.W / 2 - 150, DY - 72, dim.W / 2 + 170, DY + 82);
  // 3. the courier: idle, mid-throw, mid-dash, hurt with the cap off (needs the 1.31.0 hooks)
  const hasCourier = await page.evaluate(() => !!__overdue.courier);
  if (hasCourier) {
    const pose = async (name, fn) => {
      await page.evaluate((src) => {
        const O = __overdue; O.killAll(); O.stepN(3); O.game.clearT = 99; O.texts.length = 0; O.game.bannerT = 0; O.player.x = 300; O.player.y = 190; O.player.vx = O.player.vy = 0; O.player.aim = -0.5; O.player.inv = 0; O.player.dashT = 0; O.player.dashStock = 1; O.player.trail.length = 0; O.resetCourier();
        new Function('O', src)(O);
        O.game.bannerT = 0; O.texts.length = 0;
      }, `(${fn.toString()})(O)`);
      await frames(page, 3);
      await shot(name, 250, 150, 350, 230);
    };
    await pose('courier-idle', (O) => { O.stepN(150); });   // still for > 0.8 s: breathing, feet away
    await pose('courier-throw', (O) => { O.courierEvent('throw'); O.stepN(10); });   // 83 ms: the snap
    await pose('courier-dash', (O) => { O.player.lastMoveT = 1; O.player.lastDx = 1; O.player.lastDy = 0; O.actions.dash = true; O.stepN(1); O.actions.dash = false; O.stepN(5); });
    await pose('courier-hurt', (O) => { O.courierEvent('hurt'); O.stepN(60); });   // 0.5 s: cap in the air, stars out
  }
  await ctx.close();
  return { shots, errors };
}
