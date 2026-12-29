/**
 * Evidence semantics — the one language both platforms speak about how well a record is
 * supported.
 *
 * The archive stores confidence as `high` / `medium` / `low` / `unrated`. Readers see a
 * three-segment meter, a letter, and a sentence. Those are spellings of one fact, and this module
 * owns the mapping so the site and the app cannot drift.
 *
 * It lives here, in a package both platforms can reach, rather than inside `apps/web`. A mapping
 * the phone cannot import is a mapping the phone reinvents — "High confidence" as a plain
 * fact-strip string against the site's graded meter — and the same record then reads as two
 * different assessments depending on which screen you open.
 *
 * Two rules the whole product depends on:
 *
 * - `unrated` has no letter and no filled segment. A record nobody assessed is not a D. Inventing
 *   a fourth grade for it presents absence of assessment as a low assessment.
 * - The meter is never the only cue. Every renderer pairs it with the letter or the sentence,
 *   because color alone is not information.
 */

import type { ConfidenceTierV1 } from './v1/map.js';

export type ConfidenceTier = ConfidenceTierV1;

export type EvidenceGrade = 'A' | 'B' | 'C';

/** The floor a reader can set. `any` admits ungraded records; a letter does not. */
export type EvidenceFloor = 'any' | EvidenceGrade;

export const EVIDENCE_FLOORS: readonly EvidenceFloor[] = ['any', 'C', 'B', 'A'];

/** Segments in the canonical meter. Three, on every surface and both platforms. */
export const EVIDENCE_METER_SEGMENTS = 3;

const GRADE_BY_TIER: Readonly<Record<ConfidenceTier, EvidenceGrade | null>> = {
  high: 'A',
  medium: 'B',
  low: 'C',
  unrated: null,
};

/** Rank used for floor comparison. Higher is stronger. */
const GRADE_RANK: Readonly<Record<EvidenceGrade, number>> = { C: 1, B: 2, A: 3 };

export function gradeForConfidence(tier: ConfidenceTier | string): EvidenceGrade | null {
  return GRADE_BY_TIER[tier as ConfidenceTier] ?? null;
}

/** What the mono meta line prints. An em dash is banned in copy; this is a data placeholder. */
export function gradeLabel(grade: EvidenceGrade | null): string {
  return grade ?? '·';
}

/** Full phrase for `aria-label` and `title`, where a bare letter reads as noise. */
export function gradeDescription(grade: EvidenceGrade | null): string {
  return grade === null ? 'Evidence not graded' : `Evidence grade ${grade}`;
}

/** Filled segments for a confidence tier. Unrated is honestly empty, never a fourth color. */
export function meterLevelForTier(tier: ConfidenceTier | string): number {
  switch (tier) {
    case 'high':
      return 3;
    case 'medium':
      return 2;
    case 'low':
      return 1;
    default:
      return 0;
  }
}

export function meterLevelForCoverage(level: 'minimal' | 'partial' | 'substantial'): number {
  switch (level) {
    case 'substantial':
      return 3;
    case 'partial':
      return 2;
    default:
      return 1;
  }
}

/**
 * The sentence a screen reader hears in place of the bars.
 *
 * The count is appended only when the surface actually knows it. A record whose source count is
 * unavailable says nothing about sources rather than saying zero, because "0 sources" and "we did
 * not load the sources" are different claims and only one of them is true.
 */
export function evidenceMeterLabel(tier: ConfidenceTier | string, sourceCount?: number): string {
  const base = gradeDescription(gradeForConfidence(tier));
  if (typeof sourceCount !== 'number' || !Number.isFinite(sourceCount) || sourceCount < 0) {
    return base;
  }
  return `${base}, ${sourceCount === 1 ? '1 source' : `${sourceCount} sources`}`;
}

/**
 * The visible evidence label: "Grade A · 2 sources", or "Not graded" when nobody assessed it.
 *
 * Both platforms print this string. The web record sheet builds it and then splits it back apart
 * with `evidenceGradeWord` / `evidenceCountPhrase`, which only works while there is exactly one
 * way to build it.
 */
