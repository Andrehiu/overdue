// What a book's chapters (wings) are made of, by book id. Pure data (no imports), read through chapterFor(wing) in story.js.
// A wing can override any field with `chapter: { ... }` in its own definition. A new book brings its own entry (see NEW_BOOKS in story.js).
//   rooms        rooms per chapter          elite / boss  which room is the elite room / the boss room
//   curve        each room's position on the old 10-room difficulty curve (one per room)
//   budgetMult   spawn budget multiplier    unlockShift   enemy types arrive this many waves earlier (a wing's own `unlockShift` wins)
//   theme        key in themes.js THEMES    mechanic      id in mechanics.js, or null

// Wings used to be 10 rooms. Seven rooms sit on that curve so the opening and the boss are as hard as before and only the middle is compressed.
export const CURVE = [1, 2, 4, 5, 7, 8, 10];
// Act II's 9 rooms: elite (room 5) sits at the old elite position 5, the boss (room 9) at 10.
export const CURVE_ACT2 = [1, 2, 3, 4, 5, 6, 8, 9, 10];

export const CHAPTERS = {
  nightshift: { rooms: 7, elite: 4, boss: 7, curve: CURVE, budgetMult: 1, unlockShift: 0, theme: 1, mechanic: null },
  // v1.16.1: +15% spawn budget (longer wings, more to fight in every room), on top of each wing's own budgetBoost.
  sunken: { rooms: 9, elite: 5, boss: 9, curve: CURVE_ACT2, budgetMult: 1.15, unlockShift: 0, theme: 2, mechanic: null },
};
