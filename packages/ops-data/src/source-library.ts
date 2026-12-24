/** Collection discovery over versioned policies. Recommendations are not evidence acceptance. */
import {
  assertContract,
  type SourceLibraryEntry,
  type SourceLibraryQuery,
  type SourceLibraryResult,
} from '@repo/research-kernel';
export type {
  SourceLibraryEntry,
  SourceLibraryQuery,
  SourceLibraryResult,
} from '@repo/research-kernel';

export function sourceLibraryQueryFromParams(params: URLSearchParams): SourceLibraryQuery {
  const allowed = new Set([
    'question',
    'assertionClass',
    'subject',
    'geography',
    'period',
    'reviewStatus',
    'limit',
    'offset',
  ]);
  const value: Record<string, unknown> = {};
  for (const [key, raw] of params) {
    if (!allowed.has(key) || key in value)
      throw new Error(`Invalid source-library parameter: ${key}`);
    value[key] = ['limit', 'offset'].includes(key) ? Number(raw) : raw;
  }
  return assertContract('SourceLibraryQuery', value);
}

// Full-text terms are parameters; no request can add SQL or tsquery operators.
function searchTerms(value: string | undefined): string {
  return [...new Set(value?.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])]
    .filter(
      (term) =>
        term.length > 2 &&
        ![
          'research',
          'record',
          'records',
          'blackstory',
          'create',
          'update',
          'propose',
          'these',
          'those',
          'similar',
          'existing',
          'find',
          'verify',
        ].includes(term),
    )
    .slice(0, 40)
    .join(' | ');
}

export const SOURCE_LIBRARY_SQL = `
WITH latest AS (
  SELECT DISTINCT ON (id) * FROM evidence.source_policies
  WHERE collection_guidance IS NOT NULL AND sealed_at IS NOT NULL ORDER BY id, created_at DESC, version DESC
), matched AS (
  SELECT p.*, o.name AS publisher,
    ($1<>'' AND to_tsvector('english',p.display_name||' '||coalesce((p.collection_guidance->'subjects')::text,'')||' '||coalesce((p.collection_guidance->'geography')::text,'')||' '||coalesce((p.collection_guidance->'documentTypes')::text,'')) @@ to_tsquery('english',$1)) AS question_match,
    ($2<>'' AND p.collection_guidance->'suitableEvidenceNeeds' ? $2) AS assertion_match
  FROM latest p LEFT JOIN evidence.source_organizations o ON o.id=p.organization_id
  WHERE ($1='' OR to_tsvector('english',p.display_name||' '||coalesce((p.collection_guidance->'subjects')::text,'')||' '||coalesce((p.collection_guidance->'geography')::text,'')||' '||coalesce((p.collection_guidance->'documentTypes')::text,'')) @@ to_tsquery('english',$1))
    AND ($2='' OR p.collection_guidance->'suitableEvidenceNeeds' ? $2)
    AND ($3='' OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(p.collection_guidance->'subjects') x WHERE x ILIKE '%'||$3||'%'))
    AND ($4='' OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(p.collection_guidance->'geography') x WHERE x ILIKE '%'||$4||'%' OR x IN ('United States','Global')))
    AND ($5='' OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(p.collection_guidance->'periods') x WHERE x ILIKE '%'||$5||'%' OR x='All periods'))
    AND ($6='' OR p.collection_guidance->>'reviewStatus'=$6)
), page AS (
  SELECT * FROM matched ORDER BY assertion_match DESC, question_match DESC,
    (collection_guidance->>'reviewStatus'='reviewed') DESC, display_name, id
  LIMIT $7 OFFSET $8
)
SELECT (SELECT count(*)::int FROM matched) AS total,
  COALESCE(jsonb_agg(jsonb_build_object(
    'policyId',p.id,'policyVersion',p.version,'collection',p.display_name,
    'organizationId',p.organization_id,'publisher',p.publisher,'guidance',p.collection_guidance,
    'matchReasons',to_jsonb(array_remove(ARRAY[
      CASE WHEN p.question_match THEN 'Question terms match collection identity or coverage' END,
      CASE WHEN p.assertion_match THEN 'Collection is suited to the requested evidence need' END,
      CASE WHEN $3<>'' THEN 'Subject coverage matches' END,
      CASE WHEN $4<>'' THEN 'Geographic coverage matches or is broad' END,
      CASE WHEN $5<>'' THEN 'Period coverage matches or is broad' END
    ],NULL)),
    'claimFitness',COALESCE((SELECT jsonb_agg(jsonb_build_object(
      'sourceClass',p.source_class,'claimClass',f.claim_class,
      'fitness',CASE WHEN f.fitness='lead_only' THEN 'leadOnly' ELSE f.fitness END,
      'limitations',f.limitations) ORDER BY f.claim_class)
      FROM evidence.source_policy_claim_fitness f WHERE f.source_policy_id=p.id AND f.source_policy_version=p.version
        AND ($2='' OR f.claim_class=$2)),'[]'::jsonb)
  ) ORDER BY p.assertion_match DESC,p.question_match DESC,(p.collection_guidance->>'reviewStatus'='reviewed') DESC,p.display_name,p.id)
    FILTER (WHERE p.id IS NOT NULL),'[]'::jsonb) AS items FROM page p`;

