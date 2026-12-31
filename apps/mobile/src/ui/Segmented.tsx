/**
 * A view switch (docs/ui/DESIGN.md section 7.6 `Segmented`): Map and List on the Archive, Plain
 * and Numbers on a figure. A control, so radius 8; the selected segment is ink on paper.
 */
import { Pressable, StyleSheet, View } from 'react-native';

import { triggerSelectionHaptic } from '@/lib/haptics';

import { Text } from './Text';
import { CHROME_MAX_FONT_SCALE, MIN_TOUCH_TARGET, radius, space, useThemeColors } from './tokens';

const SEGMENT_VISUAL_HEIGHT = 36;
const SEGMENT_HIT_SLOP = Math.max(0, Math.ceil((MIN_TOUCH_TARGET - SEGMENT_VISUAL_HEIGHT) / 2));

export type SegmentedOption<T extends string> = {
  readonly id: T;
  readonly label: string;
};

export type SegmentedProps<T extends string> = {
  readonly options: readonly SegmentedOption<T>[];
  readonly value: T;
  readonly onChange: (next: T) => void;
  /** What the switch changes, said after each segment's own name: "Archive view". */
  readonly accessibilityLabel: string;
  readonly testID?: string;
};

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  testID,
}: SegmentedProps<T>) {
  const theme = useThemeColors();
  return (
    <View
      style={[styles.track, { borderColor: theme.borderControl, backgroundColor: theme.surface }]}
      testID={testID}
    >
      {options.map((option) => {
        const selected = option.id === value;
        return (
          <Pressable
            key={option.id}
            // A button with a selected state: iOS has no tab trait outside a tab bar, and a
            // container label is not read, so each segment names the switch it belongs to.
            accessibilityRole="button"
            accessibilityLabel={`${option.label}, ${accessibilityLabel}`}
            accessibilityState={{ selected }}
            hitSlop={SEGMENT_HIT_SLOP}
            onPress={() => {
              if (option.id !== value) {
                triggerSelectionHaptic();
              }
              onChange(option.id);
            }}
            style={[styles.segment, selected ? { backgroundColor: theme.ink } : undefined]}
            testID={testID ? `${testID}-${option.id}` : undefined}
          >
            <Text
              variant="caption"
              colorRole={selected ? 'inverseInk' : 'ink'}
              maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
              style={styles.label}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    maxWidth: '100%',
    borderWidth: 1,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  segment: {
    minHeight: 36,
    minWidth: 52,
    flexShrink: 1,
    paddingHorizontal: space['3'],
    paddingVertical: space['1'],
    borderRadius: radius.none,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontWeight: '600',
    textAlign: 'center',
  },
});
