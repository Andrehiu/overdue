// startRun() replaces the player object (state.js setPlayer), so a module-level object that captured it goes stale
// unless the file puts the new one back before use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const SRC = new URL('../src/', import.meta.url);
const files = readdirSync(SRC, { recursive: true }).filter((f) => f.endsWith('.js'));
// `const x = {... player, ...}`, `look: player`, `player: player` at the top level of a module.
const CAPTURE = /^(?:export )?(?:const|let) (\w+) = \{(?=.*(?:(?<=[{,]\s*)player(?=\s*[,}])|\b(?:look|player): player\b))(.*)$/gm;

test('every module-level object that holds the player is refreshed', () => {
  let found = 0;
  for (const f of files) {
    const src = readFileSync(new URL(f, SRC), 'utf8');
    if (!/import \{[^}]*\bplayer\b[^}]*\} from '[./]*state\.js'/.test(src)) continue;
    for (const [, name, rest] of src.matchAll(CAPTURE)) {
      for (const key of ['look', 'player']) {
        const holds = new RegExp(`\\b${key}: player\\b`).test(rest) || (key === 'player' && /(^|[{,])\s*player\s*[,}]/.test(rest));
        if (!holds) continue;
        found++;
        // an alias such as `const e = frozen ? still : art; e.look = player` counts for each name it stands for
        const refresh = new RegExp(`\\b(\\w+)\\.${key} = player\\b`, 'g');
        const targets = [...src.matchAll(refresh)].map((m) => m[1]);
        const alias = (t) => new RegExp(`const ${t} = [^;]*\\b${name}\\b`).test(src);
        assert.ok(targets.some((t) => t === name || alias(t)), `${f}: ${name}.${key} is never set again to the live player`);
      }
    }
  }
  assert.ok(found >= 6, `the scan found only ${found} captures`);
});

// The room's size changes from room to room too (arena.js `export let W, H`): a rules view made once must read them live.
test('no module-level object keeps the room size it saw at load', () => {
  for (const f of files) {
    const src = readFileSync(new URL(f, SRC), 'utf8');
    if (!/import \{[^}]*\bW\b[^}]*\} from '[./]*arena\.js'/.test(src)) continue;
    // any top-level constant worked out from W or H (a function or a getter reads them when called, which is fine)
    const held = src.match(/^(?:export )?const (?!mouse\b)\w+ = (?![^\n]*(?:=>|get [WH]\(\)))[^\n]*(?<![.\w'])[WH](?![\w':])[^\n]*$/m);
    assert.equal(held, null, `${f}: ${held?.[0]}`);
  }
});
