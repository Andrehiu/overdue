// Renders every book's music and compares it with today's: loudness, clipping, silence, spectrum, cost. Nobody can hear it here; a person must listen.
//   node scripts/audio/music-check.mjs [--gains] [--sheet=file.png] [--only=western] [--secs=40]
//   --secs renders only the first seconds (quicker, for tuning). --gains prints the gain rows that would match today's loudness, leaning up to 1.6 dB towards matching it on a phone's speaker (paste into src/music.js)
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { resolve } from 'node:path';
const here = new URL('.', import.meta.url).pathname, arg = (k) => process.argv.find((a) => a.startsWith(`--${k}`))?.split('=')[1];
const js = (await build({ entryPoints: [`${here}render.js`], bundle: true, format: 'iife', write: false })).outputFiles[0].text;
const browser = await chromium.launch({ args: ['--no-sandbox'] }), page = await browser.newPage({ viewport: { width: 1220, height: 1100 } });
page.on('pageerror', (e) => { console.error(e); process.exitCode = 1; });
await page.setContent('<body></body>'); await page.addScriptTag({ content: js });
const run = (b, l, o) => page.evaluate(([b, l, o]) => window.audioCheck.run(b, l, o), [b, l, { secs: +arg('secs') || 0, ...o }]), only = arg('only')?.split(',');
const show = (name, m, want, phoneWant) => {
  const d = m.lufs - want, bad = [Math.abs(d) > 2 && 'LOUDNESS', m.peak > 0.98 && 'CLIPS'].filter(Boolean);
  if (bad.length) process.exitCode = 1;
  console.log(`${name.padEnd(24)} ${m.lufs.toFixed(1).padStart(6)} LUFS ${(d >= 0 ? '+' : '') + d.toFixed(1)}  phone ${(m.phone - phoneWant >= 0 ? '+' : '') + (m.phone - phoneWant).toFixed(1)}  peak ${m.peak.toFixed(2)}  silence ${m.silence.toFixed(1)} s  sounding ${Math.round(m.sounding * 100)}%  bands ${m.bands.join('/')}  audio thread ${(m.load * 100).toFixed(1)}%  ${bad.join(' ')}`);
};
const today = { 0: await run(null, 0), 1: await run(null, 1), 3: await run(null, 2) };
today[2] = { lufs: (today[1].lufs + today[3].lufs) / 2, phone: (today[1].phone + today[3].phone) / 2 };   // today has no "loud": half way
console.log('bands = % of energy in 40-160 / -320 / -640 / -1280 / -2560 / -5120 / -16000 Hz');
for (const l of [0, 1, 3]) show(`today ${['low', 'room', '', 'boss'][l]}`, today[l], today[l].lufs, today[l].phone);
const gains = {};
for (const [id, th] of Object.entries(await page.evaluate(() => window.audioCheck.THEMES))) {
  if (only && !only.includes(id)) continue;
  gains[id] = [];
  for (const l of [0, 1, 2, 3]) { const m = await run(id, l); show(`${id} ${['low', 'calm', 'loud', 'boss'][l]}`, m, today[l].lufs, today[l].phone); const d = Math.max(-1.6, Math.min(1.6, (m.lufs - today[l].lufs + today[l].phone - m.phone) / 2)); gains[id].push(+(th.gain[l] * 10 ** ((today[l].lufs - m.lufs + d) / 20)).toFixed(2)); }
  if (th.thin) for (const w of [0.04, 0.35, 0.7]) for (const l of [1, 2]) show(`${id} ${l} written ${w}`, await run(id, l, { written: w }), today[l].lufs, today[l].phone);
  const f = await run(id, 1, { finish: true }); console.log(`${id} finish`.padEnd(24), `${f.lufs.toFixed(1)} LUFS, ${(f.lufs - today[1].lufs).toFixed(1)} against a room, peak ${f.peak.toFixed(2)}`);
}
if (process.argv.includes('--gains')) for (const [k, g] of Object.entries(gains)) console.log(`${k}: gain: [${g.join(', ')}]`);
const cost = {}; for (const b of [null, ...Object.keys(gains)]) cost[b || 'today'] = +(await page.evaluate((b) => window.audioCheck.cost(b, b ? 3 : 2), b)).toFixed(4);
console.log('scheduler, ms per frame, boss:', JSON.stringify(cost));
if (arg('sheet')) { await page.evaluate(() => window.audioCheck.sheet()); await page.screenshot({ path: resolve(arg('sheet')), fullPage: true }); }
await browser.close();
