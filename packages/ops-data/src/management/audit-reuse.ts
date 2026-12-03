/** Reuse check results from a trusted ledger only. This does not confer review or release authority. */
export interface AuditCheckBinding {
  /** Server-assigned catalog and environment scope; never trust an agent-supplied binding. */
  scopeId: string;
  targetId: string;
  checkId: string;
  checkVersion: string;
  policyVersion: string;
  policyTier: string;
  inputDigest: string;
  evidenceDigest: string;
}

export interface TrustedAuditReceipt extends AuditCheckBinding {
  outcome: 'passed' | 'failed' | 'blocked' | 'error';
  checkedAtMs: number;
  expiresAtMs: number;
}

export interface AuditReuseInput {
  current: AuditCheckBinding;
  receipt: TrustedAuditReceipt | null;
  nowMs: number;
  maxAgeMs: number;
  /** From authoritative work state; null explicitly means no known reopen. */
  reopenedAtMs: number | null;
}

export type AuditReuseDenial =
  | 'invalid_selection'
  | 'no_receipt'
  | 'invalid_receipt'
  | 'not_passed'
  | 'scope_changed'
  | 'target_changed'
  | 'check_changed'
  | 'policy_changed'
  | 'input_changed'
  | 'evidence_changed'
  | 'future_receipt'
  | 'expired'
  | 'reopened';

export type AuditReuseDecision =
  | { reusable: true; reason: 'eligible' }
  | { reusable: false; reason: AuditReuseDenial };

const deny = (reason: AuditReuseDenial): AuditReuseDecision => ({ reusable: false, reason });
const isInstant = (value: number) => Number.isSafeInteger(value) && value >= 0;
const isLabel = (value: unknown) =>
  typeof value === 'string' && value.length > 0 && value === value.trim();
const isDigest = (value: unknown) => typeof value === 'string' && value.length === 64 && /^[a-f0-9]{64}$/.test(value);

function isBinding(value: AuditCheckBinding | null | undefined): value is AuditCheckBinding {
  return (
    !!value &&
    [
      value.scopeId,
      value.targetId,
      value.checkId,
      value.checkVersion,
      value.policyVersion,
      value.policyTier,
    ].every(isLabel) &&
    isDigest(value.inputDigest) &&
    isDigest(value.evidenceDigest)
  );
}

export function evaluateAuditReuse(input: AuditReuseInput): AuditReuseDecision {
  if (!input) return deny('invalid_selection');
  const { current, receipt, nowMs, maxAgeMs, reopenedAtMs } = input;
  if (
    !isBinding(current) ||
    !isInstant(nowMs) ||
    !isInstant(maxAgeMs) ||
    maxAgeMs === 0 ||
    (reopenedAtMs !== null && (!isInstant(reopenedAtMs) || reopenedAtMs > nowMs))
  ) {
    return deny('invalid_selection');
  }

  if (receipt === null) return deny('no_receipt');
  if (
    !isBinding(receipt) ||
    !isInstant(receipt.checkedAtMs) ||
    !isInstant(receipt.expiresAtMs) ||
    receipt.expiresAtMs <= receipt.checkedAtMs ||
    !['passed', 'failed', 'blocked', 'error'].includes(receipt.outcome)
  ) {
    return deny('invalid_receipt');
  }

  if (receipt.outcome !== 'passed') return deny('not_passed');
  if (receipt.scopeId !== current.scopeId) return deny('scope_changed');
  if (receipt.targetId !== current.targetId) return deny('target_changed');
  if (receipt.checkId !== current.checkId || receipt.checkVersion !== current.checkVersion)
    return deny('check_changed');
  if (receipt.policyVersion !== current.policyVersion || receipt.policyTier !== current.policyTier)
    return deny('policy_changed');
  if (receipt.inputDigest !== current.inputDigest) return deny('input_changed');
  if (receipt.evidenceDigest !== current.evidenceDigest) return deny('evidence_changed');
  if (receipt.checkedAtMs > nowMs) return deny('future_receipt');
  if (reopenedAtMs !== null && reopenedAtMs >= receipt.checkedAtMs) return deny('reopened');
  if (nowMs >= receipt.expiresAtMs || nowMs - receipt.checkedAtMs >= maxAgeMs)
    return deny('expired');
  return { reusable: true, reason: 'eligible' };
}
