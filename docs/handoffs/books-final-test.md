You are a tester session for OVERDUE! (not a coder: never edit game code, never push, never touch main).

# The final test of v2.0: branch `claude/books-200`, commit <SHA>

Your part is **<A, B or C>**. Read CLAUDE.md, TESTING.md and CODEMAP.md first. The plan and every decision: `git fetch origin claude/affectionate-lovelace-3a52mz claude/books-200 && git show origin/claude/affectionate-lovelace-3a52mz:docs/plans/books.md` and `:docs/plans/books-status.md`. Check out `<SHA>` detached, `npm ci`. Tester switch: 7 taps on the version line on the title screen.
Use a phone landscape page (844x390, touch) as the main one, then 667x331 and an iPad. Look at your screenshots yourself; numbers alone don't count as seen.

## Part A: old saves, menus and the first four books
1. `npm test` and one full `npm run qa`: counts and every ❌ line. "4x-throttled frame" and the `unwritten` 60-monster timing fail on slow machines: compare with `origin/main` before reporting.
2. **Old saves (most important).** Build each save with the live game (`origin/main`), then open it with the new one: new player; middle of Act I; wing 10 cleared; all 18 cleared; a backup code from the live version; a save with half the fields missing. Fines, Renovations, best scores, Hall of Fame, Codex and settings must all still be there, chapters stay open, lost chapters are reachable, and The Horror opens for a save that finished wing 18. Then the way back: does the live version still load after the new one has saved?
3. Endless: same seed on live and new gives the same waves and score rules. Restarting, quitting and pausing in every menu.
4. Play every chapter of books 1 to 4 **muted**: could you see every danger coming? For The Quiet One: can you tell where it is, and is it scary or only rare? For the duel: is the gunslinger easy to spot, and is the clean draw clear?
5. All playable librarians, one room each: do they feel different?

## Part B: the last three books and every boss
1. Play every chapter of books 5 to 7 **muted**, all rooms you can: could you see every danger coming? Vines: do they change where you walk when you are loud? Gears: does riding feel like control or like losing it? The Ghostwriter: does the reveal land, can its 75% be dodged, is the ending right?
2. Every boss of the seven books: intro, each attack, death, reward. Die once in each. Leave the room and start again: nothing may stay behind.
3. Go straight from each book to another in one page, in several orders: nothing of the last book (vines, water, holes, gears, sounds, the crowd limit, the player's start spot) may show up in the next, in a lost chapter or in endless.
4. Codex pages and torn pages of books 5 to 7: right creatures, right words, nothing cut off.

## Part C: slow phones, menus and rough handling
1. A slow phone: 4x throttle, the busiest room and the boss room of each book, frame time against `origin/main` wing 18 on the same machine, alternating, at least 5 samples. Then all seven books in one session without reloading: memory after each book, and is the frame time still the same at the end?
2. The bookshelf, chapter pages, the title screen, the 2.0 notice (switch `NOTICE_ON` on in your own scratch copy: shown once and only once, also after an update from an old save), torn pages, the librarian choice, perk cards with their moving pictures, pause, game over: at 667x331, 844x390, 932x430 and iPad. Cut off, overlapping, unreadable, or wrong words?
3. Rough handling: rapid taps, two and three fingers, turning the phone in the middle of a fight, the app in the background during a boss, a duel and a card deal, a full or blocked localStorage, two tabs, offline after the first load.
4. The very first five minutes as a new player who reads nothing: where would they get stuck?

## Rules
Never copy player names, backup codes or Hall of Fame rows into your report. Stop at 150 minutes and report what you have.

## Report (send_message to the planner session that started you; short)
| Check | Result | Evidence (file or number) |
Then bugs, worst first: severity (crash or lost save / unfair death / wrong / cosmetic), how to repeat it, screenshot path. What you could not test. At most 8 things only a real phone can confirm: where to go, what to look at, what bad looks like. Say: ship, or fix these first.
