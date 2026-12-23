// Quiet touches on the title: someone else is in the library. One at a time, in the middle of the lamp's long wait (src/title-flicker.js), never within 12 px of the text and buttons.
// Pure: painting on a context it is given (test/title-touches.test.js). src/title-layer.js puts it on the screen, only while the title itself is showing.
// To drop a touch, delete its line in TOUCHES. Sizes are px on an 844 x 390 screen; `u` scales them.
const LAMP = '214,186,112', DARK = '5,3,9', ROOM = '9,7,15', PAPER = '206,196,172', VIOLET = '150,126,205';
const clamp = (x) => Math.max(0, Math.min(1, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
/** In, stay, out: 0 -> 1 -> 0 over k = 0..1, the first and last `e` of it moving. */
const inout = (k, e = 0.25) => Math.min(ease(k / e), ease((1 - k) / e)), frac = (x) => x - Math.floor(x);
const glow = (g, x, y, r, rgb, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(0.45, `rgba(${rgb},${a * 0.45})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
const oval = (g, x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); };
export const GAP = 12;
/** Is this box clear of every text and button? */
export const isFree = (s, x, y, w, h) => s.keep.every(([a, b, c, d]) => x + w <= a - GAP || x >= a + c + GAP || y + h <= b - GAP || y >= b + d + GAP);
const upright = (s) => s.shelves.filter((q) => q.h > q.w), first = (list, ok) => list.find(ok) || null, inward = (s, q) => (q.x + q.w / 2 < s.w / 2 ? 1 : -1);
const byLeft = (s) => upright(s).sort((a, b) => a.x - b.x), byRight = (s) => upright(s).sort((a, b) => b.x - a.x);
const lane = (s, xs, r) => first(xs.map((x) => ({ x })), (p) => isFree(s, p.x - r, 0, 2 * r, s.h));

// s = seconds; at(scene) = where it can happen without touching the text, or null; draw(g, p, k, t, u): k = 0..1 through it, t = seconds
export const TOUCHES = [
  { id: 'eyes', s: 3.4,   // a dim pair beside a shelf blinks once
    at: (s) => first(byLeft(s).map((q) => ({ x: inward(s, q) > 0 ? q.x + q.w + 24 * s.u : q.x - 24 * s.u, y: q.y + q.h * 0.42 })), (p) => isFree(s, p.x - 14 * s.u, p.y - 6 * s.u, 28 * s.u, 12 * s.u)),
    draw(g, p, k, t, u) { const o = t > 1.7 && t < 2.05 ? 1 - inout((t - 1.7) / 0.35, 0.5) : inout(k, 0.16); if (o < 0.03) return; for (const d of [-1, 1]) { g.fillStyle = `rgba(${LAMP},0.52)`; oval(g, p.x + d * 7 * u, p.y, 3.9 * u, 3.1 * o * u, d * 0.16); g.fillStyle = `rgba(${ROOM},0.9)`; oval(g, p.x + (d * 7 + 0.8) * u, p.y, u, 2.6 * o * u); } } },
  { id: 'book', s: 7,   // one book leaves its shelf, waits, goes back
    at: (s) => first(byRight(s).map((q) => ({ x: q.x + q.w * 0.06, y: q.y + q.h * 0.46, w: q.w * 0.88, d: inward(s, q) })), (p) => isFree(s, p.x - 16 * s.u, p.y, p.w + 32 * s.u, 7 * s.u)),
    draw(g, p, k, t, u) { const o = inout(k, 0.3) * 15 * u * p.d; if (Math.abs(o) < 0.2) return; g.fillStyle = 'rgba(8,5,12,0.95)'; g.fillRect(p.x, p.y, p.w, 7 * u); g.fillStyle = 'rgb(104,84,30)'; g.fillRect(p.x + o, p.y, p.w, 7 * u); g.fillStyle = `rgba(${PAPER},0.22)`; g.fillRect(p.d < 0 ? p.x + o : p.x + p.w + o - 2 * u, p.y + u, 2 * u, 5 * u); } },
  { id: 'shadow', s: 8,   // the other librarian walks past the lamps; only the shadow shows
    at: (s) => { const p = lane(s, [Math.max(...s.lamps.map((l) => l[0])) - 41 * s.u, Math.min(...s.lamps.map((l) => l[0])) + 41 * s.u], 42 * s.u); return p && { ...p, h: s.h }; },
    draw(g, p, k, t, u) { const y = mix(p.h + 40 * u, -90 * u, k), x = p.x + Math.sin(t * 2.6) * 2 * u, X = (v) => x + v * u, Y = (v) => y + v * u;
      g.globalAlpha = 0.8; glow(g, x, Y(26), 40 * u, DARK, 0.9); g.fillStyle = `rgba(${DARK},0.85)`; g.beginPath(); g.moveTo(X(-6), Y(2)); g.quadraticCurveTo(X(-19), Y(5), X(-19), Y(18)); g.lineTo(X(-15), Y(52)); g.lineTo(X(15), Y(52)); g.lineTo(X(19), Y(18)); g.quadraticCurveTo(X(19), Y(5), X(6), Y(2)); g.fill();
      oval(g, x, Y(-6), 9 * u, 10 * u); g.beginPath(); g.arc(x, Y(-9), 10.5 * u, Math.PI, 0); g.fill(); oval(g, X(-10), Y(-9), 10 * u, 2.6 * u, -0.06); g.globalAlpha = 1; } },
  { id: 'lantern', s: 9,   // a weak warm light crosses the far aisle
    at: (s) => { const p = lane(s, [100, 70, 40].flatMap((x) => [x * s.u, s.w - x * s.u]), 83 * s.u); return p && { ...p, h: s.h }; },
    draw(g, p, k, t, u) { const y = mix(-80 * u, p.h + 80 * u, k), x = p.x + Math.sin(t * 1.3) * 5 * u; glow(g, x, y, 78 * u, LAMP, 0.17); glow(g, x, y, 20 * u, LAMP, 0.16); } },
  { id: 'glow', s: 5,   // one book on a shelf warms up and fades
    at: (s) => first(byLeft(s).map((q) => ({ x: q.x + q.w / 2, y: q.y + q.h * 0.55, w: q.w * 0.88 })), (p) => isFree(s, p.x - 30 * s.u, p.y - 30 * s.u, 60 * s.u, 60 * s.u)),
    draw(g, p, k, t, u) { const a = inout(k, 0.45); glow(g, p.x, p.y, 30 * u, LAMP, 0.24 * a); g.fillStyle = `rgba(${LAMP},${0.32 * a})`; g.fillRect(p.x - p.w / 2, p.y - 2.5 * u, p.w, 5 * u); } },
  { id: 'page', s: 9,   // a loose page drifts down
    at: (s) => { const p = lane(s, [184, 110, 70, 45].flatMap((x) => [s.w - x * s.u, x * s.u]), 28 * s.u); return p && { ...p, h: s.h }; },
    draw(g, p, k, t, u) { const y = mix(0.08, 0.88, k) * p.h, x = p.x + Math.sin(t * 1.5) * 17 * u, a = 0.34 * inout(k, 0.14); g.save(); g.translate(x, y); g.rotate(Math.sin(t * 1.5 + 1.2) * 0.5); g.scale(u, u); g.fillStyle = `rgba(${PAPER},${a})`; g.fillRect(-6, -8, 12, 16 * (0.75 + 0.25 * Math.cos(t * 1.1))); g.fillStyle = `rgba(${ROOM},${a})`; for (let i = 0; i < 3; i++) g.fillRect(-4, -5 + i * 4, 8 - i, 1); g.restore(); } },
  { id: 'neon', s: 3, at: () => ({}), draw() {},   // the logo's "!" sinks and recovers like an old neon tube: the only one that touches the text
    dim: (k) => 0.62 * Math.max(inout(Math.min(1, k / 0.55), 0.4), 0.6 * inout(Math.max(0, (k - 0.6) / 0.4), 0.45)) },
  { id: 'mist', s: 12,   // a thin mist along the bottom corners
    at: (s) => { const q = [0, 1, 2, 3].flatMap((i) => [mix(-30, 150, i / 3) * s.u, s.w - mix(-30, 150, i / 3) * s.u].map((x) => ({ x, y: s.h - (5 + i % 2 * 12) * s.u, i }))).filter((p) => isFree(s, p.x - 88 * s.u, p.y - 72 * s.u, 176 * s.u, 144 * s.u)); return q.length >= 4 ? { q } : null; },
    draw(g, p, k, t, u) { const a = 0.12 * inout(k, 0.3); for (const { x, y, i } of p.q) glow(g, x + Math.sin(t * 0.33 + i * 2) * 16 * u, y, 72 * u, VIOLET, a); } },
  { id: 'moon', s: 11,   // the light of a window slides a little over the boards
    at: (s) => first([s.w - 189 * s.u, 120 * s.u, s.w - 130 * s.u, s.w - 108 * s.u].map((x) => ({ x, y: s.h * 0.46 })), (p) => isFree(s, p.x - 30 * s.u, p.y, 130 * s.u, 84 * s.u)),
    draw(g, p, k, t, u) { g.save(); g.translate(p.x + 35 * u * k, p.y); g.transform(u, 0, -0.35 * u, u, 0, 0); g.fillStyle = `rgba(${VIOLET},${0.1 * inout(k, 0.35)})`; for (const [x, y] of [[0, 0], [34, 0], [0, 44], [34, 44]]) g.fillRect(x, y, 30, 40); g.restore(); } },
  { id: 'moth', s: 8,   // a moth circles a lamp a few times and leaves
    at: (s) => first([...s.lamps].sort((a, b) => a[0] - b[0] || b[1] - a[1]).map(([x, y]) => ({ x: x + (x < s.w / 2 ? 13 : -13) * s.u, y })), (p) => isFree(s, p.x - 65 * s.u, p.y - 55 * s.u, 130 * s.u, 110 * s.u)),
    draw(g, p, k, t, u) { const r = mix(60, 17, inout(k, 0.3)) * u, q = t * 2.3, a = 0.75 * inout(k, 0.15); g.save(); g.translate(p.x + Math.cos(q) * r, p.y + Math.sin(q) * r * 0.8); g.rotate(q + 1.57); g.scale(u, u); g.fillStyle = `rgba(${LAMP},${a * 0.75})`; oval(g, -3, 0, 3.4, 2.2, 0.5); oval(g, 3, 0, 3.4, 2.2, -0.5); g.fillStyle = `rgba(${ROOM},${a})`; oval(g, 0, 0, 1.1, 3); g.restore(); } },
];

/** Which touch is on now. f = the lamp's own state (from, at: this wait's start and end), now = seconds. One touch a wait, in its middle; every touch once before any comes back. Returns { touch, t, fresh } or null. */
export function touchNow(f, now) {
  if (f.from === undefined || f.from === f.at) return null;
  if (f.wait !== f.from) {
    f.wait = f.from; if (!f.bag?.length) f.bag = TOUCHES.map((q, i) => [frac(Math.sin(f.from * 78.233 + i * 37.7) * 43758.5453), q]).sort((a, b) => a[0] - b[0]).map((q) => q[1]);   // its own dice
    f.touch = f.bag.pop(); f.start = f.from + (f.at - f.from - f.touch.s) / 2; f.shown = false;
  }
  const t = now - f.start; if (!(t > 0 && t < f.touch.s)) return null;
  const fresh = !f.shown; f.shown = true; return { touch: f.touch, t, fresh };
}
