/**
 * Integrity & normalization tests for the memorial roll dataset:
 * shared archive (police-violence + racial-terror research JSON) plus the
 * 14 legacy supplemental entries, keyed by composite person identity so
 * same-name victims and single-token historical victims are never erased.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import policeViolenceRaw from '../../../../../../docs/research/police-violence-memorial-names.json';
import racialTerrorRaw from '../../../../../../docs/research/racial-terror-memorial-names.json';
import { MEMORIAL_NAMES as ARCHIVE_ENTRIES } from './memorial-name-archive';
import {
  MEMORIAL_ENTRIES,
  MEMORIAL_NAMES,
  MEMORIAL_NAMES_REQUIRED,
  memorialEntriesAlphabetical,
  memorialNamesAlphabetical,
} from './memorial-names';

type RawEntry = { readonly name: string };

test('raw research datasets sum to the documented 1,678 entries after removing the misdated 2013 duplicate', () => {
  const police = policeViolenceRaw as readonly RawEntry[];
  const racialTerror = racialTerrorRaw as readonly RawEntry[];
  assert.equal(police.length, 1102);
  assert.equal(racialTerror.length, 576);
  assert.equal(police.length + racialTerror.length, 1678);
});

test('shared archive dataset matches the raw sources cleanly', () => {
  const police = policeViolenceRaw as readonly RawEntry[];
  const racialTerror = racialTerrorRaw as readonly RawEntry[];
  const rawNames = new Set([...police, ...racialTerror].map((entry) => entry.name));
  const archiveNames = new Set(ARCHIVE_ENTRIES.map((entry) => entry.name));
  assert.equal(archiveNames.size, rawNames.size);
  for (const name of archiveNames) {
    assert.ok(rawNames.has(name), `archive name not found in raw sources: ${name}`);
  }
});

test('preserves same-name distinct victims and single-token historical victims without duplicates', () => {
  const ids = MEMORIAL_ENTRIES.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length, 'composite entry ids must be unique');

  // Both Calvin McDowell victims (1891 SC and 1892 Memphis People's Grocery) are preserved.
  const calvins = MEMORIAL_ENTRIES.filter((e) => e.name === 'Calvin McDowell');
  assert.equal(calvins.length, 2);
  assert.ok(calvins.some((e) => e.year === 1892 && e.place?.includes('Memphis')));
  assert.ok(calvins.some((e) => e.year === 1891 && e.place?.includes('Edgefield')));

  // Enslaved/post-emancipation single-token victims are preserved with their year and place.
  assert.ok(MEMORIAL_ENTRIES.some((e) => e.name === 'Anthony' && e.year === 1854));
  assert.ok(MEMORIAL_ENTRIES.some((e) => e.name === 'Adam' && e.year === 1859));

  // No duplicate Depayne Middleton-Doctor and no misdated 2013 Ta'Kiya Young.
  const depaynes = MEMORIAL_ENTRIES.filter((e) => /depayne middleton/i.test(e.name));
  assert.equal(depaynes.length, 1);
  const takiyas = MEMORIAL_ENTRIES.filter((e) => /ta.kiya young/i.test(e.name));
  assert.equal(takiyas.length, 1);
  assert.equal(takiyas[0]!.year, 2023);
});

test('cleans raw parenthetical/CSV strings out of display names', () => {
  for (const entry of MEMORIAL_ENTRIES) {
    assert.doesNotMatch(
      entry.name,
      /\(|;|Andfour/,
      `raw parser artifact in display name: ${entry.name}`,
    );
  }
  const rubin = MEMORIAL_ENTRIES.find((e) => e.name === 'Reuben Stacey');
  assert.ok(rubin);
  assert.match(rubin!.alternateNote ?? '', /Rubin Stacy/);
});

test('required names and legacy supplemental names remain present', () => {
  for (const required of MEMORIAL_NAMES_REQUIRED) {
    assert.ok(MEMORIAL_NAMES.includes(required), `missing required name: ${required}`);
  }
  assert.ok(MEMORIAL_NAMES.includes('Andrew Goodman'));
  assert.ok(MEMORIAL_NAMES.includes('Michael Schwerner'));
  assert.ok(MEMORIAL_NAMES.includes('Rodney King'));
});

test('alphabetical helpers sort consistently', () => {
  const sortedEntries = memorialEntriesAlphabetical();
  assert.equal(sortedEntries.length, MEMORIAL_ENTRIES.length);
  for (let i = 1; i < sortedEntries.length; i += 1) {
    assert.ok(
      sortedEntries[i - 1]!.name.localeCompare(sortedEntries[i]!.name, 'en', {
        sensitivity: 'base',
      }) <= 0,
    );
  }
  const sortedNames = memorialNamesAlphabetical();
  assert.equal(sortedNames.length, MEMORIAL_NAMES.length);
});
