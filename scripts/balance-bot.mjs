// Balance bot, page side: plays one story wing through window.__overdue (needs ?debug=1). Loaded by scripts/balance.mjs.
// It drives the simulation itself (no rendering, no real-time wait), so a full wing takes seconds.
import { chooseDoor, pickPerk, chooseMove } from './balance-lib.mjs';
import { playFor } from './bot-books.mjs';

const WEIGHT = { boss: 2.5, golem: 1.5, coin: 0.4 };
const HUMAN_DECIDE_EVERY = 20;          // human-like: re-thinks every ~170 ms (reaction time), holds the last move in between
let RING_DODGE = 0.8;
// v1.32.0 story SHHH!: the noise the bot waits for before banking (early = as soon as it can; never = only a cleared wing banks).
const SHHH_WHEN = { early: 0, rowdy: 0.6, riot: 0.88, never: Infinity };
let SHHH_AT = 0;
const PULL = 1.2;                       // orbit builds are drawn toward the nearest melee enemy (cost units, see chooseMove)
const HUG = 30;                         // px: an orbit build keeps ordinary enemies this much closer than other builds do (books only hit what is in reach)   // chance the bot notices a given shockwave ring (v1.19.1: 1.19.0 never dodged rings, which killed it far more than people die)
const SPECIAL_DODGE = 90, SPECIAL_PULL = 0.6;   // special rooms: dodge anything this close (px); what heading for the goal is worth against it
const DECIDE_EVERY = 4;                 // steps (1/120 s each): the bot re-thinks at 30 Hz

