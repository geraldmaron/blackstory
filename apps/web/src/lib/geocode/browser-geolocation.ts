/**
 * Thin, dependency-injectable wrapper around the browser's `navigator.geolocation` Web API
 * . This module
 * never calls `getCurrentPosition` on its own it is only ever invoked from
 * `../../components/location/LocationConsentButton.tsx`'s click handler, so the permission
 * prompt (and any real GPS/network location lookup) can only ever follow a deliberate button
 * press, never a page-load effect or any other implicit trigger.
 *
 * Kept separate from the React component specifically so this callback-to-promise adaptation and
 * its error-code mapping are unit-testable against a fake `GeolocationApi` with no DOM/browser
 * environment required (this app's test suite runs under plain `node:test`, no jsdom).
 */

export type BrowserCoordinates = {
  readonly lat: number;
  readonly lng: number;
  /** Device-reported 68%-confidence radius in meters, when the browser supplies one. */
  readonly accuracy?: number;
};

export type GeolocationDenialReason =
  'unsupported' | 'permission_denied' | 'position_unavailable' | 'timeout' | 'unknown_error';

export type GeolocationOutcome =
  | { readonly ok: true; readonly position: BrowserCoordinates }
  | { readonly ok: false; readonly reason: GeolocationDenialReason };

/** Structural subset of the DOM `Geolocation` interface this module actually calls.  */
export type GeolocationApi = {
  getCurrentPosition(
    onSuccess: (position: {
      readonly coords: {
        readonly latitude: number;
        readonly longitude: number;
        readonly accuracy?: number;
      };
    }) => void,
    onError: (error: { readonly code: number; readonly message: string }) => void,
    options?: PositionOptionsLike,
  ): void;
};

export type PositionOptionsLike = {
  readonly enableHighAccuracy?: boolean;
  readonly timeout?: number;
  readonly maximumAge?: number;
};

/** Responsive primary timeout: Wi-Fi / fused OS location settles in <300ms when available. */
export const PRIMARY_GEOLOCATION_TIMEOUT_MS = 5_000;
/** Bounded fallback timeout so total worst-case wait stays under 10s instead of chaining ~21s. */
export const FALLBACK_GEOLOCATION_TIMEOUT_MS = 4_000;
/** Failsafe buffer above the DOM timeout for browsers that ignore `PositionOptions.timeout`. */
export const GEOLOCATION_FAILSAFE_BUFFER_MS = 500;

/**
 * Fast, reliable default: standard accuracy (`enableHighAccuracy: false`) resolves via OS Wi-Fi /
 * fused network location in <300ms on laptops and indoor phones without stalling on a cold GPS
 * hardware lock, and accepts a 5-minute OS cache. If standard accuracy times out or is unavailable,
 * `requestBrowserLocation` falls back once to the opposite accuracy mode within a tight timeout
 * budget, while never retrying after `permission_denied`.
 */
const DEFAULT_OPTIONS: PositionOptionsLike = {
  enableHighAccuracy: false,
  timeout: PRIMARY_GEOLOCATION_TIMEOUT_MS,
  maximumAge: 300_000,
};

/** Standard `GeolocationPositionError.code` values (1=PERMISSION_DENIED, 2=POSITION_UNAVAILABLE, 3=TIMEOUT).  */
function reasonForErrorCode(code: number): GeolocationDenialReason {
  if (code === 1) return 'permission_denied';
  if (code === 2) return 'position_unavailable';
  if (code === 3) return 'timeout';
  return 'unknown_error';
}

function getPositionOnce(
  geolocation: GeolocationApi,
  options: PositionOptionsLike,
): Promise<GeolocationOutcome> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (outcome: GeolocationOutcome) => {
      if (settled) return;
      settled = true;
      clearTimeout(failsafe);
      resolve(outcome);
    };
    // Guard against browsers/OS location services that ignore the DOM `timeout` option and hang.
    const failsafe = setTimeout(
      () => finish({ ok: false, reason: 'timeout' }),
      (options.timeout ?? PRIMARY_GEOLOCATION_TIMEOUT_MS) + GEOLOCATION_FAILSAFE_BUFFER_MS,
    );
    geolocation.getCurrentPosition(
      (position) => {
        finish({
          ok: true,
          position: {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            ...(typeof position.coords.accuracy === 'number' &&
            Number.isFinite(position.coords.accuracy)
              ? { accuracy: position.coords.accuracy }
              : {}),
          },
        });
      },
      (error) => {
        finish({ ok: false, reason: reasonForErrorCode(error.code) });
      },
      options,
    );
  });
}

/**
 * Requests the browser's current position with a bounded two-stage accuracy fallback.
 * `geolocation` is `undefined` on browsers/contexts where the API does not exist (or where a
 * Permissions-Policy disables it), resolving to `{ ok: false, reason: 'unsupported' }` rather
 * than throwing, so the caller can fall through to manual place search.
 */
export async function requestBrowserLocation(
  geolocation: GeolocationApi | undefined,
  options: PositionOptionsLike = {},
): Promise<GeolocationOutcome> {
  if (!geolocation) {
    return { ok: false, reason: 'unsupported' };
  }
  const primaryOptions: PositionOptionsLike = { ...DEFAULT_OPTIONS, ...options };
  const first = await getPositionOnce(geolocation, primaryOptions);
  if (first.ok) return first;
  if (first.reason !== 'timeout' && first.reason !== 'position_unavailable') {
    return first;
  }
  const fallbackOptions: PositionOptionsLike = {
    enableHighAccuracy: !primaryOptions.enableHighAccuracy,
    timeout: Math.min(
      primaryOptions.timeout ?? PRIMARY_GEOLOCATION_TIMEOUT_MS,
      FALLBACK_GEOLOCATION_TIMEOUT_MS,
    ),
    maximumAge: primaryOptions.enableHighAccuracy ? 300_000 : 60_000,
  };
  return getPositionOnce(geolocation, fallbackOptions);
}
