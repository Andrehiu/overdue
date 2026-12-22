// Build looks preview (dev only): the art of src/art/looks.js in a copy of the game's room, lighting and cast. Nothing here ships.
//   node scripts/art/looks-preview.mjs [outDir]   -> looks-preview.html (one self-contained page) + screenshots, normal and squinted. Default: art-shots/looks (gitignored).
// The same file is the page's script: esbuild bundles it, and `document` decides which half runs. The room picture is taken from the real game.
import * as looks from '../../src/art/looks.js';
import { makeCourier, stepCourier, courierEvent, poseOf } from '../../src/courier-motion.js';
import { drawCourier, drawCourierBelow, drawCourierAbove } from '../../src/courier-art.js';
import { drawEnemy, drawWorms, shadowK } from '../../src/enemy-art.js';

const TAU = Math.PI * 2;
export const ROOM = { W: 1320, H: 600, scale: 844 / 1320 };   // a story room; the game fits it to the screen width: 0.64 css px per world px at 844x390, 0.51 at 667x331
const LAMPS = [[26, 180], [1294, 180], [26, 396], [1294, 396], [660, 26], [660, 574]];

// ---------------------------------------------------------------- the room (browser)
const radial = (n, stops) => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); for (const [o, s] of stops) r.addColorStop(o, s); g.fillStyle = r; g.fillRect(0, 0, n, n); return c; };
let hole, glows = {};
const glow = (c) => glows[c] || (glows[c] = radial(64, [[0, c], [1, 'rgba(0,0,0,0)']]));

/**
 * A live scene on `cv`. o = { bg, view: [x, y] centre in the room, actors: [{ build, level, x, y, foes: [[type, x, y, elite]], roam }], motion, dsf, kit, scale }.
 * `kit` = the draw functions (default: src/art/looks.js). Returns { o, step(dt), draw(), unlock() }.
 */
