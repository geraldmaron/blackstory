/**
 * Self-contained 12-vector Impact Scorecard for a president's detail screen (`/presidents/[slug]`).
 *
 * Exported contract for `StoryScreen.tsx`:
 *   `<PresidentDetailScorecard slug={story.slug} title={story.title} />`
 *
 * Returns `null` for non-president stories or slugs without a scorecard record.
 * Features Structural vs Equal Weight toggle, un-cancelled Advances/Harms score plate (P-02),
 * non-cancellable enslavement standing note (P-04), collapsible 12-area matrix & filterable
 * primary-sourced assessments with tappable source links.
 */
import React, { useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { SymbolView } from 'expo-symbols';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  SCORE_LABELS,
  SCORE_SHORT,
  formatSignedScore,
  getPresidentialScoreBreakdown,
  selectScoreView,
  type ImpactVectorKey,
  type ScoringLens,
} from '@repo/domain/presidents';
import {
  Link,
  MIN_TOUCH_TARGET,
  NavIcon,
  Segmented,
  Text,
  linesForFontScale,
  radius,
  space,
  useConfidenceColors,
  useStatusColors,
  useThemeColors,
} from '@/ui';
import { triggerSelectionHaptic } from '@/lib/haptics';
import {
  PRESIDENTIAL_CHROME_ICONS,
  PRESIDENTIAL_VECTOR_ICONS,
  resolveBandTonePalette,
  resolveEnslavementPalette,
  resolveVectorStatePalette,
  vectorChipLabel,
  vectorStateAccessibilityLabel,
  type ChromeIconSpec,
  type VectorIconSpec,
} from './presidential-vector-icons';

