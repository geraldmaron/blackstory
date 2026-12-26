/**
 * Pocket Handbook data model & archive-backed generators.
 *
 * Strictly honors PROTECTED-EXPERIENCES.md (P-01, P-02, P-04):
 * - Never includes harm-adjacent / sensitive records (`mapTone` sensitive/memorial/harm) or living persons.
 * - Never uses gamification (no XP, scores, streaks, or unlocks).
 * - Every fact, exercise reveal, and discussion brief carries an explicit source receipt.
 * - Dynamically merges live verified records from the active `/v1/map` release when available,
 *   paired with curated verified baseline entries so the Handbook works offline too.
 */
import type { MapFeatureCollection } from '@/features/map';
import type { NavIconName } from '@/ui';

export type HandbookFact = {
  readonly id: string;
  readonly kicker: string;
  readonly kind: string;
  readonly icon: NavIconName;
  readonly headline: string;
  readonly body: string;
  readonly source: string;
  readonly entityId?: string;
  readonly shareText: string;
};

export type TimelineCheckItem = {
  readonly id: string;
  readonly prompt: string;
  readonly optionA: {
    readonly title: string;
    readonly subtitle: string;
    readonly year: number;
    readonly icon: NavIconName;
  };
  readonly optionB: {
    readonly title: string;
    readonly subtitle: string;
    readonly year: number;
    readonly icon: NavIconName;
  };
  readonly earlierOption: 'A' | 'B';
  readonly explanation: string;
  readonly source: string;
};

export type PlaceCheckItem = {
  readonly id: string;
  readonly clue: string;
  readonly choices: readonly string[];
  readonly answer: string;
  readonly explanation: string;
  readonly source: string;
  readonly entityId?: string;
};

export type RecordCheckItem = {
  readonly id: string;
  readonly assumption: string;
  readonly verdict: string;
  readonly detail: string;
  readonly source: string;
  readonly routeTarget?: '/data' | '/law';
  readonly routeLabel?: string;
};

export type DiscussionBrief = {
  readonly id: string;
  readonly tag: string;
  readonly icon: NavIconName;
  readonly title: string;
  readonly readTime: string;
  readonly leadStat: string;
  readonly leadStatLabel: string;
  readonly statSource: string;
  readonly points: readonly string[];
  readonly questions: readonly string[];
  readonly relatedDataRoute?: '/data';
};

export const BASELINE_FACTS: readonly HandbookFact[] = [
  {
    id: 'fact-mf-bank',
    kicker: 'BANKING · DURHAM, NC · 1933',
    kind: 'organization',
    icon: 'institution',
    headline:
      'Mechanics and Farmers Bank was the first bank in North Carolina to reopen after the 1933 federal bank holiday.',
    body: 'Chartered by seven Black businessmen in 1907, its policy of small loans to farmers, laborers, and homebuyers saved more than 500 Black-owned farms and homes in the 1920s and carried it through the Depression as one of eight surviving Black banks.',
    source: 'NC General Assembly Charter / Federal Reserve Bank of Richmond',
    entityId: 'ent_research_case_20260902_mechanics-and-farmers-bank-durham',
    shareText:
      'Did you know: Mechanics and Farmers Bank (Durham, NC, chartered 1907) was the first bank in North Carolina to reopen after the 1933 federal bank holiday and saved over 500 Black farms and homes in the 1920s. Source: BlackStory Archive / Federal Reserve Bank of Richmond.',
  },
  {
    id: 'fact-marjorie-browne',
    kicker: 'COMPUTING · DURHAM, NC · 1960',
    kind: 'person',
    icon: 'person',
    headline:
      'Mathematician Marjorie Lee Browne brought an early IBM electronic computer to North Carolina College in 1960.',
    body: 'In 1949 she and Evelyn Boyd Granville became the first two Black women to earn math PhDs in the United States. Eleven years later, Browne secured an IBM grant so her students could train on computing hardware years before most campuses had it.',
    source: 'University of Michigan Rackham Archives / NCCU Archives',
    entityId: 'ent_marjorie_lee_browne_001',
    shareText:
      'Did you know: Marjorie Lee Browne, one of the first two Black women to earn a math PhD (1949), secured an IBM grant in 1960 to install an early electronic computer for her students at North Carolina College. Source: BlackStory Archive / NCCU Archives.',
  },
  {
    id: 'fact-pauli-murray',
    kicker: 'LEGAL STRATEGY · 1944',
    kind: 'person',
    icon: 'law',
    headline:
      'Pauli Murray wrote the 1944 law thesis that helped shape the NAACP strategy behind Brown v. Board of Education.',
    body: 'A decade before the 1954 ruling, Murray argued at Howard Law School that civil rights litigators should attack "separate but equal" directly under the Fourteenth Amendment rather than arguing solely for equalized funding.',
    source: 'Schlesinger Library, Harvard University / Pauli Murray Center',
    entityId: 'ent_pauli_murray_001',
    shareText:
      'Did you know: Pauli Murray’s 1944 Howard Law thesis laid out the constitutional argument to attack "separate but equal" directly, influencing the NAACP brief in Brown v. Board (1954). Source: BlackStory Archive / Schlesinger Library.',
  },
  {
    id: 'fact-mark-dean',
    kicker: 'INVENTION · U.S. PATENT 4,528,626 · 1985',
    kind: 'invention',
    icon: 'invention',
    headline:
      'Mark E. Dean co-invented the shared bus controller that let personal computers run plug-in expansion cards.',
    body: 'Patented in 1985 with Dennis L. Moeller, the architecture allowed peripheral cards to request direct control of a microcomputer’s shared wiring, becoming foundational to the IBM PC ecosystem.',
    source: 'USPTO / Google Patents US4528626A',
    entityId: 'inv_dean_isa_bus_controller',
    shareText:
      'Did you know: Mark E. Dean and Dennis L. Moeller patented the microcomputer bus controller (US Patent 4,528,626, 1985) that allowed personal computers to accept plug-in expansion cards. Source: BlackStory Archive / USPTO.',
  },
];

