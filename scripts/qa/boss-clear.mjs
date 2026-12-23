// A chapter is saved the moment its boss is beaten, not when the end screen opens: quitting (or swiping the app away) in between keeps it.
import { bossRoom } from '../../src/story.js';

/** `page` has window.__overdue (?debug=1). Beats the boss of `wing`, then reads the save at once and again on the end screen. */
export async function bossClear(page, wing) {
  await page.evaluate(([wing, room]) => { const o = window.__overdue; localStorage.removeItem('overdue.progress.v1'); o.startRun('story', wing); o.god(); o.startWave(room); }, [wing, bossRoom(wing)]);
  await page.waitForFunction(() => window.__overdue.enemies.some((e) => e.type === 'boss'), null, { timeout: 20000 });
  const read = () => page.evaluate(() => { const o = window.__overdue, p = JSON.parse(localStorage.getItem('overdue.progress.v1')) || {}; return { state: o.game.state, cleared: p.cleared || [], fines: p.fines || 0, lifetime: p.lifetime || 0, best: p.best || {}, earned: o.game.fines, banked: o.game.banked?.banked }; });
  await page.evaluate(() => { const o = window.__overdue; for (let i = 0; i < 300 && o.enemies.some((e) => e.type === 'boss' && !e.dead); i++) { const b = o.enemies.find((e) => e.type === 'boss'); if (b.rev) b.rev.skip = true; o.stepN(2); o.damageEnemy(b, 1e7); o.stepN(2); } o.killAll(); o.stepN(240); });   // 2 s on: inside the banner, or The Ghostwriter's last scene
  const atOnce = await read();
  await page.waitForFunction(() => window.__overdue.game.state === 'gameover', null, { timeout: 30000 });
  return { atOnce, end: await read() };
}
