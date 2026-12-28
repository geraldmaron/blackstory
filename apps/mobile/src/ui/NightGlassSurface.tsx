/**
 * Night Glass surface primitive (docs/ui/redesign-2026-12.md §8, P-06 amendment 2026-12-23).
 *
 * Scoped strictly to floating instruments over the live Night Stage map (telemetry pill, decade
 * ribbon, nearby sheet header, floating glass tab bar). Never use on flat-matte reading surfaces
 * (Records, Stories body, Data, Method, Archive list).
 *
 * On iOS 26+ with Liquid Glass available and OS Reduce Transparency off, renders native `GlassView`
 * over an >= 84% obsidian backing (`nightStage.glassFill`) so text contrast stays above WCAG AA/AAA.
 * Automatically falls back to solid matte `nightStage.glassDeep` whenever OS Reduce Transparency
 * is enabled (or `solid` is passed), and falls back cleanly on older iOS, Android, and tests.
 */
import { useEffect, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Platform,
  StyleSheet,
  View,
  type AccessibilityRole,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';

import { nightStage, radius, type RadiusKey } from './tokens';

export type NightGlassSurfaceProps = {
  readonly children: ReactNode;
  readonly radiusKey?: RadiusKey;
  /** Solid matte override (e.g. when Reduce Transparency is active or high-density text). */
  readonly solid?: boolean;
  readonly style?: StyleProp<ViewStyle>;
  readonly accessible?: boolean;
  readonly accessibilityRole?: AccessibilityRole;
  readonly accessibilityLabel?: string;
  readonly testID?: string;
};

function canUseNativeGlass(): boolean {
  if (Platform.OS !== 'ios') return false;
  try {
    return typeof isLiquidGlassAvailable === 'function' && isLiquidGlassAvailable();
  } catch {
    return false;
  }
}

function useReduceTransparency(): boolean {
  const [reduceTransparency, setReduceTransparency] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceTransparencyEnabled?.()
      .then((enabled) => {
        if (mounted) setReduceTransparency(Boolean(enabled));
      })
      .catch(() => {
        /* default: transparency allowed */
      });

    const subscription = AccessibilityInfo.addEventListener?.(
      'reduceTransparencyChanged',
      (enabled) => {
        setReduceTransparency(Boolean(enabled));
      },
    );

    return () => {
      mounted = false;
      subscription?.remove?.();
    };
  }, []);

  return reduceTransparency;
}

export function NightGlassSurface({
  children,
  radiusKey = 'md',
  solid = false,
  style,
  accessible,
  accessibilityRole,
  accessibilityLabel,
  testID,
}: NightGlassSurfaceProps) {
  const reduceTransparency = useReduceTransparency();
  const useSolidMatte = solid || reduceTransparency;
  const cornerRadius = radius[radiusKey];
  const frameStyle: ViewStyle = {
    borderRadius: cornerRadius,
    borderColor: nightStage.glassRim,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  };
  const a11yProps = {
    ...(accessible !== undefined ? { accessible } : {}),
    ...(accessibilityRole !== undefined ? { accessibilityRole } : {}),
    ...(accessibilityLabel !== undefined ? { accessibilityLabel } : {}),
  };

  if (!useSolidMatte && canUseNativeGlass()) {
    return (
      <GlassView
        glassEffectStyle="regular"
        tintColor={nightStage.glassFill}
        style={[frameStyle, { backgroundColor: nightStage.glassFill }, style]}
        testID={testID}
        {...a11yProps}
      >
        {children}
      </GlassView>
    );
  }

  return (
    <View
      style={[
        frameStyle,
        { backgroundColor: useSolidMatte ? nightStage.glassDeep : nightStage.glassFill },
        style,
      ]}
      testID={testID}
      {...a11yProps}
    >
      {children}
    </View>
  );
}
