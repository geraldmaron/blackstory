/**
 * The measured-gap figures, `D-06` to `D-25`: wealth, housing, justice, health, work and the vote as
 * each agency published them. All read the one indicator bundle. A series' own caption is its limits, printed verbatim.
 */
import React, { cache } from 'react';
import type {
  DataPageGroupedBarPoint,
  DataPageGroupedBarSeries,
  DataPageIndicatorBundle,
  DataPageRacePairSeries,
} from '@repo/domain/statistics/data-page-series';
import { getDataPageIndicatorBuild } from '../../../lib/demographics/data-page-indicators';
import { chapterHrefForTheme, formatDataPageValue } from '../chart-utils';
import { GapMagnitudeSight, hasRatio } from '../GapMagnitudeSight';
import { GroupedBarIndicatorChart } from '../GroupedBarIndicatorChart';
import { RacePairComparisonChart } from '../RacePairComparisonChart';
import { seriesSubtitle } from '../series-format';
import { TrendLineChart } from '../TrendLineChart';
import { coverageFromGeography } from './figure-coverage';
import { defineFigure, type FigureRows } from './figure-spec';
import { FoldedBarPortrait } from './portraits';

void React;

// A bundle merged from live rows has no stored build date, only the time of the read, which is not
// a version of the data: a figure then prints and cites no date at all.
const loadIndicators = cache(async () => {
  try {
    return await getDataPageIndicatorBuild();
  } catch {
    return undefined;
  }
});

/* —— two groups, one measure, one place and period ——————————————————————————— */

type PairRow = { readonly label: string; readonly text: string; readonly raw: number };
type PairData = FigureRows<PairRow, DataPageRacePairSeries>;

const pairPoint = (point: DataPageRacePairSeries['primary']): PairRow => ({
  label: point.label,
  text: formatDataPageValue(point.value, point.unit),
  raw: point.value,
});

/** A pair series as a figure's rows. `ratio` is the unit drawing: nothing when no multiple is stated. */
export function pairData(
  series: DataPageRacePairSeries,
  kind: 'pair' | 'ratio',
  revised?: string,
  built?: string,
): PairData | undefined {
  if (
    kind === 'ratio'
      ? !hasRatio(series)
      : Math.max(series.primary.value, series.comparison.value) <= 0
  ) {
    return undefined;
  }
  const ratio = series.ratioValue;
  return {
    rows: [
      pairPoint(series.primary),
      pairPoint(series.comparison),
      ...(series.ratioLabel && ratio !== undefined
        ? [
            kind === 'ratio'
              ? { label: 'Ratio', text: `${ratio.toLocaleString('en-US')} to 1`, raw: ratio }
              : { label: series.ratioLabel, text: ratio.toLocaleString('en-US'), raw: ratio },
          ]
        : []),
    ],
    sources: series.sources,
    ...(revised === undefined ? {} : { revised }),
    ...(built === undefined ? {} : { built }),
    extra: series,
  };
}

async function pairRows(
  pick: (bundle: DataPageIndicatorBundle) => DataPageRacePairSeries,
  kind: 'pair' | 'ratio',
): Promise<PairData | undefined> {
  const loaded = await loadIndicators();
  return loaded ? pairData(pick(loaded.bundle), kind, loaded.builtAt, loaded.builtAt) : undefined;
}

const PAIR_COLUMNS = [
  { label: 'Group', cell: (row: PairRow) => row.label },
  { label: 'Value', cell: (row: PairRow) => row.text, csv: (row: PairRow) => row.raw },
] as const;

const chapterOf = (data: { readonly extra: { readonly themeId?: string } }) =>
  chapterHrefForTheme(data.extra.themeId);

/** A series says where it was measured; the figure's coverage is read from that, never assumed. */
const placed = {
  coverage: (data: { readonly extra: { readonly geographyLabel: string } }) =>
    coverageFromGeography(data.extra.geographyLabel),
  themeId: (data: { readonly extra: { readonly themeId?: string } }) => data.extra.themeId,
};

