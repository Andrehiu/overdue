// The second Masterworks in a room (rules and numbers: src/second-masterworks.js). main.js, companions.js, enemies.js and render.js call in here only when `stats.second` is on.
import { TAU } from './toon.js';
import { SPLASH_STRENGTH, applyChill, applyInk } from './status.js';
import { TUNE, addSpot, age, charge, steerTo, turnBack, volumeShare } from './second-masterworks.js';
import { books, cats, enemies, game, hazards, orbiterPositions, player, rings, settings, sound, stats } from './state.js';
import { addLight, burst } from './effects.js';
import { sim } from './sim.js';
import { ORBIT_DAMAGE } from './upgrades.js';

const piles = [], pools = [], papers = [], bolts = [], zap = { n: 0, sum: 0 };
let batT = 0, word = false;
export const secondState = { piles, pools, papers, bolts, zap };
export function clearSecond() { piles.length = pools.length = papers.length = bolts.length = 0; zap.n = zap.sum = 0; batT = 0; word = false; game.orbitAway = 0; }
const near = (x, y, r) => enemies.filter((e) => !e.dead && !e.under && Math.hypot(e.x - x, e.y - y) < r + e.r);

// ---- books
/** A book that would end here turns back instead (once). wall = it stopped at a shelf: it may hit everyone again. */
export function flyBack(b, wall) {
  if (b.back || b.giant || b.child) return false;
  b.back = b.flies = b.nohome = true; b.life = TUNE.back.life; b.pierce = stats.pierce + TUNE.back.pierce; b.dmgMult *= TUNE.back.mult; if (wall) b.hit.clear(); return true;
}
/** Books that steer themselves: on the way back, or the giant bird. Returns true when the book is done. */
export function flyStep(b, dt) {
  if (b.back) { const dx = player.x - b.x, dy = player.y - b.y; if (dx * dx + dy * dy < 400) return true; steerTo(b, dx, dy, 9, stats.projSpeed * TUNE.back.speed); return false; }
  if (game.state !== 'playing') return true;
  if ((b.again -= dt) <= 0) { b.again = TUNE.bird.again; b.hit.clear(); }
  b.fall = 1; b.pierce = 99; b.indirect = false;
  const t = sim.nearestEnemy(b.x, b.y, 2000), a = game.time * 1.4;   // nobody left: it circles over you
  const x = t ? t.x : player.x + Math.cos(a) * 80, y = t ? t.y : player.y + Math.sin(a) * 80;
  steerTo(b, x - b.x, y - b.y, TUNE.bird.turn * dt, TUNE.bird.speed); return false;
}
/** The Great Bird rises with a throw when it isn't in the air. */
export function launchBird() {
  if (books.some((b) => b.giant)) return;
  const B = TUNE.bird; sim.spawnBook(player.x, player.y, player.aim, { giant: true, flies: true, nohome: true, child: true, share: B.share, scale: B.scale, r: B.r, life: 1e9, pierce: 99, bounces: 0, wraps: 0, again: B.again });
}
/** The Omnibus: one volume for the whole throw. It counts as an angled book for Crossfire. */
export function throwVolume(a, shareOf, extra) {
  const V = TUNE.volume; return sim.spawnBook(player.x + Math.cos(a) * 16, player.y + Math.sin(a) * 16, a, { ...extra, share: volumeShare(stats.projectiles, shareOf, stats.marginLvl ? 2 : 0), scale: V.scale, r: V.r, pierce: stats.pierce + V.pierce, margin: true, volume: true });
}
/** Full Volume: a dash throws the orbit outward; it is back after a moment. */
export function flingOrbit() {
  const F = TUNE.fling, list = orbiterPositions(); if (!list.length) return;
  for (const o of list) sim.spawnBook(o.x, o.y, o.a, { bonus: true, nohome: true, share: ORBIT_DAMAGE * stats.orbitDmg * F.mult, pierce: stats.pierce + F.pierce, scale: F.scale });
  game.orbitAway = game.time + F.away; rings.push({ x: player.x, y: player.y, r: 20, max: 110, speed: 500, friendly: true, life: 1, faint: true, color: '155,231,220' });
}
export function turnAround(e) { if (stats.turnaround && !e.dead && turnBack(e, game.time)) burst(e.x, e.y - e.r, 4, ['#b48cff', '#fff'], 80, 0.25); }

