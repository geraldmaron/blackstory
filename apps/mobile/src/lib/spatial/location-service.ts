/**
 * Native on-device location and geocoding service over `expo-location`.
 *
 * Privacy contract:
 *  - Coordinates stay strictly in memory on-device.
 *  - Nothing here writes coordinates to URLs, route params, AsyncStorage, SQLite,
 *    logs, or BlackStory API requests.
 *  - `geocodePlaceQuery` uses iOS `CLGeocoder` / Android `Geocoder` via
 *    `Location.geocodeAsync` at zero API cost.
 */
import * as Location from 'expo-location';
import type { SpatialAnchor } from './spatial-math';

const DEFAULT_LOCATE_TIMEOUT_MS = 8_000;
const LAST_KNOWN_MAX_AGE_MS = 120_000;
const MIN_PLACE_QUERY_LENGTH = 2;

const US_STATE_POSTAL_BY_NAME: Readonly<Record<string, string>> = {
  alabama: 'AL',
  alaska: 'AK',
  arizona: 'AZ',
  arkansas: 'AR',
  california: 'CA',
  colorado: 'CO',
  connecticut: 'CT',
  delaware: 'DE',
  'district of columbia': 'DC',
  florida: 'FL',
  georgia: 'GA',
  hawaii: 'HI',
  idaho: 'ID',
  illinois: 'IL',
  indiana: 'IN',
  iowa: 'IA',
  kansas: 'KS',
  kentucky: 'KY',
  louisiana: 'LA',
  maine: 'ME',
  maryland: 'MD',
  massachusetts: 'MA',
  michigan: 'MI',
  minnesota: 'MN',
  mississippi: 'MS',
  missouri: 'MO',
  montana: 'MT',
  nebraska: 'NE',
  nevada: 'NV',
  'new hampshire': 'NH',
  'new jersey': 'NJ',
  'new mexico': 'NM',
  'new york': 'NY',
  'north carolina': 'NC',
  'north dakota': 'ND',
  ohio: 'OH',
  oklahoma: 'OK',
  oregon: 'OR',
  pennsylvania: 'PA',
  'rhode island': 'RI',
  'south carolina': 'SC',
  'south dakota': 'SD',
  tennessee: 'TN',
  texas: 'TX',
  utah: 'UT',
  vermont: 'VT',
  virginia: 'VA',
  washington: 'WA',
  'west virginia': 'WV',
  wisconsin: 'WI',
  wyoming: 'WY',
};

const US_STATE_NAME_BY_POSTAL: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(US_STATE_POSTAL_BY_NAME).map(([name, postal]) => [
    postal,
    name
      .split(' ')
      .map((word) => (word === 'of' ? word : word.charAt(0).toUpperCase() + word.slice(1)))
      .join(' '),
  ]),
);

function normalizeStateFromRegion(region: string | null | undefined): {
  readonly statePostalCode?: string;
  readonly stateName?: string;
} {
  const trimmed = region?.trim();
  if (!trimmed) return {};
  const upper = trimmed.toUpperCase();
  if (US_STATE_NAME_BY_POSTAL[upper]) {
    return { statePostalCode: upper, stateName: US_STATE_NAME_BY_POSTAL[upper] };
  }
  const lower = trimmed.toLowerCase();
  const postal = US_STATE_POSTAL_BY_NAME[lower];
  if (postal) {
    return { statePostalCode: postal, stateName: US_STATE_NAME_BY_POSTAL[postal] };
  }
  return { stateName: trimmed };
}

type ReversePlaceDetails = {
  readonly label?: string;
  readonly city?: string;
  readonly statePostalCode?: string;
  readonly stateName?: string;
};

async function bestEffortReverseLabel(lat: number, lng: number): Promise<ReversePlaceDetails> {
  try {
    const results = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
    const first = results?.[0];
    if (!first) return {};

    const city =
      first.city?.trim() || first.subregion?.trim() || first.district?.trim() || undefined;
    const { statePostalCode, stateName } = normalizeStateFromRegion(first.region);
    const statePart = statePostalCode ?? stateName;

    const label =
      city && statePart
        ? `${city}, ${statePart}`
        : city || stateName || first.name?.trim() || undefined;

    return {
      ...(label ? { label } : {}),
      ...(city ? { city } : {}),
      ...(statePostalCode ? { statePostalCode } : {}),
      ...(stateName ? { stateName } : {}),
    };
  } catch {
    return {};
  }
}

export type LocateDeviceOutcome =
  | { readonly kind: 'ok'; readonly anchor: SpatialAnchor }
  | { readonly kind: 'denied'; readonly message: string; readonly canAskAgain: boolean }
  | { readonly kind: 'timeout'; readonly message: string }
  | { readonly kind: 'unavailable'; readonly message: string };

