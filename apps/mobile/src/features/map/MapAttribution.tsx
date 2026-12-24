/**
 * Map attribution (MOB-011). OpenStreetMap data is ODbL: attribution is a license
 * obligation, so this stays on-screen whenever the basemap is shown — MapLibre's
 * built-in button is disabled on `<Map>` so placement stays under our control.
 *
 * Flat solid chip following the active Day/Night Atlas theme via `useMapPlateChrome()`.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { duration, MIN_TOUCH_TARGET, radius, space, Text } from '@/ui';
import { useMapPlateChrome } from './map-plate-ink';
import { MAP_ATTRIBUTION_LINES, MAP_ATTRIBUTION_LINES_COMPACT } from './mapConfig';

/** Default bottom offset when Explore is not hosting the map (standalone MapScreen). */
export const MAP_ATTRIBUTION_ABOVE_SHEET_BOTTOM: `${number}%` = '18%';

/** Stack below Explore sheet (z=2) and floating chrome (z=3). */
export const MAP_ATTRIBUTION_Z_INDEX = 1;

const ATTRIBUTION_ICON_SIZE = 16;
const TOGGLE_HIT_SLOP = { top: 0, bottom: 0, left: 0, right: 0 } as const;

export type MapAttributionProps = {
  readonly bottom?: number | `${number}%`;
  readonly style?: StyleProp<ViewStyle>;
  readonly visible?: boolean;
  readonly reduceMotion?: boolean;
  readonly compact?: boolean;
  /** Optional explicit scheme override (e.g. `'dark'` on the Night Stage). */
  readonly colorScheme?: 'light' | 'dark';
};

export function MapAttribution({
  bottom = MAP_ATTRIBUTION_ABOVE_SHEET_BOTTOM,
  style,
  visible = true,
  reduceMotion = false,
  compact = false,
  colorScheme,
}: MapAttributionProps = {}) {
  const [expanded, setExpanded] = useState(false);
  const chrome = useMapPlateChrome(colorScheme);
  const lines = compact ? MAP_ATTRIBUTION_LINES_COMPACT : MAP_ATTRIBUTION_LINES;
  const visibleText = lines.join(' · ');
  const fullAttributionLabel = `Map data ${MAP_ATTRIBUTION_LINES.join(', ')}`;

  if (!visible) return null;

  return (
    <Animated.View
      pointerEvents="box-none"
      entering={reduceMotion ? undefined : FadeIn.duration(duration.durationFast)}
      exiting={reduceMotion ? undefined : FadeOut.duration(duration.durationFast)}
      style={[
        styles.container,
        compact ? styles.containerCompact : null,
        {
          bottom,
          backgroundColor: chrome.bg,
          borderColor: chrome.border,
          borderWidth: StyleSheet.hairlineWidth,
          borderRadius: radius.sm,
        },
        style,
      ]}
      testID="map-attribution"
    >
      <View style={styles.row}>
        {expanded ? (
          <Text
            variant="meta"
            style={[styles.label, compact ? styles.labelCompact : null, { color: chrome.inkMuted }]}
            testID="map-attribution-text"
          >
            {visibleText}
          </Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            expanded ? `Hide map data attribution. ${fullAttributionLabel}` : fullAttributionLabel
          }
          accessibilityState={{ expanded }}
          hitSlop={TOGGLE_HIT_SLOP}
          onPress={() => setExpanded((open) => !open)}
          style={({ pressed }) => [
            styles.toggle,
            pressed ? { backgroundColor: chrome.pressedBg } : null,
          ]}
          testID="map-attribution-toggle"
        >
          <Ionicons
            name="information-circle-outline"
            size={ATTRIBUTION_ICON_SIZE}
            color={chrome.inkMuted}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: space['4'],
    zIndex: MAP_ATTRIBUTION_Z_INDEX,
    elevation: MAP_ATTRIBUTION_Z_INDEX,
    paddingHorizontal: space['1'],
    paddingVertical: space['1'],
    maxWidth: '72%',
  },
  containerCompact: {
    maxWidth: '58%',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  label: {
    flexShrink: 1,
    fontSize: 11,
  },
  labelCompact: {
    fontSize: 11,
    letterSpacing: 0.2,
  },
  toggle: {
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
});
