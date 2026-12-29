// Catch-up (2.2.1, story only): a room with almost nobody left sends its next group at once instead of making you wait.
// Pure rule, unit-tested in test/spawn-pace.test.js; updateSpawning() in enemies.js calls it. The other half is STORY_PACE in story.js.
export const CATCH_UP = {
  few: 3,            // this many or fewer monsters alive or announced: the next group comes now
  from: 0.8,         // s into the room before it may happen
  sameGroup: 0.21,   // s: a monster due this soon is the rest of a group on its way (groups arrive 0.2 s apart), so it keeps its place
};

/** How many monsters you still face: those alive and those announced. A worm's chain counts once, a boss never does. */
export function facing(enemies, telegraphs) {
  let n = 0;
  for (const e of enemies) if (!e.dead && e.type !== 'boss' && !(e.type === 'worm' && e.leader && !e.leader.dead)) n++;
  for (const t of telegraphs) if (t.type !== 'boss') n++;
  return n;
}

/** Seconds to bring the whole queue ([{ t }], in order) forward so that its first entry is due `now`; 0 = leave it alone. */
export function catchUp(queue, now, left) {
  if (!queue.length || now < CATCH_UP.from || left > CATCH_UP.few) return 0;
  const wait = queue[0].t - now;
  return wait > CATCH_UP.sameGroup ? wait : 0;
}
