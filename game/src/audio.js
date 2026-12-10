// Synthesised sound: no audio files, just WebAudio oscillators. The game runs
// fine with audio off (the gate never plays it), but it makes the table feel alive.
let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function tone(freq, dur, type, vol, when) {
  if (muted || !ctx) return;
  const t0 = ctx.currentTime + (when || 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'square';
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(vol || 0.12, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function sfx(name) {
  if (muted) return;
  ensureAudio();
  if (!ctx) return;
  switch (name) {
    case 'flipper': tone(220, 0.06, 'square', 0.08); break;
    case 'bumper': tone(660 + Math.random() * 120, 0.09, 'triangle', 0.16); break;
    case 'sling': tone(330, 0.07, 'square', 0.1); break;
    case 'lane': tone(880, 0.12, 'sine', 0.12); tone(1320, 0.15, 'sine', 0.08, 0.05); break;
    case 'target': tone(520, 0.1, 'square', 0.12); break;
    case 'ramp': tone(440, 0.1, 'sine', 0.12); tone(660, 0.1, 'sine', 0.12, 0.07); tone(880, 0.14, 'sine', 0.12, 0.14); break;
    case 'jackpot':
      [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.18, 'triangle', 0.16, i * 0.09));
      break;
    case 'launch': tone(180, 0.25, 'sawtooth', 0.1); break;
    case 'drain': tone(320, 0.3, 'sine', 0.12); tone(210, 0.4, 'sine', 0.12, 0.12); break;
    case 'save': tone(523, 0.12, 'sine', 0.14); tone(784, 0.2, 'sine', 0.14, 0.1); break;
    case 'tilt': tone(140, 0.4, 'sawtooth', 0.14); break;
    case 'mode': tone(392, 0.12, 'triangle', 0.14); tone(523, 0.12, 'triangle', 0.14, 0.1); tone(659, 0.2, 'triangle', 0.14, 0.2); break;
    default: break;
  }
}
