import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertLegalPlainLanguageExplainerValid } from './explainer.js';
import type { LegalPlainLanguageExplainer } from './explainer.js';

const base: LegalPlainLanguageExplainer = {
  whatItSays: 'It says a thing.',
  whatItMeans: ['It means a thing.'],
  whyItMatters: ['It matters.'],
  rightsToday: [],
  primarySources: [],
  reviewedAt: '2026-12-10',
};

test('an explainer without a today section is valid', () => {
  assert.doesNotThrow(() => assertLegalPlainLanguageExplainerValid(base));
});

test('an explainer with today paragraphs is valid', () => {
  assert.doesNotThrow(() =>
    assertLegalPlainLanguageExplainerValid({ ...base, today: ['Still law.', 'Argued in 2020.'] }),
  );
});

test('a blank today paragraph is rejected', () => {
  assert.throws(
    () => assertLegalPlainLanguageExplainerValid({ ...base, today: ['Still law.', '  '] }),
    /today paragraphs must be non-empty/,
  );
});

test('a blank standing sentence is rejected', () => {
  assert.doesNotThrow(() =>
    assertLegalPlainLanguageExplainerValid({ ...base, standing: 'Repealed in part in 1965.' }),
  );
  assert.throws(
    () => assertLegalPlainLanguageExplainerValid({ ...base, standing: ' ' }),
    /standing must be non-empty/,
  );
});
