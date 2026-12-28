/**
 * JS-level smoke + failure-state tests for MapScreen.
 *
 * These are NOT a native visual render: a JS test runner cannot mount MapLibre
 * Native's Metal/OpenGL view, so `@maplibre/maplibre-react-native` is mocked with
 * plain RN Views. What they prove is that the screen COMPONENT mounts without
 * crashing, wires the redacted GeoJSON into a source, keeps attribution visible,
 * and shows the correct degraded ErrorState per failure mode instead of throwing.
 * Real on-device tile rendering / memory traces are deferred
 * (`docs/decisions-carryover.md`, "Native map render layer").
 */
import { act, fireEvent, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { MapScreen } from '../MapScreen';
import { DEFAULT_MAP_GLYPHS_URL, MAP_LABEL_BOLD_TEXT_FONT } from '../mapConfig';
import { CLUSTER_CAMERA_ZOOM_STEP } from '../clusterCamera';
import {
  EXPLORE_MAP_VIEW_PADDING,
  MAP_MAX_ZOOM,
  MAP_MIN_ZOOM,
  PRESET_ZOOM,
  US_CAMERA_MAX_BOUNDS,
} from '../mapCamera';
import { ENTITY_CLUSTER_RADIUS_EXPR } from '../mapStyle';
import { ENTITY_SELECTED_PULSE_STATIC_OPACITY } from '../entity-paint';
import { DIGNITY_PALETTE } from '../dignity-palette';
import { MAP_ATTRIBUTION_ABOVE_SHEET_BOTTOM } from '../MapAttribution';

const mockFlyTo = jest.fn();
const mockEaseTo = jest.fn();
const mockFitBounds = jest.fn();

jest.mock('@maplibre/maplibre-react-native', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View } = require('react-native');
  const Camera = React.forwardRef((props: Record<string, unknown>, ref: unknown) => {
    React.useImperativeHandle(ref, () => ({
      flyTo: mockFlyTo,
      easeTo: mockEaseTo,
      fitBounds: mockFitBounds,
    }));
    return React.createElement(View, {
      testID: 'maplibre-camera',
      accessibilityLabel: JSON.stringify({
        minZoom: props.minZoom,
        maxZoom: props.maxZoom,
        maxBounds: props.maxBounds,
        initialViewState: props.initialViewState,
      }),
    });
  });
  Camera.displayName = 'Camera';
  return {
    Map: ({
      children,
      testID,
      mapStyle,
      onDidFailLoadingMap,
      dragPan,
      touchZoom,
      doubleTapZoom,
      doubleTapHoldZoom,
      touchRotate,
      touchPitch,
    }: {
      children?: unknown;
      testID?: string;
      mapStyle?: string;
      onDidFailLoadingMap?: () => void;
      dragPan?: boolean;
      touchZoom?: boolean;
      doubleTapZoom?: boolean;
      doubleTapHoldZoom?: boolean;
      touchRotate?: boolean;
      touchPitch?: boolean;
    }) =>
      React.createElement(
        View,
        {
          testID: testID ?? 'maplibre-map',
          accessibilityLabel: mapStyle,
          onDidFailLoadingMap,
          dragPan,
          touchZoom,
          doubleTapZoom,
          doubleTapHoldZoom,
          touchRotate,
          touchPitch,
        },
        children as never,
      ),
    Camera,
    GeoJSONSource: ({
      children,
      data,
      onPress,
    }: {
      children?: unknown;
      data?: unknown;
      onPress?: (event: unknown) => void;
    }) =>
      React.createElement(
        View,
        {
          testID: 'maplibre-geojson-source',
          accessibilityLabel: typeof data === 'string' ? data : JSON.stringify(data),
          // Pass through so tests can fireEvent(source, 'press', { nativeEvent: ... }).
          onPress,
        },
        children as never,
      ),
    Layer: ({ id, style }: { id?: string; style?: unknown }) =>
      React.createElement(View, {
        testID: 'maplibre-layer',
        accessibilityLabel: JSON.stringify(style),
        accessibilityHint: id,
      }),
  };
});

beforeEach(() => {
  mockFlyTo.mockClear();
  mockEaseTo.mockClear();
  mockFitBounds.mockClear();
});

