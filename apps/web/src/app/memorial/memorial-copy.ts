/**
 * User-facing copy for the /memorial edition. Dignity-first; incomplete by design.
 */
import { CORRECTIONS_CONTACT } from '../../lib/config/contact';

export const MEMORIAL_PAGE_DESCRIPTION =
  'Names of people killed or harmed by police violence and racial terror, listed alphabetically. The list is incomplete, and always will be.';

/**
 * The held message, set above the names. Rewritten on 2026-12-09 after the owner called the
 * 2026-11-22 lines AI slop; not yet read back by the owner. Check before changing it again.
 *
 * No "we": the lines speak about the names, to the reader, and nobody speaks for a group.
 */
export const MEMORIAL_HELD_MESSAGE_LINES = [
  'Say their names.',
  'Some made the news. Most never did.',
  "Every one of them was somebody's family.",
  'This list is not finished.',
] as const;

export const MEMORIAL_LIST_NOTE = `This list is incomplete and always will be. If a name belongs here and is missing, send the evidence through Submit, or write to ${CORRECTIONS_CONTACT}.`;

/**
 * The content note (docs/ui/DESIGN.md 9.4). Never over the wall: it sits above the names list and,
 * in its short form, beside a link that leads here. New copy, 2026-11-23, not yet read by the owner.
 */
export const MEMORIAL_CONTENT_NOTE =
  'This memorial holds the names of people killed or harmed by police violence and racial terror. The list gives a name, a year and a place, and no description of what happened.';

export const MEMORIAL_LINK_NOTE =
  'It names people killed or harmed by police violence and racial terror.';

/** Printed under the list. The sources are the ones recorded in docs/research/memorial-names-wall.sources.json. */
export const MEMORIAL_PROVENANCE =
  'Sources for these names: The Guardian, The Counted; The Washington Post, Fatal Force; the Southern Poverty Law Center, Civil Rights Memorial; cases documented by the NAACP and the Equal Justice Initiative; and Wikipedia’s lists of lynching victims and of unarmed African Americans killed by law enforcement. BlackStory, Memorial.';
