import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { liquid } from '../config/experienceConfig';
import { damp } from '../lib/pointer';
import { scrollState } from '../lib/scroll';
import { transitionFragmentShader, transitionVertexShader } from './shaders';

interface LiquidTransitionProps {
  /** identifies the mounted outgoing/incoming scene pair */
  sceneKey: string;
  incoming: THREE.Texture;
  outgoing: THREE.Texture;
}

/**
 * Full-screen post pass compositing the two offscreen render targets through
 * the liquid-wave shader. The sweep runs bottom-to-top only while scrolling
 * forward; scrolling back switches chapters with a hard cut.
 */
export function LiquidTransition({ sceneKey, incoming, outgoing }: LiquidTransitionProps) {
  const { size } = useThree();
  const eased = useRef(0);
  const lastTarget = useRef(0);
  const pairRef = useRef(sceneKey);
  const chapterRef = useRef(scrollState.chapterIndex);

  const uniforms = useMemo(
    () => ({
      uOutgoing: { value: outgoing },
      uIncoming: { value: incoming },
      uProgress: { value: 0 },
      uTime: { value: 0 },
      uVelocity: { value: 0 },
      uAspect: { value: 1 },
      uAmpMin: { value: liquid.amplitudeMin },
      uAmpMax: { value: liquid.amplitudeMax },
      uFeather: { value: liquid.feather },
    }),
    [incoming, outgoing],
  );

  useFrame((state, delta) => {
    const target = scrollState.transition;
    const chapter = scrollState.chapterIndex;
    const sceneChanged = pairRef.current !== sceneKey;
    const chapterChanged = chapter !== chapterRef.current;

    if (sceneChanged) {
      // React has just mounted the new outgoing/incoming pair. Progress 0
      // shows the new outgoing chapter, which is the image that was already
      // filling the screen as the previous pair's incoming chapter.
      pairRef.current = sceneKey;
      chapterRef.current = chapter;
      eased.current = 0;
      lastTarget.current = target;
    } else if (chapterChanged) {
      // The scroll state already points at the next chapter, but the WebGL
      // scenes have not swapped yet. Hold the cover frame so the previous
      // chapter can never flash back for a frame at the handoff.
      eased.current = scrollState.direction < 0 ? 0 : 1;
    } else if (target < lastTarget.current - 1e-4 || scrollState.direction < 0) {
      // The waterline may only rise. When the scrub value retreats (the reader
      // scrolls back), the sheet never sweeps down: it cuts to the current
      // chapter instead.
      eased.current = 0;
      lastTarget.current = target;
    } else {
      eased.current = damp(eased.current, target, 6.0, Math.min(delta, 0.05));
      if (Math.abs(eased.current - target) < 0.0004) eased.current = target;
      lastTarget.current = target;
    }

    uniforms.uProgress.value = eased.current;
    uniforms.uTime.value = state.clock.elapsedTime;
    uniforms.uVelocity.value = scrollState.velocity;
    uniforms.uAspect.value = size.width / Math.max(1, size.height);
  });

  return (
    <mesh frustumCulled={false} renderOrder={50}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={transitionVertexShader}
        fragmentShader={transitionFragmentShader}
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}