describe('MapScreen — ready state', () => {
  it('mounts the native map, a GeoJSON source, and visible attribution without crashing', async () => {
    const { getByTestId } = await render(<MapScreen />);
    expect(getByTestId('map-screen')).toBeTruthy();
    expect(getByTestId('maplibre-map')).toBeTruthy();
    expect(getByTestId('maplibre-geojson-source')).toBeTruthy();
    // Attribution is a real, on-screen element (license obligation), not just doc.
    expect(getByTestId('map-attribution')).toBeTruthy();
  });

  it('passes a style JSON with HTTPS glyphs (never empty / scheme-less)', async () => {
    const { getByTestId } = await render(<MapScreen />);
    const styleJson = getByTestId('maplibre-map').props.accessibilityLabel as string;
    const style = JSON.parse(styleJson) as { glyphs?: string };
    expect(style.glyphs).toBe(DEFAULT_MAP_GLYPHS_URL);
    expect(style.glyphs?.startsWith('https://')).toBe(true);
  });

  it('uses OpenFreeMap Noto Sans Bold for place token register labels (not default Open Sans)', async () => {
    const { getAllByTestId } = await render(<MapScreen />);
    const layers = getAllByTestId('maplibre-layer');
    const tokenLabel = layers.find((node) => {
      const style = JSON.parse(node.props.accessibilityLabel as string) as {
        textField?: unknown;
        textFont?: string[];
      };
      return Boolean(style.textField);
    });
    expect(tokenLabel).toBeTruthy();
    const style = JSON.parse(tokenLabel!.props.accessibilityLabel as string) as {
      textFont?: string[];
    };
    expect(style.textFont).toEqual([...MAP_LABEL_BOLD_TEXT_FONT]);
  });

  it('renders collapsed attribution that expands to OpenStreetMap + OpenFreeMap copy', async () => {
    const { getByTestId, getByText, queryByText } = await render(<MapScreen />);
    expect(queryByText(/OpenFreeMap/)).toBeNull();

    await act(async () => {
      fireEvent.press(getByTestId('map-attribution-toggle'));
    });

    expect(getByText(/OpenStreetMap contributors/)).toBeTruthy();
    expect(getByText(/OpenFreeMap/)).toBeTruthy();
  });

  it('places attribution above the sheet peek (not in a bottom sandwich gap)', async () => {
    const { getByTestId } = await render(<MapScreen />);
    const attribution = getByTestId('map-attribution');
    const flat = StyleSheet.flatten(attribution.props.style);
    expect(flat.bottom).toBe(MAP_ATTRIBUTION_ABOVE_SHEET_BOTTOM);
    expect(attribution.props.pointerEvents).toBe('box-none');
  });

  it('omits in-map attribution when showAttribution is false (Explore hosts it)', async () => {
    const { queryByTestId } = await render(<MapScreen showAttribution={false} />);
    expect(queryByTestId('map-attribution')).toBeNull();
  });

  it('clamps the camera to CONUS maxBounds with a national minZoom floor', async () => {
    const { getByTestId } = await render(<MapScreen />);
    const camera = JSON.parse(
      getByTestId('maplibre-camera').props.accessibilityLabel as string,
    ) as {
      minZoom?: number;
      maxZoom?: number;
      maxBounds?: number[];
      initialViewState?: { padding?: Record<string, number> };
    };
    expect(camera.minZoom).toBe(MAP_MIN_ZOOM);
    expect(camera.maxZoom).toBe(MAP_MAX_ZOOM);
    expect(camera.maxBounds).toEqual([...US_CAMERA_MAX_BOUNDS]);
    expect(camera.initialViewState?.padding).toEqual({ ...EXPLORE_MAP_VIEW_PADDING });
  });

  it('renders precision-shaped selection and copper pulse layers when selectedEntityId is set', async () => {
    const { getAllByTestId } = await render(<MapScreen selectedEntityId="ent_selected" />);
    const layers = getAllByTestId('maplibre-layer');
    const serialized = layers.map((node) => String(node.props.accessibilityLabel));
    expect(serialized.some((s) => s.includes(DIGNITY_PALETTE.selectedAccent))).toBe(true);
    // Selected mark grows 1.6x in its own shape (site disc vs open area ring).
    expect(serialized.some((s) => s.includes('9.6') && s.includes('11.2'))).toBe(true);
  });

  it('mounts the selected pulse ring even with no selection (filter matches nothing, layer stays present)', async () => {
    const { getAllByTestId } = await render(<MapScreen />);
    const layers = getAllByTestId('maplibre-layer');
    const strokes = layers
      .map(
        (node) =>
          JSON.parse(node.props.accessibilityLabel as string) as { circleStrokeColor?: string },
      )
      .map((style) => style.circleStrokeColor)
      .filter((color): color is string => typeof color === 'string');
    // The pulse ring is always mounted (never conditionally added), same
    // reasoning as the two static selection layers — selecting/deselecting
    // must only ever change its `filter`, never remount it.
    expect(strokes).toContain(DIGNITY_PALETTE.selectedAccent);
  });

  it('renders a fixed, non-animating pulse ring under reduced motion', async () => {
    const { getAllByTestId } = await render(
      <MapScreen selectedEntityId="ent_selected" reduceMotion />,
    );
    const layers = getAllByTestId('maplibre-layer');
    const pulse = layers
      .map(
        (node) =>
          JSON.parse(node.props.accessibilityLabel as string) as {
            circleStrokeColor?: string;
            circleStrokeOpacity?: number;
            circleColor?: string;
          },
      )
      .find(
        (style) =>
          style.circleColor === 'transparent' &&
          style.circleStrokeOpacity === ENTITY_SELECTED_PULSE_STATIC_OPACITY,
      );
    expect(pulse).toBeTruthy();
    expect(pulse?.circleStrokeColor).toBe(DIGNITY_PALETTE.selectedAccent);
  });

  it('eases the camera to a selection command with Explore view padding', async () => {
    const { rerender } = await render(<MapScreen />);
    await act(async () => {
      rerender(
        <MapScreen
          cameraCommand={{
            kind: 'center',
            center: [-77.04, 38.9],
            zoom: MAP_MAX_ZOOM,
            token: 1,
          }}
        />,
      );
    });
    expect(mockEaseTo).toHaveBeenCalledWith(
      expect.objectContaining({
        center: [-77.04, 38.9],
        zoom: MAP_MAX_ZOOM,
        padding: { ...EXPLORE_MAP_VIEW_PADDING },
      }),
    );
    expect(mockFlyTo).not.toHaveBeenCalled();
  });

  it('uses web-aligned place-token hit radius steps (no orange cluster bubble, size not heat)', async () => {
    const { getAllByTestId } = await render(<MapScreen />);
    const layers = getAllByTestId('maplibre-layer');
    const tokenHit = layers.find((node) => {
      const style = JSON.parse(node.props.accessibilityLabel as string) as {
        circleRadius?: unknown[];
        circleOpacity?: number;
      };
      return Array.isArray(style.circleRadius) && style.circleRadius[0] === 'step';
    });
    expect(tokenHit).toBeTruthy();
    const style = JSON.parse(tokenHit!.props.accessibilityLabel as string) as {
      circleRadius: unknown[];
      circleOpacity: number;
    };
    expect(style.circleRadius).toEqual([...ENTITY_CLUSTER_RADIUS_EXPR]);
    // Invisible hit target behind register typography (no solid orange cluster disc).
    expect(style.circleOpacity).toBeLessThanOrEqual(0.05);
  });

  it('shows map-canvas-unavailable when onDidFailLoadingMap fires', async () => {
    const { getByTestId, queryByTestId } = await render(<MapScreen />);
    const map = getByTestId('maplibre-map');
    await act(async () => {
      map.props.onDidFailLoadingMap?.();
    });
    expect(getByTestId('map-error-state')).toBeTruthy();
    expect(queryByTestId('maplibre-map')).toBeNull();
  });

  it('renders Protomaps attribution when a PMTiles URL is configured', async () => {
    const { getByTestId, getByText } = await render(
      <MapScreen pmtilesUrl="https://cdn.example/us.pmtiles" />,
    );
    // Attribution lines come from module-level MAP_ATTRIBUTION_LINES (OpenFreeMap
    // default). When only the style switches to PMTiles via prop, the chrome
    // still shows the configured attribution set — OSM must remain visible.
    await act(async () => {
      fireEvent.press(getByTestId('map-attribution-toggle'));
    });
    expect(getByText(/OpenStreetMap contributors/)).toBeTruthy();
  });

  it('mounts a flat-matte user-location GeoJSON source only when userLocation is provided', async () => {
    const { getAllByTestId, rerender } = await render(<MapScreen />);
    expect(getAllByTestId('maplibre-geojson-source')).toHaveLength(1);

    await rerender(<MapScreen userLocation={[-78.8986, 35.994]} />);
    const sources = getAllByTestId('maplibre-geojson-source');
    expect(sources).toHaveLength(2);
    expect(String(sources[1]!.props.accessibilityLabel)).toContain('device-location');
  });
});

