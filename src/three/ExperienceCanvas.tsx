import {
  Component,
  Suspense,
  useMemo,
  useState,
  useSyncExternalStore,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useFBO, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { chapters, preloadAssets, type Chapter } from '../config/experienceConfig';
import { getScrollVersion, scrollState, subscribeScroll } from '../lib/scroll';
import { LiquidTransition } from './LiquidTransition';
import { ChapterScene } from './SceneLayers';
import { usePreloadVideo } from './videoTexture';

function VideoWarmup({ src }: { src: string }) {
  usePreloadVideo(src);
  return null;
}

/** Scene revealed after the final chapter (the calculator's backdrop). */
export const blankChapter: Chapter = {
  id: 'blank',
  slot: '[SECTION_7_BACKGROUND]',
  navLabel: '',
  displayIndex: null,
  scrollVh: 0,
  layout: 'narrative',
  theme: { top: '#2E5244', bottom: '#0C1713', accent: '#C8A26A', light: false },
};

const FALLBACK_PIXEL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const heroAsset = chapters[0]?.asset;
const fallbackAsset =
  heroAsset && (heroAsset.kind === 'image' || heroAsset.kind === 'video') ? heroAsset : undefined;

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

function StaticBackdrop() {
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#0C1713]">
      {fallbackAsset?.kind === 'image' ? (
        <img
          src={fallbackAsset.src}
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-65"
        />
      ) : fallbackAsset?.kind === 'video' ? (
        <video
          src={fallbackAsset.src}
          muted
          autoPlay
          loop
          playsInline
          preload="auto"
          className="absolute inset-0 h-full w-full object-cover opacity-65"
        />
      ) : null}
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

function Experience() {
  const { gl, scene, camera, size } = useThree();

  // Re-render only on discrete chapter / light-mode changes.
  const version = useSyncExternalStore(subscribeScroll, getScrollVersion, getScrollVersion);
  void version;

  const index = Math.min(scrollState.chapterIndex, chapters.length - 1);
  const outgoingChapter = chapters[index] ?? chapters[0];
  const incomingChapter = chapters[index + 1] ?? blankChapter;
  const warmupAsset = chapters[index + 2]?.asset;

  const paths = preloadAssets.length ? preloadAssets : [FALLBACK_PIXEL];
  const loadedTextures = useTexture(paths) as THREE.Texture[];

  const textureMap = useMemo(() => {
    const map = new Map<string, THREE.Texture>();
    paths.forEach((src, i) => {
      const texture = loadedTextures[i];
      if (texture) map.set(src, texture);
    });
    return map;
  }, [loadedTextures, paths]);

  const outScene = useMemo(() => new THREE.Scene(), []);
  const inScene = useMemo(() => new THREE.Scene(), []);

  const outgoingRT = useFBO(2, 2, { depthBuffer: false, stencilBuffer: false });
  const incomingRT = useFBO(2, 2, { depthBuffer: false, stencilBuffer: false });

  const textureFor = (chapter: Chapter): THREE.Texture | undefined =>
    chapter.asset?.kind === 'image' ? textureMap.get(chapter.asset.src) : undefined;

  useFrame(() => {
    const dpr = Math.min(gl.getPixelRatio(), 2);
    const width = Math.max(2, Math.floor(size.width * dpr));
    const height = Math.max(2, Math.floor(size.height * dpr));

    if (outgoingRT.width !== width || outgoingRT.height !== height) {
      outgoingRT.setSize(width, height);
      incomingRT.setSize(width, height);
    }

    gl.setRenderTarget(outgoingRT);
    gl.clear(true, true, true);
    gl.render(outScene, camera);

    gl.setRenderTarget(incomingRT);
    gl.clear(true, true, true);
    gl.render(inScene, camera);

    gl.setRenderTarget(null);
    gl.render(scene, camera);
  }, 1);

  return (
    <>
      <LiquidTransition
        sceneKey={`${outgoingChapter.id}|${incomingChapter.id}`}
        incoming={incomingRT.texture}
        outgoing={outgoingRT.texture}
      />

      <ChapterScene
        key={`out-${outgoingChapter.id}`}
        chapter={outgoingChapter}
        target={outScene}
        texture={textureFor(outgoingChapter)}
      />
      <ChapterScene
        key={`in-${incomingChapter.id}`}
        chapter={incomingChapter}
        target={inScene}
        texture={textureFor(incomingChapter)}
      />
      {warmupAsset?.kind === 'video' ? (
        <VideoWarmup key={`warmup-${warmupAsset.src}`} src={warmupAsset.src} />
      ) : null}
    </>
  );
}
