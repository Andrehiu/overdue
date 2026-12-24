# Overdue books: release plan and planner handover

Copied 22 Dec 2026 (updated 09:55 SGT) from the owner's plan: https://claude.ai/artifact/SfgvoPbxLRAcP8tEb7CEGQ (the owner's page wins if it changes).


Overdue’s story mode becomes seven books of five chapters, shipped as **one big release, v2.0.0**. The planner builds it in 17 stages without daily input from the owner. It needs one staged refactor, not a rewrite from scratch.

**Owner’s decision, 22 December:** test only once everything is finished, then ship it all at once. This includes the noise work already under way. Stages don’t get their own tester, phone check or “ship”. This overrides the noise handover where it asks for those.

**Book order, chosen by the owner:** The Night Shift, The Sunken Stacks, The Horror, The Western, The Overgrown Conservatory, The Clockwork Archive, The Unwritten.

## Added by the owner after the plan was written

- **23 Dec: slow moments that show the shooting art (B).** Fights keep their speed. The art is shown on the perk card (slow loop), when a perk reaches 3/3 (longer costume moment with one slow throw), and on the last hit of a room or boss (about 0.5 s of slow motion). Brief: `docs/handoffs/books-look-moments.md`; build it after stages 4 to 8 are merged.
- **22 Dec: The Western, a clean draw clears the room.** Every enemy on the screen is beaten, one shot each in quick succession (“fan the hammer”); bosses survive. Explain the duel in simpler words: “When the bell rings, watch his hand. Tap DRAW when it drops to clear the room.”
- **22 Dec: five chapters per book, 9 rooms per chapter in books 3 to 7** (elite in room 5, boss in room 9, like The Sunken Stacks). The Night Shift keeps 7 rooms, The Sunken Stacks 9. The other 8 wings stay as lost chapters.
- **22 Dec: no new drawing engine for now.** Stick with the books, plus every speed-up that keeps effects and art. Planner's check: compare the preview with the live game on the owner's phone after stage 5, and build the engine (`books-speed.md`, option B) only if it is clearly slower.
- **22 Dec: same-look speed work is part of 2.0.** The live game slows slightly at peak on the owner's iPhone Duo. No graphics may be lost: no quality tiers, no trimming. It runs in the integration lane after stage 2, before stage 3 (brief: `docs/plans/books-speed.md`). This replaces "do nothing unless the owner says it lags".
- **22 Dec, The Western:** monsters stop arriving during a duel. After a clean draw everything on screen is cleared, there is a brief respite, then monsters come again.
- **22 Dec 19:35, latest: up to 4 sessions at once**, art included, until the owner says otherwise.
- **22 Dec: two small fixes go into stage 4:** long names no longer cut off in the room label (limit is 18 characters, "The Restricted Section" has 22), and the Codex pop-up moves off the game-over heading.
- **22 Dec: marked as v2.0, with a bigger notice on the title screen.** The title shows v2.0. Returning players see one large "Overdue 2.0" notice on the title screen the first time they open it: the shelf of seven books, noise and librarians, each in one plain line, and one button to the bookshelf. It shows once and fits a landscape iPhone without scrolling. New players skip the notice. (Owner, 24 Dec: they no longer skip the shelf.)
  - It replaces the small what's-new cards of stages 1 to 17 (1.32's noise card included): players jump from 1.31 to 2.0, so they get one notice.
  - Drawn by the bookshelf art session in wave 2 (three looks, one pick). Built in stage 4, final words after stage 17.
  - The installed app's icon and name stay as they are, because changing them makes everyone add the game again.

## Planner: start here

