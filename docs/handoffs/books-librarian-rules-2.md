You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books, rules for the Archivist and the Deputy, plus smaller Dewey birds

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need. `src/librarians.js` already holds the Cat and the Janitor: extend it the same way (pure rules, one block of numbers, `stepLibrarian` events, another session connects them). The art is done: the contract at the top of `src/art/librarians-2.js` names the acts, trap states and duel states. Match those names.
Branch `claude/librarian-rules-2` from `origin/claude/books-200`. Don't push to main or books-200, no PR, no version bump.
**Files you may touch:** `src/librarians.js`, `test/librarians.test.js`, optionally new `src/small-duel.js` with its test, `src/art/looks-2-builds.js` (Dewey only), CODEMAP.md (generated). Nothing else in `src/`: several sessions run at once.

## 1. Dewey's birds (do this first, its own commit, push at once)
The owner finds the level 3 hit too large and picked version B. In `src/art/looks-2-builds.js`, `LOOKS2.dewey`: ring radius `37` becomes `19` (in `spot()`), bird scale `0.72` becomes `0.52`, and 3 birds at level 3 instead of 5. At levels 1 and 2 use the same ring and scale with 2 birds, so level 3 is never the smaller one. Nothing else about Dewey changes. Run `node scripts/art/looks-2-preview.mjs <outDir> --shots --only=dewey` and look at `dewey-1.png` to `dewey-3.png`: the target's face must stay visible.

## 2. The librarians; drop an item rather than ship it rough (say why)
| # | Item | Details that must be right |
|---|---|---|
| 1 | Data | `archivist`: The Archivist, 4 hearts, hidden in `horror`. `deputy`: The Deputy, 5 hearts, hidden in `western`. Hearts are the owner's choice: don't change them. Lines: use the ones in `src/art/librarians-2.js`. Balance with other numbers |
| 2 | The Archivist's traps | Lays a trap by itself while walking, on a timer, up to 6; the oldest shuts when a seventh is laid. SHHH! sets them all off at once: damage in the real drawn radius (`TRAP_REACH`). No trap is left armed after SHHH!. Traps go on real floor only, never on a door. Wants to lead a crowd over its traps, then SHHH!. Never the player's own harm. SHHH! keeps its normal job |
| 3 | The Deputy's small duel | Beaten enemies charge it (a meter 0 to 1 for `drawDuelReady`). When ready, **holding SHHH! for 0.4 s calls out the strongest ordinary enemy in reach**; a tap stays a normal SHHH!, as in `src/duel.js` (`holdCall`). Then stare, ring closes, tap DRAW: a clean draw beats ONLY that enemy (an elite loses most of its health instead); missed: one hit. Never on a boss, never while The Western's own duel is running |
| 4 | Calm during the small duel | It is short: 3 s or less from call to result. As in The Western, no new monsters arrive while it runs. The ones already there keep a slower pace and don't shoot. Return that as fields the game can read |
| 5 | Timing | Reuse the timing windows and `tap()` correction for late frames from `src/duel.js`. Import, don't copy |

Extend `librarianState()` with the new acts, progress and reaches. The four existing behaviours (courier, Cat, Janitor, rescue) stay exactly as they are.

## Balance
Different, not stronger: extend the existing simulated room and land both within 7 points of the courier over 200 seeds, with a player who uses the skill sensibly. Report the table, and also a player who never uses it.

## Tests
- Unit: courier, Cat and Janitor unchanged; trap limit and order; all traps go off on SHHH! and none stays armed; a tap never calls a duel and a hold never wastes SHHH!; only the called enemy is beaten; never a boss; same seed = same result; the rescue finds both new librarians in the right books.
- `npm run codemap`, `npm test`, read your own diff, then one full `npm run qa` in the background (it can take 30 minutes; nothing in the game should change). Push after every finished item. Branch CI green if CI runs.

## Stop rule
Budget: 2 fix rounds or 150 min, whichever comes first. Hit it: stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short tables)
SHA; test/QA counts; per item shipped/dropped with final numbers; the balance table; exported functions with one line each; what the game must supply and act on; files touched; rework.
