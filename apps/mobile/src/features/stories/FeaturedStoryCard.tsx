/**
 * Featured story plate for the Stories tab home (docs/ui/DESIGN.md sections 7.3, 9.3).
 *
 * Renders on a flat-matte archival surface plate with a 2px ink top rule:
 * - Front-safe cover present: crisp 168pt horizontal cover frame across the top of the card with a
 *   1px bottom hairline, followed by a tidy metadata kicker line, 18px Outfit headline, 2-line
 *   Newsreader dek, and a compact copper read pill. Full image credits belong inside the reader.
 * - No front-safe cover: authoritative text-led editorial broadsheet plate with a 3px copper
 *   vertical accent bar. Zero harm imagery is ever shown on the front index.
 */
import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Image as ExpoImage } from 'expo-image';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import type { StoryListItemV1 } from '@repo/public-contracts/v1/story';
import {
  EntityMark,
  MIN_TOUCH_TARGET,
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
      borderBottomColor: theme.border,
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
    <View style={frameStyle} testID="featured-story-cover-frame">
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
          <Text variant="meta" colorRole="accent" style={styles.kickerText}>
            {kickerLabel}
          </Text>
        ) : null}
        {!cover && (era || page.placeLabel) ? (
          <Text
            variant="meta"
            colorRole="inkMuted"
            style={styles.metaText}
            accessibilityElementsHidden
            importantForAccessibility="no"
          >
            ·
          </Text>
        ) : null}
        {era ? (
          <View style={styles.metaItem}>
            <Ionicons
              name="calendar-outline"
              size={12}
              color={theme.inkMuted}
              accessibilityElementsHidden
              importantForAccessibility="no"
            />
            <Text
              variant="meta"
              colorRole="inkMuted"
              numberOfLines={linesForFontScale(1, fontScale, 2)}
              style={styles.metaText}
            >
              {era}
            </Text>
          </View>
        ) : null}
        {era && page.placeLabel ? (
          <Text
            variant="meta"
            colorRole="inkMuted"
            style={styles.metaText}
            accessibilityElementsHidden
            importantForAccessibility="no"
          >
            ·
          </Text>
        ) : null}
        {page.placeLabel ? (
          <View style={styles.metaItem}>
            <Ionicons
              name="location-outline"
              size={12}
              color={theme.inkMuted}
              accessibilityElementsHidden
              importantForAccessibility="no"
            />
            <Text
              variant="meta"
              colorRole="inkMuted"
              numberOfLines={linesForFontScale(1, fontScale, 2)}
              style={styles.metaText}
            >
              {page.placeLabel}
            </Text>
          </View>
        ) : null}
      </View>

      <Text
        variant="headline"
        isHeading
        numberOfLines={linesForFontScale(2, fontScale, 4)}
        style={styles.headline}
        testID="featured-story-title"
      >
        {page.title}
      </Text>

      {page.summary ? (
        <Text
          variant="editorial"
          colorRole="inkMuted"
          numberOfLines={linesForFontScale(2, fontScale, 4)}
          style={styles.dek}
          testID="featured-story-summary"
        >
          {page.summary}
        </Text>
      ) : null}

      <View style={[styles.ctaRow, { borderTopColor: theme.border }]}>
        <View
          style={[
            styles.ctaPill,
            {
              backgroundColor: theme.surfaceSunken,
              borderColor: theme.border,
            },
          ]}
        >
          <Text variant="caption" colorRole="accent" style={styles.ctaText}>
            {readLabel}
          </Text>
          <Ionicons
            name="chevron-forward"
            size={13}
            color={theme.accent}
            accessibilityElementsHidden
            importantForAccessibility="no"
          />
        </View>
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
        <View>
          <FeaturedCoverImage
            url={cover.url}
            width={cover.width}
            alt={cover.alt}
            title={page.title}
          />
          <View style={styles.coverBody}>{editorialBody}</View>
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
    overflow: 'hidden',
  },
  coverFrame: {
    width: '100%',
    height: 168,
    borderBottomWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  coverBody: {
    padding: 14,
  },
  textPlateLayout: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: space['3'],
    padding: 14,
  },
  accentBar: {
    width: 3,
    flexShrink: 0,
  },
  copyColumn: {
    flex: 1,
    gap: 6,
  },
  metaStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 6,
    rowGap: space['1'],
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    flexShrink: 1,
  },
  kickerText: {
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  metaText: {
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    flexShrink: 1,
  },
  headline: {
    fontSize: 18,
    lineHeight: 23,
    fontWeight: '700',
  },
  dek: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: space['1'],
    paddingTop: space['2'],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  ctaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    paddingHorizontal: space['3'],
    paddingVertical: 5,
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
  },
  ctaText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
});
