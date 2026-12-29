/**
 * Visual Blender-backed diagram figures for the mobile Methodology screen.
 *
 * Each figure pairs a staged flat-matte WebP plate with plain-language explanation inside an
 * `ExhibitFrame` (`kind="figure"`) so both sighted readers and screen-reader users get the full
 * rule without relying on embedded diagram text alone.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  ExhibitFrame,
  ExhibitLightbox,
  Image,
  LedgerSectionLabel,
  MIN_TOUCH_TARGET,
  Text,
  layoutWidthBreakpoints,
  radius,
  space,
  useThemeColors,
  type ExhibitLightboxItem,
} from '@/ui';
import { triggerLightImpact } from '@/lib/haptics';
import { PrecisionPlate, type PrecisionMark } from '@/features/map/PrecisionPlate';

const HERO_PLATE_ASPECT_RATIO = 960 / 420;
const CORROB_PLATE_ASPECT_RATIO = 640 / 384;

const METHODOLOGY_PLATES = {
  verificationGates: require('../../../assets/exhibits/methodology/verification-gates.webp'),
  corrobIndependent: require('../../../assets/exhibits/methodology/corrob-independent.webp'),
  corrobEcho: require('../../../assets/exhibits/methodology/corrob-echo.webp'),
  catalogSurfaces: require('../../../assets/exhibits/methodology/catalog-surfaces.webp'),
} as const;

const METHODOLOGY_LIGHTBOX_ITEMS: readonly ExhibitLightboxItem[] = [
  {
    id: 'verification-gates',
    source: METHODOLOGY_PLATES.verificationGates,
    alt: 'Diagram showing five sequential verification gates from source check through dignity check before publication.',
    title: 'Five verification gates',
    kicker: 'METHODOLOGY DIAGRAM',
    caption:
      'Every candidate record passes five checks in order before release: Source, Identity, Precision, Corroboration, and Dignity.',
    aspectRatio: HERO_PLATE_ASPECT_RATIO,
  },
  {
    id: 'corrob-independent',
    source: METHODOLOGY_PLATES.corrobIndependent,
    alt: 'Diagram showing two independent archives converging to corroborate one record.',
    title: 'Two independent archives count',
    kicker: 'METHODOLOGY DIAGRAM',
    caption:
      'Separate archives, public agencies, courts, or historical societies that could have disagreed count as two independent sources.',
    aspectRatio: CORROB_PLATE_ASPECT_RATIO,
  },
  {
    id: 'corrob-echo',
    source: METHODOLOGY_PLATES.corrobEcho,
    alt: 'Diagram showing two pages copying the same Wikipedia entry collapsing into one source lineage.',
    title: 'Copies of one source count as one',
    kicker: 'METHODOLOGY DIAGRAM',
    caption:
      'Two pages copying the same Wikipedia entry, mirror directory, or syndicated reprint share one lineage and count as a single lead.',
    aspectRatio: CORROB_PLATE_ASPECT_RATIO,
  },
  {
    id: 'catalog-surfaces',
    source: METHODOLOGY_PLATES.catalogSurfaces,
    alt: 'Diagram showing one immutable released catalog feeding the Map, List, and Record pages.',
    title: 'One released catalog, three ways in',
    kicker: 'METHODOLOGY DIAGRAM',
    caption:
      'Map, List, and Record pages read one immutable snapshot, so counts, labels, and citations agree everywhere in the app.',
    aspectRatio: HERO_PLATE_ASPECT_RATIO,
  },
];

function InspectablePlate({
  plateIndex,
  onInspect,
  source,
  alt,
  aspectRatio,
  fallbackShape = 'book',
  testID,
}: {
  readonly plateIndex: number;
  readonly onInspect?: ((index: number) => void) | undefined;
  readonly source: number;
  readonly alt: string;
  readonly aspectRatio: number;
  readonly fallbackShape?: 'book' | 'arch';
  readonly testID?: string;
}) {
  const theme = useThemeColors();
  const [localOpen, setLocalOpen] = useState(false);

  const open = () => {
    triggerLightImpact();
    if (onInspect) onInspect(plateIndex);
    else setLocalOpen(true);
  };

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Inspect ${METHODOLOGY_LIGHTBOX_ITEMS[plateIndex]?.title ?? 'diagram'} in full screen`}
        accessibilityHint="Opens full-screen zoomable view"
        onPress={open}
        testID={testID}
      >
        <Image
          source={source}
          alt={alt}
          aspectRatio={aspectRatio}
          contentFit="contain"
          fallback={{ shape: fallbackShape, kindLabel: 'Diagram' }}
        />
        <View
          style={[
            styles.inspectHintBar,
            { backgroundColor: theme.surfaceSunken, borderTopColor: theme.border },
          ]}
        >
          <Ionicons name="expand-outline" size={14} color={theme.accent} />
          <Text variant="meta" colorRole="accent" style={styles.inspectHintLabel}>
            Tap to zoom · Full screen
          </Text>
        </View>
      </Pressable>
      {!onInspect && localOpen ? (
        <ExhibitLightbox
          visible
          items={METHODOLOGY_LIGHTBOX_ITEMS}
          index={plateIndex}
          onClose={() => setLocalOpen(false)}
        />
      ) : null}
    </View>
  );
}

const VERIFICATION_GATES = [
  {
    step: '01',
    title: 'Source check',
    body: 'Cited pages are fetched directly and preserved when reuse terms allow. Unreachable or unvetted hosts stop the claim.',
  },
  {
    step: '02',
    title: 'Identity check',
    body: 'Names, dates, and places are checked before drafting so namesake people or institutions are never merged.',
  },
  {
    step: '03',
    title: 'Precision check',
    body: 'Locations are pinned no sharper than the evidence supports, and living-person home addresses stay off the map.',
  },
  {
    step: '04',
    title: 'Corroboration check',
    body: 'Claims are verified word for word against saved source text, and higher grades require independent publishers.',
  },
  {
    step: '05',
    title: 'Dignity check',
    body: 'Living-person safeguards, non-sensational framing, and public errata rules clear before anything publishes.',
  },
] as const;

const CATALOG_SURFACES = [
  {
    name: 'Map',
    body: 'Draws every mapped record strictly at its stored public precision.',
  },
  {
    name: 'List',
    body: 'Filters and sorts the same immutable snapshot as a searchable ledger.',
  },
  {
    name: 'Record page',
    body: 'Opens one entry in full with its claims, citations, evidence grade, and revision trail.',
  },
] as const;

const PRECISION_EXAMPLES: readonly {
  readonly mark: PrecisionMark;
  readonly label: string;
}[] = [
  { mark: 'dot', label: 'Documented site' },
  { mark: 'ring', label: 'Area or city' },
  { mark: 'none', label: 'Whole jurisdiction' },
];

export const MAP_PRECISION_PRIVACY_NOTE =
  "These streets are fictional. The archive never maps a living person's private residence.";

/** Figure 1: Five sequential verification gates every candidate must clear before publication. */
export function VerificationGatesFigure({
  onInspect,
}: {
  readonly onInspect?: ((index: number) => void) | undefined;
} = {}) {
  const theme = useThemeColors();

  return (
    <View style={styles.section} testID="methodology-section-gates">
      <LedgerSectionLabel>Five verification gates</LedgerSectionLabel>
      <Text variant="caption" colorRole="inkMuted">
        Every candidate record passes five checks in order before release. A failure at any gate
        holds the record off the public catalog.
      </Text>
      <ExhibitFrame kind="figure" basis="Five verification gates" testID="methodology-figure-gates">
        <View style={styles.diagramBody}>
          <InspectablePlate
            plateIndex={0}
            onInspect={onInspect}
            source={METHODOLOGY_PLATES.verificationGates}
            alt="Diagram showing five sequential verification gates from source check through dignity check before publication."
            aspectRatio={HERO_PLATE_ASPECT_RATIO}
            testID="methodology-plate-gates-pressable"
          />
          <View style={styles.list}>
            {VERIFICATION_GATES.map((gate, index) => (
              <View
                key={gate.step}
                style={[
                  styles.gateRow,
                  index < VERIFICATION_GATES.length - 1
                    ? {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: theme.border,
                      }
                    : null,
                ]}
              >
                <Text variant="meta" colorRole="accent" style={styles.stepCode}>
                  {gate.step}
                </Text>
                <View style={styles.rowText}>
                  <Text variant="bodyEmphasis">{gate.title}</Text>
                  <Text variant="bodySmall" colorRole="inkMuted">
                    {gate.body}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>
      </ExhibitFrame>
    </View>
  );
}

/** Figure 2: Side-by-side (wide) or stacked (phone) comparison of independent archives vs echo. */
export function CorroborationFigure({
  onInspect,
}: {
  readonly onInspect?: ((index: number) => void) | undefined;
} = {}) {
  const theme = useThemeColors();
  const { width } = useWindowDimensions();
  const sideBySide = width >= layoutWidthBreakpoints.medium;

  return (
    <View style={styles.section} testID="methodology-section-corroboration">
      <LedgerSectionLabel ruleAbove>Independent corroboration vs echo</LedgerSectionLabel>
      <Text variant="caption" colorRole="inkMuted">
        Corroboration counts separate source lineages, not the raw number of links that repeat one
        article.
      </Text>
      <ExhibitFrame
        kind="figure"
        basis="Independent corroboration vs echo"
        testID="methodology-figure-corroboration"
      >
        <View style={[styles.corrobContainer, sideBySide ? styles.corrobRow : undefined]}>
          <View
            style={[
              styles.corrobPanel,
              sideBySide ? styles.corrobPanelHalf : undefined,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
            testID="methodology-corrob-independent"
          >
            <InspectablePlate
              plateIndex={1}
              onInspect={onInspect}
              source={METHODOLOGY_PLATES.corrobIndependent}
              alt="Diagram showing two independent archives converging to corroborate one record."
              aspectRatio={CORROB_PLATE_ASPECT_RATIO}
              testID="methodology-plate-independent-pressable"
            />
            <Text variant="bodyEmphasis">Two independent archives count</Text>
            <Text variant="bodySmall" colorRole="inkMuted">
              Separate archives, public agencies, courts, or historical societies that could have
              disagreed count as two independent sources.
            </Text>
          </View>

          <View
            style={[
              styles.corrobPanel,
              sideBySide ? styles.corrobPanelHalf : undefined,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
            testID="methodology-corrob-echo"
          >
            <InspectablePlate
              plateIndex={2}
              onInspect={onInspect}
              source={METHODOLOGY_PLATES.corrobEcho}
              alt="Diagram showing two pages copying the same Wikipedia entry collapsing into one source lineage."
              aspectRatio={CORROB_PLATE_ASPECT_RATIO}
              testID="methodology-plate-echo-pressable"
            />
            <Text variant="bodyEmphasis">Copies of one source count as one</Text>
            <Text variant="bodySmall" colorRole="inkMuted">
              Two pages copying the same Wikipedia entry, mirror directory, or syndicated reprint
              share one lineage and count as a single lead.
            </Text>
          </View>
        </View>
      </ExhibitFrame>
    </View>
  );
}

/** Figure 3: One released catalog snapshot serving Map, List, and Record pages together. */
export function CatalogSurfacesFigure({
  onInspect,
}: {
  readonly onInspect?: ((index: number) => void) | undefined;
} = {}) {
  const theme = useThemeColors();

  return (
    <View style={styles.section} testID="methodology-section-catalog">
      <LedgerSectionLabel ruleAbove>One released catalog, three ways in</LedgerSectionLabel>
      <Text variant="caption" colorRole="inkMuted">
        Map, List, and Record pages read one immutable snapshot, so counts, labels, and citations
        agree everywhere in the app.
      </Text>
      <ExhibitFrame
        kind="figure"
        basis="One released catalog, three ways in"
        testID="methodology-figure-catalog"
      >
        <View style={styles.diagramBody}>
          <InspectablePlate
            plateIndex={3}
            onInspect={onInspect}
            source={METHODOLOGY_PLATES.catalogSurfaces}
            alt="Diagram showing one immutable released catalog feeding the Map, List, and Record pages."
            aspectRatio={HERO_PLATE_ASPECT_RATIO}
            fallbackShape="arch"
            testID="methodology-plate-catalog-pressable"
          />
          <View style={styles.list}>
            {CATALOG_SURFACES.map((surface, index) => (
              <View
                key={surface.name}
                style={[
                  styles.surfaceRow,
                  index < CATALOG_SURFACES.length - 1
                    ? {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: theme.border,
                      }
                    : null,
                ]}
              >
                <Text variant="bodyEmphasis">{surface.name}</Text>
                <Text variant="bodySmall" colorRole="inkMuted">
                  {surface.body}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </ExhibitFrame>
    </View>
  );
}

/** Figure 4: Reading map precision across dot, ring, and jurisdiction outline plates. */
export function MapPrecisionFigure() {
  return (
    <View style={styles.section} testID="methodology-section-precision">
      <LedgerSectionLabel ruleAbove>Reading map precision</LedgerSectionLabel>
      <Text variant="caption" colorRole="inkMuted">
        A pin is never drawn sharper than the source supports. The symbol tells you how exact the
        underlying record is.
      </Text>
      <ExhibitFrame
        kind="figure"
        basis="Reading map precision"
        testID="methodology-figure-precision"
      >
        <View style={styles.diagramBody}>
          {PRECISION_EXAMPLES.map((item) => (
            <PrecisionPlate
              key={item.mark}
              mark={item.mark}
              label={item.label}
              testID={`methodology-precision-plate-${item.mark}`}
            />
          ))}
          <Text variant="caption" colorRole="inkMuted" testID="methodology-precision-note">
            {MAP_PRECISION_PRIVACY_NOTE}
          </Text>
        </View>
      </ExhibitFrame>
    </View>
  );
}

/** All four visual Methodology figures rendered in reading order. */
export function MethodologyFigures() {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  return (
    <View style={styles.stack} testID="methodology-figures">
      <VerificationGatesFigure onInspect={setLightboxIndex} />
      <CorroborationFigure onInspect={setLightboxIndex} />
      <CatalogSurfacesFigure onInspect={setLightboxIndex} />
      <MapPrecisionFigure />
      {lightboxIndex !== null ? (
        <ExhibitLightbox
          visible
          items={METHODOLOGY_LIGHTBOX_ITEMS}
          index={lightboxIndex}
          onIndexChange={setLightboxIndex}
          onClose={() => setLightboxIndex(null)}
          testID="methodology-exhibit-lightbox"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: space['4'],
  },
  section: {
    gap: space['2'],
  },
  diagramBody: {
    gap: space['3'],
  },
  list: {
    gap: 0,
  },
  gateRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space['3'],
    paddingVertical: space['2'],
  },
  stepCode: {
    minWidth: 24,
    paddingTop: 2,
    letterSpacing: 0.5,
  },
  rowText: {
    flex: 1,
    gap: space['1'],
  },
  corrobContainer: {
    gap: space['3'],
  },
  corrobRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  corrobPanel: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    padding: space['2'],
    gap: space['2'],
  },
  corrobPanelHalf: {
    flex: 1,
  },
  surfaceRow: {
    paddingVertical: space['2'],
    gap: space['1'],
  },
  inspectHintBar: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['1'],
  },
  inspectHintLabel: {
    fontWeight: '600',
  },
});
