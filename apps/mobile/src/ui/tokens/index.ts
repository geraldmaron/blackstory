/**
 * Hand-written barrel + theme resolution over the generated brand tokens.
 * This file is NOT generated — it is safe to edit. The generated/*.ts files
 * it re-exports are not (see their headers).
 *
 * Theme resolution follows the web bootstrap: explicit OS light/dark when
 * available; Archive Paper (light) when the scheme is null or unspecified.
 */
import { Platform, useColorScheme, type ViewStyle } from 'react-native';
import {
  brandCore,
  confidenceColors,
  mapColors,
  nightStage,
  statusColors,
  themeColors,
  type ConfidenceLevel,
  type StatusName,
  type ThemeName,
  type ThemeRole,
} from './generated/colors.generated';
import { radius, type RadiusKey } from './generated/radius.generated';
import { space, type SpaceKey } from './generated/spacing.generated';
import { duration, easingStandardBezier, easingStandardCss } from './generated/motion.generated';
import {
  fontFamilies,
  typeScale,
  type FontFamilyRole,
  type TypeScaleRole,
} from './generated/typography.generated';
import { logoConstraints } from './generated/logo.generated';
import { getFloatShadowStyle } from './elevation';
import {
  resolveThemeName,
  ThemePreferenceProvider,
  useThemePreference,
  useThemePreferenceContext,
  type ThemePreference,
} from './theme-preference';
import {
  DEFAULT_TEXT_SCALE,
  TEXT_SCALE_STEPS,
  TextScaleProvider,
  useTextScale,
  useTextScaleValue,
  type TextScaleStep,
} from './text-scale-preference';

export {
  brandCore,
  confidenceColors,
  mapColors,
  nightStage,
  statusColors,
  themeColors,
  radius,
  space,
  duration,
  easingStandardBezier,
  easingStandardCss,
  fontFamilies,
  typeScale,
  logoConstraints,
  getFloatShadowStyle,
  resolveThemeName,
  ThemePreferenceProvider,
  useThemePreference,
  DEFAULT_TEXT_SCALE,
  TEXT_SCALE_STEPS,
  TextScaleProvider,
  useTextScale,
  useTextScaleValue,
};
export type {
  ConfidenceLevel,
  StatusName,
  ThemeName,
  ThemePreference,
  TextScaleStep,
  ThemeRole,
  RadiusKey,
  SpaceKey,
  FontFamilyRole,
  TypeScaleRole,
};

/**
 * Minimum interactive target size in dp: Android's Material guidance sets a 48dp floor, while
 * iOS designs around a 44pt one. Resolved once, here, rather than scattered across call sites —
 * an invisible hit slop does not excuse a visibly unusable control, so this is the actual box
 * size, not padding tacked on to reach it.
 * Single source of truth — do not re-declare `MIN_TOUCH` / `MIN_ROW_HEIGHT` locally.
 */
export const MIN_TOUCH_TARGET: number = Platform.select({ android: 48, default: 44 });

/**
 * How far chrome (a bar title, a view switch, a header button) follows the system text size.
 * Reading text is never capped; a control that tripled would push the content off the screen.
 */
export const CHROME_MAX_FONT_SCALE = 1.6;

/**
 * Shared stacking order for map-adjacent overlays. Keeps sheet/chrome/attribution
 * layering decided in one place instead of scattered magic `zIndex` numbers.
 */
export const Z_LAYER = {
  mapAttribution: 1,
  sheet: 2,
  mapChrome: 3,
  overlay: 4,
} as const;

/**
 * Resolves the active theme name: honors an explicit in-app `light` or `dark`
 * preference first, and falls back to the system color scheme when set to
 * `system` or rendered outside `ThemePreferenceProvider`.
 */
export function useThemeName(): ThemeName {
  const ctx = useThemePreferenceContext();
  const systemScheme = useColorScheme();
  if (!ctx) {
    return 'dark';
  }
  if (ctx.preference === 'light' || ctx.preference === 'dark') {
    return ctx.preference;
  }
  return resolveThemeName(systemScheme);
}

/** The shadow of a sheet floating over the map, the only shadow in the app. */
export function useFloatShadowStyle(): ViewStyle {
  return getFloatShadowStyle(useThemeName());
}

/** Resolves the full semantic color-role palette for the active color scheme. */
export function useThemeColors(): ThemeRole {
  return themeColors[useThemeName()];
}

/** Resolves status (warning/dispute/error) colors for the active color scheme. */
export function useStatusColors() {
  return statusColors[useThemeName()];
}

/** Resolves confidence-level colors for the active color scheme. */
export function useConfidenceColors() {
  return confidenceColors[useThemeName()];
}
