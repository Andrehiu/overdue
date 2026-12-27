// The library's three rooms (2.2), in four states each: ruin, swept, furnished, lit. Drawing only, ported from the owner's
// approved mockup (docs/mockups/library-looks/rooms.js). drawRoom() paints one room into a ROOM_W x ROOM_H box; the screen
// keeps the picture and draws it again only when what it shows changes.
import { toon, tEll, tBox, tPoly, fillEll, stroke, INK, GOLD } from '../toon.js';
import { sleepingCat } from './shelf.js';
import { drawWho } from './librarians.js';

export const ROOM_W = 262, ROOM_H = 196;
const FLOOR = ROOM_H - 30;
const WALL = { cafe: ['#5a3a3c', '#6a4543'], map: ['#2f4a57', '#37596a'], gallery: ['#4a3a63', '#574573'] };

const box = (g, x, y, w, h, r = 0, c) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (c) { g.fillStyle = c; g.fill(); } };
const path = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const inked = (g, w) => { g.strokeStyle = INK; g.lineWidth = w; g.stroke(); };
const BOOK_C = ['#3f7fd6', '#2a9d8f', '#7c5bb0', '#c98845', '#5f9a4b', '#e0c08a', '#8e4a7a'];

/** A row of standing books on a shelf whose top is at y. */
function books(g, x, y, w) {
  for (let i = 0; w > 5; i++) {
    const b = 6 + (i * 5 % 4), h = 17 + (i * 7 % 8);
    box(g, x, y - h, b, h, 1, BOOK_C[(i * 3 + (w | 0)) % 7]); inked(g, 1.4);
    x += b + 0.6; w -= b + 0.6;
  }
}
function lamp(g, x, y, lit) {
  stroke(g, [[x, 0], [x, y - 8]], INK, 3);
  if (lit) {
    const r = g.createRadialGradient(x, y, 4, x, y, 95);
    r.addColorStop(0, 'rgba(255, 214, 120, .55)'); r.addColorStop(1, 'rgba(255, 190, 90, 0)');
    g.fillStyle = r; g.fillRect(x - 100, y - 60, 200, 180);
  }
  toon(g, (q) => { q.moveTo(x - 17, y + 4); q.quadraticCurveTo(x - 13, y - 12, x, y - 12); q.quadraticCurveTo(x + 13, y - 12, x + 17, y + 4); q.closePath(); }, lit ? '#e8a33c' : '#5d5560', { cx: x, cy: y - 3, rx: 17, ry: 8 });
  if (lit) tEll(g, x, y + 5, 6, 5, '#fff3c4');
}
function steam(g, x, y) {
  g.strokeStyle = 'rgba(255, 250, 235, .75)'; g.lineWidth = 2.2;
  for (const d of [-4, 4]) { g.beginPath(); g.moveTo(x + d, y); g.quadraticCurveTo(x + d + 5, y - 6, x + d, y - 12); g.quadraticCurveTo(x + d - 5, y - 17, x + d, y - 22); g.stroke(); }
}
/** What each ruin still shows of the room to come, under the dust: dark tones, so it never reads as restored. */
const HINT = {
  cafe(g) {   // the counter and the machine under a sheet
    const w = ROOM_W, f = FLOOR;
    g.beginPath(); ((q) => { q.moveTo(w - 118, f); q.lineTo(w - 108, f - 50); q.quadraticCurveTo(w - 84, f - 60, w - 60, f - 56); q.lineTo(w - 54, f - 88); q.quadraticCurveTo(w - 36, f - 98, w - 18, f - 88); q.lineTo(w - 12, f - 54); q.quadraticCurveTo(w - 2, f - 46, w - 4, f); q.quadraticCurveTo(w - 30, f - 7, w - 56, f); q.quadraticCurveTo(w - 86, f - 7, w - 118, f); q.closePath(); })(g); g.fillStyle = '#453f52'; g.fill(); inked(g, 2);
    g.strokeStyle = '#332d40'; g.lineWidth = 2;
    for (const x of [w - 92, w - 68, w - 32]) path(g, [[x, f - 46], [x - 4, f - 26], [x + 1, f - 9]]);
  },
  map(g) {   // a torn map hanging from one corner, and a toppled globe
    const w = ROOM_W, f = FLOOR;
    g.save(); g.translate(34, 26); g.rotate(0.42);
    g.beginPath(); [[0, 0], [96, 0], [92, 30], [74, 38], [80, 54], [52, 46], [34, 62], [0, 56]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = '#6a604c'; g.fill(); inked(g, 2);
    g.fillStyle = '#48594e'; g.beginPath(); g.ellipse(28, 24, 16, 10, 0.3, 0, 7); g.ellipse(64, 20, 13, 8, -0.3, 0, 7); g.fill();
    g.restore(); fillEll(g, 34, 26, 3.5, 3.5, '#8d8676');
    g.save(); g.translate(w - 44, f - 14); g.rotate(1.9); tBox(g, -3, 14, 6, 12, 1, '#4a382b'); tEll(g, 0, 0, 16, 16, '#35505e');
    g.fillStyle = '#46604a'; g.beginPath(); g.ellipse(-5, -5, 7, 5, 0.5, 0, 7); g.ellipse(6, 6, 5, 4, -0.4, 0, 7); g.fill(); g.restore();
  },
  gallery(g) {   // crooked empty frames
    for (const [x, y, w, h, r] of [[46, 56, 46, 52, -0.2], [118, 44, 50, 40, 0.14], [214, 62, 40, 50, 0.3]]) {
      g.save(); g.translate(x, y); g.rotate(r); tBox(g, -w / 2, -h / 2, w, h, 3, '#6b5a2e'); box(g, -w / 2 + 6, -h / 2 + 6, w - 12, h - 12, 1, '#1b1623'); inked(g, 1.6); g.restore();
    }
  },
};
/** Step 0: cracks, a cobweb, the room's hints, fallen planks and loose pages. */
function ruin(g, id) {
  const w = ROOM_W, f = FLOOR;
  g.strokeStyle = '#0d0912'; g.lineWidth = 2.2;
  path(g, [[w * 0.62, 0], [w * 0.57, 22], [w * 0.67, 40], [w * 0.6, 66], [w * 0.66, 84]]); path(g, [[w * 0.57, 22], [w * 0.5, 34]]); path(g, [[w * 0.2, f - 70], [w * 0.26, f - 52], [w * 0.2, f - 36]]);
  g.strokeStyle = 'rgba(200, 196, 215, .5)'; g.lineWidth = 1;
  for (const k of [14, 26, 40, 54]) { g.beginPath(); g.moveTo(0, k); g.quadraticCurveTo(k * 0.4, k * 0.4, k, 0); g.stroke(); }
  for (const [a, b] of [[54, 0], [46, 24], [30, 42], [0, 54]]) path(g, [[0, 0], [a, b]]);
  HINT[id](g);
  for (const [x, y, l, r] of [[w * 0.42, f - 10, 86, -0.42], [w * 0.62, f - 4, 70, 0.22], [w * 0.3, f - 3, 56, -0.06]]) { g.save(); g.translate(x, y); g.rotate(r); tBox(g, -l / 2, -5, l, 10, 2, '#5b4334'); g.restore(); }
  for (const [x, y, r] of [[w * 0.16, f + 6, 0.3], [w * 0.8, f + 9, -0.3], [w * 0.55, f + 13, 0.1], [w * 0.88, f - 2, 0.7]]) { g.save(); g.translate(x, y); g.rotate(r); box(g, -7, -4, 14, 8, 1, '#a39a86'); inked(g, 1.2); g.restore(); }
}

const ROOM = {
  cafe(g, n) {
    const w = ROOM_W, f = FLOOR;
    tBox(g, 12, f - 86, 58, 8, 2, '#8a5a34'); books(g, 17, f - 87, 46);
    g.fillStyle = '#8e4a7a'; g.beginPath(); g.ellipse(w / 2, f + 14, 74, 9, 0, 0, 7); g.fill(); inked(g, 2); g.strokeStyle = '#d9b48a'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(w / 2, f + 14, 66, 6.4, 0, 0, 7); g.stroke();
    if (n === 1) {   // the first win: a clean floor, one table under the lamp, and a big steaming cup of night tea
      const x = w / 2;
      tBox(g, x - 4, f - 34, 8, 40, 2, '#5a3818'); tBox(g, x - 18, f + 3, 36, 6, 3, '#5a3818'); tEll(g, x, f - 36, 46, 9, '#d9b48a');
      tEll(g, x, f - 40, 21, 4.6, '#f3ead2');
      g.strokeStyle = INK; g.lineWidth = 8; g.beginPath(); g.arc(x + 15, f - 55, 7, -1.5, 1.5); g.stroke(); g.strokeStyle = '#46d1be'; g.lineWidth = 3.6; g.beginPath(); g.arc(x + 15, f - 55, 7, -1.5, 1.5); g.stroke();
      tBox(g, x - 15, f - 67, 30, 26, 7, '#46d1be'); fillEll(g, x, f - 65, 12, 3, '#9a5a24');
      g.save(); g.translate(x, f - 70); g.scale(1.5, 1.5); steam(g, 0, 0); g.restore();
      tBox(g, w - 62, f - 26, 34, 5, 2, '#a5713f'); tBox(g, w - 58, f - 22, 5, 22, 1, '#5a3818'); tBox(g, w - 37, f - 22, 5, 22, 1, '#5a3818');   // a stool, and the broom that did it
      g.save(); g.translate(w - 14, f); g.rotate(0.12); tBox(g, -2.5, -92, 5, 72, 2, '#a5713f'); tPoly(g, [[-5, -24], [5, -24], [11, -1], [-11, -1]], '#e0b95a'); g.restore();
      return;
    }
    tBox(g, w - 104, f - 46, 92, 46, 5, '#8a5a34'); box(g, w - 98, f - 38, 80, 30, 3, '#6f4526'); tBox(g, w - 110, f - 54, 104, 10, 3, '#d9b48a');
    tBox(g, w - 54, f - 90, 36, 36, 5, '#9aa6b2'); fillEll(g, w - 36, f - 79, 5, 5, '#1f2a33'); box(g, w - 46, f - 68, 20, 4, 1, '#2a333c');
    tEll(g, 60, f - 34, 32, 7, '#d9b48a'); tBox(g, 56, f - 28, 8, 28, 2, '#5a3818'); tBox(g, 46, f - 50, 15, 13, 3, '#46d1be'); steam(g, 54, f - 54);
    if (n < 3) { tEll(g, w - 86, f - 57, 15, 3, '#ffffff'); for (const d of [-7, 1, 8]) tBox(g, w - 89 + d, f - 65, 6, 7, 1.5, '#e3b265'); return; }   // the shortbread
    tEll(g, 74, f - 41, 9, 3, '#ffffff'); tEll(g, 72, f - 44, 4.5, 3, '#c98845'); tEll(g, 79, f - 44, 4.5, 3, '#c98845');
    tBox(g, w - 94, f - 68, 13, 13, 3, '#46d1be'); tBox(g, w - 76, f - 68, 13, 13, 3, '#f3ead2'); steam(g, w - 70, f - 71);
    g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 14); g.quadraticCurveTo(w / 4, 40, w / 2 - 14, 12); g.moveTo(w / 2 + 14, 12); g.quadraticCurveTo(w * 0.75, 40, w, 14); g.stroke();   // a string of lights
    for (const [x, y, c] of [[22, 21, '#ffd54a'], [54, 27, '#8fdcd6'], [88, 25, '#ffd54a'], [w - 88, 25, '#ffd54a'], [w - 54, 27, '#8fdcd6'], [w - 22, 21, '#ffd54a']]) { fillEll(g, x, y + 2, 9, 9, 'rgba(255,214,120,.22)'); tEll(g, x, y + 3, 3.6, 4.4, c, undefined, 0, 2.4); }
    sleepingCat(g, w / 2 + 8, f, 0.62);
  },
  map(g, n) {
    const w = ROOM_W, f = FLOOR;
    tBox(g, w - 60, f - 74, 46, 8, 2, '#8a5a34'); books(g, w - 56, f - 75, 38);
    if (n < 2) return;
    tBox(g, 22, 20, 130, 74, 3, '#e2cf9c');
    g.fillStyle = '#7fae8a'; g.beginPath(); g.ellipse(58, 48, 20, 13, 0.3, 0, 7); g.ellipse(112, 66, 24, 12, -0.3, 0, 7); g.fill();
    g.setLineDash([5, 4]); g.strokeStyle = '#8a4f2a'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(42, 78); g.quadraticCurveTo(64, 46, 86, 64); g.quadraticCurveTo(104, 78, 130, 40); g.stroke(); g.setLineDash([]);
    tEll(g, 130, 38, 4.5, 4.5, '#2cb5a6');
    tBox(g, 38, f - 34, 96, 9, 3, '#a5713f'); tBox(g, 48, f - 26, 8, 26, 2, '#5a3818'); tBox(g, 116, f - 26, 8, 26, 2, '#5a3818');
    if (n < 3) return;
    g.save(); g.translate(w - 38, f - 28); tBox(g, -3, 16, 6, 12, 1, '#8a5a34'); tEll(g, 0, 0, 17, 17, '#4f9fc4');
    g.fillStyle = '#7fbf7a'; g.beginPath(); g.ellipse(-5, -5, 7, 5, 0.5, 0, 7); g.ellipse(6, 6, 6, 4, -0.4, 0, 7); g.fill(); g.restore();
    tBox(g, 60, f - 41, 40, 7, 2, '#f3ead2'); stroke(g, [[110, f - 38], [122, f - 46]], '#d4a72c', 4);
  },
  // `has` = { spines: [colour or null, one per book], who: [{ id, found }], cleared }
  gallery(g, n, has) {
    const w = ROOM_W, f = FLOOR;
    tBox(g, 10, f - 36, has.spines.length * 13 + 10, 8, 2, '#8a5a34');
    has.spines.forEach((c, i) => {
      if (c) tBox(g, 15 + i * 13, f - 66, 12, 30, 2, c);
      else { box(g, 16 + i * 13, f - 64, 10, 28, 2); g.strokeStyle = 'rgba(255, 244, 216, .28)'; g.lineWidth = 1.2; g.stroke(); }
    });
    if (n >= 2) has.who.forEach((p, i) => {
      const x = 10 + i * 62, y = 36;
      tBox(g, x, y, 54, 60, 3, '#d4a72c'); box(g, x + 5, y + 5, 44, 50, 1, p.found ? '#b9a9dc' : '#3a2f4c'); inked(g, 1.6);
      drawWho(g, p.id, p.found, x + 7, y + 10, 40, 40, 3);
    });
    if (n >= 3) {
      tBox(g, w - 88, f - 18, 70, 18, 3, '#d9d3c3');
      toon(g, (q) => { q.moveTo(w - 68, f - 54); q.lineTo(w - 38, f - 54); q.quadraticCurveTo(w - 40, f - 32, w - 50, f - 29); q.lineTo(w - 50, f - 22); q.lineTo(w - 43, f - 18); q.lineTo(w - 63, f - 18); q.lineTo(w - 56, f - 22); q.lineTo(w - 56, f - 29); q.quadraticCurveTo(w - 66, f - 32, w - 68, f - 54); q.closePath(); }, GOLD, { cx: w - 53, cy: f - 38, rx: 15, ry: 17 });
      g.fillStyle = INK; g.font = '900 15px ui-rounded, "Arial Rounded MT Bold", Nunito, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(has.cleared), w - 53, f - 9);
    }
  },
};

