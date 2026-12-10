/**
 * User-facing copy for `/data`. Centralized so voice tests can read every string in one place,
 * and so the section JSX stays readable.
 *
 * Speaker: the archive describing what its figures do and do not carry. No first person here.
 */
import type { FigureId } from '../../components/data/figures/registry';
import { METHODOLOGY_SOURCE_LIBRARY_HREF } from '../methodology/methodology-copy';

export const DATA_PAGE_DESCRIPTION =
  'Census counts of the Black population by decade, how class and conditions compared across race from the 1870s, and published wealth, housing, credit, justice, health, work and voting indicators. Every figure names the series behind it and shows the numbers.';

export const DATA_INTRO = {
  lede: 'Census counts from 1790 to 2020, then wealth, housing, justice, health, work and the vote as each agency published them.',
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
    lede: 'Each census count of the Black population, its share of the country, and the change from 2010 to 2020.',
  },
  lives: {
    title: 'Lives across the decades',
    lede: 'How Black, white and Hispanic Americans compared on a home, a school, a job and the count itself, decade by decade, with the rules in force.',
  },
  gaps: {
    title: 'Measured gaps',
    lede: 'Wealth, housing, justice, health, work and the vote, as agencies published them. These series don’t line up with the census decades. Each one keeps its own place and period.',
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
  { id: 'vote', label: 'The vote' },
] as const;

/** Which registry figures stand under which heading, in reading order. */
export const DATA_FIGURE_GROUPS = {
  counted: ['D-01', 'D-02', 'D-03', 'D-04', 'D-05'],
  wealth: ['D-06', 'D-07', 'D-08', 'D-09'],
  // The nation first, then Cook County as the one county the page follows.
  housing: ['D-12', 'D-11', 'D-10', 'D-13'],
  justice: ['D-14', 'D-15', 'D-17', 'D-26', 'D-18', 'D-16'],
  health: ['D-19', 'D-20'],
  work: ['D-21', 'D-22', 'D-23'],
  vote: ['D-24', 'D-25'],
} as const satisfies Record<string, readonly FigureId[]>;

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

/** Handoff from Data to the Methodology source-library section. */
export const DATA_SOURCE_LIBRARY_HANDOFF = {
  href: METHODOLOGY_SOURCE_LIBRARY_HREF,
  label: 'Where these figures come from',
} as const;

/** The reading rules. Not numbered: they hold at once, not in sequence. */
export const DATA_READING_RULES = [
  {
    title: 'Published, not derived',
    body: 'Every series here is published by the agency named beneath it. Nothing is drawn from the archive of records, and nothing is interpolated between the years an agency reported. Where a figure states a multiple, it is one published value divided by the other.',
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
