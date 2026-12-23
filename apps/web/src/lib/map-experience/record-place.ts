/**
 * The place a record belongs to on the place map, for its embed (`RecordMap`): the same place
 * `/explore` counts it in, with the same record count and the same `?place=` address
 * (`docs/ui/patterns-place-map.md`, "Embeds"). Server-side: the count needs the whole catalog, so
 * the embed receives the finished token and never loads the catalog itself.
 *
 * A record is named by its deepest known place (city, else county, else state). The county needs
 * the county geometry; where the server cannot read it the record is named by its state, which is
 * coarser, never sharper.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { cache } from 'react';
import { pathIncludes } from '@repo/domain/map/place-groups';
import { loadDoorPinPlate } from './door-catalog';
import { peekExploreMapSource, type ExploreMapFeatureCollection } from './build-explore-map-source';
import type { PublicEntityView } from '../../data/public-seed';
import type { CountyGeometryCollection } from './county-hatch';
import { placeGroupsFor } from './place-map';
import { DEFAULT_EXPLORE_FILTERS } from './filters';
import { buildExploreHref, defaultExploreOverlayState, exploreRecordHref } from './url-state';
import { parseFirstPaintPinId } from './first-paint-pins';

export type RecordPlace = {
  readonly key: string;
  readonly name: string;
  /** Records the archive holds in this place, the number `/explore` shows when it is entered. */
  readonly count: number;
  /** `/explore` with this place entered and the record selected inside it. */
  readonly href: string;
};

/** The map view at `place=<key>&selected=<id>`: the place entered, the record found inside it. */
export function recordPlaceHref(placeKey: string, entityId: string): string {
  return buildExploreHref({
    filters: DEFAULT_EXPLORE_FILTERS,
    ...defaultExploreOverlayState(),
    place: placeKey,
    selected: entityId,
  });
}

/** The map view with a place entered: every record in it listed, none selected. */
export function placeMapHref(placeKey: string): string {
  return buildExploreHref({
    filters: DEFAULT_EXPLORE_FILTERS,
    ...defaultExploreOverlayState(),
    place: placeKey,
  });
}

/** A map hand-off (the map view at `selected=…`, filters and all) with the record's place entered. */
export function mapHrefInPlace(mapHref: string, placeKey: string): string {
  const [path = '/archive', query = ''] = mapHref.split('?');
  const params = new URLSearchParams(query);
  params.set('place', placeKey);
  return `${path}?${params}`;
}

/** Pure core of `loadRecordPlace`, so the rule is testable without the catalog. */
export function recordPlaceFor(
  collection: ExploreMapFeatureCollection,
  counties: CountyGeometryCollection | undefined,
  entityId: string,
): RecordPlace | undefined {
  return recordPlaceFromGroups(placeGroupsFor(collection, counties), entityId);
}

function recordPlaceFromGroups(
  groups: ReturnType<typeof placeGroupsFor>,
  entityId: string,
): RecordPlace | undefined {
  const path = groups.pathById.get(entityId);
  const key = path?.city ?? path?.county ?? path?.state;
  const place = key ? groups.places.get(key) : undefined;
  if (!key || !place) return undefined;
  let count = 0;
  for (const other of groups.pathById.values()) if (pathIncludes(other, key)) count += 1;
  return { key, name: place.name, count, href: recordPlaceHref(key, entityId) };
}

let countiesOnDisk: Promise<CountyGeometryCollection | undefined> | undefined;

function loadCounties(): Promise<CountyGeometryCollection | undefined> {
  countiesOnDisk ??= readFile(join(process.cwd(), 'public/geo/us-counties-20m.geojson'), 'utf8')
    .then((text) => JSON.parse(text) as CountyGeometryCollection)
    .catch(() => undefined);
  return countiesOnDisk;
}

/** Individual record pages never build or load a national plate for an optional label or count. */
type RecordMapContext = { readonly place?: RecordPlace; readonly county?: string };

export async function readWarmRecordMapContext(
  entityId: string,
  entities: readonly PublicEntityView[] | undefined,
): Promise<RecordMapContext> {
  const collection =
    entities === undefined ? undefined : peekExploreMapSource(entities)?.featureCollection;
  if (collection === undefined) return {};
  const counties = await loadCounties();
  const groups = placeGroupsFor(collection, counties);
  const place = recordPlaceFromGroups(groups, entityId);
  const countyKey = groups.pathById.get(entityId)?.county;
  const county = countyKey
    ? groups.places.get(countyKey)?.name.replace(/, [A-Z]{2}$/, '')
    : undefined;
  return { ...(place ? { place } : {}), ...(county ? { county } : {}) };
}

const collections = new WeakMap<object, ExploreMapFeatureCollection>();

/** The record's place token, or nothing when the catalog cannot place it. Never throws. */
export const loadRecordPlace = cache(async (entityId: string): Promise<RecordPlace | undefined> => {
  try {
    const plate = await loadDoorPinPlate();
    let collection = collections.get(plate);
    if (!collection) {
      collection = { type: 'FeatureCollection', features: plate.features };
      collections.set(plate, collection);
    }
    return recordPlaceFor(collection, await loadCounties(), entityId);
  } catch {
    return undefined;
  }
});

/**
 * The county a record's point falls in, by name with its suffix ("Cook County"), for matching a
 * county series to a record (`figure-coverage.ts`). Nothing when the record has no point, sits at
 * state precision, or the county outlines cannot be read. Never throws.
 */
export const loadRecordCounty = cache(async (entityId: string): Promise<string | undefined> => {
  try {
    const plate = await loadDoorPinPlate();
    let collection = collections.get(plate);
    if (!collection) {
      collection = { type: 'FeatureCollection', features: plate.features };
      collections.set(plate, collection);
    }
    const groups = placeGroupsFor(collection, await loadCounties());
    const county = groups.pathById.get(entityId)?.county;
    // A county place is named with its state's postal code ("Cook County, IL").
    return county ? groups.places.get(county)?.name.replace(/, [A-Z]{2}$/, '') : undefined;
  } catch {
    return undefined;
  }
});

/**
 * "See all on the map" for a stack of lights (`OverlapChooser`): the map with the record's place
 * entered, or the record itself where the catalog cannot place it. Takes a record id or an opaque
 * first-paint pin id (`pin-N`, the front page's lights). Nothing for an id the plate does not hold.
 */
export async function loadRecordPlaceMapHref(id: string): Promise<string | undefined> {
  try {
    const plate = await loadDoorPinPlate();
    const index = parseFirstPaintPinId(id);
    const entityId =
      index === null
        ? plate.features.find((feature) => feature.properties.entityId === id)?.properties.entityId
        : plate.features[index]?.properties.entityId;
    if (!entityId) return undefined;
    const place = await loadRecordPlace(entityId);
    return place ? placeMapHref(place.key) : exploreRecordHref(entityId);
  } catch {
    return undefined;
  }
}
