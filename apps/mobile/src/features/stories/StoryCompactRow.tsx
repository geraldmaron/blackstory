/**
 * Compact editorial story row for the Stories index (docs/ui/DESIGN.md sections 7.3, 9.3).
 *
 * - Front-safe cover present: 76x76 rounded archival thumbnail tucked beside compact 11px
 *   metadata, 15px Outfit title, 2-line 12.5px dek, and a subtle read affordance.
 * - No front-safe cover: 44x44 warm tinted editorial icon tile (`book-outline` in accent) with
 *   zero harm-adjacent imagery on front surfaces.
 */
import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Image as ExpoImage } from 'expo-image';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import type { StoryListItemV1 } from '@repo/public-contracts/v1/story';
import { MIN_TOUCH_TARGET, Text, linesForFontScale, radius, space, useThemeColors } from '@/ui';
import { triggerLightImpact } from '@/lib/haptics';
import { storyDisplayImageUrl } from '@/lib/story-image';
import { plainRangeText } from '../record-facts/record-facts';
import { frontSafeCover } from './cover-safety';

export interface StoryCompactRowProps {
  readonly story: StoryListItemV1;
  readonly onPress: () => void;
  readonly showDivider?: boolean;
  readonly indexLabel?: string;
}

type CoverStage = {
  readonly key: string;
  readonly mode: 'primary' | 'fallback' | 'failed';
  readonly loaded: boolean;
};

function StoryCoverThumbnail({
  url,
  width,
  alt,
  slug,
}: {
  readonly url: string;
  readonly width?: number;
  readonly alt: string;
  readonly slug: string;
}) {
  const theme = useThemeColors();
  const displayWidth = 120;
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
    styles.thumbnailFrame,
    {
      backgroundColor: theme.surfaceRaised,
      borderColor: theme.border,
    },
  ];

  if (activeMode === 'failed') {
    return (
      <View
        style={[
          frameStyle,
          {
            backgroundColor: theme.surfaceSunken,
          },
        ]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        testID="image-fallback"
      >
        <Ionicons name="book-outline" size={22} color={theme.accent} />
      </View>
    );
  }

  return (
    <View style={frameStyle} testID={`story-cover-frame-${slug}`}>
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

export function StoryCompactRow({ story: page, onPress, indexLabel }: StoryCompactRowProps) {
  const theme = useThemeColors();
  const { fontScale } = useWindowDimensions();
  const cover = frontSafeCover(page);
  const era = page.eraLabel ? plainRangeText(page.eraLabel) : '';
  const place = page.collection?.positionLabel ?? page.placeLabel;
  const hasMeta = Boolean(indexLabel || era || place);
  const readLabel = page.format === 'chapter' ? 'Read chapter' : 'Read story';

  function handlePress() {
    triggerLightImpact();
    onPress();
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${page.title}${era ? `, ${era}` : ''}${place ? `, ${place}` : ''}`}
      onPress={handlePress}
      android_ripple={{ color: theme.border }}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: pressed ? theme.surfacePressed : theme.surface,
          borderColor: theme.border,
        },
      ]}
      testID={`story-card-${page.slug}`}
    >
      <View style={styles.rowLayout}>
        {cover ? (
          <StoryCoverThumbnail
            url={cover.url}
            width={cover.width}
            alt={cover.alt}
            slug={page.slug}
          />
        ) : (
          <View
            style={[
              styles.iconTile,
              {
                backgroundColor: theme.surfaceSunken,
                borderColor: theme.border,
              },
            ]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            testID={`story-icon-tile-${page.slug}`}
          >
            <Ionicons name="book-outline" size={20} color={theme.accent} />
          </View>
        )}

        <View style={styles.copyColumn}>
          {hasMeta ? (
            <View style={styles.metaStrip} testID={`story-meta-${page.slug}`}>
              {indexLabel ? (
                <Text
                  variant="meta"
                  colorRole="inkMuted"
                  numberOfLines={linesForFontScale(1, fontScale, 2)}
                  style={styles.metaText}
                >
                  {indexLabel}
                </Text>
              ) : null}
              {indexLabel && (era || place) ? (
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
              {era && place ? (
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
              {place ? (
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
                    {place}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}

          <Text
            variant="title"
            numberOfLines={linesForFontScale(2, fontScale, 4)}
            style={styles.title}
          >
            {page.title}
          </Text>

          {page.summary ? (
            <Text
              variant="bodySmall"
              colorRole="inkMuted"
              numberOfLines={linesForFontScale(2, fontScale, 4)}
              style={styles.dek}
            >
              {page.summary}
            </Text>
          ) : null}

          <View style={styles.footerRow}>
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
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.none,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space['3'],
  },
  rowLayout: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space['3'],
  },
  thumbnailFrame: {
    width: 76,
    height: 76,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  iconTile: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  copyColumn: {
    flex: 1,
    gap: space['1'],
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
  metaText: {
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    flexShrink: 1,
  },
  title: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
  },
  dek: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: 2,
  },
  ctaText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
  },
});
