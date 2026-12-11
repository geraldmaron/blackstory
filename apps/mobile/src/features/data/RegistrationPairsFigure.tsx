/**
 * Registration before and after the Voting Rights Act: for each state, two plain bars on a
 * 0 to 100 percent scale (before on top), with every value printed beside its bar.
 */
import { StyleSheet, View } from 'react-native';
import { Text, space, useThemeColors } from '@/ui';
import { DataFigure } from './DataFigure';
import { formatDataValue } from './format';
import type { DataGroupedBarSeries } from './types';

export type RegistrationPairsFigureProps = {
  readonly series: DataGroupedBarSeries;
};

export function RegistrationPairsFigure({ series }: RegistrationPairsFigureProps) {
  const theme = useThemeColors();
  const { points, unit } = series;
  if (points.length === 0) return null;

  const say = (value: number) => formatDataValue(value, unit);
  const low = points.reduce((best, point) =>
    point.values.before! < best.values.before! ? point : best,
  );
  const [beforeDef, afterDef] = series.series;
  const bars = [
    { id: 'before', label: beforeDef!.label, color: theme.borderControl },
    { id: 'after', label: afterDef!.label, color: theme.accentGraphic },
  ] as const;

  return (
    <DataFigure
      title={series.title}
      scope={series.geographyLabel}
      limits={series.caption}
      sources={series.sources}
      plain={
        <View style={styles.block}>
          <View style={styles.legend}>
            {bars.map((bar) => (
              <View key={bar.id} style={styles.legendItem}>
                <View style={[styles.swatch, { backgroundColor: bar.color }]} />
                <Text variant="caption" colorRole="inkMuted">
                  {bar.label}
                </Text>
              </View>
            ))}
          </View>
          {/* The bars are hidden from assistive tech, so the label speaks the lowest state. */}
          <View
            accessible
            accessibilityLabel={`Two bars for each of ${points.length} states. Lowest before the Act: ${low.period}, ${say(low.values.before!)} before and ${say(low.values.after!)} after. Every state is in Numbers.`}
            style={styles.rows}
          >
            <View
              style={styles.rows}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              {points.map((point) => (
                <View key={point.period} style={styles.state}>
                  <Text variant="bodySmall">{point.period}</Text>
                  {bars.map((bar) => (
                    <View key={bar.id} style={styles.barRow}>
                      <View style={styles.scale}>
                        {/* The scale runs 0 to 100 percent, so a bar's width is its value. */}
                        <View
                          style={[
                            styles.bar,
                            { width: `${point.values[bar.id]}%`, backgroundColor: bar.color },
                          ]}
                        />
                      </View>
                      <Text variant="caption" style={styles.value}>
                        {say(point.values[bar.id]!)}
                      </Text>
                    </View>
                  ))}
                </View>
              ))}
            </View>
          </View>
        </View>
      }
      numbers={points.map((point) => ({
        key: point.period,
        label: point.period,
        value: `${say(point.values.before!)} before · ${say(point.values.after!)} after`,
      }))}
    />
  );
}

const styles = StyleSheet.create({
  block: {
    gap: space['3'],
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space['3'],
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  swatch: {
    width: 6,
    height: 6,
  },
  rows: {
    gap: space['3'],
  },
  state: {
    gap: space['1'],
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  scale: {
    flex: 1,
  },
  bar: {
    height: 6,
  },
  value: {
    width: 52,
    textAlign: 'right',
  },
});
