/**
 * One live story (`/v1/stories/{slug}`), for `/stories/{slug}` and a collection's own route
 * (`/presidents/{slug}`). A story requested under the wrong base is sent to its own address, the
 * same rule the site follows, so a shared link opens the same piece on both.
 */
import { useCallback, useEffect, useRef } from 'react';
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
  Link,
  MIN_TOUCH_TARGET,
  NavIcon,
  Notice,
  RecordFactStrip,
  ScreenCanvas,
  Text,
  radius,
  space,
  useScreenScrollInsets,
  useThemeColors,
} from '@/ui';
import { CiteButton } from '@/features/cite/CiteButton';
import { useReaderLibrary } from '@/features/saved';
import { triggerLightImpact, triggerSuccessHaptic } from '@/lib/haptics';
import { plainRangeText } from '../record-facts/record-facts';
import { PresidentDetailScorecard } from './PresidentDetailScorecard';
import { StoryBlocks, StoryImageExhibit, StoryReferences, storyWebUrl } from './StoryBody';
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

  return (
    <ScreenCanvas edges={['left', 'right', 'bottom']}>
      <ScrollView
        onScroll={handleScroll}
        scrollEventThrottle={32}
        contentContainerStyle={{
          paddingHorizontal: insets.paddingHorizontal,
          paddingTop: space['4'],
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
          <View style={{ gap: space['4'], maxWidth: 672, width: '100%', alignSelf: 'center' }}>
            {state.kind === 'ready' && state.result.freshness.degraded ? (
              <Notice tone="info" title="Showing the copy saved on this phone" compact />
            ) : null}
            <View style={styles.kickerRow} testID="story-kicker">
              <View style={styles.iconSlot}>
                <NavIcon name={kickerIcon} size={15} color={theme.accent} />
              </View>
              <Text variant="meta" colorRole="inkMuted" style={styles.kickerText}>
                {kickerText}
              </Text>
            </View>
            <Text variant="display" isHeading>
              {story.title}
            </Text>
            <Text variant="editorial" colorRole="inkMuted">
              {story.summary}
            </Text>
            <RecordFactStrip
              facts={[
                {
                  key: 'years',
                  label: story.format === 'entry' ? 'Term' : 'Years',
                  value: plainRangeText(story.eraLabel),
                  leading: (
                    <View style={styles.factIconSlot}>
                      <NavIcon name="time" size={13} color={theme.inkMuted} />
                    </View>
                  ),
                },
                ...(story.format === 'entry'
                  ? []
                  : [
                      {
                        key: 'place',
                        label: 'Place',
                        value: story.placeLabel,
                        leading: (
                          <View style={styles.factIconSlot}>
                            <NavIcon name="place" size={13} color={theme.inkMuted} />
                          </View>
                        ),
                      },
                    ]),
                ...(story.references.length > 0
                  ? [
                      {
                        key: 'sources',
                        label: 'Sources',
                        value: String(story.references.length),
                        leading: (
                          <View style={styles.factIconSlot}>
                            <NavIcon name="source" size={13} color={theme.inkMuted} />
                          </View>
                        ),
                      },
                    ]
                  : []),
              ]}
            />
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
                  saved ? styles.actionButtonAccent : null,
                  {
                    backgroundColor: saved
                      ? pressed
                        ? theme.inkMuted
                        : theme.ink
                      : pressed
                        ? theme.border
                        : theme.surface,
                    borderColor: saved ? theme.accentGraphic : theme.borderControl,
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
                <Text variant="bodySmall" style={{ color: saved ? theme.inverseInk : theme.ink }}>
                  {saved ? 'Saved' : 'Save story'}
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
                    backgroundColor: pressed ? theme.border : theme.surface,
                    borderColor: theme.borderControl,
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
                <Text variant="bodySmall" style={{ color: theme.ink }}>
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
            {story.heroImage ? (
              <StoryImageExhibit
                image={story.heroImage}
                bleed={insets.paddingHorizontal}
                defaultAspectRatio={story.format === 'entry' ? 4 / 5 : 4 / 3}
                portrait={story.format === 'entry'}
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
    </ScreenCanvas>
  );
}

const styles = StyleSheet.create({
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  kickerText: {
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  iconSlot: {
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  factIconSlot: {
    width: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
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
    gap: space['2'],
    paddingHorizontal: space['3'],
    paddingVertical: space['1'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  actionButtonAccent: {
    borderWidth: 1,
  },
});