export function makeScene(cv, o) {
  hole ||= radial(128, [[0, 'rgba(255,255,255,1)'], [0.5, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]);
  const ctx = cv.getContext('2d'), lc = document.createElement('canvas'), lx = lc.getContext('2d');
  let t = 0, acts = [], seed = 1; const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const K = () => o.kit || looks;
  function reset() {
    acts = o.actors.map((a) => ({ ...a, x0: a.x, y0: a.y, aim: 0, m: makeCourier(), fire: rand() * 0.2, n: 0, books: [], hits: [], marks: [], bolts: [], texts: [], unlock: 9,
      foes: a.foes.map(([type, x, y, elite], i) => ({ type, x, y, hx: x, hy: y, elite, i, vs: 1.2, t: i * 1.3, r: type === 'golem' ? 24 : 13, flash: 0, hp: 5, maxHp: 5, atkT: 1 + i % 3, shootT: elite ? 1.6 : undefined, stun: 0 })) }));
    for (const a of acts) { let prev = null; a.foes = a.foes.flatMap((e) => { if (e.type !== 'worm') return [e]; prev = e; const seg = [e]; for (let i = 1; i < 5; i++) { prev = { ...e, leader: prev, x: e.x + 15 * i, i: e.i + i }; seg.push(prev); } return seg; }); }
  }
  function hit(a, e, b) {
    e.flash = 0.06; a.n++;
    const crit = a.build === 'crit' && a.n % 2 === 0, zap = a.build === 'zap' && a.n % 2 === 0, big = a.build === 'ink' || crit || zap;
    e.x += Math.cos(b.a) * 4; e.y += Math.sin(b.a) * 4;
    if (big) { a.hits.push({ x: e.x, y: e.y, a: b.a, t: 0, r: e.r, look: true }); a.marks.push({ x: e.x + 5, y: e.y + 8, t: 0, s: a.n }); if (a.hits.length > looks.HIT_CAP) a.hits.shift(); if (a.marks.length > looks.MARK_CAP) a.marks.shift(); }
    if (!big || a.level < 2) a.hits.push({ x: e.x, y: e.y, a: b.a, t: 0, r: e.r });
    if (crit) a.texts.push({ x: e.x, y: e.y - e.r, t: 0 });
    if (zap) { let from = e; const seen = new Set([e]); for (let j = 0; j < (a.level === 3 ? 5 : a.level); j++) { const n = a.foes.filter((q) => !seen.has(q) && !q.leader && Math.hypot(q.x - from.x, q.y - from.y) < 150).sort((p, q) => Math.hypot(p.x - from.x, p.y - from.y) - Math.hypot(q.x - from.x, q.y - from.y))[0]; if (!n) break; a.bolts.push({ p: from, q: n, t: 0, s: a.n + j }); n.flash = 0.05; seen.add(n); from = n; } }
  }
  function step(dt) {
    t += dt;
    for (const a of acts) {
      const px = a.x, py = a.y, roam = a.roam ?? 60;
      a.x = a.x0 + Math.sin(t * 0.9 + a.y0) * roam; a.y = a.y0 + Math.sin(t * 1.5 + a.x0) * roam * 0.45; a.unlock += dt;
      const near = a.foes.filter((e) => !e.leader)[Math.floor(t / 0.9) % a.foes.filter((e) => !e.leader).length];
      const want = Math.atan2(near.y - a.y, near.x - a.x); a.aim += Math.atan2(Math.sin(want - a.aim), Math.cos(want - a.aim)) * Math.min(1, dt * 12);
      stepCourier(a.m, dt, { x: a.x, y: a.y, vx: (a.x - px) / dt, vy: (a.y - py) / dt, aim: a.aim, moving: roam > 0 }, o.motion);
      if ((a.fire -= dt) <= 0) { a.fire = a.rate || 0.24; courierEvent(a.m, 'throw', {}, o.motion); a.books.push({ x: a.x + Math.cos(a.aim) * 16, y: a.y + Math.sin(a.aim) * 16, a: a.aim, life: 1.1 }); }
      for (const e of a.foes) {
        e.t += dt; e.flash -= dt; if ((e.atkT -= dt) < 0) e.atkT = 2.2; if (e.elite && (e.shootT -= dt) < 0) e.shootT = 1.8;
        if (e.leader) { const d = Math.hypot(e.leader.x - e.x, e.leader.y - e.y) || 1; if (d > 15) { e.x += (e.leader.x - e.x) / d * (d - 15); e.y += (e.leader.y - e.y) / d * (d - 15); } continue; }
        const tx = e.hx + Math.sin(e.t * 0.8 + e.i) * 16, ty = e.hy + Math.cos(e.t * 0.7 + e.i * 2) * 12; e.x += (tx - e.x) * dt * 2.5; e.y += (ty - e.y) * dt * 2.5;
      }
      for (const b of a.books) { b.x += Math.cos(b.a) * 520 * dt; b.y += Math.sin(b.a) * 520 * dt; b.life -= dt; for (const e of a.foes) if (b.life > 0 && Math.hypot(e.x - b.x, e.y - b.y) < e.r + 6) { hit(a, e, b); b.life = 0; } }
      a.books = a.books.filter((b) => b.life > 0);
      const age = (l, max) => { for (const q of l) q.t += dt; return l.filter((q) => q.t < max); };
      a.hits = age(a.hits, looks.HIT_LIFE); a.marks = age(a.marks, looks.MARK_LIFE); a.bolts = age(a.bolts, 0.2); a.texts = age(a.texts, 0.5);
    }
  }
  function draw() {
    const dsf = o.dsf || Math.min(3, devicePixelRatio || 1), sc = o.scale || ROOM.scale, w = cv.clientWidth, h = cv.clientHeight, W = w / sc, H = h / sc, k = K();
    if (cv.width !== Math.round(w * dsf) || cv.height !== Math.round(h * dsf)) { cv.width = Math.round(w * dsf); cv.height = Math.round(h * dsf); }
    const fit = (v, n, max) => (n >= max ? (max - n) / 2 : Math.max(0, Math.min(max - n, v - n / 2))), X = fit(o.view[0], W, ROOM.W), Y = fit(o.view[1], H, ROOM.H), z = sc * dsf;
    ctx.setTransform(z, 0, 0, z, -X * z, -Y * z); ctx.fillStyle = '#05030c'; ctx.fillRect(X, Y, W, H);
    ctx.drawImage(o.bg, 0, 0, ROOM.W, ROOM.H);
    for (const a of acts) {   // layer 1: floor
      for (const q of a.marks) k.drawLookMark(ctx, a.build, a.level, q.x, q.y, q.t / looks.MARK_LIFE, q.s);
      if (a.unlock < looks.UNLOCK_LIFE) k.drawLookUnlock(ctx, a.build, a.x, a.y, a.unlock / looks.UNLOCK_LIFE, o.motion);
      for (const q of a.hits) if (q.look) k.drawLookHit(ctx, a.build, a.level, q.x, q.y, q.a, q.t / looks.HIT_LIFE, q.r, o.motion);
      for (const q of a.bolts) if (a.level > 1) k.drawLookBolt(ctx, a.build, a.level, q.p.x, q.p.y, q.q.x, q.q.y, q.t / 0.2, q.s);
    }
    for (const g of o.warn || []) { const p = (t * 0.8 + g[2]) % 1; ctx.strokeStyle = `rgba(180,140,255,${0.3 + p * 0.6})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(g[0], g[1], 16 * (1.6 - p * 0.6), 0, TAU); ctx.stroke(); }
    for (const a of acts) {
      for (const e of a.foes) { const s = shadowK(e, o.motion); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(e.x + 2, e.y + e.r * 0.8, e.r * 0.75 * s, e.r * 0.32 * s, 0, 0, TAU); ctx.fill(); }
      drawWorms(ctx, a.foes, o.motion);
      for (const e of a.foes) drawEnemy(ctx, e, { player: a, playing: true, motion: o.motion });
      for (const b of a.books) k.drawLookBook(ctx, a.build, a.level, b.x, b.y, b.a, t, o.motion, 1);
      const pose = poseOf(a.m, a.aim, o.motion), gs = 1.3;
      drawCourierBelow(ctx, a.m);
      ctx.beginPath(); ctx.ellipse(a.x, a.y + 9 * gs, 18 * gs, 8 * gs, 0, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill(); ctx.strokeStyle = 'rgba(243,230,200,0.65)'; ctx.lineWidth = 2.5; ctx.stroke();
      k.drawLookCourierUnder(ctx, a.build, a.level, a, pose, gs, t, o.motion);
      drawCourier(ctx, a, pose, 0, false, gs);
      k.drawLookCourierOver(ctx, a.build, a.level, a, pose, gs, t, o.motion);
      drawCourierAbove(ctx, a.m, a, pose);
      for (const q of a.hits) if (!q.look) { const f = 1 - q.t / looks.HIT_LIFE; ctx.globalAlpha = 0.85 * f; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q.x, q.y, 6 + 16 * (1 - f), 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
      if (a.level < 2) for (const q of a.bolts) { ctx.strokeStyle = '#c8ff4d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(q.p.x, q.p.y); ctx.lineTo((q.p.x + q.q.x) / 2, (q.p.y + q.q.y) / 2 - 8); ctx.lineTo(q.q.x, q.q.y); ctx.stroke(); }
    }
    // the game's light layer (renderLights in src/render.js), same numbers
    const L = 0.5, lw = Math.ceil(W * L), lh = Math.ceil(H * L); if (lc.width !== lw || lc.height !== lh) { lc.width = lw; lc.height = lh; }
    lx.globalCompositeOperation = 'copy'; lx.globalAlpha = 1; lx.fillStyle = 'rgba(6,4,18,0.8)'; lx.fillRect(0, 0, lw, lh); lx.globalCompositeOperation = 'destination-out';
    const punch = (x, y, r, al) => { lx.globalAlpha = al; lx.drawImage(hole, (x - X - r) * L, (y - Y - r) * L, r * 2 * L, r * 2 * L); };
    for (const [x, y] of LAMPS) punch(x, y, 170, 0.8);
    punch(660, 300, 200, 0.35);
    for (const a of acts) { punch(a.x, a.y, o.lantern || 230, 1); a.books.slice(0, 24).forEach((b) => punch(b.x, b.y, 55, 0.7)); for (const e of a.foes) if (e.elite) punch(e.x, e.y, 70, 0.5); else if (e.type === 'golem') punch(e.x, e.y, 60, 0.4); }
    ctx.drawImage(lc, X, Y, W, H);
    ctx.globalCompositeOperation = 'lighter';
    const add = (x, y, r, c, al) => { ctx.globalAlpha = al; ctx.drawImage(glow(c), x - r, y - r, r * 2, r * 2); };
    for (const [x, y] of LAMPS) { add(x, y, 90, 'rgba(255,170,70,0.5)', 0.5); add(x, y, 42, 'rgba(255,170,70,0.5)', 0.22); }
    for (const a of acts) a.books.slice(0, 24).forEach((b) => add(b.x, b.y, 22, '#3f7fd6', a.books.length > 24 ? 0.25 : 0.45));   // unchanged: the game's blue book glow
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    for (const a of acts) if (k.drawLookHitTop) {   // layer 4: glints above the dark
      for (const q of a.hits) if (q.look) k.drawLookHitTop(ctx, a.build, a.level, q.x, q.y, q.a, q.t / looks.HIT_LIFE, q.r, o.motion);
      for (const q of a.bolts) k.drawLookBoltTop(ctx, a.build, a.level, q.p.x, q.p.y, q.q.x, q.q.y, q.t / 0.2, q.s);
    }
    for (const a of acts) for (const q of a.texts) { ctx.globalAlpha = Math.min(1, 2 - q.t * 4); ctx.font = 'bold 30px ui-monospace, Menlo, monospace'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(26,13,16,0.92)'; ctx.strokeText('2.5', q.x, q.y - q.t * 40); ctx.fillStyle = '#ffd54a'; ctx.fillText('2.5', q.x, q.y - q.t * 40); ctx.globalAlpha = 1; }
  }
  reset();
  return { o, step, draw, reset, get acts() { return acts; }, unlock() { for (const a of acts) a.unlock = 0; }, hurt() { for (const a of acts) courierEvent(a.m, 'hurt', { aim: a.aim }, o.motion); } };
}
/** Run scenes at a fixed sim step, only while they are on screen. */
export function runScenes(scenes) {
  const seen = new Set(), io = new IntersectionObserver((l) => { for (const e of l) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target); });
  for (const s of scenes) io.observe(s.cv);
  let last = 0, acc = 0;
  const tick = (now) => { acc = Math.min(0.05, acc + (now - last) / 1000); last = now; let n = 0; while (acc >= 1 / 60) { acc -= 1 / 60; n++; } if (n) for (const s of scenes) if (seen.has(s.cv)) { for (let i = 0; i < n; i++) s.step(1 / 60); s.draw(); } requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}

// ---------------------------------------------------------------- the preview page (browser half)
const LEVEL = ['', 'the thrown book changes', 'the hit changes too', 'the librarian changes too'];
const NAME = { ink: 'Ink', zap: 'Zap', crit: 'Crit' };
const CROWD = [['bunny', 420, 210], ['notice', 470, 300], ['patron', 400, 380], ['bunny', 520, 400], ['golem', 860, 270], ['notice', 800, 180], ['bunny', 890, 380], ['patron', 820, 420, true], ['worm', 560, 150], ['bunny', 720, 140], ['notice', 610, 470], ['bunny', 740, 480, true], ['notice', 360, 270], ['bunny', 940, 200]];
/** Run on to just after a hit, so a still shows it. */
function toHit(s) { for (let i = 0; i < 40; i++) s.step(1 / 60); for (let i = 0; i < 240 && !s.acts[0].hits.some((h) => h.look && h.t > 0.06 && h.t < 0.1); i++) s.step(1 / 60); }
function page(bg) {
  const $ = (id) => document.getElementById(id), opt = { motion: !matchMedia('(prefers-reduced-motion: reduce)').matches };
  const big = makeScene($('big'), { bg, view: [660, 300], motion: opt.motion, warn: [[500, 340, 0], [770, 300, 0.5]], actors: [{ build: 'ink', level: 3, x: 640, y: 300, roam: 70, foes: CROWD }] });
  big.cv = $('big'); const scenes = [big];
  for (const cv of document.querySelectorAll('canvas[data-b]')) {
    const s = makeScene(cv, { bg, view: [470, 300], motion: opt.motion, actors: [{ build: cv.dataset.b, level: +cv.dataset.l, x: 370, y: 300, roam: 14, foes: [['bunny', 520, 255], ['notice', 580, 310], ['patron', 535, 365], ['bunny', 620, 250]] }] });
    s.cv = cv; scenes.push(s);
  }
  const cur = big.o.actors[0];
  const set = () => {
    big.reset(); for (let i = 0; i < 45; i++) big.step(1 / 60);
    $('say').textContent = `${NAME[cur.build]}, level ${cur.level}: ${LEVEL[cur.level]}`;
    for (const b of document.querySelectorAll('button[data-set]')) b.setAttribute('aria-pressed', String(cur[b.dataset.set] === (b.dataset.set === 'level' ? +b.value : b.value)));
  };
  for (const b of document.querySelectorAll('button[data-set]')) b.onclick = () => { cur[b.dataset.set] = b.dataset.set === 'level' ? +b.value : b.value; set(); };
  $('unlock').onclick = () => { cur.level = 3; set(); big.unlock(); };
  $('hurt').onclick = () => big.hurt();
  $('calm').checked = !opt.motion; $('calm').onchange = (e) => { for (const s of scenes) s.o.motion = !e.target.checked; };
  $('dim').onchange = (e) => { big.o.lantern = e.target.checked ? 115 : 230; };
  $('squint').onchange = (e) => document.body.classList.toggle('sq', e.target.checked);
  $('small').onchange = (e) => { const s = e.target.checked; $('big').style.width = s ? '667px' : '844px'; $('big').style.height = s ? '331px' : '390px'; big.o.scale = ROOM.scale * (s ? 667 / 844 : 1); };
  set(); for (const s of scenes.slice(1)) toHit(s);
  for (const s of scenes) s.draw();
  const ph = $('big').parentElement; ph.scrollLeft = (ph.scrollWidth - ph.clientWidth) / 2;   // on a phone held upright, start on the librarian
  runScenes(scenes);
  globalThis.__looks = { big, scenes, set, cur, looks, toHit };
}
if (globalThis.document && typeof ROOM_BG !== 'undefined') { const bg = new Image(); bg.onload = () => page(bg); bg.src = ROOM_BG; }

// ---------------------------------------------------------------- build it (node half)
const HTML = (js) => `<title>Build looks preview</title>
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="claude:search" content="Moving preview of the Ink, Zap and Crit build art for a night library arcade game, at levels 1 to 3 and real phone size. Pick a build and level, play the unlock moment, and switch to reduced motion, dim light or a blurred squint view. Dark illustrated page.">
<link href="https://fonts.googleapis.com/css2?family=Grandstander:wght@700&family=Atkinson+Hyperlegible:wght@400;700&display=swap" rel="stylesheet">
<style>
:root{color-scheme:dark}*{box-sizing:border-box;min-width:0}
body{background:#171029;color:#f3ead2;font:16px/1.5 'Atkinson Hyperlegible',system-ui,sans-serif;overflow-x:clip;padding-block:24px 44px;padding-left:max(3vw,16px,env(safe-area-inset-left,0px));padding-right:max(3vw,16px,env(safe-area-inset-right,0px))}
main{max-width:1240px;margin:auto}h1,h2,h3{font-family:Grandstander,system-ui,sans-serif;line-height:1.1;margin:0}h1{font-size:34px}h2{font-size:25px;margin-top:38px}h3{font-size:20px;margin-top:22px}
p{margin:6px 0 12px;max-width:68ch}canvas{display:block;background:#05030c}
.phone{overflow-x:auto}#big{width:844px;height:390px;border-radius:10px;margin-inline:auto}
.row{display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;margin-top:12px}
button{min-height:44px;padding:0 16px;border:2px solid #6d5fa0;border-radius:8px;background:#251a42;color:inherit;font:700 16px 'Atkinson Hyperlegible',sans-serif;cursor:pointer}
button[aria-pressed=true]{background:#f3ead2;border-color:#f3ead2;color:#171029}button:focus-visible,input:focus-visible{outline:3px solid #7bd88f;outline-offset:2px}
label{display:inline-flex;align-items:center;gap:8px;min-height:44px;margin-right:12px}input{width:20px;height:20px;accent-color:#f3ead2}
.g{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(290px,100%),1fr));gap:12px}figure{margin:8px 0 0}figcaption{font-size:14px;color:#cbbfe6;margin-top:4px}.g canvas{width:100%;height:150px;border-radius:6px}
.sq canvas{filter:blur(4px)}
</style>
<main>
<h1>Ink, Zap and Crit in play</h1>
<p id="say"></p>
<div class="phone"><canvas id="big"></canvas></div>
<div class="row"><button data-set="build" value="ink">Ink</button><button data-set="build" value="zap">Zap</button><button data-set="build" value="crit">Crit</button><button data-set="level" value="1">Level 1</button><button data-set="level" value="2">Level 2</button><button data-set="level" value="3">Level 3</button><button id="unlock">Play unlock moment</button><button id="hurt">Take a hit</button></div>
<div class="row"><label><input type="checkbox" id="calm">Reduced motion</label><label><input type="checkbox" id="dim">Dim (half lantern)</label><label><input type="checkbox" id="squint">Squint (blur)</label><label><input type="checkbox" id="small">Small phone (667 × 331)</label></div>
<h2>All nine at once</h2>
<p>Level 1 changes the thrown book, level 2 the hit, level 3 the librarian. Hits are drawn on the floor, under enemies and warnings. Only a thin, hollow glint shows above the dark, and it adds light without covering anything.</p>
${looks.BUILDS.map((b) => `<h3>${NAME[b]}</h3><div class="g">${[1, 2, 3].map((l) => `<figure><canvas data-b="${b}" data-l="${l}"></canvas><figcaption>Level ${l}: ${LEVEL[l]}</figcaption></figure>`).join('')}</div>`).join('\n')}
</main>
<script type="module">${js}</script>
`;
async function main() {
  const { writeFileSync, mkdirSync } = await import('node:fs'), { resolve, join } = await import('node:path'), { spawn } = await import('node:child_process');
  const { build } = await import('esbuild'), { chromium, devices } = await import('playwright');
  const root = resolve(new URL('../..', import.meta.url).pathname), out = resolve(process.argv[2] || join(root, 'art-shots/looks'));
  mkdirSync(out, { recursive: true });
  const port = 5190, srv = spawn('node', [join(root, 'scripts/serve.mjs')], { env: { ...process.env, PORT: String(port) } }), browser = await chromium.launch();
  try {
    const url = await new Promise((ok, no) => { srv.stdout.on('data', (d) => { const m = /http:\/\/\S+/.exec(String(d)); if (m) ok(m[0]); }); srv.on('exit', () => no(new Error('scripts/serve.mjs did not start'))); });
    const game = await (await browser.newContext(devices['iPhone 13 landscape'])).newPage();
    await game.goto(`${url}/?debug=1`); await game.waitForFunction(() => globalThis.__overdue);
    await game.evaluate(() => __overdue.startRun('story', 1)); await game.waitForFunction(() => __overdue.bg && __overdue.W === 1320);
    const bg = await game.evaluate(() => { const c = document.createElement('canvas'); c.width = 1980; c.height = 900; c.getContext('2d').drawImage(__overdue.bg, 0, 0, 1980, 900); return c.toDataURL('image/jpeg', 0.8); });
    const js = (await build({ entryPoints: [new URL(import.meta.url).pathname], bundle: true, format: 'esm', minify: true, write: false, external: ['node:*', 'esbuild', 'playwright'], define: { ROOM_BG: JSON.stringify(bg) } })).outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
    const file = join(out, 'looks-preview.html'); writeFileSync(file, HTML(js));
    const p = await browser.newPage({ viewport: { width: 1000, height: 900 }, deviceScaleFactor: 2 }), errors = []; p.on('pageerror', (e) => errors.push(String(e)));
    await p.goto(`file://${file}`, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => globalThis.__looks);
    const shot = async (name, o) => {   // a still frame at a chosen moment
      await p.evaluate((o) => { const L = __looks; Object.assign(L.cur, { build: o.b, level: o.l }); L.big.o.motion = !o.calm; L.big.o.lantern = o.dim ? 115 : 230; L.set(); if (o.unlock) { L.big.unlock(); for (let i = 0; i < 18; i++) L.big.step(1 / 60); } else L.toHit(L.big); L.big.draw(); }, o);
      const png = await p.evaluate((blur) => { const s = document.getElementById('big'), c = document.createElement('canvas'); c.width = s.width; c.height = s.height; const g = c.getContext('2d'); if (blur) g.filter = 'blur(8px)'; __looks.big.draw(); g.drawImage(s, 0, 0); return c.toDataURL('image/png').split(',')[1]; }, !!o.blur);
      writeFileSync(join(out, `${name}.png`), Buffer.from(png, 'base64'));
    };
    for (const b of looks.BUILDS) {
      for (const l of [1, 2, 3]) { await shot(`${b}-${l}`, { b, l }); await shot(`${b}-${l}-squint`, { b, l, blur: true }); }
      await shot(`${b}-3-dim`, { b, l: 3, dim: true }); await shot(`${b}-3-still`, { b, l: 3, calm: true }); await shot(`${b}-unlock`, { b, l: 3, unlock: true });
    }
    await p.reload(); await p.waitForFunction(() => globalThis.__looks); await p.screenshot({ path: join(out, 'page.png'), fullPage: true });
    // draw cost: 100 books, a full pool of hits and marks, 12 bolts and the courier, on a 2x phone canvas
    const cost = await p.evaluate(() => {
      const K = __looks.looks, c = document.createElement('canvas'); c.width = 1688; c.height = 780; const g = c.getContext('2d'); g.scale(1.136, 1.136);
      K.setLookScale(1.136);
      let n = 0; const d = g.drawImage.bind(g); g.drawImage = (...a) => { n++; d(...a); };
      const ms = (f) => { f(); g.getImageData(0, 0, 1, 1); const t = performance.now(); for (let i = 0; i < 60; i++) f(); g.getImageData(0, 0, 1, 1); return +((performance.now() - t) / 60).toFixed(2); };   // getImageData waits for the painting, so this is script + raster
      const each = (k, f) => () => { for (let i = 0; i < k; i++) f(i); };
      const out = { today: { books100: ms(each(100, (i) => { g.save(); g.translate((i * 137) % 1300, (i * 71) % 600); g.rotate(i); for (const [f, x, y, w, h] of [['#3f7fd6', -7, -5, 14, 10], ['#f3ead2', -5, -4, 11, 8], ['#3f7fd6', -7, -5, 3, 10]]) { g.fillStyle = f; g.fillRect(x, y, w, h); } g.restore(); })) } };
      for (const b of K.BUILDS) {
        K.warmLooks(b, 3);
        const books = each(100, (i) => K.drawLookBook(g, b, 3, (i * 137) % 1300, (i * 71) % 600, i, i * 0.1)), hits = each(K.HIT_CAP, (i) => { K.drawLookHit(g, b, 3, i * 80, 200, i, 0.4); K.drawLookHitTop(g, b, 3, i * 80, 200, i, 0.4); }), marks = each(K.MARK_CAP, (i) => K.drawLookMark(g, b, 3, i * 50, 400, 0.2, i)), bolts = each(12, (i) => { K.drawLookBolt(g, b, 3, i * 90, 100, i * 90 + 90, 180, 0.2, i); K.drawLookBoltTop(g, b, 3, i * 90, 100, i * 90 + 90, 180, 0.2, i); });
        n = 0; books(); hits(); marks(); bolts(); out[b] = { drawImages: n, books100: ms(books), hits16: ms(hits), marks24: ms(marks), bolts12: ms(bolts) };
      }
      return out;
    });
    console.log(`Wrote ${file} and screenshots`, cost, errors.length ? errors : 'no page errors');
    if (errors.length) process.exitCode = 1;
  } finally { await browser.close(); srv.kill(); }
}
if (!globalThis.document && process.argv[1] && import.meta.url.endsWith('scripts/art/looks-preview.mjs') && process.argv[1].endsWith('looks-preview.mjs')) await main();
