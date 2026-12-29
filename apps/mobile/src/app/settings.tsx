/**
 * Dedicated Settings screen (`/settings`): separates device preferences (Appearance, Text size,
 * opt-in Location behavior, and clearing saved location & recent searches) from the Navigation
 * Menu (`/utility`).
 */
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { triggerLightImpact, triggerSelectionHaptic } from '@/lib/haptics';
import {
  clearSavedLocationData,
  hydrateAutoLocatePreference,
  setAutoLocateEnabled,
  useSpatialState,
} from '@/lib/spatial';
import {
  MIN_TOUCH_TARGET,
  NavIcon,
  Segmented,
  Text,
  radius,
  space,
  useLayoutSize,
  useTextScale,
  useThemeColors,
  useThemePreference,
  type SegmentedOption,
  type ThemePreference,
} from '@/ui';

const APPEARANCE_OPTIONS: readonly SegmentedOption<ThemePreference>[] = [
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
  { id: 'system', label: 'System' },
];

export default function SettingsScreen() {
  const theme = useThemeColors();
  const insets = useSafeAreaInsets();
  const { widthClass } = useLayoutSize();
  const isTablet = widthClass !== 'compact';
  const { preference, setPreference } = useThemePreference();
  const spatial = useSpatialState();
  const [locationCleared, setLocationCleared] = useState(false);

  const {
    scale: textScale,
    percentLabel,
    canDecrease,
    canIncrease,
    stepDown,
    stepUp,
    reset,
  } = useTextScale();

  useEffect(() => {
    void hydrateAutoLocatePreference();
  }, []);

  return (
    <View style={[styles.root, { backgroundColor: theme.canvas }]} testID="settings-screen">
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          styles.scroll,
          isTablet ? styles.tabletFrame : undefined,
          { paddingBottom: Math.max(insets.bottom, space['4']) + space['6'] },
        ]}
        showsVerticalScrollIndicator={false}
        testID="settings-scroll"
      >
        {/* Appearance & Text Size */}
        <View style={styles.section} testID="settings-appearance-section">
          <Text variant="meta" colorRole="inkMuted" style={styles.sectionLabel}>
            APPEARANCE
          </Text>
          <View
            style={[
              styles.card,
              styles.cardPadding,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Segmented
              options={APPEARANCE_OPTIONS}
              value={preference}
              onChange={(next) => {
                triggerSelectionHaptic();
                setPreference(next);
              }}
              accessibilityLabel="Appearance"
              testID="settings-appearance-segmented"
            />
            <Text variant="caption" colorRole="inkMuted">
              Dark Night Stage is the house default; Light uses clean Archive Paper.
            </Text>

            <View style={[styles.dividerSection, { borderTopColor: theme.border }]}>
              <View style={styles.rowBetween}>
                <Text variant="bodyEmphasis">Text size</Text>
                <Text variant="meta" colorRole="accent">
                  {percentLabel}
                </Text>
              </View>
              <View style={styles.textScaleRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Smaller text"
                  disabled={!canDecrease}
                  onPress={() => {
                    triggerSelectionHaptic();
                    stepDown();
                  }}
                  testID="settings-text-scale-decrease"
                  style={({ pressed }) => [
                    styles.textScaleBtn,
                    {
                      backgroundColor: pressed ? theme.surfacePressed : theme.surfaceSunken,
                      borderColor: theme.borderControl,
                      opacity: canDecrease ? 1 : 0.45,
                    },
                  ]}
                >
                  <Text variant="bodyEmphasis">A−</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Reset text size to 100 percent"
                  disabled={textScale === 1}
                  onPress={() => {
                    triggerSelectionHaptic();
                    reset();
                  }}
                  testID="settings-text-scale-reset"
                  style={({ pressed }) => [
                    styles.textScaleResetBtn,
                    {
                      backgroundColor: pressed ? theme.surfacePressed : theme.surface,
                      borderColor: theme.border,
                      opacity: textScale === 1 ? 0.55 : 1,
                    },
                  ]}
                >
                  <Text variant="caption" colorRole="inkMuted">
                    Reset ({percentLabel})
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Bigger text"
                  disabled={!canIncrease}
                  onPress={() => {
                    triggerSelectionHaptic();
                    stepUp();
                  }}
                  testID="settings-text-scale-increase"
                  style={({ pressed }) => [
                    styles.textScaleBtn,
                    {
                      backgroundColor: pressed ? theme.surfacePressed : theme.surfaceSunken,
                      borderColor: theme.borderControl,
                      opacity: canIncrease ? 1 : 0.45,
                    },
                  ]}
                >
                  <Text variant="title">A+</Text>
                </Pressable>
              </View>
              <Text variant="caption" colorRole="inkMuted">
                Also works with Cmd+, Cmd-, and Cmd+0 on hardware keyboards.
              </Text>
            </View>
          </View>
        </View>

        {/* Location preference & one-tap clear */}
        <View style={styles.section} testID="settings-location-section">
          <Text variant="meta" colorRole="inkMuted" style={styles.sectionLabel}>
            LOCATION · OPT-IN ONLY
          </Text>
          <View
            style={[
              styles.card,
              styles.cardPadding,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Text variant="bodyEmphasis">Explore on launch</Text>
            <Segmented
              options={[
                { id: 'ask', label: 'Ask every time' },
                { id: 'auto', label: 'Use automatically' },
              ]}
              value={spatial.autoLocateEnabled ? 'auto' : 'ask'}
              onChange={(next) => {
                triggerSelectionHaptic();
                setLocationCleared(false);
                void setAutoLocateEnabled(next === 'auto');
              }}
              accessibilityLabel="Use my location automatically when opening Explore"
              testID="settings-location-segmented"
            />
            <Text variant="caption" colorRole="inkMuted">
              Default is Ask every time. Coordinates stay on this device; place names use your
              device’s geocoder.
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear saved location and recent searches"
              testID="settings-clear-location-button"
              onPress={() => {
                triggerLightImpact();
                void clearSavedLocationData().then(() => setLocationCleared(true));
              }}
              style={({ pressed }) => [
                styles.clearBtn,
                {
                  backgroundColor: pressed ? theme.surfacePressed : theme.surfaceSunken,
                  borderColor: theme.borderControl,
                },
              ]}
            >
              <Text variant="caption" colorRole="accent" style={styles.clearBtnLabel}>
                {locationCleared
                  ? 'Location preference and recent searches cleared'
                  : 'Clear saved location & recent searches'}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Privacy & Device Data */}
        <View style={styles.section} testID="settings-privacy-section">
          <Text variant="meta" colorRole="inkMuted" style={styles.sectionLabel}>
            DATA &amp; PRIVACY
          </Text>
          <View
            style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Privacy"
              testID="settings-row-privacy"
              onPress={() => {
                triggerSelectionHaptic();
                router.push('/privacy' as never);
              }}
              style={({ pressed }) => [
                styles.linkRow,
                {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: theme.border,
                  backgroundColor: pressed ? theme.surfacePressed : 'transparent',
                },
              ]}
            >
              <View style={[styles.iconBadge, { backgroundColor: theme.surfaceSunken }]}>
                <NavIcon name="privacy" size={17} color={theme.accent} />
              </View>
              <View style={styles.rowCopy}>
                <Text variant="bodyEmphasis">Privacy</Text>
                <Text variant="caption" colorRole="inkMuted">
                  No account required; saved records and preferences stay on this device
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={17} color={theme.inkMuted} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Terms of service"
              testID="settings-row-terms"
              onPress={() => {
                triggerSelectionHaptic();
                router.push('/terms' as never);
              }}
              style={({ pressed }) => [
                styles.linkRow,
                { backgroundColor: pressed ? theme.surfacePressed : 'transparent' },
              ]}
            >
              <View style={[styles.iconBadge, { backgroundColor: theme.surfaceSunken }]}>
                <NavIcon name="terms" size={17} color={theme.accent} />
              </View>
              <View style={styles.rowCopy}>
                <Text variant="bodyEmphasis">Terms of service</Text>
                <Text variant="caption" colorRole="inkMuted">
                  CC BY 4.0 reuse, takedowns, and archive limits
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={17} color={theme.inkMuted} />
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  tabletFrame: {
    maxWidth: 760,
    width: '100%',
    alignSelf: 'center',
  },
  scroll: {
    paddingHorizontal: space['4'],
    paddingTop: space['4'],
    gap: space['5'],
  },
  section: {
    gap: space['2'],
  },
  sectionLabel: {
    letterSpacing: 1.1,
    paddingHorizontal: space['1'],
  },
  card: {
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  cardPadding: {
    padding: space['3'],
    gap: space['2'],
  },
  dividerSection: {
    marginTop: space['2'],
    paddingTop: space['3'],
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: space['2'],
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  textScaleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  textScaleBtn: {
    minWidth: 56,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textScaleResetBtn: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['2'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearBtn: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: space['1'],
  },
  clearBtnLabel: {
    fontWeight: '600',
  },
  linkRow: {
    minHeight: MIN_TOUCH_TARGET + space['3'],
    paddingHorizontal: space['3'],
    paddingVertical: space['3'],
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['3'],
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowCopy: {
    flex: 1,
    gap: 2,
  },
});
