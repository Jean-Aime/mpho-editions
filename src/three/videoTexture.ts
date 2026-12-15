import { useEffect, useState } from 'react';
import * as THREE from 'three';

/**
 * Shared, muted, looping video textures for the WebGL scene.
 *
 * Two chapter scenes are mounted at once (outgoing and incoming). Keeping a
 * small reference-counted cache keyed by source lets a video keep playing when
 * it moves from the incoming slot to the outgoing slot. Unused videos are
 * paused and released shortly after their last scene unmounts.
 */

export interface VideoLease {
  texture: THREE.VideoTexture;
  aspect: number;
  failed: boolean;
  subscribe: (listener: () => void) => () => void;
  release: () => void;
}

interface VideoEntry extends VideoLease {
  video: HTMLVideoElement;
  refs: number;
  disposeTimer: number | null;
  listeners: Set<() => void>;
  dispose: () => void;
}

const entries = new Map<string, VideoEntry>();
const RELEASE_DELAY_MS = 1500;

function notify(entry: VideoEntry): void {
  entry.listeners.forEach((listener) => listener());
}

function createEntry(src: string): VideoEntry {
  const video = document.createElement('video');
  video.crossOrigin = 'anonymous';
  video.muted = true;
  video.defaultMuted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.setAttribute('crossorigin', 'anonymous');
  video.setAttribute('playsinline', '');
  video.setAttribute('muted', '');

  const texture = new THREE.VideoTexture(video);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;

  const entry: VideoEntry = {
    video,
    texture,
    aspect: 16 / 9,
    failed: false,
    refs: 0,
    disposeTimer: null,
    listeners: new Set(),
    subscribe(listener) {
      entry.listeners.add(listener);
      return () => {
        entry.listeners.delete(listener);
      };
    },
    release() {
      entry.refs = Math.max(0, entry.refs - 1);
      if (entry.refs > 0) return;
      if (entry.disposeTimer !== null) window.clearTimeout(entry.disposeTimer);
      entry.disposeTimer = window.setTimeout(() => {
        entry.disposeTimer = null;
        if (entry.refs === 0) entry.dispose();
      }, RELEASE_DELAY_MS);
    },
    dispose() {
      video.removeEventListener('loadedmetadata', updateAspect);
      video.removeEventListener('resize', updateAspect);
      video.removeEventListener('loadeddata', tryPlay);
      video.removeEventListener('error', markFailed);
      window.removeEventListener('pointerdown', retryOnGesture);
      window.removeEventListener('keydown', retryOnGesture);
      video.pause();
      video.removeAttribute('src');
      video.load();
      texture.dispose();
      if (entries.get(src) === entry) entries.delete(src);
    },
  };

  const tryPlay = () => {
    if (entry.refs === 0 || entry.failed) return;
    void video.play().catch(() => {
      // Muted autoplay is normally allowed; the next pointer gesture retries.
    });
  };

  const updateAspect = () => {
    if (!video.videoWidth || !video.videoHeight) return;
    const next = video.videoWidth / video.videoHeight;
    if (Math.abs(next - entry.aspect) < 0.0001) return;
    entry.aspect = next;
    notify(entry);
  };

  const markFailed = () => {
    if (entry.failed) return;
    entry.failed = true;
    notify(entry);
  };

  const retryOnGesture = () => {
    if (video.paused) tryPlay();
  };

  video.addEventListener('loadedmetadata', updateAspect);
  video.addEventListener('resize', updateAspect);
  video.addEventListener('loadeddata', tryPlay);
  video.addEventListener('error', markFailed);
  window.addEventListener('pointerdown', retryOnGesture, { passive: true });
  window.addEventListener('keydown', retryOnGesture);

  video.src = src;
  video.load();
  tryPlay();

  return entry;
}

function acquireVideoTexture(src: string): VideoEntry {
  let entry = entries.get(src);
  if (!entry) {
    entry = createEntry(src);
    entries.set(src, entry);
  } else if (entry.disposeTimer !== null) {
    window.clearTimeout(entry.disposeTimer);
    entry.disposeTimer = null;
  }
  entry.refs += 1;
  if (entry.video.readyState >= 2 && entry.video.paused && !entry.failed) {
    void entry.video.play().catch(() => {});
  }
  return entry;
}

export interface VideoTextureState {
  texture: THREE.VideoTexture;
  aspect: number;
}

export function useVideoTexture(src: string): VideoTextureState | null {
  const [state, setState] = useState<(VideoTextureState & { src: string; failed: boolean }) | null>(
    null,
  );

  useEffect(() => {
    if (!src) return;
    const lease = acquireVideoTexture(src);
    const sync = () => {
      setState({
        src,
        texture: lease.texture,
        aspect: lease.aspect,
        failed: lease.failed,
      });
    };
    sync();
    const unsubscribe = lease.subscribe(sync);
    return () => {
      unsubscribe();
      lease.release();
    };
  }, [src]);

  if (!state || state.src !== src || state.failed) return null;
  return { texture: state.texture, aspect: state.aspect };
}
