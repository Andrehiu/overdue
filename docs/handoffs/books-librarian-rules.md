You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books wave 3, rules for the playable librarians (the Cat and the Janitor)

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need. Pattern to copy: `src/harbour.js` and `src/tide.js` (pure rules, unit-tested, connected to the game by someone else). See `src/state.js` for the player's numbers, `src/upgrades.js` for stats and perks, `src/main.js` `updatePlayer()`, `fire()` and the DASH and SHHH! code, `src/book-progress.js` for `addLibrarian`.
Branch `claude/librarian-rules` from `origin/claude/books-200`. Don't push to main or books-200, no PR, no version bump.
**Files you may touch:** new `src/librarians.js`, new `test/librarians.test.js`, CODEMAP.md (generated). Nothing else in `src/`: several sessions run at once and another one connects your work.

**What it's for:** story mode becomes seven books. Books hide a librarian to rescue and then play as. The player picks who works tonight before a story run. Each must feel different within one room, using only today's controls: move, DASH and SHHH!. No new buttons. Endless always uses today's librarian.

## Build in this order; drop an item rather than ship it rough (say why)
| # | Item | Details that must be right |
|---|---|---|
| 1 | The list | One data block per librarian: id (`courier`, `cat`, `janitor`), name, hearts, stat changes, one plain line ("just the gain", no internal units), and the book that hides them (Cat: The Night Shift; Janitor: The Sunken Stacks). Adding a fifth later must be data plus one small rule set. `courier` changes nothing at all |
| 2 | The Cat | 3 hearts, clearly faster. **Hiss:** at the end of each DASH, a short burst around it scares nearby enemies: they back off for a moment and lose their wind-up. Bosses only flinch, with a cooldown, so it can't lock one. The Cat wants to dash INTO a crowd: risky, with 3 hearts |
| 3 | The Janitor | **Mop:** sweeps by itself in a short arc towards the nearest enemy page in reach, on a timer. Swept pages leave the air and fill the bucket (4 steps, empty to full). **Hurl:** when full, the next throw hurls the pages back in a fan at the target. Slightly slower. The Janitor wants to stand NEAR the shooters. Never a perfect shield: the timer lets some pages through |
| 4 | State for the art | `idle`, `run`, `throw`, `dash`, `hiss-windup`, `hiss`, `sweep`, `hurl`, `shush`, `hurt`, `down`, `cheer`, each with a progress 0–1, plus bucket level 0–4 and sweep angle and reach. An art session is drawing these now on `claude/art-librarians-1`; the picture must match the real reach |
| 5 | Rescue | Rules for the hidden librarian: a trapped librarian appears in one room of their book, never in a boss room, away from the doors. Clearing that room frees them. Seeded, so it is testable. Losing the run after the rescue still keeps them. Return an event; the game does the saving |

**Module shape:** pure functions, no DOM, own seeded random stream where randomness is needed. `step(state, dt, env)` returns events for the game to act on (scare these enemies, remove these pages, throw this fan). All numbers in one block.

## Balance
- Goal: different, not stronger. In a simple simulated room (walkers and shooters with today's numbers from `src/waves.js`), compare rooms cleared and hits taken per minute for all three over 200 seeds. Cat and Janitor should land within 7 points of today's librarian. Report the table and the numbers you settled on. The real balance run comes after connecting.
- Every perk must still work with both, or list the ones that don't: Library Cat, orbiting books, split, extra DASH, extra hearts, Book Bag kits. Extra hearts add to the Cat's 3.

## Tests
- Unit: `courier` leaves every number untouched; the hiss at DASH end and its cooldown on bosses; the bucket fills and empties; the mop lets some pages through; same seed = same result; the rescue is never in a boss room and is kept after a loss.
- `npm run codemap`, `npm test`, read your own diff, then one full `npm run qa` (nothing in the game should change). Push; branch CI green if CI runs.

## Stop rule
Budget: 2 fix rounds or 150 min, whichever comes first. Hit it → stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short tables)
SHA; test/QA counts; per item shipped/dropped with final numbers; the comparison table; exported functions with one line each; where the game must call them; perks that need care; files touched; rework.
