// The Horror art preview (dev only). One file, two halves: Node builds the page and takes screenshots, the browser half draws it.
//   node scripts/art/horror-preview.mjs                 # writes art-shots/horror/looks.html and preview.html (single files, gitignored)
//   node scripts/art/horror-preview.mjs --shots         # ...and screenshots, normal and squinted, at 844x390 and 667x331
import * as H from '../../src/art/horror.js';
import { THEMES, plankL } from '../../src/themes.js';
import { Rng, hashString } from '../../src/util.js';
import { TAU, INK, LIGHT, spr, white, toon, tEll, tBox, tPoly, fillEll, stroke, eyeWhite, pupilSprite, dark, light } from '../../src/toon.js';
import { makeCourier, stepCourier, poseOf } from '../../src/courier-motion.js';
import { drawCourier } from '../../src/courier-art.js';

const IN_BROWSER = typeof window !== 'undefined';

// ======================================================================
// Browser half: a room lit exactly like the game's (numbers copied from render.js: 0.8 dark, 170 px lamp pools, 230 px lantern)
// ======================================================================
const SCALE = 844 / 1470, VS = 1.2;   // story rooms on an 844x390 phone, and the 20% bigger enemies there
const $ = (s, r = document) => r.querySelector(s);
const reduced = () => $('#still')?.checked;
const put = (ctx, c, x = 0, y = 0, s = 1) => ctx.drawImage(c, x - c.half * s, y - c.half * s, c.half * 2 * s, c.half * 2 * s);

