// Every sound is synthesised with Web Audio at run time: kicks, the referee's whistle, the net,
// and a crowd bed that swells as the ball nears a goal and roars when it goes in.

let context = null;
let master = null;
let crowdGain = null;
let crowdFilter = null;
let muted = false;
let noiseBuffer = null;

function makeNoise(ctx) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let index = 0; index < data.length; index += 1) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.04 * white) / 1.04; // brown-ish noise, a distant crowd
    data[index] = last * 3.2 + white * 0.08;
  }
  return buffer;
}

/** Start audio on the first user gesture (browsers keep it locked before one). */
export function unlockAudio() {
  if (context) {
    if (context.state === 'suspended') context.resume();
    return;
  }
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  context = new AudioContextClass();
  master = context.createGain();
  master.gain.value = muted ? 0 : 0.7;
  master.connect(context.destination);
  noiseBuffer = makeNoise(context);

  const crowd = context.createBufferSource();
  crowd.buffer = noiseBuffer;
  crowd.loop = true;
  crowdFilter = context.createBiquadFilter();
  crowdFilter.type = 'bandpass';
  crowdFilter.frequency.value = 700;
  crowdFilter.Q.value = 0.6;
  crowdGain = context.createGain();
  crowdGain.gain.value = 0.05;
  crowd.connect(crowdFilter).connect(crowdGain).connect(master);
  crowd.start();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.setTargetAtTime(muted ? 0 : 0.7, context.currentTime, 0.05);
  return muted;
}

export const isMuted = () => muted;

/** Excitement 0..1: how loud and bright the crowd bed is. */
export function setCrowdExcitement(level) {
  if (!context) return;
  const now = context.currentTime;
  crowdGain.gain.setTargetAtTime(0.04 + level * 0.12, now, 0.4);
  crowdFilter.frequency.setTargetAtTime(600 + level * 700, now, 0.4);
}

function burst(duration, frequency, q, gain, attack = 0.005) {
  if (!context) return;
  const now = context.currentTime;
  const source = context.createBufferSource();
  source.buffer = noiseBuffer;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  filter.Q.value = q;
  const amp = context.createGain();
  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(gain, now + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  source.connect(filter).connect(amp).connect(master);
  source.start(now, Math.random());
  source.stop(now + duration + 0.05);
}

function tone(frequency, duration, type, gain, slideTo) {
  if (!context) return;
  const now = context.currentTime;
  const osc = context.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
  const amp = context.createGain();
  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(gain, now + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(amp).connect(master);
  osc.start(now);
  osc.stop(now + duration + 0.05);
}

export function playKick(power) {
  tone(140 + power * 60, 0.12, 'sine', 0.35 + power * 0.3, 50);
  burst(0.05, 2200, 1.5, 0.15 + power * 0.2);
}

export function playBounce() {
  tone(110, 0.06, 'sine', 0.12, 70);
}

export function playTackle() {
  burst(0.18, 500, 0.8, 0.3);
}

export function playPost() {
  tone(880, 0.5, 'triangle', 0.25, 860);
  tone(1320, 0.35, 'sine', 0.1);
}

export function playNet() {
  burst(0.4, 1400, 0.7, 0.35, 0.02);
}

/** The referee's whistle: `blasts` short peeps, the last one long when `long`. */
export function playWhistle(blasts = 1, long = false) {
  if (!context) return;
  for (let index = 0; index < blasts; index += 1) {
    const start = context.currentTime + index * 0.38;
    const length = long && index === blasts - 1 ? 0.9 : 0.24;
    const osc = context.createOscillator();
    osc.type = 'square';
    osc.frequency.value = 2650;
    const wobble = context.createOscillator();
    wobble.frequency.value = 32;
    const wobbleGain = context.createGain();
    wobbleGain.gain.value = 90;
    wobble.connect(wobbleGain).connect(osc.frequency);
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 4200;
    const amp = context.createGain();
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(0.09, start + 0.02);
    amp.gain.setValueAtTime(0.09, start + length - 0.04);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(filter).connect(amp).connect(master);
    osc.start(start);
    wobble.start(start);
    osc.stop(start + length + 0.05);
    wobble.stop(start + length + 0.05);
  }
}

/** The goal roar: a long swell of crowd noise with a cheer on top. */
export function playRoar() {
  burst(3.2, 900, 0.5, 0.6, 0.25);
  burst(2.6, 1800, 0.9, 0.25, 0.3);
  [523, 659, 784].forEach((frequency, index) => setTimeout(() => tone(frequency, 0.5, 'triangle', 0.08), 200 + index * 140));
}

/** The groan of a near miss. */
export function playOoh() {
  if (!context) return;
  burst(1.2, 420, 1.2, 0.3, 0.15);
}
