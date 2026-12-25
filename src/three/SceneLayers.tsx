import { useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { BackgroundContent, Theme } from '../config/experienceConfig';
import { hexToVec3 } from '../lib/color';
import {
  backdropFragmentShader,
  subjectFragmentShader,
  subjectVertexShader,
} from './shaders';
import { useVideoTexture } from './videoTexture';

/* -------------------------------------------------------------------------- */
/*  Shared background scene (one image or video behind all story sections)   */
/* -------------------------------------------------------------------------- */

/** Framing that matches the original hero composition. */
const BACKGROUND_FRAMING = { scale: 0.9, x: 0, y: 0.01 } as const;

interface BackgroundSceneProps {
  asset: BackgroundContent;
  theme: Theme;
  /** texture for an image background, loaded once by ExperienceCanvas */
  texture?: THREE.Texture;
}

export function BackgroundScene({ asset, theme, texture }: BackgroundSceneProps) {
  return (
    <>
      <Backdrop theme={theme} />
      {asset.kind === 'image' ? (
        texture ? (
          <MediaPlane
            texture={texture}
            mediaAspect={mediaAspectOf(texture)}
            zoom={asset.zoom}
            tint={theme.accent}
          />
        ) : null
      ) : (
        <BackgroundVideo src={asset.src} zoom={asset.zoom} tint={theme.accent} />
      )}
    </>
  );
}

function BackgroundVideo({ src, zoom, tint }: { src: string; zoom?: number; tint: string }) {
  const video = useVideoTexture(src);
  if (!video) return null;

  return (
    <MediaPlane texture={video.texture} mediaAspect={video.aspect} zoom={zoom} tint={tint} />
  );
}

function mediaAspectOf(texture: THREE.Texture): number {
  const image = texture.image as { width?: number; height?: number } | undefined;
  return image?.width && image.height ? image.width / image.height : 1.5;
}

/* -------------------------------------------------------------------------- */
/*  Backdrop gradient                                                         */
/* -------------------------------------------------------------------------- */

function Backdrop({ theme }: { theme: Theme }) {
  const uniforms = useMemo(
    () => ({
      uColorTop: { value: new THREE.Vector3(...hexToVec3(theme.top)) },
      uColorBottom: { value: new THREE.Vector3(...hexToVec3(theme.bottom)) },
      uAccent: { value: new THREE.Vector3(...hexToVec3(theme.accent)) },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
    }),
    [theme],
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
/*  Background plane — shared by images and videos                            */
/* -------------------------------------------------------------------------- */

interface MediaPlaneProps {
  texture: THREE.Texture;
  /** natural width / height of the image or video */
  mediaAspect: number;
  zoom?: number;
  tint: string;
}

function MediaPlane({ texture, mediaAspect, zoom, tint }: MediaPlaneProps) {
  const { size, camera } = useThree();

  const fov = (camera as THREE.PerspectiveCamera).fov ?? 45;
  const viewportAspect = size.width / Math.max(1, size.height);

  const placement = useMemo(() => {
    const visibleH = 2 * Math.tan(((fov * Math.PI) / 180) / 2) * 5;
    const visibleW = visibleH * viewportAspect;
    const zoomFactor = zoom ?? 1;
    // Phones and tablets always fill the screen (like object-fit: cover) so
    // landscape screens do not show dark bars around the media.
    const cover = size.width < 1024;
    const planeH = cover
      ? Math.max(visibleH, visibleW / mediaAspect) * zoomFactor
      : visibleH * BACKGROUND_FRAMING.scale * zoomFactor;
    const planeW = planeH * mediaAspect;

    return {
      planeH,
      planeW,
      x: BACKGROUND_FRAMING.x * (visibleW / 2),
      y: BACKGROUND_FRAMING.y * (visibleH / 2),
    };
  }, [fov, mediaAspect, viewportAspect, zoom, size.width]);

  const uniforms = useMemo(
    () => ({
      uImage: { value: texture },
      uOpacity: { value: 1 },
      uTint: { value: new THREE.Vector3(...hexToVec3(tint)) },
    }),
    [texture, tint],
  );

  return (
    <group position={[placement.x, placement.y, 0]}>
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
    </group>
  );
}
