import { fetchCensusAddressGeocode, type SafeHttpClient } from '@repo/domain';
import type { ResearchProfile } from '@repo/research-kernel';
import { censusSafeHttpClient } from './census-http.js';
import { pinnedHttpsRequest } from './pinned-https.js';

export type GeocodePrecision =
  'site' | 'institution' | 'neighborhood' | 'city' | 'county' | 'state' | 'country';

export interface GeocodeResult {
  readonly adapter: 'us-census' | 'nominatim' | 'custom';
  readonly matchedAddress: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly precision: GeocodePrecision;
  readonly countryCode?: string;
}

export interface GeocodeOptions {
  readonly fetchImpl?: typeof fetch;
  readonly censusClient?: SafeHttpClient;
  readonly userAgent?: string;
}

const DEFAULT_NOMINATIM_ENDPOINT = 'https://nominatim.openstreetmap.org/search';
const DEFAULT_USER_AGENT =
  'blackstory-research-framework/1.0 (evidence-first historical geocoding)';

/** Map Nominatim address/type granularity to honest precision (P-03: never sharper than evidence). */
function nominatimPrecision(hit: Record<string, unknown>): GeocodePrecision {
  const addresstype = String(hit.addresstype ?? hit.type ?? '').toLowerCase();
  if (['building', 'house', 'amenity', 'museum', 'university', 'hospital'].includes(addresstype)) {
    return 'institution';
  }
  if (['suburb', 'neighbourhood', 'quarter', 'district'].includes(addresstype)) {
    return 'neighborhood';
  }
  if (['city', 'town', 'village', 'municipality'].includes(addresstype)) {
    return 'city';
  }
  if (['county', 'state_district'].includes(addresstype)) {
    return 'county';
  }
  if (['state', 'region', 'province'].includes(addresstype)) {
    return 'state';
  }
  return 'country';
}

/**
 * Geocode a sourced address using the active ResearchProfile's geocoder adapter.
 * US profiles use the US Census geocoder; non-US profiles route to Nominatim (or custom endpoint)
 * with explicit country codes and honest P-03 precision mapping.
 */
export async function geocodeAddressForProfile(
  address: string,
  profile: ResearchProfile,
  options: GeocodeOptions = {},
): Promise<GeocodeResult | null> {
  const trimmed = address.trim();
  if (!trimmed) throw new Error('Address is required for geocoding');
  const adapter = profile.geocoder?.adapter ?? 'us-census';

  if (adapter === 'us-census') {
    const client = options.censusClient ?? censusSafeHttpClient;
    const matches = await fetchCensusAddressGeocode({ address: trimmed, client });
    const best = matches.length === 1 ? matches[0] : undefined;
    if (!best) return null;
    return {
      adapter: 'us-census',
      matchedAddress: best.matchedAddress ?? trimmed,
      latitude: best.lat,
      longitude: best.lng,
      precision: 'site',
      countryCode: 'US',
    };
  }

  const endpoint = profile.geocoder?.endpoint ?? DEFAULT_NOMINATIM_ENDPOINT;
  const url = new URL(endpoint);
  url.searchParams.set('q', trimmed);
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('addressdetails', '1');
  url.searchParams.set('limit', '1');
  if (profile.geocoder?.countryCodes?.length) {
    url.searchParams.set(
      'countrycodes',
      profile.geocoder.countryCodes.map((c) => c.toLowerCase()).join(','),
    );
  }

  const headers = {
    accept: 'application/json',
    'user-agent': options.userAgent ?? DEFAULT_USER_AGENT,
  };
  let hits: unknown;
  if (options.fetchImpl) {
    const response = await options.fetchImpl(url.toString(), {
      headers,
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      throw new Error(`Geocoder (${adapter}) failed with HTTP ${response.status}`);
    }
    hits = await response.json();
  } else {
    if (url.protocol !== 'https:') {
      throw new Error(`Geocoder (${adapter}) endpoint must use https:`);
    }
    const response = await pinnedHttpsRequest({
      url: url.toString(),
      allowedHostnames: [url.hostname.toLowerCase()],
      method: 'GET',
      headers,
      allowedContentTypes: ['application/json', 'text/json'],
      maxBytes: 2 * 1024 * 1024,
      timeoutMs: 15_000,
    });
    if (response.status !== 200) {
      throw new Error(`Geocoder (${adapter}) failed with HTTP ${response.status}`);
    }
    hits = JSON.parse(response.body.toString('utf8'));
  }
  if (!Array.isArray(hits)) return null;
  const top = hits[0] as Record<string, unknown> | undefined;
  if (!top || typeof top !== 'object') return null;
  const parseCoord = (value: unknown, maxAbs: number): number | undefined => {
    if (typeof value === 'number') {
      return Number.isFinite(value) && Math.abs(value) <= maxAbs ? value : undefined;
    }
    if (typeof value === 'string') {
      const s = value.trim();
      if (!s) return undefined;
      const n = Number(s);
      return Number.isFinite(n) && Math.abs(n) <= maxAbs ? n : undefined;
    }
    return undefined;
  };
  const lat = parseCoord(top.lat, 90);
  const lon = parseCoord(top.lon, 180);
  if (lat === undefined || lon === undefined) {
    return null;
  }
  const addressObj = (top.address ?? {}) as Record<string, unknown>;
  const countryCode =
    typeof addressObj.country_code === 'string' ? addressObj.country_code.toUpperCase() : undefined;

  return {
    adapter,
    matchedAddress: String(top.display_name ?? trimmed),
    latitude: lat,
    longitude: lon,
    precision: nominatimPrecision(top),
    ...(countryCode ? { countryCode } : {}),
  };
}
