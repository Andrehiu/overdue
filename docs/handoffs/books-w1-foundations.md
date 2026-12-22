You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books wave 1, foundations (recordings, book lists, save upgrade)

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need.
Context: story mode becomes seven books of five chapters, shipped later as one release (v2.0.0). The next stage is a refactor of story mode that must change nothing players can see. You build its safety net and its data, in NEW files only; another session connects them.
Branch `claude/books-foundations` from `origin/claude/books-200`. Don't push to main or books-200, no PR, no version bump, no what's-new card.
**Files you may touch:** new `src/books.js`, `src/book-progress.js`, `scripts/record-fixed.mjs`, `scripts/qa/trace.mjs`, `test/fixtures/`, their new tests, `package.json` scripts (add only), TESTING.md (a short section), CODEMAP.md (generated). No other `src/` file: several sessions run at once. If you need a hook elsewhere, describe it in the report.

## Build in this order; drop an item rather than ship it rough (say why)
| # | Item | Details that must be right |
|---|---|---|
| 1 | Fixed-seed recording (pure) | `node scripts/record-fixed.mjs` writes a compact JSON fixture; a unit test recomputes and compares. Story: all 18 wings × every room × 3 seeds: difficulty(), kind, goal, curveRoom, composeRoom spawns (type, time, elite, edition), roomShape, layout (hash of the generated arena), room fines, first-clear bonus, rooms per wing. Endless: composeWave for waves 1–30 × 5 seeds, plus layouts. A mismatch names the wing, room and field. Leave perk rolls out: they change in 1.32.0. |
| 2 | Live trace | `node scripts/qa/trace.mjs --record <file>` and `--compare <file>`. The next stage also moves enemy and boss code out of main.js, which pure recordings can't see. Play every wing (one normal room, the elite room and the boss) and endless waves 3, 5 and 10 headless: seeded Math.random, fixed steps, scripted input, no real-time waits, player kept alive. Once per game second record a hash plus readable counts (enemy positions, HP, hazards, books, player). Same commit twice = identical, or it is useless: prove it with 2 runs and find any leftover source of randomness. Run wings in parallel pages; target under 2 min. Don't commit a baseline for main: the integration session records it on the post-noise code. |
| 3 | Book lists, `src/books.js` | Pure data + helpers. Books in order with id, name, one-sentence rule, spine colour, main chapters, lost chapters, boss name: Night Shift main 1,2,4,7,10 lost 3,5,6,8,9 (boss The Night Editor); Sunken Stacks main 11,13,15,17,18 lost 12,14,16 (Old Inkmaw); The Horror 19–23; The Western 24–28; The Overgrown Conservatory 29–33; The Clockwork Archive 34–38; The Unwritten 39–43. Existing wings are never renumbered. A book whose wings don't exist yet counts as "not built". Helpers: bookOf(wing), chapterOf(wing), isLost(wing), nextChapter(wing), tierOf(wing) (existing wings: wing − 1; new ones are stored numbers, leave them null). Rules text: "Louder pays more, and wakes more." / "The tide rises. Loud raises it faster." / write one plain sentence for each of the other five from the table below. |
| 4 | Save upgrade, `src/book-progress.js` | Pure. New OPTIONAL field `books` inside `overdue.progress.v1` (no key renamed or reshaped): torn pages found, librarians rescued, and a one-time snapshot of what the old rules had opened. Functions: normalizeBooks(rawProgress), isOpen(progress, wing), isBookOpen, isBookFinished, afterClear(progress, wing), addPage, addLibrarian, continueChapter(progress) (what the title's Continue button starts). |
| 5 | Old-save fixtures + tests | New player; mid Act I (wing 6 open); wing 10 cleared; all 18 cleared; a backup code (`OVD1:`) made with today's code; damaged and tampered saves. Made-up data only. |

Traps in item 4:
- Nobody loses access: every wing with number ≤ the old `unlocked`, and every cleared wing, stays open, as main or lost chapter.
- Today `normalizeProgress` raises `unlocked` to highest cleared + 1 on every load. Under books, clearing chapter 3 (wing 4) must NOT open lost chapter 5 that way, so the old value is snapshotted exactly once, and a save without `books` (including an old backup restored later) is snapshotted then.
- Main chapter opens when the one before it in its book is cleared; a book opens when the previous book's fifth chapter is cleared. Wing 10 cleared opens The Sunken Stacks; an old save with wing 18 cleared opens The Horror as soon as it is built.
- A lost chapter opens by its torn page, or because the old save had it open.
- Running normalizeBooks twice gives the same result; unknown fields from a newer version don't crash it.

Mechanics for the rule sentences: Horror = The Quiet One hunts by sound and can't be killed. Western = auto-throw stops for a quick-draw duel; louder is faster with a bigger bounty. Conservatory = vines close paths, books cut them; loud grows them. Clockwork = the floor turns and carries everything; loud speeds it up. Unwritten = the room draws itself around you; loud erases the floor.

## Tests
`npm run codemap`, `npm test`, read your own diff, then one full `npm run qa` (nothing visible should change). Push; branch CI green if CI runs.

## Stop rule
Budget: 2 fix rounds or 150 min, whichever comes first. Hit it → stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short tables)
SHA; test/QA counts; per item shipped/dropped; trace run time and the two-run proof; the exported functions with one line each; hooks the integration session needs in other files; files touched; rework.