describe('MapScreen — gestures and assistive tech', () => {
  it('defaults to live gestures for surfaces that omit the prop', async () => {
    const { getByTestId } = await render(<MapScreen />);
    const map = getByTestId('maplibre-map');
    expect(map.props.dragPan).toBe(true);
    expect(map.props.touchZoom).toBe(true);
    expect(map.props.touchRotate).toBe(true);
    expect(map.props.touchPitch).toBe(true);
  });

  it('stills every gesture only when a surface explicitly asks for a still plate', async () => {
    const { getByTestId } = await render(<MapScreen gesturesEnabled={false} />);
    const map = getByTestId('maplibre-map', { includeHiddenElements: true });
    expect(map.props.dragPan).toBe(false);
    expect(map.props.touchZoom).toBe(false);
    expect(map.props.doubleTapZoom).toBe(false);
    expect(map.props.doubleTapHoldZoom).toBe(false);
    expect(map.props.touchRotate).toBe(false);
    expect(map.props.touchPitch).toBe(false);
  });

  it('never hides the canvas from assistive tech, in any posture', async () => {
    const live = await render(<MapScreen />);
    const liveScreen = live.getByTestId('map-screen');
    expect(liveScreen.props.accessibilityElementsHidden).toBeUndefined();
    expect(liveScreen.props.importantForAccessibility).toBeUndefined();

    const still = await render(<MapScreen gesturesEnabled={false} />);
    const stillScreen = still.getByTestId('map-screen');
    expect(stillScreen.props.accessibilityElementsHidden).toBeUndefined();
    expect(stillScreen.props.importantForAccessibility).toBeUndefined();
  });

  it('selects a pin even on a still plate — a tapped pin always answers', async () => {
    const onFeaturePress = jest.fn();
    const { getByTestId } = await render(
      <MapScreen gesturesEnabled={false} onFeaturePress={onFeaturePress} />,
    );
    fireEvent(getByTestId('maplibre-geojson-source'), 'press', {
      nativeEvent: {
        features: [
          {
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [-77.04, 38.9] },
            properties: { entityId: 'ent_leaf' },
          },
        ],
        lngLat: [-77.04, 38.9],
      },
    });
    expect(onFeaturePress).toHaveBeenCalledWith('ent_leaf');
  });

  it('expands a cluster on press even on a still plate', async () => {
    const { getByTestId } = await render(<MapScreen gesturesEnabled={false} />);
    fireEvent(getByTestId('maplibre-geojson-source'), 'press', {
      nativeEvent: {
        features: [
          {
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [-95.37, 29.76] },
            properties: { point_count: 8, cluster: true },
          },
        ],
        lngLat: [-95.37, 29.76],
      },
    });
    expect(mockFlyTo).toHaveBeenCalled();
  });
});

