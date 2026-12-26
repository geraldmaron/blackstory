/**
 * Live-vs-draft non-regression and raised known-good floor checks for enriching existing live
 * entities. Prevents a thin rewrite from silently overwriting a richer published record, and
 * separates `thin/listing` eligibility from `verified-good` (skip-until-changed) eligibility.
 */
import { independentPublishers } from './entity-content-audit.ts';
import type { EnrichmentDraft } from './entity-enrichment-llm.ts';
import { isWikipediaHost } from './tier1-sources.ts';

/** Raised known-good floor constants (floor v4). Thin/listing records stay queued below this. */
export const FLOOR_VERSION = 'floor:v4' as const;
export const VERIFIED_GOOD_SUMMARY_MIN_CHARS = 300;
export const VERIFIED_GOOD_CONTEXT_MIN_CHARS = 180;
export const VERIFIED_GOOD_MIN_INDEPENDENT_PUBLISHERS = 2;

export const KINDS_REQUIRING_IMPACT_STATEMENT = new Set(['law', 'case', 'invention']);
export const KINDS_REQUIRING_TWO_PARAGRAPHS = new Set(['law', 'case', 'invention', 'movement']);

export type LiveEntitySnapshot = {
  readonly entityId: string;
  readonly kind: string;
  readonly displayName: string;
  readonly summary: string;
  readonly historicalContext: string | null;
  readonly extendedNarrative?: string | null;
  readonly impactStatement?: string | null;
  readonly claims: readonly { readonly citationHref?: string; readonly citationSource?: string }[];
};

export type NonRegressionResult = {
  readonly ok: boolean;
  readonly reasons: readonly string[];
  readonly metrics: {
    readonly liveSummaryLen: number;
    readonly draftSummaryLen: number;
    readonly liveHasContext: boolean;
    readonly draftHasContext: boolean;
    readonly liveDistinctSources: number;
    readonly draftDistinctNonBridgeSources: number;
  };
};

function distinctNonBridgeHosts(urls: readonly string[]): number {
  const hosts = new Set<string>();
  for (const url of urls) {
    if (!url || isWikipediaHost(url)) continue;
    try {
      const host = new URL(url).hostname.replace(/^www\./iu, '').toLowerCase();
      if (host === 'wikidata.org' || host.endsWith('.wikidata.org')) continue;
      hosts.add(host);
    } catch {
      // ignore unparseable URL
    }
  }
  return hosts.size;
}

/**
 * Checks whether a proposed enrichment draft regresses an already-live record.
 * Pass `allowContradictionShrink: true` only when a recorded finding forced a cut. It allows a
 * shorter summary and nothing else: context, impact and source diversity are still protected.
 */
export function checkLiveNonRegression(input: {
  readonly live: LiveEntitySnapshot;
  readonly draft: EnrichmentDraft;
  readonly draftSourceUrls: readonly string[];
  readonly allowContradictionShrink?: boolean;
}): NonRegressionResult {
  const { live, draft, draftSourceUrls } = input;
  const liveSummaryLen = live.summary.trim().length;
  const draftSummaryLen = draft.summary.trim().length;
  const liveHasContext = (live.historicalContext ?? '').trim().length >= 40;
  const draftHasContext = (draft.historicalContext ?? '').trim().length >= 40;
  // Dropping Wikipedia loses no corroboration, so both sides count independent publishers.
  const liveDistinctSources = independentPublishers(live.claims);
  const draftDistinctNonBridgeSources = distinctNonBridgeHosts(draftSourceUrls);

  const reasons: string[] = [];

  if (!input.allowContradictionShrink) {
    // Do not let a rich live summary shrink sharply below the 400-char editorial norm.
    if (
      liveSummaryLen >= 350 &&
      draftSummaryLen < Math.min(300, Math.floor(liveSummaryLen * 0.75))
    ) {
      reasons.push(
        `summary regression: live=${liveSummaryLen} chars -> draft=${draftSummaryLen} chars`,
      );
    }
  }
  // Never drop a populated historicalContext on a live record.
  if (liveHasContext && !draftHasContext) {
    reasons.push('context regression: live record has historicalContext but draft sets it null');
  }
  if (
    (live.impactStatement ?? '').trim().length >= 40 &&
    (draft.impactStatement ?? '').trim().length < 40
  ) {
    reasons.push('impact regression: live record has impactStatement but draft omits it');
  }

  // Never drop from multi-source corroboration down to zero non-bridge sources.
  if (draftDistinctNonBridgeSources === 0) {
    reasons.push('evidence regression: draft cites zero non-Wikipedia/non-Wikidata sources');
  } else if (liveDistinctSources >= 2 && draftDistinctNonBridgeSources < 2) {
    reasons.push(
      `source-diversity regression: live has ${liveDistinctSources} distinct sources, draft cites only ${draftDistinctNonBridgeSources} non-bridge host`,
    );
  }

  return {
    ok: reasons.length === 0,
    reasons,
    metrics: {
      liveSummaryLen,
      draftSummaryLen,
      liveHasContext,
      draftHasContext,
      liveDistinctSources,
      draftDistinctNonBridgeSources,
    },
  };
}

