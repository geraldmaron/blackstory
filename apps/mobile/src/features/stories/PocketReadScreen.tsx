/**
 * Clean-slate Editorial Reading Shelf (Tab 4: Read).
 *
 * Replaces the legacy StoriesHomeScreen (no Presidents/Themes/Exhibits quick jumps, no LedgerSectionLabel,
 * no Browse footer) with an Apple News / Substack-inspired reading shelf:
 * - Clean masthead + UtilityHeaderButton
 * - Crisp format filter pills (All, Chapters, Shorter pieces)
 * - Full-width Featured Article Card with documentary cover (when front-safe) or dark editorial header
 * - Spacious modern article cards with era, place, read time, and source receipt cue
 */
import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { StoryListItemV1 } from '@repo/public-contracts/v1/story';

import { triggerSelectionHaptic } from '@/lib/haptics';
import { storyDisplayImageUrl } from '@/lib/story-image';
import {
  Chip,
  EditorialSkeleton,
  ErrorState,
  Image,
  LedgerSectionLabel,
  MIN_TOUCH_TARGET,
  NavIcon,
  NightClothStrip,
  Notice,
  ScreenCanvas,
  Text,
  UtilityHeaderButton,
  brandCore,
  nightStage,
  radius,
  space,
  useConfidenceColors,
  useLayoutSize,
  useScreenScrollInsets,
  useThemeColors,
  useThemeName,
  type NavIconName,
} from '@/ui';

import { frontSafeCover } from './cover-safety';
import { listedOnStories, storyHref } from './story-index';
import { useStoryList } from './use-stories';

type FilterMode = 'all' | 'chapter' | 'entry';

const FILTERS: readonly { readonly id: FilterMode; readonly label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'chapter', label: 'Chapters' },
  { id: 'entry', label: 'Shorter pieces' },
];

const READ_COLLECTIONS: readonly {
  readonly id: string;
  readonly label: string;
  readonly route: `/${string}`;
  readonly icon: NavIconName;
}[] = [
  { id: 'presidents', label: 'Presidents', route: '/presidents', icon: 'institution' },
  { id: 'law', label: 'Law', route: '/law', icon: 'law' },
  { id: 'books', label: 'Banned books', route: '/books', icon: 'books' },
  { id: 'exhibits', label: 'Exhibits', route: '/exhibits', icon: 'artifact' },
];

function formatKindLabel(story: StoryListItemV1): string {
  return story.format === 'chapter' ? 'Chapter' : 'Article';
}

