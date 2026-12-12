import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  OPERATIONAL_TAG_RUBRIC_VERSION,
  isValidOperationalTag,
  mergeOperationalTags,
  shouldSkipEnrichmentWave,
} from './index.js';

test('validates static and dynamic operational tags', () => {
  assert.equal(isValidOperationalTag('tier:T0-stub'), true);
  assert.equal(isValidOperationalTag('gap:single-source'), true);
  assert.equal(isValidOperationalTag('state:exhausted'), true);
  assert.equal(isValidOperationalTag('priority:flagship'), true);
  assert.equal(isValidOperationalTag('wave:2026-12-nrhp-01'), true);
  assert.equal(isValidOperationalTag('rubric:v3'), true);

  assert.equal(isValidOperationalTag('civil-rights'), false);
  assert.equal(isValidOperationalTag('wave:bad'), false);
  assert.equal(isValidOperationalTag('tier:T9-madeup'), false);
});

test('mergeOperationalTags replaces derived tier/gap/rubric while preserving workflow tags', () => {
  const merged = mergeOperationalTags(
    [
      'tier:T0-stub',
      'gap:single-source',
      'gap:no-context',
      'rubric:v2',
      'priority:flagship',
      'wave:2026-11-pilot-01',
    ],
    {
      tier: 'tier:T2-corroborated',
      gaps: ['gap:no-image'],
      waveTag: 'wave:2026-12-pilot-02',
    },
  );

  assert.ok(merged.includes('tier:T2-corroborated'));
  assert.ok(merged.includes(`rubric:${OPERATIONAL_TAG_RUBRIC_VERSION}`));
  assert.ok(merged.includes('gap:no-image'));
  assert.ok(merged.includes('state:skip-stable'));
  assert.ok(merged.includes('priority:flagship'));
  assert.ok(merged.includes('wave:2026-11-pilot-01'));
  assert.ok(merged.includes('wave:2026-12-pilot-02'));
  assert.equal(merged.includes('tier:T0-stub'), false);
  assert.equal(merged.includes('gap:single-source'), false);
  assert.equal(merged.includes('rubric:v2'), false);
});

test('mergeOperationalTags preserves holds and does not mark held records skip-stable', () => {
  const merged = mergeOperationalTags(['state:held-identity'], {
    tier: 'tier:T2-corroborated',
    gaps: [],
  });
  assert.ok(merged.includes('state:held-identity'));
  assert.equal(merged.includes('state:skip-stable'), false);
});

test('shouldSkipEnrichmentWave skips stable current-rubric records and reopens outdated rubrics', () => {
  assert.deepEqual(
    shouldSkipEnrichmentWave(['tier:T2-corroborated', 'state:skip-stable', 'rubric:v3']),
    { skip: true, reason: 'stable_tier' },
  );
  assert.deepEqual(
    shouldSkipEnrichmentWave(['tier:T2-corroborated', 'state:skip-stable', 'rubric:v2']),
    { skip: false, reason: 'rubric_outdated' },
  );
});

test('shouldSkipEnrichmentWave respects exhausted cooldown and holds', () => {
  assert.deepEqual(shouldSkipEnrichmentWave(['tier:T1-thin', 'state:exhausted', 'rubric:v3']), {
    skip: true,
    reason: 'exhausted_cooldown',
  });
  assert.deepEqual(
    shouldSkipEnrichmentWave(['tier:T1-thin', 'state:exhausted', 'rubric:v3'], {
      exhaustedCooldownExpired: true,
    }),
    { skip: false, reason: 'eligible' },
  );
  assert.deepEqual(shouldSkipEnrichmentWave(['tier:T0-stub', 'state:needs-opus', 'rubric:v3']), {
    skip: true,
    reason: 'needs_opus',
  });
});
