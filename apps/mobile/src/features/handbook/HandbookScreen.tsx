/**
 * Handbook tab screen (v2): fluid swipeable pocket deck + dynamic archive-backed checks +
 * Apple News-style discussion briefs.
 *
 * Strictly honors PROTECTED-EXPERIENCES.md (P-01, P-02, P-04): zero scores, streaks, or
 * gamification; zero harm-adjacent or Memorial records; every card carries a real receipt.
 */
import { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  View,
  useWindowDimensions,
  type ListRenderItemInfo,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useExploreMapSource } from '@/features/explore';
import { triggerLightImpact, triggerSelectionHaptic, triggerSuccessHaptic } from '@/lib/haptics';
import {
  EditorialSkeleton,
  Logo,
  MIN_TOUCH_TARGET,
  NavIcon,
  NightClothStrip,
  ScreenCanvas,
  Text,
  UtilityHeaderButton,
  radius,
  space,
  useConfidenceColors,
  useScreenScrollInsets,
  useThemeColors,
} from '@/ui';

import {
  buildArchiveFacts,
  buildLiveTimelineChecks,
  DISCUSSION_BRIEFS,
  PLACE_CHECKS,
  RECORD_CHECKS,
  type DiscussionBrief,
  type HandbookFact,
} from './handbook-data';

type ExerciseMode = 'timeline' | 'place' | 'record';

const EXERCISE_MODES: readonly { readonly id: ExerciseMode; readonly label: string }[] = [
  { id: 'timeline', label: 'Which came first?' },
  { id: 'place', label: 'Place it' },
  { id: 'record', label: 'Check the record' },
];

