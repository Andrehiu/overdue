// The Unfinished author (book 7): it rubs out the floor in a ring round itself (src/ink.js rules: warned, never from under you,
// never sealing the room), redrawn after 3 s; while the ring is gone it throws aimed fans. Pure rules: no DOM, no Math.random.
import { INK } from '../ink.js';

export const DRAFT = {
  tell: INK.warn, act: 3, rest: 0.5,
  r: 130, w: 30,        // ring radius and half width
  fanEvery: 1.2, fanFirst: 0.3,
};

export const newDraft = () => ({ kind: 'draft', move: 'idle', k: 0, t: 0, marks: [], under: false, stun: 0, x: 0, y: 0, fanT: 0 });

export function cancel(au) { au.move = 'idle'; au.k = 0; au.t = 0; au.marks.length = 0; au.fanT = 0; }

const mark = (au, k) => { au.marks.length = 0; au.marks.push({ type: 'ring', x: au.x, y: au.y, r: DRAFT.r, w: DRAFT.w * 2, k }); };

/** env: { boss: {x, y} }. The 'erase' event goes to ink.erase(shape, env, stay); ink draws the cells' own warning. */
export function start(au, env) {
  cancel(au);
  au.x = env.boss.x; au.y = env.boss.y; au.move = 'tell';
  mark(au, 0);
  return [{ type: 'warn' }, { type: 'erase', shape: { kind: 'ring', x: au.x, y: au.y, r: DRAFT.r, w: DRAFT.w }, stay: DRAFT.act }];
}

/** Events: {type:'fan'} (aimed at the player by the game) */
export function step(au, dt) {
  const ev = [];
  if (au.move === 'idle') return ev;
  au.t += dt;
  const dur = DRAFT[au.move];
  au.k = Math.min(1, au.t / dur);
  if (au.move === 'tell') mark(au, au.k);
  else au.marks.length = 0;   // the floor itself shows the hole
  if (au.move === 'act' && (au.fanT -= dt) <= 0) { au.fanT = DRAFT.fanEvery; ev.push({ type: 'fan' }); }
  if (au.t < dur - 1e-9) return ev;
  au.t = 0; au.k = 0;
  if (au.move === 'tell') { au.move = 'act'; au.fanT = DRAFT.fanFirst; }
  else if (au.move === 'act') au.move = 'rest';
  else cancel(au);
  return ev;
}
