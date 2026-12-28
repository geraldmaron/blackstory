/**
 * Native Place Map screen aligned with `apps/web`'s Place Map pattern
 * (`docs/ui/patterns-place-map.md`, `docs/ui/DESIGN.md` §7.1):
 *
 *  - Theme-aware Day/Night Atlas plate (`plateForScheme(colorScheme)`):
 *    archival paper land + stone-sand water in Light mode, charcoal land +
 *    ink water in Dark mode, with engraved ocean waterlines.
 *  - Place-grouped tokens (`place-map.ts`) instead of MapLibre pixel clustering:
 *    bold copper numerals + uppercase place names with land-colored halos at
 *    canonical state and locality-square anchors. Tapping a token frames or
 *    drills into that place.
 *  - Precision-encoded copper marks visible at every zoom (45% country -> 100%
 *    city/street): solid copper disc + plate keyline for documented sites, open
 *    copper ring for area/city records, no point dot for county/state records.
 *  - Selection grows 1.6x in the record's own shape plus a gentle pulse ring
 *    only while a record is selected (zero idle rAF loop).
 */
import { useEffect, useMemo, useRef, useState, type Ref } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type NativeSyntheticEvent,
} from 'react-native';
import {
  Camera,
  GeoJSONSource,
  Layer,
  Map,
  type CameraRef,
  type GeoJSONSourceRef,
  type ViewStateChangeEvent,
} from '@maplibre/maplibre-react-native';
import { ErrorState, duration, MIN_TOUCH_TARGET, radius, space, useThemeName } from '@/ui';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useMapPlateChrome, type MapPlateChrome } from './map-plate-ink';
import { MapAttribution } from './MapAttribution';
import { buildBasemapStyle } from './mapStyle';
import {
  ENTITY_SELECTED_PULSE_DURATION_MS,
  entitySelectedPulseLayerStyle,
  entitySelectedPulseStaticLayerStyle,
  isQuietFeature,
  isQuietMapFeature,
  nightGlowLayerStyle,
  placeLeaderLayerStyle,
  placeTokenHitLayerStyle,
  placeTokenLabelLayerStyle,
  precisionPinLayerStyle,
  precisionSelectedLayerStyle,
  userLocationDotLayerStyle,
  userLocationHaloLayerStyle,
} from './entity-paint';
import { enrichMapFeatureCollection } from './enrich-map-features';
import { plateForScheme, type MapColorScheme } from './dignity-palette';
import {
  INITIAL_US_CENTER,
  INITIAL_US_ZOOM,
  MAP_BASEMAP_ENABLED,
  MAP_GLYPHS_URL,
  MAP_PMTILES_URL,
  MAP_VECTOR_TILE_URL,
} from './mapConfig';
import { MAP_FAILURE_COPY, type MapFailureMode, type MapLoadState } from './mapLoadState';
import { markPerf } from '@/lib/perf-marks';
import { DEMO_MAP_SOURCE, type MapFeatureCollection } from './demoMapSource';
import {
  EXPLORE_MAP_VIEW_PADDING,
  MAP_MAX_ZOOM,
  MAP_MIN_ZOOM,
  PRESET_ZOOM,
  US_BOUNDS,
  US_CAMERA_MAX_BOUNDS,
  clampZoom,
  type Bbox,
  type CameraTarget,
  type LngLat,
} from './mapCamera';
import {
  clusterCenterFromFeature,
  isClusterFeatureProperties,
  zoomAfterClusterExpand,
} from './clusterCamera';
import { buildPlaceMapData, PLACE_LEVEL_MIN_ZOOM } from './place-map';

/** MapLibre RN Layer style typing is narrower than valid expression arrays. */
function layerStyle(style: Record<string, unknown>): Record<string, unknown> {
  return style;
}

/**
 * Selected pulsing orientation ring: always mounted so selecting/deselecting
 * only updates its filter. Runs `requestAnimationFrame` only while `active` and
 * `!reduceMotion` so idle maps never spin a frame loop.
 */
function SelectedPulseRing({
  active,
  filter,
  reduceMotion,
}: {
  readonly active: boolean;
  readonly filter: readonly unknown[];
  readonly reduceMotion: boolean;
}) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!active || reduceMotion) {
      return;
    }
    let frame: number;
    const start = Date.now();
    const tick = () => {
      const elapsed = (Date.now() - start) % ENTITY_SELECTED_PULSE_DURATION_MS;
      setProgress(elapsed / ENTITY_SELECTED_PULSE_DURATION_MS);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, reduceMotion]);

  const style = reduceMotion
    ? entitySelectedPulseStaticLayerStyle()
    : entitySelectedPulseLayerStyle(active ? progress : 0);

  return (
    <Layer
      id="entity-selected-pulse"
      type="circle"
      filter={filter as never}
      style={layerStyle(style)}
    />
  );
}

