// The last scene of the story, one step at a time (pure, test/story-end.test.js). The room behind it is over: whatever arrives late (a blot
// killed just before the last boss still splits, a helper on its way, a thief) is swept away every step. Without that the player had to hunt
// something hidden under the ink before the ending came.
/** end = { t, done }; room = { lists: [arrays the room waits for], event }. True once the scene is over: nothing is left to wait for then. */
export function stepStoryEnd(end, dt, dur, room) {
  for (const list of room.lists) list.length = 0;
  if (room.event) room.event.done = true;
  end.t += dt > 0 ? dt : 0;
  if (!(end.t < dur)) end.done = true;
  return end.done;
}