export function HandbookScreen() {
  const theme = useThemeColors();
  const confidence = useConfidenceColors();
  const insets = useSafeAreaInsets();
  const scrollInsets = useScreenScrollInsets();
  const { width: windowWidth } = useWindowDimensions();
  const mapSource = useExploreMapSource();

  const readySource = mapSource.loadState.kind === 'ready' ? mapSource.source : undefined;
  const facts = useMemo(() => buildArchiveFacts(readySource), [readySource]);
  const timelineChecks = useMemo(() => buildLiveTimelineChecks(readySource), [readySource]);

  const cardWidth = Math.max(280, windowWidth - space['4'] * 2);
  const snapStride = cardWidth + space['3'];

  const [deckIndex, setDeckIndex] = useState(0);
  const [exerciseMode, setExerciseMode] = useState<ExerciseMode>('timeline');
  const [timelineIndex, setTimelineIndex] = useState(0);
  const [timelinePicked, setTimelinePicked] = useState<'A' | 'B' | null>(null);
  const [placeIndex, setPlaceIndex] = useState(0);
  const [placePicked, setPlacePicked] = useState<string | null>(null);
  const [recordIndex, setRecordIndex] = useState(0);
  const [recordRevealed, setRecordRevealed] = useState(false);
  const [activeBrief, setActiveBrief] = useState<DiscussionBrief | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const currentTimeline = timelineChecks[timelineIndex % timelineChecks.length];
  const currentPlace = PLACE_CHECKS[placeIndex % PLACE_CHECKS.length];
  const currentRecordCheck = RECORD_CHECKS[recordIndex % RECORD_CHECKS.length];

  function flashStatus(msg: string) {
    setStatusMessage(msg);
    setTimeout(() => {
      setStatusMessage((prev) => (prev === msg ? null : prev));
    }, 2200);
  }

  async function handleCopyFact(fact: HandbookFact) {
    triggerSuccessHaptic();
    try {
      await Clipboard.setStringAsync(fact.shareText);
      flashStatus('Fact and citation copied');
    } catch {
      await Share.share({ message: fact.shareText });
    }
  }

  async function handleShareBrief(brief: DiscussionBrief) {
    triggerLightImpact();
    const lines = [
      brief.title,
      `Key figure: ${brief.leadStat} (${brief.leadStatLabel}). Source: ${brief.statSource}.`,
      ...brief.points.map((point) => `- ${point}`),
    ].join('\n');
    try {
      await Share.share({ message: lines });
    } catch {
      await Clipboard.setStringAsync(lines);
      flashStatus('Discussion brief copied');
    }
  }

  function handleDeckMomentumEnd(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const offset = event.nativeEvent.contentOffset.x;
    const next = Math.max(0, Math.min(facts.length - 1, Math.round(offset / snapStride)));
    if (next !== deckIndex) {
      triggerLightImpact();
      setDeckIndex(next);
    }
  }

  const renderFactCard = ({ item }: ListRenderItemInfo<HandbookFact>) => (
    <View
      style={[
        styles.deckCard,
        {
          width: cardWidth,
          backgroundColor: theme.surface,
          borderColor: theme.border,
        },
      ]}
      testID="handbook-fact-card"
    >
      <NightClothStrip kind={item.kind} height={4} />
      <View style={styles.cardBody}>
        <View style={styles.cardTopRow}>
          <View style={styles.kickerBadge}>
            <NavIcon name={item.icon} size={15} color={theme.accent} />
            <Text variant="meta" colorRole="accent" numberOfLines={1} style={styles.kickerText}>
              {item.kicker}
            </Text>
          </View>
        </View>

        <Text variant="headline" isHeading style={styles.factHeadline} numberOfLines={3}>
          {item.headline}
        </Text>
        <Text variant="bodySmall" colorRole="inkMuted" style={styles.factBody} numberOfLines={4}>
          {item.body}
        </Text>

        <View
          style={[styles.receiptRow, { borderTopColor: theme.border }]}
          testID="handbook-fact-receipt"
        >
          <Ionicons name="shield-checkmark" size={14} color={confidence.high.fg} />
          <Text
            variant="caption"
            style={[styles.receiptText, { color: confidence.high.fg }]}
            numberOfLines={1}
          >
            {item.source}
          </Text>
        </View>

        <View style={styles.factActions}>
          {item.entityId ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open record for ${item.headline}`}
              onPress={() => {
                triggerSelectionHaptic();
                router.push({
                  pathname: '/entity/[id]',
                  params: { id: item.entityId! },
                });
              }}
              style={[
                styles.actionButton,
                { backgroundColor: theme.surfaceRaised, borderColor: theme.borderControl },
              ]}
            >
              <NavIcon name="explore" size={15} color={theme.ink} />
              <Text variant="caption" style={styles.actionLabel}>
                Open record
              </Text>
            </Pressable>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Copy fact and citation for chat"
            onPress={() => {
              void handleCopyFact(item);
            }}
            style={[
              styles.actionButton,
              { backgroundColor: theme.surfaceSunken, borderColor: theme.accent },
            ]}
          >
            <NavIcon name="share" size={15} color={theme.accent} />
            <Text variant="caption" colorRole="accent" style={styles.actionLabel}>
              Copy for chat
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );

  return (
    <ScreenCanvas>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: insets.top + space['2'],
            paddingBottom: scrollInsets.paddingBottom + space['5'],
          },
        ]}
        showsVerticalScrollIndicator={false}
        testID="handbook-scroll"
      >
        {/* Branded Header */}
        <View style={[styles.header, styles.hPad]}>
          <View style={styles.headerBrand}>
            <View style={styles.lockupCrop}>
              <Logo variant="lockup" size={136} />
            </View>
            <Text variant="meta" colorRole="inkMuted" style={styles.headerSub}>
              POCKET HANDBOOK · SWIPE FOR FACTS
            </Text>
          </View>
          <UtilityHeaderButton testID="handbook-utility-button" />
        </View>

        {statusMessage ? (
          <View style={styles.hPad}>
            <View
              style={[
                styles.toastBanner,
                { backgroundColor: confidence.high.bg, borderColor: confidence.high.border },
              ]}
              accessibilityLiveRegion="polite"
            >
              <NavIcon name="check" size={16} color={confidence.high.fg} selected />
              <Text variant="caption" style={{ color: confidence.high.fg }}>
                {statusMessage}
              </Text>
            </View>
          </View>
        ) : null}

        {/* 1. Horizontal Swipeable "Did you know" Archive Deck */}
        <View style={styles.deckSection}>
          <View style={[styles.deckMetaRow, styles.hPad]}>
            <View style={styles.kickerBadge}>
              <NavIcon name="sparkle" size={16} color={theme.accent} />
              <Text variant="title" isHeading>
                Did you know
              </Text>
            </View>
            <Text variant="meta" colorRole="inkMuted">
              {deckIndex + 1} of {facts.length} · swipe
            </Text>
          </View>

          {mapSource.loadState.kind === 'loading' && facts.length === 0 ? (
            <View style={styles.hPad}>
              <EditorialSkeleton variant="handbook" label="Loading archive deck" />
            </View>
          ) : (
            <FlatList
              data={facts}
              horizontal
              keyExtractor={(item) => item.id}
              renderItem={renderFactCard}
              showsHorizontalScrollIndicator={false}
              snapToInterval={snapStride}
              decelerationRate="fast"
              contentContainerStyle={styles.deckList}
              onMomentumScrollEnd={handleDeckMomentumEnd}
              testID="handbook-fact-deck"
            />
          )}
        </View>

        {/* 2. Self-paced Archive Checks (dynamically expanded from live catalog) */}
        <View style={styles.hPad}>
          <View
            style={[
              styles.card,
              styles.cardBody,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
            testID="handbook-exercises-section"
          >
            <View style={styles.sectionTitleRow}>
              <View style={[styles.sectionIconBox, { backgroundColor: theme.surfaceSunken }]}>
                <NavIcon name="handbook" size={18} color={theme.accent} />
              </View>
              <View style={styles.sectionTitleCopy}>
                <Text variant="title" isHeading>
                  Quick checks
                </Text>
                <Text variant="caption" colorRole="inkMuted">
                  Drawn from live archive records · zero scores, real receipts
                </Text>
              </View>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.modeRow}
            >
              {EXERCISE_MODES.map((mode) => {
                const active = exerciseMode === mode.id;
                return (
                  <Pressable
                    key={mode.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setExerciseMode(mode.id);
                    }}
                    testID={`handbook-mode-${mode.id}`}
                    style={[
                      styles.modePill,
                      {
                        backgroundColor: active ? theme.inverse : theme.surfaceSunken,
                        borderColor: active ? theme.inverse : theme.border,
                      },
                    ]}
                  >
                    <Text
                      variant="caption"
                      style={{
                        color: active ? theme.inverseInk : theme.inkMuted,
                        fontWeight: active ? '600' : '500',
                      }}
                    >
                      {mode.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {exerciseMode === 'timeline' && currentTimeline ? (
              <View style={styles.exerciseBody}>
                <Text variant="bodySmall" colorRole="inkMuted">
                  {currentTimeline.prompt}
                </Text>
                {(['A', 'B'] as const).map((key) => {
                  const option = key === 'A' ? currentTimeline.optionA : currentTimeline.optionB;
                  const answered = timelinePicked !== null;
                  const isAnswer = currentTimeline.earlierOption === key;
                  const isPicked = timelinePicked === key;
                  const bg =
                    answered && isAnswer
                      ? confidence.high.bg
                      : answered && isPicked
                        ? theme.surfaceSunken
                        : theme.surfaceRaised;
                  const border =
                    answered && isAnswer
                      ? confidence.high.border
                      : answered && isPicked
                        ? theme.accent
                        : theme.border;
                  return (
                    <Pressable
                      key={key}
                      accessibilityRole="button"
                      onPress={() => {
                        if (answered) return;
                        triggerSelectionHaptic();
                        setTimelinePicked(key);
                      }}
                      testID={`handbook-timeline-option-${key}`}
                      style={[styles.choiceCard, { backgroundColor: bg, borderColor: border }]}
                    >
                      <View style={[styles.choiceIcon, { backgroundColor: theme.surfaceSunken }]}>
                        <NavIcon name={option.icon} size={17} color={theme.accent} />
                      </View>
                      <View style={styles.choiceCopy}>
                        <Text variant="bodyEmphasis" numberOfLines={2}>
                          {option.title}
                        </Text>
                        <Text variant="caption" colorRole="inkMuted">
                          {option.subtitle}
                        </Text>
                      </View>
                      {answered ? (
                        <Text
                          variant="title"
                          style={{ color: isAnswer ? confidence.high.fg : theme.inkMuted }}
                        >
                          {String(option.year)}
                        </Text>
                      ) : (
                        <Ionicons name="chevron-forward" size={16} color={theme.inkMuted} />
                      )}
                    </Pressable>
                  );
                })}

                {timelinePicked ? (
                  <View
                    style={[
                      styles.revealBox,
                      { backgroundColor: theme.surfaceSunken, borderLeftColor: theme.accent },
                    ]}
                    testID="handbook-timeline-reveal"
                  >
                    <Text variant="bodySmall">{currentTimeline.explanation}</Text>
                    <View style={styles.revealFooter}>
                      <Text variant="meta" colorRole="inkMuted" style={styles.revealSource}>
                        {currentTimeline.source}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          triggerSelectionHaptic();
                          setTimelineIndex((prev) => (prev + 1) % timelineChecks.length);
                          setTimelinePicked(null);
                        }}
                        style={styles.nextLink}
                      >
                        <Text variant="caption" colorRole="accent" style={styles.actionLabel}>
                          Next pair
                        </Text>
                        <Ionicons name="arrow-forward" size={14} color={theme.accent} />
                      </Pressable>
                    </View>
                  </View>
                ) : null}
              </View>
            ) : null}

            {exerciseMode === 'place' && currentPlace ? (
              <View style={styles.exerciseBody}>
                <View
                  style={[
                    styles.clueBox,
                    { backgroundColor: theme.surfaceSunken, borderColor: theme.border },
                  ]}
                >
                  <Text variant="bodySmall">{currentPlace.clue}</Text>
                </View>
                <View style={styles.placeGrid}>
                  {currentPlace.choices.map((city) => {
                    const answered = placePicked !== null;
                    const isRight = city === currentPlace.answer;
                    const isPicked = placePicked === city;
                    return (
                      <Pressable
                        key={city}
                        accessibilityRole="button"
                        onPress={() => {
                          if (answered) return;
                          triggerSelectionHaptic();
                          setPlacePicked(city);
                        }}
                        style={[
                          styles.placeChoice,
                          {
                            backgroundColor:
                              answered && isRight
                                ? confidence.high.bg
                                : answered && isPicked
                                  ? theme.surfacePressed
                                  : theme.surfaceRaised,
                            borderColor:
                              answered && isRight
                                ? confidence.high.border
                                : answered && isPicked
                                  ? theme.accent
                                  : theme.border,
                          },
                        ]}
                      >
                        <Text
                          variant="caption"
                          style={{
                            color: answered && isRight ? confidence.high.fg : theme.ink,
                            fontWeight: '600',
                          }}
                        >
                          {city}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                {placePicked ? (
                  <View
                    style={[
                      styles.revealBox,
                      { backgroundColor: theme.surfaceSunken, borderLeftColor: theme.accent },
                    ]}
                  >
                    <Text variant="bodySmall">{currentPlace.explanation}</Text>
                    <View style={styles.revealFooter}>
                      <Text variant="meta" colorRole="inkMuted" style={styles.revealSource}>
                        {currentPlace.source}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          triggerSelectionHaptic();
                          setPlaceIndex((prev) => (prev + 1) % PLACE_CHECKS.length);
                          setPlacePicked(null);
                        }}
                        style={styles.nextLink}
                      >
                        <Text variant="caption" colorRole="accent" style={styles.actionLabel}>
                          Next clue
                        </Text>
                        <Ionicons name="arrow-forward" size={14} color={theme.accent} />
                      </Pressable>
                    </View>
                  </View>
                ) : null}
              </View>
            ) : null}

            {exerciseMode === 'record' && currentRecordCheck ? (
              <View style={styles.exerciseBody}>
                <View
                  style={[
                    styles.clueBox,
                    { backgroundColor: theme.surfaceSunken, borderColor: theme.border },
                  ]}
                >
                  <Text variant="meta" colorRole="accent" style={styles.assumptionKicker}>
                    COMMON ASSUMPTION
                  </Text>
                  <Text variant="bodyEmphasis">{currentRecordCheck.assumption}</Text>
                </View>

                {!recordRevealed ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      triggerLightImpact();
                      setRecordRevealed(true);
                    }}
                    testID="handbook-record-reveal-btn"
                    style={[styles.primaryPillBtn, { backgroundColor: theme.accentGraphic }]}
                  >
                    <NavIcon name="evidence" size={16} color={theme.inverseInk} />
                    <Text variant="bodyEmphasis" style={{ color: theme.inverseInk }}>
                      Check the archive record
                    </Text>
                  </Pressable>
                ) : (
                  <View
                    style={[
                      styles.clueBox,
                      { backgroundColor: confidence.high.bg, borderColor: confidence.high.border },
                    ]}
                    testID="handbook-record-reveal"
                  >
                    <Text variant="meta" style={{ color: confidence.high.fg }}>
                      ON THE RECORD
                    </Text>
                    <Text variant="bodyEmphasis">{currentRecordCheck.verdict}</Text>
                    <Text variant="caption" colorRole="inkMuted">
                      {currentRecordCheck.detail}
                    </Text>
                    <View style={styles.revealFooter}>
                      {currentRecordCheck.routeTarget ? (
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => {
                            triggerSelectionHaptic();
                            router.push(currentRecordCheck.routeTarget as never);
                          }}
                        >
                          <Text variant="caption" colorRole="accent" style={styles.actionLabel}>
                            {currentRecordCheck.routeLabel ?? 'Inspect source'}
                          </Text>
                        </Pressable>
                      ) : (
                        <Text variant="meta" colorRole="inkMuted" style={styles.revealSource}>
                          {currentRecordCheck.source}
                        </Text>
                      )}
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          triggerSelectionHaptic();
                          setRecordIndex((prev) => (prev + 1) % RECORD_CHECKS.length);
                          setRecordRevealed(false);
                        }}
                        style={styles.nextLink}
                      >
                        <Text variant="caption" colorRole="accent" style={styles.actionLabel}>
                          Next check
                        </Text>
                        <Ionicons name="arrow-forward" size={14} color={theme.accent} />
                      </Pressable>
                    </View>
                  </View>
                )}
              </View>
            ) : null}
          </View>
        </View>

        {/* 3. Horizontal Apple News-style Pocket Discussion Briefs */}
        <View style={styles.briefsSection} testID="handbook-briefs-section">
          <View style={[styles.briefsHeader, styles.hPad]}>
            <View style={styles.briefsHeaderLeft}>
              <NavIcon name="discussion" size={18} color={theme.accent} />
              <Text variant="title" isHeading>
                Discussion briefs
              </Text>
            </View>
            <Text variant="meta" colorRole="inkMuted">
              FOR THE TABLE
            </Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.briefsRail}
          >
            {DISCUSSION_BRIEFS.map((brief) => (
              <Pressable
                key={brief.id}
                accessibilityRole="button"
                accessibilityLabel={`Open discussion brief: ${brief.title}`}
                onPress={() => {
                  triggerSelectionHaptic();
                  setActiveBrief(brief);
                }}
                testID={`handbook-brief-${brief.id}`}
                style={({ pressed }) => [
                  styles.briefCard,
                  {
                    backgroundColor: pressed ? theme.surfacePressed : theme.surface,
                    borderColor: theme.border,
                  },
                ]}
              >
                <NightClothStrip kind="law" height={3} />
                <View style={styles.briefCardBody}>
                  <View style={styles.cardTopRow}>
                    <View style={styles.kickerBadge}>
                      <NavIcon name={brief.icon} size={15} color={theme.accent} />
                      <Text variant="meta" colorRole="accent">
                        {brief.tag}
                      </Text>
                    </View>
                    <Text variant="meta" colorRole="inkMuted">
                      {brief.readTime}
                    </Text>
                  </View>
                  <Text variant="title" numberOfLines={2} style={styles.briefTitle}>
                    {brief.title}
                  </Text>
                  <View style={[styles.briefStatRow, { backgroundColor: theme.surfaceSunken }]}>
                    <Text variant="headline" colorRole="accent" style={styles.briefStatNum}>
                      {brief.leadStat}
                    </Text>
                    <Text
                      variant="caption"
                      colorRole="inkMuted"
                      numberOfLines={2}
                      style={styles.briefStatLabel}
                    >
                      {brief.leadStatLabel}
                    </Text>
                  </View>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </ScrollView>

      {/* Native Discussion Brief Sheet */}
      <Modal
        visible={activeBrief !== null}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setActiveBrief(null)}
      >
        {activeBrief ? (
          <View style={[styles.modalRoot, { backgroundColor: theme.canvas }]}>
            <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
              <View style={styles.kickerBadge}>
                <NavIcon name={activeBrief.icon} size={16} color={theme.accent} />
                <Text variant="meta" colorRole="accent">
                  DISCUSSION BRIEF · {activeBrief.tag}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close discussion brief"
                onPress={() => setActiveBrief(null)}
                style={[
                  styles.closeBtn,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Ionicons name="close" size={18} color={theme.ink} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.modalScroll}>
              <Text variant="display" isHeading style={styles.modalTitle}>
                {activeBrief.title}
              </Text>
              <View
                style={[
                  styles.modalStatCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Text variant="numeral" colorRole="accent">
                  {activeBrief.leadStat}
                </Text>
                <Text variant="bodySmall">{activeBrief.leadStatLabel}</Text>
                <Text variant="meta" style={{ color: confidence.high.fg }}>
                  Source: {activeBrief.statSource}
                </Text>
              </View>

              <View style={styles.modalSection}>
                <Text variant="meta" colorRole="inkMuted">
                  DOCUMENTED POINTS
                </Text>
                {activeBrief.points.map((point, index) => (
                  <View
                    key={index}
                    style={[
                      styles.modalPointCard,
                      { backgroundColor: theme.surface, borderColor: theme.border },
                    ]}
                  >
                    <Text variant="bodySmall">{point}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.modalSection}>
                <Text variant="meta" colorRole="accent">
                  QUESTIONS FOR DISCUSSION
                </Text>
                {activeBrief.questions.map((question, index) => (
                  <View
                    key={index}
                    style={[
                      styles.modalPointCard,
                      { backgroundColor: theme.surfaceSunken, borderColor: theme.accent },
                    ]}
                  >
                    <Text variant="bodyEmphasis">{question}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.modalActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    void handleShareBrief(activeBrief);
                  }}
                  style={[styles.primaryPillBtn, { backgroundColor: theme.accentGraphic }]}
                >
                  <NavIcon name="share" size={16} color={theme.inverseInk} />
                  <Text variant="bodyEmphasis" style={{ color: theme.inverseInk }}>
                    Share brief with sources
                  </Text>
                </Pressable>
                {activeBrief.relatedDataRoute ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      const target = activeBrief.relatedDataRoute!;
                      setActiveBrief(null);
                      router.push(target as never);
                    }}
                    style={[
                      styles.actionButton,
                      { backgroundColor: theme.surface, borderColor: theme.borderControl },
                    ]}
                  >
                    <NavIcon name="data" size={16} color={theme.ink} />
                    <Text variant="bodySmall">Open full Data series</Text>
                  </Pressable>
                ) : null}
              </View>
            </ScrollView>
          </View>
        ) : null}
      </Modal>
    </ScreenCanvas>
  );
}

const styles = StyleSheet.create({
  scroll: {
    gap: space['5'],
  },
  hPad: {
    paddingHorizontal: space['4'],
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['3'],
  },
  headerBrand: {
    gap: 2,
  },
  lockupCrop: {
    height: 36,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  headerSub: {
    letterSpacing: 1.1,
  },
  toastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    paddingHorizontal: space['3'],
    paddingVertical: space['2'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  deckSection: {
    gap: space['2'],
  },
  deckMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  deckList: {
    paddingHorizontal: space['4'],
    gap: space['3'],
  },
  deckCard: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  card: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  cardBody: {
    padding: space['4'],
    gap: space['3'],
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  kickerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    flexShrink: 1,
  },
  kickerText: {
    flexShrink: 1,
    letterSpacing: 0.7,
  },
  factHeadline: {
    fontSize: 19,
    lineHeight: 25,
  },
  factBody: {
    lineHeight: 20,
  },
  receiptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    paddingTop: space['2'],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  receiptText: {
    flex: 1,
  },
  factActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  actionButton: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['1'],
    paddingHorizontal: space['2'],
  },
  actionLabel: {
    fontWeight: '600',
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['3'],
  },
  sectionIconBox: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitleCopy: {
    flex: 1,
    gap: 2,
  },
  modeRow: {
    flexDirection: 'row',
    gap: space['2'],
  },
  modePill: {
    minHeight: 36,
    paddingHorizontal: space['3'],
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exerciseBody: {
    gap: space['2'],
  },
  choiceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['3'],
    padding: space['3'],
    borderRadius: radius.sm,
    borderWidth: 1,
    minHeight: MIN_TOUCH_TARGET + space['3'],
  },
  choiceIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceCopy: {
    flex: 1,
    gap: 2,
  },
  clueBox: {
    padding: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    gap: space['2'],
  },
  assumptionKicker: {
    letterSpacing: 1,
  },
  placeGrid: {
    flexDirection: 'row',
    gap: space['2'],
  },
  placeChoice: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space['2'],
  },
  revealBox: {
    padding: space['3'],
    borderRadius: radius.sm,
    borderLeftWidth: 3,
    gap: space['2'],
  },
  revealFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
    marginTop: space['1'],
  },
  revealSource: {
    flex: 1,
  },
  nextLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 32,
  },
  primaryPillBtn: {
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['2'],
    paddingHorizontal: space['4'],
  },
  briefsSection: {
    gap: space['3'],
  },
  briefsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  briefsHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  briefsRail: {
    paddingHorizontal: space['4'],
    gap: space['3'],
  },
  briefCard: {
    width: 288,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  briefCardBody: {
    padding: space['4'],
    gap: space['3'],
  },
  briefTitle: {
    fontSize: 16,
    lineHeight: 22,
  },
  briefStatRow: {
    borderRadius: radius.sm,
    padding: space['3'],
    gap: space['1'],
  },
  briefStatNum: {
    fontSize: 22,
    lineHeight: 26,
  },
  briefStatLabel: {
    lineHeight: 17,
  },
  modalRoot: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space['4'],
    paddingVertical: space['3'],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  closeBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalScroll: {
    padding: space['4'],
    gap: space['4'],
    paddingBottom: space['10'],
  },
  modalTitle: {
    fontSize: 24,
    lineHeight: 30,
  },
  modalStatCard: {
    padding: space['4'],
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    gap: space['2'],
  },
  modalSection: {
    gap: space['2'],
  },
  modalPointCard: {
    padding: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  modalActions: {
    gap: space['2'],
    marginTop: space['2'],
  },
});
