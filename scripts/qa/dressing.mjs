// v1.26.0 dressing captures: Book Courier close-ups, player in a swarm, HUD hearts, one room per Act II wing, a room with props.
// Crops land in `${outDir}/`. No fixed waits: frames are awaited with rAF.
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { installTiming } from './timing.mjs';
import { SQUINT } from './readability.mjs';

const frames = (page, n = 2) => page.evaluate((n) => new Promise((res) => { let i = 0; const f = () => (++i >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const DIRS = [['right', 0], ['down', Math.PI / 2], ['left', Math.PI], ['up', -Math.PI / 2]];

async function open(browser, device, url, scale = 2) {
  const ctx = await browser.newContext({ ...device, deviceScaleFactor: scale });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + (url.includes('?') ? '&' : '?') + 'debug=1');
  await page.waitForFunction(() => window.__overdue); await installTiming(page);
  return { ctx, page, errors };
}
const room = (page, mode, wing, wave) => page.evaluate(({ mode, wing, wave }) => { const O = __overdue; O.unlockAll(); O.startRun(mode, wing); O.startWave(wave); O.god(); O.killAll(); O.freeze(true); O.game.bannerT = 0; O.game.bannerQ = 0; }, { mode, wing, wave });
/** Clip of `w` x `h` game px around (x, y) (or the player). */
const clipAt = (page, x, y, w, h) => page.evaluate(({ x, y, w, h }) => { const O = __overdue, r = document.querySelector('canvas').getBoundingClientRect(), k = r.width / O.W; const cx = r.x + (x ?? O.player.x) * k, cy = r.y + (y ?? O.player.y) * k, cw = Math.min(w * k, innerWidth), ch = Math.min(h * k, innerHeight); return { x: Math.max(0, Math.min(innerWidth - cw, cx - cw / 2)), y: Math.max(0, Math.min(innerHeight - ch, cy - ch / 2)), width: cw, height: ch }; }, { x, y, w, h });

/** Returns { shots, errors }. */
export async function captureDressing(browser, device, url, outDir) {
  await mkdir(outDir, { recursive: true });
  const { ctx, page, errors } = await open(browser, device, url);
  const shots = [];
  const snap = async (name, clip, squint = false) => {
    const f = join(outDir, `${name}${squint ? '-squint' : ''}.png`);
    if (squint) await page.evaluate((f) => { document.documentElement.style.filter = f; }, SQUINT);
    await page.screenshot({ path: f, clip }); shots.push(f);
    if (squint) await page.evaluate(() => { document.documentElement.style.filter = ''; });
  };
  // 1. Courier close-ups: 4 facings x 0 / 1 / 3 kits packed (the satchel studs)
  await room(page, 'story', 1, 2);
  for (const kits of [0, 1, 3]) {
    const kit = ['', 'cart', 'cart,badge,coat'][[0, 1, 3].indexOf(kits)];
    for (const [name, aim] of DIRS) {
      await page.evaluate(({ aim, kit }) => { const O = __overdue; O.game.kit = kit; O.player.aim = aim; O.player.x = O.W / 2 - 120; O.player.y = O.H / 2; O.player.inv = 0; }, { aim, kit });
      await frames(page, 3);
      await snap(`courier-${name}-${kits}kits`, await clipAt(page, null, null, 90, 70));
    }
  }
  // 2. the player in a swarm (normal + squint)
  await room(page, 'endless', 1, 8);
  await page.evaluate(() => { const O = __overdue; O.game.kit = 'cart,badge'; const px = O.W / 2 - 120, py = O.H / 2; O.player.x = px; O.player.y = py; for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2, d = 55 + (i % 3) * 38; const e = O.makeEnemy(['bunny', 'golem', 'notice', 'bunny', 'worm', 'golem', 'patron'][i % 7], px + Math.cos(a) * d, py + Math.sin(a) * d); e.hp = e.maxHp = 9; } O.freeze(true); });
  await frames(page, 3);
  const sw = await clipAt(page, null, null, 420, 300);
  await snap('courier-swarm', sw); await snap('courier-swarm', sw, true);
  // 3. one room per Act II wing (contact sheet: normal + squint)
  for (let wing = 11; wing <= 18; wing++) {
    await room(page, 'story', wing, 3);
    await page.evaluate(() => { const O = __overdue; O.game.kit = ''; O.player.x = O.W / 2 - 120; O.player.y = O.H / 2; O.makeEnemy('bunny', O.player.x + 80, O.player.y - 30).hp = 9; O.freeze(true); });
    await frames(page, 3);
    const full = await page.evaluate(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
    await snap(`wing${wing}-room`, full); await snap(`wing${wing}-room`, full, true);
  }
  // 4. a room with props (the first wing-2 room that has any)
  await room(page, 'story', 2, 2);
  const full = await page.evaluate(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
  await frames(page, 2); await snap('props-room', full);
  await ctx.close();
  return { shots, errors };
}

/** HUD hearts at 5, 7, 10, 13 and 21 max HP (top-left crop) on one device, with the hearts + coin block measured against the pause button, the room label and the boss-intro strip (HUD units: strip starts x 150, y 56; room label ~ UW/2 ± 60). */
export async function captureHud(browser, device, url, outDir, tag, insetPx = 0) {
  await mkdir(outDir, { recursive: true });
  const { ctx, page, errors } = await open(browser, device, url);
  const shots = [], boxes = [];
  await room(page, 'story', 1, 2);
  if (insetPx) await page.evaluate((px) => { document.documentElement.style.setProperty('--sa-l', px + 'px'); window.dispatchEvent(new Event('resize')); }, insetPx);
  for (const hp of [5, 7, 10, 13, 21]) {
    await page.evaluate((hp) => { const O = __overdue; O.stats.maxHp = hp; O.player.hp = hp; O.game.fines = 1234; O.freeze(true); }, hp);
    await frames(page, 3);
    // full hearts: pink pixels give the block's extent; the coin sits under the last row, so scan a little lower than the pink
    const box = await page.evaluate(() => {
      const O = __overdue, bossX0 = O.bossStripX0(), c = document.querySelector('canvas'), g = c.getContext('2d'), cr = c.getBoundingClientRect(), k = c.width / cr.width, u = O.ui(), unit = cr.width / u.UW;   // css px per HUD unit
      const w = Math.min(c.width, Math.round(Math.min(cr.width * 0.4, 330) * k)), h = Math.round(Math.min(cr.height * 0.6, 200) * k), d = g.getImageData(0, 0, w, h).data;
      let minX = 1e9, maxX = -1, maxPinkY = -1, maxY = -1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, r = d[i], gg = d[i + 1], b = d[i + 2];
        if ([[255, 107, 129], [255, 213, 74], [47, 196, 178], [180, 140, 255]].some(([hr, hg, hb]) => y < h / 2 && Math.abs(r - hr) < 6 && Math.abs(gg - hg) < 8 && Math.abs(b - hb) < 8)) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); maxPinkY = Math.max(maxPinkY, y); maxY = Math.max(maxY, y); }
        else if (x <= maxX + 6 * k && y > maxPinkY && y < maxPinkY + 40 * k && r > 240 && gg > 190 && gg < 225 && b < 110) maxY = Math.max(maxY, y); }   // fines text/coin gold
      const pause = document.getElementById('btnPause').getBoundingClientRect();
      return { bossX0, left: cr.left + minX / k, right: cr.left + (maxX + 1) / k, bottom: cr.top + (maxY + 1) / k, unit, canvasLeft: cr.left, canvasTop: cr.top, uw: u.UW, pause: { l: pause.left, t: pause.top, r: pause.right, b: pause.bottom }, vw: innerWidth };
    });
    const rightU = (box.right - box.canvasLeft) / box.unit, bottomU = (box.bottom - box.canvasTop) / box.unit;
    boxes.push({ hp, rightU: +rightU.toFixed(1), bottomU: +bottomU.toFixed(1), leftCss: +box.left.toFixed(1), clearOfPause: box.right < box.pause.l || box.bottom < box.pause.t, clearOfRoomLabel: rightU < box.uw / 2 - 60 || bottomU < 30, clearOfBossStrip: rightU < 150 || bottomU < 56 || rightU < box.bossX0 });
    await page.evaluate((hp) => { const O = __overdue; O.player.hp = Math.max(0, hp === 1 ? 1 : Math.ceil(hp * 0.6)); }, hp);
    await frames(page, 2);
    const f = join(outDir, `hud-${tag}${insetPx ? '-inset' : ''}-${hp}hp.png`);
    await page.screenshot({ path: f, clip: { x: 0, y: 0, width: Math.min(340, device.viewport.width), height: Math.min(170, device.viewport.height) } }); shots.push(f);
  }
  await ctx.close();
  return { shots, boxes, errors };
}

/** Hearts vs the left safe-area inset: with --sa-l forced to 47 px (a notch in landscape), the leftmost heart pixel must sit at or right of it, and a heart is >= 14 css px tall. */
export async function hudSafeArea(browser, device, url, outDir) {
  await mkdir(outDir, { recursive: true });
  const { ctx, page, errors } = await open(browser, device, url);
  await room(page, 'story', 1, 2);
  const r = await page.evaluate(async () => {
    const O = __overdue; O.stats.maxHp = 3; O.player.hp = 3; O.freeze(true);
    document.documentElement.style.setProperty('--sa-l', '47px'); window.dispatchEvent(new Event('resize'));
    await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    const c = document.querySelector('canvas'), g = c.getContext('2d'), cr = c.getBoundingClientRect(), k = c.width / cr.width;   // canvas px per css px
    const x0 = 0, w = Math.min(c.width, Math.round(260 * k)), h = Math.round(70 * k), d = g.getImageData(x0, 0, w, h).data;
    let minX = 1e9, minY = 1e9, maxY = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (Math.abs(d[i] - 255) < 6 && Math.abs(d[i + 1] - 107) < 10 && Math.abs(d[i + 2] - 129) < 10) { minX = Math.min(minX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); } }
    return { leftCss: +(cr.left + minX / k).toFixed(1), heartHeightCss: +((maxY - minY + 1) / k).toFixed(1) };
  });
  await page.screenshot({ path: join(outDir, 'hud-safe-area-47px.png'), clip: { x: 0, y: 0, width: Math.min(300, device.viewport.width), height: 100 } });
  await ctx.close();
  return { ...r, errors };
}
