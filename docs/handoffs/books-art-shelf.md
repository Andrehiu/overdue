You are a coder session (art, drawn in code).
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books art, the bookshelf, torn pages, The Night Editor and the 2.0 notice

Read CLAUDE.md and CODEMAP.md first; read only the lines you need. See how menus are built today (`src/screens.js`, `src/game.css`, `index.html`), how the boss is drawn, and `src/toon.js`.
Branch `claude/art-shelf` from `origin/claude/books-200`. Don't push to main or books-200, no PR, no version bump.
**Files you may touch:** new `src/art/shelf.js`, new `src/art/night-editor.js`, new tests for both, new `scripts/art/shelf-preview.mjs` (or .html), CODEMAP.md (generated). Nothing else in `src/`, no change to `index.html` or `game.css`: another session connects your work. Put any CSS your pieces need in your own module and list it in the contract.

**What it's for:** story mode becomes seven books of five chapters. The shelf is the new story menu. The owner chose it: seven spines stand on a lamp-lit shelf, and tapping one opens the book to its chapters. **Follow the layout of the owner's mock-up** (second half of the page): https://claude.ai/artifact/UPFxxHFjraWsRcnEC748Bp. If it doesn't open, use this: 844×390; spines about 78 wide, 216–244 tall, standing on a plank at y≈306; Title button top left, fines top right, one wide "Continue: chapter N, <name>" button below the plank. Open book: left page has title, the rule in one sentence, lost chapters as torn-edge squares, "x of y torn pages found", Start; right page lists five chapters.

| Piece | Must have |
|---|---|
| Shelf | Seven spines in order: The Night Shift, The Sunken Stacks, The Horror, The Western, The Overgrown Conservatory, The Clockwork Archive, The Unwritten. States: finished (glow + tick), open (bookmark + "2 of 5"), locked (chains + padlock), not built (blank, dashed). Never colour alone |
| Open book | Chapter rows: cleared, new, locked, selected. Lost chapters: missing (torn outline + ?) and found |
| Covers and chapter pictures | Finished art for books 1 and 2 only. Night Shift: Front Desk, Children's Wing, Reference Section, Study Hall, Restricted Section, plus 5 lost. Sunken Stacks: Flooded Stacks, Tide Pools, Lantern Harbour, Floodgates, The Wreck, plus 3 lost. Take the other wings' names from `src/story.js`. Books 3–7: spine only, their covers come from other sessions |
| Torn page | The pickup on the floor (must stand out from coins and enemy pages), and the short "Lost chapter found" moment, in play and on the end screen |
| The Night Editor, boss of The Night Shift | A new boss that sleeps at the desk; noise wakes each of three phases. Poses: asleep, stirring, awake for each phase (angrier each time), 3 attack warnings, attacks, hit, back to sleep, defeated. About the size of today's boss |
| "Overdue 2.0" notice | One large notice on the title screen, shown once to returning players: seven books, noise, librarians, one plain line each, and one button to the bookshelf. Fits a landscape iPhone without scrolling, clear of the notch |

## Order
1. **Three looks, one page:** three clearly different directions (A, B, C) for The Night Editor, and three for the 2.0 notice, at phone size. The shelf's layout is already chosen, so show it once in its finished style. Publish it as a private artifact page with your recommendation and one line why. Send the planner the link and your picks, then **carry on with your picks without waiting**; the owner may change them later.
2. The modules. Start each file with a short contract: every function, its arguments, sizes, and what the game must supply.
3. **Preview page:** the shelf and open book tappable in every state, the boss with a button per pose, the torn page and the notice, plus a reduced-motion switch. Publish as a private artifact page. Save screenshots at 844×390, 667×331 and iPad, normal and squinted (blurred).

## Style rules
- Build on `src/toon.js` (thick ink outline, one shadow side, one highlight, big eyes). New art must look like the same cast.
- In play, red, orange and pink belong to enemies; the player's side never uses them.
- Drawn in code only, no image files. Pre-draw each sprite once and reuse it. State the sprite count and per-frame cost. Keep the full look: don't cut effects for speed without asking.
- Tap targets at least 44 px. Everything fits a landscape iPhone without scrolling and fills an iPad.
- The room lighting stays exactly as it is. Every attack needs a warning pose that reads at phone size.
- Reduced motion: every state is still readable with movement off.

## Tests
Unit tests: every draw function runs for every state without throwing on a stub canvas. `npm run codemap`, `npm test`, read your own diff. Full `npm run qa` once: nothing in the game should change yet. Look at your screenshots yourself and fix what doesn't read.

## Stop rule
Budget: 2 fix rounds or 240 min, whichever comes first. Hit it → stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short)
SHA; both page links; your picks and why; the contract; sprite count and draw cost; what is weakest; files touched.
