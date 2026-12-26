/**
 * Place Map key for native Explore — aligned with `docs/ui/patterns-place-map.md`
 * and `apps/web`'s Place Map encoding (precision by shape, copper only, grouped by
 * real place, Day/Night Atlas plate).
 */
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  Text,
  brandCore,
  space,
  typeScale,
  useConfidenceColors,
  useThemeColors,
  useThemeName,
} from '@/ui';
import { CONFIDENCE_TIER_GLYPH, plateForScheme } from '@/features/map/dignity-palette';
import { PrecisionPlate, type PrecisionMark } from '@/features/map/PrecisionPlate';

const PRECISION_KEY_ENTRIES: readonly {
  readonly mark: PrecisionMark;
  readonly label: string;
}[] = [
  { mark: 'dot', label: 'Documented site' },
  { mark: 'ring', label: 'Area or city' },
  { mark: 'none', label: 'Whole jurisdiction' },
];

const CONFIDENCE_TIER_ROWS = [
  ['high', 'High'],
  ['medium', 'Medium'],
  ['low', 'Low'],
  ['unrated', 'Unrated'],
] as const;

function LegendRow({
  label,
  detail,
  children,
}: {
  readonly label: string;
  readonly detail?: string;
  readonly children: ReactNode;
}) {
  const theme = useThemeColors();
  return (
    <View style={styles.row}>
      <View style={styles.swatchSlot}>{children}</View>
      <View style={styles.rowText}>
        <Text variant="bodySmall" style={{ color: theme.ink }}>
          {label}
        </Text>
        {detail ? (
          <Text variant="caption" colorRole="inkMuted">
            {detail}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function SectionTitle({ children }: { readonly children: string }) {
  const theme = useThemeColors();
  return (
    <Text variant="meta" style={[styles.sectionTitle, { color: theme.accent }]}>
      {children}
    </Text>
  );
}

export type MapColorKeyProps = {
  readonly testID?: string;
  /** Compact padding when embedded in the instruments Color key tab. */
  readonly embedded?: boolean;
};

export function MapColorKey({ testID = 'map-color-key', embedded = false }: MapColorKeyProps) {
  const theme = useThemeColors();
  const themeName = useThemeName();
  const plate = plateForScheme(themeName);
  const confidence = useConfidenceColors();

  return (
    <ScrollView
      contentContainerStyle={[styles.content, embedded ? styles.contentEmbedded : undefined]}
      testID={testID}
      accessibilityRole="summary"
      accessibilityLabel="Map color key"
    >
      <Text variant="body" colorRole="inkMuted" style={styles.intro}>
        Shape shows how finely a place is documented. Copper marks every archive record; the atlas
        plate stays quiet beneath it.
      </Text>

      <SectionTitle>Place marks (precision)</SectionTitle>
      <LegendRow
        label="Documented site"
        detail="Solid copper disc with keyline for a street address, site, or institution."
      >
        <View
          style={[
            styles.dotSwatch,
            {
              backgroundColor: brandCore.copperPin,
              borderColor: plate.markRing,
            },
          ]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      </LegendRow>
      <LegendRow
        label="Area or city"
        detail="Open copper ring for a campus, neighborhood, or city. Never sharpened to a street."
      >
        <View
          style={[
            styles.ringSwatch,
            {
              borderColor: brandCore.copperPin,
            },
          ]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      </LegendRow>
      <LegendRow
        label="Place count"
        detail="Copper numeral beside a state or locality. Holds county and state records without inventing a point."
      >
        <Text
          variant="meta"
          style={[styles.tokenSwatch, { color: plate.tokenCount }]}
          accessibilityElementsHidden
        >
          278
        </Text>
      </LegendRow>
      <LegendRow
        label="Selected record"
        detail="Grows in its own shape so an area ring stays a ring when selected."
      >
        <View
          style={[
            styles.selectedSwatch,
            {
              borderColor: brandCore.copperPin,
            },
          ]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      </LegendRow>

      <SectionTitle>How pins show precision</SectionTitle>
      <View style={styles.precisionStack}>
        {PRECISION_KEY_ENTRIES.map((entry) => (
          <PrecisionPlate
            key={entry.mark}
            mark={entry.mark}
            label={entry.label}
            testID={`map-color-key-precision-${entry.mark}`}
          />
        ))}
      </View>

      <SectionTitle>Confidence (record details)</SectionTitle>
      {CONFIDENCE_TIER_ROWS.map(([tier, label]) => (
        <LegendRow key={tier} label={label}>
          <Text
            variant="meta"
            style={{ color: tier === 'unrated' ? theme.inkMuted : confidence[tier].fg }}
          >
            {CONFIDENCE_TIER_GLYPH[tier]}
          </Text>
        </LegendRow>
      ))}

      <Text variant="caption" colorRole="inkMuted" style={{ marginTop: space['2'] }}>
        The atlas plate follows your chosen Light or Dark appearance.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: space['4'],
    gap: space['2'],
    paddingBottom: space['6'],
  },
  contentEmbedded: {
    paddingHorizontal: space['4'],
    paddingTop: space['2'],
    paddingBottom: space['4'],
  },
  intro: {
    marginBottom: space['2'],
  },
  sectionTitle: {
    letterSpacing: 1,
    marginTop: space['3'],
    marginBottom: space['1'],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['3'],
    minHeight: 30,
  },
  swatchSlot: {
    width: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  dotSwatch: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
  ringSwatch: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2.5,
    backgroundColor: 'transparent',
  },
  selectedSwatch: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 3.5,
    backgroundColor: 'transparent',
  },
  tokenSwatch: {
    fontWeight: '700',
    fontSize: typeScale.caption.size,
  },
  precisionStack: {
    gap: space['2'],
  },
});
