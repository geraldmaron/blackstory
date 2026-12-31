/**
 * Editorial judge runner: LLM drafts keep/reject + field prose with entity-link markup,
 * domain validates, optional vector-related suggestions. Prepare-only; never publishes.
 * Subjects are processed concurrently via a bounded worker pool; per-item failures become
 * needs_evidence packets so overnight batches do not abort on a single bad completion.
 */
import {
  TOPIC_REGISTRY,
  buildEditorialPacket,
  checkDoiCitation,
  isValidTopicId,
  linkifyProseAgainstCatalog,
  suggestRelatedEntitiesFromVectors,
  validateEditorialDrafts,
  type CatalogLinkTarget,
  type EditorialClaimDraft,
  type EditorialDecision,
  type EditorialPacket,
  type EmbeddingVector,
  type SafeHttpClient,
} from '@repo/domain';
import { createLlmProvider, type LlmProvider } from './llm-provider.js';
import type { OperatorIdentity } from './identity.js';
import { mapPool } from './map-pool.js';
import { pinnedHttpsRequest } from './pinned-https.js';

export type EditorialSubject = {
  readonly subjectId: string;
  readonly title: string;
  readonly kind?: string;
  readonly existingSummary?: string;
  readonly existingContext?: string;
  readonly sourceSnippets?: readonly string[];
};

export type EditorialCatalogEntity = CatalogLinkTarget & {
  readonly vector?: EmbeddingVector;
};

export type EditorialProgressEvent = {
  readonly index: number;
  readonly total: number;
  readonly completed: number;
  readonly subjectId: string;
  readonly title: string;
  readonly decision: EditorialDecision;
  readonly error?: string;
  readonly servedBy?: string;
  readonly modelId?: string;
};

export type EditorialRunInput = {
  readonly subjects: readonly EditorialSubject[];
  readonly catalog: readonly EditorialCatalogEntity[];
  readonly identity: OperatorIdentity;
  readonly nowIso: string;
  readonly provider?: LlmProvider;
  readonly model?: string;
  /** Bounded parallel subject workers (default 1 = sequential). */
  readonly concurrency?: number;
  readonly targetVectorBySubjectId?: ReadonlyMap<string, EmbeddingVector>;
  /** Fired after each subject finishes so long batches can stream progress. */
  readonly onProgress?: (event: EditorialProgressEvent) => void;
};

export type EditorialRunItem = {
  readonly packet: EditorialPacket;
  readonly rawModelContent?: string;
  readonly relatedSuggestions: readonly {
    readonly entityId: string;
    readonly similarity: number;
    readonly displayName?: string;
  }[];
  /** Hybrid lane that answered, when applicable. */
  readonly servedBy?: string;
  readonly error?: string;
};

export type EditorialRunResult = {
  readonly kind: 'editorial.run.v1';
  readonly items: readonly EditorialRunItem[];
  readonly keepCount: number;
  readonly rejectCount: number;
  readonly needsEvidenceCount: number;
  readonly errorCount: number;
  readonly completedAt: string;
  readonly concurrency: number;
};

type ModelLocationJson = {
  readonly jurisdictionLabel?: string;
  readonly locationLabel?: string;
  readonly locationPrecision?: string;
};

type ModelScholarlyCitationJson = {
  readonly doi?: string;
  readonly title?: string;
  readonly firstAuthorSurname?: string;
  readonly venue?: string;
};

type ModelClaimJson = {
  readonly predicate?: string;
  readonly object?: string;
  readonly confidenceLevel?: string;
  readonly citationSource?: string;
  readonly citationHref?: string;
  readonly citationLabel?: string;
  readonly scholarlyCitation?: ModelScholarlyCitationJson;
};

type ModelJson = {
  readonly decision?: string;
  readonly rationale?: string;
  readonly confidence?: number;
  readonly drafts?: {
    readonly publicSummary?: string;
    readonly historicalContext?: string;
    readonly identityLabel?: string;
    readonly relevanceNote?: string;
    readonly relatedEntityIds?: readonly string[];
    readonly proposedRelationshipNotes?: string;
    readonly claims?: readonly ModelClaimJson[];
    readonly topicIds?: readonly string[];
    readonly location?: ModelLocationJson;
    readonly eraBuckets?: readonly string[];
    readonly keywords?: readonly string[];
  };
};