/** The pair bars: both values, in the series' own words. */
function pairFigure(spec: {
  readonly id: string;
  readonly name: string;
  readonly pick: (bundle: DataPageIndicatorBundle) => DataPageRacePairSeries;
  /** "held a median" in "Black families held a median $44,900". */
  readonly verb: string;
}) {
  return defineFigure<PairRow, DataPageRacePairSeries>({
    id: spec.id,
    name: spec.name,
    title: ({ extra }) => `${extra.title} · ${extra.geographyLabel}, ${extra.referencePeriod}`,
    basis: ({ extra }) => extra.referencePeriod,
    limits: ({ extra }) => extra.caption,
    ...placed,
    loadRows: () => pairRows(spec.pick, 'pair'),
    headline: ({ extra }) =>
      `${extra.primary.label} ${spec.verb} ${formatDataPageValue(extra.primary.value, extra.primary.unit)}; ${extra.comparison.label}, ${formatDataPageValue(extra.comparison.value, extra.comparison.unit)}`,
    chapterHref: chapterOf,
    columns: PAIR_COLUMNS,
    // A ratio figure beside this one already states the gap, so it is said once.
    plain: ({ extra }) => <RacePairComparisonChart series={extra} showGap={!hasRatio(extra)} />,
  });
}

/** The ratio, made countable: the larger group as a multiple of the smaller. */
function ratioFigure(spec: {
  readonly id: string;
  readonly name: string;
  readonly pick: (bundle: DataPageIndicatorBundle) => DataPageRacePairSeries;
  /** "held {n} times the median wealth of", between the two group names. */
  readonly measure: string;
}) {
  return defineFigure<PairRow, DataPageRacePairSeries>({
    id: spec.id,
    name: spec.name,
    title: ({ extra }) =>
      `${extra.ratioLabel ?? extra.title} · ${extra.geographyLabel}, ${extra.referencePeriod}`,
    basis: ({ extra }) => extra.referencePeriod,
    limits: ({ extra }) => extra.caption,
    // No coverage: the ratio restates its pair figure, and a record embeds the pair, which prints
    // both values.
    themeId: placed.themeId,
    loadRows: () => pairRows(spec.pick, 'ratio'),
    headline: ({ extra }) => {
      const primaryLarger = extra.primary.value >= extra.comparison.value;
      const larger = primaryLarger ? extra.primary : extra.comparison;
      const smaller = primaryLarger ? extra.comparison : extra.primary;
      return `${larger.label} ${spec.measure.replace('{n}', (extra.ratioValue ?? 0).toLocaleString('en-US'))} ${smaller.label}`;
    },
    chapterHref: chapterOf,
    columns: PAIR_COLUMNS,
    plain: ({ extra }) => <GapMagnitudeSight series={extra} />,
  });
}

/* —— groups across periods ——————————————————————————————————————————————————— */

type SeriesData = FigureRows<DataPageGroupedBarPoint, DataPageGroupedBarSeries>;

/** A grouped series as a figure's rows: one row a period. */
export function seriesData(
  series: DataPageGroupedBarSeries | undefined,
  revised?: string,
  built?: string,
): SeriesData | undefined {
  if (!series || series.series.length === 0) return undefined;
  return {
    rows: series.points,
    sources: series.sources,
    ...(revised === undefined ? {} : { revised }),
    ...(built === undefined ? {} : { built }),
    extra: series,
  };
}

async function seriesRows(
  pick: (bundle: DataPageIndicatorBundle) => DataPageGroupedBarSeries | undefined,
): Promise<SeriesData | undefined> {
  const loaded = await loadIndicators();
  return loaded ? seriesData(pick(loaded.bundle), loaded.builtAt, loaded.builtAt) : undefined;
}

/** The latest period, every group: "In 2022: Black families, $44,900; White families, $285,000". */
function latestReading({ rows, extra }: SeriesData): string {
  const last = rows.at(-1)!;
  const parts = extra.series.flatMap((def) => {
    const value = last.values[def.id];
    return value === undefined ? [] : [`${def.label}, ${formatDataPageValue(value, extra.unit)}`];
  });
  return `In ${last.period}: ${parts.join('; ')}`;
}

