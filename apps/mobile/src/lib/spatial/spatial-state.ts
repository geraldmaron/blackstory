/**
 * Shared in-memory spatial state for Opening, Archive Map, and Archive List.
 *
 * Privacy contract: coordinates live strictly in process memory here. They are
 * never serialized into Expo Router params, URLs, AsyncStorage, SQLite, or API
 * query strings.
 */
import { useSyncExternalStore } from 'react';
import { DEFAULT_SPATIAL_RADIUS, type SpatialAnchor, type SpatialRadiusId } from './spatial-math';
import {
  geocodePlaceQuery,
  locateDevice,
  locateDeviceIfGranted,
  type GeocodePlaceOutcome,
  type LocateDeviceOutcome,
} from './location-service';

export type SpatialStatus = 'idle' | 'locating' | 'geocoding' | 'error';

export type SpatialState = {
  readonly anchor: SpatialAnchor | null;
  readonly radiusId: SpatialRadiusId;
  readonly status: SpatialStatus;
  readonly errorMessage: string | null;
  /**
   * Monotonic counter incremented on explicit anchor or radius updates so the
   * map can issue one-shot camera framing without storing coordinates in URLs.
   */
  readonly anchorSeq: number;
};

const INITIAL_STATE: SpatialState = {
  anchor: null,
  radiusId: DEFAULT_SPATIAL_RADIUS,
  status: 'idle',
  errorMessage: null,
  anchorSeq: 0,
};

let currentState: SpatialState = INITIAL_STATE;
let requestGeneration = 0;
const listeners = new Set<() => void>();

function emit(next: SpatialState): void {
  currentState = next;
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSpatialState(): SpatialState {
  return currentState;
}

export function useSpatialState(): SpatialState {
  return useSyncExternalStore(subscribe, getSpatialState, getSpatialState);
}

export function setSpatialAnchor(anchor: SpatialAnchor, radiusId?: SpatialRadiusId): void {
  requestGeneration += 1;
  emit({
    anchor,
    radiusId: radiusId ?? currentState.radiusId,
    status: 'idle',
    errorMessage: null,
    anchorSeq: currentState.anchorSeq + 1,
  });
}

export function setSpatialRadius(radiusId: SpatialRadiusId): void {
  if (currentState.radiusId === radiusId) return;
  emit({
    ...currentState,
    radiusId,
    anchorSeq: currentState.anchor ? currentState.anchorSeq + 1 : currentState.anchorSeq,
  });
}

export function clearSpatialAnchor(): void {
  requestGeneration += 1;
  if (
    currentState.anchor === null &&
    currentState.status === 'idle' &&
    currentState.errorMessage === null
  ) {
    return;
  }
  emit({
    anchor: null,
    radiusId: currentState.radiusId,
    status: 'idle',
    errorMessage: null,
    anchorSeq: currentState.anchorSeq,
  });
}

export function clearSpatialError(): void {
  if (currentState.errorMessage === null && currentState.status !== 'error') return;
  emit({
    ...currentState,
    status: 'idle',
    errorMessage: null,
  });
}

/**
 * Silently populates the in-memory spatial anchor if foreground location
 * permission is already granted and no anchor is active yet. Never prompts.
 */
export async function hydrateSpatialIfGranted(options?: {
  readonly timeoutMs?: number;
}): Promise<SpatialAnchor | null> {
  if (currentState.anchor !== null || currentState.status !== 'idle') {
    return currentState.anchor;
  }
  const gen = requestGeneration;
  const outcome = await locateDeviceIfGranted(options);
  if (gen !== requestGeneration || !outcome || outcome.kind !== 'ok') {
    return null;
  }
  emit({
    anchor: outcome.anchor,
    radiusId: currentState.radiusId,
    status: 'idle',
    errorMessage: null,
    anchorSeq: currentState.anchorSeq + 1,
  });
  return outcome.anchor;
}

/**
 * Requests device GPS location, updates the shared in-memory anchor on success,
 * or surfaces an inline error message while keeping any prior view intact.
 */
export async function locateNearMe(options?: {
  readonly timeoutMs?: number;
}): Promise<LocateDeviceOutcome> {
  const gen = (requestGeneration += 1);
  emit({
    ...currentState,
    status: 'locating',
    errorMessage: null,
  });

  const outcome = await locateDevice(options);
  if (gen !== requestGeneration) {
    return outcome;
  }

  if (outcome.kind === 'ok') {
    emit({
      anchor: outcome.anchor,
      radiusId: currentState.radiusId,
      status: 'idle',
      errorMessage: null,
      anchorSeq: currentState.anchorSeq + 1,
    });
  } else {
    emit({
      ...currentState,
      status: 'error',
      errorMessage: outcome.message,
    });
  }
  return outcome;
}

/**
 * Geocodes a typed city, state, or ZIP on-device via CLGeocoder and activates
 * it as the shared in-memory spatial anchor.
 */
export async function searchPlaceAnchor(query: string): Promise<GeocodePlaceOutcome> {
  const gen = (requestGeneration += 1);
  emit({
    ...currentState,
    status: 'geocoding',
    errorMessage: null,
  });

  const outcome = await geocodePlaceQuery(query);
  if (gen !== requestGeneration) {
    return outcome;
  }

  if (outcome.kind === 'ok') {
    emit({
      anchor: outcome.anchor,
      radiusId: currentState.radiusId,
      status: 'idle',
      errorMessage: null,
      anchorSeq: currentState.anchorSeq + 1,
    });
  } else {
    emit({
      ...currentState,
      status: 'error',
      errorMessage: outcome.message,
    });
  }
  return outcome;
}

/** Resets in-memory spatial state (intended for unit test isolation). */
export function resetSpatialState(): void {
  requestGeneration += 1;
  emit(INITIAL_STATE);
}
