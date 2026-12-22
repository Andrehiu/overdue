You are a coder session (art, drawn in code).
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books art, two new librarians (the Cat and the Janitor) and the "who works tonight" screen

Read CLAUDE.md and CODEMAP.md first; read only the lines you need. Look at `src/toon.js`, how today's librarian is drawn (`drawCourier` and its poses), `src/art/looks.js` (level 3 costumes are drawn around the librarian), and `src/art/horror.js` (the standard to match: contract, cost notes, preview script).
Branch `claude/art-librarians-1` from `origin/claude/books-200`. Don't push to main or books-200, no PR, no version bump.
**Files you may touch:** new `src/art/librarians.js`, new `test/art-librarians.test.js`, new `scripts/art/librarians-preview.mjs`, CODEMAP.md (generated). Nothing else in `src/`, no change to `index.html` or `game.css`: another session connects your work. Put any CSS in your own module and list it in the contract.

**What it's for:** story mode becomes seven books, and most books hide a librarian to rescue and then play as. These are the first two. Each must play differently within one room, and the picture has to say how.

| Piece | Must have |
|---|---|
| **The Cat** | A cat who works here. 3 hearts, very fast, and hisses (a short burst around it that scares enemies back). Poses: idle, run, throw, DASH, hiss (wind-up, then burst), SHHH!, hurt, down, cheering. Must not be mistaken for the Library Cat, the small helper cat that a perk already adds: they can be on screen together |
| **The Janitor** | Mops up enemy pages from the floor and air, then hurls them back. Poses: idle, walk, mop sweep, bucket at 4 fill levels (empty to full), hurl, DASH, SHHH!, hurt, down, cheering. Show the sweep's reach and how full the bucket is at a glance |
| Locked and rescue poses | For each: trapped (waiting to be rescued in a room), freed, and a dark outline with "?" for the choice screen |
| "Who works tonight" screen | One screen before a run: today's librarian, the Cat, the Janitor and four empty places for later. Shows the picture, name, hearts, and one plain line on what's different. States: selected, available, not found yet (say which book hides them). Never colour alone |

## Order
1. **Three looks, one page:** three clearly different directions (A, B, C) for the Cat and three for the Janitor, moving, at phone size, lit and dim, next to today's librarian. Publish as a private artifact page with your recommendation and one line why. Send the planner the link and your picks, then **carry on with your picks without waiting**; the owner may change them later.
2. `src/art/librarians.js`. Start the file with a short contract: each draw function, its arguments, sizes, the states the game must supply, and what must be drawn after `renderLights()`.
3. **Preview page:** every pose on a button, the choice screen tappable in every state, and a reduced-motion switch. Publish as a private artifact page. `--shots` saves screenshots at 844×390, 667×331 and iPad, normal and squinted (blurred).

## Must fit the game
- Take the same inputs as `drawCourier` where you can (player, pose, time, motion), so the game can swap one for another.
- The hitbox stays the same size as today's. The drawing must not look much bigger than it.
- The level 3 costumes in `src/art/looks.js` (Ink, Zap, Crit) must sit properly on both. Show all six combinations in the preview, and say what offset or scale each needs. Don't edit `looks.js`.
- The player must be the easiest thing to find in a busy room, as now.

## Style rules
- Thick ink outline, one shadow side, one highlight, big eyes: the same cast as `src/toon.js`.
- Red, orange and pink belong to enemies. These are the player's side: never use them (so no ginger cat, no pink nose).
- Drawn in code only, no image files. Pre-draw each sprite once and reuse it. State the sprite count and per-frame cost. Keep the full look: don't cut effects for speed without asking.
- Tap targets at least 44 px. The screen fits a landscape iPhone without scrolling, clear of the notch, and fills an iPad.
- The lighting stays exactly as it is. Reduced motion: every state is still readable with movement off.
- Art never changes hitboxes, timing or behaviour.

## Tests
Unit test: every draw function runs for every state without throwing on a stub canvas; no enemy hue in the colours; floor contrast as in `test/art-horror.test.js`. `npm run codemap`, `npm test`, read your own diff. Full `npm run qa` once: nothing in the game should change yet. Look at your screenshots yourself and fix what doesn't read.

## Stop rule
Budget: 2 fix rounds or 210 min, whichever comes first. Hit it → stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short)
SHA; both page links; your picks and why; the contract; costume offsets; sprite count and draw cost; what is weakest; files touched.
