// The Fastest Pen can always be dodged on foot: every attack, from anywhere round him. The player reacts 0.4 s after the warning and only
// walks, in a straight line, at the slowest librarian's speed: some such walk must end with no hit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PEN, newPen, penStep } from '../src/western-enemies.js';
import { lassoHits, blotHits } from '../src/fit/western.js';

const DT = 1 / 60, REACT = 0.4, SPEED = 210 * 0.95, R = 11, PAGE = 7, HURRY = 1.4;   // HURRY: hazard speed late in the game
const boss = { x: 500, y: 250 };

/** Runs one attack (i = its place in the order) against a player who walks toward `dir` after REACT. True = never hit. */
function escapes(i, start, dir) {
  const s = newPen(), p = { x: start.x, y: start.y, r: R }, live = [], pages = [];
  s.i = i;
  let warnedAt = null, done = false;
  for (let t = 0; t < 8; t += DT) {
    if (dir !== null && warnedAt !== null && t - warnedAt >= REACT) { p.x += Math.cos(dir) * SPEED * DT; p.y += Math.sin(dir) * SPEED * DT; }
    if (!done) {
      for (const v of penStep(s, DT, { ...boss, player: p })) {
        if (v.type === 'warn') warnedAt = t;
        else if (v.type === 'shot') pages.push({ x: boss.x, y: boss.y, vx: Math.cos(v.angle) * v.speed * HURRY, vy: Math.sin(v.angle) * v.speed * HURRY });
        else live.push({ ...v, left: v.live });
      }
      if (warnedAt !== null && s.state === 'idle') done = true;
    }
    for (const a of live) if (a.left > 0) { a.left -= DT; if ((a.type === 'lasso' ? lassoHits : blotHits)(a, p)) return false; }
    for (const q of pages) { q.x += q.vx * DT; q.y += q.vy * DT; if (Math.hypot(q.x - p.x, q.y - p.y) < R + PAGE) return false; }
  }
  return warnedAt !== null;
}

for (const [i, name] of ['fan', 'lasso', 'blot'].entries()) {
  test(`the ${name} can be walked out of`, () => {
    for (const far of [90, 160, 240]) for (let a = 0; a < 8; a++) {
      const start = { x: boss.x + Math.cos((a * Math.PI) / 4) * far, y: boss.y + Math.sin((a * Math.PI) / 4) * far };
      const ok = Array.from({ length: 16 }, (_, k) => (k * Math.PI) / 8).some((dir) => escapes(i, start, dir));
      assert.ok(ok, `${name}: caught at ${far} px, side ${a}`);
    }
  });
}

test('standing still is caught by every attack', () => {
  for (let i = 0; i < 3; i++) assert.ok(!escapes(i, { x: boss.x + 140, y: boss.y }, null), `attack ${i}`);
});

test('a duel stops his attacks', () => {
  const s = newPen();
  for (let t = 0; t < PEN.gap * 3; t += DT) assert.deepEqual(penStep(s, DT, { ...boss, player: { x: 600, y: 250 }, hold: true }), []);
});
