// Each book's own music (books 2 to 7) as pure data: keys, chords, tunes, instruments, and which of them play when. No Web Audio here; src/audio.js plays it.
// The Night Shift, endless and the title have no theme here: they keep playStep() in audio.js.
//
// HOW A THEME READS
//   key     midi note of the home note · scale = semitones above it · a note is a scale degree (0 = home, 7 = an octave up), so nothing can be out of key
//   bars    length before it repeats (16 at least) · form = the chord of each bar, as a degree (the boss keeps them: the same tune, faster and heavier)
//   bpm     [room, boss] · tone = low-pass over the whole theme in Hz (the muffled book) · thin = how much louder it plays while few instruments are there · gain = [dying, calm, loud, boss], set by scripts/audio/music-check.mjs
//   layers  { i: instrument, from, to: levels it plays at, w: how much of the book must be written, oct, bars: 'x.' mask, and hits or line }
//     hits  [step, degree, length in steps, volume] repeated every `every` steps, degrees above the bar's chord (or above home with home: true)
//     line  one string a bar, "degree:length" or "r:length" for a rest, degrees above home; each bar adds up to 16 steps
//   end     the 2 s finish when a room is cleared: [second, degree, seconds, volume], played by the instrument `endBy` at `endVol`
// LEVELS: 0 dying · 1 calm · 1.5 murmur · 2 loud (Rowdy) · 3 boss.

export const LEVEL = { low: 0, calm: 1, murmur: 1.5, loud: 2, boss: 3 };
export const FINISH = 2;   // seconds
const MINOR = [0, 2, 3, 5, 7, 8, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10], HARMONIC = [0, 2, 3, 5, 7, 8, 11], MAJOR = [0, 2, 4, 5, 7, 9, 11];

/** Instruments: the parts one note is made of. up = semitones above the note, x = share of the note's length, secs = a fixed length, hz = a drum (no note). */
export const INSTRUMENTS = {
  pad: [{ type: 'triangle', vol: 0.05, attack: 0.3 }],
  drone: [{ type: 'triangle', vol: 0.16, attack: 0.5 }],
  horn: [{ type: 'triangle', vol: 0.13, attack: 0.09 }],
  sonar: [{ type: 'sine', vol: 0.1, attack: 0.01, secs: 1.1 }],
  swell: [{ type: 'triangle', vol: 0.21, attack: 0.06 }],
  pulse: [{ type: 'sawtooth', vol: 0.13, attack: 0.01 }],
  box: [{ type: 'sine', vol: 0.065, secs: 0.9, detune: 9 }, { type: 'sine', vol: 0.022, secs: 0.35, up: 24, detune: -14 }],
  strings: [{ type: 'sawtooth', vol: 0.045, attack: 0.05, detune: 6 }],
  whistle: [{ type: 'sine', vol: 0.08, attack: 0.05, vib: 14 }],
  pluck: [{ type: 'triangle', vol: 0.26, secs: 0.3 }],
  guitar: [{ type: 'sawtooth', vol: 0.05, secs: 0.16 }],
  marimba: [{ type: 'sine', vol: 0.11, secs: 0.32 }, { type: 'sine', vol: 0.03, secs: 0.05, up: 24 }],
  flute: [{ type: 'triangle', vol: 0.06, attack: 0.06, vib: 8 }],
  drip: [{ type: 'sine', vol: 0.06, secs: 0.09, bend: 1.5 }],
  harpsi: [{ type: 'square', vol: 0.05, secs: 0.13 }],
  bell: [{ type: 'sine', vol: 0.1, secs: 1.3 }, { type: 'sine', vol: 0.03, secs: 0.6, up: 19 }],
  piano: [{ type: 'triangle', vol: 0.15, secs: 0.7 }],
  brass: [{ type: 'sawtooth', vol: 0.055, attack: 0.03 }],
  // drums and noises
  kick: [{ type: 'sine', hz: 150, to: 40, secs: 0.18, vol: 0.45 }],
  thump: [{ type: 'sine', hz: 90, to: 38, secs: 0.24, vol: 0.4 }],
  hoof: [{ type: 'sine', hz: 420, to: 260, secs: 0.05, vol: 0.12 }],
  snare: [{ noise: 'bandpass', hz: 1800, q: 0.7, secs: 0.14, vol: 0.2 }],
  hat: [{ noise: 'highpass', hz: 7000, secs: 0.04, vol: 0.08 }],
  tick: [{ noise: 'bandpass', hz: 4200, q: 6, secs: 0.03, vol: 0.2 }],
  tock: [{ noise: 'bandpass', hz: 2400, q: 6, secs: 0.03, vol: 0.2 }],
  pencil: [{ noise: 'bandpass', hz: 3200, to: 4600, q: 2.5, secs: 0.12, vol: 0.09, attack: 0.03 }],
  wash: [{ noise: 'lowpass', hz: 300, to: 900, q: 0.6, secs: 2.4, vol: 0.1, attack: 1 }],
};

