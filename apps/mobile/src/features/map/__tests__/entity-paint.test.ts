/**
 * Entity paint + selection hierarchy for the native Explore plate.
 */
import {
  ENTITY_CLUSTER_OPACITY,
  ENTITY_POINT_FILL_OPACITY,
  ENTITY_SELECTED_INNER_LAYER_STYLE,
  ENTITY_SELECTED_LAYER_STYLE,
  ENTITY_SELECTED_RADIUS_OFFSET,
  ENTITY_SELECTED_PULSE_OPACITY_FROM,
  ENTITY_SELECTED_PULSE_OPACITY_TO,
  ENTITY_SELECTED_PULSE_SCALE_FROM,
  ENTITY_SELECTED_PULSE_SCALE_TO,
  ENTITY_SELECTED_PULSE_STATIC_OPACITY,
  ENTITY_SELECTED_PULSE_STATIC_SCALE,
  QUIET_MAP_TONES,
  QUIET_PIN_PAPER,
  QUIET_PIN_RING_DARK,
  entitySelectedPulseLayerStyle,
  entitySelectedPulseStaticLayerStyle,
  isQuietFeature,
  isQuietMapFeature,
  placeTokenHitLayerStyle,
  placeTokenLabelLayerStyle,
  precisionPinLayerStyle,
  precisionSelectedLayerStyle,
  pulseEaseInOut,
} from '../entity-paint';
import { DIGNITY_PALETTE, plateForScheme } from '../dignity-palette';
import { MARKER_ZOOM_SCALE_STOPS } from '../marker-size';

/**
 * Recursively asserts that `["zoom"]` never appears below the top-level
 * `step` or `interpolate` input slot — MapLibre Native throws an
 * `NSInvalidArgumentException` if `["zoom"]` is nested inside `format`, `case`,
 * arithmetic, or a filter.
 */
function assertNoNestedZoomExpression(expr: unknown, isTopLevel = true): void {
  if (!Array.isArray(expr)) {
    if (expr && typeof expr === 'object') {
      for (const value of Object.values(expr)) {
        assertNoNestedZoomExpression(value, false);
      }
    }
    return;
  }
  const op = expr[0];
  if (op === 'zoom') {
    throw new Error('Found ["zoom"] outside a top-level step/interpolate input.');
  }
  if (isTopLevel && op === 'step' && Array.isArray(expr[1]) && expr[1][0] === 'zoom') {
    for (let i = 2; i < expr.length; i += 1) assertNoNestedZoomExpression(expr[i], false);
    return;
  }
  if (isTopLevel && op === 'interpolate' && Array.isArray(expr[2]) && expr[2][0] === 'zoom') {
    for (let i = 3; i < expr.length; i += 1) assertNoNestedZoomExpression(expr[i], false);
    return;
  }
  for (const item of expr) {
    assertNoNestedZoomExpression(item, false);
  }
}

describe('entity paint hierarchy', () => {
  it('keeps unclustered fills readable on the dark plate without going fully opaque', () => {
    expect(ENTITY_POINT_FILL_OPACITY).toBeGreaterThanOrEqual(0.6);
    expect(ENTITY_POINT_FILL_OPACITY).toBeLessThan(1);
    expect(ENTITY_CLUSTER_OPACITY).toBeGreaterThan(ENTITY_POINT_FILL_OPACITY);
  });

  it('selected outer ring is copper accent with a larger radius offset than the inner paper ring', () => {
    expect(ENTITY_SELECTED_LAYER_STYLE.circleStrokeColor).toBe(DIGNITY_PALETTE.selectedAccent);
    expect(ENTITY_SELECTED_INNER_LAYER_STYLE.circleStrokeColor).toBe(DIGNITY_PALETTE.selected);
    expect(ENTITY_SELECTED_RADIUS_OFFSET).toBeGreaterThan(3);
    expect(JSON.stringify(ENTITY_SELECTED_LAYER_STYLE.circleRadius)).toContain(
      String(ENTITY_SELECTED_RADIUS_OFFSET),
    );
  });
  it('uses a dignified muted charcoal ink for massacre/atrocity rather than an alarm red hue (P-04)', () => {
    expect(DIGNITY_PALETTE.kindMassacre).toBe('#5A5550');
  });

  it('classifies all P-04 harm-adjacent map tones and violence sensitivityClass as quiet', () => {
    for (const tone of QUIET_MAP_TONES) {
      expect(isQuietMapFeature({ mapTone: tone })).toBe(true);
    }
    expect(isQuietMapFeature({ sensitivityClass: 'violence' })).toBe(true);
    expect(isQuietMapFeature({ mapTone: 'epicenter' })).toBe(false);
    expect(isQuietMapFeature({ mapTone: undefined, sensitivityClass: 'none' })).toBe(false);
    expect(isQuietMapFeature(undefined)).toBe(false);
  });

  it('keeps selected harm-adjacent/quiet pins quiet paper-white (non-copper) on both plates (P-04)', () => {
    const quietExpr = isQuietFeature();
    for (const scheme of ['light', 'dark'] as const) {
      const plate = plateForScheme(scheme);
      const selected = precisionSelectedLayerStyle(plate);
      const colorJson = JSON.stringify(selected.circleColor);
      const strokeJson = JSON.stringify(selected.circleStrokeColor);
      expect(colorJson).toContain(JSON.stringify(quietExpr));
      expect(colorJson).toContain(QUIET_PIN_PAPER);
      expect(strokeJson).toContain(JSON.stringify(quietExpr));
      expect(strokeJson).toContain(QUIET_PIN_PAPER);
      if (scheme === 'dark') {
        expect(strokeJson).toContain(QUIET_PIN_RING_DARK);
      }
    }
  });
});

