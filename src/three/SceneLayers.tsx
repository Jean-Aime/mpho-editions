import { useEffect, useMemo, useRef } from 'react';
import { createPortal, useFrame, useThree } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { Chapter, ChapterLayout, Framing, MediaAsset } from '../config/experienceConfig';
import { motion } from '../config/experienceConfig';
import { hexToVec3 } from '../lib/color';
import {
  backdropFragmentShader,
  glowFragmentShader,
  subjectFragmentShader,
  subjectVertexShader,
} from './shaders';
import { useVideoTexture } from './videoTexture';

/* -------------------------------------------------------------------------- */
/*  Chapter scene (portaled into one of the offscreen render targets)        */
/* -------------------------------------------------------------------------- */

interface ChapterSceneProps {
  chapter: Chapter;
  target: THREE.Scene;
  texture?: THREE.Texture;
}

export function ChapterScene({ chapter, target, texture }: ChapterSceneProps) {
  return createPortal(
    <>
      <Backdrop chapter={chapter} />
      {chapter.asset ? (
        chapter.asset.kind === 'image' ? (
          <ImageSubject
            asset={chapter.asset}
            framing={chapter.framing}
            layout={chapter.layout}
            texture={texture}
            tint={chapter.theme.accent}
            light={chapter.theme.light}
          />
        ) : chapter.asset.kind === 'video' ? (
          <VideoSubject
            asset={chapter.asset}
            framing={chapter.framing}
            layout={chapter.layout}
            tint={chapter.theme.accent}
            light={chapter.theme.light}
          />
        ) : (
          <SubjectModel asset={chapter.asset} framing={chapter.framing} />
        )
      ) : null}
    </>,
    target,
  );
}

/* -------------------------------------------------------------------------- */
/*  Backdrop gradient                                                         */
/* -------------------------------------------------------------------------- */

