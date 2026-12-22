You are a coder session (art, drawn in code).
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books art, The Unwritten (book 7, the last)

Read CLAUDE.md and CODEMAP.md first; read only the lines you need. `src/art/clockwork.js` is the standard to match (contract, tells, cost notes, preview script). Also look at `src/toon.js`, `test/art-stub.mjs` and `src/art/shelf.js` (`registerArt`; take this book's spine colour from its list).
Branch `claude/art-unwritten` from `origin/claude/books-200`. Don't push to main or books-200, no PR, no version bump.
**Files you may touch:** new `src/art/unwritten.js`, new `test/art-unwritten.test.js`, new `scripts/art/unwritten-preview.mjs`, CODEMAP.md (generated). Nothing else in `src/`: another session connects your work to the game.

**The owner has already picked the designs. Match them closely:** Act V on https://claude.ai/artifact/GnmZBGY3ncMqB4ncgJF8Ln (private to the owner's account; read it with the Artifact tool, its drawing code is in the page). So skip the three-looks page. If it doesn't open, use the descriptions below.

**The book:** past the last shelf, the library hasn't been written yet. White paper, pencil lines, and someone still holding the pen. The room draws itself around you: inside the ink it is a real library floor, beyond the ink it isn't there yet. Loud play erases the floor.

| Piece | Must have |
|---|---|
| **The Ghostwriter**, the boss | A tall ink ghost with a blank page for a face, two eyes and a tear of ink, holding a huge red quill. It wrote every boss before it. It writes the fight as you play, and you can shoot the words. Poses: idle, writing (a word forms letter by letter: `word`, `k`), the word comes alive as an attack (3 different words you choose, each a short one that says what it does), strike-through warning and strike (line from/to as inputs), erasing the floor (centre and radius as inputs), rewriting between phases, a borrowed boss's silhouette in ink (choose 2 from the existing bosses, drawn as ink outlines in this file), hit, open (clearly "hit me now"), defeated. Also **the reveal**: a short moment where the margin voice steps off the page |
| Typos | Loose letters, harmless and clearly so. When they line up into a word the word happens. Loose, drifting together, about to become a word (warning), word active, hit, defeated. Letters and word are inputs (3 to 6 letters) |
| Red Pen | Strikes a line right through the room; what it crosses out is gone, floor included. Idle, aiming (line warning, from/to as inputs), striking, lifted, hit, defeated |
| Blot | Hit it and it becomes three. Hit those and they hide in the dark ink. Big, splitting, small, hidden (only eyes), hit, defeated |
| First Draft | A pencil sketch of the player that copies your last move badly, one second late. Walk, dash, throw, hit, defeated, "about to copy" warning. It must never be mistaken for the player: pencil lines, a "v0.1" tag, no lantern |
| The drawn floor | The edge between inked floor and blank paper, for any mask on the 30 px grid: inked, being drawn in (k), about to be erased (warning), erased. It must be obvious where you can stand, also with reduced motion. Redraw only the cells that change |
| The place | Blank paper with pencil outlines, the inked library inside, shelves in both states, lamp colour, cover, spine and five chapter pictures: First Page, The Margins, Crossed Out, The Rough Draft, The Ghostwriter |

The hidden librarian comes later: skip.

## Style rules
- Thick ink outline, one shadow side, one highlight, big eyes: the same cast as `src/toon.js`.
- Red, orange and pink belong to enemies; gold is coins and trim. Ink-black enemies (Blot, the boss) need a light outline and red or white eyes, or they vanish on the dark inked floor. Check on both paper and ink, blurred.
- **The paper is the hard part.** The game's lighting stays exactly as it is (dark room, lamp pools, lantern), so white paper turns grey-blue away from lamps. Pick the paper colour under the real lighting: it must read as unlit paper, not glare, and the player's books, enemy pages and warnings must stand out on it. Show both extremes in your screenshots: full lamp and far from any lamp.
- The place must not look like any earlier book: paper, pencil, margins, corrections.
- Drawn letters, not a font that has to load (see Trilogy's THE END in `src/art/looks-2-builds.js`).
- Drawn in code only, no image files. Pre-draw each sprite once and reuse it. State sprite count, memory and per-frame cost. Keep the full look: don't cut effects for speed without asking.
- Reads at 844×390 and 667×331 in a dark, lamp-lit room. The lighting stays exactly as it is. Eyes, the floor's edge and warnings must read far from any lamp.
- Every attack needs a warning pose that reads at phone size. Every sound (scratching pen, erasing) needs something visible.
- Reduced motion: every state is still readable with movement off. The floor still changes if the rules change it; only decoration stops.
- Art never changes hitboxes, timing or behaviour. Reaches and radii are inputs.

## Order
`src/art/unwritten.js` first, starting with a short contract: each draw function, its arguments, sizes, the states the game must supply, and what must be drawn after `renderLights()`. Push after every finished monster, so nothing is lost if you are cut off. Then the **preview page**: every pose on a button, a room that draws itself around the walking librarian and gets erased when loud, at phone size, with a reduced-motion switch, next to the owner's original designs. Publish as a private artifact page. `--shots` saves screenshots, normal and squinted (blurred); keep a run under 2 minutes.

## Tests
Unit test: every draw function runs for every state without throwing on a stub canvas; floor contrast as in `test/art-clockwork.test.js`. `npm run codemap`, `npm test`, read your own diff. Full `npm run qa` once: nothing in the game should change yet. Look at your screenshots yourself and fix what doesn't read.

## Stop rule
Budget: 2 fix rounds or 240 min, whichever comes first. Hit it → stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short)
SHA; the page link; where you departed from the owner's designs and why; the contract in short; sprite count, memory and draw cost; what is weakest; files touched.
