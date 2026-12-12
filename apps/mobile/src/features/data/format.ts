/**
 * Display formatters for Data page units — currency, percent, rates, months.
 */
import type { DataValueUnit } from './types';

export function formatDataValue(value: number, unit: DataValueUnit): string {
  switch (unit) {
    case 'usd':
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 0,
      }).format(value);
    case 'percent':
      return `${value.toLocaleString('en-US', { maximumFractionDigits: 1 })}%`;
    case 'per_100k':
      return `${value.toLocaleString('en-US', { maximumFractionDigits: 0 })} per 100k`;
    case 'per_1k':
      return `${value.toLocaleString('en-US', { maximumFractionDigits: 1 })} per 1,000`;
    case 'years':
      return `${value.toLocaleString('en-US', { maximumFractionDigits: 1 })} years`;
    case 'months':
      return `${value.toLocaleString('en-US', { maximumFractionDigits: 0 })} mo`;
    default: {
      const _exhaustive: never = unit;
      return String(_exhaustive);
    }
  }
}

// The strip prints twelve values; years and per-1,000 say their unit once in the legend; dollars print as thousands to fit.
export function formatStripValue(value: number, unit: DataValueUnit): string {
  if (unit === 'usd') return `$${(Math.round(value / 100) / 10).toLocaleString('en-US')}k`;
  return unit === 'years' || unit === 'per_1k'
    ? value.toLocaleString('en-US', { maximumFractionDigits: 1 })
    : formatDataValue(value, unit);
}

export function formatCount(value: number): string {
  return value.toLocaleString('en-US');
}
