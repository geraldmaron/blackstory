import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  GREAT_MIGRATION_EXHIBIT_FIXTURE,
  MAX_EXHIBIT_UNCOMPRESSED_UTF8_BYTES,
  checkDoiCitation,
  evaluateStudyDisplayEligibility,
  validateComparableGrowth,
} from '@repo/domain';
import { buildGreatMigrationExhibitFromPrimaryFiles } from './ingest-great-migration-federal-direct.ts';

test('direct-federal Great Migration builder reproduces the domain fixture byte-for-byte from primary CSV/JSON files', () => {
  const rebuilt = buildGreatMigrationExhibitFromPrimaryFiles();
  assert.equal(rebuilt.contentHash, GREAT_MIGRATION_EXHIBIT_FIXTURE.contentHash);
  assert.deepEqual(rebuilt.payload, GREAT_MIGRATION_EXHIBIT_FIXTURE.payload);
  assert.ok(rebuilt.uncompressedBytes > 1_000);
  assert.ok(
    rebuilt.uncompressedBytes <= MAX_EXHIBIT_UNCOMPRESSED_UTF8_BYTES,
    `Expected <= ${MAX_EXHIBIT_UNCOMPRESSED_UTF8_BYTES} bytes, got ${rebuilt.uncompressedBytes}`,
  );
});

test('Great Migration exhibit captures the 7/11 Confederate absolute-stock paradox and 1910->1970 regional shift', () => {
  const exhibit = buildGreatMigrationExhibitFromPrimaryFiles();
  const r1910 = exhibit.payload.regionalShares.find((row) => row.decade === 1910);
  const r1970 = exhibit.payload.regionalShares.find((row) => row.decade === 1970);
  const r2020 = exhibit.payload.regionalShares.find((row) => row.decade === 2020);
  assert.ok(r1910 && r1970 && r2020);

  assert.equal(r1910.southPct, 89.03);
  assert.equal(r1970.southPct, 53.01);
  assert.equal(r2020.southPct, 57.37);
  assert.equal(exhibit.payload.confederateStockParadox.grewCount1910To1960, 7);
  assert.equal(exhibit.payload.confederateStockParadox.totalConfederateStates, 11);

  // USDA agricultural spine stops principal-operator comparison at 1997 and marks 1959 sharecropper end.
  const ag1920 = exhibit.payload.agriculturalPushSpine.find((row) => row.year === 1920);
  const ag1959 = exhibit.payload.agriculturalPushSpine.find((row) => row.year === 1959);
  assert.equal(ag1920?.blackPrincipalOperators, 925_708);
  assert.match(ag1959?.regimeNote ?? '', /sharecropper/i);
  assert.ok(exhibit.payload.agriculturalPushSpine.every((row) => row.year <= 1997));
});

test('Great Migration coverage manifest and regime fences forbid 1910-1949 county migration fabrication and Nonwhite/Negro diffing', () => {
  const exhibit = buildGreatMigrationExhibitFromPrimaryFiles();
  assert.equal(
    exhibit.coverageManifest.cells['county_net_migration:1910_1949:black'],
    'not_measured',
  );
  assert.equal(exhibit.coverageManifest.cells['nhgis_uw_apl_harmonized_extracts'], 'rights_gated');

  // Fence: 1950 Nonwhite State-of-Birth cannot be diffed against 1970 Negro State-of-Birth.
  const check = validateComparableGrowth(
    {
      observationId: 'obs:state-of-birth:IL:1950',
      estimate: 115_000,
      raceUniverseLabel: 'nonwhite',
      regimeId: 'state-of-birth-1950-1960-nonwhite',
    },
    {
      observationId: 'obs:state-of-birth:IL:1970',
      estimate: 142_000,
      raceUniverseLabel: 'negro',
      regimeId: 'state-of-birth-1970-negro',
    },
  );
  assert.equal(check.comparable, false);

  // Fence: Derenoncourt (2022, 130 CZs) and Boustan (2010, 68 SMSAs) refuse Mode 4 local neighborhood transfer.
  for (const study of exhibit.studies) {
    const bronzevilleScope = evaluateStudyDisplayEligibility(study, {
      jurisdictionId: 'neighborhood:chicago-bronzeville',
      geographyKind: 'neighborhood',
      ancestorJurisdictionIds: ['city:1714000', 'county:17031'],
    });
    assert.equal(bronzevilleScope.displayMode, 'macro_study_context');
    assert.equal(bronzevilleScope.allowLocalEffectAttribution, false);
  }
});

test('Great Migration copy contains no em dashes and optionally resolves DOIs when CHECK_DOIS=1', async () => {
  const exhibit = buildGreatMigrationExhibitFromPrimaryFiles();
  const serialized = JSON.stringify(exhibit);
  assert.doesNotMatch(serialized, /\u2014/);

  if (process.env.CHECK_DOIS === '1') {
    const liveHttpClient = async (req: { readonly url: string }) => {
      const res = await fetch(req.url, {
        headers: { 'User-Agent': 'blackstory-doi-check/1.0' },
      });
      return {
        status: res.status,
        headers: { 'content-type': res.headers.get('content-type') ?? 'application/json' },
        bodyText: await res.text(),
        finalUrl: res.url,
      };
    };
    for (const study of exhibit.studies) {
      const resolved = await checkDoiCitation(liveHttpClient, study.doi, {
        title: study.title,
        firstAuthorSurname: study.authors[0]!,
        venue: study.venue,
      });
      assert.equal(
        resolved.outcome,
        'match',
        `DOI mismatch for ${study.doi}: ${JSON.stringify(resolved)}`,
      );
    }
  }
});
