// New librarians preview (dev only): the Cat and the Janitor of src/art/librarians.js in a copy of the game's room and lighting. Nothing here ships.
//   node scripts/art/librarians-preview.mjs            -> art-shots/librarians/looks.html (three directions each) and preview.html (every pose + choice screen), gitignored
//   node scripts/art/librarians-preview.mjs --shots    -> ...and screenshots at 844x390, 667x331 and iPad, normal and squinted, plus the draw cost
// One file, two halves: Node builds the pages, `document` decides that the browser half runs. The room picture is taken from the real game.
import * as L from '../../src/art/librarians.js';
import { SHELF_CSS } from '../../src/art/shelf.js';
import * as looks from '../../src/art/looks.js';
import { TAU, INK, GOLD, spr, lightBucket, bucketVec, toon, tEll, tBox, tPoly, fillEll, stroke } from '../../src/toon.js';
import { makeCourier, stepCourier, courierEvent, poseOf } from '../../src/courier-motion.js';
import { drawCourier, drawCourierBelow, drawCourierAbove } from '../../src/courier-art.js';
import { drawEnemy, shadowK } from '../../src/enemy-art.js';

const ROOM = { W: 1320, H: 600 }, LAMPS = [[26, 180], [1294, 180], [26, 396], [1294, 396], [660, 26], [660, 574]], GS = 1.3, SPEED = { courier: 210, cat: 290, janitor: 190 };

