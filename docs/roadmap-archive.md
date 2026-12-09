# Roadmap archive

Shipped history and done items moved out of ROADMAP.md on 2026-11-24 to keep it short (it is read at the start of every session). Nothing here is open.

## Planning 5 state (2026-11-25, all shipped or superseded)
- **Live:** v1.16.1 (6e23f80), Pages + CI green first try (2/2 since the build → deploy split). = Act II wings 9 rooms (elite 5,
  survive 7 in wing 11, boss 9), +15% enemies (ACT2_BUDGET_MULT 1.15), wing 11 boost 1.25 / wing 12 boost 1.22 + elite 0.14 + gap 0.75;
  **bug fix:** walkers used `arena.solid` for line of sight and stood at pond shores forever (now `walkGrid()`); What's-new card
  blocks taps except the version line, text "New in 1.16", flag `whatsnew-1.16.0`. Bot (max Renos, 180/wing): 10 52%, 11 38%, 12 31%;
  fresh save 0% in Act II. Before: 1.16.0 Act II wings 11–12 (live 08:30 UTC).
- **Ready, not shipped:** v1.16.2 `claude/buttons-bannedbook` (27ecfef, being rebased on 1.16.1 by coder
  `session_014kswNmfiiQKdCmUrzteg2D`): DASH right 1.35em/bottom 6.7em, SHHH 7em/1.6em, #touchUI fixed to the screen (likely cause of the
  owner's bigger iPad gap), pause + guide Skip clear of iOS status/HUD, Banned Book +75% dmg / pierce 1 / lose ⅓ max hearts. Tester passed
  except balance: take vs walk (60 runs, half Renos) wing 7 87/75, wing 10 50/33 (target ±5). **Needs owner: balance call + "ship".**
- **Owner is playtesting** (log only; start nothing until "done testing"). Log so far:
  1. bug: wing-cleared screen (iPad) — bottom buttons cover the "not ranked" line; rule: every screen fits without scrolling.
  2. balance: Banned Book B (+75%, pierce, −⅓ hearts) — in 1.16.2.
  3. feature: Renovation cards show the benefit now → next level.
  4. fix: "+1 book" perk extra books fly side by side (parallel), not angled outward.
- **Owner said "done testing" + approved (13:45 UTC):** 1.16.2 with Banned Book **A (+50% dmg)**, ship authorized; 1.16.3 = playtest notes 1, 3, 4 in one release (Trilogy 2–4 books side by side), coder `session_014kswNhXrL8KCuKhNuJym7M`, needs owner "ship". **Level plan (owner: go):** wings 13–15 next with gentle steps (max-Reno bot targets ~28 / 25 / 22%, wing 15 new boss), then Book Bag (Renovations 2.0, `docs/plans/renovations-2.md`) before wings 16–20 (target ~20% at wing 20). Max Renovations cost ~5,180 fines total, so most players are maxed by wing 11–12. **Next planner task: 3-option wing-15 boss page** (concept, attack patterns, Sunken Stacks look), then the 13–15 handoff.
- **Usage (owner asked):** planner session was the biggest cost ($37 by 13:45 vs coders $10 / $1.4 / $0.3, testers $1.3 / $0.4): a long planner context is re-read on every check-in. Rules: start a fresh planner per ~half day (handover via this section); one start check, then rely on the coder's report message (it wakes the planner) plus one late fallback check; testers stay (caught 4 real bugs today) but re-run the bot only when the coder's numbers are near a target edge; coders run full `npm run qa` once at the end and cap bot tuning at baseline + 3 passes.
- **Open decisions (lower priority):** Banned Book still +12–17 pts over walking (A +50% dmg = planner pick, B drop pierce, C leave);
  Act II is 0% on a fresh save (intended end-game, or soften?); optional heart refill after room 7 in Act II.
- **Planner rules learned today (CLAUDE.md):** push the handoff before starting a session, full prompt in `create_session` (a task sent by
  `send_message` is untrusted and the session stops to ask); start check 5–10 min, then progress by size, 5-min check after any hiccup.
  A usage-limit stop kills coder turns: after a reset, message each coder "continue" and check 5 min later.
- **Roles / habits / deploys:** unchanged (see CLAUDE.md). Planner branch `claude/brave-galileo-jyg38o`.
- **Next (owner-approved, not started):** cat readability; strong perks (tester data); Act II wings 13–20 + 2 bosses + crab; later
  Acts III/IV, Book Bag, Player look. Owner to do: phone checks (aim, buttons, swipe vs iOS back, 7-tap switch, eels/boats, water fps,
  Act II islands rooms: no enemy stuck at a shore); GitHub secret `QA_PRIVATE_TERMS`; secret scanning + push protection.


