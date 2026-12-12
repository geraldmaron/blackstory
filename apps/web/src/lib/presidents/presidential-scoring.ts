/**
 * Transparent 12-vector Presidential Impact Scoring Engine.
 *
 * Design principles (P-02 Evidence Honesty & P-04 Dignity):
 * 1. Fixed era-applicable denominator (E) prevents thin-record inflation
 *    (a 31-day term or incomplete vector can never score +/-100).
 * 2. Decomposed reporting: Net Index is ALWAYS paired with un-cancelled
 *    Advances (+A), Harms (-H), Mixed count (M), and coverage (k/E).
 * 3. Non-cancellable enslavement standing flag sits outside arithmetic so
 *    personal enslavement can never be cancelled out to read neutral.
 * 4. Every scored vector requires a dated presidential act, explicit
 *    attribution role, concise evidence note, and verifiable primary URL.
 * 5. Default sort order is most recent to oldest by `latestTermStart`
 *    (Donald Trump 2025 first, Joe Biden 2021 second, Grover Cleveland 1893
 *    in his second-term position, George Washington 1789 last).
 */

export type ImpactVectorKey =
  | 'freedom'
  | 'voting'
  | 'civil_rights'
  | 'justice'
  | 'courts'
  | 'housing'
  | 'education'
  | 'labor'
  | 'funding'
  | 'military'
  | 'representation'
  | 'health';

export type PresidentialEraId =
  'founding_antebellum' | 'civil_war_reconstruction' | 'jim_crow' | 'modern';

export type NumericVectorScore = -2 | -1 | 0 | 1 | 2;
export type VectorScoreState = NumericVectorScore | 'no_documented_action' | 'not_applicable';

export type EnslavementFlag =
  'enslaved_in_office' | 'enslaved_before_office' | 'did_not_enslave' | 'post_emancipation';

export type ImpactVectorMeta = {
  readonly key: ImpactVectorKey;
  readonly label: string;
  readonly shortLabel: string;
  readonly description: string;
};

export const IMPACT_VECTORS: readonly ImpactVectorMeta[] = [
  {
    key: 'freedom',
    label: 'Freedom & Emancipation',
    shortLabel: 'Freedom',
    description:
      'Enslavement, emancipation, fugitive-slave enforcement, slave trade, and constitutional liberty.',
  },
  {
    key: 'voting',
    label: 'Voting & Franchise',
    shortLabel: 'Voting',
    description:
      'Ballot access, federal election enforcement, Voting Rights Act statutes, and disenfranchisement.',
  },
  {
    key: 'civil_rights',
    label: 'Civil Rights Law',
    shortLabel: 'Civil Rights',
    description:
      'Public accommodations, equal protection statutes, federal civil-rights agencies, and equity rules.',
  },
  {
    key: 'justice',
    label: 'Policing & Incarceration',
    shortLabel: 'Justice',
    description:
      'Federal criminal statutes, sentencing disparities, anti-lynching enforcement, DOJ consent decrees, and clemency.',
  },
  {
    key: 'courts',
    label: 'Federal Courts & Judiciary',
    shortLabel: 'Courts',
    description:
      'Supreme Court and Article III judicial nominations and DOJ litigation posture on racial equality.',
  },
  {
    key: 'housing',
    label: 'Housing, Land & Wealth',
    shortLabel: 'Housing',
    description:
      'Land distribution, FHA redlining, Fair Housing enforcement, urban displacement, and Black farm/credit equity.',
  },
  {
    key: 'education',
    label: 'Education & HBCUs',
    shortLabel: 'Education',
    description:
      'School desegregation, land-grant and HBCU statutes, higher education access, and federal education initiatives.',
  },
  {
    key: 'labor',
    label: 'Labor & Opportunity',
    shortLabel: 'Labor',
    description:
      'Federal workplace integration or segregation, fair employment orders, and contracting nondiscrimination.',
  },
  {
    key: 'funding',
    label: 'Federal Funding & Investment',
    shortLabel: 'Funding',
    description:
      'Targeted federal appropriations, minority business development, CDFI capital, and community relief funds.',
  },
  {
    key: 'military',
    label: 'Military & Protection',
    shortLabel: 'Military',
    description:
      'Armed forces service and integration, deployment of federal troops for protection, and veterans equity.',
  },
  {
    key: 'representation',
    label: 'Executive Representation',
    shortLabel: 'Cabinet',
    description:
      'Cabinet, sub-cabinet, diplomatic, and senior federal executive appointments of Black Americans.',
  },
  {
    key: 'health',
    label: 'Health & Safety Net',
    shortLabel: 'Health',
    description:
      'Social Security, Medicare/Medicaid, ACA coverage, public health programs, and disaster relief equity.',
  },
] as const;

