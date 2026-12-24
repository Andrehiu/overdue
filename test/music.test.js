// Each book's own music (src/music.js) and the scheduler that plays it (src/audio.js), on a stand-in audio clock.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BOOKS } from '../src/books.js';
import { SoundEngine } from '../src/audio.js';
import { FINISH, LEVEL, THEMES, chordOf, eventsAt, finishOf, levelFor, midiHz, noteOf, readBar, secondsPerStep, stepsOf, themeOf, writtenAt } from '../src/music.js';

const LEVELS = Object.values(LEVEL), all = Object.entries(THEMES);
const pitch = (n) => ((n % 12) + 12) % 12;

function param() { return { value: 1, setValueAtTime() {}, setTargetAtTime() {}, exponentialRampToValueAtTime() {}, setValueCurveAtTime() {}, cancelScheduledValues() {} }; }
function fakeContext() {
  const node = () => new Proxy({ connect() {}, disconnect() {}, start() {}, stop() {} }, { get(t, k) { return k in t ? t[k] : (t[k] = param()); } });
  return { currentTime: 0, state: 'running', sampleRate: 100, destination: {}, createGain: node, createBiquadFilter: node, createDynamicsCompressor: node, createOscillator: node, createBufferSource: node, createBuffer: () => ({ getChannelData: () => new Float32Array(100) }) };
}
/** An engine whose notes are written down instead of played: { at (clock time), dur }. */
function engine(book, intensity, written = 1) {
  const e = new SoundEngine(), notes = [];
  const note = (o) => notes.push({ at: e.ctx.currentTime + (o.at || 0), dur: o.dur, f: o.f, vol: o.vol, dest: o.dest });
  e.tone = note; e.noise = note; e.setTheme(book, written); e.build(fakeContext()); e.setIntensity(intensity); e.nextTime = 0.1; e.bpm = 116;
  return { e, notes };
}
const peakVoices = (notes) => { let n = 0, top = 0; for (const [, d] of notes.flatMap((v) => [[v.at, 1], [v.at + v.dur + 0.02, -1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1])) top = Math.max(top, n += d); return top; };

test('music: every book but the Night Shift has a theme of its own; nothing else has one', () => {
  assert.deepEqual(Object.keys(THEMES), BOOKS.map((b) => b.id).slice(1));
  for (const id of ['nightshift', null, undefined, 'constructor']) assert.equal(themeOf(id), null);
  for (const pick of [(t) => t.key, (t) => t.bpm[0], (t) => t.form.join()]) assert.equal(new Set(all.map(([, t]) => pick(t))).size, all.length, 'key, tempo and chords differ from book to book');
});

test('music: every note is in its key', () => {
  for (const [id, th] of all) for (const level of LEVELS) for (let s = 0; s < stepsOf(th); s++) for (const e of eventsAt(th, s, level, 0.1)) {
    assert.ok(e.dur > 0 && e.vol > 0 && e.vol < 0.6 && e.at >= 0 && e.attack < e.dur, `${id} ${e.by}`);
    if (e.midi === null) continue;
    assert.ok(th.scale.includes(pitch(e.midi - th.key)) || (e.by === 'bell' && th.scale.includes(pitch(e.midi - 19 - th.key))), `${id} step ${s}: ${e.by} plays ${e.midi}`);
    assert.ok(Math.abs(e.f - midiHz(e.midi)) < 1e-6 && e.f > 30 && e.f < 7000, `${id} ${e.by} ${e.f} Hz`);
  }
});

test('music: a held note of the tune never sits a semitone from the chord under it', () => {
  for (const [id, th] of all) for (const L of th.layers) if (L.line) for (let b = 0; b < th.bars; b++) {
    if (L.bars && L.bars[b % L.bars.length] !== 'x') continue;
    const chord = [0, 2, 4].map((d) => pitch(noteOf(th, chordOf(th, b) + d)));
    for (const [at, d, n] of readBar(L.line[b % L.line.length])) if (n >= 6 || (n >= 4 && at % 8 === 0)) {
      const p = pitch(noteOf(th, d));
      assert.ok(chord.includes(p) || !chord.some((q) => [1, 11].includes(pitch(p - q))), `${id} ${L.i} bar ${b}: degree ${d}`);
    }
  }
});

test('music: tunes fill their bars, masks and chords fit the length, and nothing repeats inside 16 bars', () => {
  for (const [id, th] of all) {
    assert.ok(th.bars >= 16 && th.bars % th.form.length === 0, `${id} chords`);
    for (const L of th.layers) {
      if (L.bars) assert.equal(th.bars % L.bars.length, 0, `${id} ${L.i} mask`);
      for (const bar of L.line || []) assert.equal(bar.split(' ').reduce((a, t) => a + Number(t.split(':')[1]), 0), 16, `${id} ${L.i} "${bar}"`);
      if (L.line) assert.equal(th.bars % L.line.length, 0, `${id} ${L.i} tune`);
    }
    for (const level of LEVELS.filter((l) => l >= 1)) {
      const bars = Array.from({ length: th.bars }, (_, b) => JSON.stringify(Array.from({ length: 16 }, (_, s) => eventsAt(th, b * 16 + s, level, 0.1).map((e) => [e.by, e.midi]))));
      for (let p = 1; p < 16; p++) assert.ok(bars.some((b, i) => b !== bars[(i + p) % th.bars]), `${id} at ${level} repeats after ${p} bars`);
    }
  }
});

test('music: louder rooms add instruments, the boss is faster', () => {
  for (const [id, th] of all) {
    const count = (level) => { let n = 0; for (let s = 0; s < stepsOf(th); s++) n += eventsAt(th, s, level, 0.1).length; return n; };
    const [, calm, murmur, loud, boss] = LEVELS.map(count);
    assert.ok(calm < murmur && murmur < loud && loud < boss, `${id}: ${calm} ${murmur} ${loud} ${boss}`);
    assert.ok(secondsPerStep(th, LEVEL.boss) < secondsPerStep(th, LEVEL.calm) * 0.86, id);
  }
});

test('music: levels follow the noise, without flicker', () => {
  assert.equal(levelFor(0, 1), LEVEL.low); assert.equal(levelFor(2, 0), LEVEL.boss);
  assert.deepEqual([0, 0.31, 0.61].map((n) => levelFor(1, n)), [LEVEL.calm, LEVEL.murmur, LEVEL.loud]);
  assert.equal(levelFor(1, 0.55, LEVEL.loud), LEVEL.loud); assert.equal(levelFor(1, 0.55, LEVEL.calm), LEVEL.murmur);
  assert.equal(levelFor(1, 0.25, LEVEL.murmur), LEVEL.murmur); assert.equal(levelFor(1, 0.1, LEVEL.loud), LEVEL.calm);
});

test('music: The Unwritten gains instruments chapter by chapter, and never starts empty', () => {
  const th = THEMES.unwritten, kinds = (w) => new Set(Array.from({ length: stepsOf(th) }, (_, s) => eventsAt(th, s, LEVEL.loud, 0.1, w).map((e) => e.by)).flat()).size;
  const by = [1, 2, 3, 4, 5].map((c) => kinds(writtenAt(c, 5, 5)));
  assert.ok(kinds(writtenAt(1, 1, 6)) >= 2); assert.ok(by.every((n, i) => !i || n >= by[i - 1]) && by[4] > by[0] + 2, by.join());
  assert.equal(writtenAt(5, 6, 6), 1); assert.equal(writtenAt(null, 1, 5), 1);
});

test('music: at most 3 more voices at once than today, room for room and boss for boss', () => {
  const play = (book, intensity, noise) => { const { e, notes } = engine(book, intensity); e.setNoise(noise); for (let t = 0; t < 100; t += 0.05) { e.ctx.currentTime = t; e.schedule(); } return peakVoices(notes); };
  const room = play(null, 1, 0), boss = play(null, 2, 0);
  for (const [id] of all) {
    assert.ok(play(id, 1, 0) <= room + 3, `${id} calm`);
    assert.ok(play(id, 1, 1) <= boss + 3, `${id} loud`);
    assert.ok(play(id, 2, 0) <= boss + 3, `${id} boss`);
  }
});

test('music: the scheduler plays every step once, on the beat, with an uneven timer', () => {
  for (const [id, th] of all) {
    const { e } = engine(id, 1), sd = secondsPerStep(th, 1), seen = [];
    e.voice = (v, at) => { if (at > 0) seen.push(Math.round((e.ctx.currentTime + at - 0.1) / sd * 1e4) / 1e4); };
    for (let t = 0, k = 0; t < 30; t += [0.025, 0.06, 0.017, 0.1][k++ % 4]) { e.ctx.currentTime = t; e.schedule(); }
    const want = []; for (let s = 0; s < Math.floor(29 / sd); s++) for (const v of eventsAt(th, s, 1, sd)) want.push(s);
    assert.deepEqual(seen.slice(0, want.length), want, id);
  }
});

test('music: after a long sleep the missed steps are skipped, not crammed in', () => {
  const { e, notes } = engine('western', 1); e.schedule(); notes.length = 0;
  e.ctx.currentTime = 20; e.schedule();
  assert.ok(notes.length < 12 && notes.every((n) => n.at >= 20));
});

test('music: a cleared room ends within 2 seconds, then the loop starts on a fresh bar', () => {
  for (const [id, th] of all) {
    for (const v of finishOf(th)) { assert.ok(v.at + v.dur <= FINISH + 1e-9 && v.attack < v.dur, id); assert.ok(th.scale.includes(pitch(v.midi - th.key)) || v.by === 'bell', id); }
    const { e, notes } = engine(id, 1);
    for (let t = 0; t < 5; t += 0.025) { e.ctx.currentTime = t; e.schedule(); }
    const now = e.ctx.currentTime; notes.length = 0;
    assert.equal(e.finish(), true); const n = notes.length;
    for (let t = now; t < now + 1.8; t += 0.025) { e.ctx.currentTime = t; e.schedule(); }
    assert.equal(notes.length, n, `${id}: nothing over the finish`); assert.equal(e.step % 16, 0, id);
    e.ctx.currentTime = now + 2; e.schedule(); assert.ok(e.step % 16 > 0 && notes.length >= n, id);
  }
});

test('music: the Night Shift, endless and the title still play today\'s music, and get no finish or dips', () => {
  for (const book of ['nightshift', null]) {
    const { e } = engine(book, 1), calls = [];
    e.playStep = (s) => calls.push(s); e.dip = () => assert.fail('dipped');
    for (let t = 0; t < 3; t += 0.025) { e.ctx.currentTime = t; e.schedule(); }
    e.play('shhh');
    assert.deepEqual(calls.slice(0, 5), [0, 1, 2, 3, 4]); assert.equal(e.finish(), false);
  }
});

test('music: SHHH! drops a theme, and a small dip can\'t soften it', () => {
  const { e } = engine('sunken', 1), dips = [];
  e.duck.gain.setTargetAtTime = (v) => dips.push(v);
  e.play('spawn'); e.play('shhh'); e.play('spawn');
  assert.deepEqual(dips, [0.45, 1, 0.08, 1]);
});

test("music: one piece at a time: today's music is shut off while a book's theme plays, long chords and all", () => {
  const { e, notes } = engine(null, 1), to = [];
  assert.equal(e.plain.gain.value, 1);
  e.plain.gain.setTargetAtTime = (v) => to.push(v);
  e.playStep(0, 0, 0.1);
  assert.ok(notes.length && notes.every((n) => n.dest === e.plain));
  e.setTheme('western'); assert.deepEqual(to, [0]);
  e.setTheme(null); assert.deepEqual(to, [0, 1]);
  assert.equal(engine('western', 1).e.plain.gain.value, 0, 'sound that starts inside a book');
});

/** A filter frequency that keeps its plan, as Web Audio does: cancelScheduledValues(t) drops what starts at t or later. */
function plannedParam(clock) {
  let base = 1, plan = [];
  return { get value() { return base; }, set value(v) { base = v; plan = []; },
    setTargetAtTime(v, at) { plan.push({ v, at }); plan.sort((a, b) => a.at - b.at); },
    cancelScheduledValues(t) { const gone = plan.filter((p) => p.at >= t); plan = plan.filter((p) => p.at < t); if (gone.some((p) => p.at === clock.currentTime) && !plan.length) return; },
    settled(t) { return plan.filter((p) => p.at <= t).at(-1)?.v ?? base; } };
}
test('music: the muffle ends where the last setMuffled left it, in every order of theme, muffle and room finish', () => {
  const ops = { quiet: (e) => e.setMuffled(true), loud: (e) => e.setMuffled(false), title: (e) => e.setTheme(null), western: (e) => e.setTheme('western'), horror: (e) => e.setTheme('horror'), finish: (e) => e.finish(), wait: (e) => { e.ctx.currentTime += 1; }, long: (e) => { e.ctx.currentTime += FINISH + 1; } };
  const names = Object.keys(ops); let runs = 0;
  const go = (seq) => {
    const { e } = engine('western', 1); e.muffle.frequency = plannedParam(e.ctx); e.setMuffled(false);
    let want = 18000;
    for (const n of seq) { ops[n](e); if (n === 'quiet') want = 700; if (n === 'loud') want = 18000; }
    assert.equal(e.muffle.frequency.settled(e.ctx.currentTime + 10), want, seq.join(' > ')); runs++;
  };
  const deep = (seq) => { if (seq.length) go(seq); if (seq.length < 5) for (const n of names) deep([...seq, n]); };
  deep([]);
  assert.ok(runs > 30000);
  go(['western', 'finish', 'quiet', 'loud', 'title']);   // clear a room, Pause, Quit to title
});

test('music: a sound longer than the 1 s noise buffer goes round instead of stopping (the wash of the Sunken Stacks is 2.4 s)', () => {
  const e = new SoundEngine(), ctx = fakeContext(), made = []; e.build(ctx);
  const make = ctx.createBufferSource; ctx.createBufferSource = () => { const s = make(); made.push(s); return s; };
  const wash = eventsAt(THEMES.sunken, 16, LEVELS[0], 0.13).concat(...Array.from({ length: stepsOf(THEMES.sunken) }, (_, i) => LEVELS.flatMap((l) => eventsAt(THEMES.sunken, i, l, 0.13)))).find((v) => v.noise && v.dur > 1);
  assert.ok(wash, 'the wash is there');
  e.noise({ type: wash.noise, f: wash.f, f2: wash.f2, q: wash.q, dur: wash.dur, vol: wash.vol, attack: wash.attack });
  assert.equal(made.length, 1); assert.equal(made[0].loop, true);
});