function buildRoom(W, Ht, theme, hue, rug, shelves, lamps, seed = 'horror') {
  const c = document.createElement('canvas'); c.width = W * 2; c.height = Ht * 2;
  const g = c.getContext('2d'); g.scale(2, 2);
  const r = new Rng(hashString(seed)), sat = hue < 10 || hue > 60 ? 18 : 35, ph = 18;
  for (let y = 0; y < Ht; y += ph) { let x = -r.int(0, 120); while (x < W) { const len = r.int(90, 210); g.fillStyle = `hsl(${hue} ${sat}% ${plankL(r.int(16, 23))}%)`; g.fillRect(x, y, len, ph); g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, len, ph); x += len; } }
  if (rug) { const [x, y, w, h, col] = rug; g.fillStyle = col; g.fillRect(x, y, w, h); g.strokeStyle = theme.floor.rugLine || '#c9a227'; g.lineWidth = 3; g.strokeRect(x + 6, y + 6, w - 12, h - 12); }
  const sh = theme.shelf;
  for (const [x, y, w, h] of shelves) {
    g.save(); g.shadowColor = 'rgba(0,0,0,0.75)'; g.shadowBlur = 32; g.shadowOffsetX = 10; g.shadowOffsetY = 18; g.fillStyle = sh.shadow; g.fillRect(x, y, w, h); g.restore();
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x + 6, y + 6, w, h); g.fillStyle = sh.body; g.fillRect(x, y, w, h); g.fillStyle = sh.top; g.fillRect(x, y, w, 3);
    g.fillStyle = sh.face; g.fillRect(x, y + h - 7, w, 7); g.fillStyle = sh.faceLine; g.fillRect(x, y + h - 7, w, 1); g.fillStyle = sh.inside; g.fillRect(x + 3, y + 3, w - 6, h - 10);
    const hz = w >= h, len = hz ? w : h - 7, across = hz ? h - 10 : w - 6; let p = 8;
    while (p < len - 10) { const th = r.int(4, 8), de = across - r.int(0, 5); if (r.chance(0.07)) { p += 5; continue; } g.fillStyle = r.pick(theme.books); if (hz) { g.fillRect(x + p, y + 3 + across - de, th - 1, de); g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(x + p, y + 5 + across - de, th - 1, 1.5); } else { g.fillRect(x + 3 + across - de, y + p, de, th - 1); g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(x + 5 + across - de, y + p, 1.5, th - 1); } p += th; }
    g.strokeStyle = sh.rim; g.lineWidth = 1.5; g.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
  }
  for (const [x, y] of lamps) { const L = theme.lamp; const ha = g.createRadialGradient(x, y, 0, x, y, 30); ha.addColorStop(0, L.halo); ha.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = ha; g.fillRect(x - 30, y - 30, 60, 60); g.strokeStyle = L.base; g.lineWidth = 1.5; g.fillStyle = L.brass; for (const q of [[-8, -19, 16, 8], [-12, -7, 24, 5]]) { g.beginPath(); g.rect(x + q[0], y + q[1], q[2], q[3]); g.fill(); g.stroke(); } g.fillRect(x - 2, y - 11, 4, 4); g.fillStyle = L.bulb; g.beginPath(); g.ellipse(x, y - 0.5, 9, 2.2, 0, 0, TAU); g.fill(); }
  g.strokeStyle = theme.wall; g.lineWidth = 10; g.strokeRect(0, 0, W, Ht);
  return c;
}
let punch = null; const glows = {};
function radial(col, mid) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, col); if (mid) q.addColorStop(0.5, mid); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return c; }
function lightRoom(ctx, R, px, py, time) {
  punch ||= radial('rgba(255,255,255,1)', 'rgba(255,255,255,0.55)');
  const c = R.lc ||= document.createElement('canvas'); if (c.width !== R.W >> 1) { c.width = R.W >> 1; c.height = R.H >> 1; }
  const g = c.getContext('2d'); g.globalCompositeOperation = 'copy'; g.globalAlpha = 0.8; g.fillStyle = 'rgb(6,4,18)'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'destination-out';
  const L = (x, y, r, a) => { g.globalAlpha = a; g.drawImage(punch, (x - r) / 2, (y - r) / 2, r, r); };
  for (const [x, y] of R.lamps) L(x, y, 170 + Math.sin(time * 3 + x) * 4, 0.8);
  if (px !== null) L(px, py, 230, 1);
  g.globalAlpha = 1; ctx.drawImage(c, 0, 0, R.W, R.H);
  const col = R.theme.lamp.glow, G = glows[col] ||= radial(col); ctx.globalCompositeOperation = 'lighter';
  for (const [x, y] of R.lamps) { ctx.globalAlpha = 0.5; ctx.drawImage(G, x - 90, y - 90, 180, 180); ctx.globalAlpha = 0.22; ctx.drawImage(G, x - 42, y - 42, 84, 84); }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
const heroes = new WeakMap();
function hero(ctx, key, x, y, aim, dt) {
  let m = heroes.get(key); if (!m) heroes.set(key, m = makeCourier());
  stepCourier(m, dt, { x, y, vx: 0, vy: 0, aim }, !reduced());
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x, y + 12, 23, 10, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(243,230,200,0.65)'; ctx.lineWidth = 2.5; ctx.stroke();
  drawCourier(ctx, { x, y }, poseOf(m, aim, !reduced()), 0, false, 1.3);
}

// ---------------------------------------------------------------- the two looks that are not in src/art/horror.js
const WL = [Math.cos(LIGHT), Math.sin(LIGHT)];
const eyesAt = (ctx, e, env, pts, r, lid) => { const a = Math.atan2(env.look.y - e.y + 60, env.look.x - e.x), hot = ['hunt', 'reach', 'strike'].includes(e.state); for (const [x, y] of pts) if (!lid) put(ctx, pupilSprite(r, hot ? '#e01838' : INK), x + Math.cos(a) * 2, y + Math.sin(a) * 2); };
const LEAN = { hunt: 0.26, strike: 0.42, reach: -0.18, listen: 0.05, notice: -0.05 };
const ARM = { wander: [0.12, -0.12], listen: [2.5, -0.1], notice: [1.6, -0.3], hunt: [1.3, 1], reach: [2.6, -2.5], strike: [1.15, 0.95], lost: [1.9, -1.9] };
const sheet = (i) => spr(`lb|sheet${i}`, 24, (g) => { tPoly(g, i % 2 ? [[-13, -6], [13, -9], [13, 5], [-13, 8]] : [[-13, -9], [13, -6], [13, 8], [-13, 5]], i % 2 ? '#e8a3a0' : '#ffd8d0', WL, 3.6); for (const y of [-2, 2]) stroke(g, [[-9, y], [6, y]], 'rgba(150,40,60,0.45)', 1); });
const card = (shut, glow) => spr(`lb|card${+shut}${+glow}`, 28, (g) => {
  if (!glow) { tPoly(g, [[-15, -20], [10, -20], [16, -14], [16, 15], [-15, 15]], '#ffe6de', WL); stroke(g, [[-10, -14], [6, -14]], '#d0405a', 1.6); g.fillStyle = INK; g.fillRect(-11, 6, 23, 2.6); for (const y of [11]) g.fillRect(-11, y, 13, 1.6); }
  for (const x of [-6, 8]) if (shut) stroke(g, [[x - 4, -3], [x + 4, -3]], INK, 2.4); else eyeWhite(g, x, -4, 5);
});
const strip = () => spr('lb|strip', 44, (g) => { tPoly(g, [[-4, 0], [4, 0], [3, 14], [6, 28], [-4, 26], [-6, 13]], '#ffc2bc', WL, 3.4); for (const x of [-4, 0, 4]) stroke(g, [[x, 26], [x * 1.6, 37]], INK, 5), stroke(g, [[x, 26], [x * 1.6, 37]], '#ffd8d0', 2.6); });
function paperShade(ctx, e, env, tell) {
  const s = e.r / 16, d = Math.cos(e.facing) < 0 ? -1 : 1, t = env.motion ? env.time : 0, shut = e.state === 'listen', A = ARM[e.state] || ARM.wander;
  if (!tell) { ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.beginPath(); ctx.ellipse(e.x, e.y + 14 * s, 19 * s, 6 * s, 0, 0, TAU); ctx.fill(); }
  ctx.save(); ctx.translate(e.x, e.y + 13 * s); ctx.scale(s * d, s); ctx.rotate((LEAN[e.state] || 0));
  const sway = (i) => Math.sin(t * (e.state === 'hunt' ? 9 : 2.6) + i * 0.8) * (e.state === 'hunt' ? 4 : 2.4);
  if (!tell) { for (let i = 0; i < 6; i++) { if (i === 4) { ctx.save(); ctx.translate(sway(4) - 9, -52); ctx.rotate(-A[1]); put(ctx, strip()); ctx.restore(); } put(ctx, sheet(i), sway(i), -4 - i * 10.5); } ctx.save(); ctx.translate(sway(4) + 9, -52); ctx.rotate(-A[0]); put(ctx, strip()); ctx.restore(); }
  ctx.translate(sway(6), -76 - (e.state === 'notice' ? 8 : 0)); ctx.rotate(shut ? 0.4 : 0.05); put(ctx, card(shut, tell)); eyesAt(ctx, e, env, [[-6 , -4], [8, -4]], 5, shut); ctx.restore();
}
const cloak = () => spr('lc|cloak', 56, (g) => { toon(g, (q) => { q.moveTo(0, -46); q.bezierCurveTo(20, -46, 17, -22, 19, 0); q.quadraticCurveTo(22, 26, 28, 44); q.quadraticCurveTo(22, 36, 18, 46); q.quadraticCurveTo(13, 36, 8, 49); q.quadraticCurveTo(3, 37, -3, 47); q.quadraticCurveTo(-9, 36, -14, 48); q.quadraticCurveTo(-19, 36, -28, 43); q.quadraticCurveTo(-20, 22, -19, 0); q.bezierCurveTo(-17, -22, -20, -46, 0, -46); q.closePath(); }, '#cc3a58', { cx: 0, cy: 0, rx: 25, ry: 48 }, WL); fillEll(g, 2, -26, 14, 16, '#3a0a1c'); });
const mask = (shut, glow) => spr(`lc|mask${+shut}${+glow}`, 22, (g) => { if (!glow) { tEll(g, 0, 0, 11, 13.5, '#fff0ea', WL); } for (const x of [-4.6, 5.4]) if (shut) stroke(g, [[x - 3.4, -2], [x + 3.4, -2]], INK, 2.4); else { eyeWhite(g, x, -2, 4.4); } if (!glow) for (const x of [-4.6, 5.4]) stroke(g, [[x, 5], [x, 9]], '#e0405a', 1.6); });
const inkArm = () => spr('lc|arm', 48, (g) => { toon(g, (q) => { q.moveTo(-3, 0); q.lineTo(3, 0); q.quadraticCurveTo(4, 14, 9, 27); q.lineTo(-9, 26); q.quadraticCurveTo(-4, 14, -3, 0); }, '#a82c4a', { cx: 0, cy: 14, rx: 8, ry: 14 }, WL); for (const x of [-5, 0, 5]) stroke(g, [[x, 27], [x * 1.4, 41]], INK, 6), stroke(g, [[x, 27], [x * 1.4, 41]], '#fff0ea', 3); });
function inkCloak(ctx, e, env, tell) {
  const s = e.r / 16, d = Math.cos(e.facing) < 0 ? -1 : 1, t = env.motion ? env.time : 0, shut = e.state === 'listen', A = ARM[e.state] || ARM.wander;
  if (!tell) { ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.beginPath(); ctx.ellipse(e.x, e.y + 14 * s, 26 * s, 7 * s, 0, 0, TAU); ctx.fill(); }
  ctx.save(); ctx.translate(e.x, e.y + 11 * s); ctx.scale(s * d, s); ctx.rotate((LEAN[e.state] || 0) + Math.sin(t * 2) * 0.03); ctx.scale(1 + Math.sin(t * 5) * 0.03, 1 + (e.state === 'notice' ? 0.12 : 0));
  if (!tell) { ctx.save(); ctx.translate(-10, -62); ctx.rotate(-A[1]); put(ctx, inkArm()); ctx.restore(); put(ctx, cloak(), 0, -46); }
  ctx.save(); ctx.translate(2, -72); ctx.rotate(shut ? 0.4 : 0); put(ctx, mask(shut, tell)); eyesAt(ctx, e, env, [[-4.6, -2], [5.4, -2]], 4.4, shut); ctx.restore();
  if (!tell) { ctx.save(); ctx.translate(10, -62); ctx.rotate(-A[0]); put(ctx, inkArm()); ctx.restore(); }
  ctx.restore();
}
const mouthB = (n) => spr(`lb|m${n}`, 34, (g) => { const w = 14 + n * 4, h = 8 + n * 3; tPoly(g, [[-w, -h], [-w * 0.5, -h - 3], [0, -h + 1], [w * 0.6, -h - 3], [w, -h], [w + 2, h], [w * 0.4, h + 3], [-w * 0.2, h - 1], [-w - 1, h + 2]], '#ffd8d0', WL); fillEll(g, 0, 0, w * 0.72, h * 0.62, '#c9243e'); fillEll(g, 0, 0, w * 0.55, 1 + n * 2, '#3a0d12'); if (n) { g.fillStyle = '#fff'; g.fillRect(-w * 0.4, -n * 2, w * 0.8, n * 1.4); } });
const mouthC = (n) => spr(`lc|m${n}`, 38, (g) => { const r = 12 + n * 4; toon(g, (q) => { for (let i = 0; i <= 12; i++) { const a = (i / 12) * TAU, k = i % 2 ? 1.18 : 0.94; q.lineTo(Math.cos(a) * r * k, Math.sin(a) * r * k); } q.closePath(); }, '#cc3a58', { cx: 0, cy: 0, rx: r, ry: r }, WL); g.fillStyle = '#fff0ea'; g.beginPath(); g.arc(0, -r * 0.1, r * 0.7, 0.1, Math.PI - 0.1); g.closePath(); g.fill(); for (let i = -2; i < 3; i++) stroke(g, [[i * r * 0.24, 0], [i * r * 0.2, r * 0.55]], '#3a0a1c', 1.4); });
const floaty = (fn) => (ctx, e, env) => { const n = Math.max(0, ['idle', 'fill1', 'fill2', 'fill3', 'shout'].indexOf(e.state)); ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.beginPath(); ctx.ellipse(e.x, e.y + 16, 13, 4, 0, 0, TAU); ctx.fill(); put(ctx, fn(Math.min(3, n)), e.x, e.y - 16 + (env.motion ? Math.sin(env.time * 2.6) * 2.5 : 0), e.r / 14 * (n === 4 ? 1.3 : 1)); };

const LOOKS = [
  { id: 'A', name: 'The Last Shift', theme: H.HORROR_THEME, hue: H.HORROR_WING.floorHue, quiet: H.drawQuietOne, tell: H.drawQuietTell, mouth: H.drawWhisperer },
  { id: 'B', name: 'The Paper Shade', theme: THEMES[1], hue: 32, quiet: (c, e, v) => paperShade(c, e, v, false), tell: (c, e, v) => paperShade(c, e, v, true), mouth: floaty(mouthB) },
  { id: 'C', name: 'The Ink Cloak', theme: { ...H.HORROR_THEME, books: THEMES[2].books, shelf: THEMES[2].shelf, lamp: { ...THEMES[2].lamp, bulb: '#dbe8ff', glow: 'rgba(130,170,240,0.55)' } }, hue: 212, quiet: (c, e, v) => inkCloak(c, e, v, false), tell: (c, e, v) => inkCloak(c, e, v, true), mouth: floaty(mouthC) },
];
const LOOP = [['wander', 4], ['listen', 2], ['notice', 1.1], ['hunt', 1.8], ['reach', 0.8], ['strike', 0.35], ['lost', 2]], LOOP_T = LOOP.reduce((a, b) => a + b[1], 0);
const MOUTH = [['idle', 2], ['fill1', 1.6], ['fill2', 1.6], ['fill3', 1.6], ['shout', 0.9]], MOUTH_T = MOUTH.reduce((a, b) => a + b[1], 0);
function at(loop, total, time) { let t = time % total; for (let i = 0; i < loop.length; i++) { if (t < loop[i][1]) return { state: loop[i][0], t, k: t / loop[i][1], prev: loop[(i + loop.length - 1) % loop.length][0] }; t -= loop[i][1]; } return { state: loop[0][0], t: 0, k: 0 }; }

/** A canvas showing `W` x `Ht` world px at the phone's own scale (times `zoom`), and a frame function. */
function stage(cv, W, Ht, zoom) { const dpr = Math.max(2, Math.min(3, window.devicePixelRatio || 1)); cv.style.width = `${W * SCALE * zoom}px`; cv.width = Math.round(W * SCALE * zoom * dpr); cv.height = Math.round(Ht * SCALE * zoom * dpr); cv.style.aspectRatio = `${W} / ${Ht}`; const ctx = cv.getContext('2d'); return (fn) => { const s = cv.width / W; ctx.setTransform(s, 0, 0, s, 0, 0); fn(ctx); }; }
const frames = []; let clock = 0, last = 0;
function run() { const step = (now) => { const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; if (window.__hold === undefined) clock += dt; else clock = window.__hold; for (const f of frames) f(clock, dt); requestAnimationFrame(step); }; requestAnimationFrame(step); }

function looksPage() {
  const W = 620, Ht = 340;
  for (const L of LOOKS) for (const dim of [false, true]) {
    const cv = $(`#look-${L.id}-${dim ? 'dim' : 'lit'}`), R = { W, H: Ht, theme: L.theme, lamps: dim ? [] : [[W / 2 + 40, 26]] }, bg = buildRoom(W, Ht, L.theme, L.hue, null, [[5, 5, 200, 60], [5, 65, 50, 150], [420, 290, 195, 50]], R.lamps);
    const key = {}; let draw = stage(cv, W, Ht, 1);
    $('#zoom').addEventListener('change', () => { draw = stage(cv, W, Ht, $('#zoom').checked ? 2 : 1); });
    frames.push((time, dt) => draw((ctx) => {
      const a = at(LOOP, LOOP_T, time), env = { time, motion: !reduced(), look: { x: 500, y: 200 } }, wt = Math.min(time % LOOP_T, 4) / 4, hunt = Math.max(0, Math.min(1, ((time % LOOP_T) - 7.1) / 1.8));
      const back = Math.max(0, Math.min(1, ((time % LOOP_T) - 11) / 1)), x0 = 120 + 110 * wt, x = (x0 + 190 * hunt) * (1 - back) + 120 * back;
      const e = { ...a, x: dim ? x : x, y: 215, r: 16 * VS, facing: back > 0 && back < 1 ? Math.PI : 0.1, _dir: key.d }, w = { ...at(MOUTH, MOUTH_T, time), x: 330, y: 268, r: 14 * VS, facing: 0 };
      ctx.drawImage(bg, 0, 0, W, Ht); L.mouth(ctx, w, env); L.quiet(ctx, e, env); hero(ctx, key, 510, 205, Math.PI, dt);
      lightRoom(ctx, R, dim ? null : 510, 205, time);
      for (let i = 0; i < 7; i++) { const fx = x - i * 24 - 26; if (fx > 100) H.drawFootprint(ctx, { x: fx, y: 230, angle: 0, side: Math.floor(fx / 24) % 2 ? 1 : -1, k: i / 7 }, env); }
      L.tell(ctx, e, env); if (L.id === 'A') H.drawWhisperTell(ctx, w, env);
      if (!dim) H.drawLampFlicker(ctx, { x: R.lamps[0][0], y: R.lamps[0][1], k: Math.max(0, 1 - Math.abs(x - R.lamps[0][0]) / 220) }, env);
    }));
  }
  run();
}

// ---------------------------------------------------------------- the pose page
const CAST = [
  { id: 'quiet', name: 'The Quiet One', r: 16, up: 60, cell: 170, h: 220, draw: H.drawQuietOne, tell: H.drawQuietTell, states: H.QUIET_STATES, say: 'Wanders, stops to listen, notices, hunts, warns, strikes. Never defeated, only driven back.' },
  { id: 'squeaker', name: 'Squeaker', r: 10, up: 10, cell: 120, h: 110, draw: H.drawSqueaker, tell: H.drawSqueakerTell, states: H.SQUEAKER_STATES, say: 'Step on it or hit it and it tells on you.' },
  { id: 'arm', name: 'Long Arm', r: 11, up: 0, cell: 190, h: 110, dx: -60, draw: H.drawLongArm, tell: H.drawArmTell, states: H.ARM_STATES, say: 'Watch the gaps in the shelves for fingers.' },
  { id: 'whisper', name: 'Whisperer', r: 14, up: 22, cell: 140, h: 160, draw: H.drawWhisperer, tell: H.drawWhisperTell, states: H.WHISPER_STATES, say: 'The mouth The Quiet One lost. One bar, two bars, three bars, shout.' },
  { id: 'mort', name: 'Mort Script', r: 34, up: 36, cell: 250, h: 260, range: 100, draw: H.drawMort, tell: H.drawMortTell, states: H.MORT_STATES, say: 'Your books bounce off him. The one thing he fears is his own creation.' },
];
const DUR = { reach: 0.9, strike: 0.35, warn: 0.9, grab: 0.5, warnQuill: 1, warnCape: 1.1, warnPages: 1.1, quill: 0.5, cape: 0.6, pages: 0.9 };
const LABEL = { reach: 'strike warning', lost: 'lose the trail', rush: 'rush to a sound', driven: 'driven back', wound: 'wound down', fill1: 'filling 1', fill2: 'filling 2', fill3: 'filling 3', warn: 'warning', warnQuill: 'quill warning', warnCape: 'cape warning', warnPages: 'pages warning', quill: 'quill attack', cape: 'cape attack', pages: 'pages attack', untouched: 'untouched by a book', scared: 'frightened' };
const label = (s) => LABEL[s] || s;
/** A pose as the game would hand it over: timed states run and repeat with a short hold. */
const posed = (state, t, prev) => { const d = DUR[state], u = d ? t % (d + 0.5) : t % 6; return { state, t: u, k: d ? Math.min(1, u / d) : undefined, prev }; };
const plain = (W, Ht) => ({ W, H: Ht, theme: H.HORROR_THEME, lamps: [] });
function posesPage() {
  const T = H.HORROR_THEME, hue = H.HORROR_WING.floorHue;
  for (const c of CAST) {
    const n = c.states.length, W = c.cell * n, sheet = $(`#sheet-${c.id}`), bg = buildRoom(W, c.h, T, hue, null, [], []), R = plain(W, c.h), show = stage(sheet, W, c.h, 1);
    const big = $(`#big-${c.id}`), bw = Math.max(c.cell, 250), bh = Math.max(c.h, 170), bbg = buildRoom(bw, bh, T, hue, null, c.id === 'arm' ? [[5, 5, 40, bh - 10]] : [], []), show2 = stage(big, bw, bh, 2.4), sel = { state: c.states[0], prev: null, at: 0 };
    const btns = $(`#btn-${c.id}`); c.states.forEach((s) => { const b = document.createElement('button'); b.textContent = label(s); b.setAttribute('aria-pressed', String(s === sel.state)); b.onclick = () => { sel.prev = sel.state; sel.state = s; sel.at = clock; for (const q of btns.children) q.setAttribute('aria-pressed', String(q === b)); }; btns.append(b); });
    frames.push((time, dt) => {
      const motion = !reduced(), dark = $('#dim').checked, left = $('#left').checked, env = { time, motion };
      show((ctx) => {
        ctx.drawImage(bg, 0, 0, W, c.h);
        const all = c.states.map((s, i) => ({ ...posed(s, time), x: c.cell * (i + 0.5) + (c.dx || 0), y: c.h / 2 + c.up, r: c.r * VS, facing: left ? Math.PI : 0, range: c.range }));
        if (c.id === 'arm') for (const e of all) { e.facing = 0; e.reach = 90; }
        for (const e of all) c.draw(ctx, e, env); if (dark) lightRoom(ctx, R, null, 0, time); for (const e of all) c.tell(ctx, e, env);
      });
      show2((ctx) => {
        ctx.drawImage(bbg, 0, 0, bw, bh); const e = { ...posed(sel.state, time - sel.at, sel.prev), x: c.id === 'arm' ? 45 : bw / 2, y: bh / 2 + c.up, r: c.r * VS, facing: left && c.id !== 'arm' ? Math.PI : 0, range: c.range, reach: 110 };
        c.draw(ctx, e, env); if (dark) lightRoom(ctx, plain(bw, bh), null, 0, time); c.tell(ctx, e, env);
      });
    });
  }
  // the room: a whole phone screen, everything at once
  const W = 1470, Ht = 679, lamps = [[W / 2, 26], [380, 26], [1100, 26], [W / 2, Ht - 26]], shelves = [[180, 120, 60, 200], [180, 120, 260, 60], [1030, 120, 260, 60], [1230, 120, 60, 200], [330, 440, 260, 60], [880, 440, 260, 60], [60, 420, 60, 200], [1350, 420, 60, 200]];
  const R = { W, H: Ht, theme: T, lamps }, bg = buildRoom(W, Ht, T, hue, [636, 286, 198, 108, H.HORROR_WING.rug], shelves, lamps); let show = stage($('#room'), W, Ht, 1); const key = {}, Q = { r: 16 * VS };
  $('#small').addEventListener('change', () => { show = stage($('#room'), W, Ht, $('#small').checked ? 667 / 844 : 1); });
  const path = [[290, 250], [600, 250], [735, 100], [900, 250], [1180, 260], [900, 400], [700, 560], [250, 560], [290, 250]], seg = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1])), total = seg.reduce((a, b) => a + b, 0);
  const along = (d) => { d = ((d % total) + total) % total; for (let i = 0; i < seg.length; i++) { if (d < seg[i]) { const k = d / seg[i], [a, b] = path[i], [u, v] = path[i + 1]; return [a + (u - a) * k, b + (v - b) * k, Math.atan2(v - b, u - a)]; } d -= seg[i]; } return [...path[0], 0]; };
  const SPEED = { wander: 46, hunt: 120, listen: 0, notice: 0, reach: 0, strike: 30, lost: 0 }, SUM = LOOP.reduce((a, [s, d]) => a + SPEED[s] * d, 0);
  const dist = (time) => { let d = Math.floor(time / LOOP_T) * SUM, t = time % LOOP_T; for (const [s, n] of LOOP) { const u = Math.min(t, n); d += SPEED[s] * u; t -= u; if (t <= 0) break; } return d; };
  const cyc = (list, time, each = 1.8) => { const i = Math.floor(time / each); return { ...posed(list[i % list.length], time % each), prev: undefined }; };
  frames.push((time, dt) => show((ctx) => {
    const motion = !reduced(), px = 735, py = 350, env = { time, motion, look: { x: px, y: py } }, D = dist(time), [x, y, a] = along(D), lit = !$('#lights').checked;
    Object.assign(Q, at(LOOP, LOOP_T, time), { x, y, facing: a });
    const S = { ...cyc(H.SQUEAKER_STATES, time), x: 560, y: 400, r: 10 * VS, facing: 0 }, S2 = { ...posed('idle', time), x: 1000, y: 300, r: 10 * VS, facing: Math.PI, seed: 3 }, Wh = { ...cyc(H.WHISPER_STATES, time + 1), x: 930, y: 580, r: 14 * VS, facing: 0 }, Ar = { ...cyc(H.ARM_STATES, time), x: 460, y: 500, r: 11 * VS, facing: Math.PI / 2, reach: 100 }, Ar2 = { ...posed('hidden', time), x: 1230, y: 250, r: 11 * VS, facing: Math.PI }, Mo = { ...cyc(H.MORT_STATES, time, 2.2), x: 1190, y: 580, r: 34 * VS, facing: Math.PI, range: 130 };
    ctx.drawImage(bg, 0, 0, W, Ht);
    H.drawLongArm(ctx, Ar, env); H.drawLongArm(ctx, Ar2, env); H.drawSqueaker(ctx, S, env); H.drawSqueaker(ctx, S2, env); H.drawWhisperer(ctx, Wh, env); H.drawMort(ctx, Mo, env); H.drawQuietOne(ctx, Q, env); hero(ctx, key, px, py, Math.atan2(y - py, x - px), dt);
    if (lit) lightRoom(ctx, R, px, py, time);
    for (let i = Math.floor(D / 26), j = 0; j < 12; j++) { const n = i - j, back = D - n * 26; if (back < 22 || n < 0) continue; const [fx, fy, fa] = along(n * 26); H.drawFootprint(ctx, { x: fx, y: fy + 14, angle: fa, side: n % 2 ? 1 : -1, k: back / 310 }, env); }
    for (const [lx, ly] of lamps) H.drawLampFlicker(ctx, { x: lx, y: ly, k: 1 - Math.hypot(lx - x, ly - y) / 320 }, env);
    H.drawArmTell(ctx, Ar, env); H.drawSqueakerTell(ctx, S, env); H.drawWhisperTell(ctx, Wh, env); H.drawMortTell(ctx, Mo, env); H.drawQuietTell(ctx, Q, env);
  }));
  const pic = (id, w, h, fn) => { const cv = $(id); cv.width = w * 3; cv.height = h * 3; cv.style.width = `${w}px`; const g = cv.getContext('2d'); g.scale(3, 3); fn(g); };
  pic('#shelf', 844, 390, (g) => { g.fillStyle = '#1a1026'; g.fillRect(0, 0, 844, 390); g.fillStyle = '#0c0713'; g.fillRect(24, 60, 796, 252); g.fillStyle = '#4a3420'; g.fillRect(0, 300, 844, 26); g.fillStyle = '#7a5936'; g.fillRect(0, 300, 844, 4); [['#8a5a2b', 200], ['#2f6f77', 216], null, ['#4e6b46', 206], ['#6a6f7a', 212]].forEach((b, i) => { const x = 60 + i * 96; if (!b) return H.drawSpine(g, x, 84, 78, 216); g.fillStyle = b[0]; g.fillRect(x, 300 - b[1], 78, b[1]); g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(x, 300 - b[1], 78, b[1]); }); H.drawCover(g, 600, 62, 168, 235); });
  H.CHAPTERS.forEach((c, i) => pic(`#ch${i}`, 240, 150, (g) => H.drawChapter(g, i, 0, 0, 240, 150)));
  $('#squint').addEventListener('change', (ev) => document.body.classList.toggle('squint', ev.target.checked));
  run();
}
if (IN_BROWSER) { if ($('#look-A-lit')) looksPage(); if ($('#room')) posesPage(); }

