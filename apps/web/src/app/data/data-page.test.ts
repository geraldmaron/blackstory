/**
 * `/data` wiring: the ledger room owns census, Lives, and indicator figures.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  DATA_INTRO,
  DATA_PAGE_DESCRIPTION,
  DATA_PAGE_SECTIONS,
  DATA_READING_LINKS,
  DATA_READING_RULES,
  DATA_SECTION_COPY,
  DATA_SOURCE_LIBRARY_HANDOFF,
} from './data-copy';
import {
  DATA_PAGE_INDICATOR_FIXTURE_BUNDLE,
  WAREHOUSE_SERIES_CAPTIONS,
} from '@repo/domain/statistics/data-page-series';

const here = dirname(fileURLToPath(import.meta.url));
const pageSource = readFileSync(join(here, 'page.tsx'), 'utf8');
const sectionsSource = readFileSync(join(here, 'DataSections.tsx'), 'utf8');
const copySource = readFileSync(join(here, 'data-copy.ts'), 'utf8');
const loaderSource = readFileSync(join(here, 'load-data-page-model.ts'), 'utf8');

const allCopy = [
  DATA_PAGE_DESCRIPTION,
  DATA_INTRO.lede,
  ...DATA_READING_RULES.flatMap((rule) => [rule.title, rule.body]),
  ...DATA_READING_LINKS.map((link) => link.label),
  DATA_SOURCE_LIBRARY_HANDOFF.label,
  ...Object.values(DATA_SECTION_COPY).flatMap((section) => [section.title, section.lede]),
  ...DATA_PAGE_SECTIONS.map((section) => section.label),
];

test('data index is the ledger room, not a redirect into a merged hub', () => {
  assert.match(pageSource, /loadDataPageModel/);
  assert.doesNotMatch(pageSource, /loadLivesAreaBundle/);
  assert.match(pageSource, /<DataSections/);
  assert.doesNotMatch(pageSource, /how-it-works/);
  assert.doesNotMatch(pageSource, /SectionFocus/);
  assert.match(loaderSource, /export async function loadDataPageModel/);
});

test('data and each figure page are night documents with their own main and no light', () => {
  const figureSource = readFileSync(join(here, '[figure]', 'page.tsx'), 'utf8');
  for (const source of [pageSource, figureSource]) {
    assert.match(source, /className="bs-surface bs-surface--obsidian"/);
    assert.match(source, /bs-opener/);
    assert.match(source, /bs-folio/);
    assert.doesNotMatch(
      source,
      /PageFrame|TrustMast|TrustSheet|PageHeader|reading-page\.css|ds-night-glass/,
    );
  }
  assert.doesNotMatch(sectionsSource, /TrustSheet|buttonClassName/);
  assert.match(figureSource, /<h1 className="bs-opener__title">\{data\.title\}<\/h1>/);
});

test('the lead count is a numeral that names what it counts and the year, with the census year and the series date', () => {
  assert.match(pageSource, /className="bs-opener__meta"/);
  assert.match(pageSource, /latest\.raceCategoryLabel\} \(\{latest\.decade\}\)/);
  assert.match(pageSource, /Census through \{model\.populationThrough\}/);
  assert.match(pageSource, /Series as of \{model\.indicatorsAsOf\}/);
  assert.doesNotMatch(pageSource, /crumb/);
});

test('the rules stand as facts: no section opener describes the page', () => {
  assert.equal(DATA_SECTION_COPY.reading.lede, '');
  for (const value of allCopy) assert.doesNotMatch(value, /rules hold for every figure/i);
});

test('lives is an immersive room; Data Act II is a compact door into it', () => {
  const livesIndex = readFileSync(join(here, '../lives/page.tsx'), 'utf8');
  const livesRegion = readFileSync(join(here, '../lives/[region]/page.tsx'), 'utf8');
  const livesExplorer = readFileSync(join(here, '../lives/explorer/page.tsx'), 'utf8');
  assert.match(livesIndex, /LivesMilestoneExperience/);
  assert.doesNotMatch(livesIndex, /permanentRedirect/);
  assert.match(livesRegion, /permanentRedirect/);
  assert.match(livesExplorer, /LivesTimeline/);
  assert.match(sectionsSource, /Open Lives/);
  assert.doesNotMatch(sectionsSource, /LivesAreaNav/);
});

test('legacy \\?s=lives on /data rewrites to the hash deep link', () => {
  assert.match(pageSource, /firstValue\(raw\.s\)/);
  assert.match(pageSource, /buildLivesHref/);
});

test('data sections place registry figures, each with its own view', () => {
  assert.match(sectionsSource, /<Figure\s+id=\{id\}\s+views=\{views\}/);
  assert.match(pageSource, /views=\{parseFigureViews\(raw\.view\)\}/);
  assert.match(sectionsSource, /href="\/lives"/);
  assert.match(sectionsSource, /id="counted"/);
  assert.match(sectionsSource, /id="lives"/);
  assert.match(sectionsSource, /id="gaps"/);
  assert.doesNotMatch(sectionsSource, /UtilityCard|ds-data-edition/);
});

test('data page keeps a deep-linkable anchor for every section, under a plain heading', () => {
  for (const section of DATA_PAGE_SECTIONS) {
    assert.match(sectionsSource, new RegExp(`id="${section.id}"`));
  }
  assert.match(sectionsSource, /<SectionHeading/);
  assert.doesNotMatch(sectionsSource, /DataPageNav|RoomStats|ds-doc-section__plate/);
});

test('reading rules and section heads carry no icon plates or kickers', () => {
  assert.doesNotMatch(sectionsSource, /DestinationIcon|ds-kicker|kicker/);
});

test('data user-facing copy does not leak internal vocabulary', () => {
  for (const value of allCopy) {
    assert.doesNotMatch(value, /Phase 1|warehouse|fixture-backed/i);
  }
  for (const source of [copySource, pageSource, sectionsSource]) {
    assert.doesNotMatch(source, /Phase 1|warehouse|fixture-backed/i);
  }
  assert.doesNotMatch(sectionsSource, /href="\/explore"|href="\/records"/);
  assert.doesNotMatch(sectionsSource, /Mosaic credits|ATMOSPHERE_ATTRIBUTION|mosaic-credits/);
});

test('data user-facing copy avoids em dashes', () => {
  for (const value of allCopy) {
    assert.doesNotMatch(value, /—/);
  }
  assert.doesNotMatch(copySource, /—/);
});

test('the reading rules are not numbered: they hold at once', () => {
  assert.doesNotMatch(sectionsSource, /DATA_READING_RULES\.map\([\s\S]{0,400}index \+ 1/);
});

test('data reading section links to the source library room', () => {
  assert.equal(DATA_SOURCE_LIBRARY_HANDOFF.href, '/sources');
  assert.match(sectionsSource, /href=\{DATA_SOURCE_LIBRARY_HANDOFF\.href\}/);
  assert.equal(DATA_SOURCE_LIBRARY_HANDOFF.label, 'Where these figures come from');
});

test('the indicator fixture captions the figures print verbatim keep the same voice', () => {
  const bundle = DATA_PAGE_INDICATOR_FIXTURE_BUNDLE;
  const series = [
    bundle.wealthComparison,
    bundle.wealthTrend,
    bundle.wealthRatioLongArc,
    bundle.imprisonmentComparison,
    bundle.cookHomeownership,
    bundle.nationalHomeownershipLongArc,
    bundle.hmdaDenialRates,
    bundle.federalDrugSentences,
    bundle.costBurdenComparison,
    bundle.imprisonmentRatesTrend,
    bundle.jailRatesTrend,
    bundle.prisonAdmissionsShare,
    bundle.lifeExpectancy,
    bundle.infantMortality,
    bundle.unemploymentRates,
    bundle.povertyRates,
    bundle.medianHouseholdIncome,
    bundle.presidentialTurnout,
    bundle.southernRegistration,
    bundle.maternalMortality,
    bundle.blackFarmOperators,
    bundle.highSchoolCompletion,
    bundle.bachelorsAttainment,
    bundle.blackMembersOfCongress,
  ].filter((entry): entry is NonNullable<typeof entry> => entry !== undefined);
  for (const entry of series) {
    const strings = [
      entry.title,
      entry.caption,
      entry.geographyLabel,
      'referencePeriod' in entry ? entry.referencePeriod : '',
      'ratioLabel' in entry ? (entry.ratioLabel ?? '') : '',
    ];
    for (const value of strings) {
      assert.doesNotMatch(value, /—|–/, `${entry.id}: dashes belong to the voice rule`);
      assert.doesNotMatch(
        value,
        /Phase 1|warehouse|fixture-backed/i,
        `${entry.id}: internal vocabulary`,
      );
    }
  }
  for (const [key, caption] of Object.entries(WAREHOUSE_SERIES_CAPTIONS)) {
    assert.doesNotMatch(caption, /—|–/, `${key}: dashes belong to the voice rule`);
    assert.doesNotMatch(
      caption,
      /Phase 1|warehouse|fixture-backed/i,
      `${key}: internal vocabulary`,
    );
  }
});

test('figure findings compare the values instead of restating them', async () => {
  const { deltaTrendReading } = await import('../../components/data/figures/census');
  const { gapTrendReading, seriesData } = await import('../../components/data/figures/indicators');

  const delta = (label: string, change: number) => ({ label, change });
  assert.equal(
    deltaTrendReading([
      delta('Black population, 1990 to 2000', 4_975_063),
      delta('Black population, 2000 to 2010', 4_429_694),
      delta('Black population, 2010 to 2020', 1_942_094),
    ]),
    'Growth slowed each decade since 1990',
  );
  // Mixed movement has no single finding; the figure falls back to the latest value.
  assert.equal(
    deltaTrendReading([delta('A, 1990 to 2000', 5), delta('B', 9), delta('C', 2)]),
    undefined,
  );

  const { FIGURES } = await import('../../components/data/figures/registry');
  const lines = (
    unit: 'percent' | 'usd',
    points: readonly (readonly [string, number?, number?])[],
  ) =>
    seriesData({
      id: 't',
      title: '',
      caption: '',
      geographyLabel: 'United States',
      unit,
      yAxisLabel: '',
      sources: [],
      series: [
        { id: 'black', label: 'Black', fill: '' },
        { id: 'white_nh', label: 'White non-Hispanic', fill: '' },
      ],
      points: points.map(([period, black, white_nh]) => ({
        period,
        values: {
          ...(black === undefined ? {} : { black }),
          ...(white_nh === undefined ? {} : { white_nh }),
        },
      })),
    })!;
  // The span is the first and last period that print both lines; a multiple is one over the other.
  assert.equal(
    FIGURES['D-22'].fromRows(
      lines('percent', [
        ['1959', 55.1],
        ['1973', 31.4, 7.5],
        ['2024', 18.4, 7.6],
      ]),
    ).headline,
    'The Black poverty rate was 2.4 times the White non-Hispanic rate in 2024 and 4.2 times in 1973',
  );
  assert.equal(
    FIGURES['D-12'].fromRows(
      lines('percent', [
        ['1900', 20.5, 46.3],
        ['2024', 45.4, 74],
      ]),
    ).headline,
    'The homeownership gap was 25.8 points in 1900 and 28.6 points in 2024',
  );
  assert.equal(
    FIGURES['D-23'].fromRows(
      lines('usd', [
        ['1972', 40_000, 70_000],
        ['2024', 56_020, 92_530],
      ]),
    ).headline,
    'For each dollar of White non-Hispanic household income, Black households had 57 cents in 1972 and 61 cents in 2024',
  );
  assert.equal(
    FIGURES['D-24'].fromRows(
      lines('percent', [
        ['1980', 53.9, 62.8],
        ['2012', 66.6, 64.1],
        ['2020', 62.6, 70.9],
      ]),
    ).headline,
    'Black turnout was 8.9 points below White non-Hispanic turnout in 1980 and 8.3 points below in 2020; it was higher in 2012',
  );
  // One period gives no span, so the figure falls back to the latest values.
  assert.match(
    FIGURES['D-21'].fromRows(lines('percent', [['2024', 6, 3.6]])).headline,
    /^In 2024: /,
  );

  const trend = seriesData(DATA_PAGE_INDICATOR_FIXTURE_BUNDLE.wealthTrend);
  if (trend && trend.rows.length > 1) {
    assert.match(gapTrendReading(trend) ?? '', /^The gap has (widened|narrowed) in dollars since /);
  }
});
