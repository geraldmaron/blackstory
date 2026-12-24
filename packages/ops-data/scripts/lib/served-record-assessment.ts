/**
 * Grades a record as it is served today: the `floor:v4` depth verdict, how long a verification
 * may stand, and a 0-100 depth score. Deterministic, no model calls and no I/O.
 *
 * The score measures research depth only (sources, narrative, classification, connections). It
 * orders and filters work. It says nothing about truth, never clears a hold and never authorizes
 * publication; those stay with the reviewed axes in research.entity_verification_state.
 */
import { isValidTopicId } from '@repo/domain';
import { citationPublisher } from './entity-content-audit.ts';
import {
  KINDS_REQUIRING_IMPACT_STATEMENT,
  KINDS_REQUIRING_TWO_PARAGRAPHS,
  VERIFIED_GOOD_CONTEXT_MIN_CHARS,
  VERIFIED_GOOD_MIN_INDEPENDENT_PUBLISHERS,
  VERIFIED_GOOD_SUMMARY_MIN_CHARS,
} from './enrichment-non-regression.ts';

/** Bump when any weight or cap changes, so stored scores from different formulas never mix. */
export const DEPTH_SCORE_VERSION = 'depth/1' as const;
export const HISTORICAL_EXPIRY_DAYS = 730;
export const LIVING_OR_ACTIVE_EXPIRY_DAYS = 180;

export type ServedRecord = {
  readonly kind: string;
  readonly summary: string | null;
  readonly claims: unknown;
  readonly projection: Record<string, unknown> | null;
};

export type ServedAssessment = {
  readonly depth: 'listing_only' | 'hollow' | 'adequate';
  readonly depthReasons: readonly string[];
  readonly expiryDays: number;
  readonly score: number;
  readonly scoreVersion: typeof DEPTH_SCORE_VERSION;
  readonly independentPublishers: number;
};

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

const textOf = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

export function assessServedRecord(record: ServedRecord): ServedAssessment {
  const proj = record.projection ?? {};
  const summary = textOf(record.summary) || textOf(proj.summary);
  const context = textOf(proj.historicalContext);
  const extended = textOf(proj.extendedNarrative);
  const impact = textOf(proj.impactStatement);
  const publishers = independentPublishers(record.claims);
  const topics = Array.isArray(proj.topicIds) ? proj.topicIds : [];
  const topicsOk =
    topics.length > 0 && topics.every((t) => typeof t === 'string' && isValidTopicId(t));
  const erasOk = Array.isArray(proj.eraBuckets) && proj.eraBuckets.length > 0;
  const paragraphs = [context, extended]
    .flatMap((p) => p.split(/\n\s*\n/u))
    .filter((p) => p.trim().length >= 40).length;
  const impactOk = !KINDS_REQUIRING_IMPACT_STATEMENT.has(record.kind) || impact.length >= 40;
  const paragraphsOk = !KINDS_REQUIRING_TWO_PARAGRAPHS.has(record.kind) || paragraphs >= 2;

  const depthReasons: string[] = [];
  if (summary.length < VERIFIED_GOOD_SUMMARY_MIN_CHARS)
    depthReasons.push(`summary ${summary.length} chars, floor ${VERIFIED_GOOD_SUMMARY_MIN_CHARS}`);
  if (context.length < VERIFIED_GOOD_CONTEXT_MIN_CHARS)
    depthReasons.push(`context ${context.length} chars, floor ${VERIFIED_GOOD_CONTEXT_MIN_CHARS}`);
  if (publishers < VERIFIED_GOOD_MIN_INDEPENDENT_PUBLISHERS)
    depthReasons.push(
      `${publishers} independent publisher(s), floor ${VERIFIED_GOOD_MIN_INDEPENDENT_PUBLISHERS}`,
    );
  if (!impactOk) depthReasons.push(`${record.kind} needs an impact statement`);
  if (!paragraphsOk) depthReasons.push(`${record.kind} needs two narrative paragraphs`);
  if (!erasOk) depthReasons.push('no era');
  if (!topicsOk) depthReasons.push('no valid topics');

  const depth =
    depthReasons.length === 0
      ? 'adequate'
      : context.length === 0 && publishers < 2
        ? 'listing_only'
        : 'hollow';

  const status = textOf(proj.status).toLowerCase();
  const livingOrActive =
    record.kind === 'person'
      ? textOf(proj.livingStatus).toLowerCase() !== 'deceased' && status !== 'deceased'
      : status === 'active';

  // Sources 40, narrative 35, classification 15, connections and image 10.
  let score = [0, 18, 32, 40][Math.min(publishers, 3)]!;
  score += summary.length >= VERIFIED_GOOD_SUMMARY_MIN_CHARS ? 13 : summary.length >= 160 ? 6 : 0;
  score += context.length >= VERIFIED_GOOD_CONTEXT_MIN_CHARS ? 13 : context.length >= 40 ? 6 : 0;
  score += impactOk && paragraphsOk ? 9 : 0;
  score += erasOk ? 7 : 0;
  score += topicsOk ? 8 : 0;
  score += Array.isArray(proj.related) && proj.related.length > 0 ? 5 : 0;
  score += proj.primaryImage !== undefined && proj.primaryImage !== null ? 5 : 0;
  // Good prose cannot buy back missing sources.
  if (publishers === 0) score = Math.min(score, 25);
  else if (publishers === 1) score = Math.min(score, 59);

  return {
    depth,
    depthReasons,
    expiryDays: livingOrActive ? LIVING_OR_ACTIVE_EXPIRY_DAYS : HISTORICAL_EXPIRY_DAYS,
    score,
    scoreVersion: DEPTH_SCORE_VERSION,
    independentPublishers: publishers,
  };
}
