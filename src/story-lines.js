// 2.1.0, part 1: the story's lines for places that already exist (docs/plans/story.md has them; use them as written). Pure.
// Counters live as flags in the `seen` list of overdue.tips.v1 (no new key; the backup code carries them).

/** The one line, in red pen, under a freed librarian. */
export const CUT = {
  cat: 'Cut: sleeps through every scene.',
  janitor: 'Cut: keeps cleaning up my plot holes.',
  archivist: 'Cut: remembers the first version.',
  deputy: 'Cut: too honest for a gunfight.',
};

/** A torn page's line, by the lost chapter it opens. */
export const PAGE_LINES = {
  3: 'My first review was one word. "Who?"',
  5: 'I put it on the shelf myself, where people would see it.',
  6: 'Day 30. The card in the back is still empty.',
  8: 'They lock up rare books. Mine is the only copy there is.',
  9: 'I drew a map to my own shelf. Nobody asked for it.',
  12: 'I read a page down the well. The well read it back.',
  14: 'I put another name on it. Nobody laughs at a boat.',
  16: 'I did sign the first one. Right on the front. Look again.',
};

export const UNWRITTEN_FIRST = 39, UNWRITTEN_LAST = 43;
export const LOST_BEFORE = [
  'You remember clocking in. Only that.',
  'Strange. The ink on your badge is still wet.',
  "Didn't you just do this?",
  'A line goes through your name. You clock in again.',
  'Someone turns back a page.',
];
export const LOST_AFTER = [   // once The Unwritten is open; {n} = story shifts so far
  'Draft {n}. Getting better.',
  "He could have stopped writing you. He didn't.",
  'Crossed out. Not thrown away.',
];

const COUNT = 'story-shifts-', SAID = 'story-said-';
export const isStoryFlag = (id) => typeof id === 'string' && (id.startsWith(COUNT) || id.startsWith(SAID));
const read = (seen, prefix) => { const f = seen.find((s) => s.startsWith(prefix)); return f === undefined ? null : Number(f.slice(prefix.length)); };
const write = (seen, prefix, v) => [...seen.filter((s) => !s.startsWith(prefix)), `${prefix}${v}`];

export const shiftCount = (seen) => read(seen, COUNT) || 0;
/** One more story shift ended. `logged` = story shifts in the run log, this one among them: the start for a save from before 2.1.0. */
export const countShift = (seen, logged = 0) => write(seen, COUNT, read(seen, COUNT) === null ? Math.max(1, logged) : read(seen, COUNT) + 1);

/** The line for a lost shift, never the one said last. Returns { text, seen } (the flags with it noted). */
export function shiftLine(seen, unwritten) {
  const list = unwritten ? LOST_AFTER : LOST_BEFORE, last = read(seen, SAID), i = last === null ? 0 : (last + 1) % list.length;
  return { text: list[i].replace('{n}', String(Math.max(1, shiftCount(seen)))), seen: write(seen, SAID, i) };
}

/** Under a chapter 1-4 boss in the Codex: its book; once The Unwritten is cleared, whose name it really was. */
export const bossNote = (boss, cleared = []) => `“${boss.book}”${cleared.includes(UNWRITTEN_LAST) && boss.name !== 'The Harbourmaster' ? ' · one of his made-up names' : ''}`;
