/**
 * Selects enrichment work first by stored deficits and freshness, then rechecks after fetching
 * evidence. An unchanged evidence digest and fresh result prevent repeated drafting calls.
 */
import type pg from 'pg';
import {
  OPERATIONAL_TAG_RUBRIC_VERSION,
  shouldSkipEnrichmentWave,
  type OperationalTag,
} from '@repo/domain';

import { FLOOR_VERSION } from './enrichment-non-regression.ts';
import { HOLD_RETRY_DAYS } from './hold-reasons.ts';

export const DEFAULT_STALE_DAYS = 30;
export const DEFAULT_EXHAUSTED_COOLDOWN_DAYS = 180;
export const DEFAULT_MAX_HOLD_CYCLES = 2;

/** Tags excluded by default on routine enrichment waves when tag filtering is enabled. */
export const DEFAULT_WAVE_EXCLUDED_TAGS: readonly OperationalTag[] = [
  'state:held-living',
  'state:held-selfpub',
  'state:held-identity',
  'state:needs-opus',
];

/** Legacy tag exclusion list kept for callers that explicitly opt into deterministic skip-stable. */
export const LEGACY_WAVE_EXCLUDED_TAGS: readonly OperationalTag[] = [
  'state:skip-stable',
  ...DEFAULT_WAVE_EXCLUDED_TAGS,
];

export type EntityEnrichmentSelectorParams = {
  /** Re-include entities last enriched more than this many days ago. Default 30. */
  readonly staleDays?: number;
  /**
   * Public-projection field names (e.g. 'historicalContext', 'topicIds', 'eraBuckets' —
   * see packages/schemas/src/public-projections.ts publicEntityProjectionSchema) to treat
   * as required. An entity missing any one of these in its current release projection is
   * included regardless of how recently it was enriched.
   */
  readonly missingFields?: readonly string[];
  /**
   * Restrict to these research.landscape_candidates.lane values (joined on
   * landscape_candidates.id = release_entities.entity_id — the same id space; see the
   * entity_enrichment migration comment for why). Curated entities that were never
   * landscape-imported (ent_, recon_, gap_ prefixed ids) have no lane and are excluded
   * whenever this filter is supplied, so leave it empty to sweep everything.
   */
  readonly lanes?: readonly string[];
  /** Require at least one of these operational tags in `ee.notes->'tags'`. */
  readonly requireAnyTags?: readonly OperationalTag[];
  /** Exclude entities carrying any of these operational tags in `ee.notes->'tags'`. */
  readonly excludeTags?: readonly OperationalTag[];
  /** Exclude `state:exhausted` rows updated within this many days. Only added when supplied. */
  readonly exhaustedCooldownDays?: number;
  /**
   * When true, joins `research.entity_verification_state` and skips any record that is already
   * verified known-good (`truth='supported' AND depth='adequate' AND eligibility='eligible'`) at
   * `floorVersion` and unexpired, plus records that have hit `maxHoldCycles` or an explicit hold.
   */
  readonly skipVerifiedGood?: boolean;
  /** Floor version required for a verified-good skip (defaults to FLOOR_VERSION). */
  readonly floorVersion?: string;
  /** Skip held rows that have already exhausted this many secondary-review cycles (default 2). */
  readonly maxHoldCycles?: number;
  /** Select ONLY rows currently in secondary-review hold with `hold_cycles < maxHoldCycles`. */
  readonly onlyHeldForSecondaryReview?: boolean;
  /** Verified records whose content or evidence changed since; never skipped as verified-good. */
  readonly reopenEntityIds?: readonly string[];
  /** Keep only records whose stored depth score (`notes.triage.depthScore`) is at least this. */
  readonly minScore?: number;
  /** Keep only records whose stored depth score is at most this. Unscored records are excluded. */
  readonly maxScore?: number;
  /** Exclude listing-only lanes (e.g. `greenbook`) unless explicitly requested. */
  readonly excludeLanes?: readonly string[];
  /** Order by high-impact editorial priority (law/case/invention/hbcu/curated first) rather than id. */
  readonly prioritizeByImpact?: boolean;
  /** Prefer entities that already have captured evidence in research.entity_evidence ahead of unswept rows. */
  readonly preferCapturedEvidence?: boolean;
};

