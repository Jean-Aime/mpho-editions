/**
 * Starts a muted inline video on every device.
 *
 * Phones can block autoplay (Low Power Mode, data saver, in-app browsers)
 * until the visitor touches the page or the video has loaded enough data.
 * This keeps retrying until the video plays once, then stops. After that the
 * visitor's own play / pause buttons stay in control.
 */
export function ensureAutoplay(video: HTMLVideoElement): () => void {
  let done = false;
  let cancelled = false;

  function cleanup(): void {
    video.removeEventListener('loadedmetadata', attempt);
    video.removeEventListener('loadeddata', attempt);
    video.removeEventListener('canplay', attempt);
    video.removeEventListener('canplaythrough', attempt);
    video.removeEventListener('playing', finish);
    window.removeEventListener('pointerdown', attempt, true);
    window.removeEventListener('touchstart', attempt, true);
    window.removeEventListener('touchend', attempt, true);
    window.removeEventListener('click', attempt, true);
    window.removeEventListener('keydown', attempt, true);
    window.removeEventListener('wheel', attempt, true);
    window.removeEventListener('scroll', attempt, true);
    window.removeEventListener('pageshow', attempt);
    window.removeEventListener('focus', attempt);
    document.removeEventListener('visibilitychange', onVisible);
  }

  function finish(): void {
    if (done || cancelled) return;
    done = true;
    cleanup();
  }

  function attempt(): void {
    if (cancelled || done || !video.isConnected) return;
    if (!video.paused && video.readyState >= 2) {
      finish();
      return;
    }
    if (video.error) return;
    // Muted inline playback is allowed without a tap on most phones.
    video.muted = true;
    video.defaultMuted = true;
    const result = video.play();
    if (result && typeof result.then === 'function') {
      result
        .then(() => {
          if (!video.paused) finish();
        })
        .catch(() => {
          // Blocked for now: the next touch, scroll or load event retries.
        });
    } else if (!video.paused) {
      finish();
    }
  }

  function onVisible(): void {
    if (document.visibilityState === 'visible') attempt();
  }

  video.addEventListener('loadedmetadata', attempt);
  video.addEventListener('loadeddata', attempt);
  video.addEventListener('canplay', attempt);
  video.addEventListener('canplaythrough', attempt);
  video.addEventListener('playing', finish);
  window.addEventListener('pointerdown', attempt, true);
  window.addEventListener('touchstart', attempt, true);
  window.addEventListener('touchend', attempt, true);
  window.addEventListener('click', attempt, true);
  window.addEventListener('keydown', attempt, true);
  window.addEventListener('wheel', attempt, true);
  window.addEventListener('scroll', attempt, true);
  window.addEventListener('pageshow', attempt);
  window.addEventListener('focus', attempt);
  document.addEventListener('visibilitychange', onVisible);

  attempt();

  return () => {
    cancelled = true;
    cleanup();
  };
}
