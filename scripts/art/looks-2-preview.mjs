// Preview of all twelve build looks (dev only): src/art/looks.js + looks-2.js in a copy of the game's room, lighting and cast. Nothing here ships.
//   node scripts/art/looks-2-preview.mjs [outDir]            -> looks-2-preview.html (one self-contained page). Default: art-shots/looks-2 (gitignored).
//   node scripts/art/looks-2-preview.mjs [outDir] --shots    -> also screenshots (sheets of all twelve, single looks, 844x390 and 667x331).   --only=popup,dewey limits the single shots.
//   node scripts/art/looks-2-preview.mjs [outDir] --sheets   -> only the sheets of all twelve (a few seconds), for quick looks while drawing.   --cost   -> the draw cost of every look (run it alone, or other work skews it).
// The same file is the page's script: esbuild bundles it, and `document` decides which half runs. The room picture is taken from the real game.
import * as looks from '../../src/art/looks.js';
import { costumeFit, drawLibrarian, drawLibrarianOver, drawLibrarianAbove } from '../../src/art/librarians.js';
import { makeCourier, stepCourier, courierEvent, poseOf } from '../../src/courier-motion.js';
import { drawCourier, drawCourierBelow, drawCourierAbove } from '../../src/courier-art.js';
import { drawEnemy, drawWorms, shadowK } from '../../src/enemy-art.js';

const TAU = Math.PI * 2, ROOM = { W: 1320, H: 600, scale: 844 / 1320 }, GS = 1.3;
const LAMPS = [[26, 180], [1294, 180], [26, 396], [1294, 396], [660, 26], [660, 574]];
export const NAME = { ink: 'Leaky Pen', zap: 'Static Cling', crit: 'Footnotes', bookmark: 'Bouncy Bookmark', spinebreaker: 'Spine Breaker', plottwist: 'Plot Twist', dewey: 'Dewey', trilogy: 'Trilogy', audiobook: 'Audiobook Orbit', popup: 'Pop-up Book', librarycat: 'Library Cat', lastchapter: 'Last Chapter' };
const WHO = { courier: 'Courier', cat: 'The Cat', janitor: 'The Janitor' };

// ---------------------------------------------------------------- the room (browser)
const radial = (n, stops) => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); for (const [o, s] of stops) r.addColorStop(o, s); g.fillStyle = r; g.fillRect(0, 0, n, n); return c; };
let hole; const glows = {}, glow = (c) => glows[c] || (glows[c] = radial(64, [[0, c], [1, 'rgba(0,0,0,0)']]));
const life = (b) => looks.lookLife(b);