export const TIMELINE_CHECKS: readonly TimelineCheckItem[] = [
  {
    id: 'tl-stjoseph-mfbank',
    prompt: 'Which milestone entered the record first?',
    optionA: {
      title: "St. Joseph's AME Church built in Hayti",
      subtitle: 'Durham, NC · Brick sanctuary',
      year: 1891,
      icon: 'institution',
    },
    optionB: {
      title: 'Mechanics and Farmers Bank chartered',
      subtitle: 'Durham, NC · Parrish Street',
      year: 1907,
      icon: 'organization',
    },
    earlierOption: 'A',
    explanation:
      "St. Joseph's AME Church organized in 1869 and completed its brick sanctuary in 1891, sixteen years before Mechanics and Farmers Bank was chartered in 1907.",
    source: 'National Register of Historic Places / NC General Assembly Charter',
  },
  {
    id: 'tl-jones-browne',
    prompt: 'Which happened first?',
    optionA: {
      title: 'Portable air cooling unit patented',
      subtitle: 'Frederick M. Jones & Joseph A. Numero',
      year: 1942,
      icon: 'invention',
    },
    optionB: {
      title: 'Marjorie Lee Browne earns math PhD',
      subtitle: 'University of Michigan',
      year: 1949,
      icon: 'school',
    },
    earlierOption: 'A',
    explanation:
      'U.S. Patent 2,303,857 for the under-truck refrigeration unit was granted in 1942, seven years before Browne completed her mathematics doctorate in 1949.',
    source: 'USPTO US2303857A / University of Michigan Archives',
  },
  {
    id: 'tl-revels-nccu',
    prompt: 'Which came first on the record?',
    optionA: {
      title: 'Hiram Revels seated in the U.S. Senate',
      subtitle: 'Natchez, Mississippi',
      year: 1870,
      icon: 'law',
    },
    optionB: {
      title: 'North Carolina Central University founded',
      subtitle: 'Durham, North Carolina',
      year: 1910,
      icon: 'school',
    },
    earlierOption: 'A',
    explanation:
      'Mississippi elected Hiram Revels to the U.S. Senate in 1870 during Reconstruction, forty years before James E. Shepard founded what is now North Carolina Central University in 1910.',
    source: 'U.S. Senate Historical Office / NCCU Archives',
  },
];