export const IMPACT_VECTOR_MAP: Readonly<Record<ImpactVectorKey, ImpactVectorMeta>> =
  Object.fromEntries(IMPACT_VECTORS.map((v) => [v.key, v])) as Record<
    ImpactVectorKey,
    ImpactVectorMeta
  >;

export type EraScopeMeta = {
  readonly id: PresidentialEraId;
  readonly label: string;
  readonly spanLabel: string;
  readonly applicableVectors: readonly ImpactVectorKey[];
};

const FOUNDING_VECTORS: readonly ImpactVectorKey[] = [
  'freedom',
  'voting',
  'civil_rights',
  'courts',
  'military',
  'labor',
];

const RECONSTRUCTION_VECTORS: readonly ImpactVectorKey[] = [
  ...FOUNDING_VECTORS,
  'housing',
  'education',
  'representation',
];

const JIM_CROW_VECTORS: readonly ImpactVectorKey[] = [...RECONSTRUCTION_VECTORS, 'justice'];

const MODERN_VECTORS: readonly ImpactVectorKey[] = [...JIM_CROW_VECTORS, 'funding', 'health'];

export const PRESIDENTIAL_ERAS: Readonly<Record<PresidentialEraId, EraScopeMeta>> = {
  founding_antebellum: {
    id: 'founding_antebellum',
    label: 'Founding & Antebellum',
    spanLabel: '1789 to 1860',
    applicableVectors: FOUNDING_VECTORS,
  },
  civil_war_reconstruction: {
    id: 'civil_war_reconstruction',
    label: 'Civil War & Reconstruction',
    spanLabel: '1861 to 1877',
    applicableVectors: RECONSTRUCTION_VECTORS,
  },
  jim_crow: {
    id: 'jim_crow',
    label: 'Jim Crow Era',
    spanLabel: '1877 to 1932',
    applicableVectors: JIM_CROW_VECTORS,
  },
  modern: {
    id: 'modern',
    label: 'New Deal, Civil Rights & Modern',
    spanLabel: '1933 to Present',
    applicableVectors: MODERN_VECTORS,
  },
};

export type VectorAssessmentInput = {
  readonly vector: ImpactVectorKey;
  readonly score: NumericVectorScore;
  readonly act: string;
  readonly year: string;
  readonly role: string;
  readonly note: string;
  readonly sourceLabel: string;
  readonly sourceUrl: string;
};

export type PresidentialScorecardRecord = {
  readonly slug: string;
  readonly era: PresidentialEraId;
  readonly enslavementFlag: EnslavementFlag;
  readonly enslavementDetail: string;
  readonly assessments: readonly VectorAssessmentInput[];
};

export type ResolvedVectorCell = {
  readonly vector: ImpactVectorKey;
  readonly label: string;
  readonly shortLabel: string;
  readonly state: VectorScoreState;
  readonly assessment?: VectorAssessmentInput;
};

export type PresidentialScoreBreakdown = {
  readonly slug: string;
  readonly era: EraScopeMeta;
  readonly enslavementFlag: EnslavementFlag;
  readonly enslavementDetail: string;
  readonly netIndex: number;
  readonly advances: number;
  readonly harms: number;
  readonly netPoints: number;
  readonly maxPoints: number;
  readonly mixedCount: number;
  readonly documentedCount: number;
  readonly eraApplicableCount: number;
  readonly formulaText: string;
  readonly bandLabel: string;
  readonly bandTone: 'advance' | 'mixed' | 'harm' | 'thin';
  readonly cells: readonly ResolvedVectorCell[];
  readonly cellsByKey: Readonly<Record<ImpactVectorKey, ResolvedVectorCell>>;
};

export const SCORE_LABELS: Readonly<Record<NumericVectorScore, string>> = {
  2: 'Structural Advance (+2)',
  1: 'Targeted Progress (+1)',
  0: 'Mixed / Contested (0)',
  [-1]: 'Regressive / Rollback (-1)',
  [-2]: 'Structural Harm (-2)',
};

export const SCORE_SHORT: Readonly<Record<VectorScoreState, string>> = {
  2: '+2',
  1: '+1',
  0: '0',
  [-1]: '-1',
  [-2]: '-2',
  no_documented_action: '·',
  not_applicable: 'N/A',
};

export function formatSignedScore(value: number): string {
  if (value > 0) return `+${value}`;
  return String(value);
}

