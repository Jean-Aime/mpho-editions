/**
 * Procedural ambient bed + soft brass chime — no audio assets required.
 * Starts only from a user gesture ("Enter with sound" or the HUD sound button),
 * so iOS and Android allow playback. Volume stays low and calm.
 */

let context: AudioContext | null = null;
let master: GainNode | null = null;
let breathing: GainNode | null = null;
let started = false;
let enabled = false;
let unlockBound = false;

const TARGET_VOLUME = 0.085;

function getCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  return (
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ??
    null
  );
}

/** Noise buffer for the soft "forest mist" layer. */
function createMistBuffer(ctx: AudioContext): AudioBuffer {
  const seconds = 3;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i += 1) {
    const white = Math.random() * 2 - 1;
    // one-pole low-pass so the noise sounds like air, not hiss
    last = last * 0.94 + white * 0.06;
    data[i] = last;
  }
  return buffer;
}

function build(): boolean {
  const Ctor = getCtor();
  if (!Ctor) return false;

  let ctx: AudioContext;
  try {
    ctx = new Ctor();
  } catch {
    return false;
  }

  const gain = ctx.createGain();
  gain.gain.value = 0;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 520;
  filter.Q.value = 0.7;

  const breathe = ctx.createGain();
  breathe.gain.value = 0.6;

  // warm low chord: G2, D3, B3, D4
  const voices = [98.0, 146.83, 246.94, 293.66];
  voices.forEach((frequency, i) => {
    const osc = ctx.createOscillator();
    osc.type = i >= 2 ? 'triangle' : 'sine';
    osc.frequency.value = frequency;
    osc.detune.value = i * 4 - 4;
    const voiceGain = ctx.createGain();
    voiceGain.gain.value = i >= 2 ? 0.14 : 0.45;
    osc.connect(voiceGain);
    voiceGain.connect(filter);
    osc.start();
  });

  // slow swell of the pad
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.055;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.26;
  lfo.connect(lfoGain);
  lfoGain.connect(breathe.gain);
  lfo.start();

  // filter drift, like mist moving through the valley
  const filterLfo = ctx.createOscillator();
  filterLfo.frequency.value = 0.035;
  const filterLfoGain = ctx.createGain();
  filterLfoGain.gain.value = 180;
  filterLfo.connect(filterLfoGain);
  filterLfoGain.connect(filter.frequency);
  filterLfo.start();

  // airy mist layer
  const mist = ctx.createBufferSource();
  mist.buffer = createMistBuffer(ctx);
  mist.loop = true;
  const mistFilter = ctx.createBiquadFilter();
  mistFilter.type = 'bandpass';
  mistFilter.frequency.value = 760;
  mistFilter.Q.value = 0.5;
  const mistGain = ctx.createGain();
  mistGain.gain.value = 0.05;
  mist.connect(mistFilter);
  mistFilter.connect(mistGain);
  mistGain.connect(gain);
  mist.start();

  filter.connect(breathe);
  breathe.connect(gain);
  gain.connect(ctx.destination);

  context = ctx;
  master = gain;
  breathing = breathe;
  bindUnlock();
  return true;
}

/** Resume playback after iOS backgrounding or a silent-switch interruption. */
function bindUnlock(): void {
  if (unlockBound || typeof document === 'undefined') return;
  unlockBound = true;
  const resume = () => {
    if (enabled && context && context.state === 'suspended') void context.resume();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') resume();
  });
  window.addEventListener('pointerdown', resume, { passive: true });
}

/** Soft singing-bowl chime played when sound is switched on. */
function playChime(volume = 0.11): void {
  const ctx = context;
  if (!ctx || ctx.state === 'closed') return;
  const now = ctx.currentTime + 0.02;
  // G major-ish open tones, bright but never harsh
  const notes = [196.0, 293.66, 392.0, 587.33];

  notes.forEach((frequency, index) => {
    const at = now + index * 0.085;
    const peak = (volume * (index === 0 ? 1 : 0.62)) / (1 + index * 0.35);

    [0, 1].forEach((layer) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      osc.detune.value = layer === 0 ? 0 : 3.5;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(peak / (layer + 1), at + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 3.4);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 3.6);
    });
  });
}

export function startAmbient(): void {
  if (started && context) {
    setAmbientEnabled(true);
    return;
  }
  if (!build() || !context || !master) return;
  started = true;
  enabled = true;
  void context.resume();
  master.gain.cancelScheduledValues(context.currentTime);
  master.gain.setValueAtTime(0, context.currentTime);
  master.gain.linearRampToValueAtTime(TARGET_VOLUME, context.currentTime + 2.4);
  playChime();
}

export function setAmbientEnabled(next: boolean): void {
  if (next && !started) {
    startAmbient();
    return;
  }
  if (!context || !master) return;
  const wasEnabled = enabled;
  enabled = next;
  if (next) void context.resume();

  const now = context.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setValueAtTime(master.gain.value, now);
  master.gain.linearRampToValueAtTime(next ? TARGET_VOLUME : 0, now + (next ? 1.2 : 0.5));
  if (breathing) breathing.gain.value = 0.6;

  if (next && !wasEnabled) playChime(0.09);
}
