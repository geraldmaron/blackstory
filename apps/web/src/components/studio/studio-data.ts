/**
 * Live data loader and view-model transformer for the standalone `/_studio` design sandbox.
 * Reads canonical BlackStory public loaders (`loadPlaceRecord`, `loadDoorPinPlate`, `D05`)
 * and transforms raw claims into elevated dated milestones and grouped institutional Authority
 * Seals without dumping repetitive database boilerplate.
 */
import { US_STATES } from '@repo/domain/map/geography';
import { buildStateFipsNameMap } from '@repo/domain/statistics/public-data-summaries';
import { loadPlaceRecord } from '../../app/place/place-record';
import { getStatePopulationChanges } from '../../lib/demographics/public-stats-source';
import { loadDoorPinPlate } from '../../lib/map-experience/door-catalog';
import {
  eraLabel,
  fromLightRows,
  milesBetween,
  SITED_RANK,
  toLightRow,
  type Light,
} from '../../lib/night/lights';
import {
  buildPresidentialEraContext,
  type PresidentialEraSummary,
} from '../../lib/presidents/presidential-context';
import { resolveStoryCollection } from '../../lib/stories/source';
import { stateShiftRows } from '../data/StatePopulationShiftChart';
import type { PublicClaimView, PublicEntityView } from '../../data/public-seed';

export type StudioMilestone = {
  readonly id: string;
  readonly year: number;
  readonly yearLabel: string;
  readonly title: string;
  readonly locationNote: string;
  readonly detail: string;
  readonly sourceName: string;
  readonly sourceHref?: string;
  readonly confidenceLevel: 'high' | 'medium' | 'low';
  readonly evidenceGrade: string;
};

export type StudioHolding = {
  readonly id: string;
  readonly title: string;
  readonly href?: string;
  readonly domain: string;
  readonly predicate: string;
  readonly rawStatement: string;
  readonly evidenceGrade: string;
  readonly confidenceLevel: 'high' | 'medium' | 'low';
};

export type StudioAuthoritySeal = {
  readonly id: string;
  readonly issuer: string;
  readonly shortCode: string;
  readonly role: string;
  readonly domain: string;
  readonly evidenceGrade: string;
  readonly confidenceLevel: 'high' | 'medium' | 'low';
  readonly holdings: readonly StudioHolding[];
};

export type StudioNearbySite = {
  readonly id: string;
  readonly name: string;
  readonly kind: string;
  readonly place: string;
  readonly era: string;
  readonly coords: readonly [number, number];
  readonly miles: number;
  readonly bearingDeg: number;
  readonly cardinal: string;
  readonly sources: number;
  readonly claims: number;
  readonly href: string;
};

export type StudioCityRecord = {
  readonly id: string;
  readonly name: string;
  readonly kind: string;
  readonly era: string;
  readonly sources: number;
  readonly href: string;
};

export type StudioGeorgiaShiftRow = {
  readonly stateName: string;
  readonly blackAbsoluteChange: number;
  readonly shareChangePp: number;
  readonly isGeorgia: boolean;
};

export type StudioRecordPayload = {
  readonly id: string;
  readonly displayName: string;
  readonly kindLabel: string;
  readonly jurisdictionLabel: string;
  readonly streetLocation: string;
  readonly precisionLabel: string;
  readonly coords: readonly [number, number];
  readonly spanStart: number;
  readonly spanEnd: number;
  readonly eraSpanLabel: string;
  readonly summary: string;
  readonly historicalContext: string;
  readonly sourceCount: number;
  readonly claimCount: number;
  readonly overallGrade: string;
  readonly updatedAt: string;
  readonly externalMapsUrl: string;
  readonly canonicalPath: string;
  readonly milestones: readonly StudioMilestone[];
  readonly authoritySeals: readonly StudioAuthoritySeal[];
  readonly nearbySites: readonly StudioNearbySite[];
  readonly savannahCityRecords: readonly StudioCityRecord[];
  readonly presidentialContext: PresidentialEraSummary;
  readonly georgiaContext: {
    readonly figureId: string;
    readonly title: string;
    readonly scopeLabel: string;
    readonly scopeNote: string;
    readonly georgiaDelta: number;
    readonly georgiaSharePp: number;
    readonly georgiaRank: number;
    readonly rows: readonly StudioGeorgiaShiftRow[];
    readonly sourceLabel: string;
  };
};