const TRIAD = [[0, 0, 16, 1], [0, 2, 16, 1], [0, 4, 16, 1]];
/** n equal hits a bar on the bar's chord root. */
const even = (n, len, vol = 1, off = 0) => Array.from({ length: n }, (_, k) => [k * (16 / n) + off, 0, len, vol]);

export const THEMES = {
  // Slow and under water: a low swell, a sonar ping with its two echoes, a far horn once it gets loud.
  sunken: {
    name: 'The Sunken Stacks', key: 38, scale: DORIAN, bars: 32, bpm: [84, 108], tone: 1500, gain: [0.92, 0.86, 0.8, 1.02],
    form: [0, 0, 6, 6, 3, 3, 0, 0, 3, 3, 2, 2, 3, 4, 0, 0],
    layers: [
      { i: 'pad', from: 0, oct: 1, hits: TRIAD },
      { i: 'wash', from: 1, to: 2, every: 64, hits: [[16, 0, 1, 1]] },
      { i: 'sonar', from: 0, home: true, oct: 3, every: 128, hits: [[0, 4, 1, 1], [3, 4, 1, 0.45], [6, 4, 1, 0.2], [64, 0, 1, 0.9], [67, 0, 1, 0.4], [70, 0, 1, 0.18], [104, 1, 1, 0.7], [107, 1, 1, 0.3]] },
      { i: 'swell', from: 1, to: 2, hits: [[0, 0, 9, 1], [10, 4, 5, 0.7]] },
      { i: 'horn', from: 1, to: 1.5, oct: 2, bars: '................xxxxxxxx........', line: ['4:12 r:4', 'r:16', '3:12 r:4', 'r:16', '5:8 4:8', '3:12 r:4', '2:8 4:8', '0:12 r:4', 'r:16', 'r:16', 'r:16', 'r:16', 'r:16', 'r:16', 'r:16', 'r:16'] },
      { i: 'pluck', from: 1.5, oct: 1, hits: [[4, 0, 3, 0.35], [7, 2, 3, 0.35], [12, 4, 3, 0.35]] },
      { i: 'thump', from: 1.5, to: 2, hits: [[0, 0, 1, 0.8], [10, 0, 1, 0.5]] },
      { i: 'horn', from: 2, oct: 2, line: ['4:8 3:4 2:4', '4:12 r:4', '3:8 1:8', '1:12 r:4', '3:6 4:2 5:8', '5:4 4:4 3:8', '2:8 4:8', '0:12 r:4', '7:8 5:8', '5:12 r:4', '6:8 4:8', '4:12 r:4', '3:8 4:4 5:4', '4:6 3:2 1:8', '0:14 r:2', 'r:16'] },
      { i: 'pulse', from: 3, hits: even(8, 1.7).map((h, k) => (k % 4 === 3 ? [h[0], 1, h[2], 0.8] : h)) },
      { i: 'kick', from: 3, hits: [[0, 0, 1, 1], [6, 0, 1, 0.7], [8, 0, 1, 1]] },
      { i: 'snare', from: 3, hits: [[4, 0, 1, 0.8], [12, 0, 1, 1]] },
    ],
    endBy: 'sonar', endVol: 0.75, end: [[0, 4, 0.5, 1], [0.3, 6, 0.5, 0.9], [0.6, 7, 0.5, 1.1], [0.95, 7, 0.5, 0.5], [1.25, 7, 0.5, 0.25]],
  },

  // A music box a little out of tune, and long silences. Loud brings a heartbeat; the boss brings the low strings.
  horror: {
    name: 'The Horror', key: 37, scale: HARMONIC, bars: 32, bpm: [76, 126], gain: [0.68, 0.78, 0.94, 0.98],
    form: [0, 0, 5, 5, 3, 3, 4, 4, 0, 0, 1, 1, 5, 4, 0, 0],
    layers: [
      { i: 'drone', from: 0, to: 2, oct: 1, bars: 'xxx...xx..xxx..x', hits: [[0, 0, 15, 1]] },
      { i: 'box', from: 0, to: 1.5, oct: 3, bars: 'xxx...xx..xxx..xxxx....x.xx.xx..', line: ['0:3 2:3 4:6 r:4', '3:3 1:3 0:10', '0:6 r:10', 'r:16', 'r:16', 'r:16', '4:3 3:3 1:10', '6:6 r:10', 'r:16', 'r:16', '3:3 1:3 5:10', '4:3 3:3 1:10', '2:6 r:10', 'r:16', 'r:16', '0:6 r:2 -3:8'] },
      { i: 'thump', from: 1.5, to: 2, hits: [[0, 0, 1, 1], [3, 0, 1, 0.6]] },
      { i: 'strings', from: 2, to: 2, oct: 1, hits: [0, 2, 4, 6, 8, 10, 12, 14].map((s, k) => [s, k % 2 ? 2 : 0, 1.8, k % 4 ? 0.7 : 1]) },
      { i: 'box', from: 2, oct: 3, line: ['0:2 2:2 4:4 2:2 4:2 7:4', '7:4 4:4 3:4 1:4', '2:2 4:2 5:4 4:2 2:2 0:4', '5:6 r:10', '3:2 5:2 7:4 5:4 3:4', '3:4 2:4 1:8', '1:2 3:2 4:4 6:4 4:4', '4:8 r:8', '7:4 6:4 7:4 4:4', '2:2 4:2 7:8 r:4', '5:4 3:4 1:8', '3:4 1:4 r:8', '2:4 5:4 7:8', '6:4 4:4 3:4 1:4', '0:12 r:4', 'r:16'] },
      { i: 'pulse', from: 3, hits: [[0, 0, 1.6, 1], [2, 0, 1.2, 0.7], [4, 0, 1.6, 1], [6, 1, 1.6, 0.9], [8, 0, 1.6, 1], [10, 0, 1.2, 0.7], [12, 2, 1.6, 1], [14, 1, 1.6, 0.9]] },
      { i: 'strings', from: 3, oct: 1, hits: [[0, 0, 15, 1.3], [0, 2, 15, 1.3], [0, 4, 15, 1.3]] },
      { i: 'kick', from: 3, hits: [[0, 0, 1, 1], [3, 0, 1, 0.6], [8, 0, 1, 1], [11, 0, 1, 0.6]] },
      { i: 'snare', from: 3, hits: [[4, 0, 1, 0.7], [12, 0, 1, 1]] },
    ],
    endBy: 'box', endVol: 1, end: [[0, 4, 0.5, 1], [0.35, 3, 0.5, 0.9], [0.75, 1, 0.5, 0.9], [1.05, 0, 0.9, 1.1]],
  },

  // A whistled tune over a plucked bass and a horse at an easy gallop.
  western: {
    name: 'The Western', key: 40, scale: DORIAN, bars: 32, bpm: [108, 138], gain: [1.2, 0.97, 0.86, 0.88],
    form: [0, 0, 6, 0, 2, 6, 0, 0, 3, 3, 0, 0, 2, 6, 0, 0],
    layers: [
      { i: 'pad', from: 0, oct: 1, hits: TRIAD },
      { i: 'pluck', from: 1, to: 2, hits: [[0, 0, 3, 1], [6, 0, 2, 0.6], [8, 4, 3, 0.9], [14, 2, 2, 0.6]] },
      { i: 'hoof', from: 1, hits: [0, 4, 8, 12].flatMap((b) => [[b, 0, 1, 1], [b + 2, 0, 1, 0.55], [b + 3, 0, 1, 0.75]]) },
      { i: 'whistle', from: 1, to: 1.5, oct: 3, bars: 'xxxxxxxx........xxxxxxxx....xxxx', line: ['4:2 7:2 4:8 r:4', 'r:16', '6:2 5:2 3:8 r:4', '4:12 r:4', '4:2 6:2 9:8 r:4', '6:4 5:4 3:8', '4:12 r:4', 'r:16', 'r:16', 'r:16', 'r:16', 'r:16', '2:4 4:4 6:8', '6:4 3:4 1:8', '0:14 r:2', 'r:16'] },
      { i: 'guitar', from: 1.5, oct: 2, hits: [[4, 0, 1, 1], [4, 2, 1, 1], [12, 2, 1, 1], [12, 4, 1, 1]] },
      { i: 'whistle', from: 2, oct: 3, line: ['4:2 7:2 4:4 3:2 4:2 2:4', '0:4 2:4 4:8', '6:2 8:2 6:4 5:2 3:2 1:4', '2:4 1:4 0:8', '4:2 6:2 8:4 9:4 8:4', '6:4 5:4 3:8', '4:2 5:2 4:4 2:4 1:4', '0:12 r:4', '3:4 5:4 7:8', '9:4 7:4 5:8', '4:2 7:2 4:4 2:8', '4:12 r:4', '2:2 4:2 6:4 9:4 6:4', '6:4 3:4 1:4 3:4', '0:14 r:2', 'r:16'] },
      { i: 'thump', from: 2, to: 2, hits: [[0, 0, 1, 0.9], [8, 0, 1, 0.7]] },
      { i: 'pulse', from: 3, hits: [0, 4, 8, 12].flatMap((b) => [[b, 0, 1.6, 1], [b + 2, 0, 0.9, 0.6], [b + 3, 0, 0.9, 0.7]]) },
      { i: 'kick', from: 3, hits: even(4, 1) },
      { i: 'snare', from: 3, hits: [[4, 0, 1, 0.9], [12, 0, 1, 1], [15, 0, 1, 0.5]] },
    ],
    endBy: 'whistle', endVol: 1, end: [[0, 4, 0.2, 1], [0.2, 7, 0.2, 1], [0.4, 4, 0.3, 1], [0.75, 3, 0.25, 0.9], [1.0, 0, 0.95, 1.1]],
  },

  // Warm and leafy: a marimba, a slow flute, and drips that never land where you expect.
  conservatory: {
    name: 'The Overgrown Conservatory', key: 41, scale: MAJOR, bars: 35, bpm: [98, 122], gain: [1.08, 0.85, 0.9, 0.95],
    form: [0, 0, 3, 3, 5, 1, 4, 4, 0, 2, 3, 3, 1, 4, 0, 0, 0, 0, 3, 3, 5, 1, 4, 4, 5, 2, 3, 3, 1, 4, 0, 0, 3, 4, 0],
    layers: [
      { i: 'pad', from: 0, oct: 1, hits: TRIAD },
      { i: 'marimba', from: 1, to: 2, oct: 2, every: 32, hits: [[0, 0, 2, 1], [3, 2, 2, 0.8], [6, 4, 2, 0.9], [10, 2, 2, 0.7], [12, 7, 2, 0.8], [16, 0, 2, 1], [19, 4, 2, 0.8], [22, 2, 2, 0.8], [27, 4, 2, 0.7]] },
      { i: 'drip', from: 0, home: true, oct: 4, every: 80, hits: [[5, 4, 1, 1], [18, 1, 1, 0.7], [37, 5, 1, 0.9], [51, 2, 1, 0.6], [53, 4, 1, 0.8], [74, 0, 1, 0.8]] },
      { i: 'swell', from: 1, to: 2, hits: [[0, 0, 7, 0.9], [8, 4, 6, 0.6]] },
      { i: 'marimba', from: 1.5, oct: 1, hits: [[2, 4, 2, 0.6], [8, 2, 2, 0.6], [14, 4, 2, 0.5]] },
      { i: 'thump', from: 1.5, to: 2, hits: [[0, 0, 1, 0.8], [8, 0, 1, 0.5]] },
      { i: 'flute', from: 2, oct: 3, line: ['4:6 5:2 4:8', '2:4 4:4 7:8', '5:6 4:2 3:8', '5:12 r:4', '7:6 6:2 5:8', '3:4 5:4 8:8', '6:6 5:2 4:8', '4:12 r:4', '4:6 5:2 7:8', '6:4 4:4 2:8', '3:6 5:2 7:8', '5:12 r:4', '3:4 4:4 5:8', '6:4 5:4 4:4 1:4', '2:8 0:8', 'r:16', '7:6 6:2 4:8', '4:4 2:4 4:8', '5:4 7:4 5:8', '3:12 r:4', '5:4 7:4 9:8', '8:6 7:2 5:8', '6:8 4:8', '1:12 r:4', '2:4 5:4 7:8', '6:6 4:2 2:8', '3:4 5:4 7:4 5:4', '3:12 r:4', '1:4 3:4 5:8', '4:4 3:4 1:8', '0:12 r:4', 'r:16', '5:4 4:4 3:8', '4:4 5:4 6:8', '7:12 r:4'] },
      { i: 'pulse', from: 3, hits: [[0, 0, 1.6, 1], [3, 0, 1.6, 0.8], [6, 0, 1.6, 0.9], [8, 4, 1.6, 0.9], [11, 0, 1.6, 0.8], [14, 2, 1.6, 0.8]] },
      { i: 'marimba', from: 3, oct: 2, hits: [0, 2, 4, 6, 8, 10, 12, 14].map((s, k) => [s, [0, 4, 2, 4, 7, 4, 2, 4][k], 2, k % 2 ? 0.6 : 0.85]) },
      { i: 'kick', from: 3, hits: [[0, 0, 1, 1], [6, 0, 1, 0.7], [8, 0, 1, 1]] },
      { i: 'snare', from: 3, hits: [[4, 0, 1, 0.8], [12, 0, 1, 1]] },
    ],
    endBy: 'marimba', endVol: 0.9, end: [[0, 0, 0.3, 1], [0.15, 2, 0.3, 1], [0.3, 4, 0.3, 1], [0.5, 5, 0.3, 1], [0.7, 7, 0.4, 1.2], [1.1, 4, 0.4, 0.7], [1.1, 7, 0.4, 1]],
  },

  // Strict ticks, and a figure of three running against the four. 24 bars, so the threes come out even.
  clockwork: {
    name: 'The Clockwork Archive', key: 43, scale: MINOR, bars: 24, bpm: [120, 144], gain: [1.14, 0.96, 0.93, 0.98],
    form: [0, 0, 0, 0, 5, 5, 2, 2, 3, 3, 0, 0, 5, 6, 0, 0, 3, 3, 5, 5, 6, 6, 0, 0],
    layers: [
      { i: 'pad', from: 0, oct: 1, hits: TRIAD },
      { i: 'tick', from: 0, every: 8, hits: [[0, 0, 1, 1]] },
      { i: 'tock', from: 0, every: 8, hits: [[4, 0, 1, 1]] },
      { i: 'harpsi', from: 1, oct: 2, every: 12, hits: [[0, 0, 1, 1], [3, 2, 1, 0.8], [6, 4, 1, 0.9], [9, 2, 1, 0.8]] },
      { i: 'pluck', from: 1, to: 2, oct: -1, hits: [[0, 0, 4, 0.9], [8, 4, 4, 0.7]] },
      { i: 'bell', from: 1, home: true, oct: 3, every: 128, hits: [[0, 0, 1, 0.9], [8, 4, 1, 0.8], [16, 2, 1, 0.8], [24, 0, 1, 0.8]] },
      { i: 'tick', from: 1.5, every: 4, hits: [[2, 0, 1, 0.5]] },
      { i: 'thump', from: 1.5, to: 2, hits: [[0, 0, 1, 0.8], [8, 0, 1, 0.8]] },
      { i: 'harpsi', from: 2, oct: 3, every: 12, hits: [[1.5, 4, 1, 0.6], [4.5, 7, 1, 0.6], [7.5, 4, 1, 0.6], [10.5, 2, 1, 0.6]] },
      { i: 'brass', from: 2, oct: 1, line: ['0:6 2:2 4:8', '3:6 2:2 0:8', '0:6 2:2 4:4 7:4', '6:12 r:4', '5:6 4:2 2:8', '2:4 4:4 0:8', '2:6 4:2 6:8', '4:12 r:4', '3:6 5:2 7:8', '7:4 5:4 3:8', '4:6 2:2 0:8', '2:12 r:4', '5:4 7:4 9:8', '8:4 6:4 3:8', '4:12 r:4', 'r:16', '7:6 5:2 3:8', '5:4 3:4 5:8', '7:4 5:4 2:8', '5:12 r:4', '6:6 3:2 1:8', '3:4 1:4 3:4 6:4', '7:12 r:4', 'r:16'] },
      { i: 'pulse', from: 3, oct: -1, hits: even(8, 1.5) },
      { i: 'kick', from: 3, hits: even(4, 1, 0.9) },
      { i: 'snare', from: 3, hits: [[4, 0, 1, 0.8], [12, 0, 1, 1]] },
    ],
    endBy: 'bell', endVol: 0.8, end: [[0, 7, 0.5, 0.9], [0.4, 4, 0.5, 0.9], [0.8, 2, 0.5, 0.9], [1.2, 0, 0.8, 1.2]],
  },

  // Starts as a pencil and one finger on a piano. Every chapter writes in another instrument, until the whole band is there.
  unwritten: {
    name: 'The Unwritten', key: 36, scale: MAJOR, bars: 32, bpm: [92, 126], gain: [1.01, 0.69, 0.76, 0.84], thin: 1.22,
    form: [0, 0, 4, 4, 5, 5, 3, 3, 0, 2, 3, 4, 5, 3, 0, 0],
    layers: [
      { i: 'pencil', from: 0, to: 2, every: 64, hits: [[0, 0, 1, 1], [3, 0, 1, 0.7], [6, 0, 1, 0.9], [22, 0, 1, 0.8], [38, 0, 1, 1], [40, 0, 1, 0.7], [58, 0, 1, 0.8]] },
      { i: 'piano', from: 1, oct: 2, line: ['4:4 2:4 4:8', '7:6 4:2 2:8', '1:4 4:4 6:8', '4:12 r:4', '5:4 4:4 2:8', '0:4 2:4 5:8', '3:4 5:4 4:4 3:4', '3:12 r:4', '4:4 7:4 9:8', '8:4 6:4 4:8', '5:6 4:2 3:8', '4:4 3:4 1:8', '2:4 4:4 5:8', '3:4 2:4 0:8', '0:12 r:4', 'r:16'] },
      { i: 'pad', from: 0, w: 0.15, oct: 2, hits: TRIAD },
      { i: 'piano', from: 1, w: 0.3, oct: 1, hits: [[0, 0, 4, 0.8], [6, 4, 4, 0.5], [8, 7, 4, 0.55]] },
      { i: 'pluck', from: 1.5, w: 0.45, oct: 1, hits: [[0, 0, 4, 0.7], [10, 0, 4, 0.5]] },
      { i: 'thump', from: 1.5, to: 2, hits: [[0, 0, 1, 0.8], [8, 0, 1, 0.6]] },
      { i: 'hat', from: 1.5, w: 0.6, hits: [[2, 0, 1, 1], [6, 0, 1, 1], [10, 0, 1, 1], [14, 0, 1, 1]] },
      { i: 'flute', from: 2, w: 0.75, oct: 2, hits: [[4, 7, 4, 0.8], [8, 9, 7, 0.8]] },
      { i: 'pencil', from: 3, hits: [[2, 0, 1, 1.2], [6, 0, 1, 1.2], [10, 0, 1, 1.2], [14, 0, 1, 1.2]] },
      { i: 'pulse', from: 3, hits: even(8, 1.7) },
      { i: 'kick', from: 3, hits: [[0, 0, 1, 1], [6, 0, 1, 0.7], [8, 0, 1, 1]] },
      { i: 'snare', from: 3, hits: [[4, 0, 1, 0.8], [12, 0, 1, 1]] },
    ],
    endBy: 'piano', endVol: 0.8, end: [[0, 2, 0.4, 0.9], [0.25, 4, 0.4, 0.9], [0.5, 5, 0.4, 0.9], [0.8, 6, 0.4, 0.9], [1.1, 7, 0.8, 1.2], [1.1, 4, 0.8, 0.7]],
  },
};

