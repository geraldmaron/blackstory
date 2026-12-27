/**
 * User-facing copy for mobile `/data`. Reconciled with web `apps/web/src/app/data/data-copy.ts`
 * (v5 relational evidence spine and Black-community framing; concise clauses for phone screens).
 */

export const DATA_INTRO = {
  kicker: 'Numbers',
  lede: 'Two trajectories at once: where federal law opened schools and the ballot, Black Americans closed steep gaps within a generation; where wealth, housing, maternal survival and prison compound, wide gaps endured. Every figure cites its source.',
} as const;

export const DATA_METHOD_DISCLOSURE = {
  title: 'How to read these figures',
  juxtapositionHeading: 'Juxtaposition is not causation',
  juxtapositionBody:
    'Context indicators are published measurements from named federal and scholarly custodians. Placing two series side by side, or alongside a statute or presidency, does not establish that one caused the other. Causal claims require separately evidenced peer-reviewed identification.',
  denominatorsHeading: 'Period-honest denominators & seams',
  denominatorsBody:
    'Historical classifications and price bases shift across eras (such as the 1870 Southern undercount, the 2000 Black-alone Census definition change, Constant 2025 dollars for SCF wealth, and Constant FY 2024 USD for OMB-deflated HBCU appropriations). Unmeasured periods remain blank rather than zero.',
  federalFundingHeading: 'Appropriations vs. execution',
  federalFundingBody:
    'Congress appropriates federal funding while presidents sign statutes and agencies execute obligations. Observed federal HBCU agency totals sit strictly outside presidential rubric scores.',
} as const;

export const DATA_ORIENTATION_BEATS = [
  {
    kicker: 'National first',
    body: 'Census counts and federal agency series sit beside two v5 relational evidence exhibits on the Great Migration and federal/state sentencing.',
  },
  {
    kicker: 'Sources and seams visible',
    body: 'Every figure names its primary agency table, category changes, and unmeasured gaps rather than interpolating missing years.',
  },
  {
    kicker: 'Gaps are not silence',
    body: 'Where coverage is thin, the data is incomplete. It doesn’t mean nothing happened. And two numbers side by side don’t show that one caused the other.',
  },
] as const;

export const DATA_SECTION_COPY = {
  orientation: {
    index: '01',
    kicker: 'Orientation',
    title: 'How to read these numbers',
    lede: 'Census counts give the long arc. Published agency series and v5 relational exhibits keep each source’s place, period and definition intact.',
  },
  population: {
    link: 'Population',
    index: '02',
    kicker: 'U.S. Census',
    title: 'Black population and migration',
    lede: 'From 757,208 Black residents in 1790 (92% enslaved) to 41.1 million Black-alone residents in 2020, across Emancipation and the Great Migration.',
  },
  wealth: {
    link: 'Wealth',
    index: '03',
    kicker: 'Federal Reserve · USDA · QJE',
    title: 'Wealth, farms and long-arc equity',
    lede: 'Median family net worth from the Federal Reserve SCF, per-capita wealth ratio from 1860 to 2019, and Black farm operators from 1900 to 2022.',
  },
  housing: {
    link: 'Housing',
    index: '04',
    kicker: 'U.S. Census · CFPB HMDA',
    title: 'Homeownership and mortgage credit',
    lede: 'National homeownership from 1900 to 2025 alongside CFPB HMDA home-purchase mortgage denial rates (2018 to 2023).',
  },
  education: {
    link: 'Education',
    index: '05',
    kicker: 'NCES Table 104.10',
    title: 'High school and college attainment',
    lede: 'Primary NCES Digest Table 104.10 attainment series (ages 25+) from 1940 to 2023.',
  },
  justice: {
    link: 'Justice',
    index: '06',
    kicker: 'BJS · USSC · 21 U.S.C. 841',
    title: 'Imprisonment, federal cocaine sentences and state custody',
    lede: 'Adult imprisonment rates, crack vs. powder sentencing averages, and the 88.1% state prison reality behind federal drug laws.',
  },
  health: {
    link: 'Health',
    index: '07',
    kicker: 'CDC · NCHS',
    title: 'Life expectancy, infant and maternal survival',
    lede: 'Life expectancy (1900 to 2024), infant mortality (1915 to 2024), and maternal mortality (2018 to 2023) from NCHS.',
  },
  work: {
    link: 'Work',
    index: '08',
    kicker: 'BLS · U.S. Census',
    title: 'Work, poverty and income',
    lede: 'Unemployment from the Bureau of Labor Statistics, and poverty and household income from the Census Bureau.',
  },
  vote: {
    link: 'Voting',
    index: '09',
    kicker: 'U.S. Census · USCCR · House Historian',
    title: 'Voting and representation',
    lede: 'Presidential turnout (1980 to 2024), Southern VRA registration (1962 to 1967), and Black Members of Congress (1869 to 2025).',
  },
  themes: {
    index: '10',
    kicker: 'Themes',
    title: 'The same numbers in context',
    lede: 'Themes set these figures next to the documents and policy eras they relate to, such as redlining, school segregation, wealth and drug policy.',
  },
  next: {
    index: '11',
    kicker: 'Next step',
    title: 'Dig into a place',
    lede: 'Open the map for county layers. Methodology sets out how outside statistics are read next to a record.',
  },
} as const;
