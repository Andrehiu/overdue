// The library picture, simple shapes for now (an artist follows): one bay per room, ruined at step 0, restored at step 3.
// drawBay paints one bay into a w x h box. Each step adds: 1 swept and patched, 2 furnished, 3 lamp lit and the room's own thing.
const box = (ctx, c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
const disc = (ctx, c, x, y, r) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
const line = (ctx, c, pts, w = 1.5) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.stroke(); };

const THING = {
  cafe(ctx, w, f) { box(ctx, '#7a4a2c', w * 0.22, f - 26, w * 0.56, 5); box(ctx, '#5c3720', w * 0.48, f - 21, 5, 21); for (const x of [0.34, 0.6]) { box(ctx, '#e9dcc0', w * x, f - 36, 11, 10); line(ctx, '#bfb6a4', [w * x + 5, f - 40, w * x + 8, f - 46, w * x + 5, f - 52]); } },
  map(ctx, w, f) { box(ctx, '#d8c796', w * 0.2, f - 78, w * 0.6, 42); line(ctx, '#8a5a32', [w * 0.26, f - 45, w * 0.4, f - 66, w * 0.55, f - 52, w * 0.72, f - 70], 2); disc(ctx, '#c0392b', w * 0.72, f - 70, 3.5); },
  gallery(ctx, w, f) { for (const [x, y, c] of [[0.18, 80, '#5b7fb5'], [0.44, 68, '#7ba05b'], [0.68, 82, '#a5607c']]) { box(ctx, '#c9a227', w * x, f - y, w * 0.18, 30); box(ctx, c, w * x + 3, f - y + 3, w * 0.18 - 6, 24); } },
  bindery(ctx, w, f) { box(ctx, '#6b4a33', w * 0.25, f - 28, w * 0.5, 6); for (let i = 0; i < 4; i++) box(ctx, ['#8c3b3b', '#3b5f8c', '#4d7a4d', '#8c703b'][i], w * 0.3 + i * 11, f - 46, 9, 18); },
  board(ctx, w, f) { box(ctx, '#8a6a42', w * 0.2, f - 80, w * 0.6, 46); for (const [x, y] of [[0.27, 72], [0.48, 66], [0.62, 74]]) box(ctx, '#efe6cd', w * x, f - y, 14, 18); },
};

export function drawBay(ctx, w, h, id, step) {
  const f = h - 18;   // the floor line
  box(ctx, ['#1d1826', '#2a2230', '#362a36', '#46333a'][step], 0, 0, w, f);
  box(ctx, step ? '#5a3d28' : '#2b2320', 0, f, w, h - f);
  box(ctx, '#0b0605', 0, 0, 3, h); box(ctx, '#0b0605', w - 3, 0, 3, h);
  if (step === 0) {   // ruin: fallen planks, cracks, a cobweb, loose pages
    for (const [x, y, x2, y2] of [[0.1, 0, 0.55, -34], [0.45, -4, 0.9, -18], [0.3, -2, 0.42, -50]]) line(ctx, '#4a382b', [w * x, f + y, w * x2, f + y2], 6);
    line(ctx, '#0d0a12', [w * 0.6, 0, w * 0.55, 28, w * 0.68, 44, w * 0.62, 70]);
    for (const k of [14, 26, 38]) line(ctx, '#6d6878', [3, k, k, 3], 0.8);
    line(ctx, '#6d6878', [3, 3, 32, 32], 0.8);
    for (const [x, y] of [[0.2, 6], [0.62, 10], [0.78, 4]]) box(ctx, '#8d8676', w * x, f + y - 2, 10, 5);
    return;
  }
  line(ctx, '#2a1c12', [0, f + 8, w, f + 8], 1);
  if (step >= 1) { box(ctx, '#4a3424', w * 0.07, f - 44, 14, 44); box(ctx, '#2a1c12', w * 0.07, f - 26, 14, 3); }   // a shelf stood up again
  if (step >= 2) THING[id]?.(ctx, w, f);
  if (step >= 3) {
    line(ctx, '#3a2f22', [w / 2, 0, w / 2, 16]); disc(ctx, 'rgba(255, 213, 74, .14)', w / 2, 24, 30); disc(ctx, '#ffd54a', w / 2, 24, 8);
    box(ctx, '#8c3b3b', w * 0.25, f + 3, w * 0.5, 6);
  }
}
