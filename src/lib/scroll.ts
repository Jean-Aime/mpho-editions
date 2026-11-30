import { chapterRanges, chapters, liquid } from '../config/experienceConfig';

export type Zone = 'chapters' | 'estimator' | 'final';

/**
 * Scroll state lives outside React. The pinned run writes one progress value
 * per frame; the WebGL layer and DOM layers read it in their own rAF loops.
 * React only re-renders on discrete changes (chapter, light mode, entry, zone).
 */
export const scrollState = {
  /** 0..1 across the whole pinned 3D chapter run */
  runProgress: 0,
  /** index into `chapters` */
  chapterIndex: 0,
  /** 0..1 progress inside the active chapter */
  local: 0,
  /** 0..1 inside the liquid-wipe window at the end of the chapter */
  transition: 0,
  /** normalised absolute scroll velocity, 0..1 */
  velocity: 0,
  /** raw scroll velocity from Lenis, px/frame */
  rawVelocity: 0,
  direction: 1 as 1 | -1,
  /** entry flow completed */
  entered: false,
  /** sound enabled */
  sound: false,
  /** active chapter uses the light palette */
  light: false,
  /** pinned run currently occupies the viewport */
  runActive: false,
  /** which part of the page the reader is in */
  zone: 'chapters' as Zone,
  /** bumped whenever a discrete value above changes */
  version: 0,
};

type Listener = () => void;
const listeners = new Set<Listener>();

export function subscribeScroll(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitScroll(): void {
  scrollState.version += 1;
  listeners.forEach((listener) => listener());
}

export const getScrollVersion = (): number => scrollState.version;

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** Which chapter segment a run progress value falls into. */
export function chapterAt(progress: number): { index: number; local: number } {
  const p = clamp01(progress);
  let index = chapterRanges.length - 1;
  for (let i = 0; i < chapterRanges.length; i += 1) {
    if (p < chapterRanges[i].end - 1e-7) {
      index = i;
      break;
    }
  }
  const range = chapterRanges[index];
  const local = range.end > range.start ? clamp01((p - range.start) / (range.end - range.start)) : 0;
  return { index, local };
}

/** True when the incoming chapter is the light-mode chapter and we are most of the way in. */
function resolveLight(index: number, transition: number): boolean {
  const current = chapters[index]?.theme.light ?? false;
  const next = chapters[index + 1]?.theme.light ?? false;
  return transition > 0.5 ? next : current;
}

/**
 * Called by the ScrollTrigger on every scroll frame.
 * Returns true when a discrete (React-visible) value changed.
 */
export function setRunProgress(progress: number, direction: number, rawVelocity: number): void {
  const { index, local } = chapterAt(progress);
  const prevIndex = scrollState.chapterIndex;
  const prevLight = scrollState.light;

  // a chapter may override the global hold (the hero starts its wipe at once)
  const hold = chapters[index]?.holdFraction ?? liquid.holdFraction;
  const wipeWindow = Math.max(0.0001, 1 - hold);
  const transition = clamp01((local - hold) / wipeWindow);

  scrollState.runProgress = clamp01(progress);
  scrollState.chapterIndex = index;
  scrollState.local = local;
  scrollState.transition = transition;
  scrollState.direction = direction >= 0 ? 1 : -1;
  scrollState.rawVelocity = rawVelocity;
  scrollState.velocity = clamp01(Math.abs(rawVelocity) / liquid.velocityNorm);
  scrollState.light = resolveLight(index, transition);

  if (prevIndex !== index || prevLight !== scrollState.light) {
    emitScroll();
  }
}

export function setRunActive(active: boolean): void {
  if (scrollState.runActive === active) return;
  scrollState.runActive = active;
  emitScroll();
}

export function setEntered(entered: boolean): void {
  if (scrollState.entered === entered) return;
  scrollState.entered = entered;
  emitScroll();
}

export function setSoundOn(sound: boolean): void {
  if (scrollState.sound === sound) return;
  scrollState.sound = sound;
  emitScroll();
}

/** Which page zone is on screen — drives the HUD index highlight. */
export function setZone(zone: Zone): void {
  if (scrollState.zone === zone) return;
  scrollState.zone = zone;
  emitScroll();
}

/** progress of the outgoing chapter, 0..1, used by DOM layers */
export function chapterOpacity(index: number): number {
  return index === scrollState.chapterIndex ? 1 : 0;
}

export const chapterCount = chapters.length;
export const lastChapterIndex = chapters.length - 1;
