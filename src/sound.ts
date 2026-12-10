// Procedural sound effects using the Web Audio API (no audio files needed).
let ctx: AudioContext | null = null;
let muted = false;

/** Browsers only allow audio after a user gesture: call this from a tap handler. */
export function unlockAudio(): void {
  if (!ctx) {
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

export function setMuted(m: boolean): void {
  muted = m;
}

interface ToneOptions {
  from: number;
  to: number;
  duration: number;
  type?: OscillatorType;
  volume?: number;
  delay?: number;
}

function tone({ from, to, duration, type = 'square', volume = 0.12, delay = 0 }: ToneOptions): void {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + duration);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

let noiseBuf: AudioBuffer | null = null;
function noise(duration: number, volume = 0.15, filterFreq = 1200, delay = 0): void {
  if (!ctx || muted) return;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = filterFreq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + duration);
  src.connect(f).connect(g).connect(ctx.destination);
  src.start(t);
  src.stop(t + duration);
}

export const sfx = {
  click: () => tone({ from: 700, to: 900, duration: 0.05, type: 'square', volume: 0.06 }),
  deny: () => tone({ from: 220, to: 140, duration: 0.15, type: 'square', volume: 0.08 }),
  pop: () => {
    tone({ from: 600, to: 1200, duration: 0.08, type: 'sine', volume: 0.2 });
    tone({ from: 900, to: 1800, duration: 0.12, type: 'sine', volume: 0.2, delay: 0.07 });
  },
  swing: () => noise(0.12, 0.12, 2500),
  hit: () => {
    noise(0.08, 0.25, 900);
    tone({ from: 180, to: 60, duration: 0.1, type: 'square', volume: 0.12 });
  },
  hurt: () => {
    tone({ from: 300, to: 90, duration: 0.25, type: 'sawtooth', volume: 0.14 });
    noise(0.15, 0.15, 600);
  },
  block: () => {
    tone({ from: 1400, to: 900, duration: 0.12, type: 'triangle', volume: 0.15 });
    noise(0.05, 0.1, 4000);
  },
  dash: () => noise(0.2, 0.12, 1800),
  shoot: () => tone({ from: 1400, to: 300, duration: 0.12, type: 'square', volume: 0.07 }),
  enemyShoot: () => tone({ from: 600, to: 200, duration: 0.15, type: 'sawtooth', volume: 0.06 }),
  coin: () => {
    tone({ from: 990, to: 990, duration: 0.06, type: 'square', volume: 0.06 });
    tone({ from: 1320, to: 1320, duration: 0.1, type: 'square', volume: 0.06, delay: 0.06 });
  },
  pickup: () => {
    tone({ from: 500, to: 1500, duration: 0.15, type: 'sine', volume: 0.15 });
    tone({ from: 750, to: 2000, duration: 0.15, type: 'sine', volume: 0.1, delay: 0.08 });
  },
  crate: () => {
    noise(0.15, 0.2, 700);
    tone({ from: 400, to: 800, duration: 0.2, type: 'triangle', volume: 0.12, delay: 0.05 });
  },
  merge: () => {
    [523, 659, 784, 1046].forEach((f, i) => tone({ from: f, to: f, duration: 0.12, type: 'square', volume: 0.08, delay: i * 0.07 }));
  },
  buy: () => {
    tone({ from: 800, to: 800, duration: 0.06, type: 'square', volume: 0.07 });
    tone({ from: 1200, to: 1200, duration: 0.12, type: 'square', volume: 0.07, delay: 0.07 });
  },
  craft: () => {
    noise(0.1, 0.2, 3000);
    noise(0.1, 0.2, 3000, 0.15);
    [392, 523, 784].forEach((f, i) => tone({ from: f, to: f, duration: 0.15, type: 'triangle', volume: 0.12, delay: 0.3 + i * 0.08 }));
  },
  slam: () => {
    noise(0.5, 0.35, 300);
    tone({ from: 120, to: 30, duration: 0.5, type: 'sine', volume: 0.4 });
  },
  warn: () => tone({ from: 880, to: 440, duration: 0.25, type: 'sawtooth', volume: 0.06 }),
  special: () => {
    noise(0.3, 0.2, 3000);
    tone({ from: 200, to: 1600, duration: 0.3, type: 'sawtooth', volume: 0.1 });
  },
  win: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone({ from: f, to: f, duration: 0.2, type: 'square', volume: 0.08, delay: i * 0.1 })),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone({ from: f, to: f * 0.97, duration: 0.25, type: 'triangle', volume: 0.12, delay: i * 0.18 })),
};
