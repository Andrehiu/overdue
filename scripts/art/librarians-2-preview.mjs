// The Archivist and the Deputy (dev only): src/art/librarians-2.js in a copy of the game's room and lighting. Nothing here ships.
//   node scripts/art/librarians-2-preview.mjs            -> art-shots/librarians-2/looks.html (three directions each) and preview.html (every pose, traps, duel, choice screen), gitignored
//   node scripts/art/librarians-2-preview.mjs --shots    -> ...and screenshots at 844x390, 667x331 and iPad, normal and squinted, plus the draw cost
// One file, two halves: Node builds the pages, `document` decides that the browser half runs. The room picture is taken from the real game.
import * as L from '../../src/art/librarians-2.js';
import { mountWho, drawWho, drawHelpSign, drawHiss, drawHissTop, drawSweep, drawSweepTop, WHO } from '../../src/art/librarians.js';
import { SHELF_CSS } from '../../src/art/shelf.js';
import * as looks from '../../src/art/looks.js';
import * as West from '../../src/art/western.js';
import { drawQuietOne, drawQuietTell } from '../../src/art/horror.js';
import { TAU, INK, GOLD, spr, lightBucket, bucketVec, toon, tEll, tBox, tPoly, fillEll, stroke } from '../../src/toon.js';
import { makeCourier, stepCourier, courierEvent, poseOf } from '../../src/courier-motion.js';
import { drawCourier, drawCourierBelow, drawCourierAbove } from '../../src/courier-art.js';
import { drawEnemy, shadowK } from '../../src/enemy-art.js';

const ROOM = { W: 1320, H: 600 }, LAMPS = [[26, 180], [1294, 180], [26, 396], [1294, 396], [660, 26], [660, 574]], GS = 1.3, PHONE = 844 / 1320, SPOT = [420, 300];
const SPEED = { courier: 210, cat: 290, janitor: 190 };

// ---------------------------------------------------------------- the four directions that were not picked (looks page only)
const at = (ctx, c, x, y, s = 1) => ctx.drawImage(c, x - c.half * s, y - c.half * s, c.half * 2 * s, c.half * 2 * s);
const pt = (n, b, half, d) => spr(`alt2|${n}|${b}`, half, (g) => d(g, bucketVec(b)));
const eye = (g, x, y, r, col = '#ffffff') => { fillEll(g, x, y, r + 1, r + 1, INK); fillEll(g, x, y, r, r, col); fillEll(g, x + r * 0.3, y, r * 0.5, r * 0.5, INK); fillEll(g, x + r * 0.35, y - r * 0.4, r * 0.25, r * 0.25, '#fff'); };
const book = (g, x, y, w, h, l) => { tBox(g, x, y, w, h, 1.6, '#3f7fd6', l); g.fillStyle = '#f3ead2'; g.fillRect(x + w - 2.4, y + 1, 1.5, h - 2); g.fillStyle = '#d4a72c'; g.fillRect(x, y + h / 2 - 0.6, w - 2.6, 1.2); };
const RIM = 'rgba(243,230,200,0.9)', SKIN = '#8a7663', PALE = '#e6d9c0';
function alt(paint) {
  return (ctx, p, pose, gs, s) => {
    ctx.save(); ctx.translate(p.x + pose.recoilX + pose.leanX, p.y + pose.recoilY + pose.leanY - pose.hopLift); ctx.scale(gs, gs); ctx.rotate(pose.vA); ctx.scale(pose.along, 1 / pose.along);
    ctx.rotate(pose.rot - pose.vA); ctx.scale(pose.breath, pose.breath); paint(ctx, pose, lightBucket(pose.rot), s); ctx.restore();
  };
}
const feet = (ctx, pose, b, col, y = 5) => { const c = pt(`foot${col}`, b, 7, (g, l) => tEll(g, 0, 0, 3.8, 2.7, col, l)); if (pose.feetOn) { at(ctx, c, pose.feet, -y); at(ctx, c, -pose.feet, y); } };
const hand = (ctx, b, col, x, y, full) => at(ctx, pt(`hand${col}${+full}`, b, 13, (g, l) => { if (full) book(g, 1, -4.6, 8, 10, l); tEll(g, 0, 0, 3.1, 3.1, col, l); }), x, y);
const ARCH_B = alt((ctx, pose, b) => {   // the Night Moth: pale dust coat in two wings, feather brows, a bun
  feet(ctx, pose, b, '#54606e'); const w = 1 + Math.abs(pose.feet) * 0.012;
  ctx.save(); ctx.scale(1, w); at(ctx, pt('mwing', b, 24, (g, l) => { for (const q of [-1, 1]) { tPoly(g, [[4, q * 3], [2, q * 15], [-8, q * 18.5], [-17, q * 11], [-12, q * 2]], '#c5d6ea', l); fillEll(g, -7, q * 11.6, 3.4, 3.4, '#5a78b8'); fillEll(g, -7, q * 11.6, 1.5, 1.5, '#e9f4ff'); } }), 0, 0); ctx.restore();
  at(ctx, pt('mbody', b, 16, (g, l) => tEll(g, -3, 0, 9, 6.4, '#8fa6c8', l)), 0, 0); hand(ctx, b, SKIN, 10 + pose.armX, 10, pose.showBook);
  ctx.translate(4, 0); ctx.rotate(pose.headTurn); at(ctx, pt('mhead', b, 21, (g, l) => { for (const q of [-1, 1]) toon(g, (h) => { h.moveTo(4, q * 4); h.quadraticCurveTo(14, q * 6, 13, q * 14); h.quadraticCurveTo(7, q * 12, 1, q * 6); h.closePath(); }, '#e9f4ff', { cx: 7, cy: q * 9, rx: 6, ry: 5 }, l, 3.4); tEll(g, 0, 0, 8, 8.4, SKIN, l); tEll(g, -5, 0, 6, 7.4, '#e9f4ff', l, 0, 3); for (const q of [-1, 1]) eye(g, 4.6, q * 3.8, 3.1); }), 0, 0);
});
const ARCH_C = alt((ctx, pose, b) => {   // the Walking Catalogue: a small figure under a tall chest of card drawers
  feet(ctx, pose, b, '#d8e0c0');
  at(ctx, pt('cbody', b, 20, (g, l) => { fillEll(g, 1, 0, 11, 15, RIM); tEll(g, 1, 0, 8.4, 12.4, '#4fae9a', l); }), 0, 0); hand(ctx, b, SKIN, 11 + pose.armX, 10.5, pose.showBook);
  at(ctx, pt('chest', b, 25, (g, l) => { tBox(g, -20, -15, 18, 30, 2.4, '#a7a58a', l); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { g.fillStyle = '#4c4b38'; g.fillRect(-18 + j * 7.6, -12.4 + i * 8.6, 6.4, 7.2); g.fillStyle = '#f7efd8'; g.fillRect(-17 + j * 7.6, -11 + i * 8.6, 4.4, 2.6); fillEll(g, -14.8 + j * 7.6, -7 + i * 8.6, 1.1, 1.1, GOLD); } }), pose.satX * 0.5, pose.satY * 0.5);
  ctx.translate(5, 0); ctx.rotate(pose.headTurn); at(ctx, pt('chead', b, 15, (g, l) => { tEll(g, 0, 0, 7.6, 7.8, SKIN, l); tEll(g, -3.4, 0, 5.6, 7, '#d9d8d2', l, 0, 2.6); for (const q of [-1, 1]) eye(g, 4, q * 3.7, 3); }), 0, 0);
});
const DEP_B = alt((ctx, pose, b, s) => {   // the Hobby Horse: gallops on a stick horse
  feet(ctx, pose, b, '#4a4690'); const nod = Math.sin(s.t * (pose.feetOn ? 12 : 2.4)) * (pose.feetOn ? 1.6 : 0.5);
  at(ctx, pt('hstick', b, 30, (g) => { stroke(g, [[-24, 0], [18, 0]], INK, 5.6); stroke(g, [[-24, 0], [18, 0]], '#d8b55a', 3); }), 0, 0);
  at(ctx, pt('hbody', b, 20, (g, l) => { fillEll(g, -4, 0, 11, 15, RIM); tEll(g, -4, 0, 8.4, 12.4, '#4f86d9', l); }), 0, 0);
  at(ctx, pt('horse', b, 20, (g, l) => { toon(g, (h) => { h.moveTo(-6, -4.6); h.quadraticCurveTo(4, -8.4, 12, -4.4); h.quadraticCurveTo(15, 0, 12, 4.4); h.quadraticCurveTo(4, 8.4, -6, 4.6); h.closePath(); }, '#e9ecf2', { cx: 3, cy: 0, rx: 10, ry: 6 }, l); for (const q of [-1, 1]) { tPoly(g, [[-4, q * 4], [-7, q * 9.4], [0, q * 6]], '#e9ecf2', l, 3); eye(g, 3, q * 5.4, 1.9); } stroke(g, [[-6, 0], [4, 0]], '#4fd6c0', 3.4); }), 19 + nod, 0);
  hand(ctx, b, PALE, 9 + pose.armX, 9.4, pose.showBook); hand(ctx, b, PALE, 8, -7, false);
  ctx.translate(-2, 0); ctx.rotate(pose.headTurn); at(ctx, pt('hhead', b, 17, (g, l) => { tEll(g, 1, 0, 7.6, 7.8, PALE, l); tEll(g, -2.6, 0, 7.4, 9.6, '#46d1be', l); tEll(g, -3, 0, 4.4, 5, '#46d1be', l, 0, 2); for (const q of [-1, 1]) eye(g, 5.4, q * 3.6, 2.6); }), 0, 0);
});
const DEP_C = alt((ctx, pose, b) => {   // the Poncho: a striped diamond under a round straw hat
  feet(ctx, pose, b, '#4a4690');
  at(ctx, pt('poncho', b, 25, (g, l) => { const d = [[15, 0], [0, -18], [-17, 0], [0, 18]]; tPoly(g, d, '#4fb8d6', l); g.save(); g.beginPath(); d.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.clip(); for (const [k, c] of [[0.82, '#f4f1e6'], [0.62, '#6f69e0']]) { g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); d.forEach(([x, y], i) => (i ? g.lineTo(x * k, y * k) : g.moveTo(x * k, y * k))); g.closePath(); g.stroke(); } g.restore(); }), 0, 0);
  hand(ctx, b, PALE, 11 + pose.armX, 9.6, pose.showBook);
  ctx.translate(1, 0); ctx.rotate(pose.headTurn); at(ctx, pt('straw', b, 18, (g, l) => { tEll(g, -1, 0, 11.4, 11.4, '#dcd7a0', l); tEll(g, -1.4, 0, 5.6, 5.6, '#e8e4b8', l, 0, 2.6); for (const q of [-1, 1]) eye(g, 8.8, q * 3.8, 2.5); }), 0, 0);
});
const ALT = { archB: ARCH_B, archC: ARCH_C, depB: DEP_B, depC: DEP_C };

