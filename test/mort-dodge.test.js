// Mort Script can always be dodged on foot: every attack, phone and iPad, in his room's shapes. The player reacts 0.4 s after the warning and only
// walks, in a straight line, at the slowest librarian's speed: from anywhere, some such walk must end with no hit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/arena.js';
import { Rng } from '../src/util.js';
import { MORT, newMort, inQuill, inCape, fanAngles } from '../src/mort.js';

const DT = 1 / 60, REACT = 0.4, SPEED = 210 * 0.95, R = 11, PAGE = 7;
const SIZES = { phone: A.gridForAspect(2.16, true), ipad: A.gridForAspect(1.43, true) };

/** Walks from `from` toward angle `dir` for `far` px; is the player ever hit? */
function walk(what, m, room, from, dir, far) {
  const p = { x: from.x, y: from.y, r: R }, T = MORT[what], v = { x: Math.cos(dir), y: Math.sin(dir) };
  const pages = what === 'pages' ? fanAngles(m).map((a) => ({ x: m.x, y: m.y, vx: Math.cos(a) * T.speed * 1.4, vy: Math.sin(a) * T.speed * 1.4 })) : [];   // 1.4: hazard speed late in the game
  let gone = 0;
  for (let t = 0; t < (what === 'pages' ? T.warn + 5 : T.warn + T.time); t += DT) {
    if (t >= REACT && gone < far) {
      const x = p.x + v.x * SPEED * DT, y = p.y + v.y * SPEED * DT;
      if (x < R || y < R || x > room.W - R || y > room.H - R || room.solidAt(x, y)) return false;
      p.x = x; p.y = y; gone += SPEED * DT;
    }
    if (t >= T.warn) {
      if (what === 'quill' && t < T.warn + T.time && inQuill(m, p)) return false;
      if (what === 'cape' && t < T.warn + T.time && inCape(m, p)) return false;
      for (const q of pages) {
        if (q.dead) continue;
        q.x += q.vx * DT; q.y += q.vy * DT;
        if (Math.hypot(q.x - p.x, q.y - p.y) < R + PAGE) return false;
        if (room.solidAt(q.x, q.y)) q.dead = true;
      }
    }
  }
  return true;
}

test('every attack of Mort Script can be walked out of, from anywhere in his room', () => {
  for (const shape of ['reading', 'pillars', 'scatter']) for (const size of Object.keys(SIZES)) {
    A.setGrid(...SIZES[size]);
    const a = A.generateArena(5, 5, 9, shape), W = A.W, H = A.H, cols = A.COLS;
    const room = { W, H, solidAt: (x, y) => !!a.solid[((y / 30) | 0) * cols + ((x / 30) | 0)] };
    const free = (x, y) => [[-R, -R], [R, -R], [-R, R], [R, R], [0, 0]].every(([dx, dy]) => !room.solidAt(x + dx, y + dy));
    const rng = new Rng(shape.length + size.length), bad = [];
    let n = 0;
    while (n < 40) {
      const m = newMort(rng.float(W * 0.25, W * 0.75), rng.float(100, H - 100)), d = rng.float(MORT.r + 14, 320), th = rng.float(0, Math.PI * 2);
      const from = { x: m.x + Math.cos(th) * d, y: m.y + Math.sin(th) * d };
      if (from.x < R || from.y < R || from.x > W - R || from.y > H - R || !free(from.x, from.y)) continue;
      n++;
      m.aim = Math.atan2(from.y - m.y, from.x - m.x);
      m.gaps = [8 - 1 - MORT.pages.open, 8 + 1];
      for (const what of ['quill', 'cape', 'pages']) {
        let ok = walk(what, m, room, from, 0, 0);
        for (let i = 0; !ok && i < 48; i++) for (const far of [25, 45, 70, 100, 130]) if ((ok = walk(what, m, room, from, (i / 48) * Math.PI * 2, far))) break;
        if (!ok) bad.push(`${what} ${shape} ${size} from ${d.toFixed(0)} px`);
      }
    }
    assert.deepEqual(bad.slice(0, 5), [], `${bad.length} of ${n * 3}`);
  }
});
