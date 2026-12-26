/**
 * Scope-matching, causal-identification, and direct single-hop crosswalk guards.
 *
 * Enforces the boundary between:
 *   - Mode 3 (Allowed): Displaying peer-reviewed quasi-experimental estimates locked to the
 *     exact geography, period, and sample universe estimated in the paper, anchored to a
 *     reviewed canonical claim.
 *   - Mode 4 (Forbidden): Multiplying a multi-city/CZ/national coefficient (`beta`) onto a
 *     single neighborhood, city, or campus to fabricate local effect numbers or local CIs,
 *     or chaining non-transitive 2-hop area crosswalks.
 */

export const IDENTIFICATION_STRATEGIES = [
  'boundary_discontinuity',
  'difference_in_differences',
  'instrumental_variables',
  'regression_discontinuity_bunching',
  'natural_experiment',
  'historical_reconstruction',
  'descriptive_decomposition',
] as const;

export type IdentificationStrategy = (typeof IDENTIFICATION_STRATEGIES)[number];

export const QUASI_EXPERIMENTAL_STRATEGIES = [
  'boundary_discontinuity',
  'difference_in_differences',
  'instrumental_variables',
  'regression_discontinuity_bunching',
  'natural_experiment',
] as const;

export type QuasiExperimentalStrategy = (typeof QUASI_EXPERIMENTAL_STRATEGIES)[number];

export const ESTIMAND_TYPES = [
  'ATE',
  'ATT',
  'LATE',
  'local_RDD',
  'bunching_excess',
  'historical_reconstruction',
  'descriptive_decomposition',
] as const;

export type EstimandType = (typeof ESTIMAND_TYPES)[number];

export const ESTIMATION_GEOGRAPHY_KINDS = [
  'nation',
  'region',
  'state',
  'commuting_zone',
  'cbsa',
  'federal_district',
  'county',
  'city',
  'tract',
  'border_band',
  'statutory_threshold_window',
] as const;

export type EstimationGeographyKind = (typeof ESTIMATION_GEOGRAPHY_KINDS)[number];

export const STUDY_RELATION_TYPES = [
  'competing_estimate_same_estimand',
  'complementary_outcome_channel',
  'scope_boundary',
  'null_replication',
] as const;

export type StudyRelationType = (typeof STUDY_RELATION_TYPES)[number];

export type StudyFinding = {
  readonly id: string;
  readonly doi: string;
  readonly citationShort: string;
  readonly title: string;
  readonly authors: readonly string[];
  readonly publicationYear: number;
  readonly venue: string;
  readonly identificationStrategy: IdentificationStrategy;
  readonly estimandType: EstimandType;
  readonly clearsCausalGate: boolean;
  readonly causalClaimId?: string | null;
  readonly estimationGeographyKind: EstimationGeographyKind;
  readonly inSampleCount?: number | null;
  readonly inSampleJurisdictionIds: readonly string[];
  readonly treatmentSummary: string;
  readonly treatmentWindow: string;
  readonly outcomeWindow: string;
  readonly outcomeMetricId?: string | null;
  readonly effectEstimate?: number | null;
  readonly effectUnit?: string | null;
  readonly ciLower?: number | null;
  readonly ciUpper?: number | null;
  readonly sampleUniverse: string;
  readonly limitations: readonly string[];
  readonly rivalContextNote: string;
  readonly sourceUrl: string;
  readonly retrievedAt: string;
  readonly contentHash: string;
};

export type StudyRelation = {
  readonly findingId: string;
  readonly relatedFindingId: string;
  readonly relationType: StudyRelationType;
  readonly summaryNote: string;
};

const DOI_PATTERN = /^10\.\d{4,9}\/\S+$/;

function requireNonEmpty(value: string | undefined | null, label: string): void {
  if (!value || !value.trim()) {
    throw new Error(`${label} must be non-empty`);
  }
}

export function isQuasiExperimentalStrategy(
  strategy: IdentificationStrategy,
): strategy is QuasiExperimentalStrategy {
  return (QUASI_EXPERIMENTAL_STRATEGIES as readonly string[]).includes(strategy);
}

/**
 * Fail-closed publication validator for an empirical study finding.
 */
