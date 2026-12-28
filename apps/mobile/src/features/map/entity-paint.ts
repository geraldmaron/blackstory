/**
 * MapLibre paint expressions for the Place Map (`docs/ui/patterns-place-map.md`,
 * `docs/ui/DESIGN.md` §7.1), matching `apps/web/src/app/map/explore-style.ts`.
 *
 * Precision by shape, copper only:
 *  - Documented site (`dot`: address, site, institution): solid copper disc with
 *    a 2px plate-type keyline (black ink by day, archive paper by night).
 *  - Area or city (`ring`: campus, neighborhood, city): open copper ring.
 *  - County or state (`none`): no point mark; counted in place tokens only.
 *  - Marks scale smoothly from 45% at country zoom (z <= 4) to 100% at z12,
 *    visible at every zoom ("One presentation on every surface").
 *  - Selection grows 1.6x in the record's own shape so a city ring stays a ring.
 *  - Place tokens render as register typography (bold copper numeral + uppercase
 *    plate-ink place name on a land-colored halo), never orange circle bubbles.
 */
import {
  DEFAULT_KIND_ENCODING,
  KIND_ENCODING_ENTRIES,
  KIND_FAMILY_ENTRIES,
  MAP_SEMANTIC_TONE_ENCODING,
} from './kind-encoding';
import {
  clusterRadiusStepExpression,
  DIGNITY_PALETTE,
  plateForScheme,
  type MapPlate,
} from './dignity-palette';
import { MAP_LABEL_BOLD_TEXT_FONT, MAP_LABEL_TEXT_FONT } from './mapConfig';
import {
  markerRadiusExpression,
  markerRadiusPlusExpression,
  markerRadiusPlusScaledExpression,
  MARKER_HALO_OFFSET,
  zoomScaledNumericExpression,
} from './marker-size';
import { precisionsWithMark, type RecordMark } from './place-map';

/** Web `MAP_TYPE` metrics in px (aligned with `apps/web/src/app/map/explore-style.ts`). */
export const MAP_TYPE = {
  count: [12, 14, 16] as const,
  name: [10, 11, 12] as const,
  pin: 12,
  ring: 14,
  keyline: 2,
} as const;

export const PIN_RADIUS_PX = MAP_TYPE.pin / 2;
export const RING_RADIUS_PX = MAP_TYPE.ring / 2;
export const PIN_RING_PX = MAP_TYPE.keyline;
export const RING_STROKE_PX = 2.5;
export const SELECTED_SCALE = 1.6;
export const SELECTED_PIN_RING_PX = 2.5;
export const SELECTED_RING_STROKE_PX = 4;

/** Smooth zoom ramp for record marks: airy on a portrait national frame -> full size at z12. */
export const MARK_SMALL_ZOOM = 3;
export const MARK_MID_ZOOM = 6;
export const MARK_FULL_ZOOM = 12;
export const MARK_SMALL_SCALE = 0.3;
export const MARK_MID_SCALE = 0.55;

/** Below z4.6 state tokens print postal codes (`NY`, `GA`); from z4.6 they print full names. */
export const PLACE_STATE_NAME_MIN_ZOOM = 4.6;

/** Draws a feature only inside its `[minZoom, maxZoom)` band (web `IN_ZOOM_BAND` parity). */
export const IN_ZOOM_BAND = [
  'all',
  ['>=', ['zoom'], ['coalesce', ['get', 'minZoom'], 0]],
  ['<', ['zoom'], ['coalesce', ['get', 'maxZoom'], 99]],
] as const;

/** Solid-fill mark opacity matching web's resting mark weight. */
export const ENTITY_POINT_FILL_OPACITY = 0.85;
/** Legacy export retained for tests referencing hierarchy constants. */
export const ENTITY_HALO_OPACITY = 0.22;
/** Legacy export retained for tests referencing hierarchy constants. */
export const ENTITY_CLUSTER_OPACITY = 0.9;
export const ENTITY_RING_FILL_OPACITY = 0;
export const ENTITY_SELECTED_RADIUS_OFFSET = 6;

function markIs(mark: RecordMark): readonly unknown[] {
  return ['match', ['get', 'precision'], precisionsWithMark(mark), true, false] as const;
}

