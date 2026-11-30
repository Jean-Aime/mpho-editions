/**
 * Tiny procedural ambient pad — no audio assets required.
 * Started only from a user gesture (the "Enter with sound" button), and
 * silenced by the HUD toggle. Volume is intentionally very low.
 */

let context: AudioContext | null = null;
let master: GainNode | null = null;
let breathing: GainNode | null = null;
let started = false;

const TARGET_VOLUME = 0.045;

function build(): boolean {
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return false;

  const ctx = new Ctor();
  const gain = ctx.createGain();
  gain.gain.value = 0;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 480;
  filter.Q.value = 0.7;

  const breathe = ctx.createGain();
  breathe.gain.value = 0.6;

  const voices = [82.41, 123.47, 164.81];
  voices.forEach((frequency, i) => {
    const osc = ctx.createOscillator();
    osc.type = i === 2 ? 'triangle' : 'sine';
    osc.frequency.value = frequency;
    osc.detune.value = i * 4 - 2;
    const voiceGain = ctx.createGain();
    voiceGain.gain.value = i === 2 ? 0.18 : 0.5;
    osc.connect(voiceGain);
    voiceGain.connect(filter);
    osc.start();
  });

  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.06;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.28;
  lfo.connect(lfoGain);
  lfoGain.connect(breathe.gain);
  lfo.start();

  filter.connect(breathe);
  breathe.connect(gain);
  gain.connect(ctx.destination);

  context = ctx;
  master = gain;
  breathing = breathe;
  return true;
}

export function startAmbient(): void {
  if (started) {
    void context?.resume();
    setAmbientEnabled(true);
    return;
  }
  if (!build() || !context || !master) return;
  started = true;
  void context.resume();
  master.gain.cancelScheduledValues(context.currentTime);
  master.gain.setValueAtTime(0, context.currentTime);
  master.gain.linearRampToValueAtTime(TARGET_VOLUME, context.currentTime + 2.4);
}

export function setAmbientEnabled(enabled: boolean): void {
  if (!context || !master) return;
  const now = context.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setValueAtTime(master.gain.value, now);
  master.gain.linearRampToValueAtTime(enabled ? TARGET_VOLUME : 0, now + (enabled ? 1.2 : 0.5));
  if (breathing) breathing.gain.value = enabled ? 0.6 : 0.6;
}