export type GeocodePlaceOutcome =
  | { readonly kind: 'ok'; readonly anchor: SpatialAnchor }
  | { readonly kind: 'not-found'; readonly message: string }
  | { readonly kind: 'error'; readonly message: string };

class LocationTimeoutError extends Error {
  constructor() {
    super('Location request timed out');
    this.name = 'LocationTimeoutError';
  }
}

function raceWithTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new LocationTimeoutError()), timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

function isValidCoordinatePair(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * Requests foreground permission if needed, reads fast last-known or current
 * balanced-accuracy coordinates, and reverse-geocodes a concise place label.
 */
export async function locateDevice(options?: {
  readonly timeoutMs?: number;
}): Promise<LocateDeviceOutcome> {
  return readDeviceAnchor(true, options);
}

/**
 * Reads the device's on-device location ONLY when foreground permission has
 * already been granted. Never shows a permission prompt.
 */
export async function locateDeviceIfGranted(options?: {
  readonly timeoutMs?: number;
}): Promise<LocateDeviceOutcome | null> {
  try {
    const existing = await Location.getForegroundPermissionsAsync();
    const granted = existing?.granted === true || existing?.status === 'granted';
    if (!granted) return null;
    return readDeviceAnchor(false, options);
  } catch {
    return null;
  }
}

async function readDeviceAnchor(
  requestPermission: boolean,
  options?: { readonly timeoutMs?: number },
): Promise<LocateDeviceOutcome> {
  const timeoutMs = options?.timeoutMs ?? DEFAULT_LOCATE_TIMEOUT_MS;

  try {
    if (requestPermission) {
      const permission = await Location.requestForegroundPermissionsAsync();
      const granted = permission?.granted === true || permission?.status === 'granted';
      if (!granted) {
        return {
          kind: 'denied',
          canAskAgain: Boolean(permission?.canAskAgain),
          message:
            'Location access is off. Type a city, state, or ZIP code instead, or allow location in Settings.',
        };
      }
    }

    let position: Location.LocationObject | null = null;
    try {
      position = await Location.getLastKnownPositionAsync({ maxAge: LAST_KNOWN_MAX_AGE_MS });
    } catch {
      position = null;
    }

    if (
      !position ||
      !isValidCoordinatePair(position.coords?.latitude, position.coords?.longitude)
    ) {
      position = await raceWithTimeout(
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        timeoutMs,
      );
    }

    const lat = position?.coords?.latitude;
    const lng = position?.coords?.longitude;
    if (!isValidCoordinatePair(lat, lng)) {
      return {
        kind: 'unavailable',
        message: 'Could not read your current location. Type a city, state, or ZIP code instead.',
      };
    }

    const place = await bestEffortReverseLabel(lat, lng);
    return {
      kind: 'ok',
      anchor: {
        lat,
        lng: lng as number,
        label: place.label ?? 'Current location',
        kind: 'device',
        ...(place.city ? { city: place.city } : {}),
        ...(place.statePostalCode ? { statePostalCode: place.statePostalCode } : {}),
        ...(place.stateName ? { stateName: place.stateName } : {}),
      },
    };
  } catch (err) {
    if (err instanceof LocationTimeoutError) {
      return {
        kind: 'timeout',
        message: 'Location took too long to respond. Try again or type a city or ZIP code.',
      };
    }
    return {
      kind: 'unavailable',
      message: 'Could not read your current location. Type a city, state, or ZIP code instead.',
    };
  }
}

/**
 * Resolves a typed city, state, ZIP code, or address into an on-device spatial
 * anchor using the platform's built-in geocoder (`CLGeocoder` on iOS).
 */
export async function geocodePlaceQuery(rawQuery: string): Promise<GeocodePlaceOutcome> {
  const query = rawQuery.replace(/\s+/g, ' ').trim();
  if (query.length < MIN_PLACE_QUERY_LENGTH) {
    return {
      kind: 'not-found',
      message: 'Type a city, state, or ZIP code to search nearby.',
    };
  }

  try {
    const matches = await Location.geocodeAsync(query);
    const first = matches?.[0];
    if (!first || !isValidCoordinatePair(first.latitude, first.longitude)) {
      return {
        kind: 'not-found',
        message: `Could not find "${query}". Try a city and state, or a ZIP code.`,
      };
    }

    const lat = first.latitude;
    const lng = first.longitude;
    const place = await bestEffortReverseLabel(lat, lng);

    return {
      kind: 'ok',
      anchor: {
        lat,
        lng,
        label: place.label ?? query,
        kind: 'place',
        ...(place.city ? { city: place.city } : {}),
        ...(place.statePostalCode ? { statePostalCode: place.statePostalCode } : {}),
        ...(place.stateName ? { stateName: place.stateName } : {}),
      },
    };
  } catch {
    return {
      kind: 'error',
      message: `Could not look up "${query}" right now. Try again or pick a state filter.`,
    };
  }
}
