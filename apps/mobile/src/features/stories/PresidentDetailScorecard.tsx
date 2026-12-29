/**
 * Calm, hairline-ruled Impact Scorecard for a president's detail screen (`/presidents/[slug]`).
 *
 * Exported contract for `StoryScreen.tsx`:
 *   `<PresidentDetailScorecard slug={story.slug} title={story.title} />`
 *
 * Returns `null` for non-president stories or slugs without a scorecard record.
 * Features typographic score readout, Structural vs Equal toggle, non-cancellable enslavement
 * note (P-04), filter tabs (Documented / Advances / Mixed / Harms), and hairline-ruled
 * primary-sourced rows without bulky 12-tile grids.
 */
import React, { useMemo, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SymbolView } from 'expo-symbols';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  assessmentSources,
  SCORE_LABELS,
  formatSignedScore,
  getPresidentialScoreBreakdown,
  selectScoreView,
  type ScoringLens,
} from '@repo/domain/presidents';
import {
  Divider,
  Link,
  MIN_TOUCH_TARGET,
  Segmented,
  Text,
  WhatThisMeans,
  radius,
  space,
  useConfidenceColors,
  useStatusColors,
  useThemeColors,
} from '@/ui';
import { triggerSelectionHaptic } from '@/lib/haptics';
import { PresidentFiscalLedgerSection } from './PresidentFiscalLedgerSection';
import {
  PRESIDENTIAL_CHROME_ICONS,
  PRESIDENTIAL_VECTOR_ICONS,
  resolveBandTonePalette,
  resolveEnslavementPalette,
  resolveVectorStatePalette,
  type ChromeIconSpec,
  type VectorIconSpec,
} from './presidential-vector-icons';

type DetailFilter = 'all' | 'advances' | 'mixed' | 'harms';

function DetailSymbol({
  spec,
  size,
  color,
}: {
  readonly spec: ChromeIconSpec | VectorIconSpec;
  readonly size: number;
  readonly color: string;
}) {
  if (Platform.OS === 'ios') {
    return (
      <SymbolView
        name={spec.sf}
        size={size}
        type="monochrome"
        tintColor={color}
        resizeMode="scaleAspectFit"
        fallback={<Ionicons name={spec.ion} size={size} color={color} />}
      />
    );
  }
  return <Ionicons name={spec.ion} size={size} color={color} />;
}

