// The middle of the room, one set per book: painted once into the cached background (render.js buildBackground), so it costs nothing per frame.
// Rules: flat (no lit edge, no drop shadow, so it never reads as cover), dull and dark (never a pickup), no reds and no full bright circles
// (never a warning). Everything stays inside the spawn zone (240 x 180 px), which is always free of shelves and water.
//
// drawCentrepiece(g, name, x, y, seed)   x, y = the middle. Names: PIECES in src/centrepiece.js, all but 'rug' (render.js draws that one).
import { TAU, Rng } from '../util.js';

const line = (g, pts, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const ell = (g, x, y, rx, ry, c, a = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fill(); };
const ring = (g, x, y, r, w, c, from = 0, to = TAU) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, from, to); g.stroke(); };
const poly = (g, pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
const rect = (g, x, y, w, h, c, r = 0) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const box = (g, x, y, w, h, lw, c, r = 0) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.roundRect(x, y, w, h, r); g.stroke(); };
const write = (g, str, x, y, font, c) => { g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(str, x, y); };
const polar = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
/** A closed outline through points at even angles, rounded. */
function blob(g, n, at) {
  const p = Array.from({ length: n }, (_, i) => at(i, (i / n) * TAU)), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  g.beginPath(); g.moveTo(...mid(p[n - 1], p[0]));
  for (let i = 0; i < n; i++) g.quadraticCurveTo(...p[i], ...mid(p[i], p[(i + 1) % n]));
  g.closePath();
}
/** Small square tiles along a ring. */
function tiles(g, r0, r1, n, colour) { for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 0.86) / n) * TAU; poly(g, [polar(a, r0), polar(a, r1), polar(b, r1), polar(b, r0)], colour(i)); } }

