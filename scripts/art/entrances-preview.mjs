// The rogue authors' entrances and the warm last hit (dev only): builds docs/plans/previews/entrances.html, one file with nothing loaded from outside.
//   node scripts/art/entrances-preview.mjs            # the page
//   node scripts/art/entrances-preview.mjs --shots    # ...and pictures of it in art-shots/entrances (gitignored)
import { IN_BROWSER, CAST, floorOf, lights, boss, over, SCALE, VS, CSS } from './authors-preview.mjs';
import * as E from '../../src/entrance.js';
import { drawEntrance, drawNameCard, drawLastHit, CARD_DROP } from '../../src/art/entrances.js';
import { AUTHOR_LOOK } from '../../src/art/authors.js';
import { chapterBoss } from '../../src/boss-names.js';
import { WINGS } from '../../src/story.js';
import { BOOKS } from '../../src/books.js';
import { WARM_LIFE } from '../../src/look-moments.js';
import { makeCourier, stepCourier, poseOf } from '../../src/courier-motion.js';
import { drawCourier } from '../../src/courier-art.js';

const RW = 900, RH = 480, B = { x: 450, y: 130 }, P = { x: 250, y: 360 }, LAMPS = [[450, 14], [14, 240], [886, 240]];
const LONG = 5.2, wings = (i) => BOOKS[i].main.slice(0, 4).filter((w) => chapterBoss(w).name !== 'The Harbourmaster');
const $ = (s) => document.querySelector(s), off = (id) => $(id).checked;
function browser() {
  const frames = [];
  const stage = (cv, draw) => { const d = Math.min(3, Math.max(2, devicePixelRatio || 1)); cv.width = RW * SCALE * d; cv.height = RH * SCALE * d; cv.style.width = `${RW * SCALE}px`; const c = cv.getContext('2d'); let on = true; new IntersectionObserver((l) => { on = l[l.length - 1].isIntersecting; }, { rootMargin: '80px' }).observe(cv); frames.push((t, dt) => { if (!on) return; c.setTransform(cv.width / RW, 0, 0, cv.width / RW, 0, 0); draw(c, t, dt); }); };
  const hero = (c, m, dt, aim, motion) => { stepCourier(m, dt, { x: P.x, y: P.y, vx: 0, vy: 0, aim }, motion); c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(P.x, P.y + 12, 23, 10, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(243,230,200,0.65)'; c.lineWidth = 2.5; c.stroke(); drawCourier(c, P, poseOf(m, aim, motion), 0, false, 1.3); };
  CAST.forEach((q, i) => {
    const bg = floorOf(q, RW, RH, [[90, 60, 150, 46], [660, 60, 150, 46], [90, 420, 150, 46], [660, 420, 150, 46]], LAMPS), m = makeCourier(), glow = AUTHOR_LOOK[q.kind].glow;
    stage($(`#e-${q.kind}`), (c, t0, dt) => {
      const motion = !off('#still'), short = off('#short'), list = wings(i), w = list[Math.floor(t0 / LONG) % list.length], who = chapterBoss(w), t = t0 % LONG - 0.5, e = { x: B.x, y: B.y, r: 40, vs: VS, phase: 1, flash: 0, au: { kind: q.kind, move: 'idle', k: 0, t: 1, under: false, stun: 0, marks: [] } };
      const s = E.newEntrance(); if (short) s.seen.add(w); const on = E.arrive(s, { kind: q.kind, x: B.x, y: B.y, vs: VS, name: who.name, book: who.book, W: RW, H: RH, boss: e }, w, { motion }), here = t >= 0 && t < on.life, after = t - on.life, env = { time: t0, motion, player: P };
      on.t = Math.max(0, t); c.drawImage(bg, 0, 0, RW, RH); if (after >= 0 && after < 1.2) drawNameCard(c, on, Math.min(1, (1.2 - after) / 0.42));
      const p = E.pose(on), real = after >= 0 || (here && p.fade > 0); if (real) boss(c, e, env); hero(c, m, dt, Math.atan2(B.y - P.y, B.x - P.x), motion);
      lights(c, RW, RH, [...LAMPS.map(([x, y]) => [x, y, 170, 0.8]), [P.x, P.y, 230, 1], ...(real ? [[B.x, B.y, 160, 0.7]] : [])], [...LAMPS.map(([x, y]) => [x, y, 90, q.theme.lamp.glow, 0.5]), ...(real ? [[B.x, B.y, 120, glow, 0.35]] : [])]);
      if (real) over(c, e, env); if (here) { env.hero = () => hero(c, m, 0, Math.atan2(B.y - P.y, B.x - P.x), motion); drawEntrance(c, on, p, env); }
      if (after >= 0 && after < 2.5) { c.font = 'bold 15px ui-monospace, Menlo, monospace'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = 'rgba(26,13,16,0.92)'; c.fillStyle = '#ffe9a8'; const line = `${who.name}: ${WINGS[w - 1].taunt}`; c.strokeText(line, B.x, B.y + CARD_DROP + 78); c.fillText(line, B.x, B.y + CARD_DROP + 78); }
    });
  });
  const q = CAST[0], bg = floorOf(q, RW, RH, [[90, 60, 150, 46], [660, 60, 150, 46]], LAMPS), m = makeCourier();
  stage($('#last'), (c, t0, dt) => { const motion = !off('#still'), t = t0 % 1.8 - 0.4; c.drawImage(bg, 0, 0, RW, RH); hero(c, m, dt, -0.6, motion); lights(c, RW, RH, [...LAMPS.map(([x, y]) => [x, y, 170, 0.8]), [P.x, P.y, 230, 1]], LAMPS.map(([x, y]) => [x, y, 90, q.theme.lamp.glow, 0.5])); if (t < 0) { c.fillStyle = '#d23c5c'; c.beginPath(); c.arc(480, 250, 14, 0, 7); c.fill(); } else if (motion) drawLastHit(c, 480, 250, t / WARM_LIFE, RW, RH); });
  let clock = 0, last = 0; const step = (now) => { const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; clock = window.__hold ?? clock + dt; for (const f of frames) f(clock, dt); requestAnimationFrame(step); }; requestAnimationFrame(step);
}
const html = (js) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Rogue author entrances</title><meta name="claude:search" content="An animated preview for the game OVERDUE!: how seven haunted book bosses enter a room. The lamps dim, the closed book lands, opens, and its name is stamped on the floor in the book's own style. Loops at phone size, with switches for the shorter second meeting and reduced motion, plus the warm last hit of a room."><style>${CSS}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,500px),1fr));gap:24px;margin:16px 0 32px}label{margin-right:24px}</style></head><body><main>
<h1>Rogue author entrances</h1><p>The lamps dim, the closed book lands and opens, and the name is stamped below. Two seconds; a tap skips it. Each loop goes through that book's chapters.</p>
<label><input type="checkbox" id="short">Met before (0.9 s)</label><label><input type="checkbox" id="still">Reduced motion</label>
<div class="grid">${CAST.map((q) => `<div><canvas id="e-${q.kind}"></canvas><h2 style="margin-top:8px">${q.name}</h2></div>`).join('')}
<div><canvas id="last"></canvas><h2 style="margin-top:8px">The last hit of a room</h2><p class="dim">0.6 s. The room warms and time comes back smoothly. Off with reduced motion.</p></div></div></main><script>
${js}
</script></body></html>
`;
async function node() {
  const { build } = await import('esbuild'), { mkdir, writeFile } = await import('node:fs/promises'), { fileURLToPath } = await import('node:url'), { join, resolve } = await import('node:path');
  const self = fileURLToPath(import.meta.url), root = resolve(self, '../../..'), file = join(root, 'docs/plans/previews/entrances.html');
  const js = (await build({ entryPoints: [self], bundle: true, format: 'iife', minify: true, write: false, target: 'es2021', logLevel: 'error', external: ['esbuild', 'playwright', 'node:*'], define: { 'import.meta.url': '""', AUTHORS_LIB: 'true' } })).outputFiles[0].text.replace(/<\/script/g, '<\\/script');
  await writeFile(file, html(js)); console.log('wrote', file, `${Math.round(js.length / 1024)} KB`);
  if (!process.argv.includes('--shots')) return;
  const { chromium } = await import('playwright'), out = join(root, 'art-shots/entrances'), b = await chromium.launch(); await mkdir(out, { recursive: true });
  try {
    const bad = [], p = await b.newPage({ viewport: { width: 1100, height: 1500 }, deviceScaleFactor: 1 }); p.on('pageerror', (e) => bad.push(e.message)); p.on('request', (r) => { if (/^https?:/.test(r.url())) bad.push(`asked for ${r.url()}`); }); await p.goto(`file://${file}`);
    const shot = async (n, t) => { await p.evaluate((v) => { window.__hold = v; }, t); await p.waitForTimeout(250); await p.screenshot({ path: join(out, `${n}.png`), fullPage: true }); };
    for (const [n, t] of [['land', 0.98], ['open', 1.32], ['card', 1.9], ['next', LONG + 1.9], ['after', 3.2]]) await shot(n, t); await p.check('#still'); await shot('still', 1);
    if (bad.length) throw new Error([...new Set(bad)].join('\n')); console.log('pictures in', out);
  } finally { await b.close(); }
}
if (IN_BROWSER) browser(); else node().catch((e) => { console.error(e); process.exit(1); });
