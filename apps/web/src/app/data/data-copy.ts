/**
 * User-facing copy for `/data`. Centralized so voice tests can read every string in one place,
 * and so the section JSX stays readable.
 *
 * Speaker: the archive describing what its figures do and do not carry. No first person here.
 */
import type { FigureId } from '../../components/data/figures/registry';
import { METHODOLOGY_SOURCE_LIBRARY_HREF } from '../methodology/methodology-copy';

export const DATA_PAGE_DESCRIPTION =
  'Census counts of the Black population by decade, how class and conditions compared across race from the 1870s, and published wealth, housing, credit, justice, health, work, education and voting indicators. Every figure names the series behind it and shows the numbers.';

export const DATA_INTRO = {
  lede: 'Two centuries of public records track two different trajectories at once. Where federal law broke open classrooms and the ballot box, Black Americans closed steep gaps in high school completion, voter turnout, and elected office within a generation. Where land, homeownership, family wealth, childbirth survival, and prison exposure compound across generations, wide racial gaps endured long after explicit discrimination left the statute books.',
} as const;

/** The sections in order. Each id is an anchor on the page and a deep link. */
export const DATA_PAGE_SECTIONS = [
  { id: 'counted', label: 'Population' },
  /** `lives` is the `#lives` deep-link id. */
  { id: 'lives', label: 'Lives' },
  { id: 'gaps', label: 'Measured gaps' },
  { id: 'reading', label: 'How to read' },
] as const;

export type DataPageSectionId = (typeof DATA_PAGE_SECTIONS)[number]['id'];

export const DATA_SECTION_COPY = {
  counted: {
    title: 'Population, 1790 to 2020',
    lede: 'From 757,208 Black residents in 1790 (92% enslaved under the Three-Fifths clause) to 41.1 million Black-alone residents in 2020, across Emancipation, the Great Migration out of the Jim Crow South, and recent return migration.',
  },
  lives: {
    title: 'Lives across the decades',
    lede: 'How Black, white and Hispanic Americans compared on a home, a school, a job and the count itself, decade by decade, with the rules in force.',
  },
  gaps: {
    title: 'Measured gaps',
    lede: 'What closed after legal barriers fell, and what held fast across family wealth, homeownership and mortgage denials, crack and prison sentencing, maternal and infant survival, work, schools, and the ballot. These series don’t line up with the census decades; each keeps the place, period, and category definitions its source published.',
  },
  reading: {
    title: 'How to read these figures',
    lede: '',
  },
} as const;

/** The groups inside Measured gaps. */
export const DATA_GAP_GROUPS = [
  { id: 'wealth', label: 'Wealth' },
  { id: 'housing', label: 'Housing' },
  { id: 'justice', label: 'Justice' },
  { id: 'health', label: 'Health' },
  { id: 'work', label: 'Work and income' },
  { id: 'education', label: 'Education' },
  { id: 'vote', label: 'The vote and representation' },
] as const;

/**
 * Which registry figures stand under which heading, in reading order. One figure a finding: a pair
 * of numbers is drawn once, and every series here is the whole country (or says which states).
 */
export const DATA_FIGURE_GROUPS = {
  counted: ['D-01', 'D-02', 'D-05'],
  wealth: ['D-06', 'D-08', 'D-09', 'D-28'],
  housing: ['D-12', 'D-11'],
  justice: ['D-14', 'D-17', 'D-26', 'D-18', 'D-16'],
  health: ['D-19', 'D-20', 'D-27'],
  work: ['D-21', 'D-22', 'D-23'],
  education: ['D-29', 'D-30'],
  vote: ['D-24', 'D-25', 'D-31'],
} as const satisfies Record<string, readonly FigureId[]>;

/**
 * Figures no longer drawn on `/data`, and the figure that stands where each stood. Each keeps its
 * own page and its place on the records it covers (D-10 is Cook County's). Its `/data#` addresses
 * land on the stand-in.
 */
export const DATA_HUB_STAND_INS = {
  'D-03': 'D-01',
  'D-04': 'D-01',
  'D-07': 'D-06',
  'D-10': 'D-12',
  'D-13': 'D-12',
  'D-15': 'D-14',
} as const satisfies Partial<Record<FigureId, FigureId>>;

/** The anchor each figure had before it had an id. Kept so links made then still land. */
export const DATA_LEGACY_ANCHORS: Readonly<Partial<Record<FigureId, string>>> = {
  'D-03': 'population-count',
  'D-04': 'population-change',
  'D-05': 'population-states',
  'D-06': 'wealth-ratio-sight',
  'D-07': 'wealth-gap',
  'D-08': 'wealth-trend',
  'D-09': 'wealth-ratio-long-arc',
  'D-10': 'housing-ownership',
  'D-11': 'housing-denials',
  'D-12': 'housing-ownership-long-arc',
  'D-13': 'housing-cost-burden',
  'D-14': 'justice-ratio-sight',
  'D-15': 'justice-imprisonment',
  'D-16': 'justice-sentences',
};

/** Every older address that lands on a hub figure: its own, and those of the figures it stands in for. */
export function hubAnchors(id: FigureId): readonly string[] {
  const was = (Object.keys(DATA_HUB_STAND_INS) as (keyof typeof DATA_HUB_STAND_INS)[]).filter(
    (key) => DATA_HUB_STAND_INS[key] === id,
  );
  return [DATA_LEGACY_ANCHORS[id], ...was.flatMap((key) => [key, DATA_LEGACY_ANCHORS[key]])].filter(
    (anchor): anchor is string => anchor !== undefined,
  );
}

/** Handoff from Data to the Methodology source-library section. */
export const DATA_SOURCE_LIBRARY_HANDOFF = {
  href: METHODOLOGY_SOURCE_LIBRARY_HREF,
  label: 'Where these figures come from',
} as const;

/** The reading rules. Not numbered: they hold at once, not in sequence. */
export const DATA_READING_RULES = [
  {
    title: 'Published, not derived',
    body: 'Every numbered figure below is published by the agency or scholarly source named beneath it; nothing in them is drawn from the archive of records or interpolated between reported years. Where a figure states a multiple or a gap, it is one published value divided by the other, or taken from it. Catalog-density and book-challenge layers in the studio above are labeled separately.',
  },
  {
    title: 'Comparison, never cause',
    body: 'Two bars side by side name a gap. They don’t explain it. The statutes, deeds and underwriting records that explain a gap are on the place and record pages.',
  },
  {
    title: 'Definitions move',
    body: 'Race, ethnicity and class labels change when the agency changes them. A shaded span marks where a series was measured differently, and a hatched span where nothing was published. Neither is smoothed away.',
  },
] as const;

export const DATA_READING_LINKS: readonly { readonly href: string; readonly label: string }[] = [
  { href: '/lives', label: 'Lives' },
  { href: '/methodology', label: 'Methodology' },
  { href: '/stories', label: 'Stories' },
];
