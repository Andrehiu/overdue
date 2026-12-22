// Books stage 3: the 12 build looks at levels 1-3 on a phone (does the right look lead, no errors; pictures in `outDir`),
// and the gold-heart tip. No fixed waits: the sim is stepped here.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const LOOKS = { ink: 'leakypen', zap: 'static', crit: 'footnotes', bookmark: 'bookmark', spinebreaker: 'spinebreaker', plottwist: 'plottwist', dewey: 'dewey', trilogy: 'trilogy', audiobook: 'audiobook', popup: 'popup', librarycat: 'librarycat', lastchapter: 'lastchapter' };

async function open(browser, device, url) {
  const ctx = await browser.newContext({ ...device, deviceScaleFactor: 2 });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + (url.includes('?') ? '&' : '?') + 'debug=1');
  await page.waitForFunction(() => window.__overdue);
  return { ctx, page, errors };
}

/** 36 pictures: each look at each level, in a fight (9 bunnies kept around the player). Returns { shots, wrong, errors }. */
export async function captureLooks(browser, device, url, outDir) {
  await mkdir(outDir, { recursive: true });
  const shots = [], wrong = [], errors = [];
  for (const [build, perk] of Object.entries(LOOKS)) {
    for (const level of [1, 2, 3]) {
      const o = await open(browser, device, url);
      const r = await o.page.evaluate(({ perk, level }) => {
        const O = __overdue;
        O.drive(true); O.unlockAll(); O.startRun('story', 3); O.startWave(5);
        for (let i = 0; i < level; i++) O.grant(perk);
        let n = 0, best = null, score = -1;
        for (let i = 0; i < 120 * 10; i++) {
          const t = i / 120;
          O.setBotInput({ x: Math.cos(t * 0.8), y: Math.sin(t * 0.8) });
          O.stepN(1); O.player.hp = perk === 'lastchapter' ? 2 : O.stats.maxHp; O.player.inv = 1;
          if (i % 120 === 0) while (O.enemies.length < 9 && n < 120) { const a = n++ * 2.4; const e = O.makeEnemy('bunny', O.player.x + Math.cos(a) * 190, O.player.y + Math.sin(a) * 130); e.hp = e.maxHp = 8; }
          if (i > 120 * 5 && i % 10 === 0) {   // keep the busiest frame
            const c = O.counts(), s = c.books + c.enemies * 0.3 + O.zaps.length * 3;
            if (s > score) { score = s; O.render(); best = document.querySelector('canvas').toDataURL(); }
          }
        }
        return { png: best, build: O.look.build, level: O.look.level };
      }, { perk, level });
      if (r.build !== build || r.level !== level) wrong.push(`${build} ${level}: got ${r.build} ${r.level}`);
      errors.push(...o.errors.map((e) => `${build} ${level}: ${e}`));
      const f = join(outDir, `${build}-${level}.png`);
      await writeFile(f, Buffer.from(r.png.split(',')[1], 'base64')); shots.push(f);
      await o.ctx.close();
    }
  }
  return { shots, wrong, errors };
}

/** The gold-heart tip: not at 5 max hearts, saved the first time a room starts with 6, and never again. */
export async function goldTip(browser, device, url) {
  const o = await open(browser, device, url);
  const r = await o.page.evaluate(() => {
    const O = __overdue, seen = () => O.tipsSeen().filter((id) => id === 'gold-heart').length;
    O.drive(true); O.unlockAll(); O.startRun('story', 3);
    O.startWave(2); const five = seen();
    O.stats.maxHp = 6; O.startWave(3); const six = seen();
    O.startWave(4);
    return { five, six, again: seen() };
  });
  await o.ctx.close();
  return { ...r, errors: o.errors };
}