export async function querySourceLibrary(
  db: { query(text: string, values?: unknown[]): Promise<{ rows: Record<string, unknown>[] }> },
  candidate: unknown,
): Promise<SourceLibraryResult> {
  const query = assertContract('SourceLibraryQuery', candidate);
  const limit = query.limit ?? 20,
    offset = query.offset ?? 0;
  const result = await db.query(SOURCE_LIBRARY_SQL, [
    searchTerms(query.question),
    query.assertionClass ?? '',
    query.subject ?? '',
    query.geography ?? '',
    query.period ?? '',
    query.reviewStatus ?? '',
    limit,
    offset,
  ]);
  const row = result.rows[0];
  if (!row) throw new Error('Source library did not return accounting');
  const total = Number(row.total);
  return assertContract('SourceLibraryResult', {
    schemaVersion: '1.0.0',
    query,
    items: row.items,
    total,
    nextOffset: offset + limit < total ? offset + limit : null,
    limitations: [
      'Recommendations guide discovery; inspect the underlying document for each assertion.',
      'Coverage is incomplete. Search outside the library and record access failures and unresolved needs.',
      'Citation usage and legacy numerical priors confer no evidence or publication authority.',
    ],
  });
}

/** A Source Library collection entry paired with its registered citation domains for routing. */
export type SourceLibraryCollectionWithDomains = SourceLibraryEntry & {
  readonly domains: readonly string[];
};

export type SkippedCollectionReason =
  | 'already_used_host'
  | 'already_used_org'
  | 'already_tried_policy'
  | 'unfit_for_need'
  | 'wrong_geography';

export type SelectedSourceLibraryCollection = {
  readonly entry: SourceLibraryCollectionWithDomains;
  readonly matchedNeeds: readonly string[];
  readonly documentTypes: readonly string[];
  readonly bestFitness: 'authoritative' | 'strong' | 'conditional' | 'leadOnly' | 'unknown';
  readonly addsNewDocumentType: boolean;
  readonly reasons: readonly string[];
};

export type SourceLibraryGapSelection = {
  readonly recommendations: readonly SelectedSourceLibraryCollection[];
  readonly skipped: readonly {
    readonly policyId: string;
    readonly collection: string;
    readonly reason: SkippedCollectionReason;
  }[];
};

/**
 * Maps enrichment deficit codes to Source Library claim/evidence-need classes.
 * Used to route open research deficits to collections that can actually answer them.
 */
