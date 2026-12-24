/**
 * Runs deterministic content-expectation checks over the active release and reports specific
 * deficits. Meets-bar rows become skipped; deficient rows remain pending. Do not downgrade
 * enriched or quarantined rows. Default dry-run; ledger writes require DRY_RUN=0 and
 * CONTENT_AUDIT_APPLY=1.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { OPERATIONAL_TAG_RUBRIC_VERSION, isValidOperationalTag, type WaveTag } from '@repo/domain';
import { assessServedRecord, type ServedAssessment } from './lib/served-record-assessment.ts';
import { normalizePgConnectionString } from './lib/pg-connection.ts';
import {
  auditProjection,
  summarizeAudits,
  type AuditableProjection,
  type EntityContentAudit,
} from './lib/entity-content-audit.ts';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(SCRIPT_DIR, '../../..');
const REPORT_DIR = join(REPO_ROOT, '.cache/content-audit');

const DRY_RUN = process.env.DRY_RUN !== '0';
const APPLY = process.env.CONTENT_AUDIT_APPLY === '1';

function flag(name: string, fallback: string): string {
  const hit = process.argv.find((arg) => arg.startsWith(`--${name}=`));
  return hit === undefined ? fallback : hit.slice(name.length + 3);
}

/** 0 means every entity in the active release. */
const LIMIT = Number.parseInt(flag('limit', '0'), 10);
/** Regrade only these records (for example right after they publish). */
const ENTITY_IDS = flag('entity-ids', '')
  .split(',')
  .map((id) => id.trim())
  .filter(Boolean);
/** Records which wave touched the records, as `wave:YYYY-MM-label`. Needs --entity-ids. */
const WAVE_TAG = flag('wave-tag', '');
if (WAVE_TAG && (!WAVE_TAG.startsWith('wave:') || !isValidOperationalTag(WAVE_TAG)))
  throw new Error('--wave-tag must look like wave:2026-12-label');
if (WAVE_TAG && ENTITY_IDS.length === 0) throw new Error('--wave-tag needs --entity-ids');
/** Optional offline JSON snapshot path (canonical index or projection array); never writes DB. */
const FROM_SNAPSHOT = flag('from-snapshot', '');

type ReleaseRow = {
  readonly entity_id: string;
  readonly kind: string;
  readonly summary: string | null;
  readonly claims: unknown;
  readonly projection: Record<string, unknown> | null;
  readonly existing_tags?: unknown;
};