/** Play one run. progress = the save to start from. Never throws: failures come back as outcome 'error'. */
export function playRun(o, { wing, policy, progress, force = [], ban = [], build = [], buildName = '', cursed = 'take', human = false, loud = false, aim = 'all', careless = '0', style = 'quiet', dodge = 0.8, shhh = 'early', hunt = false, roomTimeout = 180, wallMs = 180000 }) {
  const g = o.game, errors = [];
  RING_DODGE = dodge;
  SHHH_AT = SHHH_WHEN[shhh] ?? 0;
  let maxPot = 0;
  try {
    o.drive(true);
    o.setAimVariant(aim);
    o.setProgress(progress);
    o.ghostStat.n = 0; o.ghostStat.g = 0; o.ghostStat.trapped = 0;
    o.startRun('story', wing);
    const book = playFor(wing), mem = {};   // bot-books.mjs: how to play this book's mechanic
    let bossSecs = 0, pageSeen = false;
    for (const [id, lvl] of force) for (let i = 0; i < lvl; i++) o.grant(id);   // --force-perks: bot only, never in the game
    const t0 = Date.now();
    let prev = null, stuck = 0, outcome = null, timeoutLeft = null, timeoutDump = null, lastDoor = null, seen = 0;
    let sp = null;                      // the special room (2.1), if this run reached it
    const trace = [];                   // per room: hearts on entry and the door taken (for diagnosing spike rooms)
    for (let guard = 0; guard < 3e6 && !outcome; guard++) {
      const st = g.state;
      if (st === 'gameover') break;
      if (st === 'upgrade') {
        const before = g.wave;
        if (o.cursedOffer) { o.takeCursed(cursed === 'take'); continue; }   // Mystery Shelf cursed book: take it or walk away
        o.pickCard(pickPerk(o.choices, ban, build));
        if (g.state === 'upgrade' && g.wave === before && ++stuck > 20) { outcome = 'error'; errors.push('perk screen would not close'); }
        continue;
      }
      if (st === 'doors') {
        lastDoor = chooseDoor(policy, o.doors, o.player.hp);
        o.pickDoor(lastDoor);
        if (g.state === 'doors' && ++stuck > 20) { outcome = 'error'; errors.push('door screen would not close'); }
        continue;
      }
      if (st !== 'playing' && st !== 'waveclear' && st !== 'dying') { outcome = 'error'; errors.push(`unexpected state ${st}`); break; }
      stuck = 0;
      if (st === 'playing' && g.wave !== seen) { seen = g.wave; trace.push({ room: g.wave, hp: o.player.hp, at: g.playTime, door: lastDoor, taken: { ...o.runCounters.taken } }); lastDoor = null; }
      if (st === 'playing') {
        if (g.waveT > roomTimeout || Date.now() - t0 > wallMs) { outcome = 'timeout'; timeoutLeft = o.enemies.map((e) => `${e.type}${e.under ? '~' : ''}@${Math.round(Math.hypot(e.x - o.player.x, e.y - o.player.y))}`).join(','); timeoutDump = { shape: o.arena.shape, grid: o.grid(), p: [Math.round(o.player.x), Math.round(o.player.y)], e: o.enemies.map((e) => [e.type, Math.round(e.x), Math.round(e.y), Math.round(e.r), +(e.ghostT || 0).toFixed(1), !!e.tryMove, !!e.under]) }; break; }
        prev = think(o, prev, human, book && ((mv) => book(o, mv, mem, { human, hunt, loud, careless, style })));
      } else o.setBotInput({ x: 0, y: 0 });
      o.stepN(human ? HUMAN_DECIDE_EVERY : DECIDE_EVERY);
      if (o.special) sp = { id: o.special.id, room: g.wave, over: o.special.over, t: Math.round(o.special.t), n: o.special.goal.n, of: o.special.goal.of };
      const R = o.duel;   // The Western: what every duel of the run came to
      if (R?.duel) { mem.duels ||= { rooms: 0, clean: 0, early: 0, late: 0 }; if (mem.room !== R) { mem.room = R; mem.duels.rooms++; mem.last = { clean: 0, early: 0, late: 0 }; } for (const k of ['clean', 'early', 'late']) { mem.duels[k] += R.stats[k] - mem.last[k]; mem.last[k] = R.stats[k]; } }
      if (g.boss) bossSecs += (human ? HUMAN_DECIDE_EVERY : DECIDE_EVERY) / 120;
      if (o.page) pageSeen = true;
      maxPot = Math.max(maxPot, g.noise?.pot || 0);
    }
    o.setBotInput(null);
    const room = g.wave, won = g.state === 'gameover' && g.wingCleared;
    if (!outcome) outcome = g.state !== 'gameover' ? 'error' : won ? 'clear' : 'death';
    const banked = g.banked ? g.banked.banked - (g.banked.firstClear ? 30 + 10 * wing : 0) : null;
    const c = o.runCounters;   // the same counters the game's run log uses (src/runlog.js)
    const metrics = { dealt: { ...c.dealt }, taken: { ...c.taken }, thrown: c.thrown, ended: c.ended, thrownHit: c.thrownHit, evict: c.evict, shelf: c.shelf || 0, flight: Array.from(c.flight), life: Array.from(c.life), pages: { ...c.pages }, bossKills: c.bossKills.slice(), seconds: g.playTime, bossDealt: { ...(c.bossDealt || {}) }, lcHits: c.lcHits || 0, lcSum: c.lcSum || 0, lcT: c.lcT || 0, lcLow: c.lcLow || 0 };
    const sm = o.statusMetrics;   // v1.15.0 status perks: stun shares, chain and burst numbers (src/status.js)
    if (sm) metrics.status = { kills: sm.kills, inkKills: sm.inkKills, bursts: sm.bursts, burstHist: sm.burstHist.slice(), maxStatusKills1s: sm.maxStatusKills1s, maxPopChain: sm.maxPopChain, bossSec: sm.bossSec, bossFrozenSec: sm.bossFrozenSec, eliteSec: sm.eliteSec, eliteFrozenSec: sm.eliteFrozenSec };
    const n = g.noise, nz = n && { banked: n.banked, lost: Math.round(n.lost), shushes: n.shushes, peak: Math.round(n.peak * 100) / 100, maxPot: Math.round(maxPot) };
    return { sp, noise: nz, wing, policy, build: buildName, picks: g.picks.slice(), owned: { ...g.owned }, outcome, timeoutLeft, timeoutDump, room, hearts: o.player.hp, fines: banked ?? Math.round(g.fines), time: Math.round(g.playTime), kills: g.kills, errors, trace, metrics, ghost: [o.ghostStat.g, o.ghostStat.n], record: g.lastRun, bossSecs, pageSeen, pageFound: g.pageFound, duels: mem.duels, quiet: g.quiet ? { ...g.quiet } : null, lures: mem.lures || 0, warns: mem.warns || 0, wet: mem.wet || 0, frames: mem.frames || 0 };
  } catch (e) {
    return { wing, policy, outcome: 'error', room: g.wave, hearts: 0, fines: 0, time: Math.round(g.playTime || 0), errors: [String(e && e.message || e)] };
  } finally {
    o.drive(false);
  }
}

