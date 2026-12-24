/**
 * Unit tests for public-precision maps hand-off URIs and open ordering.
 */
import { Linking, Platform } from 'react-native';
import {
  buildMapsHandoffUris,
  openExternalMaps,
  openMapsAtPublicAnchor,
  supportsWalkingDirections,
} from '../maps-handoff';

function withPlatformOs<T>(os: 'ios' | 'android', fn: () => T): T {
  const original = Platform.OS;
  Object.defineProperty(Platform, 'OS', { configurable: true, value: os });
  try {
    return fn();
  } finally {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: original });
  }
}

async function withPlatformOsAsync<T>(os: 'ios' | 'android', fn: () => Promise<T>): Promise<T> {
  const original = Platform.OS;
  Object.defineProperty(Platform, 'OS', { configurable: true, value: os });
  try {
    return await fn();
  } finally {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: original });
  }
}

describe('buildMapsHandoffUris', () => {
  it('uses exact public coordinates without inventing extra decimal precision', () => {
    for (const os of ['ios', 'android'] as const) {
      withPlatformOs(os, () => {
        const uris = buildMapsHandoffUris(33.749, -84.388);
        expect(uris).toHaveLength(3);
        expect(uris.every((u) => u.includes('33.749') && u.includes('-84.388'))).toBe(true);
        // Never invents extra decimal precision beyond what was passed.
        expect(uris.every((u) => !u.includes('33.7490'))).toBe(true);
      });
    }
  });

  it('returns an empty list for non-finite coordinates', () => {
    expect(buildMapsHandoffUris(Number.NaN, -84.388)).toEqual([]);
    expect(buildMapsHandoffUris(33.749, Number.POSITIVE_INFINITY)).toEqual([]);
  });

  it('orders HTTPS Apple Maps first on iOS, followed by Google Maps and geo:', () => {
    withPlatformOs('ios', () => {
      const uris = buildMapsHandoffUris(1, 2);
      expect(uris).toEqual([
        'https://maps.apple.com/?ll=1,2',
        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('1,2')}`,
        'geo:1,2',
      ]);
    });
  });

  it('keeps geo: first on Android, followed by Google Maps and HTTPS Apple Maps', () => {
    withPlatformOs('android', () => {
      const uris = buildMapsHandoffUris(33.749, -84.388);
      expect(uris).toEqual([
        'geo:33.749,-84.388',
        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('33.749,-84.388')}`,
        'https://maps.apple.com/?ll=33.749,-84.388',
      ]);
    });
  });

  it('includes an optional label in HTTPS Apple, Google, and geo query strings on iOS', () => {
    withPlatformOs('ios', () => {
      const uris = buildMapsHandoffUris(33.749, -84.388, 'Bethel AME');
      expect(uris[0]).toBe(
        `https://maps.apple.com/?ll=33.749,-84.388&q=${encodeURIComponent('Bethel AME')}`,
      );
      expect(uris[1]).toContain('https://www.google.com/maps');
      expect(uris[1]).toContain(encodeURIComponent('Bethel AME'));
      expect(uris[2]).toMatch(/^geo:33\.749,-84\.388\?q=/);
      expect(uris[2]).toContain(encodeURIComponent('Bethel AME'));
    });
  });

  it('includes an optional label in Android order with HTTPS Apple Maps fallback', () => {
    withPlatformOs('android', () => {
      const uris = buildMapsHandoffUris(33.749, -84.388, 'Bethel AME');
      expect(uris[0]).toMatch(/^geo:33\.749,-84\.388\?q=/);
      expect(uris[0]).toContain(encodeURIComponent('Bethel AME'));
      expect(uris[1]).toContain('https://www.google.com/maps');
      expect(uris[1]).toContain(encodeURIComponent('Bethel AME'));
      expect(uris[2]).toBe(
        `https://maps.apple.com/?ll=33.749,-84.388&q=${encodeURIComponent('Bethel AME')}`,
      );
    });
  });
});

