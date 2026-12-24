import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import type { GeolocationApi } from '../../lib/geocode/browser-geolocation';
import {
  clearSpatialAnchor,
  getArchiveSpatialState,
  resetArchiveSpatialStateForTest,
  setSpatialAnchor,
  setSpatialRadius,
  triggerSpatialLocate,
} from './archive-spatial-state';

function fakeGeoError(code: number): GeolocationApi {
  return {
    getCurrentPosition(_ok, err) {
      err({ code, message: 'denied' });
    },
  };
}

function fakeGeoSuccess(latitude: number, longitude: number, accuracy?: number): GeolocationApi {
  return {
    getCurrentPosition(ok) {
      ok({ coords: { latitude, longitude, ...(accuracy !== undefined ? { accuracy } : {}) } });
    },
  };
}

describe('archive spatial state and geolocation error handling', () => {
  beforeEach(() => {
    resetArchiveSpatialStateForTest();
  });

  it('preserves prior spatial results and surfaces an alert message on geolocation failure', async () => {
    setSpatialAnchor({
      center: [-78.9019, 35.9963],
      label: 'Durham, North Carolina',
      source: 'town',
      townName: 'Durham, North Carolina',
    });
    setSpatialRadius('5mi');

    const ok = await triggerSpatialLocate(fakeGeoError(1));
    assert.equal(ok, false);

    const state = getArchiveSpatialState();
    assert.equal(state.locating, false);
    assert.equal(state.anchor?.label, 'Durham, North Carolina', 'prior anchor must be preserved');
    assert.equal(state.radiusId, '5mi', 'prior radius must be preserved');
    assert.ok(state.error && state.error.includes('Location is turned off'));
  });

  it('activates device spatial anchor in memory on geolocation success', async () => {
    const ok = await triggerSpatialLocate(fakeGeoSuccess(35.9963, -78.9019, 42));
    assert.equal(ok, true);

    const state = getArchiveSpatialState();
    assert.equal(state.locating, false);
    assert.equal(state.error, null);
    assert.equal(state.anchor?.source, 'device');
    assert.equal(state.anchor?.label, 'Near you');
    assert.deepEqual(state.anchor?.center, [-78.9019, 35.9963]);
    assert.equal(state.radiusId, '25mi');
  });

  it('clears anchor and error cleanly', () => {
    setSpatialAnchor({
      center: [-78.9019, 35.9963],
      label: 'Durham, North Carolina',
      source: 'town',
    });
    clearSpatialAnchor();
    const state = getArchiveSpatialState();
    assert.equal(state.anchor, null);
    assert.equal(state.error, null);
  });
});