function byMark(dot: unknown, ring: unknown): readonly unknown[] {
  return ['case', markIs('dot'), dot, ring] as const;
}

function byZoom(small: unknown, mid: unknown, full: unknown): readonly unknown[] {
  return [
    'interpolate',
    ['linear'],
    ['zoom'],
    MARK_SMALL_ZOOM,
    small,
    MARK_MID_ZOOM,
    mid,
    MARK_FULL_ZOOM,
    full,
  ] as const;
}

function byTier(steps: readonly [number, number, number]): readonly unknown[] {
  return ['match', ['get', 'tier'], 2, steps[2], 1, steps[1], steps[0]] as const;
}

/**
 * Harm-adjacent and quiet semantic tones under P-04 (must never pulse or glow copper).
 */
export const QUIET_MAP_TONES = [
  'quiet',
  'massacre',
  'plantation',
  'sensitive',
  'harm',
  'memorial',
  'violence',
] as const;

const QUIET_MAP_TONE_SET: ReadonlySet<string> = new Set(QUIET_MAP_TONES);

/** Quiet paper-white pin fill/stroke for P-04 harm-adjacent records (never copper or alarm red). */
export const QUIET_PIN_PAPER = '#F7F3EE';
/** Muted paper keyline around a selected quiet dot on dark plates. */
export const QUIET_PIN_RING_DARK = '#C4B9AA';

export function isQuietFeature(): readonly unknown[] {
  return [
    'any',
    ['match', ['coalesce', ['get', 'mapTone'], ''], [...QUIET_MAP_TONES], true, false],
    [
      'all',
      ['!=', ['coalesce', ['get', 'sensitivityClass'], ''], ''],
      ['!=', ['coalesce', ['get', 'sensitivityClass'], ''], 'none'],
    ],
  ] as const;
}

/**
 * True when a map feature is harm-adjacent/quiet under P-04 (must never pulse or glow copper).
 */
export function isQuietMapFeature(
  properties: { readonly mapTone?: unknown; readonly sensitivityClass?: unknown } | undefined,
): boolean {
  if (!properties) return false;
  const tone =
    typeof properties.mapTone === 'string' ? properties.mapTone.trim().toLowerCase() : '';
  if (QUIET_MAP_TONE_SET.has(tone)) return true;
  const sensitivity =
    typeof properties.sensitivityClass === 'string'
      ? properties.sensitivityClass.trim().toLowerCase()
      : '';
  return sensitivity.length > 0 && sensitivity !== 'none';
}

/**
 * Luminous radial glow beneath record lights on the Night Stage (web `night-style.ts` `rec-bloom`
 * parity). Zero idle JS animation; quiet paper-white for harm-adjacent records per P-04.
 */
export function nightGlowLayerStyle(plate: MapPlate): Record<string, unknown> {
  return {
    circleRadius: byZoom(
      byMark(PIN_RADIUS_PX * 0.75, RING_RADIUS_PX * 0.6),
      byMark(PIN_RADIUS_PX * 1.6, RING_RADIUS_PX * 1.1),
      byMark(PIN_RADIUS_PX * 3.4, RING_RADIUS_PX * 2.0),
    ),
    circleColor: ['case', isQuietFeature(), '#C4B9AA', '#E69A5C'],
    circleBlur: 0.9,
    circleOpacity:
      plate.scheme === 'dark'
        ? [
            'interpolate',
            ['linear'],
            ['zoom'],
            MARK_SMALL_ZOOM,
            ['case', isQuietFeature(), 0.1, 0.14],
            MARK_MID_ZOOM,
            ['case', isQuietFeature(), 0.12, 0.24],
            MARK_FULL_ZOOM,
            ['case', isQuietFeature(), 0.14, 0.36],
          ]
        : 0,
  };
}

/**
 * Precision-encoded record marks (web `pinPaint` parity):
 *  - Site (`dot`): solid copper disc + plate-type keyline (quiet paper-white for P-04 records)
 *  - Area (`ring`): open copper ring
 *  - Zoom ramp: 30% at portrait national zoom -> 55% at state zoom -> 100% at z12
 */