export const PLACE_CHECKS: readonly PlaceCheckItem[] = [
  {
    id: 'pl-mf-bank',
    clue: 'Chartered in 1907 after seven Black businessmen raised $10,000; in the 1920s its lending saved over 500 Black farms and homes.',
    choices: ['Durham, NC', 'Tulsa, OK', 'Richmond, VA'],
    answer: 'Durham, NC',
    explanation:
      'Mechanics and Farmers Bank opened in Hayti and moved to Parrish Street in Durham, NC, anchoring the four-block financial district known as Black Wall Street.',
    source: 'Federal Reserve Bank of Richmond / NCpedia',
    entityId: 'ent_research_case_20260902_mechanics-and-farmers-bank-durham',
  },
  {
    id: 'pl-farish',
    clue: 'A Black business corridor with its own hospital, funeral homes, and theaters, where H. C. Speir scouted blues talent and the NAACP met in rotating offices.',
    choices: ['Jackson, MS', 'Memphis, TN', 'Atlanta, GA'],
    answer: 'Jackson, MS',
    explanation:
      'Farish Street in Jackson, Mississippi was the heart of Black civic and business life and was listed on the National Register of Historic Places in 1980.',
    source: 'Mississippi Department of Archives and History / NRHP',
  },
  {
    id: 'pl-tougaloo',
    clue: 'Founded in 1869 on former plantation land, this college became a primary organizing hub for Freedom Riders and student sit-in leaders in the 1960s.',
    choices: ['Tougaloo, MS', 'Selma, AL', 'Baton Rouge, LA'],
    answer: 'Tougaloo, MS',
    explanation:
      'Founded by the American Missionary Association north of Jackson, Tougaloo College protected civil rights meetings even as state officials pressed trustees to dismiss its president in 1964.',
    source: 'Tougaloo College Archives / SNCC Digital Gateway',
  },
];

export const RECORD_CHECKS: readonly RecordCheckItem[] = [
  {
    id: 'rc-turnout-2012',
    assumption:
      'Black citizen voter turnout in U.S. presidential elections has always trailed White non-Hispanic turnout.',
    verdict:
      'In 2012, Black citizen turnout reached 66.2%, surpassing White non-Hispanic turnout (64.1%).',
    detail:
      'Recorded in the U.S. Census Bureau Current Population Survey historical voting series (Table A-1). In 2008 the two rates were nearly level at 64.7% vs. 66.1%.',
    source: 'U.S. Census Bureau CPS Table A-1 (1980 to 2024)',
    routeTarget: '/data',
    routeLabel: 'Inspect Voting data',
  },
  {
    id: 'rc-13th-clause',
    assumption:
      'The Thirteenth Amendment ended all forms of lawful involuntary servitude in the United States.',
    verdict:
      'The text preserves an explicit exception for punishment after a criminal conviction, still in the Constitution today.',
    detail:
      'After 1865, Southern states relied on the punishment clause to enact Black Codes and convict leasing systems that leased arrested Black workers to private companies.',
    source: 'U.S. Const. amend. XIII · National Archives Milestone Documents',
    routeTarget: '/law',
    routeLabel: 'Read Thirteenth Amendment',
  },
  {
    id: 'rc-homeownership-peak',
    assumption: 'Black U.S. homeownership has risen steadily every decade since 1970.',
    verdict:
      'Black homeownership peaked at 49.1% in 2004, fell to 41.6% in 2016, and stood at 44.7% in 2025.',
    detail:
      'Measured across Census Historical Housing Tables (1900 to 2000) and CPS/HVS Annual Table 22 (2003 to 2025), compared with 74.3% for White non-Hispanic householders in 2025, a wider gap than in 1960.',
    source: 'U.S. Census Bureau CPS/HVS Annual Table 22 (2025)',
    routeTarget: '/data',
    routeLabel: 'Open Housing figures',
  },
  {
    id: 'rc-education-nces',
    assumption: 'High school completion gaps barely moved after legal school segregation ended.',
    verdict:
      'Black adult (25+) high school completion jumped from 7.7% in 1940 to 91.3% in 2023, shrinking the gap with White adults from 18.4 to 4.2 points.',
    detail:
      'Recorded in primary NCES Digest of Education Statistics Table 104.10 (Census Decennial and CPS). Over the same span, four-year college attainment rose more than twentyfold from 1.3% to 29.0%, though a 13.3-point gap persists.',
    source: 'NCES Digest of Education Statistics Table 104.10 (1940 to 2023)',
    routeTarget: '/data',
    routeLabel: 'Inspect Education data',
  },
  {
    id: 'rc-cocaine-state-custody',
    assumption:
      'Reforming federal crack cocaine sentencing laws changed custody for most imprisoned Black Americans.',
    verdict:
      '88.1% of imprisoned Black Americans (426,601 people in 2023) sit in state prisons that federal 21 U.S.C. 841 crack reform never reached.',
    detail:
      'In 1986 Congress set a 100-to-1 federal weight ratio (5g crack vs. 500g powder for a 5-year floor), narrowed to 18-to-1 in 2010 and made retroactive in 2018. Federal prisons held 57,542 Black prisoners (11.9%) in 2023 while state authorities held 426,601.',
    source: '21 U.S.C. 841 · BJS Prisoners in 2023 (Appendix Table 1) · USSC Quick Facts',
    routeTarget: '/law',
    routeLabel: 'Read 1986, 2010 & 2018 Acts',
  },
];

