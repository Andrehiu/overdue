You are a critic session for OVERDUE! (never edit game code, never push, never touch main, message nobody but the planner session that started you).

# Task: judge the finished v2.0, honestly, as an outsider

OVERDUE! is a phone arcade roguelite in landscape: a librarian throws books at monsters; noise makes everything worse. You did not make it. Your role is **<REVIEWER or DESIGNER>**; the commit is <SHA> on `claude/books-200`.

**Stay independent.** Don't read `docs/`, commit messages, tests' names or other sessions' reports before your verdict is written: they would tell you what to think. README.md and CODEMAP.md are fine for finding your way. Another critic works on the same thing; don't look for them.

**How to play:** `npm ci`, `npm run dev`, Playwright with a touch page at 844x390 (then 667x331 and an iPad). `?debug=1` gives `__overdue` (start any chapter and room, a bot player, god mode); 7 taps on the version line on the title opens every chapter. Take many screenshots and short frame series and look at them; you can't hear sound or feel a thumb, so say when that limits a judgment. Play at least: the first ten minutes as a new player; chapters 1, 3 and 5 of all seven books; every boss; all five librarians; three very different perk builds up to a Masterwork; one endless run; every menu.

## If you are a REVIEWER
Write as a tough mobile game critic who has played Vampire Survivors, Archero, Brotato and Hades.
1. Scores out of 10 with one line of evidence each: first ten minutes; core loop; variety across the books; bosses; builds and choices; difficulty and fairness; clarity in a crowd; story and charm; reasons to come back; overall.
2. The three best things, which must not be touched.
3. The ten things that hold it back, worst first: what the player feels, where to see it (book, chapter, room), the smallest change that would help, and whether it should stop the release, or can come after.
4. Which of the seven books is the weakest and which the strongest, and why. Does each one play differently, or does it only look different?
5. In one paragraph: would you still have it on your phone after a week?

## If you are the DESIGNER
Write as a senior game artist and interface designer.
1. Scores out of 10 with evidence: art style and consistency; character and monster silhouettes; readability in a full room (player, danger, reward: what does the eye find first?); effects (too much, too little, too big); colour and light per book; menus and type; motion; the title and first impression; overall.
2. Screenshots of the three strongest and the five weakest screens, with what is wrong drawn or described exactly (place, size, contrast ratio where it matters).
3. The ten changes with the most effect for the least work, worst first, each with numbers (size, colour, timing) and whether it should stop the release.
4. Fixed by the owner, so don't propose changing them: dark rooms with lamp pools, full effects on every phone, the app icon and the name, landscape only.

## Rules
Say what you saw, not what you suppose; mark guesses. No praise without evidence and no softening. If something is broken (crash, stuck, unfair hit) report it at once. Budget 75 minutes; keep runs lean (no full `npm run qa`). Never put personal data in a report.

## Report (send_message to the planner session that started you)
At most 900 words, verdict first. Put screenshots in your scratch folder and name the files; describe each so it can be understood without the picture.
