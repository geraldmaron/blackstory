/**
 * The Stories tab home, on the live `/v1/stories` list.
 *
 * Composition follows the web Stories index: quick collection jumps and sort/filter controls below
 * the masthead, then the newest chapter to start on, the other chapters, any shorter standalone
 * pieces, 3D Exhibits, and Browse. Collections of uniform entries (the presidents) are not stories;
 * they are offered via quick jumps and Browse and live on their own screen.
 */
import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { router } from 'expo-router';
import type { StoryListItemV1 } from '@repo/public-contracts/v1/story';
import {
  Accent,
  ApiStatusBanner,
  EditorialSkeleton,
  ErrorState,
  LedgerRow,
  LedgerSectionLabel,
  NavIcon,
  Notice,
  ScreenCanvas,
  Text,
  UtilityHeaderButton,
  classifyLayoutSize,
  radius,
  space,
  useScreenScrollInsets,
  useThemeColors,
} from '@/ui';
import { ARCHIVE_LIST_HREF } from '@/shell/mobile-nav';
import { triggerLightImpact, triggerSelectionHaptic } from '@/lib/haptics';
import { parseEntityId } from '@/lib/route-params';
import { FeaturedExhibitsShelf } from '@/features/exhibits';
import { frontSafeCover } from './cover-safety';
import { FeaturedStoryCard } from './FeaturedStoryCard';
import { StoryCompactRow } from './StoryCompactRow';
import { listedOnStories, pickFeaturedStory, storyHref } from './story-index';
import { useStoryList } from './use-stories';

type StorySortOrder = 'newest' | 'oldest' | 'title';
type StoryFormatFilter = 'all' | 'chapter' | 'entry';

const SORT_OPTIONS: readonly { readonly id: StorySortOrder; readonly label: string }[] = [
  { id: 'newest', label: 'Newest' },
  { id: 'oldest', label: 'Oldest' },
  { id: 'title', label: 'A to Z' },
];

type IonName = keyof typeof Ionicons.glyphMap;

const FORMAT_OPTIONS: readonly {
  readonly id: StoryFormatFilter;
  readonly label: string;
}[] = [
  { id: 'all', label: 'All' },
  { id: 'chapter', label: 'Chapters' },
  { id: 'entry', label: 'Shorter pieces' },
];

const QUICK_JUMPS: readonly {
  readonly id: string;
  readonly label: string;
  readonly icon: IonName;
  readonly href: string;
}[] = [
  { id: 'presidents', label: 'Presidents', icon: 'business-outline', href: '/presidents' },
  { id: 'themes', label: 'Themes', icon: 'layers-outline', href: '/themes' },
  { id: 'exhibits', label: 'Exhibits', icon: 'cube-outline', href: '/exhibits' },
];

function countLabel(stories: readonly StoryListItemV1[]): string {
  return stories.length === 1 ? '1 story' : `${stories.length} stories`;
}

function sortStories(
  stories: readonly StoryListItemV1[],
  order: StorySortOrder,
): readonly StoryListItemV1[] {
  const indexed = stories.map((story, index) => ({ story, index }));
  if (order === 'newest') {
    return indexed
      .sort((a, b) => b.story.publishedAt.localeCompare(a.story.publishedAt) || a.index - b.index)
      .map((entry) => entry.story);
  }
  if (order === 'oldest') {
    return indexed
      .sort((a, b) => a.story.publishedAt.localeCompare(b.story.publishedAt) || b.index - a.index)
      .map((entry) => entry.story);
  }
  return indexed
    .sort((a, b) => a.story.title.localeCompare(b.story.title) || a.index - b.index)
    .map((entry) => entry.story);
}

function filterByFormat(
  stories: readonly StoryListItemV1[],
  format: StoryFormatFilter,
): readonly StoryListItemV1[] {
  if (format === 'chapter') return stories.filter((s) => s.format === 'chapter');
  if (format === 'entry') return stories.filter((s) => s.format !== 'chapter');
  return stories;
}

function activeListLabel(sortOrder: StorySortOrder, formatFilter: StoryFormatFilter): string {
  if (formatFilter === 'chapter') return 'Chapters';
  if (formatFilter === 'entry') return 'Shorter pieces';
  if (sortOrder === 'oldest') return 'Oldest first';
  if (sortOrder === 'title') return 'Sorted A to Z';
  return 'Stories';
}

