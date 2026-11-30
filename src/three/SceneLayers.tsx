import { useEffect, useMemo, useRef } from 'react';
import { createPortal, useFrame, useThree } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { Chapter, Framing, MediaAsset } from '../config/experienceConfig';
import { motion } from '../config/experienceConfig';
import { hexToVec3 } from '../lib/color';
import { dampPointer, pointer } from '../lib/pointer';
import {
  backdropFragmentShader,
  glowFragmentShader,
  particleFragmentShader,
  particleVertexShader,
  subjectFragmentShader,
  subjectVertexShader,
} from './shaders';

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
          <SubjectPlane
            asset={chapter.asset}
            framing={chapter.framing}
            texture={texture}
            tint={chapter.theme.accent}
            light={chapter.theme.light}
            blink={Boolean(chapter.framing?.blink)}
          />
        ) : (
          <SubjectModel asset={chapter.asset} framing={chapter.framing} />
        )
      ) : null}
      <Particles light={chapter.theme.light} />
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
/*  Image subject — the default, swap-ready path                              */
/* -------------------------------------------------------------------------- */

interface SubjectProps {
  asset: Extract<MediaAsset, { kind: 'image' }>;
  framing?: Framing;
  texture?: THREE.Texture;
  tint: string;
  light: boolean;
  blink: boolean;
}

function SubjectPlane({ asset, framing, texture, tint, light, blink }: SubjectProps) {
  const { size, camera } = useThree();
  const group = useRef<THREE.Group>(null);
  const mesh = useRef<THREE.Mesh>(null);

  const fov = (camera as THREE.PerspectiveCamera).fov ?? 45;
  const aspect = size.width / Math.max(1, size.height);

  const layout = useMemo(() => {
    const image = texture?.image as HTMLImageElement | undefined;
    const imageAspect = image && image.height ? image.width / image.height : 1.5;

    const visibleH = 2 * Math.tan(((fov * Math.PI) / 180) / 2) * 5;
    const visibleW = visibleH * aspect;
    const scale = (framing?.scale ?? 0.9) * (asset.zoom ?? 1);
    const planeH = visibleH * scale;
    const planeW = planeH * imageAspect;

    return {
      planeH,
      planeW,
      x: (framing?.x ?? 0) * (visibleW / 2),
      y: (framing?.y ?? 0) * (visibleH / 2),
    };
  }, [aspect, asset.zoom, fov, framing, texture]);

  const uniforms = useMemo(
    () => ({
      uImage: { value: texture ?? null },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uReveal: { value: 0 },
      uSway: { value: 0.02 },
      uTint: { value: new THREE.Vector3(...hexToVec3(tint)) },
    }),
    [texture, tint],
  );

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    uniforms.uTime.value = t;
    uniforms.uReveal.value = Math.min(1, uniforms.uReveal.value + delta * 1.6);

    if (!group.current) return;

    // damped 2.5D parallax
    dampPointer(2.2, delta);

    group.current.position.x = layout.x + pointer.x * layout.planeW * 0.012;
    group.current.position.y =
      layout.y + Math.sin(t * motion.floatSpeed) * motion.floatAmplitude + pointer.y * layout.planeH * 0.01;

    group.current.rotation.x = pointer.y * 0.033 + Math.sin(t * 0.35) * 0.006;
    group.current.rotation.y = pointer.x * 0.075 + Math.cos(t * 0.4) * 0.02;
    group.current.rotation.z =
      (framing?.rotate ?? 0) + Math.sin(t * motion.swaySpeed) * motion.swayAmplitude;

    if (mesh.current) {
      mesh.current.scale.setScalar(1 + Math.sin(t * 0.9) * 0.004);
    }
  });

  return (
    <group ref={group} position={[layout.x, layout.y, 0]}>
      <mesh ref={mesh} frustumCulled={false}>
        <planeGeometry args={[layout.planeW, layout.planeH, 48, 48]} />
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
          x={layout.planeW * -0.08}
          y={layout.planeH * 0.05}
          radius={layout.planeH * 0.055}
          light={light}
        />
      ) : null}
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  Optional real 3D model (GLTF) — same slot, same idle motion               */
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

  useFrame((state) => {
    if (!group.current) return;
    const t = state.clock.elapsedTime;
    group.current.position.y =
      (framing?.y ?? 0) * 1.2 + Math.sin(t * motion.floatSpeed) * motion.floatAmplitude;
    group.current.rotation.z = Math.sin(t * motion.swaySpeed) * motion.swayAmplitude;
    group.current.rotation.y = Math.cos(t * 0.4) * 0.02;
  });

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

/* -------------------------------------------------------------------------- */
/*  Bioluminescent bokeh particles                                            */
/* -------------------------------------------------------------------------- */

function Particles({ light }: { light: boolean }) {
  const { count, color, colorLight, size: pointSize } = motion.particles;

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);

    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 9;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 9;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 4;
      scales[i] = 0.45 + Math.random() * 1.15;
      phases[i] = Math.random() * Math.PI * 2;
      speeds[i] = motion.particles.riseMin + Math.random() * (motion.particles.riseMax - motion.particles.riseMin);
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    return geo;
  }, [count]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uOpacity: { value: light ? 0.22 : 0.5 },
      uSize: { value: pointSize },
      uColor: { value: new THREE.Vector3(...hexToVec3(light ? colorLight : color)) },
    }),
    [color, colorLight, light, pointSize],
  );

  useFrame((state) => {
    uniforms.uTime.value = state.clock.elapsedTime;
  });

  return (
    <points geometry={geometry} frustumCulled={false} renderOrder={2}>
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={particleVertexShader}
        fragmentShader={particleFragmentShader}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </points>
  );
}
