/**
 * Pocket Handbook data model & archive-backed generators.
 *
 * Strictly honors PROTECTED-EXPERIENCES.md (P-01, P-02, P-04) and
 * docs/methodology/juxtaposition-not-causation.md:
 * - Never includes harm-adjacent, massacre, plantation, or living-person records in swipeable
 *   trivia or timeline checks, even when `/v1/map` omits `mapTone` or leaves person status unknown.
 * - Never uses gamification (no XP, scores, streaks, or unlocks).
 * - Uses a four-lane evidence model (`confirmed`, `nuanced`, `contradicted`, `unverified_myth`)
 *   paired with explicit "what this does not prove" limits and primary agency/statute receipts.
 * - Zero em dashes in user-facing copy (brand.md / AGENTS.md rule 6).
 */
import type { MapFeatureCollection, MapPointFeature } from '@/features/map';
import { resolveMapTone } from '@/features/map/kind-encoding';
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
    readonly yearLabel?: string;
    readonly icon: NavIconName;
  };
  readonly optionB: {
    readonly title: string;
    readonly subtitle: string;
    readonly year: number;
    readonly yearLabel?: string;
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

export type RecordCheckTopic =
  'wealth' | 'housing' | 'justice' | 'education' | 'voting' | 'health' | 'myths';

export type RecordCheckTopicFilter = 'all' | RecordCheckTopic;

export type VerdictLane = 'confirmed' | 'nuanced' | 'contradicted' | 'unverified_myth';

export type VerdictLaneMeta = {
  readonly label: string;
  readonly shortLabel: string;
  readonly icon: NavIconName;
};

export const VERDICT_LANE_META: Readonly<Record<VerdictLane, VerdictLaneMeta>> = {
  confirmed: {
    label: 'CONFIRMED ON THE RECORD',
    shortLabel: 'Confirmed',
    icon: 'evidence',
  },
  nuanced: {
    label: 'TRUE, WITH KEY NUANCE',
    shortLabel: 'Nuanced',
    icon: 'methodology',
  },
  contradicted: {
    label: 'CONTRADICTED BY THE RECORD',
    shortLabel: 'Contradicted',
    icon: 'law',
  },
  unverified_myth: {
    label: 'UNVERIFIED / VIRAL MYTH',
    shortLabel: 'Viral myth',
    icon: 'questions',
  },
};

export const RECORD_CHECK_TOPICS: readonly {
  readonly id: RecordCheckTopicFilter;
  readonly label: string;
  readonly icon: NavIconName;
}[] = [
  { id: 'all', label: 'All topics', icon: 'handbook' },
  { id: 'wealth', label: 'Wealth & Business', icon: 'wealth' },
  { id: 'housing', label: 'Housing & Land', icon: 'housing' },
  { id: 'justice', label: 'Law & Justice', icon: 'justice' },
  { id: 'education', label: 'Education & HBCUs', icon: 'school' },
  { id: 'voting', label: 'Voting & Power', icon: 'voting' },
  { id: 'health', label: 'Health', icon: 'health' },
  { id: 'myths', label: 'Myths & History', icon: 'questions' },
];

export type RecordCheckItem = {
  readonly id: string;
  readonly topic: RecordCheckTopic;
  readonly verdictLane: VerdictLane;
  readonly assumption: string;
  readonly verdict: string;
  readonly detail: string;
  readonly whatItDoesNotProve: string;
  readonly source: string;
  readonly shareReceipt: string;
  readonly routeTarget?: string;
  readonly routeLabel?: string;
};

export type DiscussionBrief = {
  readonly id: string;
  readonly topic: RecordCheckTopic;
  readonly tag: string;
  readonly icon: NavIconName;
  readonly title: string;
  readonly readTime: string;
  readonly leadStat: string;
  readonly leadStatLabel: string;
  readonly statSource: string;
  readonly points: readonly string[];
  readonly wherePeopleTalkPastEachOther: string;
  readonly questions: readonly string[];
  readonly relatedDataRoute?: '/data';
  readonly relatedRoute?: string;
  readonly relatedRouteLabel?: string;
};

export const BASELINE_FACTS: readonly HandbookFact[] = [
  {
    id: 'fact-mf-bank',
    kicker: 'BANKING · DURHAM, NC · 1933',
    kind: 'organization',
    icon: 'institution',
    headline:
      'Mechanics and Farmers Bank reopened without restrictions after the 1933 federal bank holiday and became the first North Carolina institution certified for FHA lending in 1935.',
    body: 'Chartered by nine Black incorporators in 1907, its policy of small loans to farmers, laborers, and homebuyers saved more than 500 Black-owned farms and homes in the 1920s and carried it through the Depression as one of eight surviving Black banks.',
    source: 'NC General Assembly Charter / Federal Reserve Bank of Richmond',
    entityId: 'ent_research_case_20260902_mechanics-and-farmers-bank-durham',
    shareText:
      'Did you know: Mechanics and Farmers Bank (Durham, NC, chartered by nine Black incorporators in 1907) reopened without restrictions after the 1933 bank holiday, became North Carolina’s first FHA-certified lender in 1935, and saved over 500 Black farms and homes in the 1920s. Source: BlackStory Archive / Federal Reserve Bank of Richmond.',
  },
  {
    id: 'fact-marjorie-browne',
    kicker: 'COMPUTING · DURHAM, NC · 1960',
    kind: 'person',
    icon: 'person',
    headline:
      'Mathematician Marjorie Lee Browne brought an early IBM electronic computer to North Carolina College in 1960.',
    body: 'Following Euphemia Lofton Haynes (the first Black woman to earn a U.S. math PhD, 1943), Browne (dissertation 1949; degree conferred Feb. 1950) and Evelyn Boyd Granville (1949) became the second and third. A decade later, Browne secured an IBM grant so her students could train on computing hardware years before most campuses had it.',
    source: 'University of Michigan Rackham Archives / NCCU Archives',
    entityId: 'ent_marjorie_lee_browne_001',
    shareText:
      'Did you know: Marjorie Lee Browne, among the earliest Black women to earn a U.S. math PhD (following Euphemia Lofton Haynes in 1943 and alongside Evelyn Boyd Granville in 1949-50), secured an IBM grant in 1960 to install an early electronic computer for her students at North Carolina College. Source: BlackStory Archive / NCCU Archives.',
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
      'Mark E. Dean co-invented the microcomputer bus-control architecture that let personal computers run plug-in expansion cards.',
    body: 'Patented in 1985 with Dennis L. Moeller (US Patent 4,528,626), the microcomputer bus-control architecture allowed peripheral cards to request direct control of a microcomputer’s shared wiring.',
    source: 'USPTO / Google Patents US4528626A',
    entityId: 'inv_dean_isa_bus_controller',
    shareText:
      'Did you know: Mark E. Dean and Dennis L. Moeller patented the microcomputer bus-control architecture (US Patent 4,528,626, 1985) that allowed personal computers to accept plug-in expansion cards. Source: BlackStory Archive / USPTO.',
  },
  {
    id: 'fact-green-book',
    kicker: 'PUBLICATION · HARLEM, NY · 1936',
    kind: 'publication',
    icon: 'publication',
    headline:
      'Postal worker Victor Hugo Green launched The Negro Motorist Green Book in 1936; his wife Alma D. Green and successors kept it publishing through 1966-67.',
    body: 'Starting with listings in the New York metro area and growing nationwide, the annual travel guide directed Black motorists to hotels, restaurants, and service stations that welcomed them during Jim Crow. After Victor Green died in October 1960, Alma D. Green and later publishers continued the guide through its final 1966-67 edition.',
    source: 'New York Public Library Schomburg Center Digital Collections',
    entityId: 'ent_green_book_001',
    shareText:
      'Did you know: Harlem postal worker Victor Hugo Green launched The Negro Motorist Green Book in 1936, and after his death in 1960 his wife Alma D. Green and successors kept the guide running through 1966-67. Source: BlackStory Archive / NYPL Schomburg Center.',
  },
  {
    id: 'fact-chicago-defender',
    kicker: 'PUBLICATION · CHICAGO, IL · 1905',
    kind: 'publication',
    icon: 'publication',
    headline:
      'Robert S. Abbott launched the Chicago Defender in 1905 with an initial press run of 300 copies.',
    body: 'Carried south by Pullman porters, the paper paired job listings, train schedules, and editorials to become one of the leading voices encouraging Southern Black families to move north during the Great Migration.',
    source: 'Chicago History Museum / Library of Congress Chronicling America',
    entityId: 'ent_chicago_defender_001',
    shareText:
      'Did you know: Founded in 1905 with 300 copies, Robert S. Abbott’s Chicago Defender used job listings, train schedules, and Pullman porter distribution to reach readers across the South during the Great Migration. Source: BlackStory Archive / Library of Congress.',
  },
  {
    id: 'fact-rillieux-evaporator',
    kicker: 'INVENTION · U.S. PATENT 3,237 · 1843',
    kind: 'invention',
    icon: 'invention',
    headline:
      'Norbert Rillieux patented the multiple-effect evaporator in 1843, transforming industrial sugar refining.',
    body: 'His 1843 and 1846 vacuum-pan patents reused steam vapor from one boiling pan to heat the next in enclosed stages, cutting fuel demand and replacing hazardous open-kettle ladling.',
    source: 'USPTO US3237A (1843) & US4879A (1846) / ACS National Historic Chemical Landmark',
    entityId: 'inv_rillieux_evaporator',
    shareText:
      'Did you know: Norbert Rillieux patented the multiple-effect vacuum evaporator (US Patent 3,237, 1843), reusing vapor across enclosed pans to modernize sugar refining. Source: BlackStory Archive / USPTO.',
  },
  {
    id: 'fact-west-sessler-mic',
    kicker: 'INVENTION · U.S. PATENT 3,118,022 · 1964',
    kind: 'invention',
    icon: 'invention',
    headline:
      'James E. West and Gerhard M. Sessler co-patented the foil electret microphone at Bell Labs in 1964.',
    body: 'Built on permanently charged electret film, the compact electroacoustic transducer became the standard design behind modern telephones, hearing aids, and recording devices.',
    source: 'USPTO US3118022A (Jan. 14, 1964) / National Inventors Hall of Fame',
    entityId: 'inv_west_sessler_electret_microphone',
    shareText:
      'Did you know: James E. West and Gerhard M. Sessler co-patented the foil electret transducer at Bell Labs in 1964 (US Patent 3,118,022), laying the base for modern microphones. Source: BlackStory Archive / USPTO.',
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
      'U.S. Patent 2,303,857 for the under-truck refrigeration unit was granted in 1942, seven years before Browne completed her mathematics dissertation in 1949 (degree conferred Feb. 1950).',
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
    clue: 'Chartered in 1907 by nine Black incorporators who raised $10,000; in the 1920s its lending saved over 500 Black farms and homes.',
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
  {
    id: 'pl-dunbar-dc',
    clue: 'Opened in 1870 in the basement of Fifteenth Street Presbyterian Church with 45 students and later renamed after poet Paul Laurence Dunbar in 1916.',
    choices: ['Washington, D.C.', 'Baltimore, MD', 'Philadelphia, PA'],
    answer: 'Washington, D.C.',
    explanation:
      'The Preparatory High School for Colored Youth opened in Washington, D.C. in 1870, moved as M Street High School in 1891, and took the Dunbar name with a new building in 1916.',
    source: 'D.C. Inventory of Historic Sites / BlackStory Archive',
    entityId: 'ent_dunbar_school_001',
  },
  {
    id: 'pl-chicago-defender',
    clue: 'Home to the weekly newspaper launched in 1905 with 300 copies that Pullman porters carried across the South to publicize Great Migration routes and jobs.',
    choices: ['Chicago, IL', 'Detroit, MI', 'Pittsburgh, PA'],
    answer: 'Chicago, IL',
    explanation:
      'Robert S. Abbott founded the Chicago Defender on State Street in Chicago, turning it into a national voice for Black readers across the South and Midwest.',
    source: 'Library of Congress / Chicago History Museum',
    entityId: 'ent_chicago_defender_001',
  },
  {
    id: 'pl-green-book-harlem',
    clue: 'Where postal worker Victor Hugo Green began compiling an annual travel guide in 1936 listing hotels, restaurants, and gas stations open to Black motorists.',
    choices: ['Harlem, NY', 'Newark, NJ', 'Cleveland, OH'],
    answer: 'Harlem, NY',
    explanation:
      'Victor Hugo Green launched The Negro Motorist Green Book out of Harlem in 1936; after his death in October 1960, his wife Alma D. Green and successors continued publishing it through 1966-67.',
    source: 'NYPL Schomburg Center for Research in Black Culture',
    entityId: 'ent_green_book_001',
  },
];

export const RECORD_CHECKS: readonly RecordCheckItem[] = [
  // --- WEALTH & BUSINESS ---
  {
    id: 'rc-six-hour-dollar-myth',
    topic: 'wealth',
    verdictLane: 'unverified_myth',
    assumption:
      'A dollar stays in the Black community for only 6 hours, compared with 19 to 28 days in other communities.',
    verdict:
      'No federal agency tracks dollar circulation time by race. The real 2024 Census record shows 4.92 million Black-owned firms ($425.4B revenue), but only 3.7% of U.S. employer firms.',
    detail:
      'The "6 hours" line traces to a 1996 personal-finance book citing an unlocated study; neither the Census Bureau, BEA, BLS, nor Federal Reserve measures currency velocity by demographic group. Primary 2024 Census ABS and NES-D tables document 4,915,127 Black-owned firms generating $425.4B in revenue: 4,695,000 solo nonemployers ($138.3B) and 220,127 employer firms ($287.1B revenue, 1,984,670 workers, $82.5B payroll).',
    whatItDoesNotProve:
      'Debunking the 6-hour stat does not mean business scale is equal: 95.5% of Black-owned firms are solo nonemployers (vs. 83.2% of White-owned firms), and average employer-firm receipts are $1.30M vs. $3.93M for White-owned employer firms. Federal Reserve SBCS reports also document higher financing denial rates for Black-owned applicants.',
    source:
      'U.S. Census Bureau 2024 ABS & NES-D (AB00MYCSA01C / AB00MYNESD01C) · Federal Reserve SBCS',
    shareReceipt:
      'Claim: A dollar stays in the Black community only 6 hours.\nRecord: Unverified myth; no agency measures dollar hours by race. Real 2024 Census ABS/NES-D data shows 4.92M Black-owned firms ($425.4B revenue), including 220,127 employer firms (3.7% of U.S. employer firms, 1.98M workers).\nSource: U.S. Census Bureau 2024 ABS & NES-D / BlackStory.',
    routeTarget: '/stories/the-gap-that-never-closed',
    routeLabel: 'Read Wealth Gap chapter',
  },
  {
    id: 'rc-income-vs-wealth',
    topic: 'wealth',
    verdictLane: 'contradicted',
    assumption: 'Closing the annual income gap automatically closes the racial wealth gap.',
    verdict:
      'In 2025, Black median household income reached 62 cents per White dollar ($59,980 vs. $96,710), yet median net worth stood at 11 cents per dollar ($36,420 vs. $332,120, a 9.1x gap).',
    detail:
      'Census Table H-5 tracks one year of household cash income, while the Federal Reserve Survey of Consumer Finances measures accumulated assets minus debt. Long-arc estimates (Derenoncourt et al., QJE 2024) show the White-to-Black per-capita wealth ratio fell from 56.3x in 1860 to 5.7x in 1983 and stalled near 6.6x by 2019.',
    whatItDoesNotProve:
      'Median ratios summarize the midpoint of each distribution and do not isolate individual savings choices, regional housing markets, age profiles, or debt composition on their own.',
    source:
      'U.S. Census Table H-5 (2025) · Federal Reserve SCF (2025) · Derenoncourt et al. (QJE 2024)',
    shareReceipt:
      'Claim: Closing the income gap closes the wealth gap.\nRecord: In 2025, Black median household income was 62 cents per White dollar ($59,980 vs. $96,710), while median family net worth was 11 cents per dollar ($36,420 vs. $332,120, a 9.1x gap).\nSource: U.S. Census Table H-5 & Federal Reserve SCF (2025) / BlackStory.',
    routeTarget: '/data',
    routeLabel: 'Open Wealth & Income data',
  },
  {
    id: 'rc-scf-inheritances',
    topic: 'wealth',
    verdictLane: 'contradicted',
    assumption:
      'Family inheritances and emergency transfers play only a minor role in the modern racial wealth gap.',
    verdict:
      'Federal Reserve SCF data shows White families are nearly three times as likely to receive an inheritance or gift (29.9% vs. 10.1% of Black families).',
    detail:
      'In the Federal Reserve Board 2019 SCF analysis (Table 2, Bhutta et al., Sept. 2020), 29.9% of White families reported receiving an inheritance or substantial gift vs. 10.1% of Black families, 17.1% vs. 6.0% expected a future inheritance, and 71.9% of White families vs. 40.9% of Black families said they could obtain $3,000 from family or friends in an emergency.',
    whatItDoesNotProve:
      'Receipt rates come from the 2019 SCF special FEDS Note tabulation (conditional median received: $88,500 White vs. $85,800 Black in 2019 dollars). Intergenerational transfers act alongside homeownership timing, labor earnings, and asset appreciation rather than as the sole driver.',
    source: 'Federal Reserve Board FEDS Notes, Bhutta et al. (Sept. 28, 2020, 2019 SCF Table 2)',
    shareReceipt:
      'Claim: Inheritances play a minor role in the racial wealth gap.\nRecord: Federal Reserve SCF Table 2 reports 29.9% of White families received an inheritance or gift vs. 10.1% of Black families, and 71.9% vs. 40.9% could get $3,000 from family or friends.\nSource: Federal Reserve Board FEDS Notes (2019 SCF) / BlackStory.',
    routeTarget: '/stories/the-gap-that-never-closed',
    routeLabel: 'Read Wealth Gap chapter',
  },

  // --- HOUSING & LAND ---
  {
    id: 'rc-hmda-denials',
    topic: 'housing',
    verdictLane: 'confirmed',
    assumption:
      'In every recent year measured by federal lending filings, mortgage lenders denied Black home-purchase applicants at more than double the White non-Hispanic rate.',
    verdict:
      'Confirmed in CFPB HMDA Table 4A: Black home-purchase denial rates ran 2.2x to 2.6x White non-Hispanic rates every year from 2018 through 2023 (17.1% vs. 6.8% in 2023).',
    detail:
      'Across closed-end first-lien home-purchase loans for site-built single-family primary residences, CFPB published Black vs. White non-Hispanic denial rates of 17.4% vs. 7.9% (2018), 15.9% vs. 7.0% (2019), 18.1% vs. 6.9% (2020), 15.3% vs. 6.3% (2021), 16.8% vs. 6.7% (2022), and 17.1% vs. 6.8% (2023).',
    whatItDoesNotProve:
      'Published Table 4A denial rates are raw unadjusted rates. They are not controlled for applicant credit score, debt-to-income ratio, down payment size, or loan-to-value, so they document the observed lending barrier rather than proving isolated lender bias on their own.',
    source: 'CFPB Data Point: 2023 Mortgage Market Activity and Trends (Dec. 2024, Table 4A)',
    shareReceipt:
      'Claim: Mortgage lenders deny Black applicants at more than double the White rate.\nRecord: Confirmed in CFPB HMDA Table 4A every year from 2018 to 2023 (17.1% vs. 6.8% in 2023; unadjusted for credit score or DTI).\nSource: Consumer Financial Protection Bureau HMDA Table 4A (Dec. 2024) / BlackStory.',
    routeTarget: '/law/fair-housing-act-1968',
    routeLabel: 'Read Fair Housing Act (1968)',
  },
  {
    id: 'rc-homeownership-peak',
    topic: 'housing',
    verdictLane: 'contradicted',
    assumption: 'Black U.S. homeownership has risen steadily every decade since 1970.',
    verdict:
      'Black homeownership peaked at 49.1% in 2004, dropped to 41.6% by 2016, and stood at 44.7% in 2025, leaving a 29.6-point gap behind White non-Hispanic householders (74.3%).',
    detail:
      'Measured across Decennial Census housing tables (21.7% in 1900, 38.4% Nonwhite in 1960, 41.5% in 1970) and Census CPS/HVS Annual Table 22 (2003 to 2025). The 29.6-point racial gap in 2025 is wider than the 26.0-point gap in 1960 before the 1968 Fair Housing Act.',
    whatItDoesNotProve:
      'Pre-1980 White rates include Hispanic householders, 1960 uses the published Nonwhite category, and 2025 averages eleven months excluding October. National averages also mask major regional and metro variation.',
    source: 'U.S. Census Bureau Historical Housing Tables & CPS/HVS Annual Table 22 (2025)',
    shareReceipt:
      'Claim: Black homeownership rose steadily since 1970.\nRecord: Contradicted. Black homeownership peaked at 49.1% in 2004, fell to 41.6% in 2016, and stood at 44.7% in 2025 vs. 74.3% White non-Hispanic (a wider gap than 1960).\nSource: U.S. Census Bureau CPS/HVS Table 22 (2025) / BlackStory.',
    routeTarget: '/data?topic=Housing',
    routeLabel: 'Open Housing figures',
  },
  {
    id: 'rc-black-farms-operators',
    topic: 'housing',
    verdictLane: 'nuanced',
    assumption: 'Black farmers owned nearly 1 million farms in 1920 and lost 90% of their land.',
    verdict:
      'Black principal farm operators peaked at 925,708 in 1920 (14.4% of U.S. farms) and fell to 18,451 in 1997 (1.0%), but roughly three-quarters of those 1920 operators were tenants and sharecroppers (~218,612 were owners).',
    detail:
      'Total U.S. farms also consolidated by about 70% (6.45M in 1920 to 1.91M in 1997 and 1.90M in 2022). Even alongside broad mechanization and consolidation, Black farm share collapsed from 14.4% of U.S. farms to 1.0% in 1997 (and under expanded multi-producer counting in 2022, 41,807 Black-alone producers, or 46,738 alone or in combination, operated 32,653 farms, 1.7%).',
    whatItDoesNotProve:
      'Operator headcounts are not deeded acreage counts. USDA changed small-farm definitions in 1974 and expanded from one principal operator per farm to up to four producers per farm starting in 2002, so 1997 and 2022 counts cannot be subtracted directly.',
    source: 'USDA Census of Agriculture (1900 to 2022) & NASS Highlights ACH22-10 (June 2024)',
    shareReceipt:
      'Claim: Black farmers owned nearly 1M farms in 1920.\nRecord: Nuanced. Black principal farm operators peaked at 925,708 in 1920 (14.4% of U.S. farms), about 75% tenants/sharecroppers (~218,612 owners). Black share still collapsed to 1.0% in 1997 (41,807 Black-alone producers on 32,653 farms in 2022).\nSource: USDA Census of Agriculture / ACH22-10 / BlackStory.',
    routeTarget: '/data?topic=Wealth',
    routeLabel: 'Open Farm & Wealth data',
  },

  // --- EDUCATION & HBCUs ---
  {
    id: 'rc-hbcu-funding-ledger',
    topic: 'education',
    verdictLane: 'nuanced',
    assumption:
      'One president "gave HBCUs permanent funding for the first time" vs. another "gave HBCUs far more than anyone before."',
    verdict:
      'Both viral claims merge separate streams: George W. Bush created the $85M/yr mandatory stream (2007 CCRAA), Obama extended it 10 years (2010 SAFRA), Trump made it permanent (2019 FUTURE Act) and signed $562M CARES, $863M CRRSAA (a)(2), plus a $1.6B Dec. 2020 loan discharge, and Biden raised Title III Part B to $396.0M and signed $2.7B in combined ARP relief.',
    detail:
      'Audited U.S. Dept. of Education tables (FY2016 to FY2024) separate recurring Title III Part B discretionary grants ($244.7M FY16 to FY17, $279.6M FY18, $282.4M FY19, $324.8M FY20, $337.6M FY21 enacted Dec. 2020, $362.8M FY22, $396.0M FY23 to FY24) and the $85M/yr Part F mandatory stream from one-time pandemic HEERF allocations (CARES $562M and CRRSAA $863M reflect Sec. (a)(2) HBCU set-asides only, whereas ARP $2.7B reflects combined (a)(1)+(a)(2)) and the FY21 Capital Financing loan discharge executed under Biden.',
    whatItDoesNotProve:
      'Congress appropriates federal funds while presidents sign bills and agencies execute them. One-time COVID relief and loan discharges must never be stacked onto annual recurring baselines as if they repeat every year.',
    source:
      'U.S. Dept. of Education Budget Tables (84.031B / 84.425J) · P.L. 110-84, P.L. 111-152, P.L. 116-91, P.L. 116-260, P.L. 117-2',
    shareReceipt:
      'Claim: Who actually funded HBCUs (Bush vs. Obama vs. Trump vs. Biden)?\nRecord: Separate streams. Bush created $85M/yr mandatory HBCU funds (2007 CCRAA); Obama extended them 10 yrs (2010 SAFRA). Trump made $85M/yr permanent (2019 FUTURE Act), raised Title III Part B ($244.7M to $324.8M), and signed $562M CARES, $863M CRRSAA (a)(2), plus Dec. 2020 $1.6B debt discharge. Biden raised Title III Part B to $396.0M, executed the $1.6B discharge, and signed $2.7B combined ARP relief.\nSource: U.S. Dept. of Education Budget Tables / BlackStory.',
    routeTarget: '/presidents',
    routeLabel: 'Open Presidential ledger',
  },
  {
    id: 'rc-hbcu-degree-share',
    topic: 'education',
    verdictLane: 'contradicted',
    assumption: 'After desegregation, HBCUs became marginal to Black college degree attainment.',
    verdict:
      'Just 99 HBCUs enroll 9% of all Black college students yet conferred 13% of all bachelor’s degrees and 10% of all doctoral degrees earned by Black students nationwide in 2021 to 2022.',
    detail:
      'NCES IPEDS Fast Facts (667) documents 99 HBCUs across 19 states, D.C., and the U.S. Virgin Islands (50 public, 49 private nonprofit), enrolling 289,000 students in 2022 (219,000 Black students; 24% non-Black enrollment). In 2021 to 2022, HBCUs conferred 48,800 total degrees (74% to Black students), down in share from 35% of Black bachelor’s degrees in 1976 to 1977 because overall Black college enrollment more than doubled.',
    whatItDoesNotProve:
      'Falling HBCU share of total Black degrees since 1976 reflects expansion of overall Black enrollment across all U.S. colleges rather than a collapse in HBCU graduation output (HBCU enrollment rose 47% from 1976 to 2010 before easing 11% through 2022).',
    source: 'NCES Fast Facts: Historically Black Colleges and Universities (ID 667, IPEDS 2021-22)',
    shareReceipt:
      'Claim: HBCUs play a tiny role in Black degrees today.\nRecord: Contradicted. Just 99 HBCUs enroll 9% of Black college students yet awarded 13% of Black bachelor’s degrees and 10% of Black doctoral degrees in 2021-22 (48,800 degrees total).\nSource: NCES IPEDS Fast Facts (667) / BlackStory.',
    routeTarget: '/presidents',
    routeLabel: 'Inspect HBCU & Presidents',
  },
  {
    id: 'rc-education-nces',
    topic: 'education',
    verdictLane: 'contradicted',
    assumption: 'High school completion gaps barely moved after legal school segregation ended.',
    verdict:
      'Black adult (25+) high school completion jumped from 7.7% in 1940 to 91.3% in 2023, shrinking the gap with White adults from 18.4 to 4.2 percentage points.',
    detail:
      'Recorded in primary NCES Digest of Education Statistics Table 104.10 (Decennial Census and CPS). Over the same span, four-year college attainment among Black adults rose more than twentyfold from 1.3% to 29.0%, though a 13.3-point bachelor’s gap remains.',
    whatItDoesNotProve:
      'Credential completion does not measure per-pupil school funding parity, curriculum access, or equal earnings and wealth returns to the same degree.',
    source: 'NCES Digest of Education Statistics Table 104.10 (1940 to 2023)',
    shareReceipt:
      'Claim: High school completion gaps barely moved after segregation ended.\nRecord: Contradicted. Black adult (25+) high school completion rose from 7.7% in 1940 to 91.3% in 2023, narrowing the gap with White adults from 18.4 to 4.2 points.\nSource: NCES Digest Table 104.10 / BlackStory.',
    routeTarget: '/data',
    routeLabel: 'Inspect Education data',
  },
  {
    id: 'rc-banned-books-classics',
    topic: 'education',
    verdictLane: 'contradicted',
    assumption: 'Only obscure or newly published titles are targeted by U.S. school book bans.',
    verdict:
      'BlackStory’s cited catalog documents 77 challenged or removed books by Black authors across U.S. districts, spanning Pulitzer and Nobel classics alongside contemporary novels.',
    detail:
      'Challenged titles with documented district records include Toni Morrison’s Beloved and The Bluest Eye, Alice Walker’s The Color Purple, Ralph Ellison’s Invisible Man, Richard Wright’s Native Son, and Maya Angelou’s I Know Why the Caged Bird Sings, alongside modern works like Angie Thomas’s The Hate U Give.',
    whatItDoesNotProve:
      'Catalog totals reflect published challenge logs (such as PEN America and news records), not a centralized federal census of every local district review or temporary shelf hold.',
    source: 'BlackStory Cited Challenged Books Catalog (77 titles) / District & PEN Records',
    shareReceipt:
      'Claim: Only obscure modern books are targeted by school book bans.\nRecord: Contradicted. Cited district records include 77 challenged books by Black authors, including Beloved, The Bluest Eye, The Color Purple, Invisible Man, and I Know Why the Caged Bird Sings.\nSource: BlackStory Books Catalog / BlackStory.',
    routeTarget: '/books',
    routeLabel: 'Browse 77 challenged books',
  },

  // --- LAW & JUSTICE ---
  {
    id: 'rc-13th-clause',
    topic: 'justice',
    verdictLane: 'contradicted',
    assumption:
      'The Thirteenth Amendment ended all forms of lawful involuntary servitude in the United States.',
    verdict:
      'The constitutional text preserves an explicit exception "as a punishment for crime whereof the party shall have been duly convicted," still in force today.',
    detail:
      'Ratified Dec. 6, 1865, Section 1 abolished chattel slavery nationwide. Immediately afterward, Southern states relied on the criminal-punishment clause to enact Black Codes and convict leasing systems that leased arrested Black workers to private mines, railroads, and plantations.',
    whatItDoesNotProve:
      'Modern prison labor practices also depend on state constitutions (several states have voted to remove their own exception clauses since 2018) and statutory sentencing policy, not Section 1 alone.',
    source: 'U.S. Const. amend. XIII · National Archives Milestone Documents',
    shareReceipt:
      'Claim: The 13th Amendment banned all lawful involuntary servitude.\nRecord: Contradicted. Section 1 explicitly exempts involuntary servitude "as a punishment for crime whereof the party shall have been duly convicted," enabling post-1865 convict leasing.\nSource: U.S. Const. amend. XIII / National Archives / BlackStory.',
    routeTarget: '/law/thirteenth-amendment',
    routeLabel: 'Read Thirteenth Amendment',
  },
  {
    id: 'rc-cocaine-state-custody',
    topic: 'justice',
    verdictLane: 'contradicted',
    assumption:
      'Reforming federal crack cocaine sentencing laws changed custody for most imprisoned Black Americans.',
    verdict:
      '88.1% of imprisoned Black Americans (426,601 people in 2023) are held under state correctional authorities that federal 21 U.S.C. 841 crack reforms never reached.',
    detail:
      'The 1986 Anti-Drug Abuse Act set a 100-to-1 federal weight threshold (5g crack vs. 500g powder for a 5-year mandatory floor), narrowed to 18-to-1 by the 2010 Fair Sentencing Act and made retroactive by the 2018 First Step Act. Federal prisons held 57,542 Black prisoners (11.9%) at year-end 2023 compared with 426,601 in state prisons.',
    whatItDoesNotProve:
      'Federal sentencing policy still reshaped thousands of federal cases and influenced state legislative trends; jurisdiction counts separate legal authority rather than minimizing federal harm.',
    source: '21 U.S.C. 841 · BJS Prisoners in 2023 (Appendix Table 1) · USSC Quick Facts',
    shareReceipt:
      'Claim: Federal crack sentencing reform changed custody for most Black prisoners.\nRecord: Contradicted. 88.1% of imprisoned Black Americans (426,601 in 2023) are in state prisons untouched by federal 21 U.S.C. 841 reform (57,542 in federal prisons).\nSource: BJS Prisoners in 2023 (Appendix Table 1) / BlackStory.',
    routeTarget: '/law/anti-drug-abuse-act-1986',
    routeLabel: 'Read 1986 Anti-Drug Abuse Act',
  },
  {
    id: 'rc-state-vs-federal-offenses',
    topic: 'justice',
    verdictLane: 'nuanced',
    assumption:
      'Nonviolent drug possession arrests alone account for most people in U.S. state prisons.',
    verdict:
      'Federal prisons are heavily drug-focused (45.2% drug, 7.6% violent), but state prisons hold nearly nine in ten prisoners and are majority violent offenses (62.3% violent, 12.6% drug; 67.7% violent and 10.1% drug among Black state prisoners).',
    detail:
      'BJS Prisoners in 2023 Table 17 (state prisoners, Dec. 31, 2022) records 62.3% sentenced for violent offenses and 12.6% for drug offenses (3.6% possession, 9.0% other; among Black state prisoners: 67.7% violent, 10.1% drug, 2.4% possession). In federal prisons (Table 20, Sept. 30, 2023), 45.2% were sentenced for drug offenses and 43.5% public order (35.6% weapons among Black federal prisoners).',
    whatItDoesNotProve:
      'Offense tables count the single "most serious offense" on a stock snapshot; they do not capture shorter jail stays, prior drug convictions that triggered state habitual-offender enhancements, or the 1970s to 1990s rise in state violent-offense sentence lengths (including states that adopted Truth-in-Sentencing statutes eligible for 1994 Crime Bill Title II grants).',
    source: 'BJS Prisoners in 2023 - Statistical Tables (NCJ 310197), Tables 17 & 20',
    shareReceipt:
      'Claim: Drug arrests alone explain U.S. state prison populations.\nRecord: Nuanced. Federal prisons are 45.2% drug / 7.6% violent (2023), but state prisons hold ~88% of prisoners and are 62.3% violent / 12.6% drug (67.7% violent / 10.1% drug for Black state prisoners, 2022).\nSource: BJS Prisoners in 2023 Tables 17 & 20 / BlackStory.',
    routeTarget: '/data',
    routeLabel: 'Open Justice data',
  },
  {
    id: 'rc-jails-vs-prisons',
    topic: 'justice',
    verdictLane: 'contradicted',
    assumption: 'Prison and local jail incarceration statistics measure the same population.',
    verdict:
      'Local county and city jails are counted separately on an all-ages base (566 Black vs. 149 White per 100k in 2024, 3.8x), while state and federal prisons track sentenced adults over 1 year (1,218 vs. 231 per 100k in 2023, 5.3x).',
    detail:
      'Local jails hold people awaiting trial or serving short local sentences (BJS Jail Inmates 2024 Table 10: Black jail rates ran 3.2x to 3.8x White rates across 2015 to 2024). State and federal prisons hold sentenced adults (>1 year): about 1 in 82 Black adults in 2023 (BJS Prisoners in 2023 Table 6).',
    whatItDoesNotProve:
      'Because BJS jail rates divide by all U.S. residents (including children) while adult prison rates divide by residents aged 18+, the two published rates cannot be mechanically added together.',
    source: 'BJS Jail Inmates 2024 (NCJ 311504, Table 10) & Prisoners in 2023 (Table 6)',
    shareReceipt:
      'Claim: Jail and prison numbers measure the same population.\nRecord: Contradicted. Local jails (largely pretrial, all-ages base) held 566 Black vs. 149 White per 100k in 2024 (3.8x); state/federal prisons (sentenced adults >1 yr) held 1,218 vs. 231 per 100k in 2023 (5.3x).\nSource: BJS Jail Inmates 2024 & Prisoners in 2023 / BlackStory.',
    routeTarget: '/data',
    routeLabel: 'Compare Jail & Prison rates',
  },
  {
    id: 'rc-social-security-1935',
    topic: 'justice',
    verdictLane: 'nuanced',
    assumption:
      'The 1935 Social Security Act excluded 65% of Black workers purely because Southern lawmakers wrote a racial carve-out.',
    verdict:
      'The 65% Black exclusion rate is confirmed in SSA records (vs. 27% of White workers), but historians genuinely dispute intent: SSA archival records point to Treasury tax-collection objections on Title II, while contemporaries documented Southern racial pressure on Title I.',
    detail:
      'SSA Bulletin Vol. 70 No. 4 (Larry DeWitt, 2010, Table 1 from 1930 Census) shows agricultural and domestic carve-outs excluded 65% of Black workers (3,564,044 of 5,503,535), 27% of White workers (11,460,906 of 42,584,497, who made up 74% of all excluded workers), and 66% of other races. Congress expanded coverage to regularly employed farm and domestic workers in the 1950 Amendments.',
    whatItDoesNotProve:
      'This is a documented scholarly conflict. Scholars such as Ira Katznelson and Robert Lieberman stress Southern Democratic leverage over New Deal labor design; SSA historian Larry DeWitt documents Treasury Secretary Henry Morgenthau Jr.’s surprise tax-administration testimony on Title II. Both the disproportionate exclusion and the intent debate belong on the record.',
    source: 'Social Security Bulletin Vol. 70 No. 4 (Larry DeWitt, 2010, Table 1, ssa.gov)',
    shareReceipt:
      'Claim: The 1935 Social Security Act excluded 65% of Black workers.\nRecord: Nuanced. SSA Table 1 confirms 65% of Black workers (vs. 27% White) fell under the agricultural/domestic carve-out until 1950, while historians debate Treasury administrative feasibility (Title II) vs. Southern congressional leverage (documented on Title I).\nSource: Social Security Bulletin Vol. 70 No. 4 (2010) / BlackStory.',
    routeTarget: '/law',
    routeLabel: 'Browse Law explainers',
  },

  // --- VOTING & POWER ---
  {
    id: 'rc-vra-mississippi-surge',
    topic: 'voting',
    verdictLane: 'confirmed',
    assumption:
      'Federal enforcement under the 1965 Voting Rights Act multiplied Black voter registration in Mississippi dramatically within three years.',
    verdict:
      'Confirmed: nonwhite voting-age registration in Mississippi jumped from 6.7% (1962 to 1964) to 59.8% formula-adjusted (41.1% unadjusted) in 1966 to 1967 after passage of the 1965 Act.',
    detail:
      'The U.S. Commission on Civil Rights (Political Participation, 1968) tracked rapid gains across ten Southern states once federal examiners suspended literacy tests: Mississippi rose from 6.7% to 59.8% formula-adjusted (41.1% unadjusted), Alabama from 19.3% to 51.6%, Georgia from 27.4% to 52.6%, and Louisiana from 31.6% to 58.9%.',
    whatItDoesNotProve:
      'Pre-1965 figures used the "nonwhite" census category, 1966-67 Mississippi shares differ between unadjusted county rolls (41.1%) and USCCR formula-adjusted estimates (59.8%), and registration alone does not equal fair districting; federal preclearance stopped operating after Shelby County v. Holder in 2013.',
    source: 'U.S. Commission on Civil Rights, Political Participation (1968)',
    shareReceipt:
      'Claim: The 1965 Voting Rights Act surged Mississippi Black registration within three years.\nRecord: Confirmed. Nonwhite voting-age registration in Mississippi jumped from 6.7% (1962-64) to 59.8% formula-adjusted (41.1% unadjusted) in 1966-67 under federal VRA enforcement.\nSource: U.S. Commission on Civil Rights (1968) / BlackStory.',
    routeTarget: '/law/voting-rights-act-1965',
    routeLabel: 'Read Voting Rights Act (1965)',
  },
  {
    id: 'rc-turnout-2012',
    topic: 'voting',
    verdictLane: 'contradicted',
    assumption:
      'Black citizen voter turnout in U.S. presidential elections has always trailed White non-Hispanic turnout.',
    verdict:
      'In 2012, Black citizen turnout reached 66.2%, surpassing White non-Hispanic turnout (64.1%) in Census CPS voting records, though the gap reopened in later cycles (59.6% vs. 70.5% in 2024).',
    detail:
      'Recorded in U.S. Census Bureau CPS Table A-1 (1980 to 2020) and Nov. 2024 Table 4b. In 2008 the two rates were nearly level at 64.7% Black vs. 66.1% White non-Hispanic before Black turnout led in 2012 and trailed again by 2024 (59.6% vs. 70.5%).',
    whatItDoesNotProve:
      'CPS voting supplements rely on self-reported survey turnout, which slightly exceeds certified ballot counts across all demographic groups, and 2012 was a historic peak rather than a permanent inversion.',
    source: 'U.S. Census Bureau CPS Table A-1 (1980 to 2020) & Nov. 2024 Table 4b',
    shareReceipt:
      'Claim: Black presidential voter turnout has always trailed White turnout.\nRecord: Contradicted. In 2012, Black citizen turnout reached 66.2% vs. 64.1% for White non-Hispanic citizens (nearly tied at 64.7% vs. 66.1% in 2008), before reopening to 59.6% vs. 70.5% in 2024.\nSource: U.S. Census Bureau CPS Table A-1 & Nov. 2024 Table 4b / BlackStory.',
    routeTarget: '/data',
    routeLabel: 'Inspect Voting data',
  },
  {
    id: 'rc-reconstruction-congress',
    topic: 'voting',
    verdictLane: 'contradicted',
    assumption: 'Black Americans did not serve in the U.S. Congress until the Civil Rights era.',
    verdict:
      'Voters elected Black members to Congress by 1870, peaking at 8 seats in the 44th Congress (1875) before disfranchisement drove representation to zero for 28 straight years (1901 to 1929).',
    detail:
      'The Office of the Historian of the U.S. House tracks every Black member since the 41st Congress (1869 to 1871): 8 members in 1875 to 1877 (7 House, 1 Senate), zero from the 57th through 70th Congresses (1901 to 1929) after Jim Crow state constitutions, 1 seat from 1929 to 1945 (Oscar De Priest and successors in Chicago), and 71 members (66 House, 5 Senate) in the 119th Congress (2025 to 2027).',
    whatItDoesNotProve:
      'House Historian totals include non-voting delegates and partial-term service per Congress, so Congress counts are not identical to voting-member snapshots on a single date.',
    source: 'Office of the Historian, U.S. House of Representatives (1869 to 2025)',
    shareReceipt:
      'Claim: Black Americans did not serve in Congress until the Civil Rights era.\nRecord: Contradicted. Reconstruction voters elected 8 Black members by the 44th Congress (1875); Jim Crow disfranchisement erased all seats for 28 years (1901-1929) before representation grew to 71 in the 119th Congress (2025).\nSource: U.S. House Office of the Historian / BlackStory.',
    routeTarget: '/data',
    routeLabel: 'Inspect Congress timeline',
  },
  {
    id: 'rc-shelby-county',
    topic: 'voting',
    verdictLane: 'nuanced',
    assumption: 'Shelby County v. Holder (2013) repealed the entire Voting Rights Act.',
    verdict:
      'The Supreme Court did not strike down Section 2 of the VRA. It struck down Section 4(b)’s coverage formula, which rendered Section 5 federal preclearance inoperable until Congress writes a new formula.',
    detail:
      'In Shelby County v. Holder, 570 U.S. 529 (2013), the Court stated it issued "no holding on Section 5 itself," yet without an active coverage formula no state or county must seek advance federal approval before changing voting rules. Voters and DOJ now rely on after-the-fact litigation under Section 2.',
    whatItDoesNotProve:
      'Distinguishing statutory repeal from invalidating an enforcement formula clarifies what law remains on the books; post-2013 turnout shifts reflect candidate enthusiasm, demographics, and state laws together.',
    source: 'Shelby County v. Holder, 570 U.S. 529 (2013) · Library of Congress U.S. Reports',
    shareReceipt:
      'Claim: Shelby County v. Holder repealed the Voting Rights Act.\nRecord: Nuanced. The Court kept Section 2 intact but struck down Section 4(b)’s coverage formula, disabling Section 5 federal preclearance unless Congress enacts a new formula.\nSource: 570 U.S. 529 (2013) / BlackStory.',
    routeTarget: '/law/shelby-county-v-holder',
    routeLabel: 'Read Shelby County explainer',
  },

  // --- HEALTH ---
  {
    id: 'rc-maternal-mortality-modern',
    topic: 'health',
    verdictLane: 'contradicted',
    assumption: 'Maternal mortality disparities are a historical problem modern hospitals solved.',
    verdict:
      'Across 2018 to 2023, Black non-Hispanic mothers died at 2.5x to 3.5x the White non-Hispanic rate every year, reaching 50.3 vs. 14.5 deaths per 100,000 live births in 2023.',
    detail:
      'CDC/NCHS Health E-Stats (NVSS) reports Black maternal mortality rates of 37.3 (2018), 44.0 (2019), 55.3 (2020), 69.9 during COVID-19 (2021), 49.5 (2022), and 50.3 (2023), compared with 14.5 for White non-Hispanic mothers in 2023. Infant mortality fell more than 90% since 1915 (195.2 to 10.5 per 1,000 in 2024), yet Black infants still die at 2.3x the White rate (4.6).',
    whatItDoesNotProve:
      'NCHS restarted the national maternal mortality series in 2018 after all states adopted the 2003 death-certificate pregnancy checkbox, which raised recorded rates relative to pre-2018 counts and is not strictly comparable to earlier decades.',
    source:
      'CDC/NCHS Health E-Stats: Maternal Mortality Rates (2018-2023) & Infant Mortality (2024)',
    shareReceipt:
      'Claim: Modern hospitals solved racial maternal mortality gaps.\nRecord: Contradicted. In 2023, Black non-Hispanic maternal mortality stood at 50.3 vs. 14.5 per 100,000 live births for White mothers (3.5x); Black infant mortality stood at 10.5 vs. 4.6 per 1,000 in 2024 (2.3x).\nSource: CDC/NCHS Health E-Stats / BlackStory.',
    routeTarget: '/data',
    routeLabel: 'Open Health series',
  },
  {
    id: 'rc-maternal-education-pmss',
    topic: 'health',
    verdictLane: 'contradicted',
    assumption:
      'Higher Black maternal mortality is simply explained by differences in education or schooling.',
    verdict:
      'CDC PMSS surveillance (2007 to 2016) found college-educated Black mothers had a pregnancy-related mortality ratio of 40.2 per 100,000 births, 5.2x college-educated White mothers (7.8) and higher than White mothers without a high school diploma (25.0).',
    detail:
      'In CDC MMWR Vol. 68 No. 35 (Sept. 6, 2019, Table 1), non-Hispanic Black pregnancy-related mortality exceeded non-Hispanic White rates at every educational tier: less than high school (45.6 vs. 25.0, 1.8x), high school (59.1 vs. 25.2, 2.3x), some college (41.0 vs. 11.7, 3.5x), and college graduate or higher (40.2 vs. 7.8, 5.2x).',
    whatItDoesNotProve:
      'PMSS measures pregnancy-related deaths up to one year after pregnancy (distinct from NVSS 42-day maternal deaths) and 687 deaths with unknown education were excluded. Education is a proxy, not direct income or hospital-quality measurement.',
    source: 'CDC MMWR Vol. 68 No. 35 (Sept. 6, 2019, Table 1, PMSS 2007-2016)',
    shareReceipt:
      'Claim: Maternal mortality gaps are just about education.\nRecord: Contradicted. CDC PMSS (2007-2016, Table 1) found college-educated Black mothers died at 40.2 per 100k live births vs. 7.8 for college-educated White mothers (5.2x) and 25.0 for White mothers without a high school diploma.\nSource: CDC MMWR 68(35) Table 1 / BlackStory.',
    routeTarget: '/data',
    routeLabel: 'Inspect Health data',
  },

  // --- MYTHS & HOAXES ---
  {
    id: 'rc-willie-lynch-hoax',
    topic: 'myths',
    verdictLane: 'unverified_myth',
    assumption:
      'The "1712 Willie Lynch Letter" is a real colonial speech delivered on the banks of the James River that coined the word "lynching."',
    verdict:
      'No 1712 colonial manuscript exists; the letter is a late-20th-century hoax filled with modern slang. The real legal blueprint in Virginia was enacted earlier in the October 1705 Virginia Slave Codes.',
    detail:
      'Historians note the text uses modern terms ("self-refueling", "reverse psychology") and attributes "lynching" to 1712, decades before Revolutionary-era magistrate Charles Lynch gave rise to "lynch law." By contrast, Virginia’s actual October 1705 "Act concerning Servants and Slaves" (Hening’s Statutes at Large, Vol. 3, pp. 447 to 463) formally codified lifelong hereditary racial bondage and separated rights of white servants from enslaved Africans.',
    whatItDoesNotProve:
      'Exposing the 1712 letter as a hoax does not deny that colonial slaveholders intentionally engineered racial and color divisions; it replaces a forged text with verifiable colonial statutes.',
    source:
      'Hening’s Statutes at Large, Vol. 3, Ch. XLIX (Oct. 1705, pp. 447-463) · Encyclopedia Virginia',
    shareReceipt:
      'Claim: The 1712 Willie Lynch Letter is an authentic colonial speech.\nRecord: Unverified hoax (late-20th-century fabrication with anachronistic terms). Real colonial statutes like Virginia’s October 1705 Slave Codes (Hening’s Statutes Vol. 3, pp. 447-463) actually codified racial slavery.\nSource: Hening’s Statutes at Large (1705) / Encyclopedia Virginia / BlackStory.',
    routeTarget: '/law/thirteenth-amendment',
    routeLabel: 'Read constitutional history',
  },
  {
    id: 'rc-black-fathers-data',
    topic: 'myths',
    verdictLane: 'nuanced',
    assumption: 'Black fathers are largely absent or uninvolved in raising their children.',
    verdict:
      'Household structure and active parenting are two different measures: 50.1% of Black-alone children lived with a father in 2023 (Census CH-3), and CDC/NCHS survey data found Black coresidential fathers led or matched other groups on daily meals, bathing, and homework.',
    detail:
      'U.S. Census Table CH-3 (2023, Black alone) records 11.23M children under 18: 5.01M (44.6%) with two parents, 623k (5.5%) father-only, and 4.96M (44.2%) mother-only (down from 67.0% two-parent among Nonwhite children in 1960). In CDC/NCHS NHSR-71 (NSFG 2006 to 2010), 70% of coresidential Black fathers bathed or dressed kids under 5 daily (vs. 60% White, 45% Hispanic) and 41% helped older kids with homework daily (vs. 28% White).',
    whatItDoesNotProve:
      'NHSR-71 reflects self-reported 2006 to 2010 NSFG data for men aged 15 to 44, where a larger share of Black men also lived apart from a child (23.8% vs. 8.2% White) and coresidential White fathers were less likely to report zero reading in 4 weeks (8.4% vs. 19% Black). Both household gaps and active daily engagement belong together.',
    source: 'CDC/NCHS NHSR No. 71 (2013, NSFG 2006-2010) · U.S. Census Table CH-3 (1960-2023)',
    shareReceipt:
      'Claim: Black fathers are mostly absent or uninvolved.\nRecord: Nuanced. Census Table CH-3 (2023) shows 50.1% of Black-alone children live with a father (44.6% two-parent, 5.5% father-only). CDC/NCHS NHSR-71 (2006-2010) found coresidential Black fathers led on daily bathing/dressing (70% vs. 60% White) and homework help (41% vs. 28% White).\nSource: U.S. Census Table CH-3 & CDC/NCHS NHSR-71 / BlackStory.',
    routeTarget: '/data',
    routeLabel: 'Open Population data',
  },
  {
    id: 'rc-rosa-parks-dunbar',
    topic: 'myths',
    verdictLane: 'contradicted',
    assumption:
      'Rosa Parks acted spontaneously because her feet hurt, and Washington’s Dunbar High School was founded in 1916.',
    verdict:
      'Both are compressed retellings: Parks was Montgomery NAACP secretary trained at Highlander Folk School before Dec. 1, 1955, and Dunbar traces to 1870 in a church basement before its 1916 renaming.',
    detail:
      'Parks had served for years as secretary of the Montgomery NAACP investigating civil rights abuses before refusing her seat on Dec. 1, 1955. Dunbar opened in 1870 as the Preparatory High School for Colored Youth in Fifteenth Street Presbyterian’s basement, became M Street High School in 1891, and took Paul Laurence Dunbar’s name with a new building in 1916.',
    whatItDoesNotProve:
      'Correcting a popular shorthand does not diminish Parks’s courage on Dec. 1, 1955 or the landmark importance of Dunbar’s 1916 building; it keeps organizing history and founding dates accurate.',
    source: 'BlackStory Verified Fact & Entity Records / D.C. Inventory of Historic Sites',
    shareReceipt:
      'Claim: Rosa Parks acted spontaneously and Dunbar High School was founded in 1916.\nRecord: Contradicted. Parks was Montgomery NAACP secretary trained at Highlander Folk School; Dunbar began in 1870 (Preparatory High School for Colored Youth -> M Street 1891 -> renamed Dunbar 1916).\nSource: BlackStory Archive.',
    routeTarget: '/entity/ent_dunbar_school_001',
    routeLabel: 'Open Dunbar record',
  },
  {
    id: 'rc-inventor-patent-scope',
    topic: 'myths',
    verdictLane: 'nuanced',
    assumption:
      'Henry T. Sampson invented the cell phone, and Garrett A. Morgan invented the first traffic light.',
    verdict:
      'Both patents are landmark achievements, but viral memes overstate their scope: Sampson and George H. Miley patented a gamma-electric radiation cell (1971), not a cell phone, and Morgan patented a three-position hand-operated traffic signal (1923), not the first traffic light.',
    detail:
      'USPTO Patent 3,591,860 (July 6, 1971) granted Henry T. Sampson and George H. Miley a "Gamma-electric cell" converting gamma radiation directly to electricity. USPTO Patent 1,475,024 (Nov. 20, 1923) granted Garrett A. Morgan a hand-operated traffic signal adding an intermediate warning position between stop and go.',
    whatItDoesNotProve:
      'Sticking strictly to what the patent grant specifies protects Black inventors’ real scientific and engineering breakthroughs from easy debunking in public debate.',
    source: 'USPTO Patents US3591860A (1971) & US1475024A (1923) · BlackStory Archive',
    shareReceipt:
      'Claim: Henry Sampson invented the cell phone and Garrett Morgan invented the traffic light.\nRecord: Nuanced. Sampson & George H. Miley patented the Gamma-Electric Cell (US 3,591,860, 1971, nuclear radiation to electricity). Morgan patented a 3-position warning traffic signal (US 1,475,024, 1923).\nSource: USPTO / BlackStory Archive.',
    routeTarget: '/entity/inv_sampson_miley_gamma_cell',
    routeLabel: 'Inspect patent record',
  },
];

export const DISCUSSION_BRIEFS: readonly DiscussionBrief[] = [
  // --- WEALTH & BUSINESS ---
  {
    id: 'brief-income-vs-wealth',
    topic: 'wealth',
    tag: 'WEALTH & ASSETS',
    icon: 'wealth',
    title: 'Why Income Alone Does Not Explain a 9.1x Wealth Gap',
    readTime: '2 min brief',
    leadStat: '11c vs 62c',
    leadStatLabel:
      'Black median net worth per White dollar ($36,420 vs. $332,120) compared with median household income ($59,980 vs. $96,710) in 2025',
    statSource: 'Federal Reserve SCF (2025) · U.S. Census Table H-5 (2025) & ABS (2024)',
    points: [
      'Annual income measures one year’s cash flow (62 cents on the dollar in 2025), while wealth compounds home equity, business equity, retirement accounts, and family transfers across generations (11 cents on the dollar).',
      'Federal Reserve SCF Table 2 (2019) shows 29.9% of White families received an inheritance or substantial gift vs. 10.1% of Black families, and 71.9% vs. 40.9% could access $3,000 from family or friends.',
      'In 2024 Census ABS and NES-D tables, Black-owned firms made up 13.0% of all U.S. firms (4.92M) but just 3.7% of employer firms (220,127), with average employer receipts roughly one-third the White-owned average ($1.30M vs. $3.93M).',
    ],
    wherePeopleTalkPastEachOther:
      'One side points to real wage and education gains while the other points to net worth ratios. Because wealth starts from prior generations’ property and equity, narrower income gaps can coexist with a stalled 6x to 9x wealth gap for decades.',
    questions: [
      'What changes when community discussions replace the unverified "6-hour dollar" claim with real 2024 Census employer-firm and credit data?',
      'Which asset channel (homeownership, business scale, or retirement plans) has the biggest lever in your city?',
    ],
    relatedDataRoute: '/data',
    relatedRoute: '/stories/the-gap-that-never-closed',
    relatedRouteLabel: 'Read Wealth Gap chapter',
  },
  {
    id: 'brief-black-business',
    topic: 'wealth',
    tag: 'BUSINESS & CREDIT',
    icon: 'work',
    title: 'Black Entrepreneurship: Beyond the "6-Hour Dollar" Myth',
    readTime: '2 min brief',
    leadStat: '4.92M firms',
    leadStatLabel:
      'Black-owned U.S. businesses in 2024 ($425.4B revenue): 4.70M solo nonemployers and 220,127 employer firms employing 1.98M workers',
    statSource: 'U.S. Census Bureau 2024 ABS & NES-D (AB00MYCSA01C / AB00MYNESD01C)',
    points: [
      'No federal agency measures how many hours a dollar circulates inside a racial group; the viral "6 hours" claim traces to a 1996 personal-finance book citing an unlocated study.',
      'Primary 2024 Census tables document 4,915,127 Black-owned firms (13.0% of all 37.95M U.S. firms) generating $425.4B in receipts, including 220,127 employer firms ($287.1B revenue, $82.5B annual payroll, 1,984,670 employees).',
      'Scale and credit access show the real structural gap: 95.5% of Black-owned businesses are solo nonemployers (vs. 83.2% of White-owned firms), Black employer firms average $1.30M in revenue vs. $3.93M for White employer firms, and Federal Reserve SBCS reports consistently document higher financing denial rates for Black applicants.',
    ],
    wherePeopleTalkPastEachOther:
      'Repeating an unverified velocity stat invites people to dismiss real business capital gaps altogether. Swapping the myth for exact 2024 Census employer-firm counts and Federal Reserve credit data keeps the focus on scale, procurement, and lending access.',
    questions: [
      'Why is the jump from solo nonemployer business to first paid employee such a critical bottleneck in Black entrepreneurship?',
      'How do community development banks and credit unions bridge small-business credit gaps documented by the Federal Reserve?',
    ],
    relatedRoute: '/stories/the-gap-that-never-closed',
    relatedRouteLabel: 'Read Wealth Gap chapter',
  },
  {
    id: 'brief-poverty-work',
    topic: 'wealth',
    tag: 'POVERTY & WORKPLACE LAW',
    icon: 'work',
    title: 'Poverty Fell From 55.1% to 17.3%, Yet a 2.3x Gap Remains',
    readTime: '2 min brief',
    leadStat: '55.1% to 17.3%',
    leadStatLabel:
      'Black official poverty rate from 1959 to 2025 vs. 7.5% for White non-Hispanic Americans in 2025 (2.3x ratio)',
    statSource: 'U.S. Census Bureau CPS Table 2 (1959 to 2025) · Civil Rights Act of 1964',
    points: [
      'In 1959, more than half of Black Americans (55.1%) lived below the official federal poverty threshold. Following the 1964 Civil Rights Act (Title VII workplace protections) and economic growth, Black poverty fell to 32.2% by 1969 and reached a historic low of 17.1% in 2022 (17.3% in 2025).',
      'Even after cutting poverty by more than two-thirds, Black Americans remained 2.3 times as likely to live below the poverty line as White non-Hispanic Americans (7.5% in 2025, identical to 7.5% in 1973).',
      'Title VII of the 1964 Civil Rights Act created the EEOC and opened formal private-sector jobs previously closed by law and custom, yet occupational sorting and wealth buffers still shape vulnerability during downturns.',
    ],
    wherePeopleTalkPastEachOther:
      'Focusing only on the long-run drop from 55.1% to 17.3% hides that the White non-Hispanic rate has stayed near 7.5% to 10% for half a century; focusing only on the 2.3x ratio erases one of the largest poverty reductions in U.S. history.',
    questions: [
      'Why did Black poverty fall sharply in the 1960s and again from 2011 (27.6%) to 2022 (17.1%) while stalling during the 1970s and 1980s?',
      'What does the official cash poverty line miss compared with asset and housing security?',
    ],
    relatedDataRoute: '/data',
    relatedRoute: '/law/civil-rights-act-1964',
    relatedRouteLabel: 'Read Civil Rights Act (1964)',
  },

  // --- HOUSING & LAND ---
  {
    id: 'brief-wealth-housing',
    topic: 'housing',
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
    wherePeopleTalkPastEachOther:
      'Citing the 1968 Fair Housing Act as a finish line skips the 2004 to 2016 foreclosure collapse that erased two decades of Black homeownership gains and misses raw HMDA denial rates (17.1% vs. 6.8% in 2023).',
    questions: [
      'How did community banks like M&F change who could keep land during the 1920s and 1930s?',
      'What happened between 2004 and 2016 to erase a decade of Black homeownership gains?',
    ],
    relatedDataRoute: '/data',
    relatedRoute: '/data',
    relatedRouteLabel: 'Open Housing data',
  },
  {
    id: 'brief-redlining-hmda',
    topic: 'housing',
    tag: 'CREDIT & FAIR HOUSING',
    icon: 'housing',
    title: 'Redlining, Mortgage Denials & Modern Lending Gaps',
    readTime: '2 min brief',
    leadStat: '17.1% vs 6.8%',
    leadStatLabel:
      'Home-purchase mortgage denial rates for Black vs. White non-Hispanic applicants in 2023 (more than 2x every year 2018 to 2023)',
    statSource: 'CFPB HMDA Data Point Table 4A (Dec. 2024) · Fair Housing Act (1968)',
    points: [
      'Under CFPB HMDA Table 4A (closed-end first-lien single-family home purchases), Black applicants were denied at 15.3% to 18.1% every year from 2018 through 2023, compared with 6.3% to 7.9% for White non-Hispanic applicants.',
      'Even though the 1968 Fair Housing Act outlawed explicit racial redlining and the 1977 Community Reinvestment Act pushed banks to serve local neighborhoods, the 29.6-point homeownership gap in 2025 is wider than in 1960.',
      'Federal Reserve SCF data shows young White families own homes at more than double the rate of young Black families, creating decades of compounded equity advantage.',
    ],
    wherePeopleTalkPastEachOther:
      'Raw HMDA denial rates are not adjusted for credit score, debt-to-income ratio, or down payment size. One side treats raw denials as automatic proof of overt bias; the other ignores how prior wealth gaps, appraisal disparities, and credit scoring structure those exact underwriting inputs.',
    questions: [
      'Why does the homeownership gap open so early among young households before retirement age?',
      'How do down-payment assistance and non-traditional credit histories affect first-time buyer approval rates?',
    ],
    relatedDataRoute: '/data',
    relatedRoute: '/law/fair-housing-act-1968',
    relatedRouteLabel: 'Read Fair Housing Act (1968)',
  },
  {
    id: 'brief-black-farmers',
    topic: 'housing',
    tag: 'LAND & AGRICULTURE',
    icon: 'place',
    title: 'Black Land & Agriculture: From 925,708 Operators to 1%',
    readTime: '2 min brief',
    leadStat: '14.4% to 1.0%',
    leadStatLabel:
      'Black share of U.S. principal farm operators from 1920 (925,708) to 1997 (18,451); 41,807 Black-alone producers on 32,653 farms in 2022',
    statSource: 'USDA Census of Agriculture (1900 to 2022) & NASS Highlights ACH22-10',
    points: [
      'Black principal farm operators rose from 746,717 in 1900 to a peak of 925,708 in 1920 (14.4% of all 6.45M U.S. farms). Roughly three-quarters were tenants and sharecroppers, while about 218,612 were farm owners.',
      'Between 1920 and 1997, total U.S. farms fell ~70% to 1.91M through mechanization and consolidation, while Black principal operators dropped 98% to 18,451 (1.0% of U.S. farms).',
      'Starting in 2002, USDA switched from counting one principal operator per farm to up to four producers per farm, yielding 41,807 Black-alone producers (46,738 alone or in combination) operating 32,653 farms (1.7%) in 2022.',
    ],
    wherePeopleTalkPastEachOther:
      'Social media often states "Black farmers owned 1 million farms in 1920," confusing all farm operators with deeded landowners, or subtracts 2022 multi-producer counts directly from 1997 principal-operator counts across a USDA methodology break.',
    questions: [
      'Why did Black farm share fall far faster than White farm share even during nationwide agricultural mechanization?',
      'How do heirs’ property rules and federal farm-credit access shape Black land retention today?',
    ],
    relatedDataRoute: '/data',
    relatedRoute: '/data?topic=Wealth',
    relatedRouteLabel: 'Open Wealth & Land data',
  },
  {
    id: 'brief-great-migration',
    topic: 'housing',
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
    wherePeopleTalkPastEachOther:
      'People often confuse regional population share with raw population headcount, or treat 925,708 farm operators in 1920 as 925,708 deeded landowners when three-quarters were tenants and sharecroppers.',
    questions: [
      'Why can a region lose roughly two-fifths of its national share while 7 of its 11 states still grow in raw headcount?',
      'How did agricultural displacement in the South connect to northern housing segregation documented in the archive?',
    ],
    relatedDataRoute: '/data',
    relatedRoute: '/data?topic=Population',
    relatedRouteLabel: 'Open Great Migration exhibit',
  },

  // --- LAW & JUSTICE ---
  {
    id: 'brief-13th-justice',
    topic: 'justice',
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
    wherePeopleTalkPastEachOther:
      'Reading Section 1 alone misses Section 2 (Congress’s power to abolish badges and incidents of slavery, upheld in Jones v. Mayer in 1968), while ignoring the punishment clause misses how post-war convict leasing stayed technically constitutional.',
    questions: [
      'How did Section 2 of the Thirteenth Amendment still become a foundation for modern civil-rights housing law (Jones v. Mayer, 1968)?',
    ],
    relatedDataRoute: '/data',
    relatedRoute: '/law/thirteenth-amendment',
    relatedRouteLabel: 'Read Thirteenth Amendment',
  },
  {
    id: 'brief-cocaine-custody',
    topic: 'justice',
    tag: 'SENTENCING & JURISDICTION',
    icon: 'law',
    title: '21 U.S.C. 841: Crack vs. Powder & the 88% State Split',
    readTime: '2 min brief',
    leadStat: '88.1% state',
    leadStatLabel:
      '426,601 imprisoned Black Americans in state custody vs. 57,542 in federal prisons (2023)',
    statSource: '21 U.S.C. 841 · BJS Prisoners in 2023 (Tables 17, 20 & Appendix Table 1)',
    points: [
      'The Anti-Drug Abuse Act of 1986 attached a 5-year mandatory federal prison floor to 5 grams of crack (about two pennies in weight) versus 500 grams (half a kilogram) of powder cocaine.',
      'Across FY2016 to FY2025 (FY2019 not transcribed), 73.0% to 82.6% of sentenced federal crack defendants were Black; the 2010 Fair Sentencing Act narrowed 100:1 to 18:1 (28g vs. 500g) and the 2018 First Step Act made relief retroactive.',
      'Federal prisons hold 11.9% of imprisoned Black Americans (and are 45.2% drug offenses overall), while state prisons hold 88.1% and are 62.3% violent offenses overall (67.7% violent, 10.1% drug among Black state prisoners).',
    ],
    wherePeopleTalkPastEachOther:
      'Debates routinely treat federal drug statutes as the entire U.S. prison system, ignoring the 88.1% state custody share and the stark difference between federal offense mix (45.2% drug) and state offense mix (62.3% violent, 12.6% drug).',
    questions: [
      'Why do federal average crack and powder sentences look close after 2014 when the statutory weight threshold still runs 18 to 1?',
      'What changes when sentencing analysis separates federal drug dockets from state prison jurisdiction?',
    ],
    relatedDataRoute: '/data',
    relatedRoute: '/law/anti-drug-abuse-act-1986',
    relatedRouteLabel: 'Read 1986 Anti-Drug Abuse Act',
  },
  {
    id: 'brief-jails-prisons-offenses',
    topic: 'justice',
    tag: 'CRIMINAL JUSTICE',
    icon: 'justice',
    title: 'Jails vs. Prisons & State vs. Federal Offenses',
    readTime: '2 min brief',
    leadStat: '67.7% violent',
    leadStatLabel:
      'Share of Black sentenced state prisoners serving for a violent most-serious offense (2022), vs. 10.1% drug; federal prisons run 39.7% drug and 35.6% weapons',
    statSource: 'BJS Prisoners in 2023 (Tables 6, 17, 20) & Jail Inmates 2024 (Table 10)',
    points: [
      'County and city jails are separate from prisons: jails hold mostly people awaiting trial or serving short local sentences (566 Black vs. 149 White per 100k all-ages residents in 2024, a 3.8x ratio), whereas prisons hold sentenced adults (>1 year: 1,218 vs. 231 per 100k adults in 2023, 5.3x).',
      'State prisons hold nearly nine in ten prisoners and are majority violent offenses (62.3% overall, 67.7% Black, 54.0% White in 2022), while drug offenses account for 12.6% overall (10.1% Black, only 2.4% simple possession).',
      'Federal prisons look completely different: 45.2% drug offenses and 43.5% public order (including 35.6% weapons among Black federal prisoners) with only 7.6% violent offenses overall in 2023.',
    ],
    wherePeopleTalkPastEachOther:
      'One side argues releasing nonviolent drug offenders would empty U.S. prisons (true mainly of federal prisons, not state prisons); the other uses single-day stock snapshots to overlook pretrial jail churn, plea-bargained enhancements, and decades of longer state sentencing.',
    questions: [
      'Why do local county prosecutors and state legislatures matter far more to prison populations than federal drug statutes alone?',
      'How does separating pretrial detention in local jails from post-conviction prison sentences change reform priorities?',
    ],
    relatedDataRoute: '/data',
    relatedRoute: '/data',
    relatedRouteLabel: 'Inspect Justice series',
  },
  {
    id: 'brief-social-security-1935',
    topic: 'justice',
    tag: 'NEW DEAL & LABOR',
    icon: 'law',
    title: 'The 1935 Social Security Act: Exclusion & Historian Debate',
    readTime: '2 min brief',
    leadStat: '65% excluded',
    leadStatLabel:
      'Share of the Black workforce in agricultural and domestic jobs excluded from original 1935 coverage (vs. 27% of White workers), until the 1950 Amendments',
    statSource: 'Social Security Bulletin Vol. 70 No. 4 (Larry DeWitt, 2010, Table 1, ssa.gov)',
    points: [
      'Using 1930 Census occupational counts, SSA Bulletin Table 1 shows the agricultural and domestic carve-out excluded 65% of Black workers (3,564,044 of 5,503,535), 27% of White workers (11,460,906 of 42,584,497, who made up 74% of all excluded workers), and 66% of other races.',
      'Even after Congress brought regular farm and domestic workers into Social Security in the 1950 Amendments, fifteen years of missed payroll credits depressed early Black retirement benefits.',
      'Primary records preserve a genuine historian dispute over motive: scholars like Ira Katznelson emphasize Southern Democratic leverage over New Deal labor design, whereas SSA historian Larry DeWitt documents Treasury Secretary Henry Morgenthau Jr.’s surprise tax-collection testimony driving the Title II exclusion while contemporaries noted Southern racial pressure on Title I old-age assistance.',
    ],
    wherePeopleTalkPastEachOther:
      'Debates often collapse disparate impact and legislative intent into a single claim. Holding both the verified 65% vs. 27% exclusion table and the documented historical conflict over Title I vs. Title II keeps the record honest.',
    questions: [
      'How can a statute with race-neutral occupational text still produce a 65% vs. 27% racial coverage gap?',
      'Why does keeping documented scholarly disagreements visible make historical arguments more trustworthy?',
    ],
    relatedRoute: '/law',
    relatedRouteLabel: 'Browse Law explainers',
  },

  // --- EDUCATION & HBCUs ---
  {
    id: 'brief-hbcu-ledger',
    topic: 'education',
    tag: 'EDUCATION & FISCAL RECORD',
    icon: 'school',
    title: 'Who Actually Funded HBCUs? Reading the Federal Ledger',
    readTime: '2 min brief',
    leadStat: '$396.0M',
    leadStatLabel:
      'FY 2023-24 recurring Title III Part B baseline (up from $244.7M in FY 2016-17 and $279.6M in FY 2018), separate from $85M/yr permanent mandatory funds and one-time COVID relief',
    statSource: 'U.S. Dept. of Education Budget Tables (84.031B / 84.425J) & P.L. 110-84 / 116-91',
    points: [
      'George W. Bush created the original $85M/yr mandatory HBCU stream in the 2007 College Cost Reduction and Access Act (P.L. 110-84); Obama extended it 10 years in the 2010 SAFRA Act (P.L. 111-152) alongside FY16 Title III Part B funding of $244.7M.',
      'Trump signed the 2019 FUTURE Act (P.L. 116-91) making that $85M/yr mandatory stream permanent, raised recurring Title III Part B from $244.7M to $279.6M (FY18) and $324.8M (FY20, plus $337.6M enacted Dec. 2020), and signed $562M in CARES HEERF I (a)(2), $863M in Dec. 2020 CRRSAA HEERF II (a)(2), plus a $1.6B HBCU Capital Financing debt discharge.',
      'Biden raised recurring Title III Part B further to $362.8M (FY22) and $396.0M (FY23-24), executed the $1.6B debt discharge in 2021, and signed $2.7B in one-time combined (a)(1)+(a)(2) American Rescue Plan HEERF III relief.',
      'NCES IPEDS (2021-22) shows those 99 HBCUs enroll 9% of Black college students yet award 13% of all Black bachelor’s degrees and 10% of Black doctoral degrees.',
    ],
    wherePeopleTalkPastEachOther:
      'Partisan talking points either credit permanent $85M/yr reauthorization as brand-new money or mix Sec. (a)(2) set-asides ($562M CARES, $863M CRRSAA), combined ARP relief ($2.7B), and loan cancellation onto recurring annual budgets. Congress appropriates; presidents sign and agencies execute.',
    questions: [
      'Why does separating recurring Title III baselines from one-time emergency grants change how every administration’s record looks?',
      'How should federal matching shortfalls at 1890 land-grant HBCUs enter the same conversation?',
    ],
    relatedRoute: '/presidents',
    relatedRouteLabel: 'Open Presidential ledger',
  },
  {
    id: 'brief-education-brown-sffa',
    topic: 'education',
    tag: 'EDUCATION & COURTS',
    icon: 'school',
    title: 'From Brown (1954) to SFFA (2023): Attainment vs. Access',
    readTime: '2 min brief',
    leadStat: '91.3% HS / 29% BA',
    leadStatLabel:
      'Black adult (25+) high school and bachelor’s completion in 2023 (up from 7.7% and 1.3% in 1940); 13.3-pt bachelor’s gap remains',
    statSource: 'NCES Digest Table 104.10 · Brown (347 U.S. 483) · SFFA (600 U.S. 181)',
    points: [
      'In Brown v. Board of Education (1954), a unanimous Supreme Court ruled "separate educational facilities are inherently unequal." Over the decades that followed, Black adult high school completion rose from 21.7% (1960) to 91.3% (2023), cutting the gap with White adults from 21.5 points to 4.2 points.',
      'Black four-year college attainment climbed from 3.5% in 1960 to 29.0% in 2023, yet White attainment rose to 42.3%, keeping a 13.3-point degree gap.',
      'In June 2023, Students for Fair Admissions v. Harvard (600 U.S. 181) ended race-conscious admissions at Harvard (under Title VI) and UNC (under the Fourteenth Amendment), sharpening focus on K-12 funding, HBCU capacity, and socioeconomic admissions pathways.',
    ],
    wherePeopleTalkPastEachOther:
      'Debates over selective college admissions often obscure where the largest pipeline bottleneck sits: 99 HBCUs enroll 9% of Black college students yet award 13% of Black bachelor’s degrees, while K-12 property-tax funding disparities still shape college readiness before applications begin.',
    questions: [
      'Why did the high school completion gap narrow to 4.2 points while the bachelor’s degree gap stayed above 13 points?',
      'How do HBCUs and regional public universities change access after SFFA v. Harvard?',
    ],
    relatedDataRoute: '/data',
    relatedRoute: '/law/brown-v-board-of-education',
    relatedRouteLabel: 'Read Brown v. Board explainer',
  },
  {
    id: 'brief-banned-books',
    topic: 'education',
    tag: 'LITERATURE & SCHOOLS',
    icon: 'books',
    title: 'Challenged & Banned Books: From Classics to Classrooms',
    readTime: '2 min brief',
    leadStat: '77 cited titles',
    leadStatLabel:
      'Documented challenged or removed books by Black authors in BlackStory’s catalog, spanning Nobel and Pulitzer classics alongside modern YA',
    statSource: 'BlackStory Cited Challenged Books Catalog / District & PEN Records',
    points: [
      'District challenge records show bans are not limited to obscure or recent titles: Toni Morrison’s Beloved and The Bluest Eye, Alice Walker’s The Color Purple, Ralph Ellison’s Invisible Man, Richard Wright’s Native Son, and Maya Angelou’s I Know Why the Caged Bird Sings all appear on documented challenge lists.',
      'Modern young-adult titles dealing with policing, race, and history (such as Angie Thomas’s The Hate U Give and Ibram X. Kendi & Jason Reynolds’s Stamped) face parallel district removals.',
      'Tracking individual titles alongside their district citations distinguishes documented removals from viral rumors.',
    ],
    wherePeopleTalkPastEachOther:
      'Supporters of restrictions frame removals as age-appropriateness reviews while critics call every challenge a blanket ban. Inspecting which specific books were challenged, in which grade bands, and by what district process grounds the conversation in real records.',
    questions: [
      'Why do canonical Pulitzer and Nobel works like Beloved and Invisible Man keep reappearing on school challenge lists?',
      'What is the difference between a classroom syllabus choice and removing a book from a school library?',
    ],
    relatedRoute: '/books',
    relatedRouteLabel: 'Browse 77 challenged books',
  },

  // --- VOTING & POWER ---
  {
    id: 'brief-reconstruction-congress',
    topic: 'voting',
    tag: 'VOTING & REPRESENTATION',
    icon: 'voting',
    title: 'From 8 Seats to Zero for 28 Years: Congress 1869 to 2025',
    readTime: '2 min brief',
    leadStat: '28 years at 0',
    leadStatLabel:
      'Zero Black members in Congress from 1901 to 1929 after peaking at 8 during Reconstruction (44th Congress, 1875); 71 in 2025',
    statSource: 'Office of the Historian, U.S. House of Representatives (1869 to 2025)',
    points: [
      'Reconstruction voters seated Black members in both chambers by 1870, reaching 8 members in the 44th Congress (1875 to 1877).',
      'Jim Crow state disfranchisement constitutions (poll taxes, literacy tests, grandfather clauses) drove Black congressional representation to zero for fourteen consecutive Congresses from 1901 to 1929.',
      'Northern Great Migration districts returned a single seat in 1929 (Oscar De Priest, Chicago), and the 1965 Voting Rights Act opened Southern representation again, rising to 71 members in the 119th Congress (2025).',
    ],
    wherePeopleTalkPastEachOther:
      'Treating civil rights progress as a straight line erases Reconstruction’s rapid gains and the deliberate 28-year statutory rollback that followed. Similarly, debating Shelby County v. Holder (2013) requires distinguishing Section 2 (still active) from Section 5 preclearance (disabled when Section 4(b) fell).',
    questions: [
      'Why does remembering the 1901 to 1929 gap change how people evaluate voting-law debates today?',
      'How did Northern urban migration restore Black representation in Congress 36 years before the 1965 VRA?',
    ],
    relatedDataRoute: '/data',
    relatedRoute: '/law/shelby-county-v-holder',
    relatedRouteLabel: 'Read Shelby County explainer',
  },
  {
    id: 'brief-vra',
    topic: 'voting',
    tag: 'VOTING RIGHTS',
    icon: 'voting',
    title: 'What the 1965 Voting Rights Act Changed Overnight',
    readTime: '2 min brief',
    leadStat: '6.7% to 59.8%',
    leadStatLabel:
      'Registered nonwhite voting-age share in Mississippi before (1962 to 1964) and after (1966 to 1967, USCCR formula-adjusted; 41.1% unadjusted)',
    statSource: 'U.S. Commission on Civil Rights, Political Participation (1968)',
    points: [
      'Across ten Southern states tracked by the USCCR, registration surged within two years of federal enforcement: Mississippi jumped from 6.7% to 59.8% formula-adjusted (41.1% unadjusted), Alabama from 19.3% to 51.6%, and Georgia from 27.4% to 52.6%.',
      'Before 1965, organizers like Fannie Lou Hamer risked immediate eviction and job loss simply for attempting to register in Ruleville, Mississippi (August 1962).',
      'During Reconstruction, Mississippi had already sent the first two Black U.S. Senators: Hiram Revels (1870) and Blanche K. Bruce (1875 to 1881).',
    ],
    wherePeopleTalkPastEachOther:
      'The Fifteenth Amendment (1870) already banned racial voter exclusion on paper, yet lacked sustained federal enforcement once Reconstruction ended. The 1965 Act mattered because Section 5 preclearance and federal examiners stopped discriminatory changes before elections took place.',
    questions: [
      'Why is Reconstruction representation often left out when discussing 1960s voting registration?',
      'What legal mechanism allowed Mississippi registration to multiply nearly ninefold in three years?',
    ],
    relatedDataRoute: '/data',
    relatedRoute: '/law/voting-rights-act-1965',
    relatedRouteLabel: 'Read Voting Rights Act',
  },
  {
    id: 'brief-voting-post-shelby',
    topic: 'voting',
    tag: 'ELECTION LAW TODAY',
    icon: 'voting',
    title: 'Modern Voting Rules After Shelby County (2013 to Present)',
    readTime: '2 min brief',
    leadStat: 'Sec. 4(b) struck',
    leadStatLabel:
      'Shelby County (570 U.S. 529) disabled Section 5 advance federal review while leaving Section 2 lawsuits intact; state codes like Georgia S.B. 202 reshaped mail and drop-box rules',
    statSource: 'Shelby County v. Holder (570 U.S. 529, 2013) · Georgia S.B. 202 (2021)',
    points: [
      'In Shelby County v. Holder (2013), the Supreme Court struck down the VRA’s Section 4(b) coverage formula as outdated, ending Section 5 advance federal preclearance without formally repealing Section 2.',
      'States subsequently passed major election-code rewrites without federal pre-review. For example, Georgia S.B. 202 (2021) replaced absentee signature matching with ID-number checks, capped drop boxes to at most one per 100,000 active voters inside advance-voting sites, and expanded state oversight of county boards.',
      'At the same time, Census CPS Table A-1 shows Black citizen presidential turnout reached 66.2% in 2012 (exceeding White turnout at 64.1%) and fluctuates with mobilization, candidate races, and registration access.',
    ],
    wherePeopleTalkPastEachOther:
      'One side argues any election-code change is "Jim Crow 2.0" even when overall turnout stays high in contested cycles; the other points to high aggregate turnout to dismiss real administrative burdens and the loss of preventive federal review.',
    questions: [
      'What is the practical difference between stopping a discriminatory rule before an election (Section 5) and challenging it in court years later (Section 2)?',
      'Which specific provisions in state voting laws (hours, ID rules, drop boxes, registration deadlines) matter most in your county?',
    ],
    relatedRoute: '/law/georgia-sb202-2021',
    relatedRouteLabel: 'Read Georgia S.B. 202 explainer',
  },

  // --- HEALTH ---
  {
    id: 'brief-maternal-health',
    topic: 'health',
    tag: 'HEALTH & CARE',
    icon: 'health',
    title: 'Maternal & Infant Mortality Across Education Levels',
    readTime: '2 min brief',
    leadStat: '5.2x ratio',
    leadStatLabel:
      'College-educated Black vs. White pregnancy-related mortality (40.2 vs. 7.8 per 100k, CDC PMSS 2007-2016); overall 2024 NVSS maternal mortality stood at 44.8 vs. 14.2 (3.2x)',
    statSource: 'CDC MMWR 68(35) Table 1 (PMSS) · CDC/NCHS Health E-Stats (2018-2024, Mar. 2026)',
    points: [
      'In CDC/NCHS Health E-Stats (NVSS), Black non-Hispanic maternal mortality ran 2.5x to 3.5x White rates every year from 2018 through 2024, standing at 44.8 vs. 14.2 deaths per 100,000 live births in 2024 (3.2x, down from a 2021 peak of 69.9).',
      'CDC PMSS Table 1 (2007 to 2016) disproves the claim that schooling explains the gap: Black mothers with a college degree or higher died at 40.2 per 100,000 live births, 5.2x college-educated White mothers (7.8) and higher than White mothers without a high school diploma (25.0).',
      'Black infant mortality fell over 90% since 1915 (195.2 to 10.5 per 1,000 in 2024), yet Black infants still die at 2.3x the White rate (4.6).',
    ],
    wherePeopleTalkPastEachOther:
      'Readers often mix two distinct CDC series: NVSS maternal mortality counts deaths during pregnancy or within 42 days (restarted in 2018 with a national checkbox), while PMSS counts pregnancy-related deaths up to one full year after pregnancy. Both show persistent multi-fold racial gaps.',
    questions: [
      'Why does a college degree sharply reduce maternal mortality for White women (25.0 to 7.8) far more than for Black women (45.6 to 40.2)?',
      'What clinical practices (postpartum Medicaid extensions, hospital hemorrhage protocols, doula care) target preventable deaths?',
    ],
    relatedDataRoute: '/data',
    relatedRoute: '/data',
    relatedRouteLabel: 'Open Health series',
  },
  {
    id: 'brief-life-expectancy',
    topic: 'health',
    tag: 'LIFE & LONGEVITY',
    icon: 'health',
    title: 'A Century of Life Expectancy Gains & the COVID-19 Shock',
    readTime: '2 min brief',
    leadStat: '33.0 to 74.8 yrs',
    leadStatLabel:
      'Black life expectancy at birth from 1900 (nonwhite) to 2024 vs. White 47.6 to 78.9 years (4.1-year gap in 2024)',
    statSource: 'CDC/NCHS United States Life Tables (1900 to 2024)',
    points: [
      'In 1900, nonwhite life expectancy at birth stood at just 33.0 years vs. 47.6 for White Americans (a 14.6-year gap). Public sanitation, vaccines, antibiotics, and hospital desegregation lifted Black life expectancy to 75.5 years by 2015, shrinking the gap to 3.4 years.',
      'COVID-19 hit Black communities disproportionately hard: non-Hispanic Black life expectancy dropped 3.6 years from 74.8 (2019) to 71.2 (2021), compared with a 2.1-year drop for White non-Hispanic Americans (78.8 to 76.7), widening the gap back to 5.5 years.',
      'By 2024, Black life expectancy recovered to its pre-pandemic 74.8 years (vs. 78.9 White, a 4.1-year gap).',
    ],
    wherePeopleTalkPastEachOther:
      'Pre-1970 NCHS life tables report "nonwhite" rather than Black alone, and 2018+ switched to non-Hispanic single-race definitions. Reading the full century shows both extraordinary progress and how quickly shocks widen underlying vulnerability.',
    questions: [
      'Which public health shifts closed 11 years of the life-expectancy gap between 1900 and 2015?',
      'Why did COVID-19 erase more than twice as many years of life expectancy in Black communities as in White communities during 2020 (3.3 vs. 1.4 years)?',
    ],
    relatedDataRoute: '/data',
    relatedRoute: '/data',
    relatedRouteLabel: 'Inspect Life Expectancy data',
  },

  // --- MYTHS & HISTORY ---
  {
    id: 'brief-two-trajectories',
    topic: 'myths',
    tag: 'NATIONAL OVERVIEW',
    icon: 'data',
    title: 'Two Trajectories at Once: What Closed and What Held Fast',
    readTime: '2 min brief',
    leadStat: '7.7% to 91.3%',
    leadStatLabel:
      'Black adult high school completion (1940 to 2023) vs. persistent 9.1x wealth, 29.6-pt homeownership, 3.2x maternal mortality, and 5.3x prison gaps',
    statSource: 'NCES Table 104.10 · Fed SCF (2025) · CDC/NCHS (2024) · BJS (2023)',
    points: [
      'Where explicit legal exclusion fell, Black Americans closed huge ground fast: adult high school completion rose from 7.7% (1940) to 91.3% (2023), Black voter turnout surpassed White turnout in 2012 (66.2% vs. 64.1%), and Black representation in Congress rose from 0 to 71.',
      'Where compounding assets, local lending, healthcare access, and state sentencing systems govern outcomes, wide gaps held fast: 2025 median wealth (9.1x), 2025 homeownership (44.7% vs. 74.3%), 2024 maternal mortality (44.8 vs. 14.2 per 100k, persisting at 5.2x among college graduates in CDC PMSS), and 2023 adult imprisonment (5.3x).',
      'Holding both halves of the primary record side by side prevents both erasure of historic progress and denial of structural gaps.',
    ],
    wherePeopleTalkPastEachOther:
      'Public arguments routinely cherry-pick one column: pointing only to high school graduation and Congress seats to say barriers vanished, or ignoring real breakthroughs to argue nothing changed. The federal record documents both simultaneously.',
    questions: [
      'Why did credential and ballot gaps narrow faster than wealth, homeownership, and maternal health gaps?',
      'Which single primary table in BlackStory’s Data tab most surprised you when read alongside the others?',
    ],
    relatedDataRoute: '/data',
    relatedRoute: '/data',
    relatedRouteLabel: 'Open full Data series',
  },
  {
    id: 'brief-black-fatherhood',
    topic: 'myths',
    tag: 'FAMILY & COMMUNITY',
    icon: 'population',
    title: 'Black Fatherhood: Household Structure vs. Daily Involvement',
    readTime: '2 min brief',
    leadStat: '50.1% with dad',
    leadStatLabel:
      'Share of Black-alone children under 18 living with a father in 2023 (44.6% two-parent, 5.5% father-only); CDC NSFG found Black coresidential fathers led on daily care tasks',
    statSource: 'U.S. Census Table CH-3 (1960-2023) · CDC/NCHS NHSR No. 71 (2013)',
    points: [
      'U.S. Census Table CH-3 (2023, Black alone) records 11.23M children under 18: 5.01M (44.6%) living with two parents, 623k (5.5%) with a father only, and 4.96M (44.2%) with a mother only. Historically, two-parent living stood at 67.0% among Nonwhite children in 1960.',
      'CDC/NCHS NHSR No. 71 (NSFG 2006 to 2010, men aged 15 to 44) measured direct daily parenting separately from marital status: among coresidential fathers, 70% of Black dads bathed or dressed young children daily (vs. 60% White, 45% Hispanic), 78% ate meals daily (vs. 74% White), and 41% helped older kids with homework daily (vs. 28% White).',
      'Among fathers living apart from children, Black fathers were also less likely than White or Hispanic fathers to report zero contact over 4 weeks on meals, bathing, play, talking about the day, and homework.',
    ],
    wherePeopleTalkPastEachOther:
      'Commentators routinely equate unmarried childbearing or living apart with absent parenting, ignoring NHSR-71’s daily engagement data. Equally, citing NHSR-71 without noting its 2006 to 2010 vintage, the higher share of Black men living apart from a child (23.8% vs. 8.2% White), and lower daily reading rates skips half the primary report.',
    questions: [
      'How does separating marriage rates, household co-residence, and daily hands-on parenting change community conversations about fatherhood?',
      'What economic and incarceration trends between 1970 and 1990 coincided with the sharpest decline in two-parent Black households?',
    ],
    relatedDataRoute: '/data',
    relatedRoute: '/data',
    relatedRouteLabel: 'Open Population data',
  },
  {
    id: 'brief-1705-slave-codes',
    topic: 'myths',
    tag: 'COLONIAL LAW & LITERACY',
    icon: 'questions',
    title: 'Viral Hoaxes vs. Colonial Law: The 1705 Virginia Slave Codes',
    readTime: '2 min brief',
    leadStat: 'Oct. 1705',
    leadStatLabel:
      'Virginia’s actual "Act concerning Servants and Slaves" (Hening’s Statutes Vol. 3, pp. 447-463), enacted seven years before the forged "1712 Willie Lynch Letter"',
    statSource: 'Hening’s Statutes at Large, Vol. 3, Ch. XLIX (Oct. 1705) · Encyclopedia Virginia',
    points: [
      'No 1712 manuscript of the "Willie Lynch Letter" exists in any archive. The viral text uses late-20th-century language ("self-refueling", "reverse psychology") and falsely ties the word "lynching" to 1712 decades before Revolutionary-era Charles Lynch.',
      'The real legal architecture of racial slavery sits in primary colonial statutes, led by Virginia’s October 1705 omnibus "Act concerning Servants and Slaves" (Hening’s Statutes Vol. 3, pp. 447 to 463).',
      'Section IV of the 1705 Act explicitly decreed that non-Christian servants imported into Virginia "shall be accounted and be slaves, and as such be here bought and sold notwithstanding a conversion to christianity afterward," sharpening legal privileges for white indentured servants over enslaved Africans.',
    ],
    wherePeopleTalkPastEachOther:
      'People defend the Willie Lynch speech because the social divisions it describes feel real. Replacing a documented forgery with actual 1662 and 1705 Virginia statutes makes historical literacy far harder to dismiss.',
    questions: [
      'Why do viral historical hoaxes spread faster than primary colonial statutes, and how can readers check a document’s provenance quickly?',
      'How did Virginia’s 1705 law separate white indentured servants from enslaved Africans in legal status and punishment?',
    ],
    relatedRoute: '/law/thirteenth-amendment',
    relatedRouteLabel: 'Read constitutional history',
  },
  {
    id: 'brief-black-inventors',
    topic: 'myths',
    tag: 'SCIENCE & PATENTS',
    icon: 'invention',
    title: 'Black Inventors: Separating Real Patents from Viral Memes',
    readTime: '2 min brief',
    leadStat: 'USPTO primary',
    leadStatLabel:
      'Verified patent grants in BlackStory’s archive from Norbert Rillieux (1843) to Mark E. Dean (1985), preserving exact claims and co-inventors',
    statSource: 'USPTO Primary Patent Specifications · BlackStory Archive',
    points: [
      'Viral graphics often overclaim famous Black patents ("Henry Sampson invented the cell phone," "Garrett Morgan invented the traffic light"), handing critics an easy debunk.',
      'The primary USPTO record is extraordinary on its own terms: Norbert Rillieux patented multiple-effect sugar evaporation (US 3,237, 1843); Garrett A. Morgan patented the safety breathing hood (US 1,090,936, 1914) and three-position warning traffic signal (US 1,475,024, 1923); Frederick M. Jones patented truck refrigeration (US 2,303,857, 1942).',
      'Modern electronics patents also name real co-inventors: James E. West and Gerhard M. Sessler co-patented the foil electret microphone (US 3,118,022, 1964); Henry T. Sampson and George H. Miley co-patented the gamma-electric nuclear radiation cell (US 3,591,860, 1971); Mark E. Dean and Dennis L. Moeller co-patented a microcomputer bus-control architecture (US 4,528,626, 1985).',
    ],
    wherePeopleTalkPastEachOther:
      'Exaggerating a patent claim or dropping a co-inventor weakens credibility when someone checks the USPTO filing. Stating exactly what the patent claims honors the true engineering achievement.',
    questions: [
      'Why does citing the exact USPTO patent number and specification make Black STEM history stronger in classrooms?',
      'Which documented Black patent in the archive affects daily life in ways most people never realize?',
    ],
    relatedRoute: '/entity/inv_dean_isa_bus_controller',
    relatedRouteLabel: 'Open Mark Dean patent record',
  },
  {
    id: 'brief-black-press-networks',
    topic: 'myths',
    tag: 'MEDIA & INFRASTRUCTURE',
    icon: 'publication',
    title: 'The Black Press & Travel Networks: Defender to Green Book',
    readTime: '2 min brief',
    leadStat: '1875 to 1966',
    leadStatLabel:
      'Nine decades of Black-owned newspapers and travel guides documented in the archive, from the Savannah Tribune (1875) to the final Green Book (1966)',
    statSource: 'Library of Congress Chronicling America · NYPL Schomburg Center',
    points: [
      'Independent Black newspapers built national information networks across Jim Crow: the Savannah Tribune (1875), Richmond Planet (1882), Indianapolis Recorder (1895; weekly 1897), Chicago Defender (1905), and Jackson Advocate (1938).',
      'Robert S. Abbott’s Chicago Defender launched with 300 copies and used Pullman porters to carry papers south, publishing Northern job listings, train timetables, and editorials that helped coordinate Great Migration routes.',
      'Beginning in Harlem in 1936, postal worker Victor Hugo Green launched The Negro Motorist Green Book; after his death in October 1960, his wife Alma D. Green and successors kept the guide publishing through 1966-67, mapping Black-friendly hotels, restaurants, barbershops, and gas stations coast to coast.',
    ],
    wherePeopleTalkPastEachOther:
      'Jim Crow history is often told solely through restrictions imposed from outside. Tracing the Black press, Pullman porters, banks, and Green Book businesses reveals the parallel civic and commercial infrastructure Black communities built to navigate and change the country.',
    questions: [
      'How did Pullman porters connect Black-owned Northern newspapers with Southern towns where those papers were restricted?',
      'What local Green Book businesses or historic Black newspapers operated in your state?',
    ],
    relatedRoute: '/entity/ent_green_book_001',
    relatedRouteLabel: 'Open Green Book record',
  },
];

const SENSITIVE_TONES = new Set([
  'sensitive',
  'quiet',
  'harm',
  'memorial',
  'violence',
  'massacre',
  'plantation',
]);

const HARM_TOPIC_TAGS = new Set([
  'massacre',
  'race-massacre',
  'lynching',
  'enslavement',
  'sundown-towns',
  'racial-violence',
  'plantation',
  'memorial',
  'atrocity',
]);

const HARM_TEXT_RE =
  /\b(massacre|lynch(?:ed|ing)?|pogrom|atrocity|race\s+riot|murder(?:ed)?|assassinat(?:ed|ion)|slaughter|enslaved|plantation|klan|shot\s+by|killed|bombing|execution)\b/i;

const TIMELINE_SAFE_KINDS = new Set([
  'invention',
  'school',
  'institution',
  'organization',
  'publication',
  'law',
]);

const FACT_KIND_ROTATION = [
  'invention',
  'publication',
  'school',
  'institution',
  'organization',
  'law',
  'place',
  'person',
] as const;

/**
 * Defense-in-depth P-01 / P-04 safety gate for Handbook swipeable trivia and timeline exercises.
 * Never admits harm-adjacent, massacre, plantation, or potentially living-person records even
 * when `/v1/map` omits `mapTone` or marks a person's status as `unknown`.
 */
export function isHandbookSafeFeature(
  feature: MapPointFeature,
  options: { readonly allowPerson?: boolean } = {},
): boolean {
  const props = feature.properties;
  if (!props.entityId || props.confidenceTier !== 'high') return false;

  if (props.mapTone && SENSITIVE_TONES.has(props.mapTone.toLowerCase())) return false;

  const derivedTone = resolveMapTone({
    ...(Array.isArray(props.topicTags) ? { topicTags: props.topicTags } : {}),
    displayName: props.displayName,
  });
  if (derivedTone === 'massacre' || derivedTone === 'plantation') return false;

  if (props.status && /living|protected/i.test(props.status)) return false;

  if (props.kind === 'person') {
    if (!options.allowPerson) return false;
    if (!props.status || !/^(deceased|presumed_deceased)$/i.test(props.status)) return false;
  }

  if (Array.isArray(props.topicTags)) {
    for (const tag of props.topicTags) {
      if (HARM_TOPIC_TAGS.has(tag.toLowerCase())) return false;
    }
  }

  const combinedText = `${props.displayName ?? ''} ${props.oneLineStory ?? ''}`;
  if (HARM_TEXT_RE.test(combinedText)) return false;

  return true;
}

/**
 * Pulls additional safe, well-evidenced "Did you know" cards from the live `/v1/map` release,
 * balanced round-robin across non-harm kinds (P-01 / P-04).
 */
export function buildArchiveFacts(source?: MapFeatureCollection): readonly HandbookFact[] {
  if (!source || source.features.length === 0) return BASELINE_FACTS;

  const seenIds = new Set(BASELINE_FACTS.map((f) => f.entityId).filter(Boolean));
  const buckets = new Map<string, HandbookFact[]>();

  for (const feature of source.features) {
    const props = feature.properties;
    if (!props.entityId || seenIds.has(props.entityId)) continue;
    if (!isHandbookSafeFeature(feature, { allowPerson: true })) continue;
    const summary = props.oneLineStory?.trim();
    if (!summary || summary.length < 48) continue;

    const era = props.eraBuckets?.[0] ?? 'Documented';
    const place = props.stateName ?? props.statePostalCode ?? 'United States';
    const kind = props.kind || 'place';

    const fact: HandbookFact = {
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
              : kind === 'school'
                ? 'school'
                : kind === 'institution'
                  ? 'institution'
                  : kind === 'publication'
                    ? 'publication'
                    : kind === 'organization'
                      ? 'organization'
                      : 'place',
      headline: props.displayName,
      body: summary.replace(/\s*—\s*/g, ', '),
      source:
        typeof props.evidenceCount === 'number' && props.evidenceCount > 0
          ? `High confidence · ${props.evidenceCount} verified ${props.evidenceCount === 1 ? 'source' : 'sources'}`
          : 'High confidence · Verified archive record',
      entityId: props.entityId,
      shareText: `${props.displayName} (${era}, ${place}): ${summary.replace(/\s*—\s*/g, ', ')} Source: BlackStory Archive.`,
    };
    seenIds.add(props.entityId);
    const list = buckets.get(kind) ?? [];
    list.push(fact);
    buckets.set(kind, list);
  }

  const liveFacts: HandbookFact[] = [];
  const kindOrder = [
    ...FACT_KIND_ROTATION,
    ...[...buckets.keys()].filter((k) => !(FACT_KIND_ROTATION as readonly string[]).includes(k)),
  ];

  let addedInPass = true;
  while (liveFacts.length < 12 && addedInPass) {
    addedInPass = false;
    for (const kind of kindOrder) {
      if (liveFacts.length >= 12) break;
      const list = buckets.get(kind);
      if (list && list.length > 0) {
        liveFacts.push(list.shift()!);
        addedInPass = true;
      }
    }
  }

  return [...BASELINE_FACTS, ...liveFacts];
}

function parseDecadeYear(bucket: string | undefined): number | null {
  if (!bucket) return null;
  const match = /^(\d{4})s?$/.exec(bucket.trim());
  return match ? Number(match[1]) : null;
}

/**
 * Generates additional safe "Which came first?" pairs directly from live `/v1/map` records,
 * strictly limited to non-harm institutional, creative, and legal milestones separated by >= 20 years.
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
    if (!TIMELINE_SAFE_KINDS.has(p.kind)) continue;
    if (!isHandbookSafeFeature(f, { allowPerson: false })) continue;
    const decadeYears = (p.eraBuckets ?? [])
      .map(parseDecadeYear)
      .filter((y): y is number => y !== null)
      .sort((x, y) => x - y);
    const year = decadeYears[0] ?? null;
    const summary = p.oneLineStory?.trim();
    if (!year || !summary || summary.length < 36) continue;
    eligible.push({
      id: p.entityId,
      name: p.displayName,
      place: p.stateName ?? p.statePostalCode ?? 'United States',
      year,
      kind: p.kind,
      summary: summary.replace(/\s*—\s*/g, ', '),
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
    const iconFor = (k: string): NavIconName =>
      k === 'invention'
        ? 'invention'
        : k === 'school'
          ? 'school'
          : k === 'law'
            ? 'law'
            : k === 'publication'
              ? 'publication'
              : k === 'institution'
                ? 'institution'
                : 'organization';
    generated.push({
      id: `live-tl-${a.id}-${b.id}`,
      prompt: 'Which era came first in the archive?',
      optionA: {
        title: a.name,
        subtitle: a.place,
        year: a.year,
        yearLabel: `${a.year}s`,
        icon: iconFor(a.kind),
      },
      optionB: {
        title: b.name,
        subtitle: b.place,
        year: b.year,
        yearLabel: `${b.year}s`,
        icon: iconFor(b.kind),
      },
      earlierOption: earlier,
      explanation: `${first.name} (${first.year}s) predates ${second.name} (${second.year}s). ${first.summary}`,
      source: 'BlackStory Active Release · High-confidence archive records',
    });
  }

  return [...TIMELINE_CHECKS, ...generated];
}