const TOPIC_ID_LIST = TOPIC_REGISTRY.map((topic) => topic.id).join(', ');

export const EDITORIAL_RESPONSE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['decision', 'rationale', 'confidence', 'drafts'],
  properties: {
    decision: { enum: ['keep', 'reject', 'needs_evidence'] },
    rationale: { type: 'string' },
    confidence: { type: 'number', minimum: 0, maximum: 1 },
    drafts: {
      type: 'object',
      additionalProperties: false,
      required: [
        'publicSummary',
        'historicalContext',
        'relatedEntityIds',
        'proposedRelationshipNotes',
        'claims',
        'topicIds',
        'eraBuckets',
        'keywords',
      ],
      properties: {
        publicSummary: { type: 'string' },
        historicalContext: { type: 'string' },
        identityLabel: { type: 'string' },
        relevanceNote: { type: 'string' },
        relatedEntityIds: { type: 'array', items: { type: 'string' } },
        proposedRelationshipNotes: { type: 'string' },
        claims: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            required: [
              'predicate',
              'object',
              'confidenceLevel',
              'citationSource',
              'citationHref',
              'citationLabel',
            ],
            properties: {
              predicate: { type: 'string' },
              object: { type: 'string' },
              confidenceLevel: { enum: ['high', 'medium', 'low'] },
              citationSource: { type: 'string' },
              citationHref: { type: 'string' },
              citationLabel: { type: 'string' },
              scholarlyCitation: {
                type: 'object',
                additionalProperties: false,
                properties: {
                  doi: { type: 'string' },
                  title: { type: 'string' },
                  firstAuthorSurname: { type: 'string' },
                  venue: { type: 'string' },
                },
              },
            },
          },
        },
        topicIds: {
          type: 'array',
          items: { enum: TOPIC_REGISTRY.map((topic) => topic.id) },
        },
        eraBuckets: { type: 'array', items: { type: 'string' } },
        keywords: { type: 'array', items: { type: 'string' } },
      },
    },
  },
} as const;

export const SYSTEM_PROMPT = `You are an editorial judge for BlackStory (History, pinned to place).
Return ONLY JSON with keys: decision (keep|reject|needs_evidence), rationale, confidence (0-1),
drafts: { publicSummary, historicalContext, identityLabel?, relevanceNote?, relatedEntityIds?,
proposedRelationshipNotes?, claims?, topicIds?, eraBuckets?, keywords? }.
Rules:
- publicSummary 120-400 chars, specific evidence-led prose, no sensational framing, no completeness claims.
- historicalContext: 1-3 sentences of teaching context — why this record matters, how it connects to
  the laws, institutions, and structural forces around it (e.g. segregation statutes, migration,
  land ownership). Only context supported by the provided material or uncontroversial consensus history.
- claims: 1-6 atomic factual claims that the provided sourceSnippets explicitly support. Each claim is
  {predicate, object, confidenceLevel: high|medium|low, citationSource: hostname, citationHref, citationLabel}.
  citationHref MUST be one of the URLs provided in sourceSnippets — never invent or modify a URL.
  If the snippets support no verifiable claim, return an empty claims array and decision needs_evidence.
  When a claim's source is a specific peer-reviewed paper with a known DOI, also include
  scholarlyCitation: {doi, title, firstAuthorSurname, venue} taken verbatim from the snippet — its
  DOI is checked against Crossref/OpenAlex, so never guess or invent a plausible-looking DOI; omit
  scholarlyCitation entirely when the source isn't a scholarly paper or the DOI isn't given.
- Each sourceSnippet is tagged with its trust tier (Tier: T1-T4; T1/T2 = official statistical
  agencies, peer-reviewed work, archives; T3 = established nonprofits/journalism with named
  methodology; T4 = unclassified/untrusted). Prefer T1-T3 snippets for claims. A claim citing
  only a T4 snippet will be rejected by validation — if the only support for a fact is a T4
  snippet, drop that claim rather than including it.
- topicIds: 2-5 ids chosen ONLY from this registry: ${TOPIC_ID_LIST}.
- eraBuckets: decade strings like "1910s", only when the era is evidenced in the material.
- keywords: 2-5 short search phrases from the material.
- proposedRelationshipNotes: propose typed edges to catalog entities (located_at, part_of, governed_by,
  influenced, caused, commemorates, attended, member_of) with a one-line evidence note each; mark any
  caused/enabled proposal as requiring consensus review.
- When mentioning other catalog entities, use markup [[entityId|Display Name]] for known ids only.
- Do not invent citations or claim legal procedural status.
- reject spam/commerce/off-topic; needs_evidence when thin; keep when learnable with place context.
- relatedEntityIds must be existing catalog ids only.
- Naming and agency (see docs/methodology/scholarship-principles.md): name the person as an agent
  and creator of the record, not a passive data subject; credit Black women's organizing labor by
  name where the material supports it; prefer agency-centered verbs ("self-liberating",
  "organized", "sued for", "petitioned") over passive or crime-framed language ("runaway",
  "fugitive", "escaped slave") except in a clearly marked verbatim quote from a historical source.`;

