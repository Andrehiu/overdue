// One idea at a time: draws the same sprites several ways, alternating, on both canvas kinds. node scripts/speed/micro.mjs
import { launch } from './common.mjs';

const bench = async ({ frames }) => {
  const cv = document.createElement('canvas'); cv.width = 1772; cv.height = 1252; document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  const mk = (w, fill) => { const c = document.createElement('canvas'); c.width = c.height = w; const g = c.getContext('2d'); g.fillStyle = fill; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 2, 0, 7); g.fill(); return c; };
  const grad = (w, color) => { const c = document.createElement('canvas'); c.width = c.height = w; const g = c.getContext('2d'); const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, color); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); return c; };
  const many = Array.from({ length: 40 }, (_, i) => mk(32, `hsl(${i * 9} 80% 50%)`));
  const sheet = document.createElement('canvas'); sheet.width = 40 * 34; sheet.height = 34; many.forEach((c, i) => sheet.getContext('2d').drawImage(c, i * 34 + 1, 1));
  const page = mk(32, '#f33'), g64 = grad(64, 'rgba(255,80,80,1)'), gSized = grad(Math.round(36 * 1.9), 'rgba(255,80,80,1)');
  const pos = Array.from({ length: 120 }, (_, i) => [(i * 137) % 850 + 8, (i * 71) % 590 + 8, i * 0.7]);
  const S = 1.9;
  const cases = {
    'pages setTransform+drawImage (now)': () => { ctx.setTransform(S, 0, 0, S, 0, 0); const b = ctx.getTransform(); for (const [x, y, a] of pos) { const c = Math.cos(a), s = Math.sin(a); ctx.setTransform(b.a * c, b.a * s, -b.d * s, b.d * c, b.a * x + b.e, b.d * y + b.f); ctx.drawImage(page, -8, -8, 16, 16); } },
    'pages, no rotation': () => { ctx.setTransform(S, 0, 0, S, 0, 0); for (const [x, y] of pos) ctx.drawImage(page, x - 8, y - 8, 16, 16); },
    'sprites from 40 canvases': () => { ctx.setTransform(S, 0, 0, S, 0, 0); pos.forEach(([x, y], i) => ctx.drawImage(many[i % 40], x, y, 16, 16)); },
    'sprites from 1 sheet': () => { ctx.setTransform(S, 0, 0, S, 0, 0); pos.forEach(([x, y], i) => ctx.drawImage(sheet, (i % 40) * 34 + 1, 1, 32, 32, x, y, 16, 16)); },
    'sprites same canvas': () => { ctx.setTransform(S, 0, 0, S, 0, 0); pos.forEach(([x, y]) => ctx.drawImage(many[0], x, y, 16, 16)); },
    'glows 64px scaled, lighter (now)': () => { ctx.setTransform(S, 0, 0, S, 0, 0); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6; for (const [x, y] of pos) ctx.drawImage(g64, x - 18, y - 18, 36, 36); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; },
    'glows pre-sized, 1:1': () => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6; const h = gSized.width / 2; for (const [x, y] of pos) ctx.drawImage(gSized, (x * S - h), (y * S - h)); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; },
    'glows source-over scaled': () => { ctx.setTransform(S, 0, 0, S, 0, 0); ctx.globalAlpha = 0.6; for (const [x, y] of pos) ctx.drawImage(g64, x - 18, y - 18, 36, 36); ctx.globalAlpha = 1; },
    'save+translate+rotate+scale+restore': () => { ctx.setTransform(S, 0, 0, S, 0, 0); for (const [x, y, a] of pos) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(1.1, 1.1); ctx.drawImage(many[0], -8, -8, 16, 16); ctx.restore(); } },
  };
  const res = {};
  const raf = () => new Promise((r) => window.__raf(r));
  for (let round = 0; round < 5; round++) for (const [name, fn] of Object.entries(cases)) {
    let t = 0;
    for (let f = -3; f < frames; f++) { await raf(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#05030c'; ctx.fillRect(0, 0, 1772, 1252); const t0 = window.__now(); fn(); if (window.__raster) ctx.getImageData(0, 0, 1, 1); if (f >= 0) t += window.__now() - t0; }
    (res[name] ||= []).push(t / frames);
  }
  return Object.fromEntries(Object.entries(res).map(([k, v]) => [k, v.sort((a, b) => a - b)[2]]));
};

for (const raster of [false, true]) {
  const browser = await launch(raster);
  const page = await browser.newPage();
  await page.addInitScript((r) => { window.__raster = r; window.__raf = window.requestAnimationFrame.bind(window); window.__now = performance.now.bind(performance); }, raster);
  await page.goto('about:blank');
  await page.setContent('<body></body>');
  console.log(raster ? '\nraster (CPU canvas, filled)' : 'js (accelerated canvas, issue only)', 'ms per 120 draws, native CPU');
  for (const [k, v] of Object.entries(await page.evaluate(bench, { frames: 30 }))) console.log(`  ${v.toFixed(3).padStart(7)}  ${k}`);
  await browser.close();
}
