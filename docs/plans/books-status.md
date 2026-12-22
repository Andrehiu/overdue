# Books status (updated 23 Dec 2026, 06:10 SGT)

**State:** RUNNING
**Planner:** Overdue · planning 14, session_014kswNkPim7gw48MMmaDYwY (depth 3 of 8), branch `claude/affectionate-lovelace-3a52mz`
**Shared branch:** `claude/books-200` @ 99b39f8 (v1.37.0 + foundations + Cat, Janitor, Horror, Western and Conservatory rules + art: Horror, all 12 build looks, shelf, Sunken Stacks, all 4 librarians, Western, Conservatory, Clockwork)
**Stages merged:** 6 of 17 (noise and instant Masterworks; refactor; perk looks and gold hearts, which also covers most of stage 11: the slow moments finish it; bookshelf and The Night Shift; the Sunken Stacks' water and Old Inkmaw). **Preview:** https://claude.ai/artifact/CBzv11PcsvgqZnNnYNMJaq (update this same page after each stage)
**Owner's dashboard:** https://claude.ai/artifact/JY7B7d4EiqqAbJ6AmgCTPj. In the same turn as every change to this file, edit `docs/plans/progress.json` (statuses: done, building, next, later; set `updated`; newest 6 in `log`) and write it with ArtifactData: `set`, collection `data`, doc_id `progress`, `file_path`, `if_version` from a `get`. Never put names or personal details in it.

**Session limit: 5 until the 05:20 SGT usage reset on 23 Dec (owner, 23 Dec 00:28: "see how far you can get, use 2 more sessions"), then 4 again.** One is always the integration lane (stages in order); the others take art, rules or small fixes in their own files.

## Running (5 of 5)
Lanes side by side since 23 Dec 00:25 (planner decision: art and rules are done, so each lane owns its own files; the table in each handoff says which). Merge order: 7, 9, 12, 14 (look moments whenever ready). If merges are painless, run books 3, 4 and 5 the same way.
| Session | Task | Branch | Budget ends (SGT) |
|---|---|---|---|
| session_014kswNijpwNWKw5GCtQo2MK (Sonnet) | Stages 14-15: The Clockwork Archive (built on the Conservatory branch) | `claude/books-s14-clockwork` | 08:10 |
| session_014kswNhJRhG613LQZo1tS3j (Sonnet) | Bigger card loops; repeatable balance runs | `claude/books-look-moments2` | 05:40 |
| session_014kswNjQ17EoPVpcm8kcCLX (Sonnet) | Stages 7-8: The Horror, all five chapters, Mort Script's rules | `claude/books-s7-horror` | 05:05 |
| session_014kswNm9BRjsg24PANjQ3J6 (Sonnet) | Stages 9-10: The Western, duel, The Fastest Pen (built on the Horror branch) | `claude/books-s9-western` | 07:00 |
| session_014kswNkp1mFFzHdDkZZiSKN (Sonnet) | Stages 12-13: The Overgrown Conservatory (built on the Western branch) | `claude/books-s12-conservatory` | 07:30 |

Checks: fallback 03:55, resume after the reset 05:25 (trig_01SZo1Yc7UCpCRNK7LiLuZSz), daily update 20:30.

## Next three
1. Review and merge 4B, 4A and 5 as they report (regenerate CODEMAP.md, tests plus replay), update the preview.
2. After stage 5: ask the owner to compare the preview with the live game on their phone (engine decision), give a measured time estimate, and run the decision review in `docs/planner.md`.
   Also then: the slow look moments (owner chose B, 23 Dec), `docs/handoffs/books-look-moments.md`, one Sonnet session.
3. Then stages 16-17 (The Unwritten). Each new book branches from the one before it, because wing numbers follow on.
- Correction: Mort Script (The Horror's boss) had art but no rules; the Horror session writes them. Before starting each later book, check that every figure in its art file has rules (`NO_RULES` in `src/fit/*`).

## Questions for the owner (work goes on with the default)
- **Answered 22 Dec:** Dewey's level 3 hit = B, 3 birds in half the ring (being built on `claude/librarian-rules-2`).
- **Answered 22 Dec:** five chapters per book, 9 rooms in books 3 to 7; no new drawing engine now, only same-look tuning. Still welcome: a `?perf=1` reading, open and folded.
- **Answered 22 Dec:** The Ghostwriter = B, 75% size (165 x 203, hitbox unchanged), and its attacks must be dodgeable: walking only, 0.4 s reaction, any spot, floor holes and overlapping attacks included (test asked of the rules session). The owner then said to just build it: no preview needed, so review and merge without sending the link.
- **Open:** the Archivist and the Deputy, https://claude.ai/artifact/LpGABkm42ADpd1DXtJJh28. Default A (The Night Reader) and A (The Good Hat), drawn and merged; the hat is fixed. Another letter means a redraw.
- **Duel preview shown to the owner 22 Dec** (fan the hammer): https://claude.ai/artifact/WWcuSiBsP3mTP26t1oh9hp. Any notes from them go to a new round on `claude/art-western`.
- **Answered 22 Dec, final:** The Quiet One = The Last Shift (A); Ink, Zap, Crit = Full costume (A); The Night Editor = owl (A); 2.0 notice = opened book (B); Old Inkmaw = old eel (A); the Cat = Reading Cat (A); the Janitor = mop and bucket (A); The Fastest Pen = lean legend (A). None open.
- More art pages with three looks arrive as each art session starts; default = the artist's pick after planner review.

## Merged into `claude/books-200`
- The Horror art (`claude/art-horror` 8193f82): cast, cover, spine, chapters. Preview https://claude.ai/artifact/6hDJcqJguHwQjN2fVm8feo. Tests 295/295, full QA 1,578 passed.
- Ink, Zap and Crit looks (`claude/art-looks-1` c5e8b7a). Preview https://claude.ai/artifact/Wk4fpaqawQKDNeLcQFzG6z. Tests 302/302 after merge.
- Foundations (`claude/books-foundations` 82e53dc): fixed recording in `npm test`, `npm run trace`, `books.js`, `book-progress.js`. Tests 323/323 after merge, its CI green.
- Bookshelf, torn pages, The Night Editor, 2.0 notice (`claude/art-shelf` c6c4bac). Tappable preview https://claude.ai/artifact/PSWRfdq6428JFCgvEB25WE. Tests 336/336 after merge.
- The Sunken Stacks art (`claude/art-sunken` c4920c9). Preview https://claude.ai/artifact/JKnYbiD5S7QMQDzYwSRMC2. Tests 346/346 after merge.
- The Cat and the Janitor: art plus choice screen (`claude/art-librarians-1` 8682f40), rules (`claude/librarian-rules` 3fce348). Preview https://claude.ai/artifact/JWK7pNwg52wYFW16y9GjBs. Tests 369/369 after merge (1 opt-in skipped).
- The Western art (`claude/art-western` f7407e1, fan-the-hammer clean draw 681b7e9, 414/414 after merge). Playable duel https://claude.ai/artifact/WWcuSiBsP3mTP26t1oh9hp. Tests 380/380 after merge.
- The Quiet One's rules and three Horror monsters (`claude/horror-rules` 11f42dc, CI green on its second attempt). Tests 411/411 after merge.
- **Stage 1, noise and instant Masterworks** (`claude/noise-1320` c4d7da1, CI green). Tests 423/423 after merge.
- The Conservatory art (`claude/art-conservatory` 5465a71). Preview https://claude.ai/artifact/WiuvDbrpNDBQcWM48TELeu. Tests 433/433 after merge.
- Looks for the other 9 perks (`claude/art-looks-2` ae4fc1a). Preview https://claude.ai/artifact/7XyaP1pAxWUAhrJiaHVTBu. Tests 442/442 after merge.
- The Conservatory's rules (`claude/conservatory-rules` bf02a68, CI green). Tests 464/464 after merge.
- The Archivist and the Deputy (`claude/art-librarians-2` ac75212). Preview https://claude.ai/artifact/62QsjM4gMJSqGeRPujRz73. Tests 473/473 after merge.
- The Western's rules (`claude/western-rules` 77b9d4d; CI green on ad51f7a, still running on 77b9d4d at 15:44: check it). Tests 502/502 after merge.
- The Clockwork Archive art (`claude/art-clockwork` e30cdf6). Preview https://claude.ai/artifact/3BAsEZjcNfkvuZnuhdUnre. Tests 512/512 after merge.
- The Clockwork Archive's rules (`claude/clockwork-rules` 9d520a8, CI green). Tests 535/535 after merge.
- **Stage 2, refactor** (`claude/books-s2` 71c1c5a, CI green). Tests 540/540 after merge; replay of 76 rooms identical, drawn picture included.
- The Archivist's and the Deputy's rules, smaller Dewey birds (`claude/librarian-rules-2` a4ae8a7; its CI was green on 19b1a30, a4ae8a7 only changes a comment). Tests 553/553 after merge.
- The Unwritten art (`claude/art-unwritten` a895331). Preview https://claude.ai/artifact/K392ZCtf9sg4ub63WCJGFh. Tests 565/565 after merge. Fix round running, merge again.
- The Unwritten's rules (`claude/unwritten-rules` 74cb1f6; CI green on d91452e, later change is test-only). Tests 590/590 after merge. Fix round running, merge again.
- The Night Editor, Old Inkmaw, the noise tide: rules (`claude/first-boss-rules` 1604ea5, CI green). Tests 617/617 after merge.
- The Unwritten art, final (`claude/art-unwritten` 1d0c00a): boss at 75%, every warning drawn over his body. Tests 623/623.
- Same-look speed work (`claude/books-speed` 0351a7b, CI green). Tests 626/626; my replay of 76 rooms identical, 11 of 12 scenes pixel-identical. **Result: 15-22% less drawing time without a graphics chip, no measurable gain with one, so the owner's phone probably won't feel faster.** Lighting is 57-64% of what is left and the owner wants it unchanged.
- The Unwritten rules, final (`claude/unwritten-rules` 66aa4a7): every boss attack can be walked out of (0 hits in 7,200 tries each); back-to-back attacks 53 of 50,392, accepted. Tests 632/632.
- Books 1 to 6, art and rules together (`claude/books-fit` 9311299): `src/fit/*`, 670/670, my look at 8 warnings good. Attack warnings match the rules within 2.8 px. Vines: still 17 to 5 ms, changing 24 to 17 ms a frame without a GPU.
- **Stage 3, perk looks and gold hearts** (`claude/books-s3` c4f70b4, CI green, full QA passed). Tests 672/672 after merge, replay of 76 rooms identical.

## Notes for the next planner
- **23 Dec 06:10:** The Western reported (dcb4411, v1.41.0, 708 tests, replay identical to books-200). 120 games each: 40/42/22/33/27% (targets 42/37/32/27/23). Chapter 3 is being eased while it waits for The Horror to merge. Balance browser dies near 350 pages: one chapter per call.
- The dashboard is now written with `mcp__claude-artifacts__db_write_files` (the ArtifactData tool is gone); previews with `publish_files`.
- **23 Dec 06:00:** wide art loops on perk cards and repeatable balance runs merged (645668e → 99b39f8; 695 tests, replay identical). The Clockwork restarted. **Next small job (codex2 session, when a slot is free):** creatures of books 3-6 in the Codex, plus two card fixes: the Pop-up Book is cut off at top and bottom in the wide window (level 1), and at 667x331 the small loop sticks out above the card's edge.
- **23 Dec 05:30:** the usage limit stopped all five sessions at about 04:40; it reset at 05:20 and the limit is 4 sessions again. Restarted: Horror (445c03b, one CI failure to explain: Riot SHHH), Western (d82975d), Conservatory (c687dd8, must push its stale-player fix first), look-moments2 (190cea6, repeatable balance runs done; taller cards left). **Waiting for a slot: The Clockwork** (81e65bf, CI green, not balanced), then codex2, then The Unwritten.
- **Look moments merged 23 Dec 04:15** (fe2d97f → f8cd6d1): 695 tests, replay identical. The card loop is too small (32 px): the same session makes it bigger on `claude/books-look-moments2` and fixes the balance bot's seeding.
- **Balance numbers so far are rougher than reported:** same seeds did not give the same games. Read gaps as ±15 points at 80 games, ±9 at 240. Re-measure in the final balance pass once the seeding is fixed.
- Codex by book merged 23 Dec 03:36 (717d36b → d80a218). Session session_014kswNkq2XXCjA5udMMxF81 adds the creatures of books 3 to 6 and counts already-met creatures (small, `claude/books-s4-codex2`; ON HOLD until a slot is free, message it to start: limit is 5).
- **Finale rule:** The Western adds a measured `mechanic` factor (2 at most) to the finale-against-finale check only; the proof is the bot's clear rate.
- **Stage 5 merged 23 Dec 02:58** (0374466 → books-200 6d549c6, v1.36.0): 690 tests; replay changes only wings 11, 13, 15, 17, 18. Same bot, old against new: 45/50/90/68/63 → 60/48/83/78/63%. Wing 18's boss room draws about 14% slower than before (12.4 → 14.1 ms, throttled, first run) and holds about 52 MB more: watch on the owner's phone. `src/mechanic-tide.js` and `src/tide.js` are unused now. Replay baseline is 6d549c6.
- **Owner asked 23 Dec 03:00** to compare preview and live game on their phone (engine decision). Not blocking.
- **Stage 4A merged 23 Dec 02:50** (9107add → books-200 abbf656, v1.35.0): 688 tests, replay identical, old v1.31.0 saves keep everything (looked at the mid-Act-I save on two phone sizes). `NOTICE_ON` in `src/bookshelf.js` turns the 2.0 notice on for everyone: do that in v2.0.0. Replay baseline is now abbf656.
- **Archivist hearts: settled at 4** (the owner's own choice). A bot that uses the traps, wing 7, 240 games: courier 44.2%, Archivist 44.6% with 4 hearts, 54.6% with 5.
- **Stage 6 merged 23 Dec 03:08** (e8d3f8f → books-200 e91d904, v1.37.0): 690 tests, courier replay identical, choice screen and saved pick checked by hand. Better bot, wing 7, 80 games: courier 52.5%, Cat 51.3, Janitor 58.8, Deputy 45, Archivist 35 (4 hearts). The bot does not lure onto traps: a luring bot is being tried before anyone changes the hearts.
- **Stage 4B merged 23 Dec 01:55** (925bcbb → books-200 e0d56df): 678 tests, replay changes only the wing 10 boss. Better bot, 120 games, Night Shift chapters 1 to 5: 98/99/83/73/40% (targets 90 falling to 45); chapters 1 and 2 are easy on purpose. Loud torn pages are never found by a player who always stays quiet: the shelf's hint must carry it, watch this in the final test. QA's iPad perks shot shows the Masterwork toast over the title (check).
- **For the final balance pass:** the improved bot clears The Sunken Stacks 60/48/83/78/63% (40 games) against targets 55/47/40/32/25%. Planner decision 23 Dec: keep the wings' numbers for now (the plan says books 1 and 2 keep them, and more budget breaks harder-every-room); the session compares with the old game. If the gap is real, add a spawn dial for boss rooms in wings 15 to 18.
- Stage 3 facts: the looks hook in through `src/looks-live.js`; for other librarians set `s.who` there and pass `who` to `warmLooks` (stage 6). Trilogy at 3/3 draws about 14-16% slower than before: the added effects, kept as the owner wants. Dewey and Library Cat read weakest at phone size: look again in the final test.
- Torn pages (planner decision, from the direction doc): one per main chapter, some come out when loud, some when quiet; table in `docs/handoffs/books-s4-play.md`.
- **Connecting any book: use `src/fit/<book>.js` (header says what the game supplies), never the raw art states.** One `figure()` per monster; fit, draw, Tell; draw the player after the figures; pass the player as `env.look`. See `scripts/art/fit-preview.mjs` for a working example per book.
- Decided: monsters of the new books are NOT scaled by `STORY_ENEMY_SCALE` (1.2); rules and art already agree at 1.0.
- Fix at the book's own stage: book 5, the puff pops with no warning and the hog shows only its first leg (every leg needs its warning); book 6, the Grandfather's case is drawn room-high but his hit circle is r 60: his case should block walking, or the hit area should match the picture; book 4, pages fly on past the drawn lane (draw them clearly as pages); librarians, use `fitLibrarian()`, not `artState()`.
- The Unwritten: pass `env.fireRate`, `env.hole = ink.isHoleAt`, `env.free = ink.isClearAt`, and `boss.keep` to ink as `env.keep`.
- Speed: nothing worthwhile is left that keeps the exact look. Next step is a `?perf=1` reading from the owner's phone (folded and unfolded), then the engine decision after stage 5.
- The Unwritten boss: the game must pass the player as `env.look` and draw the boss BEFORE the player.
- Stages 4 and 5, first bosses: a player who answers warnings takes 0.5 hits/min from the Editor against 5.8 from today's wing 10 boss (Inkmaw 3.4 against 6.5; boss alone, no monsters). **Planner decision:** keep every attack dodgeable (the owner asked for that on 22 Dec for the last boss), never add unwarned pages. If chapter 5 clears above its target (45% Night Shift, 25% Sunken Stacks) once connected, add ordinary monsters, shorter gaps or warned page rings with openings. What the game must supply is in the headers.
- **Standing request from the owner:** keep `docs/lessons.md` growing as you go. When v2.0 is live, review it with them and offer to add the general rules to dev-sop (a separate repo: ask first).
- Stages 16 and 17, connecting: what the game must supply and act on is in the headers of `src/ink.js` and `src/unwritten-enemies.js`. Walls = `ink.blocked` (rebuild paths on a `paths` event), books and pages = `ink.solid`. 'drawing' cells can be walked on, although the art's `canStand()` says no: use the rules. No shelf inside `ghostKeepOut()`. Chapter 4 uses `INK.roughRate`.
- Stages 16 and 17: measure the paper floor first (about 16 ms a frame while erasing, at iPhone size without a graphics chip; 21 MB per room); drop the old floor at each new room. Avoid boss targets directly behind its body. The game changes the floor cells itself; the art only shows them.
- Stages 8 and 10, connecting librarians: the full list of what the game must supply and act on is in the header of `stepLibrarian()`. Trap damage 4x a book, 6 traps; duel needs 12 beaten enemies. SHHH! fires on release while `canDuel()`. Planner decision: no small duel while a boss is alive (pass `bigDuel: true`), because its calm would slow the boss too. Early draw also costs one hit.
- Stages 14-15, game must: carry() the player and ordinary enemies but NOT the five clockwork monsters (their step() already does); pass `keepOut: [grandfatherKeepOut(W, H)]` in the boss room; SHHH! calls reverseGears(); boss damage x `dmgMult`; draw the crab's `walk` as `ready` with no tell; the pendulum hits along the bob's lane. Owner confirmed both extra boss attacks (told the art session).
- Owner confirmed Archivist 4 hearts, Deputy 5 (told the art session).
- After stage 5: ask the owner to compare the preview with the live game on their phone, before the heavier books go in. Clearly slower = build the new drawing engine then.
- Stages 7, 9, 12, 14, 16: 9 rooms per chapter, elite 5, boss 9 (`src/chapters.js`).
- Stages 14-15: the boss's extra attacks are a chime (sound rings) and falling weights (artist's choice, planner default). Gear bodies are faint far from lamps: the bright edge and arrows carry them. In a full boss fight the gear arrows get busy: check by playing. About 39 MB if all loaded.
- Stages 9-10 (owner, 22 Dec): **no monsters arrive during a duel**; a clean draw leaves the screen empty, then a short breather (start at 2 s, tune by playing), then they come again. Hold the spawn timers, never skip spawns, so the room keeps its full count. A missed draw gets no breather. A duel stops throws for about 5 s; longer rooms are fine (owner, 22 Dec), so don't shorten the bell or stare just to save time. Call `cancel(d)` before any room change; after `holdCall` fires, swallow the SHHH! release. The full list is at the top of `src/duel.js`.
- Stages 8 and 10: import all librarians from `src/art/librarians-2.js`. Archivist 4 hearts, Deputy 5 (planner default): put them in `LIBRARIANS`; rules are in `src/librarians.js`. Trap reach 70, leaves the hands at 0.6 of `lay`. Check in play that no trap is left 1.5 s after SHHH! (seen once).
- Stages 12-13: state names differ between `conservatory-enemies.js` and `src/art/conservatory.js`: map them (Mantis flat = hidden; Puff drift = idle; boss lash / seeds / thorns against art warnLash / warnRoots / warnPetals; vine stage numbers). Pass the rules' reaches and radii to the art. Thorns is a ring with one gap, art draws 8 petals: draw the ring where it hits. "What the game must do" is at the top of both rules files.
- Stages 12-13, tuning: Mantiscript never hit the bot (it keeps over 130 px away, trigger 72): check by playing. Vines block 5-11% of the floor and never seal a path.
- `npm test` now takes about 51 s: "never sealed" (38 s) and the Quiet One simulation (23 s). Split both across files so they run side by side, same coverage; give it to the next integration coder.
- Stage 12: a room full of vines costs 9-11 ms a frame and 22-28 ms while cells change, without a GPU. Redraw only the changed cells and close vines in small patches; same look. Run the speed check right after connecting.
- Stage 2 halfway (9ea193f): items 1-4 of 8 done, trace identical over 76 rooms. Its `books.opened` snapshot is taken before unlocking switches in stage 4; this only affects preview saves, because players jump from 1.31 to 2.0. Stage 4 must test exactly that jump.
- Noise results (280 bot runs per wing): early-banking bot clears wing 7 in 46.8% (target was 35-42%, v1.31.0 45.0%). A bot that never uses SHHH! clears 21% and earns 153 a run against 191 before, because it dies more; per room it earns the same or more. Tune at stage 4 with the Night Shift targets (90% / 45%).
- Stages 7-8: send the player's `step` (every 0.5 s or less while moving), `dash` and `throw` sounds to The Quiet One, or its aim doesn't lead and it is too easy (0.2 hits/min instead of 1.0). Loud and standing still = 6.7 hits/min against 5 hearts: check by playing.
- Unsteady QA check: iPad mini "dragging that finger past the deadzone" failed once, then passed on the same commit (`scripts/qa/run.mjs` about line 661). Fix the cause in stage 2; never skip it.
- Stage 9-10: in Wanted, tap SHHH! banks and holding it 0.4 s calls the duel (planner default). Average simulated player: 80% clean at Quiet, 50% at Riot; needs a phone check.
- QA's "enemy body luminance": measured 7 runs each on v1.31.0 and 1.32.0, 1 of 7 fails on both, lowest 0.216 against 0.22. Not caused by noise. Stage 2 makes the check repeatable; the limit stays.
- **Usage limit** stopped every session about 11:15 to 14:20 on 22 Dec. Sessions cut off that way show as failed and don't report: compare branch and report, then message them to continue.
- Stage 6 also: scared enemies need a new "walk away" state; use `librarianState()` names, not `artState()`, if the art takes them as is; the choice line and hearts come from `LIBRARIANS`; run the real balance (own sim: Cat -3.5, Janitor +5.5 points).
- Stage 5: Old Inkmaw plus tide use about 52 MB; build all 4 water levels while the room loads, or the first change of level stutters. His rise hits at k = 0.5, with 0.8 s of warning before it.
- Stages 7-8: keep The Quiet One out of `enemies` (no contact damage, never blocks a room clear); idle Squeakers out of auto-aim; pass the player's CURRENT speed, slows included.
- Stage 4 handoff: keep one book list (`src/books.js`; `src/art/shelf.js` has its own copy of names, rules, colours). Save the notice's "seen" flag inside the `books` field, not under a new key. Aim the owl's stamp close to its body, so picture and floor circle agree.
- Stage 2 handoff, saves: add `books: normalizeBooks(p)` to `normalizeProgress()` FIRST, or lost chapters open by mistake; then `recordRun()`, the story map and Continue use `openWings`, `isOpen`, `continueChapter`. Record the trace on post-noise code before the refactor. Name book 1 "The Night Shift"; take spine colours from `src/art/shelf.js`. The trace barely covers perks.
- Stage 6: Cat hides in The Night Shift, Janitor in The Sunken Stacks (planner default). Hiss scares at k = 0 of `hiss`; hurled pages leave at k = 0.5 of `hurl`; draw `drawLibrarianOver` after a costume.
- Stage 3 handoff: 100 books cost about 4.6 ms in the looks against 0.7 ms today, on a machine without a GPU. Run the late-boss speed check right after connecting; same look, faster code. The blue glow behind books is lighting: leave it.
- Stage 2 handoff: also make `scripts/codemap.mjs` scan `src/art/`. Stage 7-8: `drawXTell`, footprints and lamp flicker draw after `renderLights()`; Mort Script needs the boss light (dim far from lamps).
- Balance targets (books.md, "Balancing 35 chapters") apply from stage 2 on: 40 bot games per chapter as each book is finished, with the upgrades a player would own by then; 200 per finale in the final test.
- Speed (owner, 22 Dec, new): same-look speed work is part of 2.0, between stages 2 and 3; brief and measurements in `docs/plans/books-speed.md`. Still no automatic quality and no trimming.
- Stage 4 handoff must include two small fixes: room label cut at 18 characters; Codex pop-up over the game-over heading.
- Stage 11: contract in the header of `src/art/looks-2.js`; hits last `lookLife(build)`; measure `drawLookSplit` (not timed yet). Old `looks-preview.mjs` shows nine untitled builds: use `looks-2-preview.mjs`.
- Do NOT start anything under "After v2.0.0" (library, second Masterworks, Final Notices) before v2.0.0 is live. Kit levels are on hold.
- The owner allowed deleting remote branch `claude/noise-brief-1320`, but this environment refuses branch deletion (git push and API). Owner to delete it; don't retry.
- Preview page: `node scripts/build.mjs --fragment <file>`, change the title to "Overdue preview", publish to the same url with no capabilities (its Hall of Fame is off on purpose).