/**
 * Free-model JSON output is not guaranteed to match the declared shape at runtime
 * (a field the type says is `string` can arrive as a number, null, nested object, or
 * be missing entirely). Coerce defensively so a malformed field degrades to an empty
 * string caught by domain validation, instead of throwing deep inside `.trim()` calls
 * and turning the whole subject into an opaque `needs_evidence` error.
 */
function toSafeString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function toSafeStringArray(value: unknown): readonly string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function parseDecision(raw: string | undefined): EditorialDecision {
  if (raw === 'reject' || raw === 'needs_evidence' || raw === 'keep') return raw;
  return 'needs_evidence';
}

function extractJsonObject(content: string): ModelJson {
  const trimmed = content.trim();
  const candidates = [trimmed];
  const braceMatch = /\{[\s\S]*\}/u.exec(trimmed);
  if (braceMatch) candidates.push(braceMatch[0]);
  for (const candidate of candidates) {
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
        return parsed as ModelJson;
      }
    } catch {
      // Try the next candidate (GLM/Qwen sometimes wrap JSON in prose).
    }
  }
  throw new Error('Model response did not contain a JSON object');
}

/** DNS-pinned SafeHttpClient for the two free/keyless DOI-resolution APIs only. */
const doiHttpClient: SafeHttpClient = async (request) => {
  if (request.method !== undefined && request.method !== 'GET') {
    throw new Error(`doiHttpClient only supports GET; got ${request.method}`);
  }
  const response = await pinnedHttpsRequest({
    url: request.url,
    allowedHostnames: ['api.crossref.org', 'api.openalex.org'],
    method: 'GET',
    ...(request.headers !== undefined ? { headers: request.headers } : {}),
    allowedContentTypes: request.allowedContentTypes ?? ['application/json', 'text/json'],
    maxBytes: 2 * 1024 * 1024,
    timeoutMs: 15_000,
  });
  return {
    status: response.status,
    headers: response.headers,
    bodyText: response.body.toString('utf8'),
    finalUrl: response.finalUrl,
  };
};

/**
 * DOI resolution gate: live network call against
 * Crossref/OpenAlex, gated behind CHECK_DOIS=1 (mirrors stories.ts's and
 * theme-packets.ts's gateDoiCitations). Unlike those CLI-validate gates — which throw
 * to hard-fail a fixture batch — this returns issue strings instead of throwing, since
 * runEditorialJudge processes many subjects concurrently and a single bad DOI must not
 * abort the overnight batch; the returned issues feed into the packet's validationIssues,
 * which already blocks promotion downstream (session-enrich-apply.ts and the
 * auto-promote scripts hold any packet with validationIssues.length > 0).
 */