export function computePresidentialScore(
  record: PresidentialScorecardRecord,
): PresidentialScoreBreakdown {
  const era = PRESIDENTIAL_ERAS[record.era];
  const applicableSet = new Set<ImpactVectorKey>(era.applicableVectors);
  const byKey = new Map<ImpactVectorKey, VectorAssessmentInput>();

  for (const item of record.assessments) {
    byKey.set(item.vector, item);
  }

  let advances = 0;
  let harms = 0;
  let mixedCount = 0;
  let documentedCount = 0;

  const cells: ResolvedVectorCell[] = IMPACT_VECTORS.map((meta) => {
    const assessment = byKey.get(meta.key);
    const inEra = applicableSet.has(meta.key);

    if (!inEra) {
      return {
        vector: meta.key,
        label: meta.label,
        shortLabel: meta.shortLabel,
        state: 'not_applicable',
      };
    }

    if (!assessment) {
      return {
        vector: meta.key,
        label: meta.label,
        shortLabel: meta.shortLabel,
        state: 'no_documented_action',
      };
    }

    documentedCount += 1;
    if (assessment.score > 0) advances += assessment.score;
    else if (assessment.score < 0) harms += Math.abs(assessment.score);
    else mixedCount += 1;

    return {
      vector: meta.key,
      label: meta.label,
      shortLabel: meta.shortLabel,
      state: assessment.score,
      assessment,
    };
  });

  const eraApplicableCount = era.applicableVectors.length;
  const maxPoints = eraApplicableCount * 2;
  const netPoints = advances - harms;
  const netIndex =
    maxPoints > 0 && netPoints !== 0
      ? Math.sign(netPoints) * Math.round((Math.abs(netPoints) / maxPoints) * 100)
      : 0;

  let bandLabel: string;
  let bandTone: PresidentialScoreBreakdown['bandTone'];
  if (documentedCount === 0) {
    bandLabel = 'Limited presidential record';
    bandTone = 'thin';
  } else if (netIndex >= 35) {
    bandLabel = 'Net structural advance';
    bandTone = 'advance';
  } else if (netIndex >= 10) {
    bandLabel = 'Net targeted progress';
    bandTone = 'advance';
  } else if (netIndex > -10) {
    bandLabel = 'Mixed or contested record';
    bandTone = 'mixed';
  } else if (netIndex > -35) {
    bandLabel = 'Net regressive record';
    bandTone = 'harm';
  } else {
    bandLabel = 'Net structural harm';
    bandTone = 'harm';
  }

  const formulaText = `round((${advances} - ${harms}) / (2 x ${eraApplicableCount}) x 100) = ${formatSignedScore(netIndex)}`;
  const cellsByKey = Object.fromEntries(cells.map((c) => [c.vector, c])) as Record<
    ImpactVectorKey,
    ResolvedVectorCell
  >;

  return {
    slug: record.slug,
    era,
    enslavementFlag: record.enslavementFlag,
    enslavementDetail: record.enslavementDetail,
    netIndex,
    advances,
    harms,
    netPoints,
    maxPoints,
    mixedCount,
    documentedCount,
    eraApplicableCount,
    formulaText,
    bandLabel,
    bandTone,
    cells,
    cellsByKey,
  };
}

/**
 * Extract the start year of a president's MOST RECENT term from an `eraLabel`
 * such as "2017–2021, 2025–" (returns 2025) or "1885–1889, 1893–1897" (returns 1893).
 */
export function extractLatestTermStart(eraLabel: string, fallbackTermStart: number): number {
  const ranges = eraLabel
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

  let latest = fallbackTermStart;
  for (const part of ranges) {
    const match = part.match(/^(\d{4})/);
    if (match) {
      const start = Number(match[1]);
      if (start > latest) latest = start;
    }
  }
  return latest;
}

export type SortablePresident = {
  readonly slug: string;
  readonly eraLabel: string;
  readonly termStart: number;
  readonly termEnd: number;
  readonly position: number;
};

/**
 * Sort presidents strictly from most recent to oldest by the start year of
 * their latest presidency (so Trump 45th & 47th at 2025 comes first, Biden
 * 46th at 2021 comes second, and Cleveland 22nd & 24th sits at 1893).
 */
export function sortPresidentsNewestFirst<T extends SortablePresident>(entries: readonly T[]): T[] {
  return [...entries].sort((a, b) => {
    const aLatest = extractLatestTermStart(a.eraLabel, a.termStart);
    const bLatest = extractLatestTermStart(b.eraLabel, b.termStart);
    if (bLatest !== aLatest) return bLatest - aLatest;
    if (b.termEnd !== a.termEnd) return b.termEnd - a.termEnd;
    return b.position - a.position;
  });
}