export type BuiltEnrichmentSelectorQuery = {
  readonly sql: string;
  readonly params: readonly unknown[];
};

/**
 * True (as a SQL fragment) when `re.projection -> $N` is absent, an empty/blank string,
 * or an empty array — the three shapes an unfilled optional projection field can take.
 * Parameterized on the field name so no field-name string is ever concatenated into SQL.
 */
function missingFieldClause(paramIndex: number): string {
  const ref = `re.projection -> $${paramIndex}::text`;
  const textRef = `re.projection ->> $${paramIndex}::text`;
  return `(
      (${ref}) IS NULL
      OR (jsonb_typeof(${ref}) = 'string' AND btrim(${textRef}) = '')
      OR (jsonb_typeof(${ref}) = 'array' AND jsonb_array_length(${ref}) = 0)
    )`;
}

/**
 * Pure SQL-predicate builder — no I/O, so it is unit-testable without a live DB. Selects
 * published.release_entities.entity_id for the active release where the entity was never
 * enriched, is missing a requested field, or was last enriched further back than
 * staleDays. `lanes`, when non-empty, additionally restricts to matching
 * landscape_candidates.lane.
 */
export function buildEnrichmentSelectorQuery(
  params: EntityEnrichmentSelectorParams,
): BuiltEnrichmentSelectorQuery {
  const staleDays = params.staleDays ?? DEFAULT_STALE_DAYS;
  const missingFields = params.missingFields ?? [];
  const lanes = params.lanes ?? [];
  const requireAnyTags = params.requireAnyTags ?? [];
  const excludeTags = params.excludeTags ?? [];

  const queryParams: unknown[] = [];
  const missingFieldClauses: string[] = [];
  for (const field of missingFields) {
    queryParams.push(field);
    missingFieldClauses.push(missingFieldClause(queryParams.length));
  }

  queryParams.push(staleDays);
  const staleDaysParamIndex = queryParams.length;

  const inclusionReasons = [
    'ee.entity_id IS NULL',
    'ee.last_enriched_at IS NULL',
    `ee.last_enriched_at < now() - make_interval(days => $${staleDaysParamIndex}::int)`,
    ...missingFieldClauses,
  ];

  const reopen = params.reopenEntityIds ?? [];
  let reopenParam = 0;
  if (reopen.length > 0) {
    queryParams.push(reopen);
    reopenParam = queryParams.length;
    inclusionReasons.push(`re.entity_id = ANY($${reopenParam}::text[])`);
  }
  // A held record was drafted moments ago, so the staleness window would hide it for a month.
  if (params.onlyHeldForSecondaryReview) inclusionReasons.push('evs.entity_id IS NOT NULL');

  let scoreClause = '';
  for (const [bound, operator] of [
    [params.minScore, '>='],
    [params.maxScore, '<='],
  ] as const) {
    if (bound === undefined) continue;
    queryParams.push(bound);
    scoreClause += `\n      AND (ee.notes #>> '{triage,depthScore}')::numeric ${operator} $${queryParams.length}::numeric`;
  }

  let laneClause = '';
  if (lanes.length > 0) {
    queryParams.push(lanes);
    laneClause = `\n      AND lc.lane = ANY($${queryParams.length}::text[])`;
  }

  let requireTagsClause = '';
  if (requireAnyTags.length > 0) {
    queryParams.push(requireAnyTags);
    requireTagsClause = `\n      AND COALESCE(ee.notes -> 'tags', '[]'::jsonb) ?| $${queryParams.length}::text[]`;
  }

  let excludeTagsClause = '';
  if (excludeTags.length > 0) {
    queryParams.push(excludeTags);
    excludeTagsClause = `\n      AND NOT (COALESCE(ee.notes -> 'tags', '[]'::jsonb) ?| $${queryParams.length}::text[])`;
  }

  let exhaustedClause = '';
  if (params.exhaustedCooldownDays !== undefined) {
    queryParams.push(params.exhaustedCooldownDays);
    exhaustedClause = `\n      AND NOT (
        COALESCE(ee.notes -> 'tags', '[]'::jsonb) ? 'state:exhausted'
        AND ee.updated_at > now() - make_interval(days => $${queryParams.length}::int)
      )`;
  }

  let excludeLanesClause = '';
  if (params.excludeLanes && params.excludeLanes.length > 0) {
    queryParams.push(params.excludeLanes);
    excludeLanesClause = `\n      AND COALESCE(lc.lane, '') <> ALL($${queryParams.length}::text[])`;
  }

  let verificationJoin = '';
  let verificationClause = '';
  if (params.skipVerifiedGood || params.onlyHeldForSecondaryReview) {
    verificationJoin =
      '\n    LEFT JOIN research.entity_verification_state evs ON evs.entity_id = re.entity_id';
    const floorVersion = params.floorVersion ?? FLOOR_VERSION;
    const maxHoldCycles = params.maxHoldCycles ?? DEFAULT_MAX_HOLD_CYCLES;
    if (params.onlyHeldForSecondaryReview) {
      queryParams.push(maxHoldCycles);
      verificationClause = `\n      AND evs.entity_id IS NOT NULL
      AND (evs.eligibility = 'hold' OR evs.truth IN ('wrong', 'unresolved'))
      AND COALESCE(evs.hold_reason, '') NOT LIKE 'human:%'
      AND evs.hold_cycles < $${queryParams.length}::int`;
    } else {
      queryParams.push(floorVersion);
      const floorParam = queryParams.length;
      queryParams.push(maxHoldCycles);
      const holdParam = queryParams.length;
      queryParams.push(HOLD_RETRY_DAYS);
      const retryParam = queryParams.length;
      verificationClause = `\n      AND NOT (
        evs.entity_id IS NOT NULL
        AND evs.truth = 'supported'
        AND evs.depth = 'adequate'
        AND evs.eligibility = 'eligible'
        AND evs.floor_version = $${floorParam}::text
        AND (evs.expires_at IS NULL OR evs.expires_at > now())${
          reopenParam > 0 ? `\n        AND NOT (re.entity_id = ANY($${reopenParam}::text[]))` : ''
        }
      )
      AND NOT (
        evs.entity_id IS NOT NULL
        AND evs.eligibility = 'hold'
        AND (evs.hold_reason LIKE 'human:%'
          OR (evs.hold_cycles >= $${holdParam}::int
            AND evs.updated_at > now() - make_interval(days => $${retryParam}::int)${
              reopenParam > 0
                ? `\n            AND NOT (re.entity_id = ANY($${reopenParam}::text[]))`
                : ''
            }))
      )`;
    }
  }

  /**
   * Exclude recently swept empty results with an AND condition. Missing-field OR branches would
   * otherwise reselect them indefinitely because acquisition does not set last_enriched_at.
   */
  const retrySkippedClause = params.skipVerifiedGood
    ? ''
    : `\n      AND NOT (
        ee.status = 'skipped'
        AND ee.updated_at > now() - make_interval(days => $${staleDaysParamIndex}::int)
      )`;

  const capturedSortPrefix = params.preferCapturedEvidence
    ? `CASE WHEN EXISTS (
        SELECT 1 FROM research.entity_evidence ev
        WHERE ev.entity_id = re.entity_id AND ev.status = 'captured'
      ) THEN 0 ELSE 1 END,
      `
    : '';
  const orderByClause = params.prioritizeByImpact
    ? `${capturedSortPrefix}CASE
        WHEN re.kind IN ('law', 'case', 'invention', 'movement') THEN 1
        WHEN COALESCE(lc.lane, '') IN ('hbcu', 'divine-nine', 'civil-rights-leaders') THEN 2
        WHEN lc.lane IS NULL THEN 3
        WHEN lc.lane = 'nrhp-black-heritage' THEN 4
        WHEN lc.lane = 'dc-sites' THEN 5
        ELSE 6
      END,
      re.entity_id`
    : `${capturedSortPrefix}re.entity_id`;

  const sql = `
    WITH active AS (
      SELECT release_id FROM published.active_release WHERE id = 'active'
    )
    SELECT re.entity_id
    FROM published.release_entities re
    JOIN active a ON re.release_id = a.release_id
    LEFT JOIN research.entity_enrichment ee ON ee.entity_id = re.entity_id
    LEFT JOIN research.landscape_candidates lc ON lc.id = re.entity_id${verificationJoin}
    WHERE (
      ${inclusionReasons.join('\n      OR ')}
    )${laneClause}${excludeLanesClause}${requireTagsClause}${excludeTagsClause}${exhaustedClause}${scoreClause}${verificationClause}${retrySkippedClause}
    ORDER BY ${orderByClause}
  `;

  return { sql, params: queryParams };
}

