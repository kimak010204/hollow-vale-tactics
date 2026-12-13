// Procedural WebAudio sound effects — no audio files, everything is
// synthesized from oscillators and noise. Muted until first interaction.

let ctx = null;
let master = null;
let muted = false;

function ensure() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      // Gentle limiter so stacked hit/heal sounds never clip harshly.
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18; comp.ratio.value = 6;
      master = ctx.createGain(); master.gain.value = 0.9;
      master.connect(comp).connect(ctx.destination);
    } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null, delay = 0) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol = 0.1, delay = 0, freq = 1200) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
  const gain = ctx.createGain(); gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

export const sfx = {
  click() { tone(660, 0.06, 'triangle', 0.06); },
  select() { tone(523, 0.07, 'triangle', 0.07); tone(784, 0.09, 'triangle', 0.06, null, 0.05); },
  move() { noise(0.12, 0.05, 0, 500); },
  swing() { noise(0.14, 0.09, 0, 1800); },
  bow() { tone(900, 0.16, 'sawtooth', 0.04, 300); noise(0.1, 0.05, 0, 2400); },
  hit() { noise(0.16, 0.16, 0, 700); tone(140, 0.18, 'square', 0.1, 70); },
  crit() { noise(0.22, 0.2, 0, 900); tone(220, 0.25, 'square', 0.13, 55); tone(1175, 0.2, 'triangle', 0.08, null, 0.03); },
  miss() { noise(0.18, 0.07, 0, 2600); tone(500, 0.15, 'sine', 0.04, 900); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'sine', 0.08, null, i * 0.09)); },
  fire() { noise(0.45, 0.18, 0, 400); tone(90, 0.4, 'sawtooth', 0.1, 40); },
  shield() { tone(392, 0.2, 'triangle', 0.1); tone(587, 0.28, 'triangle', 0.09, null, 0.08); },
  death() { tone(330, 0.4, 'triangle', 0.1, 82); },
  turn() { tone(440, 0.12, 'triangle', 0.08); tone(587, 0.16, 'triangle', 0.08, null, 0.1); },
  victory() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.11, null, i * 0.14)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.1, null, i * 0.18)); },
};

export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }
