import assert from 'node:assert/strict';
import test from 'node:test';

import {
  PLAIN_MEANING,
  formatBookChallengeStatus,
  formatEvidenceSummary,
  formatLocationPrecision,
  formatLocationPrecisionNote,
  formatRelationLabel,
  getPlainMeaning,
  type PlainMeaningKey,
} from './plain-meaning.js';

const ALL_KEYS: readonly PlainMeaningKey[] = [
  'evidenceGrades',
  'locationPrecision',
  'presidentScorecard',
  'hbcuFunding',
  'dataReading',
  'legalStatus',
  'correctionsFlow',
];

test('PLAIN_MEANING entries obey docs/ui/story.md voice rules', () => {
  const firstPersonPlural = /\b(?:we|our|ours|us)\b/i;
  const internalJargon = /\b(?:quarantine|graylist|research case|phase 2 backfill|v5)\b/i;

  for (const key of ALL_KEYS) {
    const entry = getPlainMeaning(key);
    assert.equal(entry.id, key);
    assert.equal(entry.triggerLabel, 'What this means');
    assert.ok(!entry.triggerLabel.includes('?'), `${key}: triggerLabel must be declarative`);
    assert.ok(entry.summary.length > 20, `${key}: summary too short`);
    assert.ok(entry.bullets.length >= 3, `${key}: needs at least 3 bullets`);

    const allStrings = [
      entry.triggerLabel,
      entry.summary,
      ...entry.bullets,
      ...(entry.learnMoreLabel ? [entry.learnMoreLabel] : []),
    ];
    for (const text of allStrings) {
      assert.ok(!text.includes('\u2014'), `${key}: em dash forbidden: ${text}`);
      assert.ok(!text.includes('\u2013'), `${key}: en dash forbidden: ${text}`);
      assert.ok(!text.includes('!'), `${key}: exclamation point forbidden: ${text}`);
      assert.ok(!firstPersonPlural.test(text), `${key}: first-person plural forbidden: ${text}`);
      assert.ok(!internalJargon.test(text), `${key}: internal jargon forbidden: ${text}`);
    }
  }
  assert.equal(Object.keys(PLAIN_MEANING).length, ALL_KEYS.length);
});

test('formatLocationPrecision never calls area precisions Exact site', () => {
  assert.equal(formatLocationPrecision('exact'), 'Documented site');
  assert.equal(formatLocationPrecision('institution'), 'Documented site');
  assert.equal(formatLocationPrecision('neighborhood'), 'Neighborhood area');
  assert.equal(formatLocationPrecision('campus'), 'Campus area');
  assert.equal(formatLocationPrecision('block'), 'Block area');
  assert.equal(formatLocationPrecision('broad_site'), 'General area');
  assert.equal(formatLocationPrecision('city'), 'City area');
  assert.equal(formatLocationPrecision('county'), 'County area');
  assert.equal(formatLocationPrecision('state'), 'Statewide');
  assert.equal(formatLocationPrecision(undefined), 'Area not specified');
  assert.match(formatLocationPrecisionNote('city'), /city level/i);
  assert.match(formatLocationPrecisionNote('neighborhood'), /not a specific building/i);
});

test('formatEvidenceSummary pairs plain words with grades', () => {
  assert.equal(formatEvidenceSummary('high'), 'Well evidenced (Grade A)');
  assert.equal(formatEvidenceSummary('medium'), 'Partly evidenced (Grade B)');
  assert.equal(formatEvidenceSummary('low'), 'Thinly evidenced (Grade C)');
  assert.equal(formatEvidenceSummary('unrated'), 'Not graded');
  assert.equal(formatEvidenceSummary(undefined), 'Not graded');
});

test('formatRelationLabel and formatBookChallengeStatus produce plain English', () => {
  assert.equal(formatRelationLabel('cites'), 'Cited in');
  assert.equal(formatRelationLabel('subject'), 'Featured in');
  assert.equal(formatRelationLabel('founded', 'incoming'), 'Founded by');
  assert.equal(formatRelationLabel('founded', 'outgoing'), 'Founded');
  assert.equal(formatRelationLabel('same_place'), 'Same place');
  assert.equal(formatBookChallengeStatus('banned'), 'Banned');
  assert.equal(formatBookChallengeStatus('restricted'), 'Restricted');
  assert.equal(formatBookChallengeStatus('reported'), 'Reported');
  assert.equal(formatBookChallengeStatus('unknown'), 'Status not stated');
});
