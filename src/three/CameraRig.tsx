import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import { chapters, motion } from '../config/experienceConfig';
import { dampPointer, pointer } from '../lib/pointer';
import { scrollState } from '../lib/scroll';

/**
 * Damped camera rig.
 *  - mouse parallax with exponential damping (~0.04 per frame at 60fps)
 *  - per-chapter depth drift so each chapter has its own camera keyframe
 *  - subtle counter-rotation look-at offset (±0.03 rad)
 */
export function CameraRig() {
  const initialised = useRef(false);

  useFrame((state, delta) => {
    const camera = state.camera as THREE.PerspectiveCamera;
    if (!initialised.current) {
      camera.position.set(0, 0, 5);
      initialised.current = true;
    }

    dampPointer(2.5, delta);

    const chapter = chapters[scrollState.chapterIndex];
    const next = chapters[Math.min(scrollState.chapterIndex + 1, chapters.length - 1)];
    const wipe = scrollState.transition;

    const baseZ = (chapter?.framing?.scale ?? 1) > 1.3 ? 4.82 : 5;
    const nextZ = (next?.framing?.scale ?? 1) > 1.3 ? 4.82 : 5;
    // the sine bow returns to 0 at the end of every chapter, so the dolly keeps
    // moving through the hold without snapping when the chapter switches
    const targetZ =
      baseZ + (nextZ - baseZ) * wipe - Math.sin(scrollState.local * Math.PI) * motion.chapterDolly;

    const targetX = pointer.x * motion.parallaxX;
    const targetY = pointer.y * motion.parallaxY;

    camera.position.x += (targetX - camera.position.x) * motion.parallaxDamping;
    camera.position.y += (targetY - camera.position.y) * motion.parallaxDamping;
    camera.position.z += (targetZ - camera.position.z) * motion.cameraLerp;

    camera.lookAt(
      pointer.x * -motion.lookAtSway,
      pointer.y * -motion.lookAtSway,
      0,
    );
  });

  return null;
}
