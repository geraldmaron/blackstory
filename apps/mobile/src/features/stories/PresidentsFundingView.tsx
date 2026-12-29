/**
 * Mobile-first Parallel T1 HBCU Fiscal Allocation Ledger view for `/presidents?view=funding`.
 *
 * Parity with Web `PresidentsFundingLedger.tsx` using stacked mobile-friendly cards instead of
 * horizontal scrolling tables. Enforces P-02 Evidence Honesty:
 * - Dollar totals sit strictly outside the 12-vector rubric arithmetic.
 * - Modern dollar comparisons normalize to Constant FY 2024 USD (OMB Table 10.1) and % of
 *   non-defense discretionary outlays (OMB Table 8.1).
 * - One-time emergency relief (HEERF 84.425J) and Capital Financing debt discharge are isolated
 *   from recurring baseline appropriations, with explicit enacted-by vs. executed-by notes.
 * - All five period-honest historical fiscal regimes are shown so pre-1965 presidencies are
 *   never plotted as $0 on a modern HBCU axis.
 */
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  FISCAL_REGIMES,
  formatUsdCompact,
  listModernComparableAdministrations,
} from '@repo/domain/presidents';
import {
  Divider,
  Link,
  MIN_TOUCH_TARGET,
  NavIcon,
  Text,
  radius,
  space,
  useThemeColors,
} from '@/ui';
import { triggerLightImpact } from '@/lib/haptics';

const PRIMARY_T1_SOURCES = [
  {
    id: 'ncses',
    label: 'NSF/NCSES Federal Science and Engineering Support Survey (FY 2008 to FY 2024)',
    url: 'https://ncses.nsf.gov/surveys/federal-support-survey',
  },
  {
    id: 'ed-title-iii',
    label: 'U.S. Dept. of Education Title III Budget Tables (84.031B / Part F, FY 2016 to FY 2024)',
    url: 'https://www.ed.gov/about/ed-overview/annual-performance-reports/budget/budget-tables',
  },
  {
    id: 'omb-historical',
    label: 'OMB Historical Tables 8.1 & 10.1 (Outlays & Nondefense Composite Deflators)',
    url: 'https://www.whitehouse.gov/omb/budget/historical-tables/',
  },
] as const;

export type PresidentsFundingViewProps = {
  readonly onOpenPresident: (slug: string) => void;
  readonly isOfflineFallback?: boolean;
};