/** A two-group dollar trend's finding: whether the distance between them is wider at the end. */
export function gapTrendReading({ rows, extra }: SeriesData): string | undefined {
  const first = rows[0];
  const last = rows.at(-1);
  const [a, b] = extra.series;
  if (extra.unit !== 'usd' || !first || !last || first === last || !a || !b) return undefined;
  const gap = (point: DataPageGroupedBarPoint) => {
    const x = point.values[a.id];
    const y = point.values[b.id];
    return x === undefined || y === undefined ? undefined : Math.abs(x - y);
  };
  const before = gap(first);
  const after = gap(last);
  if (before === undefined || after === undefined || before === after) return undefined;
  return `The gap has ${after > before ? 'widened' : 'narrowed'} in dollars since ${first.period}, from ${formatDataPageValue(Math.round(before), 'usd')} to ${formatDataPageValue(Math.round(after), 'usd')}`;
}

function seriesFigure(spec: {
  readonly id: string;
  readonly name: string;
  readonly pick: (bundle: DataPageIndicatorBundle) => DataPageGroupedBarSeries | undefined;
  readonly form: 'bars' | 'lines';
  readonly size?: 'md' | 'lg';
  readonly headline?: (data: SeriesData) => string | undefined;
  /** What the rows span, when it is not "first period to last". */
  readonly basis?: (data: SeriesData) => string;
  readonly portrait?: (data: SeriesData) => React.ReactNode;
}) {
  const Chart = spec.form === 'bars' ? GroupedBarIndicatorChart : TrendLineChart;
  return defineFigure<DataPageGroupedBarPoint, DataPageGroupedBarSeries>({
    id: spec.id,
    name: spec.name,
    title: ({ extra }) => seriesSubtitle(extra),
    basis: (data) => spec.basis?.(data) ?? `${data.rows[0]!.period} to ${data.rows.at(-1)!.period}`,
    limits: ({ extra }) => extra.caption,
    ...placed,
    loadRows: () => seriesRows(spec.pick),
    headline: (data) => spec.headline?.(data) ?? latestReading(data),
    chapterHref: chapterOf,
    columns: ({ extra }) => [
      { label: 'Period', cell: (row) => row.period },
      ...extra.series.map((def) => ({
        label: def.label,
        cell: (row: DataPageGroupedBarPoint) => {
          const value = row.values[def.id];
          return value === undefined ? 'no data' : formatDataPageValue(value, extra.unit);
        },
        csv: (row: DataPageGroupedBarPoint) => row.values[def.id] ?? 'no data',
      })),
    ],
    plain: ({ extra }) => <Chart series={extra} size={spec.size ?? 'lg'} />,
    ...(spec.portrait ? { portrait: spec.portrait } : {}),
  });
}

/* —— findings across a span, read from the rows ————————————————————————————————— */

type End = { readonly period: string; readonly a: number; readonly b: number };

/** Two lines at the first and the last period that print both: Black and White unless named. */
function ends(
  { rows, extra }: SeriesData,
  aId = 'black',
  bId = extra.series.find((def) => def.id.startsWith('white'))?.id,
): { readonly first: End; readonly last: End } | undefined {
  if (!bId) return undefined;
  const both = rows.flatMap((row) => {
    const a = row.values[aId];
    const b = row.values[bId];
    return a === undefined || b === undefined ? [] : [{ period: row.period, a, b }];
  });
  return both.length > 1 ? { first: both[0]!, last: both.at(-1)! } : undefined;
}

const tenth = (value: number) => (Math.round(value * 10) / 10).toLocaleString('en-US');

/** A multiple always shows its tenth, so 2.0 never reads as a round guess. */
const multiple = (value: number) =>
  value.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** "… at 2.5 times the White rate in 2023 and 2.4 times in 2018": the first line over the second. */
