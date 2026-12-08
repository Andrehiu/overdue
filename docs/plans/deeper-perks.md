# Deeper perks (option C, owner 2026-12-08): draft for discussion

Goal: by room 3 a player knows what they're building, and picks change how they play. Fewer perks, each a direction with a visible destination.
Owner said: "can't tell what a card leads to" and "picks don't change how I play". New wings paused until a run feels fun.

## Decisions so far
- 22 perks → ~12 "deep" perks; plain stat cards (Hardcover, Speed Reader) go away: every perk level also gives a small damage or rate bump.
- Masterwork effects are shown from the first pick (planner decided, owner delegated): the Masterwork is the destination; hiding it hides the point.
  The Codex still collects what you've actually built. Replaces the "never revealed early" test.
- Combo cards say what the combo does.
- Applies to story and endless (one perk set; Hall of Fame less comparable, like 1.23.0).

## Card layout (owner picked C, 8 Dec)
Title + a plain keyword tag + a 2–3 word gain + ONE goal line (closest payoff: Masterwork now › combo › Masterwork path) + level dots.
Goal lines name partners by keyword, never by perk name ("+ Homing → bounces seek enemies", not "+ Dewey"): the owner couldn't tell what "Dewey" does.
Keywords: Ricochet (Bouncy Bookmark) · Wall burst (Spine Breaker) · Pierce (Plot Twist) · Homing (Dewey) · Multi-shot (Trilogy) · Orbit (Audiobook) · Ink (Leaky Pen) · Zap (Static Cling) · Pop (Pop-up Book) · Companion (Library Cat) · Crit (Footnotes) · Low health (Last Chapter). Mock: option C on the canvas.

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

## Renovations and Book Bag alignment (owner OK, 8 Dec)
Same ids kept, so saves carry over (`overdue.progress.v1`); only the effect text changes.
| Item | Today | Proposal | Why |
|---|---|---|---|
| Head Start (Reno) | +1 random perk at start | Pick your first perk before room 1 | Gives a direction from the first second |
| Bookend Brace (kit) | Shelf perks show up 2× | Start with Spine Breaker 1/3; shelf bursts +25% | The game now leans toward your build anyway |
| Patched Coat (kit) | +1 heart after elite and Rare Books | Heal-or-heart choice also after Rare Books rooms | Overlaps the new heal-or-heart |
| Returns Cart, Shush Badge (kits) | Dash ×2 / bigger SHHH | Keep | Now the only home for dash and SHHH play |
| Stat Renos (Spines, Chute, Shoes, Armchair) | Flat stats | Keep | Meta progress can stay numeric |
| Catalogue, Library Card, Renewal Desk, Second Wind, Fine Collector, Due-Date Stamp, Lantern, Tote | | Keep | No conflict |

## Effects pass (after the perk set is final)
- Each of the 12 perks gets a signature look that grows with level (L1 subtle → L3 Masterwork unmistakable), plus a Masterwork unlock moment.
- Prototype 3 first (Bouncy Bookmark, Spine Breaker, Leaky Pen) on the owner's phone, then the rest.
- Gates: the throttled boss-room perf check from 1.26.2; squint readability (effects never hide enemies); reduced motion; lighting unchanged.

## Release order
1.26.2 hearts + lag (running) → 1.27.0 deeper perks + cards + steering + heal-or-heart + Reno/kit alignment + Codex migration + bot metric → 1.28.0 effects (3-perk prototype first).

## Risks / constraints
- `overdue.codex.v1` stores perk and combo ids: needs a migration mapping old ids to new (CLAUDE.md saved-data rule).
- Book Bag kits, Editions, story difficulty ratchet (`test/story-meta.test.js`) and the balance bot all reference perks.
- Fewer perks can feel samey: each kept perk must change play, not numbers.

## Plan
1. Owner reacts to this list (keep, cut, merge).
2. Phone mock of the new cards and the heal-or-heart choice: https://claude.ai/artifact/1xzKgnQiyBmMuibFY2xQq9 ; owner picks wording.
3. Coder: bot metric first (picks per run, % runs reaching a Masterwork / Combo) on the current game, then build, then re-measure.
4. Owner plays 3 runs before/after: build known by room 3? payoff reached? best moment?
