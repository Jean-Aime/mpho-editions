import { useEffect, useMemo, useRef, useState } from 'react';
import { stay, type StayControl, type StayResultId } from '../config/experienceConfig';

interface StayEstimatorProps {
  /** Sends a plain-text copy of the current estimate to the inquiry form. */
  onSummary?: (text: string) => void;
}
import { computeStay, type StayValues } from '../lib/stay';
import { currencyAmount } from '../lib/format';
import { setZone } from '../lib/scroll';

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Section 7 — the decoupled Private Stay & Retreat Estimator.
 * Set `stay.enableCalculator` to false to flow Section 6 straight into Section 8.
 */
export function StayEstimator({ onSummary }: StayEstimatorProps = {}) {
  const defaults = useMemo(
    () =>
      stay.controls.reduce((acc, control) => {
        acc[control.id] = clamp(control.defaultValue, control.min, control.max);
        return acc;
      }, {} as StayValues),
    [],
  );

  const [values, setValues] = useState<StayValues>(defaults);
  const [currencyCode, setCurrencyCode] = useState(stay.defaultCurrency);
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setZone('estimator');
      },
      { threshold: 0.3 },
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  const currency = stay.currencies.find((entry) => entry.code === currencyCode) ?? stay.currencies[0];
  const summary = computeStay(values, currency);

  const resultLabel = (id: StayResultId, fallback: string) =>
    stay.results.find((result) => result.id === id)?.label ?? fallback;

  useEffect(() => {
    if (!onSummary) return;
    const controlParts = stay.controls.map(
      (control) => `${values[control.id] ?? control.defaultValue} ${control.unit}`,
    );
    const resultParts = [
      `${resultLabel('estimate', 'Estimated stay')}: ${currencyAmount(summary.estimate, currency)} ${currency.code}`,
      `${resultLabel('conservation', 'Conservation contribution')}: ${currencyAmount(summary.conservation, currency)} ${currency.code}`,
      summary.exclusivity
        ? `${resultLabel('exclusivity', 'Exclusivity')}: ${summary.exclusivity}`
        : '',
      `${resultLabel('season', 'Season window')}: ${summary.seasonWindow}`,
    ].filter(Boolean);
    onSummary(
      `${controlParts.join(' · ')} — ${resultParts.join('; ')}.`,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, currencyCode, onSummary]);

  const setValue = (control: StayControl, next: number) => {
    if (!Number.isFinite(next)) return;
    setValues((current) => ({
      ...current,
      [control.id]: clamp(Math.round(next), control.min, control.max),
    }));
  };

  const valueFor = (id: StayResultId): string => {
    switch (id) {
      case 'exclusivity':
        return summary.exclusivity;
      case 'estimate':
        return currencyAmount(summary.estimate, currency);
      case 'conservation':
        return currencyAmount(summary.conservation, currency);
      case 'season':
      default:
        return summary.seasonWindow;
    }
  };
  const visibleResults = stay.results.filter(
    (result) => result.id !== 'exclusivity' || summary.exclusivity,
  );

  return (
    <section
      ref={sectionRef}
      id="stay-estimator"
      className="relative z-10 overflow-hidden bg-[linear-gradient(180deg,#0C1713_0%,#12241E_45%,#1B362D_100%)] px-5 pb-20 pt-28 sm:px-10 sm:pb-24 sm:pt-32"
    >
      {/* ambient brass embers */}
      <div className="pointer-events-none absolute inset-0 opacity-70" aria-hidden="true">
        {[
          ['12%', '18%', 3],
          ['78%', '12%', 2],
          ['64%', '46%', 2.5],
          ['28%', '62%', 1.8],
          ['88%', '72%', 2.2],
          ['44%', '30%', 1.6],
        ].map(([left, top, size], i) => (
          <span
            key={i}
            className="absolute animate-pulse-soft rounded-full bg-[#E5C99B] blur-[1px]"
            style={{
              left: left as string,
              top: top as string,
              width: `${size}px`,
              height: `${size}px`,
              animationDelay: `${i * 0.9}s`,
            }}
          />
        ))}
      </div>

      <div className="relative mx-auto max-w-[1180px]">
        <header>
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#C8A26A]/85">
            {stay.eyebrow}
          </p>
          <h2 className="mt-4 max-w-[820px] text-balance text-[clamp(1.95rem,3.8vw,3.8rem)] font-semibold leading-[1.08] tracking-[-0.035em] text-[#F5F3EE] sm:mt-5 sm:leading-[1.05]">
            {stay.headline}
          </h2>
          <p className="mt-4 max-w-[560px] text-[15px] leading-[1.6] text-[#F5F3EE]/65">
            {stay.subhead}
          </p>
        </header>

        <div className="mt-10 grid gap-6 sm:mt-12 lg:grid-cols-[1.35fr_0.9fr] lg:items-start">
          {/* ---------------------------------------------------------- */}
          {/* Your Retreat                                               */}
          {/* ---------------------------------------------------------- */}
          <div className="rounded-[20px] border border-[#E5C99B]/15 bg-white/[0.05] p-5 backdrop-blur-[16px] sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h3 className="text-[24px] font-semibold tracking-[-0.02em] text-[#F5F3EE]">
                {stay.panelTitle}
              </h3>
              <div className="flex rounded-full border border-white/15 bg-black/20 p-1">
                {stay.currencies.map((entry) => {
                  const active = entry.code === currency.code;
                  return (
                    <button
                      key={entry.code}
                      type="button"
                      onClick={() => setCurrencyCode(entry.code)}
                      aria-pressed={active}
                      className={`min-h-[36px] rounded-full px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors duration-300 ${
                        active ? 'bg-[#E5C99B] text-[#0C1713]' : 'text-white/55 hover:text-[#F5F3EE]'
                      }`}
                    >
                      {entry.code}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-8 space-y-7">
              {stay.controls.map((control) => {
                const value = values[control.id];
                const percent =
                  control.max > control.min
                    ? ((value - control.min) / (control.max - control.min)) * 100
                    : 0;

                return (
                  <div key={control.id}>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <label
                        htmlFor={`stay-${control.id}`}
                        className="text-[12px] leading-[1.4] text-[#F5F3EE]/65"
                      >
                        {control.label}
                      </label>
                      <span className="shrink-0 font-mono text-[12px] tabular-nums text-[#E5C99B]">
                        {value}
                        <span className="ml-1 text-[9px] uppercase tracking-[0.14em] text-[#F5F3EE]/35">
                          {control.unit}
                        </span>
                      </span>
                    </div>

                    <input
                      id={`stay-${control.id}`}
                      type="range"
                      className="stay-slider mt-3"
                      min={control.min}
                      max={control.max}
                      step={control.step}
                      value={value}
                      aria-valuetext={`${value} ${control.unit}`}
                      onChange={(event) => setValue(control, Number(event.target.value))}
                      style={{
                        backgroundImage: `linear-gradient(to right, #E5C99B ${percent}%, rgba(255,255,255,0.22) ${percent}%)`,
                        backgroundSize: '100% 2px',
                        backgroundPosition: '0 50%',
                        backgroundRepeat: 'no-repeat',
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* ---------------------------------------------------------- */}
          {/* Stay Summary                                                */}
          {/* ---------------------------------------------------------- */}
          <div className="relative overflow-hidden rounded-[20px] bg-[linear-gradient(160deg,#2E5244_0%,#1B362D_55%,#13251F_100%)] p-5 shadow-[inset_0_1px_0_rgba(229,201,155,0.2)] sm:p-8">
            <div
              className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-[#E5C99B]/12 blur-3xl"
              aria-hidden="true"
            />
            <h3 className="relative text-[24px] font-semibold tracking-[-0.02em] text-[#F5F3EE]">
              {stay.resultsTitle}
            </h3>

            <dl className="relative mt-6" aria-live="polite">
              {visibleResults.map((result, index) => (
                <div
                  key={result.id}
                  className={`flex items-start justify-between gap-6 py-4 ${
                    index === 0 ? '' : 'border-t border-white/15'
                  }`}
                >
                  <dt className="min-w-0 max-w-[168px] text-[12px] leading-[1.5] text-[#F5F3EE]/70">
                    {result.label}
                  </dt>
                  <dd
                    className={
                      result.id === 'estimate'
                        ? 'whitespace-nowrap text-right text-[clamp(1.55rem,2.1vw,1.95rem)] font-semibold leading-none tracking-[-0.03em] tabular-nums text-[#F5F3EE]'
                        : result.id === 'conservation'
                          ? 'whitespace-nowrap text-right text-[15px] font-medium leading-none tabular-nums text-[#E5C99B]'
                          : result.id === 'exclusivity'
                            ? 'text-right text-[12px] uppercase leading-[1.4] tracking-[0.08em] text-[#E5C99B]'
                            : 'max-w-[150px] text-right text-[10px] uppercase leading-[1.6] tracking-[0.12em] text-[#F5F3EE]/55'
                    }
                  >
                    {valueFor(result.id)}
                  </dd>
                </div>
              ))}
            </dl>

            <p className="relative mt-4 border-t border-white/12 pt-4 text-[11px] leading-[1.6] text-[#F5F3EE]/55">
              {stay.inclusions}
            </p>
            <p className="relative mt-3 text-[10px] leading-[1.7] text-[#F5F3EE]/35">
              {stay.disclaimer}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