// ---------------------------------------------------------------- the four directions that were not picked (looks page only)
const at = (ctx, c, x, y, s = 1) => ctx.drawImage(c, x - c.half * s, y - c.half * s, c.half * 2 * s, c.half * 2 * s);
const pt = (n, b, half, d) => spr(`alt|${n}|${b}`, half, (g) => d(g, bucketVec(b)));
function alt(paint) {
  return (ctx, p, pose, gs, s) => {
    ctx.save(); ctx.translate(p.x + pose.recoilX + pose.leanX, p.y + pose.recoilY + pose.leanY - pose.hopLift); ctx.scale(gs, gs); ctx.rotate(pose.vA); ctx.scale(pose.along, 1 / pose.along); ctx.rotate(pose.rot - pose.vA); ctx.scale(pose.breath, pose.breath);
    paint(ctx, pose, lightBucket(pose.rot), s); ctx.restore();
  };
}
const eye = (g, x, y, r, col, slit) => { fillEll(g, x, y, r + 1, r + 1, INK); fillEll(g, x, y, r, r, col); fillEll(g, x + r * 0.25, y, r * (slit ? 0.75 : 0.5), r * (slit ? 0.35 : 0.5), INK); fillEll(g, x + r * 0.3, y - r * 0.4, r * 0.25, r * 0.25, '#fff'); };
const book = (g, x, y, w, h, L2) => { tBox(g, x, y, w, h, 1.6, '#3f7fd6', L2); g.fillStyle = '#f3ead2'; g.fillRect(x + w - 2.4, y + 1, 1.5, h - 2); g.fillStyle = '#d4a72c'; g.fillRect(x, y + h / 2 - 0.6, w - 2.6, 1.2); };
const CAT_B = alt((ctx, pose, b, s) => {   // on four paws, tuxedo, a book on the back, thrown with the tail
  const run = pose.feetOn ? pose.feet * 1.3 : 0, paw = pt('bpaw', b, 7, (g, l) => tEll(g, 0, 0, 3.8, 2.9, '#fff8e6', l)), wag = Math.sin(s.t * (pose.feetOn ? 10 : 3)) * 0.35;
  at(ctx, paw, 10 + run, -6.5); at(ctx, paw, 10 - run, 6.5); at(ctx, paw, -10 - run, -6.5); at(ctx, paw, -10 + run, 6.5);
  ctx.save(); ctx.translate(-13, 0); ctx.rotate(wag + pose.armX * 0.12); at(ctx, pt('btail', b, 22, (g) => { for (const [c, w, n] of [[INK, 9, 0], ['#5d5a80', 5, 0], ['#fff8e6', 5, 1]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); if (!n) { g.moveTo(0, 0); g.quadraticCurveTo(-10, 5, -14, -3); } else g.moveTo(-14, -3); g.lineTo(-15, -7); g.stroke(); } }), 0, 0); ctx.restore();
  at(ctx, pt('bbody', b, 22, (g, l) => { fillEll(g, -1, 0, 17.4, 11.4, 'rgba(243,230,200,0.9)'); tEll(g, -1, 0, 14.4, 8.6, '#5d5a80', l); fillEll(g, 9, 0, 4, 6, '#fff8e6'); book(g, -9, -5, 12, 10, l); }), 0, 0);
  ctx.translate(12, 0); ctx.rotate(pose.headTurn);
  at(ctx, pt('bhead', b, 18, (g, l) => { for (const q of [-1, 1]) { tPoly(g, [[2, q * 5], [-1, q * 13], [-5.5, q * 4]], '#5d5a80', l); } for (const q of [-1, 1]) tPoly(g, [[-7, 0], [-9, q * 7], [-4, q * 5]], GOLD, l, 3); tEll(g, 0, 0, 7.8, 8, '#5d5a80', l); fillEll(g, 4.6, 0, 3.6, 4.2, '#fff8e6'); eye(g, 2.4, -4, 3, '#d8ff8a', 1); eye(g, 2.4, 4, 3, '#d8ff8a', 1); fillEll(g, 7.6, 0, 1.1, 1.6, INK); }), 0, 0);
});
const CAT_C = alt((ctx, pose, b, s) => {   // the big fluff: round, white, violet shawl
  const puff = (g, r, n, c, l) => toon(g, (q) => { for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, m = a - TAU / n / 2; if (i) q.quadraticCurveTo(Math.cos(m) * r * 1.28, Math.sin(m) * r * 1.28, Math.cos(a) * r, Math.sin(a) * r); else q.moveTo(r, 0); } }, c, { cx: 0, cy: 0, rx: r, ry: r }, l);
  const foot = pt('cfoot', b, 7, (g, l) => tEll(g, 0, 0, 3.6, 2.8, '#d9d3ea', l)); if (pose.feetOn) { at(ctx, foot, pose.feet, -7); at(ctx, foot, -pose.feet, 7); }
  ctx.save(); ctx.translate(-14, 0); ctx.rotate(Math.sin(s.t * 4) * 0.3); at(ctx, pt('ctail', b, 18, (g, l) => { g.translate(-4, 0); puff(g, 7, 7, '#d9d3ea', l); }), 0, 0); ctx.restore();
  at(ctx, pt('cbody', b, 22, (g, l) => { puff(g, 13.4, 11, '#fbf7ee', l); toon(g, (q) => { q.moveTo(6, -13); q.quadraticCurveTo(-18, -8, -11, 0); q.quadraticCurveTo(-18, 8, 6, 13); q.quadraticCurveTo(-2, 0, 6, -13); }, '#8f7bff', { cx: -4, cy: 0, rx: 9, ry: 12 }, l, 3); }), 0, 0);
  at(ctx, pt('cbook', b, 13, (g, l) => { book(g, 1, -4.5, 8, 10, l); tEll(g, 0, 0, 3.2, 3.2, '#fbf7ee', l); }), 10 + pose.armX, 11.5);
  ctx.translate(4.5, 0); ctx.rotate(pose.headTurn);
  at(ctx, pt('chead', b, 18, (g, l) => { for (const q of [-1, 1]) tPoly(g, [[2, q * 7], [-2, q * 13.4], [-6, q * 5]], '#d9d3ea', l); puff(g, 8.6, 9, '#fbf7ee', l); for (const q of [-1, 1]) { eye(g, 3.8, q * 4, 3.1, '#ffe26a', 1); g.fillStyle = '#d9d3ea'; g.fillRect(0.4, q * 4 - 3.6, 2.6, 7.2); } fillEll(g, 8.4, 0, 1.4, 2, INK); }), 0, 0);
});
const swing = (s) => (s.act === 'sweep' ? 1.15 - 2.3 * s.k : 0);
const JAN_B = alt((ctx, pose, b, s) => {   // storm coat: yellow oilskin and wide hat, a glass tank on the back, a squeegee
  const n = Math.min(3, Math.ceil((s.bucket || 0) * 0.75)), foot = pt('sfoot', b, 7, (g, l) => tEll(g, 0, 0, 4, 3, '#2f559c', l)); if (pose.feetOn) { at(ctx, foot, pose.feet, -5); at(ctx, foot, -pose.feet, 5); }
  at(ctx, pt(`stank${n}`, b, 16, (g, l) => { tBox(g, -6, -10, 11, 20, 4, '#c3d2de', l); g.fillStyle = '#2c3b4c'; g.fillRect(-4, -8, 6, 16); g.fillStyle = '#f7efd8'; g.fillRect(-4, 8 - n * 5.33, 6, n * 5.33); }), -13 + pose.satX, pose.satY);
  at(ctx, pt('sbody', b, 22, (g, l) => { fillEll(g, 0, 0, 13, 17, 'rgba(243,230,200,0.9)'); tEll(g, 0, 0, 10.4, 14.4, '#e8c93e', l); stroke(g, [[8, -1.4], [-4, -1.4]], '#a8892a', 1.6); }), 0, 0);
  ctx.save(); ctx.rotate(swing(s)); const far = s.act === 'sweep' ? 16 : 0;
  at(ctx, pt('ssq', b, 34, (g, l) => { stroke(g, [[-12, 11], [20, 11]], INK, 5.4); stroke(g, [[-12, 11], [20, 11]], '#8fa6c0', 3); tBox(g, 19, 1, 5, 20, 2, '#2fc4b2', l); tEll(g, 11, 11, 3.2, 3.2, '#7f6b5a', l); }), far + pose.armX, 0); ctx.restore();
  ctx.translate(1, 0); ctx.rotate(pose.headTurn); at(ctx, pt('shat', b, 17, (g, l) => { tEll(g, -1, 0, 11.5, 11.5, '#e8c93e', l); tEll(g, 0, 0, 6, 6, '#f4dc6a', l, 0, 2.6); for (const q of [-1, 1]) eye(g, 9.4, q * 4, 2.6, '#fff'); }), 0, 0);
});
const JAN_C = alt((ctx, pose, b, s) => {   // the cart: a bucket on wheels pushed ahead, headscarf and apron
  const n = Math.min(3, Math.ceil((s.bucket || 0) * 0.75)), foot = pt('kfoot', b, 7, (g, l) => tEll(g, 0, 0, 3.8, 2.8, '#54478a', l)); if (pose.feetOn) { at(ctx, foot, pose.feet - 3, -5); at(ctx, foot, -pose.feet - 3, 5); }
  ctx.save(); ctx.rotate(swing(s) * 0.8); at(ctx, pt(`kcart${n}`, b, 40, (g, l) => { for (const q of [-1, 1]) { tEll(g, 14, q * 9, 3, 1.8, '#3a3350', l); tEll(g, 27, q * 9, 3, 1.8, '#3a3350', l); stroke(g, [[6, q * 7], [14, q * 6]], INK, 4.6); stroke(g, [[6, q * 7], [14, q * 6]], '#c3d2de', 2.2); } tBox(g, 12, -8.6, 18, 17.2, 4, '#e8c93e', l); g.fillStyle = INK; g.fillRect(14.5, -6, 13, 12); g.fillStyle = '#7fd8e8'; if (n) g.fillRect(15.4, -5, 11.2, 10); for (let i = 0; i < n * 2; i++) { g.save(); g.translate(17.5 + (i % 3) * 3.6, i < 3 ? -2.4 : 2.6); g.rotate(i); g.fillStyle = INK; g.fillRect(-3.2, -3.8, 6.4, 7.6); g.fillStyle = '#f7efd8'; g.fillRect(-2.4, -3, 4.8, 6); g.restore(); } }), pose.armX * 0.6 - 4, 0); ctx.restore();
  at(ctx, pt('kbody', b, 20, (g, l) => { fillEll(g, -3, 0, 12, 16, 'rgba(243,230,200,0.9)'); tEll(g, -3, 0, 9, 13, '#8f7bff', l); for (const q of [-1, 1]) { tEll(g, 4, q * 10, 5, 3.4, '#8f7bff', l); tEll(g, 8.4, q * 8.6, 2.8, 2.8, '#7f6b5a', l); } tBox(g, 0, -6, 6, 12, 2, '#f0ead8', l); }), 0, 0);
  ctx.rotate(pose.headTurn); at(ctx, pt('khead', b, 16, (g, l) => { tPoly(g, [[-7, -3], [-14, -6], [-11, 0], [-14, 6], [-7, 3]], '#7bd88f', l); tEll(g, 0, 0, 7.6, 7.8, '#7f6b5a', l); toon(g, (q) => { q.arc(-1, 0, 8, 0.9, TAU - 0.9); q.quadraticCurveTo(0, 0, 4, 6.2); q.closePath(); }, '#7bd88f', { cx: -2, cy: 0, rx: 7, ry: 8 }, l, 3); for (const q of [-1, 1]) eye(g, 4.6, q * 3.2, 2.6, '#fff'); }), 0, 0);
});
const ALT = { catB: CAT_B, catC: CAT_C, janB: JAN_B, janC: JAN_C };

