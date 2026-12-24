import * as Location from 'expo-location';
import { geocodePlaceQuery, locateDevice } from '../location-service';

const mockRequestPermissions = jest.mocked(Location.requestForegroundPermissionsAsync);
const mockGetLastKnown = jest.mocked(Location.getLastKnownPositionAsync);
const mockGetCurrent = jest.mocked(Location.getCurrentPositionAsync);
const mockGeocode = jest.mocked(Location.geocodeAsync);
const mockReverseGeocode = jest.mocked(Location.reverseGeocodeAsync);

beforeEach(() => {
  jest.clearAllMocks();
});

describe('location-service — locateDevice', () => {
  it('returns denied outcome with actionable fallback message when permission is refused', async () => {
    mockRequestPermissions.mockResolvedValue({
      status: Location.PermissionStatus.DENIED,
      granted: false,
      canAskAgain: false,
      expires: 'never',
    });

    const outcome = await locateDevice();
    expect(outcome.kind).toBe('denied');
    if (outcome.kind === 'denied') {
      expect(outcome.message).toMatch(/Type a city/);
      expect(outcome.canAskAgain).toBe(false);
    }
    expect(mockGetCurrent).not.toHaveBeenCalled();
  });

  it('uses fast last-known position and formats a short "City, ST" label via reverseGeocodeAsync', async () => {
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
        accuracy: 25,
        altitudeAccuracy: null,
        heading: null,
        speed: null,
      },
      timestamp: Date.now(),
    });
    mockReverseGeocode.mockResolvedValue([
      {
        city: 'Durham',
        region: 'North Carolina',
        country: 'United States',
        isoCountryCode: 'US',
        district: null,
        name: null,
        postalCode: '27701',
        street: null,
        streetNumber: null,
        subregion: 'Durham County',
        timezone: null,
        formattedAddress: null,
      },
    ]);

    const outcome = await locateDevice();
    expect(outcome).toEqual({
      kind: 'ok',
      anchor: {
        lat: 35.994,
        lng: -78.8986,
        label: 'Durham, NC',
        kind: 'device',
        city: 'Durham',
        statePostalCode: 'NC',
        stateName: 'North Carolina',
      },
    });
    expect(mockGetCurrent).not.toHaveBeenCalled();
  });

  it('falls back to getCurrentPositionAsync and "Current location" when reverse geocode fails', async () => {
    mockRequestPermissions.mockResolvedValue({
      status: Location.PermissionStatus.GRANTED,
      granted: true,
      canAskAgain: true,
      expires: 'never',
    });
    mockGetLastKnown.mockResolvedValue(null);
    mockGetCurrent.mockResolvedValue({
      coords: {
        latitude: 38.9072,
        longitude: -77.0369,
        altitude: null,
        accuracy: 30,
        altitudeAccuracy: null,
        heading: null,
        speed: null,
      },
      timestamp: Date.now(),
    });
    mockReverseGeocode.mockRejectedValue(new Error('offline geocoder'));

    const outcome = await locateDevice();
    expect(outcome).toEqual({
      kind: 'ok',
      anchor: {
        lat: 38.9072,
        lng: -77.0369,
        label: 'Current location',
        kind: 'device',
      },
    });
    expect(mockGetCurrent).toHaveBeenCalledWith({ accuracy: Location.Accuracy.Balanced });
  });

  it('returns timeout when getCurrentPositionAsync exceeds timeoutMs', async () => {
    jest.useFakeTimers();
    mockRequestPermissions.mockResolvedValue({
      status: Location.PermissionStatus.GRANTED,
      granted: true,
      canAskAgain: true,
      expires: 'never',
    });
    mockGetLastKnown.mockResolvedValue(null);
    mockGetCurrent.mockImplementation(() => new Promise(() => {}));

    const pending = locateDevice({ timeoutMs: 250 });
    await jest.advanceTimersByTimeAsync(300);
    const outcome = await pending;

    expect(outcome.kind).toBe('timeout');
    jest.useRealTimers();
  });

  it('returns unavailable when location throws', async () => {
    mockRequestPermissions.mockResolvedValue({
      status: Location.PermissionStatus.GRANTED,
      granted: true,
      canAskAgain: true,
      expires: 'never',
    });
    mockGetLastKnown.mockResolvedValue(null);
    mockGetCurrent.mockRejectedValue(new Error('GPS disabled'));

    const outcome = await locateDevice();
    expect(outcome.kind).toBe('unavailable');
  });
});

describe('location-service — geocodePlaceQuery', () => {
  it('rejects overly short queries cleanly without calling native geocoder', async () => {
    const outcome = await geocodePlaceQuery('a');
    expect(outcome.kind).toBe('not-found');
    expect(mockGeocode).not.toHaveBeenCalled();
  });

  it('resolves a typed ZIP or city via Location.geocodeAsync and enriches its label', async () => {
    mockGeocode.mockResolvedValue([
      { latitude: 35.994, longitude: -78.8986, altitude: undefined, accuracy: undefined },
    ]);
    mockReverseGeocode.mockResolvedValue([
      {
        city: 'Durham',
        region: 'NC',
        country: 'US',
        isoCountryCode: 'US',
        district: null,
        name: null,
        postalCode: '27701',
        street: null,
        streetNumber: null,
        subregion: null,
        timezone: null,
        formattedAddress: null,
      },
    ]);

    const outcome = await geocodePlaceQuery('27701');
    expect(mockGeocode).toHaveBeenCalledWith('27701');
    expect(outcome).toEqual({
      kind: 'ok',
      anchor: {
        lat: 35.994,
        lng: -78.8986,
        label: 'Durham, NC',
        kind: 'place',
        city: 'Durham',
        statePostalCode: 'NC',
        stateName: 'North Carolina',
      },
    });
  });

  it('returns not-found when CLGeocoder finds no match', async () => {
    mockGeocode.mockResolvedValue([]);
    const outcome = await geocodePlaceQuery('Atlantis 99999');
    expect(outcome.kind).toBe('not-found');
    if (outcome.kind === 'not-found') {
      expect(outcome.message).toContain('Atlantis 99999');
    }
  });
});
