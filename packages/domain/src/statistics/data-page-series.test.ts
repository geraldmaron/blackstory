/** Tests for `/data` indicator series fixture bundle and observation merge. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DATA_PAGE_INDICATOR_FIXTURE_BUNDLE,
  mergeDataPageIndicatorBundle,
  type DataPageObservationRow,
} from './data-page-series.js';

function scfRow(
  metricId: string,
  referencePeriod: string,
  estimate: number,
): DataPageObservationRow {
  return {
    metricId,
    jurisdictionId: 'nation:US',
    referencePeriod,
    estimate,
    source: 'fed-survey-consumer-finances',
    sourceUrl: 'https://www.federalreserve.gov/econres/scfindex.htm',
  };
}

test('fixture bundle carries chart compositions with chapter theme links', () => {
  const bundle = DATA_PAGE_INDICATOR_FIXTURE_BUNDLE;
  assert.equal(bundle.wealthComparison.themeId, 'wealth_gap');
  assert.equal(bundle.wealthComparison.referencePeriod, '2025');
  assert.equal(bundle.imprisonmentComparison.themeId, 'drug_policy_state');
  assert.equal(bundle.imprisonmentComparison.referencePeriod, '2023');
  assert.equal(bundle.imprisonmentComparison.id, 'justice-bjs-imprisonment-nation');
  assert.equal(bundle.imprisonmentComparison.primary.value, 1_218);
  assert.equal(bundle.imprisonmentComparison.comparison.value, 231);
  assert.equal(bundle.imprisonmentComparison.ratioValue, 5.3);
  assert.equal(bundle.federalDrugSentences.points.length, 11);
  assert.equal(bundle.federalDrugSentences.points.at(-1)?.period, 'FY2025');
  assert.equal(bundle.hmdaDenialRates.geographyLabel, 'United States');
  assert.equal(bundle.hmdaDenialRates.points.at(-1)?.values.black, 17.1);
  assert.equal(bundle.cookHomeownership.points[2]?.values.white, 67.2);
});

test('fixture wealth ratio long arc covers every DKKS benchmark year, 1860 through 2019', () => {
  const longArc = DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.wealthRatioLongArc;
  if (longArc === undefined) throw new Error('wealthRatioLongArc fixture missing');
  assert.equal(longArc.points.length, 32);
  assert.equal(longArc.points[0]?.period, '1860');
  assert.equal(longArc.points[0]?.values.ratio, 56.3);
  assert.equal(longArc.points.at(-1)?.period, '2019');
  assert.equal(longArc.points.at(-1)?.values.ratio, 6.6);
  // 1929 carries no white per-capita estimate in the source, so no ratio: it is skipped
  // rather than defaulted to zero, which would draw a fabricated dip to nothing.
  assert.ok(longArc.points.every((point) => point.period !== '1929'));
});

test('fixture national homeownership long arc covers verified decennial 1900 to 2000 then CPS/HVS 2003 to 2025', () => {
  const longArc = DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.nationalHomeownershipLongArc;
  if (longArc === undefined) throw new Error('nationalHomeownershipLongArc fixture missing');
  assert.equal(longArc.points.length, 32);
  assert.equal(longArc.points[0]?.period, '1900');
  assert.equal(longArc.points[0]?.values.black, 21.7);
  assert.equal(longArc.points[0]?.values.white_nh, 49.8);
  assert.equal(longArc.points[8]?.period, '2000');
  assert.equal(longArc.points[8]?.values.white_nh, 72.4);
  assert.equal(longArc.points[9]?.period, '2003');
  assert.equal(longArc.points.at(-1)?.period, '2025');
  assert.equal(longArc.points.at(-1)?.values.black, 44.7);
  assert.equal(longArc.points.at(-1)?.values.white_nh, 74.3);
});

test('fixture wealth trend covers every SCF wave from 1989 through 2025', () => {
  const trend = DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.wealthTrend;
  if (trend === undefined) throw new Error('wealthTrend fixture missing');
  assert.equal(trend.points.length, 13);
  assert.equal(trend.points[0]?.period, '1989');
  assert.equal(trend.points.at(-1)?.period, '2025');
  assert.equal(trend.points.at(-1)?.values.black, 36_420);
  assert.equal(trend.points.at(-1)?.values.white, 332_120);
});

test('mergeDataPageIndicatorBundle overlays warehouse observations when present', () => {
  const merged = mergeDataPageIndicatorBundle(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE, [
    scfRow('scf-median-wealth-black-nation', '2022', 50_000),
    scfRow('scf-median-wealth-white-nation', '2022', 300_000),
  ]);
  assert.equal(merged.servedFrom, 'postgres');
  assert.equal(merged.wealthComparison.primary.value, 50_000);
  assert.equal(merged.wealthComparison.comparison.value, 300_000);
  assert.equal(merged.wealthComparison.ratioValue, 6);
});

test('race-pair merge picks the latest shared period, not warehouse row order', () => {
  const merged = mergeDataPageIndicatorBundle(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE, [
    scfRow('scf-median-wealth-black-nation', '1989', 9_200),
    scfRow('scf-median-wealth-white-nation', '1989', 164_030),
    scfRow('scf-median-wealth-black-nation', '2022', 44_900),
    scfRow('scf-median-wealth-white-nation', '2022', 285_000),
  ]);
  assert.equal(merged.wealthComparison.referencePeriod, '2022');
  assert.equal(merged.wealthComparison.primary.value, 44_900);
  assert.equal(merged.wealthComparison.ratioValue, 6.3);
});

test('race-pair merge skips a newer period missing one side of the pair', () => {
  const merged = mergeDataPageIndicatorBundle(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE, [
    scfRow('scf-median-wealth-black-nation', '2019', 27_970),
    scfRow('scf-median-wealth-white-nation', '2019', 218_140),
    scfRow('scf-median-wealth-black-nation', '2022', 44_900),
  ]);
  assert.equal(merged.wealthComparison.referencePeriod, '2019');
  assert.equal(merged.wealthComparison.comparison.value, 218_140);
});

test('wealth trend merge rebuilds points from shared SCF periods', () => {
  const merged = mergeDataPageIndicatorBundle(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE, [
    scfRow('scf-median-wealth-black-nation', '2019', 27_970),
    scfRow('scf-median-wealth-white-nation', '2019', 218_140),
    scfRow('scf-median-wealth-black-nation', '2022', 44_900),
    scfRow('scf-median-wealth-white-nation', '2022', 285_000),
  ]);
  const mergedTrend = merged.wealthTrend;
  if (mergedTrend === undefined) throw new Error('merged wealthTrend missing');
  assert.deepEqual(
    mergedTrend.points.map((point) => point.period),
    ['2019', '2022'],
  );
  assert.equal(mergedTrend.points[1]?.values.white, 285_000);
});

test('cook homeownership merge appends the ACS point after the decennial series', () => {
  const cookRow = (metricId: string, referencePeriod: string, estimate: number) => ({
    metricId,
    jurisdictionId: 'county:17031',
    referencePeriod,
    estimate,
    source: 'nhgis-county-race',
    sourceUrl: 'https://www.nhgis.org/citing-nhgis',
  });
  const acsRow = (metricId: string, estimate: number) => ({
    metricId,
    jurisdictionId: 'county:17031',
    referencePeriod: '2020-2024',
    estimate,
    source: 'acs-census-api',
    sourceUrl: 'https://www.census.gov/programs-surveys/acs',
  });
  const merged = mergeDataPageIndicatorBundle(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE, [
    cookRow('nhgis-homeownership-rate-black-county', '1990', 37.1),
    cookRow('nhgis-homeownership-rate-white-county', '1990', 63.8),
    cookRow('nhgis-homeownership-rate-black-county', '2010', 41.2),
    cookRow('nhgis-homeownership-rate-white-county', '2010', 67.2),
    acsRow('acs-homeownership-rate-black-county', 41.5),
    acsRow('acs-homeownership-rate-white_nh-county', 67.2),
  ]);
  assert.deepEqual(
    merged.cookHomeownership.points.map((point) => point.period),
    ['1990', '2010', '2020-2024 (ACS)'],
  );
  const acsPoint = merged.cookHomeownership.points.at(-1);
  assert.equal(acsPoint?.values.black, 41.5);
  assert.equal(acsPoint?.values.white, 67.2);
});

test('cook homeownership merge omits the ACS point when only decennial rows are present', () => {
  const cookRow = (metricId: string, referencePeriod: string, estimate: number) => ({
    metricId,
    jurisdictionId: 'county:17031',
    referencePeriod,
    estimate,
    source: 'nhgis-county-race',
    sourceUrl: 'https://www.nhgis.org/citing-nhgis',
  });
  const merged = mergeDataPageIndicatorBundle(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE, [
    cookRow('nhgis-homeownership-rate-black-county', '1990', 37.1),
    cookRow('nhgis-homeownership-rate-white-county', '1990', 63.8),
  ]);
  assert.deepEqual(
    merged.cookHomeownership.points.map((point) => point.period),
    ['1990'],
  );
});

test('wealth ratio long arc merge overlays warehouse benchmark years verbatim', () => {
  const ratioRow = (referencePeriod: string, estimate: number): DataPageObservationRow => ({
    metricId: 'dkks-wealth-ratio-white-black-nation',
    jurisdictionId: 'nation:US',
    referencePeriod,
    estimate,
    source: 'derenoncourt-wealth-of-two-nations',
    sourceUrl: 'https://www.elloraderenoncourt.com/us-inequality-data',
  });
  const merged = mergeDataPageIndicatorBundle(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE, [
    ratioRow('1860', 56.3),
    ratioRow('2019', 6.6),
  ]);
  const longArc = merged.wealthRatioLongArc;
  if (longArc === undefined) throw new Error('merged wealthRatioLongArc missing');
  assert.deepEqual(
    longArc.points.map((point) => point.period),
    ['1860', '2019'],
  );
  assert.equal(longArc.points[1]?.values.ratio, 6.6);
});

test('wealth ratio long arc merge leaves the fixture untouched when no warehouse rows match', () => {
  const merged = mergeDataPageIndicatorBundle(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE, [
    scfRow('scf-median-wealth-black-nation', '2022', 44_900),
  ]);
  assert.equal(
    merged.wealthRatioLongArc?.points.length,
    DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.wealthRatioLongArc?.points.length,
  );
});

test('national homeownership long arc merge concatenates decennial and HVS rows in order', () => {
  const decRow = (referencePeriod: string, metricId: string, estimate: number) => ({
    metricId,
    jurisdictionId: 'nation:US',
    referencePeriod,
    estimate,
    source: 'census-historical-housing-tables',
    sourceUrl: 'https://www.census.gov/data/tables/2000/dec/coh-ownershipbyrace.html',
  });
  const hvsRow = (referencePeriod: string, metricId: string, estimate: number) => ({
    metricId,
    jurisdictionId: 'nation:US',
    referencePeriod,
    estimate,
    source: 'U.S. Census Bureau CPS/HVS Annual Statistics 2025, Table 22',
    sourceUrl: 'https://www.census.gov/housing/hvs/files/annual25/ann25t_22.xlsx',
  });
  const merged = mergeDataPageIndicatorBundle(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE, [
    decRow('1900', 'census-decennial-homeownership-black-nation', 21.7),
    decRow('1900', 'census-decennial-homeownership-white_nh-nation', 49.8),
    decRow('2000', 'census-decennial-homeownership-black-nation', 46.3),
    decRow('2000', 'census-decennial-homeownership-white_nh-nation', 72.4),
    hvsRow('2025', 'hvs-homeownership-rate-black-nation', 44.7),
    hvsRow('2025', 'hvs-homeownership-rate-white_nh-nation', 74.3),
  ]);
  const longArc = merged.nationalHomeownershipLongArc;
  if (longArc === undefined) throw new Error('merged nationalHomeownershipLongArc missing');
  assert.deepEqual(
    longArc.points.map((point) => point.period),
    ['1900', '2000', '2025'],
  );
  assert.equal(longArc.points[2]?.values.black, 44.7);
  assert.equal(longArc.points[2]?.values.white_nh, 74.3);
});

test('national homeownership long arc merge skips a decennial period missing one race side', () => {
  const decRow = (referencePeriod: string, metricId: string, estimate: number) => ({
    metricId,
    jurisdictionId: 'nation:US',
    referencePeriod,
    estimate,
    source: 'census-historical-housing-tables',
    sourceUrl: 'https://www.census.gov/data/tables/2000/dec/coh-ownershipbyrace.html',
  });
  const hvsRow = (referencePeriod: string, metricId: string, estimate: number) => ({
    metricId,
    jurisdictionId: 'nation:US',
    referencePeriod,
    estimate,
    source: 'U.S. Census Bureau CPS/HVS Annual Statistics 2025, Table 22',
    sourceUrl: 'https://www.census.gov/housing/hvs/files/annual25/ann25t_22.xlsx',
  });
  const merged = mergeDataPageIndicatorBundle(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE, [
    decRow('1900', 'census-decennial-homeownership-black-nation', 21.7),
    decRow('1900', 'census-decennial-homeownership-white_nh-nation', 49.8),
    // 1910 carries only the Black side: it must not appear with a fabricated white_nh of 0.
    decRow('1910', 'census-decennial-homeownership-black-nation', 23.3),
    hvsRow('2025', 'hvs-homeownership-rate-black-nation', 44.7),
    hvsRow('2025', 'hvs-homeownership-rate-white_nh-nation', 74.3),
  ]);
  const longArc = merged.nationalHomeownershipLongArc;
  if (longArc === undefined) throw new Error('merged nationalHomeownershipLongArc missing');
  assert.deepEqual(
    longArc.points.map((point) => point.period),
    ['1900', '2025'],
  );
});

test('cost burden merge stays pinned to the suburban Cook 2016-2020 vintage', () => {
  const chasRow = (metricId: string, referencePeriod: string, estimate: number) => ({
    metricId,
    jurisdictionId: 'county:17031',
    referencePeriod,
    estimate,
    source: 'hud-chas',
    sourceUrl: 'https://www.huduser.gov/portal/datasets/cp.html',
  });
  const merged = mergeDataPageIndicatorBundle(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE, [
    chasRow('hud-chas-cost-burden-black-county', '2016-2020', 44.6),
    chasRow('hud-chas-cost-burden-white-county', '2016-2020', 31.3),
    chasRow('hud-chas-cost-burden-black-county', '2017-2021', 55.5),
    chasRow('hud-chas-cost-burden-white-county', '2017-2021', 26),
  ]);
  assert.equal(merged.costBurdenComparison.primary.value, 44.6);
  assert.equal(merged.costBurdenComparison.comparison.value, 31.3);
  assert.equal(merged.costBurdenComparison.referencePeriod, '2016 to 2020 ACS');
});

const nationRow = (
  metricId: string,
  referencePeriod: string,
  estimate: number,
): DataPageObservationRow => ({
  metricId,
  jurisdictionId: 'nation:US',
  referencePeriod,
  estimate,
  source: 'test-source',
  sourceUrl: 'https://example.test/source',
});

test('the fixture carries none of the warehouse-only series', () => {
  const bundle = DATA_PAGE_INDICATOR_FIXTURE_BUNDLE;
  for (const key of [
    'imprisonmentRatesTrend',
    'jailRatesTrend',
    'prisonAdmissionsShare',
    'lifeExpectancy',
    'infantMortality',
    'unemploymentRates',
    'povertyRates',
    'medianHouseholdIncome',
    'presidentialTurnout',
    'southernRegistration',
  ] as const) {
    assert.equal(bundle[key], undefined, key);
  }
});

test('imprisonment merge ignores 2010 to 2012 rows, which sit on a different population base', () => {
  const merged = mergeDataPageIndicatorBundle(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE, [
    nationRow('bjs-imprisonment-rate-black-nation', '2012', 2_000),
    nationRow('bjs-imprisonment-rate-white-nation', '2012', 400),
    nationRow('bjs-imprisonment-rate-hispanic-nation', '2012', 700),
    nationRow('bjs-imprisonment-rate-black-nation', '2013', 1_818),
    nationRow('bjs-imprisonment-rate-white-nation', '2013', 295),
    nationRow('bjs-imprisonment-rate-hispanic-nation', '2013', 600),
    nationRow('bjs-imprisonment-rate-black-nation', '2023', 1_218),
    nationRow('bjs-imprisonment-rate-white-nation', '2023', 231),
  ]);
  assert.equal(merged.imprisonmentComparison.referencePeriod, '2023');
  assert.equal(merged.imprisonmentComparison.ratioValue, 5.3);
  const trend = merged.imprisonmentRatesTrend;
  if (trend === undefined) throw new Error('imprisonmentRatesTrend missing');
  assert.deepEqual(
    trend.points.map((point) => point.period),
    ['2013', '2023'],
  );
  assert.deepEqual(
    trend.series.map((def) => def.id),
    ['black', 'white', 'hispanic'],
  );
  // 2023 has no Hispanic row: the value is absent, not zero.
  assert.equal(trend.points[1]?.values.hispanic, undefined);
});

test('a series with fewer than two lines of rows is not built', () => {
  const merged = mergeDataPageIndicatorBundle(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE, [
    nationRow('nchs-life-expectancy-birth-black-nation', '2021', 70.8),
  ]);
  assert.equal(merged.lifeExpectancy, undefined);
});

test('admissions share leaves an empty point for every year the report does not print', () => {
  const merged = mergeDataPageIndicatorBundle(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE, [
    nationRow('bjs-admissions-share-black-nation', '1950', 30),
    nationRow('bjs-admissions-share-black-nation', '1953', 31),
    nationRow('bjs-admissions-share-black-nation', '1960', 33),
  ]);
  const share = merged.prisonAdmissionsShare;
  if (share === undefined) throw new Error('prisonAdmissionsShare missing');
  assert.equal(share.points.length, 11);
  assert.deepEqual(share.points[1]?.values, {});
  assert.equal(share.points[3]?.values.black, 31);
  assert.equal(share.points.at(-1)?.period, '1960');
});

test('Southern registration pairs each state’s two rows and orders states by the before value', () => {
  const stateRow = (fips: string, referencePeriod: string, estimate: number) => ({
    ...nationRow('usccr-black-registration-rate-state', referencePeriod, estimate),
    jurisdictionId: `state:${fips}`,
  });
  const merged = mergeDataPageIndicatorBundle(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE, [
    stateRow('28', '1967', 59.8),
    stateRow('28', '1964', 6.7),
    stateRow('13', '1962', 26.7),
    stateRow('13', '1967', 52.6),
    // Three rows: left out rather than guessed at.
    stateRow('01', '1962', 13.7),
    stateRow('01', '1964', 23),
    stateRow('01', '1967', 51.2),
  ]);
  const south = merged.southernRegistration;
  if (south === undefined) throw new Error('southernRegistration missing');
  assert.deepEqual(
    south.points.map((point) => point.period),
    ['Mississippi', 'Georgia'],
  );
  assert.deepEqual(south.points[0]?.values, { before: 6.7, after: 59.8 });
  assert.equal(south.geographyLabel, 'Ten Southern states');
});

test('mortgage denial stays national CFPB Table 4A when merged or on partial rows', () => {
  const national = mergeDataPageIndicatorBundle(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE, [
    nationRow('cfpb-hmda-denial-rate-black-nation', '2023', 17.1),
    nationRow('cfpb-hmda-denial-rate-white-nh-nation', '2023', 6.8),
  ]);
  assert.equal(national.hmdaDenialRates.geographyLabel, 'United States');
  assert.equal(
    national.hmdaDenialRates.title,
    'Mortgage denial rate by applicant race, United States',
  );
  assert.deepEqual(national.hmdaDenialRates.points, [
    { period: '2023', values: { black: 17.1, white: 6.8 } },
  ]);
  // Only one group nationally: never swaps D-11 back to Cook County; keeps the national fixture.
  const half = mergeDataPageIndicatorBundle(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE, [
    nationRow('cfpb-hmda-denial-rate-black-nation', '2023', 17.1),
  ]);
  assert.equal(half.hmdaDenialRates.geographyLabel, 'United States');
  assert.equal(half.hmdaDenialRates.points.at(-1)?.values.black, 17.1);
});

test('a warehouse row that names its source by a slug is cited under the table’s own name', () => {
  const a1 =
    'https://www2.census.gov/programs-surveys/cps/tables/time-series/voting-historical-time-series/a1.xlsx';
  const merged = mergeDataPageIndicatorBundle(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE, [
    {
      ...nationRow('cps-a1-turnout-black-nation', '2020', 62.6),
      source: 'us-census-cps',
      sourceUrl: a1,
    },
    {
      ...nationRow('cps-a1-turnout-white-nation', '2020', 70.9),
      source: 'us-census-cps',
      sourceUrl: a1,
    },
  ]);
  assert.deepEqual(merged.presidentialTurnout?.sources, [
    {
      label: 'U.S. Census Bureau, Voting and Registration Historical Time Series, Table A-1',
      url: a1,
    },
  ]);

  // The 2024 point is read from that election's own table, and is cited to it by name.
  const table4b = 'https://www2.census.gov/programs-surveys/cps/tables/p20/587/vote04b_2024.xlsx';
  const with2024 = mergeDataPageIndicatorBundle(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE, [
    { ...nationRow('cps-a1-turnout-black-nation', '2020', 62.6), sourceUrl: a1 },
    { ...nationRow('cps-a1-turnout-white-nation', '2020', 70.9), sourceUrl: a1 },
    { ...nationRow('cps-a1-turnout-black-nation', '2024', 59.6), sourceUrl: table4b },
    { ...nationRow('cps-a1-turnout-white-nation', '2024', 70.5), sourceUrl: table4b },
  ]);
  assert.deepEqual(
    with2024.presidentialTurnout?.sources.map((source) => source.label),
    [
      'U.S. Census Bureau, Voting and Registration Historical Time Series, Table A-1',
      'U.S. Census Bureau, Voting and Registration in the Election of November 2024, Table 4b',
    ],
  );
});

test('turnout starts in 1980, where the citizen columns by race start', () => {
  const merged = mergeDataPageIndicatorBundle(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE, [
    // Stored from the all-adults column, a different base from the citizen rows after it.
    nationRow('cps-a1-turnout-black-nation', '1964', 58.5),
    nationRow('cps-a1-turnout-black-nation', '1980', 53.9),
    nationRow('cps-a1-turnout-white-nation', '1980', 66.2),
    nationRow('cps-a1-turnout-black-nation', '2020', 62.6),
    nationRow('cps-a1-turnout-white-nation', '2020', 70.9),
  ]);
  assert.deepEqual(
    merged.presidentialTurnout?.points.map((point) => point.period),
    ['1980', '2020'],
  );
});

test('fixture bundle includes D-27 through D-31 primary national indicators with valid sources', () => {
  const added = [
    DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.maternalMortality,
    DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.blackFarmOperators,
    DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.highSchoolCompletion,
    DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.bachelorsAttainment,
    DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.blackMembersOfCongress,
  ];
  for (const series of added) {
    assert.ok(series !== undefined, 'expected new indicator series on fixture bundle');
    assert.ok(series.points.length >= 6, `${series.id} has longitudinal points`);
    assert.ok(series.sources.length >= 1, `${series.id} cites at least one source`);
    for (const source of series.sources) {
      assert.match(source.url, /\.gov\//, `${series.id} cites primary .gov source`);
    }
    assert.ok(!/[\u2013\u2014]/.test(series.title), `${series.id} title omits dashes`);
    assert.ok(!/[\u2013\u2014]/.test(series.caption), `${series.id} caption omits dashes`);
  }
  assert.equal(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.maternalMortality?.points[0]?.period, '2018');
  assert.equal(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.blackFarmOperators?.points[0]?.period, '1900');
  assert.equal(
    DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.highSchoolCompletion?.points.at(-1)?.period,
    '2023',
  );
  assert.equal(
    DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.bachelorsAttainment?.points.at(-1)?.period,
    '2023',
  );
  assert.equal(
    DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.blackMembersOfCongress?.points[0]?.period,
    '1869',
  );
});

test('mergeDataPageIndicatorBundle excludes unverified legacy 1910/1920 decennial homeownership rows', () => {
  const merged = mergeDataPageIndicatorBundle(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE, [
    nationRow('census-decennial-homeownership-black-nation', '1900', 21.7),
    nationRow('census-decennial-homeownership-white_nh-nation', '1900', 49.8),
    nationRow('census-decennial-homeownership-black-nation', '1910', 24.1),
    nationRow('census-decennial-homeownership-white_nh-nation', '1910', 48.4),
    nationRow('census-decennial-homeownership-black-nation', '1920', 23.0),
    nationRow('census-decennial-homeownership-white_nh-nation', '1920', 48.2),
    nationRow('census-decennial-homeownership-black-nation', '2000', 46.3),
    nationRow('census-decennial-homeownership-white_nh-nation', '2000', 72.4),
    nationRow('hvs-homeownership-rate-black-nation', '2025', 44.7),
    nationRow('hvs-homeownership-rate-white_nh-nation', '2025', 74.3),
  ]);
  const periods = merged.nationalHomeownershipLongArc?.points.map((p) => p.period) ?? [];
  assert.deepEqual(periods, ['1900', '2000', '2025']);
});