export const themeOf = (book) => (Object.hasOwn(THEMES, book || '') ? THEMES[book] : null);
export const stepsOf = (th) => th.bars * 16;
export const secondsPerStep = (th, level) => 60 / th.bpm[level >= LEVEL.boss ? 1 : 0] / 4;
export const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
/** Midi note of scale degree d (any whole number) in a theme. */
export const noteOf = (th, d) => th.key + 12 * Math.floor(d / 7) + th.scale[((d % 7) + 7) % 7];
export const chordOf = (th, bar) => th.form[bar % th.form.length];

/** The level a room plays at. Louder comes at once; quieter only once the noise is clearly down, so it can't flicker on the edge. */
export function levelFor(intensity, noise, was = 0) {
  if (intensity >= 2) return LEVEL.boss;
  if (intensity < 1) return LEVEL.low;
  if (noise >= (was === LEVEL.loud ? 0.5 : 0.6)) return LEVEL.loud;
  return noise >= (was >= LEVEL.murmur && was <= LEVEL.loud ? 0.22 : 0.3) ? LEVEL.murmur : LEVEL.calm;
}
/** How much of The Unwritten is written, 0 to 1: by chapter, then by room. A lost chapter (null) counts as all of it. */
export const writtenAt = (chapter, room, rooms) => (chapter == null ? 1 : Math.min(1, (chapter - 1 + room / rooms) / 5));

