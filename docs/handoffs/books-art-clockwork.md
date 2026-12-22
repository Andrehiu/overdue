You are a coder session (art, drawn in code).
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books art, The Clockwork Archive (book 6)

Read CLAUDE.md and CODEMAP.md first; read only the lines you need. `src/art/conservatory.js` is the standard to match (contract, tells, cost notes, preview script). Also look at `src/toon.js`, `test/art-stub.mjs` and `src/art/shelf.js` (`registerArt`; take this book's spine colour from its list).
Branch `claude/art-clockwork` from `origin/claude/books-200`. Don't push to main or books-200, no PR, no version bump.
**Files you may touch:** new `src/art/clockwork.js`, new `test/art-clockwork.test.js`, new `scripts/art/clockwork-preview.mjs`, CODEMAP.md (generated). Nothing else in `src/`: another session connects your work to the game.

**The owner has already picked the designs. Match them closely:** Act IV on https://claude.ai/artifact/GnmZBGY3ncMqB4ncgJF8Ln (private to the owner's account; read it with the Artifact tool, its drawing code is in the page). So skip the three-looks page. If it doesn't open, use the descriptions below.

**The book:** every overdue minute is filed here, and the machine that counts them has started to resent it. Brass, steam and ticking. The floor turns: you, the enemies and your thrown books all ride the gears. Loud play speeds the gears up.

| Piece | Must have |
|---|---|
| **The Grandfather**, the boss | A grandfather clock as tall as the room, with an angry clock face. The pendulum, with its one eye, sweeps the floor; the moustache points to where it swings next. Poses: idle, moustache pointing (left, middle, right), sweep along an arc (pivot, length and angle as inputs), 2 more attack warnings and attacks of your choice that fit a clock, winding up between phases, hit, stopped (clearly "hit me now"), defeated |
| Tick | A stopwatch with legs. Jumps on your back and counts down from five; DASH throws it off, ideally into a crowd. Walk, crouch warning, jump, on your back with a big readable 5-4-3-2-1, thrown off, burst (radius as input), hit, defeated |
| Card Shark | Swims under the floorboards; only a fin of index cards shows, until it doesn't. Fin, circling, warning, leap and bite, beached and stuck, hit, defeated |
| Qwerty Crab | A typewriter crab. Types a row of bullets while it scuttles left, then "Ding!" and it slides back for the next line. Typing, Ding (drawn, so it works muted), slide, hit, defeated; plus its letter bullet |
| Cuckoo | Safe inside its clock on the wall. Only open to a hit while it shouts. Shut (clearly safe from hits), about to open, shouting (clearly "hit me now"), hit, defeated |
| Gears | Round floor plates, radius and angle as inputs. Which way and how fast each turns must read at a glance, also when standing still or with reduced motion. "About to change direction" and "speeding up because of noise" must be obvious. The edge of a gear is clear; it never looks like a wall, a hole or a pickup |
| The place | Floor, shelves, lamp colour, cover, spine and five chapter pictures: Clocking On, The Card Room, The Typing Pool, The Belfry, The Grandfather |

The hidden librarian comes later: skip.

## Style rules
- Thick ink outline, one shadow side, one highlight, big eyes: the same cast as `src/toon.js`.
- Red, orange and pink belong to enemies; gold is coins and trim. The owner's picture has a warm brown room with brass gears, so keep the brass dull and dark enough that enemies (red-orange) and coins (bright gold) stand out on it. Check this blurred. Floor, shelves, lamps and gears never use enemy colours.
- The place must not look like The Night Shift's brown library: rivets, metal plates, steam.
- Drawn in code only, no image files. Pre-draw each sprite once and reuse it. A turning gear is one sprite, rotated. State sprite count, memory and per-frame cost. Keep the full look: don't cut effects for speed without asking.
- Reads at 844×390 and 667×331 in a dark, lamp-lit room. The lighting stays exactly as it is. Eyes, gear edges and warnings must read far from any lamp.
- Every attack needs a warning pose that reads at phone size. Every sound (tick, ding, cuckoo, chime) needs something visible.
- Reduced motion: every state is still readable with movement off. Gears still turn if the rules turn them, because the player rides them; only decoration stops.
- Art never changes hitboxes, timing or behaviour. Reaches and radii are inputs.

## Order
`src/art/clockwork.js` first, starting with a short contract: each draw function, its arguments, sizes, the states the game must supply, and what must be drawn after `renderLights()`. Push after every finished monster, so nothing is lost if you are cut off. Then the **preview page**: every pose on a button, a room with gears turning and the librarian riding one, at phone size, with a reduced-motion switch, next to the owner's original designs. Publish as a private artifact page. `--shots` saves screenshots, normal and squinted (blurred); keep a run under 2 minutes.

## Tests
Unit test: every draw function runs for every state without throwing on a stub canvas; floor contrast as in `test/art-conservatory.test.js`. `npm run codemap`, `npm test`, read your own diff. Full `npm run qa` once: nothing in the game should change yet. Look at your screenshots yourself and fix what doesn't read.

## Stop rule
Budget: 2 fix rounds or 240 min, whichever comes first. Hit it → stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short)
SHA; the page link; where you departed from the owner's designs and why; the contract in short; sprite count, memory and draw cost; what is weakest; files touched.
