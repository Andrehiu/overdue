# Launch of v2.0.0

**LIVE since 24 Dec 2026, 17:48 SGT: f751140**, on the owner's "Ship it". Pages run 51558664831 green. Checked on the live page: version and commit, a run starts, a special room starts, a save written before a reload survives, the 2.0 notice shows, no errors. Not checked: a real iPhone, an installed app updating from 1.31.0.

**24 Dec, 16:30 SGT: the release commit is f751140** (`claude/next-210`, 2.0 with 2.1 inside, as the owner asked at 12:50): full QA 2,233 passed, 0 failed; CI 51537707322 green (attempt 2); two critics 7.5 and 7.5, their must-fix findings fixed; preview updated. Waiting for the owner's "ship". 4721066 below is the fallback without 2.1.

Nothing goes to `main` before the owner writes "ship" in the planner session. "Get ready for launch" (23 Dec 2026) means: prepare everything, then ask once.

## Before the question
| # | Step | Done when |
|---|---|---|
| 1 | Balance books 3-4 (mix A) and 5-7 (mix B) merged | 120-game round per chapter; own monsters + floor at least 20% of hearts, elites under 50%, no chapter easier than the one before |
| 2 | Glow drawing change: dropped, no measurable gain | closed. The rest is light upscaling, which a phone's graphics chip does: phone list 1 |
| 3 | Release prep merged (menus-style) | notice on for everyone, version 2.0.0, README, update from v1.31.0 keeps every save, opens offline |
| 4 | New room layouts switched on | list in books-status.md; balance of those chapters checked again |
| 5 | Last balance round on everything together | 35 chapters, one table in docs/balance/ |
| 6 | Two fresh critics | goal 8.5; must-fix findings fixed |
| 7 | Full QA locally and in CI on the exact release commit | 0 failed |
| 8 | Preview updated, phone list sent | at most 15 checks |

**24 Dec, 06:15 SGT: all 8 done except the critics' goal (7.0 and 7.4, not 8.5; owner told). 70e2f26 passed everything, then the owner asked for the shelf first for everyone: the release commit will be a new one.**

**24 Dec, 10:05 SGT: the release commit is e1ce647** (`claude/books-200`): full QA 2,155 passed, 0 failed. CI run 51485196394 green. **10:15: the owner chose clearer water (look A) before launch, so the release commit is 1760170 (candidate 4: bf79fd1 plus brighter rooms, owner 11:25; CI red on the Pause tap, so **candidate 5 = 4721066 is the release commit**, full QA 2,159/0, CI 51506485473 green, ready, waiting for the owner's "ship").** Full QA and CI run 51493485403 on it must be green first.

## After "ship"
1. Check that `origin/main` is an ancestor of the release commit (it wasn't on 23 Dec: one docs commit, merged since).
2. `git push origin <commit>:main` (fast-forward only).
3. Wait for "Deploy to GitHub Pages" to be green for that commit; if it fails on artifact metadata, start a fresh run, never "re-run failed jobs".
4. Open the live page: version 2.0.0 and the commit, a run starts, an old save survives, no page errors. Only then say "live".
5. Going back means a fixed 2.0.1, never v1.31: older versions don't know the new saves.
6. Merge into next-210, set its version, archive finished sessions after the owner's OK.

## Phone list (owner, 25 minutes, live or preview)
1. Two heaviest rooms: Sunken Stacks chapters 3 and 5, both bosses. Does it stutter?
2. Western chapter 1: the duel. Is DRAW readable and quick enough, and does the room clear feel good?
3. Horror chapter 2: can you find The Quiet One in about a second?
4. Conservatory chapter 3: do vines and plants feel fair when they hit you?
5. Clockwork chapter 4: can you still ride the gears when the room is loud?
6. Unwritten chapter 3: can you tell a hole from dark floor?
7. The final boss, and "I WROTE THEM ALL": enough time to read it?
8. A packed boss room: do you ever lose yourself?
9. A crab or button behind your right thumb?
10. Switch apps in a boss fight, and turn the phone in a fight: does it pause and come back?
11. Update the installed app: are fines, Renovations and unlocks still there, and does the 2.0 notice show once?
12. Airplane mode: does the installed app open?
13. Archivist with 5 hearts: too easy?
14. Title: any quiet touch that annoys you?
15. Four or more books in one sitting: does it slow down or get hot?
