/**
 * The night map's feed (docs/ui/redesign-2026-12.md sections 8 and 9): one row per published
 * record, cut to what a light, a list row and the timeline read. The record's own text is not in
 * it; a panel asks for that one record when it opens (`/atlas/lights?id=`).
 *
 * A row is a tuple because it is sent about five thousand times in one response.
 */
import type { ExploreMapFeature } from '../map-experience/build-explore-map-source';
import { recordMarkFor } from '../map-experience/geo-precision';

export type LightRow = readonly [
  id: string,
  name: string,
  lng: number,
  lat: number,
  /** First and last decade on the record as start years, 0 when no date is on the record. */
  first: number,
  last: number,
  kind: string,
  place: string,
  rank: number,
  quiet: 0 | 1,
  href: string,
  claims: number,
  sources: number,
];

export type Light = {
  /** Position in the feed, and the map feature's id minus one. */
  readonly i: number;
  readonly id: string;
  readonly name: string;
  readonly c: readonly [lng: number, lat: number];
  readonly first: number;
  readonly last: number;
  readonly kind: string;
  /** "Durham, North Carolina". */
  readonly place: string;
  readonly rank: number;
  /** A record with a sensitivity class: paper-white, no pulse, a shorter shaft. */
  readonly quiet: boolean;
  readonly href: string;
  readonly claims: number;
  readonly sources: number;
};

/**
 * How finely the archive places a record, as one number a map filter can compare. It follows the
 * shared mark table, so a campus is an area here as it is everywhere else, never one site.
 * 0 state, 1 county, 2 city, 3 neighborhood, 4 campus, 5 a known site.
 */
export function precisionRank(precision: string): number {
  if (recordMarkFor(precision) === 'dot') return 5;
  if (precision === 'campus') return 4;
  if (precision === 'neighborhood') return 3;
  if (precision === 'county') return 1;
  if (precision === 'state' || precision === 'country') return 0;
  return 2;
}

/** The precision a rank stands for, so every surface prints `precisionInWords` and nothing else. */
export const RANK_PRECISION = [
  'state',
  'county',
  'city',
  'neighborhood',
  'campus',
  'site',
] as const;
/** A real site or area: lit at street level, ranked by distance, offered as "Next place". */
export const SITED_RANK = 3;
/** A known site: the only records that get a shaft of light. */
export const EXACT_RANK = 5;

function decades(buckets: readonly string[]): readonly [number, number] {
  const years = buckets.map((bucket) => Number.parseInt(bucket, 10)).filter(Number.isFinite);
  return years.length > 0 ? [Math.min(...years), Math.max(...years)] : [0, 0];
}

export function toLightRow(feature: ExploreMapFeature): LightRow {
  const { properties: p, geometry } = feature;
  const [first, last] = decades(p.eraBuckets);
  return [
    p.entityId,
    p.displayName,
    Number(geometry.coordinates[0].toFixed(5)),
    Number(geometry.coordinates[1].toFixed(5)),
    first,
    last,
    p.kind,
    p.jurisdictionLabel ?? '',
    precisionRank(p.precision),
    p.sensitivityClass ? 1 : 0,
    p.href,
    p.evidenceCount,
    p.sourceCount ?? 0,
  ];
}

export function fromLightRows(rows: readonly LightRow[]): Light[] {
  return rows.map(
    ([id, name, lng, lat, first, last, kind, place, rank, quiet, href, claims, sources], i) => ({
      i,
      id,
      name,
      c: [lng, lat] as const,
      first,
      last,
      kind,
      place,
      rank,
      quiet: quiet === 1,
      href,
      claims,
      sources,
    }),
  );
}

/** "1900s to 1930s", "1920s", or that no date is on the record. */
export function eraLabel(light: Pick<Light, 'first' | 'last'>): string {
  if (!light.first) return 'Date not on record';
  return light.first === light.last ? `${light.first}s` : `${light.first}s to ${light.last}s`;
}

/**
 * Records placed only to a town or county, counted by place, at the mean of where they sit. The
 * map draws each as one count at street level, where those records are not lights.
 * shortcut: the count ignores the year the timeline stands at, recount by year if a page needs it.
 */
export function townCounts(
  lights: readonly Light[],
): { readonly place: string; readonly n: number; readonly c: Point }[] {
  const towns = new Map<string, { n: number; lng: number; lat: number }>();
  for (const light of lights) {
    if (light.rank >= SITED_RANK || !light.place) continue;
    const town = towns.get(light.place) ?? { n: 0, lng: 0, lat: 0 };
    town.n += 1;
    town.lng += light.c[0];
    town.lat += light.c[1];
    towns.set(light.place, town);
  }
  return [...towns].map(([place, t]) => ({ place, n: t.n, c: [t.lng / t.n, t.lat / t.n] }));
}

/**
 * The ground most of a set of lights stands on, as [west, south, east, north]: the outer 4% on
 * each axis is left out, so one record in Alaska does not pull the frame off the other thousand.
 */
