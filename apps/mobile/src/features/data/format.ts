/**
 * Display formatters for Data page units — currency, percent, rates, months, ratios, and counts.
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
      return `${value.toLocaleString('en-US', { maximumFractionDigits: 1 })} per 100k`;
    case 'per_1k':
      return `${value.toLocaleString('en-US', { maximumFractionDigits: 1 })} per 1,000`;
    case 'years':
      return `${value.toLocaleString('en-US', { maximumFractionDigits: 1 })} years`;
    case 'months':
      return `${value.toLocaleString('en-US', { maximumFractionDigits: 0 })} mo`;
    case 'ratio':
      return `${value.toLocaleString('en-US', { maximumFractionDigits: 1 })}x`;
    case 'count':
      return value.toLocaleString('en-US', { maximumFractionDigits: 0 });
    default: {
      const _exhaustive: never = unit;
      return String(_exhaustive);
    }
  }
}

// Compact strip label: years and per-1,000 drop their unit; large USD/counts abbreviate to k.
export function formatStripValue(value: number, unit: DataValueUnit): string {
  if (unit === 'usd') return `$${(Math.round(value / 100) / 10).toLocaleString('en-US')}k`;
  if (unit === 'count' && value >= 10_000) {
    return `${Math.round(value / 1_000).toLocaleString('en-US')}k`;
  }
  if (unit === 'per_100k') return value.toLocaleString('en-US', { maximumFractionDigits: 1 });
  return unit === 'years' || unit === 'per_1k'
    ? value.toLocaleString('en-US', { maximumFractionDigits: 1 })
    : formatDataValue(value, unit);
}

export function formatCount(value: number): string {
  return value.toLocaleString('en-US');
}