export function PocketReadScreen() {
  const theme = useThemeColors();
  const themeName = useThemeName();
  const confidence = useConfidenceColors();
  const safeInsets = useSafeAreaInsets();
  const scrollInsets = useScreenScrollInsets();
  const { widthClass } = useLayoutSize();
  const isTablet = widthClass !== 'compact';
  const { state, retry } = useStoryList();
  const [filter, setFilter] = useState<FilterMode>('all');

  const stories = useMemo(() => {
    if (state.kind !== 'ready') return [];
    const base = state.result.value.stories.filter(listedOnStories);
    const filtered =
      filter === 'chapter'
        ? base.filter((s) => s.format === 'chapter')
        : filter === 'entry'
          ? base.filter((s) => s.format !== 'chapter')
          : base;
    return [...filtered].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  }, [filter, state]);

  const lead = stories[0];
  const rest = stories.slice(1);
  const leadCover = lead ? frontSafeCover(lead) : undefined;
  const leadCoverUrl = leadCover ? storyDisplayImageUrl(leadCover.url, 380) : undefined;

  return (
    <ScreenCanvas>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          isTablet ? styles.tabletFrame : undefined,
          {
            paddingTop: safeInsets.top + space['2'],
            paddingBottom: scrollInsets.paddingBottom + space['5'],
          },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={state.kind === 'loading'}
            onRefresh={() => void retry()}
            tintColor={theme.accent}
            colors={[theme.accent]}
          />
        }
        testID="pocket-read-screen"
      >
        {/* Clean Editorial Masthead */}
        <View style={styles.headerRow}>
          <View style={styles.headerCopy}>
            <Text variant="meta" colorRole="accent" style={styles.kicker}>
              ARCHIVE JOURNAL · CITED LINE BY LINE
            </Text>
            <Text variant="display" isHeading>
              Read
            </Text>
            <Text variant="caption" colorRole="inkMuted">
              Chapters and essays backed by primary records
            </Text>
          </View>
          <UtilityHeaderButton testID="read-utility-button" />
        </View>

        {/* Format Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {FILTERS.map((item) => {
            const active = filter === item.id;
            return (
              <Chip
                key={item.id}
                label={item.label}
                selected={active}
                onPress={() => {
                  triggerSelectionHaptic();
                  setFilter(item.id);
                }}
              />
            );
          })}
        </ScrollView>

        {/* Native Reference Collections Band (archival ground separation) */}
        <View
          style={[
            styles.collectionsSection,
            {
              backgroundColor: themeName === 'light' ? brandCore.archivePaper : theme.surfaceSunken,
              borderTopColor: theme.borderStrong,
              borderBottomColor: theme.border,
            },
          ]}
          testID="pocket-read-collections"
        >
          <LedgerSectionLabel>Reference collections</LedgerSectionLabel>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.collectionsRow}
          >
            {READ_COLLECTIONS.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`Open ${item.label}`}
                testID={`pocket-read-collection-${item.id}`}
                onPress={() => {
                  triggerSelectionHaptic();
                  router.push(item.route as never);
                }}
                style={({ pressed }) => [
                  styles.collectionPill,
                  {
                    backgroundColor: pressed ? theme.surfacePressed : theme.surface,
                    borderColor: theme.borderControl,
                  },
                ]}
              >
                <NavIcon name={item.icon} size={15} color={theme.accent} />
                <Text variant="caption" style={styles.collectionLabel}>
                  {item.label}
                </Text>
                <Ionicons name="chevron-forward" size={13} color={theme.inkMuted} />
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <LedgerSectionLabel ruleAbove>Reading shelf</LedgerSectionLabel>

        {state.kind === 'loading' ? (
          <EditorialSkeleton variant="list" label="Loading articles" />
        ) : null}

        {state.kind === 'error' || state.kind === 'offline-no-cache' ? (
          <ErrorState
            title="Could not load articles"
            description={
              state.kind === 'offline-no-cache'
                ? 'Connect once to fetch published stories onto this device.'
                : state.message
            }
            retry={{ label: 'Try again', onPress: () => void retry() }}
          />
        ) : null}

        {state.kind === 'ready' && state.result.freshness.degraded ? (
          <Notice tone="info" title="Showing saved articles on this device" compact />
        ) : null}

        {/* Featured Lead Story Card */}
        {lead ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Read featured piece: ${lead.title}`}
            onPress={() => {
              triggerSelectionHaptic();
              router.push(storyHref(lead) as never);
            }}
            testID="pocket-read-featured"
            style={({ pressed }) => [
              styles.featuredCard,
              {
                backgroundColor: pressed ? theme.surfacePressed : theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            {leadCover && leadCoverUrl ? (
              <Image
                source={{ uri: leadCoverUrl }}
                alt={leadCover.alt || lead.title}
                aspectRatio={16 / 9}
                contentFit="cover"
                fallback={{
                  kindLabel: formatKindLabel(lead),
                  entityName: lead.title,
                }}
              />
            ) : (
              <View style={[styles.featuredPlate, { backgroundColor: nightStage.indigo }]}>
                <NightClothStrip kind="place" height={4} />
                <View style={styles.featuredPlateBody}>
                  <View style={styles.featuredPlateTop}>
                    <Text variant="meta" style={{ color: nightStage.sand }}>
                      FEATURED · {formatKindLabel(lead).toUpperCase()}
                    </Text>
                    <Text variant="meta" style={{ color: nightStage.paperMuted }}>
                      {lead.eraLabel}
                    </Text>
                  </View>
                  <Text variant="caption" style={{ color: nightStage.paperMuted }}>
                    {lead.placeLabel}
                  </Text>
                </View>
              </View>
            )}

            <View style={styles.featuredBody}>
              <Text variant="meta" colorRole="accent">
                {formatKindLabel(lead).toUpperCase()} · {lead.eraLabel}
              </Text>
              <Text variant="headline" isHeading>
                {lead.title}
              </Text>
              {lead.summary ? (
                <Text
                  variant="bodySmall"
                  colorRole="inkMuted"
                  numberOfLines={3}
                  style={styles.summary}
                >
                  {lead.summary}
                </Text>
              ) : null}
              <View style={[styles.featuredFooter, { borderTopColor: theme.border }]}>
                <View style={styles.receiptRow}>
                  <Ionicons name="shield-checkmark" size={14} color={confidence.high.fg} />
                  <Text
                    variant="meta"
                    numberOfLines={1}
                    style={[styles.receiptText, { color: confidence.high.fg }]}
                  >
                    {lead.placeLabel}
                  </Text>
                </View>
                <View style={styles.readCta}>
                  <Text variant="caption" colorRole="accent" style={styles.readCtaText}>
                    Read
                  </Text>
                  <Ionicons name="arrow-forward" size={14} color={theme.accent} />
                </View>
              </View>
            </View>
          </Pressable>
        ) : null}

        {/* Spacious Article Cards */}
        {rest.length > 0 ? (
          <View style={styles.listStack}>
            {rest.map((story) => (
              <Pressable
                key={story.slug}
                accessibilityRole="button"
                accessibilityLabel={`Read ${story.title}`}
                onPress={() => {
                  triggerSelectionHaptic();
                  router.push(storyHref(story) as never);
                }}
                style={({ pressed }) => [
                  styles.storyCard,
                  {
                    backgroundColor: pressed ? theme.surfacePressed : theme.surface,
                    borderColor: theme.border,
                  },
                ]}
              >
                <NightClothStrip kind="person" height={3} />
                <View style={styles.storyBody}>
                  <View style={styles.storyMetaTop}>
                    <View style={styles.storyMetaLeft}>
                      <NavIcon name="stories" size={14} color={theme.accent} />
                      <Text variant="meta" colorRole="accent">
                        {formatKindLabel(story).toUpperCase()} · {story.eraLabel}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={theme.inkMuted} />
                  </View>
                  <Text variant="title">{story.title}</Text>
                  {story.summary ? (
                    <Text
                      variant="bodySmall"
                      colorRole="inkMuted"
                      numberOfLines={2}
                      style={styles.summary}
                    >
                      {story.summary}
                    </Text>
                  ) : null}
                  <Text variant="meta" colorRole="inkMuted">
                    {story.placeLabel}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}

        {state.kind === 'ready' && stories.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <NavIcon name="stories" size={26} color={theme.accent} />
            <Text variant="bodyEmphasis">No matching articles yet</Text>
            <Text variant="caption" colorRole="inkMuted">
              Switch back to All to see every published piece.
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </ScreenCanvas>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: space['4'],
    gap: space['4'],
  },
  tabletFrame: {
    maxWidth: 760,
    width: '100%',
    alignSelf: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  kicker: {
    letterSpacing: 1.1,
  },
  filterRow: {
    flexDirection: 'row',
    gap: space['2'],
  },
  collectionsSection: {
    marginHorizontal: -space['4'],
    paddingHorizontal: space['4'],
    paddingVertical: space['3'],
    borderTopWidth: 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: space['2'],
  },
  collectionsKicker: {
    letterSpacing: 1.1,
  },
  collectionsRow: {
    flexDirection: 'row',
    gap: space['2'],
  },
  collectionPill: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  collectionLabel: {
    fontWeight: '600',
  },
  featuredCard: {
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  featuredPlate: {
    width: '100%',
    minHeight: 96,
  },
  featuredPlateBody: {
    padding: space['4'],
    gap: space['2'],
  },
  featuredPlateTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  featuredBody: {
    padding: space['4'],
    gap: space['2'],
  },
  summary: {
    lineHeight: 20,
  },
  featuredFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['3'],
    paddingTop: space['3'],
    marginTop: space['1'],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  receiptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    flex: 1,
    minWidth: 0,
  },
  receiptText: {
    flex: 1,
  },
  readCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    flexShrink: 0,
  },
  readCtaText: {
    fontWeight: '700',
  },
  listStack: {
    gap: space['3'],
  },
  storyCard: {
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  storyBody: {
    padding: space['4'],
    gap: space['2'],
  },
  storyMetaTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  storyMetaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  emptyCard: {
    padding: space['6'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    gap: space['2'],
  },
});