export function evidenceLabel(tier: ConfidenceTier | string, sourceCount?: number): string {
  const grade = gradeForConfidence(tier);
  const head = grade === null ? 'Not graded' : `Grade ${grade}`;
  if (typeof sourceCount !== 'number' || !Number.isFinite(sourceCount) || sourceCount < 0) {
    return head;
  }
  return `${head} · ${sourceCount} ${sourceCount === 1 ? 'source' : 'sources'}`;
}

/** The floor chip's own label. */
export function floorLabel(floor: EvidenceFloor): string {
  if (floor === 'any') return 'Any';
  if (floor === 'A') return 'A only';
  return `${floor} and up`;
}

/**
 * Does a record clear the floor? `any` admits everything including ungraded records; any letter
 * floor excludes ungraded ones, because a floor is a claim about assessed strength and an
 * unassessed record cannot satisfy it.
 */
export function meetsEvidenceFloor(tier: ConfidenceTier | string, floor: EvidenceFloor): boolean {
  if (floor === 'any') return true;
  const grade = gradeForConfidence(tier);
  if (grade === null) return false;
  return GRADE_RANK[grade] >= GRADE_RANK[floor];
}

/**
 * The floor is applied as its own predicate rather than through an exact-match `confidence` facet.
 * Routing "B and up" through an exact match would silently drop every grade A record — the
 * opposite of what the reader asked for.
 */
export function applyEvidenceFloor<
  T extends { readonly properties: { readonly confidenceTier: ConfidenceTier } },
>(features: readonly T[], floor: EvidenceFloor): readonly T[] {
  if (floor === 'any') return features;
  return features.filter((feature) => meetsEvidenceFloor(feature.properties.confidenceTier, floor));
}

/**
 * A claim, as much of one as grading needs.
 *
 * The archive spells a citation two ways and both reach this module: the stored projection and
 * web's `PublicClaimProjectionDoc` keep `citationSource` flat, while the wire `ClaimV1` and the
 * phone's `Claim` nest the same string under `citation.source`. Reading both here is what keeps
 * the rule single. An adapter at each call site would be five chances to map it wrong, and a
 * missed one fails silently — every record would look uncorroborated and the whole archive would
 * drop a grade.
 */
/**
 * Every field here is `?: T | undefined` rather than `?: T`, and the difference is load-bearing
 * under `exactOptionalPropertyTypes: true`. A caller holding a claim whose `claimRole` is typed
 * `string | undefined` — which is what every stored claim shape produces, because the field is
 * optional in the wire contract — cannot pass it to a parameter declared `?: string`. That is
 * what broke the api-public build: the reader-facing rule accepted a shape no reader could
 * actually construct.
 */
export type EvidenceClaimInput = {
  readonly confidenceLevel?: string | undefined;
  readonly citationSource?: string | undefined;
  readonly citation?: { readonly source?: string | undefined } | undefined;
  /**
   * What the claim asserts. No longer read by this module — provenance is decided by `claimRole`
   * alone — kept in the shape because every stored and wire claim carries one.
   */
  readonly predicate?: string | undefined;
  /** Whether this claim is the record's own index row or evidence about its subject. */
  readonly claimRole?: string | undefined;
  /** Retraction record when a claim was withdrawn after review (kept for transparency, excluded from grading). */
  readonly retraction?: unknown;
  /** Optional explicit boolean flag marking a withdrawn claim. */
  readonly isRetracted?: boolean | undefined;
};

function isRetractedClaim(claim: EvidenceClaimInput): boolean {
  return (
    claim.isRetracted === true || (claim.retraction !== undefined && claim.retraction !== null)
  );
}

