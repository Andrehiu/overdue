// Books stage 3: the 12 build looks at levels 1-3 on a phone (does the right look lead, no errors; pictures in `outDir`),
// and the gold-heart tip. No fixed waits: the sim is stepped here.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const LOOKS = { ink: 'leakypen', zap: 'static', crit: 'footnotes', bookmark: 'bookmark', spinebreaker: 'spinebreaker', plottwist: 'plottwist', dewey: 'dewey', trilogy: 'trilogy', audiobook: 'audiobook', popup: 'popup', librarycat: 'librarycat', lastchapter: 'lastchapter' };

/** The combos: [combo, its two perks at which levels]. Level 1 right when taken, and at 3/3. */
export const COMBOS = { cyoa: ['bookmark', 'dewey'], unreliable: ['plottwist', 'trilogy'], collapsing: ['spinebreaker', 'bookmark'], annotated: ['footnotes', 'trilogy'], crossfire: ['trilogy', 'spinebreaker'], conductive: ['static', 'leakypen'], inkbombs: ['popup', 'leakypen'], feedback: ['audiobook', 'static'], inkypaws: ['librarycat', 'leakypen'], irony: ['lastchapter', 'footnotes'] };
const CASES = [
  ...Object.entries(LOOKS).flatMap(([build, perk]) => [1, 2, 3].map((level) => ({ name: `${build}-${level}`, build, level, second: null, grants: Array(level).fill(perk) }))),
  ...Object.entries(COMBOS).flatMap(([build, [a, b]]) => [1, 3].map((level) => ({ name: `${build}-${level}`, build, level, second: null, grants: [...Array(level).fill(a), b, build] }))),
  { name: 'pair-ink-dewey', build: 'ink', level: 3, second: 'dewey', grants: ['leakypen', 'leakypen', 'leakypen', 'dewey', 'dewey'] },
  { name: 'pair-spinebreaker-zap', build: 'spinebreaker', level: 2, second: 'zap', grants: ['spinebreaker', 'spinebreaker', 'static', 'static'] },
];
export const PICTURES = CASES.length;

async function open(browser, device, url) {
  const ctx = await browser.newContext({ ...device, deviceScaleFactor: 2 });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + (url.includes('?') ? '&' : '?') + 'debug=1');
  await page.waitForFunction(() => window.__overdue);
  return { ctx, page, errors };
}

/** One picture each: every look at each level, every combo at 1 and 3, two pairs without a combo card, in a fight (9 bunnies kept around the player). Returns { shots, wrong, errors }. */
export async function captureLooks(browser, device, url, outDir) {
  await mkdir(outDir, { recursive: true });
  const shots = [], wrong = [], errors = [];
  const queue = [...CASES], worker = async () => { for (let c; (c = queue.shift());) await capture(c); };
  const capture = async ({ name, build, level, second, grants }) => {
    const o = await open(browser, device, url);
    const r = await o.page.evaluate(({ grants }) => {
      const O = __overdue;
      O.drive(true); O.unlockAll(); O.startRun('story', 3); O.startWave(5);
      for (const id of grants) O.grant(id);
      let n = 0, best = null, score = -1;
      for (let i = 0; i < 120 * 10; i++) {
        const t = i / 120;
        O.setBotInput({ x: Math.cos(t * 0.8), y: Math.sin(t * 0.8) });
        O.stepN(1); O.player.hp = grants.includes('lastchapter') ? 2 : O.stats.maxHp; O.player.inv = 1;
        if (i % 120 === 0) while (O.enemies.length < 9 && n < 120) { const a = n++ * 2.4; const e = O.makeEnemy('bunny', O.player.x + Math.cos(a) * 190, O.player.y + Math.sin(a) * 130); e.hp = e.maxHp = 8; }
        if (i > 120 * 5 && i % 10 === 0) {   // keep the busiest frame
          const c = O.counts(), s = c.books + c.enemies * 0.3 + O.zaps.length * 3;
          if (s > score) { score = s; O.render(); best = document.querySelector('canvas').toDataURL(); }
        }
      }
      return { png: best, build: O.look.build, level: O.look.level, second: O.look.second };
    }, { grants });
    if (r.build !== build || r.level !== level || r.second !== second) wrong.push(`${name}: got ${r.build} ${r.level} ${r.second}`);
    errors.push(...o.errors.map((e) => `${name}: ${e}`));
    const f = join(outDir, `${name}.png`);
    await writeFile(f, Buffer.from(r.png.split(',')[1], 'base64')); shots.push(f);
    await o.ctx.close();
  };
  await Promise.all([worker(), worker(), worker()]);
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
