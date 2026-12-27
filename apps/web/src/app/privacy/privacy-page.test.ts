/**
 * Privacy is a walk room for BlackStory (website and mobile app). No leftover product names,
 * no em dashes, and no institutional "we".
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const pageSource = readFileSync(join(here, 'page.tsx'), 'utf8');
const sectionsSource = readFileSync(join(here, 'PrivacySections.tsx'), 'utf8');

test('privacy is a room on the walk, and ends without the BlackStory off-ramp card', () => {
  assert.doesNotMatch(pageSource, /WalkOffRamp/);
  assert.doesNotMatch(pageSource, /Open the Atlas|ATLAS_INSTRUMENT/);
  assert.doesNotMatch(pageSource, /['"`]\/banned-books/);
  assert.doesNotMatch(pageSource, /['"`]\/locate['"`]|['"`]\/design-system/);
});

test('privacy is BlackStory on website and mobile, not a leftover product or store boilerplate', () => {
  for (const source of [pageSource, sectionsSource]) {
    assert.match(source, /BlackStory/);
    assert.doesNotMatch(source, /blackbook\.app/);
    assert.doesNotMatch(source, /app store|App Store|Play Console|native reader/i);
    assert.doesNotMatch(source, /IDFA|GAID|X-BlackStory-Client/);
    assert.doesNotMatch(source, /Zooniverse|Caesar|rights-cleared|ent_/);
    assert.doesNotMatch(source, /—/);
    const prose = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\bU\.S\./g, '');
    assert.doesNotMatch(prose, /\b(we|our|us)\b/i);
  }
});

test('privacy documents the mobile app on-device practices accurately', () => {
  assert.match(sectionsSource, /blackstory\.app/);
  assert.doesNotMatch(sectionsSource, /developer agreements/);
  assert.match(sectionsSource, /iOS and Android/);
  assert.match(sectionsSource, /When In Use/);
  assert.match(sectionsSource, /Near me/);
  assert.match(sectionsSource, /SecureStore/);
  assert.match(sectionsSource, /SQLite/);
  assert.ok(new Set(sectionsSource.split(/[\s()'"]+/)).has('tiles.openfreemap.org'));
  assert.match(sectionsSource, /Expo Updates/);
  assert.ok(new Set(sectionsSource.split(/[\s()'"]+/)).has('u.expo.dev'));
  assert.match(sectionsSource, /Wikimedia Commons/);
  assert.match(sectionsSource, /Open Library/);
  assert.match(sectionsSource, /Internet Archive/);
});
