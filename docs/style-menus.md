# Menu style (2.2)
One look for every screen, taken from the bookshelf and "Who works tonight?": **wood wall, cream paper, ink outlines, one rounded typeface.**
All menu styling is in `src/menus.css`; `src/game.css` holds only the page, the stage and the touch buttons. Checked on 32 screens at 4 sizes by `npm run qa -- --only=menustyle`.
Before and after pages: `node scripts/art/menus-preview.mjs <folder of an older checkout>`.

| Part | Rule |
|---|---|
| Wall | Wood planks `#35211a` / `#3e281f` with one warm lamp glow. Replaces near-black on every menu. Play itself is untouched. |
| Paper | All reading text sits on paper `#fff4d8`: 3 px ink `#140a08` border, 14 px corners, darker bottom edge `#d9c592`, hard shadow (no blur). Inner tiles `#f0dfb6`. |
| Ink | Text `#2a1a14`, quiet text `#5b4335`, gains and levels `#0b574e`. On wood: `#f3ead2`. Contrast at least 4.5:1. |
| Typeface | The bookshelf's stack only (`ui-rounded`, SF Pro Rounded ... `system-ui`). No downloads. Replaces the monospace and Courier fonts. |
| The title screen | Not part of this style: it keeps its original quiet look (dark blurred room, glass buttons, typewriter letters), the owner's choice. Only its small text follows the 11 px rule. |
| Fallback fonts | Inter and Arial come before `system-ui`, so QA measures letters about as wide as an iPhone's. Without them CI falls to DejaVu Sans, about 17% wider. |
| Small text | Weight 500 for sentences, 700 and up only for names and numbers: bold small print is wide and shouts. |
| Text sizes | Title 21 to 37 px, body 13 to 22 px, small 11 to 18 px, all from `--t1 --t2 --t3`. **Never under 11 px.** One exception, bigger: the fines you earned. |
| Spacing | One gap, `--g` (6 px on a small phone, 14 on an iPad). Use it or a fraction of it. |

**Buttons.** At least 44 px tall, 12 px corners, ink border, light top edge, dark bottom edge; they sink 2 px when pressed.
- Teal `#2bb3a3`: the one main action. Only one per screen.
- Wood `#6b4636`: everything else. Gold `#ffd54a`: spends fines. Brick `#a8323e`: cannot be undone.
- Disabled: flat, no light edge; on paper a dashed border too, so it doesn't rely on colour alone.
- Back: always top left, at the spot and size of the shelf's "Title" button, and it stays while a list scrolls. New menu = class `has-back` on the screen and a `.back-tl` button first in it (`src/menus.css`). QA: `--only=menustyle`.
- Focus ring: 4 px gold with a 2 px gap, the same as the bookshelf.
- Compact buttons inside a row (Banish, prices, settings tools) may look 32 to 40 px tall, but never smaller than today's.

**Bottom row** stands on a shelf plank, always at the bottom, one line.

**Cards.** Picture first: the moving picture of what the perk does, or its icon when it has none (combos, cursed books, a heal); then the name, the gain, one goal line, the level.
Paper stays the metaphor. Just the gain, never internal units. Each perk has one colour (`src/art/menu-colors.js`), used for its keyword tag.
**The goal line always shows in full, never cut with "…"**; the picture is about 66 px high on a normal iPhone and at least 44 px everywhere. Checked with the longest goal lines and a four-card hand at 667x331.

**Icons.** Always ours, never system emoji (`src/art/menu-icons.js`): a perk its own, a combo its two perks, a Masterwork its perk on a gold rosette. The rule files keep their emoji as plain data;
`setText()` in `src/icons.js` turns them into our icons, so use it, not `textContent`, for any text that may hold one.

**Portraits.** Won: tonight's librarian on night blue with gold rays. Lost: whatever stopped you, on dusk red (`src/art/menu-foes.js`; the Codex uses the same ones). A new monster or boss needs a line
in `POSE` there, or it shows the neutral late slip. Contact sheet: `node scripts/art/foes-sheet.mjs out.png`.

**Build chips.** Where space is short (a won or endless end screen, 8 perks or more, a small phone's perk choice) chips show icon and dots only. A tap still opens the name and details.

**Play.** The canvas HUD keeps its monospace type: it is part of the room, not a menu.
