/**
 * Calm archival inline notice (mirrors web `.ds-notice`): a 2dp left accent rule signals tone,
 * the cue word/title stays in high-contrast ink, and body copy stays muted — never a loud filled
 * alert box that steals the viewport. Errors and disputes retain assertive live-region semantics
 * and VoiceOver mount announcements via `useAnnounceOnMount`.
 */
import { forwardRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { useReduceMotion } from '@/features/explore/useReduceMotion';

import { Text } from './Text';
import { duration, space, useStatusColors, useThemeColors, type StatusName } from './tokens';
import { useAnnounceOnMount } from './useAnnounceOnMount';

export type NoticeTone = StatusName | 'info';

export type NoticeProps = {
  tone: NoticeTone;
  title: string;
  description?: string;
  /** Tighter spacing for compact inline status strips. */
  compact?: boolean;
};

export const Notice = forwardRef<View, NoticeProps>(function Notice(
  { tone, title, description, compact = false },
  ref,
) {
  const status = useStatusColors();
  const theme = useThemeColors();
  const reduceMotion = useReduceMotion();
  const accentColor = tone === 'info' ? theme.borderControl : status[tone].border;
  const isUrgent = tone === 'error' || tone === 'dispute';

  useAnnounceOnMount(`${title}${description ? `. ${description}` : ''}`);

  return (
    <Animated.View
      ref={ref}
      entering={reduceMotion ? undefined : FadeIn.duration(duration.durationFast)}
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion={isUrgent ? 'assertive' : 'polite'}
      style={[compact ? styles.compact : styles.base, { borderLeftColor: accentColor }]}
    >
      <Text
        variant={compact ? 'caption' : 'bodySmall'}
        colorRole="ink"
        style={compact ? styles.compactTitle : styles.baseTitle}
      >
        {title}
      </Text>
      {description ? (
        <Text
          variant="caption"
          colorRole="inkMuted"
          style={compact ? styles.compactDescription : styles.baseDescription}
        >
          {description}
        </Text>
      ) : null}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  base: {
    borderLeftWidth: 2,
    paddingLeft: space['3'],
    paddingRight: space['1'],
    paddingVertical: space['1'],
    gap: 2,
  },
  compact: {
    borderLeftWidth: 2,
    paddingLeft: space['3'],
    paddingRight: space['1'],
    paddingVertical: 2,
    gap: 2,
  },
  baseTitle: {
    fontWeight: '600',
    lineHeight: 20,
  },
  compactTitle: {
    fontWeight: '600',
    lineHeight: 18,
  },
  baseDescription: {
    lineHeight: 18,
  },
  compactDescription: {
    lineHeight: 17,
  },
});
