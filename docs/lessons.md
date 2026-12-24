# Lessons for future projects

What building v2.0 taught us, written so another project can use it. `docs/retro.md` keeps the per-release log; this file keeps only what carries over.
**Upkeep (planner):** add a line in the same turn as the merge or decision that taught it. One rule per line, with what happened. Merge duplicates, delete rules that proved wrong, stay under 60 lines. Mark a rule "(untested)" until it has worked once.
Started 22 Dec 2026, at stage 2 of 17. Review it when v2.0 is live.

## Planning a big release
- **List every part each piece needs, as a grid, before starting.** Two bosses had finished art and no rules, noticed only after five books were done, and the owner had been told that all rules were nearly finished.
- **Do the risky refactor first and prove that nothing changed.** 76 rooms were replayed before and after, pictures included, and were identical; everything since builds on that.
- **Get one approval for the whole plan, plus a short list of what still needs the owner.** Here that is shipping, product rules, prices, saved data and deleting their things. Work then runs all day without waiting.
- **Give every open question a default and carry on with it.** Late answers cost a small change, not a stopped day.
- **Estimate only from measured pace.** Parts took 40 of 150 and 85 of 180 budgeted minutes, but that says nothing about connecting them, so no finish date was promised.
- **Measure before proposing a rewrite.** Slowdown looked like a case for a new engine. Measuring showed drawing at 13.1 ms against 1.2 ms for the rules, so the books come first and the engine waits for proof on a real phone.

## Running several sessions at once
- **Build parts as new files that nothing uses yet; let one session connect them.** Up to six sessions ran side by side, and nearly every merge conflict was in a generated file.
- **More sessions help with parts, not with connecting.** Stages that edit the same files have to go one after another.
- **Agree names and shapes before art and rules start.** Built separately, they disagreed on states, attack words and shapes in at least two books, which cost fix rounds and mapping notes. Write one short shared contract first (untested).
- **Each brief names the only files it may touch, a time budget, a limit on fix rounds, and what to report.** No session has edited another's files so far.
- **Push after every finished item.** Usage limits stop sessions silently, and only pushed work is safe.
- **Don't let the next stage wait for a last measurement.** The code was finished an hour before the report; once review passed, the next stage could start.
- **When picture and rules are built separately, budget one session to run them together before connecting.** Six books had mismatches: warnings up to 0.2 s late, a red zone that hurt nobody, a leap that could land outside its warning. Each side's own tests passed.
- **Never keep a shared object from load time.** The game replaces the player every run; code that stored it once made monsters chase a player who no longer existed. Every test passed because tests start one run. Test a second run in the same page.
- **Prove that "same seed" gives the same game.** Run one seed twice and compare before trusting small differences. Ours drifted, because drawing used up random numbers.
- **Measure whether the main idea matters, not only whether it works.** Vines, gears and The Quiet One all passed every test, yet winning was the same with or without them. Put "with and without it" in the brief, with a number to beat.
- **Measure twice on different games before tuning.** One chapter read 23, 36 and 31% on three sets of 120 games; repeatable is not the same as right.
- **Test the way back too.** Old saves open fine in the new version, but putting the old version back would erase the new progress at its first save. Know that before release day.
- **A right number can hide an unfair game.** A chapter hit its win-rate target through a ring of pages nobody could slip through. Give every balance job the fairness rule as a test, and look at the screen.
- **Time the drawing, not only the code.** The water passed every speed check because they timed JavaScript; with the painting included it was 1.8 times slower. Force the picture to finish before stopping the clock.
- **Check "done" against a list of every figure, not every file.** Twice a boss had art but no rules while its book was marked complete.
- **Schedule one fallback check just after the usage limit resets.** A stopped session doesn't report.
- **Check what a "done" report covers.** Messages sent while a session is busy are read later, so its report can miss the newest requests. Look at the branch itself.
- **Keep one status file that a new planner can start from,** and one simple dashboard for the owner. Update both in the same turn as the change.

## Art
- **State sizes as a share of the phone screen.** The last boss was specified in pixels and filled 40% of the screen height; the top bird effect also had to be halved.
- **Judge art inside a busy room at phone size,** next to the player and other monsters. Alone on a sheet, everything looks fine.
- **Warnings are the loudest thing on screen.** Decorative red on the floor competed with real attacks.
- **Nothing covers the player:** not a boss's hand, not a warning circle.
- **Offer three options in one picture of the real scene, with a pick.** The owner answers in seconds. Skip the preview when there is nothing to decide.
- **Name the approved design in the brief when another piece borrows it.** A copy of the old eel was first drawn as an octopus.
- **Fast art needs a slow stage.** At 4+ shots a second the owner couldn't enjoy the effects. Show them where nothing can hurt the player: the upgrade card, the unlock and the last hit.

## Rules and balance
- **Write "fair" as something a test can check.** For the last boss: walking only, 0.4 s to react, from any spot, holes and overlapping attacks included.
- **Set a target for how often the signature moment happens,** not only for hits and clear rates. The last boss passed every test while its word attacks went off only about 1 time in 10.
- **Clear up the room when the player earns a big moment.** The owner found the duel more satisfying when nothing new arrives and everything on screen goes at once.
- **Simulated players show relative differences, not real difficulty.** Leave the final numbers until people have played it.

## Speed
- **Find out which part is slow before changing anything,** by switching off images, shapes and text one at a time.
- **Repeat a timing in alternating order before reporting it.** One change first measured as a third faster (53 to 35 ms). Five alternating runs of old and new gave 15 to 22%, and nothing measurable with a graphics chip.
- **Several "obvious" speed-ups gave under 2%.** Try each one alone, measure, and drop it; one of seven survived.
- **A test machine without a graphics chip can't tell you how a phone feels.** Use it to compare before and after, then check on the phone.
- **Split the slowest tests into files that run side by side;** keep every check.
- A see-through full-room layer that is scaled every frame costs about five times one copied 1:1: bake what stands still at screen size (water went from 2.1x to 1.07x, same picture).
- **A win rate can be right while the game is wrong.** We tuned 35 chapters to target with dust bunnies, and each book's own new monsters ended up under 14% of arrivals. Test what the player sees (share per monster, what takes the hearts), not only how often they win.
- **Bring in outsiders before the last mile, not after it:** three critics found in 15 minutes what 17 stages of our own checks had missed.
- **Ask the owner what they love about a screen before replacing it.** Critics scored the title 3/10 for being plain; the owner liked it because it was quiet. A critic's low score shows where to look, not what to build.
- **Unfinished work skips the full check; a finished push has passed its own checks first.** 54 of 200 runs were red in one night, each an email to the owner, and real failures got lost among them.
- **Check the bot before the game.** "This room kills" was a bot that stopped dodging there; one room of seven really needed easing. Measure with a bot that plays the room, then tune.
