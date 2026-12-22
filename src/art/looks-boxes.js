// Effect sprites are mostly empty, and without a GPU every empty pixel copied still costs. So each sprite is scanned once for the
// boxes that hold paint (rows apart by a gap get their own box) and only those are copied: the same picture, less work.
const boxesOf = new WeakMap();
const GAP = 12, PAD = 2;   // sprite px
let scratch = null;

function scan(c) {
  const whole = [[0, 0, c.width, c.height]];
  if (c.getContext('2d').canvas !== c) return whole;   // a stub canvas (tests): nothing to read
  if (!scratch) scratch = document.createElement('canvas');
  scratch.width = c.width; scratch.height = c.height;
  const g = scratch.getContext('2d', { willReadFrequently: true });
  g.drawImage(c, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  const out = [], W = c.width, H = c.height;
  let box = null;
  const close = () => { if (box) out.push([Math.max(0, box[0] - PAD), Math.max(0, box[1] - PAD), box[2] + PAD, box[3] + PAD]); box = null; };
  for (let y = 0; y < H; y++) {
    let a = -1, b = -1;
    for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3]) { if (a < 0) a = x; b = x; }
    if (a < 0) continue;
    if (box && y - box[3] > GAP) close();
    if (!box) box = [a, y, b + 1, y + 1]; else { box[0] = Math.min(box[0], a); box[2] = Math.max(box[2], b + 1); box[3] = y + 1; }
  }
  close();
  return out.map(([x0, y0, x1, y1]) => [x0, y0, Math.min(W, x1) - x0, Math.min(H, y1) - y0]);
}
/** Sprite `c` centred on (0, 0) of the current transform, keeping only rows within `band` (half height) of its middle. */
export function copySprite(ctx, c, band = c.half) {
  let boxes = boxesOf.get(c);
  if (!boxes) boxesOf.set(c, (boxes = scan(c)));
  const h = c.half, k = c.width / (h * 2), top = (h - Math.min(band, h)) * k, bottom = c.height - top;
  for (let i = 0; i < boxes.length; i++) {
    const [x, y, w, t] = boxes[i], y0 = Math.max(y, top), y1 = Math.min(y + t, bottom);
    if (y1 > y0) ctx.drawImage(c, x, y0, w, y1 - y0, x / k - h, y0 / k - h, w / k, (y1 - y0) / k);
  }
}
