/**
 * Visit hand-off helpers: open the device maps app at public-precision coordinates.
 * Never invents finer coordinates than the caller provides.
 *
 * View mode order: on iOS, try Apple Maps HTTPS first, then Google Maps HTTPS and `geo:` as
 * fallbacks (iOS does not natively handle `geo:`). On Android and other platforms, try `geo:`
 * first, then Google Maps HTTPS and Apple Maps HTTPS fallbacks via `Linking.openURL`.
 *
 * Walking mode (`travelMode: 'walk'`): enforces P-03 precision honesty by allowing walking
 * directions ONLY for sited records (`site`, `institution`, `campus`, `neighborhood`). Never
 * builds walking-direction URIs to a `city`, `county`, `state`, or unknown centroid.
 */
import { Linking, Platform } from 'react-native';

export type MapsHandoffResult = 'opened' | 'failed' | 'unavailable';

export type MapsTravelMode = 'view' | 'walk';

/**
 * P-03 precision allowlist: walking directions apply only to sited records,
 * never to city, county, state, or unspecified centroids.
 */
export const WALKING_DIRECTIONS_PRECISIONS = new Set<string>([
  'site',
  'institution',
  'campus',
  'neighborhood',
]);

/** Returns true only when stored location precision is sited enough for walking directions. */
export function supportsWalkingDirections(precision?: string): boolean {
  if (typeof precision !== 'string') return false;
  return WALKING_DIRECTIONS_PRECISIONS.has(precision.trim().toLowerCase());
}

export type MapsHandoffOptions = {
  readonly travelMode?: MapsTravelMode;
  /** Stored location precision; required to be sited when `travelMode === 'walk'`. */
  readonly precision?: string;
};

export type OpenExternalMapsArgs = {
  readonly lat: number;
  readonly lng: number;
  /** Optional place label for Apple/Google query strings (coords still required). */
  readonly label?: string;
  readonly travelMode?: MapsTravelMode;
  /** Stored location precision; required to be sited when `travelMode === 'walk'`. */
  readonly precision?: string;
};

function isFiniteCoord(value: number): boolean {
  return Number.isFinite(value);
}

function mapsQuery(lat: number, lng: number, label?: string): string {
  const coords = `${lat},${lng}`;
  const trimmed = typeof label === 'string' ? label.trim() : '';
  if (trimmed.length === 0) return coords;
  return `${trimmed} @ ${coords}`;
}

/** Builds the platform-ordered candidate URI list for a public-precision pin or walk hand-off. */
export function buildMapsHandoffUris(
  lat: number,
  lng: number,
  label?: string,
  options?: MapsHandoffOptions,
): readonly string[] {
  if (!isFiniteCoord(lat) || !isFiniteCoord(lng)) return [];
  const travelMode = options?.travelMode ?? 'view';

  if (travelMode === 'walk') {
    if (!supportsWalkingDirections(options?.precision)) {
      return [];
    }
    const destination = `${lat},${lng}`;
    const appleWalkUri = `https://maps.apple.com/?daddr=${destination}&dirflg=w`;
    const googleWalkUri = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&travelmode=walking`;
    if (Platform.OS === 'ios') {
      return [appleWalkUri, googleWalkUri];
    }
    return [googleWalkUri, appleWalkUri];
  }

  const query = mapsQuery(lat, lng, label);
  const geoUri =
    typeof label === 'string' && label.trim().length > 0
      ? `geo:${lat},${lng}?q=${encodeURIComponent(query)}`
      : `geo:${lat},${lng}`;
  const googleUri = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  const appleUri =
    typeof label === 'string' && label.trim().length > 0
      ? `https://maps.apple.com/?ll=${lat},${lng}&q=${encodeURIComponent(label.trim())}`
      : `https://maps.apple.com/?ll=${lat},${lng}`;
  if (Platform.OS === 'ios') {
    return [appleUri, googleUri, geoUri];
  }
  return [geoUri, googleUri, appleUri];
}

/**
 * Opens the preferred maps app at public-precision coordinates.
 * Returns `unavailable` when coords are not finite or walking directions are disallowed for the
 * record's precision; `failed` when every candidate rejects.
 */
export async function openExternalMaps(args: OpenExternalMapsArgs): Promise<MapsHandoffResult> {
  const { lat, lng, label, travelMode, precision } = args;
  const uris = buildMapsHandoffUris(lat, lng, label, {
    ...(travelMode ? { travelMode } : {}),
    ...(precision !== undefined ? { precision } : {}),
  });
  if (uris.length === 0) return 'unavailable';

  for (const uri of uris) {
    try {
      await Linking.openURL(uri);
      return 'opened';
    } catch {
      // Try the next fallback.
    }
  }
  return 'failed';
}

/**
 * @deprecated Prefer `openExternalMaps({ lat, lng, label? })`. Kept for callers that pass bare coords.
 */
export async function openMapsAtPublicAnchor(lat: number, lng: number): Promise<MapsHandoffResult> {
  return openExternalMaps({ lat, lng });
}
