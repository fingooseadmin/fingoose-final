// Tiny Web Audio synth: every game sound is generated in the browser,
// so there are no audio files to download and nothing to license.

let ctx = null;

function audio() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(ac, { freq, to, type = "sine", start = 0, at, length = 0.15, volume = 0.18, out }) {
  const t = at ?? ac.currentTime + start;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(out || ac.destination);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

function swish(ac, { start = 0, at, length = 0.18, volume = 0.12, from = 1800, to = 600, out }) {
  const t = at ?? ac.currentTime + start;
  const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * length), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  const filter = ac.createBiquadFilter();
  const gain = ac.createGain();
  src.buffer = buffer;
  filter.type = "bandpass";
  filter.Q.value = 1.2;
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  src.connect(filter).connect(gain).connect(out || ac.destination);
  src.start(t);
}

// A goose honk: two detuned, buzzy oscillators with a pitch "crack" and
// vibrato, pushed through nasal formant filters.
function honk(ac, { start = 0, pitch = 1, length = 0.24, volume = 0.075 } = {}) {
  const t = ac.currentTime + start;
  const out = ac.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(volume, t + 0.02);
  out.gain.setValueAtTime(volume, t + length * 0.6);
  out.gain.exponentialRampToValueAtTime(0.0001, t + length);
  const f1 = ac.createBiquadFilter();
  f1.type = "bandpass"; f1.frequency.value = 1150 * pitch; f1.Q.value = 3;
  const f2 = ac.createBiquadFilter();
  f2.type = "bandpass"; f2.frequency.value = 2600 * pitch; f2.Q.value = 5;
  const mix = ac.createGain();
  mix.gain.value = 2.2;
  f1.connect(mix); f2.connect(mix); mix.connect(out).connect(ac.destination);
  const vibrato = ac.createOscillator();
  const depth = ac.createGain();
  vibrato.frequency.value = 28; depth.gain.value = 14 * pitch;
  vibrato.connect(depth);
  [0, 7].forEach((detune) => {
    const osc = ac.createOscillator();
    osc.type = "sawtooth";
    osc.detune.value = detune;
    const base = 440 * pitch;
    osc.frequency.setValueAtTime(base * 0.82, t);
    osc.frequency.exponentialRampToValueAtTime(base * 1.08, t + 0.05);
    osc.frequency.exponentialRampToValueAtTime(base * 0.9, t + length);
    depth.connect(osc.frequency);
    osc.connect(f1); osc.connect(f2);
    osc.start(t); osc.stop(t + length + 0.05);
  });
  vibrato.start(t); vibrato.stop(t + length + 0.05);
}

const recipes = {
  draw: (ac) => swish(ac, { from: 900, to: 2600, length: 0.22 }),
  flip: (ac) => {
    swish(ac, { from: 2400, to: 900, length: 0.14, volume: 0.1 });
    tone(ac, { freq: 520, to: 780, type: "triangle", start: 0.08, length: 0.1, volume: 0.08 });
  },
  correct: (ac) => [523, 659, 784, 1047].forEach((freq, i) => tone(ac, { freq, type: "triangle", start: i * 0.07, length: 0.22 })),
  wrong: (ac) => {
    tone(ac, { freq: 330, to: 220, type: "square", length: 0.22, volume: 0.07 });
    tone(ac, { freq: 247, to: 147, type: "square", start: 0.18, length: 0.32, volume: 0.07 });
  },
  honk: (ac) => {
    const p = 0.9 + Math.random() * 0.25;
    honk(ac, { pitch: p });
    honk(ac, { start: 0.28, pitch: p * 0.94, length: 0.3 });
  },
  honk1: (ac) => honk(ac, { pitch: 0.85 + Math.random() * 0.35, length: 0.2 + Math.random() * 0.1 }),
  honkSad: (ac) => {
    honk(ac, { pitch: 0.95, length: 0.2 });
    honk(ac, { start: 0.24, pitch: 0.8, length: 0.45, volume: 0.06 });
  },
  honkParty: (ac) => [1, 1.12, 1.26].forEach((pitch, i) => honk(ac, { start: i * 0.16, pitch, length: 0.15 })),
  egg: (ac) => [880, 1175, 1397, 1760, 2093].forEach((freq, i) => tone(ac, { freq, start: i * 0.06, length: 0.3, volume: 0.1 })),
  turn: (ac) => {
    tone(ac, { freq: 660, type: "triangle", length: 0.08, volume: 0.1 });
    tone(ac, { freq: 990, type: "triangle", start: 0.09, length: 0.12, volume: 0.1 });
  },
  points: (ac) => tone(ac, { freq: 1200, to: 1800, type: "sine", length: 0.12, volume: 0.08 }),
  win: (ac) => {
    [523, 659, 784].forEach((freq, i) => tone(ac, { freq, type: "triangle", start: i * 0.12, length: 0.2 }));
    [1047, 1319, 1568].forEach((freq) => tone(ac, { freq, type: "triangle", start: 0.4, length: 0.7, volume: 0.12 }));
  }
};

