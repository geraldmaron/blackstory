/**
 * Horizontal shelf of bundled 3D patent and spatial exhibits.
 * Flat-matte archival plates with 2px ink top rules, 16:9 orthographic vitrine plates framed
 * on Black Ink (`brandCore.ebonyInk`) inside compact crop marks, and copper CTAs.
 */
import { Ionicons } from '@expo/vector-icons';
import { Image as ExpoImage } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { triggerLightImpact } from '@/lib/haptics';
import {
  ExhibitFrame,
  LedgerSectionLabel,
  MIN_TOUCH_TARGET,
  SectionActionPill,
  Text,
  brandCore,
  radius,
  space,
  useThemeColors,
} from '@/ui';

import { FEATURED_EXHIBITS } from './catalog';

export type FeaturedExhibitsShelfProps = {
  readonly onOpenExhibit?: (entityId: string) => void;
  readonly onOpenAll?: () => void;
  readonly compact?: boolean;
};

export function FeaturedExhibitsShelf({
  onOpenExhibit,
  onOpenAll,
  compact = false,
}: FeaturedExhibitsShelfProps) {
  const theme = useThemeColors();

  function handleOpenExhibit(entityId: string) {
    triggerLightImpact();
    if (onOpenExhibit) {
      onOpenExhibit(entityId);
      return;
    }
    router.push(`/entity/${entityId}`);
  }

  function handleOpenAll() {
    triggerLightImpact();
    if (onOpenAll) {
      onOpenAll();
      return;
    }
    router.push('/exhibits');
  }

  return (
    <View style={styles.section} testID="featured-exhibits-shelf">
      <View style={styles.headerRow}>
        <View style={styles.headerLabel}>
          <LedgerSectionLabel>Inventions & Models</LedgerSectionLabel>
        </View>
        <SectionActionPill
          icon="artifact"
          label="See all"
          accessibilityLabel="See all inventions and models"
          accessibilityHint="Opens the interactive inventions and models gallery"
          onPress={handleOpenAll}
          testID="featured-exhibits-see-all"
        />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.rail}
      >
        {FEATURED_EXHIBITS.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={`${item.title}. ${item.kicker}. ${item.hook}`}
            accessibilityHint="Opens the sourced record and interactive exhibit"
            testID={`featured-exhibit-card-${item.id}`}
            onPress={() => handleOpenExhibit(item.entityId)}
            android_ripple={{ color: theme.border }}
            style={({ pressed }) => [
              styles.card,
              compact ? styles.cardCompact : styles.cardDefault,
              {
                backgroundColor: pressed ? theme.surfacePressed : theme.surface,
                borderColor: theme.border,
                borderTopColor: theme.ink,
              },
            ]}
          >
            <View style={styles.mediaInset}>
              <ExhibitFrame
                kind="figure"
                variant="compact"
                ground="ink"
                testID={`featured-exhibit-frame-${item.id}`}
              >
                <View style={styles.vitrine} testID={`featured-exhibit-vitrine-${item.id}`}>
                  <ExpoImage
                    source={item.previewImage}
                    alt={item.title}
                    accessible
                    accessibilityLabel={item.title}
                    contentFit="contain"
                    transition={150}
                    style={StyleSheet.absoluteFill}
                  />
                </View>
              </ExhibitFrame>
            </View>
            <View style={[styles.body, compact ? styles.bodyCompact : styles.bodyDefault]}>
              <Text variant="meta" colorRole="inkMuted" numberOfLines={1} style={styles.kicker}>
                {item.kicker}
              </Text>
              <Text variant="bodyEmphasis" numberOfLines={2} style={styles.cardTitle}>
                {item.title}
              </Text>
              <Text
                variant="bodySmall"
                colorRole="inkMuted"
                numberOfLines={2}
                style={styles.cardHook}
              >
                {item.hook}
              </Text>
              <View style={[styles.ctaRow, { borderTopColor: theme.border }]}>
                <Text variant="caption" colorRole="accent" style={styles.ctaText}>
                  {item.hasAnimation ? 'Watch & inspect' : 'Open exhibit'}
                </Text>
                <Ionicons
                  name="arrow-forward"
                  size={14}
                  color={theme.accent}
                  accessibilityElementsHidden
                  importantForAccessibility="no"
                />
              </View>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: space['2'],
  },
  headerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  headerLabel: {
    flex: 1,
    minWidth: 140,
  },
  rail: {
    gap: space['3'],
    paddingVertical: space['1'],
  },
  card: {
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.none,
    borderWidth: StyleSheet.hairlineWidth,
    borderTopWidth: 2,
    overflow: 'hidden',
  },
  cardDefault: {
    width: 236,
  },
  cardCompact: {
    width: 214,
  },
  mediaInset: {
    paddingTop: space['2'],
    paddingHorizontal: space['2'],
  },
  vitrine: {
    width: '100%',
    aspectRatio: 16 / 10,
    backgroundColor: brandCore.ebonyInk,
    overflow: 'hidden',
  },
  body: {
    flex: 1,
    justifyContent: 'space-between',
  },
  bodyDefault: {
    padding: space['3'],
    gap: space['1'],
  },
  bodyCompact: {
    padding: space['3'],
    gap: space['1'],
  },
  kicker: {
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  cardTitle: {
    fontSize: 14,
    lineHeight: 19,
  },
  cardHook: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: space['1'],
    paddingTop: space['2'],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  ctaText: {
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
});
