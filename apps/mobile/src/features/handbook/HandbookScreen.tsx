/**
 * Handbook tab screen (v3): fluid swipeable pocket deck + P-04-safe archive checks +
 * four-lane "Check the record" receipts with topic filters & 1-tap Copy Receipt +
 * structured discussion briefs.
 *
 * Strictly honors PROTECTED-EXPERIENCES.md (P-01, P-02, P-04): zero scores, streaks, or
 * gamification; zero harm-adjacent, Memorial, or living-person records; every card carries
 * an explicit primary source receipt and limits note.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  Platform,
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
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HBCU_ROSTER } from '@repo/domain/hbcu';
import { useExploreMapSource } from '@/features/explore';
import { formatShortReceipt } from '@/features/cite/receipt';
import { buildHandbookReceiptCardUrl, shareReceiptCardLink } from '@/features/cite/receipt-card';
import { triggerLightImpact, triggerSelectionHaptic, triggerSuccessHaptic } from '@/lib/haptics';
import {
  Chip,
  EditorialSkeleton,
  LedgerSectionLabel,
  Logo,
  MIN_TOUCH_TARGET,
  NavIcon,
  NightClothStrip,
  ScreenCanvas,
  Text,
  UtilityHeaderButton,
  brandCore,
  radius,
  space,
  useConfidenceColors,
  useLayoutSize,
  useScreenScrollInsets,
  useStatusColors,
  useThemeColors,
  useThemeName,
} from '@/ui';

import {
  ARGUMENT_STANCE_META,
  buildArchiveFacts,
  buildLiveTimelineChecks,
  DISCUSSION_BRIEFS,
  FACT_DECK_FILTERS,
  matchesFactDeckFilter,
  PLACE_CHECKS,
  RECORD_CHECKS,
  RECORD_CHECK_TOPICS,
  VERDICT_LANE_META,
  type DiscussionBrief,
  type FactDeckFilter,
  type HandbookFact,
  type RecordCheckItem,
  type RecordCheckTopicFilter,
  type VerdictLane,
} from './handbook-data';

type ExerciseMode = 'timeline' | 'place' | 'record';

const EXERCISE_MODES: readonly { readonly id: ExerciseMode; readonly label: string }[] = [
  { id: 'record', label: 'Ask & check' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'place', label: 'Place it' },
];

const HANDBOOK_TOPIC_TO_DATA_TOPIC: Readonly<Record<string, string>> = {
  wealth: 'Wealth',
  housing: 'Housing',
  education: 'Education',
  voting: 'Voting',
  health: 'Health',
  justice: 'Justice',
  work: 'Work',
};

function resolveDataRouteForTopic(route: string, topic: string): string {
  if (route !== '/data') return route;
  const dataTopic = HANDBOOK_TOPIC_TO_DATA_TOPIC[topic];
  return dataTopic ? `/data?topic=${encodeURIComponent(dataTopic)}` : '/data';
}

export function HandbookScreen() {
  const theme = useThemeColors();
  const themeName = useThemeName();
  const confidence = useConfidenceColors();
  const status = useStatusColors();
  const insets = useSafeAreaInsets();
  const scrollInsets = useScreenScrollInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { widthClass } = useLayoutSize();
  const isTablet = widthClass !== 'compact';
  const mapSource = useExploreMapSource();

  const readySource = mapSource.loadState.kind === 'ready' ? mapSource.source : undefined;
  const facts = useMemo(() => buildArchiveFacts(readySource), [readySource]);
  const timelineChecks = useMemo(() => buildLiveTimelineChecks(readySource), [readySource]);

  const effectiveWidth = isTablet ? Math.min(windowWidth, 760) : windowWidth;
  const cardWidth = Math.max(280, effectiveWidth - space['4'] * 2);
  const snapStride = cardWidth + space['3'];

  const [deckIndex, setDeckIndex] = useState(0);
  const [factFilter, setFactFilter] = useState<FactDeckFilter>('all');
  const [exerciseMode, setExerciseMode] = useState<ExerciseMode>('record');
  const [timelineIndex, setTimelineIndex] = useState(0);
  const [timelinePicked, setTimelinePicked] = useState<'A' | 'B' | null>(null);
  const [placeIndex, setPlaceIndex] = useState(0);
  const [placePicked, setPlacePicked] = useState<string | null>(null);
  const [recordTopic, setRecordTopic] = useState<RecordCheckTopicFilter>('all');
  const [recordIndex, setRecordIndex] = useState(0);
  const [recordRevealed, setRecordRevealed] = useState(false);
  const [recordBrowseOpen, setRecordBrowseOpen] = useState(false);
  const [briefTopic, setBriefTopic] = useState<RecordCheckTopicFilter>('all');
  const [briefsBrowseOpen, setBriefsBrowseOpen] = useState(false);
  const [activeBrief, setActiveBrief] = useState<DiscussionBrief | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const deckListRef = useRef<FlatList<HandbookFact> | null>(null);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    };
  }, []);

  const filteredFacts = useMemo(
    () => facts.filter((fact) => matchesFactDeckFilter(fact, factFilter)),
    [facts, factFilter],
  );

  const factCountsByFilter = useMemo(() => {
    const counts = new Map<FactDeckFilter, number>();
    counts.set('all', facts.length);
    for (const f of FACT_DECK_FILTERS) {
      if (f.id === 'all') continue;
      counts.set(f.id, facts.filter((fact) => matchesFactDeckFilter(fact, f.id)).length);
    }
    return counts;
  }, [facts]);

  const filteredRecordChecks = useMemo(
    () =>
      recordTopic === 'all'
        ? RECORD_CHECKS
        : RECORD_CHECKS.filter((item) => item.topic === recordTopic),
    [recordTopic],
  );

  const filteredBriefs = useMemo(
    () =>
      briefTopic === 'all'
        ? DISCUSSION_BRIEFS
        : DISCUSSION_BRIEFS.filter((brief) => brief.topic === briefTopic),
    [briefTopic],
  );

  const currentTimeline = timelineChecks[timelineIndex % timelineChecks.length];
  const currentPlace = PLACE_CHECKS[placeIndex % PLACE_CHECKS.length];
  const safeRecordIndex =
    filteredRecordChecks.length > 0 ? recordIndex % filteredRecordChecks.length : 0;
  const currentRecordCheck = filteredRecordChecks[safeRecordIndex];

  function verdictPalette(lane: VerdictLane) {
    switch (lane) {
      case 'confirmed':
        return confidence.high;
      case 'nuanced':
        return status.warning;
      case 'contradicted':
        return status.dispute;
      case 'unverified_myth':
        return confidence.low;
    }
  }

  function flashStatus(msg: string) {
    if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    setStatusMessage(msg);
    statusTimerRef.current = setTimeout(() => {
      setStatusMessage((prev) => (prev === msg ? null : prev));
      statusTimerRef.current = null;
    }, 2200);
  }

  async function handleCopyFact(fact: HandbookFact) {
    triggerSuccessHaptic();
    const factRoute = fact.entityId ? `/entity/${fact.entityId}` : '/data';
    const text = formatShortReceipt(fact.shareText, factRoute);
    try {
      await Clipboard.setStringAsync(text);
      flashStatus('Fact and link copied');
    } catch {
      await Share.share({ message: text });
    }
  }

  async function handleCopyReceipt(check: RecordCheckItem) {
    triggerSuccessHaptic();
    const targetRoute = resolveDataRouteForTopic(check.routeTarget ?? '/data', check.topic);
    const text = formatShortReceipt(check.shareReceipt, targetRoute);
    try {
      await Clipboard.setStringAsync(text);
      flashStatus('Receipt copied with link');
    } catch {
      await Share.share({ message: text });
    }
  }

  async function handleShareBrief(brief: DiscussionBrief) {
    triggerLightImpact();
    const targetRoute = resolveDataRouteForTopic(brief.relatedRoute ?? '/data', brief.topic);
    const url = `https://blackstory.app${targetRoute}`;
    const lines = [
      brief.title,
      `Key figure: ${brief.leadStat} (${brief.leadStatLabel}). Source: ${brief.statSource}.`,
      ...brief.points.map((point) => `- ${point}`),
      `Where people talk past each other: ${brief.wherePeopleTalkPastEachOther}`,
      `Source: BlackStory (${url})`,
    ].join('\n');
    try {
      await Share.share({ message: lines, url });
    } catch {
      await Clipboard.setStringAsync(lines);
      flashStatus('Discussion brief copied');
    }
  }

  function handleDeckMomentumEnd(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const offset = event.nativeEvent.contentOffset.x;
    const maxIdx = Math.max(0, filteredFacts.length - 1);
    const next = Math.max(0, Math.min(maxIdx, Math.round(offset / snapStride)));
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

        <Text variant="headline" isHeading numberOfLines={4}>
          {item.headline}
        </Text>
        <Text variant="bodySmall" colorRole="inkMuted" style={styles.factBody} numberOfLines={6}>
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
            numberOfLines={2}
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
          isTablet ? styles.tabletFrame : undefined,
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
              POCKET HANDBOOK · RECEIPTS & RECORD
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
              {Math.min(deckIndex + 1, Math.max(filteredFacts.length, 1))} of {filteredFacts.length}{' '}
              · swipe
            </Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[styles.modeRow, styles.hPad]}
            testID="handbook-fact-filter-rail"
          >
            {FACT_DECK_FILTERS.map((f) => (
              <Chip
                key={f.id}
                label={`${f.label} (${factCountsByFilter.get(f.id) ?? 0})`}
                selected={factFilter === f.id}
                testID={`handbook-fact-filter-${f.id}`}
                onPress={() => {
                  triggerSelectionHaptic();
                  setFactFilter(f.id);
                  setDeckIndex(0);
                  deckListRef.current?.scrollToOffset({ offset: 0, animated: false });
                }}
              />
            ))}
          </ScrollView>

          {mapSource.loadState.kind === 'loading' && filteredFacts.length === 0 ? (
            <View style={styles.hPad}>
              <EditorialSkeleton variant="handbook" label="Loading archive deck" />
            </View>
          ) : (
            <FlatList
              ref={deckListRef}
              data={filteredFacts}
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

        {/* Quiet Reference quick-link strip bridging Handbook to HBCUs, Law, and Banned books */}
        <View style={[styles.hPad, styles.referenceSection]} testID="handbook-reference-strip">
          <Text variant="meta" colorRole="inkMuted" style={styles.referenceKicker}>
            REFERENCE
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open HBCU directory"
            testID="handbook-reference-hbcus"
            onPress={() => {
              triggerSelectionHaptic();
              router.push('/hbcus' as never);
            }}
            style={({ pressed }) => [
              styles.referenceCardFull,
              {
                backgroundColor: pressed ? theme.surfacePressed : theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <NavIcon name="school" size={18} color={theme.accent} />
            <View style={styles.referenceCopy}>
              <Text variant="bodyEmphasis">HBCU Directory ({HBCU_ROSTER.length})</Text>
              <Text variant="caption" colorRole="inkMuted" numberOfLines={1}>
                All {HBCU_ROSTER.length} federally designated HBCUs across 19 states, D.C. &amp;
                U.S.V.I.
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={15} color={theme.inkMuted} />
          </Pressable>
          <View style={styles.referenceRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open Law statutes and rulings"
              testID="handbook-reference-law"
              onPress={() => {
                triggerSelectionHaptic();
                router.push('/law' as never);
              }}
              style={({ pressed }) => [
                styles.referenceCard,
                {
                  backgroundColor: pressed ? theme.surfacePressed : theme.surface,
                  borderColor: theme.border,
                },
              ]}
            >
              <NavIcon name="law" size={17} color={theme.accent} />
              <View style={styles.referenceCopy}>
                <Text variant="bodyEmphasis">Law</Text>
                <Text variant="caption" colorRole="inkMuted" numberOfLines={1}>
                  Statutes &amp; rulings
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={15} color={theme.inkMuted} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open Banned books catalog"
              testID="handbook-reference-books"
              onPress={() => {
                triggerSelectionHaptic();
                router.push('/books' as never);
              }}
              style={({ pressed }) => [
                styles.referenceCard,
                {
                  backgroundColor: pressed ? theme.surfacePressed : theme.surface,
                  borderColor: theme.border,
                },
              ]}
            >
              <NavIcon name="books" size={17} color={theme.accent} />
              <View style={styles.referenceCopy}>
                <Text variant="bodyEmphasis">Banned books</Text>
                <Text variant="caption" colorRole="inkMuted" numberOfLines={1}>
                  Book challenges
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={15} color={theme.inkMuted} />
            </Pressable>
          </View>
        </View>

        {/* 2. Self-paced Archive Checks & Receipts (warm archival tonal band) */}
        <View
          style={[
            styles.archivalBand,
            {
              backgroundColor: themeName === 'light' ? brandCore.archivePaper : theme.surfaceSunken,
              borderTopColor: theme.borderStrong,
              borderBottomColor: theme.border,
            },
          ]}
        >
          <View style={styles.hPad}>
            <LedgerSectionLabel>02 · Receipts for the conversation</LedgerSectionLabel>
          </View>
          <View style={styles.hPad}>
            <View
              style={[
                styles.card,
                styles.cardBody,
                { backgroundColor: theme.surface, borderColor: theme.borderControl },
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
                    Back a point, answer pushback, or sharpen a viral claim with primary receipts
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
                    <Chip
                      key={mode.id}
                      label={
                        mode.id === 'record'
                          ? `${mode.label} (${RECORD_CHECKS.length})`
                          : mode.label
                      }
                      selected={active}
                      testID={`handbook-mode-${mode.id}`}
                      onPress={() => {
                        triggerSelectionHaptic();
                        setExerciseMode(mode.id);
                      }}
                    />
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
                            {option.yearLabel ?? String(option.year)}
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

              {exerciseMode === 'record' ? (
                <View style={styles.exerciseBody}>
                  {/* Topic filter rail for mid-conversation lookup */}
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.modeRow}
                    testID="handbook-topic-rail"
                  >
                    {RECORD_CHECK_TOPICS.map((topic) => {
                      const count =
                        topic.id === 'all'
                          ? RECORD_CHECKS.length
                          : RECORD_CHECKS.filter((c) => c.topic === topic.id).length;
                      return (
                        <Chip
                          key={topic.id}
                          label={`${topic.label} (${count})`}
                          selected={recordTopic === topic.id}
                          testID={`handbook-topic-${topic.id}`}
                          onPress={() => {
                            triggerSelectionHaptic();
                            setRecordTopic(topic.id);
                            setRecordIndex(0);
                            setRecordRevealed(false);
                          }}
                        />
                      );
                    })}
                  </ScrollView>

                  {/* Stepper + Browse List toggle */}
                  <View style={styles.recordToolbar}>
                    <Text variant="meta" colorRole="inkMuted">
                      {safeRecordIndex + 1} of {filteredRecordChecks.length} claims
                    </Text>
                    <View style={styles.recordToolbarActions}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Previous claim"
                        onPress={() => {
                          triggerSelectionHaptic();
                          setRecordIndex(
                            (prev) =>
                              (prev - 1 + filteredRecordChecks.length) %
                              filteredRecordChecks.length,
                          );
                          setRecordRevealed(false);
                        }}
                        style={[
                          styles.toolbarIconBtn,
                          { backgroundColor: theme.surfaceSunken, borderColor: theme.border },
                        ]}
                      >
                        <Ionicons name="chevron-back" size={16} color={theme.ink} />
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Next claim"
                        onPress={() => {
                          triggerSelectionHaptic();
                          setRecordIndex((prev) => (prev + 1) % filteredRecordChecks.length);
                          setRecordRevealed(false);
                        }}
                        style={[
                          styles.toolbarIconBtn,
                          { backgroundColor: theme.surfaceSunken, borderColor: theme.border },
                        ]}
                      >
                        <Ionicons name="chevron-forward" size={16} color={theme.ink} />
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        testID="handbook-record-view-toggle"
                        onPress={() => {
                          triggerSelectionHaptic();
                          setRecordBrowseOpen((prev) => !prev);
                        }}
                        style={[
                          styles.toolbarTextBtn,
                          { backgroundColor: theme.surfaceSunken, borderColor: theme.border },
                        ]}
                      >
                        <Text variant="caption" colorRole="accent" style={styles.actionLabel}>
                          {recordBrowseOpen ? 'Card view' : 'List all'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>

                  {recordBrowseOpen ? (
                    <View style={styles.browseList} testID="handbook-record-browse-list">
                      {filteredRecordChecks.map((item, idx) => {
                        const stanceMeta = ARGUMENT_STANCE_META[item.stance];
                        const laneMeta = VERDICT_LANE_META[item.verdictLane];
                        const palette = verdictPalette(item.verdictLane);
                        return (
                          <Pressable
                            key={item.id}
                            accessibilityRole="button"
                            testID={`handbook-browse-item-${item.id}`}
                            onPress={() => {
                              triggerSelectionHaptic();
                              setRecordIndex(idx);
                              setRecordRevealed(true);
                              setRecordBrowseOpen(false);
                            }}
                            style={[
                              styles.browseRow,
                              {
                                backgroundColor: theme.surfaceRaised,
                                borderColor: idx === safeRecordIndex ? theme.accent : theme.border,
                              },
                            ]}
                          >
                            <View
                              style={[
                                styles.lanePillInline,
                                { backgroundColor: palette.bg, borderColor: palette.border },
                              ]}
                            >
                              <Text
                                variant="meta"
                                numberOfLines={1}
                                style={[styles.pillText, { color: palette.fg }]}
                              >
                                {stanceMeta.shortLabel.toUpperCase()} ·{' '}
                                {laneMeta.shortLabel.toUpperCase()}
                              </Text>
                            </View>
                            <Text variant="bodySmall" numberOfLines={2}>
                              {item.assumption}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : currentRecordCheck ? (
                    <View style={styles.exerciseBody}>
                      <View style={[styles.promptBox, { backgroundColor: theme.surfaceSunken }]}>
                        <Text
                          variant="meta"
                          colorRole="accent"
                          style={styles.assumptionKicker}
                          testID="handbook-record-stance"
                        >
                          {ARGUMENT_STANCE_META[currentRecordCheck.stance].label}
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
                            See the primary receipt
                          </Text>
                        </Pressable>
                      ) : (
                        (() => {
                          const laneMeta = VERDICT_LANE_META[currentRecordCheck.verdictLane];
                          const palette = verdictPalette(currentRecordCheck.verdictLane);
                          return (
                            <View
                              style={[
                                styles.recordRevealSection,
                                { borderTopColor: palette.border },
                              ]}
                              testID="handbook-record-reveal"
                            >
                              <View
                                style={[
                                  styles.verdictBadge,
                                  { backgroundColor: palette.bg, borderColor: palette.border },
                                ]}
                                testID="handbook-record-verdict-lane"
                              >
                                <NavIcon name={laneMeta.icon} size={13} color={palette.fg} />
                                <Text
                                  variant="meta"
                                  numberOfLines={1}
                                  style={[styles.pillText, { color: palette.fg }]}
                                >
                                  {laneMeta.label}
                                </Text>
                              </View>

                              <Text variant="bodyEmphasis">{currentRecordCheck.verdict}</Text>
                              <Text variant="bodySmall" colorRole="inkMuted">
                                {currentRecordCheck.detail}
                              </Text>

                              <View
                                style={[
                                  styles.limitsBox,
                                  {
                                    backgroundColor: theme.surfaceSunken,
                                    borderLeftColor: status.warning.border,
                                  },
                                ]}
                                testID="handbook-record-limits"
                              >
                                <Text variant="meta" style={{ color: status.warning.fg }}>
                                  WHAT THIS DOES NOT PROVE
                                </Text>
                                <Text variant="caption" colorRole="inkMuted">
                                  {currentRecordCheck.whatItDoesNotProve}
                                </Text>
                              </View>

                              <View style={[styles.receiptRow, { borderTopColor: theme.border }]}>
                                <Ionicons
                                  name="shield-checkmark"
                                  size={14}
                                  color={confidence.high.fg}
                                />
                                <Text
                                  variant="caption"
                                  style={[styles.receiptText, { color: confidence.high.fg }]}
                                >
                                  {currentRecordCheck.source}
                                </Text>
                              </View>

                              <View style={styles.factActions}>
                                <Pressable
                                  accessibilityRole="button"
                                  accessibilityLabel="Copy sourced receipt for chat"
                                  testID="handbook-record-copy-btn"
                                  hitSlop={4}
                                  onPress={() => {
                                    void handleCopyReceipt(currentRecordCheck);
                                  }}
                                  style={[
                                    styles.actionButton,
                                    {
                                      backgroundColor: theme.surfaceSunken,
                                      borderColor: theme.accent,
                                    },
                                  ]}
                                >
                                  <NavIcon name="share" size={14} color={theme.accent} />
                                  <Text
                                    variant="caption"
                                    colorRole="accent"
                                    numberOfLines={1}
                                    ellipsizeMode="tail"
                                    style={styles.actionLabel}
                                  >
                                    Copy receipt
                                  </Text>
                                </Pressable>

                                <Pressable
                                  accessibilityRole="button"
                                  accessibilityLabel="Share archival receipt card"
                                  testID="handbook-record-card-btn"
                                  hitSlop={4}
                                  onPress={() => {
                                    triggerLightImpact();
                                    void shareReceiptCardLink({
                                      title: currentRecordCheck.assumption,
                                      cardUrl: buildHandbookReceiptCardUrl(
                                        currentRecordCheck.id,
                                        themeName === 'dark' ? 'dark' : 'light',
                                      ),
                                    });
                                  }}
                                  style={[
                                    styles.actionButton,
                                    {
                                      backgroundColor: theme.surface,
                                      borderColor: theme.borderControl,
                                    },
                                  ]}
                                >
                                  <NavIcon name="cite" size={14} color={theme.ink} />
                                  <Text
                                    variant="caption"
                                    numberOfLines={1}
                                    ellipsizeMode="tail"
                                    style={styles.actionLabel}
                                  >
                                    Receipt card
                                  </Text>
                                </Pressable>

                                {currentRecordCheck.routeTarget ? (
                                  <Pressable
                                    accessibilityRole="button"
                                    testID="handbook-record-deeplink-btn"
                                    hitSlop={4}
                                    onPress={() => {
                                      triggerSelectionHaptic();
                                      router.push(
                                        resolveDataRouteForTopic(
                                          currentRecordCheck.routeTarget!,
                                          currentRecordCheck.topic,
                                        ) as never,
                                      );
                                    }}
                                    style={[
                                      styles.actionButton,
                                      {
                                        backgroundColor: theme.surface,
                                        borderColor: theme.borderControl,
                                      },
                                    ]}
                                  >
                                    <NavIcon name="explore" size={14} color={theme.ink} />
                                    <Text
                                      variant="caption"
                                      numberOfLines={1}
                                      ellipsizeMode="tail"
                                      style={styles.actionLabel}
                                    >
                                      {currentRecordCheck.routeLabel ?? 'Inspect source'}
                                    </Text>
                                  </Pressable>
                                ) : null}
                              </View>

                              <View style={styles.recordRevealFooter}>
                                <Pressable
                                  accessibilityRole="button"
                                  hitSlop={6}
                                  onPress={() => {
                                    triggerSelectionHaptic();
                                    setRecordIndex(
                                      (prev) => (prev + 1) % filteredRecordChecks.length,
                                    );
                                    setRecordRevealed(false);
                                  }}
                                  style={styles.nextLinkCompact}
                                >
                                  <Text
                                    variant="caption"
                                    colorRole="accent"
                                    style={styles.actionLabel}
                                  >
                                    Next check
                                  </Text>
                                  <Ionicons name="arrow-forward" size={14} color={theme.accent} />
                                </Pressable>
                              </View>
                            </View>
                          );
                        })()
                      )}
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
          </View>
        </View>

        {/* 3. Filterable Pocket Discussion Briefs (Cards or Vertical Topic Ledger) */}
        <View style={styles.briefsSection} testID="handbook-briefs-section">
          <View style={styles.hPad}>
            <LedgerSectionLabel ruleAbove>03 · Discussion briefs</LedgerSectionLabel>
          </View>
          <View style={[styles.briefsHeader, styles.hPad]}>
            <View style={styles.briefsHeaderLeft}>
              <NavIcon name="discussion" size={18} color={theme.accent} />
              <Text variant="title" isHeading>
                Discussion briefs
              </Text>
            </View>
            <View style={styles.briefsHeaderRight}>
              <Text variant="meta" colorRole="inkMuted">
                {filteredBriefs.length} {filteredBriefs.length === 1 ? 'TOPIC' : 'TOPICS'}
              </Text>
              <Pressable
                accessibilityRole="button"
                testID="handbook-briefs-view-toggle"
                onPress={() => {
                  triggerSelectionHaptic();
                  setBriefsBrowseOpen((prev) => !prev);
                }}
                style={[
                  styles.toolbarTextBtn,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Text variant="caption" colorRole="accent" style={styles.actionLabel}>
                  {briefsBrowseOpen ? 'Cards' : 'List all'}
                </Text>
              </Pressable>
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[styles.modeRow, styles.hPad]}
            testID="handbook-briefs-topic-rail"
          >
            {RECORD_CHECK_TOPICS.map((topic) => {
              const count =
                topic.id === 'all'
                  ? DISCUSSION_BRIEFS.length
                  : DISCUSSION_BRIEFS.filter((b) => b.topic === topic.id).length;
              return (
                <Chip
                  key={topic.id}
                  label={`${topic.label} (${count})`}
                  selected={briefTopic === topic.id}
                  testID={`handbook-brief-topic-${topic.id}`}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setBriefTopic(topic.id);
                  }}
                />
              );
            })}
          </ScrollView>

          {briefsBrowseOpen ? (
            <View style={[styles.browseList, styles.hPad]} testID="handbook-briefs-browse-list">
              {filteredBriefs.map((brief) => (
                <Pressable
                  key={brief.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Open discussion brief: ${brief.title}`}
                  testID={`handbook-brief-list-${brief.id}`}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setActiveBrief(brief);
                  }}
                  style={({ pressed }) => [
                    styles.briefListRow,
                    {
                      backgroundColor: pressed ? theme.surfacePressed : theme.surface,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <View style={styles.briefListCopy}>
                    <View style={styles.kickerBadge}>
                      <NavIcon name={brief.icon} size={14} color={theme.accent} />
                      <Text variant="meta" colorRole="accent" numberOfLines={1}>
                        {brief.tag} · {brief.leadStat}
                      </Text>
                    </View>
                    <Text variant="bodyEmphasis" numberOfLines={2}>
                      {brief.title}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={theme.inkMuted} />
                </Pressable>
              ))}
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.briefsRail}
            >
              {filteredBriefs.map((brief) => (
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
                        <Text variant="meta" colorRole="accent" numberOfLines={1}>
                          {brief.tag}
                        </Text>
                      </View>
                      <Text variant="meta" colorRole="inkMuted">
                        {brief.readTime}
                      </Text>
                    </View>
                    <Text variant="title" numberOfLines={2}>
                      {brief.title}
                    </Text>
                    <View style={[styles.briefStatRow, { backgroundColor: theme.surfaceSunken }]}>
                      <Text variant="headline" colorRole="accent">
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
          )}
        </View>
      </ScrollView>

      {/* Native Discussion Brief Sheet */}
      <Modal
        visible={activeBrief !== null}
        animationType="slide"
        presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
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
            <ScrollView
              contentContainerStyle={[
                styles.modalScroll,
                isTablet ? styles.tabletFrame : undefined,
              ]}
            >
              <Text variant="headline" isHeading>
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

              <View
                style={[
                  styles.limitsBox,
                  {
                    backgroundColor: theme.surfaceSunken,
                    borderLeftColor: status.warning.border,
                  },
                ]}
                testID="handbook-brief-seams"
              >
                <Text variant="meta" style={{ color: status.warning.fg }}>
                  WHERE PEOPLE TALK PAST EACH OTHER
                </Text>
                <Text variant="bodySmall" colorRole="inkMuted">
                  {activeBrief.wherePeopleTalkPastEachOther}
                </Text>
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
                {activeBrief.relatedRoute || activeBrief.relatedDataRoute ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      const rawTarget = (activeBrief.relatedRoute ?? activeBrief.relatedDataRoute)!;
                      const target = resolveDataRouteForTopic(rawTarget, activeBrief.topic);
                      setActiveBrief(null);
                      router.push(target as never);
                    }}
                    style={[
                      styles.actionButton,
                      { backgroundColor: theme.surface, borderColor: theme.borderControl },
                    ]}
                  >
                    <NavIcon name="data" size={16} color={theme.ink} />
                    <Text variant="bodySmall">
                      {activeBrief.relatedRouteLabel ?? 'Open full Data series'}
                    </Text>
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
  tabletFrame: {
    maxWidth: 760,
    width: '100%',
    alignSelf: 'center',
  },
  hPad: {
    paddingHorizontal: space['4'],
  },
  referenceSection: {
    gap: space['2'],
  },
  referenceKicker: {
    letterSpacing: 1.1,
  },
  referenceRow: {
    flexDirection: 'row',
    gap: space['2'],
  },
  referenceCardFull: {
    minHeight: MIN_TOUCH_TARGET + space['2'],
    paddingHorizontal: space['3'],
    paddingVertical: space['2'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  referenceCard: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET + space['2'],
    paddingHorizontal: space['3'],
    paddingVertical: space['2'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  referenceCopy: {
    flex: 1,
    gap: 1,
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
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  card: {
    borderRadius: radius.sm,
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
    minWidth: 0,
    minHeight: 38,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['1'],
    paddingHorizontal: space['2'],
    overflow: 'hidden',
  },
  actionLabel: {
    fontWeight: '600',
    flexShrink: 1,
  },
  pillText: {
    flexShrink: 1,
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
  exerciseBody: {
    gap: space['2'],
  },
  recordToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  recordToolbarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  toolbarIconBtn: {
    minWidth: 36,
    minHeight: 36,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolbarTextBtn: {
    minHeight: 36,
    paddingHorizontal: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  browseList: {
    gap: space['2'],
  },
  browseRow: {
    padding: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    gap: space['1'],
    minHeight: MIN_TOUCH_TARGET,
  },
  lanePillInline: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    paddingHorizontal: space['2'],
    paddingVertical: 2,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  verdictBadge: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    paddingHorizontal: space['2'],
    paddingVertical: 3,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  limitsBox: {
    paddingVertical: space['2'],
    paddingHorizontal: space['3'],
    borderRadius: radius.sm,
    borderLeftWidth: 3,
    gap: space['1'],
  },
  promptBox: {
    padding: space['3'],
    borderRadius: radius.sm,
    gap: space['1'],
  },
  recordRevealSection: {
    paddingTop: space['3'],
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: space['2'],
  },
  recordRevealFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingTop: space['1'],
  },
  nextLinkCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    minHeight: 32,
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
    gap: space['1'],
    minHeight: MIN_TOUCH_TARGET,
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
    gap: space['2'],
  },
  briefsHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  briefsHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  briefListRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['3'],
    padding: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: MIN_TOUCH_TARGET,
  },
  briefListCopy: {
    flex: 1,
    gap: space['1'],
  },
  briefsRail: {
    paddingHorizontal: space['4'],
    gap: space['3'],
  },
  briefCard: {
    width: 288,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  briefCardBody: {
    padding: space['4'],
    gap: space['3'],
  },
  briefStatRow: {
    borderRadius: radius.sm,
    padding: space['3'],
    gap: space['1'],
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
  modalStatCard: {
    padding: space['4'],
    borderRadius: radius.sm,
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
  archivalBand: {
    paddingVertical: space['4'],
    borderTopWidth: 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: space['3'],
  },
});