export function precisionPinLayerStyle(plate: MapPlate): Record<string, unknown> {
  const dotColor = ['case', isQuietFeature(), QUIET_PIN_PAPER, plate.markInk];
  return {
    circleRadius: byZoom(
      byMark(PIN_RADIUS_PX * MARK_SMALL_SCALE, RING_RADIUS_PX * MARK_SMALL_SCALE),
      byMark(PIN_RADIUS_PX * MARK_MID_SCALE, RING_RADIUS_PX * MARK_MID_SCALE),
      byMark(PIN_RADIUS_PX, RING_RADIUS_PX),
    ),
    circleColor: byMark(dotColor, 'rgba(0,0,0,0)'),
    circleOpacity: [
      'interpolate',
      ['linear'],
      ['zoom'],
      MARK_SMALL_ZOOM,
      0.68,
      MARK_MID_ZOOM + 2,
      ENTITY_POINT_FILL_OPACITY,
    ],
    circleStrokeWidth: byZoom(
      byMark(PIN_RING_PX * 0.4, RING_STROKE_PX * 0.38),
      byMark(PIN_RING_PX * 0.7, RING_STROKE_PX * 0.65),
      byMark(PIN_RING_PX, RING_STROKE_PX),
    ),
    circleStrokeColor: byMark(plate.markRing, dotColor),
    circleStrokeOpacity: [
      'interpolate',
      ['linear'],
      ['zoom'],
      MARK_SMALL_ZOOM,
      0.72,
      MARK_MID_ZOOM + 2,
      0.95,
    ],
  };
}

/**
 * Selected record mark (web `EXPLORE_SELECTED_POINT_LAYER_ID` parity):
 * grows 1.6x in its own shape — a site disc stays a solid disc with a crisp keyline,
 * and an area/city ring stays an open ring so selection never sharpens precision.
 * Harm-adjacent/quiet records stay quiet paper-white (non-copper) per P-04 & Amendment 2026-12-23.
 */
export function precisionSelectedLayerStyle(plate: MapPlate): Record<string, unknown> {
  const selectedInk = ['case', isQuietFeature(), QUIET_PIN_PAPER, plate.markInk];
  const quietDotRing = plate.scheme === 'dark' ? QUIET_PIN_RING_DARK : plate.markRing;
  const selectedDotRing = ['case', isQuietFeature(), quietDotRing, plate.markRing];
  return {
    circleRadius: byMark(PIN_RADIUS_PX * SELECTED_SCALE, RING_RADIUS_PX * SELECTED_SCALE),
    circleColor: byMark(selectedInk, 'rgba(0,0,0,0)'),
    circleOpacity: 1,
    circleStrokeWidth: byMark(SELECTED_PIN_RING_PX, SELECTED_RING_STROKE_PX),
    circleStrokeColor: byMark(selectedDotRing, selectedInk),
    circleStrokeOpacity: 1,
  };
}

/**
 * Transparent hit target behind each place token so tapping a state or square
 * register entry triggers drill-in reliably with zero orange circle bubble.
 */
export function placeTokenHitLayerStyle(plate: MapPlate): Record<string, unknown> {
  return {
    circleRadius: clusterRadiusStepExpression(),
    circleColor: plate.markInk,
    circleOpacity: 0.01,
    circleStrokeWidth: 0,
  };
}

/**
 * Register-style place token typography (web `place-labels.ts` + `explore-style.ts`
 * parity): bold copper abbreviated numeral beside uppercase plate-ink place name
 * (postal code below z4.6, full name from z4.6; numeral-only for grid squares),
 * both framed by a crisp land-colored halo.
 */
