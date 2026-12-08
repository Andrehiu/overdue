# Deeper perks (option C, owner 2026-12-08): draft for discussion

Goal: by room 3 a player knows what they're building, and picks change how they play. Fewer perks, each a direction with a visible destination.
Owner said: "can't tell what a card leads to" and "picks don't change how I play". New wings paused until a run feels fun.

## Decisions so far
- 22 perks → ~12 "deep" perks; plain stat cards (Hardcover, Speed Reader) go away: every perk level also gives a small damage or rate bump.
- Masterwork effects are shown from the first pick (planner decided, owner delegated): the Masterwork is the destination; hiding it hides the point.
  The Codex still collects what you've actually built. Replaces the "never revealed early" test.
- Combo cards say what the combo does.
- Applies to story and endless (one perk set; Hall of Fame less comparable, like 1.23.0).

## Draft: 12 deep perks (after owner's cuts) (each L1 → L2 → L3 = Masterwork)
| Perk | Play style | Folds in |
|---|---|---|
| Bouncy Bookmark | ricochet off shelves | Interlibrary Loan (wrap through walls at L2) |
| Spine Breaker | books burst on walls | Reading Nook (faster throws near shelves) |
| Plot Twist | pierce lines of enemies | |
| Dewey Decimal | homing | |
| Trilogy Box Set | more books per throw | Margin Notes (angled extras) |
| Audiobook Orbit | orbit, fight up close | |
| Leaky Pen | ink stacks, slows | Cold Storage (ink slows) |
| Static Cling | chain zaps | |
| Pop-up Book | kills explode, chain | |
| Library Cat | companion | |
| Footnotes | crits | Hardcover (crit damage) |
| Last Chapter | low-HP risk build | |
Cut (owner, 8 Dec): Double Espresso (dash build) and Quiet Please (SHHH! build). DASH and SHHH! stay as base buttons, unchanged.
Survival (owner OK, 8 Dec): Extended Loan and Grace Period leave the card pool. After the elite room and after the boss, a free pick: full heal or +1 max heart. Cards stay pure build choices.
Cursed: keep 3 (Banned Book, Loud Reader, Lights Out).

## Risks / constraints
- `overdue.codex.v1` stores perk and combo ids: needs a migration mapping old ids to new (CLAUDE.md saved-data rule).
- Book Bag kits, Editions, story difficulty ratchet (`test/story-meta.test.js`) and the balance bot all reference perks.
- Fewer perks can feel samey: each kept perk must change play, not numbers.

## Plan
1. Owner reacts to this list (keep, cut, merge).
2. Phone mock of the new cards and the heal-or-heart choice: https://claude.ai/artifact/1xzKgnQiyBmMuibFY2xQq9 ; owner picks wording.
3. Coder: bot metric first (picks per run, % runs reaching a Masterwork / Combo) on the current game, then build, then re-measure.
4. Owner plays 3 runs before/after: build known by room 3? payoff reached? best moment?
