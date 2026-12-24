// Who has been rescued but not yet shown on the "New librarian!" screen, and who has not worked a shift yet. Pure: flags live in the
// `seen` list of overdue.tips.v1 (no new key, and the backup code carries them as they are).
export const seenFlag = (id) => `lib-${id}`;
export const playedFlag = (id) => `lib-played-${id}`;
export const isLibrarianFlag = (id) => typeof id === 'string' && id.startsWith('lib-');

/** Rescued librarians still to announce, in the order they were rescued. None in endless or tester mode. */
export function pendingLibrarians({ rescued, seen = [], story = true, tester = false, known }) {
  if (!story || tester) return [];
  return [...new Set(rescued || [])].filter((id) => id !== 'courier' && (!known || known.includes(id)) && !seen.includes(seenFlag(id)));
}

/** True = rescued, but no shift started with them: "Who works tonight?" marks them NEW. */
export const isFresh = (id, seen = []) => id !== 'courier' && !seen.includes(playedFlag(id));
