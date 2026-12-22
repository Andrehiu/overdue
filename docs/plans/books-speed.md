# Same-look speed work (in 2.0, between stages 2 and 3)

Owner, 22 Dec 2026: the live game slows slightly at peak on an iPhone Duo. Make it faster without losing any graphics.

## What was measured (v1.31.0, wing 15 boss, 30 enemies, 109 enemy pages, 890x626 screen, Chromium without a GPU, CPU slowed 4x)
| | ms per frame |
|---|---|
| Game rules | 1.2 |
| Drawing calls | 13.1 |
| Drawing without `drawImage` | 2.5 |
| Drawing without shapes (paths) | 12.0 |
| Drawing without text | 11.9 |

- Per frame: about 434 `drawImage` from 116 different canvases with 107 switches, 125 shape fills and strokes, 97 `setTransform`. The canvas is painted 2.8 times over.
- By function: enemy pages 32%, enemies 32%, lights 27% (glows alone 22%).
- Limits: no phone reading yet, no GPU here, no player books on screen in this sample. Phone numbers will differ; the shape (rules cheap, sprites dear) is the finding.
- iPhone Duo open: 2670x1878 at 3x, so our canvas is 1772x1252 = 2.2 million pixels; folded about 1.3 million.

## Options
| | Gain | Risk |
|---|---|---|
| A. Tune today's canvas: one sprite sheet instead of 116 canvases, glow baked into the page sprite, skip empty state changes | Some | Low |
| B. New drawing engine (WebGL) in the same web game: same art canvases uploaded once, all sprites sent in a few batches | Most of the sprite cost | Medium: must match pixel for pixel; text and live shapes need cached sprites |
| C. Rewrite on another platform (Swift, Unity, Godot) | Same as B, plus store features | High: all drawing code, QA, saves and instant updates |

**Decided by the owner, 22 Dec: A now** (handoff `docs/handoffs/books-speed.md`). B waits until a phone shows it is needed; the planner checks after stage 5. Not C.

## If B is ever needed: the trial (one session, 240 min, own branch, throwaway if it fails)
1. A drop-in object with the canvas calls the draw code already uses (`drawImage`, transforms, alpha, `lighter`, `destination-out`), so `src/art/*` runs unchanged. Shapes and text go through cached sprites. If WebGL is missing or its context is lost, today's canvas draws instead.
2. Prove the look: same seed, same frame, both engines, side by side on 12 scenes; differences under what the eye sees, listed per scene.
3. Prove the speed on the owner's phone with `?perf=1` and the stress slider, both engines in one build by URL switch.
4. Keep it only if the look matches and the phone's worst frames get clearly shorter. Otherwise do A.
