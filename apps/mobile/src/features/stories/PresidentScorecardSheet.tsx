/**
 * Native modal sheet for inspecting any president's 12-vector impact breakdown from
 * `PresidentsScreen`. Shows Structural vs Equal weight score plate, un-cancelled advances
 * and harms (P-02), non-cancellable enslavement note (P-04), every documented act with
 * legal durability tier, domain weight, evidence note, and tappable primary source link.
 */
import { useEffect, useRef } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SymbolView } from 'expo-symbols';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { StoryListItemV1 } from '@repo/public-contracts/v1/story';
import {
  assessmentSources,
  SCORE_LABELS,
  formatSignedScore,
  selectScoreView,
  type ImpactVectorKey,
  type PresidentialScoreBreakdown,
  type ScoringLens,
} from '@repo/domain/presidents';
import {
  Button,
  Divider,
  Link,
  MIN_TOUCH_TARGET,
  Segmented,
  Text,
  linesForFontScale,
  radius,
  space,
  useBackDismiss,
  useConfidenceColors,
  useStatusColors,
  useThemeColors,
} from '@/ui';
import { triggerLightImpact, triggerSelectionHaptic } from '@/lib/haptics';
import { plainRangeText } from '../record-facts/record-facts';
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

function SheetSymbol({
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

export type PresidentScorecardSheetProps = {
  readonly visible: boolean;
  readonly president: StoryListItemV1 | null;
  readonly scorecard: PresidentialScoreBreakdown | undefined;
  readonly lens: ScoringLens;
  readonly onLensChange: (lens: ScoringLens) => void;
  readonly focusVector: ImpactVectorKey | null;
  readonly onClose: () => void;
  readonly onOpenFullRecord: (president: StoryListItemV1) => void;
  readonly hasPrev: boolean;
  readonly hasNext: boolean;
  readonly onPrev: () => void;
  readonly onNext: () => void;
};

export function PresidentScorecardSheet({
  visible,
  president,
  scorecard,
  lens,
  onLensChange,
  focusVector,
  onClose,
  onOpenFullRecord,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
}: PresidentScorecardSheetProps) {
  const theme = useThemeColors();
  const confidence = useConfidenceColors();
  const status = useStatusColors();
  const safeInsets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const scrollRef = useRef<ScrollView>(null);
  const vectorYRef = useRef<Partial<Record<ImpactVectorKey, number>>>({});

  useBackDismiss(visible, onClose);

  useEffect(() => {
    if (!visible || !focusVector) return;
    const y = vectorYRef.current[focusVector];
    if (y !== undefined) {
      scrollRef.current?.scrollTo({ y: Math.max(0, y - space['3']), animated: true });
    }
  }, [visible, focusVector, president?.slug]);

  if (!visible || !president || !scorecard) {
    return null;
  }

  const activeScore = selectScoreView(scorecard, lens);
  const bandPalette = resolveBandTonePalette(activeScore.bandTone, theme, confidence, status);
  const enslavement = resolveEnslavementPalette(scorecard.enslavementFlag, theme, confidence);
  const scoredCells = scorecard.cells.filter(
    (cell) => typeof cell.state === 'number' && cell.assessment,
  );
  const unscoredInEra = scorecard.cells.filter((cell) => cell.state === 'no_documented_action');

  const maxPts = Math.max(activeScore.maxPoints, 1);
  const advPct = Math.min(100, Math.round((activeScore.advances / maxPts) * 100));
  const harmPct = Math.min(100, Math.round((activeScore.harms / maxPts) * 100));
  const ordinal = president.collection?.positionLabel ?? '';
  const years = plainRangeText(president.eraLabel);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.sheetRoot,
          {
            backgroundColor: theme.canvas,
            paddingTop: Platform.OS === 'ios' ? space['2'] : Math.max(safeInsets.top, space['2']),
            paddingBottom: Math.max(safeInsets.bottom, space['3']),
          },
        ]}
        onAccessibilityEscape={onClose}
        testID="president-scorecard-sheet"
      >
        {Platform.OS === 'ios' ? (
          <View
            style={[styles.grabber, { backgroundColor: theme.borderControl }]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            testID="scorecard-sheet-grabber"
          />
        ) : null}
        {/* Sheet Header */}
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <View style={styles.headerIdentity}>
            <Text
              variant="meta"
              colorRole="inkMuted"
              numberOfLines={linesForFontScale(1, fontScale, 2)}
              style={styles.kicker}
            >
              {[ordinal, years].filter(Boolean).join(' · ')}
            </Text>
            <Text
              variant="title"
              isHeading
              numberOfLines={linesForFontScale(2, fontScale, 3)}
              testID="scorecard-sheet-title"
            >
              {president.title}
            </Text>
            <Text
              variant="caption"
              colorRole="inkMuted"
              numberOfLines={linesForFontScale(1, fontScale, 2)}
            >
              {scorecard.era.label} · {scorecard.documentedCount} of {scorecard.eraApplicableCount}{' '}
              era areas documented
            </Text>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous president"
              accessibilityState={{ disabled: !hasPrev }}
              disabled={!hasPrev}
              onPress={() => {
                triggerSelectionHaptic();
                onPrev();
              }}
              style={({ pressed }) => [
                styles.iconBtn,
                {
                  borderColor: theme.borderControl,
                  backgroundColor: pressed ? theme.surfacePressed : theme.surface,
                  opacity: hasPrev ? 1 : 0.4,
                },
              ]}
              testID="scorecard-sheet-prev"
            >
              <SheetSymbol
                spec={PRESIDENTIAL_CHROME_ICONS.chevronLeft}
                size={16}
                color={theme.ink}
              />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next president"
              accessibilityState={{ disabled: !hasNext }}
              disabled={!hasNext}
              onPress={() => {
                triggerSelectionHaptic();
                onNext();
              }}
              style={({ pressed }) => [
                styles.iconBtn,
                {
                  borderColor: theme.borderControl,
                  backgroundColor: pressed ? theme.surfacePressed : theme.surface,
                  opacity: hasNext ? 1 : 0.4,
                },
              ]}
              testID="scorecard-sheet-next"
            >
              <SheetSymbol
                spec={PRESIDENTIAL_CHROME_ICONS.chevronRight}
                size={16}
                color={theme.ink}
              />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close evidence breakdown"
              onPress={() => {
                triggerLightImpact();
                onClose();
              }}
              style={({ pressed }) => [
                styles.iconBtn,
                {
                  borderColor: theme.borderControl,
                  backgroundColor: pressed ? theme.surfacePressed : theme.surface,
                },
              ]}
              testID="scorecard-sheet-close"
            >
              <SheetSymbol spec={PRESIDENTIAL_CHROME_ICONS.close} size={16} color={theme.ink} />
            </Pressable>
          </View>
        </View>

        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator
        >
          {/* Score Plate + Lens Switch */}
          <View
            style={[
              styles.scorePanel,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                borderTopColor: theme.ink,
              },
            ]}
          >
            <View style={styles.scoreRow}>
              <View
                style={[
                  styles.scorePlate,
                  {
                    backgroundColor: bandPalette.bg,
                    borderColor: bandPalette.border,
                  },
                ]}
                accessibilityLabel={`${lens === 'structural' ? 'Structural' : 'Equal weight'} score ${formatSignedScore(activeScore.netIndex)}, plus ${activeScore.advances} advances, minus ${activeScore.harms} harms`}
              >
                <Text variant="meta" style={[styles.plateEyebrow, { color: bandPalette.fg }]}>
                  {lens === 'structural' ? 'Structural' : 'Equal weight'}
                </Text>
                <Text
                  variant="headline"
                  style={[styles.plateValue, { color: bandPalette.fg }]}
                  testID="scorecard-sheet-score"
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

              <View style={styles.scoreMetaCol}>
                <Text variant="bodyEmphasis">{activeScore.bandLabel}</Text>
                <Text variant="caption" colorRole="inkMuted" style={styles.formulaText}>
                  {activeScore.formulaText}
                </Text>
                {scorecard.mixedCount > 0 ? (
                  <Text variant="caption" colorRole="inkMuted">
                    {scorecard.mixedCount} mixed area{scorecard.mixedCount === 1 ? '' : 's'}
                  </Text>
                ) : null}
              </View>
            </View>

            <Segmented<ScoringLens>
              options={[
                { id: 'structural', label: 'Structural' },
                { id: 'equal', label: 'Equal weight' },
              ]}
              value={lens}
              onChange={onLensChange}
              accessibilityLabel="Scoring weight lens"
              testID="scorecard-sheet-lens"
            />

            <Text variant="caption" colorRole="inkMuted" testID="scorecard-sheet-rubric-note">
              <Text variant="caption" colorRole="ink" style={styles.actBold}>
                Documented-action rubric (not measured causal effect).
              </Text>{' '}
              Scores weigh documented official acts by legal durability across era-applicable areas.
            </Text>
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
              testID="scorecard-sheet-enslavement"
            >
              <View style={styles.enslavementHead}>
                <SheetSymbol
                  spec={PRESIDENTIAL_CHROME_ICONS.enslavement}
                  size={15}
                  color={theme.accent}
                />
                <Text variant="caption" style={[styles.enslavementLabel, { color: theme.ink }]}>
                  {enslavement.detailHeading} · Recorded outside score arithmetic
                </Text>
              </View>
              <Text variant="bodySmall" colorRole="ink">
                {scorecard.enslavementDetail}
              </Text>
            </View>
          ) : null}

          {/* Documented vector evidence list */}
          <View style={styles.list}>
            {scoredCells.map((cell, index) => {
              const assessment = cell.assessment!;
              const statePalette = resolveVectorStatePalette(cell.state, theme, confidence, status);
              const isFocused = focusVector === cell.vector;
              return (
                <View
                  key={cell.vector}
                  onLayout={(event) => {
                    const y = event.nativeEvent.layout.y;
                    vectorYRef.current[cell.vector] = y;
                    if (isFocused) {
                      scrollRef.current?.scrollTo({
                        y: Math.max(0, y - space['3']),
                        animated: false,
                      });
                    }
                  }}
                  testID={`scorecard-sheet-vector-${cell.vector}`}
                >
                  {index > 0 ? <Divider /> : null}
                  <View
                    style={[
                      styles.vectorCard,
                      isFocused
                        ? {
                            borderLeftWidth: 3,
                            borderLeftColor: theme.accent,
                            paddingLeft: space['3'],
                          }
                        : undefined,
                    ]}
                  >
                    <View style={styles.vectorHead}>
                      <View style={styles.vectorTitleWrap}>
                        <SheetSymbol
                          spec={PRESIDENTIAL_VECTOR_ICONS[cell.vector]}
                          size={15}
                          color={theme.accent}
                        />
                        <Text variant="bodyEmphasis" style={styles.vectorTitle}>
                          {cell.label}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.scoreBadge,
                          {
                            backgroundColor: statePalette.bg,
                            borderColor: statePalette.border,
                          },
                        ]}
                      >
                        <Text
                          variant="caption"
                          style={[styles.scoreBadgeText, { color: statePalette.fg }]}
                        >
                          {SCORE_LABELS[assessment.score]}
                        </Text>
                      </View>
                    </View>

                    <Text variant="bodySmall" colorRole="ink" style={styles.actLine}>
                      <Text variant="bodySmall" style={styles.actBold}>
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
                            ? `scorecard-sheet-source-${cell.vector}`
                            : `scorecard-sheet-source-${cell.vector}-${srcIdx}`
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

          {unscoredInEra.length > 0 ? (
            <View
              style={[
                styles.unscoredNote,
                { backgroundColor: theme.surfaceSunken, borderColor: theme.border },
              ]}
            >
              <Text variant="caption" colorRole="inkMuted">
                Also in the {scorecard.eraApplicableCount}-area {scorecard.era.label} baseline (no
                major documented presidential act):{' '}
                {unscoredInEra.map((cell) => cell.label).join(', ')}.
              </Text>
            </View>
          ) : null}

          <PresidentFiscalLedgerSection
            slug={president.slug}
            title={president.title}
            compact
            testIDPrefix="sheet-fiscal"
          />
        </ScrollView>

        <Divider />
        <View style={styles.footer}>
          <Button
            label="Open full record"
            variant="accent"
            accessibilityLabel={`Open full presidential record for ${president.title}`}
            onPress={() => {
              triggerLightImpact();
              onOpenFullRecord(president);
            }}
            testID="scorecard-sheet-open-record"
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheetRoot: {
    flex: 1,
  },
  grabber: {
    width: 36,
    height: 4,
    borderRadius: radius.full,
    alignSelf: 'center',
    marginBottom: space['2'],
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space['3'],
    paddingHorizontal: space['4'],
    paddingBottom: space['3'],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerIdentity: {
    flex: 1,
    gap: 2,
  },
  kicker: {
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    fontVariant: ['tabular-nums'],
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  iconBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: space['4'],
    gap: space['3'],
  },
  scorePanel: {
    padding: space['3'],
    borderWidth: StyleSheet.hairlineWidth,
    borderTopWidth: 2,
    borderRadius: radius.none,
    gap: space['3'],
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: space['3'],
  },
  scorePlate: {
    minWidth: 112,
    paddingHorizontal: space['3'],
    paddingVertical: space['2'],
    borderWidth: 1,
    borderRadius: radius.none,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['1'],
  },
  plateEyebrow: {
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
    gap: space['1'],
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  scoreMetaCol: {
    flex: 1,
    justifyContent: 'center',
    gap: space['1'],
  },
  formulaText: {
    fontVariant: ['tabular-nums'],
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
  enslavementLabel: {
    flex: 1,
    fontWeight: '600',
  },
  list: {
    gap: 0,
  },
  vectorCard: {
    paddingVertical: space['3'],
    gap: space['2'],
  },
  vectorHead: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  vectorTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    flexShrink: 1,
  },
  vectorTitle: {
    flexShrink: 1,
  },
  scoreBadge: {
    paddingHorizontal: space['2'],
    paddingVertical: space['1'],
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
  actLine: {
    fontVariant: ['tabular-nums'],
  },
  actBold: {
    fontWeight: '600',
  },
  unscoredNote: {
    padding: space['3'],
    borderWidth: StyleSheet.hairlineWidth,
  },
  footer: {
    paddingHorizontal: space['4'],
    paddingTop: space['3'],
  },
});
