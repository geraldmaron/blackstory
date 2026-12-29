/**
 * Transparent 12-vector Presidential Action & Durability Rubric Engine.
 *
 * Epistemic lane: Normative documented-action rubric (see docs/methodology/juxtaposition-not-causation.md).
 * Scores documented presidential acts weighted by legal-instrument durability — NOT measured
 * empirical causal effects on population outcomes.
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

export type ScoringLens = 'structural' | 'equal';

export type InstrumentTier =
  'constitutional' | 'statutory_judicial' | 'executive_admin' | 'symbolic_conduct';

export type InstrumentTierMeta = {
  readonly tier: InstrumentTier;
  readonly label: string;
  readonly shortLabel: string;
  readonly multiplier: number;
  readonly description: string;
};

/**
 * Legal durability and institutional force tiers used by the Structural Weight lens.
 * Distinguishes constitutional amendments and landmark structural statutes from reversible
 * executive orders, appropriations, and symbolic conduct.
 */
export const INSTRUMENT_TIERS: Readonly<Record<InstrumentTier, InstrumentTierMeta>> = {
  constitutional: {
    tier: 'constitutional',
    label: 'Constitutional / Landmark',
    shortLabel: 'Landmark (2.0x)',
    multiplier: 2.0,
    description:
      'Constitutional amendments, regime-defining civil rights or slavery statutes, and landmark Supreme Court or armed-forces structural acts.',
  },
  statutory_judicial: {
    tier: 'statutory_judicial',
    label: 'Federal Statute / Courts',
    shortLabel: 'Statute / Court (1.25x)',
    multiplier: 1.25,
    description:
      'Signed or vetoed federal statutes, Article III and Supreme Court nominations, and Commander-in-Chief military deployments.',
  },
  executive_admin: {
    tier: 'executive_admin',
    label: 'Executive / Agency / Funding',
    shortLabel: 'Executive (0.75x)',
    multiplier: 0.75,
    description:
      'Reversible executive orders, agency rules, appropriations, grants, Cabinet appointments, pardons, and DOJ enforcement initiatives.',
  },
  symbolic_conduct: {
    tier: 'symbolic_conduct',
    label: 'Rhetoric / Household / Symbolic',
    shortLabel: 'Symbolic (0.4x)',
    multiplier: 0.4,
    description:
      'Speeches, addresses, political alignment, and White House household practice (personal enslavement is flagged separately outside arithmetic).',
  },
};

/**
 * Domain structural weights for the Structural Weight lens.
 * Core constitutional liberty, franchise, civil rights, and courts weigh higher than
 * targeted appropriations and executive appointments.
 */
export const VECTOR_DOMAIN_WEIGHTS: Readonly<Record<ImpactVectorKey, number>> = {
  freedom: 1.6,
  voting: 1.5,
  civil_rights: 1.5,
  courts: 1.3,
  justice: 1.3,
  housing: 1.2,
  military: 1.2,
  education: 1.15,
  labor: 1.15,
  health: 1.1,
  funding: 0.8,
  representation: 0.7,
};

function containsInOrder(text: string, first: string, second: string): boolean {
  const firstIndex = text.indexOf(first);
  return firstIndex !== -1 && text.indexOf(second, firstIndex + first.length) !== -1;
}

/**
 * @deprecated Kept only for migration/tests; `computePresidentialScore` reads each assessment's
 * explicit `instrumentTier` field instead of inferring durability from headline prose.
 */
