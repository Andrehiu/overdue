// One prop for each chapter author (src/boss-names.js), so the four of a book, who share a body, can be told apart by outline.
// Each is drawn once, in the body's own coordinates (his eye at about 0, 0), INTO a sprite the rig already draws (src/art/authors.js): no extra
// drawImage. The eye is drawn after them, and none comes within 17 units of its middle. They change nothing but the picture: no hitbox, no timing.
import { TAU, INK, GOLD, LIGHT, tEll, tBox, tPoly, toon, fillEll, stroke, light, dark } from '../toon.js';

const LV = [Math.cos(LIGHT), Math.sin(LIGHT)], RED = '#ff4d5e', PAPER = '#fff1e2', CREAM = '#ffe0bd', ROSE = '#ff8fb0', PLUM = '#8a2f63', WOOD = '#c9763c', BRASS = '#d9a23c';
const shape = (g, pts, col, b, lw = 4.4) => toon(g, (q) => { q.moveTo(...pts[0]); for (const p of pts.slice(1)) p.length === 2 ? q.lineTo(...p) : p.length === 4 ? q.quadraticCurveTo(...p) : q.bezierCurveTo(...p); q.closePath(); }, col, { cx: b[0], cy: b[1], rx: b[2], ry: b[3] }, LV, lw);
/** A cord or stem with an ink edge. */
const cord = (g, pts, col, w, ink = 4) => { for (const [c, t] of [[INK, w + ink], [col, w]]) { g.strokeStyle = c; g.lineWidth = t; g.lineCap = 'round'; g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) p.length === 2 ? g.lineTo(...p) : p.length === 4 ? g.quadraticCurveTo(...p) : g.bezierCurveTo(...p); g.stroke(); } };
const at = (g, x, y, a, fn, s = 1) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); fn(g); g.restore(); };
const heart = (g, x, y, s, col) => at(g, x, y, 0, (q) => { q.fillStyle = col; q.beginPath(); q.moveTo(0, 6); q.bezierCurveTo(-11, -2, -5, -9, 0, -4); q.bezierCurveTo(5, -9, 11, -2, 0, 6); q.fill(); }, s);

