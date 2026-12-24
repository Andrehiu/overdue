// The words in a room: one typeface (the menus' own) and a smallest size on the screen. No imports, so the art files can ask too.
export const ROUND = 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", Nunito, Inter, Arial, system-ui, sans-serif';   // = --round in game.css
/** Smallest text in css px on a room this many css px wide: 11, and 10 on the smallest phones (667 px). */
export const smallest = (width) => (width >= 740 ? 11 : 10);

let min = 0;   // the smallest text in room px; 0 = no screen yet (tests)
export const setRoomText = (width, viewScale) => { min = smallest(width) / viewScale; };
/** Room px: this size, or the smallest one that can be read. */
export const readable = (px) => Math.max(px, min);
/** A sign drawn at scale s with letters px high: the scale that keeps them readable. */
export const signScale = (px, s = 1) => Math.max(s, min / px);
