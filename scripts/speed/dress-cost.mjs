// The monsters' clothes against a checkout without them: the same rooms, played by the same seed, so both sides draw the same crowd.
// Prints whether the game's state stayed identical, and the drawing time (CPU canvas, every pixel filled on the page's thread), samples alternating.
//   node scripts/speed/dress-cost.mjs <checkout without> [checkout with = .]    env: SAMPLES (4), FRAMES (60), THROTTLE (2), ONLY=western,...
import { buildHtml, openGame, launch } from './common.mjs';
const SAMPLES = +process.env.SAMPLES || 4, FRAMES = +process.env.FRAMES || 60, THROTTLE = +process.env.THROTTLE || 2, only = process.env.ONLY?.split(',');
const ROOMS = [['endless', 0, 8], ['nightshift', 10, 6], ['lost', 14, 6], ['sunken', 17, 6], ['horror', 22, 6], ['western', 27, 6], ['conservatory', 32, 6], ['clockwork', 37, 6], ['unwritten', 42, 6]].filter(([id]) => !only || only.includes(id));
const play = ({ wing, room, frames }) => {
  const o = window.__overdue, g = o.game, c = document.querySelector('canvas').getContext('2d'), draw = []; let sum = 0;
  window.__reseed(99); o.drive(true); g.time = 0; o.unlockAll(); o.startRun(wing ? 'story' : 'endless', wing || 1); o.startWave(room); o.god();
  const T = ['bunny', 'notice', 'patron', 'golem', 'bunny', 'coin'];
  for (let i = -30; i < frames; i++) {
    for (let n = 0; o.enemies.length < 40 && n < 40; n++) { const a = Math.random() * 6.283, d = 160 + Math.random() * 240; o.makeEnemy(T[n % 6], o.W / 2 + Math.cos(a) * d, o.H / 2 + Math.sin(a) * d, { elite: n % 5 === 4 }); }
    o.player.hp = 999; g.freeze = 0; o.stepN(4);
    const t = window.__now(); o.render(); c.getImageData(0, 0, 1, 1); if (i >= 0) draw.push(window.__now() - t);
    for (const e of o.enemies) sum = (sum * 31 + Math.round(e.x * 1000) + Math.round(e.y * 1000) * 7 + Math.round(e.hp * 100)) % 1e12;
  }
  draw.sort((a, b) => a - b); return { ms: draw[draw.length >> 1], state: `${sum}/${o.enemies.length}/${Math.floor(g.score)}` };
};
const [oldRoot, newRoot = '.'] = process.argv.slice(2), html = [buildHtml(oldRoot), buildHtml(newRoot)], browser = await launch(true), mid = (a) => { const s = [...a].sort((x, y) => x - y); return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2; };
for (const [id, wing, room] of ROOMS) {
  const ms = [[], []], state = [new Set(), new Set()];
  for (let s = 0; s < SAMPLES; s++) for (const k of s % 2 ? [1, 0] : [0, 1]) {
    const { page, ctx, errors } = await openGame(browser, html[k]); await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
    const r = await page.evaluate(play, { wing, room, frames: FRAMES }); if (errors.length) throw new Error(errors[0]); ms[k].push(r.ms); state[k].add(r.state); await ctx.close();
  }
  const [a, b] = ms.map(mid), same = state[0].size === 1 && [...state[0]][0] === [...state[1]][0] && state[1].size === 1;
  console.log(`${id.padEnd(13)} ${a.toFixed(1)} -> ${b.toFixed(1)} ms  ${(b / a).toFixed(2)}x  (${ms.map((l) => l.map((x) => x.toFixed(1)).join(' ')).join(' | ')})  state ${same ? 'identical' : `DIFFERENT ${[...state[0]]} / ${[...state[1]]}`}`);
}
await browser.close();
