/**
 * Maps a published entity projection onto the deterministic content-expectations evaluator
 * (`@repo/domain` `evaluateContentExpectations`, spec v2) and summarizes the verdicts across a
 * corpus. This is the triage pass: it answers "which released records already meet the bar and
 * can be left alone, and which ones need work and specifically what kind", so enrichment targets
 * a measured deficiency instead of a lane guess.
 *
 * No model calls and no network — the evaluator is deterministic, so this is cheap to run and
 * cheap to re-run whenever the spec version or a record's content changes.
 *
 * On source counting: a "distinct source" here is a distinct PUBLISHER (citation host), not a
 * distinct document. Two NPS documents about the same property — the registry index entry and
 * its nomination form — are one publisher and count once, because the check exists to measure
 * corroboration, and a second document from the same agency does not corroborate the first.
 *
 * This is deliberately a different granularity from the publish depth gate in
 * `./incremental-publish.ts`, which compares documents. That gate asks "has anyone done any
 * research beyond the index row?", where a nomination form is a real answer. This check asks
 * "do independent publishers agree?", where it is not. Same corpus, two different questions.
 */
import {
  OPERATIONAL_TAG_RUBRIC_VERSION,
  evaluateContentExpectations,
  isEntityKind,
  isValidTopicId,
  mergeOperationalTags,
  type ContentAuditResult,
  type EntityKind,
  type GapTag,
  type OperationalTag,
  type ResearchCoverageTier,
  type TierTag,
  type WaveTag,
} from '@repo/domain';
import { findProseVoiceIssues } from '@repo/domain/editorial';
import { isWikipediaHost } from './tier1-sources.ts';

/** The subset of a public entity projection this audit reads. */
export type AuditableProjection = {
  readonly id?: unknown;
  readonly kind?: unknown;
  readonly displayName?: unknown;
  readonly summary?: unknown;
  readonly historicalContext?: unknown;
  readonly extendedNarrative?: unknown;
  readonly impactStatement?: unknown;
  readonly researchCoverage?: unknown;
  readonly claims?: unknown;
  readonly related?: unknown;
  readonly topicIds?: unknown;
  readonly eraBuckets?: unknown;
  readonly primaryImage?: unknown;
};

/** Triage verdict recorded per entity. */
export type TriageVerdict = 'meets_bar' | 'needs_work';

export type EntityContentAudit = {
  readonly entityId: string;
  readonly kind: EntityKind;
  readonly verdict: TriageVerdict;
  readonly tier: TierTag;
  readonly gaps: readonly GapTag[];
  readonly tags: readonly OperationalTag[];
  readonly result: ContentAuditResult;
  readonly distinctSourceCount: number;
  readonly narrativeParagraphs: number;
};

function asText(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0 ? value : undefined;
}

function asCoverage(value: unknown): ResearchCoverageTier | undefined {
  return value === 'minimal' || value === 'partial' || value === 'substantial' ? value : undefined;
}

/**
 * Publisher host for one claim citation. Falls back to the free-text `citationSource` when the
 * claim carries no resolvable href, lower-cased so "NPGallery" and "npgallery" are not counted
 * as two publishers.
 */
export function citationPublisher(claim: unknown): string | null {
  if (claim === null || typeof claim !== 'object') return null;
  const record = claim as Record<string, unknown>;
  const href = record.citationHref;
  if (typeof href === 'string' && href.length > 0) {
    try {
      return new URL(href).hostname.replace(/^www\./iu, '').toLowerCase();
    } catch {
      // fall through to the text source
    }
  }
  const source = record.citationSource;
  return typeof source === 'string' && source.trim().length > 0
    ? source.trim().toLowerCase()
    : null;
}

/** Distinct citation publishers across a projection's claims. */
export function countDistinctSources(claims: unknown): number {
  if (!Array.isArray(claims)) return 0;
  const publishers = new Set<string>();
  for (const claim of claims) {
    const publisher = citationPublisher(claim);
    if (publisher !== null) publishers.add(publisher);
  }
  return publishers.size;
}

const BRIDGE_HOST = /(^|\.)(wikipedia|wikidata)\.org$/u;
/** One agency on several hosts is one publisher: npgallery.nps.gov does not corroborate nps.gov. */
const SINGLE_PUBLISHER_DOMAINS = ['nps.gov', 'loc.gov'] as const;

export function independentPublishers(claims: unknown): number {
  if (!Array.isArray(claims)) return 0;
  const publishers = new Set<string>();
  for (const claim of claims) {
    const host = citationPublisher(claim);
    if (host === null || BRIDGE_HOST.test(host) || /^wiki(pedia|data)(_api)?$/u.test(host))
      continue;
    const agency = SINGLE_PUBLISHER_DOMAINS.find((d) => host === d || host.endsWith(`.${d}`));
    publishers.add(agency ?? host);
  }
  return publishers.size;
}

