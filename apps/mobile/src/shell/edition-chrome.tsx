/**
 * Edition shell chrome — tab bar, stack headers, and shared navigation styling.
 * Single source for v6 mobile shell tokens; tab and stack layouts consume these
 * hooks instead of Expo defaults with an ad-hoc tint.
 */
import { useContext, type ReactNode } from 'react';
import { Platform, StyleSheet, Text, type ColorValue } from 'react-native';
import {
  BottomTabBarHeightContext,
  type BottomTabNavigationOptions,
} from 'expo-router/build/react-navigation/bottom-tabs';
import type { NativeStackNavigationOptions } from 'expo-router/build/react-navigation/native-stack';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NavIcon, type NavIconName } from '@/ui/NavIcon';
import { resolveFontFamily } from '@/ui/fonts';
import { CHROME_MAX_FONT_SCALE, space, typeScale, useThemeColors, useThemeName } from '@/ui/tokens';

const TAB_LABEL_SIZE = typeScale.caption.size;
const STACK_TITLE_SIZE = typeScale.bodyEmphasis.size;
/** Native iOS tab bar icon size (22pt SF Symbols in a 28dp optical box). */
export const EDITION_TAB_ICON_SIZE = 22;

/**
 * Tab label capped at the chrome scale, like every other piece of chrome: the bar has a fixed
 * height. Android only. On iOS the navigator already turns label scaling off and gives each tab
 * item the Large Content Viewer title instead, which is what a system tab bar does.
 */
export function EditionTabLabel({
  color,
  position,
  children,
}: {
  readonly color: ColorValue;
  readonly position: 'below-icon' | 'beside-icon';
  readonly children: string;
}) {
  return (
    <Text
      numberOfLines={1}
      maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
      style={[
        styles.tabLabel,
        // The navigator's own beside-icon margins, which a custom label does not inherit.
        position === 'beside-icon' ? styles.tabLabelBeside : null,
        { color },
      ]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  tabLabel: {
    fontFamily: resolveFontFamily('uiBody', '500'),
    fontSize: TAB_LABEL_SIZE,
    fontWeight: '500',
    letterSpacing: 0.15,
    marginTop: 2,
    textAlign: 'center',
  },
  tabLabelBeside: {
    marginStart: 5,
    marginEnd: 12,
  },
});

/** Bottom tab bar options: matte Surface plate, crisp hairline top border, copper active tint. */
export function useEditionTabBarOptions(): BottomTabNavigationOptions {
  const theme = useThemeColors();

  return {
    headerShown: false,
    tabBarHideOnKeyboard: true,
    tabBarActiveTintColor: theme.accent,
    tabBarInactiveTintColor: theme.inkMuted,
    tabBarStyle: {
      backgroundColor: theme.surface,
      borderTopColor: theme.border,
      borderTopWidth: StyleSheet.hairlineWidth,
      paddingTop: space['1'],
      ...(Platform.OS === 'android' ? { elevation: 0 } : {}),
      shadowOpacity: 0,
    },
    tabBarLabelStyle: styles.tabLabel,
    ...(Platform.OS === 'android' ? { tabBarLabel: EditionTabLabel } : {}),
  };
}

/** Stack push/modal headers: canvas fill, ink titles, readable paper/copper back/actions. */
export function useEditionStackScreenOptions(): NativeStackNavigationOptions {
  const theme = useThemeColors();
  const themeName = useThemeName();

  return {
    headerLargeTitle: false,
    headerShadowVisible: false,
    headerBackButtonDisplayMode: 'minimal',
    headerStyle: { backgroundColor: theme.canvas },
    headerTintColor: themeName === 'dark' ? theme.ink : theme.accent,
    headerTitleStyle: {
      color: theme.ink,
      fontFamily: resolveFontFamily('uiBody', '600'),
      fontSize: STACK_TITLE_SIZE,
    },
    contentStyle: { backgroundColor: theme.canvas },
  };
}

export type EditionTabIconProps = {
  readonly name: NavIconName;
  readonly focused: boolean;
  readonly size?: number;
};

/** Tab bar icon slot: 22pt SF Symbol on iOS, copper when selected, inkMuted when idle. */
export function EditionTabIcon({
  name,
  focused,
  size = EDITION_TAB_ICON_SIZE,
}: EditionTabIconProps) {
  return <NavIcon name={name} size={size} selected={focused} />;
}

export type EditionTabIconRenderer = (props: { focused: boolean; size: number }) => ReactNode;

/**
 * Fallback tab icon row height excluding safe area (Expo default) when the
 * caller is outside a bottom-tab screen and `useBottomTabBarHeight` is unavailable.
 */
export const EDITION_TAB_BAR_BODY = 49;

/**
 * Bottom inset for sheets that must clear the edition tab bar.
 * Prefers the measured height from `BottomTabBarHeightContext` (same source as
 * `useBottomTabBarHeight`) when inside a tab screen; otherwise falls back to
 * body height + safe-area bottom.
 */
export function useEditionTabBarInset(): number {
  const insets = useSafeAreaInsets();
  const measuredTabBarHeight = useContext(BottomTabBarHeightContext);
  if (typeof measuredTabBarHeight === 'number') {
    return measuredTabBarHeight;
  }
  return EDITION_TAB_BAR_BODY + insets.bottom;
}

/** Factory for Expo Router `tabBarIcon` slots. */
export function editionTabIcon(name: NavIconName): EditionTabIconRenderer {
  function EditionTabIconSlot({ focused }: { focused: boolean; size: number }) {
    return <EditionTabIcon name={name} focused={focused} size={EDITION_TAB_ICON_SIZE} />;
  }
  EditionTabIconSlot.displayName = `EditionTabIcon(${name})`;
  return EditionTabIconSlot;
}