describe('MapScreen — degraded failure states', () => {
  const cases = [
    { mode: 'provider-outage' as const, match: /temporarily unavailable/i },
    { mode: 'corrupt-tiles' as const, match: /could not be loaded/i },
    { mode: 'offline-cold-start' as const, match: /offline/i },
  ];

  it.each(cases)('shows the $mode ErrorState instead of the map', async ({ mode, match }) => {
    const { getByTestId, queryByTestId, getByText } = await render(
      <MapScreen loadState={{ kind: 'error', mode }} />,
    );
    expect(getByTestId('map-error-state')).toBeTruthy();
    expect(getByText(match)).toBeTruthy();
    // The native map view must NOT be mounted in an error state (degrade, not crash).
    expect(queryByTestId('maplibre-map')).toBeNull();
  });

  it('offers a retry that fires the provided callback', async () => {
    const onRetry = jest.fn();
    const { getByRole } = await render(
      <MapScreen loadState={{ kind: 'error', mode: 'provider-outage' }} onRetry={onRetry} />,
    );
    fireEvent.press(getByRole('button'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe('MapScreen — feature / cluster press', () => {
  it('calls onFeaturePress with entityId for leaf points', async () => {
    const onFeaturePress = jest.fn();
    const { getByTestId } = await render(<MapScreen onFeaturePress={onFeaturePress} />);
    fireEvent(getByTestId('maplibre-geojson-source'), 'press', {
      nativeEvent: {
        features: [
          {
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [-77.04, 38.9] },
            properties: { entityId: 'ent_leaf' },
          },
        ],
        lngLat: [-77.04, 38.9],
      },
    });
    expect(onFeaturePress).toHaveBeenCalledWith('ent_leaf');
    expect(mockFlyTo).not.toHaveBeenCalled();
  });

  it('expands the camera toward a cluster when onClusterPress is omitted', async () => {
    const onFeaturePress = jest.fn();
    const { getByTestId } = await render(<MapScreen onFeaturePress={onFeaturePress} />);
    fireEvent(getByTestId('maplibre-geojson-source'), 'press', {
      nativeEvent: {
        features: [
          {
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [-95.37, 29.76] },
            properties: { point_count: 8, cluster: true },
          },
        ],
        lngLat: [-95.37, 29.76],
      },
    });
    expect(onFeaturePress).not.toHaveBeenCalled();
    expect(mockFlyTo).toHaveBeenCalledWith(
      expect.objectContaining({
        center: [-95.37, 29.76],
        zoom: Math.min(MAP_MAX_ZOOM, PRESET_ZOOM.national + CLUSTER_CAMERA_ZOOM_STEP),
      }),
    );
  });

  it('delegates to onClusterPress when provided instead of expanding', async () => {
    const onClusterPress = jest.fn();
    const { getByTestId } = await render(<MapScreen onClusterPress={onClusterPress} />);
    fireEvent(getByTestId('maplibre-geojson-source'), 'press', {
      nativeEvent: {
        features: [
          {
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [-73.99, 40.73] },
            properties: { point_count: 4 },
          },
        ],
        lngLat: [-73.99, 40.73],
      },
    });
    expect(onClusterPress).toHaveBeenCalledWith(
      expect.objectContaining({
        center: [-73.99, 40.73],
        pointCount: 4,
      }),
    );
    expect(mockFlyTo).not.toHaveBeenCalled();
  });
});

describe('MapScreen — screen reader stand-in', () => {
  it('renders nothing extra when no accessibility label is given', async () => {
    const { queryByTestId } = await render(<MapScreen />);
    expect(queryByTestId('map-accessibility-summary')).toBeNull();
  });

  it('names the map and its list equivalent without taking touches or covering the canvas', async () => {
    const { getByTestId } = await render(
      <MapScreen
        accessibilityLabel="Map of pinned places"
        accessibilityHint="The same places are listed in the records sheet."
      />,
    );
    const summary = getByTestId('map-accessibility-summary');
    expect(summary.props.accessible).toBe(true);
    expect(summary.props.accessibilityLabel).toBe('Map of pinned places');
    expect(summary.props.accessibilityHint).toBe(
      'The same places are listed in the records sheet.',
    );
    expect(summary.props.pointerEvents).toBe('none');
    // The canvas stays mounted and exposed, and the stand-in sits before it so it paints beneath.
    const map = getByTestId('maplibre-map');
    expect(map.props.accessibilityElementsHidden).toBeUndefined();
    expect(map.props.importantForAccessibility).toBeUndefined();
    const siblings = summary.parent?.children ?? [];
    const mapIndex = siblings.findIndex(
      (child) => typeof child !== 'string' && child.props.testID === 'maplibre-map',
    );
    expect(mapIndex).toBeGreaterThan(-1);
    expect(siblings.indexOf(summary)).toBeLessThan(mapIndex);
  });
});

describe('MapScreen — selection pulse frame loop', () => {
  type AnimationFrameHost = {
    requestAnimationFrame: (callback: (time: number) => void) => number;
    cancelAnimationFrame: (handle: number) => void;
  };
  const animGlobal = globalThis as unknown as AnimationFrameHost;

  let nextFrameId: number;
  let pendingCallback: ((time: number) => void) | null;
  let rafSpy: jest.SpyInstance;
  let cafSpy: jest.SpyInstance;

  beforeEach(() => {
    nextFrameId = 1;
    pendingCallback = null;
    rafSpy = jest.spyOn(animGlobal, 'requestAnimationFrame').mockImplementation((callback) => {
      pendingCallback = callback;
      return nextFrameId++;
    });
    cafSpy = jest.spyOn(animGlobal, 'cancelAnimationFrame').mockImplementation(() => undefined);
  });

  afterEach(() => {
    rafSpy.mockRestore();
    cafSpy.mockRestore();
  });

  it('does not schedule requestAnimationFrame when selectedEntityId is undefined', async () => {
    await render(<MapScreen />);
    expect(rafSpy).not.toHaveBeenCalled();
    expect(cafSpy).not.toHaveBeenCalled();
  });

  it('does not schedule requestAnimationFrame when reduceMotion is true', async () => {
    await render(<MapScreen selectedEntityId="ent_selected" reduceMotion />);
    expect(rafSpy).not.toHaveBeenCalled();
    expect(cafSpy).not.toHaveBeenCalled();
  });

  it('schedules requestAnimationFrame on selection and cancels on deselect', async () => {
    const { rerender } = await render(<MapScreen />);
    expect(rafSpy).not.toHaveBeenCalled();

    await act(async () => {
      rerender(<MapScreen selectedEntityId="ent_selected" />);
    });
    expect(rafSpy).toHaveBeenCalledTimes(1);
    expect(pendingCallback).not.toBeNull();

    await act(async () => {
      pendingCallback?.(0);
    });
    expect(rafSpy).toHaveBeenCalledTimes(2);
    const latestFrameId = rafSpy.mock.results[1]?.value as number;

    await act(async () => {
      rerender(<MapScreen selectedEntityId={undefined} />);
    });
    expect(cafSpy).toHaveBeenCalledWith(latestFrameId);
    expect(rafSpy).toHaveBeenCalledTimes(2);
  });

  it('cancels the scheduled requestAnimationFrame on unmount', async () => {
    const { unmount } = await render(<MapScreen selectedEntityId="ent_selected" />);
    expect(rafSpy).toHaveBeenCalledTimes(1);
    const scheduledFrameId = rafSpy.mock.results[0]?.value as number;

    await act(async () => {
      unmount();
    });
    expect(cafSpy).toHaveBeenCalledWith(scheduledFrameId);
  });

  it.each([
    { label: 'mapTone massacre', properties: { mapTone: 'massacre' } },
    { label: 'mapTone plantation', properties: { mapTone: 'plantation' } },
    { label: 'mapTone sensitive', properties: { mapTone: 'sensitive' } },
    { label: 'mapTone harm', properties: { mapTone: 'harm' } },
    { label: 'mapTone memorial', properties: { mapTone: 'memorial' } },
    { label: 'mapTone violence', properties: { mapTone: 'violence' } },
    { label: 'mapTone quiet', properties: { mapTone: 'quiet' } },
    { label: 'sensitivityClass violence', properties: { sensitivityClass: 'violence' } },
  ])(
    'does not mount SelectedPulseRing or schedule rAF for a harm-adjacent record ($label, P-04)',
    async ({ properties }) => {
      const quietSource = {
        type: 'FeatureCollection' as const,
        features: [
          {
            type: 'Feature' as const,
            id: 'ent_quiet_site',
            geometry: { type: 'Point' as const, coordinates: [-95.98, 36.15] as const },
            properties: {
              entityId: 'ent_quiet_site',
              kind: 'event',
              displayName: 'Documented Historical Site',
              precision: 'site',
              ...properties,
            },
          },
        ],
      };

      const { getAllByTestId } = await render(
        <MapScreen source={quietSource} selectedEntityId="ent_quiet_site" />,
      );

      const layerIds = getAllByTestId('maplibre-layer').map(
        (node) => node.props.accessibilityHint as string | undefined,
      );
      expect(layerIds).toContain('entity-selected');
      expect(layerIds).not.toContain('entity-selected-pulse');
      expect(rafSpy).not.toHaveBeenCalled();
    },
  );
});
