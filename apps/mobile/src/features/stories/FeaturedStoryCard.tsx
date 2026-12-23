/**
 * Featured story plate for the Stories tab home (docs/ui/DESIGN.md sections 7.3, 9.3).
 *
 * Renders on a flat-matte archival surface plate with a 2px ink top rule:
 * - Front-safe cover present: 16:10 archival cover inside `ExhibitFrame` (compact crop marks,
 *   visible credit receipt), followed by mono ERA · PLACE, Outfit headline, Newsreader dek, and
 *   a copper "Read story" action row.
 * - No front-safe cover: authoritative text-led editorial broadsheet plate with a 3px copper
 *   vertical accent bar, mono FEATURED CHAPTER + ERA · PLACE strip, Outfit headline, Newsreader
 *   dek, and copper "Read story" action row. Zero harm imagery is ever shown on the front index.
 */
import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Image as ExpoImage } from 'expo-image';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import type { StoryListItemV1 } from '@repo/public-contracts/v1/story';
import {
  EntityMark,
  ExhibitFrame,
  MIN_TOUCH_TARGET,
  NavIcon,
  Receipt,
  Text,
  linesForFontScale,
  radius,
  space,
  useThemeColors,
} from '@/ui';
import { triggerLightImpact } from '@/lib/haptics';
import { storyDisplayImageUrl } from '@/lib/story-image';
import { plainRangeText } from '../record-facts/record-facts';
import { frontSafeCover } from './cover-safety';

export interface FeaturedStoryCardProps {
  readonly story: StoryListItemV1;
  readonly onPress: () => void;
}

type CoverStage = {
  readonly key: string;
  readonly mode: 'primary' | 'fallback' | 'failed';
  readonly loaded: boolean;
};

function FeaturedCoverImage({
  url,
  width,
  alt,
  title,
}: {
  readonly url: string;
  readonly width?: number;
  readonly alt: string;
  readonly title: string;
}) {
  const theme = useThemeColors();
  const displayWidth = width !== undefined ? 400 : 250;
  const primaryUrl = storyDisplayImageUrl(url, displayWidth, width);
  const [stage, setStage] = useState<CoverStage>({
    key: primaryUrl,
    mode: 'primary',
    loaded: false,
  });

  const activeMode = stage.key === primaryUrl ? stage.mode : 'primary';
  const isLoaded = stage.key === primaryUrl ? stage.loaded : false;
  const activeUrl = activeMode === 'primary' ? primaryUrl : url;

  const frameStyle = [
    styles.coverFrame,
    {
      backgroundColor: theme.surfaceRaised,
      borderColor: theme.border,
    },
  ];

  if (activeMode === 'failed') {
    return (
      <View style={frameStyle} testID="image-fallback">
        <EntityMark entityName={title} shape="book" kindLabel="Cover" reason="load-failed" fill />
      </View>
    );
  }

  return (
    <View style={frameStyle}>
      {!isLoaded ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.surfaceRaised }]}
        />
      ) : null}
      <ExpoImage
        source={activeUrl}
        alt={alt}
        accessible
        accessibilityLabel={alt}
        contentFit="cover"
        transition={150}
        style={StyleSheet.absoluteFill}
        onLoad={() => setStage({ key: primaryUrl, mode: activeMode, loaded: true })}
        onError={() => {
          if (activeMode === 'primary' && primaryUrl !== url) {
            setStage({ key: primaryUrl, mode: 'fallback', loaded: false });
          } else {
            setStage({ key: primaryUrl, mode: 'failed', loaded: false });
          }
        }}
      />
    </View>
  );
}

