// The seven rogue authors (dev only): builds docs/plans/previews/authors.html, one file with nothing loaded from outside. Fake rules, real art.
//   node scripts/art/authors-preview.mjs            # the page
//   node scripts/art/authors-preview.mjs --shots    # ...and pictures of it in art-shots/authors (gitignored)
import * as A from '../../src/art/authors.js';
import { THEMES, plankL } from '../../src/themes.js';
import { HORROR_THEME, HORROR_WING } from '../../src/art/horror.js';
import { WESTERN_THEME, WESTERN_WING } from '../../src/art/western.js';
import { CONSERVATORY_THEME, CONSERVATORY_WING } from '../../src/art/conservatory.js';
import { CLOCKWORK_THEME, CLOCKWORK_WING } from '../../src/art/clockwork.js';
import { UNWRITTEN_THEME, UNWRITTEN_WING } from '../../src/art/unwritten.js';
import { Rng, hashString, TAU } from '../../src/util.js';
import { makeCourier, stepCourier, poseOf } from '../../src/courier-motion.js';
import { faint, BOSS_FLASH } from '../../src/flash.js';
import { drawCourier } from '../../src/courier-art.js';

export const IN_BROWSER = typeof window !== 'undefined';
export const CAST = [
  { kind: 'author-night', name: 'The Night Shift', say: 'A library ledger: a card in its pocket, a date stamp on a ribbon. It stamps DUE where you stand, three in a row.', dodge: 'Keep moving.', theme: THEMES[1], hue: 28, rug: '#5c1f2b' },
  { kind: 'author-sunken', name: 'The Sunken Stacks', say: 'Swollen by the water, with barnacles and a dripping bookmark. It dives, and a wake shows where it swims.', dodge: 'Stand on dry floor.', theme: THEMES[2], hue: 196, stone: true, rug: '#173a44' },
  { kind: 'author-horror', name: 'The Horror', say: 'Black, stitched shut, one eye. It closes until only the eye shows, then snaps where it last heard you.', dodge: 'Be quiet and move off.', theme: HORROR_THEME, hue: HORROR_WING.floorHue, rug: HORROR_WING.rug },
  { kind: 'author-western', name: 'The Western', say: 'Tooled leather, a star and a holster. The cover curls like a hat brim. Three quick shots down one line.', dodge: 'Get behind a shelf.', theme: WESTERN_THEME, hue: WESTERN_WING.floorHue, rug: WESTERN_WING.rug },
  { kind: 'author-green', name: 'The Overgrown Conservatory', say: 'Gone to seed. It roots itself and three vines grow at you. The white mark says: hit me.', dodge: 'Shoot a vine.', theme: CONSERVATORY_THEME, hue: CONSERVATORY_WING.floorHue, rug: CONSERVATORY_WING.rug },
  { kind: 'author-clock', name: 'The Clockwork Archive', say: 'Brass, two bells and a wind-up key. The key turns, then it rides round the room and drops pages at each quarter.', dodge: 'Cross against the turn.', theme: CLOCKWORK_THEME, hue: CLOCKWORK_WING.floorHue, rug: CLOCKWORK_WING.rug },
  { kind: 'author-draft', name: 'The Unwritten', say: 'Pencil lines, no cover, one corner rubbed out. It rubs out a ring of floor round itself.', dodge: 'Step in or out in time.', theme: UNWRITTEN_THEME, hue: UNWRITTEN_WING.floorHue, rug: UNWRITTEN_WING.rug },
];
const SCALE = 844 / 1470, VS = 1.2, RW = 640, RH = 400, B = { x: 415, y: 165 }, P = { x: 175, y: 275 };   // story room scale on an 844 x 390 phone, and the 20% bigger enemies there
const POSES = [['idle', { move: 'idle', k: 0 }], ['warning', { move: 'tell', k: 0.62 }], ['attack', { move: 'act', k: 0.38 }], ['stunned', { move: 'idle', stun: 1 }], ['hurt', { move: 'idle', flash: 1 }], ['beaten', { fall: 9 }]];

