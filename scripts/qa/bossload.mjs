// v1.26.2 boss-room load: what a phone CPU spends per frame in a boss room once enemies pile up.
// Per case: the boss room with the enemy count held at the fight's observed peak (or 1.5x that), CDP CPU throttle (4x = a phone-ish core),
// median of 5 samples of 120 frames; each frame = 2 fixed 120 Hz game steps (update) + one render() (draw), timed apart.
// JS time only: canvas raster runs in the GPU process (software in CI), so it is NOT in these numbers; the rAF pass below covers the whole pipeline.
import { median } from './stats.mjs';

/** peak = most enemies alive at once seen in a 90 s un-upgraded god-mode fight (npm run qa -- --only=perf prints it again via the 'peak' probe; measured 1.26.1). */
export const BOSS_CASES = [
  { id: 'wing5', label: 'wing 5 boss', mode: 'story', wing: 5, room: 7, peak: 15 },
  { id: 'wing9', label: 'wing 9 boss (summons)', mode: 'story', wing: 9, room: 7, peak: 25 },
  { id: 'wing7', label: 'wing 7 boss (owner playtest)', mode: 'story', wing: 7, room: 7, peak: 20 },
  { id: 'wing10', label: 'wing 10 boss', mode: 'story', wing: 10, room: 7, peak: 12 },
  { id: 'wing15', label: 'wing 15 Harbourmaster', mode: 'story', wing: 15, room: 9, peak: 30 },
  { id: 'wing17', label: 'wing 17 boss, held mid-flood (v1.30.0)', mode: 'story', wing: 17, room: 9, peak: 20, flood: true },
  { id: 'wing18', label: 'wing 18 Old Inkmaw on the hull deck, water at knee height', mode: 'story', wing: 18, room: 9, peak: 20, flood: true },
  { id: 'endless15', label: 'endless wave-15 boss', mode: 'endless', wing: 1, room: 15, peak: 9 },
];
export const FRAME_MS = 1000 / 60;
const BAND = [[0.70, 1], [0.37, 0.66], [0.25, 0.33]];   // the boss is held inside one phase band per sample (no phase flips, no death)

const SETUP = ({ mode, wing, room, flood }) => {
  const O = __overdue; O.unlockAll(); O.startRun(mode, wing); O.startWave(room); O.god(); O.drive(true);
  const seen = new Set();
  for (let i = 0; i < 120 * 12 && !(O.game.state !== 'playing' && i > 600); i++) { O.stepN(1); for (const e of O.enemies) if (e.type !== 'boss' && !e.dead) seen.add(e.type); }
  window.__bl = { types: [...seen].filter((t) => t !== 'cat' && t !== 'boat'), n: 0, flood: !!flood };
  return window.__bl.types;
};
/** Runs inside the page: `frames` timed frames at `target` enemies; returns per-frame arrays. */
const SAMPLE = ({ target, frames, band }) => {
  const O = __overdue, W = O.W, H = O.H, types = window.__bl.types.length ? window.__bl.types : ['bunny'];
  const boss = () => O.enemies.find((e) => e.type === 'boss' && !e.dead);
  const topUp = () => { let guard = 0; while (O.enemies.length < target && guard++ < 60) { const a = Math.random() * 6.283, d = 150 + Math.random() * 250; const e = O.makeEnemy(types[(window.__bl.n++) % types.length], W / 2 + Math.cos(a) * d, H / 2 + Math.sin(a) * d); e.hp = e.maxHp = Math.max(e.maxHp, 60); } };
  const heal = () => { const b = boss(); if (b && b.hp < b.maxHp * band[0]) b.hp = b.maxHp * band[1]; if (!b && O.game.state === 'playing') return false; return true; };
  const upd = [], draw = [], cnt = [];
  const holdWater = () => { const t = O.noiseTide?.(); if (t) { t.level = 2; t.dir = 0; t.phase = 'hold'; t.t = 0; t.wait = 999; } };
  O.player.hp = O.stats.maxHp = 999;
  for (let i = 0; i < 30; i++) { topUp(); heal(); O.game.freeze = 0; if (window.__bl.flood) holdWater(); O.stepN(2); O.render(); }   // warm-up (a flood case holds the tide up)
  for (let i = 0; i < frames; i++) {
    topUp(); if (!heal()) break; O.game.freeze = 0; if (window.__bl.flood) holdWater();
    const t0 = performance.now(); O.stepN(2); const t1 = performance.now(); O.render(); const t2 = performance.now();
    upd.push(t1 - t0); draw.push(t2 - t1); cnt.push(O.enemies.length);
  }
  const c = O.counts();
  return { upd, draw, enemies: Math.max(...cnt), hazards: c.hazards, particles: c.particles, books: c.books };
};

/** One setup per case, then every config {stress, throttle} measured in turn: returns [{ stress, throttle, target, upd, draw, frame, hazards, particles, books, enemies }]. */
export async function measureBossCase(page, cdp, c, configs, { samples = 5, frames = 120 } = {}) {
  await page.evaluate(SETUP, c);
  const res = [];
  try {
    for (const { stress, throttle } of configs) {
      const target = Math.round(c.peak * (stress ? 1.5 : 1));
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
      const out = [];
      for (let s = 0; s < samples; s++) out.push(await page.evaluate(SAMPLE, { target, frames, band: BAND[s % 3] }));
      const med = (k) => median(out.map((o) => median(o[k]))), mx = (k) => Math.max(...out.map((o) => o[k]));
      const upd = med('upd'), draw = med('draw');
      res.push({ stress, throttle, target, upd, draw, frame: upd + draw, hazards: mx('hazards'), particles: mx('particles'), books: mx('books'), enemies: mx('enemies') });
    }
  } finally { await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }); await page.evaluate(() => __overdue.drive(false)); }
  return res;
}
const measureBossLoad = async (page, cdp, c, o = {}) => (await measureBossCase(page, cdp, c, [{ stress: !!o.stress, throttle: o.throttle ?? 4 }]))[0];

/** CPU profile of one case (CLI exploration only): top self-time functions as [name, ms per frame]. */
export async function profileBossLoad(page, cdp, c, { stress = false, throttle = 4, frames = 240 } = {}) {
  await page.evaluate(SETUP, c);
  const target = Math.round(c.peak * (stress ? 1.5 : 1));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start');
  await page.evaluate(SAMPLE, { target, frames, band: BAND[1] });
  const { profile } = await cdp.send('Profiler.stop');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }); await page.evaluate(() => __overdue.drive(false));
  const self = new Map(), byId = new Map(profile.nodes.map((n) => [n.id, n]));
  profile.samples.forEach((id, i) => { const n = byId.get(id), k = `${n.callFrame.functionName || '(anon)'} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber + 1}`; self.set(k, (self.get(k) || 0) + (profile.timeDeltas[i] || 0)); });
  const total = [...self.values()].reduce((a, b) => a + b, 0);
  return { totalMsPerFrame: total / 1000 / (frames + 30), top: [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 18).map(([k, v]) => [k, +(v / 1000 / (frames + 30)).toFixed(2)]) };
}
