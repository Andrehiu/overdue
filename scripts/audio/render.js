// Runs in a browser page (bundled by music-check.mjs): renders the soundtrack with OfflineAudioContext through the game's own sound graph, and measures it.
import { SoundEngine } from '../../src/audio.js';
import { FINISH, THEMES, eventsAt, finishOf, secondsPerStep, stepsOf } from '../../src/music.js';
const RATE = 48000;

/** One pass of a theme (or of today's music: book null, level = its intensity). Returns the left channel. */
async function render(book, level, { written = 1, finish = false, secs = 0 } = {}) {
  const th = book && THEMES[book], sd = th ? secondsPerStep(th, level) : 60 / 116 / 4, steps = finish ? 0 : secs ? Math.ceil(secs / sd) : th ? stepsOf(th) : 256;
  const len = finish ? FINISH + 0.3 : steps * sd + 0.2, c = new OfflineAudioContext(1, Math.ceil(len * RATE), RATE), e = new SoundEngine();
  e.theme = th || null; e.build(c); e.intensity = level; let voices = 0;
  if (finish) for (const v of finishOf(th)) { e.voice(v, 0.03); voices++; }
  for (let s = 0; s < steps; s++) { if (th) for (const v of eventsAt(th, s, level, sd, written)) { e.voice(v, s * sd); voices++; } else e.playStep(s % 64, s * sd, sd); }
  const t = performance.now(), buf = await c.startRendering();
  return { x: buf.getChannelData(0), secs: len, ms: performance.now() - t, voices };
}

function biquad(x, [b0, b1, b2, a1, a2]) {
  const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
  return y;
}
const highpass = (f) => { const w = (2 * Math.PI * f) / RATE, a = Math.sin(w) / Math.SQRT2, c = Math.cos(w), n = 1 + a; return [(1 + c) / 2 / n, -(1 + c) / n, (1 + c) / 2 / n, (-2 * c) / n, (1 - a) / n]; };
/** Integrated loudness, ITU-R BS.1770 (K-weighting, 400 ms blocks, both gates), so long silences don't count as "quiet". */
function lufs(x) {
  const k = biquad(biquad(x, [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585]), [1, -2, 1, -1.99004745483398, 0.99007225036621]);
  const n = RATE * 0.4, p = [];
  for (let i = 0; i + n <= k.length; i += n / 4) { let s = 0; for (let j = i; j < i + n; j++) s += k[j] * k[j]; p.push(s / n); }
  const db = (v) => -0.691 + 10 * Math.log10(v + 1e-12), mean = (l) => l.reduce((a, b) => a + b, 0) / (l.length || 1);
  const a = p.filter((v) => db(v) > -70), g = db(mean(a)) - 10;
  return db(mean(a.filter((v) => db(v) > g)));
}
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; } }
  for (let l = 2; l <= n; l <<= 1) for (let i = 0; i < n; i += l) for (let k = 0; k < l / 2; k++) {
    const a = (-2 * Math.PI * k) / l, c = Math.cos(a), s = Math.sin(a), p = i + k, q = p + l / 2, r = re[q] * c - im[q] * s, m = re[q] * s + im[q] * c;
    re[q] = re[p] - r; im[q] = im[p] - m; re[p] += r; im[p] += m;
  }
}
const N = 4096;
function spectrum(x, at) { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = (x[at + i] || 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)); fft(re, im); return Float64Array.from({ length: N / 2 }, (_, i) => re[i] ** 2 + im[i] ** 2); }
const BANDS = [40, 160, 320, 640, 1280, 2560, 5120, 16000];

function measure({ x, secs, ms, voices }) {
  let peak = 0, quiet = 0, worst = 0, sounding = 0; const w = RATE / 50;
  for (let i = 0; i + w <= x.length; i += w) { let p = 0; for (let j = i; j < i + w; j++) p = Math.max(p, Math.abs(x[j])); peak = Math.max(peak, p); if (p < 0.001) worst = Math.max(worst, ++quiet); else { quiet = 0; sounding++; } }
  const sum = new Float64Array(N / 2), hops = 160; for (let k = 0; k < hops; k++) spectrum(x, Math.floor((k / hops) * (x.length - N))).forEach((v, i) => { sum[i] += v; });
  const all = sum.reduce((a, b) => a + b, 0), hz = RATE / N;
  const bands = BANDS.slice(1).map((f, i) => Math.round((100 * sum.slice(Math.round(BANDS[i] / hz), Math.round(f / hz)).reduce((a, b) => a + b, 0)) / all));
  const phone = lufs(biquad(biquad(x, highpass(300)), highpass(300)));   // a phone's speaker gives little below 300 Hz
  return { lufs: lufs(x), phone, peak, silence: worst / 50, sounding: (sounding * w) / x.length, bands, secs, voices, load: ms / 1000 / secs };
}
function picture(x, w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), im = g.createImageData(w, h);
  for (let i = 0; i < w; i++) { const s = spectrum(x, Math.floor((i / w) * (x.length - N))); for (let j = 0; j < h; j++) { const f = 50 * 200 ** (1 - j / h), v = Math.max(0, Math.min(1, (10 * Math.log10(s[Math.round(f / (RATE / N))] + 1e-9) + 40) / 80)), o = (j * w + i) * 4; im.data[o] = 255 * Math.min(1, v * 1.6); im.data[o + 1] = 255 * v ** 2; im.data[o + 2] = 90 * (1 - v) * v * 4; im.data[o + 3] = 255; } }
  g.putImageData(im, 0, 0); return cv;
}
const kept = {};
window.audioCheck = {
  THEMES,
  async run(book, level, o) { const r = await render(book, level, o); kept[`${book || 'today'} ${level}${o?.finish ? ' finish' : ''}${o?.written != null ? ` w${o.written}` : ''}`] = r.x; return measure(r); },
  sheet() { document.body.style.cssText = 'margin:0;background:#111;color:#fff;font:12px sans-serif;display:grid;grid-template-columns:repeat(3,400px);gap:6px'; for (const [k, x] of Object.entries(kept)) { const d = document.createElement('div'); d.append(k, document.createElement('br'), picture(x, 400, 110)); document.body.append(d); } },
  /** Main-thread cost of the scheduler itself, on a live context: ms per frame at 60 frames a second. */
  async cost(book, level) {
    const c = new OfflineAudioContext(1, RATE * 60, RATE), e = new SoundEngine(), th = THEMES[book]; e.theme = th || null; e.build(c); e.intensity = level;
    const sd = th ? secondsPerStep(th, level) : 60 / 116 / 4, n = Math.floor(30 / sd), t = performance.now();
    for (let s = 0; s < n; s++) { if (th) for (const v of eventsAt(th, s, level, sd, 1)) e.voice(v, s * sd); else e.playStep(s % 64, s * sd, sd); }
    return (performance.now() - t) / (n * sd * 60);
  },
};
