// One word per thing in every text a player can read (2.0.0). Book, chapter, room, shift; wave is endless only; enemies, fines,
// choose, "SHHH!", Hall of Fame. Scans the string literals of src/ and the visible text of index.html; code names are not read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const BANNED = /\b(wings?|stages?|runs?|monsters?|creatures?|disturbances?|coins?|late fines?|throw rate|throw faster|critical|logbook|best shifts|SHELF CLEARED)\b|\bAct [IVX]+\b|\bpick(s|ed)?\b(?! up)|\bSHHH\b(?!!)|\brogue authors?\b/i;
// Names that keep the word, and the one place each is allowed.
const ALLOWED = [/Children's Wing/g, /paper wings/g, /coins? up/g, /^ROGUE AUTHOR$/g];
// Not shown to anyone: selectors, class lists and keys that happen to contain a space.
const CODE = /^\[data-|\.art-hit|^bp-combo|^shape:|^offer-btn/;

function strings(f) {
  const src = readFileSync(f, 'utf8'), out = [];
  if (f.endsWith('.html')) {
    src.split('\n').forEach((l, n) => {
      const t = l.replace(/<!--.*?-->/g, '');
      const vis = [...t.matchAll(/>([^<>]+)</g), ...t.matchAll(/(?:aria-label|title|placeholder|content|alt)="([^"]*)"/g)].map((m) => m[1]);
      if (!/[<>]/.test(t)) vis.push(t);
      for (const v of vis) out.push([`${f}:${n + 1}`, v]);
    });
    return out;
  }
  // strip comments, keep strings
  let i = 0, line = 1;
  while (i < src.length) {
    const c = src[i];
    if (c === '\n') { line++; i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); line += src.slice(i, e).split('\n').length - 1; i = e + 2; continue; }
    if (c === '/' && /[=(,:[!&|?{};\n]\s*$/.test(src.slice(Math.max(0, i - 20), i))) { i++; let cls = false; while (i < src.length && (cls || src[i] !== '/') && src[i] !== '\n') { if (src[i] === '\\') i++; else if (src[i] === '[') cls = true; else if (src[i] === ']') cls = false; i++; } i++; continue; }
    if (c === "'" || c === '"' || c === '`') {
      const start = line; let s = ''; i++; let depth = 0;
      while (i < src.length && (src[i] !== c || depth)) {
        if (src[i] === '\\') { s += src[i + 1]; i += 2; continue; }
        if (c === '`' && src[i] === '$' && src[i + 1] === '{') { depth++; s += '${'; i += 2; continue; }
        if (depth && src[i] === '{') depth++; else if (depth && src[i] === '}') depth--;
        if (src[i] === '\n') line++;
        s += src[i++];
      }
      i++;
      // only things that read like text: a space, or a capitalised word
      if (/\s/.test(s.trim()) || /^[A-Z]/.test(s)) out.push([`${f}:${start}`, s.replace(/\$\{[^}]*\}/g, '…')]);
      continue;
    }
    i++;
  }
  return out;
}

const files = ['index.html', ...['src', 'src/art', 'src/fit', 'src/authors'].flatMap((d) => readdirSync(d).filter((f) => f.endsWith('.js')).map((f) => `${d}/${f}`))]
  // the title and bookshelf screens are reworded in their own change
  .filter((f) => !['src/bookshelf.js', 'src/art/shelf.js'].includes(f));

test('player-facing text uses one word per thing', () => {
  const bad = [];
  for (const f of files) for (const [at, s] of strings(f)) {
    if (CODE.test(s)) continue;
    const m = ALLOWED.reduce((t, re) => t.replace(re, ''), s).match(BANNED);
    if (m) bad.push(`${at} "${m[0]}" in: ${s.slice(0, 120)}`);
  }
  assert.deepEqual(bad, []);
});
