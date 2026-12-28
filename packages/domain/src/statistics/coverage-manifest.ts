/**
 * Cell-completeness manifests, bulk-redistribution clearance gates, small-cell suppression,
 * uncompressed Next.js data-cache budget checks, and secondary-source anti-laundering guards.
 */
import type {
  BulkRedistributionStatus,
  FlowKind,
  StatisticalFlow,
  StratifiedObservation,
} from './types.js';

/** Hard per-exhibit ceiling (256 KB uncompressed UTF-8), ~7x below Next's 1.8 MB cache sentinel. */
export const MAX_EXHIBIT_UNCOMPRESSED_UTF8_BYTES = 256_000;

/** Minimum case count required before publishing a microdata stratum cell (e.g. USSC district x weight). */
export const MIN_PUBLIC_STRATUM_CELL_COUNT = 10;

export const COVERAGE_CELL_STATES = [
  'published',
  'partial',
  'suppressed_small_cell',
  'rights_gated',
  'not_measured',
  'not_yet_acquired',
] as const;

export type CoverageCellState = (typeof COVERAGE_CELL_STATES)[number];

export type CoverageManifestEntry = {
  readonly cellKey: string;
  readonly state: CoverageCellState;
  readonly reason?: string;
};

export type CoverageManifest = {
  readonly exhibitSlug: string;
  readonly expectedDimensionDescription: string;
  readonly cells: Readonly<Record<string, CoverageCellState>>;
  readonly notes?: Readonly<Record<string, string>>;
};

const PUBLIC_CLEARED_REDISTRIBUTION_STATUSES: ReadonlySet<BulkRedistributionStatus> = new Set([
  'public_domain_direct',
  'cc_by_open_replication',
  'written_permission_granted',
]);

/**
 * Secondary framing/synthesis custodians (`docs/research/context-data-source-matrix.md` §B–§C)
 * that may be cited as `artifacts` but must never be scraped or hashed as primary `observations`.
 */
export const SECONDARY_SYNTHESIS_SOURCE_IDS: ReadonlySet<string> = new Set([
  'epi-racial-disparities-chartbook',
  'economic-policy-institute',
  'prison-policy-initiative-profiles',
  'prison-policy-initiative',
  'brennan-center-voting',
  'pew-research-center',
  'sentencing-project',
  'urban-institute-explainer',
  'brookings-explainer',
]);

/**
 * Fail-closed check blocking restricted intermediary extracts (e.g. unapproved bulk IPUMS NHGIS,
 * ICPSR studies, or noncommercial polygons) from entering `published.*` or public CDN artifacts.
 */
export function assertPublicRedistributionCleared(
  status: BulkRedistributionStatus | undefined | null,
  sourcePolicyRef: string,
): void {
  if (!status || !PUBLIC_CLEARED_REDISTRIBUTION_STATUSES.has(status)) {
    throw new Error(
      `Source policy "${sourcePolicyRef}" lacks public bulk redistribution clearance (status="${status ?? 'unregistered'}")`,
    );
  }
}

/**
 * Enforces minimum cell-size suppression (`n >= 10`) on microdata-derived stratified observations
 * to prevent individual docket or respondent re-identification.
 */
export function assertSmallCellSuppressed(
  observation: Pick<StratifiedObservation, 'id' | 'estimate' | 'cellCount' | 'suppressionStatus'>,
): void {
  if (observation.suppressionStatus === 'published') {
    if (observation.estimate === null || !Number.isFinite(observation.estimate)) {
      throw new Error(
        `Published stratified observation "${observation.id}" requires a finite estimate`,
      );
    }
    if (
      observation.cellCount !== undefined &&
      observation.cellCount !== null &&
      observation.cellCount < MIN_PUBLIC_STRATUM_CELL_COUNT
    ) {
      throw new Error(
        `Stratified observation "${observation.id}" has cellCount=${observation.cellCount} (< ${MIN_PUBLIC_STRATUM_CELL_COUNT}) and must be suppressed`,
      );
    }
  } else if (observation.estimate !== null) {
    throw new Error(
      `Suppressed stratified observation "${observation.id}" (${observation.suppressionStatus}) must have estimate=null`,
    );
  }
}

