# Books status (updated 22 Dec 2026, 11:13 SGT)

**State:** RUNNING
**Planner:** Overdue · planning 14, session_014kswNkPim7gw48MMmaDYwY (depth 3 of 8), branch `claude/affectionate-lovelace-3a52mz`
**Shared branch:** `claude/books-200` @ 071eaf4 (v1.31.0 + foundations + art: Horror, build looks, shelf, Sunken Stacks)
**Stages merged:** 0 of 17

## Running (6 of 6)
| Session | Task | Branch | Files | Budget ends (SGT) |
|---|---|---|---|---|
| session_014kswNj4zMg1XSj9EHajthn (Sonnet) | Stage 1, noise + instant Masterworks (integration lane) | `claude/noise-1320` | main, render, screens, state, upgrades, noise.js | 14:16 |
| session_014kswNiuysSgM4opEi7SBn9 (Sonnet) | Cat and Janitor rules, rescue | `claude/librarian-rules` | `src/librarians.js` | 13:09 |
| session_014kswNjqPKw9FqsEKfktViB (Opus) | The Cat and the Janitor: approved at 6f89c1f; choice screen gets one more round | `claude/art-librarians-1` | `src/art/librarians.js` | 11:50 |
| session_014kswNi9f7TvsAw8mqkFZjH (Sonnet) | The Western's rules: duel, bell, 4 monsters | `claude/western-rules` | `duel.js`, `western-enemies.js` | 13:23 |
| session_014kswNkU6wU258HpKFqka7v (Sonnet) | The Quiet One's rules: done at 6f05a7c, one more round (more threat, noise tiers) | `claude/horror-rules` | `quiet-one.js`, `horror-enemies.js` | 11:35 |
| session_014kswNkB3GamyeDwbjszCKx (Opus) | The Western and the duel | `claude/art-western` | `src/art/western.js` | 14:43 |

Checks: resume 14:20 SGT (trig_01YXBvPc7YhRZX9624frs9G4), backup 14:50. Daily update to the owner about 20:30 SGT.

## Resume after the pause (usage limit expected; owner asked for 14:20 SGT, 22 Dec)
Sessions run until the limit stops them; all were told to push now and after every step. At 14:20:
1. Read pending notifications. For each session in the table, compare its branch's last commit with its report; if it stopped without reporting, message it to continue from its last push. Pause time doesn't count against budgets.
2. Review and merge what has reported, noise first. Noise review still needs: bot tables, a guided room that can be finished on a fresh install, and a look at the two HUD fixes (boss banner, two-line BANK label).
3. Waiting on second rounds: Quiet One rules (0.8 to 1.5 hits/min when walking, at most 0.1 when dodging) and the librarian choice screen (fits 5 to 7, in-game hearts, bookshelf style).
4. Start stage 2, set the time above, push, schedule a new fallback check, then delete this section.

## Next three
1. Review and merge each wave 1 branch into `claude/books-200` as it reports (regenerate CODEMAP.md on every merge).
2. Stage 2 refactor (integration lane), once noise and foundations are merged: record the live trace first. The handoff uses books.md "Balancing 35 chapters": books 1-2 keep today's numbers, and `difficulty()` takes a stored tier with speed capped at wing 18 and health rising from 2.6x to about 3x for chapters after 18.
3. As slots free up: the other 9 perk looks (Opus); Conservatory art (Opus). Coder limit is 6 (owner, 22 Dec).

## Questions for the owner (work goes on with the default)
- **Answered 22 Dec, final:** The Night Editor = owl (A); 2.0 notice = opened book (B); Old Inkmaw = old eel (A); the Cat = Reading Cat (A); the Janitor = mop and bucket (A); The Fastest Pen = lean legend (A). None open.
- More art pages with three looks arrive as each art session starts; default = the artist's pick after planner review.
- Answered 22 Dec: A for The Quiet One (The Last Shift) and A for Ink, Zap and Crit (Full costume).