export function playSound(name) {
  const ac = audio();
  const recipe = recipes[name];
  if (!ac || !recipe) return;
  try {
    recipe(ac);
  } catch {
    // Audio is a bonus; never let it break the game.
  }
}

/* ------------------------------------------------------------------ */
/* Background music: a bouncy oom-pah loop, sequenced live.            */
/* ------------------------------------------------------------------ */

const BPM = 132;
const STEP = 60 / BPM / 4; // sixteenth notes
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
// C – Am – F – G, one bar each.
const chords = [
  { root: 48, tones: [60, 64, 67] },
  { root: 45, tones: [60, 64, 69] },
  { root: 41, tones: [60, 65, 69] },
  { root: 43, tones: [59, 62, 67] }
];
const melody = [
  { 0: 72, 2: 76, 4: 79, 6: 76, 8: 84, 10: 79, 12: 76, 14: 74 },
  { 0: 72, 3: 72, 4: 76, 6: 72, 8: 69, 12: 71, 14: 72 },
  { 0: 69, 2: 72, 4: 77, 6: 76, 8: 74, 10: 72, 12: 69, 14: 72 },
  { 0: 74, 2: 71, 4: 67, 6: 71, 8: 74, 10: 77, 12: 79 }
];

const music = { timer: null, step: 0, next: 0, bus: null, wanted: false };

function scheduleStep(ac, step, at) {
  const bar = Math.floor(step / 16) % 4;
  const beat = step % 16;
  const chord = chords[bar];
  const out = music.bus;
  // Oom: bass on the beat (root, then fifth).
  if (beat % 4 === 0) {
    const note = beat % 8 === 0 ? chord.root : chord.root + 7;
    tone(ac, { freq: midi(note), type: "triangle", at, length: 0.22, volume: 0.32, out });
  }
  // Pah: short chord stabs on the off-beats.
  if (beat % 4 === 2) {
    chord.tones.forEach((n) => tone(ac, { freq: midi(n), type: "square", at, length: 0.07, volume: 0.025, out }));
  }
  // Tiny hi-hat.
  if (beat % 2 === 1) swish(ac, { at, length: 0.04, volume: 0.035, from: 9000, to: 7000, out });
  // Plucky whistle melody (second time round goes up an octave for fun).
  const lead = melody[bar][beat];
  if (lead) {
    const up = Math.floor(step / 64) % 2 ? 12 : 0;
    tone(ac, { freq: midi(lead + up), type: "triangle", at, length: 0.16, volume: 0.11, out });
    tone(ac, { freq: midi(lead + up) * 2, type: "sine", at, length: 0.08, volume: 0.03, out });
  }
  // Silly slide-whistle "boing" at the end of every 4 bars.
  if (bar === 3 && beat === 14) tone(ac, { freq: midi(79), to: midi(91), type: "sine", at, length: 0.22, volume: 0.07, out });
}

export function startMusic() {
  music.wanted = true;
  const ac = audio();
  if (!ac || music.timer) return;
  music.bus = ac.createGain();
  music.bus.gain.setValueAtTime(0.0001, ac.currentTime);
  music.bus.gain.exponentialRampToValueAtTime(0.55, ac.currentTime + 1.2);
  music.bus.connect(ac.destination);
  music.next = ac.currentTime + 0.08;
  music.step = 0;
  music.timer = setInterval(() => {
    while (music.next < ac.currentTime + 0.15) {
      try { scheduleStep(ac, music.step, music.next); } catch { /* ignore */ }
      music.next += STEP;
      music.step = (music.step + 1) % 128;
    }
  }, 30);
}

export function stopMusic() {
  music.wanted = false;
  if (!music.timer) return;
  clearInterval(music.timer);
  music.timer = null;
  const bus = music.bus;
  const ac = audio();
  if (bus && ac) {
    bus.gain.cancelScheduledValues(ac.currentTime);
    bus.gain.setValueAtTime(Math.max(bus.gain.value, 0.0001), ac.currentTime);
    bus.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.4);
    setTimeout(() => bus.disconnect(), 500);
  }
  music.bus = null;
}

// Briefly lower the music so a honk or fanfare cuts through.
export function duckMusic(seconds = 0.8) {
  const ac = audio();
  const bus = music.bus;
  if (!ac || !bus) return;
  const t = ac.currentTime;
  bus.gain.cancelScheduledValues(t);
  bus.gain.setValueAtTime(Math.max(bus.gain.value, 0.0001), t);
  bus.gain.exponentialRampToValueAtTime(0.18, t + 0.05);
  bus.gain.exponentialRampToValueAtTime(0.55, t + seconds);
}