export const DEFICIT_ASSERTION_CLASSES: Readonly<Record<string, readonly string[]>> = {
  wikipedia_only_summary_claim: ['record_fact', 'biographical_fact', 'historical_synthesis'],
  bridge_only_entity: ['record_fact', 'biographical_fact', 'historical_synthesis'],
  single_lineage_high_impact_claim: ['record_fact', 'historical_synthesis', 'chronology'],
  superlative_without_institutional_support: ['superlative', 'historical_synthesis'],
  no_primary_or_archival_receipt: ['record_fact', 'chronology', 'lived_experience'],
  missing_identity_receipt: ['community_identity', 'biographical_fact'],
  invention_claim_without_technical_receipt: ['technical_scope', 'record_fact'],
  inventor_team_or_coinventor_unresolved: ['record_fact', 'invention_attribution'],
  invention_scope_broader_than_patent: ['technical_scope', 'historical_synthesis'],
  missing_place_receipt: ['place', 'record_fact'],
  high_impact_attribution_without_prior_art_search: [
    'invention_attribution',
    'superlative',
    'historical_synthesis',
  ],
  unresolved_contradiction: ['historical_synthesis', 'record_fact', 'legal_status'],
  source_type_monoculture: [
    'record_fact',
    'historical_synthesis',
    'lived_experience',
    'chronology',
  ],
  importer_source_monoculture: ['record_fact', 'historical_synthesis', 'biographical_fact'],
};

/**
 * Maps enrichment deficit codes to Source Library document types that directly close that deficit
 * (for example, primary/archival types for `no_primary_or_archival_receipt`).
 */
export const DEFICIT_PREFERRED_DOCUMENT_TYPES: Readonly<Record<string, readonly string[]>> = {
  no_primary_or_archival_receipt: [
    'archival_manuscript',
    'contemporaneous_newspaper',
    'oral_history',
    'enacted_legal_record',
    'court_record',
    'government_technical_report',
    'census_or_vital_record',
    'patent_specification',
    'museum_object_record',
  ],
  invention_claim_without_technical_receipt: [
    'patent_specification',
    'patent_file_wrapper',
    'government_technical_report',
    'museum_object_record',
  ],
  invention_scope_broader_than_patent: [
    'patent_specification',
    'patent_interference_record',
    'peer_reviewed_scholarship',
  ],
  superlative_without_institutional_support: [
    'peer_reviewed_scholarship',
    'historical_compilation',
    'institutional_biography',
  ],
  unresolved_contradiction: [
    'archival_manuscript',
    'enacted_legal_record',
    'court_record',
    'peer_reviewed_scholarship',
  ],
};

const FITNESS_RANK: Readonly<
  Record<'authoritative' | 'strong' | 'conditional' | 'leadOnly' | 'unknown', number>
> = {
  authoritative: 4,
  strong: 3,
  conditional: 2,
  leadOnly: 1,
  unknown: 1,
};

const BROAD_GEOGRAPHIES = new Set(['united states', 'global', 'us', 'usa', 'national']);

function normalizeHost(value: string): string | null {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) return null;
  try {
    const parsed = trimmed.includes('://') ? new URL(trimmed) : new URL(`https://${trimmed}`);
    return parsed.hostname.replace(/^www\./u, '');
  } catch {
    return null;
  }
}

function normalizedDomains(entry: SourceLibraryCollectionWithDomains): readonly string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of [...entry.domains, ...entry.guidance.provenance]) {
    const host = normalizeHost(raw);
    if (host && !seen.has(host)) {
      seen.add(host);
      out.push(host);
    }
  }
  return out;
}

/**
 * Query the Source Library and attach registered hostnames from `evidence.source_domains`
 * so enrichment planners can exclude already-used hosts and target unused collections.
 */
export async function querySourceLibraryWithDomains(
  db: { query(text: string, values?: unknown[]): Promise<{ rows: Record<string, unknown>[] }> },
  candidate: unknown,
): Promise<{
  readonly result: SourceLibraryResult;
  readonly collections: readonly SourceLibraryCollectionWithDomains[];
}> {
  const result = await querySourceLibrary(db, candidate);
  const orgIds = [
    ...new Set(
      result.items
        .map((item) => item.organizationId)
        .filter((id): id is string => typeof id === 'string' && id.length > 0),
    ),
  ];
  const domainsByOrg = new Map<string, string[]>();
  if (orgIds.length > 0) {
    const domRes = await db.query(
      `SELECT organization_id, hostname FROM evidence.source_domains WHERE organization_id = ANY($1::text[]) ORDER BY hostname`,
      [orgIds],
    );
    for (const row of domRes.rows) {
      const orgId = typeof row.organization_id === 'string' ? row.organization_id : null;
      const host = typeof row.hostname === 'string' ? row.hostname : null;
      if (!orgId || !host) continue;
      const list = domainsByOrg.get(orgId) ?? [];
      list.push(host);
      domainsByOrg.set(orgId, list);
    }
  }
  const collections: SourceLibraryCollectionWithDomains[] = result.items.map((item) => ({
    ...item,
    domains: item.organizationId ? (domainsByOrg.get(item.organizationId) ?? []) : [],
  }));
  return { result, collections };
}

