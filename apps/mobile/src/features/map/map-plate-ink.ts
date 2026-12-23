/**
 * Solid flat-matte colors for controls drawn over the Day/Night Atlas map plate.
 *
 * Map controls are always solid (DESIGN.md section 7.4, no glass/blur) and follow
 * the active light/dark theme so floating mast controls, zoom buttons, and map
 * attribution sit naturally on both the Day Atlas (paper) and Night Atlas (ink).
 */
import { brandCore, themeColors, useThemeName, type ThemeName } from '@/ui/tokens';

/** Small hex -> `rgba()` helper so hairline borders read as "brand token at alpha". */
export function withAlpha(hex: string, alpha: number): string {
  const normalized = hex.replace('#', '');
  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export type MapPlateChrome = {
  readonly ink: string;
  readonly inkMuted: string;
  readonly bg: string;
  readonly border: string;
  readonly activeBg: string;
  readonly activeInk: string;
  readonly pressedBg: string;
  readonly accent: string;
  readonly badgeInk: string;
};

const LIGHT_CHROME: MapPlateChrome = {
  ink: themeColors.light.ink,
  inkMuted: themeColors.light.inkMuted,
  bg: themeColors.light.surface,
  border: themeColors.light.borderControl,
  activeBg: themeColors.light.surfaceSunken,
  activeInk: themeColors.light.accent,
  pressedBg: themeColors.light.surfacePressed,
  accent: themeColors.light.accent,
  badgeInk: brandCore.archivePaper,
};

const DARK_CHROME: MapPlateChrome = {
  ink: brandCore.archivePaper,
  inkMuted: withAlpha(brandCore.archivePaper, 0.68),
  bg: themeColors.dark.surface,
  border: withAlpha(brandCore.archivePaper, 0.22),
  activeBg: brandCore.mahogany,
  activeInk: brandCore.archivePaper,
  pressedBg: themeColors.dark.surfaceRaised,
  accent: themeColors.dark.accentGraphic,
  badgeInk: brandCore.ebonyInk,
};

/** Returns solid flat-matte overlay control colors for the active Day/Night Atlas scheme. */
export function mapPlateChrome(scheme: ThemeName): MapPlateChrome {
  return scheme === 'light' ? LIGHT_CHROME : DARK_CHROME;
}

/** Theme-reactive hook for map overlay controls (zoom, attribution, Explore mast). */
export function useMapPlateChrome(schemeOverride?: ThemeName): MapPlateChrome {
  const theme = useThemeName();
  return mapPlateChrome(schemeOverride ?? theme);
}

/** Legacy dark-plate exports kept for backward-compatible imports. */
export const MAP_INK = DARK_CHROME.ink;
export const MAP_INK_MUTED = DARK_CHROME.inkMuted;
export const MAP_GHOST_BG = DARK_CHROME.bg;
export const MAP_GHOST_BORDER = DARK_CHROME.border;
export const MAP_ACCENT = DARK_CHROME.accent;
export const MAP_GHOST_ACTIVE = DARK_CHROME.activeBg;
export const MAP_GHOST_PRESSED = DARK_CHROME.pressedBg;