/** Minimal query surface this module needs — satisfied by `pg.Pool` and `pg.Client`. */
export type EnrichmentSelectorQueryable = Pick<pg.Pool, 'query'>;

/** Thin DB-calling wrapper around `buildEnrichmentSelectorQuery`. */
export async function selectEntitiesForEnrichment(
  db: EnrichmentSelectorQueryable,
  params: EntityEnrichmentSelectorParams,
): Promise<string[]> {
  const { sql, params: sqlParams } = buildEnrichmentSelectorQuery(params);
  const result = await db.query<{ entity_id: string }>(sql, sqlParams as unknown[]);
  return result.rows.map((row) => row.entity_id);
}

export type EnrichmentLedgerSnapshot = {
  readonly lastEnrichedAt: string | null;
  readonly evidenceDigest: string | null;
  readonly tags?: readonly string[];
  readonly updatedAt?: string | null;
};

export type EnrichmentCandidacyReason =
  | 'never_enriched'
  | 'missing_field'
  | 'stale'
  | 'unchanged_evidence_fresh'
  | 'fresh'
  | 'operational_tag_skip';

export type EnrichmentCandidacyResult = {
  readonly include: boolean;
  readonly reason: EnrichmentCandidacyReason;
};

export type EnrichmentCandidacyInput = {
  /** The entity's current ledger row, or `null`/undefined if it has never been enriched. */
  readonly ledger?: EnrichmentLedgerSnapshot | null;
  /** True when the entity is missing one of the harness's requested fields right now. */
  readonly missingRequestedField?: boolean;
  /**
   * Digest of the evidence bundle the caller just fetched for this pass, if it has
   * already done that fetch. Only meaningful once evidence has actually been pulled —
   * omit it to fall back to freshness-only skip logic (what the SQL selector above does).
   */
  readonly freshEvidenceDigest?: string | null;
  readonly staleDays?: number;
  readonly exhaustedCooldownDays?: number;
  readonly currentRubricVersion?: string;
  readonly now?: Date;
};

