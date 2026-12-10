// Tiny procedural sound effects using the Web Audio API (no audio files needed).
let ctx = null;

export function unlockAudio() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
}

function tone({ from, to, duration, type = 'square', volume = 0.15 }) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + duration);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + duration);
}

export const sfx = {
  jump: () => tone({ from: 220, to: 880, duration: 0.18 }),
  pop: () => {
    tone({ from: 600, to: 1200, duration: 0.08, type: 'sine', volume: 0.2 });
    setTimeout(() => tone({ from: 900, to: 1800, duration: 0.12, type: 'sine', volume: 0.2 }), 70);
  },
};