export function assertStudyFindingPublishable(study: StudyFinding): void {
  requireNonEmpty(study.id, 'study.id');
  requireNonEmpty(study.doi, 'study.doi');
  if (!DOI_PATTERN.test(study.doi.trim())) {
    throw new Error(`study.doi "${study.doi}" must be a valid DOI starting with 10.<registrant>/`);
  }
  requireNonEmpty(study.citationShort, 'study.citationShort');
  requireNonEmpty(study.title, 'study.title');
  if (study.authors.length < 1 || study.authors.some((a) => !a.trim())) {
    throw new Error('study.authors must include at least one non-empty author');
  }
  if (!Number.isInteger(study.publicationYear) || study.publicationYear < 1800) {
    throw new Error(`study.publicationYear "${study.publicationYear}" is invalid`);
  }
  requireNonEmpty(study.venue, 'study.venue');
  requireNonEmpty(study.treatmentSummary, 'study.treatmentSummary');
  requireNonEmpty(study.treatmentWindow, 'study.treatmentWindow');
  requireNonEmpty(study.outcomeWindow, 'study.outcomeWindow');
  requireNonEmpty(study.sampleUniverse, 'study.sampleUniverse');
  requireNonEmpty(study.sourceUrl, 'study.sourceUrl');
  requireNonEmpty(study.retrievedAt, 'study.retrievedAt');
  requireNonEmpty(study.contentHash, 'study.contentHash');

  if (study.limitations.length < 1 || study.limitations.some((item) => !item.trim())) {
    throw new Error('study.limitations must contain at least one explicit limitation');
  }
  if (!study.rivalContextNote || study.rivalContextNote.trim().length < 15) {
    throw new Error(
      'study.rivalContextNote must explain competing/complementary scholarship (>= 15 chars)',
    );
  }
  if (
    study.ciLower !== undefined &&
    study.ciLower !== null &&
    study.ciUpper !== undefined &&
    study.ciUpper !== null &&
    study.ciUpper < study.ciLower
  ) {
    throw new Error(`study confidence interval inverted: [${study.ciLower}, ${study.ciUpper}]`);
  }
  if (
    study.inSampleCount !== undefined &&
    study.inSampleCount !== null &&
    (!Number.isInteger(study.inSampleCount) || study.inSampleCount < 1)
  ) {
    throw new Error('study.inSampleCount must be a positive integer when provided');
  }

  if (study.clearsCausalGate) {
    if (!isQuasiExperimentalStrategy(study.identificationStrategy)) {
      throw new Error(
        `study "${study.id}" cannot set clearsCausalGate=true with strategy "${study.identificationStrategy}"`,
      );
    }
    requireNonEmpty(
      study.causalClaimId,
      'study.causalClaimId (required when clearsCausalGate=true)',
    );
  }
}

export type DisplayTargetScope = {
  readonly jurisdictionId: string;
  readonly geographyKind:
    EstimationGeographyKind | 'neighborhood' | 'township' | 'municipality' | 'institution_site';
  /** Parent/containing jurisdictions (e.g. Bronzeville -> Chicago -> Cook County -> Chicago CZ). */
  readonly ancestorJurisdictionIds?: readonly string[];
};

export type StudyDisplayEligibility = {
  readonly displayMode: 'scope_matched_study' | 'macro_study_context';
  /** Always false when target is finer than the study's estimation unit (blocks Mode 4 transfer). */
  readonly allowLocalEffectAttribution: boolean;
  readonly inStudySample: boolean | 'unenumerated_sample';
  readonly scopeBadgeLabel: string;
};

const GEOGRAPHY_GRAIN_RANK: Readonly<Record<DisplayTargetScope['geographyKind'], number>> = {
  nation: 7,
  statutory_threshold_window: 7,
  region: 6,
  state: 5,
  commuting_zone: 4,
  cbsa: 4,
  federal_district: 4,
  county: 3,
  city: 2,
  township: 2,
  municipality: 2,
  tract: 1,
  border_band: 1,
  neighborhood: 0,
  institution_site: 0,
};

/**
 * Determines how a peer-reviewed study finding may be presented alongside a selected place.
 * Blocks local effect-transfer (`Mode 4`): a multi-CZ or multi-MSA study's point estimate and
 * confidence interval remain scoped to the paper's sample estimator when viewing a finer place.
 */