type DetailFilter = 'all' | 'advances' | 'mixed' | 'harms' | ImpactVectorKey;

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
  const { fontScale } = useWindowDimensions();
  const [lens, setLens] = useState<ScoringLens>('structural');
  const [filter, setFilter] = useState<DetailFilter>('all');
  const [expanded, setExpanded] = useState(true);

  const scorecard = getPresidentialScoreBreakdown(slug);

  const visibleCells = useMemo(() => {
    if (!scorecard) return [];
    if (filter === 'all') return scorecard.cells;
    if (filter === 'advances') {
      return scorecard.cells.filter((cell) => typeof cell.state === 'number' && cell.state > 0);
    }
    if (filter === 'mixed') {
      return scorecard.cells.filter((cell) => cell.state === 0);
    }
    if (filter === 'harms') {
      return scorecard.cells.filter((cell) => typeof cell.state === 'number' && cell.state < 0);
    }
    return scorecard.cells.filter((cell) => cell.vector === filter);
  }, [scorecard, filter]);

  if (!scorecard) return null;

  const activeScore = selectScoreView(scorecard, lens);
  const bandPalette = resolveBandTonePalette(activeScore.bandTone, theme, confidence, status);
  const enslavement = resolveEnslavementPalette(scorecard.enslavementFlag, theme, confidence);

  const maxPts = Math.max(activeScore.maxPoints, 1);
  const advPct = Math.min(100, Math.round((activeScore.advances / maxPts) * 100));
  const harmPct = Math.min(100, Math.round((activeScore.harms / maxPts) * 100));

  const advancesCount = scorecard.cells.filter(
    (cell) => typeof cell.state === 'number' && cell.state > 0,
  ).length;
  const harmsCount = scorecard.cells.filter(
    (cell) => typeof cell.state === 'number' && cell.state < 0,
  ).length;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          borderTopColor: theme.ink,
        },
      ]}
      accessibilityLabel={`12-area impact scorecard for ${title}`}
      testID={`president-detail-scorecard-${slug}`}
    >
      {/* Header + Score Plate */}
      <View style={styles.topSection}>
        <View style={styles.headerTextCol}>
          <View style={styles.kickerRow}>
            <NavIcon name="institution" size={16} color={theme.accent} />
            <Text variant="meta" colorRole="accent" style={styles.kicker}>
              {scorecard.era.label} · {scorecard.eraApplicableCount} era areas
            </Text>
          </View>
          <Text variant="title" isHeading>
            Impact across 12 areas
          </Text>
          <Text variant="bodySmall" colorRole="inkMuted">
            +{activeScore.advances} advance points minus {activeScore.harms} harm points
            {scorecard.mixedCount > 0 ? `, ${scorecard.mixedCount} mixed` : ''} across{' '}
            {scorecard.eraApplicableCount} areas (baseline {activeScore.maxPoints}) yields{' '}
            <Text variant="bodySmall" style={styles.boldText}>
              {formatSignedScore(activeScore.netIndex)}
            </Text>
            .
          </Text>
        </View>

        <View
          style={[
            styles.scorePlate,
            {
              backgroundColor: bandPalette.bg,
              borderColor: bandPalette.border,
            },
          ]}
          accessibilityLabel={`${title} ${lens === 'structural' ? 'structural' : 'equal weight'} score ${formatSignedScore(activeScore.netIndex)}: plus ${activeScore.advances} advances, minus ${activeScore.harms} harms`}
          testID="detail-scorecard-plate"
        >
          <Text variant="meta" style={[styles.plateEyebrow, { color: bandPalette.fg }]}>
            {lens === 'structural' ? 'Structural' : 'Equal weight'}
          </Text>
          <Text
            variant="headline"
            style={[styles.plateValue, { color: bandPalette.fg }]}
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
              +{activeScore.advances} adv
            </Text>
            <Text variant="caption" colorRole="inkMuted">
              ·
            </Text>
            <Text variant="caption" style={[styles.tabular, { color: status.error.fg }]}>
              -{activeScore.harms} harm
            </Text>
          </View>
        </View>
      </View>

      {/* Structural vs Equal Weight Lens Toggle */}
      <View style={styles.lensRow}>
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
      </View>

      {/* Non-cancellable enslavement standing note (P-04) */}
      {enslavement ? (
        <View
          style={[
            styles.enslavementBox,
            {
              backgroundColor: enslavement.palette.bg,
              borderColor: enslavement.palette.border,
              borderLeftColor: theme.accent,
            },
          ]}
          testID="detail-scorecard-enslavement"
        >
          <View style={styles.enslavementHead}>
            <DetailSymbol
              spec={PRESIDENTIAL_CHROME_ICONS.enslavement}
              size={15}
              color={theme.accent}
            />
            <Text variant="caption" style={[styles.boldText, { color: theme.ink, flex: 1 }]}>
              {enslavement.detailHeading} · Recorded outside score arithmetic
            </Text>
          </View>
          <Text variant="bodySmall" colorRole="ink">
            {scorecard.enslavementDetail}
          </Text>
        </View>
      ) : null}

      {/* Collapsible Toggle for the 12-area breakdown */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          expanded ? `Hide 12-area breakdown for ${title}` : `Show 12-area breakdown for ${title}`
        }
        accessibilityState={{ expanded }}
        onPress={() => {
          triggerSelectionHaptic();
          setExpanded((prev) => !prev);
        }}
        style={({ pressed }) => [
          styles.collapseBar,
          {
            backgroundColor: pressed ? theme.surfacePressed : theme.surfaceRaised,
            borderColor: theme.border,
          },
        ]}
        testID="detail-scorecard-toggle"
      >
        <Text variant="bodySmall" style={styles.boldText}>
          {expanded
            ? `Hide 12-area breakdown (${scorecard.documentedCount} documented)`
            : `Show 12-area breakdown (${scorecard.documentedCount} documented)`}
        </Text>
        <DetailSymbol
          spec={
            expanded ? PRESIDENTIAL_CHROME_ICONS.chevronUp : PRESIDENTIAL_CHROME_ICONS.chevronDown
          }
          size={15}
          color={theme.inkMuted}
        />
      </Pressable>

      {expanded ? (
        <View style={styles.expandedContent}>
          {/* Interactive 12-Vector Matrix */}
          <View style={styles.matrixGrid} accessibilityLabel={`12 impact areas for ${title}`}>
            {scorecard.cells.map((cell) => {
              const isSelected = filter === cell.vector;
              const glyph = cell.state === 'not_applicable' ? 'n/a' : SCORE_SHORT[cell.state];
              const cellPalette = resolveVectorStatePalette(cell.state, theme, confidence, status);
              return (
                <Pressable
                  key={cell.vector}
                  accessibilityRole="button"
                  accessibilityLabel={vectorStateAccessibilityLabel(cell.label, cell.state)}
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setFilter(isSelected ? 'all' : cell.vector);
                  }}
                  style={({ pressed }) => [
                    styles.matrixCell,
                    {
                      backgroundColor: pressed ? theme.surfacePressed : cellPalette.bg,
                      borderColor: isSelected ? theme.accent : cellPalette.border,
                      borderWidth: isSelected ? 2 : StyleSheet.hairlineWidth,
                    },
                  ]}
                  testID={`detail-vector-cell-${cell.vector}`}
                >
                  <View style={styles.matrixCellTop}>
                    <DetailSymbol
                      spec={PRESIDENTIAL_VECTOR_ICONS[cell.vector]}
                      size={13}
                      color={cellPalette.fg}
                    />
                    <Text
                      variant="caption"
                      style={[styles.matrixScore, { color: cellPalette.fg }]}
                      maxFontSizeMultiplier={1.3}
                    >
                      {glyph}
                    </Text>
                  </View>
                  <Text
                    variant="caption"
                    numberOfLines={linesForFontScale(1, fontScale, 2)}
                    maxFontSizeMultiplier={1.2}
                    style={[styles.matrixLabel, { color: cellPalette.fg }]}
                  >
                    {vectorChipLabel(cell.vector)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Filter Tabs */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterBar}
          >
            {(
              [
                { id: 'all', label: `All (${scorecard.cells.length})` },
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
                          : theme.surfaceRaised,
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

          {/* Vector Rows */}
          <View style={styles.rowsList}>
            {visibleCells.map((cell) => {
              const assessment = cell.assessment;
              const cellPalette = resolveVectorStatePalette(cell.state, theme, confidence, status);
              return (
                <View
                  key={cell.vector}
                  style={[
                    styles.vectorRow,
                    {
                      backgroundColor:
                        assessment !== undefined ? theme.surfaceRaised : theme.surface,
                      borderColor: theme.border,
                    },
                  ]}
                  testID={`detail-vector-row-${cell.vector}`}
                >
                  <View style={styles.vectorRowHead}>
                    <View style={styles.vectorRowTitleWrap}>
                      <DetailSymbol
                        spec={PRESIDENTIAL_VECTOR_ICONS[cell.vector]}
                        size={16}
                        color={assessment !== undefined ? theme.accent : theme.inkMuted}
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
                        {typeof cell.state === 'number'
                          ? SCORE_LABELS[cell.state]
                          : cell.state === 'not_applicable'
                            ? 'Out of era (n/a)'
                            : 'No major act'}
                      </Text>
                    </View>
                  </View>

                  {assessment ? (
                    <>
                      {cell.instrument ? (
                        <View style={styles.weightRow}>
                          <View
                            style={[
                              styles.tierPill,
                              {
                                backgroundColor: theme.surface,
                                borderColor: theme.border,
                              },
                            ]}
                          >
                            <Text variant="caption" colorRole="ink">
                              {cell.instrument.shortLabel}
                            </Text>
                          </View>
                          <Text variant="caption" colorRole="inkMuted" style={styles.tabular}>
                            Domain {cell.domainWeight}x · Weighted{' '}
                            {cell.weightedPoints !== undefined
                              ? formatSignedScore(cell.weightedPoints)
                              : '0'}
                          </Text>
                        </View>
                      ) : null}

                      <Text variant="bodySmall" colorRole="ink" style={styles.tabular}>
                        <Text variant="bodySmall" style={styles.boldText}>
                          {assessment.act}
                        </Text>
                        {' · '}
                        {assessment.year}
                        {' · '}
                        {assessment.role}
                      </Text>

                      <Text variant="bodySmall" colorRole="inkMuted">
                        {assessment.note}
                      </Text>

                      <Link
                        href={assessment.sourceUrl}
                        textRole="caption"
                        accessibilityLabel={`Open source: ${assessment.sourceLabel}`}
                        testID={`detail-vector-source-${cell.vector}`}
                      >
                        {`Source: ${assessment.sourceLabel}`}
                      </Link>
                    </>
                  ) : (
                    <Text variant="caption" colorRole="inkMuted">
                      {cell.state === 'not_applicable'
                        ? `Not applicable during the ${scorecard.era.label} era (${scorecard.era.spanLabel}); excluded from this era baseline.`
                        : `No major documented presidential statute, executive order, or federal action in this area during this term. Included in the ${scorecard.eraApplicableCount}-area era baseline.`}
                    </Text>
                  )}
                </View>
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: StyleSheet.hairlineWidth,
    borderTopWidth: 2,
    borderRadius: radius.none,
    padding: space['3'],
    gap: space['3'],
  },
  topSection: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space['3'],
  },
  headerTextCol: {
    flex: 1,
    gap: space['1'],
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  kicker: {
    flex: 1,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  boldText: {
    fontWeight: '600',
  },
  scorePlate: {
    minWidth: 108,
    paddingHorizontal: space['2'],
    paddingVertical: space['2'],
    borderWidth: 1,
    borderRadius: radius.none,
    alignItems: 'center',
    gap: 4,
  },
  plateEyebrow: {
    fontSize: 11,
    lineHeight: 14,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  plateValue: {
    fontVariant: ['tabular-nums'],
  },
  barTrack: {
    width: '100%',
    height: 6,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  lensRow: {
    alignItems: 'flex-start',
  },
  enslavementBox: {
    padding: space['3'],
    borderWidth: StyleSheet.hairlineWidth,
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
    paddingHorizontal: space['3'],
    paddingVertical: space['2'],
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  expandedContent: {
    gap: space['3'],
  },
  matrixGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space['1'],
  },
  matrixCell: {
    width: '23.8%',
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: 6,
    paddingVertical: 6,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  matrixCellTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  matrixScore: {
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  matrixLabel: {
    fontSize: 11,
    lineHeight: 14,
  },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  filterPill: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    paddingVertical: space['1'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowsList: {
    gap: space['2'],
  },
  vectorRow: {
    padding: space['3'],
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.none,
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
    paddingVertical: 3,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
  },
  scoreBadgeText: {
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  weightRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space['2'],
  },
  tierPill: {
    paddingHorizontal: space['2'],
    paddingVertical: 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
  },
});