async function gateClaimDoiCitations(
  claims: readonly EditorialClaimDraft[],
): Promise<readonly string[]> {
  const issues: string[] = [];
  for (const [index, claim] of claims.entries()) {
    const citation = claim.scholarlyCitation;
    if (!citation) continue;
    const result = await checkDoiCitation(doiHttpClient, citation.doi, {
      title: citation.title,
      firstAuthorSurname: citation.firstAuthorSurname,
      venue: citation.venue,
    });
    if (result.outcome === 'unresolved') {
      issues.push(`claims[${index}]: DOI ${citation.doi} did not resolve (${result.reason})`);
    } else if (result.outcome === 'mismatch') {
      const detail = result.mismatches
        .map(
          (m) =>
            `${m.field}: stored=${JSON.stringify(m.stored)} resolved=${JSON.stringify(m.resolved)}`,
        )
        .join('; ');
      issues.push(`claims[${index}]: DOI ${citation.doi} mismatch (${detail})`);
    }
  }
  return issues;
}

function ensureLinkedSummary(
  summary: string | undefined,
  catalog: readonly CatalogLinkTarget[],
  subjectId: string,
): string | undefined {
  if (!summary?.trim()) return undefined;
  if (summary.includes('[[')) return summary;
  return linkifyProseAgainstCatalog(summary, catalog, { skipEntityIds: [subjectId] }).text;
}

