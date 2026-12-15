You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: <VERSION> Book Courier motion (paper puppet, Punchy feel)

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need.
Design (owner confirmed 15 Dec, planning 13): https://claude.ai/artifact/LVxrZCv3dnkqCQYY5Nifsh, the "Pushed" stage with the **Punchy** preset and the 13 ideas it opens with (footstep dust and low-health sweat are OFF). Its source is a working reference for shapes and timings: copy numbers from it, not its code structure.
Branch `claude/courier-motion-<version digits>` from `origin/main` (<SHA>, v<LIVE VERSION>). Don't push to main, don't open a PR. Bump to **<VERSION>** (minor).
What's-new card: "The Book Courier got moves: wind-up throws, a stretchy dash, a cap that flies off when you're hit, and a spin when you clear a room."
Delete dead code in the lines you touch; no unrelated refactors. QA waits use `scripts/qa/timing.mjs` (no new fixed waits). If you rebase, push to `<branch>-r2`; never force-push.

Why: testers called the courier "a teal blob" (one rotated 48×48 image, only a 1.2 px walk bob). The owner chose to keep it top-down and rotating to the aim (option A), with motion and shading instead of a new view.

## Rules this must not break
- Hitbox (`p.r` 11), ground ring, pale rim, invulnerability blink and the ×1.3 touch scale stay as they are.
- Teal player hues only (`PLAYER` in `src/palette.js`); never enemy reds or pinks.
- Keep the dynamic lighting exactly as it is. The art's shading is painted into the cached parts; no new lights.
- `settings.motion` off → no squash, lean, sway, spin, ghosts or particles. The courier still rotates to the aim and shows the throw arm, and hit flash and blink work as today.
- Perf budget unchanged: wave-15 boss with a stacked build ≥ 0.85x speed and update ≤ 4 ms/frame.
- Hit-stop already has a budget (`src/main.js` ~2040: boss crits only, 12 ms, ≤ 1 per 0.3 s). **Don't add a freeze to every book hit** (the mock does; the game can't). The only new freeze is on player hurt (item 5).

## Build in this order; drop an item rather than ship it rough (say why)
| # | Item | Why | Details that must be right |
|---|---|---|---|
| 1 | **Paper puppet + shaded art.** Replace `courierSprite()`'s single image with ~8 parts, each cached once per (studs, coffee) at 3×: feet, satchel (gold studs), off arm + hand, body/shoulders + strap, book arm + hand, book (page block, spine band), head, cap (seams, gold button, brim with gold trim). `drawPlayer()` composes them each frame with transforms. | Everything below moves parts; layers also let hats and perk looks swap parts later | Facing +x before rotation, same overall size as today. Shading = light from the lamp side (upper-left in **world** space): base, shadow plane and highlight per part, as in the mock's "Shaded art". Since parts rotate with the aim, either cache 8 light angles per part or draw the highlight in world orientation; pick the cheaper option and say which. Coffee jacket colour stays. ≤ 10 drawImage calls per frame. |
| 2 | **Body motion** | Character comes from motion at ~60 px | Punchy values: squash along move direction `1 + 0.55·(0.1·hop − 0.07·(1−hop))`, hop lift ≤ 1.4 px, shadow shrinks with the hop. Lean toward velocity, ≤ 3 px. Feet alternate along the move direction (independent of aim). Off arm swings ±3.5 px with the step. Satchel on a spring (k 84, damping 7, offset clamp 7, small tilt). Cap on a stiffer spring (k 220, damping 9) at 0.6×. Idle (still > 0.8 s): breathing ±3.5% and the head alone turns ±0.7 rad now and then. |
| 3 | **Action poses** | Throw, dash and hurt read without UI | Throw: arm pulls back 5 px (0–70 ms), snaps to +8 (70–120 ms), settles by 300 ms; the book in hand hides between release and 350 ms; small body squash. Dash: +0.27 stretch along the dash (sine over 0.3 s), 4 fading ghosts, 6 dust puffs at the start only. Hurt: existing white flash, recoil 6 px back from the aim over 250 ms, cap pops off (arc ≤ 16 px, lands, hops back on by 1.05 s, hair shows meanwhile), 3 gold stars orbit the head for 0.75 s. |
| 4 | **Room-clear spin + loose pages** | A reward beat and a "courier" signature | Spin one full turn over 0.6 s (ease-out) on room clear, plus a 12-page burst. While moving, loose pages drift from the satchel: ≤ 4 alive, ~1.3 per second, fade over 1.1 s. |
| 5 | **Punch on getting hit** | Punchy feel = weight on the moments that matter | Player hurt: freeze 60 ms + `shake()` at a strength that matches the mock's Punchy. Respect `settings.motion` (shake already does). No other new freezes. |

All courier particles share one cap of 24 alive (drop the oldest). Put the motion maths (springs, pose timelines, squash) in a pure module, e.g. `src/courier-motion.js`, with unit tests; `render.js` only draws.

Halfway check: once item 1 draws in game, push and send your planner close-ups (normal + squint, phone landscape, inside the lantern) with paths, then keep working; it replies only if something needs changing.

## Tests and QA
- Unit tests for the pure module: springs settle and stay clamped, pose timelines start and end at rest, the motion-off path returns neutral values.
- QA shots: add close-ups of the courier idle, mid-throw, mid-dash and hurt (cap off) via the debug hooks (`?debug=1`). Compare against today's sprite at phone size.
- Perf: the existing wave-15 boss budget must pass; also report `drawPlayer` cost from `?perf=1` before and after (median of 5).
- `npm run codemap`, `npm test`, read your own diff, then one full `npm run qa`. Open the screenshots yourself. Push; branch CI green.

## Stop rule
Budget: 3 fix rounds or 150 min, whichever comes first (estimate ~75 min; design-heavy). Hit it → stop, push what works, and report what's left instead of trying again.

## Done
Branch pushed; tests, full QA and CI green; each item shipped or dropped with a reason.

## Report back (send_message to your parent planner session `<PLANNER SESSION ID>`; short tables)
SHA; test/QA counts; per item: shipped/dropped, values, screenshot paths (copy key shots to your scratchpad: qa-report is wiped per run);
files touched; rework; perf before/after; "what only a real device can confirm" (numbered, each with where to look and what bad looks like). Expected: facing readable without the aim line; Punchy not floaty over a full run; cap-pop readable in a crowd; `?perf=1` reading.