const gainAt = (th, level) => (level === LEVEL.murmur ? (th.gain[1] + th.gain[2]) / 2 : th.gain[level]);
const lines = new Map();   // a bar's text, read once: [step, degree, length]
/** "4:8 r:4 2:4" -> [[0, 4, 8], [12, 2, 4]] */
export function readBar(text) {
  let bar = lines.get(text);
  if (!bar) { let s = 0; bar = []; for (const t of text.split(' ')) { const [d, n] = t.split(':'); if (d !== 'r') bar.push([s, +d, +n]); s += +n; } lines.set(text, bar); }
  return bar;
}

/** One note as the parts src/audio.js plays. at and dur in seconds; hz2 = where the pitch slides to. */
function sound(out, name, midi, at, dur, vol) {
  for (const p of INSTRUMENTS[name]) {
    const f = p.hz || midiHz(midi + (p.up || 0)), len = p.secs || dur;
    out.push({ noise: p.noise || null, type: p.type, midi: p.hz ? null : midi + (p.up || 0), f, f2: p.to || (p.bend ? f * p.bend : null), q: p.q || 1, dur: len, vol: vol * p.vol, attack: Math.min(p.attack || 0.004, len * 0.6), detune: p.detune || 0, vib: p.vib || 0, at, by: name });
  }
}

