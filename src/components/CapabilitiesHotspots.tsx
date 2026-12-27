import { useEffect, useRef, useState } from 'react';
import { capabilities, skills, type Skill } from '../config/experienceConfig';
import { useRafFrame } from '../lib/useRafFrame';

interface CapabilitiesHotspotsProps {
  onSelect: (skill: Skill) => void;
  /** only animate while the chapter is on screen */
  active: boolean;
}

/**
 * Hotspot pins anchored to the chapter 6 asset. Positions come from the config
 * and sway on the same 0.4Hz opposing sine as the 3D subject, so they read as
 * pinned to the geometry rather than to the page.
 */
export function CapabilitiesHotspots({ onSelect, active }: CapabilitiesHotspotsProps) {
  const pins = useRef<Array<HTMLButtonElement | null>>([]);
  const pointerType = useRef('mouse');
  const [revealed, setRevealed] = useState<string | null>(null);

  // On touch screens the first tap shows the pin name (like hover on a
  // computer) and the next tap opens the sidebar (like a mouse click).
  useEffect(() => {
    if (!active) setRevealed(null);
  }, [active]);

  useEffect(() => {
    if (!revealed) return;
    const clear = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest('[data-hotspot-pin]')) return;
      setRevealed(null);
    };
    document.addEventListener('pointerdown', clear);
    return () => document.removeEventListener('pointerdown', clear);
  }, [revealed]);

  useRafFrame((_, elapsed) => {
    const time = elapsed * Math.PI * 2 * 0.4;
    pins.current.forEach((pin, index) => {
      if (!pin) return;
      const skill = skills[index];
      if (!skill) return;
      const dx = Math.sin(time + skill.swayPhase) * 6;
      const dy = Math.cos(time * 0.85 + skill.swayPhase) * 4.5;
      pin.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    });
  }, active);

  return (
    <div className="pointer-events-none absolute inset-0">
      {skills.map((skill, index) => (
        <button
          key={skill.id}
          type="button"
          ref={(element) => {
            pins.current[index] = element;
          }}
          data-hotspot-pin={skill.id}
          onPointerDown={(event) => {
            pointerType.current = event.pointerType || 'mouse';
          }}
          onClick={(event) => {
            const touch = event.detail > 0 && pointerType.current !== 'mouse';
            if (touch && revealed !== skill.id) {
              setRevealed(skill.id);
              return;
            }
            onSelect(skill);
          }}
          aria-label={`${skill.index}. ${skill.title}`}
          className={`group pointer-events-auto absolute flex h-10 min-w-[34px] items-center overflow-hidden rounded-[7px] border border-white/50 bg-white/[0.14] backdrop-blur-[8px] transition-[background-color,border-color] duration-300 hover:border-white/75 hover:bg-white/25 focus-visible:border-[#E5C99B] sm:h-8 sm:min-w-[30px] ${
            revealed === skill.id ? 'border-white/75 bg-white/25' : ''
          }`}
          style={{
            left: `min(${skill.position.x * 100}%, calc(100% - 72px))`,
            top: `${skill.position.y * 100}%`,
            transform: 'translate(-50%, -50%)',
          }}
        >
          <span className="flex h-10 w-[32px] shrink-0 items-center justify-center font-mono text-[11px] text-white sm:h-8 sm:w-[30px]">
            {skill.index}
          </span>
          <span className={`max-w-0 overflow-hidden whitespace-nowrap font-mono text-[10.5px] uppercase tracking-[0.1em] text-white opacity-0 transition-all duration-300 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] group-hover:max-w-[160px] group-hover:pl-1 group-hover:pr-3.5 group-hover:opacity-100 group-focus-visible:max-w-[160px] group-focus-visible:pl-1 group-focus-visible:pr-3.5 group-focus-visible:opacity-100 ${
            revealed === skill.id ? 'max-w-[160px] pl-1 pr-3.5 opacity-100' : ''
          }`}>
            {skill.name}
          </span>
        </button>
      ))}

      <p className="hint-hover pointer-events-none absolute bottom-8 left-1/2 -translate-x-1/2 font-mono text-[9px] uppercase tracking-[0.28em] text-white/50">
        {capabilities.hint}
      </p>
      <p className="hint-touch pointer-events-none absolute bottom-[88px] left-1/2 -translate-x-1/2 whitespace-nowrap font-mono text-[9px] uppercase tracking-[0.2em] text-[#F5F3EE]/65">
        {capabilities.hintTouch}
      </p>
    </div>
  );
}
