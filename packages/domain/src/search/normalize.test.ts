import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compactSearchText,
  damerauLevenshtein,
  matchesSearchHaystack,
  matchesWordPrefixTokens,
  normalizeSearchText,
  tokenizeSearchText,
} from './normalize.js';

test('normalizeSearchText folds diacritics, apostrophes, and punctuation cleanly', () => {
  assert.equal(normalizeSearchText('W. E. B. Du Bois'), 'w e b du bois');
  assert.equal(normalizeSearchText("Bledsoe's Station"), 'bledsoes station');
  assert.equal(normalizeSearchText('Café & Élan'), 'cafe elan');
  assert.equal(normalizeSearchText('  St.   Luke’s  '), 'st lukes');
});

test('matchesWordPrefixTokens matches cross-field multi-word queries without mid-word false positives', () => {
  const target = normalizeSearchText(
    'First Baptist Church — historic congregation in Tulsa, Oklahoma',
  );
  assert.equal(matchesWordPrefixTokens(tokenizeSearchText('tulsa church'), target), true);
  assert.equal(matchesWordPrefixTokens(tokenizeSearchText('church tulsa'), target), true);
  assert.equal(matchesWordPrefixTokens(tokenizeSearchText('bap okla'), target), true);

  // Must NOT match mid-word substrings ("war" inside "Howard", "la" inside "Black", "king" inside "working").
  assert.equal(matchesWordPrefixTokens(['war'], normalizeSearchText('Howard University')), false);
  assert.equal(matchesWordPrefixTokens(['la'], normalizeSearchText('Black Wall Street')), false);
  assert.equal(matchesWordPrefixTokens(['king'], normalizeSearchText('Working Club')), false);
});

test('matchesSearchHaystack supports scoped identity space-folding for dubois <-> W. E. B. Du Bois', () => {
  const name = 'W. E. B. Du Bois';
  const haystack = `${name} Sociologist and historian Great Barrington, Massachusetts`;
  assert.equal(matchesSearchHaystack('du bois', haystack, name), true);
  assert.equal(matchesSearchHaystack('dubois', haystack, name), true);
  assert.equal(matchesSearchHaystack('w.e.b. dubois', haystack, name), true);

  // Short queries (< 5 compact chars) must NOT match across word boundaries via space folding.
  assert.equal(matchesSearchHaystack('ebdu', haystack, name), false);
  assert.equal(compactSearchText(name), 'webdubois');
});

test('damerauLevenshtein treats adjacent transpositions as 1 edit', () => {
  assert.equal(damerauLevenshtein('hralem', 'harlem', 2), 1);
  assert.equal(damerauLevenshtein('tuskgee', 'tuskegee', 2), 1);
  assert.equal(damerauLevenshtein('xyz', 'harlem', 2), 3);
});
