// Book 7, The Unwritten: rules (ink.js, unwritten-enemies.js) to art (art/unwritten.js). See fit/common.js.
// The floor: drawFloor(ctx, sheet, fitFloor(ink, f), env). The art's cell numbers are the rules' (INK_STATES).

/** The art reads { step, k }: the rules' own arrays, so nothing is copied. */
export function fitFloor(ink, f = {}) { f.step = ink.state; f.k = ink.k; return f; }

/** Cells set in `mask` as few rects: runs along each row, merged with the same run above. */
export function rectsOf(mask, cols, rows, cell) {
  const out = [];
  let above = new Map();
  for (let y = 0; y < rows; y++) {
    const next = new Map();
    for (let x = 0; x < cols; x++) {
      if (!mask[y * cols + x]) continue;
      let end = x;
      while (end + 1 < cols && mask[y * cols + end + 1]) end++;
      const key = x * 1000 + end, q = above.get(key) || { x: x * cell, y: y * cell, w: (end - x + 1) * cell, h: 0 };
      q.h += cell;
      if (!above.has(key)) out.push(q);
      next.set(key, q);
      x = end;
    }
    above = next;
  }
  return out;
}
