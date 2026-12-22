// Books 1 and 2, the bosses and the tide: rules (night-editor.js, inkmaw.js, noise-tide.js) to art (art/night-editor.js, art/sunken.js). See fit/common.js.
//   The Night Editor draws at the ctx origin:  ctx.translate(e.x, e.y); drawNightEditor(ctx, fitEditor(e, f), env);  after the lights: t = fitEditorTell(e, p, o); if (t) drawEditorTell(ctx, t.kind, t, env)
//   Old Inkmaw draws in the room:              drawInkmaw(ctx, fitInkmaw(e, f, p), env)   (and the Tell with the same figure, after the lights)
//   The tide needs no fit: newNoiseTide()'s own object is the `s` of drawTide / drawTideTell / drawTideGauge, makeTide(tideRoom(s)) makes the room. drawWade: wadeLevel().
import { EDITOR } from '../night-editor.js';
import { INKMAW } from '../inkmaw.js';
import { artRoom, wetAt } from '../noise-tide.js';
import { angleDiff } from '../util.js';
import { PAGE_REACH, body, pose } from './common.js';

const same = (l) => Object.fromEntries(l.map((s) => [s, s]));
/** Rule state -> art state. */
export const MAP = {
  editor: same(['asleep', 'stirring', 'awake', 'warnPen', 'attackPen', 'warnStorm', 'attackStorm', 'warnStamp', 'attackStamp', 'settling', 'defeated']),
  inkmaw: same(['under', 'rise', 'up', 'warnLunge', 'lunge', 'warnSweep', 'sweep', 'warnSpit', 'spit', 'dive', 'stuck', 'defeated']),
};
/** The game's own: common.js override() (the editor's figure has `pose` where others have `state`), or just the flash. */
export const ART_ONLY = { editor: ['hit'], inkmaw: ['hit'] };
/** Tide phase -> the art's `dir`. */
export const TIDE_DIR = { calm: 0, rising: 1, hold: 0, falling: -1 };

export function fitEditor(e, f) { f.pose = MAP.editor[e.state]; f.phase = e.phase; f.t = e.t; f.k = e.k; f.look = e.look; f.aim = e.aim; f.flash = !!e.flash; return f; }
/** The floor warning, or null. The blow falls once, on the last moment of the warning, so nothing is red after it. p = the player. */
export function fitEditorTell(e, p, o) {
  const t = e.tell; if (!t || !e.state.startsWith('warn')) return null; const S = EDITOR.storm;
  o.kind = t.kind; o.k = e.k; const h = o.hero ||= {}; h.x = p.x - e.x; h.y = p.y - e.y;
  if (t.kind === 'pen') { o.aim = t.aim; o.from = -p.r; o.len = t.len + p.r; o.w = t.w + body(p) * 2; }
  else if (t.kind === 'stamp') { o.x = t.x; o.y = t.y; o.r = t.r + body(p, 0.5); }
  else {   // the same steps as strike(): pages side by side make one fan, a gap ends it
    o.from = S.from; o.r = t.r; o.half = PAGE_REACH; o.nFans = 0; const l = o.fans ||= []; let run = null;
    for (let a = t.aim - t.arc / 2; a <= t.aim + t.arc / 2 + 1e-9; a += S.step) {
      let gap = false; for (const g of t.gaps) if (Math.abs(angleDiff(g, a)) < t.gapHalf) gap = true;
      if (gap) { run = null; continue; } if (!run) { run = l[o.nFans++] ||= [0, 0]; run[0] = a; } run[1] = a;
    }
  }
  return o;
}
/** The mark the pencil or the stamp leaves while it finishes its swing, for drawEditorHit, or null. */
export function fitEditorHit(e, o) {
  const t = e.tell; if (!t || t.kind === 'storm' || !e.state.startsWith('attack')) return null;
  o.kind = t.kind; o.k = e.k; o.aim = t.aim; o.len = t.len; o.w = t.w; o.x = t.x; o.y = t.y; o.r = t.r; return o;
}

const SPIT = INKMAW.spit, AIR = SPIT.warn + SPIT.strike;
export function fitInkmaw(e, f, p) {
  pose(f, e, MAP.inkmaw[e.state]); f.phase = e.phase; f.level = e.level; f.base = e.base; f.range = e.range; f.tail = e.tail; f.sweepR = e.sweepR; f.arc = e.arc; f.targets = e.targets;
  f.grow = body(p); f.reach = body(p, 0.5); f.ends = p.r;
  f.landing = e.state === 'warnSpit' ? e.t / AIR : e.state === 'spit' ? (SPIT.warn + e.t) / AIR : undefined;   // the ink lands at the end of the spit, not of the warning
  return f;
}
/** Ink in the air for drawInkGlob: one per target. list is reused; its length is right after the call. */
export function fitGlobs(e, list) {
  const n = e.state === 'spit' ? e.targets.length : 0, d = Math.cos(e.facing) < 0 ? -1 : 1; list.length = Math.min(list.length, n);
  for (let i = 0; i < n; i++) { const g = list[i] ||= {}, q = e.targets[i]; g.x0 = e.x + 75 * d; g.y0 = e.y - 62; g.x = q.x; g.y = q.y; g.k = e.k; } return list;
}
/** What makeTide() takes, with the room's deep water, which the tide's edge must not treat as dry floor. */
export const tideRoom = (s) => ({ ...artRoom(s), deep: s.block === s.solid ? null : s.block.map((b, i) => (b && !s.solid[i] ? 1 : 0)) });
/** drawWade's level for a figure at (x, y): 0 = dry. Leave out whoever flies or is under water. */
export const wadeLevel = (s, x, y) => (wetAt(s, x, y) ? s.level : 0);