export function placeTokenLabelLayerStyle(plate: MapPlate): Record<string, unknown> {
  const countStyle = {
    'text-color': plate.tokenCount,
    'text-font': ['literal', [...MAP_LABEL_BOLD_TEXT_FONT]],
    'font-scale': 1.15,
  };
  const nameStyle = {
    'text-color': plate.placeLabelHi,
    'text-font': ['literal', [...MAP_LABEL_TEXT_FONT]],
    'font-scale': 0.86,
  };
  const separator = ['case', ['!=', ['get', 'mapName'], ''], ' ', ''];

  // MapLibre Native requires `["zoom"]` to be the input of a TOP-LEVEL `step` or
  // `interpolate` expression — never nested inside `format`.
  const nationalFormat = [
    'format',
    ['get', 'point_count_abbreviated'],
    countStyle,
    separator,
    {},
    ['upcase', ['case', ['==', ['get', 'level'], 'state'], ['get', 'postal'], ['get', 'mapName']]],
    nameStyle,
  ];
  const regionalFormat = [
    'format',
    ['get', 'point_count_abbreviated'],
    countStyle,
    separator,
    {},
    ['upcase', ['get', 'mapName']],
    nameStyle,
  ];

  return {
    textField: ['step', ['zoom'], nationalFormat, PLACE_STATE_NAME_MIN_ZOOM, regionalFormat],
    textFont: [...MAP_LABEL_BOLD_TEXT_FONT],
    textSize: byTier(MAP_TYPE.count),
    textColor: plate.tokenCount,
    textHaloColor: plate.placeLabelHalo,
    textHaloWidth: 2.2,
    textHaloBlur: 0,
    textLetterSpacing: 0.04,
    textPadding: 2,
    textAllowOverlap: false,
    symbolSortKey: ['-', 0, ['coalesce', ['get', 'point_count'], 0]],
  };
}

/** Thin copper leader lines from spread coincident sites back to their shared true point. */
export function placeLeaderLayerStyle(plate: MapPlate): Record<string, unknown> {
  return {
    lineColor: plate.leaderLine,
    lineWidth: 1,
    lineOpacity: 0.55,
  };
}

/**
 * Flat-matte outer orientation ring for the device's on-device location marker.
 * Uses plate ink/paper (never alarm hues or glows) so it stays distinct from
 * copper archive record marks across both Day Atlas and Night Atlas themes.
 */
export function userLocationHaloLayerStyle(plate: MapPlate): Record<string, unknown> {
  return {
    circleRadius: 15,
    circleColor: plate.selected,
    circleOpacity: 0.14,
    circleStrokeWidth: 1.5,
    circleStrokeColor: plate.selected,
    circleStrokeOpacity: 0.45,
  };
}

/** Flat-matte inner dot for the device's on-device location marker. */
export function userLocationDotLayerStyle(plate: MapPlate): Record<string, unknown> {
  return {
    circleRadius: 6,
    circleColor: plate.selected,
    circleOpacity: 1,
    circleStrokeWidth: 2.5,
    circleStrokeColor: plate.land,
    circleStrokeOpacity: 1,
  };
}

// ---------------------------------------------------------------------------
// Selected pulse ring (gentle copper orientation ring around the selected mark;
// runs only while a record is selected and `!reduceMotion`).
// ---------------------------------------------------------------------------

export const ENTITY_SELECTED_PULSE_DURATION_MS = 1800;
export const ENTITY_SELECTED_PULSE_SCALE_FROM = 1;
export const ENTITY_SELECTED_PULSE_SCALE_TO = 2.1;
export const ENTITY_SELECTED_PULSE_OPACITY_FROM = 0.9;
export const ENTITY_SELECTED_PULSE_OPACITY_TO = 0.12;
export const ENTITY_SELECTED_PULSE_STATIC_SCALE = 1.35;
export const ENTITY_SELECTED_PULSE_STATIC_OPACITY = 0.85;

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

/** Cosine ease-in-out over `[0, 1]`; symmetric acceleration in and out. */
export function pulseEaseInOut(progress: number): number {
  const clamped = clamp01(progress);
  return (1 - Math.cos(clamped * Math.PI)) / 2;
}

function lerp(from: number, to: number, eased: number): number {
  return from + (to - from) * eased;
}

export function entitySelectedPulseLayerStyle(progress: number): Record<string, unknown> {
  const eased = pulseEaseInOut(progress);
  const scale = lerp(ENTITY_SELECTED_PULSE_SCALE_FROM, ENTITY_SELECTED_PULSE_SCALE_TO, eased);
  const opacity = lerp(ENTITY_SELECTED_PULSE_OPACITY_FROM, ENTITY_SELECTED_PULSE_OPACITY_TO, eased);
  return {
    circleColor: 'transparent',
    circleRadius: markerRadiusPlusScaledExpression(ENTITY_SELECTED_RADIUS_OFFSET, scale),
    circleStrokeColor: DIGNITY_PALETTE.selectedAccent,
    circleStrokeWidth: zoomScaledNumericExpression(2),
    circleStrokeOpacity: opacity,
    circleOpacity: 0,
  } as const;
}