// ======================================================================
// Node half
// ======================================================================
const CSS = `:root{color-scheme:dark;--bg:#17102a;--ink:#f3ecff;--mid:#271c45;--gas:#e9f7a8;--dim:#b9aedb}
*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 "Atkinson Hyperlegible",system-ui,sans-serif;overflow-x:clip}
.band{padding-block:clamp(20px,3vw,44px);padding-left:max(4vw,16px,env(safe-area-inset-left,0px));padding-right:max(4vw,16px,env(safe-area-inset-right,0px))}.band.alt{background:var(--mid)}
h1,h2{font-family:"IM Fell English",Georgia,serif;font-weight:400;line-height:1.05;margin:0;text-wrap:balance}h1{font-size:clamp(34px,6vw,52px)}h2{font-size:30px}p{margin:.5em 0;max-width:66ch}
canvas{display:block;max-width:100%;height:auto;background:#05030c;border-radius:6px}.row{display:flex;flex-wrap:wrap;gap:14px;margin-top:14px}figure{margin:0;max-width:100%}figcaption{font-size:14px;color:var(--dim);margin-top:4px}
label.sw{display:inline-flex;align-items:center;gap:10px;min-height:44px;margin-right:22px;cursor:pointer}input[type=checkbox]{width:22px;height:22px;accent-color:var(--gas)}
button{font:inherit;color:var(--ink);background:#3a2c62;border:0;border-radius:8px;min-height:44px;padding:0 14px;cursor:pointer}button[aria-pressed=true]{background:var(--gas);color:#1a1230}button:hover{filter:brightness(1.15)}:focus-visible{outline:3px solid var(--gas);outline-offset:2px}
.btns{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}`;
const FONTS = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible&family=IM+Fell+English&display=swap">';
const head = (title, about) => `<title>${title}</title>\n<meta name="claude:search" content="${about}">\n<meta name="claude:viewport-fit-sides" content="cover">\n${FONTS}\n<style>${CSS}</style>`;
const SAY = {
  A: ['A. The Last Shift', 'A former librarian in your old uniform, faded: your cap, your satchel (empty), sleeves that stopped short of the arms. The mouth is rubbed out. Violet boards, gaslight.'],
  B: ['B. The Paper Shade', 'A tall concertina of overdue cards. The face is a library card with the mouth line blacked out. Brown boards, warm lamps.'],
  C: ['C. The Ink Cloak', 'A dripping red cloak around a white mask. The simplest shape and the most like a classic ghost. Moonlit blue.'],
};
const looksHtml = `${head('Three Horror looks', 'Three moving art directions for The Horror, book 3 of the game Overdue: The Quiet One, the Whisperer and a room corner, each lit and dim at real phone size, with a recommended pick. A picture comparison page.')}
<div class="band"><h1>Who is The Quiet One?</h1><p>Pick: <b>A, The Last Shift</b>. It is the only look that tells the story without a word: they had your job, and your cap.</p>
<p>Each look runs the same loop: wander, listen, notice, hunt, warn, strike, lose you. The warning signs (!, red wedge) are drawn for A only; B and C would get the same ones.</p><label class="sw"><input type="checkbox" id="zoom">Twice phone size</label><label class="sw"><input type="checkbox" id="still">Reduced motion</label></div>
${['A', 'B', 'C'].map((k, i) => `<section class="band${i % 2 ? '' : ' alt'}"><h2>${SAY[k][0]}</h2><p>${SAY[k][1]}</p><div class="row"><figure><canvas id="look-${k}-lit"></canvas><figcaption>By a lamp and your lantern</figcaption></figure><figure><canvas id="look-${k}-dim"></canvas><figcaption>Far from any light</figcaption></figure></div></section>`).join('\n')}`;

