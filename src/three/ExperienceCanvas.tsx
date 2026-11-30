import { Suspense, useEffect, useMemo, useSyncExternalStore } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useFBO, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { chapters, preloadAssets, type Chapter } from '../config/experienceConfig';
import { getScrollVersion, scrollState, subscribeScroll } from '../lib/scroll';
import { bindPointer } from '../lib/pointer';
import { CameraRig } from './CameraRig';
import { LiquidTransition } from './LiquidTransition';
import { ChapterScene } from './SceneLayers';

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

export function ExperienceCanvas() {
  useEffect(() => {
    bindPointer();
  }, []);

  // phones get a lighter render target budget
  const compact =
    typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches;

  return (
    <div className="pointer-events-none fixed inset-0 z-0" aria-hidden="true">
      <Canvas
        dpr={compact ? [1, 1.5] : [1, 1.75]}
        gl={{
          antialias: false,
          alpha: false,
          powerPreference: 'high-performance',
          outputColorSpace: THREE.LinearSRGBColorSpace,
        }}
        camera={{ position: [0, 0, 5], fov: 45, near: 0.1, far: 60 }}
        onCreated={({ gl }) => {
          gl.setClearColor(new THREE.Color('#0C1713'), 1);
        }}
      >
        <Suspense fallback={null}>
          <Experience />
        </Suspense>
      </Canvas>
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
      <CameraRig />
      <LiquidTransition incoming={incomingRT.texture} outgoing={outgoingRT.texture} />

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
    </>
  );
}
