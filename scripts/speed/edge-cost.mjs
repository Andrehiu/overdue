// What the monsters' edge in the dark costs in a boss room: one page, one fight, the edge on and off in turn, so machine noise hits both alike.
//   node scripts/speed/edge-cost.mjs [wing5,wing9,...]     THROTTLE (4), PAIRS of frames (240)
import { chromium } from 'playwright'; import { spawn } from 'node:child_process';
import { BOSS_CASES } from '../qa/bossload.mjs';
const ids = (process.argv[2] || 'wing9').split(','), THROTTLE = +process.env.THROTTLE || 4, PAIRS = +process.env.PAIRS || 150, PORT = process.env.PORT || '5194';
const server = spawn('node', ['scripts/serve.mjs'], { env: { ...process.env, PORT } }); await new Promise((r) => setTimeout(r, 900));
const browser = await chromium.launch();
for (const c of BOSS_CASES.filter((x) => ids.includes(x.id))) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 }), page = await ctx.newPage();
  await page.goto(`http://localhost:${PORT}/?debug=1`); await page.waitForFunction(() => window.__overdue);
  await page.evaluate(({ mode, wing, room }) => { const O = __overdue; O.unlockAll(); O.startRun(mode, wing); O.startWave(room); O.god(); O.drive(true); O.stepN(600); }, c);
  await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
  const r = await page.evaluate(async ({ PAIRS, target }) => {
    const O = __overdue, { WHO } = await import('/src/art/dark-monsters.js'), all = { ...WHO }, on = [], off = []; let marked = 0;
    const types = [...new Set(O.enemies.filter((e) => e.type !== 'boss' && all[e.type]).map((e) => e.type))]; if (!types.length) types.push('bunny', 'notice');
    const set = (yes) => { for (const k in WHO) delete WHO[k]; if (yes) Object.assign(WHO, all); };
    for (let i = 0; i < PAIRS + 30; i++) {
      for (let n = 0; O.enemies.length < target && n < 60; n++) { const a = Math.random() * 6.283, d = 150 + Math.random() * 250; O.enemies.push(O.makeEnemy(types[n % types.length], O.W / 2 + Math.cos(a) * d, O.H / 2 + Math.sin(a) * d)); }
      const b = O.enemies.find((e) => e.type === 'boss'); if (b) b.hp = b.maxHp; O.player.hp = 999; O.game.freeze = 0; O.stepN(2);
      for (const yes of i % 2 ? [true, false] : [false, true]) { set(yes); const t = performance.now(); O.render(); if (i >= 30) (yes ? on : off).push(performance.now() - t); }
      set(true); marked += O.enemies.filter((e) => e._dark > 0.02).length;
      if (i % 4 === 0) await new Promise((r) => requestAnimationFrame(r));
    }
    const mean = (a) => { const s = a.slice().sort((x, y) => x - y).slice(a.length * 0.1 | 0, a.length * 0.9 | 0); return s.reduce((x, y) => x + y, 0) / s.length; };
    return { on: mean(on), off: mean(off), marked: marked / (PAIRS + 30), n: O.enemies.length };
  }, { PAIRS, target: c.peak });
  console.log(`${c.id}: ${r.n} monsters, ${r.marked.toFixed(0)} with an edge · draw without ${r.off.toFixed(2)} ms, with ${r.on.toFixed(2)} ms (+${(r.on - r.off).toFixed(2)} ms, ${((r.on / r.off - 1) * 100).toFixed(1)}%) at ${THROTTLE}x`);
  await ctx.close();
}
await browser.close(); server.kill();
