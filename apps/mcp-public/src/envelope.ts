/**
 * Mandatory provenance, geographic-precision, dignity, and licensing envelope attached to every
 * public MCP tool response (PROTECTED-EXPERIENCES.md P-01 through P-04 & CC BY 4.0 terms).
 */
import type { ConfidenceTierV1, GeoPrecisionTierV1 } from '@repo/public-contracts/v1/map';
import type { LocationPrecisionV1 } from '@repo/public-contracts/v1/entity';
import { gradeDescription, gradeForConfidence, gradeLabel } from '@repo/public-contracts/evidence';

export const PUBLIC_MCP_LICENSE = {
  prose: 'CC BY 4.0',
  deedUrl: 'https://creativecommons.org/licenses/by/4.0/',
  attributionRequirement: 'Credit "BlackStory" and link back to the canonical record or page URL.',
  excludes: [
    'Third-party photographs, document scans, book covers, and map tiles (Wikimedia Commons, Open Library, Internet Archive, USGS, OpenFreeMap, OpenStreetMap/OpenMapTiles)',
    'Private community submissions (marked excludeFromTraining)',
  ],
  aiTrainingGranted: false,
} as const;

export const P02_NON_CAUSATION_NOTICE =
  'Juxtaposition, proximity, or co-occurrence in the archive does not establish causation. Preserve disputes, retractions, and confidence grades when summarizing.';

export type GeoCaveat = {
  readonly precision: string;
  readonly isExactSite: boolean;
  readonly notice: string;
};

export function geoCaveatForPrecision(
  precision: LocationPrecisionV1 | GeoPrecisionTierV1 | string | undefined,
): GeoCaveat | undefined {
  if (!precision) return undefined;
  if (
    precision === 'institution' ||
    precision === 'campus' ||
    precision === 'exact' ||
    precision === 'block'
  ) {
    return {
      precision,
      isExactSite: true,
      notice: `Sited at ${precision} precision based on cited historical sources.`,
    };
  }
  return {
    precision,
    isExactSite: false,
    notice: `Representative ${precision}-level anchor only; do not present coordinates as a street address or exact building site (P-03).`,
  };
}

export function dignityNoticeFor(sensitivityClass?: string, mapTone?: string): string | undefined {
  const sensitive =
    Boolean(sensitivityClass && sensitivityClass !== 'standard' && sensitivityClass !== 'none') ||
    mapTone === 'massacre' ||
    mapTone === 'plantation' ||
    mapTone === 'sensitive' ||
    mapTone === 'quiet';
  if (!sensitive) return undefined;
  return 'Violence-adjacent or sensitive historical record: handle with dignity, without sensational framing, ranking, or harm-density comparisons (P-04).';
}

export function evidenceSummaryFor(tier: ConfidenceTierV1 | string | undefined) {
  if (!tier) {
    return {
      confidenceTier: 'unrated' as const,
      evidenceGrade: null,
      gradeLabel: 'Unrated',
      gradeDescription: 'Evidence grade is not available on this payload.',
    };
  }
  const grade = gradeForConfidence(tier);
  return {
    confidenceTier: tier,
    evidenceGrade: grade,
    gradeLabel: gradeLabel(grade),
    gradeDescription: gradeDescription(grade),
  };
}

export type PublicMcpEnvelope<T> = {
  readonly release: {
    readonly releaseId?: string;
    readonly generatedAt?: string;
  };
  readonly attribution: {
    readonly credit: 'BlackStory';
    readonly canonicalUrl: string;
  };
  readonly license: typeof PUBLIC_MCP_LICENSE;
  readonly notices: {
    readonly p02NonCausation: string;
    readonly p03GeoPrecision?: GeoCaveat;
    readonly p04Dignity?: string;
  };
  readonly data: T;
};

export function buildPublicMcpEnvelope<T>(input: {
  readonly canonicalUrl: string;
  readonly releaseId?: string;
  readonly generatedAt?: string;
  readonly geoCaveat?: GeoCaveat;
  readonly dignityNotice?: string;
  readonly data: T;
}): PublicMcpEnvelope<T> {
  return {
    release: {
      ...(input.releaseId ? { releaseId: input.releaseId } : {}),
      ...(input.generatedAt ? { generatedAt: input.generatedAt } : {}),
    },
    attribution: {
      credit: 'BlackStory',
      canonicalUrl: input.canonicalUrl,
    },
    license: PUBLIC_MCP_LICENSE,
    notices: {
      p02NonCausation: P02_NON_CAUSATION_NOTICE,
      ...(input.geoCaveat ? { p03GeoPrecision: input.geoCaveat } : {}),
      ...(input.dignityNotice ? { p04Dignity: input.dignityNotice } : {}),
    },
    data: input.data,
  };
}
