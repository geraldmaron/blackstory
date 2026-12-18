/**
 * Tests for Queue semantic badge tone and wait-time urgency helpers.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { queueStageTone, queueTypeTone, waitingUrgencyTone } from './queue-badges';

const NOW = new Date('2026-12-18T12:00:00Z');

test('waitingUrgencyTone classifies <3d muted, 3-14d warning, >14d danger', () => {
  assert.equal(waitingUrgencyTone('2026-12-18T08:00:00Z', NOW), 'muted');
  assert.equal(waitingUrgencyTone('2026-12-16T12:00:00Z', NOW), 'muted');
  assert.equal(waitingUrgencyTone('2026-12-15T12:00:00Z', NOW), 'warning');
  assert.equal(waitingUrgencyTone('2026-12-04T12:00:00Z', NOW), 'warning');
  assert.equal(waitingUrgencyTone('2026-12-03T11:00:00Z', NOW), 'danger');
  assert.equal(waitingUrgencyTone('not-a-date', NOW), 'muted');
});

test('queueTypeTone and queueStageTone return expected semantic tones', () => {
  assert.equal(queueTypeTone('case'), 'accent');
  assert.equal(queueTypeTone('lead'), 'warning');
  assert.equal(queueTypeTone('packet'), 'default');
  assert.equal(queueTypeTone('request'), 'muted');

  assert.equal(queueStageTone('ready'), 'success');
  assert.equal(queueStageTone('stuck'), 'danger');
  assert.equal(queueStageTone('triage'), 'warning');
  assert.equal(queueStageTone('needs_evidence'), 'accent');
  assert.equal(queueStageTone('in_research'), 'default');
});