// ---------------------------------------------------------------- fake rules: where each author's marks lie at a moment of its attack
function marksFor(kind, move, k, b = B, p = P) {
  const m = (type, o) => ({ type, ...o }), tell = move === 'tell', act = move === 'act', part = (i, n) => Math.max(0, Math.min(1, k * n - i));
  if (kind === 'author-night') { const S = [[p.x, p.y], [p.x + 96, p.y + 34], [p.x + 186, p.y - 6]]; return tell ? [m('stamp', { x: S[0][0], y: S[0][1], r: 44, k })] : act ? S.map(([x, y], i) => (i === 0 || part(i - 1, 3) >= 1 ? m('stamped', { x, y, r: 44, k: Math.min(1, Math.max(0, k * 3 - i) * 0.5) }) : part(i - 1, 3) > 0 ? m('stamp', { x, y, r: 44, k: part(i - 1, 3) }) : null)).filter(Boolean) : []; }
  if (kind === 'author-sunken') { const q = Math.min(1, k / 0.55), at = (u) => ({ x: b.x + (p.x + 50 - b.x) * u, y: b.y + 20 + (p.y - 10 - b.y) * u + Math.sin(u * 3) * 34 }), H = at(q), T = at(Math.max(0, q - 0.4)); return tell ? [m('puddle', { x: b.x, y: b.y + 22, r: 78, k })] : act ? (k < 0.55 ? [m('puddle', { x: b.x, y: b.y + 22, r: 78, k: 1 }), m('wake', { ...H, x2: T.x, y2: T.y, k: q })] : k < 0.9 ? [m('splash', { ...at(1), r: 66, k: (k - 0.55) / 0.35 })] : [m('splashed', { ...at(1), r: 66, k: (k - 0.9) / 0.1 })]) : []; }
  if (kind === 'author-horror') { const n = { x: p.x + 62, y: p.y - 22 }; return tell ? [m('heard', { ...n, k: 0 }), m('snap', { ...n, r: 58, k })] : []; }
  if (kind === 'author-western') { const o = { x: b.x - 60, y: b.y + 26, x2: p.x - 90, y2: p.y + 36, w: 22 }; return tell ? [m('shot', { ...o, k })] : act ? [m('fired', { ...o, k: (k * 3) % 1 })] : []; }
  if (kind === 'author-green') { const V = [[p.x + 28, p.y - 14], [p.x + 130, p.y + 92], [p.x + 40, p.y - 150]]; return tell || act ? V.map(([x2, y2], i) => m('vine', { x: b.x + [-34, -12, -38][i], y: b.y + [28, 46, 8][i], x2, y2, w: 26, k: tell ? k * 0.4 : 0.4 + 0.6 * k })) : move === 'cut' ? V.map(([x2, y2], i) => m('cut', { x: b.x + [-34, -12, -38][i], y: b.y + [28, 46, 8][i], x2, y2, w: 26, k })) : []; }
  if (kind === 'author-clock') { const L = [{ x: 415, y: 165, x2: 120, y2: 95 }, { x: 120, y: 95, x2: 110, y2: 315 }, { x: 110, y: 315, x2: 420, y2: 320 }]; return tell ? [m('ride', { ...L[0], w: 74, k }), m('quarter', { x: 120, y: 95, r: 40, k })] : act ? [m('ride', { ...L[0], w: 74, k: 1 }), m('quarter', { x: 120, y: 95, r: 40, k: 1 })] : []; }
  return tell ? [m('erase', { x: b.x, y: b.y + 20, r: 172, w: 86, k })] : act ? [m('erased', { x: b.x, y: b.y + 20, r: 172, w: 86, k })] : [];
}
const LOOP = { 'author-night': [1, 1.35], 'author-sunken': [1.1, 2.6], 'author-horror': [1.2, 0.8], 'author-western': [0.9, 0.9], 'author-green': [1, 1.4], 'author-clock': [0.9, 1.1], 'author-draft': [1, 3] };
/** One round of the fight: calm, warning, attack, rest, hurt, stunned, beaten. */
function moment(kind, time) {
  const [tl, ac] = LOOP[kind], L = [['idle', 1.4], ['tell', tl], ['act', ac], ['rest', 0.8], ['hurt', 0.7], ['stun', 1.6], ['fall', 2.6]]; let t = time % L.reduce((s, q) => s + q[1], 0), n = 0; while (t >= L[n][1]) t -= L[n++][1];
  const [name, len] = L[n], k = t / len, e = { x: B.x, y: B.y, r: 40, vs: VS, phase: 1 + (Math.floor(time / 9) % 3), flash: 0, t: time, au: { kind, move: ['tell', 'act', 'rest'].includes(name) ? name : 'idle', k, t, under: false, stun: 0, marks: [] } };
  e.au.marks = marksFor(kind, name, k);
  if (kind === 'author-sunken' && name !== 'idle' && name !== 'tell') { const X = { x: P.x + 50, y: P.y - 10 + 14 }; if (name === 'act') { e.au.under = k < 0.86; if (e.au.under) { const w = e.au.marks.find((m) => m.type === 'wake'); e.x = w ? w.x : X.x; e.y = w ? w.y : X.y - 14; } else { e.x = X.x; e.y = X.y - 20; e.au.t = (k - 0.86) * ac; } } else { e.x = X.x; e.y = X.y - 20; } }
  if (kind === 'author-clock' && name === 'act') { e.x = B.x + (120 - B.x) * k; e.y = B.y + (95 - B.y) * k; } else if (kind === 'author-clock' && ['rest', 'hurt', 'stun', 'fall'].includes(name)) { e.x = 120 + 0; e.y = 105; }
  if (kind === 'author-horror' && (name === 'act' || n > 2)) { const q = name === 'act' ? Math.min(1, k / 0.18) : 1; e.x = B.x + (P.x + 62 - B.x) * q; e.y = B.y + (P.y - 22 - B.y) * q; }
  if (name === 'hurt') e.flash = t % 0.35 < 0.12 ? 1 : 0; if (name === 'stun') { e.au.stun = 1 - k * 0.9; if (kind === 'author-green') e.au.marks = marksFor(kind, 'cut', Math.min(1, k * 2)); }
  if (name === 'fall') e.fall = t; return e;
}
/** The courier steps out of whatever is red. */
function heroAt(kind, e) {
  const m = e.au.move, k = e.au.k, q = m === 'tell' ? Math.max(0, (k - 0.45) / 0.55) : m === 'act' || m === 'rest' ? 1 : 0, s = q * q * (3 - 2 * q), [dx, dy] = { 'author-night': [-74, -30], 'author-sunken': [-88, 20], 'author-horror': [-40, 40], 'author-western': [40, 74], 'author-green': [-20, 60], 'author-clock': [70, 30], 'author-draft': [0, 0] }[kind];
  return { x: P.x + dx * s, y: P.y + dy * s };
}