/**
 * Deterministically select unused, claim-fit Source Library collections for an entity's open
 * evidence needs. Recommendations are additive routing hints, never a closed-world filter or
 * claim acceptance.
 */
export function selectUnusedSourceLibraryCollections(input: {
  readonly collections: readonly SourceLibraryCollectionWithDomains[];
  readonly assertionClasses: readonly string[];
  readonly usedUrls?: readonly string[] | undefined;
  readonly usedOrganizationIds?: readonly string[] | undefined;
  readonly usedDocumentTypes?: readonly string[] | undefined;
  readonly preferredDocumentTypes?: readonly string[] | undefined;
  readonly triedPolicyIds?: readonly string[] | undefined;
  readonly geography?: string | undefined;
  readonly period?: string | undefined;
  readonly subjectTerms?: readonly string[] | undefined;
  readonly preferDifferentDocumentType?: boolean | undefined;
  readonly limit?: number | undefined;
}): SourceLibraryGapSelection {
  const usedHosts = new Set(
    (input.usedUrls ?? [])
      .map((url) => normalizeHost(url))
      .filter((host): host is string => host !== null),
  );
  const usedOrgs = new Set((input.usedOrganizationIds ?? []).filter(Boolean));
  const usedDocTypes = new Set(
    (input.usedDocumentTypes ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean),
  );
  const preferredDocTypes = new Set(
    (input.preferredDocumentTypes ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean),
  );
  const triedPolicies = new Set((input.triedPolicyIds ?? []).filter(Boolean));
  const wantedNeeds = new Set(input.assertionClasses.map((c) => c.trim()).filter(Boolean));
  const geoLower = input.geography?.trim().toLowerCase() ?? '';
  const periodLower = input.period?.trim().toLowerCase() ?? '';
  const subjectNeedles = (input.subjectTerms ?? [])
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t.length > 2);

  const skipped: {
    readonly policyId: string;
    readonly collection: string;
    readonly reason: SkippedCollectionReason;
  }[] = [];
  const scored: {
    readonly selection: SelectedSourceLibraryCollection;
    readonly score: number;
  }[] = [];

  for (const entry of input.collections) {
    if (triedPolicies.has(entry.policyId)) {
      skipped.push({
        policyId: entry.policyId,
        collection: entry.collection,
        reason: 'already_tried_policy',
      });
      continue;
    }
    if (entry.organizationId && usedOrgs.has(entry.organizationId)) {
      skipped.push({
        policyId: entry.policyId,
        collection: entry.collection,
        reason: 'already_used_org',
      });
      continue;
    }
    const entryDomains = normalizedDomains(entry);
    if (entryDomains.some((domain) => usedHosts.has(domain))) {
      skipped.push({
        policyId: entry.policyId,
        collection: entry.collection,
        reason: 'already_used_host',
      });
      continue;
    }

    // Geography filter: exclude collections scoped exclusively to a different state/region.
    const collectionGeos = entry.guidance.geography.map((g) => g.trim().toLowerCase());
    const hasBroadGeo = collectionGeos.some((g) => BROAD_GEOGRAPHIES.has(g));
    const exactGeoMatch =
      geoLower.length > 0 &&
      collectionGeos.some((g) => g.includes(geoLower) || geoLower.includes(g));
    if (geoLower.length > 0 && collectionGeos.length > 0 && !hasBroadGeo && !exactGeoMatch) {
      skipped.push({
        policyId: entry.policyId,
        collection: entry.collection,
        reason: 'wrong_geography',
      });
      continue;
    }

    // Fitness and evidence-need alignment.
    const matchedNeeds = [...wantedNeeds].filter((need) =>
      entry.guidance.suitableEvidenceNeeds.includes(need),
    );
    const relevantFitness =
      wantedNeeds.size > 0
        ? entry.claimFitness.filter((rule) => wantedNeeds.has(rule.claimClass))
        : entry.claimFitness;

    const allExplicitlyUnfit =
      relevantFitness.length > 0 && relevantFitness.every((rule) => rule.fitness === 'unfit');
    if (
      allExplicitlyUnfit ||
      (wantedNeeds.size > 0 && matchedNeeds.length === 0 && relevantFitness.length === 0)
    ) {
      skipped.push({
        policyId: entry.policyId,
        collection: entry.collection,
        reason: 'unfit_for_need',
      });
      continue;
    }

    let bestFitness: SelectedSourceLibraryCollection['bestFitness'] = 'unknown';
    for (const rule of relevantFitness) {
      if (rule.fitness === 'unfit') continue;
      if (FITNESS_RANK[rule.fitness] > FITNESS_RANK[bestFitness]) {
        bestFitness = rule.fitness;
      }
    }
    if (relevantFitness.length > 0 && bestFitness === 'unknown') {
      skipped.push({
        policyId: entry.policyId,
        collection: entry.collection,
        reason: 'unfit_for_need',
      });
      continue;
    }

    const docTypes = entry.guidance.documentTypes;
    const newDocTypes = docTypes.filter((t) => !usedDocTypes.has(t.trim().toLowerCase()));
    const addsNewDocumentType = usedDocTypes.size > 0 && newDocTypes.length > 0;
    const completelyDistinctDocType = addsNewDocumentType && newDocTypes.length === docTypes.length;
    const matchedPreferredDocTypes = docTypes.filter((t) =>
      preferredDocTypes.has(t.trim().toLowerCase()),
    );

    const reasons: string[] = [];
    let score = FITNESS_RANK[bestFitness] * 10 + matchedNeeds.length * 6;
    if (matchedNeeds.length > 0) {
      reasons.push(`fits open need: ${matchedNeeds.join(', ')}`);
    }
    if (matchedPreferredDocTypes.length > 0) {
      score += 18;
      reasons.push(`provides sought document type: ${matchedPreferredDocTypes.join(', ')}`);
    }
    if (bestFitness !== 'unknown') {
      reasons.push(`claim fitness: ${bestFitness}`);
    }
    if (exactGeoMatch) {
      score += 8;
      reasons.push(`matches geography: ${input.geography}`);
    }
    if (
      periodLower.length > 0 &&
      entry.guidance.periods.some((p) => {
        const lower = p.toLowerCase();
        return (
          lower === 'all periods' || lower.includes(periodLower) || periodLower.includes(lower)
        );
      })
    ) {
      const exactPeriod = entry.guidance.periods.some(
        (p) => p.toLowerCase() !== 'all periods' && p.toLowerCase().includes(periodLower),
      );
      if (exactPeriod) {
        score += 4;
        reasons.push(`covers period: ${input.period}`);
      }
    }
    if (subjectNeedles.length > 0) {
      const haystack = `${entry.collection} ${entry.guidance.subjects.join(' ')}`.toLowerCase();
      const subjectHits = subjectNeedles.filter((term) => haystack.includes(term));
      if (subjectHits.length > 0) {
        score += Math.min(subjectHits.length * 3, 9);
        reasons.push(`matches subject: ${subjectHits.slice(0, 3).join(', ')}`);
      }
    }
    if (addsNewDocumentType) {
      score += input.preferDifferentDocumentType ? (completelyDistinctDocType ? 12 : 6) : 4;
      reasons.push(`adds unused document type: ${newDocTypes.join(', ')}`);
    }
    if (entry.guidance.reviewStatus === 'reviewed') {
      score += 2;
    }

    scored.push({
      score,
      selection: {
        entry,
        matchedNeeds,
        documentTypes: docTypes,
        bestFitness,
        addsNewDocumentType,
        reasons,
      },
    });
  }

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      a.selection.entry.collection.localeCompare(b.selection.entry.collection) ||
      a.selection.entry.policyId.localeCompare(b.selection.entry.policyId),
  );

  const limit = input.limit ?? 5;
  return {
    recommendations: scored.slice(0, limit).map((item) => item.selection),
    skipped,
  };
}
