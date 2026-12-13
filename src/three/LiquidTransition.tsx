import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { liquid } from '../config/experienceConfig';
import { hexToVec3 } from '../lib/color';
import { damp } from '../lib/pointer';
import { scrollState } from '../lib/scroll';
import { transitionFragmentShader, transitionVertexShader } from './shaders';

interface LiquidTransitionProps {
  incoming: THREE.Texture;
  outgoing: THREE.Texture;
}

/**
 * Full-screen post pass compositing the two offscreen render targets through
 * the liquid-wave shader. The sweep runs bottom-to-top only while scrolling
 * forward; scrolling back switches chapters with a hard cut.
 */
export function LiquidTransition({ incoming, outgoing }: LiquidTransitionProps) {
  const { size } = useThree();
  const eased = useRef(0);
  const lastTarget = useRef(0);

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
      uRimColor: { value: new THREE.Vector3(...hexToVec3(liquid.rimColor)) },
      uRimIntensity: { value: liquid.rimIntensity },
      uAberration: { value: liquid.aberration },
    }),
    [incoming, outgoing],
  );

  useFrame((state, delta) => {
    const target = scrollState.transition;
    // The waterline may only rise. When the scrub value retreats (the reader
    // scrolls back), the sheet never sweeps down: it cuts to the current
    // chapter instead.
    if (target < lastTarget.current - 1e-4 || scrollState.direction < 0) {
      eased.current = 0;
    } else {
      eased.current = damp(eased.current, target, 4.2, Math.min(delta, 0.05));
      if (Math.abs(eased.current - target) < 0.0004) eased.current = target;
    }
    lastTarget.current = target;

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
