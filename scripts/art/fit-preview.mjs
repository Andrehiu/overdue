// The finished rules with the finished art, one real room per book (dev only). One file, two halves: Node builds the page and takes screenshots, the browser half plays.
//   node scripts/art/fit-preview.mjs                       # writes art-shots/fit/preview.html (single file, gitignored): a page to watch, one room per book
//   node scripts/art/fit-preview.mjs --shots               # ...and a few key moments per book at 844x390, all books side by side in under a minute. --only=conservatory,horror narrows it
// The player walks and throws by itself: it keeps its distance, steps out of a warning after REACT seconds, and throws at the nearest thing in sight. Nothing here is part of the game.
import * as A from '../../src/arena.js';
import { computeFlowField, lineOfSight } from '../../src/flowfield.js';
import { Rng, TAU, clamp } from '../../src/util.js';
import { INK, fillEll } from '../../src/toon.js';
import { makeCourier, stepCourier, poseOf, courierEvent } from '../../src/courier-motion.js';
import { drawCourier } from '../../src/courier-art.js';
import { figure, override, PAGE_REACH } from '../../src/fit/common.js';
import * as CE from '../../src/conservatory-enemies.js';
import * as V from '../../src/vines.js';
import * as CA from '../../src/art/conservatory.js';
import * as CF from '../../src/fit/conservatory.js';
import * as KE from '../../src/clockwork-enemies.js';
import * as G from '../../src/gears.js';
import * as KA from '../../src/art/clockwork.js';
import * as KF from '../../src/fit/clockwork.js';
import * as QO from '../../src/quiet-one.js';
import * as HE from '../../src/horror-enemies.js';
import * as HA from '../../src/art/horror.js';
import * as HF from '../../src/fit/horror.js';
import * as DU from '../../src/duel.js';
import * as WE from '../../src/western-enemies.js';
import * as WA from '../../src/art/western.js';
import * as WF from '../../src/fit/western.js';
import * as NE from '../../src/night-editor.js';
import * as IM from '../../src/inkmaw.js';
import * as NT from '../../src/noise-tide.js';
import * as NA from '../../src/art/night-editor.js';
import * as SA from '../../src/art/sunken.js';
import * as BF from '../../src/fit/bosses.js';
import * as LR from '../../src/librarians.js';
import * as LA from '../../src/art/librarians-2.js';
import * as L1 from '../../src/art/librarians.js';
import * as LF from '../../src/fit/librarians.js';
import { THEMES } from '../../src/themes.js';

const IN_BROWSER = typeof window !== 'undefined', CELL = 30, DT = 1 / 60, REACT = 0.45;