// ---- things left in the room
export function leavePile(x, y) { const P = TUNE.pile; addSpot(piles, { x, y, life: P.life, turn: (x * 7 + y * 3) % 6 }, P.near, P.max); }
export function pileStops(h) { const r = TUNE.pile.r + h.r; for (const q of piles) if ((q.x - h.x) ** 2 + (q.y - h.y) ** 2 < r * r) { burst(h.x, h.y, 4, ['#ffb86b', '#fff'], 80, 0.25); return true; } return false; }
export function leavePool(x, y, hit) { const P = TUNE.pool; addSpot(pools, { x, y, hit, life: P.life, tick: 0 }, P.near, P.max); }
export function leavePaper(x, y) { const P = TUNE.paper; if (papers.length >= P.max) { papers.reduce((a, b) => (b.life < a.life ? b : a)).life = P.life; return; } papers.push({ x, y, life: P.life, again: 0.25, t: 0, face: 1 }); }
/** Thunderbolt: a zap adds to the charge; the last one brings the bolt down on `e` and everything beside it. */
export function chargeZap(e, base) {
  const B = TUNE.bolt, d = charge(zap, base * stats.staticDmg); e.staticT = 0.15; if (!d) return;
  for (const t of near(e.x, e.y, B.r)) { t.staticT = 0.25; sim.damageEnemy(t, t === e ? d : d * B.side, 0, 0, false, 'zap'); if (stats.conductive && stats.ink && !t.dead) applyInk(t, base, stats.ink * SPLASH_STRENGTH, stats.inkDur, 1); }
  const pts = [[e.x, e.y]]; for (let i = 1; i < 7; i++) pts.push([e.x + (Math.random() - 0.5) * 34, e.y - i * 34]);
  bolts.push({ pts, life: 0.28 }); if (bolts.length > 4) bolts.shift();
  rings.push({ x: e.x, y: e.y, r: 6, max: B.r, speed: B.r * 6, friendly: true, life: 1, faint: true, color: '255,240,150' }); addLight(e.x, e.y, 130, 0.2, '#fff096'); sound.play('hit', 0.6);
}
export function sayLastWord() { word = true; }   // next step: never in the middle of another loop

export function stepSecond(dt) {
  if (game.state === 'dying') return;
  age(piles, dt); age(pools, dt); age(bolts, dt); age(papers, dt);
  for (const q of pools) if ((q.tick -= dt) <= 0) { q.tick = TUNE.pool.tick; for (const e of near(q.x, q.y, TUNE.pool.r - 8)) { applyInk(e, q.hit, stats.ink * TUNE.pool.ink, stats.inkDur, 1); if (stats.chill) applyChill(e, stats.chill); } }
  for (const c of papers) {
    c.t += dt; c.again -= dt; const P = TUNE.paper, t = sim.nearestEnemy(c.x, c.y, 900); if (!t) continue;
    const dx = t.x - c.x, dy = t.y - c.y, d = Math.hypot(dx, dy) || 1; c.face = dx < 0 ? -1 : 1;
    if (d > t.r + P.r) { c.x += dx / d * P.speed * dt; c.y += dy / d * P.speed * dt; }
    else if (c.again <= 0) { c.again = P.again; sim.damageEnemy(t, stats.damage * P.hit, dx / d * 60, dy / d * 60, false, 'pop'); if (stats.inkBombs && stats.ink && !t.dead) applyInk(t, stats.damage * P.hit, stats.ink, stats.inkDur, 1); burst(t.x, t.y, 3, ['#fff', '#9be7dc'], 80, 0.2); }
  }
  if (stats.guardCat && (batT -= dt) <= 0) {
    const G = TUNE.guard, c = cats.find((q) => !(q.leap > 0)), h = c && hazards.find((q) => q.life > 0 && (q.x - player.x) ** 2 + (q.y - player.y) ** 2 < G.reach ** 2 && q.vx * (player.x - q.x) + q.vy * (player.y - q.y) > 0);
    if (h) { batT = G.again; h.life = 0; c.x = h.x; c.y = h.y; c.face = h.vx > 0 ? -1 : 1; sim.spawnBook(h.x, h.y, Math.atan2(-h.vy, -h.vx), { bonus: true, share: G.back, bounces: 0 }); burst(h.x, h.y, 6, ['#fff', '#9be7dc'], 110, 0.3); sound.play('ping', 0.8); }
  }
  if (word) { word = false; const W = TUNE.word; for (const h of hazards) if ((h.x - player.x) ** 2 + (h.y - player.y) ** 2 < W.r ** 2) h.life = 0; sim.inkBurst(player.x, player.y, W.r, stats.damage * W.mult, '#ff8fa0'); rings.push({ x: player.x, y: player.y, r: 12, max: W.r, speed: 700, friendly: true, life: 1, color: '255,143,160' }); }
}

