# Books status (updated 24 Dec 2026, 09:50 SGT)

**State:** RUNNING. **Owner, 24 Dec about 12:50 SGT: "Full speed on 2.1 I want to merge it and launch as part of 2.0".** So 2.0.0 now contains 2.1. Not yet the "ship". `claude/next-210` (e803c5e = 4721066 + special rooms, music, entrances, boss looks; 957 unit tests pass; **full QA 2,169 passed, 0 failed, 13:07**) is the release branch; now **3053f74** (13:50; + clean-up, boss touches, notice with special rooms, 3 review bugs; 962 tests; full QA 14:07: 2,214 passed, 1 failed, a race in the new "companions wait" check, being fixed by the artist; the game is right; preview updated; endless replay differs only in the known ink wave 9). a13c7aa = (+ green Inkmaw, 958 tests; preview updated 13:09; sheet sent to the owner), version 2.0.0. `claude/books-200` stays at 4721066: every check passed, ready as the fallback if 2.1 goes wrong. Its rule "never merge next into books-200" ends when the combined version has passed everything and the owner says ship.
**Before launch:** green Inkmaw and colour sheet (authors artist) · balance A and B (docs/handoffs/2.0.0-special-balance.md) · clean-up (docs/handoffs/2.0.0-finish.md, pushed to claude/water-clear) · merge · full QA and CI · preview · two critics · owner plays · "ship".
**Planner:** Overdue · planning 15, session_014kswNkh3ZM3C7uX4ZMpAjB (depth 2 of 8), branch `claude/affectionate-lovelace-3a52mz`. Took over from planning 14 (session_014kswNkPim7gw48MMmaDYwY, stopped).
**Shared branch / release candidate:** `claude/books-200` @ **bf79fd1**, version 2.0.0, candidate 3 = candidate 2 (e1ce647: full QA 2,155 passed, 0 failed, CI green) + clearer pools and rising water. npm test 870 passed, 0 failed; new and returning player walked. Full QA runs in session_014kswNjiphHxtZ9fyaDQNBg; CI run 51493485403. Its QA in the artist's slow container: 3 throttled frame-time failures (wings 15, 17, 18; same checks pass in CI, green); rerun here in /home/user/ovbase, log qa4.log. **Candidate 4 = bf79fd1 + brighter rooms** (owner, 24 Dec 11:25: B, Horror darker; docs/handoffs/2.0.0-brighter-rooms.md). **Now candidate 4 = 1760170** (pushed to books-200, preview updated): npm test 871/0 (artist), planner looked at 10 rooms; full QA in /home/user/ovbase, log qa5.log; CI 51500980261. Night Owl Lantern now adds only +11% light (was +23%): 2.0.1 rebalance, ask the owner. **1760170 full QA here: 2,155 passed, 0 failed (11:50).** CI 51500980261 red on 1 check, "portrait-iphone-13 · tap on the pause button pauses": Chromium drops the click when a tap follows a joystick drag within about 0.3 s (planner reproduced it: gap 0-0.1 s mostly lost, 0.3 s 0 of 25 lost, 1 s 0 of 18; same on the live version, 1 of 25 at 0.3 s). Not new; it also failed on 3 older runs. Second CI run on the same commit: 51501047038. That run is red on the same check. **So it is fixed before launch: docs/handoffs/2.0.0-pause-tap.md (water artist) = candidate 5.** **Now candidate 5 = 4721066** (on books-200, preview updated 12:10): Pause answers touchstart; mouse, P, Escape, Enter checked. **Full QA 2,159 passed, 0 failed (12:27); CI 51506485473 and 51506422930 green.** Ready; waiting for the owner's "ship". For 2.0.1, still click-only in play: SKIP in the guided room, the free-perk card.
**Now:** the launch, `docs/plans/launch-2.0.md`. `main` is untouched; the owner has NOT said "ship".
**Preview:** https://claude.ai/artifact/CBzv11PcsvgqZnNnYNMJaq (bf79fd1). **Dashboard:** https://claude.ai/artifact/JY7B7d4EiqqAbJ6AmgCTPj, updated from `docs/plans/progress.json` (how: top of the archive).
**History, merge log, older notes:** `docs/plans/books-status-archive.md`. Search it before asking or redoing something.

## Running
| Session | Task | Branch |
|---|---|---|
| session_014kswNmpM8geuTrHGCjumMD (authors artist, Opus) | Done and merged (acacf62). Free | `claude/authors-art` |
| session_014kswNjiphHxtZ9fyaDQNBg (artist, Opus) | Review bugs merged (3053f74); makes the "companions wait" QA check reliable | `claude/water-clear` |
| Two critics, "2.0 with 2.1", reviewer and designer (Opus) | On 3053f74 since 14:12, 45 min | none |
| session_014kswNhRFxQrG6ihHX6wfz6 (code review, Opus) | Done 13:24 on 8bdee3e: 3 bugs, no crash, stuck room or lost save. Not checked: real Safari, Brace and Tote kits in special rooms, gamepad, backup codes, single file. Free | none |
| session_014kswNizWV8a4sJ4TXn1geR (Sonnet) | Balance A: wings 2, 7, 13, 17, 20, 22, 25, 27 | `claude/special-balance-a` |
| session_014kswNmNSQ6BSYPucAzjHhA (Sonnet) | Balance B: wings 30, 32, 35, 37, 40, 42 | `claude/special-balance-b` |