export function evaluateStudyDisplayEligibility(
  study: StudyFinding,
  target: DisplayTargetScope,
): StudyDisplayEligibility {
  const studyRank = GEOGRAPHY_GRAIN_RANK[study.estimationGeographyKind];
  const targetRank = GEOGRAPHY_GRAIN_RANK[target.geographyKind];

  const candidateIds = new Set<string>([
    target.jurisdictionId,
    ...(target.ancestorJurisdictionIds ?? []),
  ]);

  const inStudySample: boolean | 'unenumerated_sample' =
    study.inSampleJurisdictionIds.length === 0
      ? 'unenumerated_sample'
      : study.inSampleJurisdictionIds.some((id) => candidateIds.has(id));

  const isFinerThanEstimationUnit = targetRank < studyRank;
  const allowLocalEffectAttribution =
    !isFinerThanEstimationUnit && study.inSampleCount === 1 && inStudySample === true;

  const countPrefix =
    study.inSampleCount !== undefined && study.inSampleCount !== null
      ? `${study.inSampleCount} `
      : '';
  const unitLabel = study.estimationGeographyKind.replaceAll('_', ' ');

  return {
    displayMode: isFinerThanEstimationUnit ? 'macro_study_context' : 'scope_matched_study',
    allowLocalEffectAttribution,
    inStudySample,
    scopeBadgeLabel: isFinerThanEstimationUnit
      ? `Study scope: ${countPrefix}${unitLabel} sample (${study.treatmentWindow})`
      : `Estimated at ${countPrefix}${unitLabel} level (${study.treatmentWindow})`,
  };
}

export const CROSSWALK_ALLOCATION_BASES = [
  'exact_containment',
  'land_area_only',
  'contemporaneous_enumeration_weighted',
  'census_block_pop_weighted',
  'census_block_housing_weighted',
] as const;

export type CrosswalkAllocationBasis = (typeof CROSSWALK_ALLOCATION_BASES)[number];

export type DirectJurisdictionCrosswalk = {
  readonly id: string;
  readonly fromJurisdictionId: string;
  readonly fromVintage: string;
  readonly toJurisdictionId: string;
  readonly toVintage: string;
  readonly allocationBasis: CrosswalkAllocationBasis;
  readonly weightFromInTo?: number | null;
  readonly weightToInFrom?: number | null;
  readonly coverageFraction?: number | null;
  /** Number of pairwise hops used to produce this crosswalk; must be 1 (never 2-hop multiplied). */
  readonly hopCount?: number;
};

const PRE_1970_VINTAGE = /^(17|18|19[0-6])\d/;

/**
 * Enforces direct single-hop geometric/enumeration crosswalk integrity:
 *  - Rejects multi-hop pairwise weight multiplication (`hopCount > 1`).
 *  - Rejects 2020/modern block-housing weights on pre-1970 historical polygons (which assign 0
 *    weight to Grade D Black blocks demolished during 1945-1975 urban renewal/highway cuts).
 *  - Rejects reallocating population or household rates over `land_area_only` overlays.
 */
export function assertDirectSingleHopCrosswalk(
  crosswalk: DirectJurisdictionCrosswalk,
  options: { readonly reallocatesPopulationOrRates?: boolean } = {},
): { readonly unmappedFraction: number | null } {
  if ((crosswalk.hopCount ?? 1) !== 1) {
    throw new Error(
      `Crosswalk "${crosswalk.id}" uses ${crosswalk.hopCount} hops; multi-hop pairwise weight multiplication is non-transitive and forbidden`,
    );
  }
  if (
    crosswalk.fromJurisdictionId === crosswalk.toJurisdictionId &&
    crosswalk.fromVintage === crosswalk.toVintage
  ) {
    throw new Error(
      `Crosswalk "${crosswalk.id}" cannot map an identical jurisdiction and vintage to itself`,
    );
  }
  if (
    crosswalk.allocationBasis === 'census_block_housing_weighted' &&
    PRE_1970_VINTAGE.test(crosswalk.fromVintage.trim())
  ) {
    throw new Error(
      `Crosswalk "${crosswalk.id}" cannot weight pre-1970 polygon (${crosswalk.fromVintage}) by modern housing counts (post-treatment demolition bias)`,
    );
  }
  if (options.reallocatesPopulationOrRates && crosswalk.allocationBasis === 'land_area_only') {
    throw new Error(
      `Crosswalk "${crosswalk.id}" has allocationBasis="land_area_only" and may only assert spatial overlap, not population or rate reallocation`,
    );
  }
  for (const [label, val] of [
    ['weightFromInTo', crosswalk.weightFromInTo],
    ['weightToInFrom', crosswalk.weightToInFrom],
    ['coverageFraction', crosswalk.coverageFraction],
  ] as const) {
    if (val !== undefined && val !== null && (!Number.isFinite(val) || val < 0 || val > 1)) {
      throw new Error(`Crosswalk "${crosswalk.id}" ${label} must be within [0, 1]`);
    }
  }

  const unmappedFraction =
    crosswalk.coverageFraction === undefined || crosswalk.coverageFraction === null
      ? null
      : Math.max(0, Number((1 - crosswalk.coverageFraction).toFixed(6)));

  return { unmappedFraction };
}
