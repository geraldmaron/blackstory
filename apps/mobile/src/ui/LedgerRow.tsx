/**
 * Ledger index row for search / archive listings: optional mono index, KIND ·
 * PLACE slug, 13 Inter Medium title, serif one-liner. Hairline divider — not a card stack.
 */
import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type GestureResponderEvent,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Text } from './Text';
import { Divider } from './Divider';
import { linesForFontScale } from './large-type';
import { MIN_TOUCH_TARGET, space, useTextScaleValue, useThemeColors } from './tokens';

const MIN_ROW_HEIGHT = MIN_TOUCH_TARGET;

export type LedgerRowProps = {
  readonly title: string;
  /** Mono KIND · PLACE (or similar) slug above the title. */
  readonly slug?: string;
  /** Serif / body one-liner under the title. */
  readonly summary?: string;
  /** Optional leading mono index (01, 02…). */
  readonly indexLabel?: string;
  readonly leading?: ReactNode;
  readonly trailing?: ReactNode;
  readonly onPress?: (event: GestureResponderEvent) => void;
  readonly accessibilityLabel?: string;
  /** Spoken after the label, e.g. that the row leaves the app for the browser. */
  readonly accessibilityHint?: string;
  readonly showDivider?: boolean;
  readonly showChevron?: boolean;
  /** Secondary trailing action (e.g. Show on map). */
  readonly secondaryAction?: ReactNode;
  /** Compact density for grouped collection/navigation menus. */
  readonly density?: 'default' | 'compact';
};

export function LedgerRow({
  title,
  slug,
  summary,
  indexLabel,
  leading,
  trailing,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  showDivider = true,
  showChevron = false,
  secondaryAction,
  density = 'default',
}: LedgerRowProps) {
  const theme = useThemeColors();
  const compact = density === 'compact';
  // Clamps grow with both OS Dynamic Type and in-app TextScaleProvider; see `large-type.ts`.
  const { fontScale } = useWindowDimensions();
  const textScale = useTextScaleValue();
  const effectiveScale = fontScale * textScale;
  const label =
    accessibilityLabel ??
    [title, slug, summary].filter((part) => typeof part === 'string' && part.length > 0).join('. ');

  const trailingContent =
    trailing ??
    (showChevron && onPress ? (
      <Ionicons
        name="chevron-forward"
        size={compact ? 15 : 18}
        color={theme.inkMuted}
        accessibilityElementsHidden
      />
    ) : null);

  const content = (
    <View style={[styles.row, compact ? styles.rowCompact : null]}>
      {indexLabel ? (
        <Text variant="meta" colorRole="inkSubtle" style={styles.index}>
          {indexLabel}
        </Text>
      ) : null}
      {leading ? (
        <View style={[styles.leading, compact ? styles.leadingCompact : null]}>{leading}</View>
      ) : null}
      <View style={[styles.textColumn, compact ? styles.textColumnCompact : null]}>
        {slug ? (
          <Text
            variant="meta"
            colorRole="inkMuted"
            numberOfLines={linesForFontScale(1, effectiveScale)}
          >
            {slug}
          </Text>
        ) : null}
        <Text
          variant={compact ? 'bodySmall' : 'bodyEmphasis'}
          style={compact ? styles.compactTitle : undefined}
          numberOfLines={linesForFontScale(2, effectiveScale, 4)}
        >
          {title}
        </Text>
        {summary ? (
          // `caption`, not `editorial`. A row's supporting line was set in Newsreader at 17/27
          // under a 13/18 sans title — larger than the title it supports, in a different family,
          // so the hierarchy read backwards on every screen that uses this row. The editorial
          // serif is the reading register: it belongs to a Story's body, not to a navigation
          // row's gloss.
          <Text
            variant="caption"
            colorRole="inkMuted"
            numberOfLines={linesForFontScale(compact ? 1 : 2, effectiveScale, 4)}
          >
            {summary}
          </Text>
        ) : null}
        {secondaryAction ? <View style={styles.secondary}>{secondaryAction}</View> : null}
      </View>
      {trailingContent ? (
        <View style={[styles.trailing, compact ? styles.trailingCompact : null]}>
          {trailingContent}
        </View>
      ) : null}
    </View>
  );

  return (
    <View>
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          {...(accessibilityHint ? { accessibilityHint } : {})}
          onPress={onPress}
          android_ripple={{ color: theme.border }}
          style={({ pressed }) => [
            styles.pressable,
            compact ? styles.pressableCompact : null,
            // Press steps down the Archive Paper ladder (surface → surfacePressed).
            { backgroundColor: pressed ? theme.surfacePressed : 'transparent' },
          ]}
        >
          {content}
        </Pressable>
      ) : (
        <View
          accessibilityLabel={label}
          style={[styles.pressable, compact ? styles.pressableCompact : null]}
        >
          {content}
        </View>
      )}
      {showDivider ? <Divider /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pressable: {
    minHeight: MIN_ROW_HEIGHT,
    justifyContent: 'center',
    paddingHorizontal: space['3'],
    paddingVertical: space['2'],
  },
  pressableCompact: {
    paddingVertical: space['2'],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space['2'],
  },
  rowCompact: {
    alignItems: 'center',
    gap: space['2'],
  },
  leadingCompact: {
    paddingTop: 0,
  },
  textColumnCompact: {
    gap: 1,
  },
  compactTitle: {
    fontWeight: '600',
  },
  trailingCompact: {
    paddingTop: 0,
  },
  index: {
    minWidth: 28,
    paddingTop: 2,
  },
  leading: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 2,
  },
  textColumn: {
    flex: 1,
    gap: 2,
  },
  secondary: {
    marginTop: space['1'],
  },
  trailing: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 2,
  },
});
