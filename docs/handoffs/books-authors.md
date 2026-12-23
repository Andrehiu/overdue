You are a coder session for OVERDUE! Follow CLAUDE.md. Base `claude/next-210` (v2.1 work; NOT claude/books-200, which is 2.0 being finished). Never touch main, no PR, no version bump, start no sessions. Commits: no personal data.

# 2.1: seven kinds of rogue author

In 27 of 35 chapters the boss is the same floating open book (`author` in src/bosses.js, `drawBoss` in src/render.js). Critics score the seven final bosses 9 and these 4. The Ghostwriter "wrote every author you beat", so they stay books, but each story gets its own binding and one attack that uses the book's own rule. Final bosses (chapter 5), the Harbourmaster and **endless are untouched: endless keeps the plain `author`, its replay must stay identical.** Lost chapters use their book's author too.

| kind | Binding | New attack, in place of the spiral phase (phase 2) and mixed into phase 3 | How to dodge |
|---|---|---|---|
| `author-night` | library-card pocket, date stamp on a ribbon | Stamps DUE where you stand: three in a row, 0.45 s apart; the circles are wider at Rowdy and Riot | keep moving |
| `author-sunken` | swollen, barnacles, dripping bookmark | Dives into the water (can't be hit, a wake shows where it swims), comes up beside you with a splash ring; needs wet floor, else a puddle of its own | stand on dry floor |
| `author-horror` | black, stitched shut, one eye | Closes: only its eye shows for 1.2 s, then snaps where you last made noise (throws and dashes count; SHHH! fools it) | be quiet, move off |
| `author-western` | leather, holster, star | Three quick shots down a line drawn on the floor; shelves stop them | cover |
| `author-green` | overgrown, flowers between pages | Roots itself, three vine lines grow to you; cutting one stuns it for 1.5 s | shoot a vine |
| `author-clock` | brass, wind-up key, ticking hand | Winds up (key turns, 0.9 s), then rides round the room carried by the gears' direction, leaving pages at each quarter | cross against the turn |
| `author-draft` | sketch lines, no cover, erased corner | Rubs out the floor in a ring round itself (existing ink rules, never under the player without warning), redrawn after 3 s | step in or out in time |

**Fairness:** warning at least 0.6 s, always the same floor-mark language as today's bosses; no hit without a drawn warning; never two warnings from the author at once; in the phase change he does nothing; pages per ring at most 17. No more than two adds at a time. The attack must also work in the smallest room and with every room shape.
**Same strength:** health and fan/charge stay; win rates of the chapters stay within 8 points of docs/plans/books.md targets (a later session tunes).

## The seam between rules and art
- Rules: one pure, seeded state machine per kind, `src/authors/<kind>.js` (no drawing, no Math.random, unit tests), registered through `addBoss('<kind>', …)` in `src/boss-authors.js`; `bossKind()` picks it in story from the wing's book (src/books.js); keep `author` for endless and as fallback.
- State the art reads, on `e.au`: `{ kind, move: 'idle'|'tell'|'act'|'rest', k: 0..1 (progress of that move), t, marks: [{ type, x, y, r | x2, y2, w, k }] , under: bool, stun: 0..1 }`. Everything the player must see is in `marks`.
- Art: `src/art/authors.js` exports `drawAuthor(ctx, e, env)` (origin at the boss's centre, faces the player, size as today's book, about 100x75 px, hit flash as a tint, not solid white) and `drawAuthorMarks(ctx, e, env)` (floor, room coordinates, called from the boss's `tell`). Cached sprites with at most a few live strokes; no shadowBlur, no per-frame canvases; drawing time not above today's book by more than 0.3 ms on the test machine.
- Until art lands, rules sessions draw today's book plus plain marks; the art session uses a fake `e.au`. The planner joins them.

| Session | Branch | Job |
|---|---|---|
| Rules 1 (Sonnet) | `claude/authors-rules-1` | the seam (`boss-authors.js`, `bossKind`), then night, sunken, horror, western |
| Rules 2 (Sonnet) | `claude/authors-rules-2` | green, clock, draft (write them against the seam above; the planner joins the registry) |
| Art (Opus) | `claude/authors-art` | seven bindings, their moves and floor marks |

**Rules sessions, done when:** unit tests per attack (fair warning, dodge exists from every point of the room for a player at normal speed, ends cleanly if the boss dies, phase changes or the room is left); a bot fight against each in a real room with no error; endless replay identical; npm test, codemap; a filmstrip looked at by you. Rules 1 also gives `?debug=1` a way to start any kind in any room (`__overdue.startAuthor(kind, wing, room)`).
**Art session, done when:** a page `docs/plans/previews/authors.html` shows all seven: idle, tell, act, stunned/hurt, death, at true size and 3x, in their own dark room; each recognisable by silhouette alone at 844x390. The bar is Old Inkmaw and The Ghostwriter. Drawn for good (no A/B/C), with a short list of anything you'd ask the owner.
Budget 120 minutes each. Report to "@parent" (max 250 words): SHA, what was cut, what wasn't checked.
