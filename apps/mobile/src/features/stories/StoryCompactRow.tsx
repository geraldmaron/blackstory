/**
 * Editorial chapter card for the Stories index (docs/ui/DESIGN.md sections 7.3, 9.3).
 *
 * - Front-safe cover present: full-color 16:10 archival cover inside `ExhibitFrame` (compact
 *   crop marks + credit receipt), followed by mono ERA · PLACE, Outfit title, 2-line summary,
 *   and a copper read affordance.
 * - No front-safe cover: dignified typographic archival plate displaying the opening year in
 *   tabular Outfit type beside mono ERA · PLACE, Outfit title, 2-line summary, and read cue.
 *   Never renders harm-adjacent imagery on front surfaces.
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

function StoryCoverImage({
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

/** Extracts the opening 4-digit year from an era label for the typographic archival plate. */
function openingYear(eraLabel: string, indexLabel?: string): string {
  const match = /\b\d{4}\b/.exec(eraLabel);
  if (match) return match[0];
  if (indexLabel) return indexLabel;
  return eraLabel.trim().slice(0, 6) || 'Archive';
}

export function StoryCompactRow({ story: page, onPress, indexLabel }: StoryCompactRowProps) {
  const theme = useThemeColors();
  const { fontScale } = useWindowDimensions();
  const cover = frontSafeCover(page);
  const era = page.eraLabel ? plainRangeText(page.eraLabel) : '';
  const place = page.collection?.positionLabel ?? page.placeLabel;
  const hasMeta = Boolean(indexLabel || era || place);
  const readLabel = page.format === 'chapter' ? 'Read chapter' : 'Read story';
  const kindWord = page.format === 'chapter' ? 'Chapter' : 'Entry';

  function handlePress() {
    triggerLightImpact();
    onPress();
  }

  const copyColumn = (
    <View style={styles.copyColumn}>
      {hasMeta ? (
        <View style={styles.metaStrip} testID={`story-meta-${page.slug}`}>
          {indexLabel ? (
            <Text
              variant="meta"
              colorRole="inkMuted"
              numberOfLines={linesForFontScale(1, fontScale, 2)}
              style={styles.slug}
            >
              {indexLabel}
            </Text>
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
                style={styles.slug}
              >
                {era}
              </Text>
            </View>
          ) : null}
          {place ? (
            <View style={styles.metaPill}>
              <View style={styles.iconSlot}>
                <NavIcon name="place" size={13} color={theme.inkMuted} />
              </View>
              <Text
                variant="meta"
                colorRole="inkMuted"
                numberOfLines={linesForFontScale(1, fontScale, 2)}
                style={styles.slug}
              >
                {place}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
      <Text variant="title" numberOfLines={linesForFontScale(2, fontScale, 4)}>
        {page.title}
      </Text>
      {page.summary ? (
        <Text
          variant="bodySmall"
          colorRole="inkMuted"
          numberOfLines={linesForFontScale(2, fontScale, 4)}
        >
          {page.summary}
        </Text>
      ) : null}
      <View style={styles.footerRow}>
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
      {cover ? (
        <View style={styles.coverCardLayout}>
          <ExhibitFrame
            kind="photograph"
            variant="compact"
            receipt={<Receipt source={cover.credit} />}
            testID={`story-cover-frame-${page.slug}`}
          >
            <StoryCoverImage
              url={cover.url}
              width={cover.width}
              alt={cover.alt}
              title={page.title}
            />
          </ExhibitFrame>
          {copyColumn}
        </View>
      ) : (
        <View style={styles.typographicRow}>
          <View
            style={[
              styles.yearPlate,
              {
                backgroundColor: theme.surfaceRaised,
                borderColor: theme.border,
                borderTopColor: theme.ink,
              },
            ]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            testID={`story-year-plate-${page.slug}`}
          >
            <Text
              variant="title"
              colorRole="ink"
              maxFontSizeMultiplier={1.4}
              numberOfLines={1}
              style={styles.yearNumeral}
            >
              {openingYear(page.eraLabel, indexLabel)}
            </Text>
            <Text
              variant="caption"
              colorRole="inkMuted"
              maxFontSizeMultiplier={1.3}
              numberOfLines={1}
              style={styles.plateKind}
            >
              {kindWord}
            </Text>
          </View>
          {copyColumn}
        </View>
      )}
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
  coverCardLayout: {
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
  typographicRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space['3'],
  },
  yearPlate: {
    minWidth: 76,
    minHeight: 84,
    padding: space['2'],
    borderRadius: radius.none,
    borderWidth: StyleSheet.hairlineWidth,
    borderTopWidth: 2,
    justifyContent: 'space-between',
    flexShrink: 0,
  },
  yearNumeral: {
    fontVariant: ['tabular-nums'],
  },
  plateKind: {
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  copyColumn: {
    flex: 1,
    gap: space['1'],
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
  slug: {
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    flexShrink: 1,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['1'],
    marginTop: space['1'],
  },
  ctaLead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  ctaText: {
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
});
