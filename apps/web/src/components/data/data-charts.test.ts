/**
 * SSR markup smoke tests for the `/data` plain drawings and the registry figures built on them:
 * key labels present, the table carrying what the drawing shows, and nothing to draw meaning no
 * figure at all, never a fabricated zero.
 */
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { test } from 'node:test';
import type { NationalPopulationTimelineRow } from '@repo/domain/statistics/public-data-summaries';
import { formatSharePct } from './chart-utils';
import { PopulationByDecadeChart } from './PopulationByDecadeChart';
import { RacePairComparisonChart } from './RacePairComparisonChart';
import { GapMagnitudeSight } from './GapMagnitudeSight';
import { GroupedBarIndicatorChart } from './GroupedBarIndicatorChart';
import { StatePopulationShiftChart, stateShiftRows } from './StatePopulationShiftChart';
import { D03 } from './figures/census';
import { pairData, seriesData } from './figures/indicators';
import { FIGURES } from './figures/registry';
import { TrendLineChart } from './TrendLineChart';
import {
  DATA_PAGE_INDICATOR_FIXTURE_BUNDLE,
  mergeDataPageIndicatorBundle,
  type DataPageGroupedBarSeries,
} from '@repo/domain/statistics/data-page-series';

function timelineRow(
  partial: Partial<NationalPopulationTimelineRow> &
    Pick<NationalPopulationTimelineRow, 'decade' | 'year' | 'totalPopulation' | 'blackPopulation'>,
): NationalPopulationTimelineRow {
  return {
    freeBlackPopulation: null,
    enslavedBlackPopulation: null,
    blackShareOfTotalPct: (partial.blackPopulation / partial.totalPopulation) * 100,
    raceCategoryLabel: 'Black',
    nationalSource: 'twps0056',
    sourceId: 'us-census-historical-race-1790-1990',
    sourceUrl: 'https://www.census.gov/library/working-papers/2002/demo/POP-twps0056.html',
    opensDefinitionBoundary: partial.decade === '2000',
    southernUndercountCaveat: partial.decade === '1870',
    hasFreeEnslavedSplit: partial.freeBlackPopulation != null,
    ...partial,
  };
}

const SAMPLE_TIMELINE: readonly NationalPopulationTimelineRow[] = [
  timelineRow({
    decade: '1790',
    year: 1790,
    totalPopulation: 3929214,
    blackPopulation: 757208,
    freeBlackPopulation: 59527,
    enslavedBlackPopulation: 697681,
    raceCategoryLabel: 'Enslaved persons and free colored persons',
  }),
  timelineRow({
    decade: '2000',
    year: 2000,
    totalPopulation: 281421906,
    blackPopulation: 34658190,
    raceCategoryLabel: 'Black or African American alone',
  }),
  timelineRow({
    decade: '2010',
    year: 2010,
    totalPopulation: 308745538,
    blackPopulation: 38929259,
  }),
  timelineRow({
    decade: '2020',
    year: 2020,
    totalPopulation: 331449281,
    blackPopulation: 41104607,
  }),
];

const SAMPLE_SOURCES = [
  {
    label: 'U.S. Census Bureau, Working Paper 56',
    url: 'https://www.census.gov/library/working-papers/2002/demo/POP-twps0056.html',
  },
] as const;

const numbers = (table: { readonly rows: readonly (readonly { readonly text: string }[])[] }) =>
  table.rows.map((row) => row.map((cell) => cell.text).join(' | ')).join('\n');

