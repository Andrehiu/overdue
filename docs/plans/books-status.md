# Books status (updated 22 Dec 2026, 09:45 SGT)

**State:** RUNNING
**Planner:** Overdue · planning 14, session_014kswNkPim7gw48MMmaDYwY (depth 3 of 8), branch `claude/affectionate-lovelace-3a52mz`
**Shared branch:** `claude/books-200` @ e98fd68 (= main, v1.31.0)
**Stages merged:** 0 of 17

## Running (4 of 4)
| Session | Task | Branch | Files | Budget ends (SGT) |
|---|---|---|---|---|
| session_014kswNj4zMg1XSj9EHajthn (Sonnet) | Stage 1, noise + instant Masterworks (integration lane) | `claude/noise-1320` | main, render, screens, state, upgrades, noise.js | 14:16 |
| session_014kswNiF6HiRFttEDQKwHyP (Sonnet) | Recordings, book lists, save upgrade | `claude/books-foundations` | new files only (`books.js`, `book-progress.js`, trace) | 12:06 |
| session_014kswNmKdEfhxwEM91HXdaM (Opus) | Ink, Zap and Crit looks | `claude/art-looks-1` | `src/art/looks.js` | 12:36 |
| session_014kswNmTWF6kCfFgApXB1kA (Opus) | The Horror and The Quiet One | `claude/art-horror` | `src/art/horror.js` | 13:36 |

Checks: fallback 11:47 SGT (trig_01YXBvPc7YhRZX9624frs9G4). Daily update to the owner about 20:30 SGT.

## Next three
1. Review and merge each wave 1 branch into `claude/books-200` as it reports (regenerate CODEMAP.md on every merge).
2. Stage 2 refactor (integration lane), once noise and foundations are merged: record the live trace first.
3. Wave 2 beside it: The Quiet One's hunting rules (Sonnet); bookshelf, torn pages and The Night Editor (Opus); Old Inkmaw and tide art (Opus).

## Questions for the owner (work goes on with the default)
1. The Quiet One's look: A The Last Shift, B The Paper Shade, C The Ink Cloak. https://claude.ai/artifact/PoTAUKn1nbeScMRQkiLBXB Default being built: **A** (artist's and planner's pick).
2. Ink, Zap and Crit looks: A Full costume, B Badges, C Pure strokes. https://claude.ai/artifact/TAqjZYoXHzpbQED6DwGV3h Default being built: **A** (artist's and planner's pick).
- More art pages with three looks arrive during the day; default = the artist's pick after planner review.

## Notes for the next planner
- Halfway review of noise found 2 HUD bugs (meter behind the boss title, 4-digit BANK clipped); coder says fixed in bb56e1d, not yet re-checked.
- The owner allowed deleting remote branch `claude/noise-brief-1320`, but this environment refuses branch deletion (git push and API). Owner to delete it; don't retry.
- "Overdue preview" page not made yet: first one after noise merges.