async function judgeOneSubject(input: {
  readonly subject: EditorialSubject;
  readonly provider: LlmProvider;
  readonly model: string;
  readonly catalogTargets: readonly CatalogLinkTarget[];
  readonly vectorCorpus: readonly {
    readonly id: string;
    readonly vector: EmbeddingVector;
    readonly displayName?: string;
  }[];
  readonly catalog: readonly EditorialCatalogEntity[];
  readonly identity: OperatorIdentity;
  readonly nowIso: string;
  readonly targetVectorBySubjectId?: ReadonlyMap<string, EmbeddingVector>;
}): Promise<EditorialRunItem> {
  const { subject, provider, catalogTargets, vectorCorpus } = input;
  try {
    const userPayload = {
      subjectId: subject.subjectId,
      title: subject.title,
      kind: subject.kind ?? null,
      existingSummary: subject.existingSummary ?? null,
      existingContext: subject.existingContext ?? null,
      sourceSnippets: subject.sourceSnippets ?? [],
      catalogSample: catalogTargets.slice(0, 40).map((entry) => ({
        id: entry.id,
        displayName: entry.displayName,
      })),
    };
    const completion = await provider.complete({
      model: input.model,
      maxTokens: 2400,
      responseSchema: { name: 'editorial_judgment', schema: EDITORIAL_RESPONSE_SCHEMA },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: JSON.stringify(userPayload) },
      ],
    });
    const parsed = extractJsonObject(completion.content);
    const draftsIn = parsed.drafts ?? {};
    const linkedSummary = ensureLinkedSummary(
      draftsIn.publicSummary ?? subject.existingSummary,
      catalogTargets,
      subject.subjectId,
    );
    const drafts = {
      ...(linkedSummary !== undefined ? { publicSummary: linkedSummary } : {}),
      ...(draftsIn.historicalContext !== undefined
        ? { historicalContext: draftsIn.historicalContext }
        : subject.existingContext !== undefined
          ? { historicalContext: subject.existingContext }
          : {}),
      ...(draftsIn.identityLabel !== undefined ? { identityLabel: draftsIn.identityLabel } : {}),
      ...(draftsIn.relevanceNote !== undefined ? { relevanceNote: draftsIn.relevanceNote } : {}),
      ...(draftsIn.relatedEntityIds !== undefined
        ? { relatedEntityIds: draftsIn.relatedEntityIds }
        : {}),
      ...(draftsIn.proposedRelationshipNotes !== undefined
        ? { proposedRelationshipNotes: draftsIn.proposedRelationshipNotes }
        : {}),
      ...(draftsIn.claims !== undefined
        ? {
            claims: (Array.isArray(draftsIn.claims) ? draftsIn.claims : []).map(
              (claim): EditorialClaimDraft => {
                const sc = claim?.scholarlyCitation;
                const doi = toSafeString(sc?.doi);
                const title = toSafeString(sc?.title);
                const firstAuthorSurname = toSafeString(sc?.firstAuthorSurname);
                const venue = toSafeString(sc?.venue);
                return {
                  predicate: toSafeString(claim?.predicate),
                  object: toSafeString(claim?.object),
                  confidenceLevel:
                    claim?.confidenceLevel === 'high' ||
                    claim?.confidenceLevel === 'medium' ||
                    claim?.confidenceLevel === 'low'
                      ? claim.confidenceLevel
                      : 'low',
                  citationSource: toSafeString(claim?.citationSource),
                  citationHref: toSafeString(claim?.citationHref),
                  citationLabel: toSafeString(claim?.citationLabel),
                  ...(doi && title && firstAuthorSurname && venue
                    ? { scholarlyCitation: { doi, title, firstAuthorSurname, venue } }
                    : {}),
                };
              },
            ),
          }
        : {}),
      // Free models invent plausible-but-unregistered topic ids — drop rather than block.
      ...(draftsIn.topicIds !== undefined
        ? { topicIds: toSafeStringArray(draftsIn.topicIds).filter(isValidTopicId) }
        : {}),
      ...(draftsIn.eraBuckets !== undefined
        ? { eraBuckets: toSafeStringArray(draftsIn.eraBuckets) }
        : {}),
      ...(draftsIn.keywords !== undefined
        ? { keywords: toSafeStringArray(draftsIn.keywords) }
        : {}),
      ...(() => {
        const loc = draftsIn.location;
        const jurisdictionLabel = toSafeString(loc?.jurisdictionLabel);
        const locationLabel = toSafeString(loc?.locationLabel);
        const locationPrecision = toSafeString(loc?.locationPrecision);
        return jurisdictionLabel && locationLabel && locationPrecision
          ? { location: { jurisdictionLabel, locationLabel, locationPrecision } }
          : {};
      })(),
    };
    const stripTrailingUrlPunctuation = (href: string): string => {
      let cleaned = href;
      while (cleaned.length > 0) {
        const last = cleaned[cleaned.length - 1]!;
        if (/[.,;:!?\]"'>]/u.test(last)) {
          cleaned = cleaned.slice(0, -1);
          continue;
        }
        if (last === ')') {
          const opens = (cleaned.match(/\(/gu) ?? []).length;
          const closes = (cleaned.match(/\)/gu) ?? []).length;
          if (closes > opens) {
            cleaned = cleaned.slice(0, -1);
            continue;
          }
        }
        break;
      }
      return cleaned;
    };
    // Claims may cite only URLs the judge was actually shown — fabricated hrefs fail validation.
    const allowedCitationHrefs = (subject.sourceSnippets ?? []).flatMap((snippet) =>
      (snippet.match(/https?:\/\/\S+/gu) ?? []).map(stripTrailingUrlPunctuation),
    );
    const confidenceValid =
      typeof parsed.confidence === 'number' &&
      Number.isFinite(parsed.confidence) &&
      parsed.confidence >= 0 &&
      parsed.confidence <= 1;
    const confidenceIssues = confidenceValid
      ? []
      : ['invalid_confidence: model confidence must be a finite number in [0, 1]'];
    const validation = validateEditorialDrafts(drafts, { allowedCitationHrefs });
    // Live network call so gated behind CHECK_DOIS=1 rather
    // than run unconditionally like the offline checks above — mirrors stories.ts/
    // theme-packets.ts's CHECK_DOIS gating for scholarly citations.
    const doiIssues =
      process.env.CHECK_DOIS === '1' && drafts.claims
        ? await gateClaimDoiCitations(drafts.claims)
        : [];
    const targetVector =
      input.targetVectorBySubjectId?.get(subject.subjectId) ??
      input.catalog.find((entry) => entry.id === subject.subjectId)?.vector;
    const relatedSuggestions =
      targetVector && vectorCorpus.length > 0
        ? suggestRelatedEntitiesFromVectors({
            targetVector,
            corpus: vectorCorpus.filter((entry) => entry.id !== subject.subjectId),
            limit: 8,
            minSimilarity: 0.35,
          })
        : [];

    const relatedIds = [
      ...new Set([
        ...(drafts.relatedEntityIds ?? []),
        ...relatedSuggestions.map((item) => item.entityId),
      ]),
    ].filter((id) => id !== subject.subjectId);

    const packet = buildEditorialPacket({
      subjectId: subject.subjectId,
      subjectTitle: subject.title,
      decision: parseDecision(parsed.decision),
      rationale: parsed.rationale?.trim() || 'No rationale returned.',
      confidence: confidenceValid ? parsed.confidence! : 0,
      drafts: {
        ...drafts,
        ...(relatedIds.length > 0 ? { relatedEntityIds: relatedIds } : {}),
      },
      validationIssues: [...validation.issues, ...doiIssues, ...confidenceIssues],
      model: {
        provider: completion.servedBy ?? completion.provider,
        modelId: completion.modelId,
      },
      createdAt: input.nowIso,
      operatorId: input.identity.operatorId,
      sessionId: input.identity.sessionId,
    });

    return {
      packet,
      rawModelContent: completion.content,
      relatedSuggestions,
      ...(completion.servedBy !== undefined ? { servedBy: completion.servedBy } : {}),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const packet = buildEditorialPacket({
      subjectId: subject.subjectId,
      subjectTitle: subject.title,
      decision: 'needs_evidence',
      rationale: `LLM completion failed: ${message.slice(0, 300)}`,
      confidence: 0,
      drafts: {
        ...(subject.existingSummary !== undefined
          ? { publicSummary: subject.existingSummary }
          : {}),
      },
      validationIssues: [`completion_error: ${message.slice(0, 200)}`],
      model: { provider: provider.id, modelId: input.model },
      createdAt: input.nowIso,
      operatorId: input.identity.operatorId,
      sessionId: input.identity.sessionId,
    });
    return {
      packet,
      relatedSuggestions: [],
      error: message,
    };
  }
}

