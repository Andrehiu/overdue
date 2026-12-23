# Menu style (2.2)
One look for every screen, taken from the bookshelf and the new title: **wood wall, cream paper, ink outlines, one rounded typeface.**
CSS: `src/menus.css` (loads after `game.css`; not linked until the owner says yes). Preview: `node scripts/art/menus-preview.mjs`.

| Part | Rule |
|---|---|
| Wall | Wood planks `#35211a` / `#3e281f` with one warm lamp glow. Replaces near-black on every menu. Play itself is untouched. |
| Paper | All reading text sits on paper `#fff4d8`: 3 px ink `#140a08` border, 14 px corners, darker bottom edge `#d9c592`, hard shadow (no blur). Inner tiles `#f0dfb6`. |
| Ink | Text `#2a1a14`, quiet text `#5b4335`, gains and levels `#0b574e`. On wood: `#f3ead2`. Contrast at least 4.5:1. |
| Typeface | The bookshelf's stack only (`ui-rounded`, SF Pro Rounded ... `system-ui`). No downloads. Replaces the monospace and Courier fonts. |
| Text sizes | Title 21 to 37 px, body 13 to 22 px, small 11 to 18 px, all from `--t1 --t2 --t3`. **Never under 11 px.** One exception, bigger: the fines you earned. |
| Spacing | One gap, `--g` (6 px on a small phone, 14 on an iPad). Use it or a fraction of it. |

**Buttons.** At least 44 px tall, 12 px corners, ink border, light top edge, dark bottom edge; they sink 2 px when pressed.
- Teal `#2bb3a3`: the one main action. Only one per screen.
- Wood `#6b4636`: everything else. Gold `#ffd54a`: spends fines. Brick `#a8323e`: cannot be undone.
- Disabled: flat, no light edge; on paper a dashed border too, so it doesn't rely on colour alone.
- Focus ring: 4 px gold with a 2 px gap, the same as the bookshelf.
- Compact buttons inside a row (Banish, prices, settings tools) may look 32 to 40 px tall, but never smaller than today's.

**Bottom row** stands on a shelf plank, always at the bottom, one line.

**Cards.** Paper stays the metaphor. Just the gain, never internal units. Each perk has one colour (`src/art/menu-colors.js`), used for its keyword tag.
**The goal line always shows in full, never cut with "…"**; the picture is at least 44 px high. Checked with the longest goal lines and a four-card hand at 667x331.

**Icons.** Ours where the icon is the point: the coin and the ten Renovations (`src/art/menu-icons.js`), portraits, chapter pictures, perk pictures. System emoji stay only in small chips.

**Portraits.** Won: tonight's librarian on night blue with gold rays. Lost: whatever stopped you, on dusk red (`src/art/menu-foes.js`).

**Build chips.** On a won screen, and on the perk choice on small phones, chips show icon and dots only. A tap still opens the name and details.
