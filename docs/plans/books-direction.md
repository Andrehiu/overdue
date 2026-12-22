# Overdue: game direction for the planner

Copied 22 Dec 2026 from https://claude.ai/artifact/U7tA2yqedMo8jKehBGsx5L. `books.md` wins on order and process.


Overdue becomes a library of books. Each act is a book with its own mechanic, each wing is a chapter, and noise is the risk the player manages every few seconds.

**Planner, start here:**

1. Read this with `CLAUDE.md`, `docs/planner.md` and `ROADMAP.md`. The code on `main` is v1.31.0, but the roadmap still says v1.27.0 is live, so correct that first.
2. Settle the open questions below with the owner.
3. Turn the Release 1 section into a coder handoff. Nothing starts until the owner says go, and nothing goes live until the owner says “ship”.

Playable feel reference: [Overdue noise prototype](https://claude.ai/artifact/RBwhWKUrUNPTs44yMk72dv). It is private to the owner, and its art, enemies and numbers are stand-ins.

## Decisions

**The owner has chosen:**

- An act is a book, a wing is a chapter, and each book is defined by a different mechanic.
- Noise as a core mechanic.
- Instant Masterworks: reaching 3/3 grants the Masterwork, with no extra card.
- Build looks, option Y: the perk changes the book, then the hit, then the librarian.
- Fusions, one building per night, and new librarians, with one hidden in each book. The shelf is the menu, the author is each book’s boss, and torn pages unlock lost chapters.
- Kit levels, Overtime and a wanted shelf were approved earlier. The proposal here is to hold kit levels until noise income is known, and to pause Overtime because noise already offers risk for fines.

**Open, for the owner:**

- [ ] Book order, agreed by the owner: The Night Shift, The Sunken Stacks, The Horror, The Western, The Overgrown Conservatory, The Clockwork Archive, The Unwritten.
- [ ] Is five main chapters per book the right length?
- [ ] Does noise feel fun after three nights on the prototype?
- [ ] Does the bookshelf replace the wing map, or sit beside it at first?

## Why change

The game has plenty of content, but its best moments arrive late and its wings feel alike. The roadmap records the player word “repetitive”.

| Finding | Evidence |
| --- | --- |
| Most runs never reach a Masterwork | It takes 4 of about 6 picks in an Act I wing. About 26% of wing 7 bot runs got one (v1.28.1) |
| Bosses repeat | 17 of 18 wings end with the same boss, with extra patterns by wing. Only wing 15 has its own |
| Builds look the same | Only 4 of 12 perks change the thrown book, and the librarian never changes |
| Better effects are hidden | `src/fx.js` has new effects for 3 perks, shown only with `?fx=new`. They were still subtle in screenshots |
| Fines run out of uses | The whole shop costs 7,856. Clearing all 18 wings once pays about 7,004 before losses and bonuses |

The bot figures come from 40 runs per build, about ±12 points, and the bot is not a person. Re-measure on v1.31.0 before using any of them as a target.

## Books and chapters

Every book has one mechanic that can be explained in a sentence, and that mechanic must change how noise works. Everything in this section below the owner’s core idea is a proposal.

### How a book teaches its mechanic

1. **Chapter 1, teach:** the mechanic alone, in a safe room.
2. **Chapter 2, twist:** the same mechanic with a complication.
3. **Chapter 3, mix:** combined with enemies the player already knows.
4. **Chapter 4, flip:** the mechanic works against the player, or for them.
5. **Chapter 5, exam:** the author boss tests all of it.

### Candidate books

| Book | Mechanic | What noise does |
| --- | --- | --- |
| The Night Shift | Noise itself | Pays more, wakes more |
| The Sunken Stacks | The tide rises and falls | Loud raises the water |
| The Horror | The Quiet One hunts you and can’t be killed | It hears you |
| The Western | Auto-throw stops for a quick-draw duel | Louder means a faster duel and a bigger bounty |
| The Overgrown Conservatory | Vines close paths; your throws cut them | Loud makes the vines grow faster |
| The Clockwork Archive | The floor turns, and everything rides the gears | Loud speeds up the gears |
| The Unwritten | The room draws itself around you | Loud erases the floor |
| The Whodunnit | One enemy is the culprit; accuse the right one | Loud scares off clues |
| The Space Opera | No gravity: throwing pushes you | No sound, so SHHH! is a thruster |
| The Fairy Tale | Bargains: take a gift, pay later | Loud wakes the giant |
| The Cookbook | Kill enemies in recipe order | Loud turns up the heat |
| The Pop-up Book | Walls fold up and flatten | SHHH! turns the page |
| The Time Loop | Your last attempt fights beside you | Two of you, twice the noise |

### The Horror: chapters

The owner chose the monster: **The Quiet One**, a former librarian with no mouth, who had the job before you. The chapters are proposals.

1. **Lights Low (teach):** you hear it before you see it. Stay quiet and it wanders past.
2. **The Children’s Corner (twist):** squeaky toys on the floor give you away.
3. **The Long Corridor (mix):** normal enemies return, so every kill risks calling it.
4. **The Bait (flip):** it attacks anything near a loud noise, so lure it into the crowd.
5. **The Author (exam):** books can’t hurt the boss. Make noise beside them and The Quiet One turns on them.

SHHH! resets noise and banks fines, but The Quiet One rushes to where it was used. The hidden librarian is the Archivist.

### The Western: chapters

Everything here is a proposal. Books throw themselves as usual between duels, with about one duel per room.

**How a duel works:**

1. A bell tolls three times, shown on screen as well as heard: a swinging bell, three filling pips and a gold ring from the gunslinger’s side. This is the last chance to SHHH! and bank.
2. Auto-throw stops, one gunslinger steps out and the other enemies freeze.
3. The SHHH button becomes DRAW, and a ring shrinks around the gunslinger. The louder the room was, the faster the ring and the bigger the bounty.
4. Tap as the ring closes: **a clean draw beats every enemy on the screen; bosses take a big hit but survive** (owner, 22 Dec). The bounty joins the unbanked bonus. The hits come “fan the hammer” style: one shot per enemy in quick succession, nearest first, the gunslinger or boss last, all within about a second (owner, 22 Dec). Tap early and it misses. Tap late and the gunslinger shoots first, but DASH can still dodge it.
5. A clean draw adds no noise. A miss or a late draw jumps noise up one tier.

The player never aims by hand, so the one-thumb controls stay.

**What the player is told:** “When the bell rings, watch his hand. Tap DRAW when it drops to clear the room.”

**Chapters:**

1. **High Noon (teach):** an empty street, a slow ring and one duel per room.
2. **The Saloon (twist):** gunslingers bluff. The ring stutters or stops, so watch the hand, not the ring.
3. **The Night Train (mix):** the crowd no longer freezes. The DRAW has to land while enemies close in.
4. **Wanted (flip):** you are the outlaw. You call the duel on any enemy, once each time noise climbs to Rowdy (planner default, because a clean draw clears the room).
5. **The Fastest Pen (exam):** the boss duels three times. One is honest, one is a bluff, and in the last the crowd moves too. Between draws it is a normal fight.

**Monsters:**

- **Tumblepage:** a ball of loose pages that rolls with the wind and grows as it goes.
- **Rattlespine:** a snake made of book spines. It rattles, then strikes in a straight line.
- **Dust Jacket:** a coat with nobody inside. It kicks up dust that hides other enemies’ outlines, never their shots.
- **Paper Vulture:** circles overhead and steals coins left on the floor.

**Hidden librarian:** the Deputy, who can call a small duel in any book.

### Three books from the other planner’s draft

The owner picked these from [Overdue acts three to five](https://claude.ai/artifact/GnmZBGY3ncMqB4ncgJF8Ln), which has animated art for every monster and boss. The page is private to the owner.

| Book | Monsters | Boss |
| --- | --- | --- |
| The Overgrown Conservatory | Snapdragon, Pollen Puff, Hedge Hog, Mantiscript | The Perennial, a rose that comes back until its roots are cut |
| The Clockwork Archive | Tick, Card Shark, Qwerty Crab, Cuckoo | The Grandfather, a clock whose pendulum sweeps the floor |
| The Unwritten | Typos, Red Pen, Blot, First Draft | The Ghostwriter, who wrote every boss before it |

**To fit the book format (proposed):**

- Each has four monsters, so chapters 1–4 introduce one each and chapter 5 is the boss.
- The Unwritten replaces an earlier idea called The Unfinished Book, and comes last.
- The Ghostwriter is the voice heckling in the margins of every book, revealed only in The Unwritten. The other bosses are its characters, so not every boss has to be an author.
- Throws are automatic, so vines must be cut by any book that passes through them. The player should never have to aim at one.

### Where the 18 wings go

- **Wings 1–10** become The Night Shift: the best 5 as main chapters, the other 5 as optional lost chapters.
- **Wings 11–18** become The Sunken Stacks: 5 main chapters and 3 lost ones. The tide, which exists only in wing 17 today (`src/tide.js`), starts in chapter 1.
- **Saves:** wing ids stay the same, and players keep every wing they have cleared.

### What ties the books together

**Chosen by the owner (the details are proposals):**

- **The shelf is the menu.** Pull out a book to play it.
- **The author is the boss.** Each book ends in chapter 5 with its author or one of the author’s characters, after heckling from the margins. This also fixes the repeated boss.
- **Each book hides a librarian** to rescue and play as.

* **Torn pages unlock lost chapters.** Each page opens one lost chapter: 5 in The Night Shift and 3 in The Sunken Stacks. Some show up only in a Riot, others only when the room is silent. Players who already cleared a wing keep it open.

**Ideas for later:** a power kept from each finished book, loud and quiet endings, nights that mix two books, and a spine on the shelf for each fusion found.

## Release order

This is the outline. The detailed plan, which wins on order and process, is [Overdue books: release plan and planner handover](https://claude.ai/artifact/SfgvoPbxLRAcP8tEb7CEGQ).

1. **Noise and instant Masterworks.** Together, so the game is balanced once.
2. **Build looks.** Ink, Zap and Crit on the owner’s phone first, then the other 9 perks.
3. **The shelf and the first two books.** The Night Shift and The Sunken Stacks, rebuilt from existing wings, each with its own author boss.
4. **The Horror.** The first all-new book, and the test of whether a new mechanic beats more wings. The owner confirmed it comes before The Western. Later books follow one at a time, in the order under Decisions.
5. **The Long Night and 6 fusions.** A longer run up the building.
6. **New librarians,** then kit levels and prices, once real fines income is known.

Wings 19 and 20 stay paused.

## Release 1: noise and instant Masterworks

The goal is a choice every few seconds: bank now, or push your luck. Suggested version 1.32.0, story only. All numbers are starting points for one tuning round.

### Noise rules

- Kills raise noise, bigger enemies more. It fades slowly, and a hit cuts it.
- Each kill earns a bonus: its share of the room’s fines × the tier’s bonus.
- A hit drops half the unbanked bonus. Dying or quitting loses the rest. Clearing the wing banks it.
- Noise and unbanked bonus carry through doors.
- Louder rooms bring reinforcements and faster enemies. Extra spawns are capped at about +40% of the room’s budget, so rooms always end.

| Tier | Starts at | Bonus on fines |
| --- | --- | --- |
| Quiet | 0% noise | none |
| Murmur | 30% | +50% |
| Rowdy | 60% | +100% |
| Riot | 88% | +200% |

The prototype pays ×1, ×2, ×3 and ×5. The real game starts lower because its fines buy permanent upgrades.

### SHHH! in story

- It has no recharge timer and needs 12% noise.
- Its reach, damage and stun grow with noise. It banks the bonus and resets noise to zero.
- In a Riot, enemy pages in range become the player’s books, within the existing book cap.
- Returns Cart and Loud Reader change the recharge, which story no longer has. Scale the noise needed instead: 12% × (`shhhCd` ÷ 8). Reword both cards.

### Instant Masterworks

- Reaching 3/3 grants the Masterwork at once, and only once, from every route: normal picks, Head Start, Mystery Shelf, Book drop and Rare Books.
- The separate Masterwork card leaves the pool. Perks are shared, so this applies in endless too.

### On screen

- A noise meter with the tier name, the unbanked bonus beside the coins, and “bank N” on the SHHH button.
- One tip after the guided room: “Louder pays more. SHHH! to bank it.”

### What the prototype showed

A bot played 72 nights per strategy, 24 with each build.

| When it SHHHs | Nights survived | Average banked |
| --- | --- | --- |
| Early (15% noise) | 100% | 214 |
| Rowdy (65%) | 88% | 657 |
| Riot (90%) | 32% | 567 |
| Never | 0% | 0 |

Crit survived none of its 24 Riot nights, so check every build at Riot. These numbers show the shape of the bet, not values to copy.

### Done when

- Wing 7 averages 35–42% clears for the bot that SHHHs early, across the usual builds.
- Rowdy earns more than early, Riot has the widest spread, and every build survives Riot sometimes.
- The share of runs reaching a Masterwork is clearly above a fresh v1.31.0 baseline.
- Endless waves and the endless SHHH! recharge match v1.31.0.
- Tests, full QA and the late-boss speed check pass, and the owner has played three story runs.

## Later releases

These are directions, not specs. Each needs its own brief.

### Build looks

Level 1 changes the book, level 2 the hit, and level 3 the librarian, with a short unlock moment. The strongest perk sets the main look.

- **Ink:** dripping hooded cloak, ink drops and floor stains.
- **Zap:** crackling hands and jagged bolts that jump between enemies.
- **Crit:** gold-trimmed coat, circling quills and large slashes.

This relaxes the “books are always blue” convention. Red and pink stay enemy-only. It is done when someone can name the build from a screenshot.

### The Long Night and fusions

- A night is 4 floors of 3 rooms with a chosen route, launched beside the books. It needs save-and-resume, because 12 rooms is long on a phone.
- A fusion merges two Masterworks into a new form, such as Ink + Zap becoming a Storm Squid. Start with 6, built on existing combos.
- Fusions need the longer run. Two Masterworks take 6 picks, a wing gives about 6 at most, and a 12-room night gives about 11.

### Librarians

- **Janitor:** mops up pages, then hurls them back.
- **Archivist:** lays traps that SHHH! sets off.
- **Cat:** 3 hearts, very fast, and hisses.

### Kit levels

- Levels 2 and 3 first proposed at 600 and 1,400 fines per kit, or 14,000 across 7 kits.
- Level 2 halves the kit’s downside, and level 3 adds a new trick.
- Set the real prices from fines per run after noise ships.
- A wanted shelf pins one item, and the end screen shows the fines left to buy it.
- Kit levels need a new save field. `normalizeProgress()` drops any kit value that isn’t exactly `true`.

## Risks and rules to protect

The biggest risk is size: this is close to a new game, so each release must stand on its own.

- **Difficulty only goes up.** Noise may add pressure, never remove it. Books break the single line of wings that `test/story-meta.test.js` checks, so the owner must agree a new rule before release 3. Proposed: difficulty rises within each book.
- **Endless stays as it was,** apart from instant Masterworks, which change shared perks and make old scores less comparable.
- **Saves survive.** Don’t rename or reshape a storage key without a migration.
- **Safe money stays safe.** A player who ignores noise never earns less than today.
- **Enemies stay readable.** New looks must never hide enemies, and the lighting stays as it is.
- **Keep the +10% damage Renovation for now.** At its maximum it doubles base damage, so test its removal with the bot before cutting it.
