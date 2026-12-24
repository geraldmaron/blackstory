/**
 * Stages validated enrichment drafts on landscape candidates, including narrative, taxonomy and
 * source citations. This does not publish. Default dry-run; writes require DRY_RUN=0 and
 * APPLY_ENRICHMENT_TO_LANDSCAPE_APPLY=1. Use --entity-ids to scope the batch, then review
 * through the incremental publisher.
 */
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import {
  checkLiveNonRegression,
  type LiveEntitySnapshot,
} from './lib/enrichment-non-regression.ts';
import {
  SUMMARY_MIN_CHARS,
  SUMMARY_MAX_CHARS,
  type EnrichmentDraft,
} from './lib/entity-enrichment-llm.ts';
import { documentKey } from './lib/incremental-publish.ts';
import { normalizePgConnectionString } from './lib/pg-connection.ts';

/** A ledger draft passes bounds if it's in-band, or below-band with a valid bestEffort flag. */
function summaryInBounds(draft: { summary?: unknown; bestEffort?: unknown }): boolean {
  const summary = typeof draft.summary === 'string' ? draft.summary : undefined;
  if (summary === undefined || summary.length > SUMMARY_MAX_CHARS) return false;
  if (summary.length >= SUMMARY_MIN_CHARS) return true;
  return draft.bestEffort === true;
}

const DRY_RUN = process.env.DRY_RUN !== '0';
const APPLY = process.env.APPLY_ENRICHMENT_TO_LANDSCAPE_APPLY === '1';
const INCLUDE_BEST_EFFORT = process.argv.includes('--include-best-effort');

function flag(name: string, fallback: string): string {
  const hit = process.argv.find((arg) => arg.startsWith(`--${name}=`));
  return hit === undefined ? fallback : hit.slice(name.length + 3);
}

const ENTITY_IDS = flag('entity-ids', '')
  .split(',')
  .map((id) => id.trim())
  .filter((id) => id.length > 0);
/** Records a recorded finding forced to cut. Named one by one, never batch-wide. */
const ALLOW_SHRINK_IDS = new Set(flag('allow-shrink-ids', '').split(',').filter(Boolean));
const LANES = flag('lanes', '')
  .split(',')
  .map((lane) => lane.trim())
  .filter((lane) => lane.length > 0);

type EnrichedRow = {
  readonly entity_id: string;
  readonly notes: {
    readonly draft?: {
      readonly summary?: unknown;
      readonly historicalContext?: unknown;
      readonly extendedNarrative?: unknown;
      readonly impactStatement?: unknown;
      readonly topicIds?: unknown;
      readonly eraBuckets?: unknown;
      readonly keywords?: unknown;
      readonly summaryCitations?: unknown;
      readonly historicalContextCitations?: unknown;
      readonly extendedNarrativeCitations?: unknown;
      readonly impactStatementCitations?: unknown;
      readonly bestEffort?: unknown;
      readonly bestEffortReason?: unknown;
    };
  };
};

/** One captured evidence document, as `entity_evidence` stores it. */
type EvidenceDocRow = {
  readonly entity_id: string;
  readonly id: string;
  readonly source_url: string;
  readonly title: string | null;
  readonly source_tier: string;
};

type EvidenceCitation = {
  readonly sourceUrl: string;
  readonly title: string | null;
  readonly sourceTier: string;
  readonly quote: string;
};

