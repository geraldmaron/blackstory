/**
 * The Black share of the U.S. population at each census, as a figure: one bar per census in
 * Plain, with the highest, lowest and latest shares in words, and every census in Numbers.
 */
import { StyleSheet, View } from 'react-native';
import { Text, space, useThemeColors } from '@/ui';
import { DataFigure } from './DataFigure';
import { formatCount, formatDataValue } from './format';
import type { DataCensusRow, DataCensusTimeline } from './types';

export type CensusShareFigureProps = {
  readonly timeline: DataCensusTimeline;
};

const BAR_AREA_HEIGHT = 72;

function sharePct(row: DataCensusRow): number {
  return (row.blackPopulation / row.totalPopulation) * 100;
}

export function CensusShareFigure({ timeline }: CensusShareFigureProps) {
  const theme = useThemeColors();
  const { rows } = timeline;
  if (rows.length === 0) return null;

  const first = rows[0]!;
  const last = rows.at(-1)!;
  const peak = rows.reduce((best, row) => (sharePct(row) > sharePct(best) ? row : best));
  const low = rows.reduce((best, row) => (sharePct(row) < sharePct(best) ? row : best));
  const say = (row: DataCensusRow) => formatDataValue(sharePct(row), 'percent');
  const callouts = [
    { key: 'peak', label: `Highest, ${peak.year}`, row: peak },
    { key: 'low', label: `Lowest, ${low.year}`, row: low },
    { key: 'last', label: `Latest, ${last.year}`, row: last },
  ];
  const calledOut = new Set(callouts.map((callout) => callout.row.year));

  return (
    <DataFigure
      title={timeline.title}
      scope={`${timeline.geographyLabel} · ${first.year} to ${last.year}`}
      limits={timeline.caption}
      sources={timeline.sources}
      {...(timeline.definitionChangeYear === 2000
        ? {
            figureNote:
              '2000: Census added multiracial reporting, creating a break in single-race series.',
          }
        : {})}
      plain={
        <View style={styles.block}>
          <View style={styles.callouts}>
            {callouts.map((callout) => (
              <View key={callout.key} style={styles.callout}>
                <Text variant="meta" colorRole="inkMuted">
                  {callout.label}
                </Text>
                <Text variant="title">{say(callout.row)}</Text>
              </View>
            ))}
          </View>
          {/* The bars are hidden from assistive tech, so the strip speaks its three readings. */}
          <View
            accessible
            accessibilityLabel={`One bar for each census from ${first.year} to ${last.year}. ${callouts
              .map((callout) => `${callout.label}: ${say(callout.row)}`)
              .join('. ')}. Every census is in Numbers.`}
          >
            <View
              style={styles.rail}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              {rows.map((row) => (
                <View
                  key={row.year}
                  style={[
                    styles.bar,
                    {
                      // The axis starts at zero, so a bar's height is its share.
                      height: (sharePct(row) / sharePct(peak)) * BAR_AREA_HEIGHT,
                      backgroundColor: calledOut.has(row.year) ? theme.ink : theme.accentGraphic,
                    },
                    // A wider gap where the census definition changes.
                    row.year === timeline.definitionChangeYear ? styles.afterBreak : undefined,
                  ]}
                />
              ))}
            </View>
            <View style={styles.axis}>
              <Text variant="meta" colorRole="inkMuted">
                {first.year}
              </Text>
              <Text variant="meta" colorRole="inkMuted">
                {last.year}
              </Text>
            </View>
          </View>
        </View>
      }
      numbers={rows.map((row) => ({
        key: String(row.year),
        label: String(row.year),
        value: `${say(row)} · ${formatCount(row.blackPopulation)}`,
      }))}
    />
  );
}

const styles = StyleSheet.create({
  block: {
    gap: space['3'],
  },
  callouts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  callout: {
    gap: space['1'],
  },
  rail: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: BAR_AREA_HEIGHT,
    gap: space['1'],
  },
  bar: {
    flex: 1,
  },
  afterBreak: {
    marginLeft: space['2'],
  },
  axis: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: space['1'],
  },
});
