// The Cat and the Janitor (src/art/librarians.js): every draw function in every state on a stub canvas, the player's colours only, floor contrast, cost, and the choice screen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeCourier, stepCourier, courierEvent, poseOf } from '../src/courier-motion.js';
import { isEnemyHue } from '../src/palette.js';
import { THEMES, plankL } from '../src/themes.js';

let made = 0;
function stubCtx() {
  const o = { drawn: 0, depth: 0, globalAlpha: 1, stack: [], words: [] };
  return new Proxy(o, { get(_, k) {
    if (k === 'measureText') return (t) => ({ width: String(t).length * 9 }); if (/^create\w+Gradient$/.test(String(k))) return () => ({ addColorStop() {} }); if (k === 'fillText') return (t) => { o.words.push(String(t)); }; if (k in o) return o[k];
    return (...a) => {
      for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${String(k)}(${a})`);
      if (k === 'arc') assert.ok(a[2] >= 0); if (k === 'ellipse') assert.ok(a[2] >= 0 && a[3] >= 0);
      if (k === 'drawImage') { assert.ok(a[0]?.getContext); o.drawn++; } if (k === 'save') { o.depth++; o.stack.push(o.globalAlpha); } if (k === 'restore') { assert.ok(--o.depth >= 0); o.globalAlpha = o.stack.pop(); }
    };
  } });
}
globalThis.document = { createElement: () => { made++; const g = stubCtx(); return { width: 0, height: 0, getContext: () => g }; } };
const L = await import('../src/art/librarians.js');
const whole = (c, what) => { assert.equal(c.depth, 0, `${what}: save and restore match`); assert.equal(c.globalAlpha, 1, `${what}: alpha is put back`); };

/** Every pose the shared motion makes, turned eight ways. */
function* poses(motion) {
  for (const ev of [null, 'throw', 'dash', 'hurt', 'cheer']) for (const steps of [1, 12, 40]) for (const moving of [true, false]) for (let a = 0; a < 8; a++) {
    const m = makeCourier(), aim = (a * Math.PI) / 4; if (ev) courierEvent(m, ev, { x: 5, y: 5, aim }, motion);
    for (let i = 0; i < steps; i++) stepCourier(m, 1 / 60, { x: 5, y: 5, vx: moving ? 90 : 0, vy: moving ? -40 : 0, aim, moving }, motion); yield [m, poseOf(m, aim, motion)];
  }
}

test('both librarians draw in every act, pose, facing and motion setting, and nothing is rebuilt afterwards', () => {
  for (const who of ['cat', 'janitor']) {
    let most = 0; const p = Object.freeze({ x: 5, y: 5 });
    const sweep = () => { for (const motion of [true, false]) for (const [m, pose] of poses(motion)) for (const act of L.ACTS[who]) for (const k of [undefined, 0, 0.4, 0.51, 1]) {
      const c = stubCtx(), s = { act, k, t: 2.3, motion, bucket: Math.round((k ?? 0.7) * 4), angle: act === 'sweep' ? 2 : undefined }; L.drawLibrarian(c, who, p, pose, 0, false, 1.3, s); most = Math.max(most, c.drawn);
      for (const b of [null, 'ink', 'zap', 'crit']) L.drawLibrarianOver(c, who, b, p, pose, 1.3, s); L.drawLibrarianAbove(c, who, m, p, pose); whole(c, `${who} ${act}`);
    } };
    const before = made; sweep(); const n = made - before, again = made; sweep(); assert.equal(made, again, 'cached');
    assert.ok(most <= 17, `${who}: ${most} drawImage`); console.log(`${who}: ${n} canvases if every act, facing and hit flash is seen; at most ${most} drawImage a frame`);
  }
});

test('missing state, studs, coffee and warm-up are fine', () => {
  const pose = poseOf(makeCourier(), 1, true), c = stubCtx();
  for (const who of ['cat', 'janitor']) {
    L.warmLibrarian(who); const n = made; L.drawLibrarian(c, who, { x: 0, y: 0 }, pose); assert.equal(made, n, `${who}: warm-up covers the standing pose`);
    for (const studs of [0, 1, 3]) L.drawLibrarian(c, who, { x: 0, y: 0 }, pose, studs, true, 1); assert.ok(L.librarianGhost(who));
  } whole(c, 'defaults');
});

test('effects, signs and pips draw at every moment, and hiss and sweep reach exactly as far as told', () => {
  for (const motion of [true, false]) for (const k of [0, 0.3, 0.5, 0.75, 0.95, 1]) {
    const c = stubCtx(), p = { x: 1, y: 2 }, s = { act: 'sweep', k, motion, angle: 1 };
    for (const act of ['hiss-windup', 'hiss']) { L.drawHiss(c, p, { act, k, reach: 80, motion }); L.drawHissTop(c, p, { act, k, motion }); } L.drawSweep(c, p, s); L.drawSweepTop(c, p, { ...s, reach: 90, half: 0.8 }); L.drawBucketPips(c, p, k * 4, 1.3, 2, motion); L.drawHurled(c, 1, 2, 3, k, motion); L.drawHelpSign(c, p, k, motion); whole(c, `k ${k}`);
  }
  const far = (reach) => { const c = stubCtx(); let z = 0; c.translate = (x, y) => { z = Math.max(z, Math.hypot(x, y)); }; L.drawSweepTop(c, { x: 0, y: 0 }, { angle: 0, k: 0.4, reach }); return z; };
  assert.ok(Math.abs(far(60) - 55) < 1e-9 && Math.abs(far(120) - 115) < 1e-9);   // suds are 5 px across the middle, so their outer edge is the reach
});

test('the bucket runs 0 to 4: only 0 looks empty, only 4 looks full', () => { assert.deepEqual([0, 0.2, 1, 2, 3, 3.9, 4, 9, -1, undefined].map(L.bucketStep), [0, 1, 1, 2, 3, 3, 4, 4, 0, 0]); });

test('the state names agreed with the librarian rules are all known', () => {
  const both = ['idle', 'run', 'throw', 'dash', 'shush', 'hurt', 'down', 'cheer']; for (const n of [...both, 'hiss-windup', 'hiss']) assert.ok(L.ACTS.cat.includes(n), n); for (const n of [...both, 'sweep', 'hurl']) assert.ok(L.ACTS.janitor.includes(n), n);
});

test('costumes: a fit for each of the six pairs, and the courier is left alone', () => {
  const pose = poseOf(makeCourier(), 0, true), p = { x: 10, y: 20 };
  for (const who of ['cat', 'janitor']) for (const b of ['ink', 'zap', 'crit']) { const f = L.costumeFit(who, b, p, pose, 1.3); assert.ok(f.gs / 1.3 > 0.8 && f.gs / 1.3 < 1.1); assert.ok(Math.abs(f.p.x - 10) < 3 && f.p.y === 20); }
  const f = L.costumeFit('courier', 'ink', p, pose, 1.3); assert.deepEqual([f.p.x, f.p.y, f.gs], [10, 20, 1.3]);
});

const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255); };
function hsl(h, s, l) { s /= 100; l /= 100; const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return '#' + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join(''); }

test('no enemy hue in the colours, and none typed straight into the drawing code (menu wood, menu hearts and the courier\'s own colours are listed)', () => {
  for (const [n, hex] of Object.entries(L.COL)) assert.ok(!isEnemyHue(hex), `${n} ${hex}`);
  // the courier's own colours, then the choice screen: the bookshelf's wood and paper, and the HUD's heart
  const today = ['#c69c6d', '#8a5a2b', '#5a3818', '#f1c27d', '#2a1a14', '#5b4335', '#6b4636', '#35211a', '#3e281f', '#38231b', '#a56c43', '#6d4329', '#d39a68', '#ff6b81'], src = readFileSync(new URL('../src/art/librarians.js', import.meta.url), 'utf8');
  for (const hex of src.match(/#[0-9a-f]{6}\b/gi)) assert.ok(!isEnemyHue(hex) || today.includes(hex), hex);
});

test('the bodies stand out from the brightest floor plank of every theme', () => {
  const hues = [...new Set([20, 205, 265, ...Object.values(THEMES).map((t) => t.floor?.hue ?? t.floorHue).filter(Number.isFinite)])], floor = Math.max(...hues.map((h) => lum(hsl(h, 18, plankL(23))))); let worst = 1;
  for (const n of ['fur', 'cardigan', 'suit', 'shirt', 'tache', 'cap', 'steel', 'mop', 'page']) { const d = lum(L.COL[n]) - floor; worst = Math.min(worst, d); assert.ok(d >= 0.1, `${n}: ${d.toFixed(3)}`); }
  console.log('worst librarian body minus brightest plank:', worst.toFixed(3));
});

const listOf = (n, found = 2) => ['courier', 'cat', 'janitor', 'archivist', 'deputy', 'x', 'y'].slice(0, n).map((id, i) => ({ id, found: i < found, book: id === 'archivist' ? 'A <b>ook' : undefined }));
test('choice screen: 1 to 7 librarians fit iPhone landscape beside the notch and iPad, every target 44 px or more and none overlapping', () => {
  for (const [W, H, safe] of [[844, 390, { l: 47, r: 47, b: 21 }], [667, 331, {}], [667, 331, { l: 47, r: 47, b: 21 }], [932, 430, { l: 59, r: 59, b: 21 }], [1180, 820, {}], [1024, 768, { b: 20 }]]) for (let n = 1; n <= 7; n++) for (let sel = 0; sel < n; sel++) {
    const at = `${W}x${H} n${n}`, l = L.layoutWho(W, H, safe, n), hits = L.whoHits(l, { list: listOf(n, 3), sel });
    for (const h of hits) assert.ok(h.w >= 44 && h.h >= 44 && h.x >= (safe.l || 0) && h.x + h.w <= W - (safe.r || 0) && h.y >= 0 && h.y + h.h <= H, `${at} ${h.id}`);
    for (const a of hits) for (const b of hits) assert.ok(a === b || a.x + a.w <= b.x + 0.01 || b.x + b.w <= a.x + 0.01 || a.y + a.h <= b.y + 0.01 || b.y + b.h <= a.y + 0.01, `${at}: ${a.id} over ${b.id}`);
    assert.ok(l.card.h > 120 && l.card.y + l.card.h < l.tiles[0].y - l.up, at);
  }
});
test('choice screen: Start only for someone found, hidden ones keep their name secret, only listed librarians are shown', () => {
  const show = (sel, list = listOf(5)) => { const c = stubCtx(), l = L.drawWhoScreen(c, 844, 390, { list, sel }); whole(c, 'who'); return { words: c.words.join('|'), hits: L.whoHits(l, { list, sel }) }; };
  const cat = show(1), jan = show(2), arc = show(3); assert.match(cat.words, /The Cat\|/); assert.match(cat.words, /Start the night/); assert.ok(cat.hits.some((h) => h.id === 'start')); assert.equal(cat.words.split('Hidden').length - 1, 3);
  for (const q of [jan, arc]) { assert.match(q.words, /Not found yet/); assert.match(q.words, /Locked/); assert.ok(!q.hits.some((h) => h.id === 'start')); } assert.ok(!/Janitor/.test(jan.words + jan.hits.map((h) => h.label))); assert.match(jan.words.replaceAll('|', ' '), /The Sunken Stacks/); assert.match(arc.words, /A <b>ook/);
  assert.ok(show(3, listOf(5, 5)).words.includes('Not found yet'), 'an id without art cannot be started'); for (const id of L.WHO_IDS) for (const found of [true, false]) L.drawWho(stubCtx(), id, found, 0, 0, 100, 100);
  L.registerWho('x', { name: 'The Tester', short: 'Tester', hearts: 4, line: 'Tests.', portrait: (g) => g.fillRect(0, 0, 1, 1) }); assert.match(show(5, listOf(6, 6)).words, /The Tester/);
});
test('choice screen: extra hearts are drawn like the HUD: one row of five in colours, with a + past 20', () => {
  const pink = (hearts) => { const c = stubCtx(); let n = 0; c.fill = () => { if (c.fillStyle === '#ff6b81') n++; }; L.drawWhoScreen(c, 844, 390, { list: [{ id: 'cat', found: true, hearts }], sel: 0 }); return [n, c.words.includes('+')]; };
  assert.deepEqual([pink(undefined), pink(7), pink(15), pink(21)], [[3, false], [3, false], [0, false], [0, true]]);
  const src = readFileSync(new URL('../src/heart-art.js', import.meta.url), 'utf8'); assert.ok(src.includes("'#ff6b81'"), 'still the HUD heart colour');
});
