/**
 * Compact flat-matte hairline pill button for section header actions (`Library`, `All stories`,
 * `See all`) so header actions read as deliberate controls rather than bare text links.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { NavIcon, type NavIconName } from './NavIcon';
import { Text } from './Text';
import { CHROME_MAX_FONT_SCALE, MIN_TOUCH_TARGET, radius, space, useThemeColors } from './tokens';

const PILL_MIN_HEIGHT = 30;
const PILL_HIT_SLOP = Math.max(0, Math.ceil((MIN_TOUCH_TARGET - PILL_MIN_HEIGHT) / 2));

export type SectionActionPillProps = {
  readonly label: string;
  readonly icon?: NavIconName;
  readonly onPress: () => void;
  readonly accessibilityLabel?: string;
  readonly accessibilityHint?: string;
  readonly testID?: string;
};

export function SectionActionPill({
  label,
  icon,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  testID,
}: SectionActionPillProps) {
  const theme = useThemeColors();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      hitSlop={PILL_HIT_SLOP}
      onPress={onPress}
      android_ripple={{ color: theme.surfacePressed }}
      testID={testID}
      style={({ pressed }) => [
        styles.pill,
        {
          borderColor: theme.borderControl,
          backgroundColor: pressed ? theme.surfacePressed : theme.surface,
        },
      ]}
    >
      {icon ? (
        <View
          style={styles.iconSlot}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <NavIcon name={icon} size={13} color={theme.accent} />
        </View>
      ) : null}
      <Text
        variant="caption"
        colorRole="ink"
        numberOfLines={1}
        maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
      >
        {label}
      </Text>
      <Ionicons
        name="chevron-forward"
        size={12}
        color={theme.inkMuted}
        accessibilityElementsHidden
        importantForAccessibility="no"
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: PILL_MIN_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    borderRadius: radius.full,
    borderWidth: 1,
    paddingHorizontal: space['2'],
    paddingVertical: space['1'],
    gap: space['1'],
  },
  iconSlot: {
    width: 14,
    height: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
