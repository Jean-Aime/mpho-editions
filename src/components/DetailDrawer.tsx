import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ensureAutoplay } from '../lib/autoplay';
import type { DrawerContent, DrawerMedia } from '../config/experienceConfig';
import { useFocusTrap } from '../lib/useFocusTrap';
import { BrandLogo } from './BrandMarks';
import { RevealText } from './RevealText';

interface DetailDrawerProps {
  content: DrawerContent | null;
  onClose: () => void;
}

function renderParagraphs(text: string) {
  const paragraphs = text
    .trim()
    .split(/\n[ \t]*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  return paragraphs.map((paragraph, index) => (
    <p key={`${index}-${paragraph.slice(0, 24)}`}>{paragraph}</p>
  ));
}

function DrawerBlock({
  label,
  body,
  separated = false,
}: {
  label: string;
  body: string;
  separated?: boolean;
}) {
  return (
    <section className={separated ? 'border-t border-[#0C1713]/10 pt-7' : ''}>
      <div className="flex items-start gap-2.5">
        <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#C8A26A]" />
        <h4 className="text-[14px] font-semibold leading-none tracking-[-0.01em] text-[#0C1713]">
          {label}
        </h4>
      </div>
      <div className="mt-3.5 space-y-3 text-[13.5px] leading-[1.7] text-[#33473C]">
        {renderParagraphs(body)}
      </div>
    </section>
  );
}

type WebkitVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };
type WebkitElement = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };

function MediaIconButton({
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
      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/25 bg-black/50 px-2.5 font-mono text-[8px] uppercase tracking-[0.12em] text-[#F5F3EE] backdrop-blur-md transition-colors hover:border-[#E5C99B]/60 hover:bg-[#E5C99B] hover:text-[#0C1713] sm:h-8 sm:px-2"
    >
      {children}
      {text ? <span className="whitespace-nowrap">{text}</span> : null}
    </button>
  );
}

const PlayIcon = () => (
  <svg width="10" height="10" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
    <path d="M2.6 1.6 10.4 6l-7.8 4.4z" />
  </svg>
);

const PauseIcon = () => (
  <svg width="10" height="10" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
    <rect x="2.4" y="1.6" width="2.5" height="8.8" rx="0.5" />
    <rect x="7.1" y="1.6" width="2.5" height="8.8" rx="0.5" />
  </svg>
);

const SoundOnIcon = () => (
  <svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden="true">
    <path d="M2 5.2h2.4L7.6 2.6v8.8L4.4 8.8H2z" fill="currentColor" />
    <path d="M9.6 4.6a3.4 3.4 0 0 1 0 4.8M11.4 3a5.6 5.6 0 0 1 0 8" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
  </svg>
);

const SoundOffIcon = () => (
  <svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden="true">
    <path d="M2 5.2h2.4L7.6 2.6v8.8L4.4 8.8H2z" fill="currentColor" />
    <path d="M9.6 5.2l3 3.6M12.6 5.2l-3 3.6" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
  </svg>
);

const FullscreenIcon = () => (
  <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path d="M1.6 4.4V1.6h2.8M7.6 1.6h2.8v2.8M10.4 7.6v2.8H7.6M4.4 10.4H1.6V7.6" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

function DrawerMediaBlock({ media, alt }: { media?: DrawerMedia; alt: string }) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    if (media?.kind !== 'video') return;
    const video = videoRef.current;
    if (!video) return;
    video.muted = true;
    video.defaultMuted = true;
    return ensureAutoplay(video);
  }, [media?.kind, media?.src]);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(hostRef.current) && document.fullscreenElement === hostRef.current);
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

  if (!media?.src) return null;
  const isVideo = media.kind === 'video';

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

  return (
    <div
      ref={hostRef}
      className={`drawer-media relative mt-7 shrink-0 overflow-hidden rounded-[14px] border border-[#0C1713]/10 ${
        isVideo ? 'bg-black' : 'bg-[#0C1713]/5'
      }`}
    >
      {isVideo ? (
        <>
          <video
            ref={videoRef}
            key={media.src}
            src={media.src}
            className="aspect-video w-full object-cover"
            muted
            loop
            autoPlay
            playsInline
            disablePictureInPicture
            controlsList="nodownload noremoteplayback noplaybackrate"
            draggable={false}
            onContextMenu={(event) => event.preventDefault()}
            preload="auto"
            aria-label={alt}
            onClick={togglePlay}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onVolumeChange={(event) => setMuted(event.currentTarget.muted)}
          />
          {!playing ? (
            <button
              type="button"
              onClick={togglePlay}
              aria-label="Play video"
              className="absolute inset-0 z-[1] flex items-center justify-center bg-black/25"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#E5C99B] pl-0.5 text-[#0C1713]">
                <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                  <path d="M3.6 1.8 13.4 8l-9.8 6.2z" />
                </svg>
              </span>
            </button>
          ) : null}
          <div className="drawer-media-bar absolute inset-x-0 bottom-0 z-[2] flex items-center justify-between gap-2 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-2.5 pb-2.5 pt-9">
            <div className="flex items-center gap-1.5">
              <MediaIconButton onClick={togglePlay} label={playing ? 'Pause video' : 'Play video'}>
                {playing ? <PauseIcon /> : <PlayIcon />}
              </MediaIconButton>
              <MediaIconButton
                onClick={toggleMute}
                label={muted ? 'Turn sound on' : 'Turn sound off'}
              >
                {muted ? <SoundOffIcon /> : <SoundOnIcon />}
              </MediaIconButton>
            </div>
            <MediaIconButton
              onClick={toggleFullscreen}
              label={fullscreen ? 'Exit full screen' : 'Watch the video full screen'}
              text={fullscreen ? 'Exit' : 'Full screen'}
            >
              <FullscreenIcon />
            </MediaIconButton>
          </div>
        </>
      ) : (
        <img src={media.src} alt={alt} className="aspect-video w-full object-cover" />
      )}
    </div>
  );
}

