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
  { id: 'myths', label: 'Myths & Hoaxes', icon: 'questions' },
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
  {
    id: 'fact-green-book',
    kicker: 'PUBLICATION · HARLEM, NY · 1936',
    kind: 'publication',
    icon: 'publication',
    headline:
      'Postal worker Victor Hugo Green published The Negro Motorist Green Book from 1936 to 1966.',
    body: 'Starting with listings in the New York metro area and growing nationwide, the annual travel guide directed Black motorists to hotels, restaurants, and service stations that welcomed them during Jim Crow.',
    source: 'New York Public Library Schomburg Center Digital Collections',
    entityId: 'ent_green_book_001',
    shareText:
      'Did you know: Harlem postal worker Victor Hugo Green published The Negro Motorist Green Book from 1936 to 1966, mapping hotels, restaurants, and service stations welcoming Black travelers nationwide. Source: BlackStory Archive / NYPL Schomburg Center.',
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
      'Victor Hugo Green published the first edition of The Negro Motorist Green Book out of Harlem in 1936, expanding from metropolitan New York into a nationwide guide through 1966.',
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
    routeTarget: '/themes/wealth_gap',
    routeLabel: 'Open Wealth Gap theme',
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
    routeTarget: '/themes/wealth_gap',
    routeLabel: 'Inspect Wealth Gap theme',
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
    routeTarget: '/data',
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
      'Total U.S. farms also consolidated by about 70% (6.45M in 1920 to 1.91M in 1997 and 1.90M in 2022). Even alongside broad mechanization and consolidation, Black farm share collapsed from 14.4% of U.S. farms to 1.0% in 1997 (and 32,653 farms or 1.7% with 41,807 Black-alone producers under expanded multi-producer counting in 2022).',
    whatItDoesNotProve:
      'Operator headcounts are not deeded acreage counts. USDA changed small-farm definitions in 1974 and expanded from one principal operator per farm to up to four producers per farm starting in 2002, so 1997 and 2022 counts cannot be subtracted directly.',
    source: 'USDA Census of Agriculture (1900 to 2022) & NASS Highlights ACH22-10 (June 2024)',
    shareReceipt:
      'Claim: Black farmers owned nearly 1M farms in 1920.\nRecord: Nuanced. Black principal farm operators peaked at 925,708 in 1920 (14.4% of U.S. farms), about 75% tenants/sharecroppers (~218,612 owners). Black share still collapsed to 1.0% in 1997 (41,807 Black-alone producers on 32,653 farms in 2022).\nSource: USDA Census of Agriculture / ACH22-10 / BlackStory.',
    routeTarget: '/data',
    routeLabel: 'Open Population & Land data',
  },

  // --- EDUCATION & HBCUs ---
  {
    id: 'rc-hbcu-funding-ledger',
    topic: 'education',
    verdictLane: 'nuanced',
    assumption:
      'One president "gave HBCUs permanent funding for the first time" vs. another "gave HBCUs far more than anyone before."',
    verdict:
      'Both viral claims merge four distinct streams: Obama enacted the 10-year $85M/yr SAFRA mandatory stream (2010), Trump made that $85M/yr permanent (2019 FUTURE Act) and signed $562M CARES plus a $1.6B Dec. 2020 loan discharge, and Biden raised recurring Title III Part B to $396.0M and signed $2.7B in one-time ARP relief.',
    detail:
      'Audited U.S. Dept. of Education tables (FY2016 to FY2024) separate recurring Title III Part B discretionary grants ($244.7M FY16 to FY18, $282.4M FY19, $324.8M FY20, $337.6M FY21 enacted Dec. 2020, $362.8M FY22, $396.0M FY23 to FY24) and the $85M/yr Part F mandatory stream from one-time pandemic HEERF allocations and the FY21 Capital Financing loan discharge executed under Biden.',
    whatItDoesNotProve:
      'Congress appropriates federal funds while presidents sign bills and agencies execute them. One-time COVID relief and loan discharges must never be stacked onto annual recurring baselines as if they repeat every year.',
    source:
      'U.S. Dept. of Education Budget Tables (84.031B / 84.425J) · P.L. 111-152, P.L. 116-91, P.L. 116-260, P.L. 117-2',
    shareReceipt:
      'Claim: Who actually funded HBCUs (Obama vs. Trump vs. Biden)?\nRecord: Four separate streams. Obama enacted 10-yr $85M/yr SAFRA mandatory funds (2010). Trump made $85M/yr permanent (2019 FUTURE Act), raised Title III Part B ($244.7M to $324.8M), and signed $562M CARES + Dec. 2020 $1.6B debt discharge. Biden raised Title III Part B to $396.0M, executed the $1.6B discharge, and signed $2.7B one-time ARP relief.\nSource: U.S. Dept. of Education Budget Tables / BlackStory.',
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
      'The 1994 Crime Bill and drug possession arrests alone account for most people in U.S. state prisons.',
    verdict:
      'Federal prisons are heavily drug-focused (45.2% drug, 7.6% violent), but state prisons hold nearly nine in ten prisoners and are majority violent offenses (62.3% violent, 12.6% drug; 67.7% violent and 10.1% drug among Black state prisoners).',
    detail:
      'BJS Prisoners in 2023 Table 17 (state prisoners, Dec. 31, 2022) records 62.3% sentenced for violent offenses and 12.6% for drug offenses (3.6% possession, 9.0% other; among Black state prisoners: 67.7% violent, 10.1% drug, 2.4% possession). In federal prisons (Table 20, Sept. 30, 2023), 45.2% were sentenced for drug offenses and 43.5% public order (35.6% weapons among Black federal prisoners).',
    whatItDoesNotProve:
      'Offense tables count the single "most serious offense" on a stock snapshot; they do not capture shorter jail stays, prior drug convictions that triggered state habitual-offender enhancements, or the 1970s to 1990s rise in state sentence lengths.',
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
      'Local jails hold people awaiting trial or serving short local sentences (BJS Jail Inmates 2024 Table 10: Black jail rates ran 3.2x to 3.8x White rates across 2015 to 2024). State and federal prisons hold sentenced adults (>1 year): more than 1 in 85 Black adults in 2023 (BJS Prisoners in 2023 Table 6).',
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
      'SSA Bulletin Vol. 70 No. 4 (Larry DeWitt, 2010, Table 1 from 1930 Census) shows agricultural and domestic carve-outs excluded 65% of Black workers (3,564,044 of 5,503,535), 27% of White workers (11,460,906 of 42,584,497, who made up 74% of all excluded workers), and 66% of other races. Congress expanded coverage to farm and domestic workers in the 1950 Amendments.',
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
      'Federal enforcement under the 1965 Voting Rights Act multiplied Black voter registration in Mississippi almost ninefold within three years.',
    verdict:
      'Confirmed: nonwhite voting-age registration in Mississippi jumped from 6.7% (1962 to 1964) to 59.8% (1966 to 1967) after passage of the 1965 Act.',
    detail:
      'The U.S. Commission on Civil Rights (Political Participation, 1968) tracked rapid gains across ten Southern states once federal examiners suspended literacy tests: Alabama rose from 19.3% to 51.6%, Georgia from 27.4% to 52.6%, and Louisiana from 31.6% to 58.9%.',
    whatItDoesNotProve:
      'Pre-1965 figures used the "nonwhite" census category and measured registration rather than ballot access or equal districting; federal preclearance stopped operating after Shelby County v. Holder in 2013.',
    source: 'U.S. Commission on Civil Rights, Political Participation (1968)',
    shareReceipt:
      'Claim: The 1965 Voting Rights Act multiplied Mississippi Black registration almost ninefold.\nRecord: Confirmed. Nonwhite voting-age registration in Mississippi jumped from 6.7% (1962-64) to 59.8% (1966-67) under federal VRA enforcement.\nSource: U.S. Commission on Civil Rights (1968) / BlackStory.',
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
      'In 2012, Black citizen turnout reached 66.2%, surpassing White non-Hispanic turnout (64.1%) in Census CPS voting records.',
    detail:
      'Recorded in the U.S. Census Bureau Current Population Survey historical voting series (Table A-1, 1980 to 2024). In 2008 the two rates were nearly level at 64.7% Black vs. 66.1% White non-Hispanic.',
    whatItDoesNotProve:
      'CPS voting supplements rely on self-reported survey turnout, which slightly exceeds certified ballot counts across all demographic groups, and 2012 was a historic peak rather than a permanent inversion.',
    source: 'U.S. Census Bureau CPS Table A-1 (1980 to 2024)',
    shareReceipt:
      'Claim: Black presidential voter turnout has always trailed White turnout.\nRecord: Contradicted. In 2012, Black citizen turnout reached 66.2% vs. 64.1% for White non-Hispanic citizens (nearly tied at 64.7% vs. 66.1% in 2008).\nSource: U.S. Census Bureau CPS Table A-1 / BlackStory.',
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
  {
    id: 'brief-hbcu-ledger',
    tag: 'EDUCATION & FISCAL RECORD',
    icon: 'school',
    title: 'Who Actually Funded HBCUs? Reading the Federal Ledger',
    readTime: '2 min brief',
    leadStat: '$396.0M',
    leadStatLabel:
      'FY 2023-24 recurring Title III Part B baseline (up from $244.7M in FY 2016-18), separate from $85M/yr permanent mandatory funds and one-time COVID relief',
    statSource: 'U.S. Dept. of Education Budget Tables (84.031B / 84.425J) & P.L. 116-91',
    points: [
      'Obama enacted the 10-year $85M/yr mandatory HBCU stream in the 2010 SAFRA Act (P.L. 111-152) alongside FY16 Title III Part B funding of $244.7M.',
      'Trump signed the 2019 FUTURE Act (P.L. 116-91) making that $85M/yr mandatory stream permanent, raised recurring Title III Part B from $244.7M to $324.8M (and $337.6M enacted Dec. 2020), and signed $562M in CARES Act HEERF I plus a $1.6B HBCU Capital Financing debt discharge.',
      'Biden raised recurring Title III Part B further to $362.8M (FY22) and $396.0M (FY23-24), executed the $1.6B debt discharge in 2021, and signed $2.7B in one-time American Rescue Plan HEERF III relief.',
      'NCES IPEDS (2021-22) shows those 99 HBCUs enroll 9% of Black college students yet award 13% of all Black bachelor’s degrees and 10% of Black doctoral degrees.',
    ],
    wherePeopleTalkPastEachOther:
      'Partisan talking points either credit permanent $85M/yr reauthorization as brand-new money or add one-time COVID relief ($562M CARES / $2.7B ARP) and debt cancellation onto recurring annual budgets. Congress appropriates; presidents sign and agencies execute.',
    questions: [
      'Why does separating recurring Title III baselines from one-time emergency grants change how every administration’s record looks?',
      'How should federal matching shortfalls at 1890 land-grant HBCUs enter the same conversation?',
    ],
    relatedRoute: '/presidents',
    relatedRouteLabel: 'Open Presidential ledger',
  },
  {
    id: 'brief-income-vs-wealth',
    tag: 'WEALTH & INTERGENERATIONAL ASSETS',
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
    relatedRoute: '/themes/wealth_gap',
    relatedRouteLabel: 'Open Wealth Gap theme',
  },
  {
    id: 'brief-reconstruction-congress',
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
    id: 'brief-two-trajectories',
    tag: 'NATIONAL OVERVIEW',
    icon: 'data',
    title: 'Two Trajectories at Once: What Closed and What Held Fast',
    readTime: '2 min brief',
    leadStat: '7.7% to 91.3%',
    leadStatLabel:
      'Black adult high school completion (1940 to 2023) vs. persistent 9.1x wealth, 29.6-pt homeownership, 3.5x maternal mortality, and 5.3x prison gaps',
    statSource: 'NCES Table 104.10 · Fed SCF (2025) · CDC/NCHS (2023) · BJS (2023)',
    points: [
      'Where explicit legal exclusion fell, Black Americans closed huge ground fast: adult high school completion rose from 7.7% (1940) to 91.3% (2023), Black voter turnout surpassed White turnout in 2012 (66.2% vs. 64.1%), and Black representation in Congress rose from 0 to 71.',
      'Where compounding assets, local lending, healthcare access, and state sentencing systems govern outcomes, wide gaps held fast: 2025 median wealth (9.1x), 2025 homeownership (44.7% vs. 74.3%), 2023 maternal mortality (50.3 vs. 14.5 per 100k, persisting at 5.2x among college graduates in CDC PMSS), and 2023 adult imprisonment (5.3x).',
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
    wherePeopleTalkPastEachOther:
      'People often confuse regional population share with raw population headcount, or treat 925,708 farm operators in 1920 as 925,708 deeded landowners when three-quarters were tenants and sharecroppers.',
    questions: [
      'Why can a region lose roughly two-fifths of its national share while 7 of its 11 states still grow in raw headcount?',
      'How did agricultural displacement in the South connect to northern housing segregation documented in the archive?',
    ],
    relatedDataRoute: '/data',
    relatedRoute: '/data',
    relatedRouteLabel: 'Open Great Migration exhibit',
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
    statSource: '21 U.S.C. 841 · BJS Prisoners in 2023 (Tables 17, 20 & Appendix Table 1)',
    points: [
      'The Anti-Drug Abuse Act of 1986 attached a 5-year mandatory federal prison floor to 5 grams of crack (about two pennies in weight) versus 500 grams (half a kilogram) of powder cocaine.',
      'Across FY2016 to FY2025, 73.0% to 82.6% of sentenced federal crack defendants were Black; the 2010 Fair Sentencing Act narrowed 100:1 to 18:1 (28g vs. 500g) and the 2018 First Step Act made relief retroactive.',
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
    const year = parseDecadeYear(p.eraBuckets?.[0]);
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
        icon: iconFor(a.kind),
      },
      optionB: {
        title: b.name,
        subtitle: b.place,
        year: b.year,
        icon: iconFor(b.kind),
      },
      earlierOption: earlier,
      explanation: `${first.name} (${first.year}s) predates ${second.name} (${second.year}s). ${first.summary}`,
      source: 'BlackStory Active Release · High-confidence archive records',
    });
  }

  return [...TIMELINE_CHECKS, ...generated];
}