const TARGET_SLUG = 'first-african-baptist-church';
const FALLBACK_COORDS: readonly [number, number] = [-81.0963, 32.0814];
const STATE_NAME_BY_FIPS = buildStateFipsNameMap(US_STATES);
const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

/** Compass bearing in degrees (0 = North, 90 = East, 180 = South, 270 = West). */
function bearingBetween(from: readonly [number, number], to: readonly [number, number]): number {
  const lat1 = from[1] * RAD;
  const lat2 = to[1] * RAD;
  const dLng = (to[0] - from[0]) * RAD;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (Math.atan2(y, x) * DEG + 360) % 360;
}

function cardinalFromBearing(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
  return dirs[Math.round(deg / 45) % 8] ?? 'N';
}

function domainOf(url: string | undefined): string {
  if (!url) return 'archive';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'archive';
  }
}

function gradeLabel(level: 'high' | 'medium' | 'low'): string {
  if (level === 'high') return 'Well evidenced';
  if (level === 'medium') return 'Partly evidenced';
  return 'Limited evidence';
}

function cleanCollectionTitle(claim: PublicClaimView): string {
  const raw = (claim.citationLabel || claim.citationSource || '').trim();
  const stripped = raw
    .replace(/^Library of Congress:\s*/i, '')
    .replace(/^National Park Service:\s*/i, '')
    .replace(/\s*\|\s*Library of Congress$/i, '')
    .replace(/\s*\(U\.S\. National Park Service\)$/i, '')
    .trim();
  return stripped || raw;
}

function classifyIssuer(claim: PublicClaimView): {
  readonly id: string;
  readonly issuer: string;
  readonly shortCode: string;
  readonly role: string;
} {
  const domain = domainOf(claim.citationHref);
  const src = `${claim.citationSource} ${claim.citationLabel}`.toLowerCase();
  if (domain.includes('loc.gov') || src.includes('library of congress')) {
    return {
      id: 'loc',
      issuer: 'Library of Congress',
      shortCode: 'LOC',
      role: 'Federal Archival Collections',
    };
  }
  if (domain.includes('nps.gov') || src.includes('national park service')) {
    return {
      id: 'nps',
      issuer: 'National Park Service',
      shortCode: 'NPS',
      role: 'Federal Historic Place Registry',
    };
  }
  if (domain.includes('georgiahistory.com') || src.includes('georgia historical society')) {
    return {
      id: 'ghs',
      issuer: 'Georgia Historical Society',
      shortCode: 'GHS',
      role: 'State Historical Marker Program',
    };
  }
  if (domain.includes('firstafricanbc.com') || src.includes('official site')) {
    return {
      id: 'fabc',
      issuer: 'First African Baptist Church',
      shortCode: 'FABC',
      role: 'Congregational Archive',
    };
  }
  return {
    id: domain.replace(/[^a-z0-9]+/g, '-'),
    issuer: claim.citationSource || domain,
    shortCode: (claim.citationSource || domain).slice(0, 3).toUpperCase(),
    role: 'Cited Repository',
  };
}

function buildMilestones(entity: PublicEntityView): readonly StudioMilestone[] {
  const milestones: StudioMilestone[] = [];
  const founded = entity.claims.find((c) => /founded/i.test(c.predicate));
  const completed = entity.claims.find((c) => /completed|built|sanctuary/i.test(c.predicate));

  if (founded) {
    const yearMatch = founded.object.match(/\b(1[6-9]\d{2}|20\d{2})\b/);
    const year = yearMatch ? Number(yearMatch[1]) : 1773;
    milestones.push({
      id: founded.id,
      year,
      yearLabel: String(year),
      title: 'Congregation Organized',
      locationNote: 'Brampton Plantation · Savannah River',
      detail:
        'Organized in 1773 under Rev. George Leile at Brampton Plantation, establishing one of the oldest documented Black congregations in North America.',
      sourceName: founded.citationSource,
      ...(founded.citationHref ? { sourceHref: founded.citationHref } : {}),
      confidenceLevel: founded.confidenceLevel,
      evidenceGrade: gradeLabel(founded.confidenceLevel),
    });
  }

  if (completed) {
    const yearMatch = completed.object.match(/\b(1[6-9]\d{2}|20\d{2})\b/);
    const year = yearMatch ? Number(yearMatch[1]) : 1859;
    milestones.push({
      id: completed.id,
      year,
      yearLabel: String(year),
      title: 'Franklin Square Sanctuary Completed',
      locationNote: '23 Montgomery Street · Savannah Historic District',
      detail:
        'Completed in 1859 of Savannah Grey brick by congregants both free and enslaved, anchoring Black civic and religious life on Franklin Square.',
      sourceName: completed.citationSource,
      ...(completed.citationHref ? { sourceHref: completed.citationHref } : {}),
      confidenceLevel: completed.confidenceLevel,
      evidenceGrade: gradeLabel(completed.confidenceLevel),
    });
  }

  return milestones;
}

