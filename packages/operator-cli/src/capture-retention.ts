/** Explicit retention enforcement for captured text, derived passages, and private storage. */
import type { ExecutionClient, ExecutionPool } from './research-execution.js';
import type { SupabaseStorageConfig } from './supabase-storage.js';

async function assertNoMalformedCaptureStorageReferences(
  db: ExecutionClient,
  bucket: string,
): Promise<void> {
  const rows = (
    await db.query(
      `SELECT id FROM evidence.source_captures
      WHERE (
        ((storage_object->>'stored'='supabase-storage' OR storage_object ? 'path')
          AND nullif(storage_object->>'bucket','') IS NULL)
        OR (storage_object->>'bucket'=$1 AND nullif(storage_object->>'path','') IS NULL)
      )
      ORDER BY id LIMIT 1`,
      [bucket],
    )
  ).rows;
  if (rows.length)
    throw new Error(
      `Cannot reconcile capture storage: malformed storage reference on ${String(rows[0]?.id)}`,
    );
}

export type RetentionSweepInput = {
  commit: boolean;
  actor: string;
  /** Explicitly withdraw all retained text for this source item, regardless of expiry. */
  sourceItemId?: string;
  limit?: number;
};

/** Erases database text transactionally; storage disposal remains durable until acknowledged. */
export async function sweepCaptureRetention(pool: ExecutionPool, input: RetentionSweepInput) {
  const limit = input.limit ?? 100;
  if (!input.actor.trim() || !Number.isSafeInteger(limit) || limit < 1 || limit > 1000)
    throw new Error('Retention sweep requires an actor and a limit between 1 and 1000');
  if (input.sourceItemId !== undefined && !input.sourceItemId.trim())
    throw new Error('Withdrawal requires a source item id');
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    await db.query("SET LOCAL statement_timeout='30s'");
    // Serialize metadata changes while identifying storage references shared by capture origins.
    if (input.commit)
      await db.query('LOCK TABLE evidence.capture_origins IN SHARE ROW EXCLUSIVE MODE');
    const rows = (
      await db.query(
        `SELECT * FROM evidence.capture_origins
      WHERE ($1::text IS NOT NULL AND source_item_id=$1) OR
        ($1::text IS NULL AND retention_revoked_at IS NULL AND (
          storage_object->'preservationDecision' IS NULL OR
          storage_object->'preservationDecision'='null'::jsonb OR
          coalesce(storage_object->'preservationDecision'->>'allowTextRetention','false') <> 'true' OR
          CASE
            WHEN coalesce(storage_object->'preservationDecision'->>'expiresAt','') ~
              '^(((?!0000)[0-9]{4}-(0[13578]|1[02])-(0[1-9]|[12][0-9]|3[01]))|((?!0000)[0-9]{4}-(0[469]|11)-(0[1-9]|[12][0-9]|30))|((?!0000)[0-9]{4}-02-(0[1-9]|1[0-9]|2[0-8]))|(([0-9]{2}(0[48]|[2468][048]|[13579][26])|(0[48]|[2468][048]|[13579][26])00)-02-29))T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](\.[0-9]+)?(Z|[+-](0[0-9]|1[0-5]):[0-5][0-9])$'
            THEN (storage_object->'preservationDecision'->>'expiresAt')::timestamptz <= clock_timestamp()
            ELSE true
          END))
      ORDER BY observed_at,capture_id,source_item_id LIMIT $2`,
        [input.sourceItemId ?? null, limit],
      )
    ).rows;
    let deletedPassages = 0;
    let disposedResearchPayloads = 0;
    if (input.commit)
      for (const origin of rows) {
        const object = origin.storage_object as Record<string, unknown>;
        const reason = input.sourceItemId
          ? 'explicit-withdrawal'
          : 'retention-expired-or-unapproved';
        if (
          object.stored === 'supabase-storage' &&
          typeof object.bucket === 'string' &&
          typeof object.path === 'string'
        ) {
          await db.query(
            `INSERT INTO evidence.capture_disposals(capture_id,source_item_id,bucket,object_path,reason,requested_by)
          VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING`,
            [
              origin.capture_id,
              origin.source_item_id,
              object.bucket,
              object.path,
              reason,
              input.actor,
            ],
          );
        }
        const erased = await db.query(
          'DELETE FROM evidence.retrieval_passages WHERE capture_id=$1 AND source_item_id=$2 RETURNING id',
          [origin.capture_id, origin.source_item_id],
        );
        deletedPassages += erased.rows.length;
        const metadata = {
          stored: 'metadata-only',
          sourceUrl: origin.source_url,
          representation: 'withdrawn-text',
          withdrawnBy: input.actor,
          reason,
          // Hashes and archival pointers describe custody without retaining extracted content.
          sha256: object.sha256,
          extractedTextHash: object.extractedTextHash,
          waybackCaptureUrl: object.waybackCaptureUrl,
        };
        await db.query(
          `UPDATE evidence.capture_origins SET retention_revoked_at=clock_timestamp(),storage_object=$3::jsonb
        WHERE capture_id=$1 AND source_item_id=$2`,
          [origin.capture_id, origin.source_item_id, JSON.stringify(metadata)],
        );
        // The deduplicated capture row is not a second store of retained text or policy.
        await db.query(
          `UPDATE evidence.source_captures SET storage_object=jsonb_build_object(
        'stored','metadata-only','sha256',content_hash_digest,'representation','origin-managed') WHERE id=$1`,
          [origin.capture_id],
        );
      }
    const sourceUrls = rows.map((row) => String(row.source_url));
    let disposedEntityEvidence = 0;
    if (input.commit && sourceUrls.length > 0) {
      const hasEntityEvidence = (
        await db.query(`SELECT to_regclass('research.entity_evidence') IS NOT NULL AS present`)
      ).rows[0]?.present;
      if (hasEntityEvidence) {
        const cleared = await db.query(
          `UPDATE research.entity_evidence
           SET content_text = NULL,
               char_count = 0,
               status = 'superseded',
               provenance = provenance || jsonb_build_object(
                 'retentionDisposedAt', clock_timestamp(),
                 'retentionDisposedBy', $2::text
               )
           WHERE source_url = ANY($1::text[]) AND content_text IS NOT NULL
           RETURNING id`,
          [sourceUrls, input.actor],
        );
        disposedEntityEvidence = cleared.rows.length;
      }
    }
    const payloads = await db.query(
      `SELECT id,run_id,activity_id FROM research.artifacts
       WHERE payload_disposed_at IS NULL AND (retention_until<=clock_timestamp() OR retention_source_urls && $1::text[])
       ORDER BY retention_until NULLS FIRST,id LIMIT $2`,
      [sourceUrls, limit],
    );
    const expiredRuns = await db.query(
      `SELECT id FROM research.runs WHERE execution_plan IS NOT NULL
      AND (payload_retention_until<=clock_timestamp() OR retention_source_urls && $1::text[])
      ORDER BY payload_retention_until,id LIMIT $2`,
      [sourceUrls, limit],
    );
    if (input.commit && (payloads.rows.length || expiredRuns.rows.length)) {
      const runIds = [
        ...new Set([
          ...payloads.rows.map((row) => String(row.run_id)),
          ...expiredRuns.rows.map((row) => String(row.id)),
        ]),
      ];
      await db.query(
        'SELECT id FROM research.runs WHERE id=ANY($1::text[]) ORDER BY id FOR UPDATE',
        [runIds],
      );
      // Erase the entire affected run's private payloads, so an unswept descendant cannot retain quotes.
      const erased = await db.query(
        `UPDATE research.artifacts SET extensions=jsonb_build_object('disposition','retention-withdrawal','disposedBy',$2::text),payload_disposed_at=clock_timestamp()
         WHERE run_id=ANY($1::text[]) AND payload_disposed_at IS NULL RETURNING id`,
        [runIds, input.actor],
      );
      disposedResearchPayloads = erased.rows.length;
      await db.query(
        `UPDATE research.model_invocations SET raw_response='[payload disposed]'
        WHERE activity_id IN (SELECT id FROM research.agent_activities WHERE run_id=ANY($1::text[]))`,
        [runIds],
      );
      await db.query(
        `UPDATE research.model_output_quarantine SET raw_output='[payload disposed]',validation_errors=ARRAY['payload disposed']
        WHERE invocation_id IN (SELECT invocation.id FROM research.model_invocations invocation JOIN research.agent_activities activity ON activity.id=invocation.activity_id WHERE activity.run_id=ANY($1::text[]))`,
        [runIds],
      );
      await db.query(
        `UPDATE research.runs SET execution_plan=NULL,
        status=CASE WHEN status IN ('pending','running') THEN 'escalated' ELSE status END,
        completed_at=coalesce(completed_at,clock_timestamp()),terminal_reason='source_payload_retention_withdrawn'
        WHERE id=ANY($1::text[])`,
        [runIds],
      );
      await db.query(
        `UPDATE research.frontier_tasks SET input='{}'::jsonb,
        status=CASE WHEN status IN ('pending','leased','failed') THEN 'cancelled' ELSE status END
        WHERE run_id=ANY($1::text[])`,
        [runIds],
      );
    }
    if (input.commit)
      await db.query(`UPDATE research.model_output_quarantine SET raw_output='[payload disposed]',validation_errors=ARRAY['payload disposed']
      WHERE retention_until<=clock_timestamp() AND raw_output<>'[payload disposed]'`);
    const management = await db.query(
      'SELECT research.dispose_expired_management_proposals($1) AS count',
      [input.commit],
    );
    const pending = await db.query(
      `SELECT (SELECT count(*) FROM evidence.capture_disposals WHERE deleted_at IS NULL)+
        (SELECT count(*) FROM evidence.capture_orphan_disposals WHERE deleted_at IS NULL) AS count`,
    );
    await db.query(input.commit ? 'COMMIT' : 'ROLLBACK');
    return {
      committed: input.commit,
      selectedOrigins: rows.length,
      deletedPassages,
      disposedEntityEvidence,
      disposedResearchPayloads,
      disposedManagementProposals: input.commit ? Number(management.rows[0]?.count ?? 0) : 0,
      selectedManagementProposals: Number(management.rows[0]?.count ?? 0),
      selectedResearchPayloads: payloads.rows.length,
      selectedRunManifests: expiredRuns.rows.length,
      pendingStorageDisposals: Number(pending.rows[0]?.count ?? 0),
      sources: rows.map((row) => ({
        captureId: row.capture_id,
        sourceItemId: row.source_item_id,
        sourceUrl: row.source_url,
      })),
    };
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}