export function entitySelectedPulseStaticLayerStyle(): Record<string, unknown> {
  return {
    circleColor: 'transparent',
    circleRadius: markerRadiusPlusScaledExpression(
      ENTITY_SELECTED_RADIUS_OFFSET,
      ENTITY_SELECTED_PULSE_STATIC_SCALE,
    ),
    circleStrokeColor: DIGNITY_PALETTE.selectedAccent,
    circleStrokeWidth: zoomScaledNumericExpression(2),
    circleStrokeOpacity: ENTITY_SELECTED_PULSE_STATIC_OPACITY,
    circleOpacity: 0,
  } as const;
}

// ---------------------------------------------------------------------------
// Default scheme-bound constants & legacy kind helpers kept for callers/tests
// ---------------------------------------------------------------------------

const DARK_PLATE = plateForScheme('dark');

/** Kind-family shade expression (retained for callers inspecting legacy encoding). */
export function kindColorExpression(): readonly unknown[] {
  const semanticCases = Object.entries(MAP_SEMANTIC_TONE_ENCODING).flatMap(([tone, entry]) => [
    tone,
    entry.shade,
  ]);
  const kindCases = KIND_FAMILY_ENTRIES.flatMap(([family, entry]) => [family, entry.shade]);
  return [
    'case',
    ['has', 'shade'],
    ['get', 'shade'],
    ['has', 'mapTone'],
    ['match', ['get', 'mapTone'], ...semanticCases, DEFAULT_KIND_ENCODING.shade],
    [
      'match',
      ['coalesce', ['get', 'kindFamily'], ['get', 'kind']],
      ...kindCases,
      DEFAULT_KIND_ENCODING.shade,
    ],
  ] as const;
}

export function kindFillOpacityExpression(): readonly unknown[] {
  const cases = KIND_ENCODING_ENTRIES.flatMap(([kind]) => [kind, ENTITY_POINT_FILL_OPACITY]);
  return ['match', ['get', 'kind'], ...cases, ENTITY_POINT_FILL_OPACITY] as const;
}

export const ENTITY_POINT_LAYER_STYLE = precisionPinLayerStyle(DARK_PLATE);

export const ENTITY_HALO_LAYER_STYLE = {
  circleColor: DARK_PLATE.markInk,
  circleRadius: markerRadiusPlusExpression(MARKER_HALO_OFFSET),
  circleOpacity: ENTITY_HALO_OPACITY,
  circleStrokeWidth: 0,
} as const;

export const ENTITY_EVENT_GLYPH_LAYER_STYLE = {
  circleColor: DARK_PLATE.markInk,
  circleRadius: markerRadiusExpression(),
  circleOpacity: 0,
  circleStrokeColor: DARK_PLATE.markInk,
  circleStrokeWidth: zoomScaledNumericExpression(1.5),
  circleStrokeOpacity: 0.9,
} as const;

export const ENTITY_SELECTED_LAYER_STYLE = {
  circleColor: 'transparent',
  circleRadius: markerRadiusPlusExpression(ENTITY_SELECTED_RADIUS_OFFSET),
  circleStrokeColor: DIGNITY_PALETTE.selectedAccent,
  circleStrokeWidth: zoomScaledNumericExpression(2.5),
  circleStrokeOpacity: 1,
  circleOpacity: 1,
} as const;

export const ENTITY_SELECTED_INNER_LAYER_STYLE = {
  circleColor: 'transparent',
  circleRadius: markerRadiusPlusExpression(3),
  circleStrokeColor: DIGNITY_PALETTE.selected,
  circleStrokeWidth: zoomScaledNumericExpression(1.5),
  circleStrokeOpacity: 0.95,
  circleOpacity: 1,
} as const;

export const ENTITY_CLUSTER_LAYER_STYLE = placeTokenHitLayerStyle(DARK_PLATE);
