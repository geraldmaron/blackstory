/**
 * Compact period sparkline for single- or dual-series grouped indicators — flat matte
 * columns per period (primary copper graphic, optional comparison rule), with values printed
 * under each period in the order of the bars and the legend.
 */
import { StyleSheet, View } from 'react-native';
import { Text, space, useThemeColors } from '@/ui';
import { formatDataValue, formatStripValue } from './format';
import type { DataGroupedBarSeries } from './types';

export type SparklineStripProps = {
  readonly series: DataGroupedBarSeries;
};

function isMeasured(value: number | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function SparklineStrip({ series }: SparklineStripProps) {
  const theme = useThemeColors();
  const primaryId = series.series[0]?.id;
  const comparisonId = series.series[1]?.id;
  if (!primaryId || series.points.length === 0) {
    return null;
  }

  const maxValue = Math.max(
    1,
    ...series.points.flatMap((point) =>
      [point.values[primaryId], ...(comparisonId ? [point.values[comparisonId]] : [])].filter(
        isMeasured,
      ),
    ),
  );
  const primaryLabel = series.series[0]?.label ?? 'Primary';
  const comparisonLabel = comparisonId ? (series.series[1]?.label ?? 'Comparison') : null;

  const unitLabel =
    series.unit === 'years'
      ? 'Years'
      : series.unit === 'per_1k'
        ? 'Per 1,000'
        : series.unit === 'per_100k'
          ? 'Per 100k'
          : null;

  return (
    <View style={styles.block}>
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: theme.accentGraphic }]} />
          <Text variant="caption" colorRole="inkMuted">
            {primaryLabel}
          </Text>
        </View>
        {comparisonLabel ? (
          <View style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: theme.borderControl }]} />
            <Text variant="caption" colorRole="inkMuted">
              {comparisonLabel}
            </Text>
          </View>
        ) : null}
        {unitLabel ? (
          <Text variant="caption" colorRole="inkMuted">
            {unitLabel}
          </Text>
        ) : null}
      </View>
      <View style={styles.rail}>
        {series.points.map((point) => {
          // A missing value stays missing: no bar, and "not available" in words. Drawing it as a
          // short bar would present an unmeasured period as a measured zero.
          const primary = point.values[primaryId];
          const comparison = comparisonId ? point.values[comparisonId] : undefined;
          const say = (value: number | undefined) =>
            isMeasured(value) ? formatDataValue(value, series.unit) : 'not available';
          // Proportional bar height from zero: preserve ratios even for small modern values
          // alongside a tall early benchmark (e.g., 1915 vs 2024 infant mortality).
          const barHeight = (value: number | undefined) =>
            isMeasured(value) && value > 0 ? Math.max(1, (value / maxValue) * 48) : 0;

          const a11yLabel = comparisonLabel
            ? `${point.period}: ${primaryLabel} ${say(primary)}, ${comparisonLabel} ${say(comparison)}`
            : `${point.period}: ${primaryLabel} ${say(primary)}`;

          const entries = comparisonId
            ? [
                { id: primaryId, value: primary, color: theme.accentGraphic },
                { id: comparisonId, value: comparison, color: theme.borderControl },
              ]
            : [{ id: primaryId, value: primary, color: theme.accentGraphic }];

          return (
            // The bars are hidden from assistive tech, so each period speaks every value.
            <View
              key={point.period}
              style={styles.period}
              accessible
              accessibilityLabel={a11yLabel}
            >
              <View
                style={styles.bars}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              >
                <View
                  style={[
                    styles.bar,
                    { height: barHeight(primary), backgroundColor: theme.accentGraphic },
                  ]}
                />
                {comparisonId ? (
                  <View
                    style={[
                      styles.bar,
                      { height: barHeight(comparison), backgroundColor: theme.borderControl },
                    ]}
                  />
                ) : null}
              </View>
              <Text variant="meta" colorRole="inkMuted" style={styles.periodLabel}>
                {point.period}
              </Text>
              {entries.map((entry) => (
                <View key={entry.id} style={styles.valueRow}>
                  <View style={[styles.valueSwatch, { backgroundColor: entry.color }]} />
                  <Text
                    variant="caption"
                    style={styles.periodValue}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.8}
                  >
                    {isMeasured(entry.value) ? formatStripValue(entry.value, series.unit) : 'n/a'}
                  </Text>
                </View>
              ))}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: space['2'],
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
    width: 8,
    height: 8,
  },
  rail: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: space['2'],
    minHeight: 72,
  },
  period: {
    flex: 1,
    alignItems: 'center',
    gap: space['1'],
  },
  bars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    height: 48,
  },
  bar: {
    width: 8,
  },
  periodLabel: {
    fontVariant: ['tabular-nums'],
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  valueSwatch: {
    width: 5,
    height: 5,
  },
  periodValue: {
    fontVariant: ['tabular-nums'],
  },
});