function buildAuthoritySeals(claims: readonly PublicClaimView[]): readonly StudioAuthoritySeal[] {
  const map = new Map<
    string,
    {
      issuer: string;
      shortCode: string;
      role: string;
      domain: string;
      confidenceLevel: 'high' | 'medium' | 'low';
      holdings: StudioHolding[];
    }
  >();

  for (const claim of claims) {
    const meta = classifyIssuer(claim);
    const domain = domainOf(claim.citationHref);
    const holding: StudioHolding = {
      id: claim.id,
      title: cleanCollectionTitle(claim),
      ...(claim.citationHref ? { href: claim.citationHref } : {}),
      domain,
      predicate: claim.predicate.replace(/_/g, ' '),
      rawStatement: `${claim.predicate.replace(/_/g, ' ')}: ${claim.object}`,
      evidenceGrade: gradeLabel(claim.confidenceLevel),
      confidenceLevel: claim.confidenceLevel,
    };

    const existing = map.get(meta.id);
    if (existing) {
      existing.holdings.push(holding);
      if (claim.confidenceLevel === 'high') existing.confidenceLevel = 'high';
    } else {
      map.set(meta.id, {
        issuer: meta.issuer,
        shortCode: meta.shortCode,
        role: meta.role,
        domain,
        confidenceLevel: claim.confidenceLevel,
        holdings: [holding],
      });
    }
  }

  // Order federal/corroborating authorities alongside state & congregational records
  const order = ['loc', 'nps', 'ghs', 'fabc'];
  return [...map.entries()]
    .sort((a, b) => {
      const ia = order.indexOf(a[0]);
      const ib = order.indexOf(b[0]);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    })
    .map(([id, entry]) => ({
      id,
      issuer: entry.issuer,
      shortCode: entry.shortCode,
      role: entry.role,
      domain: entry.domain,
      evidenceGrade: gradeLabel(entry.confidenceLevel),
      confidenceLevel: entry.confidenceLevel,
      holdings: entry.holdings,
    }));
}

function buildNearbySavannah(
  lights: readonly Light[],
  origin: readonly [number, number],
  selfId: string,
): {
  readonly nearbySites: readonly StudioNearbySite[];
  readonly savannahCityRecords: readonly StudioCityRecord[];
} {
  const nearbySites: StudioNearbySite[] = [];
  const savannahCityRecords: StudioCityRecord[] = [];
  const seenNames = new Set<string>();

  for (const light of lights) {
    if (light.id === selfId) continue;
    const dist = milesBetween(origin, light.c);
    if (dist > 15) continue;

    if (light.rank >= SITED_RANK) {
      // Deduplicate near-identical Mulberry Grove entries at the same coordinate
      const key = `${light.name.toLowerCase().replace(/\s+plantation$/, '')}`;
      if (seenNames.has(key)) continue;
      seenNames.add(key);

      const bearingDeg = bearingBetween(origin, light.c);
      nearbySites.push({
        id: light.id,
        name: light.name,
        kind: light.kind.charAt(0).toUpperCase() + light.kind.slice(1),
        place: light.place,
        era: eraLabel(light),
        coords: light.c,
        miles: Number(dist.toFixed(1)),
        bearingDeg: Math.round(bearingDeg),
        cardinal: cardinalFromBearing(bearingDeg),
        sources: light.sources,
        claims: light.claims,
        href: light.href,
      });
    } else if (/savannah/i.test(light.place)) {
      savannahCityRecords.push({
        id: light.id,
        name: light.name,
        kind: light.kind.charAt(0).toUpperCase() + light.kind.slice(1),
        era: eraLabel(light),
        sources: light.sources,
        href: light.href,
      });
    }
  }

  nearbySites.sort((a, b) => a.miles - b.miles);
  savannahCityRecords.sort((a, b) => b.sources - a.sources || a.name.localeCompare(b.name));

  return {
    nearbySites: nearbySites.slice(0, 8),
    savannahCityRecords: savannahCityRecords.slice(0, 6),
  };
}

