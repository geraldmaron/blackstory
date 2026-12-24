/**
 * Illustrated map precision plate paired with the plain-language P-03 honesty line.
 *
 * All three Blender plates depict a fictional district so a record's precision rule can be
 * explained without exposing private coordinates. Unknown or missing precision values always
 * resolve to `none` so a symbol never implies sharper certainty than stored data supports.
 */
import { StyleSheet, View } from 'react-native';
import { Image, Text, radius, space, useThemeColors } from '@/ui';

export type PrecisionMark = 'dot' | 'ring' | 'none';

export const PRECISION_PLATE_ASPECT_RATIO = 640 / 352;

const DOT_PRECISIONS = new Set(['exact', 'site', 'address', 'building', 'institution', 'campus']);

const RING_PRECISIONS = new Set([
  'neighborhood',
  'city',
  'locality',
  'county',
  'region',
  'corridor',
  'district',
]);

const PLATES: Record<PrecisionMark, number> = {
  dot: require('../../../assets/exhibits/atlas/dot.webp'),
  ring: require('../../../assets/exhibits/atlas/ring.webp'),
  none: require('../../../assets/exhibits/atlas/none.webp'),
};

export const PRECISION_HONESTY_LINES: Record<PrecisionMark, string> = {
  dot: 'The solid dot identifies a documented site.',
  ring: 'The ring identifies an area. Its center does not locate a building.',
  none: 'The outline represents a whole jurisdiction. No individual site is marked.',
};

const PRECISION_ALT_TEXT: Record<PrecisionMark, string> = {
  dot: 'Illustrated fictional street grid with a solid dot marking a documented site.',
  ring: 'Illustrated fictional street grid with a hollow ring marking a broader area.',
  none: 'Illustrated fictional jurisdiction outline with no individual site marked.',
};

/** Maps a stored precision string to the honest map symbol (`dot`, `ring`, or `none`). */
export function precisionMarkFor(precision: string | undefined): PrecisionMark {
  if (!precision) return 'none';
  const normalized = precision.trim().toLowerCase();
  if (DOT_PRECISIONS.has(normalized)) return 'dot';
  if (RING_PRECISIONS.has(normalized)) return 'ring';
  return 'none';
}

export type PrecisionPlateProps = {
  /** Stored location precision string (for example "institution", "city", or "state"). */
  readonly precision?: string;
  /** Direct mark override when illustrating a specific symbol in a legend or diagram. */
  readonly mark?: PrecisionMark;
  /** Optional short heading paired with the plate (for example "Documented site"). */
  readonly label?: string;
  /** Optional record-specific precision caption folded into the compact plate. */
  readonly caption?: string;
  /** Compact horizontal layout for inline record map captions; stacked full layout by default. */
  readonly compact?: boolean;
  readonly testID?: string;
};

export function PrecisionPlate({
  precision,
  mark,
  label,
  caption,
  compact = false,
  testID,
}: PrecisionPlateProps) {
  const theme = useThemeColors();
  const resolvedMark = mark ?? precisionMarkFor(precision);
  const honestyLine = caption ?? PRECISION_HONESTY_LINES[resolvedMark];
  const alt = PRECISION_ALT_TEXT[resolvedMark];

  if (compact) {
    return (
      <View
        style={[styles.compactFrame, { backgroundColor: theme.surface, borderColor: theme.border }]}
        testID={testID ?? `precision-plate-${resolvedMark}`}
      >
        <View style={styles.compactPlate}>
          <Image
            source={PLATES[resolvedMark]}
            alt={alt}
            aspectRatio={PRECISION_PLATE_ASPECT_RATIO}
            contentFit="contain"
            fallback={{ shape: 'pin', kindLabel: 'Map symbol' }}
          />
        </View>
        <View style={styles.compactCopy}>
          {label ? (
            <Text variant="meta" colorRole="inkMuted" style={styles.compactLabel}>
              {label}
            </Text>
          ) : null}
          <Text variant="caption" colorRole="inkMuted" style={styles.compactCaption}>
            {honestyLine}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View
      style={[styles.fullFrame, { backgroundColor: theme.surface, borderColor: theme.border }]}
      testID={testID ?? `precision-plate-${resolvedMark}`}
    >
      <Image
        source={PLATES[resolvedMark]}
        alt={alt}
        aspectRatio={PRECISION_PLATE_ASPECT_RATIO}
        contentFit="contain"
        fallback={{ shape: 'pin', kindLabel: 'Map symbol' }}
      />
      <View style={styles.fullCopy}>
        {label ? <Text variant="bodyEmphasis">{label}</Text> : null}
        <Text variant="bodySmall" colorRole="inkMuted">
          {honestyLine}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fullFrame: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    padding: space['2'],
    gap: space['2'],
  },
  fullCopy: {
    gap: space['1'],
  },
  compactFrame: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    paddingHorizontal: space['2'],
    paddingVertical: 6,
    gap: space['2'],
  },
  compactPlate: {
    width: 48,
    flexShrink: 0,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  compactCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  compactLabel: {
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  compactCaption: {
    fontSize: 11.5,
    lineHeight: 15.5,
  },
});
