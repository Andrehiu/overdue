// The monster and boss tables: what a type does each step and how it is drawn. No DOM, no game state.
//
// A new monster, from its own file (imported by enemies.js):
//   addMonster('moth', { def: { r, hp, speed, score }, wave: { cost, unlock, weight, maxGroup }, burst: ['#hex', '#fff'],
//                        step(e, dt, m) { m.x = vx; m.y = vy; }, draw(ctx, e, env) {}, tell(ctx, e) {} });
//   `wave` makes it available to story wings through `enemyTypes` (never to endless). `tell` is drawn after the lights, so it reads in the dark.
// A new boss, the same way (imported by bosses.js): addBoss('editor', { spawnAt(), intro(e), init?(e), step(e, dt, phase), phase?(e, n), draw(ctx, e, look, white), tell?(ctx, e) }).
// Entries merge, so the simulation and render.js can each add their half.
import { ENEMY_TYPES } from './waves.js';

export const MONSTERS = {}, BOSSES = {};
/** How many entries have a `tell`: render.js skips that pass while it is 0. */
export let tells = 0;
const add = (table, key, spec) => { if (spec.tell) tells++; table[key] = { ...table[key], ...spec }; return table[key]; };
export function addMonster(type, spec) {
  if (spec.wave) ENEMY_TYPES[type] = { ...spec.wave, optIn: true };
  return add(MONSTERS, type, spec);
}
export const addBoss = (kind, spec) => add(BOSSES, kind, spec);
