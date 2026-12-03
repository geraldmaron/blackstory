import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  evaluateAuditReuse,
  type AuditReuseDenial,
  type AuditReuseInput,
  type TrustedAuditReceipt,
} from './audit-reuse.js';

const current = {
  scopeId: 'blackstory:test',
  targetId: 'canonical:entity-1',
  checkId: 'rights',
  checkVersion: '1',
  policyVersion: '2',
  policyTier: 'standard',
  inputDigest: 'a'.repeat(64),
  evidenceDigest: 'b'.repeat(64),
};
const receipt: TrustedAuditReceipt = {
  ...current,
  outcome: 'passed',
  checkedAtMs: 100,
  expiresAtMs: 300,
};
const input: AuditReuseInput = { current, receipt, nowMs: 200, maxAgeMs: 150, reopenedAtMs: null };

test('reuses only an exact and fresh persisted pass', () => {
  assert.deepEqual(evaluateAuditReuse(input), { reusable: true, reason: 'eligible' });
  assert.equal(evaluateAuditReuse({ ...input, reopenedAtMs: 99 }).reusable, true);
});

const cases: [AuditReuseDenial, Partial<AuditReuseInput>][] = [
  ['no_receipt', { receipt: null }],
  ['invalid_selection', { nowMs: NaN }],
  ['invalid_selection', { reopenedAtMs: 201 }],
  ['invalid_selection', { maxAgeMs: 0 }],
  ['invalid_selection', { current: { ...current, inputDigest: '' } }],
  ['invalid_receipt', { receipt: { ...receipt, evidenceDigest: 'not-a-digest' } }],
  ['invalid_receipt', { receipt: { ...receipt, evidenceDigest: `${receipt.evidenceDigest}\n` } }],
  ['invalid_receipt', { receipt: { ...receipt, expiresAtMs: 100 } }],
  ['not_passed', { receipt: { ...receipt, outcome: 'blocked' } }],
  ['not_passed', { receipt: { ...receipt, outcome: 'failed' } }],
  ['not_passed', { receipt: { ...receipt, outcome: 'error' } }],
  ['scope_changed', { current: { ...current, scopeId: 'blackstory:other' } }],
  ['target_changed', { current: { ...current, targetId: 'canonical:entity-2' } }],
  ['check_changed', { current: { ...current, checkId: 'privacy' } }],
  ['check_changed', { current: { ...current, checkVersion: '2' } }],
  ['policy_changed', { current: { ...current, policyTier: 'sensitive' } }],
  ['policy_changed', { current: { ...current, policyVersion: '3' } }],
  ['input_changed', { current: { ...current, inputDigest: 'c'.repeat(64) } }],
  ['evidence_changed', { current: { ...current, evidenceDigest: 'c'.repeat(64) } }],
  ['future_receipt', { nowMs: 99 }],
  ['reopened', { reopenedAtMs: 100 }],
  ['expired', { nowMs: 300, maxAgeMs: 300 }],
  ['expired', { nowMs: 250 }],
];

test('denies reuse with a stable reason', () => {
  for (const [reason, patch] of cases)
    assert.deepEqual(evaluateAuditReuse({ ...input, ...patch }), { reusable: false, reason });
});
