# Roadmap after the books (owner, 23 Dec 2026: "Make a product roadmap and do as much work as we can first")

**Rules.** 2.0 always goes first. Later releases are built on `claude/next-210` and its own feature branches, never merged into `claude/books-200`. Each release still needs the owner's own "ship". This replaces "don't start anything after v2.0.0 until it is live" (books.md, to-8.5.md); the rest of those files stands.
**24 Dec, 12:50 SGT, owner: 2.1 launches as part of 2.0.0.** So its balance and polish happen now; the rule in the next line starts at 2.2.
**Risk we accept:** 2.1 and later are built before real players have tried 2.0. So: every feature is its own branch and can be dropped alone; no final balance and no polish round on them until 2.0's player notes are in; player fixes (2.0.x) always overtake.

| Release | Promise to the player | What is in it | Can start now |
|---|---|---|---|
| **2.0** Seven books | Seven stories, each with its own rule | All of books.md and to-8.5.md, plus common monsters dressed per book and boss names that fit (owner, 23 Dec) | running |
| **2.0.x** Fixes | It just works | Crashes, lost saves, unfair deaths; then chapters real players find too hard or easy; then readability | after 2.0 |
| **2.1** Every book plays its own way | You do something different in every book | One special room per book (chapters 2 and 4, replaces a normal room), music per book, entrances for chapter bosses, a better last hit of a room, The Harbourmaster redrawn, a prop of their own for every chapter boss (owner, 24 Dec) | yes |
| **2.2** The library | Your fines rebuild a place | Five rooms to restore: Café, Map room, Bindery, Notice board, Gallery (books.md); something to buy after book 3 | yes; prices need the owner's OK |
| **2.3** Second Masterworks | The same perk, a different ending | 12 second Masterworks (books.md), chosen in the Bindery; different, not stronger (within 7 points) | rules yes |
| **2.4** Final Notices | A reason to replay | Harsh rules for bigger payouts and a gold spine (books.md); endless that ends (needs the owner's yes: changes "endless stays as it was") | after 2.3 |
| Later, not planned | | Using the room as a weapon, more room events, checkpoint at room 5, kit levels (on hold) | no |

**Dropped:** "a choice between two doors": the game has it (src/doors.js: Rare Books, Break Room, Mystery Shelf).
**Order changed:** books.md had the library as 2.1. Special rooms go first because sameness is the biggest gap (critics 6-6.5, planner); the library is information and convenience.

## Lighter floors (2.1, planner's proposal, owner saw it as option C on 24 Dec, not decided)
After 2.0's darkness of 0.5: floors about 1.7x lighter bring nearly black from 9-42% to 5-24%. Needs every monster, boss and marker colour checked against its floor again, so do it with the boss colours.

## Boss looks (2.1, owner 24 Dec: "add both to the 2.1 plan")
- **Colours (owner, 24 Dec: option A):** the other 14 bosses take their book's colour (sheet of 121e2d0; Old Inkmaw kelp green); small monsters, warnings and shots stay red. Task: `docs/handoffs/2.1.0-boss-colours.md`. The Harbourmaster and the 27 props below are done (1fcd460 on `claude/authors-art`).
- **The Harbourmaster redrawn** in the style of the other bosses. Same fight, same hitbox, same timings, same name. Owner picked look A (the folded paper boat, 24 Dec), but in blue: "the boss should match the room theme", here Lantern Harbour. Owner picked A3 (24 Dec): blue hull, red stripe, blue and cream sails. He is the only exception to "enemies are red, pink or orange"; his warnings stay red.
- **A prop for each of the 27 chapter authors** (chapters 1 to 4), so the same design isn't met four times: e.g. a night cap for Auntie Bedtime. It fits the name and book title in src/boss-names.js, changes the outline, and hides neither the eye, the warnings nor the hitbox. Drawing only, cached like the bodies, inside the speed budget.

## The seven special rooms (2.1)
Movement only, one thumb. Failing never ends the run and never costs a heart by itself: the room just goes on as a normal room with normal fines. Success: a better pick or bonus fines. 45-75 seconds. Chapter 4's is the harder version.

| Book | Room | What you do |
|---|---|---|
| Night Shift | Closing time | Pick up four returned books and walk each to its glowing gap on the shelves |
| Sunken Stacks | Bail out | Hold three valves for 3 s each while the water rises |
| Horror | Don't wake it | Cross the dark room by three candles; you hold your throws; every loud thing wakes something |
| Western | The train robbery | A train rolls through; break three couplings before it leaves |
| Conservatory | Prune the heart | Cut three buds of one big root while its vines grow |
| Clockwork | Stop the clock | Ride the gears to three brakes before the hour strikes |
| The Unwritten | Finish the sentence | Walk over the letters in order; the floor is written as you go |

## What fines can buy (owner, 24 Dec after the launch: "We also need to think about what people can do with fines"; brainstorm, nothing decided)
Today: Renovations 5,186 + kits 1,370 = 6,556 in all. Clearing the chapters of books 2-4 once pays 1,987 + 2,670 + 3,224 = 7,881 in room fines alone, so the shop is empty around book 4 of 7.
Ideas shown: library (built, claude/next-library 35e929c), looks, throwing styles, second Masterworks, Final Notices, a tip jar in a shift, a bet before a chapter, pets, a page scout for lost chapters, one-shift snacks. Planner's pick: library with looks in the Gallery, then Final Notices; no more permanent power.

Pictures for the owner (24 Dec, on "show me pictures of the library and looks first"): `docs/mockups/library-looks/` (drawn with src/toon.js; not game code). Price sketch: library at half price 11,600 + looks 9,000 (5 outfits 5,700, 5 covers 3,300) = 20,600 fines. Watch: dark covers (Starry sky) need the pale rim in dark rooms; no red or gold covers (danger, coins).