/** The Archivist's habit: walk (which lays traps), lean away so the nearest trap lies between them and the monsters, and count who is on one. */
function trapper(o, p, nearestD, mv) {
  const traps = (o.lib.state()?.traps || []).filter((t) => t.state === 'armed'), live = o.enemies.filter((e) => !e.dead && !e.under);
  if (!traps.length || !live.length) return { mv, on: 0 };
  const reach = 70, on = live.filter((e) => traps.some((t) => Math.hypot(e.x - t.x, e.y - t.y) < reach + e.r)).length;
  if (nearestD < 90) return { mv, on };   // dodging comes first
  const cx = live.reduce((s, e) => s + e.x, 0) / live.length, cy = live.reduce((s, e) => s + e.y, 0) / live.length;
  const t = traps.reduce((a, b) => (Math.hypot(b.x - p.x, b.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? b : a));
  if (Math.hypot(t.x - p.x, t.y - p.y) > 240) return { mv, on };
  const away = Math.hypot(t.x - cx, t.y - cy) || 1, gx = t.x + ((t.x - cx) / away) * 60 - p.x, gy = t.y + ((t.y - cy) / away) * 60 - p.y, d = Math.hypot(gx, gy);
  if (d < 14 || o.isSolid(p.x + (gx / d) * 24, p.y + (gy / d) * 24)) return { mv, on };
  const x = mv.x + (gx / d) * 0.7, y = mv.y + (gy / d) * 0.7, n = Math.hypot(x, y) || 1;   // a lean towards the trap, not instead of dodging
  return { mv: { x: x / n, y: y / n }, on };
}

/** One decision: steer, and maybe dash / SHHH. Returns the chosen direction (for the anti-jitter bias). */
export function think(o, prev, human, book = null) {
  const p = o.player, threats = [];
  for (const e of o.enemies) if (!e.dead && !(e.cr < 0)) threats.push({ x: e.x, y: e.y, vx: 0, vy: 0, r: e.r, w: WEIGHT[e.type] || 1 });
  for (const h of o.hazards) threats.push({ x: h.x, y: h.y, vx: h.vx, vy: h.vy, r: h.r, w: 1.6 });
  const rings = o.rings.filter((g) => { if (g.friendly) return false; if (g.noticed === undefined) g.noticed = Math.random() < RING_DODGE; return g.noticed; });   // people miss some rings
  const stamps = (o.stamps || []).filter((m) => { if (m.noticed === undefined) m.noticed = Math.random() < RING_DODGE; return m.noticed; }).map((m) => ({ x: m.x, y: m.y, r: o.stampR }));   // Due Date rings (v1.21.0): same "people miss some" rule
  const tethers = o.tethers().filter((t) => { if (t.e.noticed === undefined) t.e.noticed = Math.random() < RING_DODGE; return t.e.noticed; });   // Bound Together lines (v1.22.0)
  const puddles = o.puddles.map((m) => ({ x: m.x, y: m.y, r: o.puddleR }));
  const field = { x: p.x, y: p.y, threats, rings, stamps, tethers, puddles, hug: o.stats.orbiters ? HUG : 0, pull: o.stats.orbiters ? { list: o.enemies.filter((e) => !e.dead && e.type !== 'patron'), k: PULL } : null, isSolid: o.isSolid, W: o.W, H: o.H, prev };
  let mv = chooseMove(field);
  // Closest thing that will hit us: used for dashing, and to pick a direction if we would otherwise stand still.
  let nearest = null, nd = Infinity, close = 0, danger = false;
  for (const t of threats) {
    const d = Math.hypot(t.x - p.x, t.y - p.y) - (t.r || 0);
    if (d < nd) { nd = d; nearest = t; }
    if (t.w !== 1.6 && d < o.stats.shhhRadius * 0.85) close++;
    const towards = (t.vx || 0) * (p.x - t.x) + (t.vy || 0) * (p.y - t.y) > 0;
    if (t.w === 1.6 ? d < 34 && towards : d < p.r + 14) danger = true;
  }
  for (const g of rings) if (Math.abs(Math.hypot(g.x - p.x, g.y - p.y) - g.r) < g.width / 2 + p.r + 14) danger = true;   // a ring is about to cross us: dash through it
  if (!mv.x && !mv.y && nearest && nd < 90) { const d = Math.hypot(p.x - nearest.x, p.y - nearest.y) || 1; mv = { x: (p.x - nearest.x) / d, y: (p.y - nearest.y) / d }; }
  if (human && (mv.x || mv.y)) {   // sloppy steering: up to ±0.45 rad off, and 25% of dash chances missed
    const a = (Math.random() - 0.5) * 0.9, c = Math.cos(a), sn = Math.sin(a);
    mv = { x: mv.x * c - mv.y * sn, y: mv.x * sn + mv.y * c };
  }
  const special = o.special && !o.special.over ? o.special : null;   // 2.1: walk the room's goal unless something is on us
  if (special) {   // walk the goal; with something close, pick the dodging step that still heads there, as a person does
    const to = special.bot(), d = Math.hypot(to.x - p.x, to.y - p.y) || 1, goal = { x: (to.x - p.x) / d, y: (to.y - p.y) / d, k: SPECIAL_PULL };
    mv = nd < SPECIAL_DODGE ? chooseMove({ ...field, goal }) : goal;
  }
  else if (book) mv = book(mv);
  const trap = o.game.who === 'archivist' ? trapper(o, p, nd, mv) : null;
  if (trap) mv = trap.mv;
  o.setBotInput(mv);
  if (danger && !(special && o.special.id === 'candles') && !(human && Math.random() < 0.25) && p.dashStock > 0 && p.dashT <= 0 && p.inv <= 0 && (mv.x || mv.y)) o.actions.dash = true;
  if (trap?.on >= 3 && o.shhhReady()) { o.actions.shhh = true; o.ghostStat.trapped = (o.ghostStat.trapped || 0) + trap.on; }
  else if (book && !special) { /* the book's own SHHH! rule, set above */ }
  else if (o.noisy) { if (o.shhhReady() && o.game.noise.n >= SHHH_AT && (close >= 2 || danger)) o.actions.shhh = true; }
  else if (close >= 4 && p.shhhT <= 0) o.actions.shhh = true;
  return mv;
}
