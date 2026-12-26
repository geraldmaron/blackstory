/**
 * Compact header utility button (replaces the 16-row `More` bottom tab).
 *
 * Opens the native `/utility` sheet housing Memorial (P-01 quiet threshold), Saved & recent,
 * Appearance, Corrections, and Trust/Web handoff. Shows a live copper saved-item count badge.
 */
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { useReaderLibrary } from '@/features/saved';
import { triggerLightImpact } from '@/lib/haptics';

import { NavIcon } from './NavIcon';
import { NightGlassSurface } from './NightGlassSurface';
import { Text } from './Text';
import { MIN_TOUCH_TARGET, nightStage, radius, useThemeColors } from './tokens';

export type UtilityHeaderButtonProps = {
  /** Floating glass surface over the live Night Stage map. */
  readonly overMap?: boolean;
  readonly onPress?: () => void;
  readonly testID?: string;
};

export function UtilityHeaderButton({
  overMap = false,
  onPress,
  testID = 'utility-header-button',
}: UtilityHeaderButtonProps) {
  const theme = useThemeColors();
  const { saved } = useReaderLibrary();
  const savedCount = saved.length;

  const handlePress = () => {
    triggerLightImpact();
    if (onPress) {
      onPress();
      return;
    }
    router.push('/utility' as never);
  };

  const label =
    savedCount > 0
      ? `Library, Memorial, and settings. ${savedCount} saved.`
      : 'Library, Memorial, and settings';

  const icon = (
    <NavIcon
      name="utility"
      size={19}
      color={overMap ? nightStage.paper : theme.ink}
    />
  );

  const badge =
    savedCount > 0 ? (
      <View
        style={[
          styles.badge,
          { backgroundColor: overMap ? nightStage.ember : theme.accentGraphic },
        ]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        testID={`${testID}-badge`}
      >
        <Text
          variant="meta"
          style={[
            styles.badgeText,
            { color: overMap ? nightStage.ink : theme.inverseInk },
          ]}
        >
          {savedCount > 9 ? '9+' : String(savedCount)}
        </Text>
      </View>
    ) : null;

  if (overMap) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={handlePress}
        testID={testID}
        style={({ pressed }) => [styles.wrap, pressed ? styles.pressed : null]}
      >
        <NightGlassSurface radiusKey="full" style={styles.glassCircle}>
          {icon}
        </NightGlassSurface>
        {badge}
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={handlePress}
      testID={testID}
      style={({ pressed }) => [
        styles.surfaceCircle,
        {
          backgroundColor: pressed ? theme.surfacePressed : theme.surface,
          borderColor: theme.border,
        },
      ]}
    >
      {icon}
      {badge}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.85,
  },
  glassCircle: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  surfaceCircle: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 9.5,
    lineHeight: 12,
    fontWeight: '700',
  },
});