export function PresidentsFundingView({
  onOpenPresident,
  isOfflineFallback = false,
}: PresidentsFundingViewProps): React.ReactElement {
  const theme = useThemeColors();
  const comparable = useMemo(() => listModernComparableAdministrations(), []);
  const regimes = useMemo(() => Object.values(FISCAL_REGIMES), []);
  const maxNcses = useMemo(
    () => Math.max(...comparable.map((row) => row.annualizedNcsesRealUsd), 1),
    [comparable],
  );

  return (
    <View style={styles.root} testID="presidents-funding-view">
      {/* P-02 Framing Header */}
      <View
        style={[
          styles.framingBox,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            borderTopColor: theme.ink,
          },
        ]}
        testID="presidents-funding-framing"
      >
        <View style={styles.kickerRow}>
          <NavIcon name="institution" size={14} color={theme.accent} />
          <Text variant="meta" colorRole="accent" style={styles.kickerText}>
            PARALLEL FISCAL LEDGER · OUTSIDE 12-AREA RUBRIC
          </Text>
        </View>
        <Text variant="title" isHeading>
          Federal HBCU &amp; Black-serving institutional funding
        </Text>
        <Text variant="bodySmall" colorRole="inkMuted">
          Congress appropriates funds; presidents propose budgets, sign or veto statutes, and
          execute agency obligations. Dollar totals sit outside the 12-area rubric arithmetic so
          funding never cancels constitutional rights.
        </Text>
        <Text variant="caption" colorRole="inkMuted">
          Modern comparisons normalize to Constant FY 2024 USD (OMB Table 10.1 nondefense deflator)
          and % of non-defense discretionary outlays (OMB Table 8.1). One-time emergency relief
          (HEERF 84.425J) and Capital Financing debt discharge are isolated from recurring baseline
          appropriations.
        </Text>
      </View>

      {/* Audited Modern FY Comparison Cards */}
      <View style={styles.sectionBlock}>
        <Text variant="meta" colorRole="inkMuted" style={styles.sectionKicker}>
          MODERN AUDITED HBCU FRAMEWORK (FY 2008 TO FY 2024)
        </Text>

        {comparable.map((row) => {
          const barPct = Math.max(4, Math.round((row.annualizedNcsesRealUsd / maxNcses) * 100));
          return (
            <View
              key={row.slug}
              style={[
                styles.adminCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
              testID={`funding-admin-card-${row.slug}`}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${row.label}, ${row.span}. ${isOfflineFallback ? 'Inspect scorecard and fiscal ledger' : 'Open full presidential profile'}`}
                onPress={() => {
                  triggerLightImpact();
                  onOpenPresident(row.slug);
                }}
                style={({ pressed }) => [
                  styles.adminHeader,
                  {
                    borderBottomColor: theme.border,
                    backgroundColor: pressed ? theme.surfacePressed : 'transparent',
                  },
                ]}
                testID={`funding-admin-open-${row.slug}`}
              >
                <View style={styles.adminHeaderText}>
                  <Text variant="bodyEmphasis">{row.label}</Text>
                  <Text variant="caption" colorRole="inkMuted" style={styles.tabular}>
                    {row.span}
                  </Text>
                </View>
                <View style={styles.openHint}>
                  <Text variant="caption" colorRole="accent" style={styles.boldText}>
                    {isOfflineFallback ? 'Inspect' : 'Profile'}
                  </Text>
                </View>
              </Pressable>

              {/* Recurring Baselines */}
              <View style={styles.cardBody}>
                <View style={styles.metricBlock}>
                  <View style={styles.metricHeaderRow}>
                    <Text variant="meta" colorRole="inkMuted" style={styles.metricLabel}>
                      MULTI-AGENCY S&amp;E (REAL FY24 $/YR)
                    </Text>
                    <Text variant="bodyEmphasis" colorRole="accent" style={styles.tabular}>
                      {formatUsdCompact(row.annualizedNcsesRealUsd)}/yr
                    </Text>
                  </View>
                  <View
                    style={[styles.barTrack, { backgroundColor: theme.surfaceSunken }]}
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                  >
                    <View
                      style={[
                        styles.barFill,
                        { width: `${barPct}%`, backgroundColor: theme.accentGraphic },
                      ]}
                    />
                  </View>
                  <Text variant="caption" colorRole="inkMuted" style={styles.tabular}>
                    {row.avgNcsesShareNddPct.toFixed(3)}% of non-defense discretionary (OMB Table
                    8.1) · NSF/NCSES · n = {row.ncsesFyCount} FY
                    {row.ncsesFyCount === 1 ? '' : 's'}
                    {row.annualizedNcsesExStimulusRealUsd !== undefined
                      ? ` · Ex-ARRA: ${formatUsdCompact(row.annualizedNcsesExStimulusRealUsd)}/yr (n = ${row.ncsesExStimulusFyCount})`
                      : ''}
                  </Text>
                </View>

                <Divider />

                <View style={styles.metricBlock}>
                  <View style={styles.metricHeaderRow}>
                    <Text variant="meta" colorRole="inkMuted" style={styles.metricLabel}>
                      ED TITLE III BASELINE (REAL FY24 $/YR)
                    </Text>
                    <Text variant="bodyEmphasis" style={styles.tabular}>
                      {row.annualizedEdBaselineRealUsd !== undefined
                        ? `${formatUsdCompact(row.annualizedEdBaselineRealUsd)}/yr`
                        : 'Not yet compiled'}
                    </Text>
                  </View>
                  <Text variant="caption" colorRole="inkMuted" style={styles.tabular}>
                    {row.annualizedEdBaselineRealUsd !== undefined
                      ? `Part B discretionary + Part F mandatory · n = ${row.edBaselineFyCount} FY${row.edBaselineFyCount === 1 ? '' : 's'}`
                      : 'FY 2001 to FY 2015 annual Title III line items are not yet compiled'}
                  </Text>
                </View>

                {/* Isolated One-Time Streams (explicitly separated from recurring baseline) */}
                <View
                  style={[
                    styles.isolatedBox,
                    { backgroundColor: theme.surfaceSunken, borderColor: theme.border },
                  ]}
                >
                  <Text variant="meta" colorRole="inkMuted" style={styles.isolatedHeading}>
                    ISOLATED ONE-TIME STREAMS (NOT IN RECURRING BASELINE)
                  </Text>
                  <View style={styles.isolatedRow}>
                    <Text variant="caption" colorRole="inkMuted" style={styles.isolatedLabel}>
                      Emergency relief (HEERF 84.425J)
                    </Text>
                    <Text
                      variant="caption"
                      colorRole="ink"
                      style={[styles.boldText, styles.tabular]}
                    >
                      {row.isolatedEmergencyRealUsd > 0
                        ? formatUsdCompact(row.isolatedEmergencyRealUsd)
                        : 'None'}
                      {row.enactedSplitEmergencyRealUsd > 0
                        ? ` (+${formatUsdCompact(row.enactedSplitEmergencyRealUsd)} enacted Dec. 2020)`
                        : ''}
                    </Text>
                  </View>
                  <View style={styles.isolatedRow}>
                    <Text variant="caption" colorRole="inkMuted" style={styles.isolatedLabel}>
                      Capital Financing debt discharge
                    </Text>
                    <Text
                      variant="caption"
                      colorRole="ink"
                      style={[styles.boldText, styles.tabular]}
                    >
                      {row.isolatedDebtDischargeRealUsd > 0
                        ? formatUsdCompact(row.isolatedDebtDischargeRealUsd)
                        : row.enactedSplitDebtDischargeRealUsd > 0
                          ? `Enacted ${formatUsdCompact(row.enactedSplitDebtDischargeRealUsd)} (exec. FY21)`
                          : 'None'}
                    </Text>
                  </View>
                </View>

                <Text variant="caption" colorRole="inkMuted">
                  {row.attributionNote}
                </Text>
              </View>
            </View>
          );
        })}
      </View>

      {/* Primary T1 Federal Citations */}
      <View
        style={[styles.sourcesBox, { backgroundColor: theme.surface, borderColor: theme.border }]}
        testID="presidents-funding-sources"
      >
        <Text variant="meta" colorRole="inkMuted" style={styles.sectionKicker}>
          PRIMARY T1 FEDERAL SOURCES
        </Text>
        {PRIMARY_T1_SOURCES.map((source) => (
          <Link
            key={source.id}
            href={source.url}
            textRole="caption"
            accessibilityLabel={`Open primary source: ${source.label}`}
            testID={`funding-source-${source.id}`}
          >
            {source.label}
          </Link>
        ))}
      </View>

      {/* Five Period-Honest Historical Fiscal Regimes */}
      <View style={styles.sectionBlock} testID="presidents-funding-regimes">
        <View style={styles.regimesHead}>
          <Text variant="meta" colorRole="inkMuted" style={styles.sectionKicker}>
            FIVE PERIOD-HONEST FISCAL REGIMES
          </Text>
          <Text variant="bodySmall" colorRole="inkMuted">
            Pre-1965 presidencies are never plotted as $0 on a modern HBCU axis. Each era is
            measured through its own historical statutory lines.
          </Text>
        </View>

        {regimes.map((regime) => (
          <View
            key={regime.id}
            style={[
              styles.regimeCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                borderLeftColor: regime.allowsDollarComparison
                  ? theme.accentGraphic
                  : theme.borderControl,
              },
            ]}
            testID={`funding-regime-${regime.id}`}
          >
            <View style={styles.regimeTopRow}>
              <Text variant="bodyEmphasis" style={styles.regimeTitle}>
                {regime.label}
              </Text>
              <Text variant="meta" colorRole="accent" style={styles.tabular}>
                {regime.span}
              </Text>
            </View>
            <Text variant="caption" colorRole="ink" style={styles.boldText}>
              {regime.badgeLabel}
            </Text>
            <Text variant="caption" colorRole="inkMuted">
              {regime.methodologyNote}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: space['4'],
    paddingTop: space['1'],
  },
  framingBox: {
    padding: space['4'],
    borderWidth: StyleSheet.hairlineWidth,
    borderTopWidth: 2,
    borderRadius: radius.sm,
    gap: space['2'],
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  kickerText: {
    letterSpacing: 0.7,
    flexShrink: 1,
  },
  sectionBlock: {
    gap: space['3'],
  },
  sectionKicker: {
    letterSpacing: 0.8,
  },
  adminCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  adminHeader: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    paddingVertical: space['2'],
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  adminHeaderText: {
    flex: 1,
    gap: 2,
  },
  openHint: {
    paddingHorizontal: space['2'],
    paddingVertical: space['1'],
  },
  cardBody: {
    padding: space['3'],
    gap: space['3'],
  },
  metricBlock: {
    gap: space['1'],
  },
  metricHeaderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  metricLabel: {
    letterSpacing: 0.5,
    flexShrink: 1,
  },
  barTrack: {
    height: 8,
    width: '100%',
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: radius.sm,
  },
  isolatedBox: {
    padding: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    gap: space['1'],
  },
  isolatedHeading: {
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  isolatedRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  isolatedLabel: {
    flexShrink: 1,
  },
  sourcesBox: {
    padding: space['3'],
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    gap: space['1'],
  },
  regimesHead: {
    gap: space['1'],
  },
  regimeCard: {
    padding: space['3'],
    borderWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: 3,
    borderRadius: radius.sm,
    gap: space['1'],
  },
  regimeTopRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  regimeTitle: {
    flexShrink: 1,
  },
  boldText: {
    fontWeight: '600',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
