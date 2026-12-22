You are a coder session (art, drawn in code).
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books art, The Overgrown Conservatory (book 5)

Read CLAUDE.md and CODEMAP.md first; read only the lines you need. Look at `src/toon.js`, `src/art/horror.js` and `src/art/sunken.js` (the standard to match: contract, cost notes, preview script, water levels) and `src/art/shelf.js` (`registerArt`, this book's spine colour `#4f9a45`).
Branch `claude/art-conservatory` from `origin/claude/books-200`. Don't push to main or books-200, no PR, no version bump.
**Files you may touch:** new `src/art/conservatory.js`, new `test/art-conservatory.test.js`, new `scripts/art/conservatory-preview.mjs`, CODEMAP.md (generated). Nothing else in `src/`: another session connects your work to the game.

**The owner has already picked the designs. Match them closely:** Act III on https://claude.ai/artifact/GnmZBGY3ncMqB4ncgJF8Ln (private to the owner's account; read it with the Artifact tool, its drawing code is in the page). So skip the three-looks page. If it doesn't open, use the descriptions below.

**The book:** the library's botany section, left unwatered, then watered far too much. Moonlight through glass, roots through everything. Vines close paths while you fight, and any book that passes through cuts them; the player never has to aim at one. Loud play makes them grow faster.

| Piece | Must have |
|---|---|
| **The Perennial**, the boss | A rose with pages for petals. It dies and comes back, twice, until its roots are cut. Poses: bud, bloom for each of three lives (visibly different), idle, 3 attack warnings and attacks, hit, wilting, regrowing, roots exposed (clearly "hit these"), defeated for good |
| Snapdragon | Rooted, but its neck stretches. Idle, warning, bite along a line (reach as input), missed and stuck, hit, defeated |
| Pollen Puff | Harmless until it pops into a cloud that makes you sneeze and throw wildly. Idle, about to pop, cloud (never hides a warning or a page), defeated; plus the player's sneeze sign |
| Hedge Hog | A loose topiary that curls up and rolls, bouncing off walls and friends. Walk, curl warning, roll, dizzy, hit, defeated |
| Mantiscript | Folds flat like a loose page, then unfolds arms first. Hidden (fair tell for a careful player), unfolding warning, strike, hit, defeated |
| Vines | Grow along floor cells in 4 steps: sprout, thin, thick, blocking. "About to block" and "being cut" must be obvious. Joins cleanly in every direction, and never looks like a shelf. A small sign that noise is speeding growth |
| The place | Floor, shelves, lamp colour, cover, spine and five chapter pictures: The Glasshouse, Pollen Season, The Hedge Maze, The Night Garden, The Perennial |

The hidden librarian comes later: skip.

## Style rules
- Thick ink outline, one shadow side, one highlight, big eyes: the same cast as `src/toon.js`.
- Red, orange and pink belong to enemies. The player's side never uses them, and neither do floor, shelves, lamps or vines. Green vines must not be mistaken for the teal librarian.
- Drawn in code only, no image files. Pre-draw each sprite once and reuse it. State sprite count, memory and per-frame cost, with a room full of vines. Keep the full look: don't cut effects for speed without asking.
- Reads at 844×390 and 667×331 in a dark, lamp-lit room. The lighting stays exactly as it is. Eyes, vine edges and warnings must read far from any lamp.
- Every attack needs a warning pose that reads at phone size. Every sound needs something visible.
- Reduced motion: every state is still readable with movement off.
- Art never changes hitboxes, timing or behaviour. Reaches and radii are inputs.

## Order
`src/art/conservatory.js` first, starting with a short contract: each draw function, its arguments, sizes, the states the game must supply, and what must be drawn after `renderLights()`. Push after every finished monster, so nothing is lost if you are cut off. Then the **preview page**: every pose and vine step on a button, at phone size, with a reduced-motion switch, next to the owner's original designs. Publish as a private artifact page. `--shots` saves screenshots, normal and squinted (blurred); keep a run under 2 minutes.

## Tests
Unit test: every draw function runs for every state without throwing on a stub canvas (`test/art-stub.mjs`); floor contrast as in `test/art-horror.test.js`. `npm run codemap`, `npm test`, read your own diff. Full `npm run qa` once: nothing in the game should change yet. Look at your screenshots yourself and fix what doesn't read.

## Stop rule
Budget: 2 fix rounds or 240 min, whichever comes first. Hit it → stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short)
SHA; the page link; where you departed from the owner's designs and why; the contract; sprite count, memory and draw cost; what is weakest; files touched.
