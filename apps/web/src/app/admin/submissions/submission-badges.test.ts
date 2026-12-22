/**
 * Tests for submission badge tones, wait urgency, and payload highlight extraction.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  extractPayloadHighlights,
  formatWaitAge,
  submissionKindTone,
  submissionStatusTone,
  submissionWaitTone,
} from './submission-badges';

const NOW = new Date('2026-12-18T12:00:00Z');

test('submissionStatusTone maps intake statuses semantically', () => {
  assert.equal(submissionStatusTone('quarantined'), 'warning');
  assert.equal(submissionStatusTone('promoted'), 'success');
  assert.equal(submissionStatusTone('resolved'), 'success');
  assert.equal(submissionStatusTone('rejected'), 'danger');
  assert.equal(submissionStatusTone('spam'), 'muted');
});

test('submissionKindTone maps intake kinds semantically', () => {
  assert.equal(submissionKindTone('correction'), 'accent');
  assert.equal(submissionKindTone('appeal'), 'warning');
  assert.equal(submissionKindTone('abuse_report'), 'danger');
  assert.equal(submissionKindTone('lead'), 'default');
  assert.equal(submissionKindTone(null), 'muted');
});

test('submissionWaitTone classifies <3d muted, 3-14d warning, >14d danger', () => {
  assert.equal(submissionWaitTone('2026-12-17T12:00:00Z', NOW), 'muted');
  assert.equal(submissionWaitTone('2026-12-14T12:00:00Z', NOW), 'warning');
  assert.equal(submissionWaitTone('2026-12-01T12:00:00Z', NOW), 'danger');
  assert.equal(formatWaitAge('2026-12-18T09:00:00Z', NOW), 'Today');
  assert.equal(formatWaitAge('2026-12-16T12:00:00Z', NOW), '2d');
});

test('extractPayloadHighlights pulls readable fields from nested payloads', () => {
  const highlights = extractPayloadHighlights({
    normalized: {
      statement: 'Year should be 1921 rather than 1922.',
      entityId: 'ent-123',
      location: 'Tulsa, OK',
    },
    closureReason: 'resolved',
  });
  assert.equal(highlights.length, 4);
  assert.equal(highlights[0]?.label, 'Statement');
  assert.equal(highlights[1]?.mono, true);
  assert.equal(highlights[3]?.label, 'Closure reason');
});