/** Case-kind related entries, used by the law spec's case-reference check. */
function countCaseReferences(related: unknown): number {
  if (!Array.isArray(related)) return 0;
  return related.filter((entry) => {
    if (entry === null || typeof entry !== 'object') return false;
    const type = (entry as Record<string, unknown>).type;
    return typeof type === 'string' && type.toLowerCase().includes('case');
  }).length;
}

const LOWERCASE_BY_CHOICE: ReadonlySet<string> = new Set(['bell hooks']);
const GENERIC_TOPIC_CATCHALLS: ReadonlySet<string> = new Set(['history', 'movement']);
const HARD_VOICE_RULES: ReadonlySet<string> = new Set(['stock-phrase', 'source-term']);

function isBridgePublisher(publisher: string): boolean {
  return (
    publisher === 'wikipedia.org' ||
    publisher.endsWith('.wikipedia.org') ||
    publisher === 'wikidata.org' ||
    publisher.endsWith('.wikidata.org') ||
    publisher === 'wikipedia_api' ||
    publisher === 'wikidata_api'
  );
}

function allClaimsAreBridge(claims: unknown): boolean {
  if (!Array.isArray(claims) || claims.length === 0) return false;
  let sawPublisher = false;
  for (const claim of claims) {
    const record =
      claim !== null && typeof claim === 'object' ? (claim as Record<string, unknown>) : null;
    const href = typeof record?.citationHref === 'string' ? record.citationHref : undefined;
    if (href && isWikipediaHost(href)) {
      sawPublisher = true;
      continue;
    }
    const pub = citationPublisher(claim);
    if (pub === null) return false;
    sawPublisher = true;
    if (!isBridgePublisher(pub)) return false;
  }
  return sawPublisher;
}

function hasBadTopics(rawTopics: unknown): boolean {
  if (!Array.isArray(rawTopics) || rawTopics.length === 0) return false;
  if (rawTopics.length > 5) return true;
  for (const item of rawTopics) {
    if (typeof item !== 'string') return true;
    if (!isValidTopicId(item) || GENERIC_TOPIC_CATCHALLS.has(item)) return true;
  }
  return false;
}

function hasBadDisplayName(displayName: string | undefined): boolean {
  if (displayName === undefined) return false;
  const trimmed = displayName.trim();
  if (trimmed.length < 3) return true;
  if (/^[a-z]/u.test(trimmed) && !LOWERCASE_BY_CHOICE.has(trimmed)) return true;
  return false;
}

function hasAiOrPosterProse(summary: string | undefined, context: string | undefined): boolean {
  for (const text of [summary, context]) {
    if (!text) continue;
    for (const finding of findProseVoiceIssues(text)) {
      if (HARD_VOICE_RULES.has(finding.rule)) return true;
    }
  }
  return false;
}

export type AuditProjectionOptions = {
  readonly existingTags?: readonly string[];
  readonly caseReferenceSearchRecorded?: boolean;
  readonly knownCaseReferenceCount?: number;
  readonly waveTag?: WaveTag;
};

/**
 * Audits one projection against content expectations and derives its operational tier, gap tags,
 * and merged workflow tags. Returns `null` when the projection carries no id or an unknown kind.
 */