1. Read `CLAUDE.md`, `docs/planner.md` and `ROADMAP.md` in `Andrehiu/overdue`. `main` is v1.31.0 (e98fd68), and the current roadmap is on the planner branch.
2. Copy this plan into `docs/plans/books.md` on your planner branch, so later planner sessions can find it. Record the decisions in `ROADMAP.md`.
3. Start Wave 1 below. Its first stage already has a full brief: [Overdue build handover: noise and instant Masterworks](https://claude.ai/artifact/UQnCSB8YH5F3ikrbBGsJJm).
4. Take chapter, monster and boss details from [Overdue: game direction for the planner](https://claude.ai/artifact/U7tA2yqedMo8jKehBGsx5L). Where the two differ on order or process, this plan wins.

## Working without the owner

The planner decides everything except the short list below, and never sits idle waiting for an answer.

**The owner has decided:**

- At most **2** coders at once, art sessions included, until the owner says otherwise. Testers don’t count.
- Art is made in **Opus** sessions. Code stays on Sonnet.
- Nothing goes live without the owner’s “ship”.

**The planner decides alone:** version numbers, how to split work, names and wording, monster behaviour, tuning within the targets, bug fixes, and dropping an item that isn’t good enough.

**Ask the owner only for:**

- One “ship” at the end, after the final test, with screenshots, bot numbers and one phone-check list.
- A change to a product rule, a price, or an existing saved-data key.
- Deleting anything of theirs, including branches.

**While waiting for an answer:**

- Carry on with the default you recommended, and note it in the status file.
- If only the answer can unblock a task, park that task and start another.

**Several coders without clashes:**

- Only **one** session at a time edits `src/main.js`, `src/render.js`, `src/screens.js` or `src/story.js`. Call it the integration lane.
- The other sessions create new files with their own tests, then stop. The integration lane connects them. `src/tide.js` and `src/harbour.js` already work this way.
- Each handoff lists the files its session may touch.
- Running coders in parallel on the same files cost a rebase and a second test in v1.17.1 and v1.18.0.

## Running all day

The owner wants to leave this alone for a whole day. A foreman session, woken every 2 hours, keeps one planner alive, and the planner starts everyone else. Each new planner is started by the foreman, never by the previous planner, so the session depth limit that stopped planning 9 isn’t reached.

| Role | Started by | Does | Never does |
| --- | --- | --- | --- |
| Foreman | Already set up as “Overdue · foreman” | Checks the planner, nudges it if it stalls, starts a replacement if it is worn out | Plans, codes, pushes, ships or deletes |
| Planner (one only) | The foreman, or the owner | Runs this plan, starts and reviews sessions, keeps the status file | Edits game code, ships without “ship” |
| Coders and artists (up to 2) | The planner | One task each, then report | Start other sessions |
| Tester | The planner | Tests the whole rework at the end | Changes game code |

### The planner’s loop

1. When a session reports, review it at once, then start the next task that is ready.
2. Keep one scheduled fallback check for the longest-running session, so a lost report can’t stop the day.
3. After every change, update `docs/plans/books-status.md` on the planner branch and push it. Update the owner's dashboard in the same turn (how: top of the status file).
4. Before ending a turn, check that something is running, a check is scheduled, or the status says why not.

### The status file

It is how a new planner takes over without reading old chats. Keep it under 60 lines:

- **State:** RUNNING, WAITING FOR OWNER, HANDOVER or PAUSED
- The planner’s session id and branch
- Each running session: id, task, branch and files
- Stages merged so far, out of 17, and the shared branch’s latest commit
- The next three tasks
- Questions for the owner, each with the default being used meanwhile

### Changing planners

Hand over when the planner’s context passes about 300,000 tokens, or at session depth 6 of 8. Finish the current review, set the state to HANDOVER and push. The foreman starts the next planner within 2 hours. Running coders are told the new planner’s id.

### Trying builds before they ship

Keep one private page called “Overdue preview” with the newest tested build. Update the same page each time. Its saves are separate from the live game, and it is never shared.

### When to stop by itself

- All 17 stages and the final test are done: set WAITING FOR OWNER and ask to “ship”.
- The same task has failed twice: park it and move to another.
- Every remaining task is parked: set WAITING FOR OWNER and say what is needed.
- Usage limits are reached: resume at the next foreman check.

### Messages to the owner

Send one update a day at about 20:30 Singapore time, in 10 lines or fewer: stages finished out of 17, what was added, the preview link, and any question answerable by letter. Trying the preview is optional, and work never waits for it. If the owner does send feedback, handle it before starting the next stage. Interrupt only if the live game is broken. The owner can reply “pause” or “resume” at any time.

## What has to be rewritten

Movement, throwing, perks, doors, fines, room layouts and the QA tools can stay. The part that doesn’t fit books is story mode’s assumption of one long line of wings.

| Today | Needed | Where |
| --- | --- | --- |
| Difficulty comes from a wing’s place in the list | A difficulty tier stored on each chapter. Existing wings keep tier = wing number − 1, so their numbers don’t change | `difficulty()` in `src/story.js` |
| Clearing wing N opens wing N + 1 | Each book has its own chapter list and unlock rules | `recordRun()` in `src/meta.js` |
| Rules check for act 1 or act 2 | Rooms per chapter, budget and theme are set per book | `src/story.js`, `src/themes.js` |
| Special rules are wired in by hand, such as the tide and the Harbourmaster | One set of hooks a mechanic can use: room start, step, kill, noise change, SHHH!, draw, room end | `src/main.js`, `src/render.js` |
| Enemy and boss behaviour sits in `main.js` (2,575 lines) | Moved into its own files, so new monsters don’t all edit one file | `updateEnemies()`, `bossAI()` |
| The wing map | The bookshelf, a chapter page per book, torn pages and lost chapters | `src/screens.js` |

### Saved data

- Never renumber the 18 wings. New chapters are added after 18, and books hold lists of those numbers.
- Store torn pages, rescued librarians and book progress in **new, optional** fields of `overdue.progress.v1`. `normalizeProgress()` must fill them in for old saves.
- Nobody loses access. Any wing a player has opened stays open, as a main or lost chapter.
- Finishing wing 10 already opens The Sunken Stacks. The planner decides how an old save that finished wing 18 opens The Horror, and tests it.
- Test with real old saves: new player, mid Act I, wing 10 cleared, all 18 cleared, and a backup code from before the change.

### Proof that the refactor is safe

Stage 2 changes nothing a player can see. Before touching the code, record every wing’s rooms, spawns, difficulty and fines for fixed seeds. The new code must produce identical results, in story and endless.

## Build stages, one release

These are build stages, not separate releases. Each builds on the one before, and only the finished v2.0.0 reaches players. The version column is a label for branches and handoffs.

**One shared branch:** finished stages merge into `claude/books-200`. `main` stays at the live game, so an urgent fix can still go out with the owner’s “ship”. Merge any such fix into the shared branch the same day.

**Every stage, before it merges:** the coder runs `npm test` and one full `npm run qa`, and the planner reads the change and opens the screenshots. This is automatic checking, not a test round. It stops a break in stage 2 from surfacing in stage 17.

**The final test, once all 17 stages are in:**

1. Testers cover every chapter muted, old saves, endless, and slow phones, split between them.
2. The bot plays all 35 chapters, followed by one balance pass.
3. Coders fix what was found, and testers re-check only those fixes.
4. The owner gets the preview, one numbered phone list of at most 15 items, and is asked to “ship”.

| # | Version | Players get | Done when |
| --- | --- | --- | --- |
| 1 | 1.32 | Noise and instant Masterworks | Its own brief is met |
| 2 | 1.33 | Nothing visible: the refactor above | Fixed-seed results are identical, and old saves load |
| 3 | 1.34 | New looks for Ink, Zap and Crit | The build can be named from a screenshot |
| 4 | 1.35 | The bookshelf, The Night Shift, torn pages | Old saves keep everything, and a new player reaches chapter 2 without help |
| 5 | 1.36 | The Sunken Stacks, with the tide in every chapter | Loud play visibly raises the water |
| 6 | 1.37 | Playable librarians: the Cat and the Janitor | Each plays differently within one room |
| 7 | 1.38 | The Horror, chapters 1–2 | The Quiet One can be tracked and avoided with the sound off |
| 8 | 1.39 | The Horror, chapters 3–5, the boss and the Archivist | Luring the monster is a real tactic |
| 9 | 1.40 | The Western, chapters 1–2 | The duel is clear and fair with the sound off |
| 10 | 1.41 | The Western, chapters 3–5, the boss and the Deputy | Bluffs feel fair |
| 11 | 1.42 | New looks for the other 9 perks | Same check as stage 3 |
| 12–13 | 1.43–1.44 | The Overgrown Conservatory, in two halves | Vines never need manual aiming |
| 14–15 | 1.45–1.46 | The Clockwork Archive, in two halves | Riding the gears never feels like lost control |
| 16–17 | 1.47–1.48 | The Unwritten, in two halves | The Ghostwriter reveal lands |
| 18+ | later | Second Masterworks, the library and Final Notices, then The Long Night and fusions | See “After v2.0.0” |

After stages 5, 10 and 17, run the decision review in `docs/planner.md`.

### Night Shift and Sunken Stacks chapters

These are starting picks, chosen to rise steadily and keep the most distinct wings. The planner may swap them after a bot check.

| Book | Main chapters (wing number) | Lost chapters | Final boss |
| --- | --- | --- | --- |
| The Night Shift | Front Desk (1), Children’s Wing (2), Reference Section (4), Study Hall (7), Restricted Section (10) | 3, 5, 6, 8, 9 | The Night Editor (new): sleeps, and noise wakes each phase |
| The Sunken Stacks | Flooded Stacks (11), Tide Pools (13), Lantern Harbour (15), Floodgates (17), The Wreck (18) | 12, 14, 16 | Old Inkmaw, the giant eel already parked for the Act II finale. The Harbourmaster stays in 15 |

Skipping wings makes bigger jumps, for example from wing 4 to wing 7. Check each jump with the bot, and ease the later chapter only if the difficulty rule still holds.

### Who works on what

Start a wave when its integration stage is ready to begin. Each column is a separate session.

| Wave | Integration lane (Sonnet) | New modules (Sonnet) | Art 1 (Opus) | Art 2 (Opus) |
| --- | --- | --- | --- | --- |
| 1 | Stage 1, noise | Fixed-seed recordings, book lists and save upgrade, in new files | Ink, Zap and Crit looks | The Quiet One and The Horror |
| 2 | Stage 2, refactor | The Quiet One’s hunting rules | Bookshelf, torn pages, The Night Editor | Old Inkmaw and tide art |
| 3 | Stage 3, looks, plus gold hearts | Librarian rules | The Cat and the Janitor | The Western |
| 4 | Stage 4, shelf and Night Shift | Duel rules and the bell | The other 9 perk looks | Conservatory |
| 5 | Stage 5, Sunken Stacks | Vine rules | The Archivist and the Deputy | Clockwork Archive |
| 6 | Stage 6, librarians | Gear rules | Fixes from review | The Unwritten |
| 7 onward | Stages 7 to 17, one at a time | Drawn-room rules, then boss rules | Fixes from review | Fixes from review |

If a mechanic’s rules turn out wrong in the final test, change the module, not the integration code.

## Menus for the books

The owner confirmed the books need new menu designs. The shelf below is chosen; draw the finished version during stages 1 to 3, ready for stage 4.

| Screen | Today | With books |
| --- | --- | --- |
| Title | “Story: the library wings” | Opens the bookshelf, with a one-tap Continue to the next chapter |
| Bookshelf (new) | Act pages with arrows | Seven spines: finished ones glow, locked ones are chained, and unbuilt ones stay blank |
| Open book (new) | Grid of 10 wings and a detail panel | Five chapters, lost chapters as torn edges, the mechanic in one sentence, best result and Start |
| Lost chapter found (new) | None | A short moment when a torn page is picked up, and again on the end screen |
| Librarian choice (new) | None | Pick who works tonight, from stage 6 |
| End of run | “Next wing” | “Next chapter”. Finishing chapter 5 closes the book and opens the next |
| Pause and room banner | Wing and room | Book, chapter and room |
| Codex | Perks and combos found | Adds monsters by book, torn pages and librarians |

Renovations, the Book Bag, perk cards and doors keep their layouts.

**Rules for the design:**

- From the title, a returning player starts the next chapter in at most two taps (Continue: one).
- Everything fits a landscape iPhone without scrolling, clear of the notch, and fills an iPad.
- State is never shown by colour alone: locked, new, cleared and lost each have their own shape or mark.
- Everybody sees the shelf first (owner, 24 Dec): title, shelf, book, play. A new player sees one open book, six chained ones, and the "Next" tag on The Night Shift; Start is inside the book.
- **One word per thing (owner, 24 Dec: "standardise how we use words across the whole game"):** Book = one of the seven stories; Chapter = one of its five parts (owner confirmed over "stage"); Room = one fight in a chapter; Wave = one round, endless only; Shift = one attempt. Never wing, stage, act or run in player texts; names such as Children's Wing stay.
- **More words (planner audit, 24 Dec, on the owner's ask):** Combo = a pair of perks; streak = the kill chain; enemies (not monsters, creatures); boss (Rogue Author is only the endless tome); fines (not coins); throw speed; crit; SHHH! with the mark; choose (not pick); "not again this shift" for Banish.
- **Continue is only on the title (owner, 24 Dec, option A).** Beside it "Choose a book"; the shelf has no main button, only "Tap a book to see its chapters" and a "Next" tag.
- Back sits at the top left in every menu, where the shelf has "Title", and stays there while the page scrolls (owner, 24 Dec).
- The Hall of Fame and endless mode stay easy to reach from the title.

**Main menu, chosen by the owner:** the Shelf. Seven spines stand on a lamp-lit shelf, and tapping one opens it to its chapters. A tappable mock-up of the shelf and the open book is in [Overdue hearts and bookshelf](https://claude.ai/artifact/UPFxxHFjraWsRcnEC748Bp). Follow its layout; the finished art comes from the Opus session.

### Hearts on screen

**Chosen by the owner: option A, gold hearts**, shown in the same mock-up.

- Never more than 5 hearts on screen, in one row. Every 5 extra max hearts add a colour: pink, gold, teal, then purple.
- The top colour is lost first. A heart that lost its top colour keeps a coloured edge, so the player can see what can be healed.
- Gold and higher hearts also carry a small white heart inside, so colour is never the only sign.
- Past 20 max hearts, show a “+” after the row.
- The first time a heart turns gold, show one tip: “Gold hearts are extra. You lose them first.”
- Only the display changes. Health, healing and damage stay the same.

Build it in the integration lane after the noise stage, because both change the top of the screen.

## Art: Opus sessions

All new art is drawn in code by Opus sessions, one book or set per session, and connected to the game by the integration lane.

**Starting an art session:**

- Set the model to Opus when creating it. Coders otherwise default to Sonnet.
- Title: `Overdue · art · <book or set>`. Tags: `overdue`, `overdue-coder`, `overdue-art`.
- Use the `overdue` environment and the coder template, including the line “You are a coder session”.
- It may create `src/art/<book>.js` and its test. It must not edit `main.js`, `render.js` or `screens.js`.

**What it delivers for each book:**

- Four monsters, the boss and the hidden librarian, with idle, move, warning, hit and defeat poses.
- Floor, shelves, lamp colour, the book’s cover and spine, and five chapter pictures.
- A private preview page showing everything moving at phone size, plus screenshots at normal size and squinted.

**Style rules:**

- Build on `src/toon.js`, the shared look from v1.31.0: thick ink outline, one shadow side, one highlight, big eyes.
- Red, orange and pink belong to enemies. The player’s side never uses them.
- Draw each sprite once and reuse it. The late-boss speed budget in `CLAUDE.md` still applies.
- Every attack needs a warning pose that can be read at phone size.
- Leave the lighting as it is.

**Where designs come from:**

- **Conservatory, Clockwork and The Unwritten:** the owner picked the designs in [Overdue acts three to five](https://claude.ai/artifact/GnmZBGY3ncMqB4ncgJF8Ln). Match them closely.
- **Everything else:** show the owner three looks on one page, with a recommendation. If there is no answer when the art is needed, build the recommended one. The owner can still change it before “ship”.
- **Coin, eel and boat:** still in the older look. Redraw them alongside Old Inkmaw.

Coders use plain stand-in shapes until the art arrives, so neither side waits. The final test doesn’t start while any stand-ins are left.

### Looks for the other 9 perks (stage 11)

The owner likes these. As with Ink, Zap and Crit, level 1 changes the book, level 2 the hit and level 3 the librarian. They change looks only, not damage or reach.

| Perk | Book | Hit | Librarian at level 3 |
| --- | --- | --- | --- |
| Bouncy Bookmark | Trails a long ribbon | The ribbon stays briefly, drawing the zigzag path | Ribbon scarf that whips on each throw |
| Spine Breaker | Huge brass-cornered book | Shelves crack and rain books | Stone gauntlets, a small shake per step |
| Plot Twist | Long, thin paper spear | Enemies split like a torn page, then snap back | Half black, half white coat that swaps sides |
| Dewey Decimal Guidance | Folded paper birds | Birds circle the target, then dive | Birds perch on the shoulders and take off to throw |
| Trilogy Box Set | Three matching volumes | Hitting with all three spells “THE END” | Two ghost copies throw alongside |
| Audiobook Orbit | Spinning records | Each hit plays a note and sends out a ring | Big headphones, and the floor pulses to a beat |
| Pop-up Book | Opens in mid-flight | A paper castle, whale or dragon springs up | Paper wings unfold on a kill streak |
| Library Cat | Paw-print trail | A giant paw slams down | The cat rides on the head, with ears on the hood |
| Last Chapter | Pages burn away in white fire | Torn pages swirl inward | The coat gets more tattered and glows brighter with each lost heart |

- Turn off the footstep shake and floor pulse when reduced motion is on.
- Effects must never hide an enemy, a page or a warning. If a crowded room gets hard to read, fade the effect first.

## Rules for every stage

### Playable with the sound off

Every sound that matters must also be visible. The owner asked for this on the Western’s bell, and it applies to every book.

**The bell, in three tolls:**

1. A brass bell drops in at the top centre and swings once per toll. Three pips under it fill, one each time.
2. Each toll sends a gold ring across the floor from the side where the gunslinger will enter.
3. The SHHH button pulses “BANK NOW” until the third toll.
4. On the third toll the bell stops, the screen edges darken and the button turns into DRAW.

With reduced motion on, the bell stays still and only the pips and button change.

| Sound | What the player sees |
| --- | --- |
| The Quiet One nearby | Lamps flicker one after another along its path, and ink footprints appear |
| Rattlespine’s rattle | The tail shakes and a line shows where it will strike |
| Qwerty Crab’s “ding” | The carriage flashes gold before it slides back |
| Tick’s countdown | The number on its face |

- Automated QA covers each cue as it is built. In the final test, a tester plays every chapter muted and confirms every danger could be seen coming.
- Vibration is only ever an extra, because many iPhones ignore it.

### Rules that stay

- Endless keeps the same waves and has no noise or books. Shared perk changes still apply there.
- A player who ignores noise never earns less than in v1.31.0.
- One thumb to move, plus DASH and SHHH. No new buttons: DRAW replaces SHHH during a duel.
- No new network calls, analytics or uploads, and no personal details in code or docs.

### New difficulty rule, approved by the owner

Every chapter is harder than the one before it in the same book, and each new book ends harder than the last one did. A new book may open easier than the previous finale, so players can learn its mechanic.

This replaces “every wing is harder than the previous wing” from stage 4 on. Update `CLAUDE.md` and `test/story-meta.test.js` in that stage, not before.

## Balancing 35 chapters

The current formula can’t be stretched to 35 chapters. It would give the last one 4.0× the enemy health of wing 1 and 68% more speed, against 2.6× and 34% in wing 18 today. Players own nearly every upgrade by the end of book 2, so they couldn’t keep up.

- **Books 1 and 2** keep the numbers their wings have now.
- **From book 3,** enemy speed never goes above wing 18’s level, and health creeps from 2.6× to about 3× by the last chapter. The rest of the difficulty comes from the book’s mechanic.
- **Each new book** opens about as hard as chapter 3 of the one before, then climbs to a harder finale.

The owner chose the end point: a fully upgraded bot beats the last chapter 1 time in 5. The other targets are starting points:

| Book | Chapter 1 clear rate | Chapter 5 clear rate |
| --- | --- | --- |
| The Night Shift | 90% | 45% |
| The Sunken Stacks | 55% | 25% |
| Books 3 to 7 | 40–45% | 24%, falling to 20% |

**How to check it:**

1. Give the bot the upgrades a player would own by that chapter. Take them from fines earned so far.
2. Teach the bot each book’s mechanic before trusting its numbers for that book.
3. As each book is finished, run 40 games per chapter automatically. Nobody waits for the owner.
4. In the final test, run 200 games on every finale and on any chapter that looks wrong. That is accurate to about 7 points either way.
5. The finales are only about 1 point apart, too close for the bot to separate. Prove their order with the calculated threat score in the unit tests, extended to count each book’s mechanic.

## Risks and when to stop

The main risk of one big release is finding out late that noise isn’t fun, because all seven books depend on it.

- **Noise falls flat.** Keep its numbers in `src/noise.js` and give each book’s noise effect its own switch, so noise can be softened or turned off without rebuilding the books.
- **The final test finds too much.** Fix crashes, lost saves and unfair deaths first. A book that isn’t good enough stays chained as “coming later”, so it can’t hold up the rest.
- **The refactor drags on.** Stop after 2 fix rounds. Keep the chapter lists and save upgrade, and move enemy code later, one enemy at a time.
- **The two versions drift apart.** Merge every fix on `main` into the shared branch the same day.
- **Too many sessions.** If two parallel sessions clash twice, drop to 2 coders and note it in `docs/retro.md`.
- **Slow phones.** The owner wants the full effects kept. Don’t build automatic quality or trim effects for speed before v2.0.0 ships. If the existing speed check fails, make the code faster without changing the look. If that isn’t possible, ask the owner.

Estimate each stage from `docs/retro.md`. Recent visual releases took about 45 to 110 minutes of coder time including fixes, plus testing. New books will be larger.

## After v2.0.0: more reasons to earn fines

**Moved back on 23 Dec 2026:** `docs/plans/to-8.5.md` comes first (owner: "push for 8.5 then").

The owner chose these three. **Don’t start them until v2.0.0 is live.** The details below are proposals, and prices need the owner’s OK once real fines per run are known. Kit levels are on hold, because these replace them.

### Fixes first

No new features between 2.0 and 2.1, so any problem can be traced to the rework.

| Version | What |
| --- | --- |
| 2.0.1 | Crashes, lost saves and unfair deaths only |
| 2.0.2 | Chapters where real players do much better or worse than the bot |
| 2.0.3 | Anything hard to read on a phone, unclear card wording, orbiting books slipping off-screen, and removing old test switches |
| 2.1 | The library |

**Lag:** do nothing unless the owner says the shipped game is laggy. Then take a `?perf=1` reading on their phone before choosing a fix, and try fixes that keep the effects first. Automatic quality is the last resort.

**Two small fixes go in before 2.0:** stage 4 stops long names being cut off in the room label (today’s limit is 18 characters, and “The Restricted Section” has 22), and moves the Codex pop-up off the game-over heading.

### 1. The library

Players spend fines to restore a ruined library, one room at a time. It comes first because the other two features live in it. It gives information and convenience, not damage: all rooms together may add at most 5 points to a clear rate.

| Room | What it gives |
| --- | --- |
| Café | Pick one of three small snacks before a run |
| Map room | Shows what is behind the doors one room further ahead |
| Bindery | Buy and choose second Masterworks |
| Notice board | Opens Final Notices |
| Gallery | Shows finished spines, trophies and rescued librarians |

### 2. Second Masterworks

Each perk gets a second level 3 to buy once, then choose before a run. It is different, not stronger: on the same chapter, its clear rate must be within 7 points of the original’s. Story only, so endless scores stay comparable.

| Perk | Second Masterwork |
| --- | --- |
| Bouncy Bookmark | Books fly back to you instead of bouncing more |
| Spine Breaker | Bursts leave a pile of books that blocks pages for a moment |
| Plot Twist | Pierced enemies turn around and walk the wrong way |
| Dewey Decimal Guidance | One giant bird replaces the flock |
| Trilogy Box Set | All the books merge into one enormous volume |
| Audiobook Orbit | Dashing flings the orbiting books outward |
| Leaky Pen | Hits leave ink pools instead of splashing |
| Static Cling | Zaps charge up, then land as one big bolt |
| Pop-up Book | Pops leave a paper creature that fights for a few seconds |
| Library Cat | The cat stays close and bats pages away |
| Footnotes | Every fifth throw is a guaranteed crit |
| Last Chapter | Losing a heart releases a burst around you |

### 3. Final Notices

Replay a finished chapter with up to three harsh rules, for bigger payouts and a gold spine.

- **Example rules:** no healing, SHHH! needs twice the noise, two elites in every room, a smaller lantern, or half the hearts.
- **Payout:** 1.1 × the normal clear rate ÷ the clear rate with the rules on. A rule that cuts 40% to 25% pays about 1.8×.
- They are optional, so they don’t count toward the difficulty targets above.

Store all three in new, optional saved fields. Existing saves must load unchanged.
