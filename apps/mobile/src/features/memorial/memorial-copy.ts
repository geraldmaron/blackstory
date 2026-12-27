/**
 * User-facing copy for native Memorial, aligned verbatim with `apps/web/src/app/memorial/memorial-copy.ts`.
 * Dignity-first; incomplete by design. No em dashes.
 */
export const MEMORIAL_INTRO = {
  title: 'Memorial',
} as const;

export const MEMORIAL_HELD_MESSAGE_LINES = [
  'Say their names.',
  'Some made the news. Most never did.',
  "Every one of them was somebody's family.",
  'This list is not finished.',
] as const;

export const MEMORIAL_CONTENT_NOTE =
  'This memorial holds the names of people killed or harmed by police violence and racial terror. Each entry gives a name, a year, and a place, and no description of what happened.';

export const MEMORIAL_PROVENANCE =
  'Sources for these names: The Guardian, The Counted; The Washington Post, Fatal Force; the Southern Poverty Law Center, Civil Rights Memorial; cases documented by the NAACP and the Equal Justice Initiative; and Wikipedia’s lists of lynching victims and of unarmed African Americans killed by law enforcement. BlackStory, Memorial.';

export const MEMORIAL_LIST = {
  title: 'Names',
  lede: 'Alphabetical. Search by name, year, or place. Where this archive also holds a record, the name opens it.',
  searchPlaceholder: 'Find a name, year, or place…',
  emptyTitle: 'No names matched',
  emptyBody: 'Try a broader spelling or clear the search.',
  note: 'This list is incomplete and always will be. If a name belongs here and is missing, send the evidence through Submit, or write to gerald@blackstory.app.',
  standaloneNote: 'Each name stands on its own, never as a map pin or a counter.',
} as const;

export const MEMORIAL_ACTIONS = {
  methodology: 'How names are held',
  submit: 'Submit a name',
  submitHint: 'Opens contribution and correction options',
} as const;
