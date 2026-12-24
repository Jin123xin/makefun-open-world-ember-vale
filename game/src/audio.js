// Tiny synthesized sound: footsteps of the score, chimes for stars and a fanfare for deliveries.
let ctx = null;
let enabled = true;

export function unlockAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

export function toggleAudio() {
  enabled = !enabled;
  return enabled;
}

function tone(freq, at, dur, type = 'sine', gain = 0.08) {
  if (!ctx || !enabled) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type; osc.frequency.value = freq;
  amp.gain.setValueAtTime(gain, ctx.currentTime + at);
  amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(ctx.currentTime + at); osc.stop(ctx.currentTime + at + dur + 0.02);
}

export function playStar() { tone(1318, 0, 0.16); tone(1760, 0.07, 0.22); }
export function playDeliver() { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.11, 0.34, 'triangle', 0.1)); }
export function playTalk() { tone(880, 0, 0.09, 'triangle', 0.05); }
export function playCart() { tone(196, 0, 0.14, 'square', 0.035); tone(147, 0.1, 0.18, 'square', 0.035); }
export function playHop() { tone(660, 0, 0.1, 'sine', 0.045); }
