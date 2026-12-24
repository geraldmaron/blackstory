/**
 * User-facing copy for the mobile Data v6 edition screen. Mirrors web `data-copy.ts`
 * in intent; deks are kept to a single clause here so numbers surface sooner on a
 * small screen (MOB-017 #20).
 */

export const DATA_INTRO = {
  kicker: 'Numbers',
  lede: 'Core national figures from the Census and federal agencies on population, wealth, housing, justice, health, work and voting. Every chart names its source.',
} as const;

export const DATA_ORIENTATION_BEATS = [
  {
    kicker: 'National first',
    body: 'The census sections show the whole country. Each indicator chart goes deeper on one published series.',
  },
  {
    kicker: 'Sources visible',
    body: 'Every figure links to its source.',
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
    lede: 'The census decades give the national picture. The indicators are published series the archive reads next to its own records.',
  },
  population: {
    link: 'Population',
    index: '02',
    kicker: 'U.S. Census',
    title: 'Black population over time',
    lede: 'Black Americans counted by the Census each decade, 1790 to 2020.',
  },
  wealth: {
    link: 'Wealth',
    index: '03',
    kicker: 'Survey of Consumer Finances',
    title: 'Wealth gap at a glance',
    lede: 'Median family net worth from the Federal Reserve triennial survey.',
  },
  housing: {
    link: 'Housing',
    index: '04',
    kicker: 'U.S. Census',
    title: 'Who owns their home',
    lede: 'The share of Black and White households that own their home, from the Census, 1900 to 2025.',
  },
  justice: {
    link: 'Justice',
    index: '05',
    kicker: 'BJS · USSC',
    title: 'Imprisonment and federal drug sentences',
    lede: 'Imprisonment rates and post-2010 federal cocaine sentencing averages (paired crack/powder figures begin in FY2014).',
  },
  health: {
    link: 'Health',
    index: '06',
    kicker: 'NCHS',
    title: 'Life expectancy and infant mortality',
    lede: 'How long Black and White Americans live, and how many babies die before age one, from the National Center for Health Statistics.',
  },
  work: {
    link: 'Work',
    index: '07',
    kicker: 'BLS · U.S. Census',
    title: 'Work, poverty and income',
    lede: 'Unemployment from the Bureau of Labor Statistics, and poverty and household income from the Census Bureau.',
  },
  vote: {
    link: 'Voting',
    index: '08',
    kicker: 'U.S. Census',
    title: 'Who voted',
    lede: 'Turnout in presidential elections from the Census Bureau, and registration in ten Southern states before and after the Voting Rights Act of 1965 from the U.S. Commission on Civil Rights.',
  },
  themes: {
    index: '09',
    kicker: 'Themes',
    title: 'The same numbers in context',
    lede: 'Themes set these figures next to the documents and policy eras they relate to, such as redlining and drug policy.',
  },
  next: {
    index: '10',
    kicker: 'Next step',
    title: 'Dig into a place',
    lede: 'Open the map for county layers. Methodology sets out how outside statistics are read next to a record.',
  },
} as const;