export async function loadStudioPayload(): Promise<StudioRecordPayload> {
  const [entity, plate, stateChanges, presidentStories] = await Promise.all([
    loadPlaceRecord(TARGET_SLUG),
    loadDoorPinPlate().catch(() => null),
    getStatePopulationChanges('2010', '2020').catch(() => []),
    resolveStoryCollection('presidents').catch(() => []),
  ]);

  if (!entity) {
    throw new Error(`Unable to load live record for ${TARGET_SLUG}`);
  }

  const coords: readonly [number, number] = entity.geoAnchor
    ? [entity.geoAnchor.lng, entity.geoAnchor.lat]
    : FALLBACK_COORDS;

  const lights = plate ? fromLightRows(plate.features.map(toLightRow)) : [];
  const { nearbySites, savannahCityRecords } = buildNearbySavannah(lights, coords, entity.id);
  const milestones = buildMilestones(entity);
  const authoritySeals = buildAuthoritySeals(entity.claims);

  const d05Rows: StudioGeorgiaShiftRow[] = stateShiftRows(stateChanges, STATE_NAME_BY_FIPS).map(
    (row) => ({
      stateName: row.stateName,
      blackAbsoluteChange: row.blackAbsoluteChange,
      shareChangePp: row.shareChangePp,
      isGeorgia: row.stateName === 'Georgia',
    }),
  );
  const gaIndex = d05Rows.findIndex((r) => r.isGeorgia);
  const gaRow = gaIndex >= 0 ? d05Rows[gaIndex] : undefined;

  const spanStart = milestones[0]?.year ?? 1773;
  const spanEnd = milestones[milestones.length - 1]?.year ?? 1859;
  const presidentialContext = buildPresidentialEraContext(presidentStories, spanStart, spanEnd);

  const externalMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${entity.locationLabel} @ ${coords[1]},${coords[0]}`,
  )}`;

  const uniqueSources = new Set(
    entity.claims.map((c: PublicClaimView) => c.citationHref || c.citationSource).filter(Boolean),
  ).size;

  return {
    id: entity.id,
    displayName: entity.displayName,
    kindLabel: 'Historic Sanctuary · Place',
    jurisdictionLabel: entity.jurisdictionLabel || 'Savannah, Georgia',
    streetLocation:
      entity.locationLabel || '23 Montgomery Street on Franklin Square, Savannah Historic District',
    precisionLabel: 'Exact site',
    coords,
    spanStart,
    spanEnd,
    eraSpanLabel: `${spanStart} to ${spanEnd}`,
    summary: entity.summary,
    historicalContext: entity.historicalContext,
    sourceCount: Math.max(uniqueSources, entity.claims.length),
    claimCount: entity.claims.length,
    overallGrade: 'Well evidenced',
    updatedAt: entity.revision.recordUpdatedAt,
    externalMapsUrl,
    canonicalPath: `/place/${TARGET_SLUG}`,
    milestones,
    authoritySeals,
    nearbySites,
    savannahCityRecords,
    presidentialContext,
    georgiaContext: {
      figureId: 'D-05',
      title: 'Where the Black population rose or fell, 2010 to 2020',
      scopeLabel: 'Statewide context: Georgia',
      scopeNote:
        'Compares 16 states and territories with the largest gains and losses in Black population from 2010 to 2020. Describes Georgia as a whole, not this single site.',
      georgiaDelta: gaRow?.blackAbsoluteChange ?? 370078,
      georgiaSharePp: gaRow?.shareChangePp ?? 0.54,
      georgiaRank: gaIndex >= 0 ? gaIndex + 1 : 2,
      rows: d05Rows,
      sourceLabel: 'U.S. Census Bureau, Decennial Census (2010 to 2020)',
    },
  };
}