// ---------------------------------------------------------------- a room lit like the game's (numbers from render.js: 0.8 dark, 170 px lamps, 230 px lantern, 160 px boss)
function floorOf(q, w, h, shelves, lamps) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), r = new Rng(hashString(q.kind)), T = q.theme; c.width = w * 2; c.height = h * 2; g.scale(2, 2);
  if (q.stone) for (let y = 0; y < h; y += 46) for (let x = (y / 46) % 2 ? -34 : 0; x < w; x += 68) { g.fillStyle = `hsl(196 9% ${plankL(r.int(14, 22))}%)`; g.fillRect(x, y, 67, 45); g.strokeStyle = 'rgba(0,0,0,0.5)'; g.strokeRect(x + 0.5, y + 0.5, 67, 45); }
  else for (let y = 0; y < h; y += 18) { let x = -r.int(0, 120); while (x < w) { const l = r.int(90, 210); g.fillStyle = `hsl(${q.hue} ${q.hue < 10 || q.hue > 60 ? 18 : 35}% ${plankL(r.int(16, 23))}%)`; g.fillRect(x, y, l, 18); g.strokeStyle = 'rgba(0,0,0,0.25)'; g.strokeRect(x + 0.5, y + 0.5, l, 18); x += l; } }
  if (shelves.length) { g.fillStyle = q.rug; g.globalAlpha = 0.85; g.fillRect(200, 130, 260, 150); g.globalAlpha = 1; g.strokeStyle = T.floor.rugLine || '#c9a227'; g.lineWidth = 3; g.strokeRect(206, 136, 248, 138); }
  if (q.stone && shelves.length) { g.fillStyle = 'rgba(17,93,112,0.5)'; g.beginPath(); g.ellipse(330, 215, 300, 165, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(216,251,255,0.5)'; g.lineWidth = 2; g.stroke(); }
  for (const [x, y, sw, sh] of shelves) { const s = T.shelf; g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x + 6, y + 8, sw, sh); g.fillStyle = s.body; g.fillRect(x, y, sw, sh); g.fillStyle = s.top; g.fillRect(x, y, sw, 3); g.fillStyle = s.face; g.fillRect(x, y + sh - 7, sw, 7); g.fillStyle = s.inside; g.fillRect(x + 3, y + 3, sw - 6, sh - 10); for (let p = 8; p < sw - 10;) { const t = r.int(4, 8); g.fillStyle = r.pick(T.books); g.fillRect(x + p, y + 6, t - 1, sh - 16); p += t; } g.strokeStyle = s.rim; g.lineWidth = 1.5; g.strokeRect(x + 0.75, y + 0.75, sw - 1.5, sh - 1.5); }
  for (const [x, y] of lamps) { g.fillStyle = T.lamp.brass; g.fillRect(x - 9, y - 5, 18, 10); g.fillStyle = T.lamp.bulb; g.fillRect(x - 6, y - 2, 12, 5); }
  if (shelves.length) { g.strokeStyle = T.wall; g.lineWidth = 10; g.strokeRect(0, 0, w, h); } return c;
}
let punch; const radial = (a, b) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, a); if (b) q.addColorStop(0.5, b); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return c; };
const glows = {}, dark = document0();
function document0() { return IN_BROWSER ? document.createElement('canvas') : null; }
function lights(ctx, w, h, list, glow) {   // list = [x, y, r, a]
  punch ||= radial('rgba(255,255,255,1)', 'rgba(255,255,255,0.55)'); if (dark.width !== w || dark.height !== h) { dark.width = w; dark.height = h; }
  const g = dark.getContext('2d'); g.globalCompositeOperation = 'copy'; g.globalAlpha = 0.8; g.fillStyle = 'rgb(6,4,18)'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-out';
  for (const [x, y, r, a] of list) { g.globalAlpha = a; g.drawImage(punch, x - r, y - r, r * 2, r * 2); } g.globalAlpha = 1; ctx.drawImage(dark, 0, 0, w, h);
  ctx.globalCompositeOperation = 'lighter'; for (const [x, y, r, col, a] of glow) { ctx.globalAlpha = a; ctx.drawImage(glows[col] ||= radial(col), x - r, y - r, r * 2, r * 2); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
const shadow = (ctx, e) => { ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.beginPath(); ctx.ellipse(e.x + 2, e.y + 48, 44, 13, 0, 0, TAU); ctx.fill(); };
/** The game's own frame round a boss: moved and scaled. */
const boss = (ctx, e0, env) => { const e = { ...e0, flash: 0 }; if (e.fall !== undefined) return A.drawAuthorFallen(ctx, { kind: e.au.kind, x: e.x, y: e.y, phase: e.phase, vs: e.vs, t: e.fall }, env); if (!e.au.under) shadow(ctx, e); ctx.save(); ctx.translate(e.x, e.y); ctx.scale(e.vs, e.vs); A.drawAuthor(ctx, e, env); ctx.restore(); };
/** After the lights, like render.js: the marks and his eye, then a hit as a 34% pale copy. */
const over = (ctx, e, env) => { if (e.fall !== undefined) return; A.drawAuthorMarks(ctx, { ...e, flash: 0 }, env); if (e.flash) faint(ctx, BOSS_FLASH.alpha, () => { ctx.save(); ctx.translate(e.x, e.y); ctx.scale(e.vs, e.vs); A.drawAuthor(ctx, e, { ...env, white: true }); ctx.restore(); }); };

// ---------------------------------------------------------------- the page
const $ = (s) => document.querySelector(s), frames = []; let clock = 0, last = 0, held, heldN = 0;
const seen = IN_BROWSER ? new IntersectionObserver((l) => { for (const q of l) q.target._on = q.isIntersecting; }, { rootMargin: '80px' }) : null;
function stage(cv, w, h, zoom, draw) {
  const d = Math.min(3, Math.max(2, devicePixelRatio || 1)), s = SCALE * zoom; cv.width = Math.round(w * s * d); cv.height = Math.round(h * s * d); cv.style.width = `${w * s}px`; cv.style.aspectRatio = `${w} / ${h}`; seen.observe(cv);
  const ctx = cv.getContext('2d'); frames.push((t, dt) => { if (cv._on === false) return; ctx.setTransform(cv.width / w, 0, 0, cv.width / w, 0, 0); draw(ctx, t, dt); });
}
const still = () => $('#still').checked;
function poseIn(ctx, q, pose, x, y, t, i) {
  const [, o] = POSES[pose], phase = 1, u = o.move === 'tell' || o.move === 'act' ? (o.move === 'tell' ? 0.25 + 0.7 * ((t * 0.55 + i * 0.1) % 1) : (t * 0.8) % 1) : 0, au = { kind: q.kind, move: o.move || 'idle', k: still() ? o.k || 0 : u, t: 1, stun: o.stun || 0, under: false, marks: [] };
  return { x, y, r: 40, vs: VS, phase, flash: o.flash && (still() || t % 1.2 < 0.5) ? 1 : 0, t, au, ...(o.fall ? { fall: still() ? 9 : t % 3.4 } : {}) };
}
function sheet(id, q, zoom, cell, h) {
  const bg = floorOf(q, cell, h, [], []);
  POSES.forEach(([name], i) => { const f = document.createElement('figure'), cv = document.createElement('canvas'), cap = document.createElement('figcaption'); cap.textContent = name; f.append(cv, cap); $(id).append(f);
    stage(cv, cell, h, zoom, (ctx, t) => { const env = { time: t, motion: !still(), player: { x: -40, y: h + 40 } }, e = poseIn(ctx, q, i, cell / 2, h / 2 + 12, t, i); ctx.drawImage(bg, 0, 0, cell, h); boss(ctx, e, env); lights(ctx, cell, h, [[e.x, e.y, 160, 0.7]], [[e.x, e.y, 120, A.AUTHOR_LOOK[q.kind].glow, 0.35]]); over(ctx, e, env); }); });
}
function browser() {
  for (const q of CAST) {
    const id = q.kind.slice(7), lamps = [[320, 14], [14, 200], [626, 200]], shelves = [[36, 22, 150, 46], [470, 330, 140, 46]], bg = floorOf(q, RW, RH, shelves, lamps), m = makeCourier();
    stage($(`#room-${id}`), RW, RH, 1, (ctx, t, dt) => {
      const e = moment(q.kind, t), p = heroAt(q.kind, e), env = { time: t, motion: !still(), player: p }, aim = Math.atan2(e.y - p.y, e.x - p.x), look = A.AUTHOR_LOOK[q.kind];
      ctx.drawImage(bg, 0, 0, RW, RH); boss(ctx, e, env);
      stepCourier(m, dt, { x: p.x, y: p.y, vx: 0, vy: 0, aim }, !still()); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 12, 23, 10, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(243,230,200,0.65)'; ctx.lineWidth = 2.5; ctx.stroke(); drawCourier(ctx, p, poseOf(m, aim, !still()), 0, false, 1.3);
      lights(ctx, RW, RH, [...lamps.map(([x, y]) => [x, y, 170, 0.8]), [p.x, p.y, 230, 1], ...(e.fall === undefined ? [[e.x, e.y, 160, 0.7]] : [])], [...lamps.map(([x, y]) => [x, y, 90, q.theme.lamp.glow, 0.5]), ...(e.fall === undefined ? [[e.x, e.y, 120, look.glow, 0.35]] : [])]);
      over(ctx, e, env);
    });
    sheet(`#true-${id}`, q, 1, 205, 210); sheet(`#big-${id}`, q, 3, 205, 210);
  }
  // black on grey: is each one a different shape?
  const sil = document.createElement('canvas');
  stage($('#shapes'), 7 * 200, 180, 1, (ctx, t) => { const s = 3; sil.width = 1400 * s; sil.height = 180 * s; const g = sil.getContext('2d'); g.scale(s, s); CAST.forEach((q, i) => { const e = { x: 100 + i * 200, y: 98, vs: VS, phase: 1, t, au: { kind: q.kind, move: 'idle', k: 0, marks: [] } }; g.save(); g.translate(e.x, e.y); g.scale(VS, VS); A.drawAuthor(g, e, { time: t, motion: !still(), player: { x: e.x - 80, y: 300 } }); g.restore(); }); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#0d0a12'; g.fillRect(0, 0, 1400, 180); ctx.fillStyle = '#b9b2c4'; ctx.fillRect(0, 0, 1400, 180); ctx.drawImage(sil, 0, 0, 1400, 180); });
  const step = (now) => { const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; const h = window.__hold; clock = h ?? clock + dt; if (h === undefined || held !== h || heldN < 3) { heldN = held === h ? heldN + 1 : 0; held = h; for (const f of frames) f(clock, dt); } requestAnimationFrame(step); }; requestAnimationFrame(step);
}

const CSS = `:root{color-scheme:dark;--bg:#17121d;--mid:#211a2a;--ink:#f6ecdf;--dim:#b9a9b6;--red:#ff6b7d}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 ui-rounded,"Avenir Next",system-ui,sans-serif;overflow-x:clip}
main{max-width:1240px;margin:auto;padding:24px max(16px,env(safe-area-inset-right,0px)) 48px max(16px,env(safe-area-inset-left,0px))}
h1{font-size:clamp(28px,5vw,42px);line-height:1.1;margin:0 0 8px;text-wrap:balance}h2{font-size:24px;line-height:1.2;margin:0 0 6px}p{margin:0 0 8px;max-width:62ch}.dim,figcaption{color:var(--dim)}
section{padding:28px 0;border-top:1px solid #3a2f45}.pair{display:flex;flex-wrap:wrap;gap:20px 28px;align-items:flex-start}.words{flex:1 1 260px}
canvas{display:block;max-width:100%;height:auto;border-radius:6px;background:#0b0811}figure{margin:0}figcaption{font-size:13px;margin-top:4px}
.row{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}.wide{overflow-x:auto}.wide canvas{max-width:none}.big figure{width:min(353px,calc(50% - 5px))}.big canvas{max-width:100%}
label{display:inline-flex;align-items:center;gap:10px;min-height:44px;cursor:pointer}input{width:22px;height:22px;accent-color:var(--red)}:focus-visible{outline:3px solid var(--red);outline-offset:2px}`;
const html = (js) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Seven rogue authors</title><meta name="claude:search" content="An animated art preview for the game OVERDUE!: seven haunted book bosses, one per story book. Each plays its idle, warning, attack, stunned and beaten poses in its own dark room, at true phone size and three times bigger, with a silhouette line-up. Also known as a boss character sheet or sprite preview."><style>${CSS}</style></head><body><main>
<h1>Seven rogue authors</h1><p>One binding for each story. The rooms play a whole round at the size an 844 x 390 phone shows. Red on the floor means it will hit there.</p>
<label><input type="checkbox" id="still">Reduced motion</label>
<h2 style="margin-top:12px">By outline alone</h2><div class="wide"><canvas id="shapes"></canvas></div><p class="dim">Left to right: ${CAST.map((q) => q.name.replace('The ', '')).join(', ')}.</p>
${CAST.map((q) => { const id = q.kind.slice(7); return `<section><div class="pair"><canvas id="room-${id}"></canvas><div class="words"><h2>${q.name}</h2><p>${q.say}</p><p><b>To dodge:</b> ${q.dodge}</p></div></div><div class="row" id="true-${id}"></div><div class="row big" id="big-${id}"></div></section>`; }).join('\n')}
</main><script>
${js}
</script></body></html>
`;
async function node() {
  const { build } = await import('esbuild'), { mkdir, writeFile } = await import('node:fs/promises'), { fileURLToPath } = await import('node:url'), { join, resolve } = await import('node:path');
  const self = fileURLToPath(import.meta.url), root = resolve(self, '../../..'), dir = join(root, 'docs/plans/previews'), file = join(dir, 'authors.html'); await mkdir(dir, { recursive: true });
  const js = (await build({ entryPoints: [self], bundle: true, format: 'iife', minify: true, write: false, target: 'es2021', logLevel: 'error', external: ['esbuild', 'playwright', 'node:*'], define: { 'import.meta.url': '""' } })).outputFiles[0].text.replace(/<\/script/g, '<\\/script');
  await writeFile(file, html(js)); console.log('wrote', file, `${Math.round(js.length / 1024)} KB`);
  if (!process.argv.includes('--shots')) return;
  const { chromium } = await import('playwright'), out = join(root, 'art-shots/authors'), b = await chromium.launch(); await mkdir(out, { recursive: true });
  try {
    const bad = [], only = (process.argv.find((x) => x.startsWith('--only=')) || '').slice(7), list = CAST.filter((q) => !only || only.split(',').includes(q.kind.slice(7)));
    const one = async (q, i) => {
      const p = await b.newPage({ viewport: { width: 1240, height: 900 }, deviceScaleFactor: 2 }), id = q.kind.slice(7), [tl, ac] = LOOP[q.kind]; p.on('pageerror', (e) => bad.push(e.message)); p.on('request', (r) => { if (/^https?:/.test(r.url())) bad.push(`asked for ${r.url()}`); }); await p.goto(`file://${file}`);
      const snap = async (sel, n, t) => { await p.evaluate((v) => { window.__hold = v; }, t); await p.locator(sel).scrollIntoViewIfNeeded(); await p.evaluate((v) => { window.__hold = v + 1e-4; }, t); await p.waitForTimeout(150); await p.locator(sel).screenshot({ path: join(out, `${n}.png`) }); };
      if (!i) await snap('#shapes', 'shapes', 1); await snap(`#big-${id}`, `${id}-big`, 0.45); await snap(`#true-${id}`, `${id}-true`, 0.45);
      for (const [n, t] of [['tell', 1.4 + tl * 0.75], ['act', 1.4 + tl + ac * 0.4], ['act2', 1.4 + tl + ac * 0.75]]) await snap(`#room-${id}`, `${id}-room-${n}`, t); await p.close();
    };
    for (let i = 0; i < list.length; i += 4) await Promise.all(list.slice(i, i + 4).map((q, j) => one(q, i + j)));
    if (bad.length) throw new Error([...new Set(bad)].join('\n')); console.log('pictures in', out);
  } finally { await b.close(); }
}
if (typeof AUTHORS_LIB !== 'undefined' || (!IN_BROWSER && !process.argv[1]?.endsWith('authors-preview.mjs'))) { /* imported by entrances-preview.mjs */ } else if (IN_BROWSER) browser(); else node().catch((e) => { console.error(e); process.exit(1); });
export { floorOf, lights, boss, over, SCALE, VS, CSS };
