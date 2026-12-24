// Room events (v1.29.0): Late return (a thief runs off with a book) and Book drop (grab golden books). Rules in src/events.js.
import { W, H, isSolidPx } from './arena.js';
import { roomEvent, THIEF, DROP, fleeEdge, thiefHeading, thiefBlocked, dropTime, dropWins } from './events.js';
import { rollUpgrades } from './upgrades.js';
import { Rng, clamp, hashString } from './util.js';
import { DEBUG, game, player, stats, enemies, spawnQueue, telegraphs, pickups, sound } from './state.js';
import { walkGrid, spawnPoint } from './nav.js';
import { shake, floatText, burst } from './effects.js';
import { sim } from './sim.js';

const RANDOM_EVENTS = !DEBUG || new URLSearchParams(location.search).has('events');   // ?debug=1 runs have no random events (QA stays deterministic) unless &events=1; the balance bot passes it
let forcedEvent = null;   // debug hook: the next story room gets this event
export const forceEvent = (id) => { forcedEvent = id; };
/** The event this room gets (or null), rolled from a per-room stream of the run seed so it never disturbs the main rng. */
export function newEvent(n) {
  let kind = forcedEvent; forcedEvent = null;
  if (!kind && RANDOM_EVENTS) {
    kind = roomEvent(new Rng(hashString(`events:${game.seed}:${game.wingN}:${n}`)), game.wingN, n, game.diff.kind, game.diff.goal, game.prevEvent);
    if (kind === 'drop' && !rollUpgrades(new Rng(1), game.owned, 1, sim.rollOpts()).length) kind = null;   // nothing left to pick: the reward would be empty
  }
  if (!kind) return null;
  const entry = { r: n, k: kind, o: kind === 'drop' ? 0 : 'escaped' };   // the run log entry; updated as the room goes
  game.eventLog.push(entry);
  return kind === 'thief' ? { kind, t: 0, th: null, caught: false, done: false, entry } : { kind, t: 0, fell: 0, got: 0, floor: 0, done: false, entry };
}

export function updateEvent(dt) {
  const ev = game.event;
  if (!ev || ev.done) return;
  ev.t += dt;
  if (ev.kind === 'thief') updateThief(ev, dt); else updateDrop(ev, dt);
}

function updateThief(ev, dt) {
  if (!ev.th) {
    if (ev.t < THIEF.spawnT) return;
    let sp = spawnPoint();
    for (let i = 0; i < 20 && thiefBlocked(sp.x, sp.y, W, H); i++) sp = spawnPoint();   // never under the buttons
    sp = { x: clamp(sp.x, 30, W - 30), y: clamp(sp.y, 34, H - 34) };   // the walking box (the thief never touches the very edge)
    ev.th = { x: sp.x, y: sp.y, hp: THIEF.hp, t: 0, r: THIEF.r, hitT: 0, aimT: 0, tx: sp.x, ty: sp.y, pvx: 0, pvy: 0 };
    burst(sp.x, sp.y, 14, ['#4cc9f0', '#ffd54a', '#fff'], 120, 0.5); sound.play('spawn');
    return;
  }
  const th = ev.th;
  th.t += dt; th.hitT = Math.max(0, th.hitT - dt);
  if (!enemies.length && !spawnQueue.length && !telegraphs.length) ev.cleanT = (ev.cleanT || 0) + dt;   // the room is otherwise clear: the thief only lingers THIEF.lingerT more
  if (th.hp <= 0) {
    ev.caught = true; ev.done = true; ev.entry.o = 'caught';
    burst(th.x, th.y, 26, ['#ffd54a', '#4cc9f0', '#fff'], 220, 0.8); sound.play('pickup'); shake(0.3);
    floatText(th.x, th.y - 24, `+×${THIEF.fineMult} fines`, '#ffd54a', 22, 1.4);
    return;
  }
  if (th.t >= THIEF.escapeT || (ev.cleanT || 0) >= THIEF.lingerT) {
    ev.done = true;
    burst(th.x, th.y, 20, ['#4cc9f0', '#fff'], 100, 0.6);
    floatText(th.x, th.y - 24, 'Got away!', '#4cc9f0', 22, 1.4);
    return;
  }
  th.aimT -= dt;
  if (th.aimT <= 0) { th.aimT = 0.4; const e = fleeEdge(th, player, W, H); th.tx = e.x; th.ty = e.y; }
  const sp = stats.speed * THIEF.speedMult, grid = walkGrid(), reach = th.r + 6;
  const h = thiefHeading(th, player, { x: th.tx, y: th.ty }, th.t);
  let a = Math.atan2(h.y, h.x);
  for (const off of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2]) {   // steer round shelves: first free direction
    const aa = a + off, px = th.x + Math.cos(aa) * reach, py = th.y + Math.sin(aa) * reach;
    if (px > 8 && py > 8 && px < W - 8 && py < H - 8 && !isSolidPx(grid, px, py) && !thiefBlocked(px, py, W, H)) { a = aa; break; }
  }
  th.pvx = Math.cos(a) * sp; th.pvy = Math.sin(a) * sp;
  const nx = th.x + th.pvx * dt, ny = th.y + th.pvy * dt;
  if (!isSolidPx(grid, nx, th.y) && !thiefBlocked(nx, th.y, W, H)) th.x = clamp(nx, 30, W - 30); else th.pvx = 0;
  if (!isSolidPx(grid, th.x, ny) && !thiefBlocked(th.x, ny, W, H)) th.y = clamp(ny, 34, H - 34); else th.pvy = 0;
}

function updateDrop(ev, dt) {
  while (ev.fell < DROP.count && ev.t >= dropTime(ev.fell)) {
    for (let tries = 0; tries < 30; tries++) {
      const x = 30 + Math.random() * (W - 60), y = 50 + Math.random() * (H - 80);
      if (isSolidPx(walkGrid(), x, y) || isSolidPx(walkGrid(), x + 12, y) || isSolidPx(walkGrid(), x - 12, y) || isSolidPx(walkGrid(), x, y + 12) || isSolidPx(walkGrid(), x, y - 12)) continue;
      if (Math.hypot(x - player.x, y - player.y) < 50 && tries < 25) continue;
      pickups.push({ type: 'goldbook', x, y, t: 0, life: DROP.life, fall: DROP.fall });
      break;
    }
    ev.fell++;
  }
  let floor = 0;
  for (let i = pickups.length - 1; i >= 0; i--) {
    const k = pickups[i];
    if (k.type !== 'goldbook') continue;
    k.t += dt; k.life -= dt;
    if (k.fall > 0) k.fall -= dt;
    else if (Math.hypot(player.x - k.x, player.y - k.y) < player.r + 20) {
      ev.got++; ev.entry.o = ev.got;
      burst(k.x, k.y, 14, ['#ffd54a', '#fff'], 140, 0.5); sound.play('pickup');
      if (dropWins(ev.got) && ev.got === DROP.need) {
        game.bonusPicks++; game.bonusFrom.push('drop');
        floatText(player.x, player.y - 40, '+1 perk choice', '#ffd54a', 20, 1.5);
      } else floatText(player.x, player.y - 28, `✨ ${ev.got}/${DROP.need}`, '#ffd54a', 15, 0.8);
      pickups.splice(i, 1); continue;
    }
    if (k.life <= 0) { pickups.splice(i, 1); burst(k.x, k.y, 6, ['#ffd54a'], 60, 0.3); continue; }
    floor++;
  }
  ev.floor = floor;
  if (ev.fell >= DROP.count && !floor) ev.done = true;
}