// ---------------------------------------------------------------- a live scene
const radial = (n, stops) => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); for (const [o, s] of stops) r.addColorStop(o, s); g.fillStyle = r; g.fillRect(0, 0, n, n); return c; };
let hole, warm;
const DUR = { throw: 0.35, dash: 0.3, lay: 0.6, call: 0.7, draw: 0.5, shush: 0.6, hurt: 1.05, cheer: 0.8, freed: 0.9, 'hiss-windup': 0.35, hiss: 0.45, sweep: 0.5 }, HOLD = { throw: 0.4, lay: 0.45, call: 0.6, draw: 0.35, freed: 0.5, hiss: 0.35, sweep: 0.42, 'hiss-windup': 0.7 }, EVENT = { throw: 1, dash: 1, hurt: 1, cheer: 1 };
const BURST = 0.45;
/** o = { view, scale, motion, lantern, dsf, foes: [[type, x, y, elite]], figs: [{ who, x, y, act, run, aim, build }], traps: [{ x, y, state, k, r }], quiet: [x, y], slinger: [x, y], after(ctx, S) }. act may be a list: played in turn. */
function makeScene(cv, bg, o) {
  hole ||= radial(128, [[0, 'rgba(255,255,255,1)'], [0.5, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]); warm ||= radial(64, [[0, 'rgba(255,170,70,0.5)'], [1, 'rgba(0,0,0,0)']]);
  const ctx = cv.getContext('2d'), lc = document.createElement('canvas'), lx = lc.getContext('2d'), S = { cv, o, t: 0, figs: [], foes: [], traps: [] };
  S.reset = () => {
    S.t = 0; S.figs = o.figs.map((f) => ({ ...f, x0: f.x, y0: f.y, m: makeCourier(), rot: f.aim ?? 0.35, turn: 0, tt: 0 })); S.traps = (o.traps || []).map((q) => ({ ...q }));
    S.foes = (o.foes || []).map(([type, x, y, elite], i) => ({ type, x, y, hx: x, hy: y, elite, i, vs: 1.2, t: i * 1.3, r: type === 'golem' ? 24 : 13, flash: 0, hp: 5, maxHp: 5, atkT: 1 + (i % 3), stun: 0 }));
  };
  const list = (f) => (Array.isArray(f.act) ? f.act : [f.act]), actNow = (f) => list(f)[f.turn % list(f).length], dur = (a) => DUR[a] || 1.6, rest = (f, a) => (DUR[a] && a !== 'hiss-windup' ? f.gap ?? 0.5 : 0);
  S.play = (i, act) => { const f = S.figs[i]; f.act = act; f.turn = 0; f.tt = 0; };
  S.step = (dt) => {
    S.t += dt; o.tick?.(S, dt);
    for (const f of S.figs) {
      const a = actNow(f), first = f.tt === 0; f.tt += dt; if (first && EVENT[a]) courierEvent(f.m, a, { x: f.x, y: f.y, aim: f.rot }, o.motion);
      if (first && a === 'lay' && f.demo) { const q = L.trapSpot(f, f.rot, GS); S.traps = [{ x: q.x, y: q.y, state: 'lay', k: 0, own: 1, r: 46 }]; }
      if (first && a === 'shush') for (const q of S.traps) if (q.state !== 'burst') { q.state = 'burst'; q.k = 0; }
      const run = f.run || a === 'run', v = SPEED[f.who] || 200, px = f.x, py = f.y, r = f.roam || 46;
      if (run && o.motion && !f.drive) { f.w = (f.w || 0) + (v / r / 1.3) * dt; f.x = f.x0 + Math.sin(f.w) * r * 1.5; f.y = f.y0 + Math.sin(f.w * 2) * r * 0.42; const h = Math.atan2(f.y - py, f.x - px) - f.rot; f.rot += Math.atan2(Math.sin(h), Math.cos(h)) * Math.min(1, dt * 14); }
      else if (f.drive) { f.x += f.drive[0] * dt; f.y += f.drive[1] * dt; } else if (a === 'dash' && o.motion && !f.pin && f.tt < DUR.dash) { f.x += Math.cos(f.rot) * 420 * dt; f.y += Math.sin(f.rot) * 420 * dt; }
      else { f.x += (f.x0 - f.x) * Math.min(1, dt * 9); f.y += (f.y0 - f.y) * Math.min(1, dt * 9); if (f.aim !== undefined) f.rot = f.aim; }
      const mv = (run || f.drive || (a === 'dash' && f.tt < DUR.dash)) && o.motion; stepCourier(f.m, dt, { x: f.x, y: f.y, vx: mv ? (f.x - px) / dt : 0, vy: mv ? (f.y - py) / dt : 0, aim: f.rot, moving: !!(run || f.drive) }, o.motion);
      if (f.tt >= dur(a) + rest(f, a)) { f.tt = 0; if (f.once) { f.act = 'idle'; f.once = false; } else f.turn++; }
    }
    for (const q of S.traps) { if (q.state === 'lay') { q.k += dt / DUR.lay; if (q.k >= 1) { q.state = 'armed'; q.k = 0; } } else if (q.state === 'burst' && !q.hold) { q.k += dt / BURST; if (q.k >= 1) { q.state = 'gone'; q.k = 0; } } else if (q.state === 'gone' && !q.hold) q.k += dt / 0.4; } S.traps = S.traps.filter((q) => !(q.state === 'gone' && q.k >= 1));
    for (const e of S.foes) { e.t += dt; e.flash = Math.max(0, (e.flash || 0) - dt); if ((e.atkT -= dt) < 0) e.atkT = 2.2; if (!S.frozen) { e.x = e.hx + Math.sin(e.t * 0.8 + e.i) * 12; e.y = e.hy + Math.cos(e.t * 0.7 + e.i * 2) * 9; } }
  };
  S.draw = () => {
    const t = S.t, dsf = o.dsf || Math.min(3, devicePixelRatio || 1), sc = o.scale, w = cv.clientWidth, h = cv.clientHeight, W = w / sc, H = h / sc, X = o.view[0] - W / 2, Y = o.view[1] - H / 2, z = sc * dsf, env = { time: t, motion: o.motion };
    if (cv.width !== Math.round(w * dsf) || cv.height !== Math.round(h * dsf)) { cv.width = Math.round(w * dsf); cv.height = Math.round(h * dsf); } S.toWorld = (x, y) => [X + x / sc, Y + y / sc];
    ctx.setTransform(z, 0, 0, z, -X * z, -Y * z); ctx.fillStyle = '#05030c'; ctx.fillRect(X, Y, W, H); ctx.drawImage(bg, 0, 0, ROOM.W, ROOM.H);
    const now = S.figs.map((f) => { const a0 = actNow(f), live = !DUR[a0] || f.tt < DUR[a0], held = !o.motion || f.hold, a = a0 === 'run' || a0 === 'idle' || (a0 === 'throw' && o.motion) ? null : live || held ? a0 : null; return { f, act: a, k: f.at ?? (held ? HOLD[a0] ?? 0.5 : Math.min(0.999, f.tt / (DUR[a0] || 1))), t, motion: o.motion, angle: f.rot, bucket: 3 }; });
    for (const q of S.traps) L.drawTrap(ctx, q, t, o.motion);
    for (const [x, y] of o.warn || []) { const q = (t * 0.8 + x) % 1; ctx.strokeStyle = `rgba(180,140,255,${0.3 + q * 0.6})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 16 * (1.6 - q * 0.6), 0, TAU); ctx.stroke(); ctx.fillStyle = `rgba(180,140,255,${q * 0.35})`; ctx.beginPath(); ctx.arc(x, y, 16 * q, 0, TAU); ctx.fill(); }   // drawTelegraph() of src/render.js
    for (const s of now) { drawHiss(ctx, s.f, s); if (s.act === 'sweep') drawSweep(ctx, s.f, s); }
    for (const e of S.foes) { const q = shadowK(e, o.motion); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(e.x + 2, e.y + e.r * 0.8, e.r * 0.75 * q, e.r * 0.32 * q, 0, 0, TAU); ctx.fill(); drawEnemy(ctx, e, { player: S.figs[0], playing: true, motion: o.motion }); }
    const quiet = o.quiet && { x: o.quiet[0], y: o.quiet[1], r: 16, state: 'hunt', t, k: 0.5, facing: Math.PI }, sling = o.slinger && { x: o.slinger[0], y: o.slinger[1], r: 15, state: 'idle', t, k: 0.5, facing: Math.PI }; if (quiet) drawQuietOne(ctx, quiet, env); if (sling) West.drawGunslinger(ctx, sling, env);
    for (const [x, y, c] of o.things || []) { ctx.fillStyle = c ? '#7a5410' : '#120a06'; ctx.fillRect(x - 9, y - 11, 18, 22); ctx.fillStyle = c ? '#ffd54a' : '#ff3b4e'; ctx.fillRect(x - 8, y - 10, 16, 20); ctx.fillStyle = c ? '#fff6c8' : '#ffd0d5'; ctx.fillRect(x - 3, y - 5, 8, 2); ctx.fillRect(x - 3, y, 8, 2); }   // the gold book and an enemy page, for comparison
    for (const s of now) {
      const f = s.f, pose = poseOf(f.m, f.rot, o.motion), trapped = s.act === 'trapped';
      if (!trapped) { drawCourierBelow(ctx, f.m); ctx.beginPath(); ctx.ellipse(f.x, f.y + 9 * GS, 18 * GS, 8 * GS, 0, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill(); ctx.strokeStyle = 'rgba(243,230,200,0.65)'; ctx.lineWidth = 2.5; ctx.stroke(); }
      if (ALT[f.who]) { ALT[f.who](ctx, f, pose, GS, s); continue; }
      const c = L.costumeFit(f.who, f.build, f, pose, GS); looks.drawLookCourierUnder(ctx, f.build, 3, c.p, pose, c.gs, t, o.motion);
      if (f.who === 'courier') drawCourier(ctx, f, pose, 0, false, GS); else L.drawLibrarian(ctx, f.who, f, pose, 0, false, GS, s);
      looks.drawLookCourierOver(ctx, f.build, 3, c.p, pose, c.gs, t, o.motion); if (f.who === 'courier') drawCourierAbove(ctx, f.m, f, pose); else { L.drawLibrarianOver(ctx, f.who, f.build, f, pose, GS, s); L.drawLibrarianAbove(ctx, f.who, f.m, f, pose); }
    }
    const q = 0.5, lw = Math.ceil(W * q), lh = Math.ceil(H * q); if (lc.width !== lw || lc.height !== lh) { lc.width = lw; lc.height = lh; }   // renderLights() of src/render.js, same numbers
    lx.globalCompositeOperation = 'copy'; lx.globalAlpha = 1; lx.fillStyle = 'rgba(6,4,18,0.8)'; lx.fillRect(0, 0, lw, lh); lx.globalCompositeOperation = 'destination-out';
    const punch = (x, y, r, al) => { lx.globalAlpha = al; lx.drawImage(hole, (x - X - r) * q, (y - Y - r) * q, r * 2 * q, r * 2 * q); };
    if (!o.dark) { for (const [x, y] of LAMPS) punch(x, y, 170, 0.8); punch(660, 300, 200, 0.35); } for (const [x, y, r] of o.light || []) punch(x, y, r, 1); for (const s of now) if (s.act !== 'trapped') punch(s.f.x, s.f.y, o.lantern || 230, 1); else punch(s.f.x, s.f.y, 90, 0.6);
    ctx.drawImage(lc, X, Y, W, H); if (!o.dark) { ctx.globalCompositeOperation = 'lighter'; for (const [x, y] of LAMPS) { ctx.globalAlpha = 0.5; ctx.drawImage(warm, x - 90, y - 90, 180, 180); } } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (quiet) drawQuietTell(ctx, quiet, env); if (sling) West.drawGunslingerTell(ctx, sling, env);
    for (const s of now) { drawHissTop(ctx, s.f, s); if (s.act === 'sweep') drawSweepTop(ctx, s.f, s); if (s.act === 'trapped') drawHelpSign(ctx, s.f, t, o.motion); }
    for (const q of S.traps) L.drawTrapTop(ctx, q, t, o.motion);
    for (const s of now) if (s.f.charge !== undefined && !s.act) L.drawDuelReady(ctx, s.f, s.f.charge, GS, t, o.motion);
    o.after?.(ctx, S, env); ctx.setTransform(dsf, 0, 0, dsf, 0, 0); o.hud?.(ctx, S, env, (x, y) => [(x - X) * sc, (y - Y) * sc], sc);
  };
  S.run = (n) => { for (let i = 0; i < n; i++) S.step(1 / 60); S.draw(); }; S.reset(); return S;
}
function runScenes(scenes) {
  const seen = new Set(), io = new IntersectionObserver((l) => { for (const e of l) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target); }); for (const s of scenes) io.observe(s.cv);
  let last = 0, acc = 0; const tick = (now) => { if (!globalThis.__stop) { acc = Math.min(0.05, acc + (now - last) / 1000); last = now; let n = 0; while (acc >= 1 / 60) { acc -= 1 / 60; n++; } if (n) for (const s of scenes) if (seen.has(s.cv)) { for (let i = 0; i < n; i++) s.step(1 / 60); s.draw(); } } requestAnimationFrame(tick); }; requestAnimationFrame(tick);
}

// ---------------------------------------------------------------- page 1: three looks each
const DIRS = {
  archivist: [['A', 'archivist', 'The Night Reader', 'Dark moss coat with a pale edge, a long pale hood with a tassel, very big round glasses. Trap: a book with paper teeth and spiked corners.'], ['B', 'archB', 'The Night Moth', 'A pale dust coat that opens like wings, with feathery brows.'], ['C', 'archC', 'The Walking Catalogue', 'A small figure under a tall chest of index-card drawers.']],
  deputy: [['A', 'deputy', 'The Good Hat', 'White hat tipped back off the face, indigo waistcoat, a short scarf end on one side, and a book holstered on each hip.'], ['B', 'depB', 'The Hobby Horse', 'Teal hat, gallops on a stick horse.'], ['C', 'depC', 'The Poncho', 'A striped diamond under a round straw hat.']],
};
const DEMO = { archivist: ['idle', 'run', 'lay', 'idle', 'shush', 'throw'], deputy: ['idle', 'run', 'call', 'stare', 'draw', 'throw'] };
function looksPage(bg) {
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches, scenes = [];
  for (const cv of document.querySelectorAll('canvas[data-who]')) {
    const { who, mode } = cv.dataset, acts = DEMO[who] || ['idle', 'run', 'run', 'throw', 'throw'], big = mode === 'big', group = [[-140, 'courier', ['idle', 'run', 'throw']], [-70, 'cat', ['idle', 'run', 'throw']], [66, 'janitor', ['idle', 'run', 'throw']]];
    const o = big ? { view: SPOT, scale: 1.9, figs: [{ who, x: SPOT[0], y: SPOT[1], act: acts, roam: 18, gap: 0.35, demo: true }] }
      : { view: [SPOT[0] - 20, SPOT[1]], scale: PHONE, lantern: mode === 'dim' ? 70 : 230, dark: mode === 'dim', figs: [{ who, x: SPOT[0], y: SPOT[1], act: acts, roam: 13, gap: 0.35, demo: true }, ...group.map(([x, w, act], i) => ({ who: w, x: SPOT[0] + x, y: SPOT[1] + (i % 2 ? 12 : -8), act, roam: 10, gap: 0.6 }))], [who.startsWith('arch') ? 'quiet' : 'slinger']: [SPOT[0] + 172, SPOT[1] + 30] };
    const s = makeScene(cv, bg, { ...o, motion }); s.run(big ? (who.length > 4 ? 275 : 60) : 40); scenes.push(s);
  }
  runScenes(scenes); globalThis.__page = { scenes };
}

// ---------------------------------------------------------------- page 2: every pose, traps, the small duel, costumes, choice screen
const POSES = { archivist: [['idle', 'Idle'], ['run', 'Walk'], ['throw', 'Throw'], ['dash', 'DASH'], ['lay', 'Lay a trap'], ['shush', 'SHHH!'], ['hurt', 'Hurt'], ['down', 'Down'], ['cheer', 'Cheering'], ['trapped', 'Trapped'], ['freed', 'Freed']], deputy: [['idle', 'Idle'], ['run', 'Walk'], ['throw', 'Throw'], ['dash', 'DASH'], ['call', 'Calls the duel'], ['stare', 'Stare'], ['draw', 'Draw'], ['shush', 'SHHH!'], ['hurt', 'Hurt'], ['down', 'Down'], ['cheer', 'Cheering'], ['trapped', 'Trapped'], ['freed', 'Freed']] };
const CROWD = [['bunny', 500, 210], ['notice', 550, 300], ['patron', 480, 400], ['bunny', 600, 420], ['golem', 900, 270], ['notice', 840, 180], ['bunny', 930, 380], ['patron', 850, 430, true], ['bunny', 760, 130], ['notice', 660, 480], ['bunny', 780, 490, true], ['notice', 430, 270], ['bunny', 980, 200]];
const WARN = [[735, 285], [590, 365]], THINGS = [[700, 372], [745, 335], [592, 262, 1]], SIX = [[560, 230], [500, 330], [610, 455], [770, 225], [820, 330], [740, 420]];
const NOTCH = { l: 47, r: 47, t: 0, b: 21 };
const listFor = (found) => ['courier', 'cat', 'janitor', 'archivist', 'deputy'].map((id, i) => ({ id, found: i < found }));

/** The traps toy: tap the floor to walk there and lay one (6 at most), SHHH! sets off all of them. */
function trapToy(cv, bg, motion) {
  let goal = null; const S = makeScene(cv, bg, { view: [660, 300], scale: PHONE, motion, foes: CROWD, warn: WARN, things: THINGS, figs: [{ who: 'archivist', x: 660, y: 300, act: 'idle', pin: true, gap: 0 }], traps: SIX.slice(0, 3).map(([x, y]) => ({ x, y, state: 'armed' })), tick(S) {
    const f = S.figs[0]; if (!goal) return; const dx = goal[0] - f.x, dy = goal[1] - f.y, d = Math.hypot(dx, dy); f.rot = f.aim = Math.atan2(dy, dx);
    if (d > 36) { f.drive = [dx / d * 230, dy / d * 230]; f.act = 'idle'; } else { f.drive = null; f.x0 = f.x; f.y0 = f.y; goal = null; if (S.traps.filter((q) => q.state !== 'gone').length < 6) { S.play(0, 'lay'); f.once = true; const q = L.trapSpot(f, f.rot, GS); S.traps.push({ x: q.x, y: q.y, state: 'lay', k: 0 }); } }
  } });
  cv.onpointerdown = (e) => { const r = cv.getBoundingClientRect(); const [x, y] = S.toWorld(e.clientX - r.left, e.clientY - r.top); goal = [Math.max(80, Math.min(1240, x)), Math.max(80, Math.min(520, y))]; };
  S.hush = () => { goal = null; const f = S.figs[0]; f.drive = null; f.x0 = f.x; f.y0 = f.y; S.play(0, 'shush'); f.once = true; };
  S.fill = () => { S.traps = SIX.map(([x, y]) => ({ x, y, state: 'armed' })); }; return S;
}
/** The duel toy. Its numbers are only for looking: the game decides timing. phase: ready, call, ring, clean, early, late. */
const HIT = 46, BAND = 9;
function duelToy(cv, bg, motion, scale = PHONE) {
  const D = { phase: 'ready', t: 0, kind: 1, r: 120, lie: 0 }, WHERE = [860, 270], order = ['bunny', 'notice', 'patron', 'golem'];
  const S = makeScene(cv, bg, { view: [660, 300], scale, motion, foes: [], figs: [{ who: 'deputy', x: 560, y: 320, act: 'idle', pin: true, gap: 0, charge: 1, aim: -0.16 }], tick(S, dt) {
    D.t += dt; const f = S.figs[0], e = S.foes[0]; if (D.phase === 'ready') { f.charge = Math.min(1, f.charge + dt / 2.4); return; }
    if (D.phase === 'call' && D.t > 1.1) go('ring'); if (D.phase === 'ring') { D.lie = D.t > 0.7 && D.t < 1.15; if (!D.lie) D.r -= 36 * dt; if (D.r < HIT - BAND - 8) go('late'); } if (['clean', 'early', 'late'].includes(D.phase) && D.t > 1.9) { go('ready'); e.x = e.hx; }
  }, after(ctx, S, env) {
    const e = S.foes[0], f = S.figs[0], m = o().motion, base = { t: S.t, motion: m, foe: f }; if (D.phase === 'ready' || !e) return;
    if (D.phase === 'call') L.drawCalledOut(ctx, e, { k: D.t / 0.35, t: S.t, motion: m });
    if (D.phase === 'ring') { const now = Math.abs(D.r - HIT) <= BAND; West.drawDuelRing(ctx, { x: e.x, y: e.y, r: D.r, hit: Math.max(HIT, e.r * 2.4), band: BAND, stutter: D.lie, t: D.t }, env); L.drawDuelist(ctx, e, { ...base, state: now ? 'twitch' : D.lie ? 'bluff' : 'stare' }); }
    if (D.phase === 'clean') { const q = Math.min(1, D.t / 0.28), a = Math.atan2(e.y - f.y, e.x - f.x), hit = m ? q >= 1 : D.t > 0.2; if (!hit) { L.drawDuelist(ctx, e, { ...base, state: 'draw' }); West.drawHugeBook(ctx, { x: f.x + (e.x - f.x) * (m ? q : 0.6), y: f.y + (e.y - f.y) * (m ? q : 0.6), angle: a, s: L.SMALL_SHOT, t: D.t }, env); } else { L.drawDuelist(ctx, e, { ...base, state: 'beaten', k: (D.t - 0.28) / 0.7 }); West.drawDuelResult(ctx, e.x, e.y - 70, { kind: 'clean', t: D.t - 0.28 }, env); } }
    if (D.phase === 'early' || D.phase === 'late') { L.drawDuelist(ctx, e, { ...base, state: 'draw' }); West.drawDuelResult(ctx, e.x, e.y - 78, { kind: D.phase, t: D.t }, env); }
  }, hud(ctx, S, env, px, sc) {
    const e = S.foes[0], w = cv.clientWidth, h = cv.clientHeight, r = 34, now = D.phase === 'ring' && !D.lie && Math.abs(D.r - HIT) <= BAND, duel = D.phase === 'call' || D.phase === 'ring'; if (!duel) return; const [ex, ey] = px(e.x, e.y), hw = 126, x = Math.min(w - hw - 8, ex + 74), y = Math.max(6, ey - 98);
    if (D.phase === 'ring') West.drawHandClose(ctx, x, y, hw, hw * 2 / 3, { who: 'slinger', state: now ? 'twitch' : D.lie ? 'bluff' : 'stare', t: D.t }, env); West.drawDrawButton(ctx, w - 62, h - 62, r, { k: D.phase === 'call' ? D.t / 0.4 : 1, now }, env);
  } });
  const o = () => S.o; function go(p) { D.phase = p; D.t = 0; const f = S.figs[0], act = { call: 'call', ring: 'stare', clean: 'draw', early: 'hurt', late: 'hurt', ready: 'idle' }[p]; S.play(0, act); f.once = p === 'clean' || p === 'early' || p === 'late'; f.gap = act === 'call' ? 9 : 0; f.charge = p === 'ready' ? 0 : undefined; S.frozen = p !== 'ready'; if (p === 'ring') D.r = 118; if (p === 'clean') setTimeout(() => { S.foes[0].flash = 0.12; }, 280); D.say?.(p); }
  S.foe = (n) => { D.kind = n; S.o.foes = [[order[n], ...WHERE], ...CROWD.filter(([, x, y]) => Math.hypot(x - WHERE[0], y - WHERE[1]) > 95 && Math.hypot(x - 560, y - 320) > 70)]; S.reset(); D.phase = 'ready'; S.frozen = false; }; S.D = D; S.go = go; S.foe(0);
  S.press = () => { if (D.phase === 'ready') { if (S.figs[0].charge >= 1) go('call'); } else if (D.phase === 'ring') go(!D.lie && Math.abs(D.r - HIT) <= BAND ? 'clean' : 'early'); };
  cv.onpointerdown = S.press; return S;
}
function posesPage(bg) {
  const $ = (id) => document.getElementById(id), st = { who: 'archivist', act: 'idle', build: '', motion: !matchMedia('(prefers-reduced-motion: reduce)').matches, dim: false };
  const fig = { who: 'archivist', x: 660, y: 300, act: 'idle', roam: 60, gap: 0.6 }, big = makeScene($('big'), bg, { warn: WARN, things: THINGS, view: [660, 300], scale: PHONE, motion: st.motion, foes: CROWD, figs: [fig] }), zoom = makeScene($('zoom'), bg, { view: SPOT, scale: 2.4, motion: st.motion, figs: [{ ...fig, x: SPOT[0], y: SPOT[1], roam: 16, demo: true }] }), traps = trapToy($('traps'), bg, st.motion), duel = duelToy($('duel'), bg, st.motion), scenes = [big, zoom, traps, duel];
  for (const cv of document.querySelectorAll('canvas[data-fit]')) { const [who, build] = cv.dataset.fit.split('-'); const s = makeScene(cv, bg, { view: [SPOT[0], SPOT[1] + 6], scale: 1.7, motion: st.motion, figs: [{ who, build, x: SPOT[0], y: SPOT[1], act: ['idle', 'run', 'throw', DEMO[who][2]], roam: 16 }] }); s.run(100); scenes.push(s); }
  for (const cv of document.querySelectorAll('canvas[data-pose]')) { const [who, act] = cv.dataset.pose.split('|'), phone = cv.dataset.size === 'phone'; const s = makeScene(cv, bg, { view: SPOT, scale: phone ? PHONE : act === 'trapped' ? 1.2 : 1.45, motion: st.motion, figs: [{ who, act, pin: true, aim: act === 'run' ? undefined : 0.35, x: SPOT[0], y: SPOT[1], roam: 14, demo: true }] }); s.run(act === 'hurt' || act === 'dash' ? 12 : 26); scenes.push(s); }
  for (const cv of document.querySelectorAll('canvas[data-trap]')) { const [state, k] = cv.dataset.trap.split('|'), small = cv.dataset.size === 'phone'; const s = makeScene(cv, bg, { view: SPOT, scale: small ? PHONE : 1.1, motion: st.motion, dark: small, light: small ? [] : [[...SPOT, 230]], figs: [{ who: 'archivist', x: SPOT[0] - 900, y: 0, act: 'idle' }], traps: [{ x: SPOT[0], y: SPOT[1], state, k: +k, hold: true }] }); s.o.tick = () => { const q = s.traps[0]; if (q) { q.state = state; q.k = s.o.motion && state !== 'armed' ? (s.t % 1.4) / 0.6 : +k; q.k = Math.min(q.k, state === 'lay' ? 0.98 : 0.999); } }; s.run(20); scenes.push(s); }
  for (const cv of document.querySelectorAll('canvas[data-duelist]')) { const [type, state] = cv.dataset.duelist.split('|'); const s = makeScene(cv, bg, { view: [SPOT[0], SPOT[1] - 8], scale: 1.25, motion: st.motion, foes: [[type, SPOT[0], SPOT[1]]], figs: [{ who: 'archivist', x: SPOT[0] - 900, y: 0, act: 'idle' }], light: [[...SPOT, 150]], after: (ctx, S) => (state === 'called' ? L.drawCalledOut(ctx, S.foes[0], { k: 1, t: S.t, motion: S.o.motion }) : L.drawDuelist(ctx, S.foes[0], { state, t: S.t, k: S.o.motion ? (S.t % 1.4) / 0.8 : 0.4, motion: S.o.motion, foe: { x: SPOT[0] - 200, y: SPOT[1] + 20 } })) }); s.frozen = true; s.run(20); scenes.push(s); }
  const set = () => {
    for (const s of [big, zoom]) { Object.assign(s.o.figs[0], { who: st.who, act: st.act, build: st.build || null, aim: st.act === 'run' ? undefined : 0.35, charge: s === big && st.who === 'deputy' ? 1 : undefined }); s.reset(); }
    for (const s of scenes) s.o.motion = st.motion; for (const s of [big, traps, duel]) { s.o.lantern = st.dim ? 95 : 230; s.o.dark = st.dim; }
    $('poses').innerHTML = POSES[st.who].map(([v, n]) => `<button data-set="act" value="${v}">${n}</button>`).join(''); for (const b of document.querySelectorAll('button[data-set]')) b.setAttribute('aria-pressed', String(st[b.dataset.set] === b.value)); for (const s of [big, zoom]) s.run(st.act === 'idle' ? 60 : 1);
  };
  document.addEventListener('click', (e) => { const b = e.target.closest('button[data-set]'); if (!b) return; st[b.dataset.set] = b.value; if (b.dataset.set === 'who') st.act = 'idle'; set(); });
  $('calm').checked = !st.motion; $('calm').onchange = (e) => { st.motion = !e.target.checked; set(); }; $('dim').onchange = (e) => { st.dim = e.target.checked; set(); }; $('squint').onchange = (e) => document.body.classList.toggle('sq', e.target.checked);
  $('hush').onclick = traps.hush; $('six').onclick = traps.fill; const button = $('press'); button.onclick = duel.press; duel.D.say = (p) => { button.textContent = { ready: 'Call the duel', call: 'Wait for it', ring: 'DRAW', clean: 'One enemy beaten', early: 'Too soon', late: 'Too slow' }[p]; }; $('foe').onchange = (e) => { duel.foe(+e.target.value); duel.D.say('ready'); };
  let found = 5; const who = mountWho($('who'), { list: listFor(found), tonight: 'archivist', safe: NOTCH, onPick: (id) => say(`Picked: ${WHO[id].name}`), onStart: (id) => say(`Starts the night as ${WHO[id].name}`), onBack: () => say('Back to the bookshelf') }); function say(m) { $('said').textContent = m; }
  $('found').onchange = (e) => { found = +e.target.value; who.update(listFor(found)); }; $('size').onchange = (e) => { const [w, h] = e.target.value.split('x'); $('who').parentElement.style.cssText = `width:${w}px;height:${h}px`; who.paint(); };
  set(); runScenes(scenes); for (const id of ['big', 'traps', 'duel']) { const ph = $(id).parentElement; ph.scrollLeft = (ph.scrollWidth - ph.clientWidth) / 2; }
  globalThis.__page = { scenes, traps, duel, who, listFor, NOTCH, L, mountWho, drawWho, make: (cv, o) => makeScene(cv, bg, o), duelToy: (cv, m, sc) => duelToy(cv, bg, m, sc), poseOf, makeCourier };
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
.phone{overflow-x:auto}.play{width:844px;height:390px;border-radius:10px;margin-inline:auto;touch-action:manipulation}#zoom{width:100%;max-width:844px;height:260px;border-radius:10px;margin:12px auto 0}
.row{display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;margin-top:12px}
main>.row button,#poses button,select{min-height:44px;padding:0 16px;border:2px solid #6d5fa0;border-radius:8px;background:#251a42;color:inherit;font:700 16px 'Atkinson Hyperlegible',sans-serif;cursor:pointer}
[hidden]{display:none!important}main .row button[aria-pressed=true],main #poses button[aria-pressed=true]{background:#f3ead2;border-color:#f3ead2;color:#171029}button:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid #7bd88f;outline-offset:2px}
label{display:inline-flex;align-items:center;gap:8px;min-height:44px;margin-right:12px}input{width:20px;height:20px;accent-color:#f3ead2}
.poses{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}.poses canvas{width:100%;height:160px;border-radius:6px 6px 0 0}.poses canvas[data-size=phone]{height:124px;margin-top:2px;border-radius:0 0 6px 6px}
.stage{position:relative;margin:auto;border-radius:12px;overflow:hidden;border:2px solid #54478a}.sq canvas,.sq #who{filter:blur(4px)}
</style>`;
const LOOKS = (js) => `${HEAD('Archivist and Deputy looks', 'Three moving art directions each for an archivist librarian who lays traps and a deputy librarian who calls duels, for a night library arcade game. Shown large and at phone size, lit and dim, beside the current characters. Dark illustrated comparison page for choosing A, B or C.')}
<main>
<h1>The Archivist and the Deputy: three looks each</h1>
<p>All of them move. The small pictures are real phone size. From the left: today’s librarian, the Cat, the new one, the Janitor, and the enemy it must not be mistaken for. Reply with two letters to change a pick.</p>
${Object.entries(DIRS).map(([k, l]) => `<h2>${k === 'archivist' ? 'The Archivist' : 'The Deputy'}</h2>
<p>${k === 'archivist' ? '<b>My pick is A.</b> The two big pale glasses are the first thing you see in the dark, and the pointed hood is a shape nobody else has. Laying a trap and setting it off are shown on A only.' : '<b>My pick is A.</b> A white hat on the player’s side, the gunslingers’ are orange, and the two hip books say what gets drawn. The call, stare and draw are shown on A only.'}</p>
<div class="g dirs">${l.map(([a, w, n, d]) => `<figure><canvas data-who="${w}" data-mode="big" style="height:230px"></canvas><div class="sm"><div><canvas data-who="${w}" data-mode="lit" style="height:124px"></canvas><figcaption>Phone size, lit</figcaption></div><div><canvas data-who="${w}" data-mode="dim" style="height:124px"></canvas><figcaption>Phone size, dim</figcaption></div></div><h3 style="margin-top:10px">${a}. ${n}${a === 'A' ? '<span class="pick">Pick</span>' : ''}</h3><p>${d}</p></figure>`).join('')}</div>`).join('\n')}
</main>
<script type="module">${js}</script>
`;
const btn = (set, v, n) => `<button data-set="${set}" value="${v}">${n}</button>`;
const PREVIEW = (js) => `${HEAD('Archivist and Deputy preview', 'Every pose of the archivist and deputy librarians for a night library arcade game, on buttons, in a moving room at real phone size. Includes traps to lay and set off, a small playable duel, build costumes, the character choice screen, and reduced motion, dim light and blur switches. Dark illustrated page.')}
<style>${SHELF_CSS}#who{position:absolute;inset:0}</style>
<main>
<h1>The Archivist and the Deputy, every pose</h1>
<div class="row">${btn('who', 'archivist', 'The Archivist')}${btn('who', 'deputy', 'The Deputy')}</div>
<div class="phone" style="margin-top:12px"><canvas id="big" class="play"></canvas></div>
<canvas id="zoom"></canvas>
<div class="row" id="poses"></div>
<div class="row"><span>Level 3 costume</span>${btn('build', '', 'None')}${btn('build', 'ink', 'Ink')}${btn('build', 'zap', 'Zap')}${btn('build', 'crit', 'Crit')}</div>
<div class="row"><label><input type="checkbox" id="calm">Reduced motion</label><label><input type="checkbox" id="dim">Dim room</label><label><input type="checkbox" id="squint">Squint (blur)</label></div>
<h2>Play with the traps</h2>
<p>Tap the floor: the Archivist walks there and lays one, up to six. SHHH! sets off all of them at once.</p>
<div class="phone"><canvas id="traps" class="play"></canvas></div>
<div class="row"><button id="hush">SHHH!</button><button id="six">Fill to six</button></div>
<h2>Play the small duel</h2>
<p>Call it, watch the hand, and draw when the ring turns thick and white. Only the enemy marked YOU! is beaten. The speeds here are placeholders.</p>
<div class="phone"><canvas id="duel" class="play"></canvas></div>
<div class="row"><button id="press">Call the duel</button><label>Against <select id="foe"><option value="0">Dust bunny</option><option value="1">Overdue notice</option><option value="2">Patron</option><option value="3">Golem</option></select></label></div>
<h2>Who works tonight</h2>
<p>Tap it as in the game. Hearts for the new two are my guess, for the rules to set. <span id="said" role="status"></span></p>
<div class="row" style="margin-bottom:12px"><label>Found <select id="found"><option value="5">All five</option><option value="4">All but the Deputy</option><option value="3">The first three</option></select></label><select id="size" aria-label="Screen size"><option value="844x390">iPhone 844 × 390</option><option value="667x331">Small phone 667 × 331</option><option value="1180x820">iPad 1180 × 820</option></select></div>
<div class="phone"><div class="stage" style="width:844px;height:390px"><div id="who"></div></div></div>
<h2>Costumes on both</h2>
<div class="g">${L.NEW_WHO.flatMap((w) => ['ink', 'zap', 'crit'].map((b) => `<figure><canvas data-fit="${w}-${b}" style="height:190px"></canvas><div class="cap">${b[0].toUpperCase() + b.slice(1)}, scale ${L.FIT[w][b].scale}${L.FIT[w][b].x ? `, ${L.FIT[w][b].x} forward` : ''}</div></figure>`)).join('')}</div>
<h2>All poses side by side</h2>
<p>Large above, real phone size below.</p>
${Object.entries(POSES).map(([w, l]) => `<h3 style="margin:14px 0 8px">${w === 'archivist' ? 'The Archivist' : 'The Deputy'}</h3><div class="poses">${l.map(([a, n]) => `<figure><canvas data-pose="${w}|${a}"></canvas><canvas data-pose="${w}|${a}" data-size="phone"></canvas><div class="cap">${n}</div></figure>`).join('')}</div>`).join('')}
<h3 style="margin:18px 0 8px">The trap: lit above, phone size in the dark below</h3><div class="poses">${[['lay', 0.5, 'Being laid'], ['armed', 0, 'Armed'], ['burst', 0.35, 'Set off'], ['gone', 0.3, 'Gone']].map(([s, k, n]) => `<figure><canvas data-trap="${s}|${k}"></canvas><canvas data-trap="${s}|${k}" data-size="phone"></canvas><div class="cap">${n}</div></figure>`).join('')}</div>
<h3 style="margin:18px 0 8px">Any monster in a duel</h3><div class="poses">${[['bunny', 'called', 'Called out'], ['bunny', 'stare', 'Stare'], ['notice', 'twitch', 'Hand moves: draw now'], ['patron', 'bluff', 'Bluff'], ['golem', 'stare', 'Stare, a big one'], ['patron', 'draw', 'Draws'], ['notice', 'beaten', 'Beaten']].map(([e, s, n]) => `<figure><canvas data-duelist="${e}|${s}"></canvas><div class="cap">${n}</div></figure>`).join('')}</div>
</main>
<script type="module">${js}</script>
`;
async function main() {
  const { writeFileSync, mkdirSync } = await import('node:fs'), { resolve, join } = await import('node:path'), { spawn } = await import('node:child_process');
  const { build } = await import('esbuild'), { chromium, devices } = await import('playwright');
  const root = resolve(new URL('../..', import.meta.url).pathname), out = join(root, 'art-shots/librarians-2'), shots = process.argv.includes('--shots'); mkdirSync(out, { recursive: true });
  const srv = spawn('node', [join(root, 'scripts/serve.mjs')], { env: { ...process.env, PORT: '5192' } }), browser = await chromium.launch();
  try {
    const url = await new Promise((ok, no) => { srv.stdout.on('data', (d) => { const m = /http:\/\/\S+/.exec(String(d)); if (m) ok(m[0]); }); srv.on('exit', () => no(new Error('scripts/serve.mjs did not start'))); });
    const game = await (await browser.newContext(devices['iPhone 13 landscape'])).newPage(); await game.goto(`${url}/?debug=1`); await game.waitForFunction(() => globalThis.__overdue);
    await game.evaluate(() => __overdue.startRun('story', 1)); await game.waitForFunction(() => __overdue.bg && __overdue.W === 1320);
    const bg = await game.evaluate(() => { const c = document.createElement('canvas'); c.width = 1980; c.height = 900; c.getContext('2d').drawImage(__overdue.bg, 0, 0, 1980, 900); return c.toDataURL('image/jpeg', 0.8); });
    const js = async (page) => (await build({ entryPoints: [new URL(import.meta.url).pathname], bundle: true, format: 'esm', minify: true, write: false, external: ['node:*', 'esbuild', 'playwright'], define: { ROOM_BG: JSON.stringify(bg), PAGE: JSON.stringify(page) } })).outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
    const errors = [], open = async (name, vw = 1240, vh = 900) => { const p = await browser.newPage({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2 }); p.on('pageerror', (e) => errors.push(String(e))); await p.goto(`file://${join(out, name)}`, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => globalThis.__page); return p; };
    writeFileSync(join(out, 'looks.html'), LOOKS(await js('looks'))); writeFileSync(join(out, 'preview.html'), PREVIEW(await js('preview')));
    if (shots) {
      const l = await open('looks.html'); await l.screenshot({ path: join(out, 'looks.png'), fullPage: true }); await l.close();
      const p = await open('preview.html'); await p.evaluate(() => { globalThis.__stop = true; }); await p.screenshot({ path: join(out, 'preview.png'), fullPage: true });
      await Promise.all([['844x390', 844, 390], ['667x331', 667, 331], ['ipad', 1180, 820]].map(async ([size, w, h]) => {
        const p = await open('preview.html');
        const save = async (name) => { const f = join(out, `${name}-${size}`); await p.locator('#shot').screenshot({ path: `${f}.png` }); await p.evaluate(() => { document.getElementById('shot').style.filter = 'blur(4px)'; }); await p.locator('#shot').screenshot({ path: `${f}-squint.png` }); await p.evaluate(() => { document.getElementById('shot').style.filter = ''; }); };
        await p.evaluate(([w, h]) => { globalThis.__stop = true; document.body.innerHTML = `<style>body{padding:0!important}</style><div id="shot" style="position:relative;width:${w}px;height:${h}px;overflow:hidden"></div>`; }, [w, h]);
        const six = (state, k) => SIX.map(([x, y]) => ({ x, y, state, k, hold: true }));
        for (const [name, who, act, extra, more] of [['archivist-walk', 'archivist', 'run', {}, { traps: six('armed', 0) }], ['archivist-dark', 'archivist', 'idle', {}, { traps: six('armed', 0), dark: true, lantern: 95 }], ['archivist-lay', 'archivist', 'lay', { at: 0.5 }, { traps: [{ x: 692, y: 311, state: 'lay', k: 0.5 }, ...six('armed', 0).slice(0, 4)] }], ['archivist-burst', 'archivist', 'shush', { at: 0.4 }, { traps: six('burst', 0.4) }], ['deputy-ready', 'deputy', 'idle', { charge: 1 }, {}], ['deputy-dark', 'deputy', 'run', { charge: 0.5 }, { dark: true, lantern: 95 }], ['archivist-trapped', 'archivist', 'trapped', {}, {}], ['deputy-trapped', 'deputy', 'trapped', {}, {}]]) {
          await p.evaluate(([w, h, who, act, extra, more, foes, warn, things]) => { const d = document.getElementById('shot'), cv = document.createElement('canvas'); d.innerHTML = ''; cv.style.cssText = `width:${w}px;height:${h}px;border-radius:0`; d.append(cv); const s = __page.make(cv, { view: [660, 300], scale: Math.min(w / 1320, h / 600), motion: true, foes, warn, things, figs: [{ who, act, x: 660, y: 300, aim: act === 'run' ? undefined : 0.35, roam: 60, hold: true, ...extra }] }); s.run(9); s.traps = more.traps || []; Object.assign(s.o, more); s.draw(); }, [w, h, who, act, extra, more, CROWD, WARN, THINGS]);
          await save(name);
        }
        for (const [name, phase, foe, wait] of [['duel-called', 'call', 0, 40], ['duel-stare', 'ring', 0, 24], ['duel-now', 'ring', 1, 145], ['duel-shot', 'clean', 2, 9], ['duel-clean', 'clean', 2, 30]]) {
          await p.evaluate(([w, h, phase, foe, wait]) => { const d = document.getElementById('shot'), cv = document.createElement('canvas'); d.innerHTML = ''; cv.style.cssText = `width:${w}px;height:${h}px;border-radius:0`; d.append(cv); const s = __page.duelToy(cv, true, Math.min(w / 1320, h / 600)); s.foe(foe); s.go(phase); s.run(wait); }, [w, h, phase, foe, wait]); await save(name);
        }
        for (const [name, found, tonight] of [['who-archivist', 5, 'archivist'], ['who-deputy', 5, 'deputy'], ['who-locked', 3, 'deputy']]) { await p.evaluate(([found, tonight, pad]) => { const d = document.getElementById('shot'); d.innerHTML = '<div id="who"></div>'; __page.mountWho(d.firstChild, { tonight, safe: pad ? {} : __page.NOTCH, dpr: 2, list: __page.listFor(found) }); }, [found, tonight, size === 'ipad']); await save(name); }
        await p.close();
      }));
      const cost = await p.evaluate(() => {   // script + paint of one figure on a 2x phone canvas, 40 at a time
        const { L, poseOf, makeCourier } = __page, c = document.createElement('canvas'); c.width = 1688; c.height = 780; const g = c.getContext('2d'); g.scale(1.28, 1.28); const pose = poseOf(makeCourier(), 0.35, true), res = {}, S = { motion: true, t: 1 };
        const each = { archivist: (q) => L.drawLibrarian(g, 'archivist', q, pose, 0, false, 1.3, S), 'cat, to compare': (q) => L.drawLibrarian(g, 'cat', q, pose, 0, false, 1.3, S), deputy: (q) => L.drawLibrarian(g, 'deputy', q, pose, 0, false, 1.3, S), 'armed trap': (q) => { L.drawTrap(g, q, 1, true); L.drawTrapTop(g, q, 1, true); }, 'trap burst': (q) => { const b = { ...q, state: 'burst', k: 0.4 }; L.drawTrap(g, b, 1, true); L.drawTrapTop(g, b, 1, true); }, duelist: (q) => L.drawDuelist(g, { ...q, r: 13 }, { foe: { x: 0, y: 0 }, t: 1 }) };
        for (const [n, draw] of Object.entries(each)) { const f = () => { for (let i = 0; i < 40; i++) draw({ x: 40 + (i % 10) * 120, y: 60 + Math.floor(i / 10) * 140 }); }; f(); g.getImageData(0, 0, 1, 1); const t = performance.now(); for (let i = 0; i < 40; i++) f(); g.getImageData(0, 0, 1, 1); res[n] = +((performance.now() - t) / 1600).toFixed(3); } return res;
      });
      console.log('ms each per frame (software paint):', cost);
    }
    console.log(`Wrote ${out}`, errors.length ? errors : 'no page errors'); if (errors.length) process.exitCode = 1;
  } finally { await browser.close(); srv.kill(); }
}
if (!globalThis.document && process.argv[1]?.endsWith('librarians-2-preview.mjs')) await main();
