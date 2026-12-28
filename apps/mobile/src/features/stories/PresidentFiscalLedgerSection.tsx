/**
 * Inline Federal HBCU & Institutional Fiscal Ledger section (`#fiscal-ledger` parity)
 * shared by `PresidentDetailScorecard` and `PresidentScorecardSheet`.
 *
 * Strictly obeys P-02 Evidence Honesty:
 * - Sits outside the 12-area rubric score arithmetic.
 * - Shows the president's period-honest `FiscalRegimeMeta` badge and methodology note so
 *   pre-1965 presidents are never presented as $0 on a modern HBCU axis.
 * - Keeps recurring baselines (NSF/NCSES S&E and ED Title III Part B + Part F) visually
 *   separated from one-time emergency relief (HEERF 84.425J) and Capital Financing debt discharge.
 */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { formatUsdCompact, getPresidentialFiscalLedger } from '@repo/domain/presidents';
import { Divider, Link, Text, WhatThisMeans, radius, space, useThemeColors } from '@/ui';

export type PresidentFiscalLedgerSectionProps = {
  readonly slug: string;
  readonly title: string;
  readonly compact?: boolean;
  readonly testIDPrefix?: string;
};

export function PresidentFiscalLedgerSection({
  slug,
  title,
  compact = false,
  testIDPrefix = 'detail-fiscal',
}: PresidentFiscalLedgerSectionProps): React.ReactElement | null {
  const theme = useThemeColors();
  const fiscalLedger = getPresidentialFiscalLedger(slug);

  if (!fiscalLedger) return null;

  const hasModernFigures =
    fiscalLedger.annualizedNcsesRealUsd !== undefined ||
    fiscalLedger.annualizedEdBaselineRealUsd !== undefined ||
    fiscalLedger.isolatedEmergencyRealUsd > 0 ||
    fiscalLedger.isolatedDebtDischargeRealUsd > 0;

  return (
    <View
      style={[
        styles.section,
        {
          borderTopColor: theme.border,
          paddingTop: compact ? space['3'] : space['4'],
        },
      ]}
      accessibilityLabel={`Federal HBCU and institutional funding ledger for ${title}`}
      testID={`${testIDPrefix}-ledger`}
    >
      <View style={styles.headerBlock}>
        <View style={styles.badgeRow}>
          <View
            style={[
              styles.regimeBadge,
              {
                backgroundColor: theme.surfaceSunken,
                borderColor: theme.borderControl,
              },
            ]}
            testID={`${testIDPrefix}-regime-badge`}
          >
            <Text variant="meta" colorRole="accent" style={styles.boldText}>
              {fiscalLedger.regimeMeta.badgeLabel}
            </Text>
          </View>
          <Text variant="meta" colorRole="inkMuted" style={styles.tabular}>
            {fiscalLedger.regimeMeta.span}
          </Text>
        </View>

        <Text variant={compact ? 'bodyEmphasis' : 'title'} isHeading={!compact}>
          Federal HBCU &amp; institutional funding ledger
        </Text>

        <Text variant="caption" colorRole="inkMuted">
          Tracked separately from the scorecard. Congress sets the budget; presidents sign bills and
          agencies spend funds.
        </Text>

        <WhatThisMeans meaningKey="hbcuFunding" />

        <Text variant="bodySmall" colorRole="ink">
          {fiscalLedger.coverageNote}
        </Text>

        {!compact ? (
          <Text variant="caption" colorRole="inkMuted" testID={`${testIDPrefix}-methodology`}>
            {fiscalLedger.regimeMeta.methodologyNote}
          </Text>
        ) : null}
      </View>

      {hasModernFigures ? (
        <View style={styles.statsStack} testID={`${testIDPrefix}-stats`}>
          {fiscalLedger.annualizedNcsesRealUsd !== undefined ? (
            <View
              style={[
                styles.statCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Text variant="meta" colorRole="inkMuted" style={styles.statKicker}>
                FEDERAL SCIENCE &amp; RESEARCH FUNDING TO HBCUS (AVG/YR)
              </Text>
              <Text variant="title" style={styles.tabular}>
                {formatUsdCompact(fiscalLedger.annualizedNcsesRealUsd)}/yr
              </Text>
              <Text variant="caption" colorRole="inkMuted" style={styles.tabular}>
                Adjusted to 2024 dollars · {fiscalLedger.avgNcsesShareNddPct?.toFixed(3)}% of
                federal non-defense budget · NSF/NCSES ({fiscalLedger.ncsesRows.length} audited FY
                {fiscalLedger.ncsesRows.length === 1 ? '' : 's'})
              </Text>
            </View>
          ) : null}

          {fiscalLedger.annualizedEdBaselineRealUsd !== undefined ? (
            <View
              style={[
                styles.statCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Text variant="meta" colorRole="inkMuted" style={styles.statKicker}>
                RECURRING ED TITLE III BASELINE (AVG/YR)
              </Text>
              <Text variant="title" style={styles.tabular}>
                {formatUsdCompact(fiscalLedger.annualizedEdBaselineRealUsd)}/yr
              </Text>
              <Text variant="caption" colorRole="inkMuted" style={styles.tabular}>
                Part B discretionary + Part F mandatory (Constant FY 2024 USD)
                {fiscalLedger.avgEdBaselineShareNddPct !== undefined
                  ? ` · ${fiscalLedger.avgEdBaselineShareNddPct.toFixed(3)}% non-defense discretionary`
                  : ''}
              </Text>
            </View>
          ) : null}

          {fiscalLedger.isolatedEmergencyRealUsd > 0 ? (
            <View
              style={[
                styles.isolatedCard,
                {
                  backgroundColor: theme.surfaceSunken,
                  borderColor: theme.border,
                  borderLeftColor: theme.accent,
                },
              ]}
            >
              <Text variant="meta" colorRole="accent" style={styles.statKicker}>
                ISOLATED ONE-TIME EMERGENCY RELIEF (EXCLUDED FROM BASELINE)
              </Text>
              <Text variant="title" style={styles.tabular}>
                {formatUsdCompact(fiscalLedger.isolatedEmergencyRealUsd)}
              </Text>
              <Text variant="caption" colorRole="inkMuted">
                HEERF 84.425J pandemic allocation (Constant FY 2024 USD; never stacked onto annual
                recurring appropriations)
              </Text>
            </View>
          ) : null}

          {fiscalLedger.isolatedDebtDischargeRealUsd > 0 ? (
            <View
              style={[
                styles.isolatedCard,
                {
                  backgroundColor: theme.surfaceSunken,
                  borderColor: theme.border,
                  borderLeftColor: theme.borderControl,
                },
              ]}
            >
              <Text variant="meta" colorRole="inkMuted" style={styles.statKicker}>
                ISOLATED CAPITAL FINANCING DEBT DISCHARGE (EXCLUDED FROM BASELINE)
              </Text>
              <Text variant="title" style={styles.tabular}>
                {formatUsdCompact(fiscalLedger.isolatedDebtDischargeRealUsd)}
              </Text>
              <Text variant="caption" colorRole="inkMuted">
                Enacted Dec. 2020 (P.L. 116-260) and executed by ED in 2021 (Constant FY 2024 USD)
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {fiscalLedger.milestones.length > 0 ? (
        <View style={styles.milestonesWrap} testID={`${testIDPrefix}-milestones`}>
          <Text variant="meta" colorRole="inkMuted" style={styles.statKicker}>
            DOCUMENTED FISCAL MILESTONES
          </Text>
          {fiscalLedger.milestones.map((milestone, index) => (
            <View key={`${milestone.year}-${milestone.title}`}>
              {index > 0 ? <Divider /> : null}
              <View style={styles.milestoneRow}>
                <Text variant="bodySmall" colorRole="ink" style={styles.tabular}>
                  <Text variant="bodySmall" style={styles.boldText}>
                    {milestone.title}
                  </Text>
                  {' · '}
                  {milestone.year}
                  {' · '}
                  {milestone.role}
                </Text>
                <Text variant="bodySmall" colorRole="inkMuted">
                  {milestone.detail}
                </Text>
                <Link
                  href={milestone.sourceUrl}
                  textRole="caption"
                  accessibilityLabel={`Open source: ${milestone.sourceLabel}`}
                  testID={`${testIDPrefix}-source-${index}`}
                >
                  {`Source: ${milestone.sourceLabel}`}
                </Link>
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: space['3'],
  },
  headerBlock: {
    gap: space['2'],
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space['2'],
  },
  regimeBadge: {
    paddingHorizontal: space['2'],
    paddingVertical: space['1'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    flexShrink: 1,
  },
  statsStack: {
    gap: space['2'],
  },
  statCard: {
    padding: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    gap: space['1'],
  },
  isolatedCard: {
    padding: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: 3,
    gap: space['1'],
  },
  statKicker: {
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  milestonesWrap: {
    gap: space['1'],
  },
  milestoneRow: {
    paddingVertical: space['2'],
    gap: space['1'],
  },
  boldText: {
    fontWeight: '600',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
