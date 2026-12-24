/**
 * Apply independently verified text corrections to live records, everywhere the text lives.
 *
 * A live record's summary and context are copied into the published row and its projection, the
 * search index facets, the canonical entity's editorial block and, for lane records, the landscape
 * row a republish rebuilds from. Correcting only the published row lets the next republish restore
 * the error, so every copy that exists is corrected in one transaction.
 *
 * Input: --corrections-file=<json> with entries
 *   { entityId, summary, historicalContext?, claimFixes?: [{ from, to }], addClaims?, mustNotContain: [phrase] }
 * `addClaims` adds a cited evidence claim (a verbatim quotation) to the published record, the
 * canonical claims and the landscape citations. Canonical claim versions are append-only, so a fixed
 * claim gets a new version and the claim points at it. Each write leaves an audit event.
 * Each entry must already have passed the other provider's verification; this script does not
 * review anything. `mustNotContain` lists the wrong phrases: the run rolls back if any survives in
 * the published row, its search facets or the canonical record.
 *
 * Dry run by default (it writes inside a transaction and rolls back). Writes need DRY_RUN=0 TEXT_CORRECTIONS_APPLY=1. The previous text of every
 * field is written to --backup-file before anything changes. Afterwards, republish the CDN catalog
 * and purge Cloudflare (CLAUDE.md, "Republishing the CDN catalog after a published write").
 */
import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import pg from 'pg';
import { connectWithDeadline, normalizePgConnectionString } from './lib/pg-connection.ts';
import { remindToRepublishCatalogArtifacts } from './lib/catalog-republish-reminder.ts';

type AddedClaim = {
  readonly id: string;
  readonly object: string;
  readonly href: string;
  readonly label: string;
  readonly source: string;
  readonly level: 'high' | 'medium' | 'low';
};

type Correction = {
  readonly entityId: string;
  readonly summary: string;
  readonly historicalContext?: string;
  readonly claimFixes?: readonly { readonly from: string; readonly to: string }[];
  /** Exact strings replaced wherever they occur, such as a keyword that repeats a wrong phrase. */
  readonly textFixes?: readonly { readonly from: string; readonly to: string }[];
  readonly addClaims?: readonly AddedClaim[];
  readonly mustNotContain: readonly string[];
};

const WRITE = process.env.DRY_RUN === '0' && process.env.TEXT_CORRECTIONS_APPLY === '1';

function flag(name: string): string {
  const hit = process.argv.find((arg) => arg.startsWith(`--${name}=`));
  if (!hit) throw new Error(`--${name}= is required`);
  return hit.slice(name.length + 3);
}

/** Replace a fixed claim's exact text anywhere in a JSON value, e.g. a notability note that repeats it. */
function replaceEverywhere(value: unknown, fixes: Correction['claimFixes']): unknown {
  if (!fixes?.length) return value;
  if (typeof value === 'string') {
    for (const fix of fixes) {
      if (value === fix.from) return fix.to;
      if (value === `${fix.from}.`) return fix.to.endsWith('.') ? fix.to : `${fix.to}.`;
    }
    return value;
  }
  if (Array.isArray(value)) return value.map((item) => replaceEverywhere(item, fixes));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, replaceEverywhere(item, fixes)]),
    );
  }
  return value;
}

/** Replace a claim's object wherever claims are stored; returns how many were replaced. */
function fixClaims(
  claims: unknown,
  fixes: Correction['claimFixes'],
): { claims: unknown; hits: number } {
  if (!Array.isArray(claims) || !fixes?.length) return { claims, hits: 0 };
  let hits = 0;
  const next = claims.map((claim: Record<string, unknown>) => {
    const fix = fixes.find((f) => f.from === claim.object);
    if (!fix) return claim;
    hits += 1;
    return { ...claim, object: fix.to };
  });
  return { claims: next, hits };
}

/** Add claim ids to the notability evidence lists that cite this record's own claims. */
function withEvidenceIds(basis: unknown, ids: readonly string[]): unknown {
  if (!Array.isArray(basis) || ids.length === 0) return basis;
  return basis.map((item: Record<string, unknown>) =>
    Array.isArray(item.evidenceIds)
      ? { ...item, evidenceIds: [...new Set([...item.evidenceIds, ...ids])] }
      : item,
  );
}