function projectionFromSnapshotItem(item: Record<string, unknown>): AuditableProjection {
  if (typeof item.kind_detail === 'object' && item.kind_detail !== null) {
    const kd = item.kind_detail as Record<string, unknown>;
    const ed = (kd.editorial as Record<string, unknown> | undefined) ?? {};
    const cls = (kd.classification as Record<string, unknown> | undefined) ?? {};
    return {
      id: item.id ?? item.entity_id,
      kind: item.kind,
      displayName: item.display_name ?? item.displayName,
      summary: ed.summary ?? item.summary,
      historicalContext: ed.historicalContext ?? item.historicalContext,
      extendedNarrative: ed.extendedNarrative ?? item.extendedNarrative,
      impactStatement: ed.impactStatement ?? item.impactStatement,
      researchCoverage: item.researchCoverage ?? item.research_coverage ?? 'partial',
      claims: item.claims,
      related: item.related,
      topicIds: cls.topicIds ?? item.topicIds,
      eraBuckets: cls.eraBuckets ?? item.eraBuckets,
      primaryImage: item.primaryImage ?? item.primary_image,
    };
  }
  return item as AuditableProjection;
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

async function main(): Promise<void> {
  if (FROM_SNAPSHOT.length > 0) {
    const raw = JSON.parse(readFileSync(FROM_SNAPSHOT, 'utf8')) as unknown;
    const list = Array.isArray(raw) ? (raw as Record<string, unknown>[]) : [];
    const sliced = LIMIT > 0 ? list.slice(0, LIMIT) : list;
    const audits: EntityContentAudit[] = [];
    const unauditable: string[] = [];
    for (const item of sliced) {
      const proj = projectionFromSnapshotItem(item);
      const audit = auditProjection(proj);
      if (audit === null) unauditable.push(String(proj.id ?? '(unknown)'));
      else audits.push(audit);
    }
    const summary = summarizeAudits(audits, sliced.length);
    console.log(`Offline snapshot: ${FROM_SNAPSHOT}`);
    console.log(
      `Audited ${summary.audited} of ${summary.total} (${summary.unauditable} unauditable)`,
    );
    console.log(
      `  meets bar: ${summary.meetsBar}  needs work: ${summary.needsWork}` +
        `  (${((summary.meetsBar / Math.max(summary.audited, 1)) * 100).toFixed(1)}% passing)`,
    );
    console.log('By tier:');
    for (const row of summary.byTier) console.log(`  ${row.tier.padEnd(22)} ${row.count}`);
    console.log('Top gaps:');
    for (const row of summary.byGap) console.log(`  ${row.gap.padEnd(22)} ${row.count}`);
    return;
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required (or pass --from-snapshot=<path>)');

  const pool = new pg.Pool({ ...normalizePgConnectionString(databaseUrl), max: 4 });

  try {
    const release = await pool.query<{ release_id: string }>(
      'SELECT release_id FROM published.active_release LIMIT 1',
    );
    const releaseId = release.rows[0]?.release_id;
    if (!releaseId) throw new Error('no active release');

    const rows = await pool.query<ReleaseRow>(
      `SELECT re.entity_id, re.kind, re.summary, re.claims, re.projection, ee.notes -> 'tags' AS existing_tags
         FROM published.release_entities re
         LEFT JOIN research.entity_enrichment ee ON ee.entity_id = re.entity_id
        WHERE re.release_id = $1
          AND (cardinality($2::text[]) = 0 OR re.entity_id = ANY($2::text[]))
        ORDER BY re.entity_id
        ${LIMIT > 0 ? 'LIMIT ' + String(LIMIT) : ''}`,
      [releaseId, ENTITY_IDS],
    );

    const audits: EntityContentAudit[] = [];
    const unauditable: string[] = [];
    const servedById = new Map<string, ServedAssessment>();
    for (const row of rows.rows) {
      servedById.set(row.entity_id, assessServedRecord(row));
      const audit =
        row.projection === null
          ? null
          : auditProjection(row.projection, {
              existingTags: asStringArray(row.existing_tags),
              ...(WAVE_TAG ? { waveTag: WAVE_TAG as WaveTag } : {}),
            });
      if (audit === null) unauditable.push(row.entity_id);
      else audits.push(audit);
    }

    const summary = summarizeAudits(audits, rows.rows.length);
    console.log(`Active release: ${releaseId}`);
    console.log(
      `Audited ${summary.audited} of ${summary.total} (${summary.unauditable} unauditable)`,
    );
    console.log(
      `  meets bar: ${summary.meetsBar}  needs work: ${summary.needsWork}` +
        `  (${((summary.meetsBar / Math.max(summary.audited, 1)) * 100).toFixed(1)}% passing)`,
    );
    console.log('Failed checks, ranked by how many records they block:');
    for (const failure of summary.failuresByCheck) {
      console.log(`  ${failure.checkId.padEnd(22)} ${failure.count}`);
    }
    console.log('By tier:');
    for (const row of summary.byTier) {
      console.log(`  ${row.tier.padEnd(22)} ${row.count}`);
    }
    console.log('By gap:');
    for (const row of summary.byGap) {
      console.log(`  ${row.gap.padEnd(22)} ${row.count}`);
    }
    console.log('By kind (needs work / meets bar):');
    for (const kind of summary.byKind) {
      console.log(`  ${kind.kind.padEnd(14)} ${kind.needsWork} / ${kind.meetsBar}`);
    }
    if (unauditable.length > 0) {
      console.log(`Unauditable sample: ${unauditable.slice(0, 5).join(', ')}`);
    }

    mkdirSync(REPORT_DIR, { recursive: true });
    const generatedAt = new Date().toISOString();
    const reportPath = join(REPORT_DIR, `content-audit-${generatedAt.replace(/[:.]/gu, '-')}.json`);
    writeFileSync(
      reportPath,
      JSON.stringify(
        {
          generatedAt,
          releaseId,
          rubricVersion: OPERATIONAL_TAG_RUBRIC_VERSION,
          summary,
          unauditable,
          audits: audits.map((audit) => ({
            entityId: audit.entityId,
            kind: audit.kind,
            verdict: audit.verdict,
            tier: audit.tier,
            gaps: audit.gaps,
            tags: audit.tags,
            failedChecks: audit.result.failedCheckIds,
            distinctSourceCount: audit.distinctSourceCount,
            depthScore: servedById.get(audit.entityId)?.score ?? null,
            depthReasons: servedById.get(audit.entityId)?.depthReasons ?? [],
          })),
        },
        null,
        2,
      ),
    );
    console.log(`Report: ${reportPath}`);

    if (DRY_RUN || !APPLY) {
      console.log(
        'Dry run — no ledger rows written. Set DRY_RUN=0 CONTENT_AUDIT_APPLY=1 to apply.',
      );
      return;
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const entityIds: string[] = [];
      const statuses: string[] = [];
      const notesPayloads: string[] = [];
      for (const audit of audits) {
        const meets = audit.verdict === 'meets_bar';
        entityIds.push(audit.entityId);
        statuses.push(meets ? 'skipped' : 'pending');
        notesPayloads.push(
          JSON.stringify({
            tags: audit.tags,
            triage: {
              verdict: audit.verdict,
              tier: audit.tier,
              gaps: audit.gaps,
              rubricVersion: OPERATIONAL_TAG_RUBRIC_VERSION,
              reason: meets ? 'meets-content-expectations' : 'below-content-expectations',
              specVersion: audit.result.specVersion,
              failedChecks: audit.result.failedCheckIds,
              distinctSourceCount: audit.distinctSourceCount,
              depthScore: servedById.get(audit.entityId)?.score ?? null,
              depthScoreVersion: servedById.get(audit.entityId)?.scoreVersion ?? null,
              independentPublishers: servedById.get(audit.entityId)?.independentPublishers ?? null,
              auditedAt: generatedAt,
            },
          }),
        );
      }
      await client.query(
        `INSERT INTO research.entity_enrichment
           (entity_id, status, notes, updated_at)
         SELECT t.entity_id, t.status, t.notes, now()
         FROM unnest($1::text[], $2::text[], $3::jsonb[]) AS t(entity_id, status, notes)
         ON CONFLICT (entity_id) DO UPDATE SET
           -- Never downgrade a row a later pass has already enriched or quarantined; this
           -- audit reports on content, it does not undo another pass's work.
           status = CASE
             WHEN research.entity_enrichment.status IN ('enriched', 'quarantined')
               THEN research.entity_enrichment.status
             ELSE EXCLUDED.status
           END,
           notes = research.entity_enrichment.notes || EXCLUDED.notes,
           updated_at = now()`,
        [entityIds, statuses, notesPayloads],
      );
      await client.query('COMMIT');
      console.log(
        `Applied: wrote triage verdicts and operational tags for ${audits.length} entities.`,
      );
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

await main();