## Older decisions (2026-11-21 to 23, all shipped)
| Date | Decision | Why |
|---|---|---|
| 2026-11-23 | Release plan approved: 1.12.1 bugs + 1.12.2 polish (parallel) → 1.13.0 new players + 1.13.1 app basics (parallel) → 1.14.0 builds → 1.15.0 player look. Max 2 coders at a time (usage limits). 1.12.x: ship if all good | Owner |
| 2026-11-23 | Orientation can't be locked by a web page on iPhone (manifest already says landscape; Android installs honour it), so the rotate overlay stays as the fallback. Add: Home Screen nudge, save backup code, offline play (service worker), sound-after-app-switch check | Owner asked for missing basics; planner audit |
| 2026-11-23 | Keep the fun names; add plain captions under them, always shown (A). Show menus as they're earned (B) | Owner: testers find it unintuitive because terms aren't standard, but the fun names stay. Mock-up approved (title screen captions) |
| 2026-11-23 | Add a guided first room (controls: move, auto-throw, DASH, SHHH) for first-time story players, skippable, shown once; plus a bot check of wing 1 rooms 1–3 at a fresh save, smoothing only if there's a spike (difficulty-only-goes-up still holds) | Tester feedback via owner: first level too difficult. Teaches controls, not perks (perks stay just-in-time) |
| 2026-11-23 | Story mode hides the score (HUD and story end screen); the combo counter stays as feedback. Endless unchanged. Combo-pays-fines considered later with the cursed-book rebalance | Owner: score does nothing in story (unranked, fines fixed per room) |
| 2026-11-23 | Owner is playtesting and dumping notes; planner collects them and decides how to split releases afterwards | Owner |
| 2026-11-23 | Enemy art: look C "Blend" (own face + own outline per enemy); glowing eyes in the dark: not now | Owner, from the 3-option proposal |

