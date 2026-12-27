# CLAUDE.md: how to work on OVERDUE!

Claude Code reads this file automatically at the start of every session. Follow it. Follows **dev-sop v1.0**
(https://github.com/Andrehiu/dev-sop/blob/main/SOP.md); the rules below are Overdue's own and win for this project. If a rule here
conflicts with a request, ask the owner, don't silently pick one.

## What this is
A static, phone-first arcade roguelite (HTML canvas + ES modules, no server). The live site is
GitHub Pages: https://andrehiu.github.io/overdue/ (auto-deployed from `main`). See README.md for the code map.

## Session roles: planners plan, coders code
Every session is either a **planner** or a **coder**. A session is a coder only if its system prompt or first
message says "You are a coder session"; every other session is a planner.

**Planner (default):** read **`docs/planner.md`** right after this file, then `ROADMAP.md`. Never edits game code (`src/`,
`index.html`, `test/`, `scripts/`); docs only. Ships to `main` only when the owner says "ship".

**Tester:** started by the planner from `docs/handoffs/tester-template.md`; never edits game code, never pushes.

**Coder:** does the task it was given, following everything below. It never hands work to another session.

## pstack plugin
Installed by the `overdue` environment. Use a pstack skill only when the owner or the handoff names one ("pstack sharpen" = read
`~/.claude/plugins/cache/cursor-plugins/pstack/*/skills/<skill>/SKILL.md` and follow it). CLAUDE.md wins on any conflict
(e.g. `principle-never-block-on-the-human` never overrides "ask the owner" or "ship only on 'ship'"). poteto-mode only on the owner's request.

## Find code cheaply (read this first)
**`CODEMAP.md`** lists every file, every section of `src/main.js` and every function with its line number, plus a
"where to change what" table. Read it first, then read only the lines you need (`Read` with offset/limit, or
`grep -n`). Don't read `src/main.js` (~2,450 lines) whole; drawing is in `src/render.js`, menus in `src/screens.js`, shared state in `src/state.js`. After editing code, run `npm run codemap`;
`npm test` fails while CODEMAP.md is stale.

## Commands
```bash
npm run codemap # regenerate CODEMAP.md after code changes
npm run dev     # local play at http://localhost:5173 (add ?debug=1 for test hooks)
npm test        # unit tests for the pure game modules (fast)
npm run qa      # FULL QA: unit tests + every screen on phone/tablet/desktop + perf budget + privacy scan
npm run build   # dist/overdue.html (single file) + dist/version.json; this is exactly what deploys
```

## Definition of done (every change)
1. Work on a branch: `claude/<short-topic>`. One task per session/branch.
2. Read your own diff and run `npm test` before `npm run qa` (the A/B arm that did had 0 rework). `npm run qa` passes. **Open the screenshots in `qa-report/`** (title, perks, game over at least),
   because several bugs here were only visible by eye.
3. Follow the checklist in **TESTING.md** for the kind of change you made.
4. Release: bump `"version"` in package.json for anything players will notice (patch = fix, minor = feature).
5. Ship: fast-forward `main` to your branch (`git push origin HEAD:main`) only when the owner asked to ship.
6. **Never say "live" until the "Deploy to GitHub Pages" run for that commit is green.** If it fails with
   "Fetching artifact metadata failed", that's a GitHub hiccup: start a fresh run (Actions → Deploy to GitHub Pages → Run workflow, i.e. workflow_dispatch) and check again. Don't use
   "re-run failed jobs": it re-uploads into the same run and fails with "Multiple artifacts named github-pages".
7. **Log every choice you make for the owner** in `docs/decisions.md` as you make it: look, wording, feel, flow, logic (rules, edge cases, numbers, what is saved) and technical choices they'd notice or find hard to undo, when their request didn't settle it. Give the options you considered and why ("none" if there were none; never invent one). Helpers list theirs in their report; the planner adds the rows, ranks them by impact at the top of that file, and shows the owner only the biggest ones, highest first, at most 10, before asking to ship.
8. Players see the new version on next open; the title screen shows `v<version> · <commit>`.

## Product rules (owner decisions, don't change without asking)
- **Mobile only, landscape** (since v1.10.1): iPhone landscape is the main target; iPad must also fill the screen. In portrait, touch devices show the game rotated 90° so it is always landscape (since v1.17.1; no rotate overlay). **Desktop is unsupported:** it may keep working, but it isn't tested, designed for or fixed; keep the keyboard/mouse code (handy for debugging) but don't build desktop features. Gamepads stay supported (they work with phones and iPads).
- **Keep the dynamic lighting** (dark room, lamp pools, lantern). Brightness set by the owner on 24 Dec 2026: room darkness 0.5, The Horror 0.66, The Unwritten 0.8. Don't change it without asking.
- **Auto-aim prefers enemies in line of sight** (sticky, 50% lead); with none visible it targets the nearest enemy behind shelves (feeds Spine Breaker).
- **Perk cards speak plainly:** "just the gain" (e.g. "+50% damage"). Never show internal units (px, rad/s).
- Perks stack to 3/3; 3/3 unlocks that perk's Masterwork. Combos ("Collected Works") unlock from pairs.
- The app icon and name ("Overdue!") are baked in when players add to Home Screen; changing them
  forces everyone to re-add. Don't change them casually.
- **Saved data must survive updates.** These localStorage keys are player data; never rename or reshape
  without a migration: `overdue.settings.v1`, `overdue.best.v1`, `overdue.name.v1`,
  `overdue.halloffame.v1`, `overdue.codex.v1`, `overdue.progress.v1` (fines, Renovations, story unlocks;
  `normalizeProgress()` in src/meta.js repairs old or partial saves).
- **Difficulty only goes up:** in story mode every room is harder than the one before it, and every wing harder
  than the previous wing at the same room. `test/story-meta.test.js` enforces this; keep it passing when tuning.
- **Endless mode stays as it was** (same waves for the same seed, Hall of Fame scores stay comparable). Story
  runs aren't ranked. Renovations apply to both modes.

## Lessons learned (each became a QA check; incidents in docs/roadmap-archive.md)
- Scope component tokens to the component; QA checks menu text contrast
- Check the Pages run is green before saying live
- Perf budget (median of 5 samples): wave-15 boss with a stacked build ≥ 0.85x speed and game update ≤ 4 ms/frame; ≥ 50 fps fails only with a GPU, else ⚠️ warning (software raster swings 35-59 fps)
- QA scans files *and* commit messages
- Pure logic stays in pure modules with unit tests
- QA waits use the step-until helper; `test/qa-timing.test.js` fails on a new unmarked fixed wait (from 1.23.1)

## Privacy and security
- Never put the owner's personal details (email, full name) in code, docs or commit messages.
- `.qa-private-terms` (gitignored, one term per line) lets `npm run qa` scan for them locally.
- No secrets exist or are needed: the game is static. Keep it that way.
- Player data never enters the repo: tester exports (Share stats `OVS1:` codes, backups `OVD1:`, screenshots of name entry,
  Hall of Fame rows) go into a chat, never into a commit or a doc. Summarise numbers instead (balance docs carry no names).
- The game never sends data anywhere except the claude.ai-hosted Hall of Fame copy; adding any other network call, analytics
  or upload needs the owner's OK first.

## Also exists
- A claude.ai-hosted copy (shared Hall of Fame) is built with `npm run build -- --fragment` and
  republished from a Claude session; it doesn't update from `main` automatically.
