import * as Location from 'expo-location';
import {
  clearSpatialAnchor,
  getSpatialState,
  locateNearMe,
  resetSpatialState,
  searchPlaceAnchor,
  setSpatialRadius,
} from '../spatial-state';

const mockRequestPermissions = jest.mocked(Location.requestForegroundPermissionsAsync);
const mockGetLastKnown = jest.mocked(Location.getLastKnownPositionAsync);
const mockGeocode = jest.mocked(Location.geocodeAsync);
const mockReverseGeocode = jest.mocked(Location.reverseGeocodeAsync);

beforeEach(() => {
  jest.clearAllMocks();
  resetSpatialState();
});

describe('spatial-state — shared in-memory store', () => {
  it('updates anchor, increments anchorSeq, changes radius, and clears cleanly', async () => {
    mockRequestPermissions.mockResolvedValue({
      status: Location.PermissionStatus.GRANTED,
      granted: true,
      canAskAgain: true,
      expires: 'never',
    });
    mockGetLastKnown.mockResolvedValue({
      coords: {
        latitude: 35.994,
        longitude: -78.8986,
        altitude: null,
        accuracy: 20,
        altitudeAccuracy: null,
        heading: null,
        speed: null,
      },
      timestamp: Date.now(),
    });
    mockReverseGeocode.mockResolvedValue([
      {
        city: 'Durham',
        region: 'NC',
        country: 'US',
        isoCountryCode: 'US',
        district: null,
        name: null,
        postalCode: null,
        street: null,
        streetNumber: null,
        subregion: null,
        timezone: null,
        formattedAddress: null,
      },
    ]);

    const outcome = await locateNearMe();
    expect(outcome.kind).toBe('ok');
    const afterLocate = getSpatialState();
    expect(afterLocate.anchor?.label).toBe('Durham, NC');
    expect(afterLocate.anchorSeq).toBe(1);
    expect(afterLocate.status).toBe('idle');

    setSpatialRadius('5');
    expect(getSpatialState().radiusId).toBe('5');
    expect(getSpatialState().anchorSeq).toBe(2);

    clearSpatialAnchor();
    expect(getSpatialState().anchor).toBeNull();
    expect(getSpatialState().errorMessage).toBeNull();
  });

  it('surfaces inline error without dropping an existing anchor when a new geocode fails', async () => {
    mockGeocode.mockResolvedValueOnce([{ latitude: 36.154, longitude: -95.9928 }]);
    mockReverseGeocode.mockResolvedValueOnce([
      {
        city: 'Tulsa',
        region: 'OK',
        country: 'US',
        isoCountryCode: 'US',
        district: null,
        name: null,
        postalCode: null,
        street: null,
        streetNumber: null,
        subregion: null,
        timezone: null,
        formattedAddress: null,
      },
    ]);
    await searchPlaceAnchor('Tulsa, OK');
    expect(getSpatialState().anchor?.label).toBe('Tulsa, OK');

    mockGeocode.mockResolvedValueOnce([]);
    const failed = await searchPlaceAnchor('Nowhereville');
    expect(failed.kind).toBe('not-found');
    expect(getSpatialState().status).toBe('error');
    expect(getSpatialState().errorMessage).toMatch(/Nowhereville/);
    // Existing anchor stays intact so the user's current view is not wiped.
    expect(getSpatialState().anchor?.label).toBe('Tulsa, OK');
  });
});