export function PresidentDetailScorecard({
  slug,
  title,
}: {
  readonly slug: string;
  readonly title: string;
}): React.ReactElement | null {
  const theme = useThemeColors();
  const confidence = useConfidenceColors();
  const status = useStatusColors();
  const [lens, setLens] = useState<ScoringLens>('structural');
  const [filter, setFilter] = useState<DetailFilter>('all');
  const [expanded, setExpanded] = useState(true);

  const scorecard = getPresidentialScoreBreakdown(slug);

  const documentedCells = useMemo(() => {
    if (!scorecard) return [];
    return scorecard.cells.filter((cell) => cell.assessment !== undefined);
  }, [scorecard]);

  const unscoredInEra = useMemo(() => {
    if (!scorecard) return [];
    return scorecard.cells.filter(
      (cell) => cell.state !== 'not_applicable' && cell.assessment === undefined,
    );
  }, [scorecard]);

  const visibleCells = useMemo(() => {
    if (filter === 'all') return documentedCells;
    if (filter === 'advances') {
      return documentedCells.filter((cell) => typeof cell.state === 'number' && cell.state > 0);
    }
    if (filter === 'mixed') return documentedCells.filter((cell) => cell.state === 0);
    return documentedCells.filter((cell) => typeof cell.state === 'number' && cell.state < 0);
  }, [documentedCells, filter]);

  if (!scorecard) return null;

  const activeScore = selectScoreView(scorecard, lens);
  const bandPalette = resolveBandTonePalette(activeScore.bandTone, theme, confidence, status);
  const enslavement = resolveEnslavementPalette(scorecard.enslavementFlag, theme, confidence);

  const maxPts = Math.max(activeScore.maxPoints, 1);
  const advPct = Math.min(100, Math.round((activeScore.advances / maxPts) * 100));
  const harmPct = Math.min(100, Math.round((activeScore.harms / maxPts) * 100));

  const advancesCount = documentedCells.filter(
    (cell) => typeof cell.state === 'number' && cell.state > 0,
  ).length;
  const harmsCount = documentedCells.filter(
    (cell) => typeof cell.state === 'number' && cell.state < 0,
  ).length;

  return (
    <View
      style={[
        styles.container,
        {
          borderTopColor: theme.ink,
          borderBottomColor: theme.border,
        },
      ]}
      accessibilityLabel={`Impact scorecard for ${title}`}
      testID={`president-detail-scorecard-${slug}`}
    >
      {/* Clean Typographic Header + Right-Aligned Readout */}
      <WhatThisMeans meaningKey="presidentScorecard" />

      <View style={styles.topRow}>
        <View style={styles.headerCol}>
          <Text variant="meta" colorRole="accent" style={styles.kicker}>
            {scorecard.era.label} · {scorecard.documentedCount}/{scorecard.eraApplicableCount} AREAS
          </Text>
          <Text variant="title" isHeading>
            Impact scorecard
          </Text>
          <Text variant="caption" colorRole="inkMuted">
            +{activeScore.advances} points for advances, -{activeScore.harms} for harms (out of{' '}
            {activeScore.maxPoints} possible in this era)
          </Text>
        </View>

        <View
          style={styles.scoreReadout}
          accessibilityLabel={`${title} ${lens === 'structural' ? 'structural' : 'equal weight'} score ${formatSignedScore(activeScore.netIndex)}: plus ${activeScore.advances} advances, minus ${activeScore.harms} harms`}
          testID="detail-scorecard-plate"
        >
          <Text
            variant="headline"
            style={[styles.scoreNum, { color: bandPalette.fg }]}
            testID="detail-scorecard-net-index"
          >
            {formatSignedScore(activeScore.netIndex)}
          </Text>
          <View
            style={[styles.barTrack, { backgroundColor: theme.surfaceSunken }]}
            accessibilityElementsHidden
          >
            {advPct > 0 ? (
              <View
                style={[
                  styles.barFill,
                  { width: `${advPct}%`, backgroundColor: confidence.high.border },
                ]}
              />
            ) : null}
            {harmPct > 0 ? (
              <View
                style={[
                  styles.barFill,
                  { width: `${harmPct}%`, backgroundColor: status.error.border },
                ]}
              />
            ) : null}
          </View>
          <View style={styles.splitRow}>
            <Text variant="caption" style={[styles.tabular, { color: confidence.high.fg }]}>
              +{activeScore.advances}
            </Text>
            <Text variant="caption" colorRole="inkMuted">
              /
            </Text>
            <Text variant="caption" style={[styles.tabular, { color: status.error.fg }]}>
              -{activeScore.harms}
            </Text>
          </View>
        </View>
      </View>

      <Text variant="caption" colorRole="inkMuted" testID="detail-scorecard-rubric-note">
        <Text variant="caption" colorRole="ink" style={styles.boldText}>
          Documented-action rubric (not measured causal effect).
        </Text>{' '}
        Scores weigh documented official acts by legal durability across era-applicable areas, not
        measured population-level causal outcomes.
      </Text>

      <Segmented<ScoringLens>
        options={[
          {
            id: 'structural',
            label: `Structural (${formatSignedScore(scorecard.structural.netIndex)})`,
          },
          {
            id: 'equal',
            label: `Equal (${formatSignedScore(scorecard.netIndex)})`,
          },
        ]}
        value={lens}
        onChange={setLens}
        accessibilityLabel={`Scoring weight lens for ${title}`}
        testID="detail-scorecard-lens"
      />

      {enslavement ? (
        <View
          style={[
            styles.enslavementBox,
            {
              backgroundColor: enslavement.palette.bg,
              borderLeftColor: status.error.border,
            },
          ]}
          testID="detail-scorecard-enslavement"
        >
          <View style={styles.enslavementHead}>
            <DetailSymbol
              spec={PRESIDENTIAL_CHROME_ICONS.enslavement}
              size={14}
              color={status.error.fg}
            />
            <Text variant="caption" style={[styles.boldText, { color: theme.ink, flex: 1 }]}>
              {enslavement.detailHeading} · Outside score arithmetic
            </Text>
          </View>
          <Text variant="bodySmall" colorRole="ink">
            {scorecard.enslavementDetail}
          </Text>
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          expanded ? `Hide documented areas for ${title}` : `Show documented areas for ${title}`
        }
        accessibilityState={{ expanded }}
        onPress={() => {
          triggerSelectionHaptic();
          setExpanded((prev) => !prev);
        }}
        style={({ pressed }) => [
          styles.collapseBar,
          {
            borderColor: theme.border,
            backgroundColor: pressed ? theme.surfacePressed : 'transparent',
          },
        ]}
        testID="detail-scorecard-toggle"
      >
        <Text variant="caption" colorRole="ink" style={styles.boldText}>
          {expanded
            ? `Hide documented areas (${documentedCells.length})`
            : `Show documented areas (${documentedCells.length})`}
        </Text>
        <DetailSymbol
          spec={
            expanded ? PRESIDENTIAL_CHROME_ICONS.chevronUp : PRESIDENTIAL_CHROME_ICONS.chevronDown
          }
          size={14}
          color={theme.inkMuted}
        />
      </Pressable>

      {expanded ? (
        <View style={styles.expandedContent}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterBar}
          >
            {(
              [
                { id: 'all', label: `All (${documentedCells.length})` },
                { id: 'advances', label: `Advances (${advancesCount})` },
                { id: 'mixed', label: `Mixed (${scorecard.mixedCount})` },
                { id: 'harms', label: `Harms (${harmsCount})` },
              ] as const
            ).map((tab) => {
              const selected = filter === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setFilter(tab.id);
                  }}
                  style={({ pressed }) => [
                    styles.filterPill,
                    {
                      backgroundColor: selected
                        ? theme.ink
                        : pressed
                          ? theme.surfacePressed
                          : 'transparent',
                      borderColor: selected ? theme.ink : theme.borderControl,
                    },
                  ]}
                  testID={`detail-filter-${tab.id}`}
                >
                  <Text variant="caption" colorRole={selected ? 'inverseInk' : 'ink'}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.rowsList}>
            {visibleCells.map((cell, index) => {
              const assessment = cell.assessment!;
              const cellPalette = resolveVectorStatePalette(cell.state, theme, confidence, status);
              return (
                <View key={cell.vector} testID={`detail-vector-row-${cell.vector}`}>
                  {index > 0 ? <Divider /> : null}
                  <View style={styles.vectorRow}>
                    <View style={styles.vectorRowHead}>
                      <View style={styles.vectorRowTitleWrap}>
                        <DetailSymbol
                          spec={PRESIDENTIAL_VECTOR_ICONS[cell.vector]}
                          size={15}
                          color={theme.accent}
                        />
                        <Text variant="bodyEmphasis" style={styles.vectorRowTitle}>
                          {cell.label}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.scoreBadge,
                          {
                            backgroundColor: cellPalette.bg,
                            borderColor: cellPalette.border,
                          },
                        ]}
                      >
                        <Text
                          variant="caption"
                          style={[styles.scoreBadgeText, { color: cellPalette.fg }]}
                        >
                          {typeof cell.state === 'number' ? SCORE_LABELS[cell.state] : 'No act'}
                        </Text>
                      </View>
                    </View>

                    <Text variant="bodySmall" colorRole="ink" style={styles.tabular}>
                      <Text variant="bodySmall" style={styles.boldText}>
                        {assessment.act}
                      </Text>
                      {' · '}
                      {assessment.year}
                      {' · '}
                      {assessment.role}
                      {cell.instrument ? (
                        <Text variant="caption" colorRole="inkMuted">
                          {' · '}
                          {cell.instrument.shortLabel} (
                          {cell.weightedPoints !== undefined
                            ? formatSignedScore(cell.weightedPoints)
                            : '0'}{' '}
                          wtd)
                        </Text>
                      ) : null}
                    </Text>

                    <Text variant="bodySmall" colorRole="inkMuted">
                      {assessment.note}
                    </Text>

                    {assessmentSources(assessment).map((src, srcIdx) => (
                      <Link
                        key={src.url}
                        href={src.url}
                        textRole="caption"
                        accessibilityLabel={`Open source: ${src.label}`}
                        testID={
                          srcIdx === 0
                            ? `detail-vector-source-${cell.vector}`
                            : `detail-vector-source-${cell.vector}-${srcIdx}`
                        }
                      >
                        {`Source: ${src.label}`}
                      </Link>
                    ))}
                  </View>
                </View>
              );
            })}
          </View>

          {filter === 'all' && unscoredInEra.length > 0 ? (
            <Text variant="caption" colorRole="inkMuted" style={styles.unscoredLine}>
              No major documented act in {scorecard.era.label} baseline:{' '}
              {unscoredInEra.map((cell) => cell.label).join(', ')}.
            </Text>
          ) : null}
        </View>
      ) : null}

      <PresidentFiscalLedgerSection slug={slug} title={title} testIDPrefix="detail-fiscal" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderTopWidth: 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: space['4'],
    gap: space['3'],
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space['3'],
  },
  headerCol: {
    flex: 1,
    gap: space['1'],
  },
  kicker: {
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  scoreReadout: {
    minWidth: 82,
    alignItems: 'flex-end',
    gap: space['1'],
  },
  scoreNum: {
    fontVariant: ['tabular-nums'],
  },
  barTrack: {
    width: 72,
    height: 4,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  boldText: {
    fontWeight: '600',
  },
  enslavementBox: {
    padding: space['3'],
    borderLeftWidth: 3,
    gap: space['1'],
  },
  enslavementHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  collapseBar: {
    minHeight: MIN_TOUCH_TARGET,
    paddingVertical: space['2'],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  expandedContent: {
    gap: space['3'],
  },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  filterPill: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowsList: {
    gap: 0,
  },
  vectorRow: {
    paddingVertical: space['3'],
    gap: space['2'],
  },
  vectorRowHead: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  vectorRowTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    flexShrink: 1,
  },
  vectorRowTitle: {
    flexShrink: 1,
  },
  scoreBadge: {
    paddingHorizontal: space['2'],
    paddingVertical: 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
  },
  scoreBadgeText: {
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  unscoredLine: {
    paddingTop: space['1'],
  },
});