## Shipped plan rows
| Version | What | Status |
|---|---|---|
| 1.3.1 | **Stuck fix:** shelf gaps ≥ 60 px, player 18 px wide against shelves (22 vs enemies), corner assist | Shipped 2026-11-21; owner playtest: no longer cramped. Handoff: `docs/handoffs/1.3.1-stuck-fix.md` |
| 1.3.2 | **Smaller patron shout:** Loud Patron ring reach 280 → 196 px | Shipped 2026-11-21 together with 1.4.0 |
| 1.4.0 | **Landscape only:** "rotate your phone" screen in portrait, manifest `orientation: landscape`, update CLAUDE.md / README / QA devices | Built by coder session "Overdue · v1.4.0 landscape only" (branch `claude/landscape-only`), reviewed and merged with 1.3.2 by the planner; shipped 2026-11-21. Handoff: `docs/handoffs/1.4.0-landscape-only.md` |
| 1.4.1 | **Remove the meme book-title text:** HUD bottom line, wave-banner subtitle and floating kill titles (catalogue kept: bosses are named after authors) | Shipped 2026-11-21 (with 1.5.0) |
| 1.4.2 | **Menus fit:** sticky Back row on every menu, Renovations/Settings fit short screens, safe areas (Codex Back was cut on every device) | Shipped 2026-11-21 (with 1.5.0) |
| 1.5.0 | **Build strip:** owned perks as chips with short names, combo partner glows, tap a chip for details | Shipped 2026-11-21 (live, b6e745d), incl. reset note kept on short screens |
| 1.6.0 | **Room shapes per story wing:** aisles, pillars, maze, reading room, bridge (+ today's scatter); 2–3 per wing; rooms 5/10 open; endless layouts unchanged | Shipped 2026-11-22 with 1.7.0 (7ebfdad) |
| 1.7.0 | **Pick your next door** (story): 2 doors after rooms 1–3 and 6–8: 💰 Rare Books (+0.5 elite share, ×2 fines), ☕ Break Room (heal 1, ×0.5 fines min 3), 🎲 Mystery Shelf (cursed book or bonus perk); 🚪 Stacks replaces Break Room at full HP | Shipped 2026-11-22 (7ebfdad); owner balance-testing. Balance bot: `npm run balance` |
| 1.7.1 | **Balance fixes:** Rare Books option C (+30% enemies; from wing 4 elites +50% HP, fire 30% faster), SHHH ready each story room, Mystery bonus-pick label, end-screen buttons never cover text | Shipped 2026-11-22 (a19bd61). Bot: Rare Books wing 4 half-save clears 10% → 0%, fines/run 102 → 66 |
| 1.8.0 | **Story polish:** wing intros, boss taunts, cleared lines; door after the elite room; original parody names for all 10 catalogue authors | Shipped 2026-11-22 (0d559a0) |
| 1.9.0 | **7-room wings + ⏱️ Survive rooms:** elite at 4, boss at 7, difficulty envelope kept (rooms map onto the old curve), fines rescaled; Survive 30 s rooms (never 1/4/7, ≤1–2 per wing) | Shipped 2026-11-22 (cf4c466). Survive budget ×1.15; owner to judge whether harder is needed |
| 1.10.0 | **Auto-aim off setting:** twin-stick style, throw only while a 2nd finger is down, toward it; default stays on | Shipped 2026-11-22 (3a8c1e0) |
| 1.10.1 | **Mobile only:** desktop QA target removed (iPad mini added to full screens), touch-first How to play (no WASD/mouse; one line on 2nd-finger aiming), outdated boss text fixed | Shipped 2026-11-22 with 1.10.2 (49a845a) |
| 1.10.2 | **Aim joystick:** second finger becomes a floating aim stick (drag direction, deadzone), drawn like the move stick; also overrides auto-aim while deflected | Shipped 2026-11-22 (49a845a; Pages deploy green on 3rd attempt) |
| 1.11.0 | **Learn perks as you go:** one-time tips (stack to 3/3, combos), Masterwork previews at 2/3, UNLOCKED + reason on special cards, level-up pips, Perks box in How to play, "Show tips again" (new key `overdue.tips.v1`) | Shipped 2026-11-22 with 1.11.1 (416b4d4) |
| 1.11.1 | **Fill the screen:** arena widens to the phone's shape (no black side bars; iPhones were at 81–88% fill), title fits on iPad mini / iPad Safari, QA fill ≥ 95% + more phone sizes + rotation checks | Shipped 2026-11-22 (416b4d4) |
| 1.11.2 | **Polish:** door key numbers off the icons; touching shelves draw as one solid wall (bridge/maze/reading) | Shipped 2026-11-22 (0e037ea) with the QA trim |
| 1.11.3 | **Balance pass (bot-driven):** bot now reports per-room death share + reach-conditional death rate (handles Survive); Survive budget ×1.15 → ×1.2 (only outlier; partly fixed, capped by the difficulty-only-goes-up test). Elite room 4 and Rare Books: fine | Merged into planner branch (d04bba9), reviewed: 67/67 tests, QA all green 2m50s. Shipped 2026-11-22 (4fda8ab; Pages deploy green 1st attempt). Open: Survive still easy (6/15 cells < 0.6×), wing 4 room 5 spike (54% of deaths), wing 1 room 6 (40%). Reports: `docs/balance/1.11.3-*.md` |
| 1.11.4 | **Survive rooms build up + spike rooms:** Survive spawns 20/30/50% over 0–20 s (same total; pooled Survive death rate 0.55× → 0.68× of plain rooms, 11/16 cells ≥ 0.6×); reading-room openings 2 → 4 cells (story only); elite room budget ×0.6 → ×0.75. Wing 4 room 5 rate 67% → 53%; wing 1 room 6 18% → 8% but still 50% share (few deaths overall) | Shipped 2026-11-23 (3c5a509), reviewed: 68/68 tests, QA all green. Handoff: `docs/handoffs/1.11.4-survive-and-spikes.md` |
| 1.12.0 | **Enemy readability:** look C "Blend" is the only enemy look (own face + outline per type, one-tube worm, hopping bunny, elite gold outline + crown); patron ripple only in the last 0.5 s of charge-up; A/B/eyes removed | Merged into planner branch (5a42ede), reviewed: 72/72 tests, QA 0 failures, perf boss 0.92x/61 fps, wing 10 0.93x/61 fps. Shipped 2026-11-23 (5c67b92). Handoff: `docs/handoffs/1.12.0-enemy-art-final.md` |
| 1.12.1 | **Bugs:** rotate overlay stuck after app switch, Back bar edges, 4–5 perk cards fit, Codex toast over game-over, sound after app switch, CI flake | Merged with 1.12.2 and shipped as v1.12.2 (planner review: 73/73 tests, QA all green). Handoff: `docs/handoffs/1.12.1-bugs.md` |
| 1.12.2 | **Polish:** skip single-door screen, free perks as a card, banish animates one card, redundant UI removed (+ no "!" on crits), Mystery wording + "1 of 2", hide story score | Shipped 2026-11-23 with 1.12.1 (planner review: 73/73 tests, QA all green; screenshots: 5 cards one row, door badges gone, no story score). Handoff: `docs/handoffs/1.12.2-polish.md` |
| 1.13.0 | **New players:** plain captions + earned menus, guided first room, wing 1 rooms 1–3 check, Survive clarity (timer, goal, max 1/wing) | Merged with 1.13.1 into planner branch, reviewed: 91/91 tests, QA all green (+ patron ring 196→157). Shipped 2026-11-24 as v1.13.1. Handoff: `docs/handoffs/1.13.0-new-players.md` |
| 1.13.1 | **App basics:** Home Screen nudge, save backup code, offline play | Merged with 1.13.0 as v1.13.1, reviewed (pages.yml copies sw.js; kill switch documented). Shipped 2026-11-24. Handoff: `docs/handoffs/1.13.1-app-basics.md` |
| — | **QA trim** (tooling): full flow on 3 devices, fit-only on 4, parallel contexts; target ~5 min | Merged: QA 11 min → 3 min (full flow on 3 devices, fit-only on 4, parallel); `--full` ~3.5 min |

### 1.3.1 phone checklist (wing 1, rooms 1–10)
1. Run through gaps: no rubbing. 2. Steer slightly into a shelf end: slide around it. 3. Straight into a shelf face: stop, never pass through.
4. Same at ~45° (known weak spot: assist needs mostly-straight movement). 5. Dash along/into shelves. 6. Enemies don't box you in or get stuck.
7. Narrow dodges feel fair. 8. Room 5 elite and room 10 boss have room to dodge. 9. The Stacks (wing 5), if unlocked. 10. Still cramped? (decides 1.5.0)
Report problems as "row + wing/room + what happened".

## Done queued items (shipped in 1.11–1.13)
**Analytics (owner, 2026-11-24):** proposed A: on-device run log (version, wing, room reached, what killed you, perks in order, doors, Renovations, time) + "Share stats" code like the backup code; no server. Same measurement as the bot's damage-by-source. Owner chose A (2026-11-24): built in 1.14.0.
**Queued fix (owner, 2026-11-23):** when the door screen has only one door (e.g. the fixed ★ elite door), don't make the player tap it: skip the screen and go straight in, with a short banner/toast ("★ Elite room next") so it isn't a surprise. Code: `showDoors()` in `src/main.js` already detects `offer.length === 1` ("the next door"). **Queued fix (owner, 2026-11-23):** free random perks at the start of a room/run are only a 1.6 s text toast (`toast()`), easy to miss under the room banner: 🎒 Head Start perks (`startRun`) and 🎲 Mystery Shelf cursed books (`resolveMystery`). Show each as a small perk card (icon, name, the plain gain line) for ~3 s, non-blocking, tap to dismiss, and pulse its chip in the build strip. **Queued fix (owner, 2026-11-23, Duo screenshot):** with 4 perk cards (Renovation "catalogue") the pick screen wraps 3 + 1 on the Duo and pushes the build strip off screen. Measured: iPhone 13 and iPad fit 4 in one row; iPhone 15 Pro Max overflows by 25 px ("Tap a card" below the fold). Fix: 4 (and 5) cards always one row, cards shrink to fit, no scroll at any QA size; add a QA check with `game.cards = 4` and 5. **Queued fix (owner, 2026-11-23): Survive rooms clearer and less samey.** (a) Timer too small: today a 13 px HUD line "⏱️ Survive 0:30" (`main.js` ~1990). Make a big countdown (top centre, ring or large digits), pulsing in the last 5 s. (b) Objective not clear: banner/first-time tip "SURVIVE 30 s — stay alive, you don't need to clear the room". (c) "Not 2 Survive rooms in a row": data never has them adjacent (`SURVIVE_ROOMS` gaps ≥ 3), so owner likely felt 2 per wing was too many. Planner default: at most 1 Survive per wing (pending owner confirm); keep the difficulty-ordering tests green. **Queued bug (owner, 2026-11-23, high priority):** after switching apps and coming back in landscape, the "plays in landscape / turn your phone sideways" overlay stays up. Cause (code read): the overlay only re-checks on `resize` (`updateRotateOverlay`, `main.js` ~85–96) using `innerHeight > innerWidth * 1.15`; iOS fires a portrait-sized resize while the app is in the background/app switcher and often no resize on return. Fix: ignore resizes while `document.hidden`; re-check on `visibilitychange` (visible), `pageshow`, `orientationchange` and `matchMedia('(orientation: portrait)')` change, plus a re-check after ~300 ms; re-run `applyLayout()` on the title screen at the same time. QA: simulate hidden → portrait resize → visible in landscape, overlay must be hidden.
**Queued bug (owner, 2026-11-23, Codex screenshot):** the pinned bottom row (Back) floats above the bottom and is narrower than the screen, so scrolled list items show through below and beside its dark band. Reproduced: iPad 1180×820 row ends 24 px above the screen bottom and spans 103–1077 of 16–1164 px; iPhone 13 gap 6 px. Cause: `position: sticky; bottom: 0` sits inside the `.screen` padding (`game.css` ~394, ~413), and `width: 100%` is the content box. Fix for every screen with the pinned row (Codex, Hall of Fame, Renovations, Story, Settings, game over): band reaches the screen's bottom edge and full width (negative margins = the screen padding, safe-area padding inside the band). QA: extend "pinned row covers nothing" with "band reaches bottom edge and spans the width while scrolled".
**Queued fix (owner, 2026-11-23):** Banish animates every card: the click handler (`main.js` ~539–549) calls `renderCards(next)`, which re-deals all cards. Fix: only the banished card leaves (slides/fades away, optional red ✕ stamp), the replacement deals into that same slot; other cards don't move. Respect reduced motion.
**Queued fix (owner, 2026-11-23): remove redundant UI.** (a) Door number badges on touch (keyboard hints; perk cards already hide theirs with `body.touch .cards .card .key`, doors don't: `game.css` ~476). Owner confirmed all (2026-11-23): (b) "Tap a door." / "Tap a card." under titles that already say pick/choose (`index.html` 116, 122), and freeing that line helps the 4-card fit; (c) title-screen 3-line "On a phone: …" hint repeats How to play and "On a phone" is moot in a mobile-only game: one short line, or show only until the first run; (d) "NEW" ribbon on every card early on says nothing when all cards are new; (e) the big black hole-punch dot at the bottom of each perk card reads like a control next to the level pips.
**Queued fix (owner, 2026-11-23):** drop the "!" after critical-hit damage numbers (`main.js` ~1294, ~1297); crits stay gold and bigger, so the size/colour still says "crit".
**Queued fix (owner, 2026-11-23):** Mystery Shelf card wording hides the risk: "A surprise when you clear it" → "Same room · 50/50: bonus perk or a cursed book" (`DOORS.mystery.line` in `src/doors.js`; same room difficulty as The Stacks, prize via `mysteryPrize`).
**Queued fix (owner, 2026-11-23):** owner unsure why a Mystery room gave 2 perk picks (intended: the bonus-pick prize, then the normal pick). The first screen's title "🎲 Mystery Shelf: bonus perk!" isn't enough. Make it explicit: first screen "🎲 Mystery prize: bonus pick (1 of 2)", second "Room N cleared — your normal pick (2 of 2)", plus 2 pips at the top.
**Queued fix (owner, 2026-11-23):** hide score in story (HUD top right, `drawHUD` ~1979; story game-over/wing-cleared stats), keep combo counter. Endless untouched.
**Queued feature (owner, 2026-11-23): guided first room.** First story run only (flag in the tips key `overdue.tips.v1`, additive), ~60 s, skippable: few slow bunnies + "Drag anywhere to move. Books throw themselves." → one charger + "Tap DASH to dodge" → small crowd + "Tap SHHH to push them back" → cleared → normal perk pick. Doesn't count toward difficulty tests (it replaces wing 1 room 1 only that first time) or must stay ≤ room 1.
**Queued balance (owner, 2026-11-23):** bot wing 1 rooms 1–3 at fresh save (≥ 60 runs); smooth only a clear spike; `story-meta` tests unchanged.
**Queued feature (owner, 2026-11-23): plain captions + progressive menus.** (A) Small grey caption under fun terms, always on: Story "7-room levels with a boss", Endless "survive as long as you can", Renovations "permanent upgrades", Hall of Fame "high scores", Library Codex "your collection"; also in-game: Banish "never offer again", Renew "reroll", fines in HUD/end screen labelled, Masterwork "max-level bonus", Collected Works "perk combos", door screen "choose your next room". Approved mock-up: `0.62em`, ~62% opacity, under the label. (B) First run: title shows only Story + How to play (+ Settings); Endless after the first story run, Renovations after the first fines are banked, Codex after the first perk is collected, Hall of Fame after the first endless run. Derive from existing saves (`overdue.progress.v1`, `overdue.codex.v1`, `overdue.halloffame.v1`) so returning players see everything; no reshaping.
**Queued basics (owner, 2026-11-23):**
- **Home Screen nudge (high):** iPhone Safari never prompts install and can delete a site's localStorage after 7 days unused (Home Screen apps exempt). After the first wing cleared, a one-time friendly card: "Add Overdue! to your Home Screen to keep your progress safe" with the 2 Safari steps; never shown when running standalone (`navigator.standalone` / `display-mode: standalone`); can be dismissed for good. New key in the tips store (additive).
- **Save backup code (high):** Settings → "Copy backup code" (all player keys: settings, best, name, halloffame, codex, progress, tips) as one text code; "Restore from code" with confirm. Validate + `normalizeProgress()`; never wipe on a bad code. Unit tests for round-trip and bad input.
- **Offline play (medium):** service worker: cache-first for the game file, icons, manifest; background update check (keep `version.json` + the existing update bar "tap to reload"); kill switch (a newer SW can unregister itself); QA offline test (load once → `context.setOffline(true)` → reload → game starts) and an update test (new version replaces old).
- **Sound after app switch (medium, check first):** iOS can leave the AudioContext suspended/interrupted after switching apps; today `sound.init()` only resumes it at run start (`src/audio.js` ~30). Resume on `visibilitychange` (visible) and on the next touch.
**Old playtest list (Survive difficulty, wing 1 room 5 spike, Rare Books from wing 4, wider phone arena edges, tip timing): dropped by owner 2026-11-24**; the 1.14.0 bot rebalance remeasures the first three, the last two had no complaints. After 1.14.0: owner playtests wings 7–8 + one Orbit run. Then a balance pass (B), Daily Shift (C), Rescue rooms (D). Room Atlas regenerated for v1.11.2 (2026-11-22).


## Archived 2026-11-25 (planning 4)

### Plan rows (shipped)
| Version | What | Status |
|---|---|---|
| 1.14.0 | **Rooms +20% (story) + late game reachable + perk fixes + run analytics:** story grid ~+20% per side (HUD same size), run log `overdue.runs.v1` + Share stats, bot tooling (max Renovations, damage by source, forced/banned perks); wing scaling flattened (HP/budget/boss HP/speed etc.), Orbit fair version, Dewey×Interlibrary first-trip homing, Speed Reader +1.2/lvl, Footnotes +15% | Shipped 2026-11-24 as v1.14.1 with 1.14.1 (planner review: 101/101 tests, QA 800 green, perf boss 0.94x/61 fps). Bot after: half wings 4–10 63/45/32/53/12/45/7%, max 8 53%, max 10 15%. Open (1.14.2, after owner playtest): wing 8 room 5 maze, wings 7/9 easier than neighbours, 3→4 cliff 27 pts, Orbit L3 6% of damage (target 15–30%), Spine Breaker 100% clears. CI docs paths-ignore not applied (auto-mode blocked; owner can edit ci.yml). Reports: `docs/balance/1.14.0-*.md` |
| 1.14.1 | **Rare Books better pick + cursed books:** Rare pick +1 card with one guaranteed combo/Masterwork card, Rare door softened (owner A); cursed upsides (Lights Out +50% fines, Loud Reader bigger SHHH + stun, Banned Book +1 pierce); Mystery cursed prize = Take it / Walk away | Shipped 2026-11-24 (with 1.14.0). Post-merge bot (half, n=30): Rare vs safe wings 4–7 93/83, 67/80, 40/43, 50/70%. Nit: "Walk away" wraps to 2 lines |
| 1.15.0 | **New perks (shipped 2026-11-24, 2a173d3):** 6–8 new perks + effect combos (genre-inspired: angles, status effects, on-kill, risk/reward, helpers), from a 3-option proposal | Proposal ready (2026-11-24), owner picked the mix (2026-11-24); independent balance review done: `docs/plans/perks-balance-review.md` (orbit no page-blocking before Surround Sound, bosses immune to stun/freeze, Margin Notes side books don't home, no chains from chain damage, Last Chapter capped). Page (private): https://claude.ai/artifact/BKrDdNKrMjbVQyxuBcDKRX · spec incl. 1.14.0 perk fixes: `docs/plans/perks-new-and-fixes.md`. Planner pick: mix (Leaky Pen, Cold Storage, Static Cling, Margin Notes, Last Chapter, Library Cat, Pop-up Book + 5 combos); effect colours must not read as book blue. Also: "What's new" card + NEW badges on new perk cards (see Decisions) |
| 1.16.0 | **Book Bag (Renovations 2.0 A):** kits bought once, pack before a run, gain + cost; drop Forbidden Satchel and Fire Drill | Planned |
| 1.17.0 | **Player look:** art agent → 3 looks → owner pick → final, layered for cosmetics | Planned (2 sessions) |
| — | **Bigger map (parked):** ~40×24 cells (1.7× floor), camera follows the player with a dead zone; light layer screen-sized (same look; owner OK needed since CLAUDE.md says keep lighting); auto-aim only on screen; spawns just off-screen; edge arrows for off-screen enemies; perf budget must hold. Build behind `?bigmap=1` first | Parked: 1.3.1 fixed the cramped feeling. Revisit only if it comes back |

Shipped releases 1.3.1–1.13.1 (with review numbers and handoff links): `docs/roadmap-archive.md`.


### Decisions 2026-11-21 to 2026-11-24
| Date | Decision | Why |
|---|---|---|
| 2026-11-24 | Privacy: history audit clean (203 commits: no emails except Claude noreply, no owner name, no save/backup/stats codes, no big binaries). CLAUDE.md rule: tester exports never committed; no new network calls without OK. Queued after 1.15.0: stronger QA scan (`docs/handoffs/1.15.1-privacy-scan.md`); owner to enable GitHub secret scanning + push protection | Owner asked how to verify nothing from players leaks to the public repo |
| 2026-11-24 | Status colours A: ink violet `#9a6bff`, chill cyan `#74e6ff`, static lime `#c8ff4d`; Pop-up Book ring teal + white (not gold); Annotated Edition card text drops "ink" | Owner picked A (planning 4) |
| 2026-11-24 | Rare Books door softened (A): elite share +0.5 → +0.35, budget ×1.3 → ×1.15, from wing 4 elite HP +50% → +30% and fire 30% → 15% faster; ×2 fines and the new Rare pick stay. Rare ≈ safe door in wings 4–7 (bot); re-check after the 1.14.0 merge | Owner picked A (1.14.1) |
| 2026-11-24 | "What's new" for players: a one-time card only for big releases (first use 1.15.0 new perks), plus NEW badges on new perk cards the first time each is offered (cleared once seen/tapped), reusing the 1.13.0 earned-menus pattern. No popup on small releases. Flags additive in `overdue.tips.v1` (last seen release + seen perk ids). Goes into the 1.15.0 handoff | Owner (from a side chat) |
| 2026-11-24 | Old playtest list dropped; replaced by one focused playtest after 1.14.0 (wings 7–8 + an Orbit run) | Owner: 'drop it' (bot covers it) |
| 2026-11-24 | New perks (1.15.0): bosses are immune to freeze and stun (they take +25% damage while chilled instead); elites and normal enemies get a 3 s cooldown after a freeze. Applies to Cold Storage/Deep Freeze, Superconductor, Static, Library Cat/Stray Colony, Orbit. Balance-review changes accepted (Margin Notes side books don't home, Last Chapter cap, Crossfire +50% radius capped, chains never start chains, Static L1 / Cat L2 buffs). Status colours: 3-option page before 1.15.0; static not gold (clashes with elite outline and crits) | Owner picked A |
| 2026-11-24 | Bigger rooms (+20%) apply to story only; endless keeps today's grid (seeds and Hall of Fame stay comparable) | Owner picked A |
| 2026-11-24 | Rooms 20% bigger (phone grid 34×16 → ~40×19): HUD/buttons keep their size, lamps and shelves scale with the room. First part of 1.14.0, before balance tuning. Bigger-map-with-camera stays parked | Owner (mock-ups of today / +20% / +40%) |
| 2026-11-24 | New perks: owner wants the proposed mix (Leaky Pen, Cold Storage, Static Cling, Margin Notes, Last Chapter, Library Cat, Pop-up Book + Brittle Pages, Conductive Ink, Superconductor, Ink Bombs, Crossfire) for 1.15.0, adjusted by the independent balance review; Audiobook "blocks pages" questioned by owner (too strong) | Owner |
| 2026-11-24 | Order: 1.14.0 late game + perk balance → 1.14.1 Rare Books + cursed → 1.15.0 new perks → 1.16.0 Book Bag (Renovations A, kits permanent) → 1.17.0 player look. Dewey + Interlibrary is dominant (never miss); Audiobook Orbit useless; new perks take inspiration from genre classics (mechanics only, original names) | Owner |
| 2026-11-24 | Loud Patron shout ring reach −20% (196 → 157 px), story and endless; added to the 1.13.0 coder | Owner: still too big for the small rooms |
| 2026-11-24 | Late-game reachability: NO free starting perks. Measure with a maxed-Renovations bot save (wings 6–10, ≥ 60 runs), then flatten the steepest per-wing dials (enemy HP +22%/wing compounding with budget) toward: maxed Renovations wing 8 ~40%, wing 10 ~20% clears (bot). Top item of 1.14.0 | Tester: wing 8 extremely hard even with all Renovations; planner math: wing 8 ≈ 6× the damage-per-second of wing 1 with the same starting power |
| 2026-11-24 | More Renovation tiers: yes, but owner finds pure stat tiers one-dimensional; planner to propose Renovations that change how you play (sidegrades/unlocks), not just +numbers | Owner |
| 2026-11-23 | Difficulty: gentle smoothing only. Soften the two cliffs (wing 3→4 and wing 7, tester feedback) so each wing is a steady step up; don't lower the overall difficulty; wings 9–10 stay the real challenge. Target, half Renovations: wing 1–2 ~85%, 3–4 ~65%, 5–6 ~50%, 7–8 ~35%, 9–10 ~20%; no wing > ~15 pts harder than the one before | Owner: 'slightly less difficult', keep it interesting. Bot: wing 3→4 72%→11%, wings 8/10 0% |
| 2026-11-23 | Rare Books door gets an in-run reward, option A: after clearing, the perk pick shows +1 card and one card is guaranteed to complete a combo or advance a perk toward its Masterwork. Keeps ×2 fines. Target: rare clear rate ≈ safe door in wings 4–7 (bot) | Owner playtest; today the only reward is meta fines, so the door is a trap for winning the run |
| 2026-11-22 | Off-centre title seen on the owner's "Duo" device: not fixed. Optimise for normal iPhones (iPad keeps filling the screen) | Owner: "it's fine, I'm on the Duo, optimise for normal iPhones". Title measured centred on iPhone 13 and on iPad sizes |
| 2026-11-22 | Arena follows the phone's aspect up to ~2.2:1 so phones fill the screen; 16:9 and iPad grids unchanged | Owner saw black side bars on iPhone |
| 2026-11-22 | Teach perks just-in-time (learn as you go), not a tutorial run | Owner: players don't understand perks |
| 2026-11-22 | Second-finger aiming becomes a floating joystick (drag to aim), not aim-at-finger | Owner: pressing all over the screen to shoot left makes no sense |
| 2026-11-22 | Mobile only (option A): desktop unsupported and dropped from QA, code kept; iPad + gamepad stay. How to play becomes a simple touch-first list (no WASD/mouse) | Owner: "stick with a mobile game moving forward" |
| 2026-11-22 | Setting to turn off auto-aim; off = second finger aims and throws (twin-stick) | Owner |
| 2026-11-22 | Wings shrink to 7 rooms (elite 4, boss 7); add Survive room goal (Rescue/Thief not now) | Owner: shorter runs, rooms that play differently |
| 2026-11-22 | Door after the elite room: yes. Bosses keep random catalogue names (story + endless). Replace all real-person/trademarked catalogue authors with original parody names | Owner |
| 2026-11-22 | Rare Books option C; SHHH resets each story room (endless unchanged) | Owner playtest: wing 4 cleared easily, elite door not scary; SHHH should be fresh per room |
| 2026-11-21 | Story doors (v1.7.0) with the planner's default numbers; balance to be tuned after the owner plays | Owner: turn 10 fixed rooms into a route you plan |
| 2026-11-21 | Story rooms get shapes per wing; endless keeps today's generator | Owner: "every room feels the same"; endless must stay comparable |
| 2026-11-21 | Remove all meme book-title text (banner, kill pop-ups), keep author-named bosses | Owner |
| 2026-11-21 | Remove the meme book-title line at the bottom of the screen | Owner: it no longer serves a purpose |
| 2026-11-21 | Build strip shows names; combo partners are linked visually; chips open details | Owner: perk names are hard to remember |
| 2026-11-21 | Loud Patron shout reaches 30% less far (280 → 196 px), story and endless; thickness and speed unchanged. Done by the planner as an owner-approved one-line exception | Owner playtest: the ring felt too big |
| 2026-11-21 | After playing 1.3.1 the arena **no longer feels cramped**: the bigger map (1.5.0) is parked | Owner playtest |
| 2026-11-21 | Wide shelf gaps (≥ 2 cells) apply to **story and endless**. Endless waves are unchanged, but endless room layouts changed in v1.3.1, so newer Hall of Fame scores come from slightly easier rooms | Getting stuck on shelves was a bug, not intended difficulty |
| 2026-11-21 | Planner sessions plan; Sonnet coder sessions write the code (see CLAUDE.md "Session roles") | Planning keeps context; coding is delegated and reviewed |
| 2026-11-21 | Story mode is the focus for now | Owner priority |
| 2026-11-21 | Going **landscape-only** is agreed in principle (v1.4.0). It overrides the "portrait iPhone is the main target" rule in CLAUDE.md, which v1.4.0 must update | The game is only played in landscape; it makes the bigger map practical |

### Planning 3 → 4 current state (superseded)
## Current state (planning 3 → planning 4, 2026-11-24)
- **Live:** v1.14.1 (c36ac35, Pages run green 2026-11-24) = 1.14.0 (bigger story rooms, run log + Share stats, late-game
  flattening, perk fixes) + 1.14.1 (Rare pick, softer Rare door, cursed upsides, Mystery take/walk away). No coder running.
- **Planner branch:** `claude/brave-galileo-jyg38o` (= main + docs).
- **Owner habits:** short replies (tables, a pick, the one word needed); ships only on "ship"; playtest mode = numbered log only;
  3-option pages only for visual choices; 08:00 SGT morning update when going to sleep; max 2 coders (usage).
- **Token rules:** keep this file short (move shipped rows to `docs/roadmap-archive.md` at each release); filter tool output
  (failing lines, last result only); one roadmap commit per conversation; coders wait on background jobs, don't poll; review only
  the changed screens (2–3 screenshots). The owner compacts the planner chat when they choose (no fresh planner per release),
  so keep this section current: it must be enough to carry on after a compaction.
- **Gotchas:** parallel coders conflict in `CODEMAP.md`, `package.json`, `src/main.js`, `src/game.css`, `scripts/qa/run.mjs`
  (usually additive; after a merge run `node --check scripts/qa/run.mjs`). QA seeds a "returning player" save since 1.13.0.
  Coders sometimes report the planner branch name by mistake: verify with `git log origin/<branch>`. Pages runs can sit in
  "waiting" a minute. "Show tips again" also clears the 1.13.0 unlock flags (small follow-up if the owner notices).
- **Live: v1.15.2** (390c875, Pages run 31 green 2026-11-24; story enemy+boss HP −5%, bot p65 + --human; bot can't reproduce owner's wing-2
  difficulty, hearts lost mostly to ring shockwaves → next lever if still hard: ring readability/size/speed). Before that v1.15.1 (eb6e5de) = 1.15.0 new perks (2a173d3) + look & feel (bigger story enemies,
  sprite ×1.2 / hit ×1.1; orbit books ×1.6, radius 56; Margin ±22.5°; Crossfire text; boss phase: small tag, 1 s immune transform)
  + stronger privacy scan (owner to add `QA_PRIVATE_TERMS` repo secret). Coders for 1.15.0/1.15.1 archived.
- **QA-reliable merged** to main (8f9a912, owner "ship"; CI green): perf checks fail on game update ≤ 4 ms/frame and speed
  ≥ 0.85× (median of 5 samples); fps ≥ 50 hard only with a GPU, ⚠️ warning in software render. 3 UI flakes made deterministic.
  No coders running (all archived).
- **Next:** owner playtest of 1.15.2. If wing 2 still hard → ring shockwave readability/size/speed (main heart loss per bot).
  Then 1.16.0 Book Bag → 1.17.0 player look. Parked: shelf-piercing late-boss attack.
- **Owner phone checks (1.15.0 + 1.15.1):** What's new once; status icons readable; enemy size + hitbox fair; orbit books usable;
  Margin spread; boss transformation; stacked boss smooth; cat visible; new icons distinct. Parked: shelf-piercing late-boss attack.
- **Owner to do when convenient:** playtest wings 7–8 + an Orbit run on v1.14.1; phone checks: Take it / Walk away tap comfort,
  5-card Rare hand readability, Surround dimmed-book cue, Settings captions fit. Optional: add the CI docs `paths-ignore` to
  `.github/workflows/ci.yml` (auto-mode blocked coders from it; the owner can edit it on GitHub).
- **Later (only if the playtest still finds issues):** 1.14.2 tuning: wing 8 room 5 maze, wings 7/9 easier than neighbours,
  3→4 cliff, Orbit L3 too weak (6% of damage), Spine Breaker outlier. Then 1.16.0 Book Bag → 1.17.0 player look.

## Planning 11–12 state (moved 2026-12-09, all shipped or superseded)
W10 rare-policy bot numbers below could not be reproduced by the 1.27.0 tester (bot gives 0% at W10 for v1.26.3): treat as unverified.
- **Live: v1.26.3 (2517c58)**, Pages green 8 Dec; ships 1.26.1 + 1.26.2 + 1.26.3. Hearts always icons (rows of 5, god 15+"+"); lamp-pool light layer cached at 15 Hz (pixel-identical); every hazard page still glows (budget tried, removed: broke "keep lighting as is"); end-screen button row wraps instead of clipping (+16 QA edge checks); QA soak fixes (5 flakes; 2 rare left: iPad new-player beat 3, one unexplained QA crash). Boss load at 4x CPU: wing15 12.0, wing7 8.6, wing9 9.1 ms (limit 16.7). CI measures JS only: phone lag may be GPU fill-rate; next lever = lower light-layer resolution. Open: phone end-screen buttons ~20 css px tall (< 44); 3 heart rows at 15 HP cover ~95 px of floor on iPhone.
- Was live: v1.26.0 (ea4c8c3, dressing), Pages green 7 Dec.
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
- **Open owner questions:** (1) hold the no-perk baseline fix until player data (planner: yes); (2) accept near-misses: Elemental W7 33%
  vs 40, combo +26 vs +20 over next build at W10 (planner: yes); (3) players' answers on what "bored" means + pasted Share stats codes.
- **Balance (fixed bot, no Renos, rare policy, clear %):** Combo W10 90–93; Crit W10 67–68; Rate W10 67; Orbit W7 57–72 / W10 30;
  Elemental W7 25–33 / W10 0; None W7 20 / W10 0. Max Renos: Combo W14 92, Crit 95, Rate 77, Orbit 67, Elemental 30, None 18.
  **All bot numbers before 1.19.1 used a buggy bot** (no ring dodging, orbit kiting): old wing tables (w14 15%, w15 13%) need re-measuring.
- **Next milestone (wings 16–20 + Old Inkmaw):** first the decision review (CLAUDE.md rule) and real player signal on "bored".
  Then 1.20.0 wings 16–17, 1.21.0 wings 18–20 + Old Inkmaw; player art B (Book Courier) after.
- **Phone checks pending:** Harbourmaster ship vs notch / HP bar, anchor circle + ram line readable, golems in island rooms, wing 12 feel,
  rotation lock; new: orbit ring 70 fair/readable, ink/zap smooth on a late boss, combo throw still feels strong.
- **Process:** Overdue follows dev-sop v1.0 + the decision rule (dev-sop is at v1.3; upgrading Overdue is the owner's call). Planner branch
  `claude/fervent-edison-9nupth` (planning 10; brave-galileo merged in); sessions tagged `overdue` + role; coder/tester prompts start with `npm ci`.

## CLAUDE.md lessons-learned incidents (moved 2026-12-09; rules stay in CLAUDE.md)
| What slipped | Rule |
|---|---|
| Card colours were defined on `:root` and turned every menu dark-on-dark | Scope component tokens to the component; QA checks menu text contrast |
| A deploy was reported live but had failed | Check the Pages run is green before saying live |
| Late boss ran at 0.4x speed (hit-stop chained on every hit) | Perf budget (median of 5 samples): wave-15 boss with a stacked build ≥ 0.85x speed and game update ≤ 4 ms/frame; ≥ 50 fps fails only with a GPU, else ⚠️ warning (software raster swings 35-59 fps) |
| A privacy scan checked files but not commit messages | QA scans files *and* commit messages |
| Flow-field heap compared float64 keys to a Float32Array | Pure logic stays in pure modules with unit tests |
| QA checks with fixed waits flaked in CI (1.21.0, 1.21.2, 1.23.0) | QA waits use the step-until helper; `test/qa-timing.test.js` fails on a new unmarked fixed wait (from 1.23.1) |

