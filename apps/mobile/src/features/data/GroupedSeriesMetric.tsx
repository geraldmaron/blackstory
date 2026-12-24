/**
 * Two series across periods, as a figure: paired bars by period in Plain, every value in
 * Numbers. A period with no value for a series is left out of Numbers, never printed as zero.
 */
import { DataFigure } from './DataFigure';
import { formatDataValue } from './format';
import { SparklineStrip } from './SparklineStrip';
import type { DataGroupedBarSeries } from './types';

export type GroupedSeriesMetricProps = {
  readonly series: DataGroupedBarSeries;
};

function hasUnequalYearIntervals(points: readonly { readonly period: string }[]): boolean {
  if (points.length < 3) return false;
  const years: number[] = [];
  for (const point of points) {
    const match = /^(?:FY)?(\d{4})$/.exec(point.period.trim());
    if (!match) return false;
    years.push(Number(match[1]));
  }
  const firstGap = years[1]! - years[0]!;
  for (let index = 2; index < years.length; index += 1) {
    if (years[index]! - years[index - 1]! !== firstGap) return true;
  }
  return false;
}

export function GroupedSeriesMetric({ series }: GroupedSeriesMetricProps) {
  const tableSource = series.tablePoints ?? series.points;
  const numbers = tableSource.flatMap((point) =>
    series.series.flatMap((def) => {
      const raw = point.values[def.id];
      return typeof raw === 'number'
        ? [
            {
              key: `${point.period}-${def.id}`,
              label: `${point.period} · ${def.label}`,
              value: formatDataValue(raw, series.unit),
            },
          ]
        : [];
    }),
  );
  const periods = tableSource.map((point) => point.period);
  const unequal = hasUnequalYearIntervals(series.points);
  const hasMoreInTable =
    series.tablePoints !== undefined && series.tablePoints.length > series.points.length;
  const figureNote =
    unequal && hasMoreInTable
      ? 'Selected benchmark years at unequal intervals; open View table for all reported periods.'
      : unequal
        ? 'Selected years at unequal intervals; columns are not spaced by elapsed time.'
        : hasMoreInTable
          ? 'Selected periods shown above; open View table for every period.'
          : undefined;

  return (
    <DataFigure
      title={series.title}
      scope={[
        series.geographyLabel,
        periods.length > 1 ? `${periods[0]} to ${periods.at(-1)}` : periods[0],
      ]
        .filter(Boolean)
        .join(' · ')}
      limits={series.caption}
      sources={series.sources}
      {...(figureNote ? { figureNote } : {})}
      plain={<SparklineStrip series={series} />}
      numbers={numbers}
    />
  );
}
