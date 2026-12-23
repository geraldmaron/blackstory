/**
 * `/atlas/lights`: the night map's feed (lib/night/lights.ts). Every published record as one
 * short row, so the map does not wait on the full catalog. With `?id=` it answers one record's
 * own published summary; with `?ids=` it answers a bounded batch of `RecordsRow` payloads so the
 * unified spatial Archive renders standard `RecordRow` cards with full summaries and grades.
 */
import type { ExploreMapFeature } from '../../../lib/map-experience/build-explore-map-source';
import { loadDoorPinPlate } from '../../../lib/map-experience/door-catalog';
import { gradeDescription, gradeForConfidence } from '../../../lib/map-experience/evidence-grade';
import { kindFamilyFor } from '../../../lib/map-experience/kind-encoding';
import { eraLabel, toLightRow } from '../../../lib/night/lights';
import type { RecordsRow } from '../../../lib/records/build-records-index';
import { ATLAS_CATALOG_CACHE_CONTROL } from '../../explore/atlas-catalog';

export const dynamic = 'force-dynamic';

const MAX_BATCH_IDS = 100;

const headers = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': ATLAS_CATALOG_CACHE_CONTROL,
  // Data for the map, not a page. Nothing to index.
  'X-Robots-Tag': 'noindex',
};

function featureToRecordRow(feature: ExploreMapFeature): RecordsRow {
  const { properties: p } = feature;
  const years = p.eraBuckets.map((bucket) => Number.parseInt(bucket, 10)).filter(Number.isFinite);
  const first = years.length > 0 ? Math.min(...years) : 0;
  const last = years.length > 0 ? Math.max(...years) : 0;
  const grade = gradeForConfidence(p.confidenceTier);
  return {
    id: p.entityId,
    href: p.href,
    name: p.displayName,
    place: p.locationLabel || p.jurisdictionLabel || 'Place not recorded',
    era: first ? eraLabel({ first, last }) : 'Undated',
    kindFamily: kindFamilyFor(p.kind),
    kind: p.kind,
    mapTone: p.mapTone,
    grade,
    gradeDescription: gradeDescription(grade),
    confidenceTier: p.confidenceTier,
    mappable: true,
    documentedDecades: p.eraBuckets,
    summary: p.oneLineStory,
    sourceCount: p.sourceCount,
  };
}

export async function GET(request: Request): Promise<Response> {
  const { features, releaseId } = await loadDoorPinPlate();
  const params = new URL(request.url).searchParams;
  const id = params.get('id');
  const ids = params.get('ids');

  if (id !== null) {
    const found = features.find((feature) => feature.properties.entityId === id);
    // Cached briefly too, so asking again for an id that is not there costs nothing.
    if (!found) {
      return Response.json(
        { error: 'not_found' },
        {
          status: 404,
          headers: { ...headers, 'Cache-Control': 'public, max-age=60, s-maxage=60' },
        },
      );
    }
    return Response.json({ summary: found.properties.oneLineStory }, { headers });
  }

  if (ids !== null) {
    const wanted = new Set(
      ids
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean)
        .slice(0, MAX_BATCH_IDS),
    );
    const entries: [string, RecordsRow][] = [];
    for (const feature of features) {
      if (wanted.has(feature.properties.entityId)) {
        entries.push([feature.properties.entityId, featureToRecordRow(feature)]);
      }
    }
    return Response.json({ records: Object.fromEntries(entries) }, { headers });
  }

  return Response.json({ releaseId, rows: features.map(toLightRow) }, { headers });
}