// ======================================================================
// A room: shelves, a player that walks, dodges and throws, the lights
// ======================================================================
class Room {
  constructor(seed, shape, theme, dress = {}) {
    A.setGrid(...A.gridForAspect(844 / 390, true)); const a = A.generateArena(seed, 4, 4, shape);
    Object.assign(this, { seed, theme, dress, cols: A.COLS, rows: A.ROWS, W: A.W, H: A.H, solid: a.solid, rects: a.rects, blocked: a.solid, rng: new Rng(seed), t: 0, foes: [], books: [], fields: new Map(), pages: [], hurt: 9, hits: [], throwT: 0, goalT: 0, move: { x: 0, y: 0 }, hero: makeCourier(), aim: 0, noise: 0.4 });
    this.player = { x: this.W / 2, y: this.H / 2, r: 11, vx: 0, vy: 0 }; this.start = { x: this.W / 2, y: this.H / 2 }; this.doors = [{ x: 0, y: this.H / 2 }, { x: this.W, y: this.H / 2 }];
    this.free = (x, y) => x >= 0 && y >= 0 && x < this.W && y < this.H && !this.solid[this.cell(x, y)]; this.open = (x, y) => x >= 0 && y >= 0 && x < this.W && y < this.H && !this.blocked[this.cell(x, y)];
    this.path = (x0, y0, x1, y1) => { const cx = clamp(x1 / CELL | 0, 0, this.cols - 1), cy = clamp(y1 / CELL | 0, 0, this.rows - 1), key = cy * this.cols + cx; let f = this.fields.get(key); if (!f) { if (this.fields.size > 40) this.fields.clear(); this.fields.set(key, f = computeFlowField(this.blocked, this.cols, this.rows, cx, cy, true)); } const i = this.cell(x0, y0); return f.dirX[i] || f.dirY[i] ? { x: f.dirX[i], y: f.dirY[i] } : null; };
    this.lamps = [[26, 210], [this.W - 26, 210], [this.W / 2, 26], [this.W / 2, this.H - 26]];
  }
  cell(x, y) { return (y / CELL | 0) * this.cols + (x / CELL | 0); }
  sees(a, b) { return lineOfSight(this.solid, this.cols, this.rows, CELL, a.x, a.y, b.x, b.y); }
  /** A free spot at least `far` from the player, and at most `near`. */
  spot(far = 220, r = 16, near = 1e9) { for (let i = 0; i < 600; i++) { const x = this.rng.float(30, this.W - 30), y = this.rng.float(30, this.H - 30), d = Math.hypot(x - this.player.x, y - this.player.y); if (d > far && d < near && [[0, 0], [-r, 0], [r, 0], [0, -r], [0, r]].every(([a, b]) => this.free(x + a, y + b))) return { x, y }; } return { x: 60, y: 60 }; }
  /** kind of figure, its rule object and what the scene does with it. */
  add(m, how, hp) { const f = { m, hp, fig: figure(this.foes.length), dead: 9, wince: 9, ...how }; this.foes.push(f); return f; }
  hit(by) { this.hits.push(by); if (this.hurt < 0.8) return; this.hurt = 0; courierEvent(this.hero, 'hurt', {}, true); }
  /** targets = [{ x, y, r, take(dmg) }], danger(q) = would a player there be caught, onBook(b, x, y) before a book moves. */
  play(dt, targets, danger, onBook) {
    const p = this.player; this.t += dt; this.hurt += dt; this.goalT -= dt; const near = targets.filter((t) => this.sees(p, t)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0], any = near || targets[0];
    if (this.goalT <= 0) {
      this.goalT = 0.2; const d = any ? Math.hypot(any.x - p.x, any.y - p.y) : 0; this.move = { x: 0, y: 0 };
      if (any && (!near || d > 240)) this.move = this.path(p.x, p.y, any.x, any.y) || this.move;
      else if (any) { let best = -1e9; for (let k = 0; k < 16; k++) { const x = Math.cos(k / 16 * TAU), y = Math.sin(k / 16 * TAU), q = { x: p.x + x * 60, y: p.y + y * 60 }; if (!this.open(q.x, q.y) || !this.open(p.x + x * 28, p.y + y * 28)) continue; const s = -Math.abs(Math.hypot(any.x - q.x, any.y - q.y) - 170) - Math.hypot(q.x - this.W / 2, q.y - this.H / 2) * 0.1 + (x * p.vx + y * p.vy) * 0.08; if (s > best) { best = s; this.move = { x, y }; } } }
    }
    danger = this.dodge(danger); if (danger({ x: p.x, y: p.y, r: p.r })) for (let k = 0; k < 16; k++) { const x = Math.cos(k / 16 * TAU), y = Math.sin(k / 16 * TAU), q = { x: p.x + x * 60, y: p.y + y * 60, r: p.r }; if (this.open(q.x, q.y) && !danger(q)) { this.move = { x, y }; this.goalT = 0.15; break; } }
    const x0 = p.x, y0 = p.y, nx = clamp(p.x + this.move.x * 200 * dt, 14, this.W - 14), ny = clamp(p.y + this.move.y * 200 * dt, 14, this.H - 14); if (this.open(nx + Math.sign(this.move.x) * 9, p.y)) p.x = nx; if (this.open(p.x, ny + Math.sign(this.move.y) * 9)) p.y = ny; p.vx = (p.x - x0) / dt; p.vy = (p.y - y0) / dt;
    if (any) this.aim = Math.atan2(any.y - p.y, any.x - p.x);
    if ((this.throwT -= dt) <= 0 && near && !this.holdFire) { this.throwT = 0.3; const a = this.aim + (this.scatter?.() || 0); this.books.push({ x: p.x, y: p.y, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, a, t: 0 }); courierEvent(this.hero, 'throw', { aim: a }, true); }
    for (let i = this.books.length - 1; i >= 0; i--) { const b = this.books[i], x = b.x + b.vx * dt, y = b.y + b.vy * dt; onBook?.(b, x, y); b.x = x; b.y = y; b.t += dt; let gone = b.t > 1.3 || !this.free(x, y) || b.gone; if (!gone) for (const t of targets) if (Math.hypot(t.x - x, t.y - y) <= t.r + 6) { t.take(1, b); gone = true; break; } if (gone) this.books.splice(i, 1); }
    stepCourier(this.hero, dt, { x: p.x, y: p.y, vx: p.vx, vy: p.vy, aim: this.aim }, true);
  }
  /** Enemy pages: they fly on until a shelf or a wall. draw / tell = the art's own (letters); without them the game's red page. */
  shoot(list, more) { for (const p of list) this.pages.push({ ...p, t: 0, ...more }); }
  stepPages(dt) { const q = this.player; for (let i = this.pages.length - 1; i >= 0; i--) { const h = this.pages[i]; h.t += dt; h.x += h.vx * dt; h.y += h.vy * dt; const hit = Math.hypot(h.x - q.x, h.y - q.y) < PAGE_REACH; if (hit) this.hit(h.by || 'page'); if (hit || h.t > 6 || !this.free(h.x, h.y)) this.pages.splice(i, 1); } }
  dodge(danger) { return (q) => danger(q) || this.pages.some((h) => { const v = Math.hypot(h.vx, h.vy) || 1, t = ((q.x - h.x) * h.vx + (q.y - h.y) * h.vy) / v; return t > -8 && t < v * 0.55 && Math.abs((q.x - h.x) * h.vy - (q.y - h.y) * h.vx) / v < PAGE_REACH + 3; }); }
  drawPages(ctx) { for (const h of this.pages) if (!h.own) { ctx.save(); ctx.translate(h.x, h.y); ctx.strokeStyle = 'rgba(255,60,80,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 9.7, 0, TAU); ctx.stroke(); ctx.rotate(h.t * 6); ctx.fillStyle = '#120a06'; ctx.fillRect(-6.5, -7.5, 13, 15); ctx.fillStyle = '#ff3b4e'; ctx.fillRect(-5, -6, 10, 12); ctx.fillStyle = '#ffd0d5'; ctx.fillRect(-3, -3, 6, 1.6); ctx.fillRect(-3, 0.5, 6, 1.6); ctx.restore(); } }
  env() { return { time: this.t, motion: true, look: this.player }; }
  drawFigures(ctx, env, which) { for (const f of this.foes) if (f.gone !== true) f[which]?.(ctx, f.fig, env, f); }
  /** Age the game's own moments and lay them over the fitted figure. */
  over(f, dt) { f.wince += dt; f.m.flash = f.wince < 0.09; if (f.hp <= 0) { f.dead = f.dead > 8 ? 0 : f.dead + dt; f.m.flash = f.dead < 0.09; override(f.fig, 'defeated', f.dead); f.fig.flash = f.m.flash; if (f.dead > 1.6) f.gone = true; } }
}
function radial(col, mid) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, col); if (mid) q.addColorStop(0.5, mid); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return c; }
/** Floor, shelves and lamps in the book's colours. */
function background(R) {
  const { W, H, theme: T, dress } = R, c = document.createElement('canvas'); c.width = W * 1.5; c.height = H * 1.5; const g = c.getContext('2d'); g.scale(1.5, 1.5); const r = new Rng(R.seed), flag = T.floor.kind === 'flagstone', [h, sat, l0, l1] = flag ? T.floor.stone : [dress.hue ?? 260, 18, 14, 21];
  for (let y = 0; y < H; y += 30) for (let x = -r.int(0, 60); x < W;) { const w = flag ? r.int(54, 96) : r.int(90, 220); g.fillStyle = `hsl(${h + r.int(-4, 4)} ${sat}% ${(l0 + l1) * 0.15 + r.int(l0, l1) * 0.7}%)`; g.fillRect(x, y, w, 30); g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 1.5; g.strokeRect(x + 0.5, y + 0.5, w, 30); x += w; }
  dress.floor?.(g, W, H, 3); const S = T.shelf;
  for (const { x, y, w, h: q } of R.rects) {
    g.save(); g.shadowColor = 'rgba(0,0,0,0.75)'; g.shadowBlur = 32; g.shadowOffsetX = 10; g.shadowOffsetY = 18; g.fillStyle = S.shadow; g.fillRect(x, y, w, q); g.restore(); g.fillStyle = S.body; g.fillRect(x, y, w, q); g.fillStyle = S.top; g.fillRect(x, y, w, 3); g.fillStyle = S.face; g.fillRect(x, y + q - 7, w, 7); g.fillStyle = S.inside; g.fillRect(x + 3, y + 3, w - 6, q - 10);
    const hz = w >= q, len = hz ? w : q - 7, across = hz ? q - 10 : w - 6; for (let p = 8; p < len - 10;) { const th = r.int(4, 8), de = across - r.int(0, 5); g.fillStyle = r.pick(T.books); if (hz) g.fillRect(x + p, y + 3 + across - de, th - 1, de); else g.fillRect(x + 3 + across - de, y + p, de, th - 1); p += th; }
    g.strokeStyle = S.rim; g.lineWidth = 1.5; g.strokeRect(x + 0.75, y + 0.75, w - 1.5, q - 1.5); dress.shelf?.(g, x, y, w, q, 2);
  }
  for (const [x, y] of R.lamps) { const L = T.lamp; g.fillStyle = L.brass; g.fillRect(x - 8, y - 19, 16, 8); g.fillRect(x - 12, y - 7, 24, 5); fillEll(g, x, y - 0.5, 9, 2.2, L.bulb); }
  g.strokeStyle = T.wall; g.lineWidth = 10; g.strokeRect(0, 0, W, H); return c;
}
let punch = null, glow = null;
/** The game's dark layer: numbers copied from render.js (0.8 dark, 170 px lamp pools, 230 px lantern). */
function lights(ctx, R, boss) {
  punch ||= radial('rgba(255,255,255,1)', 'rgba(255,255,255,0.55)'); const c = R.lc ||= document.createElement('canvas'); if (c.width !== R.W >> 1) { c.width = R.W >> 1; c.height = R.H >> 1; }
  const g = c.getContext('2d'), L = (x, y, r, a) => { g.globalAlpha = a; g.drawImage(punch, (x - r) / 2, (y - r) / 2, r, r); }; g.globalCompositeOperation = 'copy'; g.globalAlpha = 0.8; g.fillStyle = 'rgb(6,4,18)'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'destination-out';
  for (const [x, y] of R.lamps) L(x, y, 170 + Math.sin(R.t * 3 + x) * 4, 0.8); L(R.player.x, R.player.y, 230, 1); if (boss) L(boss.x, boss.y, 160, 0.7);
  g.globalAlpha = 1; ctx.drawImage(c, 0, 0, R.W, R.H); glow ||= radial(R.theme.lamp.glow); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; for (const [x, y] of R.lamps) ctx.drawImage(glow, x - 90, y - 90, 180, 180); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
function hero(ctx, R) { const p = R.player; fillEll(ctx, p.x, p.y + 12, 23, 10, 'rgba(0,0,0,0.35)'); ctx.strokeStyle = 'rgba(243,230,200,0.65)'; ctx.lineWidth = 2.5; ctx.stroke(); drawCourier(ctx, p, poseOf(R.hero, R.aim, true), 0, false, 1.3); }
function book(ctx, b) { ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.t * 14); ctx.fillStyle = INK; ctx.fillRect(-8, -6.5, 16, 13); ctx.fillStyle = '#3fc0b0'; ctx.fillRect(-6.5, -5, 13, 10); ctx.fillStyle = '#eafff8'; ctx.fillRect(-6.5, 2.4, 13, 2); ctx.restore(); }

// ======================================================================
// The rooms. make(n) = a scene: { R, step(dt), under(ctx, env), figures(ctx, env), tells(ctx, env), hud?, boss? }. shots = [[name, scene number, when(scene)]]
// ======================================================================
const BOOKS = {};
const within = (m, p, d) => Math.hypot(m.x - p.x, m.y - p.y) < d;
const foe = (kind, state, k) => (s) => s.R.foes.some((f) => f.kind === kind && f.hp > 0 && f.m.state === state && f.m.k > k), bossIs = (state, k) => (s) => s.boss.state === state && s.boss.k > k;