// ---------------------------------------------------------------- a live scene
const radial = (n, stops) => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); for (const [o, s] of stops) r.addColorStop(o, s); g.fillStyle = r; g.fillRect(0, 0, n, n); return c; };
let hole, warm;
const DUR = { throw: 0.35, dash: 0.3, 'hiss-windup': 0.35, hiss: 0.45, sweep: 0.5, hurl: 0.8, shush: 0.6, hurt: 1.05, cheer: 0.6, freed: L.FREED_LIFE }, HOLD = { 'hiss-windup': 0.7, hiss: 0.35, sweep: 0.42, hurl: 0.6, throw: 0.4 }, EVENT = { throw: 1, dash: 1, hurt: 1, cheer: 1 };
/** o = { view, scale, motion, lantern, dsf, foes: [[type, x, y, elite]], figs: [{ who, x, y, act, run, aim, fill, build, freeze }] }. act may be a list: played in turn. */
function makeScene(cv, bg, o) {
  hole ||= radial(128, [[0, 'rgba(255,255,255,1)'], [0.5, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]); warm ||= radial(64, [[0, 'rgba(255,170,70,0.5)'], [1, 'rgba(0,0,0,0)']]);
  const ctx = cv.getContext('2d'), lc = document.createElement('canvas'), lx = lc.getContext('2d'); let t = 0, figs, foes;
  const reset = () => {
    t = 0; figs = o.figs.map((f) => ({ ...f, x0: f.x, y0: f.y, m: makeCourier(), rot: f.aim ?? 0.35, turn: 0, tt: 0, shots: [] }));
    foes = (o.foes || []).map(([type, x, y, elite], i) => ({ type, x, y, hx: x, hy: y, elite, i, vs: 1.2, t: i * 1.3, r: type === 'golem' ? 24 : 13, flash: 0, hp: 5, maxHp: 5, atkT: 1 + (i % 3), stun: 0 }));
  };
  const list = (f) => (Array.isArray(f.act) ? f.act : [f.act]), actNow = (f) => list(f)[f.turn % list(f).length];
  const dur = (a) => DUR[a] || 1.6, rest = (f, a) => (a && a !== 'hiss-windup' && a !== 'run' && DUR[a] ? f.gap ?? 0.5 : 0);
  function step(dt) {
    t += dt;
    for (const f of figs) {
      const a = actNow(f), first = f.tt === 0; f.tt += dt;
      if (first && EVENT[a]) courierEvent(f.m, a, { x: f.x, y: f.y, aim: f.rot }, o.motion);
      if (a === 'hurl' && !f.shots.length && f.tt > DUR.hurl * L.HURL_RELEASE && f.tt < DUR.hurl) for (let i = -2; i <= 2; i++) f.shots.push({ x: f.x + Math.cos(f.rot) * 26, y: f.y + Math.sin(f.rot) * 26, a: f.rot + i * 0.2, l: 0.7 });
      for (const s of f.shots) { s.x += Math.cos(s.a) * 330 * dt; s.y += Math.sin(s.a) * 330 * dt; s.l -= dt; } f.shots = f.shots.filter((s) => s.l > 0);
      const run = f.run || a === 'run', v = SPEED[f.who.startsWith('cat') ? 'cat' : f.who === 'courier' ? 'courier' : 'janitor'], px = f.x, py = f.y, r = f.roam || 46;
      if (run && o.motion) { f.w = (f.w || 0) + (v / r / 1.3) * dt; f.x = f.x0 + Math.sin(f.w) * r * 1.5; f.y = f.y0 + Math.sin(f.w * 2) * r * 0.42; f.rot += Math.atan2(Math.sin(Math.atan2(f.y - py, f.x - px) - f.rot), Math.cos(Math.atan2(f.y - py, f.x - px) - f.rot)) * Math.min(1, dt * 14); }
      else if (a === 'dash' && o.motion && !f.pin && f.tt < DUR.dash) { f.x += Math.cos(f.rot) * 420 * dt; f.y += Math.sin(f.rot) * 420 * dt; }
      else { f.x += (f.x0 - f.x) * Math.min(1, dt * 9); f.y += (f.y0 - f.y) * Math.min(1, dt * 9); if (f.aim !== undefined) f.rot = f.aim; }
      const mv = (run || (a === 'dash' && f.tt < DUR.dash)) && o.motion; stepCourier(f.m, dt, { x: f.x, y: f.y, vx: mv ? (f.x - px) / dt : 0, vy: mv ? (f.y - py) / dt : 0, aim: f.rot, moving: run }, o.motion);
      if (f.tt >= dur(a) + rest(f, a)) { f.tt = 0; f.turn++; }
    }
    for (const e of foes) { e.t += dt; if ((e.atkT -= dt) < 0) e.atkT = 2.2; e.x = e.hx + Math.sin(e.t * 0.8 + e.i) * 12; e.y = e.hy + Math.cos(e.t * 0.7 + e.i * 2) * 9; }
  }
  function draw() {
    const dsf = o.dsf || Math.min(3, devicePixelRatio || 1), sc = o.scale, w = cv.clientWidth, h = cv.clientHeight, W = w / sc, H = h / sc, X = o.view[0] - W / 2, Y = o.view[1] - H / 2, z = sc * dsf;
    if (cv.width !== Math.round(w * dsf) || cv.height !== Math.round(h * dsf)) { cv.width = Math.round(w * dsf); cv.height = Math.round(h * dsf); }
    ctx.setTransform(z, 0, 0, z, -X * z, -Y * z); ctx.fillStyle = '#05030c'; ctx.fillRect(X, Y, W, H); ctx.drawImage(bg, 0, 0, ROOM.W, ROOM.H);
    const now = figs.map((f) => {
      const a0 = actNow(f), live = !DUR[a0] || f.tt < DUR[a0], held = !o.motion || f.hold, a = a0 === 'run' || a0 === 'idle' || a0 === 'throw' && o.motion ? null : live || held ? a0 : null;
      return { f, act: a, k: f.at ?? (held ? HOLD[a0] ?? 0.5 : Math.min(0.999, f.tt / (DUR[a0] || 1))), t, motion: o.motion, bucket: typeof f.fill === 'function' ? f.fill(t) : f.fill ?? 0, angle: f.rot };
    });
    for (const [x, y] of o.warn || []) { const q = (t * 0.8 + x) % 1, r = 16; ctx.strokeStyle = `rgba(180,140,255,${0.3 + q * 0.6})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r * (1.6 - q * 0.6), 0, TAU); ctx.stroke(); ctx.fillStyle = `rgba(180,140,255,${q * 0.35})`; ctx.beginPath(); ctx.arc(x, y, r * q, 0, TAU); ctx.fill(); }   // drawTelegraph() of src/render.js
    for (const s of now) { L.drawHiss(ctx, s.f, s); if (s.act === 'sweep') L.drawSweep(ctx, s.f, s); }
    for (const e of foes) { const q = shadowK(e, o.motion); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(e.x + 2, e.y + e.r * 0.8, e.r * 0.75 * q, e.r * 0.32 * q, 0, 0, TAU); ctx.fill(); drawEnemy(ctx, e, { player: now[0].f, playing: true, motion: o.motion }); }
    for (const [x, y, c] of o.things || []) { ctx.fillStyle = c ? '#7a5410' : '#120a06'; ctx.fillRect(x - 9, y - 11, 18, 22); ctx.fillStyle = c ? '#ffd54a' : '#ff3b4e'; ctx.fillRect(x - 8, y - 10, 16, 20); ctx.fillStyle = c ? '#fff6c8' : '#ffd0d5'; ctx.fillRect(x - 3, y - 5, 8, 2); ctx.fillRect(x - 3, y, 8, 2); }   // the gold book and an enemy page, for comparison
    for (const s of now) for (const q of s.f.shots) L.drawHurled(ctx, q.x, q.y, q.a, t, o.motion, 1.2);
    for (const s of now) if (s.f.helper) helperCat(ctx, s.f.x + s.f.helper[0], s.f.y + s.f.helper[1], t);
    for (const s of now) {
      const f = s.f, pose = poseOf(f.m, f.rot, o.motion), trapped = s.act === 'trapped'; if (f.static) { pose.headTurn = 0; }
      if (!trapped) { drawCourierBelow(ctx, f.m); ctx.beginPath(); ctx.ellipse(f.x, f.y + 9 * GS, 18 * GS, 8 * GS, 0, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill(); ctx.strokeStyle = 'rgba(243,230,200,0.65)'; ctx.lineWidth = 2.5; ctx.stroke(); }
      if (f.who === 'courier') { looks.drawLookCourierUnder(ctx, f.build, 3, f, pose, GS, t, o.motion); drawCourier(ctx, f, pose, 0, false, GS); looks.drawLookCourierOver(ctx, f.build, 3, f, pose, GS, t, o.motion); drawCourierAbove(ctx, f.m, f, pose); continue; }
      if (ALT[f.who]) { ALT[f.who](ctx, f, pose, GS, s); continue; }
      const c = L.costumeFit(f.who, f.build, f, pose, GS);
      looks.drawLookCourierUnder(ctx, f.build, 3, c.p, pose, c.gs, t, o.motion); L.drawLibrarian(ctx, f.who, f, pose, 0, false, GS, s); looks.drawLookCourierOver(ctx, f.build, 3, c.p, pose, c.gs, t, o.motion);
      L.drawLibrarianOver(ctx, f.who, f.build, f, pose, GS, s); L.drawLibrarianAbove(ctx, f.who, f.m, f, pose);
    }
    const q = 0.5, lw = Math.ceil(W * q), lh = Math.ceil(H * q); if (lc.width !== lw || lc.height !== lh) { lc.width = lw; lc.height = lh; }   // renderLights() of src/render.js, same numbers
    lx.globalCompositeOperation = 'copy'; lx.globalAlpha = 1; lx.fillStyle = 'rgba(6,4,18,0.8)'; lx.fillRect(0, 0, lw, lh); lx.globalCompositeOperation = 'destination-out';
    const punch = (x, y, r, al) => { lx.globalAlpha = al; lx.drawImage(hole, (x - X - r) * q, (y - Y - r) * q, r * 2 * q, r * 2 * q); };
    for (const [x, y] of LAMPS) punch(x, y, 170, 0.8); punch(660, 300, 200, 0.35); for (const s of now) if (s.act !== 'trapped') punch(s.f.x, s.f.y, o.lantern || 230, 1); else punch(s.f.x, s.f.y, 90, 0.6);
    ctx.drawImage(lc, X, Y, W, H); ctx.globalCompositeOperation = 'lighter'; for (const [x, y] of LAMPS) { ctx.globalAlpha = 0.5; ctx.drawImage(warm, x - 90, y - 90, 180, 180); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    for (const s of now) { L.drawHissTop(ctx, s.f, s); if (s.act === 'sweep') L.drawSweepTop(ctx, s.f, s); if (s.f.who === 'janitor' && s.act !== 'trapped' && s.act !== 'freed' && s.act !== 'down') L.drawBucketPips(ctx, s.f, s.act === 'hurl' && s.k >= L.HURL_RELEASE ? 0 : s.bucket, GS, t, o.motion); if (s.act === 'trapped') L.drawHelpSign(ctx, s.f, t, o.motion); }
  }
  reset(); return { cv, o, step, draw, reset, run(n) { for (let i = 0; i < n; i++) step(1 / 60); draw(); } };
}
/** The perk's helper cat, copied from drawCat() in src/render.js, to check that the two cats never get mixed up. */
function helperCat(ctx, x, y, t) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, y + 8, 9, 3.5, 0, 0, TAU); ctx.fill(); ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#8fa6c0';
  ctx.beginPath(); ctx.ellipse(0, 2, 8, 5.5, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(7, -2, 5, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(4, -5); ctx.lineTo(5.5, -10); ctx.lineTo(8, -6); ctx.moveTo(8, -6); ctx.lineTo(10.5, -10); ctx.lineTo(11, -4); ctx.fill();
  ctx.strokeStyle = '#8fa6c0'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-7, 1); ctx.quadraticCurveTo(-14, -4 + Math.sin(t * 6) * 3, -12, -9); ctx.stroke(); ctx.fillStyle = '#2fc4b2'; ctx.fillRect(3, 0, 2.5, 5); ctx.fillStyle = '#10202a'; ctx.fillRect(8, -3, 1.5, 1.5); ctx.restore();
}
function runScenes(scenes) {
  const seen = new Set(), io = new IntersectionObserver((l) => { for (const e of l) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target); }); for (const s of scenes) io.observe(s.cv);
  let last = 0, acc = 0; const tick = (now) => { if (!globalThis.__stop) { acc = Math.min(0.05, acc + (now - last) / 1000); last = now; let n = 0; while (acc >= 1 / 60) { acc -= 1 / 60; n++; } if (n) for (const s of scenes) if (seen.has(s.cv)) { for (let i = 0; i < n; i++) s.step(1 / 60); s.draw(); } } requestAnimationFrame(tick); }; requestAnimationFrame(tick);
}
const PHONE = 844 / 1320, SPOT = [420, 300];

// ---------------------------------------------------------------- page 1: three looks each
const DIRS = {
  cat: [['A', 'cat', 'The Reading Cat', 'Upright in the teal cardigan, slate ears and gold glasses. Throws with a paw, runs with the tail streaming.'], ['B', 'catB', 'The Night Prowler', 'Tuxedo on four paws, with a book strapped to the back and thrown with the tail. The longest and lowest of the three.'], ['C', 'catC', 'The Big Fluff', 'A round white Persian in a violet shawl, half awake.']],
  janitor: [['A', 'janitor', 'The Old Hand', 'Denim overalls, teal cap, white moustache. Mop in hand, open steel bucket on the back.'], ['B', 'janB', 'The Storm Coat', 'Yellow oilskin and wide hat, a squeegee, and a glass tank on the back that fills up.'], ['C', 'janC', 'The Cart', 'Headscarf and apron, pushing a bucket on wheels.']],
};
function looksPage(bg) {
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches, scenes = [];
  for (const cv of document.querySelectorAll('canvas[data-who]')) {
    const { who, mode } = cv.dataset, jan = who.startsWith('jan'), acts = who === 'cat' ? ['idle', 'run', 'run', 'throw', 'throw', 'hiss-windup', 'hiss'] : who === 'janitor' ? ['idle', 'run', 'sweep', 'sweep', 'hurl'] : jan ? ['idle', 'run', 'sweep', 'sweep'] : ['idle', 'run', 'run', 'throw', 'throw'], fill = (t) => Math.floor(t / 1.1) % 5;
    const big = mode === 'big', o = big ? { view: SPOT, scale: 2.1, figs: [{ who, x: SPOT[0], y: SPOT[1] - 4, act: acts, roam: 20, fill, gap: 0.35 }] }
      : { view: SPOT, scale: PHONE, lantern: mode === 'dim' ? 95 : 230, figs: [{ who, x: SPOT[0] - 74, y: SPOT[1], act: acts, roam: 20, fill, gap: 0.35 }, { who: 'courier', x: SPOT[0] + 84, y: SPOT[1], act: ['idle', 'run', 'throw', 'throw'], roam: 20 }], foes: [['bunny', 420, 250], ['notice', 425, 345]] };
    const s = makeScene(cv, bg, { ...o, motion }); s.run(70); scenes.push(s);
  }
  runScenes(scenes); globalThis.__page = { scenes };
}

// ---------------------------------------------------------------- page 2: every pose, costumes, choice screen
const POSES = { cat: [['idle', 'Idle'], ['run', 'Run'], ['throw', 'Throw'], ['dash', 'DASH'], ['hiss-windup', 'Hiss wind-up'], ['hiss', 'Hiss burst'], ['shush', 'SHHH!'], ['hurt', 'Hurt'], ['down', 'Down'], ['cheer', 'Cheering'], ['trapped', 'Trapped'], ['freed', 'Freed']], janitor: [['idle', 'Idle'], ['run', 'Walk'], ['sweep', 'Mop sweep'], ['hurl', 'Hurl'], ['throw', 'Throw'], ['dash', 'DASH'], ['shush', 'SHHH!'], ['hurt', 'Hurt'], ['down', 'Down'], ['cheer', 'Cheering'], ['trapped', 'Trapped'], ['freed', 'Freed']] };
const CROWD = [['bunny', 500, 210], ['notice', 550, 300], ['patron', 480, 400], ['bunny', 600, 420], ['golem', 900, 270], ['notice', 840, 180], ['bunny', 930, 380], ['patron', 850, 430, true], ['bunny', 760, 130], ['notice', 660, 480], ['bunny', 780, 490, true], ['notice', 430, 270], ['bunny', 980, 200]];
const WARN = [[735, 285], [590, 365]], THINGS = [[700, 372], [745, 335], [592, 262, 1]];
const NOTCH = { l: 47, r: 47, t: 0, b: 21 };   // an iPhone on its side
/** The choice screen's list as the game will send it: n librarians, the first `found` of the drawn three found. The last four have no art yet. */
const listFor = (n, found, extra = 0) => [['courier', 5], ['cat', 3, 'nightshift'], ['janitor', 5, 'sunken'], ['archivist', 5, 'horror'], ['deputy', 5, 'western'], ['later-a', 5], ['later-b', 5]].slice(0, n).map(([id, h, book], i) => ({ id, found: i < found, hearts: h + extra, book }));
function posesPage(bg) {
  const $ = (id) => document.getElementById(id), st = { who: 'cat', act: 'idle', fill: 0, build: '', motion: !matchMedia('(prefers-reduced-motion: reduce)').matches, dim: false };
  const fig = { who: 'cat', x: 660, y: 300, act: 'idle', roam: 60, gap: 0.6 }, big = makeScene($('big'), bg, { warn: WARN, things: THINGS, view: [660, 300], scale: PHONE, motion: st.motion, foes: CROWD, figs: [fig] }), zoom = makeScene($('zoom'), bg, { view: SPOT, scale: 2.4, motion: st.motion, figs: [{ ...fig, x: SPOT[0], y: SPOT[1], roam: 16 }] }), scenes = [big, zoom];
  for (const cv of document.querySelectorAll('canvas[data-fit]')) { const [who, build] = cv.dataset.fit.split('-'); const s = makeScene(cv, bg, { view: [SPOT[0], SPOT[1] + 10], scale: 1.7, motion: st.motion, figs: [{ who, build, x: SPOT[0], y: SPOT[1], act: ['idle', 'run', 'throw', 'throw'], roam: 16, fill: 3 }] }); s.run(100); scenes.push(s); }
  for (const cv of document.querySelectorAll('canvas[data-pose]')) { const [who, act, fill] = cv.dataset.pose.split('|'), phone = cv.dataset.size === 'phone'; const s = makeScene(cv, bg, { view: SPOT, scale: phone ? PHONE : act === 'hurl' ? 1.05 : act === 'sweep' || act.startsWith('hiss') ? 0.8 : act === 'trapped' ? 1.2 : 1.45, motion: st.motion, figs: [{ who, act, pin: true, aim: act === 'run' ? undefined : 0.35, x: SPOT[0], y: SPOT[1], roam: 14, fill: +fill || 0 }] }); s.run(act === 'hurt' || act === 'dash' ? 12 : 30); scenes.push(s); }
  const set = () => {
    for (const s of [big, zoom]) { Object.assign(s.o.figs[0], { who: st.who, act: st.act, fill: st.fill, build: st.build || null, helper: st.who === 'cat' ? [-52, 24] : null, aim: st.act === 'run' ? undefined : 0.35 }); s.reset(); }
    zoom.o.scale = st.act === 'sweep' || st.act.startsWith('hiss') ? 1.25 : 2.4; for (const s of scenes) s.o.motion = st.motion; big.o.lantern = st.dim ? 95 : 230; $('fills').hidden = st.who !== 'janitor';
    $('poses').innerHTML = POSES[st.who].map(([v, n]) => `<button data-set="act" value="${v}">${n}</button>`).join('');
    for (const b of document.querySelectorAll('button[data-set]')) { const v = st[b.dataset.set]; b.setAttribute('aria-pressed', String(typeof v === 'number' ? Math.abs(v - +b.value) < 0.01 : v === b.value)); }
    for (const s of [big, zoom]) s.run(st.act === 'idle' ? 60 : 1); $('zoom').hidden = false;
  };
  document.addEventListener('click', (e) => { const b = e.target.closest('button[data-set]'); if (!b) return; const n = b.dataset.set; st[n] = n === 'fill' ? +b.value : b.value; if (n === 'who') st.act = 'idle'; set(); });
  $('calm').checked = !st.motion; $('calm').onchange = (e) => { st.motion = !e.target.checked; set(); }; $('dim').onchange = (e) => { st.dim = e.target.checked; set(); }; $('squint').onchange = (e) => document.body.classList.toggle('sq', e.target.checked);
  const w0 = { n: 5, found: 2, extra: 0 }, listOf = () => listFor(w0.n, w0.found, w0.extra), who = L.mountWho($('who'), { list: listOf(), tonight: 'courier', safe: NOTCH, onPick: (id) => say(`Picked: ${L.WHO[id].name}`), onStart: (id) => say(`Starts the night as ${L.WHO[id].name}`), onBack: () => say('Back to the bookshelf') });
  function say(m) { $('said').textContent = m; }
  for (const k of Object.keys(w0)) { $(`w-${k}`).value = w0[k]; $(`w-${k}`).onchange = (e) => { w0[k] = +e.target.value; who.update(listOf()); }; }
  $('size').onchange = (e) => { const [w, h] = e.target.value.split('x'); $('who').parentElement.style.cssText = `width:${w}px;height:${h}px`; who.paint(); };
  set(); runScenes(scenes); const ph = $('big').parentElement; ph.scrollLeft = (ph.scrollWidth - ph.clientWidth) / 2;
  globalThis.__page = { scenes, big, zoom, st, set, who, listFor, NOTCH, L, looks, make: (cv, o) => makeScene(cv, bg, o), poseOf, makeCourier };
}
if (globalThis.document && typeof ROOM_BG !== 'undefined') { const bg = new Image(); bg.onload = () => (PAGE === 'looks' ? looksPage : posesPage)(bg); bg.src = ROOM_BG; }

// ---------------------------------------------------------------- build it (node half)
const HEAD = (title, search) => `<title>${title}</title>
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="claude:search" content="${search}">
<link href="https://fonts.googleapis.com/css2?family=Grandstander:wght@700&family=Atkinson+Hyperlegible:wght@400;700&display=swap" rel="stylesheet">
<style>
:root{color-scheme:dark}*{box-sizing:border-box;min-width:0}
body{background:#171029;color:#f3ead2;font:16px/1.5 'Atkinson Hyperlegible',system-ui,sans-serif;overflow-x:clip;padding-block:24px 44px;padding-left:max(3vw,16px,env(safe-area-inset-left,0px));padding-right:max(3vw,16px,env(safe-area-inset-right,0px))}
main{max-width:1240px;margin:auto}h1,h2,h3{font-family:Grandstander,system-ui,sans-serif;line-height:1.1;margin:0}h1{font-size:36px}h2{font-size:27px;margin-top:40px}h3{font-size:21px}
p{margin:6px 0 12px;max-width:68ch}canvas{display:block;background:#05030c}
.g{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}@media(max-width:760px){.g.dirs{grid-template-columns:1fr}}figure{margin:0}.g canvas{width:100%;border-radius:8px}.sm{display:grid;gap:6px;margin-top:6px}.sm figcaption,.cap{font-size:14px;color:#cbbfe6;margin-top:3px}
.pick{display:inline-block;background:#ffd54a;color:#171029;font:700 15px 'Atkinson Hyperlegible',sans-serif;border-radius:6px;padding:1px 9px;margin-left:8px}
.phone{overflow-x:auto}#big{width:844px;height:390px;border-radius:10px;margin-inline:auto}#zoom{width:100%;max-width:844px;height:260px;border-radius:10px;margin:12px auto 0}
.row{display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;margin-top:12px}
main>.row button,#poses button,select{min-height:44px;padding:0 16px;border:2px solid #6d5fa0;border-radius:8px;background:#251a42;color:inherit;font:700 16px 'Atkinson Hyperlegible',sans-serif;cursor:pointer}
[hidden]{display:none!important}main .row button[aria-pressed=true],main #poses button[aria-pressed=true]{background:#f3ead2;border-color:#f3ead2;color:#171029}button:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid #7bd88f;outline-offset:2px}
label{display:inline-flex;align-items:center;gap:8px;min-height:44px;margin-right:12px}input{width:20px;height:20px;accent-color:#f3ead2}
.poses{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}.poses canvas{width:100%;height:160px;border-radius:6px 6px 0 0}.poses canvas[data-size=phone]{height:124px;margin-top:2px;border-radius:0 0 6px 6px}
.stage{position:relative;margin:auto;border-radius:12px;overflow:hidden;border:2px solid #54478a}.sq canvas,.sq #who{filter:blur(4px)}
</style>`;
const LOOKS = (js) => `${HEAD('Two new librarians', 'Three moving art directions each for a cat librarian and a janitor librarian in a night library arcade game, at phone size, lit and dim, beside the current player character. Dark illustrated comparison page for choosing A, B or C.')}
<main>
<h1>The Cat and the Janitor: three looks each</h1>
<p>All of them move. The small pictures are real phone size, next to today’s librarian: first in lamplight, then in the dark. Reply with two letters to change a pick.</p>
${Object.entries(DIRS).map(([k, l]) => `<h2>${k === 'cat' ? 'The Cat' : 'The Janitor'}</h2>
<p>${k === 'cat' ? '<b>My pick is A.</b> It is the only one that still throws like a librarian, and cream with slate ears can’t be mistaken for the small grey-blue helper cat. The hiss is shown on A only.' : '<b>My pick is A.</b> You look straight down into the bucket, so the pages piling up show how full it is, and the mop shows how far it reaches. The hurl is shown on A only.'}</p>
<div class="g dirs">${l.map(([a, w, n, d]) => `<figure><canvas data-who="${w}" data-mode="big" style="height:250px"></canvas><div class="sm"><div><canvas data-who="${w}" data-mode="lit" style="height:124px"></canvas><figcaption>Phone size, lit</figcaption></div><div><canvas data-who="${w}" data-mode="dim" style="height:124px"></canvas><figcaption>Phone size, dim</figcaption></div></div><h3 style="margin-top:10px">${a}. ${n}${a === 'A' ? '<span class="pick">Pick</span>' : ''}</h3><p>${d}</p></figure>`).join('')}</div>`).join('\n')}
</main>
<script type="module">${js}</script>
`;
const btn = (set, v, n) => `<button data-set="${set}" value="${v}">${n}</button>`;
const PREVIEW = (js) => `${HEAD('Cat and Janitor preview', 'Every pose of the cat and janitor librarians for a night library arcade game, on buttons, in a moving room at real phone size, with build costumes, a tappable character choice screen, and reduced motion, dim light and blurred squint switches. Dark illustrated page.')}
<style>${SHELF_CSS}#who{position:absolute;inset:0}</style>
<main>
<h1>The Cat and the Janitor, every pose</h1>
<div class="row">${btn('who', 'cat', 'The Cat')}${btn('who', 'janitor', 'The Janitor')}</div>
<div class="phone" style="margin-top:12px"><canvas id="big"></canvas></div>
<canvas id="zoom"></canvas>
<div class="row" id="poses"></div>
<div class="row" id="fills"><span>Bucket</span>${[['0', 'Empty'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', 'Full']].map(([v, n]) => btn('fill', v, n)).join('')}</div>
<div class="row"><span>Level 3 costume</span>${btn('build', '', 'None')}${btn('build', 'ink', 'Ink')}${btn('build', 'zap', 'Zap')}${btn('build', 'crit', 'Crit')}</div>
<div class="row"><label><input type="checkbox" id="calm">Reduced motion</label><label><input type="checkbox" id="dim">Dim room</label><label><input type="checkbox" id="squint">Squint (blur)</label></div>
<h2>Who works tonight</h2>
<p>Tap it as in the game. <span id="said" role="status"></span></p>
<div class="row" style="margin-bottom:12px"><label>Librarians <select id="w-n">${[3, 4, 5, 6, 7].map((n) => `<option>${n}</option>`).join('')}</select></label><label>Found <select id="w-found"><option value="1">Courier only</option><option value="2">and the Cat</option><option value="3">and the Janitor</option></select></label><label>Upgrade hearts <select id="w-extra">${[0, 2, 5, 12].map((n) => `<option value="${n}">+${n}</option>`).join('')}</select></label><select id="size" aria-label="Screen size"><option value="844x390">iPhone 844 × 390</option><option value="667x331">Small phone 667 × 331</option><option value="1180x820">iPad 1180 × 820</option></select></div>
<div class="phone"><div class="stage" style="width:844px;height:390px"><div id="who"></div></div></div>
<h2>Costumes on both</h2>
<div class="g">${['cat', 'janitor'].flatMap((w) => ['ink', 'zap', 'crit'].map((b) => `<figure><canvas data-fit="${w}-${b}" style="height:190px"></canvas><div class="cap">${b[0].toUpperCase() + b.slice(1)}, scale ${L.FIT[w][b].scale}${L.FIT[w][b].x ? `, ${L.FIT[w][b].x} forward` : ''}</div></figure>`)).join('')}</div>
<h2>All poses side by side</h2>
<p>Large above, real phone size below.</p>
${Object.entries(POSES).map(([w, l]) => `<h3 style="margin:14px 0 8px">${w === 'cat' ? 'The Cat' : 'The Janitor'}</h3><div class="poses">${l.map(([a, n]) => `<figure><canvas data-pose="${w}|${a}|2"></canvas><canvas data-pose="${w}|${a}|2" data-size="phone"></canvas><div class="cap">${n}</div></figure>`).join('')}${w === 'janitor' ? [['0', 'empty'], ['1', '1 of 4'], ['2', '2 of 4'], ['3', '3 of 4'], ['4', 'full']].map(([f, n]) => `<figure><canvas data-pose="janitor|idle|${f}"></canvas><canvas data-pose="janitor|idle|${f}" data-size="phone"></canvas><div class="cap">Bucket ${n}</div></figure>`).join('') : ''}</div>`).join('')}
</main>
<script type="module">${js}</script>
`;
async function main() {
  const { writeFileSync, mkdirSync } = await import('node:fs'), { resolve, join } = await import('node:path'), { spawn } = await import('node:child_process');
  const { build } = await import('esbuild'), { chromium, devices } = await import('playwright');
  const root = resolve(new URL('../..', import.meta.url).pathname), out = join(root, 'art-shots/librarians'), shots = process.argv.includes('--shots'); mkdirSync(out, { recursive: true });
  const srv = spawn('node', [join(root, 'scripts/serve.mjs')], { env: { ...process.env, PORT: '5191' } }), browser = await chromium.launch();
  try {
    const url = await new Promise((ok, no) => { srv.stdout.on('data', (d) => { const m = /http:\/\/\S+/.exec(String(d)); if (m) ok(m[0]); }); srv.on('exit', () => no(new Error('scripts/serve.mjs did not start'))); });
    const game = await (await browser.newContext(devices['iPhone 13 landscape'])).newPage(); await game.goto(`${url}/?debug=1`); await game.waitForFunction(() => globalThis.__overdue);
    await game.evaluate(() => __overdue.startRun('story', 1)); await game.waitForFunction(() => __overdue.bg && __overdue.W === 1320);
    const bg = await game.evaluate(() => { const c = document.createElement('canvas'); c.width = 1980; c.height = 900; c.getContext('2d').drawImage(__overdue.bg, 0, 0, 1980, 900); return c.toDataURL('image/jpeg', 0.8); });
    const js = async (page) => (await build({ entryPoints: [new URL(import.meta.url).pathname], bundle: true, format: 'esm', minify: true, write: false, external: ['node:*', 'esbuild', 'playwright'], define: { ROOM_BG: JSON.stringify(bg), PAGE: JSON.stringify(page) } })).outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
    const errors = [], open = async (name, vw = 1100, vh = 900) => { const p = await browser.newPage({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2 }); p.on('pageerror', (e) => errors.push(String(e))); await p.goto(`file://${join(out, name)}`, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => globalThis.__page); return p; };
    writeFileSync(join(out, 'looks.html'), LOOKS(await js('looks'))); writeFileSync(join(out, 'preview.html'), PREVIEW(await js('preview')));
    if (shots) {
      const l = await open('looks.html'); await l.screenshot({ path: join(out, 'looks.png'), fullPage: true }); await l.close();
      const p = await open('preview.html', 1240); await p.screenshot({ path: join(out, 'preview.png'), fullPage: true });
      await Promise.all([['844x390', 844, 390], ['667x331', 667, 331], ['ipad', 1180, 820]].map(async ([size, w, h]) => {
        const p = await open('preview.html', 1240);
        const save = async (name) => { const f = join(out, `${name}-${size}`); await p.locator('#shot').screenshot({ path: `${f}.png` }); await p.evaluate(() => { document.getElementById('shot').style.filter = 'blur(4px)'; }); await p.locator('#shot').screenshot({ path: `${f}-squint.png` }); await p.evaluate(() => { document.getElementById('shot').style.filter = ''; }); };
        await p.evaluate(([w, h]) => { globalThis.__stop = true; document.body.innerHTML = `<style>body{padding:0!important}</style><div id="shot" style="position:relative;width:${w}px;height:${h}px;overflow:hidden"></div>`; }, [w, h]);
        for (const [name, who, act, extra] of [['cat-run', 'cat', 'run', {}], ['cat-hiss-windup', 'cat', 'hiss-windup', { at: 0.7 }], ['cat-hiss-burst', 'cat', 'hiss', { at: 0.4 }], ['janitor-idle', 'janitor', 'idle', { fill: 1 }], ['janitor-sweep', 'janitor', 'sweep', { at: 0.4, fill: 2 }], ['janitor-hurl', 'janitor', 'hurl', { at: 0.6, fill: 4 }], ['janitor-full', 'janitor', 'idle', { fill: 4 }], ['cat-trapped', 'cat', 'trapped', {}], ['janitor-trapped', 'janitor', 'trapped', {}]]) for (const dim of name === 'cat-run' || name === 'janitor-full' ? [0, 1] : [0]) {
          await p.evaluate(([w, h, who, act, extra, dim, foes, warn, things]) => { const d = document.getElementById('shot'), cv = document.createElement('canvas'); d.innerHTML = ''; cv.style.cssText = `width:${w}px;height:${h}px;border-radius:0`; d.append(cv); const s = __page.make(cv, { view: [660, 300], scale: Math.min(w / 1320, h / 600), motion: true, lantern: dim ? 95 : 230, foes, warn, things, figs: [{ who, act, x: 660, y: 300, aim: act === 'run' ? undefined : 0.35, roam: 60, hold: true, helper: who === 'cat' ? [-52, 24] : null, ...extra }] }); s.run(48); }, [w, h, who, act, extra, dim, CROWD, WARN, THINGS]);
          await save(name + (dim ? '-dim' : ''));
        }
        for (const [name, n, found, tonight, extra] of [['who-3', 3, 1, 'courier', 0], ['who-5', 5, 2, 'cat', 0], ['who-5-locked', 5, 2, 'janitor', 0], ['who-7', 7, 3, 'janitor', 4], ['who-7-many', 7, 3, 'cat', 14]]) {
          const fit = await p.evaluate(([n, found, tonight, extra, pad]) => {
            const d = document.getElementById('shot'); d.innerHTML = '<div id="who"></div>'; const safe = pad ? {} : __page.NOTCH; __page.L.mountWho(d.firstChild, { tonight, safe, dpr: 2, list: __page.listFor(n, found, extra) });
            const r = d.getBoundingClientRect(), b = [...d.querySelectorAll('button')].map((e) => e.getBoundingClientRect()), hit = (a, c) => a.left < c.right - 0.5 && c.left < a.right - 0.5 && a.top < c.bottom - 0.5 && c.top < a.bottom - 0.5;
            return { tap: Math.min(...b.map((q) => Math.min(q.width, q.height))), out: b.filter((q) => q.left < r.left + (safe.l || 0) - 0.5 || q.right > r.right - (safe.r || 0) + 0.5 || q.top < r.top || q.bottom > r.bottom + 0.5).length, clash: b.some((x, i) => b.some((y, j) => i < j && hit(x, y))), scroll: d.scrollHeight > d.clientHeight || d.scrollWidth > d.clientWidth };
          }, [n, found, tonight, extra, size === 'ipad']);
          console.log(name, size, JSON.stringify(fit)); if (fit.tap < 44 || fit.out || fit.clash || fit.scroll) errors.push(`${name} ${size}: ${JSON.stringify(fit)}`); await save(name);
        }
        await p.close();
      }));
      const cost = await p.evaluate(() => {   // script + paint of one figure on a 2x phone canvas, 40 at a time
        const { L, poseOf, makeCourier } = __page, c = document.createElement('canvas'); c.width = 1688; c.height = 780; const g = c.getContext('2d'); g.scale(1.28, 1.28); const pose = poseOf(makeCourier(), 0.35, true), res = {};
        for (const [n, who, s] of [['cat', 'cat', {}], ['cat hiss', 'cat', { act: 'hiss', k: 0.4 }], ['janitor', 'janitor', { bucket: 4 }], ['janitor sweep', 'janitor', { act: 'sweep', k: 0.4 }]]) { const f = () => { for (let i = 0; i < 40; i++) { const q = { x: 40 + (i % 10) * 120, y: 60 + Math.floor(i / 10) * 140 }; if (s.act === 'hiss') L.drawHiss(g, q, s); if (s.act === 'sweep') L.drawSweep(g, q, s); L.drawLibrarian(g, who, q, pose, 0, false, 1.3, s); } }; f(); g.getImageData(0, 0, 1, 1); const t = performance.now(); for (let i = 0; i < 40; i++) f(); g.getImageData(0, 0, 1, 1); res[n] = +((performance.now() - t) / 1600).toFixed(3); }
        return res;
      });
      console.log('ms per figure per frame (software paint):', cost);
    }
    console.log(`Wrote ${out}`, errors.length ? errors : 'no page errors'); if (errors.length) process.exitCode = 1;
  } finally { await browser.close(); srv.kill(); }
}
if (!globalThis.document && process.argv[1]?.endsWith('librarians-preview.mjs')) await main();