// ---- simple drawings (an artist follows)
const fadeOut = (life, last = 0.5) => Math.min(1, life / last);
export function drawSecondFloor(ctx) {
  for (const q of pools) { ctx.globalAlpha = 0.62 * fadeOut(q.life); ctx.fillStyle = '#2c1a5e'; ctx.beginPath(); ctx.ellipse(q.x, q.y, TUNE.pool.r, TUNE.pool.r * 0.72, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#9a6bff'; ctx.lineWidth = 1.5; ctx.stroke(); }
  for (const q of piles) {
    ctx.globalAlpha = fadeOut(q.life); ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.turn);
    for (const [x, y, r, c] of PILE) { ctx.save(); ctx.translate(x, y); ctx.rotate(r); ctx.fillStyle = '#1a0d10'; ctx.fillRect(-12, -8, 24, 16); ctx.fillStyle = c; ctx.fillRect(-10.5, -6.5, 21, 13); ctx.fillStyle = '#f3ead2'; ctx.fillRect(7, -5, 2.5, 10); ctx.restore(); } ctx.restore();
  }
  ctx.globalAlpha = 1;
}
const PILE = [[-9, 7, 0.4, '#b5533c'], [9, 6, -0.5, '#3f7f8c'], [0, -9, 1.3, '#c99a3d'], [1, 1, 0.1, '#7a5cc0']];
/** The Great Bird: a book spread open into wings, beating slowly. */
export function drawGreatBird(ctx, b) {
  const f = settings.motion ? Math.sin(game.time * 9) : 0.3, w = 30 - f * 5, back = 10 + f * 6; ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx)); ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.strokeStyle = '#1a0d10';
  for (const s of [-1, 1]) for (const [k, c] of [[1, '#2f9c94'], [0.8, '#f3ead2'], [0.5, '#ffffff']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(4 - back * 0.3, s * w * k); ctx.lineTo(-back - 6 * k, s * w * 0.72 * k); ctx.lineTo(-12, 0); ctx.closePath(); ctx.fill(); if (k === 1) ctx.stroke(); }
  ctx.fillStyle = '#2f9c94'; ctx.beginPath(); ctx.moveTo(27, 0); ctx.lineTo(12, 6); ctx.lineTo(-14, 4); ctx.lineTo(-27, 9); ctx.lineTo(-22, 0); ctx.lineTo(-27, -9); ctx.lineTo(-14, -4); ctx.lineTo(12, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffd54a'; ctx.fillRect(12, -4, 4, 3); ctx.fillRect(12, 1, 4, 3); ctx.restore();
}
/** The Omnibus: one thick book, spine first, its three volumes' bands across the cover. (With another look on top it wears that look, enormous.) */
export function drawVolume(ctx, b) {
  ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx) + (settings.motion ? Math.sin(game.time * 12) * 0.08 : 0));
  for (const [x, y, w, h, c] of VOLUME) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); } ctx.restore();
}
const VOLUME = [[-23, -18, 46, 36, '#1a0d10'], [-20, -15, 40, 30, '#2f55c8'], [-20, 8, 37, 6, '#f3ead2'], [-20, 10.5, 37, 1, '#b9a67c'], [13, -15, 7, 30, '#6f93ff'], [-13, -15, 4, 22, '#ffd54a'], [-4, -15, 4, 22, '#ffd54a'], [5, -15, 4, 22, '#ffd54a']];
export function drawSecondTop(ctx) {
  for (const c of papers) {   // a folded paper bird, flapping
    const f = settings.motion ? Math.sin(c.t * 14) * 6 : 2; ctx.globalAlpha = fadeOut(c.life); ctx.save(); ctx.translate(c.x, c.y - 4); ctx.scale(c.face, 1); ctx.lineWidth = 1.5; ctx.strokeStyle = '#1a0d10';
    for (const [p, col] of [[[-13, 2, 3, 6, -2, -10 - f], '#9be7dc'], [[-6, 5, 13, -7, 5, 7], '#ffffff'], [[-3, 5, 7, 5, 0, -13 - f], '#e4f6f2']]) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[2], p[3]); ctx.lineTo(p[4], p[5]); ctx.closePath(); ctx.fill(); ctx.stroke(); } ctx.restore();
  }
  ctx.globalAlpha = 1;
  if (stats.turnaround) { ctx.strokeStyle = '#d9c2ff'; ctx.lineWidth = 2; ctx.beginPath(); for (const e of enemies) if (e.turnT > 0) { const x = e.x, y = e.y - e.r - 9; ctx.moveTo(x + 6, y + 3); ctx.arc(x, y, 6, 0.5, Math.PI * 1.25, true); ctx.moveTo(x - 8, y + 1); ctx.lineTo(x - 4, y - 4); ctx.lineTo(x - 1, y + 1); } ctx.stroke(); }
  if (stats.bolt) {
    ctx.fillStyle = '#fff096'; for (let i = 0; i < zap.n; i++) { const a = game.time * 2 + i / TUNE.bolt.zaps * TAU; ctx.fillRect(player.x + Math.cos(a) * 24 - 1.5, player.y + Math.sin(a) * 24 - 1.5, 3, 3); }   // the charge, around you
    ctx.lineJoin = 'round'; for (const q of bolts) { ctx.globalAlpha = Math.min(1, q.life / 0.14); for (const [w, c] of [[8, '#ffd54a'], [3, '#ffffff']]) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath(); q.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); } } ctx.globalAlpha = 1;
  }
}
