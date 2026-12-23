/**
 * Curates the Home screen's introductory "Start with one place" field walk from the
 * live loaded `ExploreMapSource` release, mirroring the web front page's Durham walk
 * (`apps/web/src/app/(night)/page.tsx`) with a deterministic sited fallback.
 *
 * Honesty laws:
 * - P-02: Proximity on a map is a route, never a causal claim.
 * - P-04: Quiet / harm-adjacent records are never placed in the introductory walk.
 */
import type { MapFeatureCollection } from '@/features/map/demoMapSource';
import { toExploreFeatures, type ExploreFeature } from '@/features/explore/explore-feature';
import { isSitedPrecision } from '@/lib/spatial';

export type HomeWalkStop = {
  readonly stepLabel: string;
  readonly feature: ExploreFeature;
};

export type HomeWalkSelection = {
  readonly placeLabel: string;
  readonly isCuratedDurham: boolean;
  readonly stops: readonly HomeWalkStop[];
};

const CURATED_DURHAM_WALK: readonly { readonly id: string; readonly stepLabel: string }[] = [
  {
    id: 'ent_research_case_20260902_black-wall-street-parrish-street-durham',
    stepLabel: 'Parrish Street',
  },
  {
    id: 'ent_research_case_20260902_mechanics-and-farmers-bank-durham',
    stepLabel: 'The bank',
  },
  {
    id: 'gap_st_joseph_s_ame_church',
    stepLabel: 'The church',
  },
  {
    id: 'nrhp-black-heritage-13001026',
    stepLabel: 'The school',
  },
];

function isQuietTone(feature: ExploreFeature): boolean {
  const tone = feature.properties.mapTone?.toLowerCase() ?? '';
  return tone === 'quiet' || tone === 'harm' || tone === 'violence' || tone === 'memorial';
}

export function selectHomeWalk(source: MapFeatureCollection): HomeWalkSelection {
  const all = toExploreFeatures(source);
  if (all.length === 0) {
    return { placeLabel: 'United States', isCuratedDurham: false, stops: [] };
  }

  const byId = new Map<string, ExploreFeature>();
  for (const feature of all) {
    byId.set(feature.entityId, feature);
  }

  const curated: HomeWalkStop[] = [];
  for (const target of CURATED_DURHAM_WALK) {
    const match = byId.get(target.id);
    if (match && !isQuietTone(match)) {
      curated.push({ stepLabel: target.stepLabel, feature: match });
    }
  }

  if (curated.length >= 2) {
    return {
      placeLabel: 'Durham, NC',
      isCuratedDurham: true,
      stops: curated,
    };
  }

  const sitedPool = all.filter(
    (feature) =>
      !isQuietTone(feature) &&
      isSitedPrecision(feature.properties.precision) &&
      (feature.properties.oneLineStory?.trim().length ?? 0) > 0,
  );
  const fallbackPool =
    sitedPool.length > 0 ? sitedPool : all.filter((feature) => !isQuietTone(feature));
  const ranked = [...fallbackPool].sort((a, b) => {
    const tierScore = (tier: string | undefined) =>
      tier === 'high' ? 3 : tier === 'medium' ? 2 : 1;
    const tierDiff =
      tierScore(b.properties.confidenceTier) - tierScore(a.properties.confidenceTier);
    if (tierDiff !== 0) return tierDiff;
    return (b.properties.evidenceCount ?? 0) - (a.properties.evidenceCount ?? 0);
  });

  const stops = ranked.slice(0, 4).map((feature, index) => ({
    stepLabel: `Stop ${index + 1}`,
    feature,
  }));

  return {
    placeLabel: 'Featured sites',
    isCuratedDurham: false,
    stops,
  };
}
