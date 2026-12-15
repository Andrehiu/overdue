You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: 1.31.0 Cast redesign R1: Toon polish for the courier + 5 common enemies

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need. Also read the header of `src/enemy-art.js` and `docs/plans/art-directions-enemies.md` (the current look and its rules).
Design (owner confirmed 15 Dec, planning 13):
- Cast: https://claude.ai/artifact/FaUAmYmGRTwAnNdK1fpf1J, style **A · Toon polish**. Its source is a working reference for shapes, colours and faces: copy numbers and looks, not its code structure.
- Courier motion: https://claude.ai/artifact/LVxrZCv3dnkqCQYY5Nifsh, the "Pushed" stage with the **Punchy** preset and the 13 ideas it opens with (footstep dust and low-health sweat are OFF).
- Copies of both pages live on the planner branch: `git fetch origin claude/affectionate-lovelace-3a52mz` then `git show origin/claude/affectionate-lovelace-3a52mz:docs/mocks/cast-toon.html` (and `docs/mocks/courier-motion.html`). Save them to your scratchpad, not your branch; read only the drawing functions you need.
Branch `claude/cast-r1-1310` from `origin/main` (0ac2c65e77bea6b6194ab9830a9c55121ebe1419, v1.30.0). Don't push to main, don't open a PR. Bump to **1.31.0** (minor).
What's-new card: "The Book Courier and the regulars got a makeover: new faces, bolder colours, and a courier with moves (wind-up throws, a stretchy dash, a cap that flies off when you're hit)."
Delete dead code in the lines you touch; no unrelated refactors. QA waits use `scripts/qa/timing.mjs` (no new fixed waits). If you rebase, push to `<branch>-r2`; never force-push.

Why: the owner finds the cast "very basic and unpolished": flat single-colour blobs, muted colours that fade into the floor, nothing that shows intent. Testers called the courier "a teal blob". The owner chose to polish the current round, cute look (not a new style) and to keep the courier top-down, rotating to the aim.

This is R1 of 3. R2 = coin, eel, boat + elite trims; R3 = both bosses (outlines in ROADMAP). Don't touch those types here.