/** A failed DELETE leaves its queue entry pending. Repeating a confirmed deletion is harmless. */
export async function drainCaptureDisposals(
  pool: ExecutionPool,
  config: SupabaseStorageConfig,
  limit = 100,
) {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 1000)
    throw new Error('Disposal limit must be 1–1000');
  const db = await pool.connect();
  let deleted = 0;
  let shared = 0;
  try {
    const rows = (
      await db.query(
        `SELECT DISTINCT ON (bucket,object_path) bucket,object_path,requested_at FROM (
          SELECT bucket,object_path,requested_at FROM evidence.capture_disposals WHERE deleted_at IS NULL
          UNION ALL SELECT bucket,object_path,requested_at FROM evidence.capture_orphan_disposals WHERE deleted_at IS NULL
        ) pending
      ORDER BY bucket,object_path,requested_at LIMIT $1`,
        [limit],
      )
    ).rows;
    if (!config.bucket || !/^[a-z0-9._-]+$/iu.test(config.bucket) || config.bucket.includes('..')) {
      throw new Error(`Invalid capture disposal bucket name: ${config.bucket}`);
    }
    const baseUrl = new URL(config.url);
    const isLoopback =
      baseUrl.hostname === '127.0.0.1' ||
      baseUrl.hostname === 'localhost' ||
      baseUrl.hostname === '[::1]';
    if (baseUrl.protocol !== 'https:' && !(baseUrl.protocol === 'http:' && isLoopback)) {
      throw new Error(
        'Capture disposal storage URL must use https: (http: allowed only on loopback)',
      );
    }
    for (const row of rows) {
      if (
        row.bucket !== config.bucket ||
        typeof row.object_path !== 'string' ||
        !/^captures\/(?:[a-f0-9]{64}\/)?[a-f0-9]{64}\.txt$/.test(row.object_path)
      )
        throw new Error('Disposal object is outside the configured capture storage boundary');
      await db.query('BEGIN');
      try {
        await db.query("SET LOCAL statement_timeout='30s'");
        // Prevent either current or historical capture references from racing the external deletion.
        await db.query(
          'LOCK TABLE evidence.capture_origins, evidence.source_captures IN SHARE ROW EXCLUSIVE MODE',
        );
        await assertNoMalformedCaptureStorageReferences(db, config.bucket);
        const references = await db.query(
          `SELECT 1 WHERE EXISTS (
            SELECT 1 FROM evidence.capture_origins
            WHERE storage_object->>'bucket'=$1 AND storage_object->>'path'=$2
          ) OR EXISTS (
            SELECT 1 FROM evidence.source_captures
            WHERE storage_object->>'bucket'=$1 AND storage_object->>'path'=$2
          )`,
          [row.bucket, row.object_path],
        );
        if (references.rows.length) {
          shared++;
          await db.query('COMMIT');
          continue;
        }
        const response = await (config.transport ?? fetch)(
          `${config.url.replace(/\/+$/, '')}/storage/v1/object/${encodeURIComponent(config.bucket)}`,
          {
            method: 'DELETE',
            headers: {
              authorization: `Bearer ${config.secretKey}`,
              apikey: config.secretKey,
              'content-type': 'application/json',
            },
            body: JSON.stringify({ prefixes: [row.object_path] }),
            redirect: 'error',
            signal: AbortSignal.timeout(30_000),
          },
        );
        if (!response.ok)
          throw new Error(`Capture disposal failed (${response.status}); retained for retry`);
        await db.query(
          `UPDATE evidence.capture_disposals SET deleted_at=clock_timestamp()
        WHERE bucket=$1 AND object_path=$2 AND deleted_at IS NULL`,
          [row.bucket, row.object_path],
        );
        await db.query(
          `UPDATE evidence.capture_orphan_disposals SET deleted_at=clock_timestamp()
          WHERE bucket=$1 AND object_path=$2 AND deleted_at IS NULL`,
          [row.bucket, row.object_path],
        );
        await db.query('COMMIT');
        deleted++;
      } catch (error) {
        await db.query('ROLLBACK');
        throw error;
      }
    }
    return { deletedObjects: deleted, sharedObjectsDeferred: shared };
  } finally {
    db.release();
  }
}

