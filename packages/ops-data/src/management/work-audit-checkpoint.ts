import { isAuditGeneration, readWorkAuditReceipt, type AuditReceiptQuery } from './audit-ledger.js';
import type { AuditCheckBinding, AuditReuseDecision } from './audit-reuse.js';

export interface WorkAuditCheckpoint {
  workId: string;
  /** The owner comes from the authenticated server principal, not the request body. */
  ownerId: string;
  workVersion: number;
  leaseToken: string;
  /** Recomputed from authoritative inputs by the server. */
  current: AuditCheckBinding;
  maxAgeMs: number;
}

export type WorkAuditCheckpointDecision =
  | AuditReuseDecision
  | { reusable: false; reason: 'work_not_current' | 'checkpoint_unavailable' };

export interface WorkAuditQuery extends AuditReceiptQuery {
  query(sql: string, params: Array<string | number>): Promise<{ rows: readonly unknown[] }>;
}

const deny = (
  reason: 'work_not_current' | 'checkpoint_unavailable',
): WorkAuditCheckpointDecision => ({ reusable: false, reason });

function safeMillis(value: unknown): number | null {
  if (typeof value !== 'string' || !value || /[^0-9]/u.test(value)) return null;
  const ms = Number(value);
  return Number.isSafeInteger(ms) ? ms : null;
}

/**
 * Server-only, read-only preview. The caller supplies a dedicated transaction and
 * recomputed bindings. No caller may use this advisory result as approval, nor
 * use it later as proof that the Work lease/inputs remain current.
 */
export async function inspectLeasedWorkAudit(
  db: WorkAuditQuery,
  input: WorkAuditCheckpoint,
): Promise<WorkAuditCheckpointDecision> {
  const { workId, ownerId, workVersion, leaseToken, current } = input;
  if (!Number.isSafeInteger(workVersion) || workVersion < 0 || workVersion > 2147483647)
    return deny('work_not_current');

  try {
    const lock = await db.query(
      `SELECT id FROM research.management_work
        WHERE id=$1 AND owner_id=$2 AND version=$3 AND lease_token=$4
          AND lease_until>clock_timestamp() AND state='researching'
        FOR SHARE`,
      [workId, ownerId, workVersion, leaseToken],
    );
    if (lock.rows.length !== 1) return deny('work_not_current');

    const pointer = await db.query(
      `SELECT h.generation::text AS generation,
          floor(extract(epoch FROM clock_timestamp())*1000)::bigint::text AS "nowMs",
          floor(extract(epoch FROM h.reopened_at)*1000)::bigint::text AS "reopenedAtMs",
          (w.lease_until>clock_timestamp()) AS "leaseCurrent"
        FROM research.management_audit_heads h
        JOIN research.management_work w ON w.id=h.work_id AND w.version=h.work_version
        WHERE h.work_id=$1 AND h.work_version=$2 AND h.scope_id=$3
          AND h.target_id=$4 AND h.check_id=$5`,
      [workId, workVersion, current.scopeId, current.targetId, current.checkId],
    );
    if (pointer.rows.length === 0) return { reusable: false, reason: 'no_receipt' };
    if (pointer.rows.length !== 1) return deny('checkpoint_unavailable');
    const row = pointer.rows[0] as Record<string, unknown> | null;
    if (!row || !isAuditGeneration(row.generation)) return deny('checkpoint_unavailable');
    if (row.leaseCurrent !== true) return deny('work_not_current');
    const nowMs = safeMillis(row.nowMs);
    const reopenedAtMs = row.reopenedAtMs === null ? null : safeMillis(row.reopenedAtMs);
    if (nowMs === null || (row.reopenedAtMs !== null && reopenedAtMs === null))
      return deny('checkpoint_unavailable');

    return await readWorkAuditReceipt(db, {
      generation: row.generation,
      current,
      nowMs,
      maxAgeMs: input.maxAgeMs,
      reopenedAtMs,
    });
  } catch {
    return deny('checkpoint_unavailable');
  }
}