/**
 * The lineage a citation belongs to, for corroboration counting.
 *
 * Two citations corroborate each other only when they are independent, and the source string is
 * not a reliable identity on its own: the archive stores one publisher under several spellings
 * (`wikipedia_api`, `wikipedia.org`, `en.wikipedia.org`, `en.m.wikipedia.org`). Counting those as
 * four sources would let a single publisher corroborate itself up to grade A.
 *
 * Subdomain prefixes are dropped and the Wikipedia family collapses to one key, matching the
 * confidence engine's `lineageRootId` rule that syndicated copies count once.
 */
export const WIKIPEDIA_LINEAGE_KEY = 'wikipedia';

export function citationLineageKey(claim: EvidenceClaimInput): string | null {
  const raw = (claim.citationSource ?? claim.citation?.source ?? '').trim().toLowerCase();
  if (raw.length === 0) return null;
  if (raw.includes('wikipedia') || raw.includes('wikidata')) return WIKIPEDIA_LINEAGE_KEY;
  return raw.replace(/^(?:www|en|en\.m|m)\./u, '');
}

/** The claim is the record's own index row, not a source about its subject. */
export const CLAIM_ROLE_RECORD_INDEX = 'record_index';

/**
 * True when a claim is the record's own index row rather than evidence about its subject.
 *
 * `incremental-publish.ts` builds those from the registry fields of the row the record was
 * created from and cites them to that row's canonical URL, so they are the record's provenance.
 * A record cited to its own index row has been corroborated by nothing.
 *
 * Every published claim carries `claimRole` as of the 2026-09-09 migration. A claim missing it is
 * treated as evidence rather than inferred from its predicate — predicate inference was a bridge
 * for claims published before the field existed, and it comes out now that none are left.
 */
function isRecordProvenanceClaim(claim: EvidenceClaimInput): boolean {
  return (claim.claimRole ?? '').trim().toLowerCase() === CLAIM_ROLE_RECORD_INDEX;
}

/** The strongest claim tier present, ignoring corroboration. */
function strongestClaimTier(claims: readonly EvidenceClaimInput[]): ConfidenceTier {
  if (claims.some((claim) => claim.confidenceLevel === 'high')) return 'high';
  if (claims.some((claim) => claim.confidenceLevel === 'medium')) return 'medium';
  if (claims.some((claim) => claim.confidenceLevel === 'low')) return 'low';
  return 'unrated';
}

/**
 * The grading INPUTS a record's claims reduce to — the only thing a cache should ever store.
 *
 * Caching the inputs means `/records` runs the same `confidenceTierFromEvidenceInputs` Explore
 * runs, over cheap slim data, so a rule change reaches both at once and drift is not merely
 * detected — it is impossible.
 *
 * The line between what is cached and what is computed is deliberate: everything here is a FACT
 * read off the claim rows (which levels are present, which lineages are cited, which of those
 * carry a claim that is not the record's own index row). No judgment lives here. Which lineages
 * are allowed to corroborate, how many it takes, and what an uncorroborated record steps down to
 * are all rule, and rule lives only in `confidenceTierFromEvidenceInputs`. Bake an exclusion into
 * the projection and the next change to that exclusion strands the cache exactly as before.
 */
export type RecordEvidenceInputs = {
  /** Strongest claim level on the record, before any corroboration cap. */
  readonly strongestClaimLevel: ConfidenceTier;
  /** Every distinct lineage cited on the record — provenance rows and Wikipedia included. */
  readonly citedLineageKeys: readonly string[];
  /**
   * The subset cited by at least one claim that is NOT the record's own index row.
   *
   * A record's own index row is not a source about the record. Counting it let 784 records reach
   * grade A on a single federal listing served by two agencies: the NARA catalog entry the record
   * was seeded from, and the NPS nomination form carrying that same reference number. That
   * partition is a fact about the stored `claimRole`, which is why it belongs here.
   *
   * Wikipedia is still in this set. Excluding it is the rule's job, not the projection's: it is a
   * policy about one publisher, and a policy can change.
   */
  readonly evidenceLineageKeys: readonly string[];
};