describe('openExternalMaps', () => {
  afterEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  it('opens HTTPS Apple Maps on the first call on iOS without trying geo: first', async () => {
    await withPlatformOsAsync('ios', async () => {
      const spy = jest.spyOn(Linking, 'openURL').mockResolvedValueOnce(true as never);
      const result = await openExternalMaps({ lat: 33.749, lng: -84.388, label: 'Atlanta' });
      expect(result).toBe('opened');
      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy).toHaveBeenCalledWith('https://maps.apple.com/?ll=33.749,-84.388&q=Atlanta');
    });
  });

  it('opens geo: first on Android and stops on success', async () => {
    await withPlatformOsAsync('android', async () => {
      const spy = jest.spyOn(Linking, 'openURL').mockResolvedValueOnce(true as never);
      const result = await openExternalMaps({ lat: 33.749, lng: -84.388 });
      expect(result).toBe('opened');
      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy).toHaveBeenCalledWith('geo:33.749,-84.388');
    });
  });

  it('falls through to Google Maps when Apple Maps rejects on iOS', async () => {
    await withPlatformOsAsync('ios', async () => {
      const spy = jest
        .spyOn(Linking, 'openURL')
        .mockRejectedValueOnce(new Error('apple maps unavailable'))
        .mockResolvedValueOnce(true as never);
      const result = await openExternalMaps({ lat: 33.749, lng: -84.388 });
      expect(result).toBe('opened');
      expect(spy).toHaveBeenCalledTimes(2);
      expect(spy).toHaveBeenNthCalledWith(1, 'https://maps.apple.com/?ll=33.749,-84.388');
      expect(spy).toHaveBeenNthCalledWith(
        2,
        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('33.749,-84.388')}`,
      );
    });
  });

  it('falls through to Google Maps when geo: rejects on Android', async () => {
    await withPlatformOsAsync('android', async () => {
      const spy = jest
        .spyOn(Linking, 'openURL')
        .mockRejectedValueOnce(new Error('no geo handler'))
        .mockResolvedValueOnce(true as never);
      const result = await openExternalMaps({ lat: 33.749, lng: -84.388 });
      expect(result).toBe('opened');
      expect(spy).toHaveBeenCalledTimes(2);
      expect(spy).toHaveBeenNthCalledWith(1, 'geo:33.749,-84.388');
      expect(spy).toHaveBeenNthCalledWith(
        2,
        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('33.749,-84.388')}`,
      );
    });
  });

  it('returns unavailable for non-finite coords without calling Linking', async () => {
    const spy = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
    const result = await openExternalMaps({ lat: Number.NaN, lng: -84.388 });
    expect(result).toBe('unavailable');
    expect(spy).not.toHaveBeenCalled();
  });

  it('returns failed when every candidate rejects', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no handler'));
    const result = await openExternalMaps({ lat: 33.749, lng: -84.388 });
    expect(result).toBe('failed');
  });
});

describe('openMapsAtPublicAnchor', () => {
  afterEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  it('delegates to openExternalMaps', async () => {
    const spy = jest.spyOn(Linking, 'openURL').mockResolvedValueOnce(true as never);
    const result = await openMapsAtPublicAnchor(33.749, -84.388);
    expect(result).toBe('opened');
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

describe('walking directions (P-03 precision honesty)', () => {
  afterEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  it('permits walking directions only for sited precisions, never city/county/state centroids', () => {
    expect(supportsWalkingDirections('site')).toBe(true);
    expect(supportsWalkingDirections('institution')).toBe(true);
    expect(supportsWalkingDirections('campus')).toBe(true);
    expect(supportsWalkingDirections('neighborhood')).toBe(true);

    expect(supportsWalkingDirections('city')).toBe(false);
    expect(supportsWalkingDirections('county')).toBe(false);
    expect(supportsWalkingDirections('state')).toBe(false);
    expect(supportsWalkingDirections('')).toBe(false);
    expect(supportsWalkingDirections(undefined)).toBe(false);
  });

  it('builds Apple Maps dirflg=w first on iOS and Google Maps travelmode=walking as fallback', () => {
    withPlatformOs('ios', () => {
      const uris = buildMapsHandoffUris(33.749, -84.388, 'Bethel AME', {
        travelMode: 'walk',
        precision: 'site',
      });
      expect(uris).toEqual([
        'https://maps.apple.com/?daddr=33.749,-84.388&dirflg=w',
        `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent('33.749,-84.388')}&travelmode=walking`,
      ]);
    });
  });

  it('builds Google Maps travelmode=walking first on Android', () => {
    withPlatformOs('android', () => {
      const uris = buildMapsHandoffUris(33.749, -84.388, 'Dunbar Campus', {
        travelMode: 'walk',
        precision: 'campus',
      });
      expect(uris).toEqual([
        `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent('33.749,-84.388')}&travelmode=walking`,
        'https://maps.apple.com/?daddr=33.749,-84.388&dirflg=w',
      ]);
    });
  });

  it('returns no walking URIs and unavailable for city, county, state, or missing precision', async () => {
    const spy = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
    for (const precision of ['city', 'county', 'state', undefined] as const) {
      expect(
        buildMapsHandoffUris(33.749, -84.388, 'Atlanta', { travelMode: 'walk', precision }),
      ).toEqual([]);
      const result = await openExternalMaps({
        lat: 33.749,
        lng: -84.388,
        label: 'Atlanta',
        travelMode: 'walk',
        precision,
      });
      expect(result).toBe('unavailable');
    }
    expect(spy).not.toHaveBeenCalled();
  });

  it('opens Apple Maps walking directions on iOS for sited records', async () => {
    await withPlatformOsAsync('ios', async () => {
      const spy = jest.spyOn(Linking, 'openURL').mockResolvedValueOnce(true as never);
      const result = await openExternalMaps({
        lat: 33.749,
        lng: -84.388,
        label: 'Historic Dunbar neighborhood',
        travelMode: 'walk',
        precision: 'neighborhood',
      });
      expect(result).toBe('opened');
      expect(spy).toHaveBeenCalledWith('https://maps.apple.com/?daddr=33.749,-84.388&dirflg=w');
    });
  });
});
