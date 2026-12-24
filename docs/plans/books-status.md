# Books status (updated 24 Dec 2026, 08:17 SGT)

**State:** RUNNING (owner, 24 Dec 08:15 SGT: show the shelf to everyone before launch; not yet "ship")
**Planner:** Overdue · planning 15, session_014kswNkh3ZM3C7uX4ZMpAjB (depth 2 of 8), branch `claude/affectionate-lovelace-3a52mz`. Took over from planning 14 (session_014kswNkPim7gw48MMmaDYwY, stopped).
**Shared branch / release candidate:** `claude/books-200` @ **70e2f26**, version 2.0.0. Full QA here 2,053 passed, 0 failed (1 fps warning, no GPU); unit tests 864 pass; its CI run 51444265397 green. `origin/main` (adf9374) is an ancestor. **Stages merged:** 17 of 17. A new candidate follows after the shelf-first change.
**Now:** the launch, `docs/plans/launch-2.0.md`. `main` is untouched; the owner has NOT said "ship".
**Preview:** https://claude.ai/artifact/CBzv11PcsvgqZnNnYNMJaq (70e2f26). **Dashboard:** https://claude.ai/artifact/JY7B7d4EiqqAbJ6AmgCTPj, updated from `docs/plans/progress.json` (how: top of the archive).
**History, merge log, older notes:** `docs/plans/books-status-archive.md`. Search it before asking or redoing something.

## Running
| Session | Task | Branch | Until (SGT) |
|---|---|---|---|
| session_014kswNkNRNfAQ1ikeCisWQo (menus) | Shelf first for everyone, option A (Continue only on the title), one word per thing in all texts, audit fixes (words, pause and Banish tap areas, two-tap quit), all librarians playable in tester mode, chapter names clear of the "New" tag, tester line off the buttons, Back at the top left in every menu (owner, 24 Dec) | `claude/menus-shelf-first` (or `claude/menus-style`) | 11:15 |

**Split 08:57 (owner: "as many agents as you need to get it done asap").** From 70e2f26, no full QA in the sessions; the planner merges and runs it once. Merge order: menus, librarian, buttons, words.
| Part | Session | Branch | Due |
|---|---|---|---|
| Title, shelf, Back top left | session_014kswNkNRNfAQ1ikeCisWQo | claude/menus-shelf-first | 09:40 |
| Who works tonight, retry | session_014kswNkv3f4iJFCJyxM8o1v | claude/launch-librarian | 09:20 |
| Buttons, cards, hearts, resume, SHHH! | session_014kswNhE9i4Xd7ecyfX3ZbL | claude/launch-buttons | 09:35 |
| Words + test | session_014kswNjfncx6q9RftK3kow8 | claude/launch-words | 09:35 |

Also running, 2.1 only: authors artist session_014kswNmpM8geuTrHGCjumMD, The Harbourmaster in three looks and a prop per chapter boss (`claude/authors-art`, from next-210; first the page with looks, 10:15).

Free, keep their machines: mix A session_014kswNkv3f4iJFCJyxM8o1v, fixer session_014kswNhE9i4Xd7ecyfX3ZbL, session B session_014kswNjfncx6q9RftK3kow8.

**Last balance changes (bot wins, 96-120 games):** wing 2 84% (target 80), 4 68% (70), 7 53% (60), 16 33 -> 68% (spawnMult 1.7, eliteShare 0.65), 31 59 -> 51% (target 42; hpBoost 1.55). Still easy, accepted: 34 and 35 (+16, +12 over 48 games).

## Next
1. Review and merge the shelf change, full QA here and in CI on the new candidate, update the preview, then ask "ship" again. Before asking the owner to try something in the preview, walk the path yourself from an EMPTY save (missed on 24 Dec).
   After "ship": follow launch-2.0.md with the new commit.
2. Done 07:05: 70e2f26 merged into next-210 (e1f00f6; 932 unit tests pass; its full QA 2,059 passed, 2 failed, both explained in Notes).
3. After the ship: lessons to docs/lessons.md, a row in docs/retro.md, ROADMAP.md state, 2.0.1 list below.

## Questions for the owner (work goes on with the default; don't ask again)
- Pick a chapter up after closing the app: 2.0.1 (default) or 2.0? Needs new saved data.
- Boss entrances: 2.1 (default) or 2.0? Endless harder after wave 40: stays as it is (default).

## Notes
- **After 2.0 (planner audit, 24 Dec):** the texts in a room still use the old typewriter font while menus use the rounded one: change them to the rounded font in 2.0.1 (owner, 24 Dec: "Rounded is good"). Reroll sits top right (rarely used: stays). End-screen buttons stay in the middle (once per shift).
- **Quality-of-life check (24 Dec, 7/10).** In 2.0, sent to the menus session: hearts on door and perk screens, retry without "Who works tonight?", soft start after Pause, SHHH! says why it isn't ready, last leftover words. For 2.0.1: room text at least 11 px (now 7-9) with the rounded font; pack a bought kit by itself; lost-chapter clue on Pause; jump buttons in the Codex. Also 2.0.1, owner said yes (24 Dec): save an endless score by itself in this device's Hall of Fame under the remembered name (today it's lost without Submit); the shared board keeps Submit; `overdue.halloffame.v1` keeps its shape; no double entry.
- **For 2.0.1 (from the 2.1 merge):** wing 15 boss at 4x slowdown: 16.3-16.4 ms on 2.0 against 14.0 on next-210 before the merge (limit 16.7). So 2.0 itself got about 2 ms slower there; find what costs it (suspect, unproven: the light rim). This corrects "machine noise only".
- **For 2.0.1:** portrait joystick "drag up" QA falls short in 1-3% of drags, always against a shelf in a random room: give that check a fixed seed.
- **For 2.0.1 (seen in the candidate screenshots):** on the perk screen the Masterwork message covers a card's picture for a moment, and the hint line is partly under the "Unlocked" and "New" tags.
- **For 2.0.1 (planner, 04:00):** weak perk families. Boss bonus ready and sound at 549b67b on claude/books-mix-b (own hits only, cap 6x), held back: it barely changes full runs, because pure Ricochet builds die in the rooms before (16-18 damage/s in crowds against 28-31 for Multi-shot; 0 of 48 clears on wings 24, 28, 34, 38). Ship it with a room fix, after real players; recheck wing 33, where the Perennial also gives Multi-shot more.
- Critics on 642e334: 7.0 and 7.4 (before 6.5, 6.5, 6). Kept for after 2.0: resume a run, ~20% fewer monsters in rooms 6-8 of late books, elites 47-57% of hits, Sunken 3 a wall without Renovations, endless too easy. Title: owner's choice, stays.
- Never merge into books-200: heads of authors-art, books-title-art (second Masterworks 1380cd8, report unread), monster-dress, next-*. books-200 goes into next-210, never back.
- Pushes to books-200 carry [skip ci] until the candidate. Endless replay must stay the same: `scripts/qa/trace.mjs`.
- Wings 15 and 18 sit near the 16.7 ms limit; compare old and new on one machine before blaming code.
- Idle sessions keep their machine, so new sessions can be refused: give work to sessions that already have one.
