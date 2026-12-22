// One HUD heart (gold hearts: one row of five, extra max health adds a colour). Drawing only; which heart is which: heartsView() in courier.js.
export const HEART_COLS = ['#ff6b81', '#ffd54a', '#2fc4b2', '#b48cff'];   // pink, gold, teal, purple
const EMPTY = 'rgba(255,255,255,0.18)', DARK = 'rgba(0,0,0,0.75)';

export function heartPath(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.3);
  g.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3);
  g.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.8, x, y + s);
  g.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
  g.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3);
  g.closePath();
}
/** `h` = { fill, cap }: the colour it is filled with (0 = empty) and the colour it can be healed back to. (x, y) = top middle, `s` = size. */
export function drawHeart(g, x, y, s, { fill, cap }) {
  heartPath(g, x, y, s);
  g.fillStyle = fill ? HEART_COLS[fill - 1] : EMPTY; g.fill();
  g.strokeStyle = DARK; g.lineWidth = s / 11; g.stroke();
  if (cap > 1 && fill < cap) { heartPath(g, x, y + s * 0.07, s * 0.86); g.strokeStyle = HEART_COLS[cap - 1]; g.lineWidth = s / 8; g.stroke(); }   // it lost a colour: the edge says which
  if (fill > 1) { heartPath(g, x, y + s * 0.3, s * 0.36); g.fillStyle = '#fff'; g.fill(); }
}
