/**
 * Statistics preserve units, source variables, margin of error, geography/boundary vintage and
 * observed/tabulated/derived/modeled status. A series defines the metric, an observation
 * reports one place/period estimate and a derived measurement records computation inputs.
 * Boundary versions constrain valid combinations independently of address geocoding.
 */

/** Stable id for a `StatisticalSeries` (the metric definition, not an individual reading). */
export type MetricId = string & { readonly __brand: 'MetricId' };

/** Stable id for a single `StatisticalObservation`. */
export type StatisticalObservationId = string & { readonly __brand: 'StatisticalObservationId' };

/** Stable id for a single `DerivedMeasurement`. */
export type DerivedMeasurementId = string & { readonly __brand: 'DerivedMeasurementId' };

function brandNonEmpty<T extends string>(value: string, label: string): T {
  if (!value.trim()) {
    throw new Error(`${label} must be non-empty`);
  }
  return value as T;
}

export function asMetricId(value: string): MetricId {
  return brandNonEmpty(value, 'MetricId');
}

export function asStatisticalObservationId(value: string): StatisticalObservationId {
  return brandNonEmpty(value, 'StatisticalObservationId');
}

export function asDerivedMeasurementId(value: string): DerivedMeasurementId {
  return brandNonEmpty(value, 'DerivedMeasurementId');
}

/**
 * Geography types a series can be published at. Mirrors `ExternalSourceGeography`
 * (`../external-data-sources.ts`) so a series' `geographyType` lines up with the same
 * vocabulary already used to register the datasets these series come from, rather than
 * inventing a second geography enum.
 */
export const STATISTICAL_GEOGRAPHY_TYPES = [
  'tract',
  'county',
  'block',
  'blockgroup',
  'address',
  'city',
  'school',
  'facility',
  'state',
  'nation',
  /** A modeled multi-county region whose extent is defined per decade (Lives Across the Decades). */
  'region',
] as const;

export type StatisticalGeographyType = (typeof STATISTICAL_GEOGRAPHY_TYPES)[number];

export function isStatisticalGeographyType(value: string): value is StatisticalGeographyType {
  return (STATISTICAL_GEOGRAPHY_TYPES as readonly string[]).includes(value);
}

/** Whether a series' values are counted as-is, or normalized against a denominator/universe. */
export const STATISTICAL_ESTIMATE_TYPES = [
  'count',
  'percentage',
  'rate',
  'ratio',
  'median',
  'mean',
  'index',
] as const;

export type StatisticalEstimateType = (typeof STATISTICAL_ESTIMATE_TYPES)[number];

export function isStatisticalEstimateType(value: string): value is StatisticalEstimateType {
  return (STATISTICAL_ESTIMATE_TYPES as readonly string[]).includes(value);
}

/** The reference-period shape a series is published on (single year vs. rolling estimate, etc). */
export const STATISTICAL_PERIOD_TYPES = [
  'point-in-time',
  '1-year-estimate',
  '5-year-estimate',
  'annual',
  'decennial',
  'custom-range',
] as const;

export type StatisticalPeriodType = (typeof STATISTICAL_PERIOD_TYPES)[number];

export function isStatisticalPeriodType(value: string): value is StatisticalPeriodType {
  return (STATISTICAL_PERIOD_TYPES as readonly string[]).includes(value);
}

/**
 * A metric definition: what is measured, from which source table/variable, at what
 * geography/estimate/period type. Does not carry any single reading — see
 * `StatisticalObservation` for that.
 */
export type StatisticalSeries = {
  readonly metricId: MetricId;
  /** Human-readable description of what this metric measures. */
  readonly metricDefinition: string;
  /** The population/denominator this measures (e.g. "households", "population 25+"). */
  readonly universe: string;
  readonly unit: string;
  /** e.g. "ACS 5-Year Detailed Tables", "FBI Hate Crime Statistics". */
  readonly sourceDataset: string;
  /** e.g. "B19013", "Table 6". */
  readonly sourceTable: string;
  /** e.g. "B19013_001E". */
  readonly sourceVariable: string;
  readonly geographyType: StatisticalGeographyType;
  readonly estimateType: StatisticalEstimateType;
  readonly periodType: StatisticalPeriodType;
};

/**
 * A single as-reported estimate for a series at one jurisdiction and reference period.
 * `status: 'observed'` is a transcription of what the source dataset reported. `'tabulated'`
 * is BlackStory's own weighted count from licensed microdata (IPUMS USA), which the source never
 * published and which must never be presented as if it had. Neither is derived or modeled.
 * See docs/methodology/lives-across-decades.md.
 *
 * `boundaryVersion` is the vintage/crosswalk key (generalizes the tractVintage constraint —
 * see module doc). Two observations may only be safely combined when their `boundaryVersion`
 * values match; combining across boundary versions requires an explicit crosswalk step this
 * module does not perform.
 */
export type StatisticalObservation = {
  readonly seriesId: MetricId;
  readonly jurisdictionId: string;
  /** Geography vintage/crosswalk key, e.g. "tract-2020", "tract-2010", "county-2020". */
  readonly boundaryVersion: string;
  /** The period this estimate covers, e.g. "2022", "2018-2022". */
  readonly referencePeriod: string;
  /** The source dataset's own release/vintage label, e.g. "ACS 2022 5-Year". */
  readonly datasetVintage: string;
  readonly estimate: number;
  readonly marginOfError?: number;
  readonly standardError?: number;
  readonly numerator?: number;
  readonly denominator?: number;
  /** Provenance link back to the source item this reading was transcribed from. */
  readonly sourceItemId: string;
  /** ISO 8601 timestamp of when this reading was captured. */
  readonly retrievedAt: string;
  readonly status: 'observed' | 'tabulated';
};

/**
 * A value computed from one or more observations or primary statutory rules — a sum, a rate,
 * a growth figure, a deterministic statutory calculation, or a model's output. `status`
 * distinguishes plain arithmetic combination (`'derived'`, e.g. a validated sum or ratio),
 * deterministic arithmetic from primary statute/rule text (`'statutory_rule'`, e.g. a written
 * mandatory-minimum threshold or matching formula), and a modeled/estimated/imputed value
 * (`'modeled'`, e.g. small-area estimation or a bounded policy simulation) — the three carry
 * different epistemic guarantees and must never be presented identically. There is no default:
 * every `DerivedMeasurement` must pick one explicitly.
 */
export type DerivedMeasurement = {
  readonly methodId: string;
  readonly methodVersion: string;
  readonly inputObservationIds: readonly string[];
  readonly value: number;
  readonly uncertainty?: number;
  /** Human-readable description of how `value` was computed — not executable code. */
  readonly formula: string;
  readonly assumptions: readonly string[];
  /** ISO 8601 timestamp of when this measurement was computed. */
  readonly generatedAt: string;
  readonly status: 'derived' | 'modeled' | 'statutory_rule';
};
