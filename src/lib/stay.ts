import { stay, type Currency, type StayFieldId } from '../config/experienceConfig';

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

export type StayValues = Record<StayFieldId, number>;

/**
 * Deterministic stay estimate:
 *   stay      = nights × (suites × 1450 + guests × 260)
 *             + permits × 1500
 *             + rituals × 180
 *   conserve  = stay × 12%
 *
 * Defaults (4 · 2 · 1 · 2 · 3) → $11,420, with $1,370 contributed.
 */
export function computeStay(values: StayValues, currency: Currency): StaySummary {
  const { rates, suitesPerProperty, seasonWindow } = stay;

  const subtotal =
    values.nights * (values.suites * rates.suiteNightly + values.guests * rates.guestNightly) +
    values.permits * rates.permitFee +
    values.rituals * rates.ritualFee;

  const estimate = Math.round(subtotal * currency.rate);
  const conservation = Math.round(subtotal * rates.conservationRate * currency.rate);

  const fullBuyout = values.suites >= suitesPerProperty;
  const exclusivity = fullBuyout
    ? 'Full Private Buyout'
    : `${Math.round((values.suites / suitesPerProperty) * 100)}% of Property`;

  return {
    exclusivity,
    estimate,
    conservation,
    seasonWindow: fullBuyout ? seasonWindow.buyout : seasonWindow.standard,
    subtotal,
  };
}