/** Reduces a record's active (non-retracted) claims to the facts grading needs. Pure projection, no rule. */
export function recordEvidenceInputs(claims: readonly EvidenceClaimInput[]): RecordEvidenceInputs {
  const activeClaims = claims.filter((claim) => !isRetractedClaim(claim));
  const cited = new Set<string>();
  const evidence = new Set<string>();
  for (const claim of activeClaims) {
    const key = citationLineageKey(claim);
    if (key === null) continue;
    cited.add(key);
    if (!isRecordProvenanceClaim(claim)) evidence.add(key);
  }
  return {
    strongestClaimLevel: strongestClaimTier(activeClaims),
    citedLineageKeys: [...cited],
    evidenceLineageKeys: [...evidence],
  };
}

/**
 * The evidence tier for a whole record: its strongest claim, capped by corroboration.
 *
 * The rule is not the bare maximum over claims. The maximum is not so much wrong as answering a
 * different question — "is any single claim here well sourced?" — while a reader looking at a
 * record-level grade is asking "is this record well supported?". Those come apart exactly where
 * it matters: 57% of the archive rests on one source, so a bare maximum grades 4,152 of 4,167
 * published records A and the meter carries no signal at all, 398 of them on Wikipedia alone.
 *
 * So a record cited to a single lineage cannot reach A, however authoritative that lineage is.
 * That standard is not invented here. It is what the confidence engine
 * (`calculateClaimConfidence`) already encodes, where one lineage scores 0.4 on
 * `lineageIndependence` and cannot clear the 0.75 publish threshold; this is the same rule
 * applied at the level a reader actually sees.
 *
 * Counting citation hosts was still too generous, because two of them are not second opinions.
 * Wikipedia may carry a claim and may never corroborate one: `claim-corroborate` lists counting
 * it as the second lineage under Never, `isWikipediaHost` already keeps it out of every
 * corroboration path on the ingest side, and it reached grade A on 335 records here. The record's
 * own index row is not a source about the record either. `evidenceLineageKeys` has already
 * dropped the index rows and the Wikipedia exclusion is applied here, which is what separates the
 * lineages that can support a grade from the lineages that merely exist. Grade A is 572 records
 * under this rule, from 1,807 when any two hosts counted (repo-goyut, repo-6jizv).
 *
 * A record with no citations is `unrated`, never `low` — nobody assessed it, which is not the
 * same as assessing it poorly. That test uses `citedLineageKeys`, which answers "did anyone
 * assess this at all" rather than "is it corroborated", so a record carrying only Wikipedia or
 * only its index row is graded, and graded low, rather than reported unassessed.
 *
 * THIS FUNCTION IS THE RULE. Every surface reaches it, either from claims through
 * `recordConfidenceTier` or from cached inputs directly; nothing else decides a record's grade.
 */
export function confidenceTierFromEvidenceInputs(inputs: RecordEvidenceInputs): ConfidenceTier {
  const strongest = inputs.strongestClaimLevel;
  if (strongest === 'unrated') return 'unrated';
  if (inputs.citedLineageKeys.length === 0) return 'unrated';
  const corroborating = inputs.evidenceLineageKeys.filter(
    (key) => key !== WIKIPEDIA_LINEAGE_KEY,
  ).length;
  if (corroborating > 1) return strongest;
  // No non-Wikipedia evidence lineage backs this record (e.g., Wikipedia/Wikidata-only or
  // record_index-only). Cap at low (Grade C) rather than lifting it to Grade B.
  if (corroborating === 0) return 'low';
  // Exactly one corroborating lineage. Step down one grade.
  return strongest === 'high' ? 'medium' : 'low';
}

/** The tier for a record whose claims are in hand: project, then apply the one rule. */
export function recordConfidenceTier(claims: readonly EvidenceClaimInput[]): ConfidenceTier {
  return confidenceTierFromEvidenceInputs(recordEvidenceInputs(claims));
}
