/**
 * Shared, frame-clean pointer state.
 * Written once on window pointermove, damped by the camera rig / hotspots.
 * Kept outside React so pointer movement never triggers a re-render.
 */
export const pointer = {
  /** damped normalized position, -1..1 */
  x: 0,
  y: 0,
  /** raw target, -1..1 (y up) */
  targetX: 0,
  targetY: 0,
};

let bound = false;

export function bindPointer() {
  if (bound || typeof window === 'undefined') return;
  bound = true;

  const onMove = (event: PointerEvent) => {
    pointer.targetX = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.targetY = -((event.clientY / window.innerHeight) * 2 - 1);
  };

  window.addEventListener('pointermove', onMove, { passive: true });
}

/** Smooth exponential damping (frame-rate independent). */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export function dampPointer(lambda: number, dt: number) {
  pointer.x = damp(pointer.x, pointer.targetX, lambda, dt);
  pointer.y = damp(pointer.y, pointer.targetY, lambda, dt);
}
