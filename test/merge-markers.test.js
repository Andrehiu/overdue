// A leftover "=======" line sat in game.css from 1.26.3 to 1.35.0 and silently dropped the rule after it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

test('no leftover merge markers in src/', () => {
  const root = fileURLToPath(new URL('../src', import.meta.url)), bad = [];
  for (const f of readdirSync(root, { recursive: true }).filter((n) => /\.(js|css|json)$/.test(n))) {
    readFileSync(join(root, f), 'utf8').split('\n').forEach((l, i) => { if (/^(<{7}( |$)|={7}$|>{7}( |$)|\|{7}( |$))/.test(l)) bad.push(`${f}:${i + 1}`); });
  }
  assert.deepEqual(bad, []);
});