const sw = (id, t) => `<label class="sw"><input type="checkbox" id="${id}">${t}</label>`;
const posesHtml = `${head('Horror cast preview', 'A moving preview of the art for The Horror, book 3 of the game Overdue: The Quiet One, Squeaker, Long Arm, Whisperer and Mort Script, each with a button for every pose, plus the lit room, book cover, spine and five chapter pictures.')}
<style>.wide{overflow-x:auto;margin-top:14px}.wide canvas{max-width:none}.squint canvas{filter:blur(2.5px)}.bar{position:sticky;top:env(safe-area-inset-top,0px);z-index:2;background:var(--bg);padding-block:4px}.cast{display:grid;grid-template-columns:minmax(0,auto) minmax(0,1fr);gap:18px;align-items:start;margin-top:14px}@media(max-width:820px){.cast{grid-template-columns:minmax(0,1fr)}}h3{font-weight:400;font-size:15px;color:var(--dim);margin:18px 0 0}</style>
<div class="band"><h1>The Horror: the whole cast, moving</h1><p>Everything below is at real phone size, except the single figures beside the pose buttons, which are 2.4 times bigger. Eyes, footprints, lamp sparks and warnings sit on top of the dark, so you can follow The Quiet One with the sound off.</p></div>
<div class="band bar">${sw('still', 'Reduced motion')}${sw('dim', 'Poses in the dark')}${sw('left', 'Face left')}${sw('squint', 'Squint')}</div>
<section class="band alt"><h2>In the room</h2>${sw('small', 'Small phone (667 x 331)')}${sw('lights', 'Lighting off')}<div class="wide"><canvas id="room"></canvas></div></section>
${CAST_HTML()}
<section class="band"><h2>On the shelf</h2><p>Spine 78 x 216 on an 844 x 390 screen, and the cover. The other spines are stand-ins.</p><div class="wide"><canvas id="shelf"></canvas></div></section>
<section class="band alt"><h2>Chapter pictures</h2><div class="row">${H.CHAPTERS.map((c, i) => `<figure><canvas id="ch${i}"></canvas><figcaption>${i + 1}. ${c}</figcaption></figure>`).join('')}</div></section>`;
function CAST_HTML() { return CAST.map(({ id, name, say }, i) => `<section class="band${i % 2 ? ' alt' : ''}"><h2>${name}</h2><p>${say}</p><div class="cast"><canvas id="big-${id}"></canvas><div class="btns" id="btn-${id}"></div></div><h3>Every pose at phone size</h3><div class="wide" style="margin-top:6px"><canvas id="sheet-${id}"></canvas></div></section>`).join('\n'); }

