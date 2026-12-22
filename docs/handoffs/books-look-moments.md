You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books, slow moments that show off the shooting art (owner chose this, 23 Dec)

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need. Branch `claude/books-look-moments` from `origin/claude/books-200`. Don't push to main or books-200, no PR.
**Why:** at 4+ books a second the owner can't enjoy the art. Fights must NOT get slower, busier or harder: the art is shown when nothing can hurt the player.

| # | Item | Details that must be right |
|---|---|---|
| 1 | Perk cards | A small slow loop on each card that changes the look: the new book at level 1, its hit at level 2, the librarian in costume at level 3, drawn with `src/art/looks.js`. About 2 s a loop, one card-sized canvas, only while the screen is open. Shows the librarian playing tonight. Card text and size stay; still fits 667x331. Reduced motion: one still picture |
| 2 | Reaching 3/3 | The costume moment runs about 1.6 s (now 0.9) with one slow showpiece throw that harms nothing and can't be hurt. It plays before the room's first monsters move. Tap skips it |
| 3 | Last hit of a room or boss | About 0.5 s of slow motion on the killing blow, the look's hit drawn in full, then back to normal. Only when nothing alive or flying can hurt the player any more. Never in the middle of a wave, never twice in a room. Build on the existing `timeScale`; the real-time clock slows, the simulation steps stay the same. Reduced motion: none |

Story and endless both. Damage, speed, spawns, scores and the random stream stay identical: replay (`scripts/qa/trace.mjs`) identical. Hit effects in fights keep their size and length.

Tests: unit tests for when each moment may play; QA: 12 card loops, a 3/3 moment, a slow last hit, on both phone sizes; one full `npm run qa`; CI green. Look at the screenshots.
Stop rule: 90 min or 2 fix rounds. Report (send_message to `session_014kswNkPim7gw48MMmaDYwY`): SHA, counts, what you saw, frame cost of the card loops, files touched.