export const timesReading = (lead: string, tail: string) => (data: SeriesData) => {
  const span = ends(data);
  if (!span || span.first.b <= 0 || span.last.b <= 0) return undefined;
  const then = multiple(span.first.a / span.first.b);
  const now = multiple(span.last.a / span.last.b);
  return `${lead} ${now} times ${tail} in ${span.last.period}${then === now ? `, as in ${span.first.period}` : ` and ${then} times in ${span.first.period}`}`;
};

/** "The homeownership gap was 23.6 points in 1900 and 28.6 points in 2024." */
export const gapReading = (noun: string, unit: string) => (data: SeriesData) => {
  const span = ends(data);
  if (!span) return undefined;
  const gap = (end: End) => `${tenth(Math.abs(end.a - end.b))} ${unit} in ${end.period}`;
  return `The ${noun} gap was ${gap(span.first)} and ${gap(span.last)}`;
};

const moved = (from: number, to: number) => (to < from ? 'fell' : to > from ? 'rose' : 'held');

/* —— the figures ————————————————————————————————————————————————————————————— */

export const D06 = ratioFigure({
  id: 'D-06',
  name: 'Wealth ratio',
  pick: (bundle) => bundle.wealthComparison,
  measure: 'held {n} times the median wealth of',
});

export const D07 = pairFigure({
  id: 'D-07',
  name: 'Median net worth',
  pick: (bundle) => bundle.wealthComparison,
  verb: 'held a median',
});

export const D08 = seriesFigure({
  id: 'D-08',
  name: 'Net worth since 1989',
  pick: (bundle) => bundle.wealthTrend,
  form: 'bars',
  headline: gapTrendReading,
});

/**
 * The one series here with an outlier a common axis cannot hold: 1860 is several times every later
 * year. The Portrait is the folded bar, one bar a year with its value printed, the long bar turning
 * back on itself at full length. It is built only for a single-series ratio.
 */
export const D09 = seriesFigure({
  id: 'D-09',
  name: 'Wealth ratio since 1860',
  pick: (bundle) => bundle.wealthRatioLongArc,
  form: 'lines',
  headline: ({ rows, extra }) => {
    const id = extra.series[0]?.id;
    const values = rows.flatMap((row) => {
      const value = id === undefined ? undefined : row.values[id];
      return value === undefined ? [] : [{ period: row.period, value }];
    });
    if (extra.series.length !== 1 || values.length < 2) return undefined;
    const said = (value: number) => formatDataPageValue(value, extra.unit);
    const low = Math.min(...values.map((entry) => entry.value));
    return `White (non-Black pre-1950) wealth per person was ${said(values[0]!.value)} Black wealth in ${values[0]!.period} and ${said(values.at(-1)!.value)} in ${values.at(-1)!.period}; the lowest measured benchmark was ${said(low)}`;
  },
  portrait: ({ rows, extra }) => {
    const def = extra.series[0];
    if (!def || extra.series.length !== 1) return undefined;
    return (
      <FoldedBarPortrait
        label={`One bar for each year measured from ${rows[0]!.period} to ${rows.at(-1)!.period}. Its length is the ${def.label} that year. Every value is in Numbers.`}
        items={rows.map((row) => {
          const value = row.values[def.id];
          return {
            key: row.period,
            value: value ?? null,
            text: value === undefined ? 'no data' : formatDataPageValue(value, extra.unit),
          };
        })}
      >
        <p>
          One bar for each year measured, read from the top. Its length is the ratio that year. A
          bar too long for the page turns back on itself and keeps its full length.
        </p>
        <p>The years are not evenly spaced. Each bar names its own.</p>
      </FoldedBarPortrait>
    );
  },
});

export const D10 = seriesFigure({
  id: 'D-10',
  name: 'Cook County homeownership',
  pick: (bundle) => bundle.cookHomeownership,
  form: 'bars',
  size: 'md',
});

