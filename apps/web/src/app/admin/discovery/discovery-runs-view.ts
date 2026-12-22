/**
 * Pure view helpers for the discovery campaign runs desk table and summary strip.
 */
import type { AdminBadgeTone } from '@repo/ui/admin';

export type DiscoveryRunRow = {
  readonly status?: string;
  readonly itemsExpected?: number;
  readonly itemsProcessed?: number;
  readonly survivors?: number;
  readonly accepted?: number;
};

/** Survivors counts are optional on each run; the column appears because the row type defines `survivors`. */
export function shouldShowSurvivorsColumn(_rows: readonly DiscoveryRunRow[]): boolean {
  return true;
}

export function formatSurvivorCount(value: number | undefined): string {
  if (value === undefined) return '—';
  return String(value);
}

export function discoveryStatusTone(status: string | undefined): AdminBadgeTone {
  const normalized = (status ?? '').toLowerCase();
  if (normalized === 'completed' || normalized === 'succeeded' || normalized === 'ok') {
    return 'success';
  }
  if (normalized === 'running' || normalized === 'in_progress' || normalized === 'queued') {
    return 'accent';
  }
  if (normalized === 'failed' || normalized === 'error' || normalized === 'aborted') {
    return 'danger';
  }
  if (normalized === 'partial' || normalized === 'degraded' || normalized === 'warning') {
    return 'warning';
  }
  return 'muted';
}

export type YieldBarData = {
  readonly numerator: number;
  readonly denominator: number;
  readonly percent: number;
  readonly label: string;
  readonly isProgress: boolean;
};

/** Computes a proportional flat-matte yield or progress bar when numeric totals exist. */
export function computeYieldBar(row: DiscoveryRunRow): YieldBarData | null {
  const processed = row.itemsProcessed ?? 0;
  const expected = row.itemsExpected ?? 0;
  const survivors = row.survivors;

  if (survivors !== undefined && processed > 0) {
    const percent = Math.max(0, Math.min(100, Math.round((survivors / processed) * 100)));
    return {
      numerator: survivors,
      denominator: processed,
      percent,
      label: `${survivors.toLocaleString()} / ${processed.toLocaleString()} yield`,
      isProgress: false,
    };
  }
  if (expected > 0) {
    const percent = Math.max(0, Math.min(100, Math.round((processed / expected) * 100)));
    return {
      numerator: processed,
      denominator: expected,
      percent,
      label: `${processed.toLocaleString()} / ${expected.toLocaleString()} processed`,
      isProgress: true,
    };
  }
  return null;
}

export type DiscoveryRunSummary = {
  readonly totalRuns: number;
  readonly completedRuns: number;
  readonly failedRuns: number;
  readonly totalSurvivors: number;
  readonly totalProcessed: number;
};

export function summarizeDiscoveryRuns(rows: readonly DiscoveryRunRow[]): DiscoveryRunSummary {
  let completedRuns = 0;
  let failedRuns = 0;
  let totalSurvivors = 0;
  let totalProcessed = 0;

  for (const row of rows) {
    const tone = discoveryStatusTone(row.status);
    if (tone === 'success') completedRuns += 1;
    if (tone === 'danger') failedRuns += 1;
    totalSurvivors += row.survivors ?? 0;
    totalProcessed += row.itemsProcessed ?? 0;
  }

  return {
    totalRuns: rows.length,
    completedRuns,
    failedRuns,
    totalSurvivors,
    totalProcessed,
  };
}
