// Page side of scripts/balance-horror.mjs: plays one chapter of The Horror through window.__overdue (?debug=1).
// Three players of The Quiet One: 'quiet' stays quiet and keeps away, 'loud' plays as in the other books, 'lure' also brings it to the crowd.
import { chooseDoor, pickPerk, chooseMove } from './balance-lib.mjs';

const WEIGHT = { boss: 2.5, golem: 1.5, coin: 0.4 };
const DECIDE_EVERY = 4;          // steps of 1/120 s: 30 Hz
const REACT = 0.4;               // s before the bot answers a warning
const RING_DODGE = 0.8;

export function playRun(o, { wing, policy, progress, style = 'quiet', from = 1, roomTimeout = 240, wallMs = 240000 }) {
  const g = o.game;
  try {
    o.drive(true); o.setAimVariant('all'); o.setProgress(progress); o.startRun('story', wing);
    const t0 = Date.now(), memo = { lure: null, lures: 0, bossStart: 0, bossTime: 0 };
    let prev = null, stuck = 0, outcome = null, seen = 0, lastRoom = from;
    for (let guard = 0; guard < 3e6 && !outcome; guard++) {
      const st = g.state;
      if (st === 'gameover') break;
      if (st === 'upgrade') {
        if (o.cursedOffer) { o.takeCursed(true); continue; }
        o.pickCard(pickPerk(o.choices, [], []));
        if (g.state === 'upgrade' && ++stuck > 40) outcome = 'error';
        continue;
      }
      if (st === 'doors') { o.pickDoor(chooseDoor(policy, o.doors, o.player.hp)); if (g.state === 'doors' && ++stuck > 40) outcome = 'error'; continue; }
      if (st !== 'playing' && st !== 'waveclear' && st !== 'dying') { outcome = 'error'; break; }
      stuck = 0;
      if (st === 'playing' && g.wave !== seen) { seen = g.wave; memo.lure = null; lastRoom = g.wave; }
      if (st === 'playing') {
        if (g.waveT > roomTimeout || Date.now() - t0 > wallMs) { outcome = 'timeout'; break; }
        prev = think(o, prev, style, memo);
      } else o.setBotInput({ x: 0, y: 0 });
      o.stepN(DECIDE_EVERY);
    }
    o.setBotInput(null);
    if (!outcome) outcome = g.state !== 'gameover' ? 'error' : g.wingCleared ? 'clear' : 'death';
    const c = o.runCounters, q = g.quiet || { hits: 0, dealt: 0, all: 0, time: 0 };
    return { wing, style, outcome, room: lastRoom, hearts: o.player.hp, time: Math.round(g.playTime), quiet: { ...q }, taken: { ...c.taken }, bossKills: c.bossKills.slice(), lures: memo.lures, lastHit: g.lastHit };
  } catch (e) {
    return { wing, style, outcome: 'error', room: g.wave, hearts: 0, time: 0, quiet: { hits: 0, dealt: 0, all: 0, time: 0 }, taken: {}, bossKills: [], error: String(e && e.stack || e).slice(0, 400) };
  } finally {
    o.drive(false);
  }
}

/** Is p inside the wedge of The Quiet One's locked strike (a little wider than the rule)? */
function inWedge(q, p) {
  const d = Math.hypot(p.x - q.x, p.y - q.y);
  if (d > 74 + p.r + 8) return false;
  if (d <= q.r + p.r + 4) return true;
  let a = Math.atan2(p.y - q.y, p.x - q.x) - q.angle;
  while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2;
  return Math.abs(a) <= 0.6 + Math.asin(Math.min(1, (p.r + 6) / d));
}
const inStrip = (m, p) => {
  const along = (p.x - m.x) * m.dx + (p.y - m.y) * m.dy, side = (p.x - m.x) * -m.dy + (p.y - m.y) * m.dx;
  return along > -10 && along < m.reach + 32 && Math.abs(side) < 30;
};
/** The first of 16 directions that walks out of `danger`, trying to end farthest from (x, y). */
function wayOut(o, p, danger, x, y) {
  let best = null, bd = -1;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = { x: p.x + c * 70, y: p.y + s * 70, r: p.r };
    if (q.x < 14 || q.y < 14 || q.x > o.W - 14 || q.y > o.H - 14 || o.isSolid(p.x + c * 24, p.y + s * 24) || o.isSolid(q.x, q.y)) continue;
    const d = Math.hypot(q.x - x, q.y - y) + (danger(q) ? 0 : 1000);
    if (d > bd) { bd = d; best = { x: c, y: s }; }
  }
  return best;
}