const SERIF = 'Georgia, "Times New Roman", serif';
export const DRAW = {
  // ---- 1 The Night Shift
  desk(g, r) {   // where the returns desk stood for forty years: paler boards inside, dirt round the edge, four feet, a worn path
    ell(g, 0, 62, 84, 16, 'rgba(255,214,160,0.05)'); ell(g, 6, 60, 52, 9, 'rgba(255,214,160,0.06)');
    rect(g, -98, -46, 196, 78, 'rgba(0,0,0,0.26)', 5);
    rect(g, -90, -39, 180, 64, 'rgba(226,178,120,0.17)', 2);
    for (let i = 0; i < 3; i++) line(g, [[-90, -23 + i * 18], [90, -23 + i * 18]], 1, 'rgba(0,0,0,0.3)');
    for (const [x, y] of [[-82, -31], [82, -31], [-82, 17], [82, 17]]) { rect(g, x - 6, y - 6, 12, 12, 'rgba(0,0,0,0.42)', 2); rect(g, x - 3, y - 3, 6, 6, 'rgba(0,0,0,0.3)', 1); }
    for (let i = 0; i < 7; i++) { const x = r.float(-76, 76); line(g, [[x, 30 + r.float(0, 6)], [x + r.float(-10, 10), 46 + r.float(0, 10)]], 1.2, 'rgba(0,0,0,0.3)'); }   // chair scrapes
  },
  mat(g) {   // the mat by the time clock
    rect(g, -80, -44, 160, 88, '#1b1d20', 7); box(g, -75, -39, 150, 78, 2, 'rgba(201,162,39,0.42)', 4);
    for (let i = 0; i < 17; i++) line(g, [[-68 + i * 8.5, -33], [-68 + i * 8.5, 33]], 2.4, 'rgba(255,255,255,0.045)');
    write(g, 'CLOCK IN', 0, -8, `900 23px ${SERIF}`, 'rgba(222,190,110,0.5)'); write(g, 'WIPE YOUR FEET', 0, 15, `700 9px ${SERIF}`, 'rgba(222,190,110,0.4)');
    ell(g, -34, 8, 20, 11, 'rgba(27,29,32,0.55)', 0.4); ell(g, 38, -14, 15, 9, 'rgba(27,29,32,0.45)', -0.3);   // worn by shoes
  },
  // ---- 2 The Sunken Stacks
  compass(g, r) {
    ell(g, 0, 0, 84, 84, 'rgba(6,18,24,0.62)');
    const T = ['#234c54', '#1c4049', '#2f5859', '#21444e'], S = ['#615a3c', '#514b33', '#585238'];
    tiles(g, 73, 81, 52, () => T[r.int(0, 3)]); tiles(g, 65, 71, 46, (i) => (i % 2 ? '#1d424d' : S[r.int(0, 2)])); tiles(g, 34, 40, 28, () => T[r.int(0, 3)]);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU - TAU / 4, len = i % 2 ? 40 : 62, w = i % 2 ? 7 : 11;
      poly(g, [polar(a, len), polar(a + TAU / 4, w), [0, 0]], i % 2 ? '#255059' : '#675f40'); poly(g, [polar(a, len), polar(a - TAU / 4, w), [0, 0]], i % 2 ? '#1c414c' : '#443e2a');
    }
    ell(g, 0, 0, 7, 7, '#1c414c'); ell(g, 0, 0, 3.4, 3.4, '#675f40');
    for (let i = 0; i < 22; i++) { const [x, y] = polar(r.float(0, TAU), r.float(44, 82)); rect(g, x - 3, y - 3, r.float(3, 8), r.float(3, 7), 'rgba(9,24,30,0.85)'); }   // lost tiles
  },
  grate(g, r) {   // a storm drain in a stone frame, with the stains that lead to it
    for (let i = 0; i < 9; i++) { const a = r.float(0, TAU), [x, y] = polar(a, 58), [u, v] = polar(a + r.float(-0.2, 0.2), r.float(74, 88)); line(g, [[x, y], [u, v]], r.float(3, 7), 'rgba(110,190,190,0.09)'); }
    rect(g, -58, -58, 116, 116, '#2d353b', 6); box(g, -58, -58, 116, 116, 2, 'rgba(0,0,0,0.5)', 6); rect(g, -46, -46, 92, 92, '#0a1216', 3);
    for (let i = 0; i < 8; i++) { rect(g, -43 + i * 11.2, -44, 6, 88, '#384348', 2); rect(g, -43 + i * 11.2, -44, 1.5, 88, 'rgba(190,225,240,0.1)'); }
    rect(g, -46, -4, 92, 8, '#384348'); for (const [x, y] of [[-52, -52], [52, -52], [-52, 52], [52, 52]]) ell(g, x, y, 2.6, 2.6, '#1a2227');
    ell(g, -40, 46, 17, 6, 'rgba(82,120,84,0.5)', 0.2); ell(g, 45, -38, 7, 15, 'rgba(82,120,84,0.42)', 0.1);   // weed
  },
  waves(g, r) {   // a mosaic panel: three rows of waves and a fish
    rect(g, -104, -62, 208, 124, 'rgba(6,18,24,0.6)', 2);
    const T = ['#234c54', '#1c4049', '#285456', '#183942'];
    for (const y of [-58, 50]) for (let i = 0; i < 25; i++) rect(g, -100 + i * 8, y, 7, 7, i % 3 ? T[r.int(0, 3)] : '#585238');
    for (let k = 0; k < 3; k++) for (let i = 0; i < 33; i++) { if (r.chance(0.09)) continue; const x = -98 + i * 6, y = -30 + k * 30 + Math.sin(i * 0.75 + k) * 7; rect(g, x, y - 3, 5, 6, T[(i + k) % 4]); rect(g, x, y + 4.5, 5, 3, 'rgba(120,180,180,0.15)'); }
    ell(g, 0, 0, 38, 16, 'rgba(6,18,24,0.9)'); blob(g, 8, (i, a) => [Math.cos(a) * 28, Math.sin(a) * 11]); g.fillStyle = '#5d5639'; g.fill(); poly(g, [[-22, 0], [-36, -10], [-36, 10]], '#4c462f');
    ell(g, 17, -3, 2.4, 2.4, '#0a1a20'); for (let i = 0; i < 3; i++) ring(g, 6 - i * 9, 0, 7, 1.3, 'rgba(10,26,32,0.6)', -1, 1);
  },
  // ---- 3 The Horror
  ring(g, r) {   // a chalk ring somebody rubbed at (a book in it, never a star: that reads as an occult sign), seven candles burnt down to stubs of old yellow wax
    const CH = 'rgba(198,190,226,';
    ell(g, 0, 0, 82, 82, 'rgba(8,5,16,0.42)');   // scorched floor, so the chalk stands out
    for (const [rad, w, al] of [[73, 3.6, 0.5], [63, 2, 0.4]]) for (let a = 0; a < TAU; a += 0.2) if (!r.chance(0.13)) ring(g, r.float(-0.7, 0.7), r.float(-0.7, 0.7), rad, w * r.float(0.75, 1.15), `${CH}${al * r.float(0.7, 1)})`, a, a + 0.19);
    // an open book in chalk, and an eye looking up out of its pages
    const arc = (a, w, al) => { g.beginPath(); g.moveTo(a[0], a[1]); g.bezierCurveTo(...a.slice(2)); g.strokeStyle = `${CH}${al})`; g.lineWidth = w; g.stroke(); };
    g.lineCap = 'round';
    for (const m of [-1, 1]) {
      arc([0, -29, m * 12, -39, m * 32, -39, m * 47, -33], 2.8, 0.5); arc([0, 31, m * 12, 21, m * 32, 21, m * 47, 27], 2.8, 0.5); arc([0, 37, m * 12, 27, m * 34, 27, m * 51, 33], 1.8, 0.38);
      line(g, [[m * 47, -33], [m * 47, 27]], 2.8, `${CH}0.5)`); line(g, [[m * 51, -29], [m * 51, 33]], 1.8, `${CH}0.38)`);
      for (const y of [-26, 15]) arc([m * 9, y - 2, m * 18, y - 6, m * 28, y - 6, m * 39, y - 3], 1.6, 0.34);   // lines of writing
    }
    line(g, [[0, -29], [0, -20]], 2.2, `${CH}0.46)`); line(g, [[0, 17], [0, 31]], 2.2, `${CH}0.46)`);
    arc([-31, -2, -14, -23, 14, -23, 31, -2], 3, 0.54); arc([-31, -2, -14, 18, 14, 18, 31, -2], 3, 0.54);
    ring(g, 0, -2, 11, 2.8, `${CH}0.54)`); ell(g, 0, -2, 5.5, 5.5, `${CH}0.5)`);
    ell(g, 26, 22, 26, 13, 'rgba(120,110,160,0.2)', 0.6);   // the smear
    for (let i = 0; i < 7; i++) {
      const [x, y] = polar((i / 7) * TAU - TAU / 4, 73);
      ell(g, x, y, 13, 12, 'rgba(8,5,16,0.6)'); blob(g, 7, (_, a) => [x + Math.cos(a) * r.float(8, 12), y + Math.sin(a) * r.float(6, 10)]); g.fillStyle = '#76693c'; g.fill();
      ell(g, x, y, 5, 4.4, '#93844c'); ell(g, x, y, 2.6, 2.2, '#4a4128'); line(g, [[x, y], [x + 1.5, y - 3.4]], 1.8, '#0e0a18');
    }
  },
  boards(g, r) {   // boards nailed over something, and scratches from below
    ell(g, 0, 0, 104, 72, 'rgba(6,4,12,0.55)');
    for (let i = 0; i < 6; i++) {
      const y = -60 + i * 21, tilt = r.float(-0.05, 0.05), w = r.float(80, 100);
      g.save(); g.translate(0, y + 8); g.rotate(tilt); rect(g, -w, -8, w * 2, 16, i % 2 ? '#50486a' : '#5a5276', 1); box(g, -w, -8, w * 2, 16, 1.6, 'rgba(6,4,12,0.75)', 1);
      line(g, [[-w + 8, -2], [w - 14, -1]], 1.2, 'rgba(6,4,12,0.4)'); line(g, [[-w + 20, 3], [w - 40, 4]], 1, 'rgba(6,4,12,0.3)'); for (const x of [-w + 7, w - 7]) ell(g, x, r.float(-3, 3), 2.6, 2.6, '#0e0a18');
      g.restore();
    }
    g.lineCap = 'round';
    for (const [x, y, a] of [[-52, -24, 0.5], [30, 12, -0.4], [0, -48, 0.2]]) for (let k = 0; k < 4; k++) { const u = x + k * 9, l = 40 - Math.abs(k - 1.5) * 7; line(g, [[u, y], [u + Math.sin(a) * l * 0.5 + 1, y + l * 0.5], [u + Math.sin(a) * l, y + l]], 3.6, '#0a0712'); line(g, [[u + 2.4, y + 2], [u + 2.4 + Math.sin(a) * l, y + l]], 1.2, 'rgba(198,190,226,0.4)'); }
  },
  chair(g, r) {   // one chair stood here a long time, and was dragged away; somebody counted the nights in chalk
    ell(g, -44, -14, 50, 42, 'rgba(8,5,16,0.5)'); rect(g, -70, -40, 52, 52, '#514a6c', 3); box(g, -70, -40, 52, 52, 1.6, 'rgba(6,4,12,0.6)', 3);
    for (const [x, y] of [[-64, -34], [-24, -34], [-64, 6], [-24, 6]]) { ell(g, x, y, 7, 7, '#0a0712'); ring(g, x, y, 7, 1.2, 'rgba(198,190,226,0.3)'); }
    g.lineCap = 'round';
    for (const o of [0, 40]) { g.beginPath(); g.moveTo(-24, -34 + o); g.bezierCurveTo(20, -42 + o, 44, -4 + o, 110, -12 + o); g.strokeStyle = '#0a0712'; g.lineWidth = 6; g.stroke(); g.strokeStyle = 'rgba(150,140,186,0.5)'; g.lineWidth = 1.8; g.stroke(); }
    const CH = 'rgba(198,190,226,0.46)';
    for (let k = 0; k < 4; k++) for (let i = 0; i < 5; i++) { const x = -92 + k * 46 + i * 7, y = 48; if (k === 3 && i > 2) break; if (i === 4) line(g, [[x - 32, y + 22], [x - 2, y + 3]], 2.6, CH); else line(g, [[x, y], [x + r.float(-1.4, 1.4), y + 25]], 2.6, CH); }
  },
  // ---- 4 The Western
  cowhide(g, r) {
    const P = [[104, -6], [86, 24], [100, 58], [74, 62], [48, 40], [0, 48], [-48, 42], [-72, 64], [-98, 56], [-84, 22], [-112, 6], [-112, -8], [-84, -22], [-98, -56], [-72, -62], [-46, -40], [0, -47], [48, -40], [76, -62], [100, -54], [86, -24], [104, -8]];
    blob(g, P.length, (i) => P[i]); g.fillStyle = '#544d3e'; g.fill(); g.strokeStyle = 'rgba(20,20,14,0.6)'; g.lineWidth = 2; g.stroke();
    g.save(); g.clip();
    for (const [x, y, a, b] of [[-62, -34, 30, 20], [-20, 20, 26, 17], [34, -20, 32, 19], [82, 34, 22, 17], [-88, 40, 17, 14], [8, -46, 15, 8], [70, -50, 14, 9]]) { blob(g, 9, (_, t) => [x + Math.cos(t) * a * r.float(0.72, 1.1), y + Math.sin(t) * b * r.float(0.72, 1.1)]); g.fillStyle = '#2a241b'; g.fill(); }
    line(g, [[-104, 0], [96, -3]], 2, 'rgba(20,18,12,0.3)');
    g.restore();
  },
  wheels(g, r) {   // an old wagon wheel let into the floor; ruts on both sides
    g.lineCap = 'round';
    for (const y of [-72, 72]) for (let x = -110; x < 100; x += 15) { const u = y + r.float(-1.5, 1.5); line(g, [[x, u], [x + 11, u]], 8, 'rgba(6,12,10,0.6)'); line(g, [[x, u + 4.5], [x + 11, u + 4.5]], 1.4, 'rgba(150,132,98,0.4)'); }
    ell(g, 0, 0, 65, 65, 'rgba(8,12,8,0.62)');
    for (let i = 0; i < 10; i++) { if (i === 3) continue; const a = (i / 10) * TAU + 0.15; line(g, [polar(a, 12), polar(a, 52)], 7.5, '#1b1812'); line(g, [polar(a, 12), polar(a, 52)], 4.8, '#5e4f40'); }
    ring(g, 0, 0, 55, 13, '#1b1812'); ring(g, 0, 0, 55, 9.5, '#5e4f40'); ring(g, 0, 0, 61, 2.6, '#6b5646');   // wood, and a rusted tyre
    for (let i = 0; i < 5; i++) line(g, [polar((i / 5) * TAU, 50), polar((i / 5) * TAU, 60)], 1.4, '#1b1812');
    ell(g, 0, 0, 15, 15, '#1b1812'); ell(g, 0, 0, 12.5, 12.5, '#6b5646'); ell(g, 0, 0, 5, 5, '#1b1812');
  },
  table(g, r) {   // a poker table stood here: its worn hide mat, stool marks, a card nobody picked up
    for (let i = 0; i < 5; i++) { const [x, y] = polar((i / 5) * TAU + 0.5, 78); ell(g, x, y * 0.9, 15, 14, 'rgba(8,12,8,0.6)'); ell(g, x, y * 0.9, 11, 10, '#574a3b'); ring(g, x, y * 0.9, 7, 1.8, '#1b1812'); }
    ell(g, 0, 0, 62, 56, 'rgba(8,12,8,0.62)'); ell(g, 0, 0, 58, 52, '#6b5646'); ell(g, 0, 0, 52, 46, '#1b1812'); ell(g, 0, 0, 50, 44, '#4d4a34');
    ell(g, 0, 0, 34, 29, 'rgba(150,132,98,0.14)'); g.strokeStyle = 'rgba(160,142,104,0.5)'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(0, 0, 34, 29, 0, 0, TAU); g.stroke();
    ring(g, 26, -20, 7, 2.4, 'rgba(18,16,10,0.6)'); ring(g, -28, 15, 7, 2.4, 'rgba(18,16,10,0.6)', 0.5, 5.6);   // glasses
    for (const [x, y, a, q] of [[-9, -5, -0.35, 1], [8, 4, 0.3, 1], [44, 42, 0.6, 0]]) { g.save(); g.translate(x, y); g.rotate(a + r.float(-0.15, 0.15)); rect(g, -9, -12, 18, 24, '#1b1812', 2); rect(g, -8, -11, 16, 22, '#6a604c', 2); if (q) { line(g, [[-5, -8], [5, 8]], 1.5, '#3c3428'); line(g, [[5, -8], [-5, 8]], 1.5, '#3c3428'); } else poly(g, [[0, -6], [4.5, 0], [0, 6], [-4.5, 0]], '#3c3428'); g.restore(); }
  },
  // ---- 5 The Overgrown Conservatory
  pond(g, r) {   // a tiled pond, dry for years: cracked mud, a rim, leaves
    ell(g, 0, 0, 104, 72, '#39453a'); const N = 34;
    for (let i = 0; i < N; i++) { const a = (i / N) * TAU; line(g, [[Math.cos(a) * 88, Math.sin(a) * 58], [Math.cos(a) * 104, Math.sin(a) * 72]], 1.6, 'rgba(0,0,0,0.42)'); }
    ell(g, 0, 0, 89, 59, '#1b2119'); ell(g, 0, 2, 83, 53, '#4a4330'); ell(g, 4, 6, 60, 36, '#413a29');
    g.lineCap = 'round';
    for (let i = 0; i < 13; i++) { let a = (i / 13) * TAU + r.float(-0.1, 0.1), u = r.float(0.1, 0.3); const p = []; while (u < 0.95) { p.push([Math.cos(a) * 82 * u, 2 + Math.sin(a) * 52 * u]); u += 0.2; a += r.float(-0.2, 0.2); } line(g, p, 1.7, 'rgba(14,12,6,0.62)'); }
    for (const u of [0.38, 0.68]) for (let i = 0; i < 12; i++) if (!r.chance(0.25)) { const a = (i / 12) * TAU, b = a + 0.44; line(g, [[Math.cos(a) * 82 * u, 2 + Math.sin(a) * 52 * u], [Math.cos((a + b) / 2) * 82 * (u + 0.06), 2 + Math.sin((a + b) / 2) * 52 * (u + 0.06)], [Math.cos(b) * 82 * u, 2 + Math.sin(b) * 52 * u]], 1.4, 'rgba(14,12,6,0.55)'); }
    for (const [x, y] of [[-46, -18], [38, 24], [56, -14]]) { g.fillStyle = '#5c5a38'; g.beginPath(); g.moveTo(x, y); g.arc(x, y, 9, 0.5, TAU - 0.1); g.closePath(); g.fill(); line(g, [[x, y], [x - 7, y - 3]], 1, '#3b3a24'); }   // dead lily pads
  },
  roots(g, r) {   // moss, and the roots of something under the floor; dull brown so they never pass for a live vine
    for (let i = 0; i < 26; i++) { const a = r.float(0, TAU), d = r.float(0, 1) ** 0.6; ell(g, Math.cos(a) * 88 * d, Math.sin(a) * 60 * d, r.float(10, 21), r.float(8, 14), `rgba(${58 + r.int(0, 18)},${82 + r.int(0, 16)},56,0.36)`, a); }
    g.lineCap = 'round';
    const root = (x, y, a, w, n) => {   // one root, forking as it runs; never a star round a middle (that reads as a spider)
      const p = [[x, y]], forks = [];
      for (let k = 0; k < n; k++) { a += r.float(-0.3, 0.3) - Math.sin(a) * 0.12; x += Math.cos(a) * 19; y += Math.sin(a) * 15; if (Math.abs(x) > 112 || Math.abs(y) > 72) break; p.push([x, y]); if (k % 3 === 1 && w > 8) forks.push([x, y, a + (forks.length % 2 ? 0.85 : -0.85), w * 0.5, Math.min(4, n - k)]); }
      const w1 = (k) => Math.max(2.6, w * (1 - k / (n + 2)));
      for (let k = 0; k + 1 < p.length; k++) line(g, [p[k], p[k + 1]], w1(k) + 5, 'rgba(10,12,6,0.8)');
      for (const f of forks) root(...f);
      for (let k = 0; k + 1 < p.length; k++) { line(g, [p[k], p[k + 1]], w1(k), '#625940'); line(g, [[p[k][0], p[k][1] - w1(k) * 0.25], [p[k + 1][0], p[k + 1][1] - w1(k + 1) * 0.25]], 1.6, 'rgba(176,156,108,0.42)'); }
    };
    root(-106, -30, 0.25, 15, 11); root(-104, 44, 0.05, 11, 8);
    for (const [x, y, q] of [[-104, -30, 17], [-103, 44, 13]]) { blob(g, 9, (_, a) => [x + Math.cos(a) * q * 0.75 * r.float(0.8, 1.1), y + Math.sin(a) * q * r.float(0.8, 1.2)]); g.fillStyle = '#0f140d'; g.fill(); }   // the crack each comes up through
  },
  stones(g, r) {   // stepping stones across a carpet of moss
    blob(g, 14, (_, a) => [Math.cos(a) * r.float(94, 110), Math.sin(a) * r.float(62, 78)]); g.fillStyle = 'rgba(56,84,54,0.5)'; g.fill();
    for (let i = 0; i < 70; i++) { const a = r.float(0, TAU), d = Math.sqrt(r.float(0, 1)); ell(g, Math.cos(a) * 92 * d, Math.sin(a) * 60 * d, 3, 2.2, i % 3 ? 'rgba(104,128,78,0.3)' : 'rgba(18,30,18,0.4)'); }
    for (const [x, y, q] of [[-82, 32, 17], [-46, 14, 20], [-8, 16, 18], [24, -8, 21], [62, -16, 18], [90, -40, 13]]) { blob(g, 8, (_, a) => [x + Math.cos(a) * q * r.float(0.88, 1.06), y + Math.sin(a) * q * 0.8 * r.float(0.88, 1.06)]); g.fillStyle = '#434e4b'; g.fill(); g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 2; g.stroke(); line(g, [[x - q * 0.5, y - 2], [x + q * 0.2, y + 3], [x + q * 0.4, y - 4]], 1, 'rgba(0,0,0,0.3)'); }
  },
  // ---- 6 The Clockwork Archive
  dial(g) {   // a clock face let into the floor, stopped
    ell(g, 0, 0, 84, 84, '#1d1910'); ell(g, 0, 0, 80, 80, '#4c4124'); ell(g, 0, 0, 72, 72, '#2b2516'); ring(g, 0, 0, 50, 1.2, 'rgba(168,144,82,0.4)');
    for (let i = 0; i < 60; i++) line(g, [polar((i / 60) * TAU, 67), polar((i / 60) * TAU, i % 5 ? 70 : 64)], i % 5 ? 1 : 2.4, 'rgba(178,152,88,0.6)');
    ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { const a = (i / 12) * TAU; g.save(); g.rotate(a); write(g, t, 0, -57, `700 11px ${SERIF}`, 'rgba(188,162,96,0.7)'); g.restore(); });
    for (const [a, l, w] of [[-2.2, 32, 5], [0.7, 46, 3.4]]) { const p = polar(a, l), q = polar(a + TAU / 4, w); poly(g, [p, q, polar(a + Math.PI, 9), [-q[0], -q[1]]], '#77663a'); }
    ell(g, 0, 0, 5, 5, '#4c4124'); for (let i = 0; i < 6; i++) ell(g, ...polar((i / 6) * TAU + 0.26, 76), 2.2, 2.2, '#1d1910');
  },
  rails(g) {   // book-cart rails crossing, set flush in the plates
    const track = (len) => { for (let x = -len + 6; x < len - 8; x += 17) rect(g, x, -17, 8, 34, 'rgba(8,6,3,0.5)', 1); for (const y of [-11, 11]) { rect(g, -len, y - 3.5, len * 2, 7, '#15120b'); rect(g, -len, y - 2, len * 2, 4, '#514a35'); rect(g, -len, y - 2, len * 2, 1, 'rgba(210,190,140,0.24)'); } };
    track(114); g.save(); g.rotate(TAU / 4); track(84); g.restore();
    ell(g, 0, 0, 31, 31, '#15120b'); ell(g, 0, 0, 28, 28, '#373122'); ring(g, 0, 0, 23, 1.4, 'rgba(178,152,88,0.42)');   // the turntable where they meet
    for (const y of [-11, 11]) rect(g, -26, y - 2, 52, 4, '#514a35'); ell(g, 0, 0, 4, 4, '#15120b');
  },
  plate(g) {   // the maker's plate
    rect(g, -92, -50, 184, 100, '#1a160e', 10); rect(g, -88, -46, 176, 92, '#5a4e2e', 8); box(g, -81, -39, 162, 78, 2.4, '#1a160e', 5);
    for (const [x, y] of [[-75, -33], [75, -33], [-75, 33], [75, 33]]) { ell(g, x, y, 3.4, 3.4, '#1a160e'); line(g, [[x - 2, y - 2], [x + 2, y + 2]], 1, '#8a784a'); }
    write(g, 'ARCHIVE No. 6', 0, -16, `900 19px ${SERIF}`, '#17130b'); line(g, [[-60, -2], [60, -2]], 1.8, '#17130b');
    write(g, 'WIND DAILY', 0, 11, `900 14px ${SERIF}`, '#17130b'); write(g, 'DO NOT OVERWIND', 0, 27, `900 10px ${SERIF}`, '#17130b');
  },
  // ---- 7 The Unwritten
  sketch(g, r) {   // the rug, as far as anybody drew it
    g.lineCap = 'round'; const C = 'rgba(226,218,240,';
    const rough = (x0, y0, x1, y1, w, al) => { for (let k = 0; k < 2; k++) line(g, [[x0 + r.float(-4, 2), y0 + r.float(-2, 2)], [(x0 + x1) / 2 + r.float(-1.5, 1.5), (y0 + y1) / 2 + r.float(-1.5, 1.5)], [x1 + r.float(-2, 4), y1 + r.float(-2, 2)]], w, `${C}${al})`); };
    for (const [d, al] of [[0, 0.34], [11, 0.24]]) { rough(-104 + d, -74 + d, 104 - d, -74 + d, 1.8, al); rough(-104 + d, -74 + d, -104 + d, 74 - d, 1.8, al); rough(-104 + d, 74 - d, 52 - d, 74 - d, 1.8, al); rough(104 - d, -74 + d, 104 - d, 20 - d, 1.8, al); }
    for (let i = 0; i < 8; i++) { if (i > 5) { line(g, [polar((i / 8) * TAU, 10), polar((i / 8) * TAU, 42)], 1, `${C}0.2)`); continue; } g.save(); g.rotate((i / 8) * TAU); g.strokeStyle = `${C}0.36)`; g.lineWidth = 1.6; g.beginPath(); g.ellipse(26, 0, 18, 6, 0, 0, TAU - 0.4); g.stroke(); g.restore(); }
    for (let i = 0; i < 13; i++) line(g, [[-90 + i * 7, -44 + (i % 3)], [-98 + i * 7, -24]], 1, `${C}0.15)`);   // shading, given up on
    for (let i = 0; i < 9; i++) line(g, [[-100 + i * 12, 75], [-102 + i * 12, 82]], 1.4, `${C}0.28)`);          // the fringe
  },
  coffee(g, r) {   // coffee rings on a sheet of the author's paper, and notes in the margin
    const C = '#1a1320'; g.lineCap = 'round';
    g.save(); g.rotate(-0.05); rect(g, -96, -66, 192, 132, 'rgba(10,6,14,0.5)', 2); rect(g, -93, -63, 186, 126, '#5c564b', 1);
    for (let i = 0; i < 7; i++) line(g, [[-88, -44 + i * 16], [88, -44 + i * 16]], 1, 'rgba(26,19,32,0.24)'); line(g, [[-62, -63], [-62, 63]], 1.4, 'rgba(26,19,32,0.34)');
    for (const [x, y, q, al] of [[-20, 0, 40, 0.85], [52, 30, 23, 0.6]]) { ell(g, x, y, q, q, `rgba(52,36,20,${al * 0.28})`); for (let a = 0; a < TAU; a += 0.35) ring(g, x, y, q + r.float(-0.8, 0.8), r.float(3.4, 6.6), `rgba(50,34,18,${al})`, a, a + 0.37); ring(g, x, y, q - 7, 1.3, `rgba(50,34,18,${al * 0.6})`, 0.4, 4); }
    for (const [x, y] of [[28, -30], [36, -22], [-74, 40]]) ell(g, x, y, 3.4, 3, 'rgba(50,34,18,0.75)');
    write(g, 'more rug?', 52, -44, `italic 700 19px ${SERIF}`, C); line(g, [[14, -32], [88, -33]], 2, C);
    line(g, [[20, -40], [4, -34]], 1.8, C); line(g, [[4, -34], [11, -40]], 1.8, C); line(g, [[4, -34], [13, -32]], 1.8, C);
    write(g, 'ask the author', -26, 53, `italic 700 16px ${SERIF}`, C); g.restore();
  },
  plan(g, r) {   // a floor plan of this room, crossed out
    const C = 'rgba(150,190,214,'; g.lineCap = 'round';
    for (let x = -100; x <= 100; x += 20) line(g, [[x, -62], [x, 62]], 0.8, `${C}0.12)`); for (let y = -60; y <= 60; y += 20) line(g, [[-104, y], [104, y]], 0.8, `${C}0.12)`);
    box(g, -92, -52, 184, 104, 2, `${C}0.42)`); box(g, -88, -48, 176, 96, 1, `${C}0.26)`);
    for (const [x, y, w, h] of [[-72, -34, 34, 8], [-20, -34, 40, 8], [38, -34, 34, 8], [-72, 24, 8, 16], [64, 24, 8, 16], [-20, 28, 40, 8]]) { box(g, x, y, w, h, 1.4, `${C}0.4)`); for (let i = 4; i < Math.max(w, h); i += 6) line(g, w > h ? [[x + i, y], [x + i, y + h]] : [[x, y + i], [x + w, y + i]], 0.9, `${C}0.25)`); }
    write(g, 'you are here', 0, 3, `italic 12px ${SERIF}`, `${C}0.5)`);
    const S = 'rgba(16,10,22,0.62)'; for (let k = 0; k < 2; k++) line(g, [[-84 + r.float(-4, 4), -46 + k * 4], [0, r.float(-4, 4)], [84, 44 + k * 4]], 3, S); line(g, [[82, -44], [2, 2], [-80, 46]], 3, S);
  },
};

export function drawCentrepiece(g, name, x, y, seed = 1) {
  if (!DRAW[name]) return;
  g.save(); g.translate(x, y); DRAW[name](g, new Rng(seed)); g.restore();
}
