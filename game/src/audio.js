// LANTERNFALL sound: every effect is synthesized with WebAudio — card
// snaps, lantern chimes, combat thuds and win/loss flourishes. No audio
// files, no network. Mute is remembered by the app layer.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function audio() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.08, delay = 0, lowpass = 1200) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  click() { tone(660, 0.06, 'triangle', 0.05); },
  draw() { noise(0.12, 0.05, 0, 2400); tone(520, 0.08, 'sine', 0.03, 780); },
  play() { noise(0.1, 0.09, 0, 1800); tone(392, 0.14, 'triangle', 0.08); tone(587, 0.18, 'triangle', 0.06, null, 0.05); },
  spell() { tone(880, 0.3, 'sine', 0.07, 1320); tone(1174, 0.34, 'sine', 0.05, 1760, 0.06); noise(0.25, 0.03, 0, 3600); },
  attack() { noise(0.16, 0.12, 0, 900); tone(160, 0.18, 'sawtooth', 0.06, 70); },
  hurt() { tone(220, 0.2, 'square', 0.05, 140); },
  death() { tone(440, 0.35, 'triangle', 0.08, 110); noise(0.3, 0.06, 0, 700); },
  heal() { tone(523, 0.25, 'sine', 0.06); tone(784, 0.3, 'sine', 0.06, null, 0.09); },
  freeze() { tone(1568, 0.28, 'sine', 0.05, 2093); noise(0.2, 0.04, 0, 5200); },
  power() { tone(330, 0.22, 'triangle', 0.08, 495); },
  turn() { tone(494, 0.12, 'triangle', 0.05); tone(740, 0.16, 'triangle', 0.05, null, 0.08); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.42, 'triangle', 0.09, null, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, 'triangle', 0.08, null, i * 0.16)); },
  achievement() { tone(988, 0.2, 'sine', 0.07); tone(1318, 0.3, 'sine', 0.07, null, 0.1); },
};