function citationEntries(raw: unknown): { evidenceId: string; quote: string }[] {
  if (!Array.isArray(raw)) return [];
  const entries: { evidenceId: string; quote: string }[] = [];
  for (const item of raw) {
    if (item === null || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    if (typeof record.evidenceId !== 'string' || typeof record.quote !== 'string') continue;
    entries.push({ evidenceId: record.evidenceId, quote: record.quote });
  }
  return entries;
}

/**
 * Builds one evidenceCitations entry per distinct document, retaining the longest anchored
 * quote. Repeated quotations from one document must not inflate document coverage. Quotation
 * attachment alone does not prove the draft's claims.
 */
function buildEvidenceCitations(
  draft: NonNullable<EnrichedRow['notes']['draft']>,
  docsById: ReadonlyMap<string, EvidenceDocRow>,
): EvidenceCitation[] {
  const bestQuoteByDoc = new Map<string, { doc: EvidenceDocRow; quote: string }>();
  for (const entry of [
    ...citationEntries(draft.summaryCitations),
    ...citationEntries(draft.historicalContextCitations),
    ...citationEntries(draft.extendedNarrativeCitations),
    ...citationEntries(draft.impactStatementCitations),
  ]) {
    const doc = docsById.get(entry.evidenceId);
    if (doc === undefined) continue;
    const quote = entry.quote.trim();
    if (quote.length === 0) continue;
    const existing = bestQuoteByDoc.get(doc.source_url);
    if (existing === undefined || quote.length > existing.quote.length) {
      bestQuoteByDoc.set(doc.source_url, { doc, quote });
    }
  }
  return [...bestQuoteByDoc.values()].map(({ doc, quote }) => ({
    sourceUrl: doc.source_url,
    title: doc.title,
    sourceTier: doc.source_tier,
    quote,
  }));
}

/**
 * Every quoted passage the draft rests on, beyond the one kept per document above, as a
 * single-fact claim. Review checks each sentence of the public text against a claim, so a
 * summary resting on six passages of one document needs all six, not the longest.
 */
export function buildSummaryClaims(
  draft: NonNullable<EnrichedRow['notes']['draft']>,
  docsById: ReadonlyMap<string, EvidenceDocRow>,
  kept: readonly EvidenceCitation[],
  canonicalUrl: string | null,
): { object: string; citationHref: string }[] {
  // The publisher skips an evidence citation on the record's own canonical document, so a quote
  // kept only there would vanish and leave its sentence with no claim.
  const canonical = canonicalUrl === null ? null : documentKey(canonicalUrl);
  const seen = new Set(
    kept
      .filter((citation) => canonical === null || documentKey(citation.sourceUrl) !== canonical)
      .map((citation) => citation.quote),
  );
  const claims: { object: string; citationHref: string }[] = [];
  for (const entry of [
    ...citationEntries(draft.summaryCitations),
    ...citationEntries(draft.historicalContextCitations),
    ...citationEntries(draft.extendedNarrativeCitations),
    ...citationEntries(draft.impactStatementCitations),
  ]) {
    const doc = docsById.get(entry.evidenceId);
    const quote = entry.quote.trim();
    if (doc === undefined || quote.length === 0 || seen.has(quote)) continue;
    seen.add(quote);
    claims.push({ object: quote, citationHref: doc.source_url });
  }
  return claims;
}

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required (source apps/web/.env.local)');
  if (ENTITY_IDS.length === 0 && LANES.length === 0) {
    throw new Error('Pass --entity-ids=id1,id2,... and/or --lanes=lane1,lane2');
  }
  const pool = new pg.Pool(normalizePgConnectionString(databaseUrl));

  const params: unknown[] = [];
  let idClause = '';
  let laneClause = '';
  if (ENTITY_IDS.length > 0) {
    params.push(ENTITY_IDS);
    idClause = `entity_id = ANY($${params.length}::text[])`;
  }
  if (LANES.length > 0) {
    params.push(LANES);
    laneClause = `lane = ANY($${params.length}::text[])`;
  }
  const whereClause = [idClause, laneClause].filter(Boolean).join(' OR ');

  const rows = await pool.query<EnrichedRow>(
    `SELECT entity_id, notes
       FROM research.entity_enrichment
      WHERE status = 'enriched' AND (${whereClause})
      ORDER BY entity_id`,
    params,
  );
  console.log(`Found ${rows.rows.length} enriched entit(ies) to stage onto landscape_candidates.`);

  // Only 'captured' evidence is citable — a quarantined document (failed identity or OCR-quality
  // check at sweep time) must never become a public citation, however the draft referenced it.
  const entityIds = rows.rows.map((row) => row.entity_id);
  const evidenceRows = await pool.query<EvidenceDocRow>(
    `SELECT entity_id, id, source_url, title, source_tier
       FROM research.entity_evidence
      WHERE status = 'captured' AND entity_id = ANY($1::text[])`,
    [entityIds],
  );
  const docsById = new Map(evidenceRows.rows.map((row) => [row.id, row]));

  // Load existing landscape rows and live published rows so we can:
  // (1) catch live-vs-draft regressions before staging, and
  // (2) seed a staging row for curated live entities that have no landscape_candidates row yet.
  const existingLandscape = new Map(
    (
      await pool.query<{ id: string; canonical_url: string | null }>(
        `SELECT id, canonical_url FROM research.landscape_candidates WHERE id = ANY($1::text[])`,
        [entityIds],
      )
    ).rows.map((r) => [r.id, r.canonical_url]),
  );
  type LiveReleaseRow = {
    readonly entity_id: string;
    readonly display_name: string;
    readonly kind: string;
    readonly summary: string | null;
    readonly lat: number | null;
    readonly lng: number | null;
    readonly claims: unknown;
    readonly projection: Record<string, unknown> | null;
  };
  const liveRows = await pool.query<LiveReleaseRow>(
    `SELECT re.entity_id, re.display_name, re.kind, re.summary, re.lat, re.lng, re.claims, re.projection
       FROM published.release_entities re
       JOIN published.active_release a ON a.release_id = re.release_id
      WHERE re.entity_id = ANY($1::text[])`,
    [entityIds],
  );
  const liveById = new Map(liveRows.rows.map((r) => [r.entity_id, r]));

  const staged: {
    entityId: string;
    summaryLen: number;
    topicIds: number;
    eraBuckets: number;
    keywords: number;
    seedFromLive: boolean;
    evidenceCitations: EvidenceCitation[];
    summaryClaims: { object: string; citationHref: string }[];
  }[] = [];
  const skipped: { entityId: string; reason: string }[] = [];

  for (const row of rows.rows) {
    const draft = row.notes.draft;
    if (draft === undefined) {
      skipped.push({
        entityId: row.entity_id,
        reason: 'no draft in notes (unexpected for status=enriched)',
      });
      continue;
    }
    const summary = typeof draft.summary === 'string' ? draft.summary : undefined;
    if (draft.bestEffort === true && !INCLUDE_BEST_EFFORT) {
      skipped.push({
        entityId: row.entity_id,
        reason: `bestEffort draft held out of landscape staging (${String(draft.bestEffortReason ?? 'no reason recorded')}); pass --include-best-effort to override`,
      });
      continue;
    }
    if (summary === undefined || !summaryInBounds(draft)) {
      skipped.push({
        entityId: row.entity_id,
        reason: `summary missing or out of bounds (${summary?.length ?? 'n/a'})`,
      });
      continue;
    }
    const evidenceCitations = buildEvidenceCitations(draft, docsById);
    const liveRow = liveById.get(row.entity_id);
    if (!existingLandscape.has(row.entity_id) && liveRow === undefined) {
      skipped.push({
        entityId: row.entity_id,
        reason: 'no landscape_candidates row and not in active published release',
      });
      continue;
    }
    if (liveRow !== undefined) {
      const proj = liveRow.projection ?? {};
      const liveSnapshot: LiveEntitySnapshot = {
        entityId: liveRow.entity_id,
        kind: liveRow.kind,
        displayName: liveRow.display_name,
        summary: liveRow.summary ?? '',
        historicalContext:
          typeof proj.historicalContext === 'string' ? proj.historicalContext : null,
        extendedNarrative:
          typeof proj.extendedNarrative === 'string' ? proj.extendedNarrative : null,
        impactStatement: typeof proj.impactStatement === 'string' ? proj.impactStatement : null,
        claims: Array.isArray(liveRow.claims)
          ? (liveRow.claims as LiveEntitySnapshot['claims'])
          : [],
      };
      const regression = checkLiveNonRegression({
        live: liveSnapshot,
        draft: draft as unknown as EnrichmentDraft,
        draftSourceUrls: evidenceCitations.map((c) => c.sourceUrl),
        allowContradictionShrink: ALLOW_SHRINK_IDS.has(row.entity_id),
      });
      if (!regression.ok) {
        skipped.push({
          entityId: row.entity_id,
          reason: `live-regression guard held draft: ${regression.reasons.join('; ')}`,
        });
        continue;
      }
    }
    staged.push({
      entityId: row.entity_id,
      summaryLen: summary.length,
      topicIds: Array.isArray(draft.topicIds) ? draft.topicIds.length : 0,
      eraBuckets: Array.isArray(draft.eraBuckets) ? draft.eraBuckets.length : 0,
      keywords: Array.isArray(draft.keywords) ? draft.keywords.length : 0,
      seedFromLive: !existingLandscape.has(row.entity_id),
      evidenceCitations,
      summaryClaims: buildSummaryClaims(
        draft,
        docsById,
        evidenceCitations,
        existingLandscape.has(row.entity_id)
          ? (existingLandscape.get(row.entity_id) ?? null)
          : (evidenceCitations[0]?.sourceUrl ?? null),
      ),
    });
  }

  for (const item of staged) {
    console.log(
      `  ${item.entityId}: summary=${item.summaryLen} chars, topicIds=${item.topicIds}, ` +
        `eraBuckets=${item.eraBuckets}, keywords=${item.keywords}, ` +
        `evidenceDocs=${item.evidenceCitations.length}`,
    );
  }
  // A staged row with zero citable documents still publishes its prose, but it will be judged by
  // the depth gate on historicalContext alone — worth seeing in the run output rather than
  // discovering as a template_only skip one step later.
  const withoutDocs = staged.filter((item) => item.evidenceCitations.length === 0);
  if (withoutDocs.length > 0) {
    console.log(
      `\n${withoutDocs.length} staged row(s) resolved NO citable evidence document ` +
        `(draft cited only quarantined or missing evidence).`,
    );
  }
  if (skipped.length > 0) {
    console.log(`\nSkipped ${skipped.length}:`);
    for (const item of skipped) console.log(`  ${item.entityId}: ${item.reason}`);
  }

  if (DRY_RUN || !APPLY) {
    console.log(
      '\nDRY_RUN=1 (default): no database writes. ' +
        'Set DRY_RUN=0 APPLY_ENRICHMENT_TO_LANDSCAPE_APPLY=1 to apply.',
    );
    await pool.end();
    return;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Write from `staged` rather than re-deriving from rows.rows: the dry-run output a reviewer
    // approved is exactly this list, and re-running the filters here is how the two drift.
    const stagedById = new Map(staged.map((item) => [item.entityId, item]));
    for (const row of rows.rows) {
      const draft = row.notes.draft;
      if (draft === undefined) continue;
      const plan = stagedById.get(row.entity_id);
      if (plan === undefined) continue;
      const summary = typeof draft.summary === 'string' ? draft.summary : undefined;
      if (summary === undefined || !summaryInBounds(draft)) continue;
      const payloadPatch = JSON.stringify({
        // Explicit null clears prior narrative; an absent field preserves it. JSON
        // serialization must not erase that distinction during the payload merge.
        historicalContext:
          draft.historicalContext === null
            ? ''
            : typeof draft.historicalContext === 'string'
              ? draft.historicalContext
              : undefined,
        extendedNarrative:
          typeof draft.extendedNarrative === 'string' && draft.extendedNarrative.trim().length > 0
            ? draft.extendedNarrative
            : undefined,
        impactStatement:
          draft.impactStatement === null
            ? ''
            : typeof draft.impactStatement === 'string' && draft.impactStatement.trim().length > 0
              ? draft.impactStatement
              : undefined,
        topicIds: Array.isArray(draft.topicIds) ? draft.topicIds : undefined,
        // An empty draft era list means the excerpt supplied no dates. Preserve previously
        // sourced eras; update eraBuckets only when the draft provides a nonempty list.
        eraBuckets:
          Array.isArray(draft.eraBuckets) && draft.eraBuckets.length > 0
            ? draft.eraBuckets
            : undefined,
        keywords: Array.isArray(draft.keywords) ? draft.keywords : undefined,
        evidenceCitations: plan.evidenceCitations.length > 0 ? plan.evidenceCitations : undefined,
        // Always overwrite summaryClaims (including []) so stale claims from a prior draft cannot survive.
        summaryClaims: plan.summaryClaims,
      });

      if (plan.seedFromLive) {
        const liveRow = liveById.get(row.entity_id)!;
        const firstUrl = plan.evidenceCitations[0]?.sourceUrl ?? null;
        // The candidate row's run_id is a foreign key; curated records have no source program of
        // their own, so this run exists only to own their staging rows.
        await client.query(
          `INSERT INTO research.source_program_runs
             (id, lane, source_program_id, source_program_name, retrieved_at, rows_fetched,
              candidate_count, summary)
           VALUES ('curated-live-enrichment', 'other', 'curated-live',
                   'Curated live records', now(), 0, 0, '{}'::jsonb)
           ON CONFLICT (id) DO NOTHING`,
        );
        await client.query(
          `INSERT INTO research.landscape_candidates
             (id, run_id, lane, source_program_id, source_item_id, display_name, kind, summary,
              lat, lng, canonical_url, research_lane_only, status, provenance, payload, discovered_at)
           VALUES ($1, 'curated-live-enrichment', 'curated-live-enrichment', 'curated-live', $1,
                   $2, $3, $4, $5, $6, $7, true, 'accepted', '{}'::jsonb, $8::jsonb, now())
           ON CONFLICT (id) DO UPDATE SET
             summary = EXCLUDED.summary,
             payload = research.landscape_candidates.payload || EXCLUDED.payload,
             updated_at = now()`,
          [
            row.entity_id,
            liveRow.display_name,
            liveRow.kind,
            summary,
            liveRow.lat,
            liveRow.lng,
            firstUrl,
            payloadPatch,
          ],
        );
      } else {
        await client.query(
          `UPDATE research.landscape_candidates
              SET summary = $2,
                  payload = payload || $3::jsonb,
                  -- Enriching a live record never renames it; some candidates still carry the
                  -- register's inverted name ("Simms, Lucy F., School").
                  display_name = COALESCE($4, display_name),
                  updated_at = now()
            WHERE id = $1`,
          [row.entity_id, summary, payloadPatch, liveById.get(row.entity_id)?.display_name ?? null],
        );
      }
    }
    await client.query('COMMIT');
    console.log(`\nApplied: ${staged.length} landscape_candidates row(s) staged with WS4 drafts.`);
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