/**
 * Measures uncompressed UTF-8 JSON bytes and fails if the exhibit payload exceeds 256 KB,
 * preventing Next.js `OVERSIZED_LIVE_CATALOG_SENTINEL` cache misses and Shared Pooler Egress spikes.
 */
export function assertExhibitPayloadWithinCacheBudget(payload: unknown): number {
  const serialized = JSON.stringify(payload);
  const byteLength = new TextEncoder().encode(serialized).byteLength;
  if (byteLength <= 0 || byteLength > MAX_EXHIBIT_UNCOMPRESSED_UTF8_BYTES) {
    throw new Error(
      `Exhibit payload size (${byteLength} uncompressed UTF-8 bytes) exceeds ${MAX_EXHIBIT_UNCOMPRESSED_UTF8_BYTES}-byte ceiling`,
    );
  }
  return byteLength;
}

/**
 * Rejects secondary synthesis chartbooks posing as primary statistical observations (`Ringer A4`).
 */
export function assertNoSecondarySourceObservationLaundering(
  observations: ReadonlyArray<{
    readonly observationId?: string;
    readonly id?: string;
    readonly provenance?: { readonly source: string };
    readonly source?: string;
  }>,
): void {
  for (const row of observations) {
    const rawSource = (row.provenance?.source ?? row.source ?? '').trim().toLowerCase();
    if (SECONDARY_SYNTHESIS_SOURCE_IDS.has(rawSource)) {
      const label = row.observationId ?? row.id ?? '<unnamed>';
      throw new Error(
        `Observation "${label}" launders secondary synthesis source "${rawSource}" as a primary observation; cite secondary syntheses as artifacts instead`,
      );
    }
  }
}

/**
 * Validates a statistical flow record, ensuring `origin === destination` only occurs on
 * `birth_residence_stock` stayer cells and never masquerades as a gross interval trip.
 */
export function assertValidStatisticalFlow(
  flow: Pick<
    StatisticalFlow,
    | 'id'
    | 'originJurisdictionId'
    | 'destinationJurisdictionId'
    | 'flowKind'
    | 'yearStart'
    | 'yearEnd'
    | 'observationDateOrSpan'
  >,
): void {
  if (!flow.observationDateOrSpan.trim()) {
    throw new Error(`StatisticalFlow "${flow.id}" requires observationDateOrSpan`);
  }
  if (flow.yearEnd < flow.yearStart) {
    throw new Error(
      `StatisticalFlow "${flow.id}" has inverted years (${flow.yearStart}..${flow.yearEnd})`,
    );
  }
  const sameEndpoint = flow.originJurisdictionId === flow.destinationJurisdictionId;
  const allowedSelfCellKinds: ReadonlySet<FlowKind> = new Set(['birth_residence_stock']);
  if (sameEndpoint && !allowedSelfCellKinds.has(flow.flowKind)) {
    throw new Error(
      `StatisticalFlow "${flow.id}" cannot have origin === destination ("${flow.originJurisdictionId}") for flowKind="${flow.flowKind}"`,
    );
  }
}

/**
 * Ensures every expected cell key in an exhibit's domain grid is explicitly accounted for in
 * `manifest.cells` (preventing silent missingness from rendering as zero or interpolated data).
 */
export function assertCoverageManifestComplete(
  manifest: CoverageManifest,
  expectedCellKeys: readonly string[],
): void {
  if (!manifest.exhibitSlug.trim()) {
    throw new Error('CoverageManifest.exhibitSlug must be non-empty');
  }
  const missing: string[] = [];
  for (const key of expectedCellKeys) {
    const state = manifest.cells[key];
    if (!state || !(COVERAGE_CELL_STATES as readonly string[]).includes(state)) {
      missing.push(key);
    }
  }
  if (missing.length > 0) {
    throw new Error(
      `CoverageManifest for "${manifest.exhibitSlug}" is missing explicit state for ${missing.length} cell(s): ${missing.slice(0, 5).join(', ')}`,
    );
  }
}