## Merged into `claude/books-200`
- The Horror art (`claude/art-horror` 8193f82): cast, cover, spine, chapters. Preview https://claude.ai/artifact/6hDJcqJguHwQjN2fVm8feo. Tests 295/295, full QA 1,578 passed.
- Ink, Zap and Crit looks (`claude/art-looks-1` c5e8b7a). Preview https://claude.ai/artifact/Wk4fpaqawQKDNeLcQFzG6z. Tests 302/302 after merge.
- Foundations (`claude/books-foundations` 82e53dc): fixed recording in `npm test`, `npm run trace`, `books.js`, `book-progress.js`. Tests 323/323 after merge, its CI green.
- Bookshelf, torn pages, The Night Editor, 2.0 notice (`claude/art-shelf` c6c4bac). Tappable preview https://claude.ai/artifact/PSWRfdq6428JFCgvEB25WE. Tests 336/336 after merge.
- The Sunken Stacks art (`claude/art-sunken` c4920c9). Preview https://claude.ai/artifact/JKnYbiD5S7QMQDzYwSRMC2. Tests 346/346 after merge.

## Notes for the next planner
- Stage 5: Old Inkmaw plus tide use about 52 MB; build all 4 water levels while the room loads, or the first change of level stutters. His rise hits at k = 0.5, with 0.8 s of warning before it.
- Stages 7-8: keep The Quiet One out of `enemies` (no contact damage, never blocks a room clear); idle Squeakers out of auto-aim; pass the player's CURRENT speed, slows included.
- Stage 4 handoff: keep one book list (`src/books.js`; `src/art/shelf.js` has its own copy of names, rules, colours). Save the notice's "seen" flag inside the `books` field, not under a new key. Aim the owl's stamp close to its body, so picture and floor circle agree.
- Stage 2 handoff, saves: add `books: normalizeBooks(p)` to `normalizeProgress()` FIRST, or lost chapters open by mistake; then `recordRun()`, the story map and Continue use `openWings`, `isOpen`, `continueChapter`. Record the trace on post-noise code before the refactor. Name book 1 "The Night Shift"; take spine colours from `src/art/shelf.js`. The trace barely covers perks.
- Stage 6: Cat hides in The Night Shift, Janitor in The Sunken Stacks (planner default). Hiss scares at k = 0 of `hiss`; hurled pages leave at k = 0.5 of `hurl`; draw `drawLibrarianOver` after a costume.
- Stage 3 handoff: 100 books cost about 4.6 ms in the looks against 0.7 ms today, on a machine without a GPU. Run the late-boss speed check right after connecting; same look, faster code. The blue glow behind books is lighting: leave it.
- Stage 2 handoff: also make `scripts/codemap.mjs` scan `src/art/`. Stage 7-8: `drawXTell`, footprints and lamp flicker draw after `renderLights()`; Mort Script needs the boss light (dim far from lamps).
- Balance targets (books.md, "Balancing 35 chapters") apply from stage 2 on: 40 bot games per chapter as each book is finished, with the upgrades a player would own by then; 200 per finale in the final test.
- Speed (owner): keep the full effects. No automatic quality and no trimming before v2.0.0 ships. If the speed check fails, make the code faster with the same look, or ask the owner. Don't ask for a `?perf=1` reading unless the owner says the shipped game lags.
- Stage 4 handoff must include two small fixes: room label cut at 18 characters; Codex pop-up over the game-over heading.
- Stage 11 looks are already chosen by the owner (table in books.md), so that art session needs no three-looks page.
- Do NOT start anything under "After v2.0.0" (library, second Masterworks, Final Notices) before v2.0.0 is live. Kit levels are on hold.
- Halfway review of noise found 2 HUD bugs (meter behind the boss title, 4-digit BANK clipped); coder says fixed in bb56e1d, not yet re-checked.
- The owner allowed deleting remote branch `claude/noise-brief-1320`, but this environment refuses branch deletion (git push and API). Owner to delete it; don't retry.
- "Overdue preview" page not made yet: first one after noise merges.
