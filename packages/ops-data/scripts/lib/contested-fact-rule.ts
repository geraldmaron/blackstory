/**
 * The one rule for a fact sources disagree on. Drafting, text review and the web fact check all
 * quote it, because three wordings once let a corrected record satisfy one gate by failing another.
 */
export const CONTESTED_FACT_RULE =
  'A fact that reliable sources disagree on (a date, place, number, name, cause, or a claim to ' +
  'be first, only, oldest or largest) is either left out or stated as a disagreement, with each ' +
  'value and the source that gives it. Picking one value does not settle it, and neither does ' +
  'naming a source for one value while leaving out the other. What an official record says ' +
  'about its own content (a register listing, a court judgment, a statute, a patent) is settled ' +
  'by that record, if it is the record for this subject and not a namesake and nothing later ' +
  'reversed it.';
