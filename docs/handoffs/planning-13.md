You are the planner session for Overdue ("Overdue · planning 13"), not a coder.

Run `npm ci` first. Read CLAUDE.md, then docs/planner.md, then ROADMAP.md "Current state". Planner branch: `claude/affectionate-lovelace-3a52mz`
(merge `origin/main` into it first; check `git status` before committing). Get your own session id with `get_session` (no id) and put it in every
handoff's "Report back" line. Owner's working rules: short tables, numbers first, end with the one thing needed; design choices = 3 options on one
visual page with a pick; decisions = bottom line, reasoning, alternative, why this could be wrong, plan.

## Brief (owner confirmed 15 Dec)
Goal: a fun game for **friends**, and the owner getting **skilled at building with AI**. Build pace had outrun playing, so development is **paused**:
no coders start without the owner's explicit OK. Optimise for learning per credit: prefer mocks, prototypes in a page, and teaching over coder releases.

## This session's job: explore better graphics for the player model (owner, 15 Dec: "a full session")
Run it in the owner's **Exploring** mode: ≤ 3 questions at a time with options, show rather than describe (visual pages), then play back a 5-line
brief (goal, why, done looks like, out of scope, open questions) **before** anything is built. Teach as you go where useful (owner is learning).
- Today's player: the **Book Courier** (owner picked B on 29 Nov; shipped 1.26.0). One 48×48 logical sprite drawn once per (kit studs, coffee) at 3×,
  facing +x and **rotated to the aim**: `courierSprite()` in `src/render.js` (~576) and `drawPlayer()` (~553): dark outline, satchel with gold
  studs (one per kit), teal jacket + strap, arm with a blue book, skin head, teal cap with dark brim, pale rim, ground ring, invulnerability blink,
  ×1.3 on touch. Concepts page from Nov: https://claude.ai/artifact/MonCLyiNofcRexQzSRahzJ
- Constraints already set by the owner (ROADMAP "Player art", 23 Nov): teal player hues (`PLAYER` in `src/palette.js`, never enemy hues), clear
  facing + aim, keep hit flash / invulnerability blink, readable inside the lantern at phone size, hitbox unchanged, cached sprites (perf), built in
  layers (body, outfit, hat, held book) so cosmetics can swap parts later. Keep the dynamic lighting as it is. Phone landscape is the target.
- Known gaps to explore: it is a top-down blob rotated as one piece (no walk cycle, no throw/dash/hurt poses, no squash or lean); 1.26 tester
  flagged "a teal blob; can't tell facing without the aim line" (phone pass 2 #1–2 never answered); it doesn't change with your build
  (perk looks option C is designed but unstarted, `docs/handoffs/1.31.0-perk-looks-auto-quality.md`); no cosmetics/unlocks.
- Directions worth showing (pick 3 for the page): animated top-down (walk bob, throw arm swing, dash stretch, hurt flinch; a few cached frames per
  pose); a ¾-view character that doesn't rotate (separate facing arrow/arm) so the face stays readable; build-reactive outfit (lead perk tints or
  adds a prop) + unlockable cosmetics from Renovations/fines (friends motivation). Measure cost per idea (frames × sizes cached, draw calls) and
  label inferred vs measured.
- Perf is not measured on the owner's phone (meter `?perf=1` shipped in 1.28.2; phone pass 6 unanswered). Automatic quality tiers are designed
  in the 1.31.0 handoff but not built.

## State (planning 12 → 13, 15 Dec)
- Live: **v1.30.0** (0ac2c65), Pages green 14 Dec (wings 17 Floodgates + 18 The Wreck). Before: 1.29.0 room events (thief, book drop),
  1.28.x late-wing ramp + phone meter, 1.27.x deeper perks (12 perks, owned-perk bias). See ROADMAP "Current state".
- No coder/tester sessions running, no scheduled checks.
- Written but unstarted (need the owner's OK): 1.31.0 perk shapes + automatic quality, 1.32.0 impacts for the other 9 perks, 1.33.0 wings 19–20 +
  Old Inkmaw (design https://claude.ai/artifact/Y2okcfTgkycMZzwahoxEWB B). Perk looks mock: https://claude.ai/artifact/3UWDa6UdX9Do2mNiHpxTRK.
  Room events mock (Power cut parked, needs the lighting-rule OK): https://claude.ai/artifact/4K5YEaviLUVKGrJnU3C86T.
- Phone checks: passes 2, 3, 5, 6, 7 unanswered (docs/phone-checks.md). Ask for one pass at most, only if it serves this session.
- Owner tasks this week: send the game to 3–5 friends with 3 questions (when does a run feel the same / best-run moment / daily challenge?);
  paste answers in chat, never in the repo. Offer "B": the owner makes one small change themselves with you teaching (e.g. thief speed).
- Process lessons (retro): one release at a time unless files are disjoint; bot targets name the exact command and noise (±12 at 40 runs);
  a rebased branch goes to `<branch>-r2`, never force-push; re-run a perf reading before ordering a fix round.
