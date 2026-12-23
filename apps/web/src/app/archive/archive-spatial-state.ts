'use client';

/**
 * Client-only, memory-only spatial anchor store shared by the Archive's persistent spatial bar
 * (in both List and Map views) and `ArchiveStage`.
 *
 * Privacy: browser GPS coordinates live strictly in memory here. They are never written to URLs,
 * query parameters, `localStorage`, `sessionStorage`, or transmitted to BlackStory servers.
 */
import { useSyncExternalStore } from 'react';
import {
  buildCoarseLocationAnalyticsEvent,
  recordCoarseLocationAnalyticsEvent,
} from '../../lib/geocode/analytics-client';
import { requestBrowserLocation, type GeolocationApi } from '../../lib/geocode/browser-geolocation';
import {
  DEFAULT_ARCHIVE_SPATIAL_RADIUS_ID,
  type ExploreRadiusPresetId,
} from '../../lib/map-experience/explore-place-radius';
import type { SpatialAnchor } from '../../lib/night/spatial-archive';
import { LOCATE_FAILURE_MESSAGES } from '../explore/hooks/use-locate-me';

export type ArchiveSpatialState = {
  readonly anchor: SpatialAnchor | null;
  readonly radiusId: ExploreRadiusPresetId;
  readonly locating: boolean;
  /** Accessible error alert message (never wipes prior `anchor` on geolocation failure). */
  readonly error: string | null;
  /** Polite status announcement for screen readers. */
  readonly statusMessage: string | null;
  /** Monotonic revision incremented when a new anchor is explicitly activated. */
  readonly activationId: number;
};

const INITIAL_STATE: ArchiveSpatialState = {
  anchor: null,
  radiusId: DEFAULT_ARCHIVE_SPATIAL_RADIUS_ID,
  locating: false,
  error: null,
  statusMessage: null,
  activationId: 0,
};

let state: ArchiveSpatialState = INITIAL_STATE;
let requestSeq = 0;
const listeners = new Set<() => void>();

function emit(next: ArchiveSpatialState): void {
  state = next;
  listeners.forEach((listener) => listener());
}

export function getArchiveSpatialState(): ArchiveSpatialState {
  return state;
}

export function subscribeArchiveSpatialState(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useArchiveSpatialState(): ArchiveSpatialState {
  return useSyncExternalStore(
    subscribeArchiveSpatialState,
    getArchiveSpatialState,
    () => INITIAL_STATE,
  );
}

export function setSpatialAnchor(
  anchor: SpatialAnchor,
  radiusId: ExploreRadiusPresetId = state.anchor
    ? state.radiusId
    : DEFAULT_ARCHIVE_SPATIAL_RADIUS_ID,
): void {
  requestSeq += 1;
  emit({
    anchor,
    radiusId,
    locating: false,
    error: null,
    statusMessage: null,
    activationId: state.activationId + 1,
  });
}

export function setSpatialRadius(radiusId: ExploreRadiusPresetId): void {
  if (state.radiusId === radiusId) return;
  emit({ ...state, radiusId });
}

export function clearSpatialAnchor(): void {
  requestSeq += 1;
  emit({
    ...INITIAL_STATE,
    activationId: state.activationId + 1,
  });
}

export function clearSpatialError(): void {
  if (!state.error) return;
  emit({ ...state, error: null });
}

/**
 * Triggers a browser geolocation lookup in place on `/archive`.
 *
 * On failure, preserves any existing `anchor` and results rather than wiping them, and publishes
 * the failure message into `error` so the UI renders it with `role="alert"`.
 */
export async function triggerSpatialLocate(geolocation?: GeolocationApi): Promise<boolean> {
  const mine = (requestSeq += 1);
  emit({
    ...state,
    locating: true,
    error: null,
    statusMessage: 'Finding your location...',
  });

  const api =
    geolocation !== undefined
      ? geolocation
      : typeof navigator === 'undefined'
        ? undefined
        : navigator.geolocation;
  const outcome = await requestBrowserLocation(api);

  // Drop stale completion if the reader chose another place or cleared while waiting.
  if (mine !== requestSeq) return false;

  if (!outcome.ok) {
    recordCoarseLocationAnalyticsEvent(
      buildCoarseLocationAnalyticsEvent('manual_fallback_used', undefined),
    );
    const message = LOCATE_FAILURE_MESSAGES[outcome.reason];
    emit({
      ...state,
      locating: false,
      error: message,
      statusMessage: null,
    });
    return false;
  }

  recordCoarseLocationAnalyticsEvent(
    buildCoarseLocationAnalyticsEvent('browser_location_used', undefined),
  );
  const { lng, lat, accuracy } = outcome.position;
  const within = accuracy
    ? `Accurate to about ${Math.max(10, Math.round(accuracy / 10) * 10)} m. `
    : '';

  emit({
    anchor: {
      center: [lng, lat],
      label: 'Near you',
      source: 'device',
      ...(accuracy !== undefined ? { accuracyMeters: accuracy } : {}),
      note: `${within}Your position stays on this device.`,
    },
    radiusId: state.anchor ? state.radiusId : DEFAULT_ARCHIVE_SPATIAL_RADIUS_ID,
    locating: false,
    error: null,
    statusMessage: null,
    activationId: state.activationId + 1,
  });
  return true;
}

/** Test-only reset to keep unit tests isolated. */
export function resetArchiveSpatialStateForTest(): void {
  requestSeq += 1;
  emit(INITIAL_STATE);
}
