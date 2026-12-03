import {
  evaluateAuditReuse,
  type AuditCheckBinding,
  type AuditReuseDecision,
  type TrustedAuditReceipt,
} from './audit-reuse.js';

export interface AuditReceiptQuery {
  query(sql: string, params: [string, string, string, string]): Promise<{ rows: readonly unknown[] }>;
}

export interface WorkAuditRead {
  /** Allocated and loaded by the server, never supplied by an agent. */
  generation: string;
  current: AuditCheckBinding;
  nowMs: number;
  maxAgeMs: number;
  reopenedAtMs: number | null;
}

const maxGeneration = '9223372036854775807';
export function isAuditGeneration(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= maxGeneration.length &&
    value[0] !== '0' &&
    !/[^0-9]/u.test(value) &&
    (value.length < maxGeneration.length || value <= maxGeneration)
  );
}

const millisecond = (value: unknown): number => {
  if (typeof value !== 'string' || value.length === 0 || /[^0-9]/u.test(value)) return NaN;
  const ms = Number(value);
  return Number.isSafeInteger(ms) ? ms : NaN;
};

const invalidReceipt = (): AuditReuseDecision => ({ reusable: false, reason: 'invalid_receipt' });

/**
 * Only for advisory checks on an already authorized, pinned Work snapshot.
 * Never falls back to an earlier generation and cannot approve or enqueue Work.
 */
export async function readWorkAuditReceipt(
  db: AuditReceiptQuery,
  input: WorkAuditRead,
): Promise<AuditReuseDecision> {
  if (!isAuditGeneration(input.generation)) return { reusable: false, reason: 'invalid_selection' };
  const { scopeId, targetId, checkId } = input.current;
  if ([scopeId, targetId, checkId].some((value) => !value || value !== value.trim()))
    return { reusable: false, reason: 'invalid_selection' };

  let rows: readonly unknown[];
  try {
    ({ rows } = await db.query(
      `SELECT scope_id AS "scopeId", target_id AS "targetId", check_id AS "checkId",
        generation::text AS generation, check_version AS "checkVersion",
        policy_version AS "policyVersion", policy_tier AS "policyTier",
        encode(input_digest, 'hex') AS "inputDigest", encode(evidence_digest, 'hex') AS "evidenceDigest",
        outcome, floor(extract(epoch FROM checked_at)*1000)::bigint::text AS "checkedAtMs",
        floor(extract(epoch FROM expires_at)*1000)::bigint::text AS "expiresAtMs"
      FROM research.management_audit_receipts
      WHERE scope_id=$1 AND target_id=$2 AND check_id=$3 AND generation=$4::bigint`,
      [scopeId, targetId, checkId, input.generation],
    ));
  } catch {
    return invalidReceipt();
  }
  if (!Array.isArray(rows) || rows.length > 1) return invalidReceipt();
  if (!rows.length) return evaluateAuditReuse({ ...input, receipt: null });

  const result = rows[0];
  if (!result || typeof result !== 'object') return invalidReceipt();
  const row = result as Record<string, unknown>;
  if (row.generation !== input.generation) return invalidReceipt();
  // The evaluator validates every individual binding field and outcome at runtime.
  const receipt: TrustedAuditReceipt = {
    ...(row as unknown as AuditCheckBinding),
    outcome: row.outcome as TrustedAuditReceipt['outcome'],
    checkedAtMs: millisecond(row.checkedAtMs),
    expiresAtMs: millisecond(row.expiresAtMs),
  };
  return evaluateAuditReuse({ ...input, receipt });
}