## Rules this must not break
- Hitboxes (`DEF.r`, player `p.r` 11), contact radii, speeds, attack timings and AI are unchanged. **The art may only show states that already exist.** The mock invents attacks some enemies don't have (notice spitting pages, golem slam): don't add them. First list each type's real states (e.g. patron `atkT` charge-up and shout, bunny hop), then map poses onto those. A type with contact damage only gets idle/move personality and a "lunge" lean when its own movement already speeds toward you, nothing that implies a new attack.
- Keep the dynamic lighting exactly as it is; shading is painted into cached parts, no new lights.
- Teal player hues only for the courier (`PLAYER` in `src/palette.js`); enemies stay in red/orange/pink families (the palette rule), each with one signature colour from the mock.
- Keep the hit flash, invulnerability blink, ground ring, pale rim, ×1.3 touch scale and elite gold outline.
- Every body stays pre-rendered once per (type, elite, flash) into offscreen canvases, then drawn with drawImage + transforms (enemy-art.js's rule): no shadowBlur, filters or per-frame path building.
- `settings.motion` off → no squash, lean, sway, spin, ghosts or particles; poses that carry information (patron charge-up) still show.
- Perf budget unchanged: wave-15 boss with a stacked build ≥ 0.85x speed and update ≤ 4 ms/frame.
- Hit-stop keeps its budget (`src/main.js` ~2040: boss crits only, 12 ms, ≤ 1 per 0.3 s). The only new freeze is on player hurt (item 6).

## Build in this order; drop an item rather than ship it rough (say why)
| # | Item | Why | Details that must be right |
|---|---|---|---|
| 1 | **Shared toon renderer** in `src/enemy-art.js` (or a small new module both files use): a part = path + base colour → cached with a 3.4 px ink outline (`#140a08`), a shadow side (base darkened ~32%) and a highlight (base lightened ~50%) toward the lamp side, plus face helpers (eyes with white, pupil and glint; angry brow). | One look for the whole cast | Light from the upper-left in **world** space. Enemy bodies mostly don't rotate, so bake it in; for the courier (rotates to aim) cache per 8 light angles or draw the highlight in world space, whichever is cheaper, and say which. Outline width at phone scale ≥ 1.5 screen px. |
| 2 | **Courier as a paper puppet**: replace `courierSprite()`'s single image with ~8 cached toon parts (feet, satchel with kit studs, off arm, body + strap, book arm + hand, book, head, cap with brim), composed in `drawPlayer()`. | Motion needs parts; hats and perk looks swap parts later | Same overall size as today, facing +x before rotation, coffee jacket colour kept, ≤ 10 drawImage per frame. |
| 3 | **Courier motion (Punchy)** | Character comes from motion at ~60 px | Squash along the move direction `1 + 0.55·(0.1·hop − 0.07·(1−hop))`, hop lift ≤ 1.4 px, shadow shrinks with the hop. Lean toward velocity ≤ 3 px. Feet alternate along the move direction. Off arm swings ±3.5 px. Satchel spring (k 84, damping 7, clamp 7, small tilt); cap spring (k 220, damping 9) at 0.6×. Idle (still > 0.8 s): breathing ±3.5%, head alone turns ±0.7 rad now and then. Throw: arm back 5 px (0–70 ms), snap to +8 (70–120 ms), settle by 300 ms, book in hand hidden until 350 ms, small squash. Dash: +0.27 stretch (sine over 0.3 s), 4 fading ghosts, 6 dust puffs at the start. Hurt: white flash, 6 px recoil over 250 ms, cap pops off (arc ≤ 16 px) and hops back on by 1.05 s, 3 gold stars for 0.75 s. Room clear: one spin over 0.6 s (ease-out) + 12-page burst. Loose pages from the satchel while moving: ≤ 4 alive. |
| 4 | **5 enemies in toon**: bunny, notice, patron, worm, golem. | The ones players meet most | Follow the mock's designs: bunny = dusty-rose fluff ball, fluff tufts, long ears with hot-pink insides, red bead eyes; notice = paper slip, folded corner, red DUE stamp, one huge angry eye, paper teeth; patron = orange cardigan, hair bun, cat-eye glasses, lit phone; worm = pink striped segments, reading glasses, buck teeth, bookmark tail; golem = red/maroon hardback stack with gold spine bands and glowing eyes in a gap. Keep each type's current on-screen size and its silhouette size ladder. Eyes track the player (cheap: pupil offset only). |
| 5 | **Their motion, on real states only** | Show intent without new rules | Bunny: hop arc + ear flop on landing (it already hops). Patron: the existing 0.5 s charge-up becomes head swell + open mouth + the existing ripple; shout ring unchanged. Worm: body wave follows the head (it already chains); mouth opens when close. Notice and golem: idle flutter / slow sway, lean into movement. Any per-type "tell" must start exactly when the real attack state starts, never earlier or later. |
| 6 | **Punch on getting hit** | Punchy feel on the moment that matters | Player hurt: 60 ms freeze + `shake()` (respects `settings.motion`). No other new freezes. |

All courier particles share one cap of 24 alive (drop the oldest). Put motion maths (springs, pose timelines, squash) in a pure module, e.g. `src/courier-motion.js`, with unit tests; render code only draws.

Halfway check: once items 1–2 draw in game, push and send your planner close-ups (courier + the 5 enemies, phone landscape, inside the lantern, normal + squint) with paths, then keep working; it replies only if something needs changing.

## Tests and QA
- Unit tests for the pure motion module: springs settle and stay clamped, pose timelines start and end at rest, the motion-off path returns neutral values.
- QA shots: a cast line-up at phone size (the 5 enemies normal + elite, courier idle / mid-throw / mid-dash / hurt with cap off) via `?debug=1` hooks (`materialise`, `freeze`). Keep today's line-up shot as the "before".
- Gameplay unchanged: run the balance bot on the same seeds before and after (name the exact command, 40 runs); any difference beyond noise (±12 pts) means a timing or hitbox changed: find it.
- Perf: the wave-15 boss budget must pass; report `drawPlayer` and enemy draw cost from `?perf=1`, before and after (median of 5).
- `npm run codemap`, `npm test`, read your own diff, then one full `npm run qa`. Open the screenshots yourself. Push; branch CI green.

## Stop rule
Budget: 3 fix rounds or 180 min, whichever comes first (estimate ~90 min; design-heavy). Hit it → stop, push what works, and report what's left instead of trying again.

## Done
Branch pushed; tests, full QA and CI green; each item shipped or dropped with a reason.

## Report back (send_message to your parent planner session `session_014kswNktf3wvypo8aSq7LeT`; short tables)
SHA; test/QA counts; per item: shipped/dropped, values, screenshot paths (copy key shots to your scratchpad: qa-report is wiped per run);
the state → pose map you used per enemy; files touched; rework; perf and bot before/after; "what only a real device can confirm" (numbered, each with where to look and what bad looks like). Expected: each enemy tellable at a glance at phone size; courier facing readable without the aim line; Punchy not floaty over a full run; `?perf=1` reading.
