# Roadmap

The plan and the owner's decisions, kept current by the planner session. **Planners: read this after CLAUDE.md.**
Coder sessions are tagged `overdue-coder` and titled `Overdue · v<version> <topic>`; their prompts are saved in `docs/handoffs/`.

## Current state (planning 11, 2026-12-06)
- **Live: v1.26.3 (2517c58)**, Pages green 8 Dec; ships 1.26.1 + 1.26.2 + 1.26.3. Hearts always icons (rows of 5, god 15+"+"); lamp-pool light layer cached at 15 Hz (pixel-identical); every hazard page still glows (budget tried, removed: broke "keep lighting as is"); end-screen button row wraps instead of clipping (+16 QA edge checks); QA soak fixes (5 flakes; 2 rare left: iPad new-player beat 3, one unexplained QA crash). Boss load at 4x CPU: wing15 12.0, wing7 8.6, wing9 9.1 ms (limit 16.7). CI measures JS only: phone lag may be GPU fill-rate; next lever = lower light-layer resolution. Open: phone end-screen buttons ~20 css px tall (< 44); 3 heart rows at 15 HP cover ~95 px of floor on iPhone.
- Was live: v1.26.0 (ea4c8c3, dressing), Pages green 7 Dec.
- **Live: v1.27.0 (e4b8976, deeper perks)**, shipped on the owner's pre-approved "ship if all good", Pages green 9 Dec ~00:40 SGT. 12 perks (folds as planned, +10% damage per perk level), 10 combos (new: feedback, inkypaws, irony), card layout C, heal-or-heart after elite + Rare Books (Coat) + every 5th endless wave (boss room dropped: it ends the wing), Head Start pick screen, Brace starts with Spine Breaker 1/3, codex migration written back on load, pause hides toasts. Bot (rare, no Reno, 40 runs) W7 clear 8–23% → 28–53%, Combo % 13–70 → 75–88, Masterwork % flat (0–13 both), W10 0% → 0–8%. The old "W10 Combo 88%" baseline cannot be reproduced by today's bot (0%): treat pre-1.27 W10 numbers in this file as unverified. Next lever for Masterwork %: owned-perk stickiness (new rule, owner call) in 1.27.1, after the owner plays.
- **Decision review (planning 12, before 1.27.0):** reverse (1) 1.26.x hazard light budget, already reverted (perf fix that broke a product rule; perf handoffs now list rules they must not touch); (2) splitting big releases across coders when the owner optimises usage: one coder skips a second cold read of CLAUDE.md/CODEMAP. Keep: one-release-at-a-time, tester after final code. Sizes: main.js 2,432 lines (< 4,000, no cleanup). Weak spots: feel of 12 perks (bot can't judge samey), boss lag on real GPUs (CI blind), no real-player words on "bored" yet.
- **Before: v1.25.0 (c6d8be9, atmosphere, mock B)**.
- **Before: v1.24.1 (db8792b, readability + main.js split)**: main.js 3,884 → 2,432 lines. Wing 15 boss 0.89x on software raster.
- **Before: v1.23.0 (1744b47, build balance B)**: W10 no-reno Combo 88, Rate 82, Orbit 57, Elemental 56.
- **Decision review (planning 11):** reverse (1) 1.19.1 number-only Orbit/Elemental buffs (Elemental W10 still 0 = no-perk); (3) relying on Hardback to rein in Combo (W8 −13 only); partly (2) 3 releases on bot signal before player words; keep (4) falloff 0.7.
- **Live: v1.22.0 (1f637a5, Editions part 2)**, Pages green 6 Dec. Hardback (2 pips on W4/8/16, 1 on W11–15; only direct hits break a pip,
  bounced/pierced books glance; a crit breaks all pips; regrow 4 s), Bound Together (tethered pairs, line costs a heart, survivor +40%),
  Damp (puddles slow 30%, cap 12, drawn under entities). Every wing 2–16 now has Editions; wing 1 none. Surcharge +20%.
  Bot (100 runs, rare, clear % live 1.21.2 → 1.22.0): W12 half renos Combo 56→63, Crit 69→72, Rate 26→33, Orbit 25→23, Elemental 5→5;
  Combo W8 none 91→78; Crit W16 half 36→52 (+16, accepted: baseline itself read 36–44 at 100 runs).
- **Before: v1.21.2 (be44dd5, incl. 1.21.1)**: brighter Due Date ring; boss banner 1.2 s top strip; "Reroll" text; 2 QA flakes fixed.
- **Next (owner order, 6 Dec):** 1.23.0 balance option C (mild Combo nerf, aim ~80% W10 no-reno; Orbit 22% / Elemental 0% at W10 → ≥ 50%;
  Hardback's counter to Combo turned out mild: only W8 −13) → graphics polish (`docs/plans/graphics-polish.md`, readability first).
- **Shipped: v1.20.0 (0bb53f3, wing 16 The Reservoir, pstack arm)** to main 6 Dec; Pages green.
- **Next (proposal): Editions**, twists on existing enemies per wing, to fix "repetitive": `docs/plans/editions.md`. 1.21.0 (system +
  Annotated, Due Date, Overdue), then 1.22.0 (Hardback, Bound Together, Damp). New wings 17–20 wait until it lands.
- **Before: v1.19.1 (c2dda19)**, Pages green (1 Dec). Shipped 29 Nov–1 Dec: 1.17.1 (walkable water rooms, always landscape, eel stall),
  1.18.0 (Book Bag), 1.18.1 (bag fixes), 1.19.0 (bounce/pierce falloff 0.7, Tome exempt, spawn ease wings 4–15), 1.19.1 (Orbit/Elemental
  buffs, chilled bosses +50%, balance bot fixed).
- **Done: pstack A/B test on wing 16 (planning 10, 5 Dec).** Both arms built, tested, tester says ship, 0 bugs. Neither shipped (owner
  says "ship"; "bored" signal pending). Branches: `claude/wing16-devsop` 34af98a, `claude/wing16-pstack` 0bb53f3. Scorecard below.
- **pstack settings (owner, 4 Dec):** medium budget, Sonnet builds, Opus judgment, no Fable; written by the `overdue` setup script to
  `~/.claude/rules/pstack-models.md`. pstack isn't in the claude.ai catalog (Cursor marketplace), so the setup script is how it gets installed.
- **Open owner questions:** (1) hold the no-perk baseline fix until player data (planner: yes); (2) accept near-misses: Elemental W7 33%
  vs 40, combo +26 vs +20 over next build at W10 (planner: yes); (3) players' answers on what "bored" means + pasted Share stats codes.
- **Balance (fixed bot, no Renos, rare policy, clear %):** Combo W10 90–93; Crit W10 67–68; Rate W10 67; Orbit W7 57–72 / W10 30;
  Elemental W7 25–33 / W10 0; None W7 20 / W10 0. Max Renos: Combo W14 92, Crit 95, Rate 77, Orbit 67, Elemental 30, None 18.
  **All bot numbers before 1.19.1 used a buggy bot** (no ring dodging, orbit kiting): old wing tables (w14 15%, w15 13%) need re-measuring.
- **Next milestone (wings 16–20 + Old Inkmaw):** first the decision review (CLAUDE.md rule) and real player signal on "bored".
  Then 1.20.0 wings 16–17, 1.21.0 wings 18–20 + Old Inkmaw; player art B (Book Courier) after.
- **Phone checks pending:** Harbourmaster ship vs notch / HP bar, anchor circle + ram line readable, golems in island rooms, wing 12 feel,
  rotation lock; new: orbit ring 70 fair/readable, ink/zap smooth on a late boss, combo throw still feels strong.
- **Parked:** endless late-boss perf sampler (some 0.00 samples); "full bag refuses" unit test passes via ownership guard; Brittle card
  wording ambiguous; orbit books slightly off-screen when hugging a wall (cosmetic).
- **Environment (2026-12-04):** new `overdue` cloud environment (personal, same network as Default, setup script installs pstack, linked to
  the repo). Planners start coders/testers in it by id. Open: does the app preselect it for new Overdue sessions? Owner to confirm.
- **Process:** Overdue follows dev-sop v1.0 + the decision rule (dev-sop is at v1.3; upgrading Overdue is the owner's call). Planner branch
  `claude/fervent-edison-9nupth` (planning 10; brave-galileo merged in); sessions tagged `overdue` + role; coder/tester prompts start with `npm ci`.

### pstack A/B scorecard (wing 16, one sample per arm)
| Metric | A: dev-sop | B: pstack poteto-mode |
|---|---|---|
| Cost, coder + tester (session usage) | $1.01 + $0.55 = **$1.56** | $1.60 + $0.67 = **$2.27** (+46%) |
| Coder wall time (start → report) | 48 min | 36 min |
| Rework | 5 test/QA fixes, 1 bot re-run, 1 dial trial (reverted) | 1 bot re-run, 0 code rework |
| Tester | ship, 0 bugs (12 min) | ship, 0 bugs (11 min) |
| Bot agrees with tester (±8), W16 Rate / Elemental | 53/53, 10/5 ✅ | 53/53, 3/8 ✅ |
| Diff | 8 files, +62/−28 | 11 files, +106/−57 |
| Scope creep | none | small, useful: stale TESTING.md line, package-lock 1.17.0→1.20.0, stale comments |
| Extra tests | W16 > W15, rising rooms, unlock | same + "W16 clear unlocks nothing", save repair to 16 |
| Asked the planner | yes (Orbit −43; planner: noise) | no |

- Game code is near-identical (same dials; only copy lines and rug shade differ). The task was a ~25-line data change.
- What B did that A didn't: delegated code to a `poteto-agent` subagent (135k tokens) and reviewed its diff before QA; audited for
  hard-coded "15" limits (none found: all keys off `WINGS.length`); fixed stale docs/lockfile. Skipped architect/interrogate (no contested design).
- Worth adopting into dev-sop: (1) "read your own diff + `npm test` before `npm run qa`" (B: 0 rework vs A: 5 QA-caught fixes);
  (2) one handoff line "search for hard-coded limits when extending a list". Not worth it on data tasks: poteto-mode wholesale (+46% cost).
- **Bot noise finding:** Orbit W15 on identical code: 78% (A) vs 55% (B), 23 pts apart at 40 runs. Second retro row with Orbit noise
  (1.19.1: 72 vs 57) → SOP proposal: borderline builds use 100 runs, or compare wings with the same seeds in one run.
- Caveat: one sample per arm, on a task with no design choices; pstack's design steps (architect, interrogate) were never exercised.

## Parked asks (don't repeat before the trigger)
| Ask | Parked | Revive when |
|---|---|---|
| Players' words / Share stats codes on "repetitive" | 2026-12-07 (owner chose B over A) | Before starting wings 17–20, or the owner brings feedback |

## Decisions (newest first)
| Date | Decision | Why |
|---|---|---|
| 2026-12-08 | Fun before scale: new wings (17–20) paused until a run feels fun. Next big release = option C, fewer deeper perks (~22 → ~12), Masterwork effects shown from the first pick (planner's call, owner delegated), combo effects shown. Draft `docs/plans/deeper-perks.md`. Starts after 1.26.2. | Owner: "A and C" (can't tell what a card leads to; picks don't change play) |
| 2026-12-07 | Workflow: (1) one QA soak release finds all flakes at once (5 of 12 releases hit a flake); (2) visual releases get a halfway screenshot check (4 of 12 had an eye-only fix round); (3) planner rules moved to `docs/planner.md`, fixed handoff lines to `docs/handoffs/coder-template.md` (CLAUDE.md 137 → 92 lines); phone checks live in `docs/phone-checks.md`, one pass of ≤ 6 numbered items at a time. | Owner: "123", phone checks clearer |
| 2026-12-07 | 1.25.0 atmosphere = mock option B (warm reading room), experience-first: 5 items in priority order (sconces, bob/squash, dash trail, elite gold rim, dust ≤ 5), each dropped rather than shipped rough; handoff `docs/handoffs/1.25.0-atmosphere.md`, starts after 1.24.1 is live. | Owner |
| 2026-12-07 | Code cleanup option B: one targeted split of src/main.js (3,804 lines) into draw/HUD/orbit modules, no behaviour change, after 1.24.0 ships and before 1.25.0 (release 1.24.1); every handoff deletes dead code it touches; decision review checks files past ~4,000 lines. No routine cleanup sessions. | Owner: main.js +8% in 11 days; graphics releases 2–3 edit its draw code |
| 2026-12-07 | 1.23.0: keep Trilogy extras at 80% (option A), ship. | Owner |
| 2026-12-06 | 1.23.0 = option B of planning 11: Trilogy extra books deal 80% (range 70–90, falloff stays 0.7); Orbit base 1.25→1.75 + ring 70/80/90; Elemental ink stacks up to 3 + zaps ×1.5. Applies in endless (Hall of Fame less comparable). Targets W10 no-reno: Combo 75–85, Orbit/Elemental ≥ 50, Crit/Rate ±8. | Owner. Number-only buffs (1.19.1) left Elemental at 0%: status scales off a weak hit, so it needs stacking |
| 2026-12-06 | Balance option C: mild Combo nerf (bounce falloff / weaker extra Trilogy books, aim ~80% W10 no-reno) + buff Orbit (22%) and Elemental (0%) to ≥ 50%. Editions part 2 before balance and before graphics. Boss banner shorter; "Renew" shown as "Reroll" (internal names unchanged). | Owner: bounce build too dominant (W10 Combo 89 vs Orbit 22, Elemental 0); banner hid first boss attacks |
| 2026-12-06 | Ship wing 16 from arm B (pstack). Adopt from the A/B: coders read own diff + `npm test` before QA; handoffs search for hard-coded limits; borderline bot builds use 100 runs. Player signal: "repetitive"; owner's read: enemy mechanics feel the same after a while. | Owner |
| 2026-12-05 | **pstack A/B on wing 16** (option A): two coders, same handoff, dev-sop vs poteto-mode, compare cost and quality. Owner wants to learn what to adopt; building wing 16 before the "bored" signal is accepted because neither arm ships until the owner says so. | Owner |
| 2026-11-30 | Players: one dominant build (Trilogy + Bookmark + Plot Twist), else spawns too fast; want more levels. Owner: fix balance first (falloff A, endless same rules 1), then wings 16–20. | Owner (player feedback) |
| 2026-11-29 | Player look **B, Book Courier**. Ship 1.17.1. Wing 12 bot 35→25% after the floor change (borderline, accepted; owner feels it on phone, tune in 1.17.2 if needed). Planner check-ins cut: no start check, one fallback check per session, releases touching the same files run one at a time, bot re-checks only on request (CLAUDE.md). | Owner (token usage) |
| 2026-11-29 | Playtest: water rooms ≥ 55% walkable + walkways ≥ 3 wide (A); always landscape via 90° rotation in portrait, overlay removed (A + lock where supported). Start 1.17.1 and 1.18.0 Book Bag in parallel (2 coders); player-art concepts by the planner meanwhile. | Owner |
| 2026-11-26 | **Balance bot: check once per release** (tune only a wing that misses its target by > ±8 pts, one re-run); full Act II tuning pass once after wing 20. 1.17.0 stays one coder (A), started after 1.16.3 ships. | Owner (usage rationing) |
| 2026-11-26 | "Overdue Game" sidebar group is manual: starting a session from the planner branch does not put it there (tested with the 1.16.2 re-test). Keep tagging `overdue`. | Tested |
| 2026-11-26 | Wing 15 boss = **A, The Harbourmaster** (paper flagship, broadsides with gaps, boat launches, anchors, rams). Old Inkmaw (giant eel) parked for the wing-20 finale; Lamplighter parked for a later act. Page https://claude.ai/artifact/Y2okcfTgkycMZzwahoxEWB | Owner |
| 2026-11-26 | Every Overdue session is tagged `overdue` (plus `overdue-coder` / `overdue-tester`) so they group together; 53 old sessions retagged | Owner (sessions getting messy) |
| 2026-11-25 | 1.16.2 (owner, playtest): DASH/SHHH between mockups A and B (closer to corner); Banned Book B: +75% dmg, keep pierce, lose ⅓ max hearts (min 1) | Owner |
| 2026-11-25 | Longer levels: Act II wings get 9 rooms (was 7; elite room 5, boss room 9) + ~15% more enemies per room. Act I and endless unchanged (planner default, owner may extend). Keep max-Renovation steps ≤ ~15–20 pts. Planned as 1.16.1 after 1.16.0 ships | Owner: "A + a bit of B" |
| 2026-11-25 | Future (owner, from testers): (1) Library Cat is mistaken for an enemy when it moves → make it read as friendly; (2) levels ~30% longer (rooms per wing vs room length: open); (3) some perks feel too strong: specifics to collect from the tester (perk names + Share stats codes in chat, never committed) | Owner |
| 2026-11-25 | Tester role: one Sonnet tester session per release reviews the branch (QA, screens, try-to-break, bot) and reports; planner reads the report, spot-checks, then asks to ship. Testers don't count toward the 2-coder limit. CLAUDE.md + `docs/handoffs/tester-template.md` | Owner: go |
| 2026-11-25 | Act II look A (Sunken Stacks) first; B and C later acts. Wing map: Act II visible but locked, unlocked sequentially (wing 11 after wing 10), swipe between acts. Hidden tester switch (7 taps on version line, `overdue.tester.v1`, never touches progress). Lighting system unchanged. Max-Renovation targets wing 11 ~25%, 12 ~20% | Owner |
| 2026-11-25 | **Act II (10 new wings, 11–20)** chosen over 5 wings; must look completely different. Lighting system stays (CLAUDE.md rule), floor/shelves/lamp colour/enemies/bosses change. Looks page https://claude.ai/artifact/9wgzQWpVvdovMR5fiGdu95 (A Sunken Stacks = pick, B Overgrown Conservatory, C Clockwork Archive), waiting for letter. Act II becomes 1.16.x; Book Bag → after | Owner |
| 2026-11-25 | More wings: owner wants them ("definitely"); also "a bit too easy with the right perks and maxed Renovations". 3-option page https://claude.ai/artifact/AUvSEnVqQyuEgX4kn5zRt6 (A Basement wings 11–15 = pick, B Act II 11–20, C 3 wings + Overtime), waiting for letter. Buttons 1.15.4: owner picked diagonal (DASH up right edge, SHHH lower-left), see-through .12 | Owner |

Older decisions (2026-11-21 to 23, all shipped): `docs/roadmap-archive.md`. Product rules from them live in CLAUDE.md.

## Plan
| Version | What | Status |
|---|---|---|
| ≤ 1.17.0 | Everything through Act II wings 13–15 + Harbourmaster | Shipped (archive) |
| 1.17.1 | Walkable-floor rule (water rooms, islands 35%→66%+ walkable), always landscape (90° rotation in portrait), eel-only room stall (≤ 53 s), late-boss perf sampler | Shipped 2026-11-29 (cd363f0) |
| 1.18.0 | Book Bag (Renovations 2.0 A): 7 kits + 2 straps, Forbidden Satchel dropped; bot w10 45/53/57% (none/1/3 kits), accepted | Shipped 2026-11-29 (4af3193) |
| 1.18.1 | Small fixes: Gambler's Tote card (cursed prizes ~50%→23%, say so), Patched Coat card (+1 extra after elite), bag slot compaction quirk, Harbourmaster perf sample counts only live-boss samples | Shipped 2026-11-30 (53533cb) |
| 1.19.0 | Build balance: falloff 0.7 per bounce/pierce (Tome exempt), same in endless, spawn ease wings 4–15 | Shipped 1 Dec (400e2fa) |
| 1.19.1 | Weak builds: Orbit +50% dmg/pick, ring 70; Leaky Pen, Cold Storage, Static Cling buffs; boss chill +50%; bot fixes. No-Reno W7: Orbit 57–72, Elemental 25–33, None 20 | Shipped 1 Dec (c2dda19) |
| 1.20.0 / 1.21.0 | Wings 16–17, then 18–20 + Old Inkmaw (players want more levels) | Planned |
| next | Player art: concepts page https://claude.ai/artifact/MonCLyiNofcRexQzSRahzJ → **owner picked B, Book Courier** (2026-11-29); coder after 1.18.0 ships → coder prototypes `?player=a\|b\|c` | Planning (concepts) |
| 1.19+ | Act II wings 16–20 in batches + Old Inkmaw (giant eel finale, design https://claude.ai/artifact/Y2okcfTgkycMZzwahoxEWB B); then full Act II tuning | Planned |
| later | Cursed books worth taking (Loud Reader / Lights Out upsides); Rare Books reward; Codex toast vs game-over heading; cat readability; Acts III–IV; New Acquisitions (Reno 2.0 B) | Planned |
| — | Bigger map (camera-follow): revisit only if the cramped feeling returns | Parked |

## Next ideas
**Graphics polish (owner, 2026-12-06): option A, zoom stays the same.** Lamp sprites + dust, soft shadows, floor props, richer rug, Book Courier player, enemy shadow/rim light, bigger hit burst, new HUD (heart icons, brass plate, slab-serif), water edges + foam + reflections. Before/after mock: https://claude.ai/artifact/AU89wzJGZ2XUT2rm7Y43Nd. Art review reordered it: readability first. Plan: `docs/plans/graphics-polish.md`. Order: after Editions (both touch rendering).
**Cursed books (owner, 2026-11-23):** Banned Book done (+50%, 1.16.2). Still open: Lights Out upside → +50% fines and score (useful in story); Loud Reader upside → +50% SHHH size + longer stun; measure take-vs-walk with the bot.
**Player art (owner, 2026-11-23):** 3 directions → coder prototypes behind `?player=a|b|c` → owner picks. Constraints: teal/player hues (`PLAYER` in `src/palette.js`, never enemy hues), clear facing + aim, keeps hit flash / invulnerability blink, readable inside the lantern at phone size, hitbox unchanged, cached sprites (perf budget), built in layers (body, outfit, hat, held book) so later cosmetics can swap parts.
**Rare Books reward (owner, 2026-11-23):** option A (see archive decisions). Codex toast over game-over heading.
Morning brief: `docs/plans/morning-brief.md`. Room Atlas (private): https://claude.ai/artifact/5kXSXFYFDShVAGw81fPhzS. Ranked older proposals: `docs/plans/next-ideas.md`.

## Parked ideas
- **Renovations 2.0 (proposal, 2026-11-24):** A Book Bag kits (gain + cost, packed before a run) · B New Acquisitions (buy new perks/doors/cursed books into the story pool) · C Signature Editions (weapon types). Planner pick: A then B, C later; drop Forbidden Satchel (≈ free starting perk) and Fire Drill (clashes with max 1 Survive/wing). Owner picked A (2026-11-24), kits permanent; being built as 1.18.0 (2026-11-29). Page (private): https://claude.ai/artifact/2ZFt6ufDiCVLJ3ma128vrT · spec: `docs/plans/renovations-2.md`.
- **More ways to spend fines (owner, 2026-11-23, later):** cosmetics (librarian outfits/hats, book skins, lantern colours, rug/floor themes), maybe a few more Renovations. Rules to respect: cosmetics never change gameplay or hitboxes; books stay library blue and enemies stay in enemy hues (palette rule); new saved data in its own additive key (no reshape of `overdue.progress.v1`). Pairs well with Daily Shift (streak rewards).
- **Room goals (story):** survive 30s, rescue stolen books, defend the returns desk, catch a thief. Fixes "every room plays the same".
- **Weapon types:** Paperback (4 × 1 = 4 dmg/s), Encyclopedia (1.3 × 3.5 = 4.6, slow, knockback), Index Cards (10 × 0.4 = 4, flurry),
  Card Catalogue Drawer (5-card shotgun, 4.8), Ink Pot (lobbed, puddle). Keep damage per second within ±25%; every perk must work with
  every weapon or be removed from that weapon's card pool. Open questions: unlock at run start with fines vs found mid-run; endless or story only.
- **Daily Shift:** one shared endless seed per day, best daily score + streak (separate board so endless scores stay comparable).
- **Code health:** split `src/main.js` (rendering, DOM screens) when a feature touches those parts, not as a standalone task.
