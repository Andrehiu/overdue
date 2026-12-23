# Books status (updated 24 Dec 2026, 03:30 SGT)

**State:** RUNNING
**Planner:** Overdue · planning 15, session_014kswNkh3ZM3C7uX4ZMpAjB (depth 2 of 8), branch `claude/affectionate-lovelace-3a52mz`. Took over from planning 14 (session_014kswNkPim7gw48MMmaDYwY, stopped).
**Shared branch:** `claude/books-200` @ 3543b24, version 2.0.0 (858 unit tests pass). Last full QA on 642e334: 2,008 passed, 0 failed. **Stages merged:** 17 of 17.
**Now:** the launch, `docs/plans/launch-2.0.md`. `main` is untouched; the owner has NOT said "ship".
**Preview:** https://claude.ai/artifact/CBzv11PcsvgqZnNnYNMJaq (still daa14df). **Dashboard:** https://claude.ai/artifact/JY7B7d4EiqqAbJ6AmgCTPj, updated from `docs/plans/progress.json` (how: top of the archive).
**History, merge log, older notes:** `docs/plans/books-status-archive.md`. Search it before asking or redoing something.

## Running (limit 4; all stopped at 01:00 on the usage limit, restarted 02:40)
| Session | Task | Branch | Until (SGT) |
|---|---|---|---|
| session_014kswNjfncx6q9RftK3kow8 | Weak perk families against bosses, rework: 9e7bb4c NOT merged (mixed builds killed Inkmaw in 21 s, Multi-shot needs 46); bonus per own source, capped | `claude/books-mix-b` | 04:15 |
| session_014kswNhE9i4Xd7ecyfX3ZbL | Final balance round on 3543b24: 35 chapters x 48 | `claude/books-fixes` (docs only) | 04:45 |

**Merged 03:00:** mix A 7bd1fe9: fines banked per room and on hide/close (launch blocker closed), no cursed Mystery Shelf in chapter 1 until cleared, first duel harmless. The session is free.
**Merged 03:15:** clarity c4873c9 (as 3543b24): light rim round all five librarians, own books 40% over a boss, title and noise meter 35% while a boss is under them. Its full QA: 2,014 passed, 0 failed. Session free. Combo card line cut off on five cards: with the menus session.

**03:30:** menus 3b4d0c1 merged locally on 3543b24 (922d95d), full QA running here; push when green. Boss line in a paper panel, tips at the bottom edge, no cards over end screens, Book rules page. Session free.

## Next
1. Judge the balance table (menus work does not change it; the perk-family fix proves its own effect).
2. Merge the two jobs; full QA here; one push to books-200 without [skip ci] for CI; preview; books-200 into next-210.
3. Phone list and one "ship" question (24 Dec).

## Questions for the owner (work goes on with the default; don't ask again)
- Pick a chapter up after closing the app: 2.0.1 (default) or 2.0? Needs new saved data.
- Boss entrances: 2.1 (default) or 2.0? Endless harder after wave 40: stays as it is (default).

## Notes
- **For 2.0.1:** Ricochet builds do about 16-18 damage/s in crowds against 28-31 for Multi-shot; steered Ricochet runs clear 0 of 12 on wings 24, 28, 34, 38. Real, needs players' view first. If the boss fix isn't sound by 04:15, 2.0 ships without it.
- Critics on 642e334: 7.0 and 7.4 (before 6.5, 6.5, 6). Kept for after 2.0: resume a run, ~20% fewer monsters in rooms 6-8 of late books, elites 47-57% of hits, Sunken 3 a wall without Renovations, endless too easy. Title: owner's choice, stays.
- Never merge into books-200: heads of authors-art, books-title-art (second Masterworks 1380cd8, report unread), monster-dress, next-*. books-200 goes into next-210, never back.
- Pushes to books-200 carry [skip ci] until the candidate. Endless replay must stay the same: `scripts/qa/trace.mjs`.
- Wings 15 and 18 sit near the 16.7 ms limit; compare old and new on one machine before blaming code.
- Idle sessions keep their machine, so new sessions can be refused: give work to sessions that already have one.
