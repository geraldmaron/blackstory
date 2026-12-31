/**
 * Quiet, single-line "saved copy" status strip (`docs/decisions-carryover.md`, threat-model T7:
 * never silently presents stale data as current). Replaces the bulky amber alert box with a
 * compact ~36pt hairline row showing the honest UTC timestamp immediately at rest; tapping reveals
 * the full freshness note.
 */
import { useState } from 'react';
import { LayoutAnimation, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { triggerSelectionHaptic } from '@/lib/haptics';
import {
  MIN_TOUCH_TARGET,
  Text,
  duration,
  space,
  useAnnounceOnMount,
  useReduceMotion,
  useStatusColors,
  useThemeColors,
} from '@/ui';
import { cachedBannerTitle } from '../copy';
import { formatFetchedAt } from '../format';

export type OfflineBannerProps = {
  readonly fetchedAt: number;
};

export function OfflineBanner({ fetchedAt }: OfflineBannerProps) {
  const [expanded, setExpanded] = useState(false);
  const theme = useThemeColors();
  const status = useStatusColors();
  const reduceMotion = useReduceMotion();
  const stamp = formatFetchedAt(fetchedAt);
  const title = cachedBannerTitle();
  const note = `Last updated ${stamp}. Some details may have changed since.`;

  useAnnounceOnMount(`${title}. ${note}`);

  function handleToggle() {
    triggerSelectionHaptic();
    if (!reduceMotion) {
      LayoutAnimation.configureNext({
        duration: duration.durationFast,
        update: { type: LayoutAnimation.Types.easeInEaseOut },
      });
    }
    setExpanded((prev) => !prev);
  }

  return (
    <View
      testID="offline-banner"
      style={[
        styles.wrap,
        {
          backgroundColor: theme.surfaceSunken,
          borderLeftColor: status.warning.border,
          borderBottomColor: theme.border,
        },
      ]}
    >
      <Pressable
        onPress={handleToggle}
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${note}`}
        accessibilityState={{ expanded }}
        style={({ pressed }) => [styles.row, pressed ? { opacity: 0.72 } : null]}
      >
        <Ionicons
          name="archive-outline"
          size={14}
          color={status.warning.border}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
        <Text variant="caption" colorRole="ink" style={styles.copy}>
          <Text variant="caption" style={styles.title}>
            Saved copy
          </Text>
          <Text variant="caption" colorRole="inkMuted" style={styles.stamp}>
            {` · ${stamp}`}
          </Text>
        </Text>
        <Ionicons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={14}
          color={theme.inkMuted}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      </Pressable>
      {expanded ? (
        <View style={[styles.detail, { borderTopColor: theme.border }]}>
          <Text variant="caption" colorRole="inkMuted" style={styles.detailText}>
            {note}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderLeftWidth: 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  row: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    paddingVertical: space['2'],
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  copy: {
    flex: 1,
  },
  title: {
    fontWeight: '600',
  },
  stamp: {
    fontVariant: ['tabular-nums'],
  },
  detail: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space['3'],
    paddingVertical: space['2'],
  },
  detailText: {
    lineHeight: 18,
  },
});