export function classifyInstrumentTier(
  assessment: Pick<VectorAssessmentInput, 'act' | 'role'>,
): InstrumentTierMeta {
  const act = assessment.act.toLowerCase();
  const role = assessment.role.toLowerCase();
  const combined = `${act} ${role}`;

  if (
    containsInOrder(act, 'abolition of', 'slave trade') ||
    containsInOrder(act, 'supreme court', 'taney') ||
    /13th amendment|14th amendment|15th amendment|fifteenth amendment|emancipation proclamation|civil rights act of (1866|1875|1964)|voting rights act of 1965|fair housing act|fugitive slave act|kansas-nebraska act|missouri compromise|dred scott|enforcement acts of 1870|ku klux klan act|freedmen's bureau|reconstruction acts|compromise of 1850|compromise of 1877|patient protection and affordable care act|medicare and medicaid act|social security act|executive order 9981|united states colored troops|segregation of federal departments|act prohibiting importation of slaves|naturalization act of 1790|field order no\. 15|sherman's|brown v\.|little rock|thurgood marshall|indian removal|annexation of texas|mexican-american war|anti-drug abuse act|violent crime control|omnibus crime control|gi bill|servicemen's readjustment|fha|national housing act|elementary & secondary education act|higher education act of 1965/u.test(
      act,
    )
  ) {
    return INSTRUMENT_TIERS.constitutional;
  }

  if (
    /juneteenth|executive order|interagency|task force|appropriations|funding|relief|subsidy|postpartum|patronage|cabinet|vice president|minister|officeholders|removals|memorandum|memo|presidential memo|pardons|clemency|consent decrees|doj rule|hud rule/u.test(
      combined,
    ) &&
    !/supreme court|chief justice|article iii|fair sentencing act|civil rights act|voting rights act/u.test(
      combined,
    )
  ) {
    return INSTRUMENT_TIERS.executive_admin;
  }

  if (
    /supreme court|chief justice|article iii|judicial|judge|statute|act\b|joint resolution|veto|troops|military|commander|suspension of habeas corpus|militia act|treaty/u.test(
      combined,
    )
  ) {
    return INSTRUMENT_TIERS.statutory_judicial;
  }

  if (
    /executive|policy|agency|department|diplomatic|proclamation|enforcement|administration/u.test(
      combined,
    )
  ) {
    return INSTRUMENT_TIERS.executive_admin;
  }

  return INSTRUMENT_TIERS.symbolic_conduct;
}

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

export type AssessmentSource = {
  readonly label: string;
  readonly url: string;
};

export type VectorAssessmentInput = {
  readonly vector: ImpactVectorKey;
  readonly score: NumericVectorScore;
  readonly instrumentTier: InstrumentTier;
  readonly act: string;
  readonly year: string;
  readonly role: string;
  readonly note: string;
  readonly sourceLabel: string;
  readonly sourceUrl: string;
  /** Complete per-action receipts when an assessment synthesizes multiple acts or opposing evidence. */
  readonly sources?: readonly AssessmentSource[];
};

/** Returns all cited receipts for an assessment, falling back to the primary source pair. */
export function assessmentSources(
  assessment: Pick<VectorAssessmentInput, 'sourceLabel' | 'sourceUrl' | 'sources'>,
): readonly AssessmentSource[] {
  if (assessment.sources && assessment.sources.length > 0) return assessment.sources;
  return [{ label: assessment.sourceLabel, url: assessment.sourceUrl }];
}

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
  readonly domainWeight: number;
  readonly instrument?: InstrumentTierMeta;
  readonly weightedPoints?: number;
  readonly assessment?: VectorAssessmentInput;
};

export type StructuralScoreView = {
  readonly netIndex: number;
  readonly advances: number;
  readonly harms: number;
  readonly netPoints: number;
  readonly maxPoints: number;
  readonly formulaText: string;
  readonly bandLabel: string;
  readonly bandTone: 'advance' | 'mixed' | 'harm' | 'thin';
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
  /** Domain- and legal-durability-weighted score (constitutional/landmark > statutory > executive > symbolic). */
  readonly structural: StructuralScoreView;
  readonly cells: readonly ResolvedVectorCell[];
  readonly cellsByKey: Readonly<Record<ImpactVectorKey, ResolvedVectorCell>>;
};

export function selectScoreView(
  scorecard: PresidentialScoreBreakdown,
  lens: ScoringLens,
): StructuralScoreView {
  if (lens === 'structural') return scorecard.structural;
  return {
    netIndex: scorecard.netIndex,
    advances: scorecard.advances,
    harms: scorecard.harms,
    netPoints: scorecard.netPoints,
    maxPoints: scorecard.maxPoints,
    formulaText: scorecard.formulaText,
    bandLabel: scorecard.bandLabel,
    bandTone: scorecard.bandTone,
  };
}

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