The launch split is done and merged. Free, keep their machines: menus session_014kswNkNRNfAQ1ikeCisWQo (`claude/menus-style`), mix A session_014kswNkv3f4iJFCJyxM8o1v (`claude/books-mix-a`), fixer session_014kswNhE9i4Xd7ecyfX3ZbL (`claude/launch-buttons`), session B session_014kswNjfncx6q9RftK3kow8 (`claude/books-mix-b`, sends patches).

**Last balance changes (bot wins, 96-120 games):** wing 2 84% (target 80), 4 68% (70), 7 53% (60), 16 33 -> 68% (spawnMult 1.7, eliteShare 0.65), 31 59 -> 51% (target 42; hpBoost 1.55). Still easy, accepted: 34 and 35 (+16, +12 over 48 games).

## Next
1. Review and merge claude/water-clear, full QA here and in CI on the new candidate, update the preview, then ask "ship" again. Before asking the owner to try something in the preview, walk the path yourself from an EMPTY save (missed on 24 Dec).
   After "ship": follow launch-2.0.md with the new commit.
2. Done 07:05: 70e2f26 merged into next-210 (e1f00f6; 932 unit tests pass; its full QA 2,059 passed, 2 failed, both explained in Notes).
3. After the ship: lessons to docs/lessons.md, a row in docs/retro.md, ROADMAP.md state, 2.0.1 list below.

## Questions for the owner (work goes on with the default; don't ask again)
- Pick a chapter up after closing the app: 2.0.1 (default) or 2.0? Needs new saved data.
- Boss entrances: 2.1 (default) or 2.0? Endless harder after wave 40: stays as it is (default).

## Notes
- **Clean-up left alone (taste, after launch):** Pause muffles the music but doesn't silence it; the player covers a boss's subtitle after the entrance; tall hats cover ROOM n/n; the banner covers book-end bosses at first; the train timer jumps up after each cut; Bail out's captive stands in water. The "Overdue 2.0" notice (NOTICE in src/art/shelf.js) doesn't mention special rooms: planner suggests a line, show the owner.
- **After 2.0 (planner audit, 24 Dec):** the texts in a room still use the old typewriter font while menus use the rounded one: change them to the rounded font in 2.0.1 (owner, 24 Dec: "Rounded is good"). Reroll sits top right (rarely used: stays). End-screen buttons stay in the middle (once per shift).
- **Endless replay on candidate 2 differs from 70e2f26 in 1 of 9 rooms (ink, wave 9).** Cause found: the new "Not ready yet" text over the player means one damage number less is drawn (at most 8 texts), and that number uses a random jitter, so the replay's seeded random stream shifts. No rule changed; without that one line the replay is identical. Record a new base from the released commit.
- **For 2.0.1:** Settings in tester mode: the box with a copied code covers one line of help. At 844x340 (browser bar) some screens scroll by 2-32 px (endless end screen with 14 perks 32, Bag 21, Backup 15).
- **Quality-of-life check (24 Dec, 7/10).** In 2.0, merged: hearts on door and perk screens, retry without "Who works tonight?", soft start after Pause, SHHH! says why it isn't ready, last leftover words. For 2.0.1: room text at least 11 px (now 7-9) with the rounded font; pack a bought kit by itself; lost-chapter clue on Pause; jump buttons in the Codex. Also 2.0.1, owner said yes (24 Dec): save an endless score by itself in this device's Hall of Fame under the remembered name (today it's lost without Submit); the shared board keeps Submit; `overdue.halloffame.v1` keeps its shape; no double entry.
- **For 2.0.1 (from the 2.1 merge):** wing 15 boss at 4x slowdown: 16.3-16.4 ms on 2.0 against 14.0 on next-210 before the merge (limit 16.7). So 2.0 itself got about 2 ms slower there; find what costs it (suspect, unproven: the light rim). This corrects "machine noise only".
- **For 2.0.1:** portrait joystick "drag up" QA falls short in 1-3% of drags, always against a shelf in a random room: give that check a fixed seed.
- **For 2.0.1 (seen in the candidate screenshots):** on the perk screen the Masterwork message covers a card's picture for a moment, and the hint line is partly under the "Unlocked" and "New" tags.
- **For 2.0.1 (planner, 04:00):** weak perk families. Boss bonus ready and sound at 549b67b on claude/books-mix-b (own hits only, cap 6x), held back: it barely changes full runs, because pure Ricochet builds die in the rooms before (16-18 damage/s in crowds against 28-31 for Multi-shot; 0 of 48 clears on wings 24, 28, 34, 38). Ship it with a room fix, after real players; recheck wing 33, where the Perennial also gives Multi-shot more.
- Critics on 642e334: 7.0 and 7.4 (before 6.5, 6.5, 6). Kept for after 2.0: resume a run, ~20% fewer monsters in rooms 6-8 of late books, elites 47-57% of hits, Sunken 3 a wall without Renovations, endless too easy. Title: owner's choice, stays.
- Never merge into books-200: heads of authors-art, books-title-art (second Masterworks 1380cd8, report unread), monster-dress, next-*. books-200 goes into next-210, never back.
- Pushes to books-200 carry [skip ci] until the candidate. Endless replay must stay the same: `scripts/qa/trace.mjs`.
- Wings 15 and 18 sit near the 16.7 ms limit; compare old and new on one machine before blaming code.
- Idle sessions keep their machine, so new sessions can be refused: give work to sessions that already have one.