export const DISCUSSION_BRIEFS: readonly DiscussionBrief[] = [
  {
    id: 'brief-wealth-housing',
    tag: 'ECONOMICS & PLACE',
    icon: 'housing',
    title: 'Black Banking, Homeownership & Urban Renewal',
    readTime: '2 min brief',
    leadStat: '44.7%',
    leadStatLabel:
      'Black homeownership in 2025 vs. 74.3% White non-Hispanic (peaked at 49.1% in 2004)',
    statSource: 'U.S. Census Bureau CPS/HVS Table 22 (2025)',
    points: [
      'In 1900, Black homeownership stood at 21.7%; by 1970 it nearly doubled to 41.5% despite redlining and restricted mortgage access.',
      'Local Black lenders like Durham’s Mechanics and Farmers Bank (chartered 1907, FHA-approved 1935) filled credit gaps by writing small loans to working families.',
      'In the 1960s, state-backed urban renewal and the Durham Freeway displaced thousands of homes and hundreds of Black-owned businesses in Hayti.',
    ],
    questions: [
      'How did community banks like M&F change who could keep land during the 1920s and 1930s?',
      'What happened between 2004 and 2016 to erase a decade of Black homeownership gains?',
    ],
    relatedDataRoute: '/data',
  },
  {
    id: 'brief-vra',
    tag: 'VOTING RIGHTS',
    icon: 'voting',
    title: 'What the 1965 Voting Rights Act Changed Overnight',
    readTime: '2 min brief',
    leadStat: '6.7% to 59.8%',
    leadStatLabel:
      'Registered nonwhite voting-age share in Mississippi before (1962 to 1964) and after (1966 to 1967) the Act',
    statSource: 'U.S. Commission on Civil Rights, Political Participation (1968)',
    points: [
      'Across ten Southern states tracked by the USCCR, registration surged within two years of federal enforcement: Alabama jumped from 19.3% to 51.6%, Georgia from 27.4% to 52.6%.',
      'Before 1965, organizers like Fannie Lou Hamer risked immediate eviction and job loss simply for attempting to register in Ruleville, Mississippi (August 1962).',
      'During Reconstruction, Mississippi had already sent the first two Black U.S. Senators: Hiram Revels (1870) and Blanche K. Bruce (1875 to 1881).',
    ],
    questions: [
      'Why is Reconstruction representation often left out when discussing 1960s voting registration?',
      'What legal mechanism allowed Mississippi registration to multiply nearly ninefold in three years?',
    ],
    relatedDataRoute: '/data',
  },
  {
    id: 'brief-13th-justice',
    tag: 'LAW & JUSTICE',
    icon: 'justice',
    title: 'The Thirteenth Amendment’s Exception Clause',
    readTime: '2 min brief',
    leadStat: '5.3x ratio',
    leadStatLabel:
      'Black-to-White adult imprisonment rate ratio in 2023 (1,218 vs. 231 per 100,000 adults)',
    statSource: 'Bureau of Justice Statistics, Prisoners in 2023 (Table 6)',
    points: [
      'Ratified Dec. 6, 1865, the Thirteenth Amendment abolished slavery nationwide, including by private actors, unlike the wartime Emancipation Proclamation.',
      'Its text preserves involuntary servitude "as a punishment for crime whereof the party shall have been duly convicted."',
      'Post-war Black Codes used vagrancy arrests and convict leasing to re-extract forced labor legally under that clause.',
    ],
    questions: [
      'How did Section 2 of the Thirteenth Amendment still become a foundation for modern civil-rights housing law (Jones v. Mayer, 1968)?',
    ],
    relatedDataRoute: '/data',
  },
  {
    id: 'brief-great-migration',
    tag: 'POPULATION & PLACE',
    icon: 'population',
    title: 'The Great Migration & the Confederate Stock Paradox',
    readTime: '2 min brief',
    leadStat: '89.7% to 53.0%',
    leadStatLabel:
      'Share of Black Americans living in the South from 1900 to 1970 (rebounding to 57.4% by 2020)',
    statSource: 'U.S. Census Bureau Working Paper 56 & Decennial Census (1900 to 2020)',
    points: [
      'Even as millions moved north and west, 7 of the 11 former Confederate states still grew in absolute Black population between 1910 and 1960 because natural increase outpaced departures (only Mississippi, Georgia, Arkansas, and South Carolina declined).',
      'Black principal farm operators fell from a 1920 peak of 925,708 (14.4% of U.S. farms, roughly three-quarters tenants and sharecroppers) to 18,451 in 1997 (1.0%) as cotton mechanized and federal farm credit bypassed Black growers.',
      'Receiving states transformed: Illinois rose from 109,049 Black residents in 1910 (1.9%) to 1.43 million in 1970 (12.8%); California rose from 21,645 (0.9%) to 1.40 million (7.0%).',
    ],
    questions: [
      'Why can a region lose roughly two-fifths of its national share while 7 of its 11 states still grow in raw headcount?',
      'How did agricultural displacement in the South connect to northern housing segregation documented in the archive?',
    ],
    relatedDataRoute: '/data',
  },
  {
    id: 'brief-cocaine-custody',
    tag: 'SENTENCING & JURISDICTION',
    icon: 'law',
    title: '21 U.S.C. 841: Crack vs. Powder & the 88% State Split',
    readTime: '2 min brief',
    leadStat: '88.1% state',
    leadStatLabel:
      '426,601 imprisoned Black Americans in state custody vs. 57,542 in federal prisons (2023)',
    statSource: '21 U.S.C. 841 · BJS Prisoners in 2023 (Appendix Table 1) · USSC Quick Facts',
    points: [
      'The Anti-Drug Abuse Act of 1986 attached a 5-year mandatory federal prison floor to 5 grams of crack (about two pennies in weight) versus 500 grams (half a kilogram) of powder cocaine.',
      'Across FY2016 to FY2025, 73.0% to 82.6% of sentenced federal crack defendants were Black; the 2010 Fair Sentencing Act narrowed 100:1 to 18:1 (28g vs. 500g) and the 2018 First Step Act made relief retroactive.',
      'Federal prisons still hold less than one-eighth of imprisoned Black Americans (11.9%), so state criminal codes and county felony filings shape nearly nine in ten prison sentences.',
    ],
    questions: [
      'Why do federal average crack and powder sentences look close after 2014 when the statutory weight threshold still runs 18 to 1?',
      'What changes when sentencing analysis separates federal drug dockets from state prison jurisdiction?',
    ],
    relatedDataRoute: '/data',
  },
];

