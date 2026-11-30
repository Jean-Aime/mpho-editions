import type { Currency } from '../config/experienceConfig';

/** Full-precision grouping, used for slider badges and summary values. */
export function groupNumber(value: number, locale = 'en-US'): string {
  return Math.round(value).toLocaleString(locale);
}

export function compactNumber(value: number): string {
  if (value >= 1_000_000) {
    const millions = value / 1_000_000;
    return `${millions % 1 === 0 ? millions.toFixed(0) : millions.toFixed(1)}M`;
  }
  if (value >= 1_000) {
    const thousands = value / 1_000;
    return `${thousands % 1 === 0 ? thousands.toFixed(0) : thousands.toFixed(1)}K`;
  }
  return String(Math.round(value));
}

export function currencyAmount(value: number, currency: Currency): string {
  return `${currency.symbol}${groupNumber(value, currency.locale)}`;
}