export function FeaturedStoryCard({ story: page, onPress }: FeaturedStoryCardProps) {
  const theme = useThemeColors();
  const { fontScale } = useWindowDimensions();
  const cover = frontSafeCover(page);
  const era = page.eraLabel ? plainRangeText(page.eraLabel) : '';
  const metaSlug = [era, page.placeLabel].filter(Boolean).join(' · ');
  const kickerLabel = page.format === 'chapter' ? 'Featured chapter' : 'Featured story';
  const readLabel = page.format === 'chapter' ? 'Read chapter' : 'Read story';

  function handlePress() {
    triggerLightImpact();
    onPress();
  }

  const editorialBody = (
    <View style={styles.copyColumn}>
      <View style={styles.metaStrip} testID="featured-story-meta">
        {!cover ? (
          <View style={styles.metaPill}>
            <View style={styles.iconSlot}>
              <NavIcon name="story" size={13} color={theme.accent} />
            </View>
            <Text variant="meta" colorRole="accent" style={styles.kicker}>
              {kickerLabel}
            </Text>
          </View>
        ) : null}
        {era ? (
          <View style={styles.metaPill}>
            <View style={styles.iconSlot}>
              <NavIcon name="time" size={13} color={theme.inkMuted} />
            </View>
            <Text
              variant="meta"
              colorRole="inkMuted"
              numberOfLines={linesForFontScale(1, fontScale, 2)}
              style={styles.metaSlug}
            >
              {era}
            </Text>
          </View>
        ) : null}
        {page.placeLabel ? (
          <View style={styles.metaPill}>
            <View style={styles.iconSlot}>
              <NavIcon name="place" size={13} color={theme.inkMuted} />
            </View>
            <Text
              variant="meta"
              colorRole="inkMuted"
              numberOfLines={linesForFontScale(1, fontScale, 2)}
              style={styles.metaSlug}
            >
              {page.placeLabel}
            </Text>
          </View>
        ) : null}
      </View>

      <Text
        variant="headline"
        isHeading
        numberOfLines={linesForFontScale(3, fontScale, 5)}
        testID="featured-story-title"
      >
        {page.title}
      </Text>

      {page.summary ? (
        <Text
          variant="editorial"
          colorRole="inkMuted"
          numberOfLines={linesForFontScale(3, fontScale, 5)}
          testID="featured-story-summary"
        >
          {page.summary}
        </Text>
      ) : null}

      <View style={[styles.ctaRow, { borderTopColor: theme.border }]}>
        <View style={styles.ctaLead}>
          <View style={styles.iconSlot}>
            <NavIcon name="story" size={14} color={theme.accent} />
          </View>
          <Text variant="caption" colorRole="accent" style={styles.ctaText}>
            {readLabel}
          </Text>
        </View>
        <Ionicons
          name="chevron-forward"
          size={15}
          color={theme.accent}
          accessibilityElementsHidden
          importantForAccessibility="no"
        />
      </View>
    </View>
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Featured story: ${page.title}${metaSlug ? `, ${metaSlug}` : ''}`}
      onPress={handlePress}
      android_ripple={{ color: theme.border }}
      style={({ pressed }) => [
        styles.plate,
        {
          backgroundColor: pressed ? theme.surfacePressed : theme.surface,
          borderColor: theme.border,
          borderTopColor: theme.ink,
        },
      ]}
      testID="featured-story-card"
    >
      {cover ? (
        <View style={styles.coverLayout}>
          <ExhibitFrame
            kind="photograph"
            variant="compact"
            receipt={<Receipt source={cover.credit} />}
            testID="featured-story-cover-frame"
          >
            <FeaturedCoverImage
              url={cover.url}
              width={cover.width}
              alt={cover.alt}
              title={page.title}
            />
          </ExhibitFrame>
          {editorialBody}
        </View>
      ) : (
        <View style={styles.textPlateLayout} testID="featured-story-text-plate">
          <View
            style={[styles.accentBar, { backgroundColor: theme.accent }]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            testID="featured-story-accent-bar"
          />
          {editorialBody}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  plate: {
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.none,
    borderWidth: StyleSheet.hairlineWidth,
    borderTopWidth: 2,
    padding: space['4'],
  },
  coverLayout: {
    gap: space['3'],
  },
  coverFrame: {
    width: '100%',
    aspectRatio: 16 / 10,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  textPlateLayout: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: space['3'],
  },
  accentBar: {
    width: 3,
    flexShrink: 0,
  },
  copyColumn: {
    flex: 1,
    gap: space['2'],
  },
  metaStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: space['3'],
    rowGap: space['1'],
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    flexShrink: 1,
  },
  iconSlot: {
    width: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  kicker: {
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  metaSlug: {
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    flexShrink: 1,
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: space['1'],
    paddingTop: space['2'],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  ctaLead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  ctaText: {
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
});