export const D11 = seriesFigure({
  id: 'D-11',
  name: 'Mortgage denials',
  pick: (bundle) => bundle.hmdaDenialRates,
  form: 'bars',
  size: 'md',
  headline: timesReading(
    'Unadjusted home-purchase mortgage denial rates for Black applicants were',
    'the White non-Hispanic rate',
  ),
});

export const D12 = seriesFigure({
  id: 'D-12',
  name: 'Homeownership since 1900',
  pick: (bundle) => bundle.nationalHomeownershipLongArc,
  form: 'lines',
  headline: gapReading('homeownership', 'points'),
});

export const D13 = pairFigure({
  id: 'D-13',
  name: 'Housing cost burden',
  pick: (bundle) => bundle.costBurdenComparison,
  verb: 'cost-burdened at',
});

export const D14 = ratioFigure({
  id: 'D-14',
  name: 'Imprisonment ratio',
  pick: (bundle) => bundle.imprisonmentComparison,
  measure: 'were imprisoned at {n} times the rate of',
});

export const D15 = pairFigure({
  id: 'D-15',
  name: 'Imprisonment rates',
  pick: (bundle) => bundle.imprisonmentComparison,
  verb: 'imprisoned at',
});

export const D16 = seriesFigure({
  id: 'D-16',
  name: 'Federal drug sentences',
  pick: (bundle) => bundle.federalDrugSentences,
  form: 'bars',
  headline: (data) => {
    const span = ends(data, 'crack', 'powder');
    const months = (end: End) => `${tenth(end.a)} months for crack and ${tenth(end.b)} for powder`;
    return span
      ? `Federal cocaine sentences (unadjusted for drug weight) averaged ${months(span.first)} in ${span.first.period} and ${months(span.last)} in ${span.last.period}, under an 18-to-1 statute where an ounce of crack draws half-kilogram powder exposure in a predominantly Black crack docket`
      : undefined;
  },
});

/** Imprisonment since 2013, three groups: the same table, so the same description base. */
export const D17 = seriesFigure({
  id: 'D-17',
  name: 'Imprisonment rates since 2013',
  pick: (bundle) => bundle.imprisonmentRatesTrend,
  form: 'lines',
  size: 'md',
  // D-14 beside it states the multiple; this one states which way each rate went.
  headline: (data) => {
    const span = ends(data);
    if (!span) return undefined;
    const said = (value: number) => value.toLocaleString('en-US');
    return `The Black imprisonment rate ${moved(span.first.a, span.last.a)} from ${said(span.first.a)} to ${said(span.last.a)} per 100,000 adults between ${span.first.period} and ${span.last.period}; the White rate ${moved(span.first.b, span.last.b)} from ${said(span.first.b)} to ${said(span.last.b)}`;
  },
});

export const D26 = seriesFigure({
  id: 'D-26',
  name: 'Jail incarceration rates since 2015',
  pick: (bundle) => bundle.jailRatesTrend,
  form: 'lines',
  size: 'md',
  headline: timesReading('Black residents were held in jail at', 'the White rate'),
});

export const D18 = seriesFigure({
  id: 'D-18',
  name: 'Black share of prison admissions',
  pick: (bundle) => bundle.prisonAdmissionsShare,
  form: 'lines',
  size: 'md',
  headline: ({ rows, extra }) => {
    const id = extra.series[0]?.id;
    const values = rows.flatMap((row) => {
      const value = id === undefined ? undefined : row.values[id];
      return value === undefined ? [] : [{ period: row.period, value }];
    });
    if (values.length < 2) return undefined;
    const [first, last] = [values[0]!, values.at(-1)!];
    const said = (value: number) => formatDataPageValue(value, extra.unit);
    return `The Black share of prison admissions ${moved(first.value, last.value)} from ${said(first.value)} in ${first.period} to ${said(last.value)} in ${last.period}`;
  },
});

export const D19 = seriesFigure({
  id: 'D-19',
  name: 'Life expectancy since 1900',
  pick: (bundle) => bundle.lifeExpectancy,
  form: 'lines',
  headline: gapReading('life expectancy', 'years'),
});

