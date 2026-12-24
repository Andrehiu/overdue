// Plays the built game with sound on and checks which music runs where: book by book, noise, boss, SHHH!, a cleared room, and home again.   node scripts/audio/music-ingame.mjs
import { chromium } from 'playwright';
import { buildHtml, DEVICE, ORIGIN } from '../speed/common.mjs';
const html = buildHtml('.'), browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] }), ctx = await browser.newContext(DEVICE), errors = [];
await ctx.route('**/*', (r) => (new URL(r.request().url()).pathname === '/' ? r.fulfill({ contentType: 'text/html', body: html }) : r.fulfill({ status: 404, body: '' })));
const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`${ORIGIN}/?debug=1`); await page.waitForFunction(() => window.__overdue, null, { polling: 50 });
const out = await page.evaluate(async () => {
  const o = window.__overdue, s = o.sound, g = o.game, rows = [], wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
  const id = () => (s.theme ? s.theme.name : 'today'), ok = (name, got, want) => rows.push([JSON.stringify(got) === JSON.stringify(want), name, got, want]);
  const go = (wing, room = 2) => { o.startRun(wing ? 'story' : 'endless', wing || 1, { noGuide: true, picked: true }); o.startWave(room); o.god(); };
  o.unlockAll(); go(4); await wait(300); ok('Night Shift', id(), 'today'); ok('sound is running', s.ctx.state, 'running');
  for (const [w, name] of [[13, 'The Sunken Stacks'], [14, 'The Sunken Stacks'], [20, 'The Horror'], [25, 'The Western'], [30, 'The Overgrown Conservatory'], [35, 'The Clockwork Archive'], [40, 'The Unwritten']]) { go(w); await wait(60); ok(`wing ${w}`, id(), name); }
  const early = s.written; go(43, 4); await wait(50); ok('The Unwritten fills up', early < s.written && s.written > 0.8, true);
  go(25); g.noise.n = 0; await wait(900); ok('quiet room', s.level, 1);
  g.noise.n = 0.9; await wait(900); ok('Rowdy room', s.level, 2);
  const step = s.step; o.startWave(3); await wait(60); ok('the next room keeps the tune going', s.step >= step, true);
  s.play('shhh'); await wait(200); ok('SHHH! drops it', s.duck.gain.value < 0.2, true); await wait(2600); ok('and it comes back', s.duck.gain.value > 0.9, true);
  s.setIntensity(2); await wait(700); ok('boss', s.level, 3);
  let spent = 0, frames = 0; const real = s.schedule.bind(s); s.schedule = () => { const t = performance.now(); real(); spent += performance.now() - t; };
  clearInterval(s.timer); s.timer = setInterval(() => s.schedule(), 25);
  const t0 = performance.now(); while (performance.now() - t0 < 5000) { await new Promise(requestAnimationFrame); frames++; }
  const cost = spent / 5000 * (1000 / 60);
  g.state = 'playing'; o.waveCleared(); const end = s.finishing - s.ctx.currentTime; ok('a cleared room plays the finish', end > 1.9 && end <= 2, true);
  for (let i = 0; i < 2; i++) document.querySelector('[data-act="quit"]').click(); await wait(80);   // Quit asks twice
  ok('back at the title', id(), 'today'); ok('nothing left waiting', [s.finishing, s.bus], [0, null]);
  go(0, 3); await wait(80); ok('endless', id(), 'today');
  return { rows, cost, frames };
});
for (const [ok, name, got, want] of out.rows) { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `: ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`}`); if (!ok) process.exitCode = 1; }
console.log(`scheduler, live, Western boss: ${out.cost.toFixed(3)} ms a frame at 60 fps (limit 0.3)`); if (out.cost > 0.3) process.exitCode = 1;
if (errors.length) { console.log('page errors', errors); process.exitCode = 1; }
await browser.close();
