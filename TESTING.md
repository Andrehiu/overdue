# Test plan

Run `npm run qa` for every change, then work through the section(s) below that match what you changed.
The automated suite catches regressions; the manual checks catch things only a person (or a careful
look at the screenshots) notices.

## What `npm run qa` checks automatically

| Area | Checks | Pass criteria |
|---|---|---|
| Unit | All `node:test` suites (arenas, pathfinding, waves, perks, previews, versioning) | 0 failures |
| Screens, **full flow** on 3 targets: iPhone 13 landscape (844x390, Home Screen size), iPad landscape, iPad mini landscape 1133x744 (mobile only, no desktop target) | Title fully visible · arena fills screen · menu text readable · version label · run starts · perk cards render with plain text · Masterwork at 3/3 · pause + build strip · boss spawns · game-over text readable · score saves · Codex opens · **no page/console errors · no failed requests** (plus every row below) | Fill ≥ 95% of screen; menu text luminance > 0.5; card title luminance < 0.3 |
| Screens, **fit-only pass** on the other 4 sizes: iPhone SE 667x331, iPhone 13 Safari 750x342, iPhone 15 Pro Max 932x430, iPad Safari 1180x740 | Same layout checks as above, minus the rule/logic checks: title (fill, no scroll, every element on screen, contrast, version) · perk screen (cards, tip strip, build strip, popover on screen) · endless game over (stats readable, pinned row) · Renovations text · story wing select + story room fill · 4-card hand · door screen fit · room-7 boss + wing-cleared screen (buttons on screen with a big build, pinned row) · no page/console errors | as above |
| Menus (all 7 sizes) | Title, How to play, Settings, Leaderboard, Codex, Story, Renovations: bottom buttons on screen and tappable · pinned row covers nothing · How to play text/contrast | as listed |
| Upright phones | Held upright, the page is turned sideways (no overlay): landscape grid, fill ≥ 95%, title, shop, Book Bag, bookshelf and open book inside the stage, taps land · turning the phone keeps the fill and the title fits | as listed |
| Story + late fees (**full-flow targets only**; fit-only targets run the layout rows) | Renovations shop readable · buying spends fines and saves · the bookshelf and the open book (only chapter 1 open on a fresh save) · story room starts · 4-card hand fits the screen · elite room is all elites · Survive room counts down, keeps spawning and clears itself · room-7 boss · clearing chapter 1 opens chapter 2 | as listed |
| New players (v1.13.0, all 7 sizes, `--only=newplayer`) | Fresh save title shows only Story / How to play / Settings; returning save shows every menu and still fits · Story opens the shelf for a new player too, The Night Shift wears the Next tag and its Start begins chapter 1; in tester mode all seven books open, and the TESTER line lies on no button · guided room appears once on a fresh save (3 beats, DASH/SHHH highlights, can't die, same fines as room 1, perk pick follows, Skip works), never again · Survive timer big, on screen, clear of room label and pause button | as listed |
| Performance | Wave-15 boss, ~25 perks + Masterworks, phone viewport; story wing 10 room 6 (elites shooting) | Median of 5 × 2 s samples after a 4 s warm-up: game speed ≥ 0.85x and game update ≤ 4 ms/frame always fail; ≥ 50 fps fails only when a GPU is detected (SwiftShader/llvmpipe = ⚠️ warning, mode printed) (CI: ≥ 0.75x, fps not judged), books in flight ≤ 110 |
| App basics (v1.13.1) | Served under `/overdue/` with a 10-min HTTP cache like Pages: worker registers and caches · offline reload shows the title and a run starts · N → N+1: update bar appears, new build waits, tap → title shows N+1, opens offline, only newest cache kept · kill switch removes worker + caches · `--fragment` build has no worker · backup code copy / restore (confirm first, bad / truncated / wrong-version / tampered codes change nothing) · Home Screen nudge (shown once after a 3+ min run or cleared wing, never in standalone, Got it / Don't show again) · Backup screen fits all 7 sizes | as listed |
| Boss-room load (v1.26.2) | Boss rooms wing 5, 7, 9, 10, 15 + endless wave 15 with the enemy count held at a real fight's peak and at 1.5x, CDP CPU throttle 4x (`scripts/qa/bossload.mjs`) | Median of 5 × 120 frames; JS frame (update + draw, raster not included) ≤ 16.7 ms at 4x throttle always fails. Peaks live in `BOSS_CASES`: re-measure them when a boss or summon changes |
| Rooms +20% and run log (v1.14.0) | Story room uses the bigger grid (`gridForAspect(aspect, true)`), endless the old one · DASH/SHHH buttons the same size in both · a lost story run is written to `overdue.runs.v1` · Settings → Share stats makes a valid `OVS1:` code, and Settings still fits with the code box open (all 7 sizes) · perf: wing-10 story room at the new size | as listed |
| Tester switch and The Sunken Stacks (v1.16.0, `--only=act2`) | tester switch (7 taps on the title version line): toast, `overdue.tester.v1`, TESTER tag, every chapter open, tester runs bank fines but never unlock / clear / set best · an Act II water room renders, the player can't walk into water, books fly over it · Act I background compared with `scripts/qa/act1-bg.json` (captured before the act layer; regenerate only if Act I's look is changed on purpose) | as listed |
| Saves from v1.31.0 (v2.0.0, `--only=notice`) | The page players get, without `?debug`, at 844x390, 667x331, iPad and a phone held upright, with saves in `test/fixtures/saves/v131-*` · first visit and second visit of a new player | The 2.0 notice shows until its button is pressed, then never again; closing the app on it is safe; fines, Renovations, unlocks, scores, Codex, name and settings are the same after; Continue names the right chapter; a new player never sees it |
| Special rooms (v2.0.0, `--only=specials`) | 844x390, 667x331, iPad, portrait: all 14 rooms · nothing to do under DASH, SHHH!, Pause, the fines or at the edge · no trapped librarian in a special room · the doors before it name it and keep their reward · "Don't wake it" dims DASH · a boss's words not over the Paused buttons · Don't wake it: companions wait while nothing is awake and fight while something is · a creak can be fought off, then it is quiet again · the arrow over the next goal is there, 14 px or more |
| How this book works (v2.0.1, `--only=pages`) | 844x390, 667x331, 951x669, iPad, portrait: all seven books by real taps from the title: the two pages before the first room, nothing moving, all on the screen, Got it starts play, not a second time · again from Pause and the open book · gamepad, Escape, Enter · not in endless, the guided room, a boss room or on a returning shift · the water sign at the left, its LOUD line only while it is loud, "SHHH! lowers it" only when it helps, sign words only while it is loud | as listed |
| The story (v2.1.0, `--only=story`) | Same five sizes, real taps: a new player gets the three opening pictures, then the guided room, once; a returning player before their next chapter, never over Endless or a waiting shift; gamepad A and B; a finished book: saved, New librarian!, the card (a tap every 0.2 s still leaves the whole line up for 0.8 s), the result; a replay goes straight on; a card that can't draw changes nothing; the open book's card; the Codex letter, signed only after the ending |
| The ending (v2.1.0, `--only=ending`) | 951x669, 844x390, 667x331, iPad, portrait with real taps: saved before it opens · no tap in the first second · only a tap on the stamp stamps · OVERDUE, then O. VERDUE · no tap in the last line's first 1.2 s · result · Skip from the second time on · gamepad · motion off · a picture that fails gives the result at once · his name on the shelf, the title's line. Look at `qa-report/ending-*`. His fall before it, by real damage: `--only=bossclear`, `qa-report/farewell-*` |
| New librarian screen (v2.0.1, `--only=newlibrarian`) | 951x669, 844x390, 667x331, iPad, portrait: comes before the end screen, won or lost · one screen a chapter end: freed in this chapter first, then the order rescued · whoever is picked or working is never announced · "Play as" picks, "Later" does not · once each, and an older save gets it too · nothing in Endless or on a quit · NEW in "Who works tonight?" until a shift with them · **by eye on a phone:** the four moving pictures, the upgrade sound, reduced motion |
| Story lines in existing places (v2.1.0, `--only=storylines`) | chapter 1 and the chapter 5 intro, taunt and cleared lines at 667x331 · "Cut:" on New librarian! and in the Codex · a torn page's line when picked up, in the Codex and in the open book · one line on a lost story shift, never twice running, the second list once The Unwritten is open, nothing in Endless · made-up names only after The Unwritten is cleared · **by eye on a phone:** the pickup toast's reading time |
| Words in a room (v2.0.1, `--only=roomtext`) | HUD, banners, boss names, name cards, button labels, damage numbers in 29 scenes, read from what the canvas draws: menus' rounded font, 11 px or more (10 at 667x331), nothing cut off, no line on another, a special room's rule under its timer; perk screen: the Masterwork message on no card, the hint line on no tag. Words painted into a picture (HELP!, DUEL) use `signScale()` in src/roomtext.js: look at them | 844x390, 667x331, iPad, portrait |
| Renovations on 4:3 iPads (v2.0.0, `--only=shop`) | 1024x768, 768x1024, 1080x810: price buttons inside the panel, no sideways scroll | as listed |
| Looks: outfits and book covers (v2.2.0, `--only=wardrobe`) | 844x390, 667x331, two iPads, portrait, with real taps: try on, double tap on Buy, too few fines, wear, take off, reload | Paid once, saved, nothing cut off, 11 px, 44 px taps; pictures in `qa-report/wardrobe/` |
| Painted area of the flooded boss rooms (v2.2.1, `--only=paint`, about 1 min) | Wings 15 and 18 at 844x390 @3x, seeded, stepped by hand, 220 frames; wing 18 once more with ink hits and stains on the floor: Mpx filled by `drawImage` a frame. Every baked water sheet of 5 wings, 3 rooms, 3 levels, motion on and off, is read back | At most 5.7 / 5.3 / 5.9 Mpx · no paint outside the pieces that get copied · pictures given back on leaving. By function, or against another checkout: `node scripts/qa/paint.mjs <old> .`. Same look: `node scripts/speed/water-look.mjs <old> .` |
| Bought cover on thrown books (v2.2.0, `--only=wardrobe` or `looks`) | A real fight with Comic and with the free cover: Leaky Pen 1/3, 2/3, 3/3, Masterwork, a combo | The cover stays at 1/3 and 2/3; from 3/3 and with a combo the perk's own book; the free cover changes nothing. Look at `qa-report/wardrobe/cover-*` |
| The ring and the librarian's size (v2.3.0, `test/hit-area.test.js`, `--only=looks`) | The 3/3 looks, all five librarians, a crowd of 20, The Horror | One pale ring of the shot test's own size round the middle of the body; no perk reaches past the body's outline; you find yourself at a glance |
| Gamepad menus (v2.0.0, `--only=gamepad`) | A faked gamepad on a phone, a phone held upright and without touch: title (new and returning), bookshelf, open book, Renovations, Book Bag, perk cards, doors, pause, end screen | d-pad stops only on buttons you can see; A presses, B goes back; nothing bought by accident; a story run never lands in the Hall of Fame |
| Screen fit (v1.16.3, menus flow, all sizes) | Title, How to play, Settings, Leaderboard, Story, Renovations, doors, pause, perk pick (long build) and the three end screens (story cleared with first clear + unlock, story lost, endless; 14-perk build): `scrollHeight <= clientHeight + 1` and no text touches the pinned row. The Codex is exempt (a long catalogue that scrolls by nature; the pinned-row check still applies). Renovation cards read "Now: … → Next: …" | as listed |
| Build looks and gold hearts (v1.34.0, `--only=looks`) | The 12 perk looks at levels 1-3 on a phone · the 10 combo looks at levels 1 and 3, and two strong perks without a combo card (both perks can be named from the picture) · the gold-heart tip | the right look leads, no page errors, tip once per save; **open `qa-report/looks/`**: the build can be named from the picture, the player is easy to find, warnings stay loudest |
| The library (2.2, `--only=library`) | The Renovations Library tab at 667x331, 844x390, iPad and portrait with real taps: ruins, nine restore steps, double tap, the Café snack in a story shift and in the waiting one, the Map Room line on the door screen | fits without scrolling, letters ≥ 11 px, targets ≥ 44 px (40 at 667x331); **open `qa-report/library-*.png`** |
| Privacy | Secrets and email addresses in tracked files **and commit messages**; your private terms if `.qa-private-terms` exists | No hits |

Output: `qa-report/report.md` plus screenshots per device (`iphone-landscape-1-title.png` … `-13-wing-cleared.png`, `perf-late-boss.png`, `perf-story-late.png`). Fit-only targets produce the layout screenshots only (title, perks, build strip, doors, game over, wing cleared, menus).

### How long it takes, and what runs where
## Keeping checks steady
- Step the game (`__stepUntil`, `stepN`, or `page.clock`) instead of waiting real time, so a slow machine sees the same game time.
- Seed `Math.random` (`seedRandom` in `scripts/qa/timing.mjs`) when a check reads a room, so every run reads the same one.
- A wall-clock limit (boss-room frame, ms per step in unit tests) that reads over is measured twice more and judged on the median; the limit itself does not move.

Typical `npm run qa`: **about 3 minutes on a 4-core machine** (median 170 s over 3 runs; was ~11 min / 661 s when all 7 sizes ran the whole flow one after another). On a slower or 2-core machine expect 5+ minutes.
Why it is faster: (1) most bugs here were layout/fit bugs on one size, which don't need the whole gameplay flow on every size, so only the 3 targets above run the full flow; (2) independent flows (targets, menus, rotation, shapes) run **in parallel browser contexts, 4 at a time** (`--jobs=N`, default min(4, CPUs)); (3) **perf always runs alone**, after the parallel part, so fps numbers stay comparable.

Options:
- `--only=perf` (or `unit`, `screens`, `menus`, `shapes`, `security`, comma-separated) still works.
- `--full`: run the full flow on **every** size. Use it for releases that change gameplay screens or flow (new screens, perk/door/game-over logic), or when a fit-only target fails and you need to see what happened earlier in the flow. Takes ~3.5–4 minutes (216 s measured).
- `--jobs=1`: run everything one at a time (slowest, most stable; use it if a flow only fails when the machine is busy).
- `--ci`: relaxed perf for slow machines.

A check that exists only in the full flow does not run on the fit-only sizes: those sizes can't catch rule bugs, only layout ones. If you change something that depends on screen size inside such a check (a new screen, a new pinned row), add it to the part of the flow that **both** tiers run (see `full` in `screensFlow` in `scripts/qa/run.mjs`).

## Changes that must change nothing (story refactor, books)

| Net | Run | What it covers |
|---|---|---|
| Fixed recording | `npm test` (`test/record-fixed.test.js`) | All 18 wings × every room × 3 seeds (difficulty, spawns, room shape, layout, fines) and endless waves 1–30 × 5 seeds. A mismatch names wing, room and field. Re-record only for an intended change: `npm run record:fixed` |
| Story pace (2.2.1) | `npm test` (`test/spawn-pace.test.js`) | Ordinary story rooms bring the same monsters closer together (`STORY_PACE`); a nearly empty room sends its next group at once (`CATCH_UP`: spacing and order kept, extras never lost). Survive, special, guided and endless rooms are untouched. After changing either number: `node scripts/record-fixed.mjs`, then a balance run |
| Live trace | Before the change: `npm run trace -- --record <file>`. After: `npm run trace -- --compare <file>` | Plays each wing's normal, elite and boss room and endless waves 3, 5, 10 (about 15 s on 4 cores). Names the first second and fields that differ per room. Any change to the order of `Math.random` calls shows up, cosmetic ones included |

- [ ] A baseline is only good for the commit and browser it was recorded with; don't commit one
- [ ] Old saves: `test/book-progress.test.js` with the made-up saves in `test/fixtures/saves/`

## Checklist by type of change

### Gameplay / balance (enemies, perks, waves, bosses)
- [ ] Unit tests added or updated for any new rule (e.g. new perk: stats stay finite, unlock rules)
- [ ] Play a run to wave 6+ yourself (or with `?debug=1`: `__overdue.startWave(n)`, `grant(id)`, `god()`)
- [ ] New perk: its card shows a keyword tag, a plain 2–3 word gain, one goal line (partners named by keyword, never perk name) and level dots
- [ ] Note the difficulty change in the commit message (what got easier or harder, by how much)

### Story / late fees balance
- [ ] `npm test`: the difficulty tests still pass (every room, every main chapter and every book's end harder than the last)
- [ ] Try a late chapter with `?debug=1`: `__overdue.unlockAll()`, `__overdue.startRun('story', 23)`, `__overdue.startWave(9)` (the wing number of each chapter: `src/books.js`)
- [ ] Renovation prices: a wing-1 run that dies in room 6 should still afford the cheapest Renovation (25 fines)

### Visual / UI / CSS
- [ ] Look at **title, perks, pause, game over and Codex** screenshots on **iPhone landscape and iPad landscape** (plus How to play), not just
      the screen you changed (one style change once broke every menu)
- [ ] New colour tokens are scoped to their component, not `:root`
- [ ] Nothing clipped or overlapping at iPhone landscape (844×390), or in portrait (touch devices show the game rotated)

### Performance-sensitive (effects, particles, lights, more entities)
- [ ] `npm run qa -- --only=perf` passes locally (not just in CI)
- [ ] New per-entity effects have a budget or cap (see `MAX_BOOKS`, light budget, `particle()` cap)

### Rooms, HUD size, run log (v1.14.0)
- [ ] Compare a story room with the same room at the old size (`?debug=1&legacyrooms=1`): same look, bigger floor; HUD hearts, room label, DASH/SHHH and the sticks are the same size on screen
- [ ] New world-space text or HUD element: draw HUD things on the `UW×UH` canvas (scaled by `uiK`) and world-space text with `size * uiK`, never raw pixel sizes
- [ ] Any new damage source: pass a `src` to `damageEnemy` / `hurtPlayer` so the run log and the balance bot see it (`src/runlog.js` `DEALT_SOURCES`)
- [ ] `overdue.runs.v1` is additive only: never rename or reshape it without a migration; the backup code intentionally skips it

### Saved data
- [ ] No localStorage key renamed or reshaped (see CLAUDE.md), or a migration was added and tested
      with an old save

### Shipping a release
- [ ] `"version"` bumped in package.json **and** package-lock.json (patch for fixes, minor for features)
- [ ] `npm run qa -- --only=notice,basics` green: saves of the last live version load whole, and N → N+1 opens offline
- [ ] README.md still true: books, rooms per chapter, bosses, code map
- [ ] A big release (2.0.0 was the last): update from the **real** live build, not only N → N+1. Build `main` in a second worktree, serve it under `/overdue/`, visit it, then swap in the new `dist/`: tap the bar, or close and reopen, then reload with the network off
  Both ways take one visit: tapping the bar switches at once; without tapping, the first open downloads the new version and the next open (after a real close) shows it. Checked for 2.0.0 → 2.0.1.
- [ ] `main` fast-forwarded, **"Deploy to GitHub Pages" run green** for that commit, CI green
- [ ] Open the live site: title shows the new `v<version> · <commit>`
- [ ] 2.0.0 only: on a phone that played v1.31.0, the notice shows once and Continue names your next chapter
- [ ] If the icon, name or manifest changed: tell players to re-add to Home Screen

### Offline / backup / nudge
- [ ] `npm run qa` basics rows green (offline, update N→N+1, kill switch, backup, nudge)
- [ ] Never add a file to the game without adding it to `PRECACHE` in `sw.js` if it must work offline

### Things only a real device can tell you (do before telling friends)
- [ ] iPhone Safari: Share → Add to Home Screen works, the installed app opens offline (airplane mode), and the nudge never shows inside it
- [ ] iPhone Safari: "Copy backup code" really copies (clipboard API); long-press paste into Notes and back works
- [ ] After a new release: open the installed app online once, tap the update bar, title shows the new version
- [ ] Sound plays after the first tap; music isn't too loud
- [ ] Touch: drag to move, DASH/SHHH reachable with thumbs, no accidental perk picks
- [ ] Feels smooth in a late boss fight on an actual phone

## Screen layouts
- `node scripts/qa/run.mjs --only=phone` pictures every screen at 951x669 (both ways up), 844x390, 667x331 and iPad in `qa-report/phone/`, and fails if words or rows reach outside their card or the screen, because the owner's phone is a size the other checks missed.
- A new screen or dialog gets a stop in `scripts/qa/phone.mjs`, so it is covered too.
