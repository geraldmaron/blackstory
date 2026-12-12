/**
 * `/atlas/lights`: the night map's feed (lib/night/lights.ts). Every published record as one
 * short row, so the map does not wait on the full catalog. With `?id=` it answers one record's
 * own published summary, which a panel asks for when it opens.
 */
import { loadDoorPinPlate } from '../../../lib/map-experience/door-catalog';
import { toLightRow } from '../../../lib/night/lights';
import { ATLAS_CATALOG_CACHE_CONTROL } from '../../explore/atlas-catalog';

export const dynamic = 'force-dynamic';

const headers = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': ATLAS_CATALOG_CACHE_CONTROL,
  // Data for the map, not a page. Nothing to index.
  'X-Robots-Tag': 'noindex',
};

export async function GET(request: Request): Promise<Response> {
  const { features, releaseId } = await loadDoorPinPlate();
  const id = new URL(request.url).searchParams.get('id');
  if (id === null) {
    return Response.json({ releaseId, rows: features.map(toLightRow) }, { headers });
  }
  const found = features.find((feature) => feature.properties.entityId === id);
  // Cached briefly too, so asking again for an id that is not there costs nothing.
  if (!found) {
    return Response.json(
      { error: 'not_found' },
      { status: 404, headers: { ...headers, 'Cache-Control': 'public, max-age=60, s-maxage=60' } },
    );
  }
  return Response.json({ summary: found.properties.oneLineStory }, { headers });
}