export function lightBounds(
  lights: readonly Pick<Light, 'c'>[],
): readonly [number, number, number, number] | null {
  if (lights.length === 0) return null;
  const mid = (values: number[]) => {
    values.sort((a, b) => a - b);
    const cut = Math.floor(values.length * 0.04);
    return [values[cut]!, values[values.length - 1 - cut]!] as const;
  };
  const [west, east] = mid(lights.map((light) => light.c[0]));
  const [south, north] = mid(lights.map((light) => light.c[1]));
  return [west, south, east, north];
}

/** The hover card of a light: its name, where and when, and its source count. */
export function tipLines(light: Light): readonly [string, string, string] {
  const sources = `${light.sources.toLocaleString('en-US')} ${light.sources === 1 ? 'source' : 'sources'}`;
  return [light.name, `${light.place} · ${eraLabel(light)}`, sources];
}

/** The Archive list searched for a town: where a town count leads. */
export const townHref = (place: string): string => `/archive?q=${encodeURIComponent(place)}`;

export function kindLabel(kind: string): string {
  return kind.charAt(0).toUpperCase() + kind.slice(1);
}

export function proofLabel(light: Pick<Light, 'claims' | 'sources'>): string {
  const claims = `${light.claims} ${light.claims === 1 ? 'claim' : 'claims'} on the record`;
  return light.sources > 0
    ? `${claims}, ${light.sources} ${light.sources === 1 ? 'source' : 'sources'}`
    : claims;
}

type Point = readonly [lng: number, lat: number];
const RAD = Math.PI / 180;
/** Great-circle distance in miles. */
export function milesBetween(a: Point, b: Point): number {
  const dLat = (b[1] - a[1]) * RAD;
  const dLng = (b[0] - a[0]) * RAD;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin(dLng / 2) ** 2;
  return 2 * 3958.8 * Math.asin(Math.sqrt(h));
}

/** Past this the page says nothing close by is on the record, and names the nearest. */
export const NEAR_MILES = 50;
const LISTED = 8;

export type NearList = {
  /** Records with a real site or area, nearest first, each with its distance. */
  readonly sited: readonly { readonly light: Light; readonly miles: number }[];
  /** Records placed only at the same city or county: listed, never given a distance. */
  readonly also: readonly Light[];
  readonly town: string;
  /** True when even the nearest sited record is farther than `NEAR_MILES`. */
  readonly far: boolean;
};

/**
 * What is near a point (redesign-2026-12.md section 7). Only a record with a real site is ranked
 * and given a distance. A record placed at a city or county is not a point, so measuring to it
 * would invent precision; those are listed under the town's name instead. `pin` keeps a record
 * the reader picked on the map at the head of the list whatever its precision.
 */
export function nearTo(lights: readonly Light[], c: Point, pin?: Light): NearList {
  const sited = lights
    .filter((light) => light.rank >= SITED_RANK || light === pin)
    .map((light) => ({ light, miles: milesBetween(c, light.c) }))
    .sort((a, b) => a.miles - b.miles || Number(b.light === pin) - Number(a.light === pin))
    .slice(0, LISTED);
  const nearest = sited[0];
  const town = nearest?.light.place ?? '';
  const also =
    nearest && nearest.miles < 30
      ? lights
          .filter((light) => light.rank < SITED_RANK && light.place === town && light !== pin)
          .slice(0, LISTED)
      : [];
  return { sited, also, town, far: !nearest || nearest.miles > NEAR_MILES };
}

export type NearCity = { readonly name: string; readonly count: number; readonly c: Point };

const median = (values: number[]): number => values.sort((a, b) => a - b)[values.length >> 1] ?? 0;

/** The places with the most sited records, each centered where its sites are. */
export function topCities(lights: readonly Light[], count = 6): NearCity[] {
  const groups = new Map<string, Light[]>();
  for (const light of lights) {
    if (light.rank < SITED_RANK || !light.place) continue;
    const group = groups.get(light.place);
    if (group) group.push(light);
    else groups.set(light.place, [light]);
  }
  return [...groups.entries()]
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, count)
    .map(([name, group]) => ({
      name,
      count: group.length,
      c: [
        median(group.map((light) => light.c[0])),
        median(group.map((light) => light.c[1])),
      ] as const,
    }));
}

export type Freshness = { readonly week: number; readonly last: string };

/**
 * Beside a count of drawn records: how many of them were added in the last seven days, and when
 * the newest was. Rows for records the map does not draw are left out, so the two numbers are
 * about the same set.
 */
export function freshness(
  additions: readonly {
    readonly entityId: string;
    readonly addedAt: string;
    readonly inWeek: boolean;
  }[],
  drawn: { readonly has: (entityId: string) => boolean },
): Freshness | null {
  let week = 0;
  let last = '';
  for (const row of additions) {
    if (!drawn.has(row.entityId)) continue;
    if (row.inWeek) week += 1;
    // ISO timestamps in UTC sort as text.
    if (row.addedAt > last) last = row.addedAt;
  }
  return last ? { week, last } : null;
}