/** Left slide-over sidebar used by every chapter CTA, hotspot and footer link. */
export function DetailDrawer({ content, onClose }: DetailDrawerProps) {
  const [rendered, setRendered] = useState<DrawerContent | null>(content);
  /** false = entered (or entering), true = playing the exit transition */
  const [closing, setClosing] = useState(false);
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (content) {
      setRendered(content);
      setClosing(false);
      return;
    }

    setClosing(true);
    const timer = window.setTimeout(() => setRendered(null), 560);
    return () => window.clearTimeout(timer);
  }, [content]);

  useFocusTrap(Boolean(content), panelRef, onClose);

  if (!rendered) return null;

  return (
    <div
      className="fixed inset-0 z-[80]"
      style={{ pointerEvents: closing ? 'none' : 'auto' }}
      aria-hidden={closing}
    >
      <div
        role="presentation"
        onClick={onClose}
        className={`absolute inset-0 bg-[#06100C]/60 backdrop-blur-[3px] ${
          closing
            ? 'opacity-0 transition-opacity duration-500'
            : 'animate-[backdropIn_420ms_ease-out_both]'
        }`}
      />

      <aside
        ref={panelRef}
        className={`drawer-aside absolute left-0 top-0 flex h-full w-[min(420px,94vw)] flex-col sm:w-[min(420px,92vw)] ${
          closing
            ? '-translate-x-[110%] transition-transform duration-[520ms] [transition-timing-function:cubic-bezier(0.22,1,0.36,1)]'
            : 'animate-[drawerIn_560ms_cubic-bezier(0.22,1,0.36,1)_both]'
        }`}
        role="dialog"
        aria-modal="true"
        aria-label={rendered.title}
      >
        <div
          data-lenis-prevent
          className="drawer-panel relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain rounded-[18px] bg-[#F5F3EE] px-5 py-5 text-[#0C1713] shadow-[0_30px_80px_-20px_rgba(6,16,12,0.6)] sm:rounded-[20px] sm:px-7 sm:py-6"
        >
          {/* topographic watermark */}
          <svg
            className="pointer-events-none absolute -right-16 top-24 h-72 w-72 text-[#1B362D]/[0.09]"
            viewBox="0 0 320 320"
            fill="none"
            aria-hidden="true"
          >
            <ellipse cx="160" cy="176" rx="128" ry="52" stroke="currentColor" strokeWidth="1" />
            <ellipse cx="160" cy="170" rx="98" ry="38" stroke="currentColor" strokeWidth="1" />
            <ellipse cx="160" cy="164" rx="68" ry="25" stroke="currentColor" strokeWidth="1" />
            <ellipse cx="160" cy="159" rx="38" ry="12" stroke="currentColor" strokeWidth="0.8" />
            <circle cx="160" cy="58" r="3" fill="currentColor" />
          </svg>

          <header className="flex shrink-0 items-center justify-between">
            <BrandLogo tone="on-light" className="h-6 w-[96px] sm:h-7 sm:w-[112px]" />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close panel"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#0C1713]/12 text-[#0C1713] transition-colors hover:bg-[#1B362D] hover:text-[#F5F3EE]"
            >
              <svg width="13" height="13" viewBox="0 0 14 14" aria-hidden="true">
                <path d="M1 1l12 12M13 1L1 13" stroke="currentColor" strokeWidth="1.4" />
              </svg>
            </button>
          </header>

          <div className="mt-7 shrink-0 sm:mt-10">
            <p className="font-mono text-[9px] uppercase tracking-[0.28em] text-[#1B362D]/60">
              {rendered.kicker ?? 'Sanctuary detail'}
            </p>
            <h3 className="mt-3 text-[clamp(1.5rem,7vw,1.875rem)] font-semibold leading-[1.05] tracking-[-0.02em] text-[#0C1713]">
              <RevealText key={rendered.title} text={rendered.title} active={!closing} />
            </h3>
            <span className="mt-4 block h-px w-12 bg-[#C8A26A]" />
          </div>

          <DrawerMediaBlock key={rendered.media?.src} media={rendered.media} alt={rendered.title} />

          <div className="mt-7 shrink-0 space-y-6 pb-2 sm:mt-8 sm:space-y-7">
            <DrawerBlock label={rendered.fact.label} body={rendered.fact.body} />
            <DrawerBlock label={rendered.practice.label} body={rendered.practice.body} separated />
          </div>
        </div>
      </aside>
    </div>
  );
}
