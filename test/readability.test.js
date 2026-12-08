// v1.24.0 readability: enemies must be brighter than the floor they stand on (value hierarchy), every wing floor stays distinct, planks are flatter.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COL } from '../src/enemy-art.js';
import { WINGS } from '../src/story.js';
import { plankL, PLANK_FLAT, THEMES } from '../src/themes.js';

const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255); };
function hsl(h, s, l) { s /= 100; l /= 100; const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return '#' + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join(''); }

// The light multiplies floor and enemy equally, so the ratio / difference of unlit luminance is what the player sees.
const BODY = { bunny: COL.bunny.body, notice: COL.notice.paper, patron: COL.patron.head, worm: COL.worm.seg, eel: COL.eel.body, boat: COL.boat.paper, golem: COL.golem.book };
export const MIN_CONTRAST = 0.1;   // enemy body luminance minus the brightest plank of any Act I wing (0..1 scale)

test('planks are 30% flatter, same mean', () => {
  assert.equal(PLANK_FLAT, 0.7);
  assert.ok(Math.abs(plankL(16) - 19.5) <= 3.5 * 0.7 + 1e-9 && Math.abs(plankL(23) - 19.5) <= 3.5 * 0.7 + 1e-9);
  assert.equal(plankL(19.5), 19.5);
});

test('every enemy body is brighter than the brightest plank of every Act I wing by the contrast margin', () => {
  const act1 = WINGS.filter((w) => !w.act || w.act === 1);
  assert.ok(act1.length >= 10);
  let worst = 1;
  for (const w of act1) {
    const sat = w.floorHue < 10 || w.floorHue > 60 ? 18 : 35;
    const floor = lum(hsl(w.floorHue, sat, plankL(23)));
    for (const [t, hex] of Object.entries(BODY)) { const d = lum(hex) - floor; worst = Math.min(worst, d); assert.ok(d >= MIN_CONTRAST, `${t} ${hex} vs wing ${w.name}: ${d.toFixed(3)}`); }
  }
  console.log('worst enemy-body minus brightest-plank luminance:', worst.toFixed(3));
});

// v1.24.1: a rug beside water must not read as water. Act II rugs get Act I's warm brass border (the water lip is grey), and the lip is dimmer than the 1.24.0 grey.
test('Act II rug border is warm brass, unlike the grey water lip; the lip is ~25% dimmer than in 1.24.0', () => {
  const f = THEMES[2].floor, rug = parseInt(f.rugLine.slice(1), 16);
  assert.ok(((rug >> 16) & 255) > (rug & 255) + 60, 'rug border is warm (red well above blue)');
  assert.equal(f.rugLine, '#c9a227', 'same brass as the Act I rug border');
  assert.notEqual(f.rugLine, f.water.lip);
  assert.ok(lum(f.water.lip) <= lum('#8d939a') * 0.75, 'lip luminance at most 75% of the 1.24.0 lip');
  assert.ok(parseFloat(f.water.foam.match(/([\d.]+)\)$/)[1]) <= 0.32 * 0.8, 'foam alpha reduced');
});
