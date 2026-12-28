/**
 * The one rule for a fact sources disagree on. Drafting, text review and the web fact check all
 * quote it, because three wordings once let a corrected record satisfy one gate by failing another.
 * Sources are weighted: without that, any outlier page forced a true specific out of the record
 * (the 2026-12-26 eval: thirteen trips and seventy people cut over a children's page saying 300).
 * A slight gap between top sources is not contested (owner decision 2026-12-26): ranges such as
 * "about two dozen killed" passed the web check and the blind audit then asked for "26" back.
 */
export const CONTESTED_FACT_RULE =
  'A fact (a date, place, number, name, cause, or a claim to be first, only, oldest or largest) ' +
  'is contested only when sources of equal standing disagree on it. Standing, highest first: ' +
  '(1) the record of the fact itself, such as a court opinion, statute, register entry, patent ' +
  'or a document made at the time, and research by historians, archives, museums or agencies ' +
  'that study this subject; (2) established news and reference works; (3) pages written for ' +
  'children, tourism or commemoration, and unsigned or undated pages. When a higher-standing ' +
  'source gives a value and only lower-standing sources differ, the fact is not contested: ' +
  'state that value plainly and leave the other out. A count or account that the authorities ' +
  'involved made at the time does not outrank later research that disputes it; that is a real ' +
  'disagreement. When sources of the same standing differ only slightly on a date or a count ' +
  '(a year or two apart, or a few in a count of dozens), the fact is not contested either: ' +
  'state the one value that the best source cited for it gives, plainly, with no range and no ' +
  'hedge such as "about". The best source is the one closest to the record of the fact: the ' +
  'body that kept it, or the institution that studies this subject. A wider gap, or any ' +
  'disagreement about a name, a place, a cause, or a claim to be first, only, oldest or ' +
  'largest, is contested. A contested fact is either left out or stated as a disagreement, with each ' +
  'value and the source that gives it, or as one plain range that covers the values the best ' +
  'sources give. Picking one value does not settle it, and neither does naming a source for ' +
  'one value while leaving out the other. What an official record says ' +
  'about its own content (a register listing, a court judgment, a statute, a patent) is settled ' +
  'by that record, if it is the record for this subject and not a namesake and nothing later ' +
  'reversed it.';
