import { useEffect, useState } from 'react';
import * as THREE from 'three';

/**
 * Shared, muted, looping video textures for the WebGL scene.
 *
 * Two chapter scenes are mounted at once (outgoing and incoming), and the next
 * chapter's video is warmed up ahead of time. Keeping a small reference-counted
 * cache keyed by source lets a video keep playing as it moves between slots.
 * Unused videos are paused and released shortly after their last scene unmounts.
 *
 * The video element stays attached to a hidden host in the page so mobile
 * browsers decode frames and allow muted inline autoplay reliably. It always
 * plays the uploaded file at its native resolution and aspect ratio.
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
let videoHost: HTMLDivElement | null = null;

function getVideoHost(): HTMLDivElement {
  if (videoHost && videoHost.isConnected) return videoHost;
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  // Keep the host inside the viewport but invisible. Phones pause or stop
  // decoding video that sits off screen, which froze the WebGL background.
  host.style.position = 'fixed';
  host.style.inset = '0';
  host.style.width = '100%';
  host.style.height = '100%';
  host.style.overflow = 'hidden';
  host.style.opacity = '0.001';
  host.style.pointerEvents = 'none';
  host.style.zIndex = '-1';
  document.body.appendChild(host);
  videoHost = host;
  return host;
}

function notify(entry: VideoEntry): void {
  entry.listeners.forEach((listener) => listener());
}

function createEntry(src: string): VideoEntry {
  const video = document.createElement('video');
  video.crossOrigin = 'anonymous';
  video.muted = true;
  video.defaultMuted = true;
  video.loop = true;
  video.autoplay = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.controls = false;
  video.disablePictureInPicture = true;
  video.disableRemotePlayback = true;
  video.draggable = false;
  video.style.position = 'absolute';
  video.style.inset = '0';
  video.style.width = '100%';
  video.style.height = '100%';
  video.style.objectFit = 'cover';
  video.setAttribute('controlslist', 'nodownload noremoteplayback noplaybackrate');
  video.tabIndex = -1;
  video.setAttribute('crossorigin', 'anonymous');
  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');
  video.setAttribute('muted', '');
  video.setAttribute('autoplay', '');
  video.setAttribute('loop', '');
  video.setAttribute('aria-hidden', 'true');

  getVideoHost().appendChild(video);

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
      video.removeEventListener('loadedmetadata', tryPlay);
      video.removeEventListener('loadeddata', tryPlay);
      video.removeEventListener('canplay', tryPlay);
      video.removeEventListener('error', markFailed);
      window.removeEventListener('pointerdown', retryOnGesture);
      window.removeEventListener('keydown', retryOnGesture);
      window.removeEventListener('touchstart', retryOnGesture);
      window.removeEventListener('wheel', retryOnGesture);
      document.removeEventListener('visibilitychange', retryWhenVisible);
      video.pause();
      video.removeAttribute('src');
      video.load();
      video.remove();
      texture.dispose();
      if (entries.get(src) === entry) entries.delete(src);
    },
  };

  const tryPlay = () => {
    if (entry.refs === 0 || entry.failed) return;
    if (!video.paused) return;
    video.muted = true;
    void video.play().catch(() => {
      // Muted autoplay is normally allowed; the next user gesture retries.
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

  const retryWhenVisible = () => {
    if (!document.hidden && video.paused) tryPlay();
  };

  video.addEventListener('loadedmetadata', updateAspect);
  video.addEventListener('loadedmetadata', tryPlay);
  video.addEventListener('resize', updateAspect);
  video.addEventListener('loadeddata', tryPlay);
  video.addEventListener('canplay', tryPlay);
  video.addEventListener('error', markFailed);
  window.addEventListener('pointerdown', retryOnGesture, { passive: true });
  window.addEventListener('keydown', retryOnGesture);
  window.addEventListener('touchstart', retryOnGesture, { passive: true });
  window.addEventListener('wheel', retryOnGesture, { passive: true });
  document.addEventListener('visibilitychange', retryWhenVisible);

  video.src = src;
  video.load();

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
  if (!entry.failed) {
    entry.video.muted = true;
    if (entry.video.paused) void entry.video.play().catch(() => {});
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

/** Starts loading and playing a video one chapter before it is shown. */
export function usePreloadVideo(src: string | undefined): void {
  useEffect(() => {
    if (!src) return;
    const lease = acquireVideoTexture(src);
    return () => lease.release();
  }, [src]);
}