/** Everything that starts in one step. sd = seconds a step lasts; written = 0..1, only The Unwritten's layers ask for it. */
export function eventsAt(th, step, level, sd, written = 1) {
  const out = [], total = stepsOf(th), s = ((step % total) + total) % total, bar = Math.floor(s / 16), chord = chordOf(th, bar);
  const gain = gainAt(th, level) * (th.thin ? th.thin + (1 - th.thin) * written : 1);
  for (const L of th.layers) {
    if (level < L.from || level > (L.to ?? 9) || written < (L.w || 0) || (L.bars && L.bars[bar % L.bars.length] !== 'x')) continue;
    const up = (L.oct || 0) * 7;
    if (L.line) { for (const [at, d, n] of readBar(L.line[bar % L.line.length])) if (at === s % 16) sound(out, L.i, noteOf(th, d + up), 0, n * sd * 0.96, gain); continue; }
    const here = s % (L.every || 16);
    for (const [at, d, n, v] of L.hits) if (Math.floor(at) === here) sound(out, L.i, noteOf(th, d + up + (L.home ? 0 : chord)), (at - here) * sd, n * sd * 0.96, v * gain);
  }
  return out;
}

/** The finish of a cleared room: the theme's own last phrase over its home chord. */
export function finishOf(th) {
  const out = [], up = { sonar: 21, box: 21, whistle: 21, marimba: 14, bell: 14, piano: 14 }[th.endBy] ?? 14, g = th.gain[1];
  for (const [at, d, len, v] of th.end) sound(out, th.endBy, noteOf(th, d + up), at, len, v * g * 1.2 * th.endVol);
  const last = th.end.reduce((a, e) => Math.max(a, e[0]), 0) * 0.6;
  for (const d of [0, 4, 7]) sound(out, 'pad', noteOf(th, d + 7), last, FINISH - last, g * 1.3 * th.endVol);
  return out.map((e) => (e.at + e.dur > FINISH ? { ...e, dur: FINISH - e.at, attack: Math.min(e.attack, (FINISH - e.at) * 0.6) } : e));
}