/** Paint room `id` at `step` (0..3) into 0,0..ROOM_W,ROOM_H. `has` is read by the Gallery only. */
export function drawRoom(g, id, step, has) {
  const w = ROOM_W, h = ROOM_H, f = FLOOR, c = WALL[id];
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.lineJoin = 'round'; g.lineCap = 'round';
  g.fillStyle = step ? c[0] : '#231c2c'; g.fillRect(0, 0, w, h);
  if (step) { g.fillStyle = c[1]; for (let x = 0; x < w; x += 26) g.fillRect(x, 0, 13, f); box(g, 0, f - 26, w, 26, 0, '#4a2f1f'); box(g, 0, f - 28, w, 4, 0, '#7a5232'); }
  box(g, 0, f, w, 30, 0, step ? '#7a4f30' : '#352720');
  for (let x = 0; x < w; x += 48) box(g, x + (step ? 0 : 3), f, 1.6, 30, 0, 'rgba(0, 0, 0, .35)');
  box(g, 0, f, w, 2.5, 0, INK);
  if (!step) { ruin(g, id); g.restore(); return; }
  const cafe = id === 'cafe';   // the first and cheapest step of all: its lamp burns from step 1, so 750 fines feel like a win
  if (cafe || step >= 2) lamp(g, id === 'map' ? 180 : w / 2, 26, cafe || step >= 3);
  ROOM[id](g, step, has);
  if (step < 3 && !cafe) { g.fillStyle = step === 1 ? 'rgba(8, 4, 14, .42)' : 'rgba(8, 4, 14, .2)'; g.fillRect(0, 0, w, h); }
  g.restore();
}