/**
 * Pure re-check for a harness that has already fetched evidence for one entity and wants
 * to decide whether to spend a write (and, for WS4, an LLM call) on it. No DB access —
 * every input is a value the caller already has in hand.
 */
export function evaluateEnrichmentCandidacy(
  input: EnrichmentCandidacyInput,
): EnrichmentCandidacyResult {
  const staleDays = input.staleDays ?? DEFAULT_STALE_DAYS;
  const now = input.now ?? new Date();

  if (input.ledger?.tags && input.ledger.tags.length > 0) {
    const cooldownDays = input.exhaustedCooldownDays ?? DEFAULT_EXHAUSTED_COOLDOWN_DAYS;
    const updatedMs = input.ledger.updatedAt ? Date.parse(input.ledger.updatedAt) : Number.NaN;
    const exhaustedCooldownExpired =
      Number.isFinite(updatedMs) && now.getTime() - updatedMs >= cooldownDays * 86_400_000;
    const waveDecision = shouldSkipEnrichmentWave(input.ledger.tags, {
      currentRubricVersion: input.currentRubricVersion ?? OPERATIONAL_TAG_RUBRIC_VERSION,
      exhaustedCooldownExpired,
    });
    if (waveDecision.skip) {
      return { include: false, reason: 'operational_tag_skip' };
    }
  }

  if (!input.ledger || input.ledger.lastEnrichedAt === null) {
    return { include: true, reason: 'never_enriched' };
  }
  if (input.missingRequestedField) {
    return { include: true, reason: 'missing_field' };
  }

  const lastEnrichedAt = new Date(input.ledger.lastEnrichedAt);
  const staleMs = staleDays * 24 * 60 * 60 * 1000;
  const isStale = now.getTime() - lastEnrichedAt.getTime() >= staleMs;
  if (isStale) {
    return { include: true, reason: 'stale' };
  }

  if (
    input.freshEvidenceDigest !== undefined &&
    input.freshEvidenceDigest !== null &&
    input.freshEvidenceDigest === input.ledger.evidenceDigest
  ) {
    return { include: false, reason: 'unchanged_evidence_fresh' };
  }
  return { include: false, reason: 'fresh' };
}
