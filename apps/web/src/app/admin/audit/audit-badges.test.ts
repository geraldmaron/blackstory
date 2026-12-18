/**
 * Tests for Audit category and actor badge tones.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { auditActorTypeTone, auditCategoryTone, formatAuditLabel } from './audit-badges';

test('auditCategoryTone color-codes audit categories semantically', () => {
  assert.equal(auditCategoryTone('publication'), 'success');
  assert.equal(auditCategoryTone('correction'), 'accent');
  assert.equal(auditCategoryTone('role'), 'danger');
  assert.equal(auditCategoryTone('security'), 'danger');
  assert.equal(auditCategoryTone('kill_switch'), 'danger');
  assert.equal(auditCategoryTone('editorial_review'), 'warning');
  assert.equal(auditCategoryTone('research'), 'default');
  assert.equal(auditCategoryTone('other'), 'muted');
});

test('auditActorTypeTone maps actor types cleanly', () => {
  assert.equal(auditActorTypeTone('agent'), 'accent');
  assert.equal(auditActorTypeTone('staff'), 'default');
  assert.equal(auditActorTypeTone('system'), 'muted');
});

test('formatAuditLabel formats snake and dot names cleanly', () => {
  assert.equal(formatAuditLabel('kill_switch'), 'Kill switch');
  assert.equal(formatAuditLabel('role.grant'), 'Role grant');
});
