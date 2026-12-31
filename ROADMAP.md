# Roadmap

The plan and the owner's decisions, kept current by the planner session. **Planners: read this after CLAUDE.md.**
Coder sessions are tagged `overdue-coder` and titled `Overdue · v<version> <topic>`; their prompts are saved in `docs/handoffs/`.

## Current state (planning 15, 2026-12-24)
- **Live: v2.2.2 (d071a10)**, on the owner's "Ship 2.2.2", Pages green 31 Dec 09:58 SGT: one creak in "Don't wake it" was certain death; now you can fight back.
- v2.2.1 (ddc59df), on the owner's "Ship", Pages green 30 Dec 22:02 SGT: monsters arrive faster in story mode (reviews: levels too slow), flooded rooms paint 32 to 45% less. v2.2.0 (library and looks) 28 Dec, v2.1.0 (the story) 27 Dec.
- **Releases after 2.0 (owner, 23 Dec: "Make a product roadmap and do as much work as we can first"): `docs/plans/roadmap-2x.md`.** Built on `claude/next-210`; 2.0 goes first.
- **FOLLOW `docs/plans/books.md` (owner, 22 Dec).** Story becomes seven books of five chapters, built in 17 stages on `claude/books-200`, tested once at the end, shipped once as v2.0.0 on the owner's "ship". Live progress: `docs/plans/books-status.md`. Chapter and monster detail: `docs/plans/books-direction.md`. `main` stays v1.31.0.
- The older plans below (R2/R3 cast, perk-looks 1.31, wings 19-20, Acts III-V drafts) are replaced by the books plan where they overlap.
- **Building now: v1.32.0 noise + instant Masterworks** (owner approved 22 Dec; "nothing goes live until I say ship"). Brief https://claude.ai/artifact/UQnCSB8YH5F3ikrbBGsJJm, coder prompt `docs/handoffs/1.32.0-noise.md`, run by planning 14 (`docs/handoffs/planning-14.md`). It is stage 1 of the books plan: no own playtest, tester or ship. Queued perk-looks / impacts / wings handoffs renumber when started.
- **No-limits ideas + Acts III-V draft (owner asked 22 Dec; nothing approved or started):** playable toy https://claude.ai/artifact/Q9nneL6vKrY8xZXuUKNmPk, acts page https://claude.ai/artifact/GnmZBGY3ncMqB4ncgJF8Ln, text `docs/plans/acts-3-5.md`.
- **Open owner reports on v1.31.0 (17 Dec):** room name cut at 18 characters (`short(wingDef().name, 18)`, src/render.js; "The Restricted Section" is 22; old behaviour) and a **steady** slight lag in wing 10 (so not the first-time sprite hitch). Cause unknown until a phone `?perf=1` reading.
- **Shipped v1.31.0 (e98fd68)** on the owner's "ship it" (15 Dec), before the tester reported (branch CI full QA green). Cast R1: toon renderer, courier puppet + Punchy motion, bunny/notice/patron/worm/golem. Tester (after ship): recommend ship, 0 bugs, full QA 1589 ✅ / 0 ❌, bot W4 80% vs main 83% (80 runs, noise), dimmest enemy = normal bunny (check on phone). Not tested: water wings with the new cast, GPU fps. Phone pass 8 added. Pages green 15 Dec (live).
- **Cast redesign (planning 13, owner 15 Dec): Toon polish (A)** for the courier + all 11 characters, keeping world, lighting and rooms. Cast page https://claude.ai/artifact/FaUAmYmGRTwAnNdK1fpf1J (A chosen; planner had picked B Papercraft). Courier motion lab https://claude.ai/artifact/LVxrZCv3dnkqCQYY5Nifsh (Punchy, 13 ideas; no footstep dust or sweat). Explored and not picked: ¾ view https://claude.ai/artifact/M7NRPmB39xnUFGoLh7hhMh, 12 wild worlds https://claude.ai/artifact/62ARocnCtKL1ikpakztqJj (owner: too big a scope). **Unstarted, paused; each release needs the owner's OK.** Planner suggests it goes before 1.31–1.33 (perk looks build on the parts).
  - **R1 = v1.31.0** `docs/handoffs/cast-r1-toon.md` (coder started 15 Dec on the owner's OK; the queued perk-looks / impacts / wings handoffs renumber to 1.32+ when started): shared toon renderer, courier puppet + Punchy motion, bunny/notice/patron/worm/golem.
  - **R2** (spec after R1 ships): coin, eel, boat in toon; elite trims (crown + gold rim) for all types; same state-only motion rule.
  - **R3** (spec after R2): the Author tome (flapping covers, spine eye that turns red on the existing windup, ribbon bookmarks) and the Harbourmaster polished in its current shape (the mock's new walrus-captain shape only if the owner asks).
  - Rule for all three: art only shows states that already exist; hitboxes, timings and AI unchanged; bot on the same seeds before/after.
- **Live: v1.29.0 (f3a070c)**, Pages green 14 Dec: room events Late return (thief, ×3 fines) + Book drop (5 golden books = +1 pick), ~1 in 3 story rooms from wing 2; Power cut parked (lighting-rule OK needed).
- **Owner standing ship (14 Dec, "ship as its ready"):** 1.30.0 only (queue cancelled 14 Dec) ships when all good = tests + full QA + CI green, tester (gameplay/visual) says ship with 0 open bugs, story ratchet passes, bot inside its target ± noise. Else hold and ask. Pages green before saying live.
- **Live: v1.30.0 (0ac2c65)**, Pages green 14 Dec: wing 17 Floodgates (tide: 6.5 s dry, 1.5 s ripple, 4 s flood ×0.6 slow, pale-green flood tint) + wing 18 The Wreck (hull deck, rails with gaps, masts; budgetBoost 1.34, bot W16 33 / W17 27 / W18 25 % at max Renos; 1.36+ breaks room 8 < 9 ratchet). Masts and surfaced boats/eels in hull rooms give a small glow (wing-only, like hazard pages). **PAUSED** after this ship (owner 14 Dec): no new coders; 1.31–1.33 handoffs written, unstarted.
- **Brief (owner confirmed 15 Dec):** Goal: a fun game for friends, and skill at building with AI. Why: the build pace outran playing (4 phone passes unanswered; ~25 versions in 23 days). Done looks like: friends play it and come back; the owner can direct and make small changes themselves. Out of scope for now: scale (more wings for their own sake), strangers/web audience. Open: what counts as done (Act II finale? a "1.0"?), what friends say after a week.
- **Decision review (planning 12, before wings 17–20):** reverse (1) the W10 ≥ 40% target from an unreproducible bot number (now: re-measure baselines, exact commands); (2) coders tuning inside noise (0.10 HP step reverted). Keep: one-coder-per-release, parallel only on disjoint files (3 of 3 clean), planner review instead of a tester for ≤ 10-line dials. Sizes: main.js 2,563, render.js 1,016 (< 4,000). Weak: bot says nothing past wing 10 without Renos; feel of new wings needs the owner's phone.
- **Live: v1.28.2 (5605b84)**, Pages green 11 Dec; ships 1.28.1 (story HP_LATE_STEP 0.05 → 0.08: wings 1–2 same, W7 +7%, W10 +12%, W16 +22% HP; bot W7 clear 50 → 45; 0.10 tried, +1.8 pts = noise, not shipped) + 1.28.2 (`?perf=1` meter, stress slider, `?dpr`, `?lightres`; no params = unchanged). Next: owner phone meter run → 1.29.0 perk looks C (owner picked 10 Dec) sized to it. Open owner pick: room events / Daily Shift / relics (planner: room events) + 3 player questions.
- Was live: v1.28.0 (5b48271), Pages green 9 Dec ~18:45 SGT; ships 1.27.1 (owned perks offered 2.5×/4× at 1/3, 2/3: W7 Masterwork % 6.6 → 24.6, Combo 80.6 → 73.4, clear 39 → 49; Orbit/Ricochet Combo −8 to −20) + 1.28.0 (effects for Bookmark, Spine Breaker, Leaky Pen + Masterwork unlock moment, only with `?fx=new`; flag off = v1.27.0 look). Next: owner phone compare (pass 5), then turn the flag on + effects for the other 9 perks. QA flake: iPad new-player beat 3 failed once on CI (9 Dec), passed on re-run.
- Was live: v1.27.0 (e4b8976, deeper perks), shipped on the owner's pre-approved "ship if all good", Pages green 9 Dec ~00:40 SGT. 12 perks (folds as planned, +10% damage per perk level), 10 combos (new: feedback, inkypaws, irony), card layout C, heal-or-heart after elite + Rare Books (Coat) + every 5th endless wave (boss room dropped: it ends the wing), Head Start pick screen, Brace starts with Spine Breaker 1/3, codex migration written back on load, pause hides toasts. Bot (rare, no Reno, 40 runs) W7 clear 8–23% → 28–53%, Combo % 13–70 → 75–88, Masterwork % flat (0–13 both), W10 0% → 0–8%. The old "W10 Combo 88%" baseline cannot be reproduced by today's bot (0%): treat pre-1.27 W10 numbers in this file as unverified. Next lever for Masterwork %: owned-perk stickiness (new rule, owner call) in 1.27.1, after the owner plays.
- **Decision review (planning 12, before 1.27.0):** reverse (1) 1.26.x hazard light budget, already reverted (perf fix that broke a product rule; perf handoffs now list rules they must not touch); (2) splitting big releases across coders when the owner optimises usage: one coder skips a second cold read of CLAUDE.md/CODEMAP. Keep: one-release-at-a-time, tester after final code. Sizes: main.js 2,432 lines (< 4,000, no cleanup). Weak spots: feel of 12 perks (bot can't judge samey), boss lag on real GPUs (CI blind), no real-player words on "bored" yet.
- **pstack settings (owner, 4 Dec):** medium budget, Sonnet builds, Opus judgment, no Fable; written by the `overdue` setup script to
  `~/.claude/rules/pstack-models.md`. pstack isn't in the claude.ai catalog (Cursor marketplace), so the setup script is how it gets installed.
- **Parked:** endless late-boss perf sampler (some 0.00 samples); "full bag refuses" unit test passes via ownership guard; Brittle card
  wording ambiguous; orbit books slightly off-screen when hugging a wall (cosmetic).
- **Environment (2026-12-04):** new `overdue` cloud environment (personal, same network as Default, setup script installs pstack, linked to
  the repo). Planners start coders/testers in it by id. Open: does the app preselect it for new Overdue sessions? Owner to confirm.
- **Phone checks:** `docs/phone-checks.md` is the only list.
- **Process:** Overdue follows dev-sop v1.0 + the decision rule. Planner branch `claude/affectionate-lovelace-3a52mz` (planning 12); sessions tagged `overdue` + role; coder/tester prompts start with `npm ci`.
- Older releases, superseded "Next" plans and pre-1.27 bot tables: `docs/roadmap-archive.md` (W10 rare-policy numbers there could not be reproduced on 9 Dec: treat as unverified).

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
| 2026-12-23 | 2.0 also gets common monsters dressed per book and fitting boss names. Work on later releases starts now, before 2.0 is live; order 2.1 special rooms, 2.2 library, 2.3 second Masterworks, 2.4 Final Notices (order: planner). | Owner |
| 2026-12-23 | The original title screen stays, with a soft lamp flicker; more quiet touches to choose from. | Owner |
| 2026-12-22 | The Ghostwriter is drawn at 75% size, and all its attacks must be dodgeable. | Owner |
| 2026-12-22 | Up to 4 sessions at once again. Dewey's level 3 hit gets smaller: 3 birds in half the ring. | Owner |
| 2026-12-22 | Five chapters per book, 9 rooms per chapter in books 3 to 7. No new drawing engine now: books first, plus same-look speed-ups that keep every effect. | Owner |
| 2026-12-22 | Same-look speed work is part of 2.0 (live game slows slightly at peak on the owner's phone); no graphics lost. Brief: `docs/plans/books-speed.md`. Platform rewrite assessed: planner advises against. | Owner |
| 2026-12-22 | The Western: no monsters arrive during a duel; a clean draw clears the screen, then a brief respite before they come again. | Owner |
| 2026-12-22 | (Replaced 19:35 by up to 4.) At most 2 sessions at once, after the six running that afternoon finish, until the owner says otherwise. Replaces the limits of 6 and 4. | Owner |
| 2026-12-22 | The Western: a clean draw beats every enemy on the screen, one quick shot each ("fan the hammer"), bosses survive; simpler explanation. Planner defaults: bosses lose 12% and never die from it; in Wanted, one call per climb to Rowdy. | Owner |
| 2026-12-22 | Looks chosen: The Night Editor owl (A), 2.0 notice opened book (B), Old Inkmaw old eel (A), Reading Cat (A), Janitor with mop and bucket (A), The Fastest Pen lean legend (A). | Owner ("Keep all six picks") |
| 2026-12-22 | Coder limit raised from 4 to 6 for now. Still one session at a time on the main game files. | Owner ("2 additional coders") |
| 2026-12-22 | Keep the full effects: no automatic quality or trimming for speed before v2.0.0 ships (drops item 1 of `docs/handoffs/1.31.0-perk-looks-auto-quality.md`). Room label and Codex pop-up fixes go into stage 4. After 2.0: fixes only (2.0.1-2.0.3) until 2.1, the library. | Owner |
| 2026-12-22 | Balance end point: a fully upgraded bot beats the last chapter 1 time in 5. From book 3 enemy speed is capped at wing 18's level and health tops out near 3x; the mechanic carries the rest. Targets in `docs/plans/books.md`, used from stage 2. | Owner |
| 2026-12-22 | Looks for the other 9 perks chosen (stage 11). After v2.0.0 is live, not before: the library, second Masterworks, Final Notices; these replace kit levels (on hold), and prices need the owner's OK. | Owner |
| 2026-12-22 | The books release is marked v2.0 and gets one bigger notice on the title screen, replacing the small what's-new cards of its stages. App icon and name unchanged. | Owner (icon part: product rule) |
| 2026-12-22 | Looks: The Quiet One = A The Last Shift (https://claude.ai/artifact/PoTAUKn1nbeScMRQkiLBXB); Ink, Zap and Crit = A Full costume (https://claude.ai/artifact/TAqjZYoXHzpbQED6DwGV3h). | Owner ("A is cool") |
| 2026-12-22 | Books plan: seven books (Night Shift, Sunken Stacks, Horror, Western, Overgrown Conservatory, Clockwork Archive, Unwritten), 17 stages, one release v2.0.0, one final test, one "ship". Replaces the noise brief's playtest, tester and ship steps. | Owner |
| 2026-12-22 | Up to 4 coders at once (art sessions count, testers don't) while usage limits are doubled; back to 2 when the owner says so. Art in Opus, code in Sonnet. Planner decides the rest and doesn't wait. | Owner |
| 2026-12-22 | Menu = the Shelf; hearts = option A, gold hearts, never more than 5 on screen. From stage 4 difficulty rises within each book, and each book ends harder than the last. | Owner |
| 2026-12-22 | New chapters are wings 19-43 (Horror 19-23, Western 24-28, Conservatory 29-33, Clockwork 34-38, Unwritten 39-43); wing 18 cleared opens The Horror on old saves. | Planner |
| 2026-12-22 | Horror cast: The Quiet One, Squeaker, Long Arm, Whisperer, boss Mort Script (working names). | Planner; owner can change before "ship" |
| 2026-12-22 | 1.32.0 = noise (kills raise it, louder pays more and wakes more, SHHH! banks the bonus) + instant Masterworks at 3/3, story and endless; noise is story only. | Owner approved the build handover |
| 2026-12-15 | Cast redesign = Toon polish (A), all 11 characters in 3 releases (R1 courier + 5 common, R2 coin/eel/boat + elites, R3 bosses); world, lighting and rooms unchanged. Owner prefers polishing what's there over reinventing (overruled ¾ view, Bouncy, Papercraft). | Owner: "feels very basic and unpolished", "A Toon polish", wild worlds "too big of a scope" |
| 2026-12-15 | Player model: keep top-down A, push it with motion (13 ideas) + shaded paper-puppet parts, Punchy feel (not Bouncy); no freeze on every book hit (existing hit-stop budget stays). Folded into `docs/handoffs/cast-r1-toon.md`. | Owner: "I like A", "bounce is too much, just punchy", no dust/sweat |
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