test('the population drawing shows the 1790 to 2020 span and the 2000 boundary; D-03 carries the table and source', () => {
  const html = renderToStaticMarkup(
    createElement(PopulationByDecadeChart, { rows: SAMPLE_TIMELINE }),
  );
  assert.match(html, /1790/);
  assert.match(html, /2020/);
  assert.match(html, /Black alone/); // 2000 definition-boundary marker
  const figure = D03.fromRows({ rows: SAMPLE_TIMELINE, sources: SAMPLE_SOURCES });
  assert.equal(figure.title, 'Black population at each census, 1790 to 2020');
  assert.match(numbers(figure.table), /59,527/); // free count in the table
  assert.match(figure.sources[0]!.label, /U\.S\. Census Bureau/);
  assert.equal(figure.headline, 'From 757,208 Black people in 1790 to 41.1 million in 2020');
});

test('PopulationByDecadeChart keeps enslaved, free, and post-1860 total as distinct series', () => {
  const html = renderToStaticMarkup(
    createElement(PopulationByDecadeChart, { rows: SAMPLE_TIMELINE }),
  );
  // The key never conflates enslaved with the Black total under one swatch.
  assert.doesNotMatch(html, /Enslaved \/ Black total/);
  assert.match(html, /Enslaved, to \d{4}</);
  assert.match(html, />Free</);
  // Enslaved is the mid tone, free is hatched, and the total from 1870 is ink. The enslaved tone is
  // drawn once per split decade and never continues past emancipation.
  const split = SAMPLE_TIMELINE.filter((row) => row.enslavedBlackPopulation !== null).length;
  const totals = SAMPLE_TIMELINE.length - split;
  assert.equal((html.match(/class="ds-fig-bar" data-tone="mid"/g) ?? []).length, split);
  assert.equal(
    (html.match(/class="ds-fig-bar" data-tone="lo" data-hatched="true"/g) ?? []).length,
    split,
  );
  assert.equal((html.match(/class="ds-fig-bar" data-tone="hi"/g) ?? []).length, totals);
  // Copper is not a series color.
  assert.doesNotMatch(html, /--ds-viz-2|accent/);
});

test('a census with no free and enslaved split says "no data" in Numbers, never a zero or a dash', () => {
  const table = numbers(D03.fromRows({ rows: SAMPLE_TIMELINE, sources: SAMPLE_SOURCES }).table);
  // 2000, 2010, and 2020 rows carry no free/enslaved split (post-1860 total only).
  assert.match(table, /2000 \| 34,658,190 \| no data \| no data/);
  assert.doesNotMatch(table, /—/);
});

test('a figure with no rows is no figure', async () => {
  assert.equal(
    seriesData({ ...DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.hmdaDenialRates, series: [] }),
    undefined,
  );
  assert.equal(seriesData(undefined), undefined);
  const empty = { ...DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.wealthComparison };
  assert.equal(
    pairData(
      {
        ...empty,
        primary: { ...empty.primary, value: 0 },
        comparison: { ...empty.comparison, value: 0 },
      },
      'pair',
    ),
    undefined,
  );
  // The unit drawing needs a stated multiple; a difference in points is not one.
  assert.equal(
    pairData(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.costBurdenComparison, 'ratio'),
    undefined,
  );
});

test('formatSharePct returns N/A instead of an em dash when total population is zero', () => {
  assert.equal(formatSharePct(0, 0), 'N/A');
  assert.doesNotMatch(formatSharePct(0, 0), /—/);
});

test('StatePopulationShiftChart labels Puerto Rico instead of State 72', () => {
  const html = renderToStaticMarkup(
    createElement(StatePopulationShiftChart, {
      fromDecade: '2010',
      toDecade: '2020',
      rows: stateShiftRows(
        [
          {
            stateFips: '72',
            blackAbsoluteChange: -12_000,
            shareChangePp: -0.3,
            blackPopulationTo: 900_000,
          },
        ],
        { '72': 'Puerto Rico' },
      ),
    }),
  );
  assert.match(html, /Puerto Rico/);
  assert.doesNotMatch(html, /State 72/);
});