/** A one-shot camera instruction; `token` must strictly increase so each move fires once. */
export type MapCameraCommand = CameraTarget & { readonly token: number };

export type MapClusterPressInfo = {
  readonly center: LngLat;
  readonly currentZoom: number;
  readonly pointCount?: number;
};

export type MapScreenProps = {
  /** Redacted, release-coupled GeoJSON from apps/api-public. */
  readonly source?: MapFeatureCollection;
  /** Injected load/failure state; defaults to ready. */
  readonly loadState?: MapLoadState;
  /** PMTiles archive URL override (tests / staging). */
  readonly pmtilesUrl?: string | null;
  /** OpenFreeMap / vector TileJSON override (tests / staging). */
  readonly vectorTileUrl?: string | null;
  /** Glyphs template override (tests / staging). */
  readonly glyphsUrl?: string | null;
  /** Basemap kill-switch override (tests). */
  readonly basemapEnabled?: boolean;
  /** Explicit Day/Night Atlas override; defaults to the active app theme. */
  readonly colorScheme?: MapColorScheme;
  /** Retry callback surfaced by the degraded state. */
  readonly onRetry?: () => void;
  /** Enable place-grouped tokens (state + locality squares). Default true. */
  readonly clustering?: boolean;
  /** Fired when the map viewport settles, so the list can re-filter to what's in view. */
  readonly onViewportChange?: (bbox: Bbox) => void;
  /** Fired when a record mark is pressed. */
  readonly onFeaturePress?: (entityId: string) => void;
  /** Optional override for place-token presses. */
  readonly onClusterPress?: (info: MapClusterPressInfo) => void;
  /** Entity id to visually highlight on the map. */
  readonly selectedEntityId?: string;
  /** On-device user location `[lng, lat]` for the flat-matte orientation dot (memory only). */
  readonly userLocation?: LngLat | null;
  /** One-shot camera move; applied once per new `token`. */
  readonly cameraCommand?: MapCameraCommand | null;
  /** Collapse camera animation to an instant jump (OS reduce-motion). */
  readonly reduceMotion?: boolean;
  /** Pan / zoom / rotate / pitch. Default true. */
  readonly gesturesEnabled?: boolean;
  /** When false, skips the in-map attribution pill so Explore can host it. Default true. */
  readonly showAttribution?: boolean;
  /** Draw the +/- zoom controls. Defaults to `gesturesEnabled`. */
  readonly showZoomControls?: boolean;
  /** Fired when the native map engine fails to load. */
  readonly onMapEngineFailure?: () => void;
  readonly accessibilityLabel?: string;
  readonly accessibilityHint?: string;
  readonly accessibilitySummaryRef?: Ref<View>;
};

function boundsFromEvent(event: NativeSyntheticEvent<ViewStateChangeEvent>): Bbox | null {
  const bounds = event?.nativeEvent?.bounds;
  if (!Array.isArray(bounds) || bounds.length < 4) return null;
  const [west, south, east, north] = bounds;
  if (![west, south, east, north].every((n) => typeof n === 'number' && Number.isFinite(n))) {
    return null;
  }
  return { west, south, east, north };
}

function lngLatFromPress(
  event: NativeSyntheticEvent<{ lngLat?: unknown; features?: GeoJSON.Feature[] }>,
  feature: GeoJSON.Feature,
): LngLat | null {
  const fromFeature = clusterCenterFromFeature(feature);
  if (fromFeature) return fromFeature;
  const lngLat = event?.nativeEvent?.lngLat;
  if (Array.isArray(lngLat) && lngLat.length >= 2) {
    const lng = lngLat[0];
    const lat = lngLat[1];
    if (
      typeof lng === 'number' &&
      typeof lat === 'number' &&
      Number.isFinite(lng) &&
      Number.isFinite(lat)
    ) {
      return [lng, lat];
    }
  }
  return null;
}

function tokenBoundsFromProps(
  props: Record<string, unknown>,
): readonly [number, number, number, number] | null {
  const west = props.west;
  const south = props.south;
  const east = props.east;
  const north = props.north;
  if (
    typeof west === 'number' &&
    typeof south === 'number' &&
    typeof east === 'number' &&
    typeof north === 'number' &&
    [west, south, east, north].every(Number.isFinite) &&
    east > west &&
    north > south
  ) {
    return [west, south, east, north];
  }
  return null;
}

