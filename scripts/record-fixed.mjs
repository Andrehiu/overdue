// Fixed-seed recording of every pure number the story refactor must not change. Run `node scripts/record-fixed.mjs` to
// (re)write test/fixtures/fixed.json; test/record-fixed.test.js recomputes it and names the first fields that differ.
// Perk rolls are left out on purpose (they change in 1.32.0).
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as story from '../src/story.js';
import * as arena from '../src/arena.js';
import { composeWave } from '../src/waves.js';
import { Rng, hashString } from '../src/util.js';

export const FIXTURE = resolve(new URL('..', import.meta.url).pathname, 'test/fixtures/fixed.json');
export const STORY_SEEDS = [1, 2, 3];
export const ENDLESS_SEEDS = [1, 2, 3, 4, 5];
export const ENDLESS_WAVES = 30;
export const WINGS_RECORDED = 18;   // the wings that existed when this was recorded; new wings get their own numbers later
export const SCREENS = { phone: 844 / 390, ipad: 1180 / 820 };   // room sizes follow the screen's shape

/** 10 significant digits: enough to catch any tuning change, not the last bit of a Math.pow. */
const num = (v) => (typeof v === 'number' && !Number.isInteger(v) ? Number(v.toPrecision(10)) : v);
const flat = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, num(v)]));
const digest = (v) => hashString(JSON.stringify(v, (k, x) => num(x))).toString(16).padStart(8, '0');
/** "count:hash" of a spawn list: type, time, elite, edition and the Bound Together pair number. */
const spawnSig = (spawns) => `${spawns.length}:${digest(spawns.map((s) => [s.type, s.t, !!s.elite, s.edition || '', s.pair || 0]))}`;
/** Hash of the whole generated room: shape, shelves, solid / water / walk masks and the collision rects. */
const layoutSig = (a) => digest(Object.keys(a).sort().map((k) => [k, ArrayBuffer.isView(a[k]) ? Array.from(a[k]).join('') : a[k]]));

export function record() {
  const saved = [arena.COLS, arena.ROWS];
  const out = { story: {}, endless: {} };
  try {
    for (let wing = 1; wing <= WINGS_RECORDED; wing++) {
      const w = out.story[wing] = { rooms: story.roomsIn(wing), eliteRoom: story.eliteRoom(wing), bossRoom: story.bossRoom(wing), firstClearBonus: story.firstClearBonus(wing), room: {} };
      for (let n = 1; n <= w.rooms; n++) {
        const d = story.difficulty(wing, n);
        const r = w.room[n] = { difficulty: flat(d), kind: story.roomKind(wing, n), goal: story.roomGoal(wing, n), curveRoom: story.curveRoom(n, wing), fines: story.roomReward(wing, n), shape: null, spawns: {}, layout: {} };
        for (const seed of STORY_SEEDS) {
          r.spawns[seed] = spawnSig(story.composeRoom(wing, n, new Rng(seed * 1000 + wing * 20 + n), d, new Rng(hashString(`editions:${seed}:${wing}:${n}`))).spawns);
        }
        r.shape = story.roomShape(wing, n);
        for (const [name, aspect] of Object.entries(SCREENS)) {
          arena.setGrid(...arena.gridForAspect(aspect, true));
          r.layout[name] = layoutSig(arena.generateArena(story.layoutSeed(wing, n), n, Math.round(d.shelvesPerHalf * arena.areaK()), r.shape));
        }
      }
    }
    for (const seed of ENDLESS_SEEDS) {
      const e = out.endless[seed] = {};
      for (let wave = 1; wave <= ENDLESS_WAVES; wave++) {
        const r = e[wave] = { spawns: spawnSig(composeWave(wave, new Rng(seed * 1000 + wave)).spawns), layout: {} };
        for (const [name, aspect] of Object.entries(SCREENS)) {
          arena.setGrid(...arena.gridForAspect(aspect));
          r.layout[name] = layoutSig(arena.generateArena(seed, wave));
        }
      }
    }
  } finally {
    arena.setGrid(...saved);
  }
  return out;
}

const LABEL = { story: 'wing', room: 'room', endless: 'seed' };
/** Readable differences between two recordings: "story wing 3 room 5 spawns 2: was …, now …". */
export function differences(was, now, path = [], out = []) {
  if (was && now && typeof was === 'object' && typeof now === 'object') {
    for (const k of new Set([...Object.keys(was), ...Object.keys(now)])) differences(was[k], now[k], [...path, k], out);
  } else if (was !== now) {
    const words = path.map((k, i) => {
      if (i === 1 && path[0] === 'story') return `wing ${k}`;
      if (i === 1 && path[0] === 'endless') return `${LABEL.endless} ${k}`;
      if (i === 2 && path[0] === 'endless') return `wave ${k}`;
      return path[i - 1] === 'room' ? `${k}` : k;
    });
    out.push(`${words.join(' ')}: was ${JSON.stringify(was)}, now ${JSON.stringify(now)}`);
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const json = JSON.stringify(record());
  writeFileSync(FIXTURE, `${json.replace(/("\d+":\{"(?:rooms|difficulty|spawns)")/g, '\n$1')}\n`);
  console.log(`Wrote ${FIXTURE} (${(json.length / 1024).toFixed(1)} KB)`);
}