export const D20 = seriesFigure({
  id: 'D-20',
  name: 'Infant mortality since 1915',
  pick: (bundle) => bundle.infantMortality,
  form: 'lines',
  headline: timesReading('Black infants died at', 'the White rate'),
});

export const D21 = seriesFigure({
  id: 'D-21',
  name: 'Unemployment since 1972',
  pick: (bundle) => bundle.unemploymentRates,
  form: 'lines',
  headline: (data) => {
    const base = timesReading('Black unemployment ran at', 'the White rate')(data);
    if (!base) return undefined;
    return data.rows.at(-1)?.period === '2025' ? `${base} (11-month 2025 average)` : base;
  },
});

export const D22 = seriesFigure({
  id: 'D-22',
  name: 'Poverty since 1959',
  pick: (bundle) => bundle.povertyRates,
  form: 'lines',
  headline: timesReading('The Black poverty rate was', 'the White non-Hispanic rate'),
});

export const D23 = seriesFigure({
  id: 'D-23',
  name: 'Median household income',
  pick: (bundle) => bundle.medianHouseholdIncome,
  form: 'lines',
  headline: (data) => {
    const span = ends(data);
    if (!span || span.first.b <= 0 || span.last.b <= 0) return undefined;
    const cents = (end: End) => `${Math.round((end.a / end.b) * 100)} cents in ${end.period}`;
    return `For each dollar of White non-Hispanic household income, Black households had ${cents(span.first)} and ${cents(span.last)}`;
  },
});

export const D24 = seriesFigure({
  id: 'D-24',
  name: 'Presidential election turnout',
  pick: (bundle) => bundle.presidentialTurnout,
  form: 'lines',
  headline: (data) => {
    const span = ends(data);
    const [a, b] = data.extra.series;
    if (!span || !a || !b) return undefined;
    const behind = (end: End) =>
      `${tenth(Math.abs(end.a - end.b))} points ${end.a < end.b ? 'below' : 'above'}`;
    const led = data.rows.filter((row) => (row.values[a.id] ?? 0) > (row.values[b.id] ?? Infinity));
    const ledIn = led.map((row) => row.period).join(' and ');
    return `Black turnout was ${behind(span.first)} White non-Hispanic turnout in ${span.first.period} and ${behind(span.last)} in ${span.last.period}${led.length > 0 && led.length <= 2 ? `; it was higher in ${ledIn}` : ''}`;
  },
});

/** One point a state, not a period: the headline reads the whole table, not "the latest" state. */
export const D25 = seriesFigure({
  id: 'D-25',
  name: 'Registration before and after 1965',
  pick: (bundle) => bundle.southernRegistration,
  form: 'bars',
  // Sorted from the lowest registration before the Act, so the first row is the widest change.
  headline: ({ rows, extra }) => {
    const { period, values } = rows[0]!;
    const said = (value: number | undefined) =>
      value === undefined ? 'no figure' : formatDataPageValue(value, extra.unit);
    const msNote = period === 'Mississippi' ? ' (formula-adjusted; 41.1% unadjusted)' : '';
    return `In ${period}, an estimated ${said(values.before)} of voting-age nonwhite residents were registered before the Voting Rights Act and ${said(values.after)} after${msNote}`;
  },
  basis: ({ extra }) => extra.geographyLabel,
});

function singleSeriesEnds(data: SeriesData):
  | {
      readonly first: { readonly period: string; readonly value: number };
      readonly last: { readonly period: string; readonly value: number };
      readonly unit: DataPageGroupedBarSeries['unit'];
    }
  | undefined {
  const id = data.extra.series[0]?.id;
  if (id === undefined) return undefined;
  const values = data.rows.flatMap((row) => {
    const value = row.values[id];
    return value === undefined ? [] : [{ period: row.period, value }];
  });
  if (values.length < 2) return undefined;
  return { first: values[0]!, last: values.at(-1)!, unit: data.extra.unit };
}