BOOKS.conservatory = {
  name: '5 The Overgrown Conservatory',
  make(n) {
    const R = new Room(5 + n, n ? 'pillars' : 'scatter', CA.CONSERVATORY_THEME, { floor: CA.paintFloor, shelf: CA.paintShelf }), v = V.newVines(9 + n, { cols: R.cols, rows: R.rows, cell: CELL, solid: R.solid }, {}), view = CF.vineView(v), art = CA.makeVines({ w: R.W, h: R.H, cell: CELL, cols: R.cols, rows: R.rows, solid: R.solid }), env = { ...R, player: R.player, friends: [] }, clouds = [], sneeze = CE.newSneeze(), sz = {}, P = R.player;
    R.blocked = v.blocked; R.noise = 0.9; const warm = { player: P, noise: 1, enemies: [] }; for (let i = 0; i < 1500; i++) V.step(v, 1 / 30, warm);
    const cutBy = (list, a) => { for (const e of list) { if (e.type === 'paths') R.fields.clear(); CF.vineCut(view, e, a); } }, H = { snap: [CE.stepSnapdragon, CF.fitSnap, CA.drawSnap, CA.drawSnapTell], puff: [CE.stepPuff, CF.fitPuff, CA.drawPuff, CA.drawPuffTell], hog: [CE.stepHog, CF.fitHog, CA.drawHog, CA.drawHogTell], mantis: [CE.stepMantis, CF.fitMantis, CA.drawMantis, CA.drawMantisTell] };
    const put = (kind, m, hp) => R.add(m, { kind, step: H[kind][0], fit: H[kind][1], draw: H[kind][2], tell: H[kind][3] }, hp); let boss = null, fig = null;
    if (n) { boss = CE.newPerennial(3, R.W / 2, R.H * 0.36, 26, env); fig = figure(); } else { for (let i = 0; i < 3; i++) { const q = R.spot(170, 16, 420); put('snap', CE.newSnapdragon(q.x, q.y), 14); } for (const [k, c, hp] of [['puff', 3, 2], ['hog', 2, 16], ['mantis', 2, 10]]) for (let i = 0; i < c; i++) { const q = R.spot(200); put(k, CE[{ puff: 'newPuff', hog: 'newHog', mantis: 'newMantis' }[k]](q.x, q.y, i), hp); } }
    const pop = (e) => { CE.addCloud(clouds, e); clouds.at(-1).fig = {}; clouds.at(-1).burst = figure(); };
    const danger = (q) => R.foes.some(({ kind, m, hp }) => hp > 0 && m.t > REACT && ((kind === 'snap' && m.state === 'warn') || (kind === 'mantis' && m.state === 'unfold') || (kind === 'hog' && m.state === 'curl')) && CE.inLine(m.x, m.y, m.angle, m.reach || 300, m.width || 30, q, 1.2)) || !!(boss?.hazard && (boss.state === 'attack' || boss.t > REACT) && (boss.attack === 'lash' ? CE.inLine(boss.x, boss.y, boss.hazard.angle, 240, 32, q, 1.4) : boss.attack === 'seeds' ? boss.hazard.spots.some((s) => within(s, q, s.r + 5)) : within(boss, q, 330) && Math.abs(((Math.atan2(q.y - boss.y, q.x - boss.x) - boss.hazard.gapAngle) % TAU + TAU * 1.5) % TAU - TAU / 2) > 0.45));
    return {
      R, boss, v, clouds, sneeze, step(dt) {
        R.scatter = () => CE.scatterAngle(sneeze, R.rng); env.friends = R.foes.filter((f) => f.hp > 0 && f.kind !== 'hog' && f.kind !== 'snap').map((f) => ({ id: R.foes.indexOf(f), x: f.m.x, y: f.m.y, r: f.m.r }));
        const alive = R.foes.filter((f) => f.hp > 0), T = alive.map((f) => ({ x: f.m.x, y: f.m.y, r: f.m.r, take: (d) => { f.hp -= d * f.m.damageMult; f.wince = 0; if (f.hp <= 0 && f.kind === 'puff') for (const e of CE.popPuff(f.m)) if (e.type === 'pop') pop(e); } })); if (boss && !boss.dead) for (const t of CE.perennialTargets(boss)) T.push({ ...t, take: (d) => { boss.wince = 0; if (t.kind === 'root') CE.hurtRoot(boss, t.i, d); else CE.hurtPerennial(boss, d); } });
        R.play(dt, T, danger, (b, x, y) => cutBy(V.cut(v, b, b.x, b.y, x, y, 6), b.a));
        cutBy(V.step(v, dt, { player: P, enemies: alive.map((f) => f.m).concat(boss ? [boss, ...boss.roots] : []), doors: R.doors, noise: R.noise, thick: boss?.thick || 0 }), 0);
        for (const f of R.foes) { if (f.hp > 0) for (const e of f.step(f.m, dt, env)) { if (e.type === 'hit') R.hit(e.by); if (e.type === 'pop') { pop(e); f.hp = 0; } if (e.type === 'crush') cutBy(V.crush(v, e.x, e.y, e.r), f.m.angle); if (e.type === 'knock') { const o = R.foes[e.id].m; if (R.free(o.x + e.dx * 26, o.y + e.dy * 26)) { o.x += e.dx * 26; o.y += e.dy * 26; } } } f.fit(f.m, f.fig, P, env); R.over(f, dt); if (f.kind === 'puff' && f.hp <= 0) f.gone = true; }
        if (boss) { boss.wince = (boss.wince ?? 9) + dt; for (const e of CE.stepPerennial(boss, dt, env)) if (e.type === 'hit') R.hit(e.by); boss.flash = boss.wince < 0.09; CF.fitPerennial(boss, fig, P); }
        CE.stepClouds(clouds, sneeze, dt, env); for (const c of clouds) { CF.fitCloud(c, c.fig, P); CF.fitBurst(c, c.burst); } CF.fitVines(v, view, dt, R.noise);
      },
      under(ctx, env2) { for (const c of clouds) CA.drawPollen(ctx, c.fig, env2); CA.drawVines(ctx, art, view, env2); },
      figures(ctx, env2) { if (boss) CA.drawPerennial(ctx, fig, env2); R.drawFigures(ctx, env2, 'draw'); for (const c of clouds) CA.drawPuff(ctx, c.burst, env2); },
      tells(ctx, env2) { for (const c of clouds) CA.drawPollenTell(ctx, c.fig, env2); CA.drawVinesTell(ctx, art, view, env2); if (boss) CA.drawPerennialTell(ctx, fig, env2); R.drawFigures(ctx, env2, 'tell'); if (sneeze.left > 0) CA.drawSneeze(ctx, CF.fitSneeze(sneeze, P, R.aim, sz), env2); CA.drawVineNoise(ctx, 40, 34, view, env2); },
    };
  },
  shots: [
    ['snapdragon warns', 0, (s) => s.R.foes.some((f) => f.kind === 'snap' && f.hp > 0 && f.m.state === 'warn' && f.m.k > 0.55)], ['hedge hog warns', 0, (s) => s.R.foes.some((f) => f.kind === 'hog' && f.hp > 0 && f.m.state === 'curl' && f.m.k > 0.55)], ['mantiscript warns', 0, (s) => s.R.foes.some((f) => f.kind === 'mantis' && f.hp > 0 && f.m.state === 'unfold' && f.m.k > 0.6), (s) => { const f = s.R.foes.find((q) => q.kind === 'mantis' && q.hp > 0), p = s.R.player; if (f) for (let k = 0; k < 24; k++) { const x = p.x + Math.cos(k) * 55, y = p.y + Math.sin(k) * 55; if (s.R.free(x, y)) { f.m.x = x; f.m.y = y; break; } } }], ['sneezing in a cloud', 0, (s) => s.sneeze.left > 0 && s.sneeze.left < 1.8 && s.clouds.length],
    ['lash warning', 1, (s) => s.boss.state === 'warn' && s.boss.attack === 'lash' && s.boss.k > 0.6], ['lash', 1, (s) => s.boss.state === 'attack' && s.boss.attack === 'lash' && s.boss.k > 0.3], ['roots bare', 1, (s) => s.boss.state === 'regrow' && s.boss.t > 1], ['seeds warning', 1, (s) => s.boss.state === 'warn' && s.boss.attack === 'seeds' && s.boss.k > 0.6], ['thorns warning', 1, (s) => s.boss.state === 'warn' && s.boss.attack === 'thorns' && s.boss.k > 0.5], ['thorns', 1, (s) => s.boss.state === 'attack' && s.boss.attack === 'thorns' && s.boss.k > 0.4],
  ],
};