export function auditProjection(
  projection: AuditableProjection,
  options?: AuditProjectionOptions,
): EntityContentAudit | null {
  const id = asText(projection.id);
  if (id === undefined || typeof projection.kind !== 'string' || !isEntityKind(projection.kind))
    return null;

  const displayName = asText(projection.displayName);
  const summary = asText(projection.summary);
  const historicalContext = asText(projection.historicalContext);
  const extendedNarrative = asText(projection.extendedNarrative);
  const distinctSourceCount = countDistinctSources(projection.claims);
  const coverage = asCoverage(projection.researchCoverage);
  const narrativeParagraphs = [historicalContext, extendedNarrative].filter(Boolean).length;

  const result = evaluateContentExpectations({
    id,
    kind: projection.kind,
    narrativeBlocks: [historicalContext, extendedNarrative],
    ...(asText(projection.impactStatement) !== undefined
      ? { impactStatement: asText(projection.impactStatement)! }
      : {}),
    caseReferenceCount: countCaseReferences(projection.related),
    caseReferenceSearchRecorded: options?.caseReferenceSearchRecorded ?? false,
    ...(options?.knownCaseReferenceCount !== undefined
      ? { knownCaseReferenceCount: options.knownCaseReferenceCount }
      : {}),
    distinctSourceCount,
    ...(coverage !== undefined ? { researchCoverage: coverage } : {}),
  });

  const gaps: GapTag[] = [];
  const bridgeOnly = allClaimsAreBridge(projection.claims);
  if (bridgeOnly) gaps.push('gap:bridge-only');
  // Wikipedia and a second host of the same agency corroborate nothing.
  const uncorroborated = independentPublishers(projection.claims) < 2;
  if (uncorroborated) gaps.push('gap:single-source');
  if (narrativeParagraphs === 0) gaps.push('gap:no-context');
  if (hasAiOrPosterProse(summary, historicalContext)) gaps.push('gap:ai-prose');
  if (hasBadTopics(projection.topicIds)) gaps.push('gap:bad-topics');
  if (hasBadDisplayName(displayName)) gaps.push('gap:bad-name');
  // The release omits an unfilled era or image key, so absent counts as missing.
  if (!Array.isArray(projection.eraBuckets) || projection.eraBuckets.length === 0) {
    gaps.push('gap:missing-era');
  }
  if (projection.primaryImage === null || projection.primaryImage === undefined)
    gaps.push('gap:no-image');
  if (Array.isArray(projection.related) && projection.related.length === 0) {
    gaps.push('gap:no-related');
  }
  if (result.failedCheckIds.includes('impact_statement')) gaps.push('gap:missing-impact');
  if (result.failedCheckIds.includes('case_references')) gaps.push('gap:unsearched-cases');

  let tier: TierTag;
  if (
    bridgeOnly ||
    distinctSourceCount === 0 ||
    gaps.includes('gap:bad-name') ||
    (distinctSourceCount < 2 && gaps.includes('gap:no-context'))
  ) {
    tier = 'tier:T0-stub';
  } else if (
    !result.passed ||
    gaps.includes('gap:single-source') ||
    gaps.includes('gap:no-context') ||
    gaps.includes('gap:ai-prose') ||
    gaps.includes('gap:bad-topics') ||
    gaps.includes('gap:missing-impact') ||
    gaps.includes('gap:unsearched-cases')
  ) {
    tier = 'tier:T1-thin';
  } else {
    tier = 'tier:T2-corroborated';
  }

  const tags = mergeOperationalTags(options?.existingTags ?? [], {
    tier,
    gaps,
    rubricVersion: OPERATIONAL_TAG_RUBRIC_VERSION,
    ...(options?.waveTag !== undefined ? { waveTag: options.waveTag } : {}),
  });

  return {
    entityId: id,
    kind: projection.kind,
    verdict: tier === 'tier:T2-corroborated' ? 'meets_bar' : 'needs_work',
    tier,
    gaps,
    tags,
    result,
    distinctSourceCount,
    narrativeParagraphs,
  };
}

export type TriageSummary = {
  readonly total: number;
  readonly audited: number;
  readonly unauditable: number;
  readonly meetsBar: number;
  readonly needsWork: number;
  /** How many records failed each check, most common first — the work queue, ranked. */
  readonly failuresByCheck: readonly { readonly checkId: string; readonly count: number }[];
  readonly byTier: readonly { readonly tier: TierTag; readonly count: number }[];
  readonly byGap: readonly { readonly gap: GapTag; readonly count: number }[];
  readonly byKind: readonly {
    readonly kind: string;
    readonly meetsBar: number;
    readonly needsWork: number;
  }[];
};

export function summarizeAudits(
  audits: readonly EntityContentAudit[],
  totalRows: number,
): TriageSummary {
  const failureCounts = new Map<string, number>();
  const tierCounts = new Map<TierTag, number>();
  const gapCounts = new Map<GapTag, number>();
  const kindCounts = new Map<string, { meetsBar: number; needsWork: number }>();

  for (const audit of audits) {
    for (const checkId of audit.result.failedCheckIds) {
      failureCounts.set(checkId, (failureCounts.get(checkId) ?? 0) + 1);
    }
    tierCounts.set(audit.tier, (tierCounts.get(audit.tier) ?? 0) + 1);
    for (const gap of audit.gaps) {
      gapCounts.set(gap, (gapCounts.get(gap) ?? 0) + 1);
    }
    const bucket = kindCounts.get(audit.kind) ?? { meetsBar: 0, needsWork: 0 };
    if (audit.verdict === 'meets_bar') bucket.meetsBar += 1;
    else bucket.needsWork += 1;
    kindCounts.set(audit.kind, bucket);
  }

  return {
    total: totalRows,
    audited: audits.length,
    unauditable: totalRows - audits.length,
    meetsBar: audits.filter((a) => a.verdict === 'meets_bar').length,
    needsWork: audits.filter((a) => a.verdict === 'needs_work').length,
    failuresByCheck: [...failureCounts.entries()]
      .map(([checkId, count]) => ({ checkId, count }))
      .sort((a, b) => b.count - a.count),
    byTier: [...tierCounts.entries()]
      .map(([tier, count]) => ({ tier, count }))
      .sort((a, b) => a.tier.localeCompare(b.tier)),
    byGap: [...gapCounts.entries()]
      .map(([gap, count]) => ({ gap, count }))
      .sort((a, b) => b.count - a.count),
    byKind: [...kindCounts.entries()]
      .map(([kind, counts]) => ({ kind, ...counts }))
      .sort((a, b) => b.needsWork - a.needsWork),
  };
}
