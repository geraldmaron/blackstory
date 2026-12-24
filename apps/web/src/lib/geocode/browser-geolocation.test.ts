/**
 * Unit tests for the `navigator.geolocation` wrapper against a fake `GeolocationApi`
 * no DOM/browser environment required.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  FALLBACK_GEOLOCATION_TIMEOUT_MS,
  GEOLOCATION_FAILSAFE_BUFFER_MS,
  PRIMARY_GEOLOCATION_TIMEOUT_MS,
  requestBrowserLocation,
  type GeolocationApi,
} from './browser-geolocation';

function fakeSuccess(latitude: number, longitude: number): GeolocationApi {
  return {
    getCurrentPosition(onSuccess) {
      onSuccess({ coords: { latitude, longitude } });
    },
  };
}

function fakeError(code: number): GeolocationApi {
  return {
    getCurrentPosition(_onSuccess, onError) {
      onError({ code, message: 'simulated' });
    },
  };
}

test('resolves ok:false reason:unsupported when no GeolocationApi is available', async () => {
  const outcome = await requestBrowserLocation(undefined);
  assert.deepEqual(outcome, { ok: false, reason: 'unsupported' });
});

test('resolves ok:true with lat/lng mapped from coords.latitude/longitude', async () => {
  const outcome = await requestBrowserLocation(fakeSuccess(38.846, -76.927));
  assert.deepEqual(outcome, { ok: true, position: { lat: 38.846, lng: -76.927 } });
});

test('maps GeolocationPositionError code 1 to permission_denied', async () => {
  const outcome = await requestBrowserLocation(fakeError(1));
  assert.deepEqual(outcome, { ok: false, reason: 'permission_denied' });
});

test('maps GeolocationPositionError code 2 to position_unavailable', async () => {
  const outcome = await requestBrowserLocation(fakeError(2));
  assert.deepEqual(outcome, { ok: false, reason: 'position_unavailable' });
});

test('maps GeolocationPositionError code 3 to timeout', async () => {
  const outcome = await requestBrowserLocation(fakeError(3));
  assert.deepEqual(outcome, { ok: false, reason: 'timeout' });
});

test('maps an unrecognized error code to unknown_error', async () => {
  const outcome = await requestBrowserLocation(fakeError(99));
  assert.deepEqual(outcome, { ok: false, reason: 'unknown_error' });
});

test('defaults to standard accuracy and falls back to opposite accuracy on timeout', async () => {
  const calls: (boolean | undefined)[] = [];
  const flakyGeo: GeolocationApi = {
    getCurrentPosition(onSuccess, onError, options) {
      calls.push(options?.enableHighAccuracy);
      if (calls.length === 1) {
        onError({ code: 3, message: 'timeout' });
        return;
      }
      onSuccess({ coords: { latitude: 33.749, longitude: -84.388, accuracy: 45 } });
    },
  };
  const outcome = await requestBrowserLocation(flakyGeo);
  assert.deepEqual(calls, [false, true]);
  assert.deepEqual(outcome, {
    ok: true,
    position: { lat: 33.749, lng: -84.388, accuracy: 45 },
  });
});

test('never retries after permission_denied', async () => {
  let count = 0;
  const deniedGeo: GeolocationApi = {
    getCurrentPosition(_onSuccess, onError) {
      count += 1;
      onError({ code: 1, message: 'denied' });
    },
  };
  const outcome = await requestBrowserLocation(deniedGeo);
  assert.equal(count, 1);
  assert.deepEqual(outcome, { ok: false, reason: 'permission_denied' });
});

test('keeps total primary + fallback timeout budget responsive (under 10s, avoiding ~21s stalls)', async () => {
  const timeouts: (number | undefined)[] = [];
  const timeoutGeo: GeolocationApi = {
    getCurrentPosition(_onSuccess, onError, options) {
      timeouts.push(options?.timeout);
      onError({ code: 3, message: 'timeout' });
    },
  };
  const outcome = await requestBrowserLocation(timeoutGeo);
  assert.deepEqual(outcome, { ok: false, reason: 'timeout' });
  assert.deepEqual(timeouts, [PRIMARY_GEOLOCATION_TIMEOUT_MS, FALLBACK_GEOLOCATION_TIMEOUT_MS]);
  const worstCaseMs =
    PRIMARY_GEOLOCATION_TIMEOUT_MS +
    FALLBACK_GEOLOCATION_TIMEOUT_MS +
    GEOLOCATION_FAILSAFE_BUFFER_MS * 2;
  assert.ok(worstCaseMs <= 10_000, `expected worst-case timeout <= 10000ms, got ${worstCaseMs}ms`);
});