/** One live scene. o = { bg, view, scale, dsf, motion, lantern, crowd, warn, build, level, who, lost, x, y, roam, foes }. Change any of them, then reset() if the build changed. */
export function makeScene(cv, o) {
  hole ||= radial(128, [[0, 'rgba(255,255,255,1)'], [0.5, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]);
  const ctx = cv.getContext('2d'), lc = document.createElement('canvas'), lx = lc.getContext('2d');
  let t, a, seed, st; const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  function reset() {
    t = 0; seed = 1; st = { crowd: 0, seed: 0, age: 0, all: true, side: 0, who: 'courier', streak: 0, lost: 0, heartsK: 0 };
    a = { x: o.x, y: o.y, aim: 0, m: makeCourier(), fire: 0.1, throws: 0, n: 0, books: [], hits: [], marks: [], bolts: [], paths: [], texts: [], unlock: 9, pounce: 0.4, cat: { x: o.x - 40, y: o.y + 34 },
      foes: o.foes.map(([type, x, y, elite], i) => ({ type, x, y, hx: x, hy: y, elite, i, vs: 1.2, t: i * 1.3, r: type === 'golem' ? 24 : 13, flash: 0, hp: 5, maxHp: 5, atkT: 1 + i % 3, shootT: elite ? 1.6 : undefined, stun: 0, gone: 0, split: 9, splitA: 0 })) };
    let prev = null; a.foes = a.foes.flatMap((e) => { if (e.type !== 'worm') return [e]; prev = e; const seg = [e]; for (let i = 1; i < 5; i++) { prev = { ...e, leader: prev, x: e.x + 15 * i, i: e.i + i }; seg.push(prev); } return seg; });
  }
  const pool = (l, v, cap) => { l.push(v); if (l.length > cap) l.shift(); };
  const look = (x, y, ang, r, extra) => { pool(a.hits, { x, y, a: ang, t: 0, r, look: true, s: a.n, all: true, ...extra }, looks.HIT_CAP); if (!extra || extra.all !== false) pool(a.marks, { x: x + 5, y: y + 8, t: 0, s: a.n }, looks.MARK_CAP); };
  const plain = (e, ang) => pool(a.hits, { x: e.x, y: e.y, a: ang, t: 0, r: e.r }, 16);
  const live = () => a.foes.filter((e) => !e.leader && !e.gone);
  const nearest = (p, not) => live().filter((e) => !not.has(e)).sort((u, v) => Math.hypot(u.x - p.x, u.y - p.y) - Math.hypot(v.x - p.x, v.y - p.y));
  function hit(e, b) {
    const B = o.build; e.flash = 0.06; a.n++; e.x += Math.cos(b.a) * 4; e.y += Math.sin(b.a) * 4;
    if (o.level < 2) plain(e, b.a);
    if (B === 'crit' ? a.n % 2 : B === 'zap' ? a.n % 2 : B === 'librarycat' || B === 'spinebreaker') { if (o.level > 1) plain(e, b.a); }
    else if (B === 'popup') { if (a.n % 3 === 0) { look(e.x, e.y, b.a, e.r); e.gone = 1.1; } else if (o.level > 1) plain(e, b.a); }
    else if (B === 'trilogy') { b.set.n++; if (b.set.n >= 3) look(e.x, e.y, b.a, e.r); else look(e.x, e.y, b.a, e.r, { all: false }); }
    else look(e.x, e.y, b.a, e.r);
    if (B === 'plottwist') { e.split = 0; e.splitA = b.a; }
    if (B === 'crit' && a.n % 2 === 0) a.texts.push({ x: e.x, y: e.y - e.r, t: 0 });
    if (B === 'zap' && a.n % 2 === 0) { let from = e; const seen = new Set([e]); for (let j = 0; j < (o.level === 3 ? 5 : o.level); j++) { const n = nearest(from, seen)[0]; if (!n || Math.hypot(n.x - from.x, n.y - from.y) > 150) break; a.bolts.push({ p: from, q: n, t: 0, s: a.n + j }); n.flash = 0.05; seen.add(n); from = n; } }
    b.hit.add(e);
    if (B === 'plottwist') return;
    if (B === 'bookmark') { b.pts.push(b.x, b.y); const n = nearest(b, b.hit)[0]; if (n && b.hit.size <= 1 + o.level) { b.a = Math.atan2(n.y - b.y, n.x - b.x); b.life = 1; return; } }
    b.life = 0;
  }
  function step(dt) {
    t += dt; a.unlock += dt; const px = a.x, py = a.y, B = o.build;
    a.x = o.x + Math.sin(t * 0.9 + o.y) * o.roam; a.y = o.y + Math.sin(t * 1.5 + o.x) * o.roam * 0.45;
    const all = live(), near = all[Math.floor(t / 0.9) % all.length] || { x: a.x + 100, y: a.y }, want = Math.atan2(near.y - a.y, near.x - a.x);
    a.aim += Math.atan2(Math.sin(want - a.aim), Math.cos(want - a.aim)) * Math.min(1, dt * 12);
    stepCourier(a.m, dt, { x: a.x, y: a.y, vx: (a.x - px) / dt, vy: (a.y - py) / dt, aim: a.aim, moving: o.roam > 0 }, o.motion);
    if ((a.fire -= dt) <= 0) {
      a.fire = B === 'trilogy' ? 0.5 : B === 'spinebreaker' ? 0.42 : 0.3; a.throws++; courierEvent(a.m, 'throw', {}, o.motion); const set = { n: 0 };
      for (const off of B === 'trilogy' ? [-1, 0, 1] : [0]) { const an = a.aim + off * (a.throws % 3 ? 0 : 0.14), lane = off * (a.throws % 3 ? 9 : 0), b = { x: a.x + Math.cos(an) * 16 - Math.sin(an) * lane, y: a.y + Math.sin(an) * 16 + Math.cos(an) * lane, a: an, life: B === 'spinebreaker' ? 0.42 : 1, t: 0, hit: new Set(), set }; b.pts = [b.x, b.y]; a.books.push(b); }
    }
    for (const e of a.foes) {
      e.t += dt; e.flash -= dt; e.split += dt; if (e.gone > 0 && (e.gone -= dt) <= 0) e.gone = 0; if ((e.atkT -= dt) < 0) e.atkT = 2.2; if (e.elite && (e.shootT -= dt) < 0) e.shootT = 1.8;
      if (e.leader) { const d = Math.hypot(e.leader.x - e.x, e.leader.y - e.y) || 1; if (d > 15) { e.x += (e.leader.x - e.x) / d * (d - 15); e.y += (e.leader.y - e.y) / d * (d - 15); } continue; }
      e.x += (e.hx + Math.sin(e.t * 0.8 + e.i) * 16 - e.x) * dt * 2.5; e.y += (e.hy + Math.cos(e.t * 0.7 + e.i * 2) * 12 - e.y) * dt * 2.5;
    }
    for (const b of a.books) {
      b.x += Math.cos(b.a) * 520 * dt; b.y += Math.sin(b.a) * 520 * dt; b.life -= dt; b.t += dt;
      for (const e of a.foes) if (b.life > 0 && !e.gone && !b.hit.has(e) && Math.hypot(e.x - b.x, e.y - b.y) < e.r + 6) hit(e, b);
      if (b.life <= 0 && b.pts) { if (B === 'spinebreaker' && b.hit.size === 0) { a.n++; look(b.x, b.y, b.a, 14); } if (B === 'bookmark' && b.pts.length > 2) pool(a.paths, { pts: b.pts, t: 0 }, looks.PATH_CAP); b.pts = null; }
    }
    a.books = a.books.filter((b) => b.life > 0);
    if (B === 'librarycat') { const c = a.cat; if ((a.pounce -= dt) <= 0) { a.pounce = 0.9; const e = nearest(c, new Set())[a.n % 3] || near; c.to = e; a.n++; } if (c.to) { c.x += (c.to.x - 14 - c.x) * dt * 12; c.y += (c.to.y - c.y) * dt * 12; if (Math.hypot(c.to.x - 14 - c.x, c.to.y - c.y) < 8) { if (o.level > 1) look(c.to.x, c.to.y, 0, c.to.r); c.to.flash = 0.06; c.to = null; } } else { c.x += (a.x - 44 - c.x) * dt * 3; c.y += (a.y + 34 - c.y) * dt * 3; } }
    const age = (l, max) => { for (const v of l) v.t += dt; return l.filter((v) => v.t < (typeof max === 'function' ? max(v) : max)); };
    a.hits = age(a.hits, (v) => (v.look ? life(B) : 0.28)); a.marks = age(a.marks, looks.MARK_LIFE); a.bolts = age(a.bolts, 0.2); a.texts = age(a.texts, 0.5); a.paths = age(a.paths, looks.PATH_LIFE);
  }
  function draw() {
    const dsf = o.dsf || Math.min(3, devicePixelRatio || 1), sc = o.scale || ROOM.scale, w = cv.clientWidth || o.w, h = cv.clientHeight || o.h, W = w / sc, H = h / sc, k = looks, B = o.build, L3 = o.level;
    if (cv.width !== Math.round(w * dsf) || cv.height !== Math.round(h * dsf)) { cv.width = Math.round(w * dsf); cv.height = Math.round(h * dsf); }
    const fit = (v, n, max) => (n >= max ? (max - n) / 2 : Math.max(0, Math.min(max - n, v - n / 2))), z = sc * dsf, pose = poseOf(a.m, a.aim, o.motion), X = fit(o.view[0], W, ROOM.W), Y = fit(o.view[1], H, ROOM.H) - k.lookShake(B, L3, pose, o.motion);
    st.crowd = o.crowd || 0; st.side = a.throws; st.who = o.who; st.streak = o.streak ?? Math.min(1, Math.max(0, Math.sin(t * 1.1) * 1.6)); st.lost = o.lost ?? 2; st.heartsK = st.lost / 3;
    const S = (v) => { st.seed = v.s || 0; st.all = v.all !== false; return st; };
    ctx.setTransform(z, 0, 0, z, -X * z, -Y * z); ctx.fillStyle = '#05030c'; ctx.fillRect(X, Y - 2, W, H + 4); ctx.drawImage(o.bg, 0, 0, ROOM.W, ROOM.H);
    const old = ['ink', 'zap', 'crit'].includes(B) ? k.lookFade(st) : 1; ctx.globalAlpha = old;   // layer 1: floor
    for (const v of a.marks) k.drawLookMark(ctx, B, L3, v.x, v.y, v.t / k.MARK_LIFE, v.s, st);
    ctx.globalAlpha = 1; if (a.unlock < k.UNLOCK_LIFE) k.drawLookUnlock(ctx, B, a.x, a.y, a.unlock / k.UNLOCK_LIFE, o.motion);
    k.drawLookFloor(ctx, B, L3, a, pose, GS, t, o.motion, st);
    for (const v of a.paths) k.drawLookPath(ctx, B, L3, v.pts, v.t / k.PATH_LIFE, o.motion, st);
    ctx.globalAlpha = old; for (const v of a.hits) if (v.look) k.drawLookHit(ctx, B, L3, v.x, v.y, v.a, v.t / life(B), v.r, o.motion, S(v));
    if (L3 > 1) for (const v of a.bolts) k.drawLookBolt(ctx, B, L3, v.p.x, v.p.y, v.q.x, v.q.y, v.t / 0.2, v.s);
    ctx.globalAlpha = 1;
    for (const g of o.warn || []) { const p = (t * 0.8 + g[2]) % 1; ctx.strokeStyle = `rgba(180,140,255,${0.3 + p * 0.6})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(g[0], g[1], 16 * (1.6 - p * 0.6), 0, TAU); ctx.stroke(); }
    const foes = a.foes.filter((e) => !e.gone);
    for (const e of foes) { const s = shadowK(e, o.motion); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(e.x + 2, e.y + e.r * 0.8, e.r * 0.75 * s, e.r * 0.32 * s, 0, 0, TAU); ctx.fill(); }
    drawWorms(ctx, foes, o.motion);
    for (const e of foes) k.drawLookSplit(ctx, B, L3, e.x, e.y, e.r, e.splitA, e.split / k.SPLIT_LIFE, o.motion, () => drawEnemy(ctx, e, { player: a, playing: true, motion: o.motion }));
    for (const [x, y] of o.pages || []) { ctx.fillStyle = '#120a06'; ctx.fillRect(x - 9, y - 11, 18, 22); ctx.fillStyle = '#ff3b4e'; ctx.fillRect(x - 8, y - 10, 16, 20); ctx.fillStyle = '#ffd0d5'; ctx.fillRect(x - 3, y - 5, 8, 2); ctx.fillRect(x - 3, y, 8, 2); }
    for (const b of a.books) { st.age = b.t; k.drawLookBook(ctx, B, L3, b.x, b.y, b.a, t, o.motion, 1, st); }
    if (B === 'audiobook') for (let i = 0, n = [0, 2, 3, 8][L3]; i < n; i++) { const an = (o.motion ? t * 2.6 : 0.4) + (i / n) * TAU; k.drawLookBook(ctx, B, L3, a.x + Math.cos(an) * 62, a.y + Math.sin(an) * 62, an, t, o.motion, 0.85, st); }
    drawCourierBelow(ctx, a.m);
    ctx.beginPath(); ctx.ellipse(a.x, a.y + 9 * GS, 18 * GS, 8 * GS, 0, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill(); ctx.strokeStyle = 'rgba(243,230,200,0.65)'; ctx.lineWidth = 2.5; ctx.stroke();
    if (o.who === 'courier') { k.drawLookCourierUnder(ctx, B, L3, a, pose, GS, t, o.motion, st); drawCourier(ctx, a, pose, 0, false, GS); k.drawLookCourierOver(ctx, B, L3, a, pose, GS, t, o.motion, st); drawCourierAbove(ctx, a.m, a, pose); } else {
      const c = costumeFit(o.who, B, a, pose, GS), s = { t, motion: o.motion, bucket: 3 };
      k.drawLookCourierUnder(ctx, B, L3, c.p, pose, c.gs, t, o.motion, st); drawLibrarian(ctx, o.who, a, pose, 0, false, GS, s); k.drawLookCourierOver(ctx, B, L3, c.p, pose, c.gs, t, o.motion, st);
      drawLibrarianOver(ctx, o.who, L3 > 2 ? B : null, a, pose, GS, s); drawLibrarianAbove(ctx, o.who, a.m, a, pose);
    }
    for (const v of a.hits) if (!v.look || L3 < 2) { const f = 1 - Math.min(1, v.t / 0.28); ctx.globalAlpha = 0.85 * f; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(v.x, v.y, 6 + 16 * (1 - f), 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
    if (B === 'librarycat') helperCat(ctx, a.cat.x, a.cat.y, t);
    // the game's light layer (renderLights in src/render.js), same numbers
    const q = 0.5, lw = Math.ceil(W * q), lh = Math.ceil(H * q); if (lc.width !== lw || lc.height !== lh) { lc.width = lw; lc.height = lh; }
    lx.globalCompositeOperation = 'copy'; lx.globalAlpha = 1; lx.fillStyle = 'rgba(6,4,18,0.8)'; lx.fillRect(0, 0, lw, lh); lx.globalCompositeOperation = 'destination-out';
    const punch = (x, y, r, al) => { lx.globalAlpha = al; lx.drawImage(hole, (x - X - r) * q, (y - Y - r) * q, r * 2 * q, r * 2 * q); };
    for (const [x, y] of LAMPS) punch(x, y, 170, 0.8);
    punch(660, 300, 200, 0.35); punch(a.x, a.y, o.lantern || 230, 1); a.books.slice(0, 24).forEach((b) => punch(b.x, b.y, 55, 0.7)); for (const e of foes) if (e.elite) punch(e.x, e.y, 70, 0.5); else if (e.type === 'golem') punch(e.x, e.y, 60, 0.4);
    ctx.drawImage(lc, X, Y, W, H); ctx.globalCompositeOperation = 'lighter';
    const add = (x, y, r, c, al) => { ctx.globalAlpha = al; ctx.drawImage(glow(c), x - r, y - r, r * 2, r * 2); };
    for (const [x, y] of LAMPS) { add(x, y, 90, 'rgba(255,170,70,0.5)', 0.5); add(x, y, 42, 'rgba(255,170,70,0.5)', 0.22); }
    a.books.slice(0, 24).forEach((b) => add(b.x, b.y, 22, '#3f7fd6', 0.45));   // unchanged: the game's blue book glow
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = old;   // layer 4: glints above the dark
    for (const v of a.hits) if (v.look) k.drawLookHitTop(ctx, B, L3, v.x, v.y, v.a, v.t / life(B), v.r, o.motion, S(v));
    for (const v of a.bolts) k.drawLookBoltTop(ctx, B, L3, v.p.x, v.p.y, v.q.x, v.q.y, v.t / 0.2, v.s);
    ctx.globalAlpha = 1; for (const v of a.paths) k.drawLookPathTop(ctx, B, L3, v.pts, v.t / k.PATH_LIFE, o.motion, st);
    for (const v of a.texts) { ctx.globalAlpha = Math.min(1, 2 - v.t * 4); ctx.font = 'bold 30px ui-monospace, Menlo, monospace'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(26,13,16,0.92)'; ctx.strokeText('2.5', v.x, v.y - v.t * 40); ctx.fillStyle = '#ffd54a'; ctx.fillText('2.5', v.x, v.y - v.t * 40); ctx.globalAlpha = 1; }
  }
  /** Run on to a moment that shows this look's hit, for a still. */
  function toHit() {
    const B = o.build, L = life(B); for (let i = 0; i < 50; i++) step(1 / 60);
    const good = () => a.books.length && (B === 'bookmark' ? a.paths.some((p) => p.pts.length > 5 && p.t < 0.12) : B === 'plottwist' ? a.foes.some((e) => e.split > 0.05 && e.split < 0.12) : a.hits.some((h) => h.look && h.all !== false && h.t > L * 0.28 && h.t < L * 0.5));
    for (let i = 0; i < 400 && !good(); i++) step(1 / 60);
  }
  reset();
  return { o, step, draw, reset, toHit, get a() { return a; }, unlock() { a.unlock = 0; }, hurt() { courierEvent(a.m, 'hurt', { aim: a.aim }, o.motion); } };
}
/** The perk's helper cat, copied from drawCat() in src/render.js. */
function helperCat(ctx, x, y, t) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, y + 8, 9, 3.5, 0, 0, TAU); ctx.fill(); ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#8fa6c0';
  ctx.beginPath(); ctx.ellipse(0, 2, 8, 5.5, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(7, -2, 5, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(4, -5); ctx.lineTo(5.5, -10); ctx.lineTo(8, -6); ctx.moveTo(8, -6); ctx.lineTo(10.5, -10); ctx.lineTo(11, -4); ctx.fill();
  ctx.strokeStyle = '#8fa6c0'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-7, 1); ctx.quadraticCurveTo(-14, -4 + Math.sin(t * 6) * 3, -12, -9); ctx.stroke(); ctx.fillStyle = '#2fc4b2'; ctx.fillRect(3, 0, 2.5, 5); ctx.fillStyle = '#10202a'; ctx.fillRect(8, -3, 1.5, 1.5); ctx.restore();
}

// ---------------------------------------------------------------- the preview page (browser half)
const LEVEL = ['', 'the book changes', 'the hit changes too', 'the librarian changes too'];
const CROWD = [['bunny', 420, 210], ['notice', 470, 300], ['patron', 400, 380], ['bunny', 520, 400], ['golem', 860, 270], ['notice', 800, 180], ['bunny', 890, 380], ['patron', 820, 420, true], ['worm', 560, 150], ['bunny', 720, 140], ['notice', 610, 470], ['bunny', 740, 480, true], ['notice', 360, 270], ['bunny', 940, 200]];
const CELL = { view: [470, 300], x: 392, y: 306, roam: 12, foes: [['bunny', 520, 245], ['notice', 590, 310], ['patron', 530, 370], ['bunny', 640, 235]] };
function page(bg) {
  const $ = (id) => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cur = { build: 'bookmark', level: 3, who: 'courier', lost: 2 }, scenes = [];
  const big = makeScene($('big'), { bg, view: [660, 300], motion: !calm, warn: [[500, 340, 0], [770, 300, 0.5]], pages: [[560, 330], [770, 390]], x: 640, y: 300, roam: 70, foes: CROWD, ...cur }); big.cv = $('big'); scenes.push(big);
  for (const cv of document.querySelectorAll('canvas[data-b]')) { const s = makeScene(cv, { bg, motion: !calm, ...CELL, ...cur, build: cv.dataset.b }); s.cv = cv; scenes.push(s); }
  const set = (fresh = true) => {
    for (const s of scenes) { Object.assign(s.o, { level: cur.level, who: cur.who, lost: cur.lost }); }
    big.o.build = cur.build; if (fresh) { big.reset(); for (let i = 0; i < 45; i++) big.step(1 / 60); }
    $('say').textContent = `${NAME[cur.build]}, level ${cur.level}: ${LEVEL[cur.level]}`; $('hearts').hidden = cur.build !== 'lastchapter';
    for (const b of document.querySelectorAll('button[data-set]')) b.setAttribute('aria-pressed', String(String(cur[b.dataset.set]) === b.value));
  };
  for (const b of document.querySelectorAll('button[data-set]')) b.onclick = () => { const n = b.dataset.set; cur[n] = n === 'level' || n === 'lost' ? +b.value : b.value; set(n === 'build'); };
  $('unlock').onclick = () => { cur.level = 3; set(false); big.unlock(); }; $('hurt').onclick = () => big.hurt();
  $('calm').checked = calm; $('calm').onchange = (e) => { for (const s of scenes) s.o.motion = !e.target.checked; };
  $('dim').onchange = (e) => { for (const s of scenes) s.o.lantern = e.target.checked ? 115 : 230; };
  $('crowd').onchange = (e) => { for (const s of scenes) s.o.crowd = +e.target.checked; };
  $('squint').onchange = (e) => document.body.classList.toggle('sq', e.target.checked);
  $('small').onchange = (e) => { const s = e.target.checked; $('big').style.width = s ? '667px' : '844px'; $('big').style.height = s ? '331px' : '390px'; big.o.scale = ROOM.scale * (s ? 667 / 844 : 1); };
  set(); for (const s of scenes.slice(1)) s.toHit(); for (const s of scenes) s.draw();
  const ph = $('big').parentElement; ph.scrollLeft = (ph.scrollWidth - ph.clientWidth) / 2;
  const seen = new Set(), io = new IntersectionObserver((l) => { for (const e of l) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target); }); for (const s of scenes) io.observe(s.cv);
  let last = 0, acc = 0; const tick = (now) => { if (!globalThis.__stop) { acc = Math.min(0.05, acc + (now - last) / 1000); last = now; let n = 0; while (acc >= 1 / 60) { acc -= 1 / 60; n++; } if (n) for (const s of scenes) if (seen.has(s.cv)) { for (let i = 0; i < n; i++) s.step(1 / 60); s.draw(); } } requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  /** All twelve in one picture. o = { level, who, blur, calm, dim, lost, zoom, unlock }. */
  const sheet = (q) => {
    const cw = 300, ch = 190, cols = 4, out = document.createElement('canvas'), list = q.list || looks.BUILDS; out.width = cw * cols * 2; out.height = ch * Math.ceil(list.length / cols) * 2; const g = out.getContext('2d');
    list.forEach((b, i) => { const cv = document.createElement('canvas'), z = q.zoom || 1, s = makeScene(cv, { bg, dsf: 2, w: cw, h: ch, scale: ROOM.scale * z, motion: !q.calm, lantern: q.dim ? 115 : 230, ...CELL, ...(z > 1.5 ? { view: [CELL.x, CELL.y] } : {}), build: b, level: q.level || 3, who: q.who || 'courier', lost: q.lost ?? 2, streak: q.streak }); if (q.unlock) { for (let j = 0; j < 30; j++) s.step(1 / 60); s.unlock(); for (let j = 0; j < 16; j++) s.step(1 / 60); } else s.toHit(); s.draw(); g.save(); g.beginPath(); g.rect((i % cols) * cw * 2, Math.floor(i / cols) * ch * 2, cw * 2 - 4, ch * 2 - 4); g.clip(); if (q.blur) g.filter = 'blur(8px)'; g.drawImage(cv, (i % cols) * cw * 2, Math.floor(i / cols) * ch * 2); g.restore(); });
    return out.toDataURL('image/png').split(',')[1];
  };
  globalThis.__looks = { pose: () => ({ ...poseOf(makeCourier(), 0, true), flash: false }), big, scenes, set, cur, looks, sheet, still(q) { Object.assign(cur, { who: 'courier', lost: 2, ...q.cur }); Object.assign(big.o, { motion: !q.calm, lantern: q.dim ? 115 : 230, crowd: q.crowd || 0, dsf: 2 }); set(); if (q.unlock) { big.unlock(); for (let i = 0; i < 18; i++) big.step(1 / 60); } else big.toHit(); big.draw(); return $('big').toDataURL('image/png').split(',')[1]; } };
}
if (globalThis.document && typeof ROOM_BG !== 'undefined') { const bg = new Image(); bg.onload = () => page(bg); bg.src = ROOM_BG; }

// ---------------------------------------------------------------- build it (node half)
const btn = (set, o) => Object.entries(o).map(([v, n]) => `<button data-set="${set}" value="${v}">${n}</button>`).join('');
const HTML = (js) => `<title>Twelve build looks</title>
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="claude:search" content="Moving preview of the art for all twelve perk builds in a night library arcade game, by level and librarian, at real phone size. Pick a build, level and librarian, play the unlock moment, switch to reduced motion, dim light, full room or a blurred squint view. Dark illustrated page.">
<link href="https://fonts.googleapis.com/css2?family=Grandstander:wght@700&family=Atkinson+Hyperlegible:wght@400;700&display=swap" rel="stylesheet">
<style>
:root{color-scheme:dark}*{box-sizing:border-box;min-width:0}
body{background:#171029;color:#f3ead2;font:16px/1.5 'Atkinson Hyperlegible',system-ui,sans-serif;margin:0;overflow-x:clip;padding-block:24px 44px;padding-left:max(3vw,16px,env(safe-area-inset-left,0px));padding-right:max(3vw,16px,env(safe-area-inset-right,0px))}
main{max-width:1240px;margin:auto}h1,h2{font-family:Grandstander,system-ui,sans-serif;line-height:1.1;margin:0}h1{font-size:34px}h2{font-size:25px;margin-top:38px}
p{margin:6px 0 12px;max-width:68ch}canvas{display:block;background:#05030c}
.phone{overflow-x:auto}#big{width:844px;height:390px;border-radius:10px;margin-inline:auto}
.row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:12px}[hidden]{display:none!important}
button{min-height:44px;padding:0 14px;border:2px solid #6d5fa0;border-radius:8px;background:#251a42;color:inherit;font:700 16px 'Atkinson Hyperlegible',sans-serif;cursor:pointer}
button[aria-pressed=true]{background:#f3ead2;border-color:#f3ead2;color:#171029}button:focus-visible,input:focus-visible{outline:3px solid #7bd88f;outline-offset:2px}
label{display:inline-flex;align-items:center;gap:8px;min-height:44px;margin-right:12px}input{width:20px;height:20px;accent-color:#f3ead2}
.g{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(270px,100%),1fr));gap:12px}figure{margin:8px 0 0}figcaption{font-size:15px;color:#cbbfe6;margin-top:4px}.g canvas{width:100%;height:180px;border-radius:6px}
.sq canvas{filter:blur(4px)}
</style>
<main>
<h1>Twelve build looks</h1>
<p id="say"></p>
<div class="phone"><canvas id="big"></canvas></div>
<div class="row">${btn('build', Object.fromEntries(looks.BUILDS.map((b) => [b, NAME[b]])))}</div>
<div class="row">${btn('level', { 1: 'Level 1', 2: 'Level 2', 3: 'Level 3' })}${btn('who', WHO)}</div>
<div class="row" id="hearts">${btn('lost', { 0: 'All hearts', 1: '1 lost', 2: '2 lost', 3: '3 lost' })}</div>
<div class="row"><button id="unlock">Play unlock moment</button><button id="hurt">Take a hit</button></div>
<div class="row"><label><input type="checkbox" id="calm">Reduced motion</label><label><input type="checkbox" id="dim">Dim (half lantern)</label><label><input type="checkbox" id="squint">Squint (blur)</label><label><input type="checkbox" id="crowd">Full room (effects fade)</label><label><input type="checkbox" id="small">Small phone (667 × 331)</label></div>
<h2>All twelve side by side</h2>
<p>The level, librarian and view choices above apply here too. Turn on Squint and try to name each build.</p>
<div class="g">${looks.BUILDS.map((b) => `<figure><canvas data-b="${b}"></canvas><figcaption>${NAME[b]}</figcaption></figure>`).join('')}</div>
</main>
<script type="module">${js}</script>
`;
async function main() {
  const { writeFileSync, mkdirSync } = await import('node:fs'), { resolve, join } = await import('node:path'), { spawn } = await import('node:child_process');
  const { build } = await import('esbuild'), { chromium, devices } = await import('playwright');
  const args = process.argv.slice(2), sheets = args.includes('--sheets'), costs = args.includes('--cost'), shots = args.includes('--shots') || sheets, only = args.find((v) => v.startsWith('--only='))?.slice(7).split(','), dir = args.find((v) => !v.startsWith('--'));
  const root = resolve(new URL('../..', import.meta.url).pathname), out = resolve(dir || join(root, 'art-shots/looks-2')); mkdirSync(out, { recursive: true });
  const srv = spawn('node', [join(root, 'scripts/serve.mjs')], { env: { ...process.env, PORT: '5191' } }), browser = await chromium.launch();
  try {
    const url = await new Promise((ok, no) => { srv.stdout.on('data', (d) => { const m = /http:\/\/\S+/.exec(String(d)); if (m) ok(m[0]); }); srv.on('exit', () => no(new Error('scripts/serve.mjs did not start'))); });
    const game = await (await browser.newContext(devices['iPhone 13 landscape'])).newPage();
    await game.goto(`${url}/?debug=1`); await game.waitForFunction(() => globalThis.__overdue);
    await game.evaluate(() => __overdue.startRun('story', 1)); await game.waitForFunction(() => __overdue.bg && __overdue.W === 1320);
    const bg = await game.evaluate(() => { const c = document.createElement('canvas'); c.width = 1980; c.height = 900; c.getContext('2d').drawImage(__overdue.bg, 0, 0, 1980, 900); return c.toDataURL('image/jpeg', 0.8); }); await game.close();
    const js = (await build({ entryPoints: [new URL(import.meta.url).pathname], bundle: true, format: 'esm', minify: true, write: false, external: ['node:*', 'esbuild', 'playwright'], define: { ROOM_BG: JSON.stringify(bg) } })).outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
    const file = join(out, 'looks-2-preview.html'); writeFileSync(file, HTML(js)); console.log(`Wrote ${file}`); if (!shots && !costs) return;
    const p = await browser.newPage({ viewport: { width: 1000, height: 900 }, deviceScaleFactor: 1 }), errors = []; p.on('pageerror', (e) => { errors.push(String(e)); console.error(String(e)); }); p.setDefaultTimeout(6000);
    await p.goto(`file://${file}`, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => globalThis.__looks); await p.evaluate(() => { globalThis.__stop = true; });
    const save = async (name, png) => writeFileSync(join(out, `${name}.png`), Buffer.from(await png, 'base64'));
    const sheet = (name, q) => save(`all-${name}`, p.evaluate((v) => __looks.sheet(v), q)), still = (name, q) => save(name, p.evaluate((v) => __looks.still(v), q));
    if (shots) {
    for (const level of [1, 2, 3]) { await sheet(level, { level }); await sheet(`${level}-squint`, { level, blur: true }); }
    await sheet('3-dim', { dim: true }); await sheet('3-still', { calm: true }); await sheet('unlock', { unlock: true });
    for (const who of ['courier', 'cat', 'janitor']) await sheet(`close-${who}`, { who, zoom: 4, streak: 1 });
    if (looks.BUILDS.includes('lastchapter')) await sheet('lastchapter-hearts', { list: ['lastchapter'], zoom: 4, lost: 0 }); if (looks.BUILDS.includes('lastchapter')) for (const lost of [1, 2, 3]) await sheet(`lastchapter-hearts-${lost}`, { list: ['lastchapter'], zoom: 4, lost });
    if (sheets) { console.log(errors.length ? errors : 'no page errors'); return; }
    for (const build of only || looks.BUILDS.slice(3)) for (const level of [1, 2, 3]) await still(`${build}-${level}`, { cur: { build, level } });
    await still('crowd', { cur: { build: looks.BUILDS[4] || 'bookmark', level: 3 }, crowd: 1 });
    await p.click('#small'); for (const build of only || ['bookmark', 'dewey', 'popup'].filter((b) => looks.BUILDS.includes(b))) await still(`small-${build}`, { cur: { build, level: 3 } }); await p.click('#small');
    await p.reload(); await p.waitForFunction(() => globalThis.__looks); await p.screenshot({ path: join(out, 'page.png'), fullPage: true });
    await p.setViewportSize({ width: 390, height: 844 }); const wide = await p.evaluate(() => document.documentElement.scrollWidth); if (wide > 390) errors.push(`page scrolls sideways at 390: ${wide}`); await p.screenshot({ path: join(out, 'page-phone.png') });
    }
    if (costs) { const cost = await p.evaluate(async () => {   // 100 books, a full pool of hits and marks, and paths, on a 2x phone canvas; worn = the level 3 costume's drawImage calls
      globalThis.__stop = true; const K = __looks.looks, pose = __looks.pose(), c = document.createElement('canvas'); c.width = 1688; c.height = 780; const g = c.getContext('2d'); g.scale(1.279, 1.279);
      let n = 0; const d = g.drawImage.bind(g); g.drawImage = (...v) => { n++; d(...v); };
      const once = (f) => { g.getImageData(0, 0, 1, 1); const t = performance.now(); for (let i = 0; i < 8; i++) f(); g.getImageData(0, 0, 1, 1); return (performance.now() - t) / 8; };   // getImageData waits for the painting: script + raster
      const each = (k, f) => () => { for (let i = 0; i < k; i++) f(i); }, out = {}, jobs = [];
      for (const b of K.BUILDS) {
        K.warmLooks(b, 3); const s = { seed: 0, streak: 1, lost: 3, heartsK: 1 };
        const books = each(100, (i) => K.drawLookBook(g, b, 3, (i * 137) % 1300, (i * 71) % 600, i, i * 0.1, true, 1, s)), hits = each(K.HIT_CAP, (i) => { s.seed = i; K.drawLookHit(g, b, 3, i * 80, 200, i, 0.3, 14, true, s); K.drawLookHitTop(g, b, 3, i * 80, 200, i, 0.3, 14, true, s); }), marks = each(K.MARK_CAP, (i) => K.drawLookMark(g, b, 3, i * 50, 400, 0.2, i, s));
        const paths = each(K.PATH_CAP, (i) => { const v = [i * 90, 100, i * 90 + 120, 200, i * 90, 300, i * 90 + 150, 380]; K.drawLookPath(g, b, 3, v, 0.2, true, s); K.drawLookPathTop(g, b, 3, v, 0.2, true, s); });
        const row = { sprites: K.SPRITES[b] }; n = 0; books(); hits(); marks(); paths(); row.images = n; n = 0; for (const f of [K.drawLookFloor, K.drawLookCourierUnder, K.drawLookCourierOver]) f(g, b, 3, { x: 300, y: 300 }, pose, 1.3, 1, true, s); row.worn = n;
        for (const [name, f] of Object.entries({ books100: books, hits16: hits, marks24: marks, paths8: paths })) { f(); jobs.push([row, name, f, []]); } out[b] = row;
      }
      for (let k = 0; k < 9; k++) for (const v of jobs) v[3].push(once(v[2]));   // round robin, so a busy moment hits every look alike; the median counts
      for (const [row, name, , l] of jobs) row[name] = +l.sort((u, v) => u - v)[4].toFixed(2);
      return out;
    });
    console.table(cost); writeFileSync(join(out, 'cost.json'), JSON.stringify(cost)); }
    console.log(errors.length ? errors : 'no page errors'); if (errors.length) process.exitCode = 1;
  } finally { await browser.close(); srv.kill(); }
}
if (!globalThis.document && process.argv[1]?.endsWith('looks-2-preview.mjs')) await main();
