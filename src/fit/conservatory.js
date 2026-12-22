// Book 5, The Overgrown Conservatory: rules (vines.js, conservatory-enemies.js) to art (art/conservatory.js). See fit/common.js.
//   draw, every frame:  drawSnap(ctx, fitSnap(m, m.fig, player), env)   (and the Tell with the same figure)
import { PLANTS, fits } from '../conservatory-enemies.js';
import { VINES, VINE_STATES, growthRate, noiseTier } from '../vines.js';
import { CLOSING, CUT_S } from '../art/conservatory.js';
import { body, pose } from './common.js';

/** Rule state -> art state. The boss's 'warn' and 'attack' go by his attack, see BOSS_MAP. */
export const MAP = {
  snapdragon: { idle: 'idle', warn: 'warn', bite: 'bite', stuck: 'stuck', recover: 'idle' },
  puff: { drift: 'idle', warn: 'warn', popped: 'cloud' },
  hog: { walk: 'walk', curl: 'curl', roll: 'roll', dizzy: 'dizzy' },
  mantis: { flat: 'hidden', unfold: 'unfold', strike: 'strike', fold: 'idle' },
  perennial: { bloom: 'bloom', idle: 'idle', warn: null, attack: null, rest: 'idle', wither: 'wilt', regrow: 'exposed', dead: 'defeated' },
};
export const BOSS_MAP = { lash: ['warnLash', 'lash'], seeds: ['warnRoots', 'roots'], thorns: ['warnPetals', 'petals'] };
/** Art states the rules never reach, and why. */
export const ART_ONLY = {
  snapdragon: ['hit', 'defeated'], hog: ['hit', 'defeated'], mantis: ['hit', 'defeated'],   // the game's: fit/common.js override()
  puff: ['hit', 'defeated'],                 // beaten, it bursts into its cloud instead
  perennial: ['bud', 'regrow', 'hit'],       // its roots are bare for the whole time it grows back, so it is drawn 'exposed'
};
/** Vine state (its number in vines.js) -> art step. Budding is the art's thick vine past CLOSING; resting is bare floor. */
export const VINE_STEP = [0, 1, 2, 3, 3, 4, 0];

export function fitSnap(m, f, p) {
  pose(f, m, MAP.snapdragon[m.state]); f.reach = m.reach; f.half = m.width / 2 + body(p, PLANTS.hitShare);
  f.prev = m.state === 'recover' ? 'stuck' : '';   // the head glides back once, while it recovers
  return f;
}
export function fitPuff(m, f) { f.cloudR = m.cloudR; return pose(f, m, MAP.puff[m.state]); }
/** A cloud of the rules as drawPollen wants it: one object per cloud, r = where the player's middle starts to sneeze. */
export function fitCloud(c, f, p) { f.x = c.x; f.y = c.y; f.r = c.r + body(p, 0.5); f.t = c.t; f.k = c.k; return f; }
/** The 0.3 s burst of a popped puff, from its cloud (the puff itself is gone by then): drawPuff only. */
export function fitBurst(c, f) { f.x = c.x; f.y = c.y; f.r = PLANTS.puff.r; f.state = 'cloud'; f.t = c.t; f.k = c.k; f.flash = false; return f; }
/** drawSneeze's input while sneeze.left > 0. aim = where the player throws. */
export function fitSneeze(s, p, aim, f) { f.x = p.x; f.y = p.y; f.aim = aim; f.spread = PLANTS.puff.scatter; f.k = s.k; f.t = s.k * PLANTS.puff.sneeze; return f; }

/** How far a hog rolls in a straight line before it meets a shelf or wall. */
export function hogLeg(m, env) {
  const c = PLANTS.hog, dx = Math.cos(m.angle), dy = Math.sin(m.angle), far = c.roll * c.maxRoll;
  for (let d = 4; d < far; d += 4) if (!fits(env, m.x + dx * d, m.y + dy * d, m.r)) return d - 4;
  return far;
}
/** env = the rules' env: the lane is measured once, when it curls up. */
export function fitHog(m, f, p, env) {
  if (m.state === 'curl' && f.state !== 'curl') f.range = hogLeg(m, env);
  f.half = m.r + body(p, PLANTS.hitShare); return pose(f, m, MAP.hog[m.state]);
}
export function fitMantis(m, f, p) { f.range = m.reach; f.half = m.width / 2 + body(p, PLANTS.hitShare); f.twitch = m.twitch; return pose(f, m, MAP.mantis[m.state]); }

export function fitPerennial(b, f, p) {
  const h = b.hazard, on = b.state === 'attack';
  pose(f, b, MAP.perennial[b.state] ?? BOSS_MAP[b.attack][on ? 1 : 0]);
  f.life = b.life; f.roots = b.roots; f.targets = null; f.facing = Math.atan2(p.y - b.y, p.x - b.x);
  if (!h) return f;
  if (b.attack === 'lash') { (f.lanes ||= [0])[0] = f.facing = h.angle; f.range = h.len; f.half = h.width / 2 + body(p, PLANTS.hitShare); } else if (b.attack === 'seeds') f.targets = h.spots; else {
    const g = f.ring ||= {}; g.r = h.r; g.half = h.thick / 2 + body(p, PLANTS.hitShare); g.from = PLANTS.boss.thorns.from; g.to = h.to; g.gap = h.gapAngle; g.gapHalf = h.gapHalf;
  }
  return f;
}

/** The art's view of a room of vines, once per room: { step, k, noise, cuts }. */
export const vineView = (v) => ({ step: new Uint8Array(v.state.length), k: new Float32Array(v.state.length), noise: 0, cuts: [] });
/** Every frame. noise 0..1 and `on` (noiseEffect) as given to vines.step; dt ages the cuts. */
export function fitVines(v, s, dt, noise = 0, on = true, tiers = VINES.tiers) {
  for (const i of v.list) { const n = v.state[i], budding = VINE_STATES[n] === 'budding'; s.step[i] = VINE_STEP[n]; s.k[i] = budding ? CLOSING + (1 - CLOSING) * v.k[i] : VINE_STEP[n] === 3 ? v.k[i] * CLOSING * 0.98 : v.k[i]; }
  s.noise = (growthRate(noiseTier(noise, on, tiers), v.cfg) - 1) / (v.cfg.maxRate - 1);
  for (let i = s.cuts.length - 1; i >= 0; i--) if ((s.cuts[i].t += dt) >= CUT_S) s.cuts.splice(i, 1);
  return s;
}
/** Hand every event of vines.cut() and vines.crush() to this. a = the way the book flew. */
export function vineCut(s, ev, a = 0) { if (ev.type === 'cut' && s.cuts.length < 24) s.cuts.push({ x: ev.x, y: ev.y, a, t: 0 }); }