BOOKS.clockwork = {
  name: '6 The Clockwork Archive',
  make(n, go) {
    const seed = 21 + n + go * 10, R = new Room(seed, n ? 'open' : 'scatter', KA.CLOCKWORK_THEME, { floor: KA.paintFloor, shelf: KA.paintShelf }), P = R.player, env = { ...R, player: P, playerVel: { x: 0, y: 0 }, playerSpeed: 200, dash: null }; if (n) { env.free = R.free; }
    const gs = env.gears = G.createGears({ rects: R.rects }, R.W, R.H, seed, n ? { keepOut: [KE.grandfatherKeepOut(R.W, R.H)] } : {}), gf = gs.list.map(() => ({})), letters = [], lf = {};
    const H = { tick: [KF.fitTick, KA.drawTick, KA.drawTickTell], shark: [KF.fitShark, KA.drawShark, KA.drawSharkTell], crab: [KF.fitCrab, KA.drawCrab, KA.drawCrabTell], cuckoo: [KF.fitCuckoo, KA.drawCuckoo, KA.drawCuckooTell] };
    const put = (kind, m, hp) => R.add(m, { kind, fit: H[kind][0], draw: H[kind][1], tell: H[kind][2] }, hp); let boss = null, fig = null, dash = 0, turn = 9;
    if (n) { boss = KE.newGrandfather(env); fig = figure(); P.y = R.H * 0.75; } else { for (let i = 0; i < 2; i++) { let q = R.spot(260); put('tick', KE.newTick(q.x, q.y), 6); q = R.spot(200); put('shark', KE.newShark(q.x, q.y, R.rng), 10); } let q = R.spot(260, 20); put('crab', KE.newCrab(q.x, q.y), 14); const c = KE.cuckooSpot({ ...env, rng: R.rng }); put('cuckoo', KE.newCuckoo(c.x, c.y, R.rng), 14); }
    const seg = (L, q) => { const dx = L.x1 - L.x0, dy = L.y1 - L.y0, t = clamp(((q.x - L.x0) * dx + (q.y - L.y0) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(q.x - L.x0 - dx * t, q.y - L.y0 - dy * t); };
    const danger = (q) => R.foes.some(({ kind, m, hp }) => hp > 0 && m.t > REACT && ((kind === 'tick' && m.state === 'warn' && within(m, q, 135)) || (kind === 'shark' && m.line && seg(m.line, q) < 32))) || !!(boss && boss.t > REACT * (boss.state !== 'sweep') && ((boss.swing && (boss.state === 'point' || boss.state === 'sweep') && KE.inSweep(boss.swing, q.x, q.y, 14)) || (boss.state === 'warnWeights' && boss.targets.some((s) => within(s, q, s.r + 9)))));
    const each = (e) => { if (e.type === 'hit') R.hit(e.by); if (e.type === 'letter') letters.push({ ...e, t: 0 }); if (e.type === 'pages') { if (e.by === 'crab') { letters.length = 0; R.shoot(e.list, { own: true, by: e.by }); } else R.shoot(e.list, { by: e.by }); } if (e.type === 'burst') for (const f of R.foes) if (f.kind !== 'tick' && within(f.m, e, e.r + f.m.r)) { f.hp -= 6; f.wince = 0; } };
    return {
      R, boss, gs, step(dt) {
        const alive = R.foes.filter((f) => f.hp > 0), T = alive.filter((f) => !f.m.under).map((f) => ({ x: f.m.x, y: f.m.y, r: f.m.r, take: (d) => { f.hp -= d; f.wince = 0; } })); if (boss) T.push({ x: boss.x, y: boss.y, r: boss.r, take: () => { boss.wince = 0; } });
        R.play(dt, T, danger, (b) => G.bend(gs, b, dt)); env.playerVel.x = P.vx; env.playerVel.y = P.vy; const c = G.carry(gs, P.x, P.y, P.r, dt, 200); if (R.free(P.x + c.dx, P.y + c.dy)) { P.x += c.dx; P.y += c.dy; }
        const ride = R.foes.find((f) => f.kind === 'tick' && f.m.state === 'ride'); dash = ride ? (ride.m.count <= 2 ? 0.1 : 0) : 0; env.dash = dash ? { x: Math.cos(R.aim), y: Math.sin(R.aim) } : null;
        if ((turn -= dt) < 0) { turn = 12; G.reverseGears(gs); } G.updateGears(gs, dt, { noise: R.noise = n ? 0.7 : 0.45, walkSpeed: 200 }); gs.list.forEach((g, i) => KF.fitGear(g, gf[i], !!boss));
        env.enemies = alive.filter((f) => f.kind !== 'tick').map((f) => f.m); KE.stepAll(alive.map((f) => f.m), dt, env).forEach(each);
        for (const f of R.foes) { if (f.m.dead) f.gone = true; f.fit(f.m, f.fig, P); R.over(f, dt); } if (!R.foes.some((f) => f.kind === 'crab' && f.hp > 0)) letters.length = 0;
        if (boss) { env.hpFrac = R.t < 22 ? 1 : R.t < 48 ? 0.5 : 0.2; boss.wince = (boss.wince ?? 9) + dt; KE.step(boss, dt, env).forEach(each); boss.flash = boss.wince < 0.09; KF.fitGrandfather(boss, fig, P); }
        for (const l of letters) l.t += dt; for (const h of R.pages) G.bend(gs, h, dt, true); R.stepPages(dt);
      },
      under(ctx, env2) { for (const g of gf) KA.drawGear(ctx, g, env2); },
      figures(ctx, env2) { if (boss) KA.drawGrandfather(ctx, fig, env2); R.drawFigures(ctx, env2, 'draw'); for (const l of letters) KA.drawLetter(ctx, KF.fitLetter(l, lf, l.t), env2); for (const h of R.pages) if (h.own) KA.drawLetter(ctx, KF.fitLetter(h, lf, h.t), env2); },
      tells(ctx, env2) { for (const g of gf) KA.drawGearTell(ctx, g, env2); if (boss) KA.drawGrandfatherTell(ctx, fig, env2); R.drawFigures(ctx, env2, 'tell'); for (const l of letters) KA.drawLetterTell(ctx, KF.fitLetter(l, lf, l.t), env2); for (const h of R.pages) if (h.own) KA.drawLetterTell(ctx, KF.fitLetter(h, lf, h.t), env2); KA.drawGearNoise(ctx, 16, 12, R.noise, env2); },
    };
  },
  shots: [
    ['tick crouches', 0, foe('tick', 'warn', 0.55)], ['tick on the back', 0, (s) => s.R.foes.some((f) => f.m.state === 'ride' && f.m.count === 3), (s) => { const m = s.R.foes.find((f) => f.kind === 'tick' && f.hp > 0)?.m, p = s.R.player; if (m) Object.assign(m, { state: 'jump', t: 0, dur: 0.35, x: p.x + 8, y: p.y, tx: p.x, ty: p.y }); }], ['shark warns', 0, foe('shark', 'warn', 0.55)], ['crab types', 0, foe('crab', 'type', 0.8)], ['ding', 0, foe('crab', 'ding', 0.4)], ['cuckoo warns', 0, foe('cuckoo', 'warn', 0.5)], ['gears about to turn', 0, (s) => s.gs.state === 'warn' && s.gs.k > 0.2],
    ['pendulum warning', 1, bossIs('point', 0.6)], ['pendulum', 1, bossIs('sweep', 0.4)], ['chime warning', 1, bossIs('warnChime', 0.6)], ['chime', 1, bossIs('chime', 0.4)], ['stopped', 1, bossIs('stopped', 0.3)], ['weights warning', 1, bossIs('warnWeights', 0.6)], ['weights falling', 1, bossIs('warnWeights', 0.93)],
  ],
};

const toArm = (s) => { const f = s.R.foes.find((q) => q.kind === 'arm'); s.R.holdFire = true; s.R.books.length = 0; f.hp = 9; Object.assign(f.m, { state: 'hidden', cd: 0, t: 0 }); s.R.player.x = f.m.x + f.m.dx * 70; s.R.player.y = f.m.y + f.m.dy * 70; };
const toQuiet = (s) => { const P = s.R.player; s.R.holdFire = true; s.R.books.length = 0; P.x = s.R.W / 2; P.y = s.R.H / 2; Object.assign(s.q, { x: P.x + 80, y: P.y - 10, state: 'hunt', t: 0 }); };
BOOKS.horror = {
  name: '3 The Horror', rooms: [0],
  make(n, go) {
    const seed = 31 + go * 10, R = new Room(seed, 'scatter', HA.HORROR_THEME, { hue: HA.HORROR_WING.floorHue }), P = R.player, path = QO.makePath(R.solid, R.cols, R.rows, CELL), sounds = [], lf = R.lamps.map(() => ({})), one = figure(), env = { W: R.W, H: R.H, player: P, playerSpeed: 200, noise: 0.5, path, free: path.free, lamps: R.lamps.map(([x, y]) => ({ x, y })), doors: R.doors, bookHits: [] };
    const q = QO.newQuietOne(seed, env), H = { squeaker: [HE.squeakerStep, HF.fitSqueaker, HA.drawSqueaker, HA.drawSqueakerTell], arm: [HE.longArmStep, HF.fitLongArm, HA.drawLongArm, HA.drawArmTell], whisper: [HE.whispererStep, HF.fitWhisperer, HA.drawWhisperer, HA.drawWhisperTell] }; let stepT = 0;
    const put = (kind, m, hp) => R.add(m, { kind, step: H[kind][0], fit: H[kind][1], draw: H[kind][2], tell: H[kind][3] }, hp);
    for (let i = 0; i < 4; i++) { const a = R.spot(120, 12); put('squeaker', HE.newSqueaker(a.x, a.y), 99); } for (let i = 0; i < 2; i++) { const a = R.spot(200); put('whisper', HE.newWhisperer(a.x, a.y, i + seed), 9); } const gaps = HE.longArmSpots(R.solid, R.cols, R.rows, CELL); for (let i = 0; i < 4 && gaps.length; i++) { const g = gaps[R.rng.int(0, gaps.length - 1)]; put('arm', HE.newLongArm(g.x, g.y, g.dx, g.dy), 7); }
    const danger = (p) => (q.state === 'reach' && q.t > REACT && QO.inWedge(q, q.facing, p, 1.1)) || R.foes.some(({ kind, m }) => kind === 'arm' && (m.state === 'warn' ? m.t > REACT : m.state === 'grab') && HE.inGrab(m, p, 1.1));
    return {
      R, q, step(dt) {
        const T = R.foes.filter((f) => f.hp > 0 && f.kind !== 'squeaker' && (f.kind !== 'arm' || HE.longArmHittable(f.m))).map((f) => ({ x: f.m.x + (f.m.dx || 0) * 10, y: f.m.y + (f.m.dy || 0) * 10, r: f.m.r, take: () => { f.hp--; f.wince = 0; f.struck = true; } })); sounds.length = 0; env.bookHits.length = 0; const thrown = R.books.length;
        R.play(dt, T, danger, (b, x, y) => { if (Math.hypot(x - q.x, y - q.y) < q.r + 6) { env.bookHits.push({ dx: b.vx, dy: b.vy }); b.gone = true; } });
        if ((stepT -= dt) <= 0 && Math.hypot(P.vx, P.vy) > 20) { stepT = 0.3; sounds.push({ x: P.x, y: P.y, kind: 'step' }); } if (R.books.length > thrown) sounds.push({ x: P.x, y: P.y, kind: 'throw' });
        for (const f of R.foes) { for (const e of f.step(f.m, dt, { W: R.W, H: R.H, player: P, hit: f.struck, defeated: f.hp <= 0 })) { if (e.type === 'sound') sounds.push(e); if (e.type === 'hit') R.hit(f.kind); } f.struck = false; f.wince += dt; f.m.flash = f.wince < 0.09; f.fit(f.m, f.fig, P); }
        env.sounds = sounds; for (const e of QO.step(q, dt, env)) if (e.type === 'hit' && e.target === 'player') R.hit('quiet'); HF.fitQuiet(q, one, P); env.lamps.forEach((l, i) => HF.fitFlicker(q, l, lf[i]));
      },
      figures(ctx, env2) { R.drawFigures(ctx, env2, 'draw'); HA.drawQuietOne(ctx, one, env2); },
      tells(ctx, env2) { for (const p of q.prints) HA.drawFootprint(ctx, p, env2); for (const l of lf) HA.drawLampFlicker(ctx, l, env2); R.drawFigures(ctx, env2, 'tell'); HA.drawQuietTell(ctx, one, env2); },
    };
  },
  shots: [
    ['the quiet one hunts', 0, (s) => s.q.state === 'hunt' && s.q.t > 0.8], ['squeaker squeals', 0, foe('squeaker', 'squeal', 0.2)], ['whisperer shouts', 0, foe('whisper', 'shout', 0.2)], ['driven off', 0, (s) => s.q.state === 'driven' && s.q.k > 0.3],
    ['it reaches', 0, (s) => s.q.state === 'reach' && s.q.k > 0.5, toQuiet], ['it strikes', 0, (s) => s.q.state === 'strike' && s.q.k > 0.1, toQuiet], ['long arm warns', 0, foe('arm', 'warn', 0.3), toArm], ['long arm grabs', 0, foe('arm', 'grab', 0.2), toArm],
  ],
};

/** Force the pen's next attack. */
const next = (i) => (s) => { if (s.pen.state !== 'idle') { s.pen.state = 'idle'; } s.pen.i = i; s.pen.left = 0.05; s.R.player.x = s.boss.x + 110; s.R.player.y = s.boss.y + 120; };
const near = (kind, d) => (s) => { const f = s.R.foes.find((q) => q.kind === kind && q.hp > 0), p = s.R.player; if (f) for (let k = 0; k < 24; k++) { const x = p.x + Math.cos(k) * d, y = p.y + Math.sin(k) * d; if (s.R.free(x, y) && s.R.sees(p, { x, y })) { f.m.x = x; f.m.y = y; break; } } };
BOOKS.western = {
  name: '4 The Western', rooms: [0, 1],
  make(n, go) {
    const seed = 41 + n + go * 10, R = new Room(seed, n ? 'open' : 'scatter', WA.WESTERN_THEME, { hue: WA.WESTERN_WING.floorHue }), P = R.player, clouds = [], coins = [], wind = WE.newWind(R.rng), Z = 844 / R.W, hit = n ? 88 : 46;
    const H = { tumble: [WF.fitTumble, WA.drawTumblepage, WA.drawTumblepageTell], rattler: [WF.fitRattler, WA.drawRattlespine, WA.drawRattlespineTell], dust: [WF.fitDust, WA.drawDustJacket, WA.drawDustJacketTell], vulture: [WF.fitVulture, WA.drawVulture, WA.drawVultureTell] }, D = WE.WESTERN_DEF;
    const put = (kind, x, y, hp) => R.add({ id: R.foes.length, x, y, r: D[kind].r }, { kind, fit: H[kind][0], draw: H[kind][1], tell: H[kind][2] }, hp * 3); for (const [k, c] of n ? [['tumble', 3]] : [['tumble', 3], ['rattler', 2], ['dust', 2], ['vulture', 1]]) for (let i = 0; i < c; i++) { const a = R.spot(200); put(k, a.x, a.y, D[k].hp); }
    for (let i = 0; i < 8; i++) { const a = R.spot(60); coins.push({ id: i, x: a.x, y: a.y, value: 1 }); }
    const boss = n ? { x: R.W / 2, y: R.H * 0.38, r: 34, hp: 100, wince: 9 } : null, pen = WE.newPen(), fig = figure(), duel = DU.createDuel(seed, n ? 5 : 2), live = []; DU.startRoom(duel, { boss: !!n }); duel.autoAt = 3; if (boss) P.y = R.H * 0.75;
    let v = DU.view(duel), slinger = null, frozen = false, r0 = 130, hand = null, react = 0; const sf = figure(), o = { bell: {}, ring: {}, hand: {}, btn: {}, res: {}, vol: {} }, hits = [], btn = { x: 844 - 105, y: 390 - 46, r: 34 };
    const duelEnv = () => ({ noise: R.noise, roomT: R.t, enemies: R.foes.filter((f) => f.hp > 0).length + (boss ? 1 : 0), roomFines: 40, nearest: 300, bossHp: boss ? boss.hp / 100 : 1, player: P, targets: [...R.foes.filter((f) => f.hp > 0).map((f) => ({ id: f.m.id, x: f.m.x, y: f.m.y, gunslinger: f === slinger })), ...(boss ? [{ id: 'boss', x: boss.x, y: boss.y, boss: true }] : []), ...(slinger && !R.foes.includes(slinger) ? [{ id: 'g', x: slinger.m.x, y: slinger.m.y, gunslinger: true }] : [])] });
    const event = (e) => {
      if (e.type === 'freeze') frozen = true; if (e.type === 'unfreeze') frozen = false; if (e.type === 'duelStart') R.holdFire = true; if (e.type === 'throwsOn') R.holdFire = false;
      if (e.type === 'stepOut') { let g = boss; if (!boss) { const a = R.spot(200, 24, 330); slinger = { m: { x: clamp(a.x, 260, R.W - 420), y: clamp(a.y, 150, R.H - 150), r: 15 } }; g = slinger.m; } const L = WA.duelLayout(844, 390, { x: g.x * Z, y: g.y * Z }, hit * Z, btn, { x: P.x * Z, y: P.y * Z }); r0 = L.r0 / Z; hand = L.hand; }
      if (e.type === 'shot') { hits.push({ x: e.x, y: e.y, r: 18, angle: Math.atan2(e.y - P.y, e.x - P.x), t: 0, n: e.n, hero: P, last: e.last, boss: e.boss }); const f = R.foes[e.id]; if (f) f.hp = 0; if (e.boss) boss.hp -= 12; }
    };
    const danger = (q) => R.foes.some(({ kind, m, hp }) => kind === 'rattler' && hp > 0 && (m.state === 'warn' || m.state === 'strike') && WF.lassoHits({ x: m.lx, y: m.ly, aim: m.facing, len: m.reach, width: 30 }, q)) || !!(boss && pen.since > REACT * !/^(fan|blot|lasso)$/.test(pen.state) && ((/lasso/i.test(pen.state) && WF.lassoHits({ x: boss.x, y: boss.y, aim: pen.facing, len: pen.range, width: 34 }, q)) || (/blot/i.test(pen.state) && Math.hypot(q.x - pen.tx, q.y - pen.ty) < 62)));
    return {
      R, boss, pen, duel, get v() { return v; }, step(dt) {
        R.noise = 0.65; const T = R.foes.filter((f) => f.hp > 0 && WE.aimable(clouds, f.m, P)).map((f) => ({ x: f.m.x, y: f.m.y, r: f.m.r, take: (d) => { f.hp -= d; f.wince = 0; } })); if (boss) T.push({ x: boss.x, y: boss.y, r: boss.r, take: () => { boss.hp = Math.max(boss.hp - 0.35, DU.bossFloor(duel) * 100, 1); boss.wince = 0; } });
        if (v.state === 'volley' || slinger || (boss && DU.holdsRoom(duel))) { const h = { x: P.x, y: P.y }; R.play(dt, T, () => false); P.x = h.x; P.y = h.y; } else R.play(dt, T, danger);
        const e = duelEnv(); DU.step(duel, dt, e).forEach(event); v = DU.view(duel); if (v.state === 'now' && (react += dt) > 0.14) { DU.tap(duel, 0, e).events.forEach(event); react = 0; v = DU.view(duel); } if (v.state === 'result' && v.k > 0.95) slinger = null; for (const h of hits) h.t += dt; while (hits.length && hits[0].t > 1.4) hits.shift();
        const W = WE.windAt(wind, R.t);
        if (!frozen) for (const f of R.foes) if (f.hp > 0) {
          const m = f.m, sp = D[f.kind].speed, go = (x, y) => { if (R.free(m.x + x + Math.sign(x) * m.r, m.y)) m.x += x; else if (f.kind === 'tumble') WE.tumbleBounce(m, -Math.sign(x), 0); if (R.free(m.x, m.y + y + Math.sign(y) * m.r)) m.y += y; else if (f.kind === 'tumble') WE.tumbleBounce(m, 0, -Math.sign(y)); };
          if (f.kind === 'tumble') { const q = WE.tumbleStep(m, dt, { wind: W, speed: sp }); go(q.mx, q.my); } else if (f.kind === 'rattler') { const q = WE.rattlerStep(m, dt, { player: P, speed: sp, rng: R.rng }); go(q.mx, q.my); } else if (f.kind === 'dust') { const q = WE.dustStep(m, dt, { player: P, speed: sp, rng: R.rng }); go(q.mx, q.my); if (q.cloud) WE.addCloud(clouds, q.cloud.x, q.cloud.y); }
          else { const q = WE.vultureStep(m, dt, { player: P, coins, rng: R.rng }); if (q.take !== null) coins.splice(coins.findIndex((c) => c.id === q.take), 1); } if (f.kind !== 'vulture' && Math.hypot(m.x - P.x, m.y - P.y) < m.r + P.r - 3) R.hit(f.kind);
        }
        WE.cloudsStep(clouds, frozen ? 0 : dt); for (const c of clouds) c.fig ||= {}; for (const f of R.foes) { if (!f.m.state) continue; f.fit(f.m, f.fig, P); R.over(f, dt); } for (const c of clouds) WF.fitDustCloud(c, c.fig);
        if (boss) { boss.wince += dt; boss.flash = boss.wince < 0.06; for (const q of WE.penStep(pen, dt, { x: boss.x, y: boss.y, player: P, hold: DU.holdsRoom(duel) || DU.duelPending(duel, e) })) { if (q.type === 'shot') R.shoot([{ x: boss.x, y: boss.y, vx: Math.cos(q.angle) * q.speed, vy: Math.sin(q.angle) * q.speed }], { by: 'pen' }); if (q.type === 'lasso' || q.type === 'blot') live.push({ ...q, t: 0 }); } for (const l of live) { l.t += dt; if ((l.type === 'lasso' ? WF.lassoHits : WF.blotHits)(l, P)) R.hit(l.type); } while (live.length && live[0].t > live[0].live) live.shift(); WF.fitPen(pen, boss, fig, P, v, duel); if (v.figure !== 'idle') fig.facing = Math.atan2(P.y - boss.y, P.x - boss.x); }
        if (slinger) { WF.fitDuelist(duel, v, slinger.m, sf); sf.facing = Math.atan2(P.y - slinger.m.y, P.x - slinger.m.x); } if (!frozen) R.stepPages(dt);
      },
      under(ctx) { for (const c of coins) { ctx.fillStyle = '#ffcf4a'; ctx.beginPath(); ctx.arc(c.x, c.y, 6, 0, TAU); ctx.fill(); } },
      figures(ctx, env2) { if (boss) WA.drawFastestPen(ctx, fig, env2); R.drawFigures(ctx, frozen ? { ...env2, motion: false } : env2, 'draw'); if (slinger) WA.drawGunslinger(ctx, sf, env2); for (const c of clouds) WA.drawDustCloud(ctx, c.fig, env2); },
      tells(ctx, env2) {
        const css = (fn) => { ctx.save(); ctx.scale(1 / Z, 1 / Z); fn(); ctx.restore(); }, g = boss || slinger?.m; css(() => { const k = WF.edges(v); if (k) WA.drawEdges(ctx, 844, 390, k, env2); });
        if (boss) WA.drawFastestPenTell(ctx, fig, env2); R.drawFigures(ctx, frozen ? { ...env2, motion: false } : env2, 'tell'); if (slinger) WA.drawGunslingerTell(ctx, sf, env2);
        if (g) { const r = WF.fitRing(duel, v, g.x, g.y, hit, r0, o.ring); if (r) WA.drawDuelRing(ctx, r, env2); } const q = WF.fitVolley(v, P, o.vol); if (q) { WA.drawFanHand(ctx, q.hand, env2); if (q.shot) WA.drawFanShot(ctx, q.shot, env2); }
        for (const h of hits) if (h.last) WA.drawSlam(ctx, { ...h, k: h.t / 1.2, r: h.boss ? 34 : 18 }, env2); else WA.drawFanHit(ctx, { ...h, k: h.t / 1.4 }, env2); if (q) WA.drawFanCount(ctx, P.x + 60, P.y - 50, q.count, env2);
        css(() => { const b = WF.fitBell(duel, v, o.bell); if (b) { WA.drawBell(ctx, 422, 0, { ...b, s: 1 }, env2); } const h = WF.fitHand(duel, v, o.hand); if (h && hand && v.state !== 'volley' && v.state !== 'result') WA.drawHandClose(ctx, hand.x, hand.y, hand.w, hand.h, h, env2); const d = WF.fitButton(duel, v, o.btn); if (d) WA.drawDrawButton(ctx, btn.x, btn.y, btn.r, d, env2); const z = WF.fitResult(duel, v, o.res); if (z) WA.drawDuelResult(ctx, 422, 60, z, env2); });
      },
    };
  },
  shots: [
    ['rattlespine warns', 0, foe('rattler', 'warn', 0.6), near('rattler', 95)], ['rattlespine strikes', 0, foe('rattler', 'strike', 0.4)], ['dust jacket warns', 0, foe('dust', 'warn', 0.6), near('dust', 110)], ['dust hides', 0, foe('dust', 'idle', 0.5)],
    ['vulture picks a coin', 0, foe('vulture', 'warn', 0.6), (s) => { s.R.holdFire = true; const f = s.R.foes.find((q) => q.kind === 'vulture'); f.hp = 30; f.gone = false; f.dead = 9; f.m.state = 'circle'; f.m.left = 0.05; }],
    ['the bell', 1, (s) => s.v.state === 'toll' && s.v.toll === 2 && s.v.k > 0.4, (s) => { s.boss.hp = 75; }], ['the ring closes', 1, (s) => s.v.state === 'ring' && s.v.k > 0.6], ['now', 1, (s) => s.v.state === 'now' && s.v.k > 0.3], ['fanning', 1, (s) => s.v.state === 'volley' && s.v.volley.n >= 2], ['clean', 1, (s) => s.v.state === 'result' && s.v.k > 0.3],
    ['fan warning', 1, (s) => s.pen.state === 'warnFan' && s.pen.k > 0.6, next(0)], ['fan', 1, (s) => s.pen.state === 'fan' && s.pen.shot === 3], ['lasso warning', 1, (s) => s.pen.state === 'warnLasso' && s.pen.k > 0.6, next(1)], ['lasso', 1, (s) => s.pen.state === 'lasso' && s.pen.k > 0.2], ['blot warning', 1, (s) => s.pen.state === 'warnBlot' && s.pen.k > 0.8, next(2)], ['blot', 1, (s) => s.pen.state === 'blot' && s.pen.k > 0.2],
    ['saloon duel, bluff', 0, (s) => s.v.ring?.broken, (s) => { s.duel.state === 'over' && Object.assign(s.duel, { state: 'idle', done: 0, autoAt: 0, lastBluff: false }); s.duel.cfg.bluff = 1; }],
  ],
};

/** Wait for the boss's next attack of this kind: the others are cut short. Room 0 = The Night Editor, 1 = Old Inkmaw and the tide. */
const only = (...ks) => (s) => { s.only = ks; };
BOOKS.bosses = {
  name: '1 and 2, the bosses and the tide', rooms: [0, 1],
  make(n, go) {
    const seed = 51 + n + go * 10, R = new Room(seed, 'open', THEMES[1], { hue: n ? 190 : 265 }), P = R.player, boss = n ? IM.newInkmaw(seed, R) : NE.newEditor(seed, R), f = figure(), o = {}, h = {}, globs = [], tide = n ? NT.newNoiseTide({ cols: R.cols, rows: R.rows, cell: CELL, solid: R.solid }, { chapter: 5, seed }) : null, sheet = n ? SA.makeTide(BF.tideRoom(tide)) : null, slowAt = (x, y) => (n ? NT.worstSlow(tide, x, y) * IM.poolSlow(boss, x, y) : 1);
    const env = { W: R.W, H: R.H, player: P, playerVel: { x: 0, y: 0 }, playerSpeed: 200, free: R.free, slowAt, hpFrac: 1 }, S = { R, boss, tide, only: null }; P.y = R.H * 0.75;
    const danger = (q) => !!boss.tell && boss.t > REACT && (n ? IM.inkDanger(boss.tell, q.x, q.y, q.r * 1.3) : boss.state.startsWith('warn') && NE.tellDanger(boss.tell, q.x, q.y, q.r * 1.3));
    return Object.assign(S, {
      step(dt) {
        R.noise = 0.75; env.noise = R.noise; env.playerVel.x = P.vx; env.playerVel.y = P.vy; env.hpFrac = R.t < 14 ? 1 : R.t < 30 ? 0.6 : 0.3; boss.wince = (boss.wince ?? 9) + dt;
        R.play(dt, boss.under || boss.dmgMult === 0 ? [] : [{ x: boss.x, y: boss.y, r: boss.r, take: () => { boss.wince = 0; } }], danger);
        if (n) { const t = NT.stepTide(tide, dt, env); S.fell = t.some((e) => e.type === 'fell') || (S.fell && boss.state === 'stuck'); env.level = tide.level; env.wetAt = (x, y) => NT.wetAt(tide, x, y); }
        for (const e of n ? IM.stepInkmaw(boss, dt, env) : NE.stepEditor(boss, dt, env)) { if (e.type === 'hit') R.hit(e.by); if (e.type === 'pages') R.shoot(e.list, { by: e.by }); if (e.type === 'warn' && S.only && !S.only.includes(e.what) && e.what !== 'rise') { boss.t = boss.dur; boss.cut = true; } else if (e.type === 'warn') boss.cut = false; }
        boss.flash = boss.wince < 0.06; if (n) { BF.fitInkmaw(boss, f, P); BF.fitGlobs(boss, globs); } else BF.fitEditor(boss, f); R.stepPages(dt);
      },
      under(ctx, env2) { if (n) { SA.drawTide(ctx, sheet, tide, env2); for (const q of boss.pools) SA.drawInkPool(ctx, q, env2); } else if (!NA.DESK_POSES.includes(f.pose)) { ctx.save(); ctx.translate(NE.editorHome(R.W, R.H).x, NE.editorHome(R.W, R.H).y + 26); NA.drawEditorDesk(ctx, boss.phase - 1); ctx.restore(); } },
      figures(ctx, env2) { if (n) SA.drawInkmaw(ctx, f, env2); else { ctx.save(); ctx.translate(boss.x, boss.y); NA.drawNightEditor(ctx, f, env2); ctx.restore(); } },
      over(ctx, env2) { const l = n ? BF.wadeLevel(tide, P.x, P.y) : 0; if (l) SA.drawWade(ctx, { x: P.x, y: P.y, r: 13 }, l, env2); },
      tells(ctx, env2) {
        if (n) { SA.drawTideTell(ctx, sheet, tide, env2); for (const q of boss.pools) SA.drawInkPoolTell(ctx, q, env2); SA.drawInkmawTell(ctx, f, env2); for (const g of globs) SA.drawInkGlob(ctx, g, env2); SA.drawTideGauge(ctx, 14, 14, tide, env2); return; }
        const t = BF.fitEditorTell(boss, P, o), q = BF.fitEditorHit(boss, h); ctx.save(); ctx.translate(boss.x, boss.y); if (t) NA.drawEditorTell(ctx, t.kind, t, env2); if (q) NA.drawEditorHit(ctx, q.kind, q, env2); ctx.restore();
      },
    });
  },
  shots: [
    ['asleep', 0, (s) => s.boss.state === 'asleep' && s.boss.k > 0.3], ['pen warning', 0, bossIs('warnPen', 0.6), only('pen')], ['pen', 0, bossIs('attackPen', 0.1)], ['stamp warning', 0, bossIs('warnStamp', 0.6), only('stamp')], ['stamp', 0, bossIs('attackStamp', 0.1)], ['storm warning', 0, bossIs('warnStorm', 0.6), only('storm')], ['storm', 0, bossIs('attackStorm', 0.4)],
    ['rises', 1, bossIs('rise', 0.4)], ['lunge warning', 1, bossIs('warnLunge', 0.6), only('lunge')], ['lunge', 1, bossIs('lunge', 0.6)], ['sweep warning', 1, bossIs('warnSweep', 0.6), only('sweep')], ['sweep', 1, bossIs('sweep', 0.4)], ['spit warning', 1, bossIs('warnSpit', 0.6), only('spit')], ['ink in the air', 1, bossIs('spit', 0.5)], ['water rising', 1, (s) => s.tide.dir === 1 && s.tide.level === 1 && s.tide.k > 0.5], ['stuck on the dry floor', 1, bossIs('stuck', 0.2)],
  ],
};

/** One room each for the Cat, the Janitor, the Archivist and the Deputy. Plain chasers; the player DASHes, throws and SHHH!es by the clock. */
const libIs = (act, k) => (s) => s.fig.act === act && s.fig.k > k;
BOOKS.librarians = {
  name: 'The librarians', rooms: [0, 1, 2, 3],
  make(n, go) {
    const seed = 71 + n + go * 10, R = new Room(seed, n === 3 ? 'open' : 'scatter', THEMES[1], { hue: 200 + n * 40 }), P = R.player, s = LR.newLibrarian(['cat', 'janitor', 'archivist', 'deputy'][n], seed), fig = {}, flying = [], o = { call: {}, hat: {}, ring: {}, hand: {}, btn: {}, res: {}, shot: {} }, Z = 844 / R.W, btn = { x: 844 - 105, y: 390 - 46, r: 34 };
    const env = { x: P.x, y: P.y, enemies: [], pages: R.pages, free: R.free, doors: R.doors, noise: 0.5 }, S = { R, s, fig, dashT: 0, dashAt: 1.4, shotAt: 1, shush: 0, react: 0, v: null, beaten: null }; LA.warmLibrarian(s.id); if (n === 3) s.charge = 0;
    const put = () => { const a = R.spot(200); R.add({ x: a.x, y: a.y, r: 14, t: 0, hp: 5, maxHp: 5, state: 'crawl', k: 0 }, { kind: 'foe', fit: (m, f) => { f.state = 'idle'; f.x = m.x; f.y = m.y; f.r = m.r; f.t = m.t; f.k = 0; f.facing = Math.atan2(P.y - m.y, P.x - m.x); }, draw: WA.drawDustJacket, tell: WA.drawDustJacketTell }, 5); }; for (let i = 0; i < 6; i++) put();
    const kill = (m, d) => { const f = R.foes.find((q) => q.m === m); if (f) { f.hp -= d; f.wince = 0; m.hp = f.hp; if (f.hp <= 0) { m.dead = true; env.beaten = (env.beaten || 0) + 1; } } };
    return Object.assign(S, {
      step(dt) {
        const calm = LR.duelCalm(s), live = R.foes.filter((f) => f.hp > 0); R.noise = 0.5; R.holdFire = calm.noThrow || s.hurlT >= 0 || (n === 1 && s.bucket === LR.TUNE.janitor.bucket); const x0 = P.x, y0 = P.y, books = R.books.length; env.beaten = 0; for (const f of live) f.m.t += dt;
        R.play(dt, live.map((f) => ({ x: f.m.x, y: f.m.y, r: f.m.r, take: (d) => kill(f.m, d) })), () => false); env.threw = R.books.length > books; if (calm.noThrow) { P.x = x0; P.y = y0; }
        if (n === 0 && R.t > S.dashAt) { S.dashAt = R.t + 1.6; S.dashT = 0.17; const t = live.sort((a, b) => Math.hypot(a.m.x - P.x, a.m.y - P.y) - Math.hypot(b.m.x - P.x, b.m.y - P.y))[0]; S.dir = t ? Math.atan2(t.m.y - P.y, t.m.x - P.x) : 0; }
        env.dashing = S.dashT > 0; if (env.dashing) { S.dashT -= dt; const x = P.x + Math.cos(S.dir) * 620 * dt, y = P.y + Math.sin(S.dir) * 620 * dt; if (R.free(x, y)) { P.x = x; P.y = y; } }
        if (n === 1 && (S.shotAt -= dt) <= 0 && live.length) { S.shotAt = 0.35; const m = live[(R.t * 7 | 0) % live.length].m, a = Math.atan2(P.y - m.y, P.x - m.x); R.shoot([{ x: m.x, y: m.y, vx: Math.cos(a) * 170, vy: Math.sin(a) * 170 }]); }
        env.x = P.x; env.y = P.y; env.aim = R.aim; env.moving = Math.hypot(P.vx, P.vy) > 20; env.enemies = live.map((f) => f.m); env.hurt = R.hurt === 0; env.shushed = n === 2 && s.traps.filter((q) => q.state === 'armed').length >= 3 && s.traps.some((q) => env.enemies.some((e) => Math.hypot(e.x - q.x, e.y - q.y) < 70)) && !s.traps.some((q) => q.state === 'burst');
        const ev = LR.stepLibrarian(s, dt, env); if (n === 1 && s.bucket >= LR.TUNE.janitor.bucket && live.length) LR.tryHurl(s, R.aim); if (n === 3 && !s.duel && R.t > 1) { s.charge = LR.TUNE.deputy.charge; ev.push(...LR.holdDuel(s, S.held = (S.held || 0) + dt, env).events); } else S.held = 0;
        if (s.duel?.d.state === 'now' && (S.react += dt) > 0.12) { ev.push(...LR.tapDuel(s, 0).events); S.react = 0; }
        for (const e of ev) { if (e.type === 'hiss') for (const q of e.scared) { q.e.flee = q.t; q.e.x += q.vx * 0.05; q.e.y += q.vy * 0.05; } if (e.type === 'sweep') for (const h of e.pages) R.pages.splice(R.pages.indexOf(h), 1); if (e.type === 'hurl') for (const a of e.angles) flying.push({ x: e.x, y: e.y, a, t: 0 }); if (e.type === 'trapBurst') for (const h of e.hits) kill(h.e, h.damage); if (e.type === 'duelClean') { S.beaten = e.e; e.e.gone = true; } if (e.type === 'duelEnd' && S.beaten) { kill(S.beaten, 99); S.beaten = null; } }
        for (const m of env.enemies) { m.flee = Math.max(0, (m.flee || 0) - dt); if (s.duel?.e === m) continue; const w = R.path(m.x, m.y, P.x, P.y) || { x: 0, y: 0 }, v = 62 * calm.pace * (m.flee ? -1 : 1) * dt, x = m.x + w.x * v, y = m.y + w.y * v; if (Math.hypot(m.x - P.x, m.y - P.y) > 30 || m.flee) { if (R.free(x, m.y)) m.x = x; if (R.free(m.x, y)) m.y = y; } }
        for (const h of flying) { h.t += dt; h.x += Math.cos(h.a) * 420 * dt; h.y += Math.sin(h.a) * 420 * dt; for (const m of env.enemies) if (!h.hit && !m.dead && Math.hypot(m.x - h.x, m.y - h.y) < 22) { h.hit = true; kill(m, 1.5); } } for (let i = flying.length - 1; i >= 0; i--) if (flying[i].t > 1 || flying[i].hit) flying.splice(i, 1);
        if (R.foes.filter((f) => f.hp > 0).length < 5) put(); for (const f of R.foes) { f.fit(f.m, f.fig); R.over(f, dt); } if (!calm.noShoot) R.stepPages(dt); S.v = LR.duelView(s); LF.fitLibrarian(s, fig);
      },
      under(ctx, e) { for (const t of fig.traps) LA.drawTrap(ctx, t, e.time, true); L1.drawHiss(ctx, P, fig); if (fig.act === 'sweep') L1.drawSweep(ctx, P, fig); },
      figures(ctx, e) { R.drawFigures(ctx, e, 'draw'); for (const h of flying) L1.drawHurled(ctx, h.x, h.y, h.a, h.t, true, 1); },
      hero(ctx) { fillEll(ctx, P.x, P.y + 12, 23, 10, 'rgba(0,0,0,0.35)'); LA.drawLibrarian(ctx, s.id, P, poseOf(R.hero, S.v ? Math.atan2(S.v.e.y - P.y, S.v.e.x - P.x) : R.aim, true), 0, false, 1.3, fig); },
      tells(ctx, e) {
        R.drawFigures(ctx, e, 'tell'); for (const t of fig.traps) LA.drawTrapTop(ctx, t, e.time, true); L1.drawHissTop(ctx, P, fig); if (fig.act === 'sweep') L1.drawSweepTop(ctx, P, fig); if (n === 1) L1.drawBucketPips(ctx, P, fig.bucket, 1.3, e.time, true); if (n === 3 && !S.v) LA.drawDuelReady(ctx, P, fig.charge, 1.3, e.time, true);
        const v = S.v, d = s.duel?.d; if (!v) return; const c = LF.fitCalledOut(v, e.time, o.call), h = LF.fitDuelist(v, P, e.time, o.hat), r = WF.fitRing(d, v, v.e.x, v.e.y, 46, 125, o.ring), b = LF.fitShot(v, P, LA.SMALL_SHOT, o.shot); if (c) LA.drawCalledOut(ctx, v.e, c); if (h) LA.drawDuelist(ctx, v.e, h); if (r) WA.drawDuelRing(ctx, r, e); if (b) WA.drawHugeBook(ctx, b, e);
        ctx.save(); ctx.scale(1 / Z, 1 / Z); const L = WA.duelLayout(844, 390, { x: v.e.x * Z, y: v.e.y * Z }, 46 * Z, btn, { x: P.x * Z, y: P.y * Z }), q = WF.fitHand(d, v, o.hand), t = WF.fitButton(d, v, o.btn), z = WF.fitResult(d, v, o.res); if (q && v.state !== 'volley' && v.state !== 'result') WA.drawHandClose(ctx, L.hand.x, L.hand.y, L.hand.w, L.hand.h, q, e); if (t) WA.drawDrawButton(ctx, btn.x, btn.y, btn.r, t, e); if (z) WA.drawDuelResult(ctx, 422, 60, z, e); ctx.restore();
      },
    });
  },
  shots: [
    ['the cat winds up', 0, libIs('hiss-windup', 0.5)], ['the hiss', 0, libIs('hiss', 0)], ['the mop', 1, libIs('sweep', 0.4)], ['bucket full', 1, (s) => s.s.bucket >= 3], ['the hurl', 1, libIs('hurl', 0.6)], ['laying a trap', 2, libIs('lay', 0.3)], ['traps armed', 2, (s) => s.fig.traps.filter((t) => t.state === 'armed').length >= 2], ['traps burst', 2, (s) => s.fig.traps.some((t) => t.state === 'burst')],
    ['called out', 3, libIs('call', 0.7)], ['the ring', 3, (s) => s.v?.state === 'ring' && s.v.k > 0.6], ['now', 3, (s) => s.v?.state === 'now' && s.v.k > 0.1], ['the shot', 3, (s) => s.v?.shot > 0.4], ['clean', 3, (s) => s.v?.state === 'result' && s.v.k > 0.25],
  ],
};

// ======================================================================
// Browser half
// ======================================================================
const NAMES = () => Object.keys(BOOKS);
/** One frame in the game's order: floor, decals, figures, player, dark, tells. */
function frame(cv, s) {
  const ctx = cv.getContext('2d'), R = s.R, z = cv.width / R.W, env = R.env(); R.bg ||= background(R); ctx.setTransform(z, 0, 0, z, 0, 0); ctx.globalAlpha = 1; ctx.lineJoin = ctx.lineCap = 'round';
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width / z, cv.height / z); ctx.drawImage(R.bg, 0, 0, R.W, R.H); s.under?.(ctx, env); s.figures(ctx, env); for (const b of R.books) book(ctx, b); if (s.hero) s.hero(ctx, env); else hero(ctx, R); s.over?.(ctx, env); if (!s.bright) lights(ctx, R, s.boss && !s.boss.dead ? s.boss : null); s.tells(ctx, env); R.drawPages(ctx);
}
if (IN_BROWSER) {
  /** Play until each moment comes (at most 150 s each room), and return { name: png data url }. */
  window.__shots = (id) => {
    const B = BOOKS[id], out = [], cv = document.createElement('canvas'); cv.width = 1688; cv.height = 780; const rooms = {};
    for (const [name, n, when, set] of B.shots) { let s = rooms[n]?.length ? rooms[n][0] : null; const t0 = performance.now(); for (let go = 0; go < 4; go++) { if (!s || s.R.t > 100) { s = B.make(n, go || 0); rooms[n] = [s]; } set?.(s); let ok = false; for (let i = 0; i < 60 * 70; i++) { s.step(DT); if (when(s)) { ok = true; break; } } if (ok) { frame(cv, s); out.push([name, cv.toDataURL('image/png'), s.R.t]); break; } s = null; if (performance.now() - t0 > 20000) break; } if (out.at(-1)?.[0] !== name) out.push([name, null, 0]); }
    return out;
  };
  if (location.hash !== '#shots') {
    const live = []; for (const id of NAMES()) for (const n of BOOKS[id].rooms || [0, 1]) { const h = document.createElement('h2'), cv = document.createElement('canvas'); h.textContent = `${BOOKS[id].name}${n ? ', the boss' : ''}`; cv.width = 1688; cv.height = 780; document.body.append(h, cv); live.push({ cv, id, n, s: null }); }
    let last = 0; const tick = (now) => { const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; for (const l of live) { const b = l.cv.getBoundingClientRect(); if (b.bottom < 0 || b.top > innerHeight) continue; l.s ||= BOOKS[l.id].make(l.n, 0); for (let t = dt; t > 0; t -= DT) l.s.step(Math.min(t, DT)); if (l.s.R.t > 120) l.s = null; else frame(l.cv, l.s); } requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  }
}

// ======================================================================
// Node half
// ======================================================================
const html = (js) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Books fit preview</title><style>body{margin:0;padding:16px;background:#14121a;color:#eee;font:16px/1.4 system-ui,sans-serif}canvas{display:block;width:844px;max-width:100%;height:auto;border-radius:8px}h2{font-size:18px;margin:20px 0 8px}</style><body><p>The real rules with the real art. The player walks and throws by itself.</p><script>${js}</script>`;
async function shots(out, join, writeFile) {
  const { chromium } = await import('playwright'), only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(','), b = await chromium.launch(), ids = NAMES().filter((n) => !only || only.includes(n)), missing = [];
  const one = async (id) => {
    const p = await b.newPage({ viewport: { width: 1688, height: 900 } }), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(`file://${join(out, 'preview.html')}#shots`); const list = await p.evaluate((i) => window.__shots(i), id).catch((e) => { throw new Error(`${id}: ${e.message}`); }); if (errs.length) throw new Error(`${id}: ${errs[0]}`);
    for (const [name, url] of list) if (url) await writeFile(join(out, `${id}-${name.replace(/\W+/g, '-')}.png`), Buffer.from(url.split(',')[1], 'base64')); else missing.push(`${id}: ${name}`);
    // one sheet per book, two moments across, to look at in one go
    await p.setContent(`<style>body{margin:0;background:#000;color:#fff;font:600 15px system-ui;display:grid;grid-template-columns:1fr 1fr;gap:6px;width:1688px}figure{margin:0}img{width:100%;display:block}figcaption{padding:3px 6px}</style>${list.filter((q) => q[1]).map(([n, u]) => `<figure><img src="${u}"><figcaption>${id}: ${n}</figcaption></figure>`).join('')}`); await p.screenshot({ path: join(out, `sheet-${id}.png`), fullPage: true }); await p.close();
  };
  await Promise.all([0, 1, 2, 3].map(async () => { while (ids.length) await one(ids.shift()); })); await b.close(); if (missing.length) console.log('never came up:', missing.join(' · '));
}
async function node() {
  const { build } = await import('esbuild'), { mkdir, writeFile } = await import('node:fs/promises'), { fileURLToPath } = await import('node:url'), { join, resolve } = await import('node:path');
  const self = fileURLToPath(import.meta.url), out = join(resolve(self, '../../..'), 'art-shots/fit'), t = Date.now(); await mkdir(out, { recursive: true });
  const js = (await build({ entryPoints: [self], bundle: true, format: 'iife', minify: true, write: false, target: 'es2021', logLevel: 'error', external: ['esbuild', 'playwright', 'node:*'], define: { 'import.meta.url': '""' } })).outputFiles[0].text.replace(/<\/script/g, '<\\/script');
  await writeFile(join(out, 'preview.html'), html(js)); if (process.argv.includes('--shots')) await shots(out, join, writeFile); console.log(`wrote ${out} in ${((Date.now() - t) / 1000).toFixed(0)} s`);
}
if (!IN_BROWSER) node().catch((err) => { console.error(err); process.exit(1); });