/** Append a version of a canonical claim and make it current. Versions are never edited. */
async function addClaimVersion(
  client: pg.PoolClient,
  claimId: string,
  claim: { object: string; href: string; label: string; source: string; level: string },
  role: string,
  releaseId: string,
): Promise<void> {
  const versionId = `clv_${randomUUID().replaceAll('-', '')}`;
  await client.query(
    `INSERT INTO canonical.claim_versions
       (id, claim_id, predicate, object, workflow_status, publication_status, confidence, body, created_by)
     VALUES ($1, $2, 'source states', $3::jsonb, 'accepted', 'published', $4::jsonb, $5::jsonb, 'reviewed-text-corrections')`,
    [
      versionId,
      claimId,
      JSON.stringify(claim.object),
      JSON.stringify({ level: claim.level, source: 'published_projection' }),
      JSON.stringify({
        citation: { href: claim.href, label: claim.label, source: claim.source },
        provenance: { method: 'reviewed_text_correction', claimRole: role, releaseId },
      }),
    ],
  );
  await client.query(
    `UPDATE canonical.claims SET current_version_id = $2, updated_at = now() WHERE id = $1`,
    [claimId, versionId],
  );
}

async function main(): Promise<void> {
  const corrections = JSON.parse(readFileSync(flag('corrections-file'), 'utf8')) as Correction[];
  const backupFile = flag('backup-file');
  for (const c of corrections) {
    if (!c.entityId || !c.summary?.trim() || !Array.isArray(c.mustNotContain)) {
      throw new Error(`Malformed correction for ${c.entityId}`);
    }
  }
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required (source apps/web/.env.local)');
  const pool = new pg.Pool(normalizePgConnectionString(databaseUrl));
  const client = await connectWithDeadline<pg.PoolClient>(pool);
  const backup: Record<string, unknown> = {};
  try {
    // The dry run also writes, so it can read back every copy, then always rolls back.
    await client.query('BEGIN');
    await client.query(`SET LOCAL statement_timeout = '60s'`);
    const releaseId = (
      await client.query<{ release_id: string }>(
        `SELECT release_id FROM published.active_release LIMIT 1`,
      )
    ).rows[0]?.release_id;
    if (!releaseId) throw new Error('no active release');

    const correctedAt = new Date().toISOString();
    for (const c of corrections) {
      const pub = (
        await client.query(
          `SELECT summary, claims, projection FROM published.release_entities
           WHERE release_id = $1 AND entity_id = $2 FOR UPDATE`,
          [releaseId, c.entityId],
        )
      ).rows[0];
      if (!pub) throw new Error(`${c.entityId} is not in the active release`);
      const search = (
        await client.query(
          `SELECT facets FROM published.search_index WHERE release_id = $1 AND entity_id = $2`,
          [releaseId, c.entityId],
        )
      ).rows[0];
      const canon = (
        await client.query(`SELECT kind_detail FROM canonical.entities WHERE id = $1`, [c.entityId])
      ).rows[0];
      const land = (
        await client.query(
          `SELECT summary, payload FROM research.landscape_candidates WHERE id = $1`,
          [c.entityId],
        )
      ).rows[0];
      backup[c.entityId] = {
        published: { summary: pub.summary, claims: pub.claims, projection: pub.projection },
        searchFacets: search?.facets ?? null,
        canonicalKindDetail: canon?.kind_detail ?? null,
        landscape: land ? { summary: land.summary, payload: land.payload } : null,
      };

      // Count claim fixes against the stored claims before the deep replace rewrites them.
      const projClaims = fixClaims(pub.projection.claims, c.claimFixes);
      const fixes = [...(c.claimFixes ?? []), ...(c.textFixes ?? [])];
      const projection: Record<string, unknown> = {
        ...(replaceEverywhere(pub.projection, fixes) as Record<string, unknown>),
        summary: c.summary,
        // Readers see this as "Last updated", so a correction has to move it.
        recordUpdatedAt: correctedAt,
      };
      if (c.historicalContext !== undefined) projection.historicalContext = c.historicalContext;
      const added = c.addClaims ?? [];
      const addedIds = added.map((a) => a.id);
      if (added.length > 0) {
        const existing = projection.claims as Record<string, unknown>[];
        if (existing.some((claim) => addedIds.includes(String(claim.id)))) {
          throw new Error(`${c.entityId}: an added claim id already exists`);
        }
        projection.claims = [
          ...existing,
          ...added.map((a) => ({
            id: a.id,
            object: a.object,
            claimRole: 'evidence',
            predicate: 'source states',
            citationHref: a.href,
            citationLabel: a.label,
            citationSource: a.source,
            confidenceLevel: a.level,
          })),
        ];
        projection.claimIds = [...((projection.claimIds as string[]) ?? []), ...addedIds];
        projection.notabilityBasis = withEvidenceIds(projection.notabilityBasis, addedIds);
      }
      if ((c.claimFixes?.length ?? 0) > 0 && projClaims.hits === 0) {
        throw new Error(`${c.entityId}: a claim fix matched no published claim`);
      }
      // summary, claims and the other columns are generated from projection.
      await client.query(
        `UPDATE published.release_entities SET projection = $3::jsonb
         WHERE release_id = $1 AND entity_id = $2`,
        [releaseId, c.entityId, JSON.stringify(projection)],
      );
      if (search) {
        const facets = replaceEverywhere(search.facets, fixes) as Record<string, unknown>;
        if (added.length > 0) {
          facets.notabilityBasis = withEvidenceIds(facets.notabilityBasis, addedIds);
          const inputs = facets.evidenceInputs as Record<string, unknown> | undefined;
          for (const key of ['citedLineageKeys', 'evidenceLineageKeys']) {
            if (inputs && Array.isArray(inputs[key])) {
              inputs[key] = [...new Set([...inputs[key], ...added.map((a) => a.source)])];
            }
          }
          await client.query(
            `UPDATE published.search_index SET claim_count = claim_count + $3
             WHERE release_id = $1 AND entity_id = $2`,
            [releaseId, c.entityId, added.length],
          );
        }
        await client.query(
          `UPDATE published.search_index SET facets = jsonb_set($4::jsonb, '{summary}', to_jsonb($3::text), true)
           WHERE release_id = $1 AND entity_id = $2`,
          [releaseId, c.entityId, c.summary, JSON.stringify(facets)],
        );
      }
      // A canonical claim is matched by its published id and gets a new version, never an edit.
      let versions = 0;
      for (const claim of (pub.projection.claims ?? []) as Record<string, string>[]) {
        const fix = c.claimFixes?.find((f) => f.from === claim.object);
        if (!fix) continue;
        const known = await client.query(`SELECT 1 FROM canonical.claims WHERE id = $1`, [
          claim.id,
        ]);
        if (known.rowCount === 0) continue;
        await addClaimVersion(
          client,
          claim.id!,
          {
            object: fix.to,
            href: claim.citationHref!,
            label: claim.citationLabel!,
            source: claim.citationSource!,
            level: claim.confidenceLevel!,
          },
          claim.claimRole ?? 'evidence',
          releaseId,
        );
        versions += 1;
      }
      for (const a of added) {
        await client.query(
          `INSERT INTO canonical.claims
             (id, entity_id, claim_class, workflow_status, publication_status, procedural_status,
              confidence, research_coverage, preserved_values, verification)
           SELECT $1, $2, 'standard', 'accepted', 'published', 'ruled', $3::jsonb,
                  '{"level":"partial","source":"published_projection"}'::jsonb, '[]'::jsonb, $4::jsonb`,
          [
            a.id,
            c.entityId,
            JSON.stringify({ level: a.level, source: 'published_projection' }),
            JSON.stringify({ status: 'reviewed_text_correction', supportingExcerptPresent: true }),
          ],
        );
        await addClaimVersion(client, a.id, a, 'evidence', releaseId);
        versions += 1;
      }
      if (canon?.kind_detail?.editorial) {
        const editorial: Record<string, unknown> = {
          ...(replaceEverywhere(canon.kind_detail.editorial, fixes) as Record<string, unknown>),
          summary: c.summary,
        };
        if (c.historicalContext !== undefined && 'historicalContext' in editorial) {
          editorial.historicalContext = c.historicalContext;
        }
        await client.query(
          `UPDATE canonical.entities SET kind_detail = jsonb_set(kind_detail, '{editorial}', $2::jsonb), updated_at = now()
           WHERE id = $1`,
          [c.entityId, JSON.stringify(editorial)],
        );
      }
      if (land) {
        const payload = { ...(replaceEverywhere(land.payload, fixes) as Record<string, unknown>) };
        if (c.historicalContext !== undefined && 'historicalContext' in payload) {
          payload.historicalContext = c.historicalContext;
        }
        if (Array.isArray(payload.evidenceCitations) && c.claimFixes?.length) {
          payload.evidenceCitations = (payload.evidenceCitations as Record<string, unknown>[]).map(
            (e) => {
              const fix = c.claimFixes!.find((f) => f.from === e.quote);
              return fix ? { ...e, quote: fix.to } : e;
            },
          );
        }
        if (added.length > 0) {
          payload.evidenceCitations = [
            ...((payload.evidenceCitations as unknown[]) ?? []),
            ...added.map((a) => ({ quote: a.object, title: a.label, sourceUrl: a.href })),
          ];
        }
        await client.query(
          `UPDATE research.landscape_candidates SET summary = $2, payload = $3::jsonb, updated_at = now() WHERE id = $1`,
          [c.entityId, c.summary, JSON.stringify(payload)],
        );
      }

      // Read back every copy and refuse to keep any wrong phrase. Claim excerpts and evidence
      // quotes are verbatim source quotations and keep the source's own words, so the guard
      // skips them; everything else, including notability notes and keywords, is checked.
      const readBack = async (sql: string): Promise<unknown[]> =>
        (await client.query(sql, [releaseId, c.entityId])).rows.map((row) => Object.values(row)[0]);
      const strings: string[] = [];
      const collect = (value: unknown, path: string): void => {
        if (typeof value === 'string') strings.push(value);
        else if (Array.isArray(value)) value.forEach((item) => collect(item, path));
        else if (value && typeof value === 'object') {
          for (const [key, item] of Object.entries(value)) {
            if (path.endsWith('claims') && key === 'object') continue;
            if (path.endsWith('evidenceCitations') && key === 'quote') continue;
            collect(item, `${path}.${key}`);
          }
        }
      };
      collect(
        await readBack(
          `SELECT projection FROM published.release_entities WHERE release_id = $1 AND entity_id = $2`,
        ),
        'projection',
      );
      collect(
        await readBack(
          `SELECT facets FROM published.search_index WHERE release_id = $1 AND entity_id = $2`,
        ),
        'facets',
      );
      collect(
        await readBack(
          `SELECT kind_detail FROM canonical.entities WHERE id = $2 AND $1::text IS NOT NULL`,
        ),
        'canonical',
      );
      collect(
        await readBack(
          `SELECT jsonb_build_object('summary', summary, 'payload', payload) FROM research.landscape_candidates WHERE id = $2 AND $1::text IS NOT NULL`,
        ),
        'landscape',
      );
      const after = strings.join('\n');
      const survivors = c.mustNotContain.filter((phrase) =>
        after.toLowerCase().includes(phrase.toLowerCase()),
      );
      console.log(
        `${c.entityId}: published${search ? ', search' : ''}${canon?.kind_detail?.editorial ? ', canonical' : ''}${land ? ', landscape' : ''}` +
          `${projClaims.hits ? `, ${projClaims.hits} claim(s)` : ''}${added.length ? `, ${added.length} added` : ''}${versions ? `, ${versions} canonical version(s)` : ''}${survivors.length ? `; STILL CONTAINS ${JSON.stringify(survivors)}` : '; clean'}`,
      );
      if (survivors.length > 0)
        throw new Error(`${c.entityId} still contains a wrong phrase; rolling back`);
    }

    const requestId = randomUUID();
    await client.query(
      `INSERT INTO audit.events
         (id, action, category, actor, subject, reason, request_id, correlation_id, release_id, idempotency_key, occurred_at, data)
       VALUES ($1, 'publication.entities_corrected', 'publication',
         '{"id":"reviewed-text-corrections","type":"service"}'::jsonb, $2::jsonb,
         'Live text corrected in place against the primary source after independent review',
         $3, $3, $4, $5, now(), $6::jsonb)`,
      [
        randomUUID(),
        JSON.stringify({
          id: releaseId,
          path: `publication.releases/${releaseId}`,
          type: 'release',
          entityIds: corrections.map((c) => c.entityId),
        }),
        requestId,
        releaseId,
        `correct-text:${releaseId}:${requestId}`,
        JSON.stringify({ addedClaims: corrections.flatMap((c) => c.addClaims ?? []) }),
      ],
    );

    writeFileSync(backupFile, JSON.stringify(backup, null, 1));
    await client.query(WRITE ? 'COMMIT' : 'ROLLBACK');
    console.log(
      WRITE ? `Applied ${corrections.length}. Backup: ${backupFile}` : 'DRY RUN: rolled back.',
    );
    if (WRITE) remindToRepublishCatalogArtifacts(corrections.length);
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
