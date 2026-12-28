import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  COCAINE_SENTENCING_EXHIBIT_FIXTURE,
  MAX_EXHIBIT_UNCOMPRESSED_UTF8_BYTES,
  checkDoiCitation,
} from '@repo/domain';
import {
  buildCocaineSentencingExhibitFromPrimaryFiles,
  rollupUsscIndividualOffenderMicrodata,
  type RawUsscIndividualCaseRow,
} from './ingest-ussc-fy2002-2024-and-disparity-states.ts';

test('direct-federal cocaine sentencing builder reproduces the domain fixture byte-for-byte from primary CSVs', () => {
  const rebuilt = buildCocaineSentencingExhibitFromPrimaryFiles();
  assert.equal(rebuilt.contentHash, COCAINE_SENTENCING_EXHIBIT_FIXTURE.contentHash);
  assert.deepEqual(rebuilt.payload, COCAINE_SENTENCING_EXHIBIT_FIXTURE.payload);
  assert.ok(rebuilt.uncompressedBytes <= MAX_EXHIBIT_UNCOMPRESSED_UTF8_BYTES);

  const c2023 = rebuilt.payload.custodyHeadcountShares.find((r) => r.year === 2023);
  assert.equal(c2023?.federalSharePct, 12.49);
  assert.equal(c2023?.stateSharePct, 87.51);
  assert.equal(c2023?.stateShareOfBlackPrisonersPct, 88.11);
});

test('rollupUsscIndividualOffenderMicrodata enforces FY2002+ floor, STATMIN vs USSG 1B1.3 separation, Booker tagging, and n >= 10 suppression', () => {
  assert.throws(
    () =>
      rollupUsscIndividualOffenderMicrodata(
        [
          {
            fiscalYear: 2001,
            districtJurisdictionId: 'federal_district:ILN',
            drugForm: 'crack',
            defendantRace: 'black',
            guidelineMixtureGrams: 55,
            statutoryMinimumMonths: 120,
            sentenceMonths: 125,
          },
        ],
        { retrievedAt: '2026-12-26T00:00:00.000Z' },
      ),
    /start at FY2002/,
  );

  const cases: RawUsscIndividualCaseRow[] = [];
  // 12 published cases in FY2012 (post-Booker) with 60g USSG 1B1.3 conspiracy weight, 5-year STATMIN (post-2010 FSA: 28g-279g = 60m)
  for (let i = 0; i < 12; i += 1) {
    cases.push({
      fiscalYear: 2012,
      districtJurisdictionId: 'federal_district:ILN',
      drugForm: 'crack',
      defendantRace: 'black',
      guidelineMixtureGrams: 60,
      statutoryMinimumMonths: 60,
      sentenceMonths: 72,
    });
  }
  // 9 small-cell cases in FY2004 (pre-Booker) -> must be suppressed (estimate === null)
  for (let i = 0; i < 9; i += 1) {
    cases.push({
      fiscalYear: 2004,
      districtJurisdictionId: 'federal_district:VT',
      drugForm: 'crack',
      defendantRace: 'black',
      guidelineMixtureGrams: 55,
      statutoryMinimumMonths: 120,
      sentenceMonths: 132,
    });
  }

  const rolled = rollupUsscIndividualOffenderMicrodata(cases, {
    retrievedAt: '2026-12-26T00:00:00.000Z',
  });
  assert.equal(rolled.length, 2);

  const published = rolled.find((r) => r.jurisdictionId === 'federal_district:ILN');
  const suppressed = rolled.find((r) => r.jurisdictionId === 'federal_district:VT');
  assert.ok(published && suppressed);

  assert.equal(published.suppressionStatus, 'published');
  assert.equal(published.estimate, 72);
  assert.equal(published.cellCount, 12);
  assert.equal(published.regimeId, 'ussc-post-booker-advisory');
  assert.equal(published.strata.ussg1B13MixtureWeightBand, '50g_to_lt_280g');
  assert.equal(published.strata.usc841StatutoryMinimumTier, 'statmin_60m');

  assert.equal(suppressed.suppressionStatus, 'suppressed_small_cell');
  assert.equal(suppressed.estimate, null);
  assert.equal(suppressed.cellCount, 9);
  assert.equal(suppressed.regimeId, 'ussc-pre-booker-mandatory');
});

test('Cocaine sentencing exhibit copy contains no em dashes and optionally resolves DOIs when CHECK_DOIS=1', async () => {
  const exhibit = buildCocaineSentencingExhibitFromPrimaryFiles();
  assert.doesNotMatch(JSON.stringify(exhibit), /\u2014/);
  assert.equal(
    exhibit.coverageManifest.cells['bjs_national_race_rates:1987_2009'],
    'not_yet_acquired',
  );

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
