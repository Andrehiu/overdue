// Writes docs/plans/previews/music.html: the game's own sound engine and themes behind a play button per book.   node scripts/audio/music-preview.mjs
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../../', import.meta.url).pathname;
const js = (await build({ stdin: { contents: "export * from './src/audio.js'; export * from './src/music.js'; export { BOOKS } from './src/books.js';", resolveDir: root }, bundle: true, format: 'iife', globalName: 'Music', write: false })).outputFiles[0].text;
const page = readFileSync(`${root}scripts/audio/music-preview.html`, 'utf8').replace('/*ENGINE*/', () => js.replace(/<\/script/gi, '<\\/script'));
writeFileSync(`${root}docs/plans/previews/music.html`, page);
console.log(`docs/plans/previews/music.html ${(page.length / 1024).toFixed(0)} KB`);