/** Inventory Storage metadata only. Object deletion uses the Storage API through the disposal queue. */
export async function reconcileOrphanCaptures(
  pool: ExecutionPool,
  input: { bucket: string; actor: string; commit: boolean; limit: number },
) {
  if (
    !input.bucket.trim() ||
    !input.actor.trim() ||
    !Number.isSafeInteger(input.limit) ||
    input.limit < 1 ||
    input.limit > 1000
  )
    throw new Error('Orphan reconciliation requires a bucket, actor and limit between 1 and 1000');
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    await db.query("SET LOCAL statement_timeout='30s'");
    if (input.commit)
      await db.query(
        'LOCK TABLE evidence.capture_origins, evidence.source_captures IN SHARE ROW EXCLUSIVE MODE',
      );
    await assertNoMalformedCaptureStorageReferences(db, input.bucket);
    const rows = (
      await db.query(
        `SELECT object.name FROM storage.objects object
      WHERE object.bucket_id=$1 AND object.name ~ '^captures/([a-f0-9]{64}/)?[a-f0-9]{64}\\.txt$'
        AND object.created_at < clock_timestamp()-interval '24 hours'
        AND NOT EXISTS (SELECT 1 FROM evidence.capture_origins origin
          WHERE origin.storage_object->>'bucket'=$1 AND origin.storage_object->>'path'=object.name)
        -- Historical captures can predate capture_origins and legitimately lack source_item_id.
        -- Their storage reference protects custody without inventing an origin relationship.
        AND NOT EXISTS (SELECT 1 FROM evidence.source_captures capture
          WHERE capture.storage_object->>'bucket'=$1 AND capture.storage_object->>'path'=object.name)
      ORDER BY object.name LIMIT $2`,
        [input.bucket, input.limit],
      )
    ).rows;
    if (input.commit)
      for (const row of rows)
        await db.query(
          `INSERT INTO evidence.capture_orphan_disposals(bucket,object_path,requested_by)
      VALUES($1,$2,$3) ON CONFLICT(bucket,object_path) DO UPDATE SET deleted_at=NULL,requested_by=EXCLUDED.requested_by`,
          [input.bucket, row.name, input.actor],
        );
    await db.query(input.commit ? 'COMMIT' : 'ROLLBACK');
    return {
      committed: input.commit,
      orphanObjects: rows.map((row) => ({ bucket: input.bucket, path: row.name })),
      graceHours: 24,
    };
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}
