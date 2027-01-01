// v1.24.0 readability captures, shared by `npm run qa` (readability flow) and one-off before/after runs against an older build.
// Per scene: a crop around the player (iPhone 13 landscape, 2x) in normal and "squint" form (grey + blurred), plus a contrast reading:
// enemy body luminance minus the brightest floor pixel next to it, both read from the same rendered frame (so the same light).
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { seedRandom } from './timing.mjs';

export const SCENES = [
  { id: 'wing1', label: 'wing 1 room', setup: "O.startRun('story', 1); O.startWave(2)", foes: [['bunny', 90, -40], ['notice', 70, 50], ['patron', -90, -50]] },
  { id: 'wing6', label: 'wing 6', setup: "O.unlockAll(); O.startRun('story', 6); O.startWave(3)", foes: [['bunny', 90, -40], ['worm', 70, 50], ['golem', -100, -20]] },
  { id: 'wing11', label: 'wing 11 (water)', setup: "O.unlockAll(); O.startRun('story', 11); for (const w of [2, 3, 4, 5, 6, 7]) { O.startWave(w); if (O.arena.waterRects && O.arena.waterRects.length) break; }", foes: [['bunny', 90, -40], ['notice', 70, 50]], water: true },
  // v1.24.1: where a rug meets water (the rug border must not read as water): the player stands between the rug edge and the nearest pond, nothing else on screen
  { id: 'wing11rug', label: 'wing 11 rug beside water', setup: "O.unlockAll(); O.startRun('story', 11); for (const w of [2, 3, 4, 5, 6, 7]) { O.startWave(w); if (O.arena.waterRects && O.arena.waterRects.length) break; }", rugWater: true },
  { id: 'swarm', label: 'swarm around the player', setup: "O.startRun('endless', 1); O.startWave(8)", swarm: true },
];

export const SQUINT = 'grayscale(1) blur(2.5px)';
export const lumOf = (r, g, b) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };

/** Capture every scene into `${outDir}/${prefix}-<id>.png` and `-<id>-squint.png`. Returns { shots: [paths], errors }. */
export async function captureScenes(browser, device, url, outDir, prefix) {
  await mkdir(outDir, { recursive: true });
  const ctx = await browser.newContext({ ...device, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + (url.includes('?') ? '&' : '?') + 'debug=1'); await page.waitForTimeout(500);
  const shots = [];
  for (const sc of SCENES) {
    await page.evaluate(({ s }) => {
      const O = __overdue;
      new Function('O', s.setup)(O); O.god(); if (!s.boss) O.killAll();
      const p = O.player; let px = O.W / 2 - 120, py = O.H / 2;
      const wr = O.arena.waterRects && [...O.arena.waterRects].sort((a, b) => b.w * b.h - a.w * a.h)[0];
      if (s.rugWater && O.arena.waterRects && O.arena.waterRects.length) {   // the pond nearest the room centre: stand just on the centre side of its nearest edge
        const cx = O.W / 2, cy = O.H / 2;
        let best = null;
        for (const r of O.arena.waterRects) { const nx = Math.max(r.x, Math.min(cx, r.x + r.w)), ny = Math.max(r.y, Math.min(cy, r.y + r.h)), d = Math.hypot(nx - cx, ny - cy); if (!best || d < best.d) best = { nx, ny, d }; }
        const d = best.d || 1; px = best.nx + ((cx - best.nx) / d) * 46; py = best.ny + ((cy - best.ny) / d) * 46;
      }
      if (s.water && wr) { px = wr.x + wr.w / 2; py = wr.y > 90 ? wr.y - 34 : wr.y + wr.h + 34; }
      if (!s.boss) { p.x = px; p.y = py; }
      for (const [t, dx, dy] of s.foes || []) { const e = O.makeEnemy(t, px + dx, py + dy); e.hp = e.maxHp = 9; }
      if (s.swarm) for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2, d = 55 + (i % 3) * 38; const e = O.makeEnemy(['bunny', 'notice', 'worm', 'patron'][i % 4], px + Math.cos(a) * d, py + Math.sin(a) * d); e.hp = e.maxHp = 9; }
      if (!s.boss) O.freeze(true);
    }, { s: sc });
    if (sc.boss) {   // the boss spawns after the room intro: wait for it, then freeze
      await page.waitForFunction(() => __overdue.enemies.some((e) => e.type === 'boss' && !e.dead), null, { timeout: 12000 }).catch(() => {});
      await page.waitForTimeout(600);
      await page.evaluate(() => __overdue.freeze(true));
    }
    await page.waitForTimeout(500);
    const clip = await page.evaluate((onBoss) => {
      const O = __overdue, T = (onBoss && O.enemies.find((e) => e.type === 'boss')) || O.player, r = document.querySelector('canvas').getBoundingClientRect(), k = r.width / O.W;
      const cx = r.x + T.x * k, cy = r.y + T.y * k, vw = innerWidth, vh = innerHeight;
      const w = Math.min(420, vw), h = Math.min(300, vh), x = Math.max(0, Math.min(vw - w, cx - w / 2)), y = Math.max(0, Math.min(vh - h, cy - h / 2));
      return { x, y, width: w, height: h };
    }, !!sc.boss);
    const a = join(outDir, `${prefix}-${sc.id}.png`), b = join(outDir, `${prefix}-${sc.id}-squint.png`);
    await page.screenshot({ path: a, clip });
    await page.evaluate((f) => { document.documentElement.style.filter = f; }, SQUINT);
    await page.screenshot({ path: b, clip });
    await page.evaluate(() => { document.documentElement.style.filter = ''; });
    shots.push(a, b);
  }
  await ctx.close();
  return { shots, errors };
}

