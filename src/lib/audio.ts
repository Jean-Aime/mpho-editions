/**
 * Meditation sound bed — one calm looping track in /audio/meditation.mp3.
 * Starts only from a user gesture ("Enter with sound" or the HUD sound button),
 * so iOS and Android allow playback. Volume stays low and eases in and out.
 */

const SOURCE = '/audio/meditation.mp3';
const TARGET_VOLUME = 0.38;

let audio: HTMLAudioElement | null = null;
let started = false;
let enabled = false;
let fadeTimer: number | null = null;
let unlockBound = false;

function bindUnlock(): void {
  if (unlockBound || typeof document === 'undefined') return;
  unlockBound = true;
  const resume = () => {
    if (enabled && audio && audio.paused) {
      void audio.play().catch(() => {});
      fadeTo(TARGET_VOLUME, 900);
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') resume();
  });
  window.addEventListener('pointerdown', resume, { passive: true });
}

function ensureAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null;
  if (audio) return audio;
  const el = new Audio();
  el.src = SOURCE;
  el.loop = true;
  el.preload = 'auto';
  el.volume = 0;
  el.setAttribute('playsinline', '');
  el.setAttribute('aria-hidden', 'true');
  audio = el;
  bindUnlock();
  return el;
}

/** Ease the track volume to a new level. */
function fadeTo(target: number, durationMs: number, onDone?: () => void): void {
  const el = audio;
  if (!el) return;
  if (fadeTimer !== null) window.clearInterval(fadeTimer);
  const from = el.volume;
  const steps = Math.max(1, Math.round(durationMs / 50));
  let step = 0;
  fadeTimer = window.setInterval(() => {
    step += 1;
    const t = Math.min(1, step / steps);
    el.volume = Math.min(1, Math.max(0, from + (target - from) * t));
    if (t >= 1) {
      if (fadeTimer !== null) window.clearInterval(fadeTimer);
      fadeTimer = null;
      onDone?.();
    }
  }, 50);
}

export function startAmbient(): void {
  const el = ensureAudio();
  if (!el) return;
  if (started && enabled && !el.paused) return;
  started = true;
  enabled = true;
  el.volume = 0;
  void el.play().catch(() => {});
  fadeTo(TARGET_VOLUME, 2400);
}

export function setAmbientEnabled(next: boolean): void {
  if (next && !started) {
    startAmbient();
    return;
  }
  const el = ensureAudio();
  if (!el) return;

  if (next) {
    enabled = true;
    if (el.paused) {
      el.volume = 0;
      void el.play().catch(() => {});
    }
    fadeTo(TARGET_VOLUME, 1200);
    return;
  }

  enabled = false;
  fadeTo(0, 500, () => {
    if (!enabled) audio?.pause();
  });
}
