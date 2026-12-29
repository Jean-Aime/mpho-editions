import { stay, type Currency, type StayControl, type StayRole } from '../config/experienceConfig';

export interface StaySummary {
  /** "25% of Property" … "Full Private Buyout" */
  exclusivity: string;
  /** stay & experiences in the selected currency */
  estimate: number;
  /** community & habitat contribution in the selected currency */
  conservation: number;
  /** which sanctuary / season the dates fall into */
  seasonWindow: string;
  /** pre-conversion subtotal, for anything that needs the base figure */
  subtotal: number;
}

export type StayValues = Record<string, number>;

/** Older content has no role; work it out from the slider id. */
export function stayRole(control: StayControl): StayRole {
  if (control.id === 'guests' && (!control.role || control.role === 'per-night')) {
    return 'guest-multiplier';
  }
  if (control.id === 'suites' && control.role === 'per-night') return 'suites';
  if (control.role) return control.role;
  switch (control.id) {
    case 'nights':
      return 'nights';
    case 'guests':
      return 'guest-multiplier';
    case 'suites':
      return 'suites';
    case 'permits':
    case 'rituals':
      return 'once';
    default:
      return 'none';
  }
}

/** Older content keeps its prices in stay.rates; new sliders carry their own. */
function stayPrice(control: StayControl): number {
  if (typeof control.price === 'number' && Number.isFinite(control.price)) return control.price;
  const { rates } = stay;
  switch (control.id) {
    case 'suites':
      return rates.suiteNightly ?? 0;
    case 'permits':
      return rates.permitFee ?? 0;
    case 'rituals':
      return rates.ritualFee ?? 0;
    default:
      return 0;
  }
}

/**
 * Flexible stay estimate, driven by the sliders the admin made:
 *   suite price × suites × nights × guests
 *   + other sliders priced per night
 *   + every slider that is priced once
 *   conserve = subtotal × conservationRate
 */
export function computeStay(values: StayValues, currency: Currency): StaySummary {
  const { rates, suitesPerProperty, seasonWindow } = stay;
  const controls = Array.isArray(stay.controls) ? stay.controls : [];

  const valueOf = (control: StayControl) => {
    const value = Number(values[control.id]);
    return Number.isFinite(value) ? value : Number(control.defaultValue) || 0;
  };

  const nightsControl = controls.find((control) => stayRole(control) === 'nights');
  const guestsControl = controls.find((control) => stayRole(control) === 'guest-multiplier');
  const nights = nightsControl ? valueOf(nightsControl) : 1;
  const guests = guestsControl ? valueOf(guestsControl) : 1;

  let subtotal = 0;
  let suites: number | null = null;

  controls.forEach((control) => {
    const role = stayRole(control);
    if (role === 'suites') {
      suites = valueOf(control);
      subtotal += nights * guests * suites * stayPrice(control);
    } else if (role === 'per-night') {
      subtotal += nights * valueOf(control) * stayPrice(control);
    } else if (role === 'once') {
      subtotal += valueOf(control) * stayPrice(control);
    }
  });

  const estimate = Math.round(subtotal * currency.rate);
  const conservation = Math.round(subtotal * (rates.conservationRate ?? 0) * currency.rate);

  const perProperty = Number(suitesPerProperty) > 0 ? Number(suitesPerProperty) : 1;
  const fullBuyout = suites === null ? false : suites >= perProperty;
  const exclusivity =
    suites === null
      ? 'Private Sanctuary'
      : fullBuyout
        ? 'Full Private Buyout'
        : `${Math.min(100, Math.round((suites / perProperty) * 100))}% of Property`;

  return {
    exclusivity,
    estimate,
    conservation,
    seasonWindow: fullBuyout ? seasonWindow.buyout : seasonWindow.standard,
    subtotal,
  };
}
