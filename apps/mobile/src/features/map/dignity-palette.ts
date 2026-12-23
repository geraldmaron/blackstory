/**
 * Map color palette for the Day/Night Atlas plate (docs/ui/patterns-place-map.md,
 * docs/ui/DESIGN.md §7.1).
 *
 * Mirrors `plateForScheme` in `apps/web/src/lib/map-experience/dignity-style.ts`:
 * - Light (Day Atlas): archival paper land (#fbf8f2), stone-sand water (#cbbfad),
 *   ink waterlines and ink type (#2e2a24), copper marks with black-ink keylines.
 * - Dark (Night Atlas): charcoal land (#38332d), ink-black water (#0a0a0a),
 *   paper waterlines and paper type (#f4efe5), copper marks with paper keylines.
 *
 * Every plate role comes from the generated `@/ui` tokens (`mapColors`, `brandCore`,
 * `themeColors`), keeping web and mobile aligned on one token source of truth.
 */
import { brandCore, mapColors, themeColors } from '@/ui';

export type MapColorScheme = 'light' | 'dark';

/** Place-token hit radii by record count (three steps, matching web `CLUSTER_RADIUS_BY_COUNT`). */
export const CLUSTER_RADIUS_BY_COUNT: readonly (readonly [minCount: number, radius: number])[] = [
  [0, 11],
  [10, 15],
  [100, 20],
];

/**
 * Scheme-aware atlas plate roles matching `plateForScheme` on web.
 * Copper is reserved strictly for archive data: place counts, precision marks, and selection.
 */
export function plateForScheme(scheme: MapColorScheme) {
  const palette = mapColors[scheme];
  const light = scheme === 'light';
  return {
    scheme,
    /** Land plate (background — OpenMapTiles water polygons cut oceans and lakes through it). */
    land: palette.land,
    /** Water fill (stone-sand by day, ink black by night). */
    ocean: palette.water,
    /** Engraved atlas waterlines inside ocean coasts. */
    waterline: light ? 'rgba(10, 10, 10, 0.3)' : 'rgba(244, 239, 229, 0.24)',
    /** Subtle coastline stroke for orientation across both themes (flat matte). */
    coastline: light ? 'rgba(109, 103, 95, 0.42)' : 'rgba(216, 161, 120, 0.45)',
    /** Quiet landcover tint under water/boundaries. */
    landcover: light ? themeColors.light.surfaceSunken : themeColors.dark.surfaceRaised,
    /** State hairlines. */
    stateBounds: palette.line,
    /** Country borders (heavier than state hairlines). */
    countryBounds: palette.line2,
    /** Continental highways (z6..z8). */
    road: palette.road,
    /** Quiet local streets (z8+). */
    street: light ? 'rgba(10, 10, 10, 0.26)' : 'rgba(244, 239, 229, 0.26)',
    streetCasing: light ? 'rgba(251, 248, 242, 0.65)' : 'rgba(244, 239, 229, 0.14)',
    streetLabel: light ? 'rgba(10, 10, 10, 0.55)' : 'rgba(244, 239, 229, 0.55)',
    /** State and quiet place labels. */
    placeLabel: palette.label,
    /** City, town, and place-token names. */
    placeLabelHi: palette.labelHi,
    /** Halo matched to the land plate so labels sit cleanly on land. */
    placeLabelHalo: palette.halo,
    /** Copper mark ink: solid site disc fill and open area ring stroke. */
    markInk: brandCore.copperPin,
    /** Site disc keyline: black ink by day, archive paper by night. */
    markRing: light ? brandCore.ebonyInk : brandCore.archivePaper,
    /** Copper numeral ink for place tokens (WCAG AA on the plate's land color). */
    tokenCount: light ? themeColors.light.accent : themeColors.dark.accent,
    /** Selection contrast ink (black ink by day, archive paper by night). */
    selected: light ? brandCore.ebonyInk : brandCore.archivePaper,
    /** Navigational copper accent. */
    selectedAccent: brandCore.copperPin,
    /** Spread-site leader lines back to shared true coordinates. */
    leaderLine: brandCore.copperPin,
  } as const;
}

export type MapPlate = { readonly [K in keyof ReturnType<typeof plateForScheme>]: string };

const DARK_PLATE = plateForScheme('dark');

/**
 * Legacy dark-plate snapshot + kind/tone color tokens kept for non-map surfaces
 * (such as list/filter badges) and backward-compatible callers.
 * New map layers should use `plateForScheme(scheme)`.
 */
export const DIGNITY_PALETTE = {
  point: brandCore.copperPin,
  pointHalo: brandCore.sand,
  cluster: brandCore.mahogany,
  clusterText: brandCore.archivePaper,
  selected: DARK_PLATE.selected,
  selectedAccent: DARK_PLATE.selectedAccent,
  land: DARK_PLATE.land,
  ocean: DARK_PLATE.ocean,
  coastline: DARK_PLATE.coastline,
  stateBounds: DARK_PLATE.stateBounds,
  streetCasing: DARK_PLATE.streetCasing,
  street: DARK_PLATE.street,
  streetLabel: DARK_PLATE.streetLabel,
  placeLabel: DARK_PLATE.placeLabel,
  placeLabelHi: DARK_PLATE.placeLabelHi,
  placeLabelHalo: DARK_PLATE.placeLabelHalo,
  kindPerson: brandCore.copperPin,
  kindPlace: '#E09A55',
  kindSchool: '#7A8B52',
  kindOrganization: '#9A5828',
  kindInstitution: '#8B7355',
  kindInstitutionStroke: '#C9BA9A',
  kindEvent: '#D07A32',
  kindLaw: '#356494',
  kindCase: '#7BA8D4',
  kindPublication: '#5C6B4E',
  kindArtifact: '#A68968',
  kindInvention: '#6BA894',
  kindMovement: '#C4683A',
  kindOther: '#6D675F',
  /** Muted charcoal/slate ink (P-04 / brand.md Map dignity forbids alarm hues for violence-adjacent records). */
  kindMassacre: '#5A5550',
  kindPlantation: '#2C2824',
  kindEpicenter: '#C9A227',
} as const;

export const CONFIDENCE_TIER_GLYPH: Readonly<Record<string, string>> = {
  high: '●',
  medium: '◐',
  low: '○',
  unrated: '·',
};

/** Place-token hit radius by count step (matches web `groupRadiusExpression`). */
export function clusterRadiusStepExpression(): readonly unknown[] {
  const [small, medium, large] = CLUSTER_RADIUS_BY_COUNT;
  return [
    'step',
    ['get', 'point_count'],
    small![1],
    medium![0],
    medium![1],
    large![0],
    large![1],
  ] as const;
}

/** @deprecated Alias retained for callers expecting zoom-safe cluster radius expression. */
export function clusterRadiusZoomExpression(): readonly unknown[] {
  return clusterRadiusStepExpression();
}