function QuickJumpStrip() {
  const theme = useThemeColors();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.horizontalRow}
      testID="stories-quick-jumps"
    >
      {QUICK_JUMPS.map((jump) => (
        <Pressable
          key={jump.id}
          accessibilityRole="button"
          accessibilityLabel={`Browse ${jump.label}`}
          hitSlop={8}
          onPress={() => {
            triggerLightImpact();
            router.push(jump.href as never);
          }}
          android_ripple={{ color: theme.border }}
          style={({ pressed }) => [
            styles.jumpPill,
            {
              backgroundColor: pressed ? theme.surfacePressed : theme.surface,
              borderColor: theme.borderControl,
            },
          ]}
          testID={`stories-jump-${jump.id}`}
        >
          <Ionicons
            name={jump.icon}
            size={14}
            color={theme.accent}
            accessibilityElementsHidden
            importantForAccessibility="no"
          />
          <Text
            variant="caption"
            colorRole="ink"
            numberOfLines={1}
            maxFontSizeMultiplier={1.4}
            style={styles.pillLabel}
          >
            {jump.label}
          </Text>
          <Ionicons
            name="chevron-forward"
            size={12}
            color={theme.inkMuted}
            accessibilityElementsHidden
            importantForAccessibility="no"
          />
        </Pressable>
      ))}
    </ScrollView>
  );
}

/**
 * Prefers a lead chapter/story that carries front-safe archival cover art so the Stories
 * tab never opens with a coverless trauma-forward hook when an illustrated chapter exists.
 */
function pickStoriesLead(stories: readonly StoryListItemV1[]): StoryListItemV1 | undefined {
  const chapters = stories.filter((story) => story.format === 'chapter');
  return (
    chapters.find((story) => frontSafeCover(story) !== undefined) ??
    stories.find((story) => frontSafeCover(story) !== undefined) ??
    pickFeaturedStory(stories)
  );
}

function StoryBands({
  stories,
  sortOrder,
  formatFilter,
}: {
  readonly stories: readonly StoryListItemV1[];
  readonly sortOrder: StorySortOrder;
  readonly formatFilter: StoryFormatFilter;
}) {
  const filtered = filterByFormat(stories, formatFilter);
  const ordered = sortStories(filtered, sortOrder);

  if (sortOrder !== 'newest' || formatFilter !== 'all') {
    return (
      <View style={styles.section} testID="stories-filtered-list">
        <LedgerSectionLabel meta={countLabel(ordered)}>
          {activeListLabel(sortOrder, formatFilter)}
        </LedgerSectionLabel>
        <View style={styles.cardStack}>
          {ordered.map((story) => (
            <StoryCompactRow
              key={story.slug}
              story={story}
              onPress={() => router.push(storyHref(story) as never)}
              showDivider={false}
            />
          ))}
        </View>
      </View>
    );
  }

  const featured = pickStoriesLead(ordered);
  const rest = ordered.filter((story) => story !== featured);
  const bands = [
    {
      id: 'chapters',
      label: 'Chapters',
      meta: 'The long form',
      items: rest.filter((s) => s.format === 'chapter'),
    },
    {
      id: 'more',
      label: 'More stories',
      meta: 'Shorter pieces',
      items: rest.filter((s) => s.format !== 'chapter'),
    },
  ].filter((band) => band.items.length > 0);

  return (
    <>
      {featured ? (
        <View style={styles.section}>
          <LedgerSectionLabel meta={countLabel(ordered)}>Start here</LedgerSectionLabel>
          <FeaturedStoryCard
            story={featured}
            onPress={() => router.push(storyHref(featured) as never)}
          />
        </View>
      ) : null}
      {bands.map((band) => (
        <View key={band.id} style={styles.section}>
          <LedgerSectionLabel ruleAbove meta={band.meta}>
            {band.label}
          </LedgerSectionLabel>
          <View style={styles.cardStack}>
            {band.items.map((story) => (
              <StoryCompactRow
                key={story.slug}
                story={story}
                onPress={() => router.push(storyHref(story) as never)}
                showDivider={false}
              />
            ))}
          </View>
        </View>
      ))}
    </>
  );
}