test('the wealth pair draws both values, and its figure links the chapter behind the number', () => {
  const series = DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.wealthComparison;
  const html = renderToStaticMarkup(createElement(RacePairComparisonChart, { series }));
  assert.match(html, /\$36,420/);
  assert.match(html, /\$332,120/);
  const figure = FIGURES['D-07'].fromRows(pairData(series, 'pair')!);
  assert.match(figure.title, /Median family net worth/);
  assert.equal(figure.chapterHref, '/stories/the-gap-that-never-closed');
  assert.equal(figure.limits, series.caption);
});

test('GroupedBarIndicatorChart renders NHGIS homeownership decades', () => {
  const series = DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.cookHomeownership;
  const html = renderToStaticMarkup(createElement(GroupedBarIndicatorChart, { series }));
  assert.match(html, /Homeownership by householder race/);
  assert.match(html, /1990/);
  assert.match(html, /2010/);
  assert.match(html, /37\.1%/);
  assert.match(html, /Black householder/);
});

test('TrendLineChart renders the DKKS wealth ratio benchmark years back to 1860', () => {
  const series = DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.wealthRatioLongArc;
  if (series === undefined) throw new Error('wealthRatioLongArc fixture missing');
  const html = renderToStaticMarkup(createElement(TrendLineChart, { series }));
  assert.match(html, /White-to-Black per-capita wealth ratio/);
  assert.match(html, /1860/);
  assert.match(html, /2019/);
  const table = numbers(FIGURES['D-09'].fromRows(seriesData(series)!).table);
  assert.match(table, /2019 \| 6\.6×/);
  assert.doesNotMatch(table, /1929/); // no white-side estimate that year: point is skipped
});

test('TrendLineChart renders the national homeownership long arc with two named series', () => {
  const series = DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.nationalHomeownershipLongArc;
  if (series === undefined) throw new Error('nationalHomeownershipLongArc fixture missing');
  const html = renderToStaticMarkup(createElement(TrendLineChart, { series }));
  assert.match(html, /Homeownership by householder race, United States/);
  assert.match(html, /Black householder/);
  assert.match(html, /White \/ White non-Hispanic householder/);
  assert.match(html, /1900/);
  assert.match(html, /2025/);
});