/** Enemy-vs-floor luminance in one rendered frame (wing 1, empty room, one bunny near the player under the lantern). */
export async function contrastReading(browser, device, url) {
  const ctx = await browser.newContext({ ...device, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(url + (url.includes('?') ? '&' : '?') + 'debug=1'); await page.waitForTimeout(500);
  await seedRandom(page);
  const out = [];
  for (const [wing, type] of [[1, 'bunny'], [1, 'notice'], [1, 'patron'], [1, 'worm'], [6, 'bunny'], [11, 'bunny'], [12, 'bunny'], [13, 'bunny'], [14, 'bunny'], [15, 'bunny'], [16, 'bunny'], [17, 'bunny'], [18, 'bunny']]) {
    const r = await page.evaluate(async ({ wing, type }) => {
      const O = __overdue;
      window.__reseed(wing);   // the same room every run: its floor and props are part of what is read
      O.unlockAll(); O.startRun('story', wing); O.startWave(2); O.god(); O.killAll();
      O.player.x = O.W / 2 - 120; O.player.y = O.H / 2;
      const e = O.makeEnemy(type, O.player.x + 80, O.player.y); e.hp = e.maxHp = 99;
      O.freeze(true);
      // One fixed pose and time, so every run reads the same picture (e.t starts random: a bunny was read at a random moment of its hop,
      // and about 1 run in 7 dipped under the limit). e.t = half-way up the hop (the rest ears, no squash).
      e.t = Math.asin(0.5) / 7; O.game.time = 10;
      await new Promise((res) => setTimeout(res, 400));
      O.render();   // drawn here and now: on a loaded machine no frame may have come yet (one run read 0.000 off an undrawn canvas)
      const c = document.querySelector('canvas'), g = c.getContext('2d'), k = c.width / O.W;
      const lum = (x, y) => { const d = g.getImageData(Math.round(x * k) - 2, Math.round(y * k) - 2, 5, 5).data; let s = 0; for (let i = 0; i < d.length; i += 4) { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; s += 0.2126 * f(d[i]) + 0.7152 * f(d[i + 1]) + 0.0722 * f(d[i + 2]); } return s / 25; };
      const body = Math.max(lum(e.x, e.y), lum(e.x - 4, e.y), lum(e.x + 4, e.y));
      let floor = 0; for (let a = 0; a < 8; a++) floor = Math.max(floor, lum(e.x + Math.cos(a * Math.PI / 4) * 34, e.y + Math.sin(a * Math.PI / 4) * 34));
      return { type, wing, body, floor, diff: body - floor };
    }, { wing, type });
    out.push(r);
  }
  await ctx.close();
  return out;
}

/** The pale ground ring under the player: brightest pixel on the ring's left edge vs the floor just outside it, same frame (ratio of summed RGB). */
export async function ringReading(browser, device, url) {
  const ctx = await browser.newContext({ ...device, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(url + (url.includes('?') ? '&' : '?') + 'debug=1'); await page.waitForTimeout(500);
  const r = await page.evaluate(async () => {
    const O = __overdue; O.startRun('story', 1); O.startWave(2); O.god(); O.killAll(); O.player.x = O.W / 2 - 120; O.player.y = O.H / 2; O.freeze(true);
    await new Promise((res) => setTimeout(res, 400));
    O.render();
    const c = document.querySelector('canvas'), g = c.getContext('2d'), k = c.width / O.W, p = O.player;
    const at = (dx) => { const d = g.getImageData(Math.round((p.x + dx) * k), Math.round((p.y + 12) * k), 1, 1).data; return d[0] + d[1] + d[2]; };
    // Where the ring is on that line, from the size the player is drawn at: an ellipse 18 x 8 round a point 9 below them, times the scale (drawPlayer in src/render.js).
    const gs = O.bodyScale(), edge = Math.round(-18 * gs * Math.sqrt(1 - ((12 - 9 * gs) / (8 * gs)) ** 2));
    let ring = 0; for (let dx = edge - 2; dx <= edge + 2; dx++) ring = Math.max(ring, at(dx));
    const floor = Math.max(at(-40), at(-37), at(-34), at(-32));
    return { ring, floor, ratio: ring / Math.max(1, floor) };
  });
  await ctx.close();
  return r;
}