const SENSITIVE_TONES = new Set(['sensitive', 'quiet', 'harm', 'memorial', 'violence']);

/**
 * Pulls additional safe, well-evidenced "Did you know" cards from the live `/v1/map` release,
 * strictly excluding any harm-adjacent/sensitive records or living-person records (P-01 / P-04).
 */
export function buildArchiveFacts(source?: MapFeatureCollection): readonly HandbookFact[] {
  if (!source || source.features.length === 0) return BASELINE_FACTS;

  const liveFacts: HandbookFact[] = [];
  const seenIds = new Set(BASELINE_FACTS.map((f) => f.entityId).filter(Boolean));

  for (const feature of source.features) {
    const props = feature.properties;
    if (!props.entityId || seenIds.has(props.entityId)) continue;
    if (props.mapTone && SENSITIVE_TONES.has(props.mapTone.toLowerCase())) continue;
    if (props.status && /living|protected/i.test(props.status)) continue;
    if (props.confidenceTier !== 'high') continue;
    const summary = props.oneLineStory?.trim();
    if (!summary || summary.length < 48) continue;

    const era = props.eraBuckets?.[0] ?? 'Documented';
    const place = props.stateName ?? props.statePostalCode ?? 'United States';
    const kind = props.kind || 'place';

    liveFacts.push({
      id: `live-${props.entityId}`,
      kicker: `${kind.toUpperCase()} · ${place.toUpperCase()} · ${era.toUpperCase()}`,
      kind,
      icon:
        kind === 'person'
          ? 'person'
          : kind === 'invention'
            ? 'invention'
            : kind === 'law'
              ? 'law'
              : 'place',
      headline: props.displayName,
      body: summary,
      source:
        typeof props.evidenceCount === 'number' && props.evidenceCount > 0
          ? `High confidence · ${props.evidenceCount} verified ${props.evidenceCount === 1 ? 'source' : 'sources'}`
          : 'High confidence · Verified archive record',
      entityId: props.entityId,
      shareText: `${props.displayName} (${era}, ${place}): ${summary} Source: BlackStory Archive.`,
    });
    seenIds.add(props.entityId);
    if (liveFacts.length >= 12) break;
  }

  return [...BASELINE_FACTS, ...liveFacts];
}