export type AutoPromoteFloorResult = {
  readonly meetsVerifiedGoodFloor: boolean;
  readonly autoPromoteEligible: boolean;
  readonly holdReasons: readonly string[];
};

/**
 * Evaluates whether a reviewed draft clears the raised `floor:v4` known-good bar and is safe for
 * automatic promotion without secondary subagent review.
 */
export function evaluateAutoPromoteFloor(input: {
  readonly kind: string;
  readonly draft: EnrichmentDraft;
  readonly draftSourceUrls: readonly string[];
  readonly isLivingOrUnknownPerson?: boolean;
  readonly hasSuperlativeClaim?: boolean;
  readonly officialPrimaryRecordOnly?: boolean;
}): AutoPromoteFloorResult {
  const holdReasons: string[] = [];
  const summaryLen = input.draft.summary.trim().length;
  const contextLen = (input.draft.historicalContext ?? '').trim().length;
  const extendedLen = (input.draft.extendedNarrative ?? '').trim().length;
  const impactLen = (input.draft.impactStatement ?? '').trim().length;
  const distinctHosts = distinctNonBridgeHosts(input.draftSourceUrls);

  if (input.draft.bestEffort === true) {
    holdReasons.push('bestEffort draft cannot auto-promote');
  }
  if (summaryLen < VERIFIED_GOOD_SUMMARY_MIN_CHARS) {
    holdReasons.push(
      `summary length ${summaryLen} below verified-good floor (${VERIFIED_GOOD_SUMMARY_MIN_CHARS})`,
    );
  }
  if (contextLen < VERIFIED_GOOD_CONTEXT_MIN_CHARS) {
    holdReasons.push(
      `historicalContext length ${contextLen} below verified-good floor (${VERIFIED_GOOD_CONTEXT_MIN_CHARS})`,
    );
  }
  if (KINDS_REQUIRING_IMPACT_STATEMENT.has(input.kind) && impactLen < 40) {
    holdReasons.push(`${input.kind} requires impactStatement (>=40 chars)`);
  }
  if (KINDS_REQUIRING_TWO_PARAGRAPHS.has(input.kind)) {
    const paragraphs = [input.draft.historicalContext, input.draft.extendedNarrative]
      .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
      .flatMap((p) => p.split(/\n\s*\n/u))
      .filter((p) => p.trim().length >= 40).length;
    if (paragraphs < 2 && extendedLen < 40) {
      holdReasons.push(`${input.kind} requires >=2 narrative paragraphs`);
    }
  }
  if (
    !input.officialPrimaryRecordOnly &&
    distinctHosts < VERIFIED_GOOD_MIN_INDEPENDENT_PUBLISHERS
  ) {
    holdReasons.push(
      `only ${distinctHosts} independent non-bridge publisher(s); verified-good floor requires ${VERIFIED_GOOD_MIN_INDEPENDENT_PUBLISHERS}`,
    );
  }
  if (input.draft.eraBuckets.length === 0) {
    holdReasons.push('missing eraBuckets');
  }
  if (input.draft.topicIds.length === 0) {
    holdReasons.push('missing topicIds');
  }

  const meetsVerifiedGoodFloor = holdReasons.length === 0;
  const autoPromoteHolds = [...holdReasons];
  if (input.isLivingOrUnknownPerson) {
    autoPromoteHolds.push('living or unknown-status person requires secondary review');
  }
  if (input.hasSuperlativeClaim) {
    autoPromoteHolds.push('superlative/firstness claim requires secondary review');
  }

  return {
    meetsVerifiedGoodFloor,
    autoPromoteEligible: autoPromoteHolds.length === 0,
    holdReasons: autoPromoteHolds,
  };
}
