/**
 * One live story (`/v1/stories/{slug}`), for `/stories/{slug}` and a collection's own route
 * (`/presidents/{slug}`). A story requested under the wrong base is sent to its own address, the
 * same rule the site follows, so a shared link opens the same piece on both.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { router } from 'expo-router';
import {
  EditorialSkeleton,
  ErrorState,
  ExhibitLightbox,
  Link,
  MIN_TOUCH_TARGET,
  NavIcon,
  ScreenCanvas,
  Text,
  radius,
  space,
  useScreenScrollInsets,
  useThemeColors,
  type ExhibitLightboxItem,
} from '@/ui';
import { CiteButton } from '@/features/cite/CiteButton';
import { useReaderLibrary } from '@/features/saved';
import { triggerLightImpact, triggerSuccessHaptic } from '@/lib/haptics';
import { plainRangeText } from '../record-facts/record-facts';
import { PresidentDetailScorecard } from './PresidentDetailScorecard';
import { StoryBlocks, StoryImageExhibit, StoryReferences, storyWebUrl } from './StoryBody';
import { isQuietImage, storyImageKind } from './story-exhibit';
import { StoryProgress, type StoryProgressHandle } from './StoryProgress';
import { storyPosition, type ChapterMark } from './story-progress';
import { useStory } from './use-stories';

export function StoryScreen({ slug, base }: { readonly slug: string; readonly base: string }) {
  const insets = useScreenScrollInsets();
  const theme = useThemeColors();
  const progress = useRef<StoryProgressHandle>(null);
  // Chapter offsets are measured inside the blocks; `blocksTop` places the blocks in the scroll.
  const chapters = useRef(new Map<string, number>());
  const blocksTop = useRef(0);
  const handleScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const marks: ChapterMark[] = [...chapters.current].map(([text, y]) => ({
      text,
      y: y + blocksTop.current,
    }));
    progress.current?.set(
      storyPosition(contentOffset.y, layoutMeasurement.height, contentSize.height, marks),
    );
  }, []);
  const { state, retry } = useStory(slug);
  const story = state.kind === 'ready' ? state.result.value : undefined;
  const misplaced = story !== undefined && !story.webPath.startsWith(`${base}/`);
  const { isSaved, toggleSaved, recordRecent } = useReaderLibrary();

  const activeStory = story && !misplaced ? story : undefined;
  const activeSlug = activeStory?.slug;
  const activeTitle = activeStory?.title;
  const activeEraLabel = activeStory?.eraLabel || undefined;
  const activeWebPath = activeStory?.webPath;
  const saved = activeSlug ? isSaved('story', activeSlug) : false;

  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Collect every non-quiet visual in the story (hero + inline image blocks) at full resolution so
  // readers can zoom/pan any Blender rendering or plate and swipe across all visuals in the piece.
  const { galleryItems, heroGalleryIndex, blockGalleryIndex } = useMemo(() => {
    const items: ExhibitLightboxItem[] = [];
    const blockToGallery = new Map<number, number>();
    let heroIdx: number | undefined;
    if (!activeStory) {
      return {
        galleryItems: items,
        heroGalleryIndex: heroIdx,
        blockGalleryIndex: blockToGallery,
      };
    }
    if (activeStory.heroImage && !isQuietImage(activeStory.heroImage)) {
      heroIdx = items.length;
      const img = activeStory.heroImage;
      const kind = storyImageKind(img);
      items.push({
        id: `hero:${img.url}`,
        source: img.url,
        alt: img.alt,
        title: activeStory.title,
        kicker: kind ? kind.toUpperCase() : 'STORY EXHIBIT',
        credit: img.credit,
        aspectRatio: img.width && img.height ? img.width / img.height : undefined,
      });
    }
    activeStory.body.forEach((block, blockIdx) => {
      if (block.type !== 'image' || isQuietImage(block.image)) return;
      blockToGallery.set(blockIdx, items.length);
      const img = block.image;
      const kind = storyImageKind(img);
      items.push({
        id: `block-${blockIdx}:${img.url}`,
        source: img.url,
        alt: img.alt,
        title: block.caption || img.alt,
        kicker: kind ? kind.toUpperCase() : 'EXHIBIT',
        caption: block.caption,
        credit: img.credit,
        aspectRatio: img.width && img.height ? img.width / img.height : undefined,
      });
    });
    return {
      galleryItems: items,
      heroGalleryIndex: heroIdx,
      blockGalleryIndex: blockToGallery,
    };
  }, [activeStory]);

  useEffect(() => {
    if (story && misplaced) router.replace(story.webPath as never);
  }, [story, misplaced]);

  useEffect(() => {
    if (!activeSlug || !activeTitle || !activeWebPath) return;
    recordRecent({
      id: activeSlug,
      kind: 'story',
      title: activeTitle,
      subtitle: activeEraLabel,
      route: activeWebPath,
    });
  }, [activeSlug, activeTitle, activeEraLabel, activeWebPath, recordRecent]);

  const handleShare = useCallback(() => {
    if (!activeStory) return;
    triggerLightImpact();
    const url = storyWebUrl(activeStory.webPath);
    void Share.share({
      title: activeStory.title,
      message: `${activeStory.title}: ${url}`,
      url,
    }).catch(() => undefined);
  }, [activeStory]);

  const kickerIcon =
    story?.collection?.id === 'presidents'
      ? 'institution'
      : story?.collection
        ? 'collection'
        : 'story';
  const kickerText = story?.collection
    ? [story.collection.label, story.collection.positionLabel].filter(Boolean).join(' · ')
    : story?.format === 'chapter'
      ? 'Chapter'
      : 'Story';

  const metaSummary = useMemo(() => {
    if (!story) return '';
    const parts: string[] = [];
    const range = plainRangeText(story.eraLabel);
    if (range) parts.push(story.format === 'entry' ? `Term ${range}` : range);
    if (story.references.length > 0) {
      parts.push(
        `${story.references.length} ${story.references.length === 1 ? 'source' : 'sources'}`,
      );
    }
    return parts.join('  ·  ');
  }, [story]);

  return (
    <ScreenCanvas edges={['left', 'right', 'bottom']}>
      <ScrollView
        onScroll={handleScroll}
        scrollEventThrottle={32}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          paddingHorizontal: insets.paddingHorizontal,
          paddingTop: space['3'],
          paddingBottom: insets.paddingBottom,
        }}
        testID="story-scroll"
      >
        {state.kind === 'loading' || misplaced ? (
          <EditorialSkeleton
            variant="story"
            label="Loading the story"
            testID="story-loading-skeleton"
          />
        ) : null}
        {state.kind === 'not-found' ? (
          <ErrorState
            title="This story isn’t published"
            description="It may have been withdrawn, or the link is wrong."
          />
        ) : null}
        {state.kind === 'offline-no-cache' ? (
          <ErrorState
            title="You’re offline"
            description="This story hasn’t been saved on this phone yet. Connect and try again."
            retry={{ label: 'Try again', onPress: () => void retry() }}
          />
        ) : null}
        {state.kind === 'error' ? (
          <ErrorState
            title="This story didn’t load"
            description={state.message}
            retry={{ label: 'Try again', onPress: () => void retry() }}
          />
        ) : null}

        {story && !misplaced ? (
          <View style={styles.column}>
            <View style={styles.masthead}>
              <View style={styles.kickerRow} testID="story-kicker">
                <View style={styles.iconSlot}>
                  <NavIcon name={kickerIcon} size={14} color={theme.accent} />
                </View>
                <Text variant="meta" colorRole="accent" style={styles.kickerText}>
                  {kickerText}
                </Text>
                {state.kind === 'ready' && state.result.freshness.degraded ? (
                  <View
                    style={styles.offlineTag}
                    accessibilityLabel="Showing the copy saved on this phone"
                  >
                    <Ionicons
                      name="cloud-offline-outline"
                      size={12}
                      color={theme.inkMuted}
                      accessibilityElementsHidden
                      importantForAccessibility="no"
                    />
                    <Text variant="meta" colorRole="inkMuted">
                      Saved copy
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text variant="display" isHeading style={styles.headline}>
                {story.title}
              </Text>
              <Text variant="editorial" colorRole="inkMuted" style={styles.deck}>
                {story.summary}
              </Text>
            </View>

            <View
              style={[
                styles.datelineBand,
                { borderTopColor: theme.border, borderBottomColor: theme.border },
              ]}
            >
              <View style={styles.datelineText}>
                {metaSummary ? (
                  <Text variant="meta" colorRole="inkMuted" style={styles.metaSummary}>
                    {metaSummary}
                  </Text>
                ) : null}
                {story.format !== 'entry' && story.placeLabel ? (
                  <Text variant="bodySmall" colorRole="inkMuted">
                    {story.placeLabel}
                  </Text>
                ) : null}
              </View>

              {/* The page's date is its last revision; the subject's years never enter a citation. */}
              <View style={styles.actionRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    saved ? `Remove ${story.title} from saved` : `Save ${story.title}`
                  }
                  accessibilityState={{ selected: saved }}
                  hitSlop={8}
                  android_ripple={{ color: saved ? theme.inkMuted : theme.border }}
                  onPress={() => {
                    if (saved) {
                      triggerLightImpact();
                    } else {
                      triggerSuccessHaptic();
                    }
                    toggleSaved({
                      id: story.slug,
                      kind: 'story',
                      title: story.title,
                      subtitle: story.eraLabel || undefined,
                      route: story.webPath,
                    });
                  }}
                  style={({ pressed }) => [
                    styles.actionButton,
                    {
                      backgroundColor: saved
                        ? pressed
                          ? theme.inkMuted
                          : theme.ink
                        : pressed
                          ? theme.surfacePressed
                          : 'transparent',
                      borderColor: saved ? theme.accentGraphic : theme.border,
                    },
                  ]}
                  testID="story-save-button"
                >
                  <Ionicons
                    name={saved ? 'bookmark' : 'bookmark-outline'}
                    size={15}
                    color={saved ? theme.inverseInk : theme.accent}
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                  />
                  <Text
                    variant="bodySmall"
                    style={[styles.actionLabel, { color: saved ? theme.inverseInk : theme.ink }]}
                  >
                    {saved ? 'Saved' : 'Save'}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Share ${story.title}`}
                  accessibilityHint="Opens the share sheet with a link to this story"
                  hitSlop={8}
                  android_ripple={{ color: theme.border }}
                  onPress={handleShare}
                  style={({ pressed }) => [
                    styles.actionButton,
                    {
                      backgroundColor: pressed ? theme.surfacePressed : 'transparent',
                      borderColor: theme.border,
                    },
                  ]}
                  testID="story-share-button"
                >
                  <Ionicons
                    name="share-outline"
                    size={15}
                    color={theme.ink}
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                  />
                  <Text variant="bodySmall" style={[styles.actionLabel, { color: theme.ink }]}>
                    Share
                  </Text>
                </Pressable>
                <CiteButton
                  source={{
                    title: story.title,
                    url: storyWebUrl(story.webPath),
                    published: story.updatedAt ?? story.publishedAt,
                  }}
                />
              </View>
            </View>
            {story.heroImage ? (
              <StoryImageExhibit
                image={story.heroImage}
                bleed={insets.paddingHorizontal}
                defaultAspectRatio={story.format === 'entry' ? 4 / 5 : 4 / 3}
                portrait={story.format === 'entry'}
                onInspect={
                  heroGalleryIndex !== undefined
                    ? () => setLightboxIndex(heroGalleryIndex)
                    : undefined
                }
              />
            ) : null}

            {story.collection?.id === 'presidents' ? (
              <PresidentDetailScorecard slug={story.slug} title={story.title} />
            ) : null}

            <View
              onLayout={(event) => {
                blocksTop.current = event.nativeEvent.layout.y + space['4'];
              }}
            >
              <StoryBlocks
                blocks={story.body}
                webUrl={storyWebUrl(story.webPath)}
                bleed={insets.paddingHorizontal}
                onChapterLayout={(text, y) => chapters.current.set(text, y)}
                onInspectImage={(blockIdx) => {
                  const idx = blockGalleryIndex.get(blockIdx);
                  if (idx !== undefined) setLightboxIndex(idx);
                }}
              />
            </View>
            <StoryReferences references={story.references} />

            <View style={{ gap: space['2'], marginTop: space['4'] }}>
              <Link href={storyWebUrl(story.webPath)} textRole="bodySmall">
                Read this on the web
              </Link>
              <Link
                href="/corrections/submit"
                textRole="bodySmall"
                onPress={() => router.push('/corrections/submit' as never)}
              >
                Report an error
              </Link>
            </View>
          </View>
        ) : null}
      </ScrollView>
      {story && !misplaced ? <StoryProgress ref={progress} title={story.title} /> : null}
      {lightboxIndex !== null && galleryItems.length > 0 ? (
        <ExhibitLightbox
          visible
          items={galleryItems}
          index={lightboxIndex}
          onIndexChange={setLightboxIndex}
          onClose={() => setLightboxIndex(null)}
          testID="story-exhibit-lightbox"
        />
      ) : null}
    </ScreenCanvas>
  );
}

const styles = StyleSheet.create({
  column: {
    gap: space['5'],
    maxWidth: 672,
    width: '100%',
    alignSelf: 'center',
  },
  masthead: {
    gap: space['3'],
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: space['2'],
  },
  kickerText: {
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    fontWeight: '600',
  },
  offlineTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginLeft: 'auto',
  },
  headline: {
    letterSpacing: -0.4,
  },
  deck: {
    opacity: 0.92,
  },
  iconSlot: {
    width: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  datelineBand: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: space['3'],
    gap: space['3'],
  },
  datelineText: {
    gap: space['1'],
  },
  metaSummary: {
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space['2'],
  },
  actionButton: {
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  actionLabel: {
    fontWeight: '500',
  },
});