function parseDecadeYear(bucket: string | undefined): number | null {
  if (!bucket) return null;
  const match = /^(\d{4})s?$/.exec(bucket.trim());
  return match ? Number(match[1]) : null;
}

/**
 * Generates additional safe "Which came first?" pairs directly from live `/v1/map` records
 * (strictly high-confidence, non-sensitive, non-living, separated by >= 20 years).
 */
export function buildLiveTimelineChecks(
  source?: MapFeatureCollection,
): readonly TimelineCheckItem[] {
  if (!source || source.features.length === 0) return TIMELINE_CHECKS;

  const eligible: {
    id: string;
    name: string;
    place: string;
    year: number;
    kind: string;
    summary: string;
  }[] = [];

  for (const f of source.features) {
    const p = f.properties;
    if (!p.entityId || p.confidenceTier !== 'high') continue;
    if (p.mapTone && SENSITIVE_TONES.has(p.mapTone.toLowerCase())) continue;
    if (p.status && /living|protected/i.test(p.status)) continue;
    const year = parseDecadeYear(p.eraBuckets?.[0]);
    const summary = p.oneLineStory?.trim();
    if (!year || !summary || summary.length < 36) continue;
    eligible.push({
      id: p.entityId,
      name: p.displayName,
      place: p.stateName ?? p.statePostalCode ?? 'United States',
      year,
      kind: p.kind || 'place',
      summary,
    });
    if (eligible.length >= 40) break;
  }

  const generated: TimelineCheckItem[] = [];
  for (let i = 0; i + 1 < eligible.length && generated.length < 6; i += 2) {
    const a = eligible[i]!;
    const b = eligible[i + 1]!;
    if (Math.abs(a.year - b.year) < 20) continue;
    const earlier = a.year < b.year ? 'A' : 'B';
    const first = earlier === 'A' ? a : b;
    const second = earlier === 'A' ? b : a;
    generated.push({
      id: `live-tl-${a.id}-${b.id}`,
      prompt: 'Which era came first in the archive?',
      optionA: {
        title: a.name,
        subtitle: a.place,
        year: a.year,
        icon: a.kind === 'person' ? 'person' : a.kind === 'school' ? 'school' : 'place',
      },
      optionB: {
        title: b.name,
        subtitle: b.place,
        year: b.year,
        icon: b.kind === 'person' ? 'person' : b.kind === 'school' ? 'school' : 'place',
      },
      earlierOption: earlier,
      explanation: `${first.name} (${first.year}s) predates ${second.name} (${second.year}s). ${first.summary}`,
      source: 'BlackStory Active Release · High-confidence archive records',
    });
  }

  return [...TIMELINE_CHECKS, ...generated];
}
