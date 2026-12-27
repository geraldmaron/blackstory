/**
 * Persistent, flat-matte spatial control bar shared by Archive Map, Archive List,
 * and the Filters panel.
 *
 * Lets a reader locate themselves in 1 tap (GPS crosshair), type any city, state,
 * or ZIP (on-device CLGeocoder), and change distance radius (`1 / 5 / 25 / 50 mi / Any`)
 * without wiping the current results view. Coordinates stay strictly in memory.
 */
import { useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  CHROME_MAX_FONT_SCALE,
  MIN_TOUCH_TARGET,
  Text,
  radius,
  space,
  typeScale,
  useFloatShadowStyle,
  useThemeColors,
} from '@/ui';
import { useMapPlateChrome } from '@/features/map/map-plate-ink';
import {
  triggerLightImpact,
  triggerSelectionHaptic,
  triggerSuccessHaptic,
  triggerWarningHaptic,
} from '@/lib/haptics';
import { SPATIAL_RADIUS_OPTIONS, type SpatialRadiusId } from './spatial-math';
import {
  clearSpatialAnchor,
  clearSpatialError,
  locateNearMe,
  searchPlaceAnchor,
  setSpatialRadius,
  useSpatialState,
} from './spatial-state';

const PLACE_INPUT_MAX_LENGTH = 100;

export type SpatialBarProps = {
  /** `map` matches the solid Day/Night Atlas chrome; `paper` matches List and Filters sheets. */
  readonly surface?: 'map' | 'paper';
  /** Auto-focus the place input when opened via "Find a place". */
  readonly autoFocusInput?: boolean;
  /** Optional callback after the user clears/dismisses the bar. */
  readonly onClear?: () => void;
  /** Optional callback after a location or place lookup succeeds. */
  readonly onAnchorResolved?: () => void;
  readonly testIDPrefix?: string;
};