function think(o, prev, style, memo) {
  const p = o.player, threats = [], R = o.quietRoom, q = R?.q, enemies = o.enemies;
  for (const e of enemies) if (!e.dead) threats.push({ x: e.x, y: e.y, vx: 0, vy: 0, r: e.r, w: WEIGHT[e.type] || 1 });
  for (const h of o.hazards) threats.push({ x: h.x, y: h.y, vx: h.vx, vy: h.vy, r: h.r, w: 1.6 });
  const careful = style !== 'loud';
  if (R) for (const pr of R.props) {
    const m = pr.m;
    if (careful && pr.kind === 'squeaker' && (m.state === 'idle' || m.state === 'warn')) threats.push({ x: m.x, y: m.y, vx: 0, vy: 0, r: 50, w: 0.5 });
    if (pr.kind === 'arm' && m.state !== 'defeated' && m.state !== 'hidden') threats.push({ x: m.x + m.dx * 45, y: m.y + m.dy * 45, vx: 0, vy: 0, r: 45, w: 1.4 });
  }
  if (q && careful) threats.push({ x: q.x, y: q.y, vx: 0, vy: 0, r: style === 'lure' ? (q.state === 'reach' ? 90 : 45) : q.state === 'wander' || q.state === 'lost' ? 70 : 110, w: 2 });
  if (memo.lure) {
    if (o.game.waveT > memo.lure.until || (q && q.state === 'strike')) memo.lure = null;
    else threats.push({ x: memo.lure.x, y: memo.lure.y, vx: 0, vy: 0, r: 110, w: 2.5 });
  }
  const rings = o.rings.filter((g) => { if (g.friendly) return false; if (g.noticed === undefined) g.noticed = Math.random() < RING_DODGE; return g.noticed; });
  const stamps = (o.stamps || []).map((m) => ({ x: m.x, y: m.y, r: o.stampR }));
  let mv = chooseMove({ x: p.x, y: p.y, threats, rings, stamps, tethers: o.tethers(), puddles: [], hug: 0, pull: null, isSolid: o.isSolid, W: o.W, H: o.H, prev });
  let nearest = null, nd = Infinity, close = 0, danger = false;
  for (const t of threats) {
    if (t.w !== 1.6 && t.r >= 45) continue;   // soft threats: keep away, never a reason to dash
    const d = Math.hypot(t.x - p.x, t.y - p.y) - (t.r || 0);
    if (d < nd) { nd = d; nearest = t; }
    if (t.w !== 1.6 && d < o.stats.shhhRadius * 0.85) close++;
    const towards = (t.vx || 0) * (p.x - t.x) + (t.vy || 0) * (p.y - t.y) > 0;
    if (t.w === 1.6 ? d < 34 && towards : d < p.r + 14) danger = true;
  }
  for (const g of rings) if (Math.abs(Math.hypot(g.x - p.x, g.y - p.y) - g.r) < g.width / 2 + p.r + 14) danger = true;
  if (!mv.x && !mv.y && nearest && nd < 90) { const d = Math.hypot(p.x - nearest.x, p.y - nearest.y) || 1; mv = { x: (p.x - nearest.x) / d, y: (p.y - nearest.y) / d }; }
  // Warnings come first: walk out of them.
  if (q && q.state === 'reach' && q.t > REACT && inWedge(q, p)) mv = wayOut(o, p, (s) => inWedge(q, s), q.x, q.y) || mv;
  else if (R) for (const pr of R.props) if (pr.kind === 'arm' && (pr.m.state === 'grab' || (pr.m.state === 'warn' && pr.m.t > REACT)) && inStrip(pr.m, p)) { mv = wayOut(o, p, (s) => inStrip(pr.m, s), pr.m.x, pr.m.y) || mv; break; }
  // Mort: books can't hurt him, so go beside him and dash (noise), then get clear before the blow lands.
  const mort = enemies.find((e) => e.ward && !e.dead);
  if (mort) {
    const m = mort.m, d = Math.hypot(mort.x - p.x, mort.y - p.y) || 1, open = m.guard <= 0 && m.baited <= 0 && (m.state === 'idle' || m.state === 'untouched');
    if (open && !danger) {
      mv = { x: (mort.x - p.x) / d, y: (mort.y - p.y) / d };
      if (d < 120) { if (p.dashStock > 0 && p.dashT <= 0) { mv = { x: -mv.y, y: mv.x }; o.actions.dash = true; } else if (o.shhhReady()) o.actions.shhh = true; }
    } else if ((m.baited > 0 || m.state === 'scared') && d < 130) mv = { x: (p.x - mort.x) / d, y: (p.y - mort.y) / d };
    if (m.state === 'warnCape' && m.t > REACT && d < 130) mv = wayOut(o, p, (s) => Math.hypot(s.x - mort.x, s.y - mort.y) < 126, mort.x, mort.y) || mv;
    if (m.state === 'warnQuill' && m.t > REACT) { const lane = (s) => [-0.34, 0, 0.34].some((k) => { const c = Math.cos(m.aim + k), n = Math.sin(m.aim + k), al = (s.x - mort.x) * c + (s.y - mort.y) * n; return al > 0 && al < 330 && Math.abs((s.x - mort.x) * -n + (s.y - mort.y) * c) < 30; }); if (lane(p)) mv = wayOut(o, p, lane, mort.x, mort.y) || mv; }
  }
  o.setBotInput(mv);
  if (danger && p.dashStock > 0 && p.dashT <= 0 && p.inv <= 0 && (mv.x || mv.y)) o.actions.dash = true;
  const noise = o.game.noise;
  if (style === 'loud') { if (o.noisy ? o.shhhReady() && (close >= 2 || danger) : close >= 4 && p.shhhT <= 0) o.actions.shhh = true; }
  else if (style === 'quiet') { if (close >= 4 && o.shhhReady()) o.actions.shhh = true; }   // only when swamped
  else {
    // lure: SHHH! beside a crowd while The Quiet One is free to come, then get away from the spot
    const crowd = enemies.filter((e) => !e.dead && e.type !== 'boss' && Math.hypot(e.x - p.x, e.y - p.y) < 150).length;
    const free = q && (q.state === 'wander' || q.state === 'hunt' || q.state === 'listen' || q.state === 'notice') && Math.hypot(q.x - p.x, q.y - p.y) > 110;
    if (!memo.lure && free && crowd >= 3 && o.shhhReady() && noise) { o.actions.shhh = true; memo.lure = { x: p.x, y: p.y, until: o.game.waveT + 6 }; memo.lures++; }
    else if (!memo.lure && close >= 4 && o.shhhReady()) o.actions.shhh = true;
  }
  return mv;
}