test('a series that ends or starts late is not hatched there; a hole inside a line is, once', () => {
  const base = DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.cookHomeownership;
  const series = {
    ...base,
    series: [
      { id: 'a', label: 'Early', fill: 'var(--ds-viz-1)' },
      { id: 'b', label: 'Late', fill: 'var(--ds-viz-2)' },
    ],
    points: [
      { period: '1990', values: { a: 10 } },
      { period: '1991', values: { a: 11 } },
      { period: '1992', values: {} },
      { period: '1993', values: {} },
      { period: '1994', values: { a: 14, b: 20 } },
      { period: '1995', values: { b: 21 } },
    ],
  };
  const html = renderToStaticMarkup(createElement(TrendLineChart, { series }));
  // Early's hole (1992 and 1993) is one span; Late's absence before 1994 is not marked.
  assert.equal((html.match(/ds-fig-band"/g) ?? []).length, 1);
  assert.equal((html.match(/Not published<\/span>/g) ?? []).length >= 1, true);
});

test('the new national figures draw from merged rows: D-18 names unpublished years, D-25 reads per state', () => {
  const row = (
    metricId: string,
    referencePeriod: string,
    estimate: number,
    jurisdictionId = 'nation:US',
  ) => ({
    metricId,
    jurisdictionId,
    referencePeriod,
    estimate,
    source: 'test',
    sourceUrl: 'https://example.test/s',
  });
  const merged = mergeDataPageIndicatorBundle(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE, [
    row('bjs-admissions-share-black-nation', '1950', 30),
    row('bjs-admissions-share-black-nation', '1953', 31),
    row('usccr-black-registration-rate-state', '1964', 6.7, 'state:28'),
    row('usccr-black-registration-rate-state', '1967', 59.8, 'state:28'),
  ]);
  const admissions = FIGURES['D-18'].fromRows(seriesData(merged.prisonAdmissionsShare)!);
  const table = numbers(admissions.table);
  assert.match(table, /1951 \| no data/);
  assert.match(table, /1953 \| 31\.0%/);
  const south = FIGURES['D-25'].fromRows(seriesData(merged.southernRegistration)!);
  assert.match(numbers(south.table), /Mississippi \| 6\.7% \| 59\.8%/);
  // Without rows the fixture has no series, so nothing is drawn.
  assert.equal(seriesData(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.lifeExpectancy), undefined);
});

test('a short annual rate chart keeps its last two year labels apart and its end labels to the number', () => {
  const series: DataPageGroupedBarSeries = {
    id: 'rates',
    title: 'Jail rates',
    caption: '',
    geographyLabel: 'United States',
    unit: 'per_100k',
    yAxisLabel: 'Held in jail per 100,000 residents',
    sources: [],
    series: [
      { id: 'black', label: 'Black', fill: 'var(--ds-viz-1)' },
      { id: 'white', label: 'White', fill: 'var(--ds-viz-2)' },
    ],
    points: Array.from({ length: 10 }, (_, index) => ({
      period: String(2015 + index),
      values: { black: 566, white: 149 },
    })),
  };
  const html = renderToStaticMarkup(createElement(TrendLineChart, { series }));
  const ticks = [...html.matchAll(/ds-plot__xtick[^>]*>(\d{4})</g)].map((m) => m[1]);
  assert.equal(ticks.at(-1), '2024');
  assert.equal(ticks.includes('2023'), false);
  assert.match(html, /ds-end-label__value">566</);
});

test('GapMagnitudeSight aria-label orders the larger group first on both wealth and imprisonment', () => {
  const wealthHtml = renderToStaticMarkup(
    createElement(GapMagnitudeSight, {
      series: DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.wealthComparison,
    }),
  );
  assert.match(wealthHtml, /White non-Hispanic families to Black non-Hispanic families: 9\.1 to 1/);

  const prisonHtml = renderToStaticMarkup(
    createElement(GapMagnitudeSight, {
      series: DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.imprisonmentComparison,
    }),
  );
  assert.match(prisonHtml, /Black adults to White adults: 5\.3 to 1/);
});

test('D-09, D-11, D-16, D-27, and D-28 headlines preserve standalone qualifiers and definition breaks', () => {
  const d09 = FIGURES['D-09'].fromRows(
    seriesData(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.wealthRatioLongArc)!,
  );
  assert.match(d09.headline, /non-Black pre-1950/);
  assert.match(d09.headline, /lowest measured benchmark/);

  const d11 = FIGURES['D-11'].fromRows(
    seriesData(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.hmdaDenialRates)!,
  );
  assert.match(
    d11.headline,
    /^Unadjusted home-purchase mortgage denial rates for Black applicants were/,
  );
  assert.doesNotMatch(d11.headline, /^Lenders denied/);

  const d16 = FIGURES['D-16'].fromRows(
    seriesData(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.federalDrugSentences)!,
  );
  assert.match(d16.headline, /unadjusted for drug weight/);

  const d27 = FIGURES['D-27'].fromRows(
    seriesData(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.maternalMortality)!,
  );
  assert.match(d27.headline, /^Black maternal mortality was/);
  assert.doesNotMatch(d27.headline, /^Black mothers died/);

  const d28 = FIGURES['D-28'].fromRows(
    seriesData(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.blackFarmOperators)!,
  );
  assert.match(d28.headline, /1920.*1997.*41,807 Black-alone producers in 2022/);

  // D-12 switches from decennial (1900-2000) to annual (2003-2025): 2000->2003 must NOT hatch as "Not published".
  const d12Html = renderToStaticMarkup(
    createElement(TrendLineChart, {
      series: DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.nationalHomeownershipLongArc!,
    }),
  );
  assert.doesNotMatch(d12Html, /Not published/);
});
