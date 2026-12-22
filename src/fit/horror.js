// Book 3, The Horror: rules (quiet-one.js, horror-enemies.js) to art (art/horror.js). See fit/common.js.
//   draw, every frame:  drawQuietOne(ctx, fitQuiet(q, q.fig, player), env)   (and the Tell with the same figure)
// The Quiet One is NOT one of the room's enemies: no HP, no auto-aim, its own step(), its own draw. Footprints (q.prints) go to drawFootprint() as they are.
import { QUIET, QUIET_STATES, lampCloseness } from '../quiet-one.js';
import { LONG_ARM } from '../horror-enemies.js';
import { body, pose } from './common.js';

/** Rule state -> art state. The names are the same on both sides, and the test keeps it so. */
export const MAP = {
  quiet: Object.fromEntries(QUIET_STATES.map((s) => [s, s])),
  squeaker: { idle: 'idle', warn: 'warn', squeal: 'squeal', wound: 'wound', broken: 'broken' },
  longarm: { hidden: 'hidden', warn: 'warn', grab: 'grab', hit: 'hit', defeated: 'defeated' },
  whisperer: { idle: 'idle', fill1: 'fill1', fill2: 'fill2', fill3: 'fill3', shout: 'shout', hit: 'hit', defeated: 'defeated' },
};
/** Art with no rules at all yet: Mort Script (drawMort, MORT_STATES). */
export const NO_RULES = ['mort'];

export function fitQuiet(q, f, p) {
  pose(f, q, MAP.quiet[q.state]); f.prev = q.prev; f.facing = q.facing;
  f.len = QUIET.wedge.len; f.half = QUIET.wedge.half; f.grow = body(p, QUIET.hitShare); f.touch = q.r + f.grow;
  return f;
}
/** For drawLampFlicker at every lamp: l = { x, y }. */
export function fitFlicker(q, l, f) { f.x = l.x; f.y = l.y; f.k = lampCloseness(q, l); return f; }

const same = (who) => (m, f) => { pose(f, m, MAP[who][m.state]); f.prev = m.prev; return f; };
export const fitSqueaker = same('squeaker');
export const fitWhisperer = same('whisperer');
export function fitLongArm(m, f, p) {
  pose(f, m, MAP.longarm[m.state]); f.prev = m.prev;
  f.reach = m.reach; f.from = LONG_ARM.from; f.past = LONG_ARM.past; f.half = LONG_ARM.half * m.r / LONG_ARM.r; f.grow = body(p, LONG_ARM.share);
  return f;
}
