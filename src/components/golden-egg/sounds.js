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

function tone(ac, { freq, to, type = "sine", start = 0, length = 0.15, volume = 0.18 }) {
  const t = ac.currentTime + start;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

function swish(ac, { start = 0, length = 0.18, volume = 0.12, from = 1800, to = 600 }) {
  const t = ac.currentTime + start;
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
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(t);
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
    tone(ac, { freq: 310, to: 250, type: "sawtooth", length: 0.16, volume: 0.09 });
    tone(ac, { freq: 330, to: 240, type: "sawtooth", start: 0.2, length: 0.22, volume: 0.09 });
  },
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
