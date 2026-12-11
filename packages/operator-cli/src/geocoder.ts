import { fetchCensusAddressGeocode, type SafeHttpClient } from '@repo/domain';
import type { ResearchProfile } from '@repo/research-kernel';
import { censusSafeHttpClient } from './census-http.js';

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
    const resolution = await fetchCensusAddressGeocode(client, trimmed);
    if (resolution.status !== 'resolved' || !resolution.coordinates) return null;
    return {
      adapter: 'us-census',
      matchedAddress: resolution.matchedAddress ?? trimmed,
      latitude: resolution.coordinates.lat,
      longitude: resolution.coordinates.lng,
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

  const fetchImpl = options.fetchImpl ?? fetch;
  const response = await fetchImpl(url.toString(), {
    headers: {
      accept: 'application/json',
      'user-agent': options.userAgent ?? DEFAULT_USER_AGENT,
    },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    throw new Error(`Geocoder (${adapter}) failed with HTTP ${response.status}`);
  }
  const hits = (await response.json()) as Record<string, unknown>[];
  const top = hits[0];
  if (!top) return null;
  const lat = Number(top.lat);
  const lon = Number(top.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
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