export const PROPS = {
  // ---- The Night Shift: on the spine of the ledger
  1: ['hair pinned up with two date stamps', (g) => {
    for (const s of [-1, 1]) at(g, s * 5, -58, s * 0.95, (q) => { tBox(q, -3.5, -34, 7, 30, 3, WOOD, LV); tBox(q, -10, -42, 20, 9, 2.5, CREAM, LV); tBox(q, -10, -49, 20, 8, 1.5, RED, LV); });
    tEll(g, 0, -45, 23, 13, PLUM, LV); tEll(g, 0, -61, 17, 13, PLUM, LV); tEll(g, 0, -75, 10, 9, PLUM, LV);
    for (const [y, w] of [[-43, 14], [-60, 10]]) { g.strokeStyle = light(PLUM, 0.35); g.lineWidth = 2; g.beginPath(); g.arc(0, y - 6, w, 0.4, 2.7); g.stroke(); }
  }],
  2: ['a night cap', (g) => {
    shape(g, [[-25, -40], [-26, -74, 2, -86], [34, -96, 52, -70], [60, -52, 52, -34], [44, -36, 42, -48], [38, -64, 25, -40]], '#8d5bb0', [8, -62, 32, 24]);
    for (const [x, y] of [[-12, -58], [4, -72], [10, -54], [27, -76], [42, -64]]) tPoly(g, Array.from({ length: 8 }, (_, i) => { const r = i % 2 ? 2 : 5, a = i * TAU / 8; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }), '#ffe08a', LV, 0.1);
    tBox(g, -28, -47, 56, 11, 5, '#c79be0', LV); for (const d of [-5, 0, 5]) cord(g, [[48, -33], [48 + d, -20]], '#ffe08a', 3, 3); tEll(g, 48, -34, 5.4, 5, '#ffe08a', LV, 0, 3.4);
  }],
  4: ['a scholar’s square cap', (g) => {
    shape(g, [[-20, -58], [20, -58], [20, -38], [0, -32, -20, -38]], dark('#5c2f6b', 0.25), [0, -46, 20, 12]);
    tPoly(g, [[-44, -66], [0, -84], [44, -66], [0, -49]], '#7b3f8c', LV); cord(g, [[0, -66], [-34, -60], [-36, -42]], GOLD, 3); tPoly(g, [[-41, -44], [-31, -44], [-29, -28], [-43, -28]], GOLD, LV, 3.4); fillEll(g, 0, -66, 4, 2.6, GOLD);
  }],
  7: ['a tear-off calendar for a hat', (g) => {
    at(g, 0, -62, -0.08, (q) => {
      tBox(q, -22, -24, 48, 50, 3, dark(PAPER, 0.25), LV); tBox(q, -25, -28, 48, 50, 3, PAPER, LV); tBox(q, -25, -30, 48, 16, 3, RED, LV);
      for (const x of [-14, 12]) { cord(q, [[x, -36], [x, -26]], GOLD, 3); } stroke(q, [[-13, -5], [11, 13]], '#c4213c', 6); stroke(q, [[11, -5], [-13, 13]], '#c4213c', 6);
    });
    at(g, -42, -58, -0.5, (q) => { tPoly(q, [[-9, -10], [8, -11], [10, 9], [-8, 10]], PAPER, LV, 3.6); stroke(q, [[-4, -3], [4, -4]], RED, 2.6); });
  }],
  // ---- The Sunken Stacks
  11: ['a flamingo swim ring', (g) => {
    tEll(g, 0, 31, 60, 15, ROSE, LV); for (const x of [-40, -16, 16, 40]) { g.strokeStyle = PAPER; g.lineWidth = 6; g.beginPath(); g.moveTo(x, 20 + Math.abs(x) * 0.02); g.lineTo(x * 1.06, 42 - Math.abs(x) * 0.09); g.stroke(); }
    cord(g, [[-55, 28], [-86, 14, -40, -20, -66, -42]], ROSE, 13, 8.4); tEll(g, -68, -45, 13, 11, ROSE, LV); shape(g, [[-78, -50], [-92, -46, -88, -32], [-80, -36, -74, -38]], PAPER, [-82, -43, 8, 8], 3.6); shape(g, [[-88, -37], [-88, -30], [-81, -35]], INK, [-85, -34, 3, 3], 2); fillEll(g, -68, -47, 2.8, 3.2, INK);
  }],
  13: ['one enormous barnacle', (g) => {
    for (const [x, y] of [[-30, -88], [-17, -98], [0, -102], [17, -98], [30, -88]]) cord(g, [[0, -62], [x * 0.5, -86, x, y]], RED, 3.4);
    for (const x of [-33, 34]) shape(g, [[x - 14, -28], [x - 7, -47], [x + 7, -47], [x + 14, -28]], '#f3c9bb', [x, -38, 13, 10], 3.8);
    shape(g, [[-42, -30], [-31, -44, -20, -67], [-14, -72], [-8, -66], [0, -73], [8, -66], [14, -72], [20, -67], [31, -44, 42, -30], [0, -22, -42, -30]], '#ffe9dc', [0, -46, 40, 22]);
    tEll(g, 0, -64, 14, 5, '#74204e', LV, 0, 3); for (const [a, b] of [[-15, -33], [-7, -13], [7, 13], [15, 33]]) stroke(g, [[a, -58], [(a + b) / 2 + 2, -45], [b, -33]], '#a8586a', 4);
  }],
  17: ['an admiral’s hat', (g) => {
    shape(g, [[-56, -36], [-46, -44, -34, -62], [-14, -92, 0, -90], [14, -92, 34, -62], [46, -44, 56, -36], [28, -50, 0, -48], [-28, -50, -56, -36]], '#8f1d4a', [0, -64, 46, 24]);
    cord(g, [[-53, -37], [-26, -52, 0, -50], [26, -52, 53, -37]], GOLD, 4, 3); tEll(g, 0, -69, 10, 10, RED, LV); fillEll(g, 0, -69, 4.4, 4.4, PAPER);
    for (const s of [-1, 1]) for (const d of [-4, 0, 4]) stroke(g, [[s * 55, -36], [s * 58 + d, -24]], GOLD, 2.6);
  }],
  // ---- The Horror: between the horns, part of the upper jaw
  19: ['a blown-out candle', (g) => {
    cord(g, [[0, -86], [-14, -94, 2, -101], [14, -107, 2, -115]], '#e9c9d2', 4.4, 3); stroke(g, [[0, -80], [1, -88]], INK, 4);
    tBox(g, -11, -80, 22, 40, 3, '#ffe6cf', LV); shape(g, [[-13, -80], [0, -86, 13, -80], [14, -62, 9, -61], [6, -62, 5, -70], [2, -56, -3, -57], [-6, -62, -7, -68], [-14, -64, -13, -80]], PAPER, [0, -74, 13, 10], 3.4); tEll(g, 0, -43.5, 23, 6.4, BRASS, LV);
  }],
  20: ['a frilly nanny’s cap', (g) => {
    shape(g, [[-25, -58], [-38, -98, 0, -98], [38, -98, 25, -58]], PAPER, [0, -78, 28, 19]); for (const x of [-12, 0, 12]) stroke(g, [[x * 0.7, -90], [x * 1.2, -72]], '#e0b8b8', 2.4);
    for (let i = 0; i < 9; i++) tEll(g, -36 + i * 9, -55 + Math.abs(i - 4) * 1.6, 8, 8, i % 2 ? '#ffd9d9' : PAPER, LV, 0, 3.6); cord(g, [[-27, -65], [0, -60, 27, -65]], ROSE, 6, 3);
    for (const s of [-1, 1]) shape(g, [[0, -65], [s * 10, -80, s * 20, -73], [s * 21, -58, s * 16, -53], [s * 6, -60, 0, -65]], RED, [s * 11, -66, 9, 8], 3.4); tEll(g, 0, -65, 5, 5, RED, LV, 0, 3);
  }],
  21: ['a door left ajar', (g) => {
    tBox(g, -21, -103, 42, 62, 2, '#a8512f', LV); g.fillStyle = INK; g.fillRect(-15, -97, 30, 55); g.fillStyle = '#ff5a4e'; g.fillRect(4, -96, 10, 54); g.fillStyle = '#ffc27a'; g.fillRect(9, -96, 5, 54);
    tPoly(g, [[-15, -97], [6, -91], [6, -37], [-15, -43]], WOOD, LV, 3.6); for (const y of [-84, -62]) { g.strokeStyle = dark(WOOD, 0.45); g.lineWidth = 2.4; g.strokeRect(-10, y, 11, 15); } fillEll(g, 2, -65, 3.4, 3.4, INK); fillEll(g, 2, -65, 2.2, 2.2, GOLD);
  }],
  22: ['a knife and fork', (g) => {
    at(g, -15, -40, -0.3, (q) => { cord(q, [[0, 4], [0, -32]], '#ffe3d2', 5); shape(q, [[-11, -58], [-7, -58], [-6, -42], [-2.4, -42], [-2.4, -60], [2.4, -60], [2.4, -42], [6, -42], [7, -58], [11, -58], [11, -36, 0, -30], [-11, -36, -11, -58]], '#ffe3d2', [0, -45, 11, 14], 3.8); });
    at(g, 15, -40, 0.3, (q) => { cord(q, [[0, 4], [0, -22]], RED, 7); shape(q, [[-6, -22], [-7, -48, 4, -62], [9, -40, 7, -22]], '#ffe3d2', [0, -42, 8, 20], 3.8); });
    tEll(g, 0, -43, 19, 6, RED, LV); for (const x of [-9, 0, 9]) stroke(g, [[x - 2, -45], [x + 2, -41]], PAPER, 3);
  }],
  // ---- The Western: on the hat (the body turns round, so nothing here reads left to right)
  24: ['a ten-gallon hat with a big star', (g) => {
    shape(g, [[-28, -36], [-37, -84, -20, -91], [-8, -92, 0, -82], [8, -92, 20, -91], [37, -84, 28, -36], [0, -28, -28, -36]], '#e2894a', [0, -62, 31, 28]); stroke(g, [[-27, -42], [0, -36], [27, -42]], '#7a2f1e', 7);
    tPoly(g, Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 7.4 : 17, a = -Math.PI / 2 + i * TAU / 10; return [Math.cos(a) * r, -60 + Math.sin(a) * r]; }), GOLD, LV, 3.8); fillEll(g, 0, -60, 3.6, 3.6, '#b0641e');
  }],
  25: ['a hand of cards in the hat band', (g) => {
    for (const [a, n] of [[-0.62, 0], [0.62, 2], [0, 1]]) at(g, a * 14, -40, a, (q) => { tBox(q, -13, -52, 26, 42, 3, PAPER, LV); if (n === 1) { heart(q, 0, -33, 1.35, '#d81f3c'); } else { tPoly(q, [[0, -42], [7, -31], [0, -20], [-7, -31]], '#d81f3c', LV, 0.1); } });
    shape(g, [[-23, -42], [0, -36, 23, -42], [23, -32], [0, -26, -23, -32]], '#7a2f1e', [0, -35, 22, 6], 3.4);
  }],
  26: ['an engine’s chimney', (g) => {
    for (const [x, y, r] of [[34, -104, 9], [20, -98, 12], [4, -95, 12]]) tEll(g, x, y, r, r * 0.86, '#f3d3cc', LV);
    tBox(g, -10, -62, 20, 26, 2, '#7a2f2a', LV); shape(g, [[-11, -58], [-24, -78], [-18, -90], [18, -90], [24, -78], [11, -58]], '#b0413a', [0, -74, 24, 16]); tBox(g, -20, -94, 40, 8, 3, BRASS, LV); stroke(g, [[-20, -77], [20, -77]], GOLD, 3.4); tBox(g, -15, -45, 30, 9, 3, BRASS, LV);
  }],
  27: ['a lasso, already turning', (g) => {
    const rope = (w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.ellipse(4, -82, 45, 15, -0.12, 0, TAU); g.moveTo(-34, -74); g.quadraticCurveTo(-28, -58, -8, -50); g.stroke(); };
    rope(10.4, INK); rope(6.2, '#ffcf8a'); g.setLineDash([2.4, 6]); rope(6.2, '#c07a3a'); g.setLineDash([]); tEll(g, -35, -74, 7, 6, '#ffcf8a', LV, 0, 3.6);
  }],
  // ---- The Overgrown Conservatory: in place of the tall middle flower
  29: ['a watering can full of fern', (g) => {
    for (const [a, n, l] of [[-1.25, 7, 54], [-0.62, 7, 46], [0.5, 7, 46], [1.15, 7, 54]]) at(g, 0, -66, a, (q) => { cord(q, [[0, 0], [0, -l]], '#3f7a3a', 3); for (let i = 1; i < n; i++) for (const s of [-1, 1]) at(q, 0, -l * i / n, s * 1.05, (h) => shape(h, [[-3, 0], [-4, -9, 0, -15 + i], [4, -9, 3, 0]], '#86c05e', [0, -7, 4, 8], 2.6)); });
    cord(g, [[16, -62], [38, -66, 40, -44]], '#e2574c', 4.4); cord(g, [[-16, -46], [-42, -68]], '#e2574c', 7, 6); tEll(g, -44, -70, 5, 9, '#ff8a6e', LV, 0.7); tBox(g, -19, -72, 38, 36, 5, '#e2574c', LV); stroke(g, [[-16, -56], [16, -56]], '#ffc9a8', 4);
  }],
  30: ['a box of tissues, all but used up', (g) => {
    shape(g, [[-13, -70], [-20, -84, -34, -98], [-18, -96, -10, -90], [-8, -104, 2, -116], [4, -102, 10, -94], [20, -100, 36, -98], [20, -86, 13, -70]], '#fff8ee', [0, -88, 22, 18]); stroke(g, [[-8, -88], [-3, -76]], '#e3b9b4', 2.8); stroke(g, [[10, -92], [5, -76]], '#e3b9b4', 2.8);
    tPoly(g, [[-29, -74], [29, -74], [35, -64], [-35, -64]], '#ffb3c8', LV); fillEll(g, 0, -69, 19, 3.6, INK); tBox(g, -35, -64, 70, 25, 2, '#e8456f', LV); for (const x of [-22, 0, 22]) tPoly(g, [[x, -60], [x + 8, -52], [x, -44], [x - 8, -52]], '#ffd3a6', LV, 0.1);
    at(g, -46, -52, -0.3, (q) => { tEll(q, 0, 0, 9, 8, '#fff8ee', LV); stroke(q, [[-4, -1], [1, 2], [4, -3]], '#e3b9b4', 2.4); });
  }],
  31: ['a signpost, no help at all', (g) => {
    cord(g, [[2, -34], [2, -104]], WOOD, 7, 5); fillEll(g, 2, -106, 5, 4, INK);
    for (const [y, d, a, c] of [[-94, -1, -0.07, '#ffd9a0'], [-75, -1, 0.09, '#ffb27a'], [-56, 1, 0.03, '#ffd9a0']]) at(g, 2, y, a, (q) => { tPoly(q, [[d * -26, -8], [d * 24, -8], [d * 38, 0], [d * 24, 8], [d * -26, 8]], c, LV, 4); stroke(q, [[d * -14, 0], [d * 20, 0]], '#a8432f', 3); stroke(q, [[d * 13, -4.4], [d * 20, 0], [d * 13, 4.4]], '#a8432f', 3); });
  }],
  32: ['two belladonna bells', (g) => {
    for (const s of [-1, 1]) { cord(g, [[0, -34], [s * 4, -108, s * 38, -92]], '#5da04c', 4); at(g, s * 39, -90, s * -0.12, (q) => { shape(q, [[-7, 0], [-15, 10, -15, 26], [-20, 34], [-8, 30], [0, 37], [8, 30], [20, 34], [15, 26], [15, 10, 7, 0]], '#a53a8a', [0, 18, 15, 18]); shape(q, [[-9, 3], [0, -8, 9, 3], [0, 7, -9, 3]], '#86c05e', [0, 0, 9, 5], 3); stroke(q, [[-6, 12], [-7, 26]], '#e08fd0', 3); }); }
    tEll(g, 0, -70, 12, 12, '#3a1a44', LV); fillEll(g, -4, -74, 3.4, 3, '#e9b8ff'); for (const a of [-2.6, -1.57, -0.5]) at(g, 0, -80, a + 1.57, (q) => shape(q, [[-3.4, 2], [0, -13], [3.4, 2]], '#86c05e', [0, -5, 4, 7], 2.8));
  }],
  // ---- The Clockwork Archive: over the bells (the case hides what is below -36)
  34: ['a pillow over the bells', (g) => {
    shape(g, [[-46, -76], [-34, -80, -22, -76], [0, -84, 22, -76], [36, -82, 46, -76], [40, -62, 47, -40], [30, -36, 0, -38], [-30, -36, -47, -40], [-40, -60, -46, -76]], '#ffd6d0', [0, -58, 44, 20]);
    for (const x of [-24, 0, 24]) stroke(g, [[x - 2, -74], [x + 1, -58], [x - 1, -42]], '#f08a86', 4.4); for (const [x, y, s] of [[40, -92, 1], [57, -106, 0.72]]) for (const [c, w] of [[INK, 8.6], [PAPER, 4]]) stroke(g, [[x - 8 * s, y - 7 * s], [x + 8 * s, y - 7 * s], [x - 8 * s, y + 8 * s], [x + 8 * s, y + 8 * s]], c, w * (0.5 + s / 2));
  }],
  35: ['a drawer of index cards', (g) => {
    for (const [x, y, c] of [[-24, -84, '#ffd9a0'], [-6, -92, PAPER], [13, -87, '#ffb3a0'], [29, -80, PAPER]]) { tBox(g, x - 12, y, 25, 44, 2, c, LV); tBox(g, x - 11, y - 7, 15, 9, 1.5, c, LV); g.fillStyle = c; g.fillRect(x - 9.6, y - 1, 12, 5); stroke(g, [[x - 7, y + 9], [x + 8, y + 9]], '#c0453c', 3); }
    tBox(g, -43, -66, 86, 32, 3, '#8f3f24', LV); tBox(g, -13, -60, 26, 12, 2, PAPER, LV); stroke(g, [[-6, -54], [6, -54]], '#8f3f24', 3); cord(g, [[-6, -44], [0, -38, 6, -44]], GOLD, 3);
  }],
  36: ['a typewriter carriage', (g) => {
    at(g, 4, -66, 0.05, (q) => { tBox(q, -25, -44, 50, 60, 2, PAPER, LV); for (let i = 0; i < 4; i++) stroke(q, [[-17, -34 + i * 9], [i === 3 ? 0 : 17, -34 + i * 9]], i === 1 ? RED : '#9a7f86', 3.4); });
    cord(g, [[-46, -55], [-64, -72]], '#ffcf8a', 4.4); tEll(g, -65, -73, 5.6, 5.6, RED, LV); for (const s of [-1, 1]) tBox(g, s > 0 ? 45 : -56, -65, 11, 22, 3, '#ffb347', LV); tBox(g, -47, -62, 94, 17, 8, '#5a2a38', LV); stroke(g, [[-38, -58], [38, -58]], '#c98a9a', 2.6); tBox(g, -36, -45, 72, 10, 2, '#a34a26', LV);
  }],
  37: ['a belfry with one huge bell', (g) => {
    tPoly(g, [[-44, -84], [0, -112], [44, -84]], '#c0392f', LV); for (const s of [-1, 1]) tBox(g, s > 0 ? 28 : -37, -86, 9, 52, 1, '#a8512f', LV); g.fillStyle = '#4a1f1e'; g.fillRect(-27, -83, 54, 47);
    shape(g, [[-22, -46], [-14, -52, -13, -66], [-12, -80, 0, -80], [12, -80, 13, -66], [14, -52, 22, -46]], '#ffb347', [0, -62, 20, 17]); tEll(g, 0, -42, 5.4, 5.4, '#ffcf8a', LV); tEll(g, 0, -46, 22, 3, '#ffcf8a', LV, 0, 3); fillEll(g, 0, -96, 4, 4, GOLD);
  }],
  // ---- The Unwritten: over the top edge of the draft, left of the corner that is gone
  39: ['a hat folded from a blank sheet', (g) => {
    tPoly(g, [[-52, -42], [-8, -92], [36, -42]], PAPER, LV); tPoly(g, [[-8, -92], [-8, -44], [36, -42]], '#e6cfc6', LV, 2.4); tPoly(g, [[-60, -46], [44, -46], [36, -31], [-52, -31]], '#fffaf0', LV); g.setLineDash([5, 5]); stroke(g, [[-42, -38.5], [28, -38.5]], '#e0243c', 2.6); g.setLineDash([]);
  }],
  40: ['sticky notes for hair', (g) => {
    for (const [x, y, a, c] of [[-50, -44, -0.62, '#ff8fb0'], [32, -46, 0.55, '#ffb04e'], [-32, -58, -0.32, '#ffd54a'], [14, -60, 0.28, '#ff7d7d'], [-9, -65, -0.03, '#ff9dc0']]) at(g, x, y, a, (q) => { tBox(q, -14, -17, 28, 34, 1.5, c, LV); for (const v of [-8, -1]) stroke(q, [[-7, v], [7, v - 0.6]], '#7a2440', 2.8); });
  }],
  41: ['a fat black marker', (g) => {
    at(g, -6, -56, -0.16, (q) => { tBox(q, -50, -13, 66, 26, 5, '#4a2a48', LV); stroke(q, [[-42, -7], [8, -7]], '#b58aa8', 3); tBox(q, -28, -13, 26, 26, 1, PAPER, LV); stroke(q, [[-22, 0], [-8, 0]], INK, 6); tBox(q, 14, -10, 14, 20, 2, RED, LV); tPoly(q, [[28, -8], [44, -5], [46, 3], [28, 8]], '#241420', LV); tBox(q, -60, -11, 12, 22, 3, RED, LV); });
    for (const [x0, x1, y] of [[-54, -8, -86], [6, 34, -90]]) for (const [c, w] of [[PAPER, 13], [INK, 8.4]]) stroke(g, [[x0, y], [x1, y - 3]], c, w);
  }],
  42: ['an eraser, half used up', (g) => {
    at(g, -8, -58, -0.13, (q) => { shape(q, [[-46, -18], [30, -18], [47, -13, 40, 2], [36, 16, 18, 17], [-46, 17]], '#ff8fa0', [0, 0, 46, 18]); tPoly(q, [[-46, -18], [4, -18], [-2, 17], [-46, 17]], '#fff1e2', LV); for (const x of [-37, -13]) stroke(q, [[x, -15], [x - 1, 14]], '#c4213c', 6); });
    for (const [x, y, r] of [[43, -76, 4.4], [51, -64, 3.4], [38, -90, 3], [54, -82, 2.6]]) tEll(g, x, y, r, r * 0.8, '#ffb3bd', LV, 0.4, 3);
  }],
};
/** Whose props hang on which body: the prop number is the chapter's wing. */
const BODY = { 'author-night': [1, 7], 'author-sunken': [11, 17], 'author-horror': [19, 22], 'author-western': [24, 27], 'author-green': [29, 32], 'author-clock': [34, 37], 'author-draft': [39, 42] };
/** The prop of this body in this wing, 0 = none (endless, the lost chapters, a body in somebody else's chapter). */
export const propFor = (kind, wing) => (PROPS[wing] && BODY[kind] && wing >= BODY[kind][0] && wing <= BODY[kind][1] ? wing : 0);
/** The box each body's prop needs, [x0, y0, x1, y1] round his middle (with the sprite it is drawn into). */
export const PROP_BOX = { night: [-60, -112, 60, 48], ring: [-96, -62, 66, 50], sunken: [-64, -110, 64, -14], horror: [-56, -122, 56, 40], western: [-65, -116, 65, 47], green: [-68, -122, 68, -26], clock: [-76, -118, 76, -26], draft: [-76, -106, 62, 28] };
export const PROP_TOP = 120;   // none reaches higher over his middle than this (before his 1.2x)
export const drawProp = (g, n) => { PROPS[n]?.[1](g); };
