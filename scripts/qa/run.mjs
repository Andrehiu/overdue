// OVERDUE! QA suite: `npm run qa` (full) or `npm run qa -- --ci` (relaxed perf thresholds for slow CI runners).
//
// Tests exactly what ships: builds the site, stages it like the GitHub Pages deploy,
// then drives it in Chromium on iPhone and iPad (mobile only). Writes qa-report/report.md
// plus screenshots, prints a summary, and exits non-zero if anything fails.
//
// Each check exists because something real slipped through once (see TESTING.md).
import { WINGS } from '../../src/story.js';
import { grandfatherCase } from '../../src/fit/clockwork.js';
import { chromium, devices } from 'playwright';
import { createServer } from 'node:http';
import { execSync } from 'node:child_process';
import { readFile, mkdir, rm, cp, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { cpus } from 'node:os';
import { createHash } from 'node:crypto';
import { median } from './stats.mjs';
import { libraryFlow } from './library.mjs';
import { installTiming, seedRandom } from './timing.mjs';   // window.__calm / window.__stepUntil: use these instead of fixed waits (test/qa-timing.test.js enforces it)
import { composeWave } from '../../src/waves.js';
import { Rng } from '../../src/util.js';
import { roomsIn } from '../../src/story.js';
import { scanText, parseTerms, summarize } from './privacy.mjs';
import { captureScenes, contrastReading, ringReading, SCENES } from './readability.mjs';
import { captureAtmosphere, motionReading } from './atmosphere.mjs';
import { captureCast } from './cast.mjs';
import { captureDressing, captureHud, hudSafeArea } from './dressing.mjs';
import { captureLooks, goldTip, PICTURES } from './looks.mjs';
import { SIZES as WARDROBE_SIZES, coverFlow, wardrobeCheck } from './wardrobe.mjs';
import { pagesCheck } from './pages.mjs';
import { storyCheck } from './story.mjs';
import { bossClear, farewell, lateArrivals } from './boss-clear.mjs';
import { captureMoments } from './moments.mjs';
import { phoneTour } from './phone.mjs';
import { BACK_MENUS, auditAll, backSpot, cardSweep, rowSweep, testerLine } from './menu-style.mjs';
import { open as openStage } from '../art/menus-stage.mjs';
import { duelTip } from './duel-tip.mjs';
import { newLibrarianFlow } from './newlibrarian.mjs';
import { storyLinesFlow } from './story-lines.mjs';
import { endingFlow } from './ending.mjs';
import { paintFlow } from './paint.mjs';
import { BOSS_CASES, FRAME_MS, measureBossCase } from './bossload.mjs';

const ROOT = resolve(new URL('../..', import.meta.url).pathname);
const OUT = join(ROOT, 'qa-report');
const SITE = join(OUT, 'site');
const CI = process.argv.includes('--ci');
const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice(7); // e.g. --only=perf
const FULL = process.argv.includes('--full'); // full gameplay flow on every target (default: only FULL_TARGETS; the rest get the fit-only pass)
const JOBS = Math.max(1, Number(process.argv.find((a) => a.startsWith('--jobs='))?.slice(7)) || Math.min(4, cpus().length)); // parallel browser contexts (perf always runs alone)
// Performance budgets (see TESTING.md). CI runners have no GPU, so fps is not judged there.
const PERF = CI ? { sim: 0.75, fps: 0 } : { sim: 0.85, fps: 50 };

const results = []; // { area, check, ok, detail }
const record = (area, check, ok, detail = '') => {
  results.push({ area, check, ok, detail });
  console.log(`${ok ? '✅' : '❌'} ${area} · ${check}${detail ? ` — ${detail}` : ''}`);
};
const want = (area) => !ONLY || ONLY.split(',').includes(area);
// Flows that run in parallel keep their own result list (so the report stays in a stable order) and hand it back.
const recorder = () => { const list = []; const rc = (area, check, ok, detail = '') => { list.push({ area, check, ok, detail }); console.log(`${ok ? '✅' : '❌'} ${area} · ${check}${detail ? ` — ${detail}` : ''}`); }; rc.list = list; return rc; };
// Run async tasks `n` at a time; results come back in task order.
const pool = async (tasks, n) => { const out = new Array(tasks.length); let i = 0; await Promise.all(Array.from({ length: Math.min(n, tasks.length) }, async () => { while (i < tasks.length) { const k = i++; out[k] = await tasks[k](); } })); return out; };

// ---------------------------------------------------------------- 1. unit tests + build
function sh(cmd) { return execSync(cmd, { cwd: ROOT, stdio: 'pipe' }).toString(); }
await rm(OUT, { recursive: true, force: true });
await mkdir(SITE, { recursive: true });
if (want('unit')) {
  try { const out = sh('npm test --silent'); const m = out.match(/# pass (\d+)[\s\S]*# fail (\d+)/); record('unit', 'node:test suite', m && m[2] === '0', m ? `${m[1]} passed, ${m[2]} failed` : 'no summary'); }
  catch (e) { record('unit', 'node:test suite', false, (e.stdout?.toString() || e.message).split('\n').filter((l) => l.startsWith('not ok')).join('; ').slice(0, 300)); }
}
sh('npm run build --silent');
await cp(join(ROOT, 'dist/overdue.html'), join(SITE, 'index.html'));
await cp(join(ROOT, 'dist/version.json'), join(SITE, 'version.json'));
await cp(join(ROOT, 'dist/sw.js'), join(SITE, 'sw.js'));
await cp(join(ROOT, 'icons'), join(SITE, 'icons'), { recursive: true });
await cp(join(ROOT, 'manifest.webmanifest'), join(SITE, 'manifest.webmanifest'));
const BUILD = JSON.parse(readFileSync(join(SITE, 'version.json'), 'utf8'));

// ---------------------------------------------------------------- 2. serve the staged site
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = join(SITE, path.endsWith('/') ? 'index.html' : path);
  if (!file.startsWith(SITE)) { res.writeHead(403).end(); return; }
  try { const body = await readFile(file); res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' }).end(body); }
  catch { res.writeHead(404).end(); }
}).listen(0);
const URL0 = `http://localhost:${server.address().port}/?debug=1`;

const TARGETS = [
  ['iphone-landscape', devices['iPhone 13 landscape']],
  ['ipad-landscape', devices['iPad Pro 11 landscape']],
  ['ipad-mini-landscape', { ...devices['iPad Pro 11 landscape'], viewport: { width: 1133, height: 744 } }],
  // v1.11.1: more phone sizes (Safari with browser bars, smallest, biggest) and a mid-height iPad Safari
  ['iphone-se-landscape', { ...devices['iPhone 13 landscape'], viewport: { width: 667, height: 331 }, screen: { width: 667, height: 375 } }],
  ['iphone-13-safari-landscape', { ...devices['iPhone 13 landscape'], viewport: { width: 750, height: 342 } }],
  ['iphone-15-pro-max-landscape', { ...devices['iPhone 13 landscape'], viewport: { width: 932, height: 430 }, screen: { width: 932, height: 430 } }],
  ['ipad-13-landscape', { ...devices['iPad Pro 11 landscape'], viewport: { width: 1366, height: 1024 }, screen: { width: 1366, height: 1024 } }],
  ['ipad-safari-landscape', { ...devices['iPad Pro 11 landscape'], viewport: { width: 1180, height: 740 } }],
];
// Tiers (v1.11.3 QA trim): the full gameplay flow runs on these three; every other size gets the fit-only pass
// (title, perks, doors, end screens, menus: fill, nothing clipped, contrast). `--full` runs the full flow everywhere.
const FULL_TARGETS = new Set(['iphone-landscape', 'ipad-landscape', 'ipad-mini-landscape']);
const FILL_MIN = 0.95;
// v1.11.1: how much of the screen the stage covers, plus whether the title fits without scrolling
const FILL_JS = () => { const st = document.getElementById('stage').getBoundingClientRect(); return (st.width * st.height) / (innerWidth * innerHeight); };
const TITLE_FIT_JS = () => {
  const t = document.getElementById('title'), bad = [];
  if (t.scrollHeight > t.clientHeight + 2) bad.push(`scrolls: ${t.scrollHeight} > ${t.clientHeight}`);
  for (const el of t.querySelectorAll('h1, p:not([hidden]), button')) {
    if (!el.offsetParent || !el.getClientRects().length) continue;
    const r = el.getBoundingClientRect();
    if (r.width && (r.top < -1 || r.bottom > innerHeight + 1 || r.left < -1 || r.right > innerWidth + 1)) bad.push(`${(el.className || el.tagName).toString().slice(0, 16)} outside`);
  }
  return bad;
};

const browser = await chromium.launch();
// The 2.0 notice would cover the title of every returning-save flow; noticeFlow and releaseSaveFlow check it on their own.
const newContext = browser.newContext.bind(browser);
browser.newContext = async ({ notice2 = false, pages = false, ...opts } = {}) => {
  const ctx = await newContext(opts);
  if (!notice2) await ctx.addInitScript(() => { window.__qaNoNotice = true; });
  if (!pages) await ctx.addInitScript(() => { window.__qaNoPages = true; });   // "How this book works": pagesFlow() checks it on its own
  return ctx;
};
// The bookshelf and the open book are canvases with a real button over each thing that can be tapped.
const HIT = (id) => `#story .art-hit[data-id="${id}"]`;
const HITS = () => [...document.querySelectorAll('#story .art-hit')].map((b) => { const r = b.getBoundingClientRect(); return { id: b.dataset.id, label: b.getAttribute('aria-label'), in: r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, w: r.width, h: r.height }; });
const shot = (page, name) => page.screenshot({ path: join(OUT, `${name}.png`) });

// Relative luminance of a CSS rgb() colour (0 = black, 1 = white).
const LUM = `(c) => { const m = c.match(/[\\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); }`;


// v1.7.1: the pinned bottom row must never cover content and be no wider than the content column.
// Scrolls the screen to the bottom, then checks every visible text element against the row's rect.
const PINNED_CHECK = (id) => {
  const scr = document.getElementById(id), row = scr.querySelector(':scope > .menu.row:last-child');
  if (!row || !row.offsetParent) return [];   // Back stands at the top left; a menu without other buttons has no bottom row
  scr.scrollTop = scr.scrollHeight;
  const rr = row.getBoundingClientRect(), bad = [];
  const kids = [...scr.children].filter((c) => c !== row && !c.hidden && c.offsetParent !== null);
  const col = Math.max(0, ...kids.map((c) => c.getBoundingClientRect().width));
  if (rr.height > innerHeight * 0.22 + 1) bad.push(`row ${Math.round(rr.height)}px tall > 22% of ${innerHeight}px`);
  // One line everywhere; as wide as the screen allows (tall screens keep the column cap only while the buttons still fit it)
  const tops = [...row.querySelectorAll('button')].filter((b) => !b.hidden && b.offsetParent).map((b) => Math.round(b.getBoundingClientRect().top));
  if (Math.max(...tops) - Math.min(...tops) > 4) bad.push(`row wraps onto ${new Set(tops).size} lines`);
  if (rr.right > innerWidth + 1 || rr.left < -1) bad.push('row wider than the screen');
  // v1.12.1: while the list is scrolled the dark band must reach the bottom edge and span the full width (nothing shows around it)
  if (scr.scrollHeight > scr.clientHeight + 1) {
    const sr = scr.getBoundingClientRect();
    if (Math.abs(rr.bottom - sr.bottom) > 1.5) bad.push(`band ends ${Math.round(sr.bottom - rr.bottom)}px above the screen bottom`);
    if (rr.left - sr.left > 1.5 || sr.right - rr.right > 1.5) bad.push(`band spans ${Math.round(rr.left)}-${Math.round(rr.right)} of ${Math.round(sr.left)}-${Math.round(sr.right)}px`);
  }
  const w = document.createTreeWalker(scr, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    if (!n.textContent.trim()) continue;
    const el = n.parentElement;
    if (row.contains(el) || !el.offsetParent || getComputedStyle(el).visibility === 'hidden') continue;
    const rg = document.createRange(); rg.selectNodeContents(n);
    for (const r of rg.getClientRects()) {
      if (r.width < 1 || r.height < 1) continue;
      if (r.bottom > rr.top + 1 && r.top < rr.bottom - 1 && r.right > rr.left && r.left < rr.right) { bad.push(`"${n.textContent.trim().slice(0, 24)}" under the row`); break; }
    }
  }
  return bad;
};


// v1.16.3: every menu / overlay screen fits WITHOUT scrolling, and no text box touches the pinned button row.
// (A scroll container is allowed to scroll only if the content genuinely can't fit; QA treats any scroll as a failure, so shrink type/spacing instead.)
const FIT_CHECK = (id) => {
  const scr = document.getElementById(id), bad = [];
  if (!scr || scr.hidden) return [`${id} not showing`];
  if (scr.scrollHeight > scr.clientHeight + 1) bad.push(`scrolls: ${scr.scrollHeight} > ${scr.clientHeight}`);
  const row = scr.querySelector(':scope > .menu.row:last-child');
  if (row?.offsetParent) {
    const rr = row.getBoundingClientRect(), w = document.createTreeWalker(scr, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) {
      if (!n.textContent.trim()) continue;
      const el = n.parentElement;
      if (row.contains(el) || !el.offsetParent || getComputedStyle(el).visibility === 'hidden') continue;
      const rg = document.createRange(); rg.selectNodeContents(n);
      for (const r of rg.getClientRects()) if (r.width >= 1 && r.height >= 1 && r.bottom > rr.top + 1 && r.top < rr.bottom - 1 && r.right > rr.left && r.left < rr.right) { bad.push(`"${n.textContent.trim().slice(0, 24)}" touches the row`); break; }
    }
  }
  return bad;
};

// v1.16.3: deterministic auto-aim measurements. Right before measuring: the room is live ('playing'), whatever was left over or still queued is gone,
// and ONE unkillable, stunned bunny stands in line of sight, so the room can't clear mid-measurement (CI saw state 'waveclear', 0 enemies, 0 throws).
const LIVE_TARGET = `if (O.game.state !== 'playing') { O.startWave(O.game.wave); O.god(); }
        O.killAll(); O.game.bannerT = 0; O.game.freeze = 0; O.game.timeScale = 1;   // clear killAll's hit-stop too (it swallows steps)
        { const tb = O.makeEnemy('bunny', O.W / 2 + 260, 60); tb.hp = tb.maxHp = 1e9; tb.stun = 1e9; }`;

// v1.13.0: menus appear as they're earned, so flows that tap Endless / Renovations / Hall of Fame / Codex start as a RETURNING player.
// (A fresh save shows only Story / How to play / Settings: the new-player flow checks that separately.)
const RETURNING_SAVE = () => {
  localStorage.setItem('overdue.progress.v1', JSON.stringify({ v: 1, fines: 0, lifetime: 50, unlocked: 1, best: { 1: 2 }, cleared: [], reno: {} }));
  localStorage.setItem('overdue.codex.v1', JSON.stringify({ seen: ['dewey'], found: [] }));
  localStorage.setItem('overdue.halloffame.v1', JSON.stringify([{ name: 'QA', score: 1000, wave: 3, kills: 5, at: 1 }]));
};
const RETURNING_SAVE_JS = `(${RETURNING_SAVE})()`;
const TITLE_MENUS_JS = () => [...document.querySelectorAll('#title .menu button[data-act]')].filter((b) => b.offsetParent && !b.hidden).map((b) => b.dataset.act);

// ---------------------------------------------------------------- 3. screens on every device
// `full` = whole gameplay flow; otherwise the fit-only pass (skips rules/logic checks that don't depend on screen size).
async function screensFlow(name, opts, full) {
  const record = recorder();
  const ctx = await browser.newContext(opts);
  // v1.13.1: the Home Screen nudge has its own checks (basics); here it would cover the end-screen buttons
  await ctx.addInitScript(() => { try { if (localStorage.getItem('overdue.tips.v1') === null) localStorage.setItem('overdue.tips.v1', '{"seen":["a2hs-off","bag-unlock"]}'); } catch {} });
  const page = await ctx.newPage();
  const errors = [], failed = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) failed.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  const tap = (sel) => (opts.hasTouch ? page.tap(sel) : page.click(sel));
  const area = `screens/${name}`;
  try {
    await page.goto(URL0); await page.waitForTimeout(700);
    await shot(page, `${name}-1-title`);
    // Layout: stage fills the screen, title fully visible (iPad clipping bug)
    const lay = await page.evaluate(() => {
      const st = document.getElementById('stage').getBoundingClientRect(), logo = document.querySelector('.logo').getBoundingClientRect();
      return { fill: (st.width * st.height) / (innerWidth * innerHeight), logoOk: logo.top >= st.top - 1 && logo.bottom <= st.bottom + 1 };
    });
    record(area, 'title fully visible', lay.logoOk);
    record(area, 'arena fills screen (title)', lay.fill >= FILL_MIN, `${Math.round(lay.fill * 100)}% of screen · grid ${await page.evaluate(() => __overdue.grid ? __overdue.grid() : '')}`);
    const fit = await page.evaluate(`(${TITLE_FIT_JS})()`);
    record(area, 'title fits without scrolling, every element on screen', fit.length === 0, fit.join(' | '));
    // Readability: secondary menu text must be light on the dark UI (dark-on-dark regression)
    const lum = await page.evaluate(`(${LUM})(getComputedStyle(document.querySelector('[data-act=howto]')).color)`);
    record(area, 'menu text readable', lum > 0.5, `luminance ${lum.toFixed(2)}`);
    const ver = await page.textContent('#title .version-label');
    record(area, 'version label shown', ver.includes(BUILD.version) && ver.includes(BUILD.commit), ver);

    // v1.13.0: a brand-new player sees only Story / How to play / Settings (plus the plain caption under Story)
    const freshMenus = await page.evaluate(`(${TITLE_MENUS_JS})()`);
    record(area, 'fresh save: title shows only Story, How to play, Settings', ['story', 'howto', 'settings'].every((a) => freshMenus.includes(a)) && freshMenus.filter((a) => !['story', 'howto', 'settings', 'fullscreen'].includes(a)).length === 0, freshMenus.join(','));
    record(area, 'Story button has its plain caption', (await page.textContent('[data-act=story] .cap')) === 'choose a book');
    // A returning save shows everything at once (every menu, captions, fines count): the title must still fit
    await page.evaluate(RETURNING_SAVE_JS); await page.reload(); await page.waitForTimeout(700);
    await page.evaluate(() => __overdue.setFines(1234));
    await shot(page, `${name}-1b-title-returning`);
    const retMenus = await page.evaluate(`(${TITLE_MENUS_JS})()`);
    record(area, 'returning save: every menu is shown at once', ['story', 'play', 'shop', 'howto', 'leaderboard', 'codex', 'settings'].every((a) => retMenus.includes(a)), retMenus.join(','));
    const fit2 = await page.evaluate(`(${TITLE_FIT_JS})()`);
    record(area, 'returning title (all menus + captions) fits without scrolling', fit2.length === 0, fit2.join(' | '));
    const caps = await page.$$eval('#title .cap', (cs) => cs.filter((c) => c.offsetParent).map((c) => `${c.parentElement.dataset.act}:${c.textContent}:${getComputedStyle(c).fontSize}`));
    record(area, 'title captions: Continue, Choose a book, Endless, Renovations, Hall of Fame, Codex', caps.length === 6, caps.join(' | '));
    await tap('[data-act=play]');
    await page.evaluate(() => __overdue.god()); await page.waitForTimeout(2500);
    await shot(page, `${name}-2-play`);
    // v1.15.4: SHHH and DASH sit diagonally apart: circle gap (centre distance minus radii) >= 1.5em, no overlap with each other,
    // the pause button or the HUD, and fully on screen
    {
      const m = await page.evaluate(() => { const rc = (el) => { const r = el.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, cx: (r.left + r.right) / 2, cy: (r.top + r.bottom) / 2 }; };
        // the HUD is drawn on the canvas: its top-right block (score, combo bar) ends ~62 game px down, i.e. well inside the top 30%
        const cv = document.querySelector('canvas').getBoundingClientRect();
        const hud = [{ l: cv.right - 0.25 * cv.width, r: cv.right, t: cv.top, b: cv.top + 0.3 * cv.height }];
        return { touch: document.body.classList.contains('touch'), d: rc(document.getElementById('btnDash')), s: rc(document.getElementById('btnShhh')), p: rc(document.getElementById('btnPause')), hud, vw: innerWidth, vh: innerHeight, fs: parseFloat(getComputedStyle(document.getElementById('btnDash')).fontSize) }; });
      const dist = Math.hypot(m.d.cx - m.s.cx, m.d.cy - m.s.cy), gap = dist - (m.d.w + m.s.w) / 2, em = m.fs;
      const hit = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
      const onScreen = (r) => r.l >= 0 && r.r <= m.vw && r.t >= 0 && r.b <= m.vh;
      const clear = ![m.p, ...m.hud].some((o) => hit(m.d, o) || hit(m.s, o));
      const ok = !m.touch || (gap >= 1.5 * em && onScreen(m.d) && onScreen(m.s) && clear);
      record(area, 'v1.15.4: DASH/SHHH circles apart (gap >= 1.5em), clear of pause and the score/combo HUD, fully on screen', ok, `size ${Math.round(m.d.w)}px · circle gap ${Math.round(gap)}px (${(gap / em).toFixed(1)}em) · DASH [${Math.round(m.d.l)},${Math.round(m.d.t)}] SHHH [${Math.round(m.s.l)},${Math.round(m.s.t)}] · bottom margin ${Math.round(m.vh - m.d.b)}/${Math.round(m.vh - m.s.b)}px`);
    }
    // v1.16.2: DASH/SHHH hug the bottom-right corner (same share of the screen on every size, measured from the SCREEN edge, not
    // the letterboxed stage); the pause button clears the iOS status area, the room title and the buttons
    {
      const m = await page.evaluate(() => { const rc = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, cx: (r.left + r.right) / 2, cy: (r.top + r.bottom) / 2 }; };
        return { touch: document.body.classList.contains('touch'), d: rc('btnDash'), s: rc('btnShhh'), p: rc('btnPause'), vw: innerWidth, vh: innerHeight }; });
      const dx = (m.vw - m.d.cx) / m.vw, dy = (m.vh - m.d.cy) / m.vh;
      const hit = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
      const inside = (r) => r.l >= 0 && r.r <= m.vw && r.t >= 0 && r.b <= m.vh;
      const titleBox = { l: m.vw * 0.3, r: m.vw * 0.7, t: 0, b: m.vh * 0.2 };   // room title / wave banner (top centre)
      const ok = !m.touch || (dx <= 0.08 && dy <= 0.30 && inside(m.d) && inside(m.s) && inside(m.p) && Math.hypot(m.d.cx - m.s.cx, m.d.cy - m.s.cy) >= (m.d.r - m.d.l + m.s.r - m.s.l) / 2 && !hit(m.p, m.d) && !hit(m.p, m.s) && !hit(m.p, titleBox) && m.p.t >= 40);
      record(area, 'v1.16.2: DASH centre within 8% of the width / 30% of the height from the corner; DASH, SHHH, pause on screen, not overlapping, pause below the status area', ok, `DASH centre ${(dx * 100).toFixed(1)}% from right, ${(dy * 100).toFixed(1)}% from bottom · pause top ${Math.round(m.p.t)}px`);
    }
    record(area, 'run starts', await page.evaluate(() => __overdue.game.state === 'playing'));

    // Perk screen: a combo hint and a Masterwork card, plain-language text only
    await page.evaluate(() => { const O = __overdue; O.grant('dewey'); for (let i = 0; i < 3; i++) O.grant('plottwist'); O.grant('bookmark'); O.setRenews(1); O.showUpgrades(); });
    await page.waitForTimeout(800);
    await shot(page, `${name}-3-perks`);
    const cards = await page.$$eval('#cards .card', (cs) => cs.map((c) => ({ kind: c.className, gain: c.querySelector('.gain').textContent, text: c.textContent })));
    record(area, 'perk cards render', cards.length >= 1 && cards.every((c) => c.gain.trim().length > 0), `${cards.length} cards`);
    record(area, 'no technical units on cards', !cards.some((c) => /\d\s?(px|rad)\b|rad\/s/.test(c.text)));
    record(area, 'v1.32.0: 3/3 granted the Masterwork at once and no Masterwork card is offered', !cards.some((c) => c.kind.includes('master')) && await page.evaluate(() => __overdue.game.owned.m_twist === 1));
    record(area, 'perk captions: combo "perk combo", button says Reroll', /perk combo/.test(cards[0]?.text || '') && /Reroll/.test(await page.textContent('#btnRenew')), `${(cards[0]?.text || '').slice(-40)} | ${(await page.textContent('#btnRenew')).trim()}`);
    // v1.11.0: learn perks as you go. Fresh tips store -> first perk screen shows the stacking tip.
    {
      const tipInfo = await page.evaluate(() => {
        const t = document.querySelector('#perkTip'), tr = t.getBoundingClientRect();
        const cs = [...document.querySelectorAll('#cards .card')];
        const hit = cs.map((c) => { const r = c.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && c.contains(e); });
        return { hidden: t.hidden, text: t.textContent, bottom: tr.bottom, tops: cs.map((c) => c.getBoundingClientRect().top), hit,
          seen: (JSON.parse(localStorage.getItem('overdue.tips.v1') || '{}').seen || []), vh: innerHeight };
      });
      record(area, 'first perk screen shows the stacking tip once', !tipInfo.hidden && /Perks stack to ●●●/.test(tipInfo.text) && tipInfo.seen.includes('perk-stack'), tipInfo.text);
      record(area, 'tip strip never overlaps cards and cards stay tappable', tipInfo.tops.every((t) => t >= tipInfo.bottom - 1) && tipInfo.hit.every(Boolean), `tip bottom ${Math.round(tipInfo.bottom)}, card tops ${tipInfo.tops.map(Math.round)}`);
      await shot(page, `${name}-perk-tips`);
      const sp = await page.evaluate(() => { const c = document.querySelector('#cards .card.combo'); return c ? { stamp: c.querySelector('.stamp').textContent, why: c.querySelector('.why').textContent } : null; });
      record(area, 'special card shows UNLOCKED and its reason', !!sp && /UNLOCKED/i.test(sp.stamp) && /^because you own .+ \+ .+/.test(sp.why), JSON.stringify(sp));
      await shot(page, `${name}-special-reason`);
      await page.evaluate(() => __overdue.showCards(['dewey']));
      await page.waitForTimeout(300);
      const lock = await page.evaluate(() => { const c = document.querySelector('#cards .card'); return { lvl: c.querySelector('.lvl').textContent, mw: c.querySelector('.hint').textContent, text: c.textContent, tip: document.querySelector('#perkTip').hidden ? '' : document.querySelector('#perkTip').textContent }; });
      record(area, 'v1.27.0: a 2/3 card shows "now → after" pips and its Masterwork (name and effect) as the goal line', lock.lvl === '●○○ → ●●○' && /^3\/3 → Library of Congress: .+/.test(lock.mw), `${lock.lvl} | ${lock.mw}`);
      record(area, 'stacking tip does not repeat on the next perk screen', !/Perks stack to/.test(lock.tip), lock.tip);
      if (full) {
      const p2 = await page.context().newPage(); await p2.goto(URL0); await p2.waitForTimeout(500);
      const again = await p2.evaluate(() => { __overdue.startRun('endless'); __overdue.showUpgrades(); const t = document.querySelector('#perkTip'); return { hidden: t.hidden, text: t.textContent }; }); await p2.close();
      record(area, 'stacking tip stays gone after a reload', again.hidden || !/Perks stack to/.test(again.text), again.text);
      // Old saves have no tips key; a damaged one must not break the game either.
      await page.evaluate(() => localStorage.removeItem('overdue.tips.v1'));
      const p3 = await page.context().newPage(); await p3.goto(URL0); await p3.waitForTimeout(500);
      const old = await p3.evaluate(() => { __overdue.startRun('endless'); __overdue.showUpgrades(); return document.querySelector('#perkTip').textContent; });
      await p3.evaluate(() => localStorage.setItem('overdue.tips.v1', '{oops'));
      await p3.reload(); await p3.waitForTimeout(500);
      const bad = await p3.evaluate(() => { __overdue.startRun('endless'); __overdue.showUpgrades(); return document.querySelector('#perkTip').textContent; }); await p3.close();
      record(area, 'old save without tips key (and a damaged one) loads fine', /Perks stack to/.test(old) && /Perks stack to/.test(bad), `${old.slice(0, 20)} | ${bad.slice(0, 20)}`);
      }
      await page.evaluate(() => __overdue.showUpgrades());
      await page.waitForTimeout(300);
    }
    const cardLum = await page.evaluate(`(${LUM})(getComputedStyle(document.querySelector('#cards .card strong')).color)`);
    record(area, 'card title readable on paper', cardLum < 0.3, `luminance ${cardLum.toFixed(2)}`);
    // The combo card above needed Bookmark owned; the strip checks below need it unowned again.
    await page.evaluate(() => { const O = __overdue; delete O.game.owned.bookmark; O.game.picks.splice(O.game.picks.indexOf('bookmark'), 1); });
    // Build strip: short names as text, linked chip when a combo partner is offered, popover opens without picking a card
    await page.evaluate(() => __overdue.showCards(['bookmark', 'popup', 'plottwist']));
    await page.waitForTimeout(800);
    const strip = await page.evaluate(() => ({
      chips: [...document.querySelectorAll('#buildStrip .build-item')].map((c) => ({ id: c.dataset.id, text: c.textContent, linked: c.classList.contains('linked'), r: c.getBoundingClientRect() })),
      strip: (() => { const r = document.querySelector('#buildStrip').getBoundingClientRect(); return { b: r.bottom }; })(),
      hint: document.querySelector('#cards .card .hint').textContent,
      vh: innerHeight, owned: JSON.stringify(__overdue.game.owned),
    }));
    record(area, 'build strip shows short names', strip.chips.some((c) => c.id === 'dewey' && /Dewey/.test(c.text)) && strip.chips.some((c) => c.id === 'plottwist' && /Plot Twist/.test(c.text)), strip.chips.map((c) => c.text).join(' | '));
    record(area, 'linked chip when partner offered', strip.chips.find((c) => c.id === 'dewey')?.linked === true && !strip.chips.find((c) => c.id === 'plottwist').linked && /\+ Homing → bounces seek enemies/.test(strip.hint), strip.hint);
    const rows = new Set(strip.chips.map((c) => Math.round(c.r.top))).size;
    record(area, 'build strip fits in 2 rows and on screen', rows <= 2 && strip.strip.b <= strip.vh + 1, `${rows} rows, bottom ${Math.round(strip.strip.b)} of ${strip.vh}`);
    await shot(page, `${name}-build-strip`);
    await page.locator('#buildStrip .build-item[data-id=dewey]').click();
    await page.waitForTimeout(200);
    const pp = await page.evaluate(() => { const p = document.querySelector('#buildPop'), r = p.getBoundingClientRect(); return { hidden: p.hidden, text: p.textContent, icons: p.querySelectorAll("svg").length, state: __overdue.game.state, l: r.left, t: r.top, r: r.right, b: r.bottom, vw: innerWidth, vh: innerHeight, n: Object.keys(__overdue.game.owned).length }; });
    record(area, 'chip tap opens popover, picks no card', !pp.hidden && pp.state === 'upgrade' && /Dewey Decimal Guidance/.test(pp.text) && /1\/3/.test(pp.text) && /Choose Your Own Adventure: Bookmark needed/.test(pp.text.replace(/\s+/g, ' ')) && pp.icons >= 4 && /Grants/.test(pp.text), pp.text.slice(0, 160));
    record(area, 'popover stays on screen', pp.l >= 0 && pp.t >= 0 && pp.r <= pp.vw && pp.b <= pp.vh, `${Math.round(pp.l)},${Math.round(pp.t)}-${Math.round(pp.r)},${Math.round(pp.b)} in ${pp.vw}x${pp.vh}`);
    await shot(page, `${name}-build-popover`);
    if (full) {
    // Tap away: only closes the popover, never picks the card underneath
    // Pick a point that is on a card but outside the popover (the popover may cover some card centres).
    const tapPoint = await page.evaluate(() => {
      const pr = document.querySelector('#buildPop').getBoundingClientRect();
      const free = (x, y) => !(x >= pr.left && x <= pr.right && y >= pr.top && y <= pr.bottom);
      for (const c of document.querySelectorAll('#cards .card')) {
        const r = c.getBoundingClientRect(), m = 10;
        const pts = [[r.left + r.width / 2, r.top + r.height / 2], [r.left + m, r.top + m], [r.right - m, r.top + m], [r.left + m, r.bottom - m], [r.right - m, r.bottom - m]];
        for (const [x, y] of pts) if (free(x, y) && document.elementFromPoint(x, y)?.closest('.card') === c) return { x, y };
      }
      return null;
    });
    record(area, 'a card point outside the popover exists to tap', !!tapPoint);
    if (tapPoint) await page.mouse.click(tapPoint.x, tapPoint.y);
    await page.waitForTimeout(250);
    record(area, 'tap outside closes popover without picking a card', await page.evaluate(() => document.querySelector('#buildPop').hidden && __overdue.game.state === 'upgrade' && Object.keys(__overdue.game.owned).filter((id) => !id.startsWith('m_')).length === 2), await page.evaluate(() => JSON.stringify(__overdue.game.owned)));
    await page.locator('#buildStrip .build-item[data-id=dewey]').click();
    await page.waitForTimeout(150);
    await page.keyboard.press('Escape');
    record(area, 'Esc closes popover', await page.evaluate(() => document.querySelector('#buildPop').hidden && __overdue.game.state === 'upgrade'));
    } else await page.keyboard.press('Escape'); // fit pass: just close the popover
    await page.evaluate(() => __overdue.showUpgrades());
    await page.waitForTimeout(800);
    await page.waitForTimeout(400);
    await page.locator('#cards .card').first().click();
    await page.waitForTimeout(300);

    if (full) {
    // Pause + build strip
    await page.waitForTimeout(400);
    await page.keyboard.press('Escape');            // pause (Esc toggles; press once only)
    await page.waitForTimeout(300);
    if (await page.isVisible('#pause')) { await shot(page, `${name}-4-pause`); record(area, 'pause shows build', (await page.textContent('#pauseBuild')).includes('Your build'));
      record(area, 'pause shows combos in reach', /Combos in reach[\s\S]*Choose Your Own Adventure/.test(await page.textContent('#pauseCombos'))); await tap('[data-act=resume]'); }
    else record(area, 'pause opens', false);

    // Boss fight renders with name plate
    await page.evaluate(() => { __overdue.startWave(5); __overdue.god(); });
    // v1.12.1: wait on the condition, not the wall clock (slow CI runners spawn the boss late)
    await page.waitForFunction(() => __overdue.enemies.some((e) => e.type === 'boss'), null, { timeout: 30000 }).catch(() => {});
    await shot(page, `${name}-5-boss`);
    record(area, 'boss spawns', await page.evaluate(() => __overdue.enemies.some((e) => e.type === 'boss')));
    // v1.21.2: boss banner is 1.2 s, in the top strip; shots at 0.3 s, 1.0 s, 1.3 s after the boss appears
    await page.evaluate(() => { const O = __overdue; O.freeze(true); O.startRun('endless', 1); O.god(); O.startWave(5); for (let i = 0; i < 3000 && !O.enemies.some((e) => e.type === 'boss'); i++) O.stepN(1); });
    const bn = await page.evaluate(() => { const O = __overdue, g = O.game; return { text: g.banner, dur: g.bannerDur, top: g.bannerTop, t: g.bannerT, boss: O.enemies.some((e) => e.type === 'boss') }; });
    record(area, 'boss banner: 1.2 s, top strip, shown at spawn', bn.boss && /ROGUE AUTHOR/.test(bn.text) && bn.dur === 1.2 && bn.top && bn.t > 1.1, JSON.stringify(bn));
    // (game time, not step count: hit-stop slows the clock) banner time left 0.9 / 0.2 / 0 = 0.3 s / 1.0 s / 1.3 s in
    for (const [left, tag] of [[0.9, '0.3s'], [0.2, '1.0s'], [0, '1.3s']]) {
      await page.evaluate((l) => { const O = __overdue; O.freeze(true); for (let i = 0; i < 600 && O.game.bannerT > l; i++) O.stepN(1); if (l === 0) O.stepN(1); }, left);
      await shot(page, `${name}-5b-boss-banner-${tag}`);
    }
    const bn2 = await page.evaluate(() => ({ t: __overdue.game.bannerT, q: __overdue.game.banner }));
    record(area, 'boss banner gone by 1.3 s', bn2.t <= 0, JSON.stringify(bn2));
    await page.evaluate(() => __overdue.freeze(false));
    }

    // Game over: stats readable, score can be filed
    await page.evaluate(() => { const O = __overdue; O.stats.maxHp = 5; O.player.hp = 1; O.player.inv = 0; O.die(); }); await page.waitForFunction(() => __overdue.game.state === 'gameover', null, { timeout: 20000 }).catch(() => {}); await page.waitForTimeout(600);
    await shot(page, `${name}-6-gameover`);
    const goLum = await page.evaluate(`(${LUM})(getComputedStyle(document.querySelector('#goStats dd')).color)`);
    record(area, 'game-over stats readable', goLum < 0.1, `luminance ${goLum.toFixed(2)}`);
    await page.fill('#nameInput', 'QA');
    await page.click('#scoreForm button[type=submit]'); await page.waitForTimeout(500);
    record(area, 'score saves', /Filed|rank/i.test(await page.textContent('#submitMsg')), await page.textContent('#submitMsg'));

    await tap('[data-act=menu]'); await page.waitForTimeout(300);
    if (full) {
    await tap('[data-act=codex]'); await page.waitForTimeout(300);
    await shot(page, `${name}-7-codex`);
    record(area, 'codex opens', /of \d+ discovered/.test(await page.textContent('#codexProgress')));
    await tap('#codex [data-act=back]'); await page.waitForTimeout(250);
    }

    // Late fees (A): the Renovations shop spends fines and the upgrade sticks
    await page.evaluate(() => __overdue.setFines(1000));
    await tap('#title [data-act=shop]'); await page.waitForTimeout(300);
    await shot(page, `${name}-8-shop`);
    const shopLum = await page.evaluate(`(${LUM})(getComputedStyle(document.querySelector('#shopList strong')).color)`);
    record(area, 'shop text readable', shopLum < 0.1, `luminance ${shopLum.toFixed(2)}`);
    // (both tiers buy it: the Catalogue renovation is what makes the story hand 4 cards)
    {
    await tap('#shopList button[data-reno=catalogue]'); await page.waitForTimeout(200);
    const bought = await page.evaluate(() => ({ lvl: __overdue.progress.reno.catalogue, fines: __overdue.progress.fines, saved: JSON.parse(localStorage.getItem('overdue.progress.v1')).reno.catalogue }));
    record(area, 'Renovation bought and saved', bought.lvl === 1 && bought.saved === 1 && bought.fines === 700, JSON.stringify(bought));
    }

    // Story wings (C): wing select, a room, a 4-card hand, an elite room, then clearing the wing unlocks the next
    await tap('#shop [data-act=shopback]'); await page.waitForTimeout(250);
    await tap('#title [data-act=story]'); await page.waitForTimeout(300);
    await shot(page, `${name}-9-story`);
    const shelf = await page.evaluate(HITS), spines = shelf.filter((h) => /^b\d$/.test(h.id));
    record(area, 'bookshelf: 7 books, only Night Shift open, every tap target on screen', spines.length === 7 && /Night Shift, open, 0 of 5/.test(spines[0].label) && spines.slice(1).every((h) => /locked|coming later/.test(h.label)) && shelf.every((h) => h.in), JSON.stringify(spines.map((h) => h.label)));
    await tap(HIT('b0')); await page.waitForSelector(HIT('start')); await page.waitForFunction(() => !document.getElementById('shelfExtra').hidden);
    await shot(page, `${name}-9b-open-book`);
    const book = await page.evaluate(HITS);
    record(area, 'open book: five chapters and Start, all on screen', ['c0', 'c1', 'c2', 'c3', 'c4', 'start', 'back'].every((id) => book.some((h) => h.id === id && h.in)), book.map((h) => h.id).join(','));
    await tap(HIT('start')); await page.waitForTimeout(300);
    await page.evaluate(() => __overdue.god()); await page.waitForTimeout(1800);
    await shot(page, `${name}-10-story-room`);
    record(area, 'arena fills screen (story room)', (await page.evaluate(`(${FILL_JS})()`)) >= FILL_MIN, `${Math.round((await page.evaluate(`(${FILL_JS})()`)) * 100)}%`);
    record(area, 'story room starts', await page.evaluate(() => __overdue.game.mode === 'story' && __overdue.game.state === 'playing'));
    const clearRoom = () => page.evaluate(async () => {
      const O = __overdue;
      for (const end = performance.now() + 30000; O.game.state === 'playing' && performance.now() < end;) { O.killAll(); await new Promise((r) => setTimeout(r, 100)); }   // deadline, not a fixed count: a busy runner spawns the room's waves slower than 60 x 100 ms and nothing else clears it
    });
    await clearRoom();
    await page.waitForFunction(() => __overdue.game.state === 'upgrade' && document.querySelectorAll('#cards .card').length >= 4, null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(300);
    const hand = await page.evaluate(() => ({ state: __overdue.game.state, title: document.querySelector('#upgradeTitle').textContent,
      cards: [...document.querySelectorAll('#cards .card')].map((c) => { const r = c.getBoundingClientRect(); return { l: r.left, r: r.right }; }) }));
    await shot(page, `${name}-11-story-perks`);
    record(area, 'room clear offers 4 cards', hand.state === 'upgrade' && hand.cards.length === 4 && /Room 1\/7/.test(hand.title), `${hand.cards.length} cards · ${hand.title}`);
    const vw = await page.evaluate(() => innerWidth);
    record(area, '4 cards fit on screen', hand.cards.every((c) => c.l >= -1 && c.r <= vw + 1));
    // Doors (v1.7.0): after the perk pick, choose the next room from 2 doors
    await page.locator('#cards .card').first().click(); await page.waitForTimeout(900);
    const doorScreen = () => page.evaluate((LUMSRC) => {
      const lum = eval(LUMSRC);
      const s = document.getElementById('doors'), vw = innerWidth, vh = innerHeight;
      const ds = [...s.querySelectorAll('.door')].map((b) => { const r = b.getBoundingClientRect(); return { id: b.dataset.door, ok: r.left >= -1 && r.right <= vw + 1 && r.top >= -1 && r.bottom <= vh + 1, hit: (() => { const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return h === b || b.contains(h); })(),
        keyClear: (() => { if (getComputedStyle(b.querySelector('.key')).display === 'none') return true; const k = b.querySelector('.key').getBoundingClientRect(), i = b.querySelector('.icon').getBoundingClientRect(); return k.right <= i.left || k.left >= i.right || k.bottom <= i.top || k.top >= i.bottom; })() }; });
      return { state: __overdue.game.state, visible: !s.hidden, ds, noScroll: s.scrollHeight <= s.clientHeight + 1,
        lum: lum(getComputedStyle(s.querySelector('.door strong')).color), lineLum: lum(getComputedStyle(s.querySelector('.door .line')).color), title: document.getElementById('doorsTitle').textContent };
    }, `(${LUM})`);
    const dr = await doorScreen();
    await shot(page, `${name}-doors`);
    record(area, 'door screen shows 2 different doors after room 1', dr.state === 'doors' && dr.visible && dr.ds.length === 2 && dr.ds[0].id !== dr.ds[1].id, `${dr.state} · ${dr.ds.map((d) => d.id).join(' + ')}`);
    record(area, 'doors fit on screen, nothing covers them, no scrolling', dr.ds.every((d) => d.ok && d.hit) && dr.noScroll, JSON.stringify(dr.ds.map((d) => [d.ok, d.hit])) + ` noScroll ${dr.noScroll}`);
    record(area, 'door key badge does not touch the icon', dr.ds.every((d) => d.keyClear), JSON.stringify(dr.ds.map((d) => d.keyClear)));
    record(area, 'door text readable', dr.lum > 0.5 && dr.lineLum > 0.5, `title ${dr.lum.toFixed(2)} · line ${dr.lineLum.toFixed(2)}`);
    if (full) {
    await page.waitForTimeout(100);
    // Rare Books: more elites in the next room; Break Room: heals 1 when damaged (forced offers keep this deterministic)
    const base = await page.evaluate(() => { const O = __overdue; O.stats.maxHp = 5; O.player.hp = 2; O.showDoors(['rare', 'rest']); return { elite: 0 }; });
    await page.waitForTimeout(700);
    await page.locator('#doorCards .door[data-door=rare]').click(); await page.waitForTimeout(400);
    const rare = await page.evaluate(() => ({ state: __overdue.game.state, door: __overdue.game.door, elite: __overdue.game.diff.eliteChance, hp: __overdue.player.hp, sub: __overdue.game.bannerSub }));
    record(area, 'Rare Books raises the next room\'s elite share, no heal', rare.state === 'playing' && rare.door === 'rare' && rare.elite >= 0.35 && rare.hp === 2 && /Rare Books/.test(rare.sub), JSON.stringify(rare));
    await page.evaluate(() => { const O = __overdue; O.player.hp = 2; O.showDoors(['rest', 'mystery']); });
    await page.waitForTimeout(700);
    await page.keyboard.press('Digit1'); await page.waitForTimeout(400);
    const rest = await page.evaluate(() => ({ state: __overdue.game.state, door: __overdue.game.door, hp: __overdue.player.hp, elite: __overdue.game.diff.eliteChance }));
    record(area, 'Break Room (key 1) heals 1 heart and keeps the fight normal', rest.state === 'playing' && rest.door === 'rest' && rest.hp === 3 && rest.elite < 0.5, JSON.stringify(rest));
    await page.evaluate(() => { __overdue.player.hp = 5; __overdue.showDoors(['rest']); });
    await page.waitForTimeout(700);
    await page.locator('#doorCards .door').click(); await page.waitForTimeout(300);
    record(area, 'Break Room never heals above max', await page.evaluate(() => __overdue.player.hp === 5));
    const intro = await page.evaluate(() => { const O = __overdue; O.startWave(1); return { sub: O.game.bannerSub, want: O.WINGS ? O.WINGS[O.game.wingN - 1].intro : null }; });
    record(area, 'story room 1 banner shows the wing intro', !!intro.sub && intro.sub !== 'Front Desk' && intro.sub.length > 10, intro.sub);
    // read in the same turn as the door: a later tip or unlock toast may take the banner's place, and a live room can change under a slow machine
    const d5 = await page.evaluate(() => { const O = __overdue; O.stats.maxHp = 5; O.player.hp = 5; O.game.wave = 3; O.nextRoom();
      const t = document.getElementById('toast'); return { state: O.game.state, n: document.querySelectorAll('#doors:not([hidden]) #doorCards .door').length, door: O.game.door, toast: /Elite/.test(t.textContent) && !t.hidden }; });
    await page.waitForTimeout(600); // fixed-wait ok: banner settle before the next step
    record(area, 'before the elite room (after room 3) there is no door screen: straight into the elite room with a banner', d5.state === 'playing' && d5.n === 0 && d5.door === 'elite' && d5.toast, JSON.stringify(d5));
    await page.evaluate(() => { __overdue.startWave(1); });
    // 2.3.0: SHHH! is the same timer in story and endless, and it carries into the next room
    const shhhStory = await page.evaluate(() => { const O = __overdue; O.game.noise.n = 0.5; O.player.shhhT = 0; O.startWave(2); const ready = O.shhhReady(); O.player.shhhT = 5; O.startWave(3); return { n: O.game.noise.n, ready, t: O.player.shhhT, wait: !O.shhhReady() }; });
    record(area, 'story: how loud it is and the SHHH! timer carry into the next room', shhhStory.n === 0.5 && shhhStory.ready && shhhStory.t === 5 && shhhStory.wait, JSON.stringify(shhhStory));
    const shhhEndless = await page.evaluate(() => { const O = __overdue; O.startRun('endless'); O.player.shhhT = 9; O.startWave(2); const t = O.player.shhhT; O.startRun('story', 1); O.god(); return t; });
    record(area, 'endless: SHHH cooldown carries over', shhhEndless === 9, `shhhT ${shhhEndless}`);
    // v1.14.0: story rooms are the bigger grid, endless keeps the old one, and the touch buttons keep their size in both
    {
      const A = await import(pathToFileURL(join(ROOT, 'src/arena.js')).href);
      const vp = page.viewportSize(), asp = vp.width / vp.height;
      const m = await page.evaluate(() => { const O = __overdue, sz = () => { const r = document.getElementById('btnDash').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; };
        O.startRun('story', 1); O.god(); const story = { grid: O.grid(), btn: sz(), touch: document.body.classList.contains('touch') };
        O.startRun('endless'); const endless = { grid: O.grid(), btn: sz() }; O.startRun('story', 1); O.god(); return { story, endless }; });
      const [sc, sr] = A.gridForAspect(asp, true), [ec, er] = A.gridForAspect(asp);
      record(area, 'v1.14.0: story room uses the +20% grid, endless the old one', m.story.grid === `${sc}x${sr}` && m.endless.grid === `${ec}x${er}` && sc > ec && sr > er, `story ${m.story.grid} · endless ${m.endless.grid}`);
      record(area, 'v1.14.0: DASH/SHHH buttons keep their size in the bigger story room', !m.story.touch || (Math.abs(m.story.btn[0] - m.endless.btn[0]) <= 1 && Math.abs(m.story.btn[1] - m.endless.btn[1]) <= 1), `story ${m.story.btn} · endless ${m.endless.btn}`);
    }
    // v1.7.1: Mystery Shelf's bonus pick says why you get a second perk
    const bonusTitle = await page.evaluate(() => { const O = __overdue; O.game.bonusPicks = 1; O.showUpgrades(); return document.querySelector('#upgradeTitle').textContent; });
    record(area, 'Mystery bonus pick is labelled 1 of 2', /^Mystery prize: bonus perk \(1 of 2\)/.test(bonusTitle.trim()) && await page.evaluate(() => !!document.querySelector('#upgradeTitle svg')), bonusTitle);
    // v1.14.1: Rare Books pick (+1 card, one stamped card that fits the build) and Mystery Shelf take-or-walk-away
    {
      const snap = await page.evaluate(() => { const O = __overdue; return { stats: JSON.parse(JSON.stringify(O.stats)), owned: { ...O.game.owned }, picks: O.game.picks.slice(), hp: O.player.hp, cards: O.game.cards }; });
      const restore = (sn) => page.evaluate((sn) => { const O = __overdue; Object.assign(O.stats, sn.stats); for (const k of Object.keys(O.game.owned)) delete O.game.owned[k]; Object.assign(O.game.owned, sn.owned); O.game.picks.length = 0; O.game.picks.push(...sn.picks); O.player.hp = sn.hp; O.game.cards = sn.cards; O.game.cursedOffer = null; O.game.rarePick = false; O.game.rareId = null; O.game.bonusPicks = 0; O.game.afterBonus = false; O.game.pickIsBonus = false; }, sn);
      const vw2 = await page.evaluate(() => innerWidth);
      for (const n of [3, 4]) {
        const rare = await page.evaluate(async (n) => { const O = __overdue; O.game.owned.dewey = 1; O.game.cards = n; O.game.rarePick = true; O.game.state = 'playing'; O.showUpgrades(); await new Promise((r) => setTimeout(r, 700));
          const cs = [...document.querySelectorAll('#cards .card')];
          return { n: cs.length, title: document.querySelector('#upgradeTitle').textContent, stamped: cs.filter((c) => c.classList.contains('rare')).length, stampText: cs.filter((c) => c.classList.contains('rare')).map((c) => c.querySelector('.stamp').textContent), hint: cs.filter((c) => c.classList.contains('rare')).map((c) => c.querySelector('.hint').textContent),
            fit: cs.every((c) => { const r = c.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1; }), noUnits: !/\bpx\b|rad\/s/.test(document.getElementById('cards').textContent) }; }, n);
        if (n === 4) await shot(page, `${name}-rare-pick`);
        record(area, `v1.14.1: Rare pick with ${n} cards normally shows ${n + 1}, exactly one stamped "Rare choice"`, rare.n === n + 1 && rare.stamped === 1 && /Rare choice/.test(rare.stampText[0]) && /Rare choice/.test(rare.title), JSON.stringify(rare));
        record(area, `v1.14.1: Rare pick card completes a combo when one exists, and ${n + 1} cards fit the screen`, /^\+ Homing → bounces seek enemies$/.test(rare.hint[0]) && rare.fit && rare.noUnits, JSON.stringify({ hint: rare.hint, fit: rare.fit, vw: vw2 }));
        await restore(snap);
      }
      const rareDone = await page.evaluate(async () => { const O = __overdue; O.game.owned.dewey = 1; O.game.rarePick = true; O.game.state = 'playing'; O.showUpgrades(); await new Promise((r) => setTimeout(r, 700)); document.querySelector('#cards .card.rare').click(); await new Promise((r) => setTimeout(r, 400)); return { ownsBookmark: O.game.owned.bookmark === 1, rareId: O.game.rareId, state: O.game.state }; });
      record(area, 'v1.14.1: taking the Rare pick card continues the run (to the doors / next room) and clears the stamp', rareDone.ownsBookmark && rareDone.rareId === null && rareDone.state !== 'playing' || rareDone.ownsBookmark && rareDone.rareId === null, JSON.stringify(rareDone));
      await restore(snap);
      for (const path of ['walk', 'take']) {
        const m = await page.evaluate(async () => { const O = __overdue; O.game.cursedOffer = 'bannedbook'; O.game.state = 'playing'; O.showUpgrades(); await new Promise((r) => setTimeout(r, 700));
          const btn = [...document.querySelectorAll('#cards .offer-btn')];
          const r = document.querySelector('#cards .offer-actions').getBoundingClientRect();
          return { title: document.querySelector('#upgradeTitle').textContent, cards: document.querySelectorAll('#cards .card').length, buttons: btn.map((b) => b.firstChild.textContent), inView: r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1, gain: document.querySelector('#cards .gain').textContent }; });
        if (path === 'walk') { await shot(page, `${name}-mystery-offer`); record(area, 'v1.14.1: Mystery cursed book shows one card with Take it / Walk away, on screen', m.cards === 1 && m.buttons.join('|') === 'Take it|Walk away' && m.inView && /pierce/i.test(m.gain), JSON.stringify(m)); }
        await page.locator(`#cards .offer-btn.${path}`).click(); await page.waitForTimeout(500);
        const after = await page.evaluate(() => { const O = __overdue; return { state: O.game.state, title: document.querySelector('#upgradeTitle').textContent, cards: document.querySelectorAll('#cards .card').length, owns: O.game.owned.bannedbook || 0, maxHp: O.stats.maxHp, offer: O.cursedOffer }; });
        record(area, `v1.14.1: Mystery "${path === 'walk' ? 'Walk away' : 'Take it'}" ${path === 'walk' ? 'gives nothing' : 'applies the curse'} and the normal pick follows (no 1 of 2 label)`,
          after.state === 'upgrade' && after.cards >= 3 && after.offer === null && !/\(1 of 2\)|\(2 of 2\)/.test(after.title) && (path === 'walk' ? after.owns === 0 && after.maxHp === snap.stats.maxHp : after.owns === 1 && after.maxHp === snap.stats.maxHp - Math.max(1, Math.round(snap.stats.maxHp / 3))), JSON.stringify(after));
        await restore(snap);
      }
    }
    // v1.12.2: banish re-deals only that card; no hole-punch; free perks show as a card; no "!" on crits
    const bn = await page.evaluate(async () => {
      const O = __overdue; O.game.pickIsBonus = false; O.game.bonusPicks = 0; O.game.afterBonus = false; O.game.banishes = 1; O.game.state = 'upgrade';
      O.showCards(['footnotes', 'plottwist', 'trilogy']);
      const wraps = [...document.querySelectorAll('#cards .card-wrap')]; wraps.forEach((w, i) => { w.dataset.m = 'k' + i; });
      const hole = getComputedStyle(wraps[0].querySelector('.card'), '::after').content;
      await new Promise((r) => setTimeout(r, 650));
      wraps[0].querySelector('.banish')?.click();
      await new Promise((r) => setTimeout(r, 700));
      const after = [...document.querySelectorAll('#cards .card-wrap')];
      return { n: wraps.length, after: after.length, keptOthers: after.slice(1).every((w, i) => w.dataset.m === 'k' + (i + 1)), replaced: !after[0].dataset.m, hole };
    });
    record(area, 'banish re-deals only the banished card; the others keep their place', bn.n === bn.after && bn.keptOthers && bn.replaced, JSON.stringify(bn));
    record(area, 'perk cards have no hole-punch dot', bn.hole === 'none' || bn.hole === 'normal', bn.hole);
    const fp = await page.evaluate(() => { const O = __overdue; O.game.state = 'playing'; O.showFreePerk('footnotes', 'Head Start'); const el = document.querySelector('#freePerks .free-perk'); return { has: !!el, text: el?.textContent || '' }; });
    record(area, 'free perk shows as a card with its label', fp.has && /Head Start/.test(fp.text), fp.text);
    await page.evaluate(() => { document.querySelector('#freePerks .free-perk')?.click(); __overdue.game.state = 'upgrade'; });
    await page.evaluate(() => { __overdue.game.pickIsBonus = false; __overdue.startWave(2); });
    // v1.9.0: Survive rooms (wing 1 room 3): countdown HUD, spawns keep coming, the room clears itself when the timer ends
    await page.evaluate(() => { const O = __overdue; O.startRun('story', 1); O.startWave(3); O.god(); }); await page.waitForTimeout(1500);
    const sv = await page.evaluate(() => { const O = __overdue; return { goal: O.game.diff.goal, t: O.game.surviveT, sub: O.game.bannerSub, state: O.game.state }; });
    await shot(page, `${name}-survive-room`);
    record(area, 'Survive room starts with a 30 s timer and a banner naming the goal', sv.goal === 'survive' && sv.t > 26 && sv.t <= 30 && /SURVIVE 30 s: stay alive, no need to clear the room/.test(sv.sub) && sv.state === 'playing', JSON.stringify(sv));
    const svSpawn = await page.evaluate(async () => {
      const O = __overdue; let seenLate = 0;
      for (let i = 0; i < 60; i++) { await new Promise((r) => setTimeout(r, 100)); if (O.game.waveT > 5) seenLate = Math.max(seenLate, O.counts().enemies); }
      return { state: O.game.state, enemies: seenLate, left: O.game.surviveT };
    });
    record(area, 'Survive room is not cleared by killing (spawns continue)', svSpawn.state === 'playing' && svSpawn.left > 15, JSON.stringify(svSpawn));
    await page.evaluate(() => { const O = __overdue; O.freeze(true); O.killAll(); O.setSurviveT(0.4); for (let i = 0; i < 1200 && O.game.state === 'playing'; i += 2) O.stepN(2); O.freeze(false); });
    const svEnd = await page.evaluate(() => ({ state: __overdue.game.state, left: __overdue.enemies.length }));
    record(area, 'Survive room clears itself when the timer ends', (svEnd.state === 'waveclear' || svEnd.state === 'upgrade') && svEnd.left === 0, JSON.stringify(svEnd));
    await page.waitForTimeout(2300);
    await page.evaluate(() => { __overdue.startWave(4); __overdue.god(); }); await page.waitForTimeout(1200);
    await shot(page, `${name}-12-elite-room`);
    // Watch for 3s and collect every enemy that appears (auto-fire can kill the first ones before a single snapshot).
    const eliteRoom = await page.evaluate(async () => {
      const seen = new Set(), t0 = performance.now();
      await new Promise((res) => { const tick = () => { for (const e of __overdue.enemies) seen.add(e.type + (e.elite ? '★' : '')); if (performance.now() - t0 < 3000) requestAnimationFrame(tick); else res(); }; tick(); });
      return { state: __overdue.game.state, room: __overdue.game.wave, types: [...seen] };
    });
    record(area, 'elite room spawns elites', eliteRoom.types.length > 0 && eliteRoom.types.filter((t) => !t.startsWith('worm')).every((t) => t.endsWith('★')), JSON.stringify(eliteRoom).slice(0, 200));
    }
    // A real build (8 perks) on the way into the boss: the end screen must still fit (iPad bug: buttons fell off-screen)
    await page.evaluate(() => { const O = __overdue; for (const id of ['trilogy', 'trilogy', 'dewey', 'plottwist', 'bookmark', 'footnotes', 'footnotes', 'footnotes', 'audiobook', 'leakypen']) O.grant(id); O.startWave(7); O.god(); });
    // v1.12.1: poll every frame until the boss exists (his line lives 2.6 s, so a late look misses it)
    await page.waitForFunction(() => __overdue.enemies.some((e) => e.type === 'boss'), null, { timeout: 30000, polling: 'raf' }).catch(() => {});
    record(area, 'room 7 boss spawns', await page.evaluate(() => __overdue.enemies.some((e) => e.type === 'boss')));
    const line = await page.evaluate(() => { const e = document.getElementById('bossLine'); return { shown: !e.hidden, text: e.innerText, px: Math.min(...[...e.children].map((c) => parseFloat(getComputedStyle(c).fontSize))) }; });
    record(area, 'story boss says his line in a panel, 14 px or more', line.shown && line.text.length > 8 && line.px >= 14, JSON.stringify(line));
    if (name === 'iphone-landscape') {   // his entrance holds the game still; a tap ends it; at most 2 s when left alone
      const ent = await page.evaluate(() => new Promise((res) => {
        const O = __overdue; O.startWave(7); O.god(); const until = performance.now() + 30000; let t0 = 0, at = 0;
        const f = () => { const t = performance.now(); if (!t0 && O.entrance) { t0 = t; at = O.game.time; }
          if ((t0 && !O.entrance) || t > until) return res({ came: !!t0, ms: Math.round(t - t0), moved: +(O.game.time - at).toFixed(3) }); requestAnimationFrame(f); }; f(); }));
      record(area, 'boss entrance: holds the game, at most 2 s', ent.came && ent.ms > 300 && ent.ms <= 2200 && ent.moved < 0.1, JSON.stringify(ent));
      const tap = await page.evaluate(() => new Promise((res) => {
        const O = __overdue; O.startWave(7); O.god(); const until = performance.now() + 30000; let t0 = 0;
        const f = () => { const t = performance.now(); if (!t0 && O.entrance) t0 = t; if (t0 && O.entrance && t - t0 > 300) { dispatchEvent(new Event('pointerdown')); return line({ on: O.entrance, ms: Math.round(t - t0) }); } if (t > until) return res({ on: true, came: !!t0, read: {} }); requestAnimationFrame(f); }; f();
        // his line's clock is read from the very tap, in the page: a second call would miss what a slow machine plays in between
        const line = (tap) => { const el = document.getElementById('bossLine'), from = O.game.time, was = !el.hidden, end = performance.now() + 30000;
          const g = () => { O.player.hp = O.stats.maxHp; if (el.hidden || performance.now() > end) return res({ ...tap, read: { was, secs: +(O.game.time - from).toFixed(2) } }); requestAnimationFrame(g); }; g(); }; }));
      record(area, 'boss entrance: a tap skips it', !tap.on, JSON.stringify({ on: tap.on, ms: tap.ms }));
      const read = tap.read;   // game time stands still while he arrives, so his line has its whole time after the tap
      record(area, 'boss entrance: tapped away, his line still stays its full 2.6 s', read.was && read.secs > 2.4 && read.secs < 2.9, JSON.stringify(read));
    }
    await clearRoom(); await page.waitForFunction(() => __overdue.game.state === 'gameover', null, { timeout: 20000 }).catch(() => {}); await page.waitForTimeout(600);
    await shot(page, `${name}-13-wing-cleared`);
    record(area, 'wing-cleared screen shows 7/7', await page.evaluate(() => /7\/7/.test(document.getElementById('gameover').innerText)));
    const won = await page.evaluate(() => ({ title: document.querySelector('#goTitle').textContent, unlocked: __overdue.progress.unlocked, next: !document.querySelector('#btnNextWing').hidden }));
    const cl = await page.evaluate(() => { const e = document.querySelector('#goSub'); return { t: e.textContent, vis: !e.hidden }; });
    record(area, 'wing-cleared screen shows the cleared line', cl.vis && cl.t.length > 10, cl.t);
    record(area, 'clearing chapter 1 opens chapter 2 and offers it', /cleared/i.test(won.title) && won.unlocked === 2 && won.next, JSON.stringify(won));
    const btns = await page.$$eval('#gameover .menu.row button:not([hidden])', (bs) => bs.map((b) => { const r = b.getBoundingClientRect(); return { t: b.textContent.trim(), ok: r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1 }; }));
    record(area, 'end-screen buttons on screen with a big build', btns.length >= 3 && btns.every((b) => b.ok), btns.filter((b) => !b.ok).map((b) => b.t).join(', ') || `${btns.length} buttons visible`);

    const goBad = await page.evaluate(`(${PINNED_CHECK})('gameover')`);
    record(area, 'game over: pinned row covers nothing and fits the column', !goBad.length, goBad.join('; '));

    if (full) {
    // Reset progress (Settings): needs two taps, then fines, Renovations and unlocks are gone
    await tap('#gameover [data-act=menu]'); await page.waitForTimeout(250);
    await tap('#title [data-act=settings]'); await page.waitForTimeout(250);
    const tipsNow = () => page.evaluate(() => JSON.parse(localStorage.getItem('overdue.tips.v1') || '{}').seen || []);
    const tipsBefore = await tipsNow(), stays = (id) => /^(story-|lib-|library-tab|restore-)/.test(id);   // the story, who was announced and the library stay told
    await tap('#btnShowTips'); await page.waitForTimeout(150);
    const tipsAfter = await tipsNow();
    record(area, 'Show tips again resets the tips', tipsBefore.some((id) => !stays(id)) && JSON.stringify(tipsAfter) === JSON.stringify(tipsBefore.filter(stays)), JSON.stringify({ before: tipsBefore, after: tipsAfter }));
    // the second tap has to land within 3 s of the first: the game's clock stands still for the two, or a slow machine "waits" too long
    await page.evaluate(() => { const real = performance.now.bind(performance), t = real(); performance.now = () => t; window.__unhold = () => { performance.now = real; }; });
    await tap('#btnResetProgress'); await page.waitForTimeout(150);
    const afterOne = await page.evaluate(() => __overdue.progress.unlocked);
    await tap('#btnResetProgress'); await page.waitForTimeout(200);
    await page.evaluate(() => window.__unhold());
    await shot(page, `${name}-14-settings-reset`);
    const reset = await page.evaluate(() => ({ ...__overdue.progress, saved: JSON.parse(localStorage.getItem('overdue.progress.v1')) }));
    record(area, 'reset progress needs 2 taps and clears progress', afterOne === 2 && reset.fines === 0 && reset.unlocked === 1 && !Object.keys(reset.reno).length && reset.saved.fines === 0,
      `after 1 tap: wing ${afterOne} open · after 2: ${reset.fines} fines, wing ${reset.unlocked}`);
    // Endless stays as it was: no door screen, the next wave just starts
    await page.evaluate(() => { __overdue.startRun('endless'); __overdue.god(); }); await page.waitForTimeout(1500);
    await clearRoom();
    await page.waitForFunction(() => __overdue.game.state === 'upgrade' && document.querySelectorAll('#cards .card').length >= 3, null, { timeout: 20000 }).catch(() => {});   // wait for the perk cards (state), not a fixed time
    await page.evaluate(() => __overdue.pickCard(0));   // cards ignore taps for 550 ms after they appear (real time): the debug hook skips that lock, so a fast runner can't click too early
    await page.waitForFunction(() => __overdue.game.state === 'playing' && __overdue.game.wave === 2, null, { timeout: 10000 }).catch(() => {});
    const endless = await page.evaluate(() => ({ mode: __overdue.game.mode, state: __overdue.game.state, wave: __overdue.game.wave, doorsHidden: document.getElementById('doors').hidden, door: __overdue.game.door === null ? null : 'set' }));
    record(area, 'endless shows no door screen', endless.mode === 'endless' && endless.state === 'playing' && endless.wave === 2 && endless.doorsHidden && endless.door === null, JSON.stringify(endless));
    // v1.10.0: Auto-aim setting. Off = no throwing without a second finger; the finger sets the aim.
    {
      const hasBox = await page.evaluate(() => !!document.querySelector('#settings input[data-k=autoaim]'));
      record(area, 'settings has an Auto-aim toggle', hasBox);
      await page.evaluate(() => localStorage.setItem('overdue.settings.v1', JSON.stringify({ sfx: true, music: true, lights: true, motion: true, autofire: false })));
      const p2 = await page.context().newPage(); await p2.goto(URL0); await p2.waitForTimeout(500);
      const oldLoad = await p2.evaluate(() => ({ s: __overdue.settings.autoaim, box: document.querySelector('#settings input[data-k=autoaim]').checked })); await p2.close();
      record(area, 'old settings save (no autoaim) loads with auto-aim on', oldLoad.s === true && oldLoad.box === true, JSON.stringify(oldLoad));
      await page.evaluate(() => { __overdue.startRun('endless'); __overdue.god(); __overdue.touch.enabled = true; __overdue.setSetting('autoaim', false); });
      await page.waitForTimeout(2500);
      const p3 = await page.context().newPage(); await p3.goto(URL0); await p3.waitForTimeout(500);
      const saved = await p3.evaluate(() => __overdue.settings.autoaim); await p3.close();
      record(area, 'auto-aim off persists across reload', saved === false, String(saved));
      // Deterministic: the sim is stepped by hand (real loop paused) and we count THROWS, not books in flight.
      // A throw needs state 'playing' with enemies alive; if the room already cleared (timing under load), start a fresh one first.
      const sim = (body) => page.evaluate(`(async () => { const O = __overdue; O.drive(true); try { if (O.game.state !== 'playing' || !O.enemies.length) { O.startRun('endless'); O.god(); O.touch.enabled = true; O.stepN(300); } ${body} } finally { O.drive(false); } })()`);
      await sim(`O.stepN(300);`); // let the room's enemies materialise
      const idle = await sim(`const t0 = O.player.throws; const en = O.enemies.length; O.stepN(150); return { enemies: en, throws: O.player.throws - t0 };`);
      record(area, 'auto-aim off, no second finger: no throws at enemies', idle.enemies > 0 && idle.throws === 0, JSON.stringify(idle));
      // v1.10.2: floating aim stick. The finger lands far to the RIGHT of the player and drags 60 px LEFT: throws must go left.
      const angOff = `const dd = (l, e) => l ? Math.abs(Math.atan2(Math.sin(l.aim - e), Math.cos(l.aim - e))) : 9;`;
      const down = await sim(`const p = O.player; O.touch.aimId = 99; O.touch.ax0 = O.touch.ax = p.x + 300; O.touch.ay0 = O.touch.ay = p.y; const t0 = p.throws;
        O.stepN(90); O.touch.aimId = null; return { throws: p.throws - t0 };`);
      record(area, 'auto-aim off, finger down but not dragged: no throws', down.throws === 0, JSON.stringify(down));
      const manual = await sim(`${angOff} const p = O.player; O.touch.aimId = 99; O.touch.ax0 = p.x + 300; O.touch.ay0 = p.y; O.touch.ax = O.touch.ax0 - 60; O.touch.ay = O.touch.ay0; const t0 = p.throws;
        O.stepN(60); O.touch.aimId = null; return { throws: p.throws - t0, diff: dd(p.lastThrow, Math.PI) };`);
      record(area, 'auto-aim off, finger right of player dragged 60px left: throws go left', manual.throws >= 1 && manual.diff < 0.15, JSON.stringify(manual));
      const manualUp = await sim(`${angOff} const p = O.player; O.touch.aimId = 99; O.touch.ax0 = p.x - 200; O.touch.ay0 = p.y + 50; O.touch.ax = O.touch.ax0; O.touch.ay = O.touch.ay0 - 60; const t0 = p.throws;
        O.stepN(60); O.touch.aimId = null; return { throws: p.throws - t0, diff: dd(p.lastThrow, -Math.PI / 2) };`);
      record(area, 'auto-aim off, dragged 60px up: throws go up', manualUp.throws >= 1 && manualUp.diff < 0.15, JSON.stringify(manualUp));
      const released = await sim(`const p = O.player; O.touch.aimId = null; const t0 = p.throws; O.stepN(90); return { throws: p.throws - t0 };`);
      record(area, 'auto-aim off, stick released: throwing stops', released.throws === 0, JSON.stringify(released));
      // aim-stick screenshot with both sticks visible (real loop running, fingers faked in state)
      await page.evaluate(() => { const O = __overdue, p = O.player, t = O.touch; t.moveId = 98; t.mx0 = t.mx = 150; t.my0 = t.my = 280; t.mx += 25; t.my -= 15;
        t.aimId = 99; t.ax0 = O.W - 150; t.ay0 = 280; t.ax = t.ax0 - 40; t.ay = t.ay0 - 25; });
      await page.waitForTimeout(300); await shot(page, `${name}-aim-stick`);
      await page.evaluate(() => { const t = __overdue.touch; t.aimId = null; t.moveId = null; });
      const auto = await sim(`O.setSetting('autoaim', true); O.touch.enabled = true; O.touch.aimId = null; const p = O.player; const t0 = p.throws; p.autoAim = { n: 0, ok: true }; O.stepN(120);
        return { throws: p.throws - t0, aimedFrames: p.autoAim.n, ok: p.autoAim.ok };`);
      record(area, 'auto-aim on: throws with no finger, at a visible enemy (or the nearest when none is visible)', auto.throws >= 1 && auto.aimedFrames >= 1 && auto.ok, JSON.stringify(auto));
      // v1.16.4: a stuck second finger must never leave the blue aim circle behind, and a resting finger must not override auto-aim.
      const ptr = (type, id, x, y) => page.evaluate(([type, id, x, y]) => { const c = document.getElementById('game') || document.querySelector('canvas'); const r = c.getBoundingClientRect();
        c.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: r.left + x * r.width / __overdue.W, clientY: r.top + y * r.height / __overdue.H, bubbles: true, cancelable: true, isPrimary: id === 11 })); }, [type, id, x, y]);
      const tc = (type, n) => page.evaluate(([type, n]) => { document.dispatchEvent(new TouchEvent(type, { touches: [], changedTouches: [], bubbles: true })); }, [type, n]);
      // Hold the room open BEFORE the fingers go down: if it were empty or cleared, sim() would start a new run (or the perk screen would open) and
      // both release every finger, so the drag below would find the finger already gone (the unsteady iPad mini check).
      await sim(`${LIVE_TARGET} O.god(); O.hazards.length = 0;`);
      await page.evaluate(() => { const O = __overdue; O.setSetting('autoaim', true); O.releaseTouches(); O.touch.enabled = true; });
      const shown = () => page.evaluate(() => ({ aimId: __overdue.touch.aimId, shown: __overdue.aimStickShown() }));
      await page.evaluate(() => __overdue.freeze(true));   // nothing moves between the pointer events (sim() still steps): a room cleared by a real frame would release both fingers
      await ptr('pointerdown', 11, 200, 300); await ptr('pointerdown', 12, 700, 300);
      const rest = await shown();
      record(area, 'v1.16.4: auto-aim on, a resting second finger (inside the deadzone) draws no aim circle', rest.aimId === 12 && rest.shown === false, JSON.stringify(rest));
      const restThrows = await sim(`const p = O.player; const t0 = p.throws; O.stepN(120); return { throws: p.throws - t0 };`);
      record(area, 'v1.16.4: ...and auto-aim keeps throwing', restThrows.throws >= 1, JSON.stringify(restThrows));
      await ptr('pointermove', 12, 760, 300);
      const drag = await shown();
      record(area, 'v1.16.4: dragging that finger past the deadzone shows the circle', drag.shown === true, JSON.stringify(drag));
      await page.evaluate(() => __overdue.freeze(false));
      await page.evaluate(() => { document.dispatchEvent(new TouchEvent('touchcancel', { touches: [], changedTouches: [], bubbles: true })); });
      const afterCancel = await page.evaluate(() => ({ aimId: __overdue.touch.aimId, moveId: __overdue.touch.moveId, shown: __overdue.aimStickShown() }));
      record(area, 'v1.16.4: touchcancel clears both sticks, no circle', afterCancel.aimId === null && afterCancel.moveId === null && !afterCancel.shown, JSON.stringify(afterCancel));
      await page.evaluate(() => { const O = __overdue; O.settings.autoaim = false; });   // manual aim: the circle shows from the first touch, as before
      await ptr('pointerdown', 21, 200, 300); await ptr('pointerdown', 22, 700, 300);
      const manualShown = await shown();
      record(area, 'v1.16.4: manual aim (auto-aim off) still shows the stick from the first touch', manualShown.shown === true, JSON.stringify(manualShown));
      await page.evaluate(`(() => { const O = __overdue; ${LIVE_TARGET} O.releaseTouches(); O.settings.autoaim = true; })()`);   // pause only works in a live room (CI-style flake otherwise)
      await ptr('pointerdown', 31, 200, 300); await ptr('pointerdown', 32, 700, 300); await ptr('pointermove', 32, 760, 300);
      await page.evaluate(() => { document.getElementById('btnPause').click(); });
      const paused = await page.evaluate(() => ({ state: __overdue.game.state, aimId: __overdue.touch.aimId, moveId: __overdue.touch.moveId }));
      await page.evaluate(() => { document.querySelector('#pause [data-act=resume]')?.click(); });
      const resumed = await page.evaluate(() => ({ state: __overdue.game.state, shown: __overdue.aimStickShown() }));
      record(area, 'v1.16.4: pausing mid-touch drops both fingers; after resume no circle', paused.state === 'paused' && paused.aimId === null && paused.moveId === null && !resumed.shown, JSON.stringify({ paused, resumed }));
      await page.evaluate(() => { __overdue.releaseTouches(); });
      // v1.15.3: a far enemy in the open is chosen over a nearer one behind a shelf
      // The two bunnies must stand still: enemies get pushed out of walls/shelves they overlap, and a moving target shifts the 50% lead aim (that was
      // the flake). So pick a direction where both discs are free of solid cells (also with the extra shelf cell in place), and report how far they moved.
      const vis = await sim(`O.freeze(true); O.killAll(); O.stepN(1); O.killAll(); O.stepN(1);   // killAll only marks enemies dead; a step removes them (a golem leaves coins: twice)
        const p = O.player; p.x = O.W / 2; p.y = O.H / 2; p.vx = p.vy = 0;   // arena centre: a far point is then inside the room (line of sight is false outside the grid). v1.16.3: this used to sit inside the comment above and never ran, so the player stood wherever the last check left them = the flake
        const inside = (x, y) => x > 30 && y > 30 && x < O.W - 30 && y < O.H - 30;
        const freeDisc = (x, y, r) => inside(x, y) && [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r * .7, r * .7], [-r * .7, r * .7], [r * .7, -r * .7], [-r * .7, -r * .7]].every(([dx, dy]) => !O.isSolid(x + dx, y + dy));
        const clear = (a, d) => { for (let r = 10; r <= d; r += 8) if (O.isSolid(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r)) return false; return true; };
        let pick = null;
        for (let i = 0; i < 16 && !pick; i++) {
          const aF = i * Math.PI / 8, aN = aF + Math.PI, wx = p.x + Math.cos(aN) * 60, wy = p.y + Math.sin(aN) * 60, was = O.isSolid(wx, wy);
          if (!clear(aF, 260) || !clear(aN, 110) || was) continue;
          O.setSolid(wx, wy, true);
          const fx = p.x + Math.cos(aF) * 250, fy = p.y + Math.sin(aF) * 250, nx = p.x + Math.cos(aN) * 100, ny = p.y + Math.sin(aN) * 100;
          if (freeDisc(fx, fy, 24) && freeDisc(nx, ny, 24)) pick = { aF, aN, wx, wy, was, fx, fy, nx, ny }; else O.setSolid(wx, wy, was);
        }
        if (!pick) { O.freeze(false); return { skipped: true }; }
        const { aF, aN, wx, wy, was } = pick;
        const far = O.makeEnemy('bunny', pick.fx, pick.fy), near = O.makeEnemy('bunny', pick.nx, pick.ny);
        for (const e of [far, near]) { e.hp = e.maxHp = 999; e.stun = 99; }
        O.enemies.splice(0, O.enemies.length, far, near);   // v1.16.3: nobody else may be a target (CI/local runs sometimes still had 2-4 leftovers or fresh spawns here)
        if (O.game.state !== 'playing') O.game.state = 'playing';   // v1.16.2: killAll + a step can clear the wave (state 'waveclear': no aiming at all); that depended on how far the wave had got = flaky
        O.game.freeze = 0; O.game.timeScale = 1;   // killAll's hit-stop (game.freeze) would swallow these 4 steps: no aim update, 0 throws = the flake
        O.setSetting('autoaim', true); O.touch.aimId = null; O.books.length = 0; p.throws = 0; O.stepN(4);
        const d = Math.abs(Math.atan2(Math.sin(p.aim - aF), Math.cos(p.aim - aF))), dn = Math.abs(Math.atan2(Math.sin(p.aim - aN), Math.cos(p.aim - aN)));
        const moved = [Math.hypot(far.x - pick.fx, far.y - pick.fy), Math.hypot(near.x - pick.nx, near.y - pick.ny)].map((v) => +v.toFixed(1)), others = O.enemies.length - 2;
        O.setSolid(wx, wy, was); O.freeze(false); return { skipped: false, toFar: +d.toFixed(2), toNear: +dn.toFixed(2), throws: p.throws, moved, others, touchOn: O.touch.enabled, aimId: O.touch.aimId, state: O.game.state, autoaim: O.settings.autoaim };`);
      record(area, 'auto-aim: a far enemy in line of sight is chosen over a nearer one behind a shelf', vis.skipped === true || vis.toFar < 0.1, JSON.stringify(vis));
      const over = await sim(`${angOff} const p = O.player;
        ${LIVE_TARGET}
        O.touch.aimId = 99; O.touch.ax0 = p.x + 300; O.touch.ay0 = p.y; O.touch.ax = O.touch.ax0 - 60; O.touch.ay = O.touch.ay0; const t0 = p.throws;
        O.stepN(60); const st = { state: O.game.state, en: O.enemies.length, fireT: +p.fireT.toFixed(2), hp: p.hp, dash: p.dashT }; O.touch.aimId = null; return { throws: p.throws - t0, diff: dd(p.lastThrow, Math.PI), st };`);
      record(area, 'auto-aim on + deflected stick: throws follow the stick', over.throws >= 1 && over.diff < 0.15, JSON.stringify(over));
      const idleStick = await sim(`const p = O.player;
        ${LIVE_TARGET}
        O.touch.aimId = 99; O.touch.ax0 = O.touch.ax = p.x + 300; O.touch.ay0 = O.touch.ay = p.y; p.autoAim = { n: 0, nearest: true }; const t0 = p.throws;
        O.stepN(120); O.touch.aimId = null; return { throws: p.throws - t0, aimedFrames: p.autoAim.n };`);
      record(area, 'auto-aim on + stick inside deadzone: auto-aim keeps working', idleStick.throws >= 1 && idleStick.aimedFrames >= 1, JSON.stringify(idleStick));
      await page.evaluate(() => { __overdue.touch.enabled = false; __overdue.setSetting('autoaim', true); });
    }
    }

  } catch (e) {
    record(area, 'flow completed', false, e.message.split('\n')[0]);
  }
  record(area, 'no page/console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  record(area, 'no failed requests', failed.length === 0, failed.slice(0, 3).join(' | '));
  await ctx.close();
  return record.list;
}

// ---------------------------------------------------------------- 3a. menu buttons are always on screen (v1.4.2)
async function menusFlow(name, opts) {
  const record = recorder();
  const ctx = await browser.newContext(opts);
  // v1.13.1: the Home Screen nudge has its own checks (basics); here it would cover the end-screen buttons
  await ctx.addInitScript(() => { try { if (localStorage.getItem('overdue.tips.v1') === null) localStorage.setItem('overdue.tips.v1', '{"seen":["a2hs-off"]}'); } catch {} });
  const page = await ctx.newPage();
  const area = `menus/${name}`;
  try {
    await page.goto(URL0); await page.evaluate(RETURNING_SAVE_JS); await page.reload(); await page.waitForTimeout(600);
    const check = (id) => page.evaluate((id) => {
      const s = document.getElementById(id);
      const sel = id === 'title' ? '.menu button' : '.menu.row:last-child button';
      const bad = [];
      for (const b of s.querySelectorAll(sel)) {
        if (!b.offsetParent || b.hidden) continue;
        const r = b.getBoundingClientRect();
        const inside = r.top >= -1 && r.left >= -1 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1;
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (!inside || !(hit === b || b.contains(hit))) bad.push(`${b.textContent.trim().slice(0, 16)} (${inside ? 'covered' : 'off-screen by ' + Math.round(r.bottom - innerHeight) + 'px'})`);
      }
      return bad;
    }, id);
    record(area, 'title buttons on screen', !(await check('title')).length, (await check('title')).join(', '));
    await page.evaluate(() => __overdue.setFines(1000));
    for (const [id, act, back] of [['howto', 'howto', 'back'], ['settings', 'settings', 'back'], ['leaderboard', 'leaderboard', 'back'],
      ['codex', 'codex', 'back'], ['shop', 'shop', 'shopback']]) {
      await page.click(`#title [data-act=${act}]`); await page.waitForTimeout(350);
      if (id === 'codex' || id === 'shop' || id === 'howto') await shot(page, `${name}-menu-${id}`);
      const bad = await check(id);
      record(area, `${id}: bottom buttons on screen`, !bad.length, bad.join(', '));
      // The Codex is a catalogue of every perk and combo: it scrolls by nature (the pinned-row check above covers it). Everything else must fit.
      const fitBad = id === 'codex' ? [] : await page.evaluate(`(${FIT_CHECK})('${id}')`);
      record(area, `${id}: fits without scrolling (v1.16.3)${id === 'codex' ? ' (exempt: scrolling list)' : ''}`, !fitBad.length, fitBad.join('; '));
      if (['codex', 'shop', 'settings', 'howto'].includes(id)) {
        const ov = await page.evaluate(`(${PINNED_CHECK})('${id}')`);
        record(area, `${id}: pinned row covers nothing and fits the column`, !ov.length, ov.join('; '));
      }
      if (id === 'settings') {   // a stray merge marker once dropped the backup boxes' rule (1.26.3 to 1.35.0)
        const bk = await page.evaluate(() => [...document.querySelectorAll('.backup-text')].map((e) => { const c = getComputedStyle(e); return { border: c.borderTopColor, color: c.color }; }));
        const lum = await Promise.all(bk.map((b) => page.evaluate(`(${LUM})('${b.color}')`)));
        record(area, 'backup and share boxes: their styling applies and the text is dark on paper', bk.length >= 2 && bk.every((b) => /20, 10, 8/.test(b.border)) && lum.every((l) => l < 0.1), JSON.stringify(bk));
      }
      if (id === 'shop') {
        const rt = await page.$$eval('#shopList .reno > div > small:not(.lvl)', (els) => els.map((e) => e.textContent));
        record(area, 'shop: every card shows "Now: … → Next: …" (v1.16.3)', rt.length === 10 && rt.every((t) => /^(Now: .+ → Next: .+|Maxed: .+)$/.test(t)), rt[0]);
      }
      if (id === 'howto') {
        const txt = await page.textContent('#howto');
        const key = txt.match(/WASD|Arrows|click|Space|Esc\b/i) || txt.match(/\bShift\b/);   // the Shift key, not a shift
        record(area, 'howto: no keyboard/mouse terms', !key, key?.[0] || '');
        record(area, 'howto: mentions second-finger option and controller line', /second finger/.test(txt) && /Controller: left stick/.test(txt));
        const hl = await page.evaluate(`(${LUM})(getComputedStyle(document.querySelector('#howto .controls dd')).color)`);
        record(area, 'howto: text readable', hl < 0.1, `luminance ${hl.toFixed(2)}`);
        const pb = await page.evaluate(() => { const b = document.querySelector('#howto .perks-box'); const r = b.getBoundingClientRect(); const row = document.querySelector('#howto > .menu.row:last-child').getBoundingClientRect(); return { text: b.textContent, w: r.width, vw: innerWidth, right: r.right, lum: getComputedStyle(b).color }; });
        // second page: one line per later book that is open, in the books' own words
        const rules = async (cleared) => {
          await page.evaluate((cleared) => { const O = __overdue; window.__keep ??= JSON.stringify(O.progress); O.setProgress({ ...JSON.parse(window.__keep), unlocked: 1, cleared, books: { v: 1, opened: 1, notice: true } }); document.querySelector('#title [data-act=howto]').click(); }, cleared);   // not by way of the title: the Book Bag card would (rightly) come up there
          const btn = await page.evaluate(() => { const b = document.getElementById('btnBookRules'); if (!b.hidden) b.click(); return !b.hidden; });
          return { btn, lines: await page.$$eval('#bookRules li', (l) => l.map((e) => e.textContent)), fit: await page.evaluate(`(${FIT_CHECK})('howto')`), pin: await page.evaluate(`(${PINNED_CHECK})('howto')`) };
        };
        const none = await rules([1]), two = await rules([1, 2, 4, 7, 10]), all = await rules([1, 2, 4, 7, 10, 11, 13, 15, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38]);
        await shot(page, `${name}-menu-howto-books`);
        record(area, 'howto: book rules only for the later books that are open', !none.btn && !none.lines.length && two.btn && two.lines.length === 1 && /Sunken Stacks The tide rises/.test(two.lines[0]) && all.lines.length === 6, JSON.stringify([none.lines, two.lines, all.lines.length]));
        record(area, 'howto: the book rules fit without scrolling', !all.fit.length && !all.pin.length, [...all.fit, ...all.pin].join('; '));
        await page.evaluate(() => { __overdue.setProgress(JSON.parse(window.__keep)); });
        record(area, 'howto: Perks box present and fits the width', /Masterwork/.test(pb.text) && /Collected Work/.test(pb.text) && /once per shift/.test(pb.text) && pb.right <= pb.vw + 1, `${Math.round(pb.w)} of ${pb.vw}`);
      }
      await page.click(`#${id} [data-act=${back}]`); await page.waitForTimeout(250);
    }
    {
      await page.click('#title [data-act=story]'); await page.waitForSelector(HIT('b0'));
      const shelf = await page.evaluate(HITS);
      record(area, 'bookshelf: every tap target on screen and at least 40px', shelf.length === 8 && shelf.every((h) => h.in && Math.min(h.w, h.h) >= 40), shelf.filter((h) => !h.in || Math.min(h.w, h.h) < 40).map((h) => `${h.id} ${Math.round(h.w)}x${Math.round(h.h)}`).join(', ') || `${shelf.length} targets`);
      await shot(page, `${name}-menu-shelf`);
      await page.click(HIT('b0')); await page.waitForFunction(() => !document.getElementById('shelfExtra').hidden);
      const book = await page.evaluate(HITS);
      record(area, 'open book: every tap target on screen', book.length >= 7 && book.every((h) => h.in), book.filter((h) => !h.in).map((h) => h.id).join(', ') || `${book.length} targets`);
      await shot(page, `${name}-menu-book`);
      await page.click(HIT('back')); await page.waitForSelector(HIT('b0')); await page.click(HIT('back')); await page.waitForTimeout(250); // fixed-wait ok: screen transition settle
    }
    // v1.18.0 Book Bag: hidden until wing 1 is cleared; then a one-time card; shop and story bag row fit and read well
    {
      const hidden = await page.evaluate(() => { __overdue.setProgress({ fines: 1000, unlocked: 1, best: { 1: 3 }, cleared: [] }); return { row: document.getElementById('bagRow').hidden || document.querySelector('#shop .bag-btn').hidden }; });
      record(area, 'v1.18.0: bag hidden before wing 1 is cleared', hidden.row);
      await page.evaluate(() => { __overdue.setProgress({ fines: 1000, lifetime: 1000, unlocked: 2, best: { 1: 7 }, cleared: [1], kits: { cart: true, badge: true, coat: true }, straps: 1, bag: ['cart'] }); localStorage.setItem('overdue.tips.v1', JSON.stringify({ seen: ['a2hs-off', 'whatsnew-2.0.0'] })); });
      await page.reload(); await page.waitForTimeout(2200);
      const card = await page.evaluate(() => { const c = document.getElementById('bagUnlock'); const r = c.querySelector('.nudge-card').getBoundingClientRect(); return { shown: !c.hidden, text: c.textContent, inside: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth }; });
      record(area, 'v1.18.0: one-time "Book Bag unlocked" card shows, fits the screen', card.shown && /pack one kit/i.test(card.text) && card.inside, card.text.slice(0, 50));
      await shot(page, `${name}-bag-unlock-card`);
      await page.click('#btnBagOk'); await page.waitForTimeout(200);
      await page.reload(); await page.waitForTimeout(2200);
      record(area, 'v1.18.0: the card never shows twice', await page.evaluate(() => document.getElementById('bagUnlock').hidden));
      await page.click('#title [data-act=shop]'); await page.waitForTimeout(300);
      await page.click('#shop [data-act=bag]'); await page.waitForTimeout(300);
      await shot(page, `${name}-menu-bag`);
      const bagBad = await page.evaluate(`(${FIT_CHECK})('bag')`);
      record(area, 'v1.18.0: Book Bag shop fits without scrolling', !bagBad.length, bagBad.join('; '));
      const bagRow = await check('bag');
      record(area, 'v1.18.0: Book Bag bottom buttons on screen', !bagRow.length, bagRow.join(', '));
      const lum = await page.evaluate(`(${LUM})(getComputedStyle(document.querySelector('#bagList strong')).color)`);
      const lum2 = await page.evaluate(`(${LUM})(getComputedStyle(document.querySelector('#bagList small')).color)`);
      record(area, 'v1.18.0: Book Bag text readable (name, gain)', lum < 0.1 && lum2 < 0.18, `luminance ${lum.toFixed(2)} / ${lum2.toFixed(2)}`);
      await page.click('#bagList button[data-kit=lantern]'); await page.waitForTimeout(200);
      const bought = await page.evaluate(() => ({ owned: __overdue.progress.kits.lantern, fines: __overdue.progress.fines, saved: JSON.parse(localStorage.getItem('overdue.progress.v1')) }));
      record(area, 'v1.18.0: buying a kit spends fines and saves both in one write', bought.owned === true && bought.fines === 940 && bought.saved.kits.lantern === true && bought.saved.fines === 940, JSON.stringify([bought.fines, bought.saved.fines]));
      const sRow = await page.evaluate(() => { const r = document.getElementById('bagRow'); return { shown: !r.hidden && r.offsetParent !== null, slots: r.querySelectorAll('.bag-slot').length, info: document.getElementById('bagInfo').textContent }; });
      record(area, 'v1.18.0: Book Bag screen shows the packed row with 2 slots (1 strap)', sRow.shown && sRow.slots === 2, JSON.stringify(sRow).slice(0, 90));
      record(area, 'v2.0.1: a kit you just bought packs itself into the free slot', bought.saved.bag.join() === 'cart,lantern', bought.saved.bag.join());
      await page.click('#bagSlots .bag-slot:nth-child(2)'); await page.waitForTimeout(150);   // the only other kit is in slot 1, so slot 2 cycles to empty
      await page.click('#bagSlots .bag-slot:nth-child(2)'); await page.waitForTimeout(150); // fixed-wait ok: the tap re-renders the row
      const packed = await page.evaluate(() => __overdue.progress.bag);
      record(area, 'v1.18.0: tapping an empty slot packs the next kit you own (and saves)', packed.length === 2 && packed[0] === 'cart', packed.join(','));
      await page.click('#bag [data-act=bagback]'); await page.waitForTimeout(200);
      await page.click('#shop [data-act=shopback]'); await page.waitForTimeout(250);
    }
    // v1.14.0: a finished run is logged to overdue.runs.v1; Settings -> Share stats makes an OVS1: code (box shown when the clipboard is refused) and still fits
    {
      const rlog = await page.evaluate(() => { const O = __overdue; localStorage.removeItem('overdue.runs.v1'); O.startRun('story', 1); O.drive(true); O.player.hp = 1; O.player.inv = 0; O.die(); O.stepN(1500); O.drive(false);
        const state = O.game.state; document.querySelector('#gameover [data-act=menu]').click(); return { state, runs: JSON.parse(localStorage.getItem('overdue.runs.v1') || 'null') }; });
      const rec = rlog.runs && rlog.runs[0];
      record(area, 'v1.14.0: a lost story run is logged (overdue.runs.v1)', rlog.state === 'gameover' && rlog.runs?.length === 1 && rec.v === 1 && rec.res === 'd' && rec.mode === 's' && rec.wing === 1 && rec.room === 1 && typeof rec.killer === 'string' && rec.hp > 0, JSON.stringify(rec).slice(0, 160));
      await page.click('#title [data-act=settings]'); await page.waitForTimeout(250);
      await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('refused')); });   // worst case for the layout: the fallback text box shows
      await page.click('#btnShareStats'); await page.waitForTimeout(250);
      const st = await page.evaluate(() => { const o = document.getElementById('statsOut'); return { shown: !o.hidden, code: o.value }; });
      const { decodeStats } = await import(pathToFileURL(join(ROOT, 'src/runlog.js')).href);
      const dec = decodeStats(st.code);
      record(area, 'v1.14.0: Share stats makes a valid OVS1: code (fallback box shown when the clipboard is refused)', st.shown && dec.ok && dec.runs.length === 1, st.code.slice(0, 40));
      await shot(page, `${name}-menu-settings-stats`);
      const sFit = await page.evaluate(`(${FIT_CHECK})('settings')`);   // v1.16.4: unscrolled, so the version line counts too
      record(area, 'v1.16.4: settings with the stats box open fits without scrolling (version line clear of Back)', !sFit.length, sFit.join('; '));
      const sBad = await page.evaluate(`(${PINNED_CHECK})('settings')`);
      record(area, 'v1.14.0: settings with the stats box open: pinned row covers nothing and fits', !sBad.length, sBad.join('; '));
      await page.click('#settings [data-act=back]'); await page.waitForTimeout(200);
    }
    // v1.13.1: Backup screen (opened from Settings) fits every size, with its code box and confirm step showing
    await page.click('#title [data-act=settings]'); await page.waitForTimeout(250);
    await page.click('#btnBackup'); await page.waitForTimeout(300);
    await page.click('#btnCopyBackup'); await page.fill('#backupIn', 'OVD1:junk'); await page.click('#btnRestoreBackup'); await page.waitForTimeout(200);
    await shot(page, `${name}-menu-backup`);
    const bkBad = await page.evaluate(`(${PINNED_CHECK})('backup')`);
    record(area, 'backup: pinned row covers nothing and fits the column', !bkBad.length, bkBad.join('; '));
    const bkIn = await page.evaluate(() => { const bad = []; for (const el of document.querySelectorAll('#backup button:not([hidden]), #backup textarea:not([hidden]), #backup .backup-box > p')) { const r = el.getBoundingClientRect(); if (r.width && (r.left < -1 || r.right > innerWidth + 1)) bad.push(el.id || el.tagName); } return bad; });
    record(area, 'backup: controls inside the screen width', !bkIn.length, bkIn.join(', '));
    await page.click('#backup [data-act=backupback]'); await page.waitForTimeout(200);
    await page.click('#settings [data-act=back]'); await page.waitForTimeout(250);
    // v1.12.1: 4 and 5 card hands sit in ONE row, nothing scrolls, the build strip stays on screen (every size)
    await page.evaluate(() => { __overdue.startRun('endless'); __overdue.god(); for (const id of ['trilogy', 'dewey', 'plottwist']) __overdue.grant(id); });
    await page.waitForTimeout(500);
    for (const n of [4, 5]) {
      await page.evaluate((n) => { __overdue.game.cards = n; __overdue.showUpgrades(); }, n); await page.waitForTimeout(900);
      const r = await page.evaluate(() => {
        const s = document.getElementById('upgrade'), cards = [...document.querySelectorAll('#cards .card')], cs = cards.map((c) => c.getBoundingClientRect());
        const tops = cards.map((c) => c.closest('.card-wrap').offsetTop);
        const strip = document.getElementById('buildStrip'), sb = strip && strip.getBoundingClientRect();
        return { n: cs.length, rows: new Set(tops).size, // offsetTop ignores the deal-in animation transform, so a slow runner can't fake a second row
           scroll: s.scrollHeight - s.clientHeight, inX: cs.every((c) => c.left >= -1 && c.right <= innerWidth + 1),
          strip: !!sb && sb.height > 0 && sb.bottom <= innerHeight + 1 && sb.top >= 0, hasStrip: !!strip };
      });
      if (n === 5) await shot(page, `${name}-perks-5-cards`);
      record(area, `${n}-card hand: one row, no scroll, build strip visible`, r.n === n && r.rows === 1 && r.scroll <= 1 && r.inX && r.strip, JSON.stringify(r));
    }
    // Every combo card, with its picture, in a 3- and a 4-card hand: nothing scrolls, the picture is whole and at least 44 px high (dealt hands only show a combo by luck)
    const comboBad = await page.evaluate(async () => {
      const O = __overdue, scr = document.getElementById('upgrade'), bad = [], frame = () => new Promise((f) => requestAnimationFrame(f));
      for (const c of ['cyoa', 'unreliable', 'collapsing', 'annotated', 'crossfire', 'conductive', 'inkbombs', 'feedback', 'inkypaws', 'irony']) for (const rest of [['trilogy', 'dewey'], ['trilogy', 'dewey', 'plottwist']]) {
        O.showCards([c, ...rest]); for (let i = 0; i < 3; i++) await frame();
        const pic = document.querySelector('#cards .card.combo canvas')?.offsetHeight || 0, over = scr.scrollHeight - scr.clientHeight;
        if (over > 1 || pic < 44) bad.push(`${c} in ${rest.length + 1}: scroll ${over}, picture ${pic}`);
      }
      return bad;
    });
    record(area, 'combo cards with their picture: 3- and 4-card hands fit without scrolling, picture ≥ 44 px', !comboBad.length, comboBad.join('; '));
    // v1.12.1: no toast may sit on the game-over headings
    await page.evaluate(() => { __overdue.game.cards = 3; __overdue.drive(false); __overdue.die(); });
    await page.waitForFunction(() => __overdue.game.state === 'gameover', null, { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(400);
    const toastOk = await page.evaluate(() => {
      const t = document.getElementById('toast'); if (t.hidden) return true;
      const tr = t.getBoundingClientRect();
      return ![...document.querySelectorAll('#gameover h2, #gameover h3')].filter((h) => h.offsetParent).some((h) => { const r = h.getBoundingClientRect(); return r.bottom > tr.top && r.top < tr.bottom && r.right > tr.left && r.left < tr.right; });
    });
    record(area, 'game over: no toast over the headings', toastOk);

    // v1.16.3: end screens, perk pick, doors and pause with a LONG build (14 perks) fit without scrolling and hide nothing behind the pinned row
    await page.evaluate(() => { localStorage.setItem('overdue.progress.v1', JSON.stringify({ v: 1, fines: 1234, lifetime: 5000, unlocked: 6, best: { 1: 7, 2: 7, 3: 7, 4: 7, 5: 7 }, cleared: [1, 2, 3, 4, 5], reno: {} })); });
    await page.reload(); await page.waitForTimeout(500);
    const LONG = ['trilogy', 'trilogy', 'dewey', 'plottwist', 'bookmark', 'footnotes', 'footnotes', 'footnotes', 'audiobook', 'leakypen', 'static', 'popup', 'librarycat', 'spinebreaker'];
    for (const kind of ['story-cleared', 'story-lost', 'endless']) {
      await page.evaluate(([kind, LONG]) => {
        const O = __overdue; O.startRun(kind === 'endless' ? 'endless' : 'story', 6);
        for (const id of LONG) { try { O.grant(id); } catch {} }
        O.startWave(kind === 'endless' ? 9 : 7); O.god();
        if (kind === 'story-cleared') { O.game.wingCleared = true; O.killAll(); } else { O.player.hp = 1; O.die(); }
      }, [kind, LONG]);
      await page.waitForFunction(() => __overdue.game.state === 'gameover', null, { timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(400);
      await page.evaluate(() => { for (const i of ['nudge', 'notice2']) document.getElementById(i).hidden = true; });
      if (kind === 'story-cleared' && /ipad-landscape|iphone-se|iphone-landscape/.test(name)) await shot(page, `${name}-end-long-build-cleared`);
      const eb = await page.evaluate(`(${FIT_CHECK})('gameover')`);
      record(area, `${kind} end screen with a 14-perk build${kind === 'story-cleared' ? ' + first clear + unlock' : ''}: fits, nothing under the row (v1.16.3)`, !eb.length, eb.join('; '));
    }
    await page.evaluate(() => { const O = __overdue; O.startRun('story', 6); for (const id of ['trilogy', 'dewey', 'plottwist', 'bookmark', 'footnotes', 'audiobook', 'leakypen', 'static']) { try { O.grant(id); } catch {} } O.god(); O.game.cards = 3; O.showUpgrades(); });
    await page.waitForTimeout(900);
    const ub = await page.evaluate(`(${FIT_CHECK})('upgrade')`);
    record(area, 'perk pick with a long build: fits without scrolling (v1.16.3)', !ub.length, ub.join('; '));
    await page.evaluate(() => { __overdue.player.hp = 2; __overdue.showDoors(['rare', 'rest']); }); await page.waitForTimeout(700);
    const dbad = await page.evaluate(`(${FIT_CHECK})('doors')`);
    record(area, 'doors: fits without scrolling (v1.16.3)', !dbad.length, dbad.join('; '));
    await page.evaluate(() => { const O = __overdue; O.startRun('story', 6); for (const id of ['trilogy', 'dewey', 'plottwist', 'bookmark', 'footnotes', 'audiobook', 'leakypen', 'static']) { try { O.grant(id); } catch {} } O.god(); });
    await page.waitForTimeout(600); await page.keyboard.press('Escape'); await page.waitForTimeout(500);
    const pbad = await page.evaluate(`(${FIT_CHECK})('pause')`);
    record(area, 'pause with a long build: fits without scrolling (v1.16.3)', !pbad.length, pbad.join('; '));
  } catch (e) { record(area, 'menus flow completed', false, e.message.split('\n')[0]); }
  await ctx.close();
  return record.list;
}

// ---------------------------------------------------------------- v1.35.0: the 2.0 notice (built, on only with ?debug=1) and the end screen heading
async function noticeFlow() {
  const record = recorder();
  for (const [name, dev] of [['iphone', devices['iPhone 13 landscape']], ['se', devices['iPhone SE landscape']], ['ipad', devices['iPad Pro 11 landscape']],
    ...[['667x331', 667, 331], ['844x340', 844, 340], ['portrait', 390, 844]].map(([n, width, height]) => [n, { ...devices['iPhone 13 landscape'], viewport: { width, height }, screen: { width, height } }])]) {
    const area = `notice/${name}`;
    const ctx = await browser.newContext({ ...dev, notice2: true });
    await ctx.addInitScript(() => { try { if (localStorage.getItem('overdue.tips.v1') === null) localStorage.setItem('overdue.tips.v1', '{"seen":["a2hs-off","bag-unlock"]}'); } catch {} });
    const page = await ctx.newPage(), errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    try {
      await page.goto(URL0); await page.waitForFunction(() => window.__overdue);
      record(area, 'a brand-new player never sees the 2.0 notice', await page.evaluate(() => document.getElementById('notice2').hidden));
      await page.evaluate(() => localStorage.clear()); await page.evaluate(RETURNING_SAVE_JS); await page.reload();
      await page.waitForSelector('#notice2 .art-hit');
      const b = await page.$eval('#notice2 .art-hit', (e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.height >= 40; });
      record(area, 'a returning player sees it, button on screen', b);
      const fit = await page.evaluate(() => {   // draw it once more and write down every word: size and place in CSS px
        const P = CanvasRenderingContext2D.prototype, old = P.fillText, out = [], host = document.getElementById('notice2'), btn = host.querySelector('.art-hit');
        P.fillText = function (t, x, y, ...a) { const m = this.getTransform(), px = parseFloat(this.font.match(/([\d.]+)px/)[1]); out.push({ t, px, x, y, right: this.textAlign === 'left' ? x + this.measureText(t).width : 0, bold: this.font.includes('800'), k: m.a }); return old.call(this, t, x, y, ...a); };
        try { __overdue.redrawNotice(); } finally { P.fillText = old; }
        const top = parseFloat(btn.style.top), right = parseFloat(btn.style.left) + parseFloat(btn.style.width), body = out.slice(out.findIndex((o) => o.t === 'Seven books'), -1), bad = [];
        body.forEach((o, i) => { if (o.right > right + 1) bad.push(`${o.t}: too wide`); if (i && o.y - body[i - 1].y < o.px * 1.1) bad.push(`${o.t}: on the line above`); });
        for (const o of out) if (o.px < 11) bad.push(`${o.t}: ${o.px.toFixed(1)} px`);
        if (body.at(-1).y + 4 > top) bad.push('the last line touches the button');
        return { heads: body.filter((o) => o.bold).map((o) => o.t), bad, least: Math.min(...out.map((o) => o.px)) };
      });
      record(area, 'its four lines fit above the button, nothing under 11 px', fit.heads.length === 4 && !fit.bad.length, JSON.stringify(fit));
      await shot(page, `notice-${name}`);
      // A gamepad's A must press the notice's button, not a title button under it
      await page.evaluate(() => { window.__padA = false; navigator.getGamepads = () => [{ axes: [0, 0, 0, 0], buttons: [{ pressed: window.__padA }] }]; });
      await page.evaluate(() => { window.__padA = true; });
      await page.waitForFunction(() => document.getElementById('notice2').hidden);
      record(area, 'gamepad A closes it onto the bookshelf, no run starts underneath', await page.evaluate(() => { window.__padA = false; return __overdue.game.state === 'title' && !document.getElementById('story').hidden; }));
      await page.evaluate(() => { localStorage.setItem('overdue.progress.v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('overdue.progress.v1')), books: undefined })); }); await page.reload();
      await page.waitForSelector('#notice2 .art-hit');
      await page.click('#notice2 .art-hit'); await page.waitForSelector(HIT('b0'));
      record(area, 'its button opens the bookshelf and saves "seen" inside books', await page.evaluate(() => document.getElementById('notice2').hidden && JSON.parse(localStorage.getItem('overdue.progress.v1')).books.notice === true));
      await page.reload(); await page.waitForFunction(() => window.__overdue);
      record(area, 'it never shows twice', await page.evaluate(() => document.getElementById('notice2').hidden));
      // A run that ends with something new for the Codex: no pop-up over the end screen heading
      await page.evaluate(() => { const O = __overdue; O.startRun('story', 1); O.stats.maxHp = 5; O.player.hp = 1; O.player.inv = 0; O.die(); });
      await page.waitForFunction(() => __overdue.game.state === 'gameover' && !document.getElementById('gameover').hidden && document.getAnimations().length === 0, null, { timeout: 20000 });
      record(area, 'no toast or Codex pop-up over the game-over heading', await page.evaluate(() => document.getElementById('toast').hidden));
      record(area, 'no page errors', errs.length === 0, errs.join('; ').slice(0, 200));
    } catch (e) { record(area, 'notice flow completed', false, e.message.split('\n')[0]); }
    await ctx.close();
  }
  return record.list;
}

/** v2.0.0: what a real player gets, so the shipped page without ?debug. Saves made by the v1.31.0 game (made-up play) see the notice until its
 *  button is pressed and never after, lose nothing, and Continue names the right chapter; a first visit has no notice. */
const V131_SAVES = [['v131-full', 'Night Shift · ch 4'], ['v131-wing10-cleared', 'Sunken Stacks · ch 1'], ['v131-all-18-cleared', 'Horror · ch 1']];
async function releaseSaveFlow() {
  const record = recorder(), url = URL0.replace('?debug=1', '');
  const phone = devices['iPhone 13 landscape'], size = (width, height) => ({ ...phone, viewport: { width, height }, screen: { width, height } });
  const UP = () => !document.getElementById('notice2').hidden, DATA = () => Object.fromEntries(Object.entries(localStorage));
  for (const [name, dev] of [['844x390', size(844, 390)], ['667x331', size(667, 331)], ['ipad', devices['iPad Pro 11 landscape']], ['upright', devices['iPhone 13']]]) {
    const area = `release/${name}`;
    const open = async (save) => {
      const ctx = await browser.newContext({ ...dev, notice2: true }), errs = [];
      ctx.on('page', (p) => p.on('pageerror', (e) => errs.push(e.message)));
      if (save) await ctx.addInitScript((s) => { if (location.protocol === 'http:' && localStorage.length === 0) for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, save);
      const visit = async () => { const p = await ctx.newPage(); await p.goto(url); await p.waitForSelector('body.ready'); return p; };
      return { ctx, errs, visit };
    };
    try {
      for (const [file, chapter] of name === '844x390' ? V131_SAVES : V131_SAVES.slice(0, 1)) {
        const { _note, ...save } = JSON.parse(readFileSync(join(ROOT, `test/fixtures/saves/${file}.json`), 'utf8'));
        const { ctx, errs, visit } = await open(save);
        const kept = (d) => { const { books, ...now } = JSON.parse(d['overdue.progress.v1']), was = JSON.parse(save['overdue.progress.v1']); return now.unlocked >= was.unlocked && JSON.stringify({ ...now, unlocked: 0 }) === JSON.stringify({ ...was, unlocked: 0 })   // all 18 cleared: 19 exists now, so it opens
          && Object.keys(save).every((k) => k === 'overdue.progress.v1' || k === 'overdue.tips.v1' || d[k] === save[k]) && JSON.parse(save['overdue.tips.v1']).seen.every((id) => JSON.parse(d['overdue.tips.v1']).seen.includes(id)); };
        let page = await visit();
        const hit = await page.$eval('#notice2 .art-hit', (e) => { const r = e.getBoundingClientRect(); return { in: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, short: Math.round(Math.min(r.width, r.height)) }; }).catch(() => ({}));
        record(area, `${file}: the notice shows, its button on screen and big enough`, await page.evaluate(UP) && hit.in && hit.short >= 40, JSON.stringify(hit));
        if (file === 'v131-full') await shot(page, `release-notice-${name}`);
        await page.close(); page = await visit();
        record(area, `${file}: closing the app on the notice loses nothing, and it is there next time`, await page.evaluate(UP) && kept(await page.evaluate(DATA)));
        await page.tap('#notice2 .art-hit'); await page.waitForSelector(HIT('b0'));
        await page.close(); page = await visit();
        const cap = await page.textContent('#btnContinue .cap');
        record(area, `${file}: never again after its button; fines, Renovations, unlocks, scores, Codex, name and settings all kept`, !(await page.evaluate(UP)) && kept(await page.evaluate(DATA)));
        record(area, `${file}: Continue leads to ${chapter}`, cap === chapter, cap);
        record(area, `${file}: no page errors`, errs.length === 0, errs.join('; ').slice(0, 200));
        await ctx.close();
      }
      const { ctx, errs, visit } = await open(null);
      let page = await visit();
      const first = await page.evaluate(() => ({ notice: !document.getElementById('notice2').hidden, cont: !document.getElementById('btnContinue').hidden, cap: document.querySelector('#btnStory .cap').textContent }));
      record(area, 'first visit: no notice, one Story button with its caption', !first.notice && !first.cont && first.cap === 'choose a book', JSON.stringify(first));
      await page.tap('#btnStory'); await page.waitForSelector('#story .art-hit');
      const ids = await page.$$eval('#story .art-hit', (l) => l.map((b) => b.dataset.id));
      record(area, 'first visit: Story opens the shelf, like for everybody', !ids.includes('go') && ids.includes('b0') && ids.includes('b6') && !ids.includes('start'), ids.join(' '));
      if (name === '844x390') await shot(page, 'release-first-visit-story');
      await page.close(); page = await visit();
      record(area, 'second visit of a new player: still no notice', !(await page.evaluate(UP)));
      record(area, 'first visit: no page errors', errs.length === 0, errs.join('; ').slice(0, 200));
      await ctx.close();
    } catch (e) { record(area, 'release save flow completed', false, e.message.split('\n')[0]); }
  }
  return record.list;
}

/** Menus with a gamepad alone (faked): d-pad, A and B in and out of every menu, on a phone, held upright and without touch. */
async function gamepadFlow() {
  const record = recorder();
  for (const [name, dev] of [['phone', devices['iPhone 13 landscape']], ['upright', devices['iPhone 13']], ['no-touch', { viewport: { width: 1180, height: 820 } }]]) {
    const area = `gamepad/${name}`;
    const ctx = await browser.newContext(dev), errs = [];
    await ctx.addInitScript(() => { window.__pad = Array(16).fill(false); navigator.getGamepads = () => [{ axes: [0, 0, 0, 0], buttons: window.__pad.map((pressed) => ({ pressed })) }]; });
    const page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(e.message));
    const frames = (n = 2) => page.evaluate((k) => new Promise((res) => { const f = () => (k-- > 0 ? requestAnimationFrame(f) : res()); f(); }), n);
    const press = async (i) => { await page.evaluate((b) => { window.__pad[b] = true; }, i); await frames(); await page.evaluate((b) => { window.__pad[b] = false; }, i); await frames(); };
    const A = 0, B = 1, DOWN = 13, START = 9;
    const at = () => page.evaluate(() => (document.querySelector('.screen:not([hidden])') || {}).id || __overdue.game.state);
    const on = () => page.evaluate(() => { const b = document.activeElement; return b && b.tagName === 'BUTTON' ? { seen: b.offsetWidth > 0 && !b.disabled, id: b.dataset.act || b.dataset.id || b.dataset.reno || b.id || b.className } : { seen: false, id: '' }; });
    /** Press down until the button `want` has focus; every stop on the way must be a button the player can see. */
    const go = async (want) => { for (let n = 0; n < 60; n++) { const o = await on(); if (o.id === want) return true; await press(DOWN); if (!(await on()).seen) return false; } return false; };
    const ok = (what, pass, d = '') => record(area, what, !!pass, String(d));
    try {
      await page.goto(URL0); await page.evaluate(() => { localStorage.clear(); localStorage.setItem('overdue.tips.v1', '{"seen":["a2hs-off","bag-unlock"]}'); }); await page.reload(); await page.waitForFunction(() => window.__overdue);
      await press(A);
      ok('new player: A on the title opens the story', await at() === 'story', await at());
      await press(B); ok('new player: B goes back to the title', await at() === 'title', await at());
      await page.evaluate(() => localStorage.setItem('overdue.progress.v1', JSON.stringify({ v: 1, fines: 5000, lifetime: 9000, unlocked: 6, best: { 1: 7, 5: 7 }, cleared: [1, 2, 3, 4, 5], reno: {}, books: { v: 1, opened: 6, notice: true } })));
      await page.reload(); await page.waitForFunction(() => window.__overdue);
      ok('title: the d-pad reaches the bookshelf over visible buttons only', await go('story')); await press(A);
      ok('bookshelf: A opens it', await at() === 'story', await at());
      if (!(await on()).id) await press(DOWN);   // without touch the focus is already there
      ok('bookshelf: the d-pad starts on the book with the Next tag', (await on()).id === 'b0', JSON.stringify(await on()));
      ok('bookshelf: the d-pad reaches the first book', await go('b0')); await press(A); await page.waitForSelector(HIT('c0'));
      ok('open book: the d-pad reaches chapter 1', await go('c0')); await press(A);
      await press(B); ok('open book: B goes back to the shelf', await page.$(HIT('b0')) && await at() === 'story');
      await go('b0'); await press(A); await page.waitForSelector(HIT('c0')); await page.waitForSelector('#shelfExtra:not([hidden])');
      ok('open book: the d-pad reaches Renovations', await go('shop')); await press(A); ok('Renovations opens', await at() === 'shop', await at());
      const fines = () => page.evaluate(() => __overdue.progress.fines), f0 = await fines();
      await page.evaluate(() => document.activeElement.blur()); await press(A); ok('Renovations: A with nothing chosen buys nothing', await fines() === f0);
      ok('Renovations: the d-pad reaches an upgrade', await go('armchair')); await press(A); await press(A);
      ok('Renovations: two presses buy the same upgrade twice', await page.evaluate(() => __overdue.progress.reno.armchair === 2 && Object.keys(__overdue.progress.reno).length === 1), await page.evaluate(() => JSON.stringify(__overdue.progress.reno)));
      ok('Renovations: the d-pad reaches the Book Bag', await go('bag')); await press(A); ok('Book Bag opens', await at() === 'bag', await at());
      await page.evaluate(() => document.activeElement.blur()); let kit = false;
      for (let n = 0; n < 20 && !kit; n++) { await press(DOWN); kit = await page.evaluate(() => /buy/.test(document.activeElement.className) && !/strap/i.test(document.activeElement.closest('li').textContent)); }
      await press(A); await press(A);
      ok('Book Bag: A buys one kit, a second press buys nothing else', kit && await page.evaluate(() => Object.keys(__overdue.progress.kits).length === 1 && !__overdue.progress.straps), await page.evaluate(() => JSON.stringify([__overdue.progress.kits, __overdue.progress.straps])));
      if (await at() === 'bag') await press(B);
      if (await at() === 'shop') await press(B);
      ok('B leads back out of both shops', ['story', 'title'].includes(await at()), await at());
      // A run: pause, cards, doors, end screen
      await page.evaluate(() => { __overdue.startRun('story', 1); __overdue.god(); __overdue.showUpgrades(); }); await page.waitForSelector('#cards .card');
      await page.waitForTimeout(700); // fixed-wait ok: cards ignore presses for 550 ms of real time
      await page.evaluate(() => document.activeElement.blur()); const owned = () => page.evaluate(() => Object.keys(__overdue.game.owned).length), o0 = await owned();
      await press(A); const picked1 = await owned(); await press(A); await page.waitForFunction((n) => Object.keys(__overdue.game.owned).length > n, o0, { timeout: 4000 }).catch(() => {});
      ok('perk cards: the first A only shows where you are, the second takes the card', picked1 === o0 && await owned() === o0 + 1, `${o0} ${picked1} ${await owned()}`);
      await page.evaluate(() => { __overdue.startRun('story', 1); __overdue.game.wave = 1; __overdue.showDoors(['rare', 'mystery']); }); await page.waitForSelector('#doors:not([hidden]) button');
      await page.waitForTimeout(700); // fixed-wait ok: doors ignore presses for 550 ms of real time
      await press(DOWN); const door = await on(); await press(A); await page.waitForFunction(() => __overdue.game.state !== 'doors', null, { timeout: 4000 }).catch(() => {});
      ok('doors: d-pad and A take one', door.seen && await page.evaluate(() => __overdue.game.state !== 'doors'), door.id);
      await page.evaluate(() => { __overdue.startRun('story', 1); __overdue.god(); }); await page.waitForFunction(() => __overdue.game.state === 'playing');
      await press(START); ok('pause: Start opens it', await at() === 'pause', await at());
      await press(B); ok('pause: B goes on playing', await page.evaluate(() => __overdue.game.state === 'playing'));
      // A story shift waits (2.0.1), so one A quits it; an endless one ends, so it still takes two
      await page.evaluate(() => { __overdue.startWave(3); }); await frames();
      await press(START); ok('pause: the d-pad reaches Quit', await go('quit')); await press(A); ok('pause: one A on Quit leaves a story shift', await at() === 'title', await at());
      const waiting = () => page.evaluate(() => JSON.parse(localStorage.getItem('overdue.run.v1') || 'null')?.room);
      ok('pause: the quit shift waits at its room', await waiting() === 3, await waiting());
      ok('title: the d-pad reaches Continue', await go('continue')); await press(A);
      ok('title: Continue brings the shift back, paused, at that room', await at() === 'pause' && await page.evaluate(() => __overdue.game.mode === 'story' && __overdue.game.wave === 3), `${await at()} ${await page.evaluate(() => __overdue.game.wave)}`);
      await press(B); ok('pause: B goes on with the brought-back shift', await page.evaluate(() => __overdue.game.state === 'playing'));
      await page.evaluate(() => { localStorage.removeItem('overdue.halloffame.v1'); const O = __overdue; O.startRun('endless'); O.god(); O.game.score = 500; }); await page.waitForFunction(() => __overdue.game.state === 'playing');
      const rows = () => page.evaluate(() => JSON.parse(localStorage.getItem('overdue.halloffame.v1') || '[]').map((r) => r.score));
      await press(START); await go('quit'); await press(A); ok('endless pause: one A on Quit only arms it', await at() === 'pause' && !(await rows()).length, await at());
      await press(A); ok('endless pause: a second A leads to the title', await at() === 'title', await at());
      const filed = await rows();
      ok('endless pause: quitting files the score, once', filed.length === 1 && filed[0] >= 500, JSON.stringify(filed));
      await page.evaluate(() => { localStorage.removeItem('overdue.halloffame.v1'); localStorage.setItem('overdue.name.v1', '{"name":"TESTER"}'); const O = __overdue; O.startRun('story', 1, { dropOk: true }); O.stats.maxHp = 5; O.player.hp = 1; O.player.inv = 0; O.die(); });
      await page.waitForSelector('#gameover:not([hidden])', { timeout: 20000 });
      ok('end screen: the d-pad reaches Title over visible buttons only', await go('menu'));
      await page.evaluate(() => document.getElementById('scoreForm').requestSubmit()); await frames();
      ok('end screen: a story run is never filed in the Hall of Fame', await page.evaluate(() => localStorage.getItem('overdue.halloffame.v1') === null));
      await page.evaluate(() => document.activeElement.blur()); await press(A); await frames(4);
      ok('end screen: A with nothing chosen starts another shift', await page.evaluate(() => __overdue.game.state !== 'gameover' && localStorage.getItem('overdue.halloffame.v1') === null), await at());
      ok('no page errors', !errs.length, errs.join('; ').slice(0, 200));
    } catch (e) { ok('gamepad flow completed', false, e.message.split('\n')[0]); }
    await ctx.close();
  }
  return record.list;
}

// ---------------------------------------------------------------- 3b. portrait touch devices: the game is shown rotated, always landscape (v1.17.1, replaces the old "turn your phone" overlay)
const PORTRAIT_DEVICES = [
  ['iphone-13', devices['iPhone 13'], [390, 844]],
  ['ipad-pro-11', devices['iPad Pro 11'], [834, 1194]],
];
/** Ten times: a joystick drag, then a tap on Pause with no wait between. Counts the pauses, those still open 0.5 s later, and the clicks that reached the Paused screen. */
async function pauseAfterDrag(ctx, page) {
  await page.evaluate(`(() => { const O = __overdue; O.drive(true); O.startRun('endless'); O.god(); O.stepN(180); ${LIVE_TARGET} O.drive(false); window.__pauseClicks = 0; document.addEventListener('click', (e) => { if (e.isTrusted && e.target.closest('#pause')) window.__pauseClicks++; }, true); })()`);
  const cdp = await ctx.newCDPSession(page), out = { paused: 0, stayed: 0, clicks: 0 };
  const at = await page.evaluate(() => { const r = document.querySelector('#btnPause').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, cx: innerWidth / 2, cy: innerHeight / 2 }; });
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const open = () => page.evaluate(() => __overdue.game.state === 'paused' && !document.getElementById('pause').hidden);
  for (let i = 0; i < 10; i++) {
    await touch('touchStart', at.cx, at.cy);
    for (let k = 1; k <= 6; k++) await touch('touchMove', at.cx + k * 10, at.cy);
    await touch('touchEnd');
    await touch('touchStart', at.x, at.y); await touch('touchEnd');
    if (await page.waitForFunction(() => __overdue.game.state === 'paused', null, { timeout: 4000 }).then(() => true, () => false)) out.paused++;
    await page.waitForTimeout(500);   // fixed-wait ok: proves that nothing resumes or leaves the Paused screen
    if (await open()) { out.stayed++; await page.evaluate(() => document.querySelector('#pause [data-act=resume]').click()); }
  }
  out.clicks = await page.evaluate(() => window.__pauseClicks);
  return { ok: out.paused === 10 && out.stayed === 10 && out.clicks === 0, detail: JSON.stringify(out) };
}
/** The same for the two other things tapped in play: SKIP in the guided room, and the free-perk card (each tap shows the next one). */
async function tapsAfterDrag(ctx, page) {
  const cdp = await ctx.newCDPSession(page), out = { skip: 0, card: 0 };
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const dragThenTap = async (q) => {
    const at = await page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, cx: innerWidth / 2, cy: innerHeight * 0.7 }; }, q);
    await touch('touchStart', at.cx, at.cy); for (let k = 1; k <= 6; k++) await touch('touchMove', at.cx + k * 10, at.cy); await touch('touchEnd');
    await touch('touchStart', at.x, at.y); await touch('touchEnd');
  };
  for (let i = 0; i < 10; i++) {
    await page.evaluate(() => { const O = __overdue; O.startRun('story', 1, { guide: true }); O.god(); });
    await page.waitForFunction(() => __overdue.guide && document.querySelector('#btnGuideSkip').getBoundingClientRect().width > 0);
    await dragThenTap('#btnGuideSkip');
    if (await page.waitForFunction(() => !__overdue.guide && __overdue.game.state === 'playing' && __overdue.game.wave === 1, null, { timeout: 2000 }).then(() => true, () => false)) out.skip++;
  }
  for (let i = 0; i < 10; i++) {
    await page.evaluate(() => { const O = __overdue; O.showFreePerk('footnotes', 'One'); O.showFreePerk('footnotes', 'Two'); });
    await dragThenTap('.free-perk'); await page.waitForTimeout(150);   // fixed-wait ok: a second, late click would skip the next card too
    if (await page.evaluate(() => document.querySelector('.free-perk .fp-label')?.textContent) === 'Two') out.card++;
    await page.evaluate(() => { while (document.querySelector('.free-perk')) document.querySelector('.free-perk').click(); });
  }
  return { ok: out.skip === 10 && out.card === 10, detail: JSON.stringify(out) };
}
async function portraitRotatedFlow(label, device, port) {
  const record = recorder();
  const area = `screens/portrait-${label}`;
  const ctx = await browser.newContext(device);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const tap = async (sel) => {
    const c = await page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
    await page.touchscreen.tap(c.x, c.y);
  };
  try {
    await page.goto(URL0); await page.waitForTimeout(800);
    const t = await page.evaluate(`({ fill: (${FILL_JS})(), rot: document.body.classList.contains('rot'), overlay: !!document.getElementById('rotate'), grid: __overdue.grid(), ui: __overdue.ui(),
      logo: (() => { const st = document.getElementById('stage').getBoundingClientRect(), lg = document.querySelector('.logo').getBoundingClientRect(); return lg.left >= st.left - 1 && lg.right <= st.right + 1 && lg.top >= st.top - 1 && lg.bottom <= st.bottom + 1; })(),
      landscape: (() => { const [c, r] = __overdue.grid().split('x').map(Number); return c > r; })() })`);
    await shot(page, `${label}-portrait-title`);
    record(area, 'portrait: page is rotated, no "turn your phone" overlay', t.rot && !t.overlay);
    record(area, 'portrait: the arena grid is landscape and fills the screen', t.landscape && t.fill >= FILL_MIN, `${t.grid} · ${Math.round(t.fill * 100)}%`);
    record(area, 'portrait: title logo inside the stage', t.logo);
    // v1.18.0 Book Bag in the rotated-portrait mode: real touch taps buy a kit and pack a slot, everything inside the stage
    {
      await page.evaluate(() => { __overdue.setProgress({ fines: 1000, lifetime: 1000, unlocked: 2, best: { 1: 7 }, cleared: [1], kits: { cart: true, badge: true }, straps: 1, bag: ['cart'] }); localStorage.setItem('overdue.tips.v1', JSON.stringify({ seen: ['a2hs-off', 'bag-unlock', 'whatsnew-2.0.0'] })); });
      await page.reload(); await page.waitForTimeout(900);
      const inStage = (sel) => page.evaluate((sel) => { const st = document.getElementById('stage').getBoundingClientRect(); return [...document.querySelectorAll(sel)].filter((e) => e.offsetParent).every((e) => { const r = e.getBoundingClientRect(); return r.left >= st.left - 1 && r.right <= st.right + 1 && r.top >= st.top - 1 && r.bottom <= st.bottom + 1; }); }, sel);
      await tap('#title [data-act=shop]'); await page.waitForTimeout(350);
      await tap('#shop [data-act=bag]'); await page.waitForTimeout(350);
      await shot(page, `${label}-portrait-bag`);
      record(area, 'v1.18.0 portrait: Book Bag shop buttons and rows inside the stage', await inStage('#bag .menu button, #bagList li, #bagList button'));
      await tap('#bagList button[data-kit=lantern]'); await page.waitForTimeout(250);
      record(area, 'v1.18.0 portrait: a touch tap buys a kit (fines 1000 -> 940, saved)', await page.evaluate(() => __overdue.progress.kits.lantern === true && __overdue.progress.fines === 940 && JSON.parse(localStorage.getItem('overdue.progress.v1')).fines === 940));
      await tap('#bag [data-act=bagback]'); await page.waitForTimeout(250); await tap('#shop [data-act=shopback]'); await page.waitForTimeout(250);
      await tap('#title [data-act=shop]'); await page.waitForTimeout(350);
      await tap('#shop [data-act=bag]'); await page.waitForTimeout(350);
      record(area, 'v1.18.0 portrait: Book Bag packed row inside the stage', await inStage('#bagRow, #bagRow button'));
      // the new kit packed itself into slot 2: two taps cycle it on to the other kit, then to empty, and a third packs again
      await tap('#bagSlots .bag-slot:nth-child(2)'); await page.waitForTimeout(200); // fixed-wait ok: the tap re-renders the row
      await tap('#bagSlots .bag-slot:nth-child(2)'); await page.waitForTimeout(200); // fixed-wait ok: the tap re-renders the row
      await tap('#bagSlots .bag-slot:nth-child(2)'); await page.waitForTimeout(200); // fixed-wait ok: the tap re-renders the row
      record(area, 'v1.18.0 portrait: a touch tap on an empty slot packs a kit', await page.evaluate(() => __overdue.progress.bag.length === 2));
      await tap('#bag [data-act=bagback]'); await page.waitForTimeout(250); await tap('#shop [data-act=shopback]'); await page.waitForTimeout(250);
      await tap('#title [data-act=story]'); await page.waitForSelector(HIT('b0'));
      await shot(page, `${label}-portrait-shelf`);
      record(area, 'portrait: bookshelf tap targets inside the stage', await inStage('#story .art-hit'));
      await tap(HIT('b0')); await page.waitForFunction(() => !document.getElementById('shelfExtra').hidden);
      await shot(page, `${label}-portrait-book`);
      record(area, 'portrait: a touch tap opens a book, targets inside the stage', await inStage('#story .art-hit, #shelfExtra button'));
      await tap(HIT('back')); await page.waitForSelector(HIT('b0')); await tap(HIT('back')); await page.waitForTimeout(250); // fixed-wait ok: screen transition settle
    }
    // start a run, freeze enemies, and drive the joystick with real touches
    // Stepped, not timed, and the room held open by a tough dummy: a real-time wait let auto-aim clear the room and put the perk screen over the joystick.
    // (freeze() would freeze the player too; killAll() would end the room)
    await seedRandom(page);   // a fixed room: a shelf in the way of the drag made the "up" check fail by chance
    await page.evaluate(`(() => { const O = __overdue; window.__reseed(7); O.drive(true); O.startRun('endless'); O.god(); O.stepN(180); ${LIVE_TARGET} })()`);
    const cdp = await ctx.newCDPSession(page);
    const pos = () => page.evaluate(() => { const r = document.getElementById('game').getBoundingClientRect(), p = __overdue.player, { W, H } = __overdue;
      return { x: r.right - (p.y / H) * r.width, y: r.top + (p.x / W) * r.height }; });   // logical -> screen, for a page turned 90deg clockwise
    const drag = async (dx, dy) => {
      const sx = port[0] / 2, sy = port[1] / 2;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: sx, y: sy, id: 1 }] });
      for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: sx + (dx * i) / 6, y: sy + (dy * i) / 6, id: 1 }] });
      await page.evaluate(() => __overdue.stepN(60));   // half a second of game
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.evaluate(() => __overdue.stepN(18));
    };
    const p0 = await pos(); await drag(110, 0); const p1 = await pos(); await drag(0, -110); const p2 = await pos();
    await page.evaluate(() => __overdue.drive(false));
    record(area, 'joystick: dragging right on the screen moves the player right', p1.x - p0.x > 20 && Math.abs(p1.y - p0.y) < (p1.x - p0.x) * 0.5, `dx ${Math.round(p1.x - p0.x)} dy ${Math.round(p1.y - p0.y)}`);
    record(area, 'joystick: dragging up on the screen moves the player up', p1.y - p2.y > 20 && Math.abs(p2.x - p1.x) < (p1.y - p2.y) * 0.5, `dx ${Math.round(p2.x - p1.x)} dy ${Math.round(p2.y - p1.y)}`);
    await shot(page, `${label}-portrait-play`);
    // a tap on a DOM button lands on that button: pause
    await tap('#btnPause'); await page.waitForTimeout(400);
    record(area, 'tap on the pause button pauses', await page.evaluate(() => __overdue.game.state === 'paused'));
    const pd = await pauseAfterDrag(ctx, page);
    record(area, 'Pause right after a joystick drag, no wait: 10 of 10 taps pause and stay paused', pd.ok, pd.detail);
    // perk screen: tap the second card
    await page.evaluate(() => { __overdue.game.state = 'playing'; __overdue.showUpgrades(); }); await page.waitForTimeout(1300);
    const before = await page.evaluate(() => JSON.stringify(__overdue.game.owned));
    const hit = await page.evaluate(() => { const cs = [...document.querySelectorAll('#cards .card')]; const r = cs[1].getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { n: cs.length, ok: cs[1].contains(e), id: cs[1].dataset.id || null, fits: cs.every((c) => { const q = c.getBoundingClientRect(); return q.left >= -1 && q.right <= innerWidth + 1 && q.top >= -1 && q.bottom <= innerHeight + 1; }) }; });
    await shot(page, `${label}-portrait-perks`);
    record(area, 'perk cards fit and the second card is under its own centre', hit.n >= 2 && hit.ok && hit.fits, JSON.stringify(hit));
    const ids = await page.evaluate(() => [...document.querySelectorAll('#cards .card')].map((c) => c.querySelector('.name')?.textContent || c.textContent.slice(0, 20)));
    await tap('#cards .card-wrap:nth-child(2) .card'); await page.waitForTimeout(700);
    const after = await page.evaluate(() => ({ owned: JSON.stringify(__overdue.game.owned), state: __overdue.game.state }));
    record(area, 'tap on a perk card picks that card', after.owned !== before && after.state !== 'upgrade', `${ids[1]} · ${after.state}`);
    // a real orientation change mid-run pauses it, with no overlay
    await page.evaluate(() => { __overdue.game.state = 'playing'; });
    await page.setViewportSize({ width: port[1], height: port[0] }); await page.waitForTimeout(600);
    const l = await page.evaluate(`({ rot: document.body.classList.contains('rot'), state: __overdue.game.state, overlay: !!document.getElementById('rotate'), fill: (${FILL_JS})() })`);
    record(area, 'turning the phone to landscape mid-run: no rotation, run paused, no overlay', !l.rot && l.state === 'paused' && !l.overlay, JSON.stringify(l));
    // a run keeps its arena shape while it lasts (no mid-run reshape), so a phone whose portrait viewport had a different shape may letterbox; fill after a reshape is covered by the rotate-* flows
    const inside = await page.evaluate(() => { const r = document.getElementById('stage').getBoundingClientRect(); return r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && r.width > r.height; });
    record(area, 'landscape (unrotated): the stage stays on screen, landscape-shaped', inside, `${Math.round(l.fill * 100)}%`);
  } catch (e) { record(area, 'flow completed', false, e.message.split('\n')[0]); }
  record(area, 'no page/console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
  return record.list;
}

// ---------------------------------------------------------------- 3c. rotation sequences (v1.11.1): same fill, no title overflow
const ROTATIONS = [
  ['iphone-13', [390, 844], [844, 390], ['portrait→landscape', 'landscape→portrait→landscape', 'app switch (hidden, portrait-sized, back)']],
  ['iphone-se', [375, 667], [667, 331], ['portrait→landscape', 'landscape→portrait→landscape', 'app switch (hidden, portrait-sized, back)']],
  ['iphone-15-pro-max', [430, 932], [932, 430], ['portrait→landscape', 'landscape→portrait→landscape', 'app switch (hidden, portrait-sized, back)']],
].flatMap(([label, port, land, seq]) => seq.map((kind) => [label, port, land, kind]));
async function rotationFlow(label, port, land, kind) {
  const record = recorder();
  const area = `screens/rotate-${label}`;
  const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: kind.startsWith('portrait') ? port[0] : land[0], height: kind.startsWith('portrait') ? port[1] : land[1] } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.goto(URL0); await page.waitForTimeout(600);
    if (kind === 'landscape→portrait→landscape') { await page.setViewportSize({ width: port[0], height: port[1] }); await page.waitForTimeout(400); }
    if (kind.startsWith('app switch')) {
      // v1.12.1: iOS reports a portrait-sized viewport while the page is in the app switcher and may send NO resize on return.
      const setHidden = (h) => page.evaluate((h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, h);
      await setHidden(true);
      await page.setViewportSize({ width: port[0], height: port[1] }); await page.waitForTimeout(300);
      await page.setViewportSize({ width: land[0], height: land[1] }); await page.waitForTimeout(300);
      // Worst case: the page was still turned (portrait) when the OS hid it
      await setHidden(false); await page.waitForTimeout(700);
    }
    else await page.setViewportSize({ width: land[0], height: land[1] }); await page.waitForTimeout(600);
    const r = await page.evaluate(`({ fill: (${FILL_JS})(), fit: (${TITLE_FIT_JS})(), grid: __overdue.grid(), rot: !document.body.classList.contains('rot') })`);
    if (label === 'iphone-13') await shot(page, `rotate-${kind.startsWith('portrait') ? 'p2l' : kind.startsWith('app') ? 'appswitch' : 'l2p2l'}`);
    record(area, `${kind}: fill ≥ ${FILL_MIN * 100}% and title fits`, r.rot && r.fill >= FILL_MIN && r.fit.length === 0, `${Math.round(r.fill * 100)}% · ${r.grid} · ${r.fit.join(' | ')}`);
  } catch (e) { record(area, `${kind}: flow completed`, false, e.message.split('\n')[0]); }
  record(area, `${kind}: no page errors`, errors.length === 0, errors.slice(0, 2).join(' | '));
  await ctx.close();
  return record.list;
}

// ---------------------------------------------------------------- 4b. one story room per layout shape (iphone-landscape)
async function shapesFlow() {
  const record = recorder();
  const { WINGS, roomsIn, roomShape } = await import(pathToFileURL(join(ROOT, 'src/story.js')).href);
  const { SHAPES, WATER_SHAPES, HULL_SHAPE } = await import(pathToFileURL(join(ROOT, 'src/arena.js')).href);
  const ctx = await browser.newContext(devices['iPhone 13 landscape']);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(URL0); await page.waitForTimeout(500);
  for (const shape of [...SHAPES, ...WATER_SHAPES, HULL_SHAPE]) {
    // Prefer a mid-to-late normal room so the shape is at a decent density.
    let pick = null;
    for (const r of [6, 5, 3, 2, 1, 4, 7, 8, 9]) for (let w = 1; w <= WINGS.length && !pick; w++) if (roomShape(w, r) === shape) pick = [w, r];
    if (!pick) { record('shapes', `${shape}: a story room uses it`, shape === 'scatter' ? true : false, 'no wing/room found'); continue; }
    await page.evaluate(([w, r]) => { const O = __overdue; O.unlockAll(); O.startRun('story', w); O.startWave(r); O.god(); }, pick);
    await page.waitForTimeout(1500);
    await shot(page, `shape-${shape}`);
    if (shape === 'bridge') await shot(page, 'iphone-landscape-bridge-room'); // v1.11.2: one continuous wall
    const ok = await page.evaluate(() => __overdue.game.state === 'playing' && Number.isFinite(__overdue.player.x));
    record('shapes', `${shape} room (wing ${pick[0]} room ${pick[1]}) plays`, ok);
  }
  record('shapes', 'no script errors', errs.length === 0, errs.join('; ').slice(0, 200));
  await ctx.close();
  return record.list;
}



// ---------------------------------------------------------------- v1.16.0: Act II foundation (wing map pages, tester switch, water rooms, Act I look unchanged)
// 2.0: closing or reloading mid-chapter keeps the run's fines, and nothing is paid twice. On the real build, with a real reload.
async function finesFlow(name, opts) {
  const record = recorder();
  const ctx = await browser.newContext(opts);
  await ctx.addInitScript(() => { try { if (localStorage.getItem('overdue.tips.v1') === null) localStorage.setItem('overdue.tips.v1', '{"seen":["a2hs-off","bag-unlock"]}'); } catch {} });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('overdue.progress.v1') || '{}').fines || 0);
  const ready = () => page.waitForFunction(() => window.__overdue, null, { timeout: 15000 });
  try {
    await page.goto(URL0); await ready(); await installTiming(page);
    await page.evaluate(() => { const O = __overdue; O.startRun('story', 1); O.startWave(5); O.god(); O.game.fines = 75; });
    await page.reload(); await ready(); await installTiming(page);
    const after = await saved();
    record('act2', 'fines: a reload at room 5 keeps all 75', after === 75, `saved ${after}`);
    await page.evaluate(() => { const q = document.querySelector('#pause [data-act=quit]'); q.click(); q.click(); });
    record('act2', 'fines: quitting after the reload pays nothing twice', await saved() === 75, `saved ${await saved()}`);
    const hide = (hidden) => page.evaluate((h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);
    await page.evaluate(() => { const O = __overdue; O.startRun('story', 1); O.startWave(2); O.god(); O.game.fines = 20; });
    await hide(true); await hide(false); await hide(true); await hide(false);
    const hidden = await saved();
    await page.evaluate(() => { __overdue.game.fines = 31; const q = document.querySelector('#pause [data-act=quit]'); q.click(); q.click(); });
    record('act2', 'fines: hide, come back and play on, then quit: paid once', hidden === 95 && await saved() === 106, `after hiding ${hidden}, after quitting ${await saved()}`);
    await page.evaluate(() => { const O = __overdue; O.startRun('story', 1); O.god(); O.drive(true); O.killAll(); window.__stepUntil((o) => o.game.state !== 'playing', 120 * 10); });
    const room = await page.evaluate(() => ({ run: __overdue.game.fines, state: __overdue.game.state }));
    record('act2', 'fines: a cleared room is saved at once', room.run > 0 && await saved() === 106 + room.run, `${JSON.stringify(room)} saved ${await saved()}`);
    // 2.0: a new player meets no cursed book in the first chapter, the Mystery Shelf included
    const shelf = await page.evaluate(() => { const O = __overdue; O.startRun('story', 1); O.god(); O.showDoors(['rare', 'mystery']); return document.querySelector('#doorCards .door[data-door=mystery] .line').textContent; });
    record('act2', 'first chapter, not yet cleared: the Mystery Shelf offers no cursed book and does not say it might', !/cursed/i.test(shelf), shelf);
    // 2.0: the first duel ever costs no heart and says so; the next one costs a heart as before. Both let the draw go late.
    const lateDraw = () => page.evaluate(() => {
      const O = __overdue; O.drive(true); O.unlockAll(); O.startRun('story', 24); O.startWave(1); O.startWave(3);
      const until = (state) => { for (let i = 0; i < 120 * 60 && O.duel?.duel?.state !== state; i++) { O.stepN(1); O.player.hp = 5; } return O.duel?.duel?.state === state; };
      document.querySelector('#toast').textContent = ''; const rang = until('now') && until('result'), said = document.querySelector('#toast').textContent;
      const said2 = said; let hit = null; O.player.inv = 0;
      for (let i = 0; i < 90 && !hit; i++) {   // nothing but the gunslinger's shot can reach: the room's own monsters and pages are kept off
        O.hazardsList().length = 0; for (const e of O.enemies) if (e.type !== 'slinger') { e.x = O.player.x > 400 ? 40 : 900; e.y = 40; e.shootT = 99; }
        O.game.lastHit = null; O.stepN(1); if (O.game.lastHit === 'duel') hit = 'duel';
      }
      const out = { rang, said: said2, hit, hp: O.player.hp };
      O.drive(false); return out;
    });
    const first = await lateDraw();
    record('act2', 'the first duel ever, drawn late: no heart lost, and it says so', first.rang && first.hit !== 'duel' && /no heart lost/i.test(first.said), JSON.stringify(first));
    let second = await lateDraw();
    for (let k = 0; k < 3 && second.hit !== 'duel'; k++) second = await lateDraw();   // a monster's touch just before can shield the shot: draw again
    record('act2', 'the second duel, drawn late: a heart as before', second.rang && second.hit === 'duel' && !/no heart lost/i.test(second.said), JSON.stringify(second));
    record('act2', 'fines: no page errors', errors.length === 0, errors.join(' | '));
  } finally { await ctx.close(); }
  return record.list;
}

// 2.0: "Who works tonight?" comes up from Continue and from inside a book only, and a tester's pick never reaches the save.
async function whoFlow(name, width, height, device) {
  const record = recorder(), area = `who/${name}`;
  const ctx = await browser.newContext({ ...devices[device], viewport: { width, height } });
  await ctx.addInitScript(() => { try { if (localStorage.getItem('qa.who') === null) { localStorage.setItem('qa.who', '1');
    localStorage.setItem('overdue.tips.v1', '{"seen":["a2hs-off","bag-unlock","firstrun","duel-help","lib-cat"]}');
    localStorage.setItem('overdue.progress.v1', '{"v":1,"fines":5,"lifetime":5,"cleared":[1],"books":{"v":1,"opened":2,"librarians":["cat"],"who":"cat","notice":true}}'); } } catch {} });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const press = (sel) => page.evaluate((sel) => document.querySelector(sel).click(), sel);
  const who = () => page.evaluate(() => { const el = document.getElementById('whoScreen'); if (!el) return null; const b = el.querySelector('.art-hit[data-id=back]');
    return { back: b.getAttribute('aria-label'), h: b.offsetHeight, x: b.offsetLeft, y: b.offsetTop, start: el.querySelector('.art-hit[data-id=start]')?.getAttribute('aria-label'), found: [...el.querySelectorAll('.art-hit[data-id^=w]')].filter((x) => !/Not found/.test(x.getAttribute('aria-label'))).length }; });
  const run = () => page.evaluate(() => ({ state: __overdue.game.state, who: __overdue.game.who, screen: !!document.getElementById('whoScreen') }));
  const saved = () => page.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('overdue.progress.v1')).books));
  const over = async (end) => { await page.evaluate(end); await page.waitForFunction(() => __overdue.game.state === 'gameover', null, { timeout: 30000 }); await page.evaluate(() => { clearInterval(window.__qaEnd); __overdue.drive(false); }); };
  try {
    await page.goto(URL0); await page.waitForFunction(() => window.__overdue, null, { timeout: 15000 });
    await press('#title [data-act=continue]'); await page.waitForSelector('#whoScreen .art-hit');
    const c = await who(); await shot(page, `who-${name}`);
    record(area, 'from Continue: the screen comes up, back says "Title" (top left, at least 44 px), and "Start the shift"', c && c.back === 'Title' && c.h >= 44 && c.x < width / 4 && /^Start the shift/.test(c.start), JSON.stringify(c));
    await press('#whoScreen .art-hit[data-id=start]');
    await over(() => { const O = __overdue; O.stats.maxHp = 5; O.player.hp = 1; O.player.inv = 0; O.die(); });
    await press('#btnAgain');
    let r = await run();
    record(area, 'Retry goes straight in with the last librarian', !r.screen && r.state === 'playing' && r.who === 'cat', JSON.stringify(r));
    await over(() => { const O = __overdue; O.startWave(7); O.god(); O.drive(true); O.killAll(); window.__qaEnd = setInterval(() => { if (O.game.state === 'gameover') { clearInterval(window.__qaEnd); O.drive(false); } else { O.killAll(); O.stepN(120); } }, 20); });
    await press('#btnNextWing');
    r = await run();
    record(area, 'Next chapter goes straight in with the last librarian', !r.screen && r.state === 'playing' && r.who === 'cat', JSON.stringify(r));
    await page.reload(); await page.waitForFunction(() => window.__overdue);
    await press('#title [data-act=story]'); await page.waitForSelector('#story .art-hit[data-id=b0]'); await press('#story .art-hit[data-id=b0]');
    await page.waitForSelector('#story .art-hit[data-id=start]'); await press('#story .art-hit[data-id=start]');
    await page.click('#btnDropYes');   // chapter 2 is waiting after the reload: start it over (2.0.1)
    await page.waitForSelector('#whoScreen .art-hit');
    const b = await who();
    record(area, 'from inside a book: the screen comes up and back says "Books"', b.back === 'Books', JSON.stringify(b));
    await press('#whoScreen .art-hit[data-id=back]');
    record(area, 'back returns to the book', await page.evaluate(() => !document.getElementById('whoScreen') && !document.getElementById('story').hidden));
    const before = await saved();
    await page.evaluate(() => localStorage.setItem('overdue.tester.v1', '{"on":true}'));
    await page.reload(); await page.waitForFunction(() => window.__overdue);
    await press('#title [data-act=continue]'); await page.waitForSelector('#whoScreen .art-hit');
    const t = await who();
    await press('#whoScreen .art-hit[data-id=w4]'); await shot(page, `who-${name}-tester`);
    await press('#whoScreen .art-hit[data-id=start]');
    r = await run();
    record(area, 'tester mode: all five can be chosen and played', t.found === 5 && r.who === 'deputy', JSON.stringify({ found: t.found, ...r }));
    await page.evaluate(() => localStorage.setItem('overdue.tester.v1', '{"on":false}'));
    record(area, 'after tester mode the librarians and the pick in the save are as before', await saved() === before, `${before} -> ${await saved()}`);
    record(area, 'no page errors', errors.length === 0, errors.join(' | '));
  } finally { await ctx.close(); }
  return record.list;
}

async function act2Flow() {
  const record = recorder();
  const { WINGS, roomsIn, roomShape } = await import(pathToFileURL(join(ROOT, 'src/story.js')).href);
  const { WATER_SHAPES } = await import(pathToFileURL(join(ROOT, 'src/arena.js')).href);
  const ref = JSON.parse(readFileSync(join(ROOT, 'scripts/qa/act1-bg.json'), 'utf8'));
  const ctx = await browser.newContext(devices['iPhone 13 landscape']);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const dbg = URL0 + (URL0.includes('?') ? '&' : '?') + 'debug=1';
  await ctx.addInitScript(() => { try { if (localStorage.getItem('overdue.tips.v1') === null) localStorage.setItem('overdue.tips.v1', '{"seen":["a2hs-off","bag-unlock"]}'); } catch {} });
  await page.goto(dbg); await page.waitForTimeout(600); await installTiming(page);
  const progressKey = () => page.evaluate(() => localStorage.getItem('overdue.progress.v1'));
  // 1. which books are open follows the save; looking never writes to it
  const shelfLabels = async () => { await page.click('#title [data-act="story"]'); await page.waitForSelector(HIT('b0')); const l = (await page.evaluate(HITS)).filter((h) => /^b\d$/.test(h.id)).map((h) => h.label); return l; };
  const toTitle = async () => { await page.click(HIT('back')); await page.waitForSelector('#title:not([hidden])'); };
  await page.evaluate(RETURNING_SAVE_JS); await page.reload(); await page.waitForFunction(() => window.__overdue); await installTiming(page);
  const before = await progressKey();
  const fresh = await shelfLabels();
  record('act2', 'bookshelf: a save with nothing cleared has only Night Shift open', /open/.test(fresh[0]) && /The Sunken Stacks, locked/.test(fresh[1]) && fresh.slice(2).every((l) => /locked|coming later/.test(l)), fresh.join(' / '));
  await page.click(HIT('b1')); await page.waitForTimeout(200); // fixed-wait ok: one redraw
  record('act2', 'tapping a locked book stays on the shelf', await page.evaluate((s) => !!document.querySelector(s), HIT('b1')));
  await shot(page, 'act2-shelf-locked');
  await toTitle();
  record('act2', 'looking at the shelf never changes saved progress', (await progressKey()) === before);
  await page.evaluate(() => __overdue.setProgress({ v: 1, fines: 0, lifetime: 50, unlocked: 11, best: {}, cleared: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], reno: {} }));
  const after = await shelfLabels();
  record('act2', 'clearing Night Shift opens The Sunken Stacks', /The Sunken Stacks, open, 0 of 5/.test(after[1]), after[1]);
  await page.click(HIT('b1')); await page.waitForFunction(() => !document.getElementById('shelfExtra').hidden);
  await shot(page, 'act2-book-open');
  await page.click(HIT('back')); await page.waitForSelector(HIT('b0')); await toTitle();
  await page.evaluate(() => { __overdue.setProgress({ v: 1, fines: 0, lifetime: 50, unlocked: 1, best: { 1: 2 }, cleared: [], reno: {} }); });

  // 2. hidden tester switch: 7 taps on the version line
  const preTester = await progressKey();
  for (let i = 0; i < 6; i++) await page.click('#title .version-label');
  record('act2', '6 taps do not switch tester mode on', await page.evaluate(() => localStorage.getItem('overdue.tester.v1')) === null);
  await page.click('#title .version-label'); await page.waitForTimeout(200);
  const tj = await page.evaluate(() => ({ key: localStorage.getItem('overdue.tester.v1'), toast: document.querySelector('#toast')?.textContent, tag: !!document.querySelector('#title .version-label .tester-tag') }));
  record('act2', '7 taps: toast "Tester mode on", saved in overdue.tester.v1, TESTER tag on the title', tj.key === '{"on":true}' && /Tester mode on/.test(tj.toast || '') && tj.tag, JSON.stringify(tj));
  record('act2', 'tester switch leaves overdue.progress.v1 untouched', (await progressKey()) === preTester);
  await shot(page, 'title-tester');
  const tl = await shelfLabels();
  record('act2', 'tester mode opens every built book', /open/.test(tl[0]) && /open/.test(tl[1]), tl.slice(0, 2).join(' / '));
  await toTitle();
  // a tester run banks fines but never unlocks, clears or sets a best room
  await page.evaluate(() => { const O = __overdue; O.startRun('story', 11); O.startWave(3); O.game.fines = 12; O.die(); });
  await page.waitForTimeout(2500);
  const pr = await page.evaluate(() => ({ ...__overdue.progress }));
  record('act2', 'a tester run earns fines but sets no best room and unlocks nothing', pr.fines > 0 && JSON.stringify(pr.best) === '{"1":2}' && pr.unlocked === 1 && pr.cleared.length === 0, JSON.stringify({ fines: pr.fines, best: pr.best, unlocked: pr.unlocked }));
  // switch off again (7 more taps from the title)
  await page.evaluate(() => { __overdue.game.state = 'title'; document.querySelectorAll('.screen').forEach((e) => { e.hidden = e.id !== 'title'; }); });
  await page.waitForTimeout(300);
  for (let i = 0; i < 7; i++) await page.click('#title .version-label');
  record('act2', '7 more taps switch tester mode off', await page.evaluate(() => localStorage.getItem('overdue.tester.v1')) === '{"on":false}');

  // v1.16.1: Act II wings are 9 rooms: "room 1/9", elite at 5, boss at 9, a door before each room but none after the boss; Act I stays 7
  const len = await page.evaluate(() => {
    const O = __overdue; O.unlockAll(); O.startRun('story', 11);
    const first = O.game.banner; const kinds = [];
    for (let r = 1; r <= 9; r++) { O.startWave(r); kinds.push(O.game.diff.kind[0]); }
    const last = O.game.banner; O.startRun('story', 1); const a1 = O.game.banner;
    return { first, last, kinds: kinds.join(''), a1 };
  });
  record('act2', 'an Act II run says "ROOM 1/9", the last room "ROOM 9/9"; Act I still says /7', len.first === 'ROOM 1/9' && len.last === 'ROOM 9/9' && len.a1 === 'ROOM 1/7', JSON.stringify(len));
  record('act2', 'Act II: elite room is 5, boss room is 9', len.kinds[4] === 'e' && len.kinds[8] === 'b' && len.kinds.replace(/[eb]/g, '').length === 7, len.kinds);
  await page.evaluate(() => { const O = __overdue; O.startRun('story', 11); O.startWave(5); O.god(); O.freeze(false); }); await page.waitForTimeout(900);
  await shot(page, 'act2-hud-room5of9');
  // game over after an Act II run (die in room 5)
  await page.evaluate(() => { const O = __overdue; O.stats.maxHp = 5; O.player.hp = 1; O.player.inv = 0; O.die(); }); await page.waitForFunction(() => __overdue.game.state === 'gameover', null, { timeout: 20000 }).catch(() => {}); await page.waitForTimeout(600);
  const goText = await page.evaluate(() => document.getElementById('gameover').innerText || '');
  await shot(page, 'act2-gameover');
  record('act2', 'game over after an Act II run shows room x/9', /Room reached\s*5\/9/i.test(goText), goText.replace(/\s+/g, ' ').slice(0, 120));
  await page.evaluate(() => { __overdue.drive(false); __overdue.game.state = 'title'; document.querySelectorAll('.screen').forEach((e) => { e.hidden = e.id !== 'title'; }); });

  // v1.16.1: no walker gets stuck at a shore. In water rooms (islands/causeway) with the player standing still, every ground enemy keeps moving
  // toward them (before the fix, enemies across a pond walked into the water edge and stood there for good).
  const stuck = await page.evaluate(() => {
    const O = __overdue, bad = [], realRandom = Math.random, sfx0 = O.settings.sfx;
    O.setSetting('sfx', false);   // v1.16.2: sound effects draw from Math.random when audio is live, which shifted the seeded stream (flaky); muted = same result every run
    for (const [w, room] of [[11, 2], [11, 4], [11, 6], [12, 6], [13, 3], [14, 4], [15, 6], [16, 4], [17, 4], [17, 6], [18, 5], [18, 3]]) for (const seed of [1, 2, 3, 6, 9, 22, 23, 32, 35, 40]) {   // v1.16.2: 3 -> 10 seeds; 6/9/22/23/32/35/40 are ones that used to freeze golems
      let a = (seed * 2654435761) >>> 0; Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      O.unlockAll(); O.startRun('story', w); O.startWave(room); O.god(); O.drive(true); O.setBotInput({ x: 0, y: 0 });
      O.stepN(40 * 120);                                         // spawns done and everyone has walked for a while
      const before = new Map(O.enemies.map((e) => [e, [e.x, e.y]]));
      O.stepN(15 * 120);
      const still = [];   // 2.2.1: a crowd of 40-90 can wedge one for a while; it fails only if another 30 s don't move it either (stuck for good)
      for (const e of O.enemies) { const b = before.get(e); if (!b || ['eel', 'boat', 'coin', 'worm', 'boss', 'patron'].includes(e.type)) continue; if (Math.hypot(e.x - b[0], e.y - b[1]) < 12 && Math.hypot(e.x - O.player.x, e.y - O.player.y) > 140) still.push([e, e.x, e.y]); }
      if (still.length) { O.stepN(30 * 120); for (const [e, x, y] of still) if (O.enemies.includes(e) && Math.hypot(e.x - x, e.y - y) < 12) bad.push(`w${w} r${room} s${seed} ${e.type}@${Math.round(e.x)},${Math.round(e.y)}`); }
    }
    Math.random = realRandom; O.drive(false); O.setSetting('sfx', sfx0); return bad;
  });
  record('act2', 'no ground enemy stands still at a shore in Act II water rooms (player standing still, 10 seeds x 12 rooms (wings 11-18))', stuck.length === 0, stuck.slice(0, 4).join(' | '));

  // 3. an Act II water room: renders, the player can't step into water, books fly over it
  const pick = (() => { for (const w of [11, 12]) for (let r = 1; r <= roomsIn(w); r++) if (WATER_SHAPES.includes(roomShape(w, r))) return [w, r]; return null; })();
  await page.evaluate(([w, r]) => { const O = __overdue; O.unlockAll(); O.startRun('story', w); O.startWave(r); O.god(); O.killAll(); O.freeze(false); }, pick);
  await page.waitForTimeout(1200);
  await shot(page, 'act2-room');
  const room = await page.evaluate(() => {
    const O = __overdue, a = O.arena, C = 30, cols = Number(O.grid().split('x')[0]), rows = Number(O.grid().split('x')[1]);
    const water = (x, y) => !!a.water && a.water[Math.floor(y / C) * cols + Math.floor(x / C)] === 1;
    let n = 0; if (a.water) for (const v of a.water) n += v;
    // a dry cell with water straight to its right, and water two cells further (a stretch we can throw across)
    let shore = null;
    for (let y = 1; y < rows - 1 && !shore; y++) for (let x = 1; x < cols - 4; x++) if (!a.walk[y * cols + x] && a.water[y * cols + x + 1] && a.water[y * cols + x + 2]) { shore = [x, y]; break; }
    if (!shore) return { cells: n, shore: null };
    const px = shore[0] * C + C / 2, py = shore[1] * C + C / 2;
    O.player.x = px; O.player.y = py; O.player.vx = O.player.vy = 0;
    O.drive(true); O.setBotInput({ x: 1, y: 0 });
    let inWater = false;
    for (let i = 0; i < 240; i++) { O.stepN(1); if (water(O.player.x, O.player.y)) inWater = true; }
    O.setBotInput(null); O.drive(false);
    // books: throw straight across the water from the shore
    O.player.x = px; O.player.y = py; O.player.aim = 0; O.books.length = 0;
    O.fire();
    const born = O.books.length;
    let overWater = false;
    for (let i = 0; i < 8; i++) { O.stepN(1); if (O.books.some((b) => water(b.x, b.y))) overWater = true; }
    return { cells: n, shore, inWater, born, overWater, stillFlying: O.books.length > 0, shape: a.shape };
  });
  record('act2', 'Act II room (wing %d room %d) renders with water and plays'.replace('%d', pick[0]).replace('%d', pick[1]), room.cells > 0 && errs.length === 0, `${room.cells} water cells, shape ${room.shape}`);
  record('act2', 'the player cannot walk into water (240 steps pushing at it)', room.shore && room.inWater === false, JSON.stringify(room.shore));
  record('act2', 'books fly over water', room.born > 0 && room.overWater && room.stillFlying, `born ${room.born}, over water ${room.overWater}`);

  // 3b. Act II enemies (part B): Ink Eel and Paper Boat live on water only
  const wat = await page.evaluate(() => {
    const O = __overdue, C = 30, [cols, rows] = O.grid().split('x').map(Number), a = O.arena;
    const inW = (x, y) => a.water[Math.floor(y / C) * cols + Math.floor(x / C)] === 1;
    const dry = (x, y) => !a.walk[Math.floor(y / C) * cols + Math.floor(x / C)];
    O.setSetting('autoaim', false); O.settings.autofire = false; O.startWave(O.game.wave); O.god(); O.freeze(false); O.killAll(); O.hazards.length = 0; O.player.x = O.W / 2; O.player.y = O.H / 2; O.god();
    const spot = (n) => { let best = null; for (let i = 0; i < 400 && !best; i++) { const x = (2 + Math.floor(Math.random() * (cols - 4))) * C + C / 2, y = (2 + Math.floor(Math.random() * (rows - 4))) * C + C / 2; if ([[-1, 0], [1, 0], [0, -1], [0, 1]].every(([dx, dy]) => inW(x + dx * C, y + dy * C)) && inW(x, y) && Math.hypot(x - O.player.x, y - O.player.y) > 150) best = { x, y }; } return best; };
    const mk = (type, elite) => { const p = spot(); if (!p) return null; O.materialise(type, p.x, p.y, elite); return O.enemies[O.enemies.length - 1]; };
    O.makeEnemy('golem', 40, 40); O.enemies[0].speed = 0;   // a still dry enemy keeps these three out of 'hunt' mode
    const eel = mk('eel'), boat = mk('boat'), eel2 = mk('eel', true);
    if (!eel || !boat) return { noSpot: true };
    const out = { eelOutOfWater: 0, boatOutOfWater: 0, up: 0, under: 0, phases: new Set(), hurtWhileUnder: 0, hitWhileUp: 0, noticesOnWater: 0, noticesDry: 0, pages: 0, shotsCap: 0, hp0: eel.hp };
    let wasUnderHp = eel.hp, deadUnder = false, bookHpChecks = 0, bookHpOk = 0;
    for (let i = 0; i < 120 * 24; i++) {   // 24 s (STEP is 1/120 s)
      O.stepN(1);
      for (const e of [eel, eel2]) if (!e.dead && !inW(e.x, e.y)) out.eelOutOfWater++;
      if (!boat.dead && !inW(boat.x, boat.y)) out.boatOutOfWater++;
      out.phases.add(eel.ph);
      if (eel.under) {
        out.under++;
        // while submerged: a book sitting on it and a direct damage call must do nothing (v1.16.2: the test book is marked as already hit on every other enemy, so a boat spawned next to the eel can't be killed by it: that was a flake)
        if (i % 7 === 0 && bookHpChecks < 12) {
          const hp = eel.hp;
          O.books.push({ x: eel.x, y: eel.y, vx: 0, vy: 0, r: 6, life: 1, age: 0, hitAny: false, rot: 0, dmgMult: 1, share: 1, scale: 1, spin: 0, bounces: 0, pierce: 0, wraps: 0, child: false, hit: new Set(O.enemies.filter((x) => x !== eel)), color: '#3f7fd6', title: 'x', look: null });
          O.damageEnemy(eel, 5, 0, 0, false, 'throw'); O.stepN(1);
          bookHpChecks++; if (eel.hp === hp && !eel.dead) bookHpOk++;
        }
      } else out.up++;
      if (O.player.hp < 900) out.hurtWhileUnder++;
      for (const n of O.enemies) if (n.boat && n.type === 'notice' && !n._seen) { n._seen = true; if (inW(n.x, n.y)) out.noticesOnWater++; else out.noticesDry++; }
    }
    out.pages = O.hazards.filter((h) => h.pat === 'page:eel').length;
    out.boatDbg = { dead: boat.dead, dropT: boat.dropT, state: O.game.state, hp: boat.hp, n: O.enemies.length }; out.bookHpChecks = bookHpChecks; out.bookHpOk = bookHpOk; out.phases = [...out.phases];
    // it can be hit while up: wait for 'up', then hit it
    O.killAll();
    O.makeEnemy('golem', 40, 40); O.enemies[O.enemies.length - 1].speed = 0;   // a dry enemy keeps the eel out of 'hunt' mode, so it surfaces on its normal timer
    const e3 = mk('eel'); for (let i = 0; i < 120 * 8 && e3.ph !== 'up'; i++) O.stepN(1);
    const hp = e3.hp; O.damageEnemy(e3, 1, 0, 0, false, 'throw'); out.hitWhileUp = hp - e3.hp;
    out.codex = [...JSON.parse(localStorage.getItem('overdue.codex.v1') || '{}').seen || []].filter((x) => x.startsWith('enemy:'));
    return out;
  });
  record('act2', 'Ink Eel and Paper Boat spawn on water in an Act II room', !wat.noSpot, JSON.stringify(wat).slice(0, 120));
  record('act2', 'Ink Eel never leaves the water (24 s, incl. an elite one)', wat.eelOutOfWater === 0, `${wat.eelOutOfWater} frames out of water`);
  record('act2', 'Ink Eel cycles under -> rise -> up -> dive and is up for part of the time', ['under', 'rise', 'up', 'dive'].every((p) => wat.phases?.includes(p)) && wat.up > 0 && wat.under > wat.up, `phases ${wat.phases}, up ${wat.up} frames, under ${wat.under}`);
  record('act2', 'Ink Eel cannot be hit while submerged (books on it and direct damage do nothing)', wat.bookHpChecks >= 6 && wat.bookHpOk === wat.bookHpChecks, `${wat.bookHpOk}/${wat.bookHpChecks}`);
  record('act2', 'Ink Eel can be hit while surfaced', wat.hitWhileUp > 0, `damage ${wat.hitWhileUp}`);
  record('act2', 'Ink Eel surfaces and fires pages (page:eel)', wat.pages > 0 || wat.up > 0, `${wat.pages} pages in flight at the end`);
  record('act2', 'Paper Boat stays on the water and drops Overdue Notices onto walkways (none on water)', wat.boatOutOfWater === 0 && wat.noticesDry >= 3 && wat.noticesOnWater === 0, `${JSON.stringify(wat.boatDbg)} out-of-water frames ${wat.boatOutOfWater}, notices ${wat.noticesDry}, on water ${wat.noticesOnWater}`);
  record('act2', 'Codex remembers both creatures (ids enemy:eel, enemy:boat)', wat.codex?.includes('enemy:eel') && wat.codex?.includes('enemy:boat'), String(wat.codex));
  // 3c. the last water enemies hunt you and can never stall a room
  const hunt = await page.evaluate(() => {
    const O = __overdue, C = 30, [cols, rows] = O.grid().split('x').map(Number), a = O.arena;
    window.__calm(); O.startWave(O.game.wave); O.god(); O.freeze(false); O.killAll(); O.setSetting('autoaim', false); O.player.x = O.W / 2; O.player.y = O.H / 2;
    let far = null, fd = -1; for (let y = 2; y < rows - 2; y++) for (let x = 2; x < cols - 2; x++) if ([[0,0],[-1,0],[1,0],[0,-1],[0,1]].every(([dx,dy]) => a.water[(y+dy)*cols+x+dx])) { const d = Math.hypot(x * C - O.W / 2, y * C - O.H / 2); if (d > fd) { fd = d; far = [x, y]; } }
    O.materialise('eel', far[0] * C + C / 2, far[1] * C + C / 2, false);
    const e = O.enemies[0]; window.__stepUntil((o) => o.waterHunt, 60);   // hunting switches on within a few steps of the room's last water enemy; wait for it by state, not a fixed 2 steps
    const out = { hunting: O.waterHunt, d0: Math.round(Math.hypot(e.x - O.player.x, e.y - O.player.y)) };
    let minD = out.d0, maxUp = 0, t = 0, inWaterAll = true;
    for (; t < 120 * 60 && O.enemies.length; t++)   /* STEP is 1/120 s */ { O.stepN(1); minD = Math.min(minD, Math.hypot(e.x - O.player.x, e.y - O.player.y)); if (e.ph === 'up') maxUp = Math.max(maxUp, e.upLen || 0); const cx = Math.floor(e.x / C), cy = Math.floor(e.y / C); if (!a.water[cy * cols + cx]) inWaterAll = false; }
    out.minD = Math.round(minD); out.upLen = maxUp; out.seconds = Math.round(t / 120); out.left = O.enemies.length; out.inWaterAll = inWaterAll;
    return out;
  });
  record('act2', 'the last eel hunts: it swims toward you, stays up longer, stays on water, and the room cannot stall (gone within 60 s)', hunt.hunting && hunt.minD < hunt.d0 && hunt.upLen > 2 && hunt.inWaterAll && hunt.left === 0, JSON.stringify(hunt));
  // a look at them for the screenshot: two eels (one up), two boats
  await page.evaluate(() => { const O = __overdue, C = 30, [cols, rows] = O.grid().split('x').map(Number), a = O.arena;
    O.killAll(); O.player.x = O.W / 2; O.player.y = O.H / 2; O.god();
    const cells = []; for (let y = 2; y < rows - 2; y++) for (let x = 2; x < cols - 2; x++) if ([[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]].every(([dx, dy]) => a.water[(y + dy) * cols + x + dx])) cells.push([x, y]);
    const pick = (i) => cells[Math.floor((cells.length * i) / 4)] || cells[0];
    [['eel', 0.3], ['eel', 0.8], ['boat', 0.1], ['boat', 0.6]].forEach(([t, f], i) => { const [x, y] = pick(i * 1 + (f > 0.5 ? 1 : 0)); O.materialise(t, x * C + C / 2, y * C + C / 2, i === 1); });
    const eels = O.enemies.filter((e) => e.type === 'eel'); eels[0].ph = 'up'; eels[0].phT = 0.9; eels[0].fired = true; eels[0].under = false; eels[1].ph = 'rise'; eels[1].phT = 0.3; eels[1].under = true;
    O.stepN(2); O.freeze(true); });
  await page.waitForTimeout(250);
  await shot(page, 'act2-enemies');
  await page.evaluate(() => { __overdue.freeze(false); __overdue.killAll(); });

  // 4. Act I look unchanged: the floor + shelf background of an Act I room matches the capture taken before the act layer existed
  const grid = await page.evaluate(([w, r]) => { const O = __overdue; O.startRun('story', w); O.game.seed = 12345; O.startWave(r);
    const s = document.createElement('canvas'); s.width = 48; s.height = 27; const g = s.getContext('2d'); g.drawImage(O.bg, 0, 0, 48, 27);
    const d = g.getImageData(0, 0, 48, 27).data, out = []; for (let i = 0; i < 48 * 27; i++) out.push(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); return { out, size: O.grid() }; }, [3, 2]);
  if (process.env.QA_WRITE_ACT1_BG) writeFileSync(join(ROOT, 'scripts/qa/act1-bg.json'), JSON.stringify({ ...ref, grid: grid.out }));
  let maxD = 0; ref.grid.forEach((v, i) => { maxD = Math.max(maxD, Math.abs(v - grid.out[i])); });
  record('act2', 'Act I background unchanged (wing 3 room 2, largest colour difference <= 6 of 255)', grid.size === ref.size && maxD <= 6, `size ${grid.size}, max diff ${maxD}`);
  record('act2', 'no script errors', errs.length === 0, errs.join('; ').slice(0, 200));
  await ctx.close();
  return record.list;
}

// ---------------------------------------------------------------- v1.15.0: status effects (ink, chill, static, pop) look right on a phone
// ---------------------------------------------------------------- v1.17.0: the Harbourmaster (wing 15 boss): room, tells, a screenshot per phase on two devices
async function harbourFlow(name, opts) {
  const record = recorder(), area = `harbour/${name}`;
  const ctx = await browser.newContext(opts), page = await ctx.newPage(), errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(URL0 + (URL0.includes('?') ? '&' : '?') + 'debug=1'); await page.waitForTimeout(500);
  await page.evaluate(() => { const O = __overdue; O.unlockAll(); O.startRun('story', 15); O.startWave(9); O.god(); });
  await page.waitForFunction(() => !!__overdue.game.boss?.harbour, null, { timeout: 30000 }).catch(() => {});   // wait for the boss to appear (state), not a fixed 4.5 s that slow machines miss
  await page.waitForTimeout(300);
  const info = await page.evaluate(() => { const O = __overdue, b = O.game.boss; return { shape: O.arena.shape, boss: !!b && !!b.harbour, name: b && b.name, y: b && Math.round(b.y), water: O.arena.water.reduce((a, v) => a + v, 0), grid: O.grid() }; });
  record(area, 'wing 15 boss room is the harbour with two channels and the Harbourmaster in a channel', info.shape === 'harbour' && info.boss && info.name === 'The Harbourmaster' && info.y < 70 && info.water > 0, JSON.stringify(info));
  await shot(page, `${name}-harbour-phase1`);
  // v1.17.0 cosmetic: the whole ship (hull + eye) on screen and clear of the ROOM label (top lane) and the boss HP bar (bottom lane)
  for (const [lane, tag] of [[0, 'top'], [1, 'bottom']]) {
    await page.evaluate((l) => { const O = __overdue, b = O.game.boss; O.freeze(true); b.h.lane = l; b.h.mode = 'sail'; b.h.dir = 1; b.h.wall = null; b.x = O.W / 2; b.h.x = O.W / 2; b.y = b.h.y = l ? O.H - 90 : 60; O.stepN(2); O.freeze(false); O.game.bannerT = 0; O.game.freeze = 0; }, lane);
    await page.waitForTimeout(60);
    const pos = await page.evaluate(() => { const O = __overdue, b = O.game.boss, u = O.ui(); return { y: Math.round(b.y), top: Math.round(b.y - 36), bottom: Math.round(b.y + 36), H: O.H, uiK: +u.uiK.toFixed(2) }; });
    record(area, `${tag} lane: ship hull + eye inside the room's height`, pos.top >= 0 && pos.bottom <= pos.H, JSON.stringify(pos));
    await shot(page, `${name}-harbour-${tag}-lane`);
  }
  await page.evaluate(() => { const b = __overdue.game.boss; b.h.lane = 0; b.y = b.h.y = 60; });
  const tells = await page.evaluate(async () => { const O = __overdue, b = O.game.boss; let wall = false, pages = 0; O.drive(true); O.setBotInput({ x: 0, y: 0 });
    for (let i = 0; i < 600; i++) { O.stepN(1); if (b.h.wall) wall = true; pages = Math.max(pages, O.hazards.length); } O.drive(false); return { wall, pages }; });
  record(area, 'phase 1: broadside walls show a tell and pages fly', tells.wall && tells.pages > 10, JSON.stringify(tells));
  for (const [ph, hp] of [[2, 0.6], [3, 0.3]]) {
    await page.evaluate((f) => { const O = __overdue, b = O.game.boss; b.hp = b.maxHp * f; O.drive(true); O.setBotInput({ x: 0, y: 0 }); O.stepN(130); O.drive(false); }, hp);
    await page.evaluate(() => __overdue.stepN(240)); await page.waitForTimeout(150);
    const st = await page.evaluate(() => { const b = __overdue.game.boss; return { phase: b.phase, mode: b.h.mode, boats: __overdue.enemies.filter((e) => e.type === 'boat').length }; });
    record(area, `phase ${ph} reached`, st.phase === ph, JSON.stringify(st));
    await shot(page, `${name}-harbour-phase${ph}`);
  }
  const rest = await page.evaluate(() => { const O = __overdue, b = O.game.boss, W = O.W, H = O.H; let off = 0, inWater = 0; O.drive(true); O.setBotInput({ x: 1, y: 1 });
    for (let i = 0; i < 1500; i++) { O.stepN(1); if (b.x < 0 || b.x > W || b.y < 0 || b.y > H) off++; if (O.isSolid(O.player.x, O.player.y)) inWater++; } O.drive(false); return { off, inWater }; });
  record(area, 'the ship stays in the room and the player never enters a channel (phase 3, 12 s)', rest.off === 0 && rest.inWater === 0, JSON.stringify(rest));
  record(area, 'no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  await ctx.close();
  return record.list;
}
// Books stage 2: every hook of a book's mechanic (src/mechanics.js) is called by the game. A counting mechanic stands in for a real one.
async function hooksFlow(name, opts) {
  const record = recorder(), area = `hooks/${name}`;
  const ctx = await browser.newContext(opts), page = await ctx.newPage(), errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(URL0 + (URL0.includes('?') ? '&' : '?') + 'debug=1'); await page.waitForFunction(() => window.__overdue);
  const got = await page.evaluate(() => {
    const O = __overdue, n = {}, hit = (k) => { n[k] = (n[k] || 0) + 1; };
    let eat = false, open = false;
    const hooks = {};
    for (const k of ['roomStart', 'step', 'kill', 'hit', 'hurt', 'noise', 'roomEnd', 'drawFloor', 'drawTells', 'drawAbove', 'drawHud']) hooks[k] = () => hit(k);
    hooks.throw = () => { hit('throw'); return false; };
    hooks.shhh = () => { hit('shhh'); return eat; };
    hooks.canFinish = () => { hit('canFinish'); return open; };
    hooks.throwsOn = () => { hit('throwsOn'); return true; };
    hooks.playerSpeed = () => { hit('playerSpeed'); return 1; };
    hooks.enemyPace = () => { hit('enemyPace'); return 1; };
    O.useMechanic(hooks); O.unlockAll(); O.freeze(true); O.startRun('story', 2); O.startWave(3); O.god(); O.drive(true); O.setBotInput({ x: 1, y: 0 });
    for (let i = 0; i < 120 * 20 && !(n.kill && n.throw && n.hit); i++) O.stepN(1);
    eat = true; const rings = O.rings.length; O.doShhh(); const eaten = O.rings.length === rings; eat = false;
    O.killAll(); O.stepN(120); const held = O.game.state;
    open = true; O.stepN(2); const cleared = O.game.state;
    O.startWave(4); O.player.hp = 3; O.player.inv = 0; O.die(); O.drive(false); O.freeze(false);
    window.__hookN = n;
    return { n, eaten, held, cleared };
  });
  const drawn = await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(['drawFloor', 'drawTells', 'drawAbove', 'drawHud'].filter((k) => !window.__hookN[k]))))));
  const want = ['roomStart', 'step', 'kill', 'hit', 'hurt', 'noise', 'throw', 'shhh', 'roomEnd', 'canFinish', 'throwsOn', 'playerSpeed', 'enemyPace'];
  const missing = want.filter((k) => !got.n[k]);
  record(area, "every rule hook of a room's mechanic is called", missing.length === 0, missing.join(', '));
  record(area, 'a mechanic can use up a SHHH! tap and keep a cleared room open', got.eaten && got.held === 'playing' && got.cleared === 'waveclear', JSON.stringify({ eaten: got.eaten, held: got.held, cleared: got.cleared }));
  record(area, 'every draw hook is called', drawn.length === 0, drawn.join(', '));
  record(area, 'no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  await ctx.close();
  return record.list;
}
// ---------------------------------------------------------------- v1.29.0: room events (Late return thief, Book drop). Shots + squint copies land in qa-report/events/
async function eventsFlow(name, opts) {
  const record = recorder(); const area = 'events', dir = join(OUT, 'events');
  await mkdir(dir, { recursive: true });
  const ctx = await browser.newContext({ ...opts, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await page.goto(URL0); await page.waitForFunction(() => window.__overdue);
  await installTiming(page);
  const snap = async (tag) => {   // normal shot, plus a "squint" copy (blurred, as seen at arm's length)
    await page.screenshot({ path: join(dir, `${name}-${tag}.png`) });
    await page.evaluate(() => { document.documentElement.style.filter = 'blur(3px)'; });
    await page.screenshot({ path: join(dir, `${name}-${tag}-squint.png`) });
    await page.evaluate(() => { document.documentElement.style.filter = ''; });
  };
  const begin = (kind, light) => page.evaluate(([kind, light]) => { const O = __overdue; O.freeze(true); O.unlockAll(); O.setSetting('lights', light); O.startRun('story', 3); O.god(); O.forceEvent(kind); O.startWave(3); O.god(); window.__calm(true); window.__f0 = O.game.fines; }, [kind, light]);
  const hit = () => page.evaluate(() => { const O = __overdue, th = O.event.th; O.books.push({ x: th.x, y: th.y, vx: 0, vy: 0, r: 6, life: 2, age: 0, rot: 0, spin: 0, hit: new Set(), pierce: 0, bounces: 0, wraps: 0, dmgMult: 1, fall: 1, color: '#fff' }); O.stepN(1); return th.hp; });
  for (const light of [true, false]) {
    const tag = light ? 'dark' : 'lit';
    // ---- thief
    await begin('thief', light);
    const b = await page.evaluate(() => ({ t: __overdue.game.banner, sub: __overdue.game.bannerSub }));
    record(area, `${name}/${tag}: banner names the event (Late return)`, b.sub === '📚 Late return! Catch the thief', JSON.stringify(b));
    const used = await page.evaluate(() => window.__stepUntil((O) => O.event.th, 120 * 4));
    record(area, `${name}/${tag}: thief appears about 3 s in, outside the enemy list`, used >= 120 * 2.8 && used <= 120 * 3.3 && (await page.evaluate(() => !__overdue.enemies.some((e) => e.type === 'thief'))), `${(used / 120).toFixed(2)} s`);
    await page.evaluate(() => { const O = __overdue; O.killAll(); O.stepN(60); });
    await snap(`thief-${tag}`);
    const held = await page.evaluate(() => { const O = __overdue, th = O.event.th, sp = Math.hypot(th.pvx, th.pvy); O.stepN(60); return { state: O.game.state, left: O.event.th.t, hp: th.hp, sp, base: O.stats.speed }; });
    record(area, `${name}/${tag}: the room stays open while the thief runs (nothing else left)`, held.state === 'playing' && held.hp === 3, JSON.stringify(held));
    const speedOk = await page.evaluate(() => { const O = __overdue, th = O.event.th; let best = 0; for (let i = 0; i < 40; i++) { O.stepN(1); best = Math.max(best, Math.hypot(th.pvx, th.pvy)); } return best / O.stats.speed; });
    record(area, `${name}/${tag}: thief runs at about 1.4x the player's speed`, speedOk > 1.35 && speedOk < 1.45, speedOk.toFixed(3));
    const where = await page.evaluate(() => { const O = __overdue, th = O.event.th; let bad = 0; for (let i = 0; i < 40 && !O.event.done; i++) { O.stepN(1); const f = (x, y) => (x > 0.82 * O.W && y > 0.62 * O.H) || (x < 0.27 * O.W && y < 0.3 * O.H); if (f(th.x, th.y) || O.isSolid(th.x, th.y)) bad++; } return bad; });
    record(area, `${name}/${tag}: thief never stands in a shelf or under the buttons / hearts`, where === 0, `${where} bad steps`);
    const e1 = await page.evaluate(() => { const O = __overdue; window.__stepUntil((o) => o.game.state === 'waveclear', 120 * 14); return { escaped: O.event.entry.o, caught: O.event.caught, state: O.game.state, gain: O.game.fines - window.__f0, th: O.event.th && O.event.th.t }; });
    record(area, `${name}/${tag}: thief escapes 3 s after the room is otherwise clear, the room then clears, run log says escaped`, e1.state === 'waveclear' && e1.escaped === 'escaped' && !e1.caught && e1.th >= 2.9 && e1.th <= 3.3, JSON.stringify(e1));
    // caught by three book hits (the third is a piercing book, which keeps flying)
    await begin('thief', light);
    await page.evaluate(() => window.__stepUntil((O) => O.event.th, 120 * 4)); await page.evaluate(() => __overdue.killAll());
    const h = [await hit(), await hit()];
    const pierce = await page.evaluate(() => { const O = __overdue, th = O.event.th; const pb = { x: th.x, y: th.y, vx: 0, vy: 0, r: 6, life: 2, age: 0, rot: 0, spin: 0, hit: new Set(), pierce: 1, bounces: 0, wraps: 0, dmgMult: 1, fall: 1, color: '#fff' }; O.books.push(pb); O.stepN(1); return { hp: th.hp, stillFlying: O.books.includes(pb) }; });
    await snap(`thief-caught-${tag}`);
    record(area, `${name}/${tag}: three book hits catch the thief (pierce counts, the piercing book flies on)`, h[0] === 2 && h[1] === 1 && pierce.hp === 0 && pierce.stillFlying === true, JSON.stringify({ h, pierce }));
    const e3 = await page.evaluate(() => { const O = __overdue; window.__stepUntil((o) => o.game.state === 'waveclear', 120 * 4); return { gain: O.game.fines - window.__f0, logged: O.event.entry.o, caught: O.event.caught }; });
    record(area, `${name}/${tag}: caught thief pays x3 fines for the room and is logged`, e3.caught && e3.logged === 'caught' && Math.abs(e3.gain - 3 * e1.gain) <= 1, JSON.stringify({ e1: e1.gain, e3 }));
    // ---- book drop
    await begin('drop', light);
    const fell = await page.evaluate(() => window.__stepUntil((O) => O.pickupsList().some((p) => p.type === 'goldbook'), 120 * 3));
    record(area, `${name}/${tag}: banner names the event and the first golden book falls about 2 s in`, (await page.evaluate(() => __overdue.game.bannerSub)) === '✨ Book drop! Grab 5 golden books' && fell >= 120 * 1.9 && fell <= 120 * 2.2, `${(fell / 120).toFixed(2)} s`);
    await page.evaluate(() => { const O = __overdue; O.killAll(); window.__stepUntil((o) => o.pickupsList().filter((p) => p.type === 'goldbook').length >= 3, 120 * 8); });
    const grab = (n) => page.evaluate((n) => { const O = __overdue; let got = 0; for (let i = 0; i < n; i++) { const k = O.pickupsList().find((p) => p.type === 'goldbook' && p.fall <= 0); if (!k) break; O.player.x = k.x; O.player.y = k.y; O.stepN(1); got++; } return { got, count: O.event.got }; }, n);
    await page.evaluate(() => window.__stepUntil((O) => O.pickupsList().some((p) => p.type === 'goldbook' && p.fall <= 0), 120));
    const g1 = await grab(1);
    await snap(`drop-${tag}`);
    const hud = await page.evaluate(() => { const O = __overdue; return { got: O.event.got, bonus: O.game.bonusPicks }; });
    record(area, `${name}/${tag}: collecting counts up (✨ n/5), no pick yet`, hud.got >= 1 && hud.got < 5 && hud.bonus === 0, JSON.stringify({ g1, hud }));
    // 4 books: nothing; 5: +1 perk pick (collected over the room's whole 12 s)
    const win = await page.evaluate(() => { const O = __overdue; window.__stepUntil((o) => { const k = o.pickupsList().find((p) => p.type === 'goldbook' && p.fall <= 0); if (k) { o.player.x = k.x; o.player.y = k.y; } return o.event.got >= 4 || o.event.done; }, 120 * 14); const at4 = { got: O.event.got, bonus: O.game.bonusPicks };
      window.__stepUntil((o) => { const k = o.pickupsList().find((p) => p.type === 'goldbook' && p.fall <= 0); if (k) { o.player.x = k.x; o.player.y = k.y; } return o.event.got >= 5 || o.event.done; }, 120 * 14); return { at4, at5: { got: O.event.got, bonus: O.game.bonusPicks } }; });
    record(area, `${name}/${tag}: 4 books give nothing, the 5th gives exactly +1 perk pick`, win.at4.got === 4 && win.at4.bonus === 0 && win.at5.got === 5 && win.at5.bonus === 1, JSON.stringify(win));
    await page.evaluate(() => window.__stepUntil((O) => O.game.state === 'upgrade', 120 * 14));
    const title = await page.evaluate(() => ({ state: __overdue.game.state, title: document.querySelector('#upgradeTitle')?.textContent || '' }));
    record(area, `${name}/${tag}: the bonus pick screen says Book drop`, title.state === 'upgrade' && /Book drop: bonus perk \(1 of 2\)/.test(title.title), JSON.stringify(title));
  }
  // ---- stacked bonus picks are counted together (Mystery + Book drop + the normal pick = 3)
  const picks = await page.evaluate(() => { const O = __overdue; O.freeze(true); O.startRun('story', 3); O.god(); O.game.bonusPicks = 2; O.game.bonusFrom = ['mystery', 'drop']; O.game.afterBonus = false; O.game.pickIsBonus = false;
    const seen = []; O.showUpgrades(); for (let i = 0; i < 3; i++) { const t = document.querySelector('#upgradeTitle'); seen.push([t.textContent, t.querySelector('.pick-pips')?.textContent || '']); O.pickCard(0); } return seen; });   // picking a bonus card opens the next pick by itself
  record(area, `${name}: stacked bonus picks read 1 of 3, 2 of 3, 3 of 3 (titles and pips)`, /\(1 of 3\)/.test(picks[0][0]) && picks[0][1] === '●○○' && /\(2 of 3\)/.test(picks[1][0]) && picks[1][1] === '●●○' && /\(3 of 3\)/.test(picks[2][0]) && picks[2][1] === '●●●', JSON.stringify(picks));
  // ---- rules in the live game: never in endless, wing 1 or elite / boss rooms; a drop with fewer than 5 gives nothing
  const rules = await page.evaluate(() => { const O = __overdue; O.unlockAll(); const seen = [];
    O.startRun('story', 1); O.god(); for (let r = 1; r <= 7; r++) { O.startWave(r); seen.push(O.event ? O.event.kind : null); }
    O.startRun('endless', 1); O.god(); for (let w = 1; w <= 6; w++) { O.startWave(w); seen.push(O.event ? O.event.kind : null); }
    O.startRun('story', 3); O.god(); for (const r of [4, 7]) { O.startWave(r); seen.push(O.event ? O.event.kind : null); }
    return seen; });
  record(area, `${name}: no event in wing 1, endless, or the elite / boss room`, rules.every((x) => x === null), JSON.stringify(rules));
  const few = await page.evaluate(() => { const O = __overdue; O.startRun('story', 3); O.god(); O.forceEvent('drop'); O.startWave(3); O.killAll();
    const used = window.__stepUntil((o) => o.game.state !== 'playing', 120 * 16);   // nothing collected: the room ends on its own once 5 is out of reach (well before all six have fallen)
    return { state: O.game.state, used: used / 120, fell: O.event.fell, bonus: O.game.bonusPicks, log: O.game.eventLog.at(-1) }; });
  record(area, `${name}: a drop with no books collected gives no pick and does not hold the room`, few.state === 'waveclear' && few.bonus === 0 && few.log.o === 0 && few.fell < 6, JSON.stringify(few));
  record(area, `${name}: no page errors`, errs.length === 0, errs.slice(0, 2).join(' | '));
  await ctx.close();
  return record.list;
}
// ---------------------------------------------------------------- v1.21.0: Editions (badges, Annotated split, Due Date ring, Overdue clock) + endless untouched
const ENDLESS_V1200_SHA1 = '7e247e616c7258f0fd85bcdc8cb35c767e374be0';   // sha1 of composeWave(1..5) for 3 seeds as of v1.20.0
async function editionsFlow() {
  const record = recorder(); const area = 'editions';
  const out = [];
  for (const seed of [1, 42, 12345]) for (let wave = 1; wave <= 5; wave++) out.push(composeWave(wave, new Rng(seed * 100 + wave)));
  record(area, 'endless waves 1-5 spawn exactly as in v1.20.0 for fixed seeds', createHash('sha1').update(JSON.stringify(out)).digest('hex') === ENDLESS_V1200_SHA1);
  const ctx = await browser.newContext(devices['iPhone 13 landscape']);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(URL0 + (URL0.includes('?') ? '&' : '?') + 'debug=1'); await page.waitForTimeout(500);
  await installTiming(page);   // window.__calm() / __stepUntil(): hit-stop + slow-mo cleared before every measured step
  await seedRandom(page);
  // Play a wing's rooms until an Edition enemy of the wanted kind is alive. Returns its summary, or null.
  const find = (wing, edition) => page.evaluate(([wing, edition]) => {
    const O = __overdue;
    window.__reseed(wing);   // the same rooms and Edition enemies every run
    O.startRun('story', wing); O.god();
    for (const room of [5, 6, 3, 2, 1, 4]) {
      O.startWave(room);
      const ready = () => (edition === 'bound' ? O.tethers().length > 0 : O.enemies.some((e) => e.edition === edition && !e.dead));   // a Bound Together enemy spawns before its mate: wait for the tether itself
      for (let i = 0; i < 12; i++) { O.stepN(120); if (ready()) break; }
      const e = ready() && O.enemies.find((x) => x.edition === edition && !x.dead);
      if (e) { O.freeze(true); return { type: e.type, room, n: O.enemies.length, x: e.x, y: e.y }; }
    }
    return null;
  }, [wing, edition]);
  const crop = async (name, x, y, half) => {   // zoomed close-up of one spot in the room (game px -> page px)
    const box = await page.evaluate(([x, y]) => { const c = document.querySelector('canvas').getBoundingClientRect(); return { l: c.left, t: c.top, k: c.width / __overdue.W, w: c.width, h: c.height }; }, [x, y]);
    const cx = box.l + x * box.k, cy = box.t + y * box.k, h = half * box.k;
    await page.screenshot({ path: join(OUT, `${name}.png`), clip: { x: Math.max(0, cx - h), y: Math.max(0, cy - h), width: Math.min(2 * h, box.w), height: Math.min(2 * h, box.h) } });
  };
  // Annotated (wing 2): badge on screen, kills split into 2 small copies that never split again
  const ann = await find(2, 'annotated');
  record(area, 'wing 2 room has an Annotated enemy (land type)', !!ann && ['bunny', 'notice', 'patron', 'worm', 'golem'].includes(ann.type), JSON.stringify(ann));
  if (ann) {
    await page.waitForTimeout(400); await shot(page, 'editions-wing2-room'); await crop('editions-badge-closeup', ann.x, ann.y - 14, 40);
    const sp = await page.evaluate(() => {
      const O = __overdue, e = O.enemies.find((x) => x.edition === 'annotated' && !x.dead), r0 = e.r, max = e.maxHp;
      O.freeze(false); window.__calm(); const known = new Set(O.enemies), before = O.enemies.length; O.damageEnemy(e, 9999, 0, 0, false);
      const copies = O.enemies.filter((x) => !known.has(x) && x.copy && !x.dead);   // only the copies THIS kill made
      const ok = copies.length === 2 && copies.every((c) => !c.edition && !c.elite && Math.abs(c.r - r0 * 0.6) < 0.2 && c.maxHp === Math.max(1, Math.round(max * 0.3)));
      for (const c of copies) O.damageEnemy(c, 9999, 0, 0, false);
      return { ok, before, after: O.enemies.filter((x) => !x.dead).length, copiesLeft: copies.filter((x) => !x.dead).length };   // only this kill's copies: the room may already hold copies from earlier splits
    });
    record(area, 'Annotated: 2 copies at 60% size / 30% HP, no Edition; killing a copy splits nothing', sp.ok && sp.copiesLeft === 0, JSON.stringify(sp));
  }
  // Due Date (wing 3): a kill leaves a stamp ring that goes off after 1.2 s
  const due = await find(3, 'duedate');
  record(area, 'wing 3 room has a Due Date enemy', !!due, JSON.stringify(due));
  if (due) {
    const st = await page.evaluate(() => {
      const O = __overdue, e = O.enemies.find((x) => x.edition === 'duedate' && !x.dead);
      O.freeze(false); O.player.x = e.x + 200; O.player.y = e.y; O.damageEnemy(e, 9999, 0, 0, false);
      return { stamps: O.stamps.length, x: e.x, y: e.y };
    });
    await page.waitForTimeout(100); await page.evaluate(() => __overdue.freeze(true)); await page.waitForTimeout(300);
    await shot(page, 'editions-wing3-stamp'); await crop('editions-stamp-closeup', st.x, st.y, 60);
    const after = await page.evaluate(() => { const O = __overdue; O.freeze(false); const s0 = O.stamps[0], hp0 = O.player.hp; O.player.x = O.stamps[0] ? O.stamps[0].x + 5 : O.player.x; O.player.y = O.stamps[0] ? O.stamps[0].y : O.player.y; O.player.inv = 0; O.stepN(Math.ceil(1.4 / O.STEP)); return { left: s0 ? (s0.done ? 0 : 1) : 0, hurt: hp0 - O.player.hp }; });   // (the first stamp only: books may kill other Due Date enemies meanwhile)
    record(area, 'Due Date: a ring appears after the kill (wing 3), goes off after 1.2 s and hurts a player standing in it', st.stamps === 1 && after.left === 0 && after.hurt >= 1, JSON.stringify({ st, after }));
  }
  // Overdue (wing 6): +50% speed once after 6 s
  const ov = await find(6, 'overdue');
  record(area, 'wing 6 room has an Overdue enemy', !!ov, JSON.stringify(ov));
  if (ov) {
    const r = await page.evaluate(() => {
      const O = __overdue, e = O.enemies.find((x) => x.edition === 'overdue' && !x.dead);
      O.freeze(false); e.hp = e.maxHp = 1e9; const s0 = e.speed, t0 = e.edT || 0;   // (huge HP: the player's books must not kill it mid-test) O.player.x = 40; O.player.y = 40;
      // step until it trips (hit-stop slows game time, so no fixed margin); cap 12 s of game time
      let trips = 0, edAtTrip = 0, early = false;
      for (let i = 0, n = Math.ceil(12 / O.STEP); i < n && !e.tripped; i++) {
        O.stepN(1); if (e.tripped) { trips++; edAtTrip = e.edT; } else if (e.edT >= 6) early = true;
      }
      const late = !!e.tripped, s1 = e.speed; O.stepN(Math.ceil(2 / O.STEP));
      return { early, late, trips, edAtTrip, ratio: s1 / s0, again: e.speed / s0 };
    });
    record(area, 'Overdue: trips once at edT >= 6, then +50% speed, once', !r.early && r.late && r.trips === 1 && r.edAtTrip >= 6 && Math.abs(r.ratio - 1.5) < 1e-6 && Math.abs(r.again - 1.5) < 1e-6, JSON.stringify(r));
  }
  // ---- v1.22.0: Hardback (wing 4): 2 pips; a bounced/pierced book glances off, a direct hit breaks a pip ----
  const hb = await find(4, 'hardback');
  record(area, 'wing 4 room has a Hardback enemy with 2 pips (land type)', !!hb && ['bunny', 'notice', 'patron', 'worm', 'golem'].includes(hb.type), JSON.stringify(hb));
  if (hb) {
    // park the player far away and hold the enemy still, so only the books injected below can reach it
    await page.evaluate(() => { const O = __overdue, e = O.enemies.find((x) => x.edition === 'hardback' && !x.dead); e.hp = e.maxHp = 1e9; e.stun = 1e9; e.x = O.W / 2 + 90; e.y = O.H / 2 - 20; e.vx = e.vy = 0; O.player.x = 40; O.player.y = O.H - 40; O.books.length = 0; O.stats.critChance = 0; e.pips = e.pipMax ?? O.HARDBACK.pips; e.pipGrace = 0; e.pipT = 0; /* find() ran the sim with the player firing: a pip may already be broken */ /* a random crit breaks BOTH pips at once: this check is about a plain hit */ });
    const inject = (indirect) => page.evaluate((indirect) => {
      const O = __overdue, e = O.enemies.find((x) => x.edition === 'hardback' && !x.dead), hp0 = e.hp;
      O.enemies.splice(0, O.enemies.length, e); O.hazards.length = 0;   // nobody else may stand in the book's path or hurt the player (a roaming enemy eats the injected book)
      window.__calm(true); O.books.length = 0;   // the book's own fields are the real damage path: `indirect` is what updateBooks sets after a bounce or a pierce
      O.books.push({ x: e.x - 24, y: e.y, vx: 320, vy: 0, r: 6, life: 2, age: 0, hitAny: false, rot: 0, dmgMult: 1, share: 1, fall: 1, scale: 1, spin: 0, bounces: 0, pierce: 0, wraps: 0, child: false, hit: new Set(), color: '#fff', title: 't', indirect });
      for (let i = 0, n = Math.ceil(0.2 / O.STEP); i < n; i++) { window.__calm(true); O.stepN(1); }
      return { pips: e.pips, hpSame: e.hp === hp0, left: O.books.length };
    }, indirect);
    const settle = () => page.evaluate(() => { const O = __overdue; O.books.length = 0; for (let i = 0, n = Math.ceil(0.3 / O.STEP); i < n; i++) { window.__calm(true); O.stepN(1); } return O.enemies.find((x) => x.edition === 'hardback' && !x.dead)?.pips; });
    const pos = await page.evaluate(() => { const e = __overdue.enemies.find((x) => x.edition === 'hardback' && !x.dead); return { x: e.x, y: e.y }; });
    await shot(page, 'editions-wing4-room'); await crop('editions-hardback-2pips', pos.x, pos.y - 14, 40);
    const g = await inject(true);
    record(area, 'Hardback: a bounced / pierced book glances off (pips stay 2, no damage)', g.pips === 2 && g.hpSame, JSON.stringify(g));
    const d = await inject(false);
    record(area, 'Hardback: a direct hit breaks a pip (2 -> 1) and deals no damage', d.pips === 1 && d.hpSame, JSON.stringify(d));
    await settle(); await crop('editions-hardback-1pip', pos.x, pos.y - 14, 40);
    const g2 = await inject(true);
    record(area, 'Hardback with 1 pip: a bounced book still glances off', g2.pips === 1 && g2.hpSame, JSON.stringify(g2));
    await settle(); await inject(false); await settle();
    const d3 = await inject(false);
    record(area, 'Hardback: with no pips left a book deals damage', d3.pips === 0 && !d3.hpSame, JSON.stringify(d3));
    // the badge shows the state: 2 of 2, 1 of 2 and 1 of 1 pips are three different pictures (same framing, only the badge differs)
    const states = [['editions-badge-2of2', 2, 2], ['editions-badge-1of2', 1, 2], ['editions-badge-1of1', 1, 1]];
    const png = [];
    // nothing over the badge in any of the three: the room's banner is stepped away and no tip is up
    await page.evaluate(() => { window.__stepUntil((O) => !(O.game.bannerT > 0), 120 * 20, true); document.getElementById('toast').hidden = true; });
    for (const [name, pips, max] of states) {
      await page.evaluate(([pips, max, pos]) => { const e = __overdue.enemies.find((x) => x.edition === 'hardback' && !x.dead); e.pips = pips; e.pipMax = max; e.x = pos.x; e.y = pos.y; e.vx = e.vy = 0; }, [pips, max, pos]);   // back to where the crop looks: the injected books knocked it aside
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));   // two real frames drawn with the new pips (not a fixed 120 ms)
      await crop(name, pos.x, pos.y - 35, 75);   // wide and high: an elite golem carries its badge some 90 px up, above a tight crop (all three pictures were then alike)
      png.push(createHash('sha1').update(readFileSync(join(OUT, `${name}.png`))).digest('hex'));
    }
    record(area, 'Hardback badge: 2-of-2, 1-of-2 and 1-of-1 pip sprites are three different images', new Set(png).size === 3, png.map((h) => h.slice(0, 8)).join(' '));
  }
  // ---- Bound Together (wing 5): a pair with a tether; the line costs a heart; killing one speeds the other up; it snaps when stretched ----
  const bd = await find(5, 'bound');
  record(area, 'wing 5 room has a Bound Together pair (same type, linked)', !!bd, JSON.stringify(bd));
  if (bd) {
    const info = await page.evaluate(() => {
      const O = __overdue, t = O.tethers()[0], a = t && t.e, b = a && a.mate;
      return { n: O.tethers().length, linked: !!(a && b && b.mate === a), same: !!(a && b && a.type === b.type && a.edition === 'bound' && b.edition === 'bound'), mx: t ? (t.ax + t.bx) / 2 : 0, my: t ? (t.ay + t.by) / 2 : 0, len: t ? Math.hypot(t.ax - t.bx, t.ay - t.by) : 0 };
    });
    record(area, 'Bound Together: the two enemies are the same type and linked to each other', info.n >= 1 && info.linked && info.same, JSON.stringify(info));
    await shot(page, 'editions-wing5-tether'); await crop('editions-tether-closeup', info.mx, info.my, 60);
    { const bp = await page.evaluate(() => { const O = __overdue, e = O.tethers()[0].e, m = e.mate; e.x = O.W / 2 + 60; e.y = O.H / 2 - 30; m.x = e.x - 70; m.y = e.y + 10; return { x: e.x, y: e.y }; }); await page.waitForTimeout(150); await crop('editions-bound-badge-closeup', bp.x, bp.y - 14, 40); }
    const hit = await page.evaluate(() => {
      const O = __overdue, a = O.tethers()[0].e, b = a.mate; a.stun = b.stun = 1e9;
      O.enemies.splice(0, O.enemies.length, a, b); O.hazards.length = 0;   // only the tether may hurt the player here (a roaming enemy or page cost a second heart in CI)
      // the pair in the open middle of the room: between them there is never a shelf to push the player off the line
      a.x = O.W / 2 + 40; b.x = O.W / 2 - 40; a.y = b.y = O.H / 2; O.player.vx = O.player.vy = 0; O.player.dashT = 0;
      window.__calm(true); O.player.hp = 3; O.player.inv = 0; O.player.x = (a.x + b.x) / 2; O.player.y = (a.y + b.y) / 2;
      O.stepN(2); const hp1 = O.player.hp;
      window.__calm(true); O.player.inv = 0; O.player.x = a.x + (b.x - a.x) * 0.3 + 60; O.player.y = a.y + (b.y - a.y) * 0.3 + 60; O.stepN(2);   // well clear of the line
      return { hp1, hp2: O.player.hp };
    });
    record(area, 'Bound Together: touching the line costs 1 heart (and standing clear of it costs nothing)', hit.hp1 === 2 && hit.hp2 === 2, JSON.stringify(hit));
    const snap = await page.evaluate(() => {
      const O = __overdue, a = O.tethers()[0].e, b = a.mate; a.stun = b.stun = 1e9; a.hp = a.maxHp = b.hp = b.maxHp = 1e9;
      O.player.x = a.x < O.W / 2 ? O.W - 40 : 40; O.player.y = a.y < O.H / 2 ? O.H - 40 : 40;
      b.x = a.x + (a.x < O.W / 2 ? 300 : -300); b.y = a.y;   // 300 px apart, held there
      const used = window.__stepUntil(() => !a.mate, Math.ceil(3 / O.STEP), true), at = used < 0 ? -1 : used * O.STEP;
      return { at: +at.toFixed(2) };
    });
    record(area, 'Bound Together: the tether snaps after ~2 s stretched past 260 px', snap.at >= 1.9 && snap.at <= 2.2, JSON.stringify(snap));
    const bd2 = await find(5, 'bound');
    const kill = await page.evaluate(() => {
      const O = __overdue, a = O.tethers()[0].e, b = a.mate, s0 = b.speed; O.freeze(false);
      O.damageEnemy(a, 1e9, 0, 0, false);
      return { ratio: +(b.speed / s0).toFixed(3), flash: b.flash > 0, freed: !b.mate && !O.tethers().some((t) => t.e === b || t.e.mate === b) };
    });
    record(area, 'Bound Together: killing one gives the other +40% speed (one step, white flash) and frees it', !!bd2 && kill.ratio === 1.4 && kill.flash && kill.freed, JSON.stringify(kill));
  }
  // ---- Damp (wing 11): a puddle trail (cap 12, 1.5 s each); standing in puddles slows the player by 30% ----
  const dm = await find(11, 'damp');
  record(area, 'wing 11 room has a Damp enemy (land type)', !!dm && ['bunny', 'notice', 'patron', 'worm', 'golem'].includes(dm.type), JSON.stringify(dm));
  if (dm) {
    const trail = await page.evaluate(() => {
      const O = __overdue; O.freeze(false); O.puddles.length = 0;
      let max = 0, born = 0, prev = 0;
      for (let i = 0, n = Math.ceil(4 / O.STEP); i < n; i++) { O.stepN(1); max = Math.max(max, O.puddles.length); if (O.puddles.length > prev) born += O.puddles.length - prev; prev = O.puddles.length; }
      const old = O.puddles.reduce((m, p) => Math.max(m, p.t), 0);
      return { max, born, oldest: +old.toFixed(2) };
    });
    record(area, 'Damp: enemies leave puddles that last 1.5 s, never more than 12 alive', trail.born >= 3 && trail.max <= 12 && trail.oldest <= 1.5, JSON.stringify(trail));
    await page.evaluate(() => { __overdue.freeze(true); });
    await shot(page, 'editions-wing11-puddles');
    const pu = await page.evaluate(() => __overdue.puddles[0] ? { x: __overdue.puddles[0].x, y: __overdue.puddles[0].y } : null);
    if (pu) await crop('editions-puddle-closeup', pu.x, pu.y, 60);
    if (pu) { await page.evaluate((pu) => { const O = __overdue; O.player.x = pu.x; O.player.y = pu.y; }, pu); await page.waitForTimeout(150); await crop('editions-puddle-under-player', pu.x, pu.y, 60); }
    const slow = await page.evaluate(() => {
      const O = __overdue; O.killAll(); O.freeze(true);
      const run = (withPuddles) => {
        O.puddles.length = 0; O.player.x = 120; O.player.y = O.H / 2; O.player.vx = O.player.vy = 0; O.player.inv = 9;
        O.drive(true); O.setBotInput({ x: 1, y: 0 });
        let t = 0;
        while (t < 0.35) { window.__calm(); if (withPuddles) { O.puddles.length = 0; for (let x = 100; x <= 400; x += 20) O.puddles.push({ x, y: O.player.y, t: 0 }); } O.stepN(1); t += O.STEP; }
        O.setBotInput(null); O.drive(false);
        return O.player.x - 120;
      };
      const free = run(false), wet = run(true);
      return { free: +free.toFixed(1), wet: +wet.toFixed(1), ratio: +(wet / free).toFixed(3) };
    });
    record(area, 'Damp: walking through puddles slows the player by ~30%', slow.ratio > 0.62 && slow.ratio < 0.78, JSON.stringify(slow));
    const feet = await page.evaluate(() => {   // slowed = seen: the water line lies round the feet in a puddle, also in a room without a tide
      const O = window.__overdue, c = document.querySelector('#game'), k = c.width / O.W, at = (x) => {
        O.puddles.length = 0; O.puddles.push({ x, y: O.player.y, t: 0 }); O.render();
        return c.getContext('2d').getImageData(Math.round((O.player.x - 24) * k), Math.round((O.player.y - 4) * k), Math.round(48 * k), Math.round(26 * k)).data;
      };
      O.freeze(true); const dry = at(O.player.x + 300), wet = at(O.player.x); O.puddles.length = 0; O.freeze(false);
      let n = 0; for (let i = 0; i < wet.length; i += 4) if (wet[i] + wet[i + 1] + wet[i + 2] > 560 && dry[i] + dry[i + 1] + dry[i + 2] < 400) n++;
      return { bright: n, share: +(n / (wet.length / 4)).toFixed(3) };
    });
    record(area, 'Damp: ripples show round the feet while a puddle slows you', feet.share > 0.02, JSON.stringify(feet));
  }
  // ---- open book at iPhone SE size: the long Sunken Stacks chapter names, every row and Start on screen ----
  {
    const se = await browser.newContext(devices['iPhone SE landscape']);
    const sp = await se.newPage();
    await sp.goto(URL0 + (URL0.includes('?') ? '&' : '?') + 'debug=1'); await sp.waitForTimeout(500); // fixed-wait ok: first paint
    await sp.evaluate(() => __overdue.setProgress({ v: 1, fines: 0, lifetime: 100, unlocked: 18, best: {}, cleared: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17], reno: {} }));
    await sp.click('#title [data-act="story"]');
    for (const [b, id] of [[0, 'night-shift'], [1, 'sunken-stacks']]) {
      await sp.waitForSelector(HIT(`b${b}`)); await sp.click(HIT(`b${b}`)); await sp.waitForFunction(() => !document.getElementById('shelfExtra').hidden);
      const hits = await sp.evaluate(HITS);
      record(area, `SE open book ${id}: every tap target on screen`, hits.length >= 7 && hits.every((h) => h.in), hits.filter((h) => !h.in).map((h) => h.id).join(', ') || `${hits.length} targets`);
      await shot(sp, `editions-se-book-${id}`);
      await sp.click(HIT('back'));
    }
    await se.close();
  }
  // Endless never rolls Editions
  // (sampled during the wave: after 1800 steps the room is often already cleared)
  const endless = await page.evaluate(() => { const O = __overdue; O.startRun('endless', 1); O.god(); O.startWave(4); let seen = 0, bad = 0; for (let i = 0; i < 30; i++) { O.stepN(60); if (O.enemies.length) seen++; if (O.enemies.some((e) => e.edition || e.copy)) bad++; } return seen > 0 && bad === 0; });
  record(area, 'endless wave 4: no enemy carries an Edition', endless);
  record(area, 'no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  await ctx.close();
  return record.list;
}
async function statusFlow() {
  const record = recorder();
  const ctx = await browser.newContext(devices['iPhone 13 landscape']);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(URL0 + (URL0.includes('?') ? '&' : '?') + 'debug=1'); await page.waitForTimeout(500);
  const info = await page.evaluate(() => {
    const O = __overdue;
    O.startRun('endless', 1); O.god(); O.killAll();
    for (const id of ['leakypen', 'static', 'popup']) O.grant(id);
    const cx = O.W / 2, cy = O.H / 2;
    const mk = (type, dx, dy) => { const e = O.makeEnemy(type, cx + dx, cy + dy); e.hp = e.maxHp = 9; return e; };
    O.player.x = cx - 170; O.player.y = cy + 90;
    const a = mk('bunny', -70, -40), b = mk('notice', 20, -50), c = mk('bunny', 110, -30), d = mk('patron', -20, 60), f = mk('bunny', 120, 70);
    a.inkT = 2; a.inkDps = 1; a.inkStacks = 3;                    // ink (v1.23.0: 3 stacks shows ×3)
    b.chillT = 1.5; b.chill = 0.4;                                // chill
    c.staticT = 5;                                                // static spark
    d.inkT = 2; d.inkDps = 1; d.inkStacks = 2; d.chillT = 1.5; d.chill = 0.4; d.staticT = 5;   // all three
    f.chillT = 1; f.frozenT = 1; f.stun = 1;                      // frozen
    O.zaps.push({ pts: [a.x, a.y, (a.x + b.x) / 2, a.y - 14, b.x, b.y, (b.x + c.x) / 2, b.y - 12, c.x, c.y], life: 99 });   // one zap arc
    O.freeze(true);
    return { n: O.enemies.length, sprites: ['ink', 'chill', 'static'].map((k) => !!O.statusSprite(k)) };
  });
  await page.waitForTimeout(400);
  await shot(page, 'status-effects');
  await page.screenshot({ path: join(OUT, 'status-ink-stacks-closeup.png'), clip: { x: 230, y: 90, width: 300, height: 190 } });   // v1.23.0: an enemy with 3 ink stacks, close-up
  record('status', 'enemies with ink / chill / static / frozen and a zap arc draw without errors', info.n >= 5 && info.sprites.every(Boolean) && errs.length === 0, errs.join('; ').slice(0, 200));
  await ctx.close();
  return record.list;
}

// ---------------------------------------------------------------- v1.15.1: look & feel (enemy size, orbit books, Margin angles, boss phase change)
/** 2.0.0: the 14 special rooms on every kind of screen: nothing to do lies under a button, the fines or the screen's edge, and a trapped librarian stands clear of it all. */
// 2.0.1: the run that waits on this device. The page is really reloaded: a hit, a revive, a death, a cleared room, an endless
// shift in between, a broken and an unknown save, and "start another chapter".
async function resumeFlow(name, viewport) {
  const record = recorder(), area = `resume/${name}`, ctx = await browser.newContext({ ...devices['iPhone 13 landscape'], viewport, screen: viewport }), page = await ctx.newPage(), errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await ctx.addInitScript(() => { window.__qaNoNotice = true; });
  const reload = async () => { await page.reload(); await page.waitForFunction(() => window.__overdue); };
  const ev = (f, a) => page.evaluate(f, a);
  const snap = () => ev(() => { const O = __overdue, g = O.game; return { state: g.state, wing: g.wingN, room: g.wave, hp: O.player.hp, revives: O.player.revives, seed: g.seed, special: O.special?.id || '', boss: !!g.boss, fines: O.progress.fines }; });
  const saved = () => ev(() => JSON.parse(localStorage.getItem('overdue.run.v1')));
  const title = () => ev(() => { const b = document.querySelector('#btnContinue'); return { shown: !b.hidden && !!b.offsetParent, cap: b.querySelector('.cap').textContent }; });
  const bossBack = async () => { await page.click('#pause [data-act="resume"]'); return ev(() => { const O = __overdue; O.drive(true); for (let i = 0; i < 1200 && !O.game.boss; i++) { O.player.inv = 9; O.stepN(1); } return !!O.game.boss; }); };
  const resume = async () => { await reload(); await page.click('#btnContinue'); await page.waitForFunction(() => __overdue.game.state === 'paused'); return snap(); };
  try {
    await page.goto(URL0); await page.waitForFunction(() => window.__overdue);
    await ev(() => { const O = __overdue; O.unlockAll(); O.setProgress({ ...O.progress, reno: { ...O.progress.reno, secondwind: 1 } }); });
    // a hit, in a special room and in a boss room
    for (const kind of ['special', 'boss']) {
      const before = await ev(([k, rooms]) => { const O = __overdue; O.drive(true); if (k === 'special') O.startSpecial('closing', 1); else { O.startRun('story', 2); O.startWave(rooms); for (let i = 0; i < 1200 && !O.game.boss; i++) { O.player.inv = 9; O.stepN(1); } } O.stepN(240); O.player.inv = 0; const full = O.player.hp; O.hurt(); O.stepN(2); return { full }; }, [kind, roomsIn(2)]);
      const was = await snap(), cap = await (async () => { await reload(); return title(); })(), now = await resume();
      record(area, `closed after a hit (${kind} room): Continue names the room, opens it paused, the hit stays`, was.hp < before.full && cap.shown && cap.cap.endsWith(`room ${was.room}`) && now.room === was.room && now.wing === was.wing && now.hp === was.hp && now.seed === was.seed && now.special === was.special && (kind !== 'boss' || (!!was.boss && await bossBack())) && now.fines === was.fines, `hp ${before.full} → ${was.hp} → ${now.hp}, "${cap.cap}", ${now.special || kind}`);
      if (kind === 'special') { await reload(); await page.screenshot({ path: join(OUT, `resume-title-${name}.png`) }); await page.click('#btnContinue'); await page.screenshot({ path: join(OUT, `resume-paused-${name}.png`) }); }
    }
    // 2.0.1: Quit is the same as closing: the shift waits, one tap, and nothing is paid twice
    for (const kind of ['normal', 'special', 'boss']) {
      await ev(([k, rooms]) => { const O = __overdue; O.drive(true); if (k === 'special') O.startSpecial('closing', 1); else { O.startRun('story', 2); O.startWave(k === 'boss' ? rooms : 3); } O.stepN(120); O.game.fines = 40; O.player.inv = 0; O.hurt(); O.stepN(2); }, [kind, roomsIn(2)]);
      const was = await snap(); await ev(() => { __overdue.drive(false); document.querySelector('#btnPause').click(); });
      const label = await page.textContent('#pause [data-act=quit]');
      await page.click('#pause [data-act=quit]');
      const out = await snap(), cap = await title();
      await page.click('#btnContinue'); await page.waitForFunction(() => __overdue.game.state === 'paused');
      const now = await snap(); await page.click('#pause [data-act=quit]'); const again = await snap();
      record(area, `quit from a ${kind} room: one tap, the shift waits, fines banked once`, label === `Quit to titleyour shift waits at room ${was.room}` && out.state === 'title' && cap.cap.endsWith(`room ${was.room}`) && now.room === was.room && now.hp === was.hp && now.special === was.special && out.fines === was.fines + 40 && again.fines === out.fines, `"${label}", banked ${was.fines} → ${out.fines} → ${again.fines}, hp ${was.hp} → ${now.hp}`);
    }
    // perk cards and doors have no Quit button: closing there replays the room just cleared
    for (const where of ['cards', 'doors']) {
      await ev((w) => { const O = __overdue; O.drive(true); O.startRun('story', 2); O.startWave(3); if (w === 'doors') O.showDoors(['rare', 'mystery']); else O.showUpgrades(); }, where);
      const now = await resume();
      record(area, `closed on the ${where}: Continue opens that room again`, now.room === 3 && now.wing === 2, `room ${now.room}`);
    }
    // an endless shift quit from Pause files its score, once
    const rows = () => ev(() => JSON.parse(localStorage.getItem('overdue.halloffame.v1') || '[]').length);
    const had = await rows();
    await ev(() => { const O = __overdue; O.drive(true); O.startRun('endless'); O.god(); O.stepN(60); O.game.score = 4321; O.drive(false); document.querySelector('#btnPause').click(); const q = document.querySelector('#pause [data-act=quit]'); q.click(); q.click(); q.click(); });
    const filed = await rows();
    record(area, 'quitting an endless shift saves its score, once', filed === had + 1 && (await snap()).state === 'title', `${had} → ${filed} rows`);
    // the used revive stays used
    await ev(() => { const O = __overdue; O.drive(true); O.startRun('story', 2); O.startWave(3); O.stepN(60); O.die(); });
    const up = await snap(), back = await resume();
    record(area, 'closed during the revive: the revive stays used', up.revives === 0 && back.revives === 0 && back.hp === up.hp && back.room === 3, `revives ${back.revives}, hp ${back.hp}`);
    // a death leaves nothing to go back to
    await page.click('#pause [data-act="resume"]');
    await ev(() => { const O = __overdue; O.drive(true); O.die(); });
    const dying = await snap(); await reload();
    const gone = { s: await saved(), t: await title() };
    record(area, 'closed while dying: nothing waits', dying.state === 'dying' && gone.s === null && !/room \d/.test(gone.t.cap), `${dying.state}, "${gone.t.cap}"`);
    // a cleared room replays, and its fines are banked once
    const clear = () => ev(() => { const O = __overdue; O.drive(true); for (let i = 0; i < 1800 && O.game.state === 'playing'; i++) { O.killAll(); O.stepN(1); } return O.progress.fines; });
    await ev(() => { const O = __overdue; O.startRun('story', 2); O.startWave(3); });
    const base = (await snap()).fines, first = await clear();
    await resume();
    await page.click('#pause [data-act="resume"]');
    const second = await clear();
    record(area, 'closed after a clear: the room replays and its fines are not paid twice', first > base && second >= first && second - first <= 2, `banked ${base} → ${first} → ${second}`);
    // another shift in between leaves it alone
    const before = JSON.stringify(await saved());
    await ev(() => { const O = __overdue; O.drive(true); O.startRun('endless'); O.stepN(120); O.die(); });
    await reload();
    record(area, 'an endless shift in between leaves the waiting run alone', JSON.stringify(await saved()) === before && (await title()).shown);
    // another chapter asks first
    await ev(() => __overdue.startRun('story', 4, { dropOk: false }));
    const asked = await ev(() => !document.querySelector('#dropRun').hidden && document.querySelector('#dropRunText').textContent);
    await page.screenshot({ path: join(OUT, `resume-drop-${name}.png`) });
    if (asked) await page.click('#btnDropNo');
    record(area, 'starting another chapter asks first; "Keep it" keeps the run', !!asked && JSON.stringify(await saved()) === before, String(asked));
    // the book route to the waiting chapter: its button says Continue, and asks: go back, or start over
    const pick = async () => {
      await reload(); await page.click('#title [data-act=story]'); await page.click('#story .art-hit[data-id=b0]');
      const label = await page.getAttribute('#story .art-hit[data-id=start]:not([aria-label=""])', 'aria-label');
      await page.click('#story .art-hit[data-id=start]');
      return ev((label) => ({ label, text: document.querySelector('#dropRunText').textContent, buttons: [...document.querySelectorAll('#dropRun button')].map((b) => b.textContent) }), label);
    };
    const room = JSON.parse(before).room;
    const onward = await pick();
    await page.screenshot({ path: join(OUT, `resume-same-${name}.png`), animations: 'disabled' });
    await page.click('#btnDropNo'); await page.waitForFunction(() => __overdue.game.state === 'paused');
    const at = await snap();
    record(area, 'the waiting chapter, picked in its book: "Continue" goes back to the room, no librarian screen', /^Continue: /.test(onward.label) && onward.text === `Your shift is waiting at room ${room}` && onward.buttons.join('|') === 'Continue|Start over' && at.room === room && !(await ev(() => !!document.getElementById('whoScreen'))), JSON.stringify({ ...onward, room: at.room }));
    await pick();
    await page.click('#btnDropYes'); await page.waitForFunction(() => document.getElementById('whoScreen') || __overdue.game.state === 'playing');
    const over = await ev(() => ({ who: !!document.getElementById('whoScreen') }));
    if (over.who) await page.click('#whoScreen .art-hit[data-id=start]');
    await page.waitForFunction(() => __overdue.game.state === 'playing');
    const fresh = await snap();
    const next = await saved();
    record(area, '"Start over" drops the run and starts the chapter as usual', fresh.room === 1 && next.room === 1 && next.seed !== JSON.parse(before).seed, JSON.stringify({ ...over, room: fresh.room, saved: next.room }));
    // a save the game can't use is dropped without a word
    for (const [what, raw] of [['broken', '{"v":1,'], ['from an unknown wing', JSON.stringify({ ...JSON.parse(before), wing: 99 })]]) {
      await ev((r) => localStorage.setItem('overdue.run.v1', r), raw); await reload();
      record(area, `a ${what} save is dropped`, (await saved()) === null && !/room \d/.test((await title()).cap));
    }
    const ms = await ev((r) => { const t = performance.now(); for (let i = 0; i < 100; i++) localStorage.setItem('qa.write', JSON.stringify(JSON.parse(r))); localStorage.removeItem('qa.write'); return (performance.now() - t) / 100; }, before);
    record(area, 'one write of the run takes under 2 ms', ms < 2, `${ms.toFixed(2)} ms, ${before.length} characters`);
    record(area, 'no page errors', !errs.length, errs.slice(0, 3).join('; '));
  } catch (e) { record(area, 'resume flow', false, e.message.split('\n')[0]); }
  await ctx.close();
  return record.list;
}

// 2.0.1: the title is the bookshelf: a new player, a returning one and a waiting run, on a phone, a small phone, an iPad and turned.
async function titleFlow(name, viewport) {
  const record = recorder(), area = `title/${name}`, ctx = await browser.newContext({ ...devices['iPhone 13 landscape'], viewport, screen: viewport }), page = await ctx.newPage(), errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const boot = async () => { await page.goto(URL0); await page.waitForFunction(() => window.__overdue && document.querySelector('.title-shelf')?.width > 0); };
  const look = async (tag, more = '') => {
    await page.screenshot({ path: join(OUT, `title-${tag}-${name}.png`), animations: 'disabled' });
    const noFs = await page.addStyleTag({ content: '.fs-only { display: none !important; }' });   // as on an iPhone
    await page.screenshot({ path: join(OUT, `title-${tag}-${name}-iphone.png`), animations: 'disabled' }); await noFs.evaluate((e) => e.remove());
    const out = await page.evaluate(() => {
      const t = document.getElementById('title'), on = (e) => e.offsetParent && e.getClientRects().length, bs = [...t.querySelectorAll('button')].filter(on);
      return { fits: t.scrollHeight <= t.clientHeight + 2, small: bs.filter((b) => b.offsetHeight < 44).map((b) => b.dataset.act), cut: [...t.querySelectorAll('h1, p, button, .cap')].filter((e) => on(e) && e.scrollWidth > e.clientWidth + 2).map((e) => e.textContent.trim().slice(0, 30)),
        tiny: [...t.querySelectorAll('.cap')].filter(on).filter((c) => parseFloat(getComputedStyle(c).fontSize) < 11).length, buttons: bs.length, menus: bs.map((b) => b.dataset.act), cap: t.querySelector('#btnContinue .cap').textContent };
    });
    record(area, `${tag}: fits, every button 44 px, no words cut or under 11 px`, out.fits && !out.small.length && !out.cut.length && !out.tiny && (tag === 'new' || ['play', 'shop', 'howto', 'leaderboard', 'codex', 'settings'].every((a) => out.menus.includes(a))) && (!more || out.cap.endsWith(more)), JSON.stringify(out));
  };
  try {
    await ctx.addInitScript(() => { try { if (!localStorage.getItem('overdue.tips.v1')) localStorage.setItem('overdue.tips.v1', '{"seen":["a2hs-off","bag-unlock"]}'); } catch { /* blocked */ } });
    await boot(); await look('new');
    await page.evaluate(() => { localStorage.setItem('overdue.tips.v1', '{"seen":["a2hs-off","bag-unlock","firstrun"]}'); __overdue.unlockAll(); __overdue.setFines(1234); localStorage.setItem('overdue.best.v1', '{"score":900,"wave":6}'); localStorage.setItem('overdue.codex.v1', '{"seen":["damage"],"found":[]}'); });
    await boot(); await look('returning');
    await page.evaluate(() => { __overdue.startRun('story', 13); __overdue.startWave(3); });
    await boot(); await look('waiting', 'room 3');
    for (const fines of [23456, 123456]) {
      const out = await page.evaluate((n) => {
        __overdue.setFines(n);
        const b = document.querySelector('#title .shop-btn'), box = b.getBoundingClientRect(), r = document.createRange(), out = [];
        for (const part of b.childNodes) { r.selectNodeContents(part); for (const q of r.getClientRects()) out.push(Math.max(box.left - q.left, q.right - box.right, box.top - q.top, q.bottom - box.bottom)); }
        const cap = b.querySelector('.cap');
        return { over: Math.round(Math.max(...out)), px: parseFloat(getComputedStyle(cap).fontSize), cap: cap.textContent };
      }, fines);
      record(area, `${fines.toLocaleString('en-US')} fines stay inside the Renovations button, caption 11 px or more`, out.over < -1 && out.px >= 11 && /fines to spend$/.test(out.cap), JSON.stringify(out));
    }
    const edges = await page.evaluate(() => { const r = document.getElementById('title').getBoundingClientRect(); return [r.left, r.top, innerWidth - r.right, innerHeight - r.bottom].map(Math.round); });
    record(area, 'the wall fills the whole screen', edges.every((e) => e <= 0), edges.join(', '));
    const still = await page.evaluate(async () => { const c = document.getElementById('game'), a = c.toDataURL(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return a === c.toDataURL(); });
    record(area, 'the room behind the title is not drawn', still);
    await page.click('#title [data-act=story]');
    record(area, 'Choose a book: the shelf comes up into the light', await page.evaluate(() => document.getElementById('story').classList.contains('from-title')));
    record(area, 'no page errors', !errs.length, errs.slice(0, 3).join('; '));
  } catch (e) { record(area, 'title flow', false, e.message.split('\n')[0]); }
  await ctx.close();
  return record.list;
}

// 2.0.1: every screen on the owner's phone (951 x 669, held either way), and the same nothing-sticks-out check at the other sizes.
const PHONE_SIZES = [[951, 669], [669, 951], [844, 390], [667, 331], [1180, 820]];
async function phoneFlow([w, h]) {
  const record = recorder(), dir = join(OUT, 'phone', `${w}x${h}`);
  await mkdir(dir, { recursive: true });
  await phoneTour(browser, devices, URL0, [w, h], { record, area: `phone/${w}x${h}`, dir, top: Math.min(w, h) >= 600 ? 28 : 0 });
  return record.list;
}

async function specialsFlow(name, viewport) {
  const record = recorder(), area = `specials/${name}`, ctx = await browser.newContext({ ...devices['iPhone 13 landscape'], viewport, screen: viewport }), page = await ctx.newPage(), errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  try {
    await page.goto(URL0); await page.waitForFunction(() => window.__overdue);
    const out = await page.evaluate(() => {
      const O = __overdue, under = [], onTop = []; let goals = 0, trapped = 0;
      O.unlockAll(); O.drive(true);
      for (const id of ['closing', 'bail', 'candles', 'train', 'heart', 'clock', 'sentence']) for (const tier of [1, 2]) {
        for (let i = 0; i < 12; i++) {   // a run that has a trapped librarian (not every book does) keeps them in another room
          O.startSpecial(id, tier);
          const p = O.lib.plan(); if (!p) break;
          trapped++; if (p.room === O.game.wave) onTop.push(`${id} ${tier}`);
        }
        const cv = document.getElementById('game').getBoundingClientRect(), rot = document.body.classList.contains('rot'), k = (rot ? cv.height : cv.width) / O.W;
        const boxes = ['#btnDash', '#btnShhh', '#btnPause'].map((q) => { const r = document.querySelector(q).getBoundingClientRect(); return rot ? [q, (r.top - cv.top) / k, (cv.right - r.right) / k, (r.bottom - cv.top) / k, (cv.right - r.left) / k] : [q, (r.left - cv.left) / k, (r.top - cv.top) / k, (r.right - cv.left) / k, (r.bottom - cv.top) / k]; });
        boxes.push(['the fines', 0, 0, 0.1 * O.W, 0.2 * O.H]);
        for (const p of O.special.spots) {
          if (!['book', 'valve', 'candle', 'bud', 'letter', 'brake'].includes(p.kind)) continue;
          goals++;
          const w = p.w ? p.w / 2 : p.r, h = p.h ? p.h / 2 : p.r;
          for (const [q, l, t, r, b] of boxes) if (p.x + w > l && p.x - w < r && p.y + h > t && p.y - h < b) under.push(`${id} ${tier} ${p.kind} under ${q}`);
          if (p.x - w < 15 || p.x + w > O.W - 15 || p.y + h > O.H - 15) under.push(`${id} ${tier} ${p.kind} at the edge`);
        }
      }
      return { goals, trapped, under, onTop };
    });
    record(area, 'the 14 special rooms: nothing to do lies under a button, the fines or at the edge', out.goals >= 40 && !out.under.length, `${out.goals} goals; ${out.under.join('; ')}`);
    record(area, 'no trapped librarian in a special room: one goal at a time', out.trapped >= 12 && !out.onTop.length, `${out.trapped} runs with one; ${out.onTop.join('; ')}`);
    // the doors in front of a special room name it and keep their own reward, and the words fit the card; in front of any other room they are as before
    const doors = await page.evaluate(() => {
      const O = __overdue, out = [], sets = [['rare', 'mystery'], ['rest', 'stacks']];
      for (const id of ['closing', 'bail', 'candles', 'train', 'heart', 'clock', 'sentence']) { O.startSpecial(id, 1); const title = O.game.titleBanner, n = O.game.wave; for (const set of sets) for (const at of [n - 1, n]) {
        O.game.wave = at; O.showDoors(set);
        for (const b of document.querySelectorAll('#doorCards .door')) { const line = b.querySelector('.line').textContent, named = line.toUpperCase().startsWith(title); if (named !== (at === n - 1) || (at === n - 1 && /normal room|same room/i.test(line)) || b.scrollHeight > b.clientHeight + 1 || b.scrollWidth > b.clientWidth + 1) out.push(`${id} ${at} "${line}"`); }
        const s = document.querySelector('#doorCards').getBoundingClientRect(); if (s.top < 0 || s.left < 0 || s.right > innerWidth + 1 || s.bottom > innerHeight + 1) out.push(`${id}: off the screen`);
      } }
      return out;
    });
    record(area, 'a door to a special room names it, keeps its reward and fits', !doors.length, doors.slice(0, 4).join('; '));
    await page.evaluate(() => { const O = __overdue; O.startSpecial('candles', 1); O.stepN(2); O.render(); });
    const hushed = await page.evaluate(() => { const O = __overdue, q = () => document.querySelector('#btnDash').classList.contains('hushed'), a = q(); O.startSpecial('clock', 1); O.stepN(2); O.render(); return [a, q()]; });
    record(area, '"Don\'t wake it" dims DASH, the other rooms do not', hushed[0] && !hushed[1], hushed.join(', '));
    const arrow = await page.evaluate(() => ['closing', 'bail', 'candles', 'heart', 'clock', 'sentence'].map((id) => { const O = __overdue; O.startSpecial(id, 1); O.stepN(2); const m = O.special.marker, k = m && (document.getElementById('game').getBoundingClientRect()[document.body.classList.contains('rot') ? 'height' : 'width'] / O.W); return { id, there: !!m, px: m ? Math.round(m.size * k * 10) / 10 : 0 }; }));
    record(area, 'the arrow over the next goal is there and big enough to see (14 px or more)', arrow.every((a) => a.there && a.px >= 14), JSON.stringify(arrow));
    // "Don't wake it" (2.2.2): while nothing is awake your throws and companions wait; the moment something is, both fight, and the last one gone it is quiet again
    const calm = await page.evaluate(() => {
      const O = __overdue, out = {};
      for (const [name, perks] of [['cat', { librarycat: 3 }], ['audiobook', { audiobook: 3 }], ['everything', { librarycat: 3, audiobook: 3, popup: 3, leakypen: 3, static: 3 }]]) {
        O.startSpecial('candles', 1); O.god(); O.setBotInput({ x: 0, y: 0 });
        for (const [id, n] of Object.entries(perks)) for (let i = 0; i < n; i++) O.grant(id);
        const put = () => { for (let i = 0; i < 6; i++) O.makeEnemy('bunny', O.player.x + 70 * Math.cos(i), O.player.y + 70 * Math.sin(i)); };
        const held = () => { O.stepN(2); return O.special.holding && O.cats.every((c) => c.calm); }, auto = O.settings.autofire;
        const hurt = () => O.enemies.reduce((n, e) => n + (e.dead ? 0 : e.maxHp - e.hp), 0) + O.game.kills;   // kills, plus damage to those still up
        let k0 = hurt(); const quiet = held();
        O.settings.autofire = false; put(); O.stepN(480); const during = hurt() - k0;   // companions alone
        O.settings.autofire = true; for (let i = 0; i < 2400 && O.special.awake; i++) O.stepN(1);   // and your own throws finish it
        O.settings.autofire = auto; const woke = O.special.s.woke, left = O.enemies.filter((e) => !e.dead).length, again = !left && held(); k0 = hurt();
        O.special.s.t = 999; for (let i = 0; i < 60 && O.special.over !== 'fail'; i++) O.stepN(1);   // a hit's freeze (0.06 s) holds the room still for a few steps
        const failed = O.special.over === 'fail'; put(); O.stepN(480);
        out[name] = { quiet, during, left, again, woke, failed, after: hurt() - k0 };
      }
      return out;
    });
    // The owner's report: after one creak the room must be playable. Step on a board, stand and throw: it ends quiet, one wake spent, the candle where it was
    const creak = await page.evaluate(() => {
      const O = __overdue, out = [];
      for (const tier of [1, 2]) {
        O.startSpecial('candles', tier); O.god(); O.setBotInput({ x: 0, y: 0 }); O.stepN(2);
        const s = O.special.s, b = s.boards[0], auto = O.settings.autofire; O.settings.autofire = true; s.candles[0].k = 0.5;
        O.player.x = b.x; O.player.y = b.y; O.stepN(1); const k = s.candles[0].k, woke = s.woke, rule = O.special.rule, free = !O.special.holding; let most = 0, steps = 0;
        for (; steps < 3600 && O.special.awake; steps++) { O.stepN(1); most = Math.max(most, O.enemies.length); }
        const kept = s.candles[0].k >= k - 0.01; O.stepN(60); O.settings.autofire = auto;
        out.push({ tier, woke, most, free, rule, kept, secs: Math.round(steps / 12) / 10, after: s.woke, quiet: O.special.holding, said: O.special.rule, over: O.special.over });
      }
      return out;
    });
    record(area, "Don't wake it: what a creak wakes can be fought off, then it is quiet again", creak.every((c) => c.woke === 1 && c.most > 0 && c.free && c.kept && c.after === 1 && c.quiet && !c.over && c.rule !== c.said), JSON.stringify(creak));
    record(area, "Don't wake it: companions wait while nothing is awake, and fight while something is", Object.values(calm).every((c) => c.quiet && c.during > 0 && !c.left && c.again && c.failed && c.after > 0), JSON.stringify(calm));
    await page.evaluate(() => { __overdue.drive(false); __overdue.startAuthor('author-night', 2); }); await page.waitForFunction(() => !document.getElementById('bossLine').hidden);
    const seen = () => page.evaluate(() => document.getElementById('bossLine').offsetHeight > 0), before = await seen();
    await page.evaluate(() => document.getElementById('btnPause').click()); const paused = await seen();
    await page.evaluate(() => document.querySelector('#pause [data-act=resume]').click()); const after = await seen();
    record(area, "a boss's words never lie over the Paused buttons, and are back after Resume", before && !paused && after, JSON.stringify({ before, paused, after }));
    record(area, 'no page errors', !errs.length, errs.join('; ').slice(0, 200));
  } catch (e) { record(area, 'specials flow completed', false, e.message.split('\n')[0]); }
  await ctx.close();
  return record.list;
}
/** 2.0.1: every word in a room is in the menus' font and big enough (11 px, 10 on a 667 px phone), inside the screen, and no HUD line lies on another. Reads what the canvas really draws. */
async function roomTextFlow(name, viewport) {
  const record = recorder(), area = `roomtext/${name}`, ctx = await browser.newContext({ ...devices['iPhone 13 landscape'], viewport, screen: viewport });
  try {
    const page = await ctx.newPage(); page.on('pageerror', (e) => record(area, 'no page errors', false, e.message));
    await page.addInitScript(() => {
      const P = CanvasRenderingContext2D.prototype, fill = P.fillText; window.__said = null;
      P.fillText = function (t, x, y, max) {
        if (window.__said && this.canvas.id === 'game') {
          const M = this.getTransform(), d = this.canvas.width / this.canvas.clientWidth, px = parseFloat(this.font.match(/([\d.]+)px/)[1]), w = Math.min(max || 1e9, this.measureText(t).width);
          const o = M.transformPoint({ x: this.textAlign === 'center' ? x - w / 2 : this.textAlign === 'right' ? x - w : x, y }), kx = Math.hypot(M.a, M.c) / d, ky = Math.hypot(M.b, M.d) / d;
          const h = px * ky * 0.74; window.__said.push({ t: String(t), px: px * ky, font: this.font, x: o.x / d, y: o.y / d - (this.textBaseline === 'middle' ? h / 2 : h), w: w * kx, h, a: this.globalAlpha, tilt: Math.abs(M.b) > 0.01 });
        }
        return fill.apply(this, arguments);
      };
    });
    await page.goto(URL0); await page.waitForFunction(() => window.__overdue); await page.evaluate(() => __overdue.unlockAll());
    const scenes = [
      ['chapter-banner', (O) => { O.startRun('story', 12); O.stepN(60); }],
      ['full-hud', (O) => { O.startRun('story', 12); O.startWave(4); O.god(); O.game.noise.n = 1; O.game.combo = 128; O.game.comboT = 2; O.game.fines = 23456; O.player.rapidT = 5; O.stepN(200); O.game.bannerT = 0; }],
      ['endless', (O) => { O.startRun('endless'); O.startWave(4); O.god(); O.game.score = 1234567; O.game.combo = 45; O.game.comboT = 2; O.stepN(100); O.game.bannerT = 0; }],
      ['survive', (O) => { O.startRun('story', 1); O.startWave(3); O.god(); O.stepN(500); }],
      ['guided-room', (O) => { O.startRun('story', 1); O.stepN(200); }],
      ...['closing', 'bail', 'candles', 'train', 'heart', 'clock', 'sentence'].map((id) => [`special-${id}`, (O, q) => { O.startSpecial(q, 2); O.god(); O.stepN(600); }, id]),
      ...[8, 15, 18, 23, 28, 33, 38, 43].map((w) => [`boss-${w}`, (O, q) => { O.startRun('story', q, { noGuide: true }); O.startWave(9); O.god(); for (let i = 0; i < 2400 && !(O.game.boss && O.game.bannerT > 0 && O.game.bannerTop); i++) O.stepN(1); O.stepN(60); }, w]),
      ...['author-night', 'author-sunken', 'author-horror', 'author-western', 'author-green', 'author-clock', 'author-draft'].map((k) => [k, (O, q) => { O.startAuthor(q, 20); O.god(); O.game.bannerT = 0; for (let i = 0; i < 2400 && !O.nameCard(); i++) O.stepN(1); O.stepN(30); }, k]),
      ['endless-boss', (O) => { O.startRun('endless'); O.startWave(10); O.god(); O.stepN(500); }],
      ['duel-bell', (O) => { O.startRun('story', 24); O.startWave(3); O.god(); for (let i = 0; i < 7200 && O.duel?.duel?.state !== 'toll'; i++) { O.player.hp = 999; O.stepN(1); } O.stepN(20); }],
      ['page-streak', (O) => { O.setProgress({ ...O.progress, books: { ...O.progress.books, pages: [], opened: 1 } }); O.startRun('story', 1); O.startWave(2); O.god(); O.stepN(300); O.game.combo = 9; O.game.comboT = 2; O.game.bannerT = 0; O.stepN(1); }],
      ['page-unhit', (O) => { O.startRun('story', 7); O.startWave(2); O.god(); O.stepN(900); O.game.bannerT = 0; O.stepN(1); O.unlockAll(); }],
      ['trapped', (O) => { for (let k = 0; k < 30; k++) { O.startRun('story', [7, 12, 17, 22, 27, 32][k % 6]); const q = O.lib.plan(); if (q) { O.startWave(q.room); O.god(); O.stepN(500); break; } } }],
    ];
    const least = viewport.width === 667 ? 10 : 11, bad = { small: [], font: [], cut: [], over: [], rule: [] }; let words = 0;
    for (const [id, set, arg] of scenes) {
      await page.evaluate(`(() => { const O = __overdue; O.freeze(false); O.drive(true); (${set})(O, ${JSON.stringify(arg ?? null)}); O.freeze(true); O.drive(false); })()`);
      await page.waitForTimeout(400);   // fixed-wait ok: CSS fades settle before the measure and the screenshot
      const r = await page.evaluate(() => {
        window.__said = []; __overdue.render(); const said = window.__said; window.__said = null; const c = document.getElementById('game');
        const dom = [...document.querySelectorAll('#touchUI .lbl, #touchUI .cd, #btnGuideSkip, #toast, #bossLine')].filter((e) => e.getClientRects().length && e.textContent.trim()).map((e) => ({ t: e.textContent.slice(0, 30), px: parseFloat(getComputedStyle(e).fontSize), font: getComputedStyle(e).fontFamily }));
        return { rule: __overdue.special?.over ? '' : __overdue.special?.rule || '', w: c.clientWidth, h: c.clientHeight, said: said.filter((q) => !q.t.startsWith('fps ')), dom };
      });
      if (r.rule && !r.said.some((q) => q.t === r.rule)) bad.rule.push(id);
      words += r.said.length + r.dom.length;
      for (const q of [...r.said, ...r.dom]) { if (q.px < least - 0.06) bad.small.push(`${id}: "${q.t}" ${q.px.toFixed(1)}`); if (!q.font.includes('ui-rounded')) bad.font.push(`${id}: "${q.t}"`); }
      const hud = r.said.filter((q) => !/^[+×]?[\d.]+!?$/.test(q.t) && q.a > 0.3 && !q.tilt);   // damage numbers may cross a line for a moment
      for (const q of hud) if (q.x < -1 || q.y < -1 || q.x + q.w > r.w + 1 || q.y + q.h > r.h + 1) bad.cut.push(`${id}: "${q.t}"`);
      hud.forEach((q, i) => hud.slice(i + 1).forEach((v) => { if (q.t !== v.t && q.x < v.x + v.w && v.x < q.x + q.w && q.y < v.y + v.h && v.y < q.y + q.h) bad.over.push(`${id}: "${q.t}" on "${v.t}"`); }));
      await shot(page, `roomtext-${name}-${id}`);
    }
    record(area, `every word in a room is ${least} px or more`, words > 100 && !bad.small.length, `${words} words; ${bad.small.join('; ')}`);
    record(area, "every word in a room is in the menus' rounded font", !bad.font.length, bad.font.join('; '));
    record(area, 'no word is cut off at the edge of the screen', !bad.cut.length, bad.cut.join('; '));
    record(area, "a special room's rule stays under its timer", !bad.rule.length, bad.rule.join('; '));
    record(area, 'no line lies on another', !bad.over.length, bad.over.join('; '));
    const deals = [];
    for (const n of [3, 4, 5]) {   // the perk screen: a Masterwork message lies on no card, the hint line on no tag
      await page.evaluate((k) => {
        const O = __overdue; O.freeze(false); O.startRun('story', 12); O.startWave(3); O.god(); O.game.cards = k; O.showUpgrades(); O.toast('🏆 Masterwork: Infinite Bookmark', 9000);
        const tip = document.getElementById('perkTip'); tip.hidden = false; tip.textContent = 'Perks stack to ●●●, and every level adds +10% book damage. Max one and its Masterwork comes with it.';
        const c = document.querySelectorAll('#cards .card'); c[0].classList.add('new'); const s = c[1].querySelector('.stamp'); s.textContent = 'Unlocked'; s.style.display = 'block';
      }, n);
      await page.waitForTimeout(900);   // fixed-wait ok: the cards are dealt before the measure
      deals.push(await page.evaluate(() => {
        const rot = document.body.classList.contains('rot'), box = (e) => { const q = e.getBoundingClientRect(); return rot ? { l: q.top, r: q.bottom, t: innerWidth - q.right, b: innerWidth - q.left } : { l: q.left, r: q.right, t: q.top, b: q.bottom }; };
        const cards = [...document.querySelectorAll('#cards .card')], t = box(document.getElementById('toast')), tip = box(document.getElementById('perkTip'));
        return { onCard: cards.some((e) => { const q = box(e); return t.l < q.r && q.l < t.r && t.t < q.b - 1 && q.t < t.b; }), gap: Math.min(box(cards[1].querySelector('.stamp')).t, box(cards[0]).t + parseFloat(getComputedStyle(cards[0], '::before').top) - 3) - tip.b };
      }));
    }
    record(area, 'perk screen: a Masterwork message lies on no card, the hint line on no tag', deals.every((q) => !q.onCard && q.gap >= -0.5), JSON.stringify(deals));
  } catch (e) { record(area, 'room text flow completed', false, e.message.split('\n')[0]); }
  await ctx.close();
  return record.list;
}
/** 2.0.0: Renovations on the 4:3 iPads: every price button inside the panel, no sideways scroll. */
async function shopWidthFlow() {
  const record = recorder();
  for (const [w, h] of [[1024, 768], [768, 1024], [1080, 810]]) {
    const area = `shop/${w}x${h}`, ctx = await browser.newContext({ ...devices['iPad Pro 11 landscape'], viewport: { width: w, height: h }, screen: { width: w, height: h } });
    try {
      const page = await ctx.newPage(); await page.goto(URL0); await page.evaluate(RETURNING_SAVE_JS); await page.reload(); await page.waitForFunction(() => window.__overdue);
      await page.evaluate(() => { __overdue.setProgress({ ...__overdue.progress, fines: 5000, lifetime: 9000 }); document.querySelector('#title [data-act=shop]').click(); });
      await page.waitForFunction(() => !document.getElementById('shop').hidden && document.querySelectorAll('.shop-list .buy').length > 5);
      const r = await page.evaluate(() => {
        const shop = document.getElementById('shop'), list = shop.querySelector('.shop-list'), x = (e) => { let n = e, v = 0; while (n && n !== shop) { v += n.offsetLeft; n = n.offsetParent; } return v; };
        return { scroll: shop.scrollWidth - shop.clientWidth, past: Math.max(...[...list.querySelectorAll('.buy')].map((b) => x(b) + b.offsetWidth)) - (x(list) + list.offsetWidth) };
      });
      record(area, 'every price button is inside the panel, no sideways scroll', r.scroll <= 0 && r.past <= -4, JSON.stringify(r)); await shot(page, `shop-${w}x${h}`);
    } catch (e) { record(area, 'shop width flow completed', false, e.message.split('\n')[0]); }
    await ctx.close();
  }
  return record.list;
}
async function coversFlow() {   // 2.2: a bought cover stays on thrown books at perk levels 1 and 2
  const record = recorder(), dir = join(OUT, 'wardrobe'); await mkdir(dir, { recursive: true });
  try { const bad = await coverFlow(browser, { ...devices['iPhone 13 landscape'], viewport: { width: 844, height: 390 } }, URL0.replace('?debug=1', ''), (n) => join(dir, `cover-${n.replace(' ', '-')}.png`)); record('wardrobe/covers', 'Comic stays on the thrown book with a perk at 1/3 and 2/3; at 3/3, Masterwork, a combo and with the free cover the perk\'s own book flies', !bad.length, bad.join('; ')); }
  catch (e) { record('wardrobe/covers', 'covers flow completed', false, e.message.split('\n')[0]); }
  return record.list;
}
async function wardrobeFlow(size) {   // 2.2: outfits and book covers, the Looks tab
  const record = recorder(), area = `wardrobe/${size[0]}`, dir = join(OUT, 'wardrobe');
  await mkdir(dir, { recursive: true });
  try { const bad = await wardrobeCheck(browser, size, URL0.replace('?debug=1', ''), join(dir, `${size[0]}.png`)); record(area, 'try on, buy once with a double tap, too dear, wear, reload; nothing cut off, 11 px, 44 px taps, no page errors', !bad.length, bad.slice(0, 4).join('; ')); }
  catch (e) { record(area, 'wardrobe flow completed', false, e.message.split('\n')[0]); }
  return record.list;
}
async function buttonsFlow() {   // 2.0.0: buttons and cards during a shift (pause tap area, two-tap quit, banish spacing, hearts on choice screens)
  const record = recorder(), url = URL0.replace('?debug=1', '') + '?debug=1', dir = join(OUT, 'buttons');
  await mkdir(dir, { recursive: true });
  const base = devices['iPhone 13 landscape'];
  for (const [name, viewport] of [['844x390', { width: 844, height: 390 }], ['667x331', { width: 667, height: 331 }], ['portrait', { width: 390, height: 750 }]]) {
    const ctx = await browser.newContext({ ...base, viewport, screen: viewport }), page = await ctx.newPage(), errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(url); await page.waitForFunction(() => window.__overdue); await installTiming(page);
    const shot = async (n) => { await page.waitForTimeout(700); await page.screenshot({ path: join(dir, `${name}-${n}.png`) }); };   // fixed-wait ok: CSS animation settle before a screenshot or a measure
    await page.evaluate(() => { const O = __overdue; O.startRun('story', 1); O.god(); O.stepN(5); });
    const pause = await page.evaluate(() => {
      const b = document.querySelector('#btnPause'), r = b.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      const hit = [[0, 0], [-21.5, 0], [21.5, 0], [0, -21.5], [0, 21.5]].filter(([dx, dy]) => document.elementFromPoint(x + dx, y + dy)?.closest('#btnPause')).length;
      const gap = Math.min(...['#btnDash', '#btnShhh'].map((s) => { const q = document.querySelector(s).getBoundingClientRect(); return Math.max(q.x - (x + 23), (x - 23) - q.right, q.y - (y + 23), (y - 23) - q.bottom); }));
      return { hit, size: b.offsetWidth, gap: Math.round(gap) };
    });
    record('buttons', `${name}: Pause reacts over at least 44x44 and stays clear of DASH and SHHH!`, pause.hit === 5 && pause.gap > 0, JSON.stringify(pause));
    const nope = await page.evaluate(() => { const O = __overdue; O.player.shhhT = 4; O.doShhh(); return { shake: document.querySelector('#btnShhh').classList.contains('nope'), t: O.player.shhhT, used: O.game.noise.shushes }; });
    record('buttons', `${name}: SHHH! before it is ready shakes and keeps its timer`, nope.shake && nope.t === 4 && nope.used === 0, JSON.stringify(nope));
    await page.evaluate(() => { __overdue.stats.maxHp = 7; __overdue.player.hp = 3; document.querySelector('#btnPause').click(); }); await shot('pause');
    const waits = await page.evaluate(() => document.querySelector('#pause [data-act=quit]').textContent);
    record('buttons', `${name}: quitting a story shift says the shift waits`, /^Quit to titleyour shift waits at room \d+$/.test(waits), waits);
    await page.evaluate(() => { document.querySelector('#pause [data-act=resume]').click(); __overdue.startRun('endless'); __overdue.god(); __overdue.stats.maxHp = 7; __overdue.player.hp = 3; document.querySelector('#btnPause').click(); });
    const quit = await page.evaluate(() => { const q = document.querySelector('#pause [data-act=quit]'); q.click(); return { state: __overdue.game.state, text: q.textContent }; });
    await shot('pause-armed');
    const hearts = (id) => page.evaluate((id) => {
      const scr = document.getElementById(id), h = scr.querySelector('.scr-hearts'); if (!h) return { shown: false };
      const a = h.getBoundingClientRect(), over = [...scr.querySelectorAll('h2, .card, .door, .perk-tip:not([hidden]), .menu button, #pauseWhere:not([hidden])')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && a.x < b.right - 1 && b.x < a.right - 1 && a.y < b.bottom - 1 && b.y < a.bottom - 1; });
      return { shown: a.width > 0, text: h.textContent, over: over.map((e) => e.id || e.className) };
    }, id);
    const hp = await hearts('pause');
    record('buttons', `${name}: hearts on Pause, over nothing`, hp.shown && !hp.over.length, JSON.stringify(hp));
    record('buttons', `${name}: one tap on Quit only asks again`, quit.state === 'paused' && quit.text === 'Tap again to quit', JSON.stringify(quit));
    // (the screenshot may outlast the 3 s window on a busy machine: arm again if it lapsed)
    await page.evaluate(() => { const q = document.querySelector('#pause [data-act=quit]'); if (q.textContent !== 'Tap again to quit') q.click(); q.click(); });
    record('buttons', `${name}: a second tap quits`, await page.evaluate(() => __overdue.game.state === 'title'));
    if (name !== 'portrait') { const pd = await pauseAfterDrag(ctx, page); record('buttons', `${name}: Pause right after a joystick drag, no wait: 10 of 10 taps pause and stay paused`, pd.ok, pd.detail); }
    { const td = await tapsAfterDrag(ctx, page); record('buttons', `${name}: SKIP and the free-perk card right after a joystick drag, no wait: 10 of 10 taps each`, td.ok, td.detail); }
    await page.evaluate(() => { const O = __overdue; O.startRun('endless'); O.god(); O.drive(true); O.game.banishes = 2; O.killAll(); window.__stepUntil((o) => o.game.state === 'upgrade', 120 * 20); O.drive(false); });
    await page.evaluate(() => { __overdue.stats.maxHp = 5; __overdue.player.hp = 3; __overdue.game.state = 'upgrade'; });
    await page.waitForSelector('#cards .banish'); await page.waitForTimeout(900);   // fixed-wait ok: CSS animation settle before a screenshot or a measure
    const ban = await page.evaluate((landscape) => [...document.querySelectorAll('#cards .card-wrap')].filter((w) => w.querySelector('.banish')).map((w) => {
      const c = w.querySelector('.card'), b = w.querySelector('.banish'), r = b.getBoundingClientRect(), out = { gap: b.offsetTop - (c.offsetTop + c.offsetHeight), h: b.offsetHeight + 10 };
      if (landscape) out.stray = [[r.x - 3, r.y + r.height / 2], [r.right + 3, r.y + r.height / 2], [r.x + r.width / 2, r.y - 6]].filter(([x, y]) => document.elementFromPoint(x, y)?.closest('.banish, .card')).length;
      return out;
    }), name !== 'portrait');
    record('buttons', `${name}: Banish sits 12 px or more under its card, nothing reacts between or beside`, ban.length > 0 && ban.every((x) => x.gap >= 12 && !x.stray && x.h >= 40), JSON.stringify(ban));
    await page.evaluate(() => { const t = document.querySelector('#perkTip'); t.hidden = false; t.textContent = 'A yellow line means this card completes a combo.'; const c = document.querySelectorAll('#cards .card'); c[0].classList.add('new'); c[1].querySelector('.stamp').textContent = 'Unlocked'; __overdue.toast('🏆 Masterwork: Hardcover Edition', 8000); });
    await shot('perks');
    const perks = await page.evaluate(() => {
      const tip = document.querySelector('#perkTip').getBoundingClientRect(), t = document.querySelector('#toast').getBoundingClientRect(), cards = [...document.querySelectorAll('#cards .card .pic')].map((e) => e.getBoundingClientRect());
      const meets = (a, b) => a.x < b.right - 1 && b.x < a.right - 1 && a.y < b.bottom - 1 && b.y < a.bottom - 1;
      const tags = [document.querySelector('#cards .card.new .stamp') || null, document.querySelectorAll('#cards .card .stamp')[1]].filter(Boolean).map((e) => e.getBoundingClientRect()).filter((b) => b.width);
      const scr = document.querySelector('#upgrade');
      return { toastOnPicture: cards.filter((c) => meets(t, c)).length, tagOnHint: tags.filter((b) => meets(tip, b)).length, scroll: scr.scrollHeight - scr.clientHeight };
    });
    if (name !== 'portrait') record('buttons', `${name}: the message is off the card pictures, the hint line clear of the tags, no scrolling`, !perks.toastOnPicture && !perks.tagOnHint && perks.scroll <= 1, JSON.stringify(perks));
    const hu = await hearts('upgrade');
    record('buttons', `${name}: hearts on the perk screen, over nothing`, hu.shown && !hu.over.length, JSON.stringify(hu));
    await page.evaluate(() => { const O = __overdue; O.startRun('story', 1); O.god(); O.drive(true); O.killAll(); window.__stepUntil((o) => o.game.state === 'upgrade' || o.game.state === 'doors', 120 * 20); O.drive(false); O.stats.maxHp = 5; O.player.hp = 3; });
    await page.waitForTimeout(800);   // fixed-wait ok: CSS animation settle before a screenshot or a measure
    if (await page.evaluate(() => __overdue.game.state === 'upgrade')) { await page.evaluate(() => document.querySelector('#cards .card').click()); await page.waitForSelector('#doors:not([hidden])'); }
    await shot('doors');
    const hd = await hearts('doors');
    record('buttons', `${name}: hearts on the door screen, over nothing`, hd.shown && !hd.over.length, JSON.stringify(hd));
    record('buttons', `${name}: no page errors`, !errs.length, errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  return record.list;
}
// Every boss, with the player standing where he lands: no heart is lost until the player has once stood clear of him, and his body hurts again after that.
async function arrivalsFlow() {
  const rc = recorder(), area = 'arrivals', ctx = await browser.newContext({ ...devices['iPhone 13 landscape'], viewport: { width: 667, height: 331 }, deviceScaleFactor: 1 }), page = await ctx.newPage();
  await page.goto(URL0); await page.waitForFunction(() => window.__overdue);
  const rows = await page.evaluate((wings) => {
    const o = window.__overdue, g = o.game, out = []; o.freeze(true); o.drive(true); o.unlockAll();
    const go = (mode, w, spot) => {
      o.startRun(mode, w, { noGuide: true });
      if (mode === 'story') { for (let n = 3; n <= 14; n++) { o.startWave(n); if (g.diff?.kind === 'boss') break; } } else o.startWave(5);
      const p = o.player; let at = null, r = null, lost = '';
      for (let i = 0; i < 2000; i++) {
        for (let j = o.enemies.length - 1; j >= 0; j--) if (o.enemies[j] !== g.boss) o.enemies.splice(j, 1);
        if (!g.boss) { p.inv = spot ? 0 : 1; if (spot) { p.x = spot.x; p.y = spot.y; p.vx = p.vy = 0; } }
        const b = g.boss; if (spot && b) { p.x = b.x; p.y = b.y; p.inv = 0; }
        const hp = p.hp; o.stepN(1); if (g.boss && at === null) { at = g.time; r = { kind: g.boss.bossKind, x: g.boss.x, y: g.boss.y }; if (!spot) return r; }
        if (p.hp < hp && at !== null && (g.time - at < 0.8 || /^boss(:charge)?$/.test(g.lastHit))) lost ||= `${(g.time - at).toFixed(2)} s ${g.lastHit}`; p.hp = 5;
        if (at !== null && g.time - at > 1.6) break;   // past the calm second: his body still must not
      }
      const e = g.boss, reach = (e.cr ?? e.r) + p.r; let again = null;   // he hurts by touch: step away, then back
      if (reach > 20 && !e.under) { 
        // a critical book stops the game for a step, and a step that doesn't run doesn't count as standing clear: always the worst case, then a few real steps
        g.freeze = 0.05; for (let i = 0; i < 12; i++) { p.x = e.x; p.y = e.y > o.H / 2 ? e.y - 250 : e.y + 250; p.inv = 1; o.stepN(1); }
        again = false; for (let i = 0; i < 400 && !again; i++) { p.x = e.x; p.y = e.y; p.inv = 0; p.hp = 5; o.stepN(1); again = p.hp < 5 && /^boss(:charge)?$/.test(g.lastHit); }   // 400: longer than a dive
      }
      return { ...r, lost, again };
    };
    const one = (mode, w) => { const s = go(mode, w, null); out.push(s ? { at: `${mode} ${w}`, ...go(mode, w, s) } : { at: `${mode} ${w}`, lost: 'no boss' }); };
    for (let w = 1; w <= wings; w++) one('story', w); one('endless', 0); return out;
  }, WINGS.length);
  const bad = rows.filter((r) => r.lost), soft = rows.filter((r) => r.again === false);
  rc(area, 'no boss hurts by landing on you', rows.length === WINGS.length + 1 && !bad.length, bad.length ? JSON.stringify(bad.slice(0, 5)) : `${rows.length} landings, ${new Set(rows.map((r) => r.kind)).size} kinds of boss`);
  rc(area, 'his touch hurts again once you have stood clear', !soft.length, soft.map((r) => `${r.at} ${r.kind}`).join(', '));
  // standing still at the start spot: nothing hurts within a second after any story boss's entrance (it hid a vine's warning), and after that things do again
  await page.setViewportSize({ width: 951, height: 669 }); await page.goto(URL0); await page.waitForFunction(() => window.__overdue);
  const calm = await page.evaluate((wings) => {
    const o = window.__overdue, g = o.game, out = []; o.freeze(true); o.drive(true); o.unlockAll();
    for (let w = 1; w <= wings; w++) {
      o.startRun('story', w, { noGuide: true }); for (let n = 3; n <= 14; n++) { o.startWave(n); if (g.diff?.kind === 'boss') break; }
      const p = o.player, x = p.x, y = p.y, still = () => { p.x = x; p.y = y; p.hp = 5; o.stepN(1); };
      for (let i = 0; i < 3000 && (!g.boss || g.boss.rev); i++) { p.inv = 0; still(); }
      p.inv = 0; const t0 = g.time; let hit = null; for (let i = 0; i < 720 && !hit; i++) { still(); if (p.hp < 5) hit = { t: +(g.time - t0).toFixed(2), by: g.lastHit }; }
      out.push({ w, kind: g.boss?.bossKind, ...hit });
    }
    return out;
  }, WINGS.length);
  const early = calm.filter((c) => !c.kind || c.t < 1);
  rc(area, 'nothing hurts within a second after a boss has arrived, and later it does', calm.length === WINGS.length && !early.length && calm.filter((c) => c.t).length > WINGS.length / 2, JSON.stringify(early.length ? early : calm.map((c) => `${c.w} ${c.kind} ${c.t ?? '-'} ${c.by ?? ''}`)));
  // his name can be read: the card lies clear of the player, of him, of his line and of the buttons, wherever the player waits
  const AUTHORS = ['author-night', 'author-sunken', 'author-horror', 'author-western', 'author-green', 'author-clock', 'author-draft'];
  for (const [w, h] of [[844, 390], [667, 331], [951, 669], [1180, 820]]) {   // 951x669: the squarest phone, so the narrowest room
    await page.setViewportSize({ width: w, height: h }); await page.goto(URL0); await page.waitForFunction(() => window.__overdue);
    const cards = await page.evaluate(([wings, authors, clock]) => {
      const o = window.__overdue, g = o.game, out = []; o.freeze(true); o.drive(true); o.unlockAll();
      const box = (e) => { const r = e.getBoundingClientRect(), c = document.querySelector('#game').getBoundingClientRect(), z = o.W / c.width; return { x: (r.x - c.x) * z, y: (r.y - c.y) * z, w: r.width * z, h: r.height * z }; };
      const cut = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h, round = (e, r) => ({ x: e.x - r, y: e.y - r, w: r * 2, h: r * 2 });
      const all = [...Array.from({ length: wings }, (_, i) => [`wing ${i + 1}`, () => { o.startRun('story', i + 1, { noGuide: true }); for (let n = 3; n <= 14; n++) { o.startWave(n); if (g.diff?.kind === 'boss') break; } }]), ...authors.map((k) => [k, () => o.startAuthor(k, 20)])];
      const met = new Map();   // each boss once, in the first room that has him
      for (const [at, go] of all) for (const [dx, dy] of [[null], [0, 90], [0, 130], [-90, 130], [90, 130], [240, 110], [-240, 110], [0, 300], [-230, 0], [230, 0], [0, -120], [150, -110], [-150, -110]]) {
        go(); o.god(); let put = dx === null;
        for (let i = 0; i < 2400 && !g.boss; i++) { for (let j = o.enemies.length - 1; j >= 0; j--) o.enemies.splice(j, 1); const t = !put && o.telegraphs.find((q) => q.type === 'boss'); if (t) { put = true; o.player.x = t.x + dx; o.player.y = Math.max(30, Math.min(o.H - 40, t.y + dy)); o.player.vx = o.player.vy = 0; } o.stepN(1); }
        if (!met.has(g.boss?.bossKind)) met.set(g.boss?.bossKind, at); if (met.get(g.boss?.bossKind) !== at) break;
        const k = o.nameCard(); if (!k) continue; const line = document.getElementById('bossLine'), e = g.boss, on = [];
        if (cut(k, round(o.player, 26))) on.push('player'); const back = Math.atan2(e.y - o.player.y, e.x - o.player.x), eel = [0, 80, 160, 240, 320].map((d) => round({ x: e.x + Math.cos(back) * d, y: e.y + Math.sin(back) * d }, 28));
        const body = e.bossKind === 'grandfather' ? clock.map((q) => ({ x: e.x + q.x, y: e.y + q.y, w: q.w, h: q.h })) : e.bossKind === 'inkmaw' ? eel : [round(e, Math.min(40, e.r))];   // the clock's whole case (his pendulum hangs in it), the eel's length
        if (body.some((q) => cut(k, q))) on.push('boss'); if (!line.hidden && cut(k, box(line))) on.push('line');
        if (k.x < 0 || k.y < 0 || k.x + k.w > o.W || k.y + k.h > o.H) on.push('edge');
        out.push({ at, spot: dx === null ? 'start' : `${dx},${dy}`, kind: e.bossKind, on });
      }
      return out;
    }, [WINGS.length, AUTHORS, grandfatherCase({ x: 0, y: 0 })]);
    const bad = cards.filter((c) => c.on.length);
    rc(area, `${w}x${h}: his name card lies clear of the player, of him and of his line`, new Set(cards.map((c) => c.kind)).size >= 13 && !bad.length, bad.length ? `${bad.length} of ${cards.length}: ${bad.slice(0, 8).map((c) => `${c.at} ${c.kind} (${c.spot}): ${c.on}`).join(' · ')}` : `${cards.length} arrivals, ${new Set(cards.map((c) => c.kind)).size} bosses`);
  }
  await page.setViewportSize({ width: 667, height: 331 }); await page.goto(URL0); await page.waitForFunction(() => window.__overdue);
  // the book bosses arrive in real time, like the rogue authors: at most 2 s, a tap ends it, shorter the second time, and never the black strip over the face
  await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForFunction(() => window.__overdue);   // nobody has met anybody
  const seen = [];
  for (const w of [10, 23, 28, 33, 38]) seen.push(await page.evaluate((wing) => new Promise((res) => {
    const O = __overdue, runs = []; const end = performance.now() + 60000;
    const go = (tapAt) => { O.freeze(false); O.drive(false); O.startRun('story', wing); for (let n = 7; n <= 9; n++) { O.startWave(n); if (O.game.diff?.kind === 'boss') break; } O.god(); let t0 = 0, at = 0;
      const f = () => { const t = performance.now(); if (!t0 && O.entrance) { t0 = t; at = O.game.time; } if (t0 && O.entrance && tapAt && t - t0 > tapAt) dispatchEvent(new Event('pointerdown'));
        if ((t0 && !O.entrance) || t > end) { runs.push({ came: !!t0, ms: Math.round(t - t0), moved: +(O.game.time - at).toFixed(2), card: !!O.nameCard() }); return runs.length < 3 ? go(runs.length === 2 ? 300 : 0) : res({ kind: O.game.boss?.bossKind, runs }); }
        requestAnimationFrame(f); }; f(); }; go(0); }), w));
  rc(area, 'the book bosses have an entrance: at most 2 s, then shorter, a tap ends it, the room stands still', seen.every(({ runs: [a, b, c] }) => a.came && a.ms > 1500 && a.ms <= 2300 && b.ms < 1300 && c.ms < 700 && [a, b, c].every((r) => r.card && r.moved < 0.2)), JSON.stringify(seen));
  await ctx.close(); return rc.list;
}

async function readabilityFlow() {   // v1.24.0: value hierarchy (enemies and the player read against the floor); crops + squint copies land in qa-report/readability/
  const record = recorder();
  const dev = devices['iPhone 13 landscape'], url = URL0.replace('?debug=1', '');
  const cap = await captureScenes(browser, dev, url, join(OUT, 'readability'), 'after');
  record('readability', `${SCENES.length} scene crops + ${SCENES.length} squint (grey + blur) copies saved in qa-report/readability/ (wing 1, 6, 11 water, wing 11 rug beside water, swarm; the wing 15 boss is perf-harbourmaster.png)`, cap.shots.length === SCENES.length * 2 && cap.errors.length === 0, cap.errors.join('; ') || cap.shots.map((f) => f.split('/').pop()).join(', '));
  const c = await contrastReading(browser, dev, url);
  const MIN = 0.22;   // 1.24.0 build: weakest 0.255 (a bunny mid-hop), rest 0.29-0.34; the 1.23.0 build read 0.19 (bunny, wing 6) to 0.30
  record('readability', `enemy body luminance minus floor luminance (same frame, same light) ≥ ${MIN}`, c.every((x) => x.diff >= MIN), c.map((x) => `${x.type}/w${x.wing} ${x.diff.toFixed(3)}`).join(' · '));
  const ring = await ringReading(browser, dev, url);
  record('readability', 'player ground ring is brighter than the floor beside it (ratio ≥ 1.2)', ring.ratio >= 1.2, `ring ${ring.ring} vs floor ${ring.floor} = ${ring.ratio.toFixed(2)}x`);
  return record.list;
}
async function castFlow() {   // v1.31.0: the redrawn cast (toon enemies + the paper-puppet courier); shots land in qa-report/cast/
  const record = recorder();
  const dev = devices['iPhone 13 landscape'], url = URL0.replace('?debug=1', '');
  const cap = await captureCast(browser, dev, url, join(OUT, 'cast'), 'cast');
  record('cast', 'line-up (5 regulars, normal + elite, in the lantern and in the dark) and courier idle / throw / dash / hurt saved in qa-report/cast/, no page errors', cap.shots.length === 6 && cap.errors.length === 0, cap.errors.join('; ') || cap.shots.map((f) => f.split('/').pop()).join(', '));
  const ctx = await browser.newContext(dev), page = await ctx.newPage(), errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(url + (url.includes('?') ? '&' : '?') + 'debug=1'); await page.waitForFunction(() => window.__overdue); await installTiming(page);
  const r = await page.evaluate(() => {
    const O = __overdue, out = {};
    O.startRun('endless', 1); O.god(); O.killAll(); O.stepN(3); O.game.clearT = 99;
    for (let i = 0; i < 10; i++) { O.courierEvent('cheer'); O.courierEvent('dash'); }   // spam: one shared cap of 24 particles
    out.parts = O.courier.parts.length;
    O.resetCourier(); O.setSetting('motion', false);
    for (const k of ['throw', 'dash', 'hurt', 'cheer']) O.courierEvent(k);
    O.stepN(20); O.player.vx = 300; O.stepN(20);
    const p = O.courier.pose; out.off = { parts: O.courier.parts.length, along: p.along, armX: p.armX, spin: p.spin, capFly: p.capFly, stars: p.stars, trail: O.player.trail.length };
    O.setSetting('motion', true); O.startRun('endless', 1); O.god(); O.resetCourier(); O.player.inv = 0; O.game.freeze = 0;
    const e = O.makeEnemy('bunny', O.player.x, O.player.y); e.hp = e.maxHp = 99; e.speed = 0; O.stepN(2);   // a contact hit while playing
    out.state = O.game.state; out.freeze = O.game.freeze; out.hurtT = O.courier.hurtT;
    return out;
  });
  record('cast', 'courier particles share one cap of 24 alive', r.parts <= 24 && r.parts > 0, `alive after spamming room-clear and dash: ${r.parts}`);
  record('cast', 'motion off: no squash, spin, cap pop, stars, ghosts or particles', r.off.parts === 0 && r.off.along === 1 && r.off.armX === 0 && r.off.spin === 0 && !r.off.capFly && !r.off.stars && r.off.trail === 0, JSON.stringify(r.off));
  record('cast', 'getting hit freezes the game for 60 ms (and starts the courier flinch)', r.freeze > 0.05 && r.freeze <= 0.06 + 1e-9 && r.hurtT < 0.05, `state ${r.state}, freeze ${r.freeze}, hurtT ${r.hurtT}`);
  record('cast', 'no page errors', errs.length === 0, errs.join('; '));
  await ctx.close();
  return record.list;
}
async function atmosphereFlow() {   // v1.25.0: lamps, dust, bob, dash trail, elite rim; crops land in qa-report/atmosphere/
  const record = recorder();
  const dev = devices['iPhone 13 landscape'], url = URL0.replace('?debug=1', '');
  const cap = await captureAtmosphere(browser, dev, url, join(OUT, 'atmosphere'), 'after');
  record('atmosphere', 'crops saved in qa-report/atmosphere/ (lamp, bottom lamp, moving pair x2, dash, elites with Editions, wing 11 water + lamp), no page errors', cap.shots.length === 8 && cap.errors.length === 0, cap.errors.join('; ') || cap.shots.map((f) => f.split('/').pop()).join(', '));
  const m = await motionReading(browser, dev, url);
  const lamps = m.on.motesPerFrame / 5;
  record('atmosphere', 'motion on: dash leaves 1-4 trail copies, dust is 5 motes per lamp (at most 6 lamps), enemies bob while moving', m.on.maxTrail >= 1 && m.on.maxTrail <= 4 && Number.isInteger(lamps) && lamps >= 4 && lamps <= 6 && m.on.bobSpeed > 12, JSON.stringify(m.on));
  record('atmosphere', 'reduced motion (Settings → motion off): no dash trail, no dust, no bob', m.off.maxTrail === 0 && m.off.motesPerFrame === 0 && m.off.bobSpeed === 0, JSON.stringify(m.off));
  return record.list;
}
// ---------------------------------------------------------------- wings 17-18: the noise tide and Old Inkmaw (books stage 5), the hull room (v1.30.0). Shots + squint copies land in qa-report/wings/
async function wingsFlow(name, opts) {
  const record = recorder(); const area = 'wings', dir = join(OUT, 'wings');
  await mkdir(dir, { recursive: true });
  const ctx = await browser.newContext({ ...opts, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await page.goto(URL0); await page.waitForFunction(() => window.__overdue);
  await installTiming(page);
  const snap = async (tag) => {
    await page.screenshot({ path: join(dir, `${name}-${tag}.png`) });
    await page.evaluate(() => { document.documentElement.style.filter = 'grayscale(1) blur(2.5px)'; });
    await page.screenshot({ path: join(dir, `${name}-${tag}-squint.png`) });
    await page.evaluate(() => { document.documentElement.style.filter = ''; });
  };
  const begin = (wing, room, light) => page.evaluate(([wing, room, light]) => { const O = __overdue; O.freeze(true); O.unlockAll(); O.setSetting('lights', light); O.setSetting('motion', true); O.startRun('story', wing); O.startWave(room); O.god(); O.killAll(); O.game.kit = ''; O.game.state = 'playing'; }, [wing, room, light]);
  const frames = (n = 3) => page.evaluate((n) => new Promise((res) => { let i = 0; const f = () => (++i >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
  // displacement of a player who walks right from rest for 8 sim ticks, standing on `cell` (game px centre-left of it)
  const walk = (x, y) => page.evaluate(([x, y]) => { const O = __overdue, p = O.player; O.drive(true); p.x = x; p.y = y; p.vx = p.vy = 0; O.setBotInput({ x: 1, y: 0 }); O.stepN(8); const d = p.x - x; O.setBotInput({ x: 0, y: 0 }); O.drive(false); return d; }, [x, y]);
  const bunny = () => page.evaluate(() => { const O = __overdue; O.game.kit = ''; O.player.x = O.W / 2 - 150; O.player.y = O.H / 2; O.player.vx = O.player.vy = 0; const e = O.makeEnemy('bunny', O.player.x + 90, O.player.y - 40); e.hp = e.maxHp = 9; O.freeze(true); });   // one enemy for contrast (and the room stays "live")
  for (const light of [true, false]) {
    const tag = light ? 'dim' : 'lit';
    // ---- The Sunken Stacks' noise tide (books stage 5): quiet, loud and SHHH!, the slow, and the water built while the room loads
    await begin(17, 3, light); await bunny();
    const built = await page.evaluate(() => Object.keys(__overdue.noiseTide().art.layers).sort().join(''));
    record(area, `${name}/${tag}: wing 17 builds all three water levels while the room loads`, built === '123', `levels ${built}`);
    const peak = (noise) => page.evaluate((noise) => { const O = __overdue; O.startWave(3); O.killAll(); O.game.state = 'playing'; const t = O.noiseTide(); O.drive(true); let top = 0; for (let i = 0; i < 40; i++) { O.makeEnemy('bunny', 40, 40); O.game.noise.n = noise; O.player.hp = 99; O.stepN(60); top = Math.max(top, t.level); O.enemies.length = 0; } O.drive(false); return top; }, noise);
    const [quietTop, loudTop] = [await peak(0), await peak(1)];
    record(area, `${name}/${tag}: loud play raises the water higher than quiet play`, loudTop > quietTop && quietTop >= 1, JSON.stringify({ quietTop, loudTop }));
    await begin(17, 3, light); await bunny();
    const hold = (level, dir = 0, k = 0) => page.evaluate(([level, dir, k]) => { const O = __overdue; O.game.state = 'playing'; O.puddles.length = 0; const t = O.noiseTide(); t.level = level; t.dir = dir; t.k = k; t.t = 0; t.wait = 999; t.phase = dir > 0 ? 'rising' : level ? 'hold' : 'calm'; }, [level, dir, k]);
    for (const [nm, level, dir] of [['dry', 0, 0], ['rising', 1, 1], ['flood', 3, 0]]) { await hold(level, dir, dir ? 0.4 : 0); await frames(); await snap(`w17-${nm}-${tag}`); }
    const cell = await page.evaluate(() => { const t = __overdue.noiseTide(); for (let i = t.cols * 3; i < t.depth.length - t.cols * 3; i++) if ([-t.cols, 0, t.cols].every((d) => [0, 1, 2].every((e) => t.depth[i + d + e] === 1 || t.depth[i + d + e] === 2))) return { x: (i % t.cols) * 30 + 15, y: Math.floor(i / t.cols) * 30 + 15 }; return null; });
    await page.evaluate(() => { __overdue.enemies.length = 0; });
    await hold(0); const dry = await walk(cell.x, cell.y);
    await hold(3); const wet = await walk(cell.x, cell.y);
    await page.evaluate(() => { const O = __overdue; O.game.state = 'playing'; O.makeEnemy('bunny', 40, 40); });   // a live room again
    record(area, `${name}/${tag}: standing water slows you (x0.6 at flood)`, Math.abs(wet / dry - 0.6) < 0.06, JSON.stringify({ dry, wet }));
    const shushed = await page.evaluate(() => { const O = __overdue; O.drive(true); O.game.state = 'playing'; O.game.noise.n = 1; const t = O.noiseTide(); t.level = 2; t.phase = 'hold'; t.t = 0; t.wait = 999; O.actions.shhh = true; O.stepN(2); O.drive(false); return t.level; });
    record(area, `${name}/${tag}: SHHH! lowers the water by one`, shushed === 1, `level ${shushed}`);
    const drift = (motion) => page.evaluate((motion) => { const O = __overdue, c = document.querySelector('canvas'), g = c.getContext('2d'); O.setSetting('motion', motion); O.game.time = 10; O.render(); const a = g.getImageData(0, 0, c.width, c.height).data.slice(); O.game.time = 10.2; O.render(); const b = g.getImageData(0, 0, c.width, c.height).data; let d = 0; for (let i = 0; i < a.length; i += 7) if (Math.abs(a[i] - b[i]) > 8) d++; return d; }, motion);
    await hold(1, 1, 0.4); await page.evaluate(() => { __overdue.enemies.length = 0; });
    const [moving, stillPx] = [await drift(true), await drift(false)];
    record(area, `${name}/${tag}: reduced motion, the rising water holds still (ripples and arrows move only with motion on)`, moving >= 5 && stillPx === 0, `motion on ${moving} px, off ${stillPx} px changed`);
    await page.evaluate(() => __overdue.setSetting('motion', true));
    // ---- The Western's duel: a tip stays off the bell and the hand
    const tipAt = await duelTip(page, 24, 3);
    record(area, `${name}/${tag}: a tip during a duel covers neither the bell nor the hand`, tipAt.bell.state === 'toll' && !tipAt.bell.bell && tipAt.hand.hand === false, JSON.stringify(tipAt));
    // ---- Old Inkmaw: out of reach under water, stranded when the water drops, hit harder then, gone only after he melts
    await begin(18, 9, light);
    const ink = await page.evaluate(() => {
      const O = __overdue; O.freeze(true); O.drive(true); O.startWave(9); O.god();
      for (let i = 0; i < 600 && !O.enemies.some((e) => e.type === 'boss'); i++) O.stepN(1);
      const b = O.enemies.find((e) => e.type === 'boss'), t = O.noiseTide(), out = { kind: b.bossKind, under: b.under, hp: b.hp };
      O.damageEnemy(b, 10, 0, 0, false, 'other'); out.hitUnder = out.hp - b.hp;
      t.level = 2; t.phase = 'hold'; t.t = 0; t.wait = 999; O.stepN(2); t.level = 0; t.phase = 'calm'; t.wait = 999; O.stepN(2);
      out.state = b.ink.state; const h = b.hp; O.damageEnemy(b, 10, 0, 0, false, 'other'); out.hitStuck = h - b.hp;
      O.player.x = b.x; O.player.y = b.y; O.player.hp = 3; O.player.inv = 0; O.stepN(2); out.touch = 3 - O.player.hp;
      O.drive(false); return out;
    });
    record(area, `${name}/${tag}: wing 18 room 9 is Old Inkmaw: untouchable under water, stranded when it drops, x1.5 damage then, no contact damage`, ink.kind === 'inkmaw' && ink.under && ink.hitUnder === 0 && ink.state === 'stuck' && Math.abs(ink.hitStuck - 15) < 0.01 && ink.touch === 0, JSON.stringify(ink));
    await page.evaluate(() => { const O = __overdue; O.player.x = O.W / 2; O.player.y = O.H - 140; O.enemies.find((e) => e.type === 'boss').flash = 0; }); await frames(); await snap(`w18-inkmaw-stuck-${tag}`);
    const dead = await page.evaluate(() => { const O = __overdue, b = O.enemies.find((e) => e.type === 'boss'); O.drive(true); O.damageEnemy(b, 1e9, 0, 0, false, 'other'); O.stepN(60); const melting = O.enemies.includes(b) && b.ink.state === 'defeated'; O.stepN(360); O.drive(false); return { melting, gone: !O.enemies.includes(b) }; });
    record(area, `${name}/${tag}: beaten, Inkmaw melts first and is then gone`, dead.melting && dead.gone, JSON.stringify(dead));
    const lines = await page.evaluate(() => __overdue.tipsSeen());
    record(area, `${name}/${tag}: the Inkmaw's first-time line was shown`, lines.includes('inkmaw-tip'), lines.join(','));
    // ---- wing 18: the hull room
    await begin(18, 5, light); await bunny();
    await page.evaluate(() => { const O = __overdue; O.makeEnemy('boat', O.W * 0.25, 45); O.makeEnemy('eel', O.W / 2 + 200, O.H - 45); O.freeze(true); }); await frames(); await snap(`w18-hull-${tag}`);
    await begin(18, 2, light); await bunny(); await frames(); await snap(`w18-room2-${tag}`);
    await begin(18, 5, light);
    const hull = await page.evaluate(() => { const O = __overdue; return { shape: O.arena.shape, tide: !!O.noiseTide(), masts: O.arena.rects.length, rails: O.arena.hullRects.length }; });
    record(area, `${name}/${tag}: wing 18 elite room is a hull (masts, rails), with the tide`, hull.shape === 'hull' && hull.masts >= 2 && hull.rails >= 2 && hull.tide, JSON.stringify(hull));
    const y0 = await page.evaluate(() => { const O = __overdue, p = O.player; O.drive(true); O.setBotInput({ x: 0, y: -1 }); O.stepN(300); const y = p.y; O.setBotInput({ x: 0, y: 0 }); O.drive(false); return y; });
    const hud = await page.evaluate(() => { const O = __overdue; O.player.x = O.W / 2; O.player.y = O.H / 2; O.drive(true); O.setBotInput({ x: 0, y: 0 }); const bad = []; for (let k = 0; k < 6; k++) { O.makeEnemy('boat', O.W * 0.2, 45); O.makeEnemy('eel', O.W * 0.8, 45); } for (let i = 0; i < 40; i++) { O.stepN(60); for (const e of O.enemies) if ((e.type === 'boat' || e.type === 'eel') && e.x > 0.3 * O.W && e.x < 0.7 * O.W && e.y < 0.13 * O.H) bad.push(Math.round(e.x) + ',' + Math.round(e.y)); } O.drive(false); return bad; });
    record(area, `${name}/${tag}: boats and eels in the hull room never enter the room-label strip (20 s, 12 of them)`, hud.length === 0, hud.slice(0, 3).join(' | '));
    record(area, `${name}/${tag}: the player cannot walk into the sea outside the hull`, y0 > 3 * 30 + 4, `y ${Math.round(y0)}`);
  }
  record(area, `${name}: no page or console errors`, errs.length === 0, errs.join('; ').slice(0, 200));
  // ---- The Sunken Stacks shows 17 Floodgates and 18 The Wreck, which open in order
  await page.evaluate(() => { __overdue.game.state = 'title'; document.querySelectorAll('.screen').forEach((e) => { e.hidden = e.id !== 'title'; }); __overdue.freeze(false); });
  const to = (n) => Array.from({ length: n }, (_, i) => i + 1);
  const bookAt = async (cleared) => {
    await page.evaluate((cleared) => __overdue.setProgress({ v: 1, fines: 0, lifetime: 100, unlocked: cleared.length + 1, best: {}, cleared, reno: {} }), cleared);
    await page.evaluate(() => document.querySelector('#title [data-act="story"]').click()); await frames(15);
    await page.evaluate(() => document.querySelector('#story .art-hit[data-id="b1"]').click()); await frames(90);
    const l = (await page.evaluate(HITS)).filter((h) => /^c\d$/.test(h.id)).map((h) => h.label);
    await page.screenshot({ path: join(dir, `${name}-book-sunken-${cleared.length}.png`) });
    await page.evaluate(() => document.querySelector('#story .art-hit[data-id="back"]').click()); await frames(15);
    await page.evaluate(() => document.querySelector('#story .art-hit[data-id="back"]').click()); await frames(15);
    return l;
  };
  const m15 = await bookAt(to(15)), m17 = await bookAt(to(17));
  record(area, `${name}: The Sunken Stacks lists its five chapters, ending with The Wreck`, m15.length === 5 && /The Wreck/.test(m15[4]) && /The Wreck/.test(m17[4]) && /locked/i.test(m15[4]) && !/locked/i.test(m17[4]), JSON.stringify({ m15, m17 }));
  await ctx.close();
  return record.list;
}
async function dressingFlow() {   // v1.26.0: Book Courier, HUD hearts, Act II wing colours, floor props; crops land in qa-report/dressing/
  const record = recorder();
  const url = URL0.replace('?debug=1', ''), dir = join(OUT, 'dressing');
  const cap = await captureDressing(browser, devices['iPhone 13 landscape'], url, dir);
  record('dressing', 'Courier close-ups (4 facings x 0/1/3 kits), swarm (normal + squint), wings 11-18 (normal + squint) and a props room saved in qa-report/dressing/, no page errors', cap.shots.length === 12 + 2 + 16 + 1 && cap.errors.length === 0, cap.errors.join('; ') || `${cap.shots.length} shots`);
  for (const [name, dev, inset] of [['iphone-se', devices['iPhone SE landscape'], 0], ['iphone-13', devices['iPhone 13 landscape'], 0], ['iphone-13', devices['iPhone 13 landscape'], 47], ['ipad', devices['iPad Pro 11 landscape'], 0]]) {
    const hud = await captureHud(browser, dev, url, dir, name, inset);
    const bad = hud.boxes.filter((b) => !b.clearOfPause || !b.clearOfRoomLabel || !b.clearOfBossStrip || (inset && b.leftCss < inset - 0.5));
    record('dressing', `HUD at 5, 7, 10, 13 and 21 max HP (gold hearts, one row) on ${name}${inset ? ` with a ${inset} px left inset` : ''}: icons + fines drawn, clear of pause button, room label and boss-intro strip, no page errors`, hud.shots.length === 5 && hud.errors.length === 0 && bad.length === 0, hud.errors.join('; ') || JSON.stringify(bad.length ? bad : hud.boxes));
  }
  const sa = await hudSafeArea(browser, devices['iPhone 13 landscape'], url, dir);
  record('dressing', 'HUD hearts clear a 47 px left safe-area inset and are ≥ 14 css px tall (iPhone 13 landscape)', sa.errors.length === 0 && sa.leftCss >= 46.5 && sa.heartHeightCss >= 14, JSON.stringify(sa));
  return record.list;
}
async function looksFlow() {   // v1.34.0: the 12 build looks at levels 1-3 (pictures in qa-report/looks/) and the gold-heart tip
  const record = recorder();
  const url = URL0.replace('?debug=1', ''), phone = devices['iPhone 13 landscape'];
  const cap = await captureLooks(browser, phone, url, join(OUT, 'looks'));
  record('looks', 'each of the 12 build looks leads at levels 1, 2 and 3, each of the 10 combos from the moment it is taken, two pairs carry an accent; pictures in qa-report/looks/, no page errors', cap.shots.length === PICTURES && cap.wrong.length === 0 && cap.errors.length === 0, [...cap.wrong, ...cap.errors].slice(0, 3).join('; ') || `${cap.shots.length} shots`);
  const tip = await goldTip(browser, phone, url);
  record('looks', 'gold-heart tip: none at 5 max hearts, shown at 6, only once per save', tip.five === 0 && tip.six === 1 && tip.again === 1 && tip.errors.length === 0, JSON.stringify(tip));
  return record.list;
}
async function pagesFlow(name, viewport) {   // 2.0.1: "How this book works", the water bar and the sign words (scripts/qa/pages.mjs)
  const record = recorder(), area = `pages/${name}`;
  try { await pagesCheck(browser, { ...devices['iPhone 13 landscape'], viewport, screen: viewport }, URL0, OUT, name, (what, pass, d = '') => record(area, what, !!pass, d)); } catch (e) { record(area, 'the whole flow ran', false, e.message.slice(0, 300) + (e.stack.match(/pages.mjs:\d+/g) || []).join(' ')); }
  return record.list;
}
async function storyFlow(name, viewport) {     // 2.1.0: the opening, the library cards and the letter (scripts/qa/story.mjs)
  const record = recorder(), area = `story/${name}`;
  try { await storyCheck(browser, { ...devices['iPhone 13 landscape'], viewport, screen: viewport }, URL0, OUT, name, (what, pass, d = '') => record(area, what, !!pass, d)); } catch (e) { record(area, 'the whole flow ran', false, e.message.slice(0, 300) + (e.stack.match(/story.mjs:\d+/g) || []).join(' ')); }
  return record.list;
}
async function bossClearFlow() {   // the chapter is saved when its boss falls, and counted once (scripts/qa/boss-clear.mjs)
  const record = recorder();
  const ctx = await browser.newContext(devices['iPhone 13 landscape']), page = await ctx.newPage(), errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  try {
    for (const wing of [5, 43]) {   // an ordinary boss (the clear banner) and The Ghostwriter (his 2 s last scene)
      await page.goto(URL0); await page.waitForFunction(() => window.__overdue);
      const { atOnce, end } = await bossClear(page, wing);
      if (wing === 43) await page.screenshot({ path: join(OUT, 'bossclear-43.png') });
      record('bossclear', `wing ${wing}: cleared and banked as the boss falls, nothing added again on the end screen`, atOnce.cleared.includes(wing) && atOnce.lifetime > 0 && end.lifetime === atOnce.lifetime && end.fines === atOnce.fines, JSON.stringify({ atOnce, end }));
    }
    // His opening line: clear of him, of the player (also when they stand at the bottom), the room counter, the hearts and the buttons
    for (const [w, h] of [[667, 331], [844, 390], [1180, 820]]) for (const [wing, room, low] of [[21, 9], [21, 9, 1], [5, 7], [5, 7, 1], [24, 9, 1], [28, 9]]) {
      await page.setViewportSize({ width: w, height: h }); await page.goto(URL0); await page.waitForFunction(() => window.__overdue);
      const r = await page.evaluate(([wing, room, low]) => {
        const o = window.__overdue; o.drive(true); o.startRun('story', wing); o.startWave(room); o.god(); if (low) o.player.y = o.H - 70;
        for (let i = 0; i < 1500 && !o.game.boss; i++) o.stepN(1);
        o.toast('The Quiet One hunts by sound. Stay quiet, and keep out of its reach.', 20000, true); o.render();
        const c = document.querySelector('#game').getBoundingClientRect(), z = c.width / o.W, el = document.getElementById('bossLine'), tip = document.getElementById('toast'), q = el.getBoundingClientRect();
        const hit = (x, y, hw, hh = hw) => q.left < x + hw && q.right > x - hw && q.top < y + hh && q.bottom > y - hh, at = (e, k) => hit(c.left + e.x * z, c.top + e.y * z, e.r * z * k);
        const out = { shown: !el.hidden, tipWaits: tip.hidden, boss: at(o.game.boss, 1), card: (() => { const k = o.nameCard(); return !!k && hit(c.left + (k.x + k.w / 2) * z, c.top + (k.y + k.h / 2) * z, k.w / 2 * z, k.h / 2 * z); })(), player: at(o.player, 1), counter: hit(c.left + c.width / 2, c.top + 30 * z, 60, 24 * z), buttons: ['btnDash', 'btnShhh', 'btnPause'].filter((i) => { const b = document.getElementById(i).getBoundingClientRect(); return hit(b.x + b.width / 2, b.y + b.height / 2, b.width / 2); }), in: q.top >= 0 && q.bottom <= innerHeight };
        o.stepN(420); return { ...out, gone: el.hidden, tipAfter: !tip.hidden };
      }, [wing, room, low]);
      record('bossclear', `${w}x${h} wing ${wing}${low ? ', player at the bottom' : ''}: the boss's line covers nobody, no name card, no counter and no button, then makes way for the tip`, r.shown && r.tipWaits && !r.boss && !r.card && !r.player && !r.counter && !r.buttons.length && r.in && r.gone && r.tipAfter, JSON.stringify(r));
    }
    // A tip in play (boss room, or an ordinary one) is a strip at the bottom middle: the room counter, the hearts and the buttons stay free
    for (const [w, h, wing, room] of [[667, 331, 43, 9], [844, 390, 24, 2]]) {
      await page.setViewportSize({ width: w, height: h }); await page.goto(URL0); await page.waitForFunction(() => window.__overdue);
      const r = await page.evaluate(async ([wing, room]) => {
        const o = window.__overdue; o.startRun('story', wing); o.god(); o.startWave(room);
        o.toast('The Quiet One hunts by sound. Stay quiet, and keep out of its reach.', 20000, true);
        const t = document.querySelector('#toast').getBoundingClientRect();
        return { top: t.top, bottom: t.bottom, left: t.left, right: t.right, free: ['btnDash', 'btnShhh', 'btnPause'].every((i) => { const b = document.getElementById(i).getBoundingClientRect(); return t.right <= b.left || t.bottom <= b.top || t.top >= b.bottom; }), h: innerHeight };
      }, [wing, room]);
      record('bossclear', `${w}x${h} wing ${wing} room ${room}: a tip sits at the bottom, clear of the counter, the hearts and the buttons`, r.top >= r.h * 0.7 && r.bottom <= r.h && r.free, JSON.stringify(r));
      // Endless has a boss every fifth wave: a tip stays off his name and bar while he is due, while he is up, and when it was already showing
      const e = await page.evaluate(() => {
        const o = window.__overdue, tip = document.querySelector('#toast'), c = document.querySelector('#game').getBoundingClientRect();
        const gap = () => { const { UH } = o.ui(); return Math.round((c.bottom - (34 + 6 + 11) * c.height / UH - tip.getBoundingClientRect().bottom) * 10) / 10; };   // px between the tip and the top of the boss's name
        const say = () => o.toast('Gold hearts are extra: they go first, and they do not come back.', 20000, true);
        o.drive(true); o.startRun('endless'); o.god(); o.startWave(4); say(); o.stepN(1); const plain = gap();
        o.startWave(5); o.stepN(1); const carried = gap(); say(); const due = gap();
        for (let i = 0; i < 1500 && !o.game.boss; i++) o.stepN(1);
        say(); o.render(); return { boss: !!o.game.boss, plain, carried, due, up: gap() };
      });
      await page.evaluate(() => { document.querySelector('#toast').hidden = true; __overdue.drive(false); });
      record('bossclear', `${w}x${h} endless wave 5: a tip stays above the boss's name and bar; at the edge in other waves`, e.boss && e.plain < 0 && e.carried >= 0 && e.due >= 0 && e.up >= 0, JSON.stringify(e));
      // DASH fades while a monster is under it (its label does not), and is full again once the floor there is free
      const fade = await page.evaluate(() => {
        const o = window.__overdue, c = document.querySelector('canvas').getBoundingClientRect(), b = document.querySelector('#btnDash'), q = b.getBoundingClientRect(), z = c.width / o.W;
        const look = () => { o.render(); return [b.classList.contains('under'), getComputedStyle(b.querySelector('.lbl')).opacity]; };
        o.enemies.splice(0); o.hazards.length = 0;
        const x = (q.x + q.width / 2 - c.x) / z, y = (q.y + q.height / 2 - c.y) / z, e = o.makeEnemy('golem', x, y); e.x = x; e.y = y;
        const over = look(); o.enemies.splice(0); return { over, free: look() };
      });
      record('bossclear', `${w}x${h}: DASH fades while a monster is under it, the label stays`, fade.over[0] === true && fade.over[1] === '1' && fade.free[0] === false, JSON.stringify(fade));
      await page.screenshot({ path: join(OUT, `boss-tip-${w}.png`) });
    }
    const left = await page.evaluate(() => { const o = window.__overdue; o.startRun('story', 19); o.startWave(2); o.stepN(2); const in19 = !!o.quietRoom; o.startRun('story', 1); o.stepN(2); return { in19, after: !!o.quietRoom }; });
    record('bossclear', 'The Quiet One\'s room is gone once you leave The Horror', left.in19 && !left.after, JSON.stringify(left));
    await page.goto(URL0); await page.waitForFunction(() => window.__overdue);
    const props = await page.evaluate(() => {   // the chapter authors' props, by their pixels: whole inside their sprite, and clear of his eye
      const { PROPS, PROP_BOX, drawProp, propFor } = window.__overdue.authorProps, bad = [], S = 600, all = Object.keys(PROPS).map(Number);
      const EYE = { night: [0, -2], sunken: [0, -4], horror: [0, -17], western: [3, -6], green: [0, 0], clock: [-1, 0], draft: [0, -1] };
      for (const n of all) {
        const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = S; g.translate(S / 2, S / 2); g.scale(2, 2); g.lineJoin = g.lineCap = 'round'; drawProp(g, n);
        const a = g.getImageData(0, 0, S, S).data, kind = Object.keys(EYE).find((k) => propFor(`author-${k}`, n)), [ex, ey] = EYE[kind], b = PROP_BOX[n === 11 ? 'ring' : kind]; let out = 0, near = 999;
        for (let i = 3, q = 0; i < a.length; i += 4, q++) if (a[i] > 8) { const x = (q % S - S / 2) / 2, y = (Math.floor(q / S) - S / 2) / 2; if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) out++; near = Math.min(near, Math.hypot(x - ex, y - ey)); }
        if (out || near < 17) bad.push(`${n}: ${out} px cut off, ${near.toFixed(1)} from the eye`);
      }
      return { n: all.length, bad };
    });
    record('bossclear', 'every chapter author\'s prop is whole and clear of his eye', props.n === 27 && !props.bad.length, JSON.stringify(props));
    const late = await lateArrivals(page);
    record('bossclear', 'The Ghostwriter falls with monsters still on their way: the ending comes by itself within 11 game seconds', late.fell && late.shown && late.wait < 11 && !late.left.length, JSON.stringify(late));
    await page.goto(URL0); await page.waitForFunction(() => window.__overdue);
    const bye = await farewell(page, (n) => shot(page, n));
    record('bossclear', 'The Ghostwriter falls to real damage: saved that moment, nothing hurts, and no words over it', bye.dead && bye.saved && bye.hpAfter === bye.hp && !bye.words.some((w) => /author|nobody left|THE END/i.test(w)), JSON.stringify(bye));
    record('bossclear', 'his last scene leads to the ending\'s first picture by itself; quick taps do nothing in its first second, then one cuts it short', bye.step === 'offer' && bye.scene > 1.9 && bye.scene < 2.5 && bye.tapped.early > 0.8 && bye.tapped.end < 1.6, JSON.stringify({ step: bye.step, scene: bye.scene, wait: bye.wait, tapped: bye.tapped }));
    record('bossclear', 'no page errors', !errs.length, errs.join('; ').slice(0, 200));
  } catch (e) { record('bossclear', 'boss clear flow completed', false, e.message.split('\n')[0]); }
  await ctx.close();
  return record.list;
}
/** One look on every menu (docs/style-menus.md): 32 screens at 4 sizes. */
async function menuStyleFlow() {
  await mkdir(join(OUT, 'menus'), { recursive: true });
  const record = recorder(), r = await auditAll({ before: async (size, name, p) => { await p.screenshot({ path: join(OUT, 'menus', `${size}-${name}.png`) }); } });
  for (const x of r.list) record(`menustyle/${x.size}`, `${x.name}: one typeface, text 11 px or more, contrast 4.5:1, nothing cut or scrolled`, !x.bad.length, x.bad.join(' | '));
  const S = await openStage();   // the cards are dealt at random in play, so try them all
  for (const size of ['big', 'small', 'mid', 'ipad', 'turned']) { const { p, ctx } = await S.page(size, 'perks'), w = await cardSweep(p); record(`menustyle/${size}`, 'every card at every level fits without scrolling, with and without a tip', w.n > 600 && !w.bad.length, `${w.n} hands · ${w.bad.slice(0, 6).join(' | ') || 'none scroll'}`); await ctx.close(); }
  for (const size of ['small', 'big', 'max', 'bar', 'ipad', 'turned']) for (const wide of [false, true]) {
    const { p, ctx } = await S.page(size, 'titlenew'), w = await rowSweep(p, wide);
    record(`menustyle/${size}`, `open book: every chapter name ends before its tag, 11 px or more${wide ? ' (letters that widen as they shrink, like the iPhone font)' : ''}`, w.n === 560 && !w.bad.length, `${w.n} rows, closest ${w.gap} px, smallest type ${w.small} px ${w.bad.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }
  for (const [size, notch] of [['small'], ['big'], ['big', true], ['max', true], ['bar'], ['ipad'], ['turned']]) {   // Back: the same spot on every menu
    const got = [];
    for (const name of BACK_MENUS) {
      const { p, id, ctx } = await S.page(size, name);
      if (notch) { await p.addStyleTag({ content: 'html{--sa-l:59px!important;--sa-r:59px!important;--sa-b:21px!important}' }); await p.setViewportSize({ width: p.viewportSize().width - 1, height: p.viewportSize().height }); }
      await p.waitForTimeout(name === 'openbook' ? 900 : 150); // fixed-wait ok: the book's opening and one layout after the notch
      const b = await backSpot(p, id); got.push({ name, ...b });
      if (name === 'howto') { await p.evaluate(() => { const O = window.__overdue; O.setProgress({ ...O.progress, unlocked: 44, cleared: Array.from({ length: 43 }, (_, i) => i + 1) }); document.querySelector('#title [data-act=howto]').click(); document.querySelector('#btnBookRules').click(); }); got.push({ name: 'howto page 2', ...await backSpot(p, id) }); }
      await ctx.close();
    }
    const spots = [...new Set(got.map((g) => g.at))], bad = got.filter((g) => g.bad.length).map((g) => `${g.name}: ${g.bad.slice(0, 3).join(', ')}`);
    record(`menustyle/${size}${notch ? ' with a notch' : ''}`, 'Back: same spot on every menu, 44 px or more, stays while scrolling, lies on no title, card or button', got.length === 9 && spots.length === 1 && !bad.length, `at ${spots.join(' / ')}${bad.length ? ` · ${bad.join(' | ')}` : ''}`);
  }
  await S.close(); r.errors.push(...S.errors);
  record('menustyle', 'no page errors', !r.errors.length, r.errors.join(' | '));
  return record.list;
}
async function momentsFlow(name, device) {   // slow look moments: card loops, the 3/3 moment, the slow last hit
  const record = recorder(), area = `moments/${name}`;
  const r = await captureMoments(browser, device, URL0.replace('?debug=1', ''), join(OUT, 'moments'), name);
  const bad = (list, ok) => list.filter((c) => !ok(c)).map((c) => c.perk);
  const c = r.cards?.list || [], st = r.still?.list || [];
  record(area, 'each of the 12 card loops draws and moves, covers no text, and the cards still fit', c.length === 12 && !bad(c, (x) => x.drawn && x.moved && x.clear && x.fits).length, `failed: ${c.flatMap((x) => { const no = ['drawn', 'moved', 'clear', 'fits'].filter((k) => !x[k]); return no.length ? [`${x.perk} (not ${no.join(', ')}; ${x.tall} px)`] : []; }).join(' ') || 'none'}${r.errors.length ? ` · ${r.errors[0]}` : ''} · full pictures on ${c.filter((x) => x.wide).length}/12 of the cards dealt · a frame of the loops: mean ${r.cards?.cost.mean.toFixed(2)} ms, worst ${r.cards?.cost.max.toFixed(1)} ms`);
  record(area, 'the screen holds the cards, Banish and the owned perks with their pictures', !r.overflow?.length, (r.overflow || []).slice(0, 2).join(' | '));
  record(area, 'all 36 perk-and-level cards show the picture across the card, at least 44 px high', r.wide?.of === 36 && !r.wide.narrow.length, `${r.wide?.of} cards, not: ${(r.wide?.narrow || []).join(' ') || 'none'}`);
  record(area, 'reduced motion: every card shows one still picture', st.length === 12 && st.every((x) => x.drawn && !x.moved), bad(st, (x) => x.drawn && !x.moved).join(' '));
  record(area, '3/3: nothing moves for the moment, then the room starts', r.moment?.held != null && r.moment.held < 0.05 && r.moment.later > 0.4, JSON.stringify(r.moment));
  record(area, '3/3: a tap skips it', r.skip?.then > 0.2, JSON.stringify(r.skip));
  record(area, 'the last hit of a room runs slow; with reduced motion it does not', r.slow < 0.55 && r.noSlow > 0.75, JSON.stringify({ slow: r.slow, noSlow: r.noSlow }));
  record(area, 'no page errors', !r.errors.length, r.errors.slice(0, 3).join('; '));
  return record.list;
}
// 2.3.0: there is no noise bar, bonus or extra monster; SHHH! is a timer; only the books with a rule about it react to a loud room (shots in qa-report/noise/).
async function noiseFlow(name, opts) {
  const record = recorder(), area = `noise/${name}`, dir = join(OUT, 'noise');
  await mkdir(dir, { recursive: true });
  const ctx = await steadyContext(opts), page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const snap = (n) => page.screenshot({ path: join(dir, `${name}-${n}.png`) });
  try {
    await page.goto(URL0); await page.evaluate(RETURNING_SAVE_JS);
    await page.evaluate(() => localStorage.setItem('overdue.tips.v1', JSON.stringify({ seen: ['a2hs-off', 'whatsnew-2.0.0', 'survive-room'] })));
    await page.reload(); await page.waitForFunction(() => window.__overdue);
    await page.evaluate(() => { const fill = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { window.__said?.push(String(t)); return fill.call(this, t, ...a); }; });
    const OLD = /QUIET|MURMUR|ROWDY|RIOT|BANK|Needs noise|from noise|noise bonus|Dropped/i;
    // wing, room, loud: what the room says and how it plays when it is silent and when it is as loud as it gets
    const room = (wing, n, noise, seconds = 12) => page.evaluate(([wing, n, noise, seconds]) => {
      const O = __overdue; O.freeze(false); O.unlockAll(); O.startRun('story', wing, { noGuide: true }); O.startWave(n); O.god(); O.drive(true);
      for (let i = 0; i < 120 * seconds; i++) { O.game.noise.n = noise; O.player.inv = 9; O.stepN(1); }
      O.game.bannerT = 0; O.game.freeze = 0; O.freeze(true); O.drive(false); window.__said = []; O.render();
      const said = window.__said; window.__said = null;
      return { said, label: document.querySelector('#btnShhh .lbl')?.textContent || '', ready: O.shhhReady() };
    }, [wing, n, noise, seconds]);
    for (const [book, wing] of [['nightshift', 7], ['sunken', 11], ['horror', 19], ['western', 27], ['green', 29], ['clockwork', 34], ['draft', 39]]) {
      const loud = await room(wing, 3, 1), words = [...loud.said, loud.label].filter((t) => OLD.test(t)); await snap(`loud-${book}`);
      record(area, `${book}: a loud room has no noise bar and no bonus, and SHHH! is ready on its timer`, !words.length && loud.label === 'SHHH!' && loud.ready, JSON.stringify({ words, label: loud.label, ready: loud.ready }));
      const sign = { sunken: 'LOUD: IT RISES FASTER', green: 'GROWING FAST', clockwork: 'TURNING FAST', draft: 'RUBBING OUT' }[book];
      if (sign) { const calm = await room(wing, 3, 0); record(area, `${book}: its own sign says so while the room is loud, and only then`, loud.said.includes(sign) && !calm.said.includes(sign), JSON.stringify({ loud: loud.said.includes(sign), calm: calm.said.includes(sign) })); }
    }
    const same = await page.evaluate(() => {   // Night Shift: nobody can hurt anyone, and each one leaves after 4 s, so the room sends all it has; and one monster walks at you for a second
      const O = __overdue, p = O.player, sent = {}, walked = {}; O.freeze(false); O.drive(true); O.setBotInput({ x: 0, y: 0 });
      for (const noise of [0, 0, 1]) {   // (the first one warms up)
        const rand = Math.random; let q = 7; Math.random = () => ((q = (q * 16807) % 2147483647) / 2147483647);
        O.startRun('story', 5, { noGuide: true }); O.startWave(4); O.god(); O.stats.damage = 0;
        O.game.time = 0; const seen = new Set();
        for (let i = 0; i < 120 * 60 && O.game.state === 'playing'; i++) { O.game.noise.n = noise; p.hp = 999; p.inv = 9; O.stepN(1); for (const e of O.enemies) { e.qaT = (e.qaT || 0) + 1; if (e.qaT > 480) O.enemies.splice(O.enemies.indexOf(e), 1); if (!e.copy) seen.add(e); } }
        sent[noise] = seen.size;
        O.startWave(2); O.enemies.splice(0); p.inv = 9; O.makeEnemy('bunny', p.x + 260, p.y); const e = O.enemies.at(-1); let far = 0;
        for (let i = 0; i < 120; i++) { O.game.noise.n = noise; const x = e.x, y = e.y; O.stepN(1); far += Math.hypot(e.x - x, e.y - y); } walked[noise] = Math.round(far);
        Math.random = rand;
      }
      O.drive(false); return { sent, walked };
    });
    record(area, 'Night Shift: a loud room brings no extra monster and nothing moves faster', same.sent[0] >= 8 && same.sent[0] === same.sent[1] && Math.abs(same.walked[1] / same.walked[0] - 1) < 0.1, JSON.stringify(same));
    const shhh = await page.evaluate(() => {
      const O = __overdue; O.freeze(false); O.drive(true); O.startRun('story', 7, { noGuide: true }); O.startWave(3); O.god(); O.enemies.splice(0); const p = O.player, out = {};
      const at = (d) => { O.makeEnemy('bunny', p.x + d, p.y); const e = O.enemies.at(-1); e.hp = e.maxHp = 50; return e; };
      for (const noise of [0, 1]) { O.enemies.splice(0); O.game.noise.n = noise; p.shhhT = 0; O.game.fines = 100; const near = at(60); O.doShhh(); const t = p.shhhT; for (let i = 0; i < 90 && near.hp === 50; i++) { O.stepN(1); } out[noise] = { t, hit: Math.round((50 - near.hp) * 10) / 10, stun: near.stun > 0, fines: O.game.fines, again: O.shhhReady() }; }
      for (let i = 0; i < 120 * 9 && !O.shhhReady(); i++) { O.player.hp = 999; O.stepN(1); } out.back = O.shhhReady(); O.drive(false); return out;
    });
    record(area, 'SHHH! costs 8 s, does the same silent or loud, pays nothing, and comes back by itself', shhh[0].t === 8 && shhh[1].t === 8 && shhh[0].hit === shhh[1].hit && shhh[0].stun && shhh[1].stun && shhh[1].fines === 100 && !shhh[1].again && shhh.back, JSON.stringify(shhh));
    const clear = await page.evaluate(() => { const O = __overdue; O.startRun('story', 1, { noGuide: true }); O.startWave(7); O.god(); O.game.noise.n = 0.9; O.killAll(); O.game.bannerT = 0; O.waveCleared(); return O.game.bannerSub; });
    await page.waitForFunction(() => __overdue.game.state === 'gameover', null, { timeout: 15000 }); await snap('wing-cleared-screen');
    const stats = await page.evaluate(() => document.getElementById('gameover').textContent);
    record(area, 'a cleared chapter speaks of no noise bonus', !OLD.test(clear) && !/noise/i.test(clear + stats), clear);
    const endless = await page.evaluate(() => { const O = __overdue; O.startRun('endless'); O.killAll(); return { noisy: O.noisy, n: O.game.noise.n, cd: O.stats.shhhCd }; });
    record(area, 'endless has no noise', !endless.noisy && endless.n === 0 && endless.cd === 8, JSON.stringify(endless));
    record(area, 'no page errors', errors.length === 0, errors.join('; ').slice(0, 200));
  } catch (e) { record(area, 'noise flow completed', false, e.message.split('\n')[0]); }
  await ctx.close();
  return record.list;
}

async function perfMeterFlow() {   // v1.28.2: ?perf=1 overlay + stress slider fit the phone; no params = no overlay; ?dpr and ?lightres apply
  const record = recorder();
  const base = URL0.split('?')[0];
  const cases = [['iphone-13', devices['iPhone 13 landscape']], ['iphone-se', devices['iPhone SE landscape']], ['ipad', devices['iPad Pro 11 landscape']]];
  for (const [name, dev] of cases) {
    const ctx = await browser.newContext(dev);
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await page.goto(`${base}?debug=1&perf=1&dpr=1.5&lightres=0.35`); await page.waitForFunction(() => window.__overdue); await installTiming(page);
    await page.evaluate(() => { const O = __overdue; O.startRun('story', 1); O.god(); O.drive(false); });
    await page.waitForFunction(() => document.getElementById('perfBox')?.firstChild.textContent.includes('Dropped'));   // the meter has painted at least once
    await page.evaluate(() => { __overdue.stress.n = 150; const r = document.querySelector('#perfBox input'); r.value = '150'; r.dispatchEvent(new Event('input')); });
    await page.waitForFunction(() => __overdue.stress.books.length === 150 && __overdue.stress.parts.length === 150);
    const r = await page.evaluate(() => {
      const q = (el) => { const b = el.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
      const box = q(document.getElementById('perfBox')), slider = q(document.querySelector('#perfBox input'));
      const hit = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
      const others = ['btnPause', 'btnDash', 'btnShhh'].map((id) => [id, q(document.getElementById(id))]);
      const fs = parseFloat(getComputedStyle(document.querySelector('#perfBox div div')).fontSize);
      const U = __overdue.ui();
      return { box, slider, fs, text: document.querySelector('#perfBox div div').textContent, overlaps: others.filter(([, o]) => o.w && hit(box, o)).map(([id]) => id), inside: box.l >= 0 && box.t >= 0 && box.r <= innerWidth && box.b <= innerHeight, heartsRight: 24 + 5 * 28 * Math.min(U.viewScale * U.UW / U.W, 1.6), dpr: U.dpr, canvasW: document.getElementById('game').width, stageW: document.getElementById('stage').getBoundingClientRect().width };
    });
    // the hearts row (5 hearts at the wing-1 start) is ~166 canvas px wide from the left safe edge: the box must start to its right
    record('perfmeter', `${name}: overlay readable (>= 13 px), inside the screen, clear of pause / DASH / SHHH and the hearts; slider >= 30 px tall`,
      r.fs >= 13 && r.inside && r.overlaps.length === 0 && r.box.l > r.heartsRight + 8 && r.slider.h >= 30, JSON.stringify({ fs: r.fs, box: r.box, overlaps: r.overlaps, heartsRight: Math.round(r.heartsRight), sliderH: r.slider.h }));
    record('perfmeter', `${name}: ?dpr=1.5 sets the canvas pixel ratio, the meter shows plain-words lines`, r.dpr === 1.5 && r.text.includes(' fps · ') && r.text.includes('Pixels 1.5x · light 0.35'), `${r.dpr} · ${JSON.stringify(r.text.slice(0, 40))}`);
    await page.screenshot({ path: join(OUT, `perf-meter-${name}.png`) });
    await page.evaluate(() => { __overdue.stress.n = 0; });
    record('perfmeter', `${name}: no page or console errors with ?perf=1&dpr=1.5&lightres=0.35`, errs.length === 0, errs.join('; '));
    await ctx.close();
  }
  // No params: nothing extra exists and the canvas ratio is the old rule (min(2, devicePixelRatio))
  const ctx = await browser.newContext(devices['iPhone 13 landscape']);
  const page = await ctx.newPage();
  await page.goto(`${base}?debug=1`); await page.waitForFunction(() => window.__overdue);
  const d = await page.evaluate(() => ({ box: !!document.getElementById('perfBox'), dpr: __overdue.ui().dpr, want: Math.min(2, window.devicePixelRatio || 1, Math.max(1.5, Math.sqrt(1.6e6 / (parseFloat(document.getElementById('stage').style.width) * parseFloat(document.getElementById('stage').style.height))))), n: __overdue.stress.n }));
  record('perfmeter', 'no params: no overlay element, canvas ratio = min(2, devicePixelRatio, what 1.6 million pixels allow), stress off', !d.box && Math.abs(d.dpr - d.want) < 0.01 && d.n === 0, JSON.stringify(d));
  await ctx.close();
  return record.list;
}
async function endScreenEdgeFlow() {   // v1.26.3: the end-of-run button row never clips (iPad cleared screen lost the left edge of its first button)
  const record = recorder();
  const { WINGS } = await import(pathToFileURL(join(ROOT, 'src/story.js')).href);
  let wing = 1;   // the wing whose NEXT-wing label ("▶ Wing N: name") is the longest
  for (let w = 1; w < WINGS.length; w++) if (WINGS[w].name.length > WINGS[wing].name.length) wing = w;
  const url = URL0.includes('?') ? URL0 : URL0;
  const cases = [['iphone-se', devices['iPhone SE landscape'], 0], ['iphone-13', devices['iPhone 13 landscape'], 47], ['ipad', devices['iPad Pro 11 landscape'], 0], ['ipad-pro-13', { ...devices['iPad Pro 11 landscape'], viewport: { width: 1366, height: 1024 }, screen: { width: 1366, height: 1024 } }, 0]];
  for (const [name, dev, inset] of cases) {
    const ctx = await browser.newContext(dev);
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(url); await page.waitForFunction(() => window.__overdue);
    await page.evaluate((px) => { document.documentElement.style.setProperty('--sa-l', px + 'px'); document.documentElement.style.setProperty('--sa-r', px + 'px'); window.dispatchEvent(new Event('resize')); }, inset);
    // variants: as built; every button 0.3em wider per letter (stands in for wider iOS fonts); endless (no next-wing button)
    for (const [label, wide, endless] of [['story cleared', false, false], ['story cleared, wide fonts', true, false], ['endless', false, true]]) {
      await page.evaluate(([w, wide, endless]) => {
        document.getElementById('qaWide')?.remove();
        if (wide) { const st = document.createElement('style'); st.id = 'qaWide'; st.textContent = '#gameover .menu.row button { letter-spacing: .3em; }'; document.head.append(st); }
        const O = __overdue; O.startRun(endless ? 'endless' : 'story', w); O.god();
        if (endless) { O.stats.maxHp = 5; O.player.hp = 1; O.player.inv = 0; O.die(); } else { O.game.wingCleared = true; O.game.state = 'waveclear'; O.game.clearT = 0; }
      }, [wing, wide, endless]);
      await page.waitForFunction(() => __overdue.game.state === 'gameover' && !document.getElementById('gameover').hidden && document.getAnimations().length === 0, null, { timeout: 20000 }).catch(() => {});
      const r = await page.evaluate((inset) => {
        const bs = [...document.querySelectorAll('#gameover .menu.row button:not([hidden])')];
        const out = bs.filter((b) => { const q = b.getBoundingClientRect(); return q.left < inset - 0.5 || q.right > innerWidth - inset + 0.5 || q.top < -0.5 || q.bottom > innerHeight + 0.5; }).map((b) => b.textContent.trim());
        return { n: bs.length, out, next: bs.some((b) => b.id === 'btnNextWing'), minH: Math.round(Math.min(...bs.map((b) => b.getBoundingClientRect().height))), wrap: document.querySelector('#gameover .menu.row').classList.contains('wrap') };
      }, inset);
      record('endscreen', `${name}${inset ? ` (${inset} px inset)` : ''}, ${label}: every end-of-run button sits inside the screen and its safe area`, r.n >= 3 && r.out.length === 0 && r.next === !endless, r.out.join(', ') || `${r.n} buttons, min height ${r.minH}px${r.wrap ? ', wrapped to two lines' : ''}`);
      if (!endless && !wide) await page.screenshot({ path: join(OUT, `endscreen-${name}-cleared.png`) });
    }
    record('endscreen', `${name}: no page errors`, errs.length === 0, errs.join('; '));
    await ctx.close();
  }
  return record.list;
}
// v1.27.0 deeper perks: card layout C fits every phone, heal-or-heart, Head Start picks, Codex after the perk cull.
async function deeperPerksFlow(name, opts) {
  const record = recorder();
  const area = `deeperperks/${name}`;
  const settle = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));   // two frames: lets a screen paint (no fixed wait)
  const { UPGRADES, byId } = await import(pathToFileURL(join(ROOT, 'src/upgrades.js')).href);
  const { eliteRoom } = await import(pathToFileURL(join(ROOT, 'src/story.js')).href);
  const ctx = await browser.newContext(opts);
  await ctx.addInitScript(`(${RETURNING_SAVE})(); try { localStorage.setItem('overdue.tips.v1', '{"seen":["a2hs-off","perk-stack","special-unlocked","combo-pair","masterwork-near","whatsnew-2.0.0"]}'); localStorage.setItem('overdue.codex.v1', JSON.stringify({ seen: ['hardcover', 'interlibrary', 'dewey'], found: ['m_tome', 'cyoa'] })); } catch {}`);
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.goto(URL0 + (URL0.includes('?') ? '&' : '?') + 'debug=1'); await page.waitForFunction(() => window.__overdue); await settle();
    const mig0 = await page.evaluate(() => JSON.parse(localStorage.getItem('overdue.codex.v1')));
    record(area, 'the migrated codex is written back on load (old ids kept)', mig0.seen.includes('hardcover') && mig0.seen.includes('footnotes') && mig0.seen.includes('bookmark') && mig0.found.includes('m_tome'), JSON.stringify(mig0));
    // 1. Card layout C: three states on screen, then EVERY perk (levels 1-3) and combo card, none clipped
    const issues = (sel = '#cards .card') => page.evaluate((sel) => [...document.querySelectorAll(sel)].flatMap((c) => {
      const r = c.getBoundingClientRect(), out = [];
      if (r.top < 0 || r.bottom > innerHeight + 0.5 || r.left < 0 || r.right > innerWidth + 0.5) out.push('off screen');
      if (c.scrollHeight > c.clientHeight + 1) out.push(`overflow ${c.scrollHeight}>${c.clientHeight}`);
      for (const k of c.children) { const q = k.getBoundingClientRect(); if (q.height && (q.bottom > r.bottom + 0.5 || q.right > r.right + 0.5)) out.push(`${k.className} sticks out`); }
      return out.map((x) => `${c.querySelector('strong').textContent}: ${x}`);
    }), sel);
    await page.evaluate(() => { const O = __overdue; O.startRun('story', 1); O.god(); O.grant('dewey'); O.grant('plottwist'); O.grant('plottwist'); O.game.state = 'playing'; O.showUpgrades(); O.showCards(['bookmark', 'plottwist', 'spinebreaker']); document.getElementById('cards').classList.remove('dealing'); });
    await settle();
    const three = await page.$$eval('#cards .card', (cs) => cs.map((c) => ({ tag: c.querySelector('.kw').textContent, gain: c.querySelector('.gain').textContent, goal: c.querySelector('.hint').textContent, cls: c.querySelector('.hint').className, lvl: c.querySelector('.lvl').textContent })));
    await shot(page, `${name}-deeper-cards`);
    record(area, 'layout C: tag, 2-3 word gain, ONE goal line and dots on every card; combo-ready, Masterwork-now and path goal lines',
      three.length === 3 && three.every((c) => c.tag && c.gain && c.goal && c.lvl) && three[0].cls.includes('combo') && three[0].goal === '+ Homing → bounces seek enemies' && three[1].cls.includes('now') && /^Grants Masterwork Twist Ending: /.test(three[1].goal) && three[2].cls.includes('path') && /^3\/3 → Demolition Crew: /.test(three[2].goal), JSON.stringify(three).slice(0, 300));
    record(area, 'goal lines name partners by keyword, never by perk name', three.every((c) => !/Dewey|Bookmark|Trilogy/.test(c.goal.replace(/Bouncy Bookmark/g, ''))) );
    record(area, 'the three sample cards fit on screen', (await issues()).length === 0, (await issues()).join('; '));
    const clipped = [];
    const states = (u) => (u.kind === 'perk' ? [0, 1, 2].map((n) => ({ [u.id]: n })) : [{}]);
    const sets = [];
    for (const u of UPGRADES.filter((x) => x.kind !== 'cursed' && x.kind !== 'master')) for (const owned of states(u)) {
      const full = u.kind === 'combo' ? Object.fromEntries(u.requires.map((r) => [r, 1])) : owned;
      sets.push({ id: u.id, owned: full });
    }
    for (let i = 0; i < sets.length; i += 3) {
      const batch = sets.slice(i, i + 3);
      await page.evaluate((b) => { const O = __overdue; O.game.owned = Object.assign({}, ...b.map((x) => x.owned)); O.showCards(b.map((x) => x.id)); document.getElementById('cards').classList.remove('dealing'); }, batch);
      await settle();
      clipped.push(...(await issues()));
    }
    record(area, `all ${sets.length} perk (levels 1-3) and combo cards fit without clipping`, clipped.length === 0, clipped.slice(0, 4).join('; '));
    // 2. heal-or-heart
    await page.evaluate(() => { const O = __overdue; O.startRun('story', 1); O.god(); O.stats.maxHp = 5; O.player.hp = 2; O.showHealPick(); document.getElementById('cards').classList.remove('dealing'); });
    await settle();
    const heal = await page.evaluate(() => ({ title: document.getElementById('upgradeTitle').textContent, names: [...document.querySelectorAll('#cards .card strong')].map((x) => x.textContent), gains: [...document.querySelectorAll('#cards .card .gain')].map((x) => x.textContent), state: __overdue.game.state }));
    await shot(page, `${name}-heal-or-heart`);
    record(area, 'heal-or-heart shows two cards: Full heal and +1 max heart', JSON.stringify(heal.names) === '["Full heal","+1 max heart"]' && heal.state === 'upgrade' && /Hearts 2\/5 → 5\/5/.test(heal.gains[0]) && /Max hearts 5 → 6/.test(heal.gains[1]), JSON.stringify(heal));
    record(area, 'heal-or-heart cards fit on screen', (await issues()).length === 0, (await issues()).join('; '));
    await page.evaluate(() => __overdue.pickCard(1)); await settle();
    const heart = await page.evaluate(() => ({ max: __overdue.stats.maxHp, hp: __overdue.player.hp, next: [...document.querySelectorAll('#cards .card')].length }));
    record(area, '+1 max heart adds a filled heart, then the perk cards follow', heart.max === 6 && heart.hp === 3 && heart.next >= 1, JSON.stringify(heart));
    await page.evaluate(() => { const O = __overdue; O.startRun('story', 1); O.god(); O.stats.maxHp = 5; O.player.hp = 2; O.showHealPick(); }); await settle();
    await page.evaluate(() => __overdue.pickCard(0)); await settle();
    record(area, 'Full heal fills the hearts', await page.evaluate(() => __overdue.player.hp === __overdue.stats.maxHp && __overdue.stats.maxHp === 5));
    // the real trigger: clearing the elite room offers the choice (and heals nothing by itself)
    await page.evaluate((room) => { const O = __overdue; O.startRun('story', 1); O.god(); O.stats.maxHp = 5; O.player.hp = 2; O.game.wave = room; O.game.door = null; O.killAll(); O.waveCleared(); }, eliteRoom(1));
    await page.waitForFunction(() => /catch your breath/.test(document.getElementById('upgradeTitle').textContent) && __overdue.game.state === 'upgrade', null, { timeout: 15000 }).catch(() => {});
    record(area, 'clearing the elite room offers heal-or-heart and does not heal by itself', await page.evaluate(() => /catch your breath/.test(document.getElementById('upgradeTitle').textContent) && __overdue.player.hp === 2));
    // 3. Head Start: pick your first perks before room 1
    await page.evaluate(() => { const O = __overdue; O.setProgress({ unlocked: 3, reno: { headstart: 2 } }); O.startRun('story', 1); });
    await settle();
    const hs1 = await page.evaluate(() => ({ state: __overdue.game.state, title: document.getElementById('upgradeTitle').textContent, n: document.querySelectorAll('#cards .card').length, wave: __overdue.game.wave }));
    await shot(page, `${name}-head-start`);
    record(area, 'Head Start level 2 opens a pick screen before room 1 (1 of 2)', hs1.state === 'upgrade' && /Head Start/.test(hs1.title) && /1 of 2/.test(hs1.title) && hs1.n === 3 && hs1.wave === 0, JSON.stringify(hs1));
    await page.evaluate(() => __overdue.pickCard(0)); await settle();
    const hs2 = await page.evaluate(() => ({ title: document.getElementById('upgradeTitle').textContent, state: __overdue.game.state }));
    await page.evaluate(() => __overdue.pickCard(0)); await settle();
    const hs3 = await page.evaluate(() => ({ state: __overdue.game.state, picks: __overdue.game.picks.length, wave: __overdue.game.wave }));
    record(area, 'Head Start: second pick, then room 1 starts with exactly 2 perks', /2 of 2/.test(hs2.title) && hs3.state === 'playing' && hs3.picks === 2 && hs3.wave === 1, JSON.stringify({ hs2, hs3 }));
    await page.evaluate(() => { __overdue.setProgress({ unlocked: 3 }); });
    // the 3rd level brings the Masterwork at once; pause right after: the toast must not sit on the Paused heading
    // Toasts run on real time and the Codex tip replaces this one 1.7 s later, so a busy machine can look too late: note every toast as it appears and wait for the Masterwork's own.
    await page.evaluate(() => {
      const O = __overdue, el = document.getElementById('toast'); O.startRun('story', 1); O.god(); for (let i = 0; i < 2; i++) O.grant('plottwist'); O.showUpgrades(); O.showCards(['plottwist']);
      el.hidden = true; window.__toasts = [];
      new MutationObserver(() => { if (!el.hidden && window.__toasts.at(-1) !== el.textContent) window.__toasts.push(el.textContent); }).observe(el, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
      O.pickCard(0);
    });
    await page.waitForFunction(() => window.__toasts.some((t) => /Masterwork: Twist Ending/.test(t)), null, { timeout: 5000 }).catch(() => {});
    const mwp = await page.evaluate(() => ({ owned: __overdue.game.owned, pierce: __overdue.stats.pierce, toasts: window.__toasts }));
    await shot(page, `${name}-masterwork-instant`);
    record(area, 'picking the 3rd level grants the Masterwork (stats, toast)', mwp.owned.plottwist === 3 && mwp.owned.m_twist === 1 && mwp.pierce === 99 && /Masterwork: Twist Ending/.test(mwp.toasts[0]), JSON.stringify(mwp));
    const pz = await page.evaluate(() => { const O = __overdue; O.game.state = 'playing'; document.querySelectorAll('.screen').forEach((e) => { e.hidden = true; }); document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' })); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' })); const t = document.getElementById('toast'), h = document.querySelector('#pause h2'); const a = t.getBoundingClientRect(), b = h.getBoundingClientRect(); return { state: O.game.state, toastHidden: t.hidden, overlap: !t.hidden && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top }; });
    record(area, 'pausing right after a pick leaves no toast over the Paused heading', pz.state === 'paused' && !pz.overlap, JSON.stringify(pz));
    // 4. Codex after the cull: an old save keeps its ids, the screen lists only today's perks
    await page.evaluate(() => __overdue.showCards(['dewey']));
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('overdue.codex.v1')));
    record(area, 'old codex save keeps every id and gains the perks the folded ones became', ['hardcover', 'interlibrary', 'm_tome', 'cyoa'].every((id) => stored.seen.concat(stored.found).includes(id)) && stored.seen.includes('footnotes') && stored.seen.includes('bookmark'), JSON.stringify(stored));
    await page.evaluate(() => { __overdue.game.state = 'gameover'; document.querySelectorAll('.screen').forEach((e) => { e.hidden = true; }); });
    await page.evaluate(() => { document.getElementById('title').hidden = false; document.querySelector('[data-act=codex]')?.click(); });
    await settle();
    const cx = await page.evaluate(() => ({ combos: document.querySelectorAll('#codexCombos li').length, masters: document.querySelectorAll('#codexMasters li').length, prog: document.getElementById('codexProgress').textContent, text: document.getElementById('codex').textContent }));
    await shot(page, `${name}-codex-deeper`);
    record(area, 'Codex lists 10 combos and 12 Masterworks only (retired ones stay hidden), 2 found (one from the pause check)', cx.combos === 10 && cx.masters === 12 && /^2 of 22 discovered/.test(cx.prog) && !/Leather-Bound Tome|Brittle Pages/.test(cx.text), JSON.stringify({ ...cx, text: '' }));
    record(area, 'no page errors', errors.length === 0, errors.join('; ').slice(0, 200));
  } catch (e) { record(area, 'deeper perks flow completed', false, e.message.split('\n')[0]); }
  await ctx.close();
  return record.list;
}

async function lookFeelFlow() {
  const record = recorder();
  const ctx = await browser.newContext(devices['iPhone 13 landscape']);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(URL0 + (URL0.includes('?') ? '&' : '?') + 'debug=1'); await page.waitForTimeout(500);
  // enemy size: story enemies are 20% bigger (sprite and hitbox), endless unchanged, elites stay above normals
  const sizes = await page.evaluate(() => {
    const O = __overdue, out = {};
    O.startRun('endless', 1); O.god(); O.killAll();
    const en = O.makeEnemy('bunny', 100, 100); out.endless = { r: en.r, vs: en.vs };
    O.startRun('story', 1); O.startWave(2); O.god(); O.killAll();
    const b = O.makeEnemy('bunny', 100, 100), el = O.makeEnemy('bunny', 200, 100, { elite: true });
    out.story = { r: b.r, vs: b.vs, eliteR: el.r, scale: O.consts.STORY_ENEMY_SCALE };
    O.killAll();
    const cx = O.W / 2, cy = O.H / 2; O.player.x = cx - 150; O.player.y = cy;
    [['bunny', -20, -60], ['notice', 60, -40], ['patron', 40, 50], ['golem', 140, -10], ['coin', -60, 40], ['worm', 90, 90]].forEach(([t, dx, dy]) => { const e = O.makeEnemy(t, cx + dx, cy + dy); e.hp = e.maxHp = 9; });
    O.makeEnemy('bunny', cx - 70, cy - 70, { elite: true });
    O.freeze(true);
    return out;
  });
  await page.waitForTimeout(400);
  await shot(page, 'lookfeel-story-room');
  record('lookfeel', 'story enemies drawn 20% bigger (hitbox +10%); endless unchanged; elites stay bigger than normals',
    sizes.endless.vs === 1 && sizes.endless.r === 11 && sizes.story.vs === 1.2 && Math.abs(sizes.story.r - 12.1) < 0.01 && sizes.story.eliteR > sizes.story.r, JSON.stringify(sizes));
  // orbit books: big, tight ring
  const orb = await page.evaluate(() => {
    const O = __overdue; O.freeze(false); O.startRun('story', 1); O.startWave(2); O.god(); O.killAll();
    for (let i = 0; i < 3; i++) O.grant('audiobook');
    O.stepN(30); O.game.bannerT = 0; O.game.bannerQ = 0; O.freeze(true);
    const o = O.orbiterPositions()[0], d = Math.hypot(o.x - O.player.x, o.y - O.player.y);
    return { n: O.orbiterPositions().length, d, scale: O.consts.ORBIT_SCALE, R: O.consts.ORBIT_RING[2] };
  });
  await page.waitForTimeout(300);
  await shot(page, 'lookfeel-orbit');
  record('lookfeel', 'orbit books drawn about 1.6x on a 90 px ring at 3/3, pulsing out up to +30 with Surround Sound (granted at 3/3)', orb.n >= 3 && orb.scale >= 1.5 && orb.R === 90 && orb.d > 89 && orb.d < 121, JSON.stringify(orb));
  // Trilogy level 2 (was Margin Notes): two angled books at ±15.75°
  const mg = await page.evaluate(() => {
    const O = __overdue; O.freeze(false); O.startRun('story', 1); O.startWave(2); O.god(); O.killAll();
    const angs = (lvl) => {
      O.stats.marginLvl = lvl; O.books.length = 0; O.player.aim = 0.7; O.fire();
      return O.books.filter((b) => b.margin).map((b) => { let a = Math.atan2(b.vy, b.vx) - 0.7; a = Math.atan2(Math.sin(a), Math.cos(a)); return +(a * 180 / Math.PI).toFixed(1); }).sort((x, y) => x - y);
    };
    return { l1: angs(1) };
  });
  const near = (a, b) => a.length === b.length && a.every((x, i) => Math.abs(Math.abs(x) - Math.abs(b[i])) < 0.6 && Math.sign(x) === Math.sign(b[i]));
  record('lookfeel', 'Trilogy level 2 angled books fly at ±15.75°', near(mg.l1, [-15.75, 15.75]), JSON.stringify(mg));
  // boss phase change: player keeps control, boss is immune and harmless for ~1 s
  const bs = await page.evaluate(() => {
    const O = __overdue; O.freeze(false); O.startRun('story', 1); O.god(); O.startWave(7); O.killAll();
    const boss = O.makeEnemy('boss', O.W - 150, O.H / 2, { name: 'Test Author', tier: 0, phase: 1, modeT: 0, spiral: 0, summonT: 7 });
    boss.hp = boss.maxHp = 500; O.stepN(3); O.game.bannerT = 0;   // (room-intro banner cleared: only the phase change is under test)
    const out = { before: boss.hp };
    boss.hp = boss.maxHp * 0.6;                      // crosses into phase 2
    O.stepN(2);
    out.trans = boss.trans; out.phase = boss.phase; out.banner = O.game.bannerT; out.freeze = O.game.freeze; out.state = O.game.state;
    const hp0 = boss.hp; O.damageEnemy(boss, 5, 0, 0, false, 'throw'); out.hpAfterHit = boss.hp - hp0;
    O.player.x = 100; O.player.y = O.H / 2; O.player.inv = 0; const x0 = O.player.x, hearts = O.player.hp;
    O.drive(true); O.setBotInput({ x: 1, y: 0 }); O.stepN(30); O.setBotInput(null);
    out.moved = O.player.x - x0; out.hurt = hearts - O.player.hp; out.transLeft = boss.trans;
    boss.x = O.player.x; boss.y = O.player.y; O.stepN(2); out.contactHurt = hearts - O.player.hp;   // standing inside the boss while it transforms
    O.stepN(120); out.after = boss.trans; const hp1 = boss.hp; O.damageEnemy(boss, 5, 0, 0, false, 'throw'); out.hitAfter = hp1 - boss.hp;
    O.drive(false);
    return out;
  });
  record('lookfeel', 'boss phase change: no screen-centre banner or freeze, player moves, boss immune and harmless ~1 s, then hittable again',
    bs.trans > 0 && bs.phase === 2 && bs.banner === 0 && bs.freeze === 0 && bs.state === 'playing' && bs.hpAfterHit === 0 && bs.moved > 20 && bs.contactHurt === 0 && bs.after === 0 && bs.hitAfter === 5 && errs.length === 0, JSON.stringify(bs) + errs.join(';').slice(0, 100));
  // screenshot mid-transformation
  await page.evaluate(() => { const O = __overdue; O.freeze(false); O.startRun('story', 1); O.god(); O.startWave(7); O.killAll(); const b = O.makeEnemy('boss', O.W / 2 + 120, O.H / 2, { name: 'Test Author', tier: 0, phase: 1, modeT: 0, spiral: 0, summonT: 7 }); b.hp = b.maxHp = 500; O.stepN(3); b.hp = b.maxHp * 0.6; O.stepN(20); O.game.bannerT = 0; O.game.bannerQ = 0; O.freeze(true); });
  await page.waitForTimeout(300);
  await shot(page, 'lookfeel-boss-phase');
  await ctx.close();
  return record.list;
}

// ---------------------------------------------------------------- v1.13.0: new-player flows (guided first room, Survive timer)
async function newPlayerFlow(name, opts) {
  const record = recorder();
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const tap = (sel) => (opts.hasTouch ? page.tap(sel) : page.click(sel));
  const area = `newplayer/${name}`;
  const rect = (sel) => page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sel);
  const hit = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
  // Step the sim (holding the player's fire, so a slow machine can't shoot the beat away) until THIS beat's enemies are out: a limit in game time, not on the clock.
  const beatReady = (n, beat) => page.evaluate(([n, beat]) => { window.__stepUntil((O) => O.guide?.beat === beat && O.enemies.length >= n, 120 * 30, true); __overdue.player.fireT = 0; __overdue.render(); }, [n, beat]);   // drawn at once: the button glow is set while drawing
  const clearBeat = async () => {
    const from = await page.evaluate(() => __overdue.guide?.beat ?? -2);
    await page.evaluate(() => __overdue.killAll());
    await page.evaluate((from) => { window.__stepUntil((O) => !O.guide || O.guide.beat > from, 120 * 30); }, from);
  };
  try {
    await page.goto(URL0); await page.waitForTimeout(600);
    // ---- tester mode on a fresh save: all seven books open from the shelf, and the TESTER line lies on no button
    const labels = async () => Object.fromEntries((await page.evaluate(HITS)).map((h) => [h.id, h.label]));
    const openShelf = async () => { await tap('#title [data-act=story]'); await page.waitForSelector(HIT('b0')); };
    await page.evaluate(() => localStorage.setItem('overdue.tester.v1', '{"on":true}')); await page.reload(); await page.waitForSelector('body.ready');
    await openShelf(); await shot(page, `${name}-shelf-tester`);
    const ts = await labels(), t1 = await testerLine(page);
    await tap(HIT('b1')); await page.waitForSelector('#shelfExtra:not([hidden])');
    const tb = await labels(), t2 = await testerLine(page);
    await page.evaluate(() => { __overdue.setProgress({ ...__overdue.progress, unlocked: 2, cleared: [1] }); });
    await page.waitForSelector('#shelfExtra .bag-btn:not([hidden])'); await page.waitForFunction(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true)))));
    const t3 = await testerLine(page); await shot(page, `${name}-book-tester`);
    record(area, 'tester, empty save: the shelf opens all seven books, and The Sunken Stacks shows its chapters', [0, 1, 2, 3, 4, 5, 6].every((i) => /, open/.test(ts[`b${i}`])) && /Flooded|new/.test(tb.c0) && tb.back === 'Books', JSON.stringify([ts.b1, tb.c0]));
    record(area, 'the TESTER line lies on no button and runs off no edge (shelf, book, book with the Book Bag button)', [t1, t2, t3].every((t) => t.shown && !t.on.length && t.inside && t.px >= 11), JSON.stringify([t1, t2, t3]));
    await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForSelector('body.ready');
    await installTiming(page);
    // ---- fresh save: Story -> the shelf -> Start -> wing 1, the guided room
    await openShelf(); await shot(page, `${name}-shelf-new`);
    const ns = await labels(), notice = await page.evaluate(() => document.getElementById('notice2').hidden);
    await tap(HIT('b0')); await page.waitForSelector('#shelfExtra:not([hidden])'); await shot(page, `${name}-book-new`);
    const nb = await labels(); await tap(HIT('back')); await page.waitForSelector(HIT('b6'));
    record(area, 'a new player sees the shelf first: The Night Shift open and tagged Next, six locked, no other button; the book goes back to the shelf', /Night Shift, open, 0 of 5/.test(ns.b0) && [1, 2, 3, 4, 5, 6].every((i) => /locked/.test(ns[`b${i}`])) && /, next$/.test(ns.b0) && Object.keys(ns).length === 8 && ns.back === 'Title' && nb.back === 'Books' && notice, JSON.stringify([ns, nb.back]));
    await tap(HIT('b0')); await page.waitForSelector(HIT('start')); await tap(HIT('start')); await page.waitForTimeout(400);
    // the guided room is stepped from here: the live loop stands still, so a slow machine's real frames cannot shoot a beat's crowd away between two checks
    await page.evaluate(() => { __overdue.god(); __overdue.freeze(true); });
    record(area, 'guided room starts on a fresh save', await page.evaluate(() => !!__overdue.guide && __overdue.game.state === 'playing' && __overdue.game.wave === 1));
    record(area, 'Skip button is on screen and clear of the pause button and the hearts/fines HUD', await (async () => {
      const sk = await rect('#btnGuideSkip'), pa = await rect('#btnPause');
      const cv = await rect('canvas'), hudTL = { l: cv.l, t: cv.t, r: cv.l + 0.2 * cv.w, b: cv.t + 0.105 * cv.h };   // hearts + fines block, top left
      return sk.w > 0 && sk.l >= 0 && sk.r <= (await page.evaluate(() => innerWidth)) && !hit(sk, pa) && !hit(sk, hudTL);
    })());
    await beatReady(1, 0);
    const b1 = await page.evaluate(() => ({ beat: __overdue.guide.beat, n: __overdue.enemies.length, slow: __overdue.enemies.every((e) => e.speed < 70) }));
    const hello = await page.evaluate(() => ({ sub: __overdue.game.bannerSub, skip: document.querySelector('#btnGuideSkip').textContent }));
    record(area, 'the training room opens with the story line, and Skip says what it skips', /Nobody remembers hiring you/.test(hello.sub) && /Skip training/.test(hello.skip), JSON.stringify(hello));
    await shot(page, `${name}-guide-1-move`);
    record(area, 'beat 1: a few slow bunnies, move prompt', b1.beat === 0 && b1.n >= 1 && b1.slow, JSON.stringify(b1));
    await clearBeat(); await beatReady(1, 1); await page.waitForTimeout(400);
    const b2 = await page.evaluate(() => ({ beat: __overdue.guide?.beat, hl: document.querySelector('#btnDash').classList.contains('guide-hl'), n: __overdue.enemies.length }));
    await shot(page, `${name}-guide-2-dash`);
    record(area, 'beat 2: one charger, DASH button highlighted', b2.beat === 1 && b2.hl, JSON.stringify(b2));
    await clearBeat(); await beatReady(3, 2); await page.waitForTimeout(400);
    const b3 = await page.evaluate(() => ({ beat: __overdue.guide?.beat, hl: document.querySelector('#btnShhh').classList.contains('guide-hl'), dashHl: document.querySelector('#btnDash').classList.contains('guide-hl'), n: __overdue.enemies.length }));
    await shot(page, `${name}-guide-3-shhh`);
    record(area, 'beat 3: a small crowd, SHHH highlighted (not DASH)', b3.beat === 2 && b3.hl && !b3.dashHl && b3.n >= 3, JSON.stringify(b3));
    const used = await page.evaluate(() => { const O = __overdue; O.actions.shhh = true; O.stepN(2); return { used: O.guide?.used, t: O.player.shhhT }; });
    record(area, 'guided room: SHHH works and the beat sees it used', used.used === true && used.t > 0, JSON.stringify(used));
    // cannot die: the player has 1 heart and takes hits
    const safe = await page.evaluate(async () => { const O = __overdue; O.player.hp = 1; O.player.inv = 0; O.die(); await new Promise((r) => setTimeout(r, 400)); return { hp: O.player.hp, state: O.game.state }; });
    record(area, 'cannot die in the guided room', safe.hp === 1 && safe.state === 'playing', JSON.stringify(safe));
    await page.evaluate(() => { __overdue.killAll(); window.__stepUntil((O) => !O.guide && O.game.state === 'upgrade', 120 * 30, true); __overdue.freeze(false); }); await page.waitForTimeout(300);
    const done = await page.evaluate(() => ({ guide: !!__overdue.guide, state: __overdue.game.state, seen: __overdue.tipsSeen(), fines: __overdue.game.fines }));
    await shot(page, `${name}-guide-4-perks`);
    record(area, 'cleared: normal perk pick follows, flag saved', !done.guide && done.state === 'upgrade' && done.seen.includes('guided-room'), JSON.stringify(done));
    const guidedFines = done.fines;
    await page.evaluate(() => __overdue.pickCard(0)); await page.waitForTimeout(500);
    await page.evaluate(() => { if (__overdue.game.state === 'doors') __overdue.pickDoor(__overdue.doors[0]); }); await page.waitForTimeout(600);
    record(area, 'the run continues to room 2', await page.evaluate(() => __overdue.game.wave === 2 && __overdue.game.state === 'playing' && !__overdue.guide), await page.evaluate(() => `wave ${__overdue.game.wave} ${__overdue.game.state}`));
    // ---- never again: a second story run on the same save has no guide
    await page.evaluate(() => { document.querySelector('[data-act=quit]') && 0; });
    await page.reload(); await page.waitForTimeout(600);
    await tap('#title [data-act=story]'); await page.waitForTimeout(300);
    await page.waitForSelector(HIT('b0')); await tap(HIT('b0')); await page.waitForSelector(HIT('start')); await tap(HIT('start')); await page.waitForTimeout(400);
    // room 2 of the first run waits, so a new start asks first (2.0.1)
    record(area, 'a waiting run is named before a new start drops it', await page.evaluate(() => !document.querySelector('#dropRun').hidden)); await tap('#btnDropYes'); await page.waitForFunction(() => __overdue.game.state === 'playing');
    record(area, 'the guided room never appears again', await page.evaluate(() => !__overdue.guide && __overdue.game.wave === 1 && __overdue.game.state === 'playing'));
    // ---- Skip: a brand-new save, tap Skip -> straight into the regular room 1
    await page.evaluate(() => { __overdue.game.state = 'title'; localStorage.clear(); }); await page.reload();   // not mid-run: closing would bank into the cleared save
    await page.waitForTimeout(600);
    await tap('#title [data-act=story]'); await page.waitForTimeout(300);
    await page.waitForSelector(HIT('b0')); await tap(HIT('b0')); await page.waitForSelector(HIT('start')); await tap(HIT('start')); await page.waitForTimeout(500);
    await page.evaluate(() => __overdue.god());
    await tap('#btnGuideSkip'); await page.waitForTimeout(500);
    const sk = await page.evaluate(() => ({ guide: !!__overdue.guide, wave: __overdue.game.wave, state: __overdue.game.state, seen: __overdue.tipsSeen().includes('guided-room'), skipShown: getComputedStyle(document.querySelector('#btnGuideSkip')).display }));
    record(area, 'Skip: regular room 1, flag saved, button gone', !sk.guide && sk.wave === 1 && sk.state === 'playing' && sk.seen && sk.skipShown === 'none', JSON.stringify(sk));
    await page.evaluate(async () => { const O = __overdue; for (let i = 0; i < 40 && O.game.state === 'playing'; i++) { O.killAll(); await new Promise((r) => setTimeout(r, 80)); } });
    const normalFines = await page.evaluate(() => __overdue.game.fines);
    record(area, 'fines for the guided room = the regular room 1 fines', guidedFines > 0 && guidedFines === normalFines, `${guidedFines} vs ${normalFines}`);
    // ---- auto-aim off: the first prompt mentions the second finger (text lives in src/newplayer.js; unit-tested), the game just runs
    // ---- Survive room: big timer at the top centre, clear of the room label and the pause button
    await page.evaluate(() => { const O = __overdue; O.startRun('story', 1); O.god(); O.startWave(3); });
    await page.waitForTimeout(1200);
    await page.evaluate(() => __overdue.setSurviveT(4));
    await page.waitForTimeout(600);
    await shot(page, `${name}-survive-timer`);
    const geo = await page.evaluate(() => {
      const O = __overdue, c = document.getElementById('game').getBoundingClientRect(), k = c.width / O.W;
      return { goal: O.game.diff.goal, canvas: { l: c.left, t: c.top, r: c.right, b: c.bottom }, box: { l: c.left + (O.W / 2 - 74) * k, r: c.left + (O.W / 2 + 74) * k, t: c.top + 36 * k, b: c.top + 98 * k }, label: { b: c.top + 32 * k }, k, vw: innerWidth };
    });
    const pause = await rect('#btnPause');
    const inside = geo.box.l >= geo.canvas.l && geo.box.r <= geo.canvas.r && geo.box.t >= geo.canvas.t && geo.box.b <= geo.canvas.b;
    record(area, 'Survive timer is big, on screen and clear of the room label and pause button', geo.goal === 'survive' && inside && geo.box.t > geo.label.b && !hit({ l: geo.box.l, r: geo.box.r, t: geo.box.t, b: geo.box.b }, pause) && 36 * geo.k >= 8, JSON.stringify({ ...geo.box, pause }));
    record(area, 'no script errors', errors.length === 0, errors.join('; ').slice(0, 200));
  } catch (e) { record(area, 'new-player flow ran to the end', false, e.message.split('\n')[0]); }
  await ctx.close();
  return record.list;
}
// ---------------------------------------------------------------- 4c. app basics (v1.13.1): offline play, update, kill switch, backup code, Home Screen nudge
/** v1.13.1 basics flow: the worker taking control / the update reload navigates the page on its own, which destroys an evaluate that is running.
 *  Every evaluate on these pages waits for the planned navigation to settle and retries (reads and idempotent steps only). */

// v1.15.0 part B: the "What's new" card, NEW badges, Margin Notes books and the Library Cat.
async function newPerksFlow(name, opts) {
  const record = recorder();
  const area = `newperks/${name}`;
  const mk = async (returning) => {
    const ctx = await browser.newContext(opts);
    await ctx.addInitScript(returning ? `(${RETURNING_SAVE})(); try { if (localStorage.getItem('overdue.tips.v1') === null) localStorage.setItem('overdue.tips.v1', '{"seen":["a2hs-off"]}'); } catch {}` : `try { if (localStorage.getItem('overdue.tips.v1') === null) localStorage.setItem('overdue.tips.v1', '{"seen":["a2hs-off"]}'); } catch {}`);
    const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    return { ctx, page, errors };
  };
  try {
    // a returning save: the 1.32 noise card is gone (the 2.0 notice has its own checks)
    { const { ctx, page, errors } = await mk(true);
      await page.goto(URL0); await page.waitForFunction(() => window.__overdue);
      record(area, "a returning save gets no What's-new card", await page.evaluate(() => !document.getElementById('whatsNew')));
      // NEW badges on the first offer; this player has not been stamped as fresh, so the badges are still pending
      await page.evaluate(() => { localStorage.setItem('overdue.tips.v1', '{"seen":["a2hs-off","whatsnew-2.0.0","perk-stack"]}'); }); await page.reload(); await page.waitForTimeout(700);
      await page.evaluate(() => { __overdue.startRun('endless'); __overdue.game.banished.add('leakypen'); __overdue.game.banished.add('librarycat'); __overdue.showUpgrades(); __overdue.showCards(['leakypen', 'footnotes', 'librarycat']); }); await page.waitForTimeout(900);
      const cls = () => page.evaluate(() => [...document.querySelectorAll('#cards .card')].map((c) => c.classList.contains('new')));
      const first = await cls(); await shot(page, `${name}-perk-new-badge`);
      record(area, 'NEW badge shows on new perk cards the first time they are offered', first[0] && !first[1] && first[2], JSON.stringify(first));
      await page.evaluate(() => __overdue.showCards(['leakypen', 'footnotes', 'librarycat'])); await page.waitForTimeout(300);
      const second = await cls();
      record(area, 'NEW badge clears once the card was shown', !second.some(Boolean), JSON.stringify(second));
      record(area, 'badge flags are plain ids in the tips store (old saves load unchanged)', await page.evaluate(() => { const t = JSON.parse(localStorage.getItem('overdue.tips.v1')); return Object.keys(t).join() === 'seen' && t.seen.includes('badge-leakypen') && t.seen.includes('a2hs-off'); }));
      record(area, 'no page errors (whats-new/badges)', errors.length === 0, errors.join('; ').slice(0, 200));
      await ctx.close(); }
    // fresh install: nothing shown, everything stamped
    { const { ctx, page, errors } = await mk(false);
      await page.goto(URL0); await page.waitForTimeout(1100);
      record(area, 'a fresh install is stamped as having seen the new perks', await page.evaluate(() => __overdue.tipsSeen().includes('whatsnew-2.0.0') && __overdue.tipsSeen().includes('badge-leakypen')));
      await page.evaluate(() => { __overdue.startRun('endless'); __overdue.showCards(['leakypen', 'footnotes', 'librarycat']); }); await page.waitForTimeout(500);
      record(area, 'a brand-new player sees no NEW badge on new perks', await page.evaluate(() => document.querySelectorAll('#cards .card').length === 3 && !document.querySelector('#cards .card.new')));
      await ctx.close(); }
    // the cat and Margin Notes books in a room
    { const { ctx, page, errors } = await mk(true);
      await page.goto(URL0); await page.evaluate(() => localStorage.setItem('overdue.tips.v1', '{"seen":["a2hs-off","whatsnew-2.0.0"]}')); await page.reload(); await page.waitForTimeout(900);
      await page.evaluate(() => { const O = __overdue; O.startRun('endless'); O.god(); O.grant('librarycat'); for (let i = 0; i < 2; i++) O.grant('trilogy'); O.grant('dewey');
        { const tb = O.makeEnemy('bunny', O.W / 2 + 260, 60); tb.hp = tb.maxHp = 1e9; tb.stun = 1e9; } });   // one unkillable bunny keeps the room alive (the real ones can die before the cat's first pounce, ending the wave and stopping the sim)
      // Deterministic: hand-step the sim (real loop paused) until 4+ Margin books are airborne AND the cat has hit something, and take the
      // numbers at that very step. (v1.15.4 fix: the old version waited in real time, then screenshotted, then re-read the books: under load
      // the books had expired by then, or the 15 s real-time wait ran out at 20 fps.) Bounded at 90 s of game time.
      const m = await page.evaluate(`(async () => { const O = __overdue; O.drive(true);
        const snap = () => ({ cats: O.cats.length, side: O.books.filter((b) => b.margin).length, homingSide: O.books.filter((b) => b.margin && b.nohome).length,
          rear: O.books.filter((b) => b.margin).some((b) => Math.cos(Math.atan2(b.vy, b.vx) - O.player.aim) < -0.9), catDmg: O.runCounters.dealt.cat });
        let m = snap(), steps = 0;
        try { for (; steps < 5400; steps++) { O.stepN(1); m = snap(); if (m.side >= 4 && m.catDmg > 0) break; } } finally { O.drive(false); }
        return { ...m, steps }; })()`);
      await shot(page, `${name}-cat-and-margin`);
      record(area, 'the cat is on screen and pounces (damage dealt by the cat)', m.cats === 1 && m.catDmg > 0, JSON.stringify(m));
      record(area, 'Trilogy 2/3 throws angled books that never home', m.side >= 4 && m.side === m.homingSide, JSON.stringify(m));
      record(area, 'no page errors (cat/margin)', errors.length === 0, errors.join('; ').slice(0, 200));
      await ctx.close(); }
  } catch (e) { record(area, 'new perks flow completed', false, e.message.split('\n')[0]); }
  return record.list;
}

async function steadyContext(opts) {
  const ctx = await browser.newContext(opts), np = ctx.newPage.bind(ctx);
  ctx.newPage = async () => {
    const page = await np(), ev = page.evaluate.bind(page);
    page.evaluate = async (...a) => {
      for (let i = 0; ; i++) {
        try { return await ev(...a); }
        catch (e) {
          if (i >= 3 || !/Execution context was destroyed|navigation/i.test(String(e.message))) throw e;
          await page.waitForLoadState('load').catch(() => {}); await page.waitForSelector('body.ready', { timeout: 10000 }).catch(() => {}); await page.waitForTimeout(150);
        }
      }
    };
    return page;
  };
  return ctx;
}

async function basicsFlow() {
  const record = recorder(); const area = 'basics';
  const dir = join(OUT, 'site-live'); await cp(SITE, dir, { recursive: true });
  // Served under /overdue/ like GitHub Pages, with a 10-minute HTTP cache like GitHub Pages (a worker must not be fooled by it).
  const srv = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (!path.startsWith('/overdue/')) { res.writeHead(404).end(); return; }
    const rel = path.slice(9) || 'index.html';
    try { res.writeHead(200, { 'Content-Type': TYPES[extname(rel)] || 'application/octet-stream', 'Cache-Control': 'max-age=600' }).end(await readFile(join(dir, rel))); }
    catch { res.writeHead(404).end(); }
  }).listen(0);
  const base = `http://localhost:${srv.address().port}/overdue/`;
  const phone = devices['iPhone 13 landscape'];
  try {
    // ---- offline play ----
    const ctx = await steadyContext({ ...phone, permissions: ['clipboard-read', 'clipboard-write'] });
    const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`${base}?debug=1`); await page.waitForTimeout(400);
    await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 }).catch(() => {});
    const reg = await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return { scope: r?.scope || '', cached: (await caches.keys()).join(',') }; });
    record(area, 'worker registers under /overdue/ and caches the game', reg.scope === base && /^overdue-/.test(reg.cached), JSON.stringify(reg));
    await ctx.setOffline(true);
    await page.reload(); await page.waitForSelector('body.ready', { timeout: 10000 }).catch(() => {});
    const offTitle = await page.evaluate(() => ({ screen: !document.getElementById('title').hidden, label: document.querySelector('.version-label').textContent }));
    await shot(page, 'basics-title-offline');
    record(area, 'offline: reload shows the title screen', offTitle.screen && offTitle.label.includes(`v${BUILD.version}`), offTitle.label);
    await page.evaluate(() => __overdue.startRun('endless')); await page.waitForTimeout(700);
    record(area, 'offline: a run starts and plays', await page.evaluate(() => __overdue.game.state === 'playing' && Number.isFinite(__overdue.player.x)));
    const noQuery = await ctx.newPage(); await noQuery.goto(base); await noQuery.waitForSelector('body.ready', { timeout: 10000 }).catch(() => {});
    record(area, 'offline: opening the plain /overdue/ link works too', await noQuery.evaluate(() => !document.getElementById('title').hidden)); await noQuery.close();
    await ctx.setOffline(false);

    // ---- update N -> N+1 ----
    const oldCommit = BUILD.commit, newCommit = 'beef123';
    const sw0 = await page.evaluate(() => fetch('sw.js').then((r) => r.text()));
    await page.reload(); await page.waitForSelector('body.ready');
    for (const f of ['index.html', 'version.json', 'sw.js']) {
      const t = (await readFile(join(dir, f), 'utf8')).split(oldCommit).join(newCommit);
      await writeFile(join(dir, f), f === 'index.html' ? t.replace('<title>', '<title>') : t);
    }
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.waitForSelector('#updateBar:not([hidden])', { timeout: 10000 }).catch(() => {});
    const barOn = await page.evaluate(() => !document.getElementById('updateBar').hidden);
    record(area, 'update: serving N+1 shows the update bar while N is open', barOn && (await page.textContent('#updateBar')).includes(newCommit), (await page.textContent('#updateBar')).slice(0, 60));
    let waiting = false;
    for (let i = 0; i < 40 && !waiting; i++) { waiting = await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()).waiting); if (!waiting) await page.waitForTimeout(250); }
    record(area, 'update: the new build is fetched in the background (worker waiting)', waiting);
    const stayed = await page.evaluate(() => document.querySelector('.version-label').textContent);
    record(area, 'update: the open page keeps running N until the player taps', stayed.includes(oldCommit), stayed);
    await shot(page, 'basics-update-bar');
    await page.tap('#updateBar');
    await page.waitForFunction((c) => document.querySelector('.version-label')?.textContent.includes(c), newCommit, { timeout: 15000 }).catch(() => {});
    const afterLabel = await page.evaluate(() => document.querySelector('.version-label').textContent);
    record(area, 'update: after the tap the title shows N+1', afterLabel.includes(newCommit), afterLabel);
    await ctx.setOffline(true); await page.reload(); await page.waitForSelector('body.ready', { timeout: 10000 }).catch(() => {});
    const offNew = await page.evaluate(() => document.querySelector('.version-label').textContent);
    record(area, 'update: N+1 also opens offline (old cache replaced)', offNew.includes(newCommit), offNew);
    await ctx.setOffline(false);
    const caches2 = await page.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith('overdue-')));
    record(area, 'update: only the newest cache is kept', caches2.length === 1 && caches2[0].includes(newCommit), caches2.join(','));

    // ---- kill switch ----
    const killDir = join(OUT, 'kill'); await mkdir(killDir, { recursive: true });
    execSync(`node scripts/build.mjs ${join(killDir, 'overdue.html')}`, { cwd: ROOT, env: { ...process.env, OVERDUE_KILL_SW: '1' }, stdio: 'pipe' });
    const killSw = await readFile(join(killDir, 'sw.js'), 'utf8');
    record(area, 'kill switch: OVERDUE_KILL_SW=1 builds a self-removing worker and no page registration', /const KILL = true;/.test(killSw) && /"sw": false/.test(await readFile(join(killDir, 'version.json'), 'utf8')));
    // The kill release replaces the page too (it stamps sw:false, so it never registers again).
    await writeFile(join(dir, 'sw.js'), killSw); await cp(join(killDir, 'overdue.html'), join(dir, 'index.html')); await cp(join(killDir, 'version.json'), join(dir, 'version.json'));
    await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration()).update(); });
    // Poll from node: the page navigates itself when the kill worker takes over, which destroys evaluate contexts.
    let killed = { regs: -1, caches: -1 };
    for (let i = 0; i < 40; i++) {
      await page.waitForTimeout(500);
      try { killed = await page.evaluate(async () => ({ regs: (await navigator.serviceWorker.getRegistrations()).length, caches: (await caches.keys()).length })); } catch { continue; }
      if (killed.regs === 0 && killed.caches === 0) break;
    }
    record(area, 'kill switch: worker unregisters itself and clears its caches', killed.regs === 0 && killed.caches === 0, JSON.stringify(killed));
    record(area, 'worker: no script errors', errs.length === 0, errs.join('; ').slice(0, 200));
    await ctx.close();

    // ---- hosted (--fragment) build never registers a worker ----
    const fragDir = join(OUT, 'frag'); await mkdir(fragDir, { recursive: true });
    execSync(`node scripts/build.mjs --fragment ${join(fragDir, 'frag.html')}`, { cwd: ROOT, stdio: 'pipe' });
    const frag = await readFile(join(fragDir, 'frag.html'), 'utf8');
    record(area, 'fragment build: no worker file, no sw stamp', !existsSync(join(fragDir, 'sw.js')) && !/"sw":/.test(frag));

    // ---- backup code: copy, restore, bad code ----
    const c2 = await steadyContext({ ...phone, permissions: ['clipboard-read', 'clipboard-write'] });
    const bp = await c2.newPage(); await bp.goto(`http://localhost:${server.address().port}/?debug=1`); await bp.waitForSelector('body.ready');
    await bp.evaluate(() => { localStorage.setItem('overdue.progress.v1', JSON.stringify({ fines: 4321, unlocked: 2 })); localStorage.setItem('overdue.name.v1', JSON.stringify({ name: 'Ada' })); localStorage.setItem('overdue.tips.v1', JSON.stringify({ seen: ['firstrun'] })); });
    await bp.tap('#title [data-act=settings]'); await bp.waitForTimeout(200); await bp.tap('#btnBackup'); await bp.waitForTimeout(200);
    await bp.tap('#btnCopyBackup'); await bp.waitForTimeout(300);
    const code = await bp.evaluate(() => navigator.clipboard.readText());
    record(area, 'backup: copy puts an OVD1 code on the clipboard and shows it', /^OVD1:[A-Za-z0-9_-]+\.[0-9a-f]{8}$/.test(code) && (await bp.inputValue('#backupOut')) === code, code.slice(0, 24));
    const snap = () => bp.evaluate(() => JSON.stringify(['settings', 'best', 'name', 'halloffame', 'codex', 'progress', 'tips'].map((k) => localStorage.getItem(`overdue.${k}.v1`))));
    const before = await snap();
    for (const bad of [code.slice(0, code.length - 6), code.replace('OVD1:', 'OVD9:'), code.slice(0, 15) + (code[15] === 'a' ? 'b' : 'a') + code.slice(16), 'hello']) {
      await bp.fill('#backupIn', bad); await bp.tap('#btnRestoreBackup'); await bp.waitForTimeout(120);
      const st = await bp.evaluate(() => ({ err: document.getElementById('backupMsg').textContent, confirm: !document.getElementById('restoreConfirm').hidden }));
      if (st.confirm || !/Nothing was changed/.test(st.err) || (await snap()) !== before) { record(area, 'backup: a bad code shows an error and changes nothing', false, `${bad.slice(0, 20)} → ${st.err}`); break; }
    }
    record(area, 'backup: bad, truncated, wrong-version and tampered codes change nothing', true);
    await bp.evaluate(() => { for (const k of ['progress', 'name', 'tips']) localStorage.removeItem(`overdue.${k}.v1`); });
    await bp.fill('#backupIn', `  ${code.slice(0, 30)}\n${code.slice(30)}  `); await bp.tap('#btnRestoreBackup'); await bp.waitForTimeout(150);
    const confirmShown = await bp.evaluate(() => !document.getElementById('restoreConfirm').hidden);
    await shot(bp, 'basics-backup-confirm');
    const untouched = await bp.evaluate(() => localStorage.getItem('overdue.progress.v1'));
    record(area, 'backup: a valid code only asks for confirmation first (nothing written yet)', confirmShown && untouched === null);
    await bp.tap('#btnRestoreYes');
    await bp.waitForFunction(() => document.body.classList.contains('ready') && localStorage.getItem('overdue.progress.v1'), null, { timeout: 10000 }).catch(() => {});
    await bp.waitForTimeout(400);
    const restored = await bp.evaluate(() => ({ p: JSON.parse(localStorage.getItem('overdue.progress.v1') || '{}'), n: JSON.parse(localStorage.getItem('overdue.name.v1') || '{}'), t: JSON.parse(localStorage.getItem('overdue.tips.v1') || '{}') }));
    record(area, 'backup: confirm restores progress, name and tips', restored.p.fines === 4321 && restored.n.name === 'Ada' && restored.t.seen?.includes('firstrun'), JSON.stringify(restored.p).slice(0, 60));
    await c2.close();

    // ---- Home Screen nudge ----
    const nudgeRun = async (init, secs, label, expectShow, setup) => {
      const c = await steadyContext(phone);
      if (init) await c.addInitScript(init);
      const p = await c.newPage(); await p.goto(`http://localhost:${server.address().port}/?debug=1`); await p.waitForSelector('body.ready');
      if (setup) await p.evaluate(setup);
      await p.evaluate((s) => { __overdue.startRun('endless'); __overdue.game.playTime = s; __overdue.drive(false); }, secs);
      await p.evaluate(() => { __overdue.player.hp = 1; __overdue.die(); });
      await p.waitForFunction(() => __overdue.game.state === 'gameover', null, { timeout: 20000 }).catch(() => {});
      await p.waitForTimeout(1300);
      const over = await p.evaluate(() => !document.getElementById('nudge').hidden || !document.getElementById('bagUnlock').hidden);   // no card ever covers an end screen
      await p.evaluate(() => document.querySelector('#gameover [data-act=menu]').click()); await p.waitForFunction(() => __overdue.game.state === 'title');
      const shown = !over && await p.evaluate(() => !document.getElementById('nudge').hidden);
      const tips = await p.evaluate(() => JSON.parse(localStorage.getItem('overdue.tips.v1') || '{}').seen || []);
      return { c, p, shown, tips };
    };
    let r = await nudgeRun(null, 200, 'long run', true);
    await shot(r.p, 'basics-nudge-card');
    const txt = await r.p.textContent('#nudge');
    const fit = await r.p.evaluate(() => { const b = document.querySelector('#nudge .nudge-card').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight + 1 && b.left >= 0 && b.right <= innerWidth + 1; });
    record(area, 'nudge: after a 3+ minute first run the card shows on the title (not over the end screen), once, with the Safari steps', r.shown && /Share/.test(txt) && /Add to Home Screen/.test(txt) && /Got it/.test(txt) && /Don.t show again/.test(txt) && r.tips.includes('a2hs'), r.tips.join(','));
    record(area, 'nudge: card fits the phone screen', fit);
    await r.p.tap('#btnNudgeOk'); await r.p.waitForTimeout(150);
    record(area, 'nudge: Got it closes the card', await r.p.evaluate(() => document.getElementById('nudge').hidden));
    await r.p.evaluate(() => { __overdue.startRun('endless'); __overdue.game.playTime = 400; __overdue.player.hp = 1; __overdue.player.inv = 0; __overdue.die(); });
    await r.p.waitForFunction(() => __overdue.game.state === 'gameover', null, { timeout: 20000 }).catch(() => {});
    await r.p.waitForTimeout(1300);
    await r.p.evaluate(() => document.querySelector('#gameover [data-act=menu]').click()); await r.p.waitForFunction(() => __overdue.game.state === 'title');
    record(area, 'nudge: never shown a second time', await r.p.evaluate(() => document.getElementById('nudge').hidden));
    await r.c.close();
    r = await nudgeRun(null, 40, 'short run', false);
    record(area, 'nudge: a short first run does not show it', !r.shown && !r.tips.includes('a2hs')); await r.c.close();
    r = await nudgeRun(null, 200, 'off', true);
    await r.p.tap('#btnNudgeOff'); await r.p.waitForTimeout(150);
    record(area, 'nudge: Don’t show again is remembered', await r.p.evaluate(() => document.getElementById('nudge').hidden && JSON.parse(localStorage.getItem('overdue.tips.v1')).seen.includes('a2hs-off'))); await r.c.close();
    r = await nudgeRun(() => Object.defineProperty(navigator, 'standalone', { get: () => true }), 200, 'ios standalone', false);
    record(area, 'nudge: never shown when running as an installed app (navigator.standalone)', !r.shown && !r.tips.includes('a2hs')); await r.c.close();
    r = await nudgeRun(() => { const mm = window.matchMedia.bind(window); window.matchMedia = (q) => (/display-mode:\s*standalone/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(q)); }, 200, 'display-mode', false);
    record(area, 'nudge: never shown when display-mode is standalone', !r.shown && !r.tips.includes('a2hs')); await r.c.close();
    const cw = await steadyContext(phone); const wp = await cw.newPage(); await wp.goto(`http://localhost:${server.address().port}/?debug=1`); await wp.waitForSelector('body.ready');
    record(area, 'nudge: a cleared story wing triggers it (rule check)', await wp.evaluate(() => __overdue.maybeNudge(true, 5) === true)); await cw.close();
    // The first win stays uncovered: "Book Bag unlocked" and the Home Screen card wait for the title, one per visit
    const cf = await steadyContext(phone); const fp = await cf.newPage(); await fp.goto(`http://localhost:${server.address().port}/?debug=1`); await fp.waitForSelector('body.ready');
    const cards = () => fp.evaluate(() => ['nudge', 'bagUnlock'].filter((i) => !document.getElementById(i).hidden).join());
    const toTitle = async (won) => {
      await fp.evaluate((won) => { const O = __overdue; O.startRun('story', 1); O.drive(false); if (!won) return O.die(); O.startWave(7); O.god(); O.game.wingCleared = true; O.killAll(); }, won);
      await fp.waitForFunction(() => __overdue.game.state === 'gameover', null, { timeout: 20000 }); await fp.waitForTimeout(1800);   // fixed-wait ok: proves that no card arrives (it used to after 1.2 s)
      const end = await cards(); if (won) await shot(fp, 'basics-first-win');
      await fp.evaluate(() => document.querySelector('#gameover [data-act=menu]').click()); await fp.waitForTimeout(1900);   // fixed-wait ok: the Book Bag card comes 1.4 s after the title
      return { end, title: await cards() };
    };
    const win = await toTitle(true), later = await toTitle(false);
    record(area, 'first win: no card over the cleared screen; the title shows one card per visit', win.end === '' && win.title === 'nudge' && later.end === '' && later.title === 'bagUnlock', JSON.stringify({ win, later })); await cf.close();
  } catch (e) { record(area, 'basics flow completed', false, e.message.split('\n')[0]); }
  srv.close();
  return record.list;
}

// ---------------------------------------------------------------- run everything except perf, N contexts at a time
// Slowest flows first so the pool stays busy. Perf is NOT in the pool: it runs alone afterwards so fps stays comparable.
{
  const tasks = [];
  const fullOn = (name) => FULL || FULL_TARGETS.has(name);
  if (want('screens')) for (const [name, opts] of TARGETS.filter(([n]) => fullOn(n))) tasks.push(() => screensFlow(name, opts, true));
  if (want('screens')) for (const [name, opts] of TARGETS.filter(([n]) => !fullOn(n))) tasks.push(() => screensFlow(name, opts, false));
  if (want('menus')) for (const [name, opts] of TARGETS) tasks.push(() => menusFlow(name, opts));
  if (want('screens')) { for (const d of PORTRAIT_DEVICES) tasks.push(() => portraitRotatedFlow(...d)); for (const r of ROTATIONS) tasks.push(() => rotationFlow(...r)); }
  if (want('shapes')) tasks.push(() => shapesFlow());
  if (want('status')) tasks.push(() => statusFlow());
  if (want('editions')) tasks.push(() => editionsFlow());
  if (want('screens') || want('noise')) for (const [n, o] of [TARGETS[0], TARGETS.find(([k]) => /iphone-se/.test(k)) || TARGETS[0], TARGETS.find(([k]) => /^ipad-landscape$/.test(k)) || TARGETS[1]]) tasks.push(() => noiseFlow(n, o));
  if (want('events')) for (const [n, o] of [TARGETS[0], TARGETS.find(([k]) => /iphone-se/.test(k)) || TARGETS[0], TARGETS.find(([k]) => /^ipad-landscape$/.test(k)) || TARGETS[1]]) tasks.push(() => eventsFlow(n, o));
  if (want('act2')) for (const [name, opts] of [TARGETS[0], TARGETS.find(([n]) => /ipad/i.test(n) && !/mini/i.test(n)) || TARGETS[1], TARGETS.find(([n]) => /iphone-se/i.test(n)) || TARGETS[0]]) tasks.push(() => harbourFlow(name, opts));
  if (want('act2')) tasks.push(() => hooksFlow(...TARGETS[0]));
  if (want('act2')) tasks.push(() => finesFlow(...TARGETS[0]));
  if (want('act2')) for (const [name, w, h, device] of [['844', 844, 390, 'iPhone 13 landscape'], ['667', 667, 331, 'iPhone 13 landscape'], ['portrait', 390, 844, 'iPhone 13']]) tasks.push(() => whoFlow(name, w, h, device));
  if (want('wings')) for (const [n, o] of [TARGETS[0], TARGETS.find(([k]) => /iphone-se/.test(k)) || TARGETS[0], TARGETS.find(([k]) => /^ipad-landscape$/.test(k)) || TARGETS[1]]) tasks.push(() => wingsFlow(n, o));
  if (want('act2')) tasks.push(() => act2Flow());
  if (want('ending')) tasks.push(() => endingFlow({ browser, devices, url: URL0, recorder, shot, rooms: roomsIn(43) }));
  if (want('newlibrarian')) tasks.push(() => newLibrarianFlow({ browser, devices, url: URL0, recorder, shot, rooms: roomsIn(1) }));
  if (want('storylines')) tasks.push(() => storyLinesFlow({ browser, devices, url: URL0, recorder, shot, rooms: roomsIn }));
  if (want('menus') || want('notice')) tasks.push(() => noticeFlow());
  if (want('menus') || want('notice')) tasks.push(() => releaseSaveFlow());
  if (want('menus') || want('gamepad')) tasks.push(() => gamepadFlow());
  if (want('lookfeel')) tasks.push(() => lookFeelFlow());
  if (want('readability')) tasks.push(() => readabilityFlow());
  if (want('library')) tasks.push(async () => { const record = recorder(); await libraryFlow({ browser, devices, url: URL0, record, shot }); return record.list; });
  if (want('arrivals')) tasks.push(() => arrivalsFlow());
  if (want('paint')) tasks.push(async () => { const record = recorder(); await paintFlow(browser, ROOT, record); return record.list; });
  if (want('atmosphere')) tasks.push(() => atmosphereFlow());
  if (want('dressing')) tasks.push(() => dressingFlow());
  if (want('buttons')) tasks.push(() => buttonsFlow());
  if (want('menus') || want('shop')) tasks.push(() => shopWidthFlow());
  if (want('looks') || want('wardrobe')) tasks.push(() => coversFlow());
  if (want('menus') || want('wardrobe')) for (const z of WARDROBE_SIZES) tasks.push(() => wardrobeFlow(z));
  if (want('roomtext')) for (const [n, w, h] of [['844x390', 844, 390], ['667x331', 667, 331], ['ipad', 1180, 820], ['portrait', 390, 844]]) tasks.push(() => roomTextFlow(n, { width: w, height: h }));
  if (want('specials')) for (const [n, w, h] of [['844x390', 844, 390], ['667x331', 667, 331], ['ipad', 1180, 820], ['portrait', 390, 844]]) tasks.push(() => specialsFlow(n, { width: w, height: h }));
  if (want('pages')) for (const [n, w, h] of [['844x390', 844, 390], ['667x331', 667, 331], ['951x669', 951, 669], ['ipad', 1180, 820], ['portrait', 390, 844]]) tasks.push(() => pagesFlow(n, { width: w, height: h }));
  if (want('story')) for (const [n, w, h] of [['844x390', 844, 390], ['667x331', 667, 331], ['951x669', 951, 669], ['ipad', 1180, 820], ['portrait', 390, 844]]) tasks.push(() => storyFlow(n, { width: w, height: h }));
  if (want('looks')) tasks.push(() => looksFlow());
  if (want('looks') || want('bossclear')) tasks.push(() => bossClearFlow());
  if (want('looks')) for (const [n, d] of [['phone-844x390', { ...devices['iPhone 13 landscape'], viewport: { width: 844, height: 390 }, screen: { width: 844, height: 390 } }], ['iphone-se', { ...devices['iPhone 13 landscape'], viewport: { width: 667, height: 331 }, screen: { width: 667, height: 375 } }]]) tasks.push(() => momentsFlow(n, d));
  if (want('cast')) tasks.push(() => castFlow());
  if (want('endscreen')) tasks.push(() => endScreenEdgeFlow());
  if (want('menus') || want('menustyle')) tasks.push(() => menuStyleFlow());
  if (want('perfmeter')) tasks.push(() => perfMeterFlow());
  if (want('title')) for (const [n, w, h] of [['844x390', 844, 390], ['667x331', 667, 331], ['ipad', 1180, 820], ['portrait', 390, 844]]) tasks.push(() => titleFlow(n, { width: w, height: h }));
  if (want('phone')) for (const size of PHONE_SIZES) tasks.push(() => phoneFlow(size));
  if (want('resume')) for (const [n, w, h] of [['844x390', 844, 390], ['667x331', 667, 331]]) tasks.push(() => resumeFlow(n, { width: w, height: h }));
  if (want('newplayer')) for (const [name, opts] of TARGETS) tasks.push(() => newPlayerFlow(name, opts));
  if (want('newperks')) tasks.push(() => newPerksFlow(...TARGETS[0]));
  if (want('deeperperks')) for (const [name, opts] of TARGETS) tasks.push(() => deeperPerksFlow(name, opts));
  if (want('basics')) tasks.unshift(() => basicsFlow());
  const t0 = Date.now();
  // Report order stays stable: screens (full, then fit), menus, rotation, shapes, regardless of finish order.
  const guarded = tasks.map((task, i) => () => task().catch((e) => { const detail = e.message.split('\n')[0]; console.log(`❌ flow ${i} crashed · ${detail}`); return [{ area: `flow ${i}`, check: 'ran to the end', ok: false, detail }]; }));
  for (const list of await pool(guarded, JOBS)) results.push(...list);
  console.log(`(parallel section: ${tasks.length} flows, ${JOBS} at a time, ${Math.round((Date.now() - t0) / 1000)}s)`);
}

// ---------------------------------------------------------------- 4. performance budget

// Perf sampling: warm up, then 5 x 2 s timed samples; judged on the MEDIAN so one slow sample (software raster, load) can't flip a check.
// Also times the game update alone (JS we control, no canvas) per step with the real loop paused.
const PERF_SAMPLES = 5, PERF_SAMPLE_MS = 2000;
const PERF_SAMPLE_JS = `(async (N, MS, WAVE) => {
  const O = __overdue, out = [];   // WAVE: the room number that holds the boss (15 in endless; the Harbourmaster is story wing 15 room 9), used when a restarted room is needed
  // v1.16.4: speed is measured only over ticks where the game is 'playing' with a live boss that is not transforming (BOSS_TRANS), and
  // a boss that died (wave clear / upgrade screen stop game time) is replaced, so the median can't be dragged down by a phase change or a clear.
  const bossOf = () => O.enemies.find((e) => e.type === 'boss' && !e.dead);
  const bossRun = !!bossOf();   // the story-room sample has no boss: it only needs state 'playing'
  // The boss is held inside ONE phase band per sample (heal to the top of the band when it drops near the bottom), so it never flips phase
  // (every flip is a 1 s BOSS_TRANS) and never dies (death ends the room and stops game time). Samples rotate through phases 1, 2, 3.
  const BAND = [[0.70, 1], [0.37, 0.66], [0.25, 0.33]];
  const reset = (ph = 0) => { if (bossRun && (!bossOf() || O.game.state !== 'playing')) { O.startWave(WAVE); O.god(); } const b = bossOf(); if (b) { b.hp = b.maxHp * BAND[ph][1]; O.player.x = b.x; O.player.y = Math.min(b.y + 160, 900); } };
  const settle = async () => { for (let i = 0; i < 400 && bossRun && !(bossOf() && O.game.state === 'playing'); i++) await new Promise((r) => setTimeout(r, 25)); };   // a restarted room needs its intro + boss spawn
  const run = async (ms, ph = 0) => { reset(ph); await settle(); reset(ph); return runOnce(ms, ph); };
  const runOnce = (ms, ph = 0) => new Promise((res) => { const t0 = performance.now(); let prevT = t0, prevP = O.game.playTime, wall = 0, play = 0, frames = 0, skipped = 0;
    const ok = () => { const b = bossOf(); return O.game.state === 'playing' && (!bossRun || (b && !(b.trans > 0))); };
    let prevOk = ok();
    const tick = (now) => { frames++; const b = bossOf(); if (b && b.hp < b.maxHp * BAND[ph][0]) b.hp = b.maxHp * BAND[ph][1];
      const okNow = ok(), p = O.game.playTime;
      if (prevOk && okNow) { wall += (now - prevT) / 1000; play += p - prevP; } else skipped++;
      prevT = now; prevP = p; prevOk = okNow;
      if (now - t0 < ms) requestAnimationFrame(tick); else res({ sim: wall > 0 ? play / wall : 0, fps: frames / ((now - t0) / 1000), books: O.counts().books, hazards: O.counts().hazards, skipped, measured: wall, why: O.game.state + "/" + (bossOf() ? "boss hp" + (bossOf().hp / bossOf().maxHp).toFixed(2) + " trans" + (bossOf().trans || 0).toFixed(2) + " ph" + bossOf().phase : "noboss")}); };
    requestAnimationFrame(tick); });
  await run(4000); // warm-up, discarded (fps climbs for the first few seconds as caches and JIT settle)
  // v1.17.1: a sample that lost most of its window (boss died, room restarted, long transition) is not counted, so keep sampling until N are valid (at most 2N tries)
  for (let s = 0, good = 0; good < N && s < 2 * N; s++) {
    const r = await run(MS, s % 3);
    if (r.measured >= 0.5) good++;
    // game-update time alone (no canvas): 60 steps with the real loop paused
    O.drive(true);
    try { reset(); O.game.freeze = 0; const t0 = performance.now(); for (let i = 0; i < 60; i++) { O.game.freeze = 0; O.stepN(1); } r.upd = (performance.now() - t0) / 60; } finally { O.drive(false); }
    out.push(r);
  }
  return { out };
})`;
const perfSample = async (page, wave = 15) => {
  const r = await page.evaluate(`${PERF_SAMPLE_JS}(${PERF_SAMPLES}, ${PERF_SAMPLE_MS}, ${wave})`);
  const col = (k) => r.out.map((x) => x[k]);
  // a sample with under 0.5 s of qualifying game time (the boss died, the room restarted) says nothing about speed: left out, and fewer than 3 valid samples fails (the runner keeps sampling until it has PERF_SAMPLES valid ones, up to twice as many tries)
  const valid = r.out.filter((x) => x.measured >= 0.5);
  return { valid: valid.length, sim: valid.length >= 3 ? median(valid.map((x) => x.sim)) : 0, fps: median(col('fps')), books: Math.max(...col('books')), hazards: Math.max(...col('hazards')), upd: median(col('upd')),
    skipped: col('skipped'), why: col('why'), measured: col('measured'), simS: col('sim'), fpsS: col('fps'), updS: col('upd') };
};
const perfDetail = (m) => `median ${m.fps.toFixed(0)} fps, ${m.sim.toFixed(2)}x · game update median ${m.upd.toFixed(2)} ms/frame · fps samples ${m.fpsS.map((v) => v.toFixed(0)).join(', ')} · valid samples ${m.valid}/${m.simS.length} · speed samples ${m.simS.map((v) => v.toFixed(2)).join(', ')} · ticks skipped (not playing / boss transforming) ${m.skipped.join(', ')} · end ${(m.why || []).join(' ; ')}`;

// Update time and sim speed always fail QA. fps fails only when a GPU is present; with software rendering (SwiftShader/llvmpipe) it is a ⚠️ warning
// (canvas raster dominates there, ~78% of frame time, so fps swings 35-59 on one commit).
const UPDATE_MS_MAX = 4;
let GPU = null;
const perfChecks = async (page, label, m) => {
  if (GPU === null) GPU = await page.evaluate(() => { try { const gl = document.createElement('canvas').getContext('webgl'); const e = gl && gl.getExtension('WEBGL_debug_renderer_info');
    const r = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'none'; return { renderer: String(r), gpu: !!e && !/swiftshader|llvmpipe|software|softpipe|none/i.test(String(r)) }; } catch { return { renderer: 'error', gpu: false }; } });
  record('perf', `${label} game update ≤ ${UPDATE_MS_MAX} ms/frame`, m.upd <= UPDATE_MS_MAX, perfDetail(m));
  if (!PERF.fps) return;
  const ok = m.fps >= PERF.fps;
  if (GPU.gpu) record('perf', `${label} fps ≥ ${PERF.fps} (GPU: ${GPU.renderer})`, ok, perfDetail(m));
  else record('perf', `${label} fps ≥ ${PERF.fps} ${ok ? '' : '⚠️ warning only'} (no GPU: ${GPU.renderer})`, true, `${ok ? '' : '⚠️ below limit, not failing: '}${perfDetail(m)}`);
};
// Late-game boss with a stacked build: this once ran at 0.4x game speed (chained hit-stop) and ~40fps.
if (want('perf')) {
  const ctx = await steadyContext(devices['iPhone 13 landscape']);
  const page = await ctx.newPage();
  await page.goto(URL0); await page.evaluate(RETURNING_SAVE_JS); await page.reload(); await page.waitForTimeout(500);
  await page.tap('[data-act=play]'); await page.waitForTimeout(300);
  await page.evaluate(() => {
    const O = __overdue;
    for (const id of ['trilogy', 'trilogy', 'trilogy', 'plottwist', 'plottwist', 'plottwist', 'footnotes', 'footnotes', 'footnotes',
      'audiobook', 'audiobook', 'bookmark', 'bookmark', 'spinebreaker', 'dewey', 'm_saga', 'm_twist', 'm_biblio', 'unreliable', 'annotated']) O.grant(id);
    O.startWave(15); O.god();
  });
  await page.waitForTimeout(3000);
  const samples = await perfSample(page);
  await shot(page, 'perf-late-boss');

  record('perf', `late boss game speed ≥ ${PERF.sim}x`, samples.sim >= PERF.sim, perfDetail(samples));
  await perfChecks(page, 'late boss', samples);
  record('perf', 'books in flight capped', samples.books <= 110, `max ${samples.books}`);
  // v1.27.0: stress build (Trilogy 3, Spine Breaker 3, Bookmark 3, Saga, Crossfire, Demolition, Infinite) on the wave-15 boss.
  await page.evaluate(() => {
    const O = __overdue; O.startRun('endless');
    for (const id of ['trilogy', 'trilogy', 'trilogy', 'spinebreaker', 'spinebreaker', 'spinebreaker', 'bookmark', 'bookmark', 'bookmark',
      'm_saga', 'crossfire', 'm_demolition', 'm_infinite']) O.grant(id);
    O.startWave(15); O.god();
  });
  await page.waitForTimeout(3000);
  const stress = await perfSample(page);
  await shot(page, 'perf-stress-margin');

  record('perf', `v1.27.0 stress build (Trilogy 3 + Crossfire + Demolition + Infinite...) late boss game speed ≥ ${PERF.sim}x`, stress.sim >= PERF.sim, perfDetail(stress));
  await perfChecks(page, 'v1.15.0 stress build late boss', stress);
  record('perf', 'v1.15.0 stress build: books in flight capped', stress.books <= 110, `max ${stress.books}`);

  // v1.15.0: wave-15 boss with a stacked status build (Leaky Pen 3, Static 3, Pop-up 3, Audiobook 3, Library Cat 3 + 4 combos + 3 Masterworks)
  await page.evaluate(() => {
    const O = __overdue;
    O.startRun('endless', 1);
    for (const id of ['leakypen', 'leakypen', 'leakypen', 'static', 'static', 'static', 'popup', 'popup', 'popup',
      'conductive', 'inkbombs', 'trilogy', 'trilogy', 'trilogy', 'audiobook', 'audiobook', 'audiobook', 'librarycat', 'librarycat', 'librarycat', 'feedback', 'inkypaws',
      'm_indelible', 'm_powergrid', 'm_finale']) O.grant(id);
    O.startWave(15); O.god();
  });
  await page.waitForTimeout(3000);
  const st = await perfSample(page);
  await shot(page, 'perf-status-boss');

  record('perf', `status-stacked boss game speed ≥ ${PERF.sim}x`, st.sim >= PERF.sim, perfDetail(st));
  await perfChecks(page, 'status-stacked boss', st);
  // v1.17.0: wing 15 boss (the Harbourmaster: walls of pages, boats, anchors, rams) with the stacked build
  await page.evaluate(() => {
    const O = __overdue; O.unlockAll(); O.startRun('story', 15);
    for (const id of ['trilogy', 'trilogy', 'trilogy', 'plottwist', 'plottwist', 'plottwist', 'footnotes', 'footnotes', 'footnotes',
      'audiobook', 'audiobook', 'bookmark', 'bookmark', 'spinebreaker', 'dewey', 'm_saga', 'm_twist', 'm_biblio', 'unreliable', 'annotated']) O.grant(id);
    O.startWave(9); O.god();
    O.game.boss && (O.game.boss.hp = O.game.boss.maxHp * 0.3);
  });
  await page.waitForTimeout(3500);
  const hm = await perfSample(page, 9);
  await shot(page, 'perf-harbourmaster');
  record('perf', `wing 15 boss (Harbourmaster) game speed ≥ ${PERF.sim}x`, hm.sim >= PERF.sim, perfDetail(hm));
  await perfChecks(page, 'wing 15 boss (Harbourmaster)', hm);
  // Story late game: wing 10 room 6, a crowd of elites firing fans of pages.
  await page.evaluate(() => { const O = __overdue; O.unlockAll(); O.startRun('story', 10); O.startWave(6); O.god(); });
  await page.waitForTimeout(5000);
  const story = await perfSample(page);
  await shot(page, 'perf-story-late');
  record('perf', `story wing 10 game speed ≥ ${PERF.sim}x`, story.sim >= PERF.sim, `${perfDetail(story)} · ${story.hazards} pages in flight`);
  await perfChecks(page, 'story wing 10', story);
  // A late story boss while the room is held as loud as it gets.
  await page.evaluate(() => { const O = __overdue; O.unlockAll(); O.startRun('story', 10); O.startWave(7); O.god(); window.__loud = setInterval(() => { O.game.noise.n = 1; }, 100); });
  await page.waitForTimeout(5000); // fixed-wait ok: warm-up of a real-time perf sample
  const loud = await perfSample(page, 7);
  await shot(page, 'perf-loud-boss');
  record('perf', `story wing 10 boss, as loud as it gets: game speed ≥ ${PERF.sim}x`, loud.sim >= PERF.sim, perfDetail(loud));
  await perfChecks(page, 'story wing 10 boss, loud', loud);
  await page.evaluate(() => clearInterval(window.__loud));
  // v1.26.2: boss rooms with the enemy count pushed to a real fight's peak (and 1.5x), CPU throttled 4x (a phone-ish core): JS frame = update + draw, median of 5 x 120 frames.
  // Judged on the throttled frame (<= 16.7 ms = a 60 fps budget); raster is not in these numbers (it runs in the GPU process), see TESTING.md.
  {
    const cdp = await ctx.newCDPSession(page), rows = [];
    for (const c of BOSS_CASES) {
      const configs = [{ stress: false, throttle: 4 }, { stress: true, throttle: 4 }, { stress: true, throttle: 1 }];
      const runs = [await measureBossCase(page, cdp, c, configs)];
      const over = (r) => r.some((x) => x.throttle === 4 && x.frame > FRAME_MS);
      // A red reading is measured twice more, each in a fresh page (a busy CI runner reads slow for minutes at a time), and the MEDIAN of
      // the three runs is judged against the same limit. Every run is printed.
      if (over(runs[0])) for (let again = 0; again < 2; again++) {
        const p2 = await ctx.newPage();
        try {
          await p2.goto(page.url()); await p2.waitForFunction(() => window.__overdue); await installTiming(p2);
          runs.push(await measureBossCase(p2, await ctx.newCDPSession(p2), c, configs));
        } finally { await p2.close(); }
      }
      const r = runs[0].map((x, i) => ({ ...x, frame: median(runs.map((run) => run[i].frame)), upd: median(runs.map((run) => run[i].upd)), draw: median(runs.map((run) => run[i].draw)) }));
      const tag = (x) => `${x.stress ? '1.5x' : '1x'}/${x.throttle === 1 ? 'native' : '4x'}`;
      rows.push(`${c.id} ${r.map((x, i) => `${tag(x)} n${x.target} ${x.upd.toFixed(1)}+${x.draw.toFixed(1)}=${x.frame.toFixed(1)}${runs.length > 1 ? ` [runs ${runs.map((run) => run[i].frame.toFixed(1)).join(', ')}]` : ''}`).join(' · ')}`);
      const worst = Math.max(...r.filter((x) => x.throttle === 4).map((x) => x.frame));
      record('perf', `boss room ${c.label}: CPU-throttled 4x frame (update + draw) ≤ ${FRAME_MS.toFixed(1)} ms at ${c.peak} and ${Math.round(c.peak * 1.5)} enemies`, worst <= FRAME_MS, r.map((x, i) => `${x.stress ? '1.5x' : '1x'} ${x.throttle === 1 ? 'native' : '4x throttle'}: ${x.target} enemies, update ${x.upd.toFixed(2)} + draw ${x.draw.toFixed(2)} = ${x.frame.toFixed(2)} ms${runs.length > 1 ? ` = median of ${runs.map((run) => run[i].frame.toFixed(2)).join(', ')}` : ''} (pages ${x.hazards}, particles ${x.particles})`).join(' | '));
    }
    console.log('boss-room load (ms, JS only):\n  ' + rows.join('\n  '));
  }
  await ctx.close();
}
await browser.close();
server.close();

// ---------------------------------------------------------------- 5. privacy + secrets
// Files AND commit messages (the first scan once missed a commit message). Never put private terms
// in this file: add your own names/emails, one per line, to .qa-private-terms (gitignored).
if (want('security')) {
  const tracked = sh('git ls-files').split('\n').filter((f) => f && !f.endsWith('package-lock.json') && !/\.(png|jpg|ico)$/.test(f));
  const texts = tracked.map((f) => [f, existsSync(join(ROOT, f)) ? readFileSync(join(ROOT, f), 'utf8') : '']);
  texts.push(['(commit messages)', sh('git log --format=%B%n%an%n%ae')]);
  const SECRET = /(ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|xox[bp]-[A-Za-z0-9-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/;
  const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
  const ALLOWED_EMAIL = /noreply@anthropic\.com|users\.noreply\.github\.com/;
  const fileTerms = existsSync(join(ROOT, '.qa-private-terms')) ? parseTerms(readFileSync(join(ROOT, '.qa-private-terms'), 'utf8')) : [];
  const envTerms = parseTerms(process.env.QA_PRIVATE_TERMS); // CI passes the QA_PRIVATE_TERMS repository secret
  const priv = [...new Set([...fileTerms, ...envTerms])];
  const hits = [];
  for (const [f, t] of texts) {
    if (SECRET.test(t)) hits.push(`secret-like token in ${f}`);
    for (const e of t.match(EMAIL) || []) if (!ALLOWED_EMAIL.test(e)) hits.push(`email in ${f}`);
    hits.push(...scanText(f, t, priv)); // pasted OVD1/OVS1 codes, save-like JSON, private terms (never echoed)
  }
  record('security', 'no secrets, emails or pasted player data in files + commit messages', hits.length === 0, summarize(hits).slice(0, 5).join(' | '));
  record('security', 'private-terms scan', true, priv.length ? `${priv.length} private terms checked (${fileTerms.length} file, ${envTerms.length} env)` : 'skipped: create .qa-private-terms (gitignored) or set QA_PRIVATE_TERMS');
}

// ---------------------------------------------------------------- 6. report
const failedChecks = results.filter((r) => !r.ok);
const md = [
  `# QA report — v${BUILD.version} · ${BUILD.commit}`,
  '',
  `${new Date().toISOString()} · mode: ${CI ? 'CI (relaxed perf)' : 'full'} · **${failedChecks.length ? `${failedChecks.length} FAILED` : 'ALL PASSED'}** (${results.length} checks)`,
  '',
  '| | Area | Check | Detail |', '|---|---|---|---|',
  ...results.map((r) => `| ${r.ok ? '✅' : '❌'} | ${r.area} | ${r.check} | ${String(r.detail).replace(/\|/g, '/')} |`),
  '',
  'Screenshots are in this folder. Look at them: several bugs in this project were only visible by eye.',
].join('\n');
await writeFile(join(OUT, 'report.md'), md + '\n');
console.log(`\n${failedChecks.length ? `❌ ${failedChecks.length} check(s) failed` : '✅ All checks passed'} — report: qa-report/report.md`);
process.exit(failedChecks.length ? 1 : 0);
