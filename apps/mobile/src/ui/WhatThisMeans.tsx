/**
 * Plain-language expandable disclosure ("What this means") for mobile reading and reference
 * screens. Flat matte surface, hairline border, haptic feedback, Reduce Motion aware, and backed
 * by `@repo/public-contracts/plain-meaning` so web and iOS share one copy source.
 */
import { useState } from 'react';
import { LayoutAnimation, Platform, Pressable, StyleSheet, UIManager, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { getPlainMeaning, type PlainMeaningKey } from '@repo/public-contracts/plain-meaning';

import { triggerSelectionHaptic } from '@/lib/haptics';
import { Text } from './Text';
import { MIN_TOUCH_TARGET, duration, radius, space, useThemeColors } from './tokens';
import { useReduceMotion } from './useReduceMotion';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const DISCLOSURE_ANIMATION = {
  duration: duration.durationBase,
  update: {
    type: LayoutAnimation.Types.easeInEaseOut,
    property: LayoutAnimation.Properties.opacity,
  },
  create: {
    type: LayoutAnimation.Types.easeInEaseOut,
    property: LayoutAnimation.Properties.opacity,
  },
  delete: {
    type: LayoutAnimation.Types.easeInEaseOut,
    property: LayoutAnimation.Properties.opacity,
  },
};

export type WhatThisMeansProps = {
  readonly meaningKey?: PlainMeaningKey;
  readonly triggerLabel?: string;
  readonly summary?: string;
  readonly bullets?: readonly string[];
  readonly learnMoreHref?: string;
  readonly learnMoreLabel?: string;
  readonly defaultOpen?: boolean;
  readonly testID?: string;
};

export function WhatThisMeans({
  meaningKey,
  triggerLabel,
  summary,
  bullets,
  learnMoreHref,
  learnMoreLabel,
  defaultOpen = false,
  testID,
}: WhatThisMeansProps) {
  const [expanded, setExpanded] = useState(defaultOpen);
  const theme = useThemeColors();
  const reduceMotion = useReduceMotion();

  const preset = meaningKey ? getPlainMeaning(meaningKey) : undefined;
  const resolvedTrigger = triggerLabel ?? preset?.triggerLabel ?? 'What this means';
  const resolvedSummary = summary ?? preset?.summary ?? '';
  const resolvedBullets = bullets ?? preset?.bullets ?? [];
  const resolvedHref = learnMoreHref ?? preset?.learnMoreHref;
  const resolvedMoreLabel = learnMoreLabel ?? preset?.learnMoreLabel;

  if (!resolvedSummary && resolvedBullets.length === 0) return null;

  function handleToggle() {
    triggerSelectionHaptic();
    if (!reduceMotion) {
      LayoutAnimation.configureNext(DISCLOSURE_ANIMATION);
    }
    setExpanded((prev) => !prev);
  }

  return (
    <View
      testID={testID ?? (meaningKey ? `what-this-means-${meaningKey}` : 'what-this-means')}
      style={[
        styles.container,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
        },
      ]}
    >
      <Pressable
        onPress={handleToggle}
        accessibilityRole="button"
        accessibilityLabel={resolvedTrigger}
        accessibilityState={{ expanded }}
        style={({ pressed }) => [styles.trigger, pressed && { opacity: 0.72 }]}
      >
        <View style={styles.triggerLeft}>
          <Ionicons name="information-circle-outline" size={16} color={theme.inkMuted} />
          <Text variant="caption" colorRole="ink" style={styles.triggerText}>
            {resolvedTrigger}
          </Text>
        </View>
        <Ionicons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={16}
          color={theme.inkMuted}
        />
      </Pressable>

      {expanded ? (
        <View style={[styles.body, { borderTopColor: theme.border }]}>
          {resolvedSummary ? (
            <Text variant="bodySmall" colorRole="ink">
              {resolvedSummary}
            </Text>
          ) : null}

          {resolvedBullets.length > 0 ? (
            <View style={styles.bulletList}>
              {resolvedBullets.map((item) => (
                <View key={item} style={styles.bulletRow}>
                  <Text variant="bodySmall" colorRole="inkMuted" style={styles.bulletDot}>
                    •
                  </Text>
                  <Text variant="bodySmall" colorRole="inkMuted" style={styles.bulletText}>
                    {item}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          {resolvedHref && resolvedMoreLabel ? (
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                router.push(resolvedHref as never);
              }}
              accessibilityRole="link"
              accessibilityLabel={resolvedMoreLabel}
              style={({ pressed }) => [styles.learnMore, pressed && { opacity: 0.7 }]}
            >
              <Text variant="caption" colorRole="accent" style={styles.learnMoreText}>
                {resolvedMoreLabel}
              </Text>
              <Ionicons name="arrow-forward" size={14} color={theme.accent} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  trigger: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    paddingVertical: space['2'],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  triggerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
    flex: 1,
  },
  triggerText: {
    fontWeight: '600',
  },
  body: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space['3'],
    paddingVertical: space['3'],
    gap: space['2'],
  },
  bulletList: {
    gap: space['1'],
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space['2'],
  },
  bulletDot: {
    lineHeight: 20,
  },
  bulletText: {
    flex: 1,
  },
  learnMore: {
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    alignSelf: 'flex-start',
  },
  learnMoreText: {
    fontWeight: '600',
  },
});
