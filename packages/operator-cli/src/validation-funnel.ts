import { isHostAllowedByProfile, type ResearchProfile } from '@repo/research-kernel';

export interface FunnelClaimCandidate {
  readonly id: string;
  readonly entityId: string;
  readonly statement: string;
  readonly citationUrl: string;
  readonly quote: string;
  readonly capturedText: string;
  readonly lineageClusterId: string;
  readonly highImpact?: boolean;
}

export interface DeterministicGateResult {
  readonly passed: readonly FunnelClaimCandidate[];
  readonly rejected: readonly { readonly claimId: string; readonly reason: string }[];
  readonly distinctLineageCount: number;
}

/**
 * Stage 1 (Deterministic): verify host policy, verbatim quote attachment, and lineage independence
 * before spending any LLM tokens. Flags syndicated/mirrored duplicates sharing one lineage cluster.
 */
export function runDeterministicClaimGate(
  candidates: readonly FunnelClaimCandidate[],
  profile: ResearchProfile,
  options: { readonly allowUnlistedHosts?: boolean } = {},
): DeterministicGateResult {
  const passed: FunnelClaimCandidate[] = [];
  const rejected: { claimId: string; reason: string }[] = [];
  const seenStatementLineage = new Set<string>();

  for (const candidate of candidates) {
    if (!candidate.quote.trim()) {
      rejected.push({ claimId: candidate.id, reason: 'empty_quote' });
      continue;
    }
    if (!options.allowUnlistedHosts && !isHostAllowedByProfile(candidate.citationUrl, profile)) {
      rejected.push({ claimId: candidate.id, reason: 'host_not_allowed_by_profile' });
      continue;
    }
    if (!candidate.capturedText.includes(candidate.quote)) {
      rejected.push({ claimId: candidate.id, reason: 'quote_not_verbatim_in_capture' });
      continue;
    }
    const normalizedLineage = candidate.lineageClusterId.trim().toLowerCase();
    if (!normalizedLineage) {
      rejected.push({ claimId: candidate.id, reason: 'missing_lineage_cluster' });
      continue;
    }
    const dedupeKey = `${candidate.entityId}|${candidate.statement.trim().toLowerCase()}|${normalizedLineage}`;
    if (seenStatementLineage.has(dedupeKey)) {
      rejected.push({ claimId: candidate.id, reason: 'duplicate_lineage_syndication' });
      continue;
    }
    seenStatementLineage.add(dedupeKey);
    passed.push(candidate);
  }

  const distinctLineageCount = new Set(passed.map((c) => c.lineageClusterId.trim().toLowerCase()))
    .size;
  return { passed, rejected, distinctLineageCount };
}

export interface WorkerEntailmentVerdict {
  readonly claimId: string;
  readonly entailed: boolean;
  readonly rationale: string;
}

export interface WorkerTierClient {
  readonly id: string;
  readonly modelFamily: string;
  readonly checkEntailment: (candidate: FunnelClaimCandidate) => Promise<string>;
}

export interface QuarantinedWorkerOutput {
  readonly claimId: string;
  readonly providerId: string;
  readonly rawOutput: string;
  readonly error: string;
}

export interface TieredWorkerResult {
  readonly survivors: readonly FunnelClaimCandidate[];
  readonly rejectedByWorker: readonly { readonly claimId: string; readonly rationale: string }[];
  readonly quarantined: readonly QuarantinedWorkerOutput[];
  readonly providerCounts: Readonly<Record<string, number>>;
}

function parseEntailmentJson(raw: string, claimId: string): WorkerEntailmentVerdict {
  const parsed = JSON.parse(raw) as unknown;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Malformed entailment verdict JSON');
  }
  const record = parsed as Record<string, unknown>;
  if (
    typeof record.entailed !== 'boolean' ||
    typeof record.rationale !== 'string' ||
    !record.rationale.trim()
  ) {
    throw new Error('Malformed entailment verdict JSON');
  }
  return { claimId, entailed: record.entailed, rationale: record.rationale.trim() };
}

/**
 * Stage 2 (Cheap/free AI worker with automatic failover & quarantine):
 * Runs primary cheap/free worker first; on malformed JSON or provider error, quarantines the raw
 * payload and retries on the fallback worker without aborting the batch.
 */
export async function runTieredEntailmentFilter(
  candidates: readonly FunnelClaimCandidate[],
  primary: WorkerTierClient,
  fallback?: WorkerTierClient,
): Promise<TieredWorkerResult> {
  const survivors: FunnelClaimCandidate[] = [];
  const rejectedByWorker: { claimId: string; rationale: string }[] = [];
  const quarantined: QuarantinedWorkerOutput[] = [];
  const providerCounts: Record<string, number> = {};

  const tryClient = async (
    client: WorkerTierClient,
    candidate: FunnelClaimCandidate,
  ): Promise<WorkerEntailmentVerdict | null> => {
    let raw = '';
    try {
      raw = await client.checkEntailment(candidate);
      const verdict = parseEntailmentJson(raw, candidate.id);
      providerCounts[client.id] = (providerCounts[client.id] ?? 0) + 1;
      return verdict;
    } catch (error) {
      quarantined.push({
        claimId: candidate.id,
        providerId: client.id,
        rawOutput: raw,
        error: error instanceof Error ? error.message : String(error),
      });
      return null;
    }
  };

  for (const candidate of candidates) {
    let verdict = await tryClient(primary, candidate);
    if (!verdict && fallback) {
      verdict = await tryClient(fallback, candidate);
    }
    if (!verdict) {
      rejectedByWorker.push({
        claimId: candidate.id,
        rationale: 'All worker tiers failed structured entailment check; quarantined',
      });
      continue;
    }
    if (verdict.entailed) survivors.push(candidate);
    else rejectedByWorker.push({ claimId: candidate.id, rationale: verdict.rationale });
  }

  return { survivors, rejectedByWorker, quarantined, providerCounts };
}

export interface BlindReviewPacket {
  readonly claimId: string;
  readonly entityId: string;
  readonly statement: string;
  readonly citationUrl: string;
  readonly capturedText: string;
}

/**
 * Stage 3 (Cross-vendor reviewer packet builder):
 * Strips producer reasoning/prompts and enforces distinct model family before dispatching to the
 * profile's independent reviewer.
 */
export function buildBlindReviewerPackets(
  survivors: readonly FunnelClaimCandidate[],
  producerModelFamily: string,
  profile: ResearchProfile,
): readonly BlindReviewPacket[] {
  const reviewerFamily = profile.reviewer?.modelFamily?.trim();
  const producerFamily = producerModelFamily.trim();
  if (!reviewerFamily) {
    throw new Error(`Profile ${profile.id} has no configured independent reviewer`);
  }
  if (!producerFamily) {
    throw new Error('Producer model family is required for cross-vendor review');
  }
  if (reviewerFamily.toLowerCase() === producerFamily.toLowerCase()) {
    throw new Error(
      `Cross-vendor review requires distinct model family (producer=${producerFamily}, reviewer=${reviewerFamily})`,
    );
  }
  return survivors.map((claim) => ({
    claimId: claim.id,
    entityId: claim.entityId,
    statement: claim.statement,
    citationUrl: claim.citationUrl,
    capturedText: claim.capturedText,
  }));
}