function attainmentHeadline(subject: string) {
  return (data: SeriesData): string | undefined => {
    const span = ends(data);
    if (!span) return undefined;
    const said = (value: number) => formatDataPageValue(value, data.extra.unit);
    return `${subject} among Black adults (ages 25+) ${moved(span.first.a, span.last.a)} from ${said(span.first.a)} in ${span.first.period} to ${said(span.last.a)} in ${span.last.period}; White adults stood at ${said(span.last.b)}`;
  };
}

export const D27 = seriesFigure({
  id: 'D-27',
  name: 'Maternal mortality rate, 2018 to 2023',
  pick: (bundle) => bundle.maternalMortality,
  form: 'lines',
  headline: timesReading('Black maternal mortality was', 'the White non-Hispanic rate'),
});

export const D28 = seriesFigure({
  id: 'D-28',
  name: 'Black farm operators and producers, 1900 to 2022',
  pick: (bundle) => bundle.blackFarmOperators,
  form: 'lines',
  headline: ({ rows, extra }) => {
    const id = extra.series[0]?.id;
    if (!id) return undefined;
    const byPeriod = new Map(rows.map((r) => [r.period, r.values[id]]));
    const peak1920 = byPeriod.get('1920');
    const ops1997 = byPeriod.get('1997');
    const prod2022 = byPeriod.get('2022');
    const said = (value: number) => formatDataPageValue(value, extra.unit);
    if (peak1920 !== undefined && ops1997 !== undefined && prod2022 !== undefined) {
      return `Black principal farm operators peaked at ${said(peak1920)} in 1920 and fell to ${said(ops1997)} by 1997; under expanded multi-producer counts, USDA counted ${said(prod2022)} Black-alone producers in 2022`;
    }
    const span = singleSeriesEnds({ rows, sources: [], extra });
    if (!span) return undefined;
    return `Black farm operators and producers ${moved(span.first.value, span.last.value)} from ${said(span.first.value)} in ${span.first.period} to ${said(span.last.value)} in ${span.last.period}`;
  },
});

export const D29 = seriesFigure({
  id: 'D-29',
  name: 'High school completion (ages 25+), 1940 to 2023',
  pick: (bundle) => bundle.highSchoolCompletion,
  form: 'lines',
  headline: attainmentHeadline('High school completion'),
});

export const D30 = seriesFigure({
  id: 'D-30',
  name: "Bachelor's degree or higher (ages 25+), 1940 to 2023",
  pick: (bundle) => bundle.bachelorsAttainment,
  form: 'lines',
  headline: attainmentHeadline("Bachelor's degree attainment"),
});

export const D31 = seriesFigure({
  id: 'D-31',
  name: 'Black Members of Congress, 1869 to 2025',
  pick: (bundle) => bundle.blackMembersOfCongress,
  form: 'lines',
  headline: (data) => {
    const id = data.extra.series[0]?.id;
    if (id !== undefined) {
      const byPeriod = new Map(data.rows.map((r) => [r.period, r.values[id]]));
      const p1869 = byPeriod.get('1869');
      const p1875 = byPeriod.get('1875');
      const p1901 = byPeriod.get('1901');
      const p1927 = byPeriod.get('1927');
      const last = data.rows.at(-1);
      const lastVal = last ? last.values[id] : undefined;
      if (
        p1869 !== undefined &&
        p1875 !== undefined &&
        p1901 === 0 &&
        p1927 === 0 &&
        last &&
        lastVal !== undefined
      ) {
        const said = (value: number) => formatDataPageValue(value, data.extra.unit);
        return `Black Members of Congress rose from ${said(p1869)} in 1869 to ${said(p1875)} during Reconstruction, fell to 0 from 1901 to 1929 under Jim Crow disfranchisement, and reached ${said(lastVal)} in ${last.period}`;
      }
    }
    const span = singleSeriesEnds(data);
    if (!span) return undefined;
    const said = (value: number) => formatDataPageValue(value, span.unit);
    return `Black Members of Congress ${moved(span.first.value, span.last.value)} from ${said(span.first.value)} in ${span.first.period} to ${said(span.last.value)} in ${span.last.period}`;
  },
});
