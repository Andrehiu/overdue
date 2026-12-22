You are a coder session (art, drawn in code).
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books art, The Horror and The Quiet One

Read CLAUDE.md and CODEMAP.md first; read only the lines you need. See how a theme sets floor, shelves and lamp colour (`src/themes.js`, `src/props.js`) and how enemies and the boss are drawn (`src/enemy-art.js`, `src/toon.js`).
Branch `claude/art-horror` from `origin/claude/books-200`. Don't push to main or books-200, no PR, no version bump.
**Files you may touch:** new `src/art/horror.js`, new `test/art-horror.test.js`, new `scripts/art/horror-preview.mjs` (or .html), CODEMAP.md (generated). Nothing else in `src/`: another session connects your work to the game.

**The book:** The Horror is book 3. One creature hunts you by sound and can't be killed. Tone: a spooky storybook, tense and a little funny, no gore. Friends of all ages play it.

| Who | What it is | Poses it needs |
|---|---|---|
| **The Quiet One** (owner's choice) | A former librarian with no mouth, who had your job before you. Tall, slow, calm, wrong. The star of the book: spend the most time here | wander, stop and listen, notice (clear warning), hunt, reach/strike warning, strike, lose the trail, rush to a sound. Never defeated: a "driven back" pose instead. Plus inked footprints that fade |
| Squeaker | A wind-up toy left on the floor. It squeals when stepped on or hit, and gives you away | idle, wobble warning, squeal, wound down, broken |
| Long Arm | A sleeve that reaches out of a gap in the shelves | hidden (fingers just showing), warning, grab, hit, defeated |
| Whisperer | A floating mouth: the one The Quiet One lost. It gets louder the longer it lives | idle, filling up in 3 readable steps, shout, hit, defeated |
| Mort Script, the boss | The author of the book. Thrown books can't hurt him; only The Quiet One can. A theatrical horror writer | idle, 3 attack warnings, attacks, untouched by a book, frightened by The Quiet One, hit, defeated |

Skip the hidden librarian (the Archivist): a later session draws them.
Also: floor, shelves and lamp colour as theme values; the book's cover and spine (spine about 78×216 on an 844×390 shelf, colour near #54408a); five chapter pictures: Lights Low, The Children's Corner, The Long Corridor, The Bait, The Author.
**Sound off must be enough:** the player has to track The Quiet One by eye. Draw a lamp-flicker cue (a small effect at each lamp along its path, on top of the existing lighting, which you must not change) and the ink footprints.

## Order
1. **Three looks, one page.** Three clearly different directions (A, B, C) for The Quiet One plus one other monster and a room corner, moving, at phone size, lit and dim. Publish it as a private artifact page with your recommendation and one line why. Send the planner the link and your pick, then **carry on with your pick without waiting**; the owner may change it later.
2. **`src/art/horror.js`** with everything above. Start the file with a short contract: each draw function, its arguments (state, time, facing, radius), sizes, and which states the game must supply.
3. **Preview page:** everything moving at phone size, every pose reachable by a button, reduced-motion switch. Publish as a private artifact page. Save screenshots at normal size and squinted (blurred).

## Style rules
- Build on `src/toon.js` (thick ink outline, one shadow side, one highlight, big eyes). Read it and `src/enemy-art.js` first and match them: new art must look like the same cast.
- Red, orange and pink belong to enemies. The player's side never uses them.
- Drawn in code only, no image files. Pre-draw each sprite once into the toon cache and reuse it: per frame only `drawImage` and tiny shapes. State the sprite count and per-frame cost.
- Must read at phone size (iPhone landscape, 844×390 and 667×331) against the dark, lamp-lit room. The lighting stays exactly as it is.
- Reduced motion: every state is still readable with movement off.
- Art never changes hitboxes, timing or behaviour.
- Every attack needs a warning pose that reads at phone size.
- Enemies must stand out from the dark floor: `test/readability.test.js` shows how the game measures it. Aim for the same margin.

## Tests
Unit test: every draw function runs for every state without throwing on a stub canvas. `npm run codemap`, `npm test`, read your own diff. Full `npm run qa` once: nothing in the game should change yet. Look at your screenshots yourself and fix what doesn't read.

## Stop rule
Budget: 2 fix rounds or 240 min, whichever comes first. Hit it → stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short)
SHA; both page links; your pick and why; the contract; sprite count and draw cost; what is weakest; files touched.