export function SpatialBar({
  surface = 'paper',
  autoFocusInput = false,
  onClear,
  onAnchorResolved,
  testIDPrefix = 'spatial-bar',
}: SpatialBarProps) {
  const theme = useThemeColors();
  const plate = useMapPlateChrome();
  const floatShadow = useFloatShadowStyle();
  const spatial = useSpatialState();
  const [editedDraft, setEditedDraft] = useState<{
    readonly anchorSeq: number;
    readonly value: string;
  } | null>(null);
  const draft =
    editedDraft && editedDraft.anchorSeq === spatial.anchorSeq
      ? editedDraft.value
      : (spatial.anchor?.label ?? '');

  const busy = spatial.status === 'locating' || spatial.status === 'geocoding';
  const colors =
    surface === 'map'
      ? {
          containerBg: plate.bg,
          border: plate.border,
          divider: plate.border,
          ink: plate.ink,
          inkMuted: plate.inkMuted,
          accent: plate.accent,
          chipBg: plate.bg,
          chipActiveBg: plate.activeBg,
          chipActiveInk: plate.activeInk,
          pressedBg: plate.pressedBg,
          inputBg: plate.bg,
        }
      : {
          containerBg: theme.surface,
          border: theme.borderControl,
          divider: theme.border,
          ink: theme.ink,
          inkMuted: theme.inkMuted,
          accent: theme.accent,
          chipBg: theme.canvas,
          chipActiveBg: theme.surfaceRaised,
          chipActiveInk: theme.accent,
          pressedBg: theme.surfacePressed,
          inputBg: theme.canvas,
        };

  async function handleLocatePress() {
    triggerLightImpact();
    Keyboard.dismiss();
    const outcome = await locateNearMe();
    if (outcome.kind === 'ok') {
      triggerSuccessHaptic();
      onAnchorResolved?.();
    } else {
      triggerWarningHaptic();
    }
  }

  async function handleSubmitPlace() {
    const trimmed = draft.trim();
    if (!trimmed) return;
    Keyboard.dismiss();
    const outcome = await searchPlaceAnchor(trimmed);
    if (outcome.kind === 'ok') {
      triggerSelectionHaptic();
      onAnchorResolved?.();
    } else {
      triggerWarningHaptic();
    }
  }

  function handleSelectRadius(next: SpatialRadiusId) {
    triggerSelectionHaptic();
    setSpatialRadius(next);
  }

  function handleClear() {
    triggerSelectionHaptic();
    Keyboard.dismiss();
    setEditedDraft(null);
    clearSpatialAnchor();
    onClear?.();
  }

  const trimmedDraft = draft.trim();
  const canSubmitDraft =
    trimmedDraft.length >= 2 &&
    !busy &&
    trimmedDraft.toLowerCase() !== (spatial.anchor?.label ?? '').toLowerCase();

  return (
    <View
      style={[
        styles.container,
        // Elevation law (DESIGN.md section 7.4): float shadow over map tiles only; zero shadow on paper.
        surface === 'map' ? floatShadow : null,
        {
          backgroundColor: colors.containerBg,
          borderColor: spatial.anchor ? colors.accent : colors.border,
          borderWidth: surface === 'map' || spatial.anchor ? 1 : StyleSheet.hairlineWidth,
        },
      ]}
      testID={testIDPrefix}
    >
      <View style={styles.inputRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            spatial.status === 'locating'
              ? 'Finding your location'
              : spatial.anchor?.kind === 'device'
                ? 'Refresh my location'
                : 'Use my location'
          }
          accessibilityHint="Finds nearby records using your device location on this device only"
          disabled={busy}
          onPress={() => void handleLocatePress()}
          testID={`${testIDPrefix}-gps`}
          style={({ pressed }) => [
            styles.iconBtn,
            {
              borderColor: spatial.anchor?.kind === 'device' ? colors.accent : colors.border,
              borderWidth: spatial.anchor?.kind === 'device' ? 1 : StyleSheet.hairlineWidth,
              backgroundColor: pressed
                ? colors.pressedBg
                : spatial.anchor?.kind === 'device'
                  ? colors.chipActiveBg
                  : colors.inputBg,
            },
          ]}
        >
          {spatial.status === 'locating' ? (
            <ActivityIndicator size="small" color={colors.accent} />
          ) : (
            <Ionicons
              name="locate"
              size={18}
              color={spatial.anchor?.kind === 'device' ? colors.chipActiveInk : colors.ink}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            />
          )}
        </Pressable>

        <TextInput
          value={draft}
          onChangeText={(next) => {
            setEditedDraft({ anchorSeq: spatial.anchorSeq, value: next });
            if (spatial.errorMessage) clearSpatialError();
          }}
          onSubmitEditing={() => void handleSubmitPlace()}
          autoFocus={autoFocusInput}
          returnKeyType="search"
          placeholder="City, state, or ZIP"
          placeholderTextColor={colors.inkMuted}
          accessibilityLabel="Place or ZIP code"
          accessibilityHint="Type a city, state, or ZIP code to find nearby records"
          maxLength={PLACE_INPUT_MAX_LENGTH}
          autoCorrect={false}
          autoCapitalize="words"
          style={[
            styles.input,
            {
              color: colors.ink,
              borderColor: colors.border,
              backgroundColor: colors.inputBg,
            },
          ]}
          testID={`${testIDPrefix}-input`}
        />

        {spatial.status === 'geocoding' ? (
          <View style={styles.iconBtn} testID={`${testIDPrefix}-geocoding`}>
            <ActivityIndicator size="small" color={colors.accent} />
          </View>
        ) : canSubmitDraft ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Find records near ${trimmedDraft}`}
            onPress={() => void handleSubmitPlace()}
            testID={`${testIDPrefix}-submit`}
            style={({ pressed }) => [
              styles.findBtn,
              {
                borderColor: colors.accent,
                backgroundColor: pressed ? colors.pressedBg : colors.chipActiveBg,
              },
            ]}
          >
            <Text
              variant="caption"
              maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
              style={[styles.findBtnLabel, { color: colors.chipActiveInk }]}
            >
              Find
            </Text>
          </Pressable>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear location"
          accessibilityHint="Turns off nearby filtering"
          onPress={handleClear}
          testID={`${testIDPrefix}-clear`}
          style={({ pressed }) => [
            styles.iconBtn,
            {
              borderColor: colors.border,
              backgroundColor: pressed ? colors.pressedBg : colors.inputBg,
            },
          ]}
        >
          <Ionicons
            name="close"
            size={18}
            color={colors.inkMuted}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
        </Pressable>
      </View>

      {spatial.anchor ? (
        <View style={[styles.radiusStrip, { borderTopColor: colors.divider }]}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.radiusRow}
            accessibilityRole="radiogroup"
            accessibilityLabel="Distance radius"
            testID={`${testIDPrefix}-radii`}
          >
            {SPATIAL_RADIUS_OPTIONS.map((option) => {
              const selected = spatial.radiusId === option.id;
              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="radio"
                  accessibilityLabel={option.accessibilityLabel}
                  accessibilityState={{ checked: selected }}
                  onPress={() => handleSelectRadius(option.id)}
                  testID={`${testIDPrefix}-radius-${option.id}`}
                  style={({ pressed }) => [
                    styles.radiusChip,
                    {
                      borderColor: selected ? colors.accent : colors.border,
                      borderWidth: selected ? 1.5 : StyleSheet.hairlineWidth,
                      backgroundColor: selected
                        ? colors.chipActiveBg
                        : pressed
                          ? colors.pressedBg
                          : colors.chipBg,
                    },
                  ]}
                >
                  <Text
                    variant="caption"
                    maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
                    style={[
                      styles.radiusChipLabel,
                      selected ? styles.radiusChipLabelActive : null,
                      { color: selected ? colors.chipActiveInk : colors.ink },
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {spatial.errorMessage ? (
        <Text
          variant="caption"
          accessibilityLiveRegion="polite"
          style={[styles.errorText, { color: colors.inkMuted }]}
          testID={`${testIDPrefix}-error`}
        >
          {spatial.errorMessage}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    padding: space['2'],
    gap: space['2'],
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  iconBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  input: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space['3'],
    fontSize: typeScale.bodySmall.size,
  },
  findBtn: {
    minHeight: MIN_TOUCH_TARGET,
    minWidth: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  findBtnLabel: {
    fontWeight: '600',
  },
  radiusStrip: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: space['2'],
  },
  radiusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  radiusChip: {
    minHeight: MIN_TOUCH_TARGET,
    minWidth: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radiusChipLabel: {
    fontVariant: ['tabular-nums'],
  },
  radiusChipLabelActive: {
    fontWeight: '600',
  },
  errorText: {
    paddingHorizontal: space['1'],
  },
});
