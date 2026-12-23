// The 2.2 menu style (docs/style-menus.md): readable colours, nothing under 11 px, no downloads, an icon for every Renovation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MENU_ICONS, icon } from '../src/art/menu-icons.js';
import { PERK_COLOR } from '../src/art/menu-colors.js';
import { RENOVATIONS } from '../src/meta.js';
import { UPGRADES } from '../src/upgrades.js';

const css = readFileSync(new URL('../src/menus.css', import.meta.url), 'utf8');
const token = (n) => css.match(new RegExp(`--${n}: (#[0-9a-f]{6})`))[1];
const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('menu text colours are at least 4.5:1 on what they sit on', () => {
  for (const [ink, on] of [['brown', 'paper'], ['brown', 'paper2'], ['soft', 'paper'], ['soft', 'paper2'], ['teal-ink', 'paper'], ['teal-ink', 'paper2'], ['brown', 'gold'], ['paper', 'wood'], ['paper', 'brick'], ['cream', 'wall2']]) {
    assert.ok(ratio(token(ink), token(on)) >= 4.5, `${ink} on ${on}: ${ratio(token(ink), token(on)).toFixed(2)}`);
  }
  assert.ok(ratio('#081f1c', token('teal-b')) >= 4.5);
});
test('every perk has a card colour that its tag text reads on', () => {
  for (const u of UPGRADES.filter((x) => x.kind === 'perk')) assert.ok(PERK_COLOR[u.id] && ratio(token('paper'), PERK_COLOR[u.id]) >= 5.5, u.id);
});
test('every Renovation has its own icon', () => {
  for (const r of RENOVATIONS) assert.ok(MENU_ICONS.includes(r.id), r.id);
  assert.match(icon('coin'), /^<svg .*<\/svg>$/s);
});
test('no text under 11 px, no downloads', () => {
  assert.match(css, /--t3: max\(11px/);
  for (const [, px] of css.matchAll(/font-size: ([\d.]+)px/g)) assert.ok(+px >= 11, `${px}px`);
  assert.doesNotMatch(css, /url\(|@import|@font-face/);
});