export async function runEditorialJudge(input: EditorialRunInput): Promise<EditorialRunResult> {
  const provider = input.provider ?? createLlmProvider({ provider: 'mock' });
  const concurrency = Math.max(1, Math.floor(input.concurrency ?? 1));
  const catalogTargets: CatalogLinkTarget[] = input.catalog.map((entry) => ({
    id: entry.id,
    displayName: entry.displayName,
    ...(entry.aliases !== undefined ? { aliases: entry.aliases } : {}),
  }));
  const vectorCorpus = input.catalog
    .filter((entry) => entry.vector !== undefined)
    .map((entry) => ({
      id: entry.id,
      vector: entry.vector!,
      ...(entry.displayName !== undefined ? { displayName: entry.displayName } : {}),
    }));

  let completed = 0;
  const items = await mapPool(
    input.subjects,
    (subject) =>
      judgeOneSubject({
        subject,
        provider,
        model: input.model ?? 'mock-editorial-v1',
        catalogTargets,
        vectorCorpus,
        catalog: input.catalog,
        identity: input.identity,
        nowIso: input.nowIso,
        ...(input.targetVectorBySubjectId !== undefined
          ? { targetVectorBySubjectId: input.targetVectorBySubjectId }
          : {}),
      }),
    {
      concurrency,
      onItemComplete: (item, index, total) => {
        completed += 1;
        input.onProgress?.({
          index,
          total,
          completed,
          subjectId: item.packet.subjectId,
          title: item.packet.subjectTitle ?? input.subjects[index]!.title,
          decision: item.packet.decision,
          ...(item.error !== undefined ? { error: item.error } : {}),
          ...(item.servedBy !== undefined ? { servedBy: item.servedBy } : {}),
          ...(item.packet.model?.modelId !== undefined
            ? { modelId: item.packet.model.modelId }
            : {}),
        });
      },
    },
  );

  return {
    kind: 'editorial.run.v1',
    items,
    keepCount: items.filter((item) => item.packet.decision === 'keep').length,
    rejectCount: items.filter((item) => item.packet.decision === 'reject').length,
    needsEvidenceCount: items.filter((item) => item.packet.decision === 'needs_evidence').length,
    errorCount: items.filter((item) => item.error !== undefined).length,
    completedAt: input.nowIso,
    concurrency,
  };
}