function Backdrop({ chapter }: { chapter: Chapter }) {
  const uniforms = useMemo(
    () => ({
      uColorTop: { value: new THREE.Vector3(...hexToVec3(chapter.theme.top)) },
      uColorBottom: { value: new THREE.Vector3(...hexToVec3(chapter.theme.bottom)) },
      uAccent: { value: new THREE.Vector3(...hexToVec3(chapter.theme.accent)) },
      uHorizon: {
        value: new THREE.Vector3(...hexToVec3(chapter.theme.horizon ?? chapter.theme.accent)),
      },
      uHorizonOn: { value: chapter.theme.horizon ? 1 : 0 },
      uLight: { value: chapter.theme.light ? 1 : 0 },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
    }),
    [chapter],
  );

  useFrame((state) => {
    uniforms.uTime.value = state.clock.elapsedTime;
  });

  return (
    <mesh frustumCulled={false} renderOrder={-10}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`}
        fragmentShader={backdropFragmentShader}
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

/* -------------------------------------------------------------------------- */
/*  Static subject plane — shared by images and videos                        */
/* -------------------------------------------------------------------------- */

interface MediaPlaneProps {
  framing?: Framing;
  /** chapter layout decides whether the subject stacks above the copy */
  layout?: ChapterLayout;
  texture: THREE.Texture;
  /** natural width / height of the image or video */
  mediaAspect: number;
  zoom?: number;
  tint: string;
  light: boolean;
  blink?: boolean;
}

const STACKED_LAYOUTS: ChapterLayout[] = ['right', 'left', 'macro-right', 'adapt'];

function MediaPlane({
  framing,
  layout: chapterLayout,
  texture,
  mediaAspect,
  zoom,
  tint,
  light,
  blink,
}: MediaPlaneProps) {
  const { size, camera } = useThree();

  const fov = (camera as THREE.PerspectiveCamera).fov ?? 45;
  const viewportAspect = size.width / Math.max(1, size.height);

  const placement = useMemo(() => {
    const visibleH = 2 * Math.tan(((fov * Math.PI) / 180) / 2) * 5;
    const visibleW = visibleH * viewportAspect;
    const zoomFactor = zoom ?? 1;
    const portrait = viewportAspect <= 0.95;
    const stacked = portrait && chapterLayout && STACKED_LAYOUTS.includes(chapterLayout);

    if (stacked) {
      // Keep the media as a wide band in the upper part of the screen, then
      // leave the lower area to the aligned copy. Width is capped so portrait
      // screens do not crop away most of the subject.
      const fittedH = Math.min(visibleH * 0.52, (visibleW * 1.35) / mediaAspect);
      const planeH = fittedH * zoomFactor;
      const planeW = planeH * mediaAspect;

      return {
        planeH,
        planeW,
        x: (framing?.x ?? 0) * visibleW * 0.18,
        y: (0.64 - 0.5) * visibleH + (framing?.y ?? 0) * visibleH * 0.08,
      };
    }

    const scale = (framing?.scale ?? 0.9) * zoomFactor;
    const planeH = visibleH * scale;
    const planeW = planeH * mediaAspect;

    return {
      planeH,
      planeW,
      x: (framing?.x ?? 0) * (visibleW / 2),
      y: (framing?.y ?? 0) * (visibleH / 2),
    };
  }, [chapterLayout, fov, framing, mediaAspect, viewportAspect, zoom]);

  const uniforms = useMemo(
    () => ({
      uImage: { value: texture },
      uOpacity: { value: 1 },
      uTint: { value: new THREE.Vector3(...hexToVec3(tint)) },
    }),
    [texture, tint],
  );

  return (
    <group position={[placement.x, placement.y, 0]} rotation={[0, 0, framing?.rotate ?? 0]}>
      <mesh frustumCulled={false}>
        <planeGeometry args={[placement.planeW, placement.planeH]} />
        <shaderMaterial
          uniforms={uniforms}
          vertexShader={subjectVertexShader}
          fragmentShader={subjectFragmentShader}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {blink ? (
        <BlinkGlow
          x={placement.planeW * -0.08}
          y={placement.planeH * 0.05}
          radius={placement.planeH * 0.055}
          light={light}
        />
      ) : null}
    </group>
  );
}

interface ImageSubjectProps {
  asset: Extract<MediaAsset, { kind: 'image' }>;
  framing?: Framing;
  layout?: ChapterLayout;
  texture?: THREE.Texture;
  tint: string;
  light: boolean;
}

function ImageSubject({ asset, framing, layout, texture, tint, light }: ImageSubjectProps) {
  if (!texture) return null;

  const image = texture.image as { width?: number; height?: number } | undefined;
  const mediaAspect = image?.width && image.height ? image.width / image.height : 1.5;

  return (
    <MediaPlane
      framing={framing}
      layout={layout}
      texture={texture}
      mediaAspect={mediaAspect}
      zoom={asset.zoom}
      tint={tint}
      light={light}
      blink={Boolean(framing?.blink)}
    />
  );
}

interface VideoSubjectProps {
  asset: Extract<MediaAsset, { kind: 'video' }>;
  framing?: Framing;
  layout?: ChapterLayout;
  tint: string;
  light: boolean;
}

function VideoSubject({ asset, framing, layout, tint, light }: VideoSubjectProps) {
  const video = useVideoTexture(asset.src);
  if (!video) return null;

  return (
    <MediaPlane
      framing={framing}
      layout={layout}
      texture={video.texture}
      mediaAspect={video.aspect}
      zoom={asset.zoom}
      tint={tint}
      light={light}
      blink={Boolean(framing?.blink)}
    />
  );
}

/* -------------------------------------------------------------------------- */
/*  Optional real 3D model (GLTF) — same slot                                 */
/* -------------------------------------------------------------------------- */

function SubjectModel({
  asset,
  framing,
}: {
  asset: Extract<MediaAsset, { kind: 'model' }>;
  framing?: Framing;
}) {
  const { scene, animations } = useGLTF(asset.src);
  const group = useRef<THREE.Group>(null);
  const { actions } = useAnimations(animations, group);

  const prepared = useMemo(() => {
    const clone = scene.clone(true);
    const box = new THREE.Box3().setFromObject(clone);
    const dims = new THREE.Vector3();
    box.getSize(dims);
    const factor = (3.4 * (framing?.scale ?? 1)) / Math.max(0.001, dims.y);
    return { clone, factor, centerY: (box.min.y + box.max.y) / 2 };
  }, [scene, framing]);

  useEffect(() => {
    const clip = asset.idleClip ? actions[asset.idleClip] : Object.values(actions)[0];
    if (!clip) return;
    clip.reset().fadeIn(0.6).play();
    clip.timeScale = asset.idleTimeScale ?? motion.idleTimeScale;
    return () => {
      clip.fadeOut(0.4);
    };
  }, [actions, asset]);

  return (
    <group ref={group} position={[(framing?.x ?? 0) * 3, (framing?.y ?? 0) * 1.2, 0]}>
      <primitive
        object={prepared.clone}
        scale={[prepared.factor, prepared.factor, prepared.factor]}
        position={[0, -prepared.centerY * prepared.factor, 0]}
      />
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  Macro blink / core pulse (section 4 micro-life)                          */
/* -------------------------------------------------------------------------- */

function BlinkGlow({ x, y, radius, light }: { x: number; y: number; radius: number; light: boolean }) {
  const mesh = useRef<THREE.Mesh>(null);
  const state = useRef({ phase: 0, next: 4.5 + Math.random() * 2.5 });

  const uniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Vector3(...hexToVec3(light ? '#1B362D' : '#E5C99B')) },
      uIntensity: { value: 0.25 },
    }),
    [light],
  );

  useFrame((_, delta) => {
    const data = state.current;
    data.next -= delta;
    if (data.next <= 0) {
      data.phase = 1;
      data.next = motion.blinkInterval[0] + Math.random() * (motion.blinkInterval[1] - motion.blinkInterval[0]);
    }
    data.phase = Math.max(0, data.phase - delta * 3.6);
    const blink = Math.sin(data.phase * Math.PI);
    const breathe = 0.18 + Math.sin(performance.now() * 0.0009) * 0.05;
    uniforms.uIntensity.value = breathe + blink * 0.75;
    if (mesh.current) mesh.current.scale.setScalar(1 + blink * 0.18);
  });

  return (
    <mesh ref={mesh} position={[x, y, 0.2]} frustumCulled={false}>
      <circleGeometry args={[radius, 48]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`}
        fragmentShader={glowFragmentShader}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </mesh>
  );
}