export function StoriesHomeScreen() {
  const insets = useScreenScrollInsets();
  const theme = useThemeColors();
  const { width, height } = useWindowDimensions();
  const layout = classifyLayoutSize({ width, height });
  const isWide = layout.supportsTwoPane;
  const { state, retry } = useStoryList();
  const [sortOrder, setSortOrder] = useState<StorySortOrder>('newest');
  const [formatFilter, setFormatFilter] = useState<StoryFormatFilter>('all');

  const listedStories =
    state.kind === 'ready' ? state.result.value.stories.filter(listedOnStories) : [];
  const hasChapters = listedStories.some((s) => s.format === 'chapter');
  const hasShorterPieces = listedStories.some((s) => s.format !== 'chapter');
  const showFormatFilter = hasChapters && hasShorterPieces;
  const effectiveFormat: StoryFormatFilter = showFormatFilter ? formatFilter : 'all';

  return (
    <ScreenCanvas edges={['top', 'left', 'right']}>
      <ScrollView
        testID="stories-home-scroll"
        contentContainerStyle={{
          paddingHorizontal: isWide ? space['6'] : insets.paddingHorizontal,
          paddingTop: isWide ? insets.paddingTop : space['2'],
          paddingBottom: insets.paddingBottom,
        }}
        refreshControl={
          <RefreshControl
            testID="stories-refresh-control"
            refreshing={state.kind === 'loading'}
            onRefresh={() => void retry()}
            tintColor={theme.accent}
            colors={[theme.accent]}
          />
        }
      >
        <View
          style={{
            gap: isWide ? insets.gap : space['4'],
            ...(isWide ? { maxWidth: 760, width: '100%', alignSelf: 'center' } : {}),
          }}
        >
          <ApiStatusBanner compact />
          <View style={styles.mastheadRow}>
            <View style={styles.masthead} accessibilityRole="header" testID="stories-masthead">
              <View style={styles.mastheadKickerRow}>
                <View
                  style={[styles.mastheadTick, { backgroundColor: theme.accentGraphic }]}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
                <Text
                  variant="meta"
                  colorRole="accent"
                  numberOfLines={1}
                  style={styles.mastheadKicker}
                >
                  Stories
                </Text>
              </View>
              <Text
                variant="headline"
                isHeading
                accessibilityLabel="Stories from the archive"
                style={styles.mastheadTitle}
              >
                Stories from the <Accent>archive</Accent>
              </Text>
              <Text variant="bodySmall" colorRole="inkMuted" style={styles.mastheadDek}>
                Long-form pieces built from the archive, cited line by line.
              </Text>
            </View>
            <UtilityHeaderButton testID="stories-utility-button" />
          </View>

          <QuickJumpStrip />

          {state.kind === 'loading' ? (
            <EditorialSkeleton
              variant="list"
              label="Loading stories"
              testID="stories-loading-skeleton"
            />
          ) : null}
          {state.kind === 'ready' ? (
            <>
              {state.result.freshness.degraded ? (
                <Notice tone="info" title="Showing the stories saved on this phone" compact />
              ) : null}
              {listedStories.length > 1 ? (
                <View style={styles.toolbar} testID="stories-toolbar">
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.horizontalRow}
                    accessibilityRole="radiogroup"
                    accessibilityLabel="Sort stories"
                    testID="stories-sort-bar"
                  >
                    {SORT_OPTIONS.map((option) => {
                      const selected = sortOrder === option.id;
                      return (
                        <Pressable
                          key={option.id}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: selected }}
                          accessibilityLabel={`Sort by ${option.label}`}
                          hitSlop={8}
                          onPress={() => {
                            if (sortOrder !== option.id) {
                              triggerSelectionHaptic();
                              setSortOrder(option.id);
                            }
                          }}
                          style={({ pressed }) => [
                            styles.filterPill,
                            {
                              backgroundColor: selected
                                ? theme.ink
                                : pressed
                                  ? theme.surfacePressed
                                  : theme.surface,
                              borderColor: selected ? theme.ink : theme.border,
                              opacity: selected && pressed ? 0.85 : 1,
                            },
                          ]}
                          testID={`stories-sort-${option.id}`}
                        >
                          <Text
                            variant="caption"
                            colorRole={selected ? 'inverseInk' : 'ink'}
                            numberOfLines={1}
                            maxFontSizeMultiplier={1.4}
                            style={styles.pillLabel}
                          >
                            {option.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                  {showFormatFilter ? (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.horizontalRow}
                      accessibilityRole="radiogroup"
                      accessibilityLabel="Filter by story format"
                      testID="stories-format-filter"
                    >
                      {FORMAT_OPTIONS.map((option) => {
                        const selected = effectiveFormat === option.id;
                        return (
                          <Pressable
                            key={option.id}
                            accessibilityRole="radio"
                            accessibilityState={{ checked: selected }}
                            accessibilityLabel={`Show ${option.label}`}
                            hitSlop={8}
                            onPress={() => {
                              if (formatFilter !== option.id) {
                                triggerSelectionHaptic();
                                setFormatFilter(option.id);
                              }
                            }}
                            style={({ pressed }) => [
                              styles.filterPill,
                              {
                                backgroundColor: selected
                                  ? theme.ink
                                  : pressed
                                    ? theme.surfacePressed
                                    : theme.surface,
                                borderColor: selected ? theme.ink : theme.border,
                                opacity: selected && pressed ? 0.85 : 1,
                              },
                            ]}
                            testID={`stories-format-${option.id}`}
                          >
                            <Text
                              variant="caption"
                              colorRole={selected ? 'inverseInk' : 'ink'}
                              numberOfLines={1}
                              maxFontSizeMultiplier={1.4}
                              style={styles.pillLabel}
                            >
                              {option.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  ) : null}
                </View>
              ) : null}
              <StoryBands
                stories={listedStories}
                sortOrder={sortOrder}
                formatFilter={effectiveFormat}
              />
            </>
          ) : null}
          {state.kind === 'offline-no-cache' ? (
            <ErrorState
              compact
              title="You’re offline"
              description="Stories load from the archive. Connect and try again."
              retry={{ label: 'Try again', onPress: () => void retry() }}
            />
          ) : null}
          {state.kind === 'error' || state.kind === 'not-found' ? (
            <ErrorState
              compact
              title="Stories didn’t load"
              description={state.kind === 'error' ? state.message : undefined}
              retry={{ label: 'Try again', onPress: () => void retry() }}
            />
          ) : null}

          <FeaturedExhibitsShelf
            compact
            onOpenExhibit={(entityId) => {
              const safeId = parseEntityId(entityId);
              if (safeId) router.push(`/entity/${safeId}` as never);
            }}
            onOpenAll={() => router.push('/exhibits' as never)}
          />

          <View style={styles.section}>
            <LedgerSectionLabel ruleAbove>Browse</LedgerSectionLabel>
            <View
              style={[
                styles.browseGroup,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
              ]}
              testID="stories-browse-group"
            >
              <LedgerRow
                title="Presidents"
                summary="Every president, in order, with the sources for each line"
                leading={<NavIcon name="institution" size={20} />}
                showChevron
                onPress={() => router.push('/presidents' as never)}
              />
              {/* Themes are a Story collection, not a peer destination in More. */}
              <LedgerRow
                title="Themes"
                summary="Policy-impact collections, each with its evidence attached"
                leading={<NavIcon name="collection" size={20} />}
                showChevron
                onPress={() => router.push('/themes' as never)}
              />
              <LedgerRow
                title="Records"
                summary="The whole archive as a list, searchable by era, kind and place"
                leading={<NavIcon name="records" size={20} />}
                showChevron
                onPress={() => router.push(ARCHIVE_LIST_HREF)}
                showDivider={false}
              />
            </View>
          </View>
        </View>
      </ScrollView>
    </ScreenCanvas>
  );
}

const styles = StyleSheet.create({
  mastheadRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  masthead: {
    flex: 1,
    gap: space['1'],
    paddingBottom: space['1'],
  },
  mastheadKickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  mastheadTick: {
    width: 3,
    height: 12,
  },
  mastheadKicker: {
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  mastheadTitle: {
    letterSpacing: -0.3,
  },
  mastheadDek: {
    marginTop: space['1'],
  },
  section: {
    gap: space['2'],
  },
  cardStack: {
    gap: space['3'],
  },
  toolbar: {
    gap: space['2'],
  },
  horizontalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  jumpPill: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: space['3'],
    paddingVertical: 6,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  filterPill: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space['3'],
    paddingVertical: 5,
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
  },
  pillLabel: {
    fontSize: 12.5,
    lineHeight: 16,
  },
  browseGroup: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
});