function bandForScore(
  documentedCount: number,
  netIndex: number,
): { readonly bandLabel: string; readonly bandTone: PresidentialScoreBreakdown['bandTone'] } {
  if (documentedCount === 0) {
    return { bandLabel: 'Limited presidential record', bandTone: 'thin' };
  }
  if (netIndex >= 35) return { bandLabel: 'Net structural advance', bandTone: 'advance' };
  if (netIndex >= 10) return { bandLabel: 'Net targeted progress', bandTone: 'advance' };
  if (netIndex > -10) return { bandLabel: 'Mixed or contested record', bandTone: 'mixed' };
  if (netIndex > -35) return { bandLabel: 'Net regressive record', bandTone: 'harm' };
  return { bandLabel: 'Net structural harm', bandTone: 'harm' };
}

function roundTenth(value: number): number {
  return Math.round(value * 10) / 10;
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
  let weightedAdvancesRaw = 0;
  let weightedHarmsRaw = 0;
  let mixedCount = 0;
  let documentedCount = 0;

  const cells: ResolvedVectorCell[] = IMPACT_VECTORS.map((meta) => {
    const assessment = byKey.get(meta.key);
    const inEra = applicableSet.has(meta.key);
    const domainWeight = VECTOR_DOMAIN_WEIGHTS[meta.key];

    if (!inEra) {
      return {
        vector: meta.key,
        label: meta.label,
        shortLabel: meta.shortLabel,
        state: 'not_applicable',
        domainWeight,
      };
    }

    if (!assessment) {
      return {
        vector: meta.key,
        label: meta.label,
        shortLabel: meta.shortLabel,
        state: 'no_documented_action',
        domainWeight,
      };
    }

    const instrument = INSTRUMENT_TIERS[assessment.instrumentTier];
    const weightedPoints = roundTenth(assessment.score * domainWeight * instrument.multiplier);

    documentedCount += 1;
    if (assessment.score > 0) {
      advances += assessment.score;
      weightedAdvancesRaw += assessment.score * domainWeight * instrument.multiplier;
    } else if (assessment.score < 0) {
      harms += Math.abs(assessment.score);
      weightedHarmsRaw += Math.abs(assessment.score) * domainWeight * instrument.multiplier;
    } else {
      mixedCount += 1;
    }

    return {
      vector: meta.key,
      label: meta.label,
      shortLabel: meta.shortLabel,
      state: assessment.score,
      domainWeight,
      instrument,
      weightedPoints,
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

  const { bandLabel, bandTone } = bandForScore(documentedCount, netIndex);
  const formulaText = `round((${advances} - ${harms}) / (2 x ${eraApplicableCount}) x 100) = ${formatSignedScore(netIndex)}`;

  // Structural baseline scales each era's domain weights at the federal-statute benchmark (2 x 1.25),
  // so only multi-pillar constitutional/landmark records approach +/-100 without premature clipping.
  const structuralMaxRaw = era.applicableVectors.reduce(
    (sum, key) =>
      sum + VECTOR_DOMAIN_WEIGHTS[key] * 2 * INSTRUMENT_TIERS.statutory_judicial.multiplier,
    0,
  );
  const structuralAdvances = roundTenth(weightedAdvancesRaw);
  const structuralHarms = roundTenth(weightedHarmsRaw);
  const structuralNetPoints = roundTenth(weightedAdvancesRaw - weightedHarmsRaw);
  const structuralMaxPoints = roundTenth(structuralMaxRaw);
  const structuralRatioPct =
    structuralMaxPoints > 0 && structuralNetPoints !== 0
      ? ((structuralAdvances - structuralHarms) / structuralMaxPoints) * 100
      : 0;
  const structuralNetRaw =
    structuralRatioPct === 0
      ? 0
      : Math.sign(structuralRatioPct) * Math.round(Math.abs(structuralRatioPct));
  const structuralNetIndex = Math.max(-100, Math.min(100, structuralNetRaw));
  const structuralBand = bandForScore(documentedCount, structuralNetIndex);
  const structural: StructuralScoreView = {
    netIndex: structuralNetIndex,
    advances: structuralAdvances,
    harms: structuralHarms,
    netPoints: structuralNetPoints,
    maxPoints: structuralMaxPoints,
    formulaText: `clamp(round((${structuralAdvances} - ${structuralHarms}) / ${structuralMaxPoints} x 100)) = ${formatSignedScore(structuralNetIndex)}`,
    bandLabel: structuralBand.bandLabel,
    bandTone: structuralBand.bandTone,
  };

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
    structural,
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