async function shots(out, join) {   // three pages side by side: big phone, small phone, pose sheets
  const { chromium } = await import('playwright'), b = await chromium.launch();
  const open = async () => { const p = await b.newPage({ viewport: { width: 1760, height: 1000 }, deviceScaleFactor: 2 }), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(`file://${join(out, 'preview.html')}`, { waitUntil: 'domcontentloaded' }); return [p, async () => { if (errs.length) throw new Error(`page errors: ${errs.slice(0, 3).join(' / ')}`); await p.close(); }]; };
  const hold = async (p, t) => { await p.evaluate((v) => { window.__hold = v; }, t); await p.waitForTimeout(300); };
  const rooms = async (w) => { const [p, done] = await open(); if (w === 667) await p.check('#small'); for (const [n, t] of [['wander', 1.2], ['listen', 5], ['notice', 6.8], ['hunt', 8.2], ['warning', 9.5]]) { await hold(p, t); await p.locator('#room').screenshot({ path: join(out, `room-${w}-${n}.png`) }); await p.check('#squint'); await p.locator('#room').screenshot({ path: join(out, `room-${w}-${n}-squint.png`) }); await p.uncheck('#squint'); } await done(); };
  const sheets = async () => {
    const [p, done] = await open(); await hold(p, 0.7);
    for (const mode of ['lit', 'dark', 'still', 'left', 'squint']) { const id = { dark: '#dim', still: '#still', left: '#left', squint: '#squint' }[mode]; if (id) await p.check(id); await p.waitForTimeout(200); for (const c of CAST) await p.locator(`#sheet-${c.id}`).screenshot({ path: join(out, `sheet-${c.id}-${mode}.png`) }); if (id) await p.uncheck(id); }
    await p.locator('#shelf').screenshot({ path: join(out, 'shelf.png') }); for (let i = 0; i < 5; i++) await p.locator(`#ch${i}`).screenshot({ path: join(out, `chapter-${i + 1}.png`) }); await done();
  };
  await Promise.all([rooms(844), rooms(667), sheets()]); await b.close();
}

async function node() {
  const { build } = await import('esbuild'), { mkdir, writeFile } = await import('node:fs/promises'), { fileURLToPath } = await import('node:url'), { join, resolve } = await import('node:path');
  const self = fileURLToPath(import.meta.url), root = resolve(self, '../../..'), out = join(root, 'art-shots/horror');
  await mkdir(out, { recursive: true });
  const js = (await build({ entryPoints: [self], bundle: true, format: 'iife', minify: true, write: false, target: 'es2021', logLevel: 'error', external: ['esbuild', 'playwright', 'node:*'], define: { 'import.meta.url': '""' } })).outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const page = (html) => `${html}\n<script>\n${js}\n</script>\n`, pages = { looks: looksHtml, preview: posesHtml };
  for (const [n, h] of Object.entries(pages)) await writeFile(join(out, `${n}.html`), page(h));
  if (process.argv.includes('--shots')) await shots(out, join);
  console.log('wrote', Object.keys(pages).map((n) => join(out, `${n}.html`)).join(' '));
}
if (!IN_BROWSER) node().catch((err) => { console.error(err); process.exit(1); });
