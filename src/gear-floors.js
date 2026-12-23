// The designed gear floors of book 6, as data: src/fit/clockwork.js lays them, src/book-shapes.js builds rooms round them. Pure.
// Where the gears go, per room kind: [x and y as shares of the room, radius in px]. 'first' teaches (one gear on the way through the
// middle, sometimes a second), 'floor' turns most of the open floor, 'clock' puts one each side of The Grandfather.
export const LAYOUTS = {
  first: [
    [[0.5, 0.52, 140]],
    [[0.5, 0.52, 135], [0.19, 0.34, 115]],
    [[0.5, 0.48, 135], [0.81, 0.66, 115]],
  ],
  floor: [
    [[0.2, 0.3, 140], [0.355, 0.68, 140], [0.8, 0.3, 140], [0.645, 0.68, 140], [0.5, 0.22, 95]],
    [[0.21, 0.28, 140], [0.79, 0.28, 140], [0.5, 0.5, 140], [0.21, 0.75, 140], [0.79, 0.75, 140]],
    [[0.2, 0.7, 140], [0.355, 0.32, 140], [0.8, 0.7, 140], [0.645, 0.32, 140], [0.5, 0.78, 95]],
  ],
  clock: [
    [[0.23, 0.53, 145], [0.77, 0.53, 145], [0.5, 0.82, 95], [0.07, 0.2, 80], [0.93, 0.2, 80]],
  ],
};