export function MapScreen({
  source = DEMO_MAP_SOURCE,
  loadState = { kind: 'ready' },
  pmtilesUrl = MAP_PMTILES_URL,
  vectorTileUrl = MAP_VECTOR_TILE_URL,
  glyphsUrl = MAP_GLYPHS_URL,
  basemapEnabled = MAP_BASEMAP_ENABLED,
  colorScheme: colorSchemeProp,
  onRetry,
  clustering = true,
  onViewportChange,
  onFeaturePress,
  onClusterPress,
  selectedEntityId,
  userLocation,
  cameraCommand,
  reduceMotion = false,
  gesturesEnabled = true,
  showAttribution = true,
  showZoomControls,
  onMapEngineFailure,
  accessibilityLabel,
  accessibilityHint,
  accessibilitySummaryRef,
}: MapScreenProps) {
  const activeThemeName = useThemeName();
  const colorScheme: MapColorScheme = colorSchemeProp ?? activeThemeName;
  const plate = useMemo(() => plateForScheme(colorScheme), [colorScheme]);
  const chrome = useMapPlateChrome(colorScheme);

  const cameraRef = useRef<CameraRef>(null);
  const sourceRef = useRef<GeoJSONSourceRef>(null);
  const appliedTokenRef = useRef<number | null>(null);
  const zoomRef = useRef(PRESET_ZOOM.national);
  const initialFramedTokenRef = useRef<number | null>(
    cameraCommand?.kind === 'center' ? cameraCommand.token : null,
  );
  const [engineFailed, setEngineFailed] = useState(false);

  const encodedSource = useMemo(() => enrichMapFeatureCollection(source), [source]);
  const placeMap = useMemo(
    () => buildPlaceMapData(encodedSource, { grouped: clustering }),
    [encodedSource, clustering],
  );

  const selectedEntityFilter = useMemo(
    () => ['==', ['get', 'entityId'], selectedEntityId ?? ''],
    [selectedEntityId],
  );
  const selectedFeatureIsQuiet = useMemo(() => {
    if (!selectedEntityId) return false;
    const match = encodedSource.features.find(
      (feature) => feature.properties.entityId === selectedEntityId,
    );
    return isQuietMapFeature(
      match?.properties as
        { readonly mapTone?: unknown; readonly sensitivityClass?: unknown } | undefined,
    );
  }, [encodedSource, selectedEntityId]);
  const selectedPulseFilter = useMemo(
    () => ['all', selectedEntityFilter, ['!', isQuietFeature()]],
    [selectedEntityFilter],
  );
  // MapLibre Native forbids `["zoom"]` inside layer `filter` expressions, so
  // zoom bands live on each `<Layer minzoom={} maxzoom={} />` instead.
  const pointFilter = useMemo(
    () => (clustering ? ['!', ['has', 'point_count']] : undefined),
    [clustering],
  );
  const stateTokenFilter = useMemo(
    () => ['all', ['has', 'point_count'], ['==', ['get', 'level'], 'state']],
    [],
  );
  const squareTokenFilter = useMemo(
    () => ['all', ['has', 'point_count'], ['==', ['get', 'level'], 'square']],
    [],
  );

  const pinStyle = useMemo(() => layerStyle(precisionPinLayerStyle(plate)), [plate]);
  const selectedStyle = useMemo(() => layerStyle(precisionSelectedLayerStyle(plate)), [plate]);
  const tokenHitStyle = useMemo(() => layerStyle(placeTokenHitLayerStyle(plate)), [plate]);
  const tokenLabelStyle = useMemo(() => layerStyle(placeTokenLabelLayerStyle(plate)), [plate]);
  const leaderStyle = useMemo(() => layerStyle(placeLeaderLayerStyle(plate)), [plate]);
  const userHaloStyle = useMemo(() => layerStyle(userLocationHaloLayerStyle(plate)), [plate]);
  const userDotStyle = useMemo(() => layerStyle(userLocationDotLayerStyle(plate)), [plate]);
  const userLocationGeoJson = useMemo<GeoJSON.FeatureCollection | null>(
    () =>
      userLocation
        ? {
            type: 'FeatureCollection',
            features: [
              {
                type: 'Feature',
                id: 'device-location',
                geometry: {
                  type: 'Point',
                  coordinates: [userLocation[0], userLocation[1]],
                },
                properties: {},
              },
            ],
          }
        : null,
    [userLocation],
  );

  const [initialViewState] = useState(() =>
    cameraCommand?.kind === 'center'
      ? {
          center: [cameraCommand.center[0], cameraCommand.center[1]] as [number, number],
          zoom: cameraCommand.zoom,
        }
      : {
          center: [INITIAL_US_CENTER[0], INITIAL_US_CENTER[1]] as [number, number],
          zoom: INITIAL_US_ZOOM,
          padding: { ...EXPLORE_MAP_VIEW_PADDING },
        },
  );

  useEffect(() => {
    const command = cameraCommand;
    const camera = cameraRef.current;
    if (!command || !camera) return;
    if (appliedTokenRef.current === command.token) return;
    appliedTokenRef.current = command.token;
    if (initialFramedTokenRef.current === command.token) return;

    const animationDuration = reduceMotion
      ? duration.durationInstant
      : command.kind === 'center'
        ? duration.durationFast
        : duration.durationBase;

    try {
      if (command.kind === 'center') {
        camera.easeTo?.({
          center: [command.center[0], command.center[1]],
          zoom: command.zoom,
          duration: animationDuration,
          padding: { ...EXPLORE_MAP_VIEW_PADDING },
        });
        zoomRef.current = command.zoom;
      } else {
        const [w, s, e, n] = command.bounds;
        camera.fitBounds?.([w, s, e, n], {
          duration: animationDuration,
          padding: { ...EXPLORE_MAP_VIEW_PADDING },
        });
      }
    } catch {
      /* camera not ready yet; the next command (new token) will apply */
    }
  }, [cameraCommand, reduceMotion]);

  const style = useMemo(
    () =>
      buildBasemapStyle({
        basemapEnabled,
        pmtilesUrl,
        vectorTileUrl,
        glyphsUrl,
        colorScheme,
      }),
    [basemapEnabled, pmtilesUrl, vectorTileUrl, glyphsUrl, colorScheme],
  );

  if (engineFailed || loadState.kind === 'error') {
    const mode: MapFailureMode = engineFailed
      ? 'map-canvas-unavailable'
      : loadState.kind === 'error'
        ? loadState.mode
        : 'map-canvas-unavailable';
    const copy = MAP_FAILURE_COPY[mode];
    return (
      <View style={styles.errorContainer} testID="map-error-state">
        <ErrorState
          title={copy.title}
          description={copy.description}
          retry={copy.retryable && onRetry ? { label: 'Try again', onPress: onRetry } : undefined}
        />
      </View>
    );
  }

  if (loadState.kind === 'loading') {
    return (
      <View
        style={[styles.errorContainer, styles.loadingContainer]}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Loading the map"
        testID="map-loading-state"
      >
        <ActivityIndicator size="large" />
      </View>
    );
  }

  function zoomBy(step: number): void {
    const camera = cameraRef.current;
    if (!camera) return;
    const next = Math.min(MAP_MAX_ZOOM, Math.max(MAP_MIN_ZOOM, zoomRef.current + step));
    if (next === zoomRef.current) return;
    try {
      camera.zoomTo(next, {
        duration: reduceMotion ? duration.durationInstant : duration.durationFast,
      });
      zoomRef.current = next;
    } catch {
      /* camera not ready; ignore — next press can retry */
    }
  }

  function expandTowardPlace(center: LngLat, props: Record<string, unknown>): void {
    const camera = cameraRef.current;
    if (!camera) return;
    const animationDuration = reduceMotion ? duration.durationInstant : duration.durationFast;
    const bounds = tokenBoundsFromProps(props);
    const openZoom =
      typeof props.openZoom === 'number' && Number.isFinite(props.openZoom)
        ? clampZoom(props.openZoom)
        : undefined;

    try {
      // Wide state tokens fit their full state extent; tight squares or synthetic
      // cluster presses fly directly to the next zoom level.
      if (
        bounds &&
        props.level === 'state' &&
        (bounds[2] - bounds[0] > 0.5 || bounds[3] - bounds[1] > 0.5)
      ) {
        camera.fitBounds?.([bounds[0], bounds[1], bounds[2], bounds[3]], {
          duration: animationDuration,
          padding: { ...EXPLORE_MAP_VIEW_PADDING },
        });
        if (openZoom !== undefined) {
          zoomRef.current = Math.max(zoomRef.current, openZoom);
        }
        return;
      }

      const nextZoom =
        openZoom !== undefined
          ? clampZoom(Math.max(openZoom, zoomAfterClusterExpand(zoomRef.current)))
          : zoomAfterClusterExpand(zoomRef.current);
      camera.flyTo?.({
        center: [center[0], center[1]],
        zoom: nextZoom,
        duration: animationDuration,
      });
      zoomRef.current = nextZoom;
    } catch {
      /* camera not ready; ignore — next interaction can retry */
    }
  }

  function handleSourcePress(
    event: NativeSyntheticEvent<{
      features?: GeoJSON.Feature[];
      lngLat?: unknown;
    }>,
  ): void {
    const features = event?.nativeEvent?.features;
    if (!features || features.length === 0) return;
    // Prefer a direct record mark over a background place-token hit target when both overlap.
    const recordFeature = features.find((candidate) => {
      const p = (candidate.properties ?? {}) as Record<string, unknown>;
      return typeof p.entityId === 'string' && !isClusterFeatureProperties(p);
    });
    const feature = recordFeature ?? features[0];
    if (!feature) return;
    const props = (feature.properties ?? {}) as Record<string, unknown>;

    if (isClusterFeatureProperties(props)) {
      const center = lngLatFromPress(event, feature);
      if (!center) return;
      const pointCount =
        typeof props.point_count === 'number' && Number.isFinite(props.point_count)
          ? props.point_count
          : undefined;
      if (onClusterPress) {
        onClusterPress({
          center,
          currentZoom: zoomRef.current,
          ...(pointCount !== undefined ? { pointCount } : {}),
        });
        return;
      }
      expandTowardPlace(center, props);
      return;
    }

    const entityId = props.entityId;
    if (typeof entityId === 'string' && onFeaturePress) onFeaturePress(entityId);
  }

  function handleRegionDidChange(event: NativeSyntheticEvent<ViewStateChangeEvent>): void {
    const zoom = event?.nativeEvent?.zoom;
    if (typeof zoom === 'number' && Number.isFinite(zoom)) {
      zoomRef.current = zoom;
    }
    if (onViewportChange) {
      const bbox = boundsFromEvent(event);
      if (bbox) onViewportChange(bbox);
    }
  }

  return (
    <View style={styles.container} testID="map-screen">
      {accessibilityLabel ? (
        <View
          ref={accessibilitySummaryRef}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
          accessible
          accessibilityLabel={accessibilityLabel}
          {...(accessibilityHint ? { accessibilityHint } : {})}
          testID="map-accessibility-summary"
        />
      ) : null}
      <Map
        style={StyleSheet.absoluteFill}
        mapStyle={JSON.stringify(style)}
        attribution={false}
        logo={false}
        compass={false}
        onRegionDidChange={handleRegionDidChange}
        onDidFailLoadingMap={() => {
          setEngineFailed(true);
          onMapEngineFailure?.();
        }}
        onDidFinishRenderingMapFully={() => markPerf('first_map_render')}
        dragPan={gesturesEnabled}
        touchZoom={gesturesEnabled}
        doubleTapZoom={gesturesEnabled}
        doubleTapHoldZoom={gesturesEnabled}
        touchRotate={gesturesEnabled}
        touchPitch={gesturesEnabled}
        testID="maplibre-map"
      >
        <Camera
          ref={cameraRef}
          initialViewState={initialViewState}
          minZoom={MAP_MIN_ZOOM}
          maxZoom={MAP_MAX_ZOOM}
          maxBounds={[
            US_CAMERA_MAX_BOUNDS[0],
            US_CAMERA_MAX_BOUNDS[1],
            US_CAMERA_MAX_BOUNDS[2],
            US_CAMERA_MAX_BOUNDS[3],
          ]}
        />
        {clustering && placeMap.leaders.features.length > 0 ? (
          <GeoJSONSource id="place-leaders" data={placeMap.leaders as unknown as GeoJSON.GeoJSON}>
            <Layer
              id="place-leaders-line"
              type="line"
              minzoom={PLACE_LEVEL_MIN_ZOOM.square}
              style={leaderStyle}
            />
          </GeoJSONSource>
        ) : null}
        <GeoJSONSource
          id="entities"
          ref={sourceRef}
          data={placeMap.collection as unknown as GeoJSON.GeoJSON}
          cluster={false}
          onPress={handleSourcePress}
        >
          {/* Luminous radial glow under sited pins on the Night Stage (static, zero rAF). */}
          {plate.scheme === 'dark' ? (
            <Layer
              id="entity-night-glow"
              type="circle"
              filter={pointFilter as never}
              style={layerStyle(nightGlowLayerStyle(plate))}
            />
          ) : null}
          {/* Precision-encoded record marks: solid copper dot (site) or open copper ring (area). */}
          <Layer id="entity-points" type="circle" filter={pointFilter as never} style={pinStyle} />
          {clustering ? (
            <Layer
              id="entity-clusters-state"
              type="circle"
              minzoom={PLACE_LEVEL_MIN_ZOOM.state}
              maxzoom={PLACE_LEVEL_MIN_ZOOM.county}
              filter={stateTokenFilter as never}
              style={tokenHitStyle}
            />
          ) : null}
          {clustering ? (
            <Layer
              id="entity-cluster-count-state"
              type="symbol"
              minzoom={PLACE_LEVEL_MIN_ZOOM.state}
              maxzoom={PLACE_LEVEL_MIN_ZOOM.county}
              filter={stateTokenFilter as never}
              style={tokenLabelStyle}
            />
          ) : null}
          {clustering ? (
            <Layer
              id="entity-clusters-square"
              type="circle"
              minzoom={PLACE_LEVEL_MIN_ZOOM.county}
              maxzoom={PLACE_LEVEL_MIN_ZOOM.square}
              filter={squareTokenFilter as never}
              style={tokenHitStyle}
            />
          ) : null}
          {clustering ? (
            <Layer
              id="entity-cluster-count-square"
              type="symbol"
              minzoom={PLACE_LEVEL_MIN_ZOOM.county}
              maxzoom={PLACE_LEVEL_MIN_ZOOM.square}
              filter={squareTokenFilter as never}
              style={tokenLabelStyle}
            />
          ) : null}
          {/* Always mounted so selecting/deselecting only updates filters, never remounting. */}
          <Layer
            id="entity-selected"
            type="circle"
            filter={selectedEntityFilter as never}
            style={selectedStyle}
          />
          {/* P-04: never mount a copper pulse ring around harm-adjacent or quiet records. */}
          {!selectedFeatureIsQuiet ? (
            <SelectedPulseRing
              active={Boolean(selectedEntityId)}
              filter={selectedPulseFilter}
              reduceMotion={reduceMotion}
            />
          ) : null}
        </GeoJSONSource>
        {userLocationGeoJson ? (
          <GeoJSONSource id="user-location" data={userLocationGeoJson}>
            <Layer id="user-location-halo" type="circle" style={userHaloStyle} />
            <Layer id="user-location-dot" type="circle" style={userDotStyle} />
          </GeoJSONSource>
        ) : null}
      </Map>
      {showAttribution ? (
        <MapAttribution
          compact={!gesturesEnabled}
          {...(gesturesEnabled ? {} : { bottom: space['1'] })}
        />
      ) : null}
      {(showZoomControls ?? gesturesEnabled) ? (
        <View
          style={[styles.zoomControls, { borderColor: chrome.border }]}
          pointerEvents="box-none"
        >
          <MapZoomButton
            icon="add"
            label="Zoom in"
            onPress={() => zoomBy(1)}
            position="top"
            chrome={chrome}
          />
          <MapZoomButton
            icon="remove"
            label="Zoom out"
            onPress={() => zoomBy(-1)}
            position="bottom"
            chrome={chrome}
          />
        </View>
      ) : null}
    </View>
  );
}

function MapZoomButton({
  icon,
  label,
  onPress,
  position,
  chrome,
}: {
  readonly icon: 'add' | 'remove';
  readonly label: string;
  readonly onPress: () => void;
  readonly position: 'top' | 'bottom';
  readonly chrome: MapPlateChrome;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      testID={`map-zoom-${icon === 'add' ? 'in' : 'out'}`}
      style={({ pressed }) => [
        styles.zoomButton,
        position === 'top'
          ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: chrome.border }
          : null,
        { backgroundColor: pressed ? chrome.pressedBg : chrome.bg },
      ]}
    >
      <Ionicons name={icon} size={20} color={chrome.ink} accessibilityElementsHidden />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  errorContainer: { flex: 1, justifyContent: 'center' },
  loadingContainer: { alignItems: 'center' },
  zoomControls: {
    position: 'absolute',
    right: space['4'],
    top: '56%',
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  zoomButton: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export { EXPLORE_MAP_VIEW_PADDING, MAP_MAX_ZOOM, MAP_MIN_ZOOM, US_BOUNDS, US_CAMERA_MAX_BOUNDS };
export type { Bbox, CameraTarget, LngLat };
