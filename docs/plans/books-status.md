# Books status (updated 24 Dec 2026, 05:32 SGT)

**State:** RUNNING
**Planner:** Overdue · planning 15, session_014kswNkh3ZM3C7uX4ZMpAjB (depth 2 of 8), branch `claude/affectionate-lovelace-3a52mz`. Took over from planning 14 (session_014kswNkPim7gw48MMmaDYwY, stopped).
**Shared branch:** `claude/books-200` @ 1294133, version 2.0.0 (862 unit tests pass). All four launch fixes are in. Last full QA on 922d95d: 2,048 passed, 2 failed (speed, see below). **Stages merged:** 17 of 17.
**Now:** the launch, `docs/plans/launch-2.0.md`. `main` is untouched; the owner has NOT said "ship".
**Preview:** https://claude.ai/artifact/CBzv11PcsvgqZnNnYNMJaq (still daa14df). **Dashboard:** https://claude.ai/artifact/JY7B7d4EiqqAbJ6AmgCTPj, updated from `docs/plans/progress.json` (how: top of the archive).
**History, merge log, older notes:** `docs/plans/books-status-archive.md`. Search it before asking or redoing something.

## Running (limit 4; all stopped at 01:00 on the usage limit, restarted 02:40)
| Session | Task | Branch | Until (SGT) |
|---|---|---|---|
| session_014kswNhE9i4Xd7ecyfX3ZbL | Lost wing 16 only (33% -> about 60-75%, still harder than 15) | `claude/books-fixes` | 05:45 |
| session_014kswNjfncx6q9RftK3kow8 | Wing 31 only, one dial: 67% -> 44-54%. Hard stop: otherwise 2.0 ships with it as it is | patch file on `claude/books-mix-b` | 05:55 |

**Merged 03:00:** mix A 7bd1fe9: fines banked per room and on hide/close (launch blocker closed), no cursed Mystery Shelf in chapter 1 until cleared, first duel harmless. The session is free.
**Merged 03:15:** clarity c4873c9 (as 3543b24): light rim round all five librarians, own books 40% over a boss, title and noise meter 35% while a boss is under them. Its full QA: 2,014 passed, 0 failed. Session free. Combo card line cut off on five cards: with the menus session.

**04:00:** menus 834bd51 merged (1294133): boss line in a paper panel, tips at the bottom edge and never on a boss bar, combo card line, Book rules page. Full QA on 922d95d: 2,048 passed, 2 failed (4x-throttled frame time, wings 15 and 18). Checked in pairs on one machine: new version 2 full runs 0 failed; 642e334 3 runs, 1 failed (wing 15). So it is machine noise near the limit, not tonight's work.

**Final balance round (3543b24, 48 games each):** claude/books-fixes 538e23d, docs/balance/2.0-final.md. With the current targets (Horror 55/50/46/42/37, Western 53/48/44/40/35) 30 of 35 are within 10; off: wing 4 (-28), 7 (-14), 29 (+14, accepted before), 34 (+16), 35 (+12). Noise is about 14.

**05:15, wing 31 is NOT a blocker:** the bot stood still behind shelves; 0 of 500 seeds per room shape has a Snapdragon that can't be reached and hit (new test). Bot fixed in books-200. Real rates with the fixed bot, 48 games: wing 30 56, 31 67, 33 48 (targets 46, 42, 33).

**05:30, Night Shift 3-4 merged (359bdd1):** cause = bigger crowds since the burst cap (-21/-15 points) and the new chapter bosses (-9). spawnMult wing 2 1.5->1.3, 4 1.45->1.17, 7 1.3->1.1. 120 games: 84 / 68 / 53 (targets 80 / 70 / 60).

## Next
1. Two answers above, then a quick re-check of the chapters they change.
2. Full QA here; one push to books-200 without [skip ci] for CI; preview; books-200 into next-210.
3. Phone list and one "ship" question (24 Dec).

## Questions for the owner (work goes on with the default; don't ask again)
- Pick a chapter up after closing the app: 2.0.1 (default) or 2.0? Needs new saved data.
- Boss entrances: 2.1 (default) or 2.0? Endless harder after wave 40: stays as it is (default).

## Notes
- **For 2.0.1 (planner, 04:00):** weak perk families. Boss bonus ready and sound at 549b67b on claude/books-mix-b (own hits only, cap 6x), held back: it barely changes full runs, because pure Ricochet builds die in the rooms before (16-18 damage/s in crowds against 28-31 for Multi-shot; 0 of 48 clears on wings 24, 28, 34, 38). Ship it with a room fix, after real players; recheck wing 33, where the Perennial also gives Multi-shot more.
- Critics on 642e334: 7.0 and 7.4 (before 6.5, 6.5, 6). Kept for after 2.0: resume a run, ~20% fewer monsters in rooms 6-8 of late books, elites 47-57% of hits, Sunken 3 a wall without Renovations, endless too easy. Title: owner's choice, stays.
- Never merge into books-200: heads of authors-art, books-title-art (second Masterworks 1380cd8, report unread), monster-dress, next-*. books-200 goes into next-210, never back.
- Pushes to books-200 carry [skip ci] until the candidate. Endless replay must stay the same: `scripts/qa/trace.mjs`.
- Wings 15 and 18 sit near the 16.7 ms limit; compare old and new on one machine before blaming code.
- Idle sessions keep their machine, so new sessions can be refused: give work to sessions that already have one.
