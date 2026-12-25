import {
  Component,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import { Canvas } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { background, chapters } from '../config/experienceConfig';
import { ensureAutoplay } from '../lib/autoplay';
import { BackgroundScene } from './SceneLayers';

const FALLBACK_PIXEL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function supportsWebGL2() {
  const canvas = document.createElement('canvas');
  try {
    const context = canvas.getContext('webgl2');
    if (!context) return false;
    context.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

/** Muted looping video that keeps retrying autoplay until a phone allows it. */
function AutoplayVideo({ src, className }: { src: string; className: string }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = true;
    video.defaultMuted = true;
    return ensureAutoplay(video);
  }, [src]);

  return (
    <video
      ref={videoRef}
      src={src}
      muted
      autoPlay
      loop
      playsInline
      disablePictureInPicture
      controlsList="nodownload noremoteplayback noplaybackrate"
      draggable={false}
      onContextMenu={(event) => event.preventDefault()}
      preload="auto"
      className={className}
    />
  );
}

/** Fallback when WebGL is not available: the same shared background as a DOM layer. */
function StaticBackdrop() {
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#0C1713]">
      {background.kind === 'image' ? (
        <img
          src={background.src}
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-65"
        />
      ) : (
        <AutoplayVideo
          src={background.src}
          className="absolute inset-0 h-full w-full object-cover opacity-65"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-[#0C1713]/20 via-[#0C1713]/25 to-[#0C1713]" />
    </div>
  );
}

class CanvasFallbackBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, _info: ErrorInfo) {
    console.warn('WebGL rendering failed; using the static backdrop.', error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function ExperienceCanvas() {
  const [webGLAvailable, setWebGLAvailable] = useState(() => supportsWebGL2());

  // phones get a lighter render target budget
  const compact =
    typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches;

  return (
    <div className="pointer-events-none fixed inset-0 z-0" aria-hidden="true">
      {webGLAvailable ? (
        <CanvasFallbackBoundary fallback={<StaticBackdrop />}>
          <Canvas
            dpr={compact ? [1, 1.25] : [1, 2]}
            gl={{
              antialias: false,
              alpha: false,
              powerPreference: 'high-performance',
              outputColorSpace: THREE.LinearSRGBColorSpace,
            }}
            camera={{ position: [0, 0, 5], fov: 45, near: 0.1, far: 60 }}
            onCreated={({ gl }) => {
              gl.domElement.addEventListener(
                'webglcontextlost',
                () => setWebGLAvailable(false),
                { once: true },
              );
              gl.setClearColor(new THREE.Color('#0C1713'), 1);
            }}
          >
            <Suspense fallback={null}>
              <Experience />
            </Suspense>
          </Canvas>
        </CanvasFallbackBoundary>
      ) : (
        <StaticBackdrop />
      )}
    </div>
  );
}

/**
 * One scene for the whole story: the shared background stays still while the
 * chapter copy scrolls over it.
 */
function Experience() {
  const isImage = background.kind === 'image';
  const paths = isImage && background.src ? [background.src] : [FALLBACK_PIXEL];
  const loaded = useTexture(paths) as THREE.Texture[];

  return (
    <BackgroundScene
      asset={background}
      theme={chapters[0].theme}
      texture={isImage ? loaded[0] : undefined}
    />
  );
}