describe('selected pulse ring', () => {
  it('eases monotonically from 0 to 1 across the loop', () => {
    expect(pulseEaseInOut(0)).toBe(0);
    expect(pulseEaseInOut(1)).toBeCloseTo(1);
    expect(pulseEaseInOut(0.5)).toBeCloseTo(0.5);
    expect(pulseEaseInOut(0.25)).toBeLessThan(pulseEaseInOut(0.5));
    expect(pulseEaseInOut(0.5)).toBeLessThan(pulseEaseInOut(0.75));
  });

  it('scales the ring up and fades it out as progress advances (copper accent, single feature)', () => {
    const start = entitySelectedPulseLayerStyle(0) as {
      circleRadius: readonly unknown[];
      circleStrokeColor: string;
      circleStrokeOpacity: number;
    };
    const end = entitySelectedPulseLayerStyle(1) as {
      circleRadius: readonly unknown[];
      circleStrokeColor: string;
      circleStrokeOpacity: number;
    };

    expect(start.circleStrokeColor).toBe(DIGNITY_PALETTE.selectedAccent);
    expect(start.circleStrokeOpacity).toBeCloseTo(ENTITY_SELECTED_PULSE_OPACITY_FROM);
    expect(end.circleStrokeOpacity).toBeCloseTo(ENTITY_SELECTED_PULSE_OPACITY_TO);
    expect(end.circleStrokeOpacity).toBeLessThan(start.circleStrokeOpacity);

    // The pulse's scale-over-time factor is baked into EACH zoom stop (not
    // multiplied onto the finished zoom `interpolate` afterward) — MapLibre
    // requires a `["zoom"]` read to be the input of a TOP-LEVEL
    // interpolate/step; this is a regression guard for the exact native crash
    // ("zoom expression may only be used as input to a top-level interpolate
    // or step expression") a naive `['*', <zoom expr>, scale]` would throw.
    expect(start.circleRadius[0]).toBe('interpolate');
    expect(start.circleRadius[2]).toEqual(['zoom']);
    const startJson = JSON.stringify(start.circleRadius);
    const endJson = JSON.stringify(end.circleRadius);
    for (const [, zoomScale] of MARKER_ZOOM_SCALE_STOPS) {
      expect(startJson).toContain(String(zoomScale * ENTITY_SELECTED_PULSE_SCALE_FROM));
      expect(endJson).toContain(String(zoomScale * ENTITY_SELECTED_PULSE_SCALE_TO));
    }
  });

  it('renders a fixed, enlarged, non-animating ring under reduced motion', () => {
    const staticStyle = entitySelectedPulseStaticLayerStyle() as {
      circleRadius: readonly unknown[];
      circleStrokeColor: string;
      circleStrokeOpacity: number;
    };
    expect(staticStyle.circleStrokeColor).toBe(DIGNITY_PALETTE.selectedAccent);
    expect(staticStyle.circleStrokeOpacity).toBe(ENTITY_SELECTED_PULSE_STATIC_OPACITY);
    expect(staticStyle.circleRadius[0]).toBe('interpolate');
    const staticJson = JSON.stringify(staticStyle.circleRadius);
    for (const [, zoomScale] of MARKER_ZOOM_SCALE_STOPS) {
      expect(staticJson).toContain(String(zoomScale * ENTITY_SELECTED_PULSE_STATIC_SCALE));
    }
  });
});

describe('MapLibre Native expression safety', () => {
  it('never nests ["zoom"] below a top-level step or interpolate in any paint style', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const plate = plateForScheme(scheme);
      const styles = [
        precisionPinLayerStyle(plate),
        precisionSelectedLayerStyle(plate),
        placeTokenHitLayerStyle(plate),
        placeTokenLabelLayerStyle(plate),
      ];
      for (const style of styles) {
        for (const value of Object.values(style)) {
          expect(() => assertNoNestedZoomExpression(value, true)).not.toThrow();
        }
      }
    }
  });
});
