import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { film } from '../config/experienceConfig';
import { ensureAutoplay } from '../lib/autoplay';
import { RevealText } from './RevealText';

const INLINE_CLASSES = 'film-player absolute inset-0 overflow-hidden bg-black';
const MINI_CLASSES =
  'film-player fixed bottom-[max(4.75rem,calc(env(safe-area-inset-bottom)_+_4.25rem))] right-[max(0.75rem,env(safe-area-inset-right))] z-[70] w-[min(320px,calc(100vw_-_3.5rem))] overflow-hidden rounded-2xl border border-[#E5C99B]/35 bg-black shadow-[0_24px_70px_-12px_rgba(0,0,0,0.75)] sm:bottom-[max(1rem,env(safe-area-inset-bottom))] sm:right-[max(1rem,env(safe-area-inset-right))] sm:w-[min(320px,92vw)]';

type WebkitVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };
type WebkitElement = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };

function ControlButton({
  onClick,
  label,
  text,
  children,
}: {
  onClick: () => void;
  label: string;
  text?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/20 bg-black/45 px-2.5 font-mono text-[9px] uppercase tracking-[0.14em] text-[#F5F3EE] backdrop-blur-md transition-colors hover:border-[#E5C99B]/60 hover:bg-[#E5C99B] hover:text-[#0C1713]"
    >
      {children}
      {text ? <span className="film-control-text whitespace-nowrap">{text}</span> : null}
    </button>
  );
}

const PlayIcon = () => (
  <svg width="11" height="11" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
    <path d="M2.6 1.6 10.4 6l-7.8 4.4z" />
  </svg>
);

const PauseIcon = () => (
  <svg width="11" height="11" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
    <rect x="2.4" y="1.6" width="2.5" height="8.8" rx="0.5" />
    <rect x="7.1" y="1.6" width="2.5" height="8.8" rx="0.5" />
  </svg>
);

const SoundOnIcon = () => (
  <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true">
    <path d="M2 5.2h2.4L7.6 2.6v8.8L4.4 8.8H2z" fill="currentColor" />
    <path d="M9.6 4.6a3.4 3.4 0 0 1 0 4.8M11.4 3a5.6 5.6 0 0 1 0 8" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
  </svg>
);

const SoundOffIcon = () => (
  <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true">
    <path d="M2 5.2h2.4L7.6 2.6v8.8L4.4 8.8H2z" fill="currentColor" />
    <path d="M9.6 5.2l3 3.6M12.6 5.2l-3 3.6" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
  </svg>
);

const MinimiseIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path d="M4.4 1.6v2.8H1.6M7.6 10.4V7.6h2.8M4.4 4.4 1.6 1.6M7.6 7.6l2.8 2.8" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const ExpandIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path d="M1.6 4.4h2.8V1.6M10.4 7.6H7.6v2.8M4.4 4.4 1.6 1.6M7.6 7.6l2.8 2.8" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const FullscreenIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path d="M1.6 4.4V1.6h2.8M7.6 1.6h2.8v2.8M10.4 7.6v2.8H7.6M4.4 10.4H1.6V7.6" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * Film section between the stay estimator and the reservations block.
 * The admin panel sets the video and copy. The visitor can watch full screen
 * or minimise the video into a corner player that keeps playing, because the
 * same <video> element is moved (not remounted) between the two spots.
 */
export function FilmSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const slotRef = useRef<HTMLDivElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [minimized, setMinimized] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [inView, setInView] = useState(false);

  if (hostRef.current === null && typeof document !== 'undefined') {
    hostRef.current = document.createElement('div');
  }

  // Place the player host in the section, or in the page corner when minimised.
  useLayoutEffect(() => {
    const host = hostRef.current;
    const slot = slotRef.current;
    if (!host || !slot) return;
    host.className = minimized ? MINI_CLASSES : INLINE_CLASSES;
    const parent = minimized ? document.body : slot;
    if (host.parentElement !== parent) parent.appendChild(host);
  }, [minimized]);

  useEffect(
    () => () => {
      hostRef.current?.remove();
    },
    [],
  );

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = true;
    video.defaultMuted = true;
    return ensureAutoplay(video);
  }, []);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    const onBegin = () => setFullscreen(true);
    const onEnd = () => setFullscreen(false);
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('webkitfullscreenchange', onChange);
    document.addEventListener('webkitbeginfullscreen', onBegin);
    document.addEventListener('webkitendfullscreen', onEnd);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      document.removeEventListener('webkitfullscreenchange', onChange);
      document.removeEventListener('webkitbeginfullscreen', onBegin);
      document.removeEventListener('webkitendfullscreen', onEnd);
    };
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      threshold: 0.2,
    });
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  if (!film.enabled || !film.video.src) return null;

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => {});
    else video.pause();
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
  };

  const minimize = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    setMinimized(true);
  };

  const toggleFullscreen = () => {
    const host = hostRef.current as WebkitElement | null;
    const video = videoRef.current as WebkitVideo | null;
    if (!host || !video) return;

    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
      return;
    }

    const request = host.requestFullscreen?.bind(host) ?? host.webkitRequestFullscreen?.bind(host);
    if (request) {
      try {
        const result = request();
        if (result && typeof (result as Promise<void>).catch === 'function') {
          (result as Promise<void>).catch(() => {});
        }
      } catch {
        // Full screen is not available here.
      }
    } else {
      video.webkitEnterFullscreen?.();
    }
  };

  const player =
    hostRef.current &&
    createPortal(
      <div className="relative h-full w-full bg-black text-[#F5F3EE]">
        <video
          ref={videoRef}
          src={film.video.src}
          muted
          autoPlay
          loop
          playsInline
          disablePictureInPicture
          controlsList="nodownload noremoteplayback noplaybackrate"
          draggable={false}
          onContextMenu={(event) => event.preventDefault()}
          preload="auto"
          className="h-full w-full object-cover"
          onClick={togglePlay}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onVolumeChange={(event) => setMuted(event.currentTarget.muted)}
        />

        {minimized ? (
          <span className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 font-mono text-[8px] uppercase tracking-[0.16em] text-[#E5C99B]">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#E5C99B]" />
            Playing
          </span>
        ) : null}

        {!playing ? (
          <button
            type="button"
            onClick={togglePlay}
            aria-label="Play video"
            className="absolute inset-0 z-[1] flex items-center justify-center bg-[#06100C]/35 transition-colors hover:bg-[#06100C]/20"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#E5C99B] pl-0.5 text-[#0C1713] shadow-[0_10px_30px_rgba(0,0,0,0.45)]">
              <svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <path d="M3.6 1.8 13.4 8l-9.8 6.2z" />
              </svg>
            </span>
          </button>
        ) : null}

        <div className="film-bar absolute inset-x-0 bottom-0 z-[2] flex items-center justify-between gap-2 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3 pb-3 pt-10 sm:px-4 sm:pb-4">
          <div className="flex items-center gap-1.5">
            <ControlButton onClick={togglePlay} label={playing ? 'Pause video' : 'Play video'}>
              {playing ? <PauseIcon /> : <PlayIcon />}
            </ControlButton>
            <ControlButton onClick={toggleMute} label={muted ? 'Turn sound on' : 'Turn sound off'}>
              {muted ? <SoundOffIcon /> : <SoundOnIcon />}
            </ControlButton>
          </div>
          <div className="flex items-center gap-1.5">
            {minimized ? (
              <ControlButton onClick={() => setMinimized(false)} label="Show the video in the section" text="Expand">
                <ExpandIcon />
              </ControlButton>
            ) : (
              <ControlButton onClick={minimize} label="Minimise the video and keep it playing" text="Minimise">
                <MinimiseIcon />
              </ControlButton>
            )}
            <ControlButton
              onClick={toggleFullscreen}
              label={fullscreen ? 'Exit full screen' : 'Watch the video full screen'}
              text={fullscreen ? 'Exit' : 'Full screen'}
            >
              <FullscreenIcon />
            </ControlButton>
          </div>
        </div>
      </div>,
      hostRef.current,
    );

  return (
    <section
      ref={sectionRef}
      id="film"
      className="relative z-10 overflow-hidden bg-[linear-gradient(180deg,#1B362D_0%,#14271F_48%,#0C1713_100%)] px-5 pb-20 pt-32 sm:px-10 sm:pb-24 sm:pt-28"
    >
      <div className="relative mx-auto max-w-[1180px]">
        {/* The video sits at the top of the section. */}
        <div
          ref={slotRef}
          className="relative aspect-video w-full overflow-hidden rounded-[20px] border border-[#E5C99B]/15 bg-black/50"
        >
          {minimized ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#F5F3EE]/55">
                The film is playing in the corner
              </p>
              <button
                type="button"
                onClick={() => setMinimized(false)}
                className="glass-pill border-[#E5C99B]/45 bg-white/5 text-[#F5F3EE] hover:bg-[#E5C99B] hover:text-[#0C1713]"
              >
                Show video here
              </button>
            </div>
          ) : null}
        </div>

        <header className="mt-10 grid gap-6 sm:mt-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#C8A26A]/85">
              {film.eyebrow}
            </p>
            <h2 className="mt-4 text-balance text-[clamp(1.95rem,3.8vw,3.6rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-[#F5F3EE]">
              <RevealText text={film.title} active={inView} />
              {film.titleSerif ? (
                <>
                  <br />
                  <span className="font-serif font-normal italic text-[#E5C99B]">
                    <RevealText text={film.titleSerif} active={inView} delay={120} />
                  </span>
                </>
              ) : null}
            </h2>
          </div>
          <p className="max-w-[520px] text-[15px] leading-[1.7] text-[#F5F3EE]/65 lg:justify-self-end">
            {film.body}
          </p>
        </header>
      </div>
      {player}
    </section>
  );
}
