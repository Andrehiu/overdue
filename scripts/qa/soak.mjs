// QA soak: run the full QA N times, then print one table of every check that failed at least once.
// Usage: npm run qa:soak -- --runs 10 [extra qa flags, e.g. --ci --jobs=2]
// Per-run reports are kept in qa-soak/run-<n>.md (qa wipes qa-report/ each run) (gitignored). Safe to rerun: it only writes under qa-report/.
import { spawn } from 'node:child_process';
import { mkdir, readFile, copyFile, rm } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const ri = args.findIndex((a) => a === '--runs' || a.startsWith('--runs='));
const RUNS = Math.max(1, Number(ri < 0 ? 10 : args[ri].includes('=') ? args[ri].split('=')[1] : args[ri + 1]) || 10);
const passthrough = args.filter((a, i) => ri < 0 || (i !== ri && !(args[ri] === '--runs' && i === ri + 1)));
const DIR = join(ROOT, 'qa-soak');
await mkdir(DIR, { recursive: true });

const fails = new Map(); // "area · check" -> { n, first, runs: [] }
let crashes = 0;
for (let run = 1; run <= RUNS; run++) {
  console.log(`\n===== soak run ${run}/${RUNS} =====`);
  const t0 = Date.now();
  await rm(join(ROOT, 'qa-report', 'report.md'), { force: true });   // a crash must not be masked by the previous run's report
  const code = await new Promise((res) => spawn('node', ['scripts/qa/run.mjs', ...passthrough], { cwd: ROOT, stdio: ['ignore', 'inherit', 'inherit'] }).on('close', (c) => res(c)));
  const report = join(ROOT, 'qa-report', 'report.md');
  let md = '';
  try { md = await readFile(report, 'utf8'); await copyFile(report, join(DIR, `run-${run}.md`)); } catch { /* qa crashed before writing a report */ }
  const rows = [...md.matchAll(/^\| ❌ \| (.*?) \| (.*?) \| (.*?) \|$/gm)];
  if (!md || (code !== 0 && !rows.length)) { crashes++; const f = fails.get('(qa crashed, no report)') ?? { n: 0, first: `exit code ${code}`, runs: [] }; f.n++; f.runs.push(run); fails.set('(qa crashed, no report)', f); }
  for (const [, area, check, detail] of rows) {
    const k = `${area} · ${check}`;
    const f = fails.get(k) ?? { n: 0, first: detail.trim().split('\n')[0].slice(0, 140), runs: [] };
    f.n++; f.runs.push(run); fails.set(k, f);
  }
  console.log(`----- run ${run}: exit ${code}, ${rows.length} failed checks, ${Math.round((Date.now() - t0) / 1000)} s`);
}

console.log(`\n# Soak summary: ${RUNS} runs\n`);
if (!fails.size) console.log('✅ 0 failures in ' + RUNS + ' runs');
else {
  console.log('| Fails | Check | First error | Runs |\n|---|---|---|---|');
  for (const [k, f] of [...fails].sort((a, b) => b[1].n - a[1].n)) console.log(`| ${f.n}/${RUNS} | ${k} | ${f.first.replace(/\|/g, '/')} | ${f.runs.join(',')} |`);
}
process.exit(fails.size ? 1 : 0);
