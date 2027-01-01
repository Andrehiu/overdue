// What can be hit, for the ring that shows it (src/art/hit-ring.js). The rule itself is the shot test in src/main.js; test/hit-area.test.js fails if the two numbers ever differ.
// A page hits when its own circle touches this one. Monsters reach a little further (src/enemies.js).
export const SHOT_INSET = 2;
export const shotRadius = (p) => p.r - SHOT_INSET;

/** How big the librarian is drawn on a touch screen. Was 1.3, when the body was three times as wide as what can be hit. */
export const TOUCH_BODY = 1.05;
