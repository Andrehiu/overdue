// Who has been rescued but not yet shown on the "New librarian!" screen, and who has not worked a shift yet. Pure: flags live in the
// `seen` list of overdue.tips.v1 (no new key, and the backup code carries them as they are).
export const seenFlag = (id) => `lib-${id}`;
export const playedFlag = (id) => `lib-played-${id}`;
export const isLibrarianFlag = (id) => typeof id === 'string' && id.startsWith('lib-');

export const rescueFlag = (id, wing) => `lib-at-${id}-${wing}`;   // which chapter freed them: kept, so a resumed shift still knows

/**
 * What a chapter's end does about rescued librarians who were never announced: `show` = the one screen (or null), `quiet` = marked seen
 * without one. Freed in this chapter goes first and always gets it; otherwise whoever is picked or worked this shift is old news, and the
 * rest wait their turn in the order rescued. Nothing in Endless or tester mode.
 */
export function newsFor({ rescued, seen = [], story = true, tester = false, known, picked, worked, wing }) {
  if (!story || tester) return { show: null, quiet: [] };
  const waiting = [...new Set(rescued || [])].filter((id) => id !== 'courier' && (!known || known.includes(id)) && !seen.includes(seenFlag(id)));
  const here = waiting.find((id) => seen.includes(rescueFlag(id, wing)));
  const quiet = waiting.filter((id) => id !== here && (id === picked || id === worked));
  return { show: here || waiting.find((id) => !quiet.includes(id)) || null, quiet };
}

/** True = rescued, but no shift started with them: "Who works tonight?" marks them NEW. */
export const isFresh = (id, seen = []) => id !== 'courier' && !seen.includes(playedFlag(id));
