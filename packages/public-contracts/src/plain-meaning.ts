/**
 * Plain-language "What this means" disclosures and shared reader-facing humanizers.
 *
 * Lives in `@repo/public-contracts` so `apps/web` and `apps/mobile` stay in lockstep on every
 * non-obvious term (evidence grades, location precision, presidential scorecards, federal HBCU
 * funding, disparity charts, legal status, and corrections) without inventing parallel copy.
 *
 * Voice rules (docs/ui/story.md & AGENTS.md):
 * - Declarative headings ("What this means", no rhetorical question mark).
 * - Speaker is "the archive" or impersonal, never "we" or "our".
 * - No em dashes, no exclamation points, no internal pipeline jargon.
 */

import { gradeForConfidence, type ConfidenceTier } from './evidence.js';

export type PlainMeaningKey =
  | 'evidenceGrades'
  | 'locationPrecision'
  | 'presidentScorecard'
  | 'hbcuFunding'
  | 'dataReading'
  | 'legalStatus'
  | 'correctionsFlow';

export type PlainMeaningEntry = {
  readonly id: PlainMeaningKey;
  readonly triggerLabel: 'What this means';
  readonly summary: string;
  readonly bullets: readonly string[];
  readonly learnMoreHref?: string;
  readonly learnMoreLabel?: string;
};

export const PLAIN_MEANING: Readonly<Record<PlainMeaningKey, PlainMeaningEntry>> = Object.freeze({
  evidenceGrades: {
    id: 'evidenceGrades',
    triggerLabel: 'What this means',
    summary:
      'Grades measure how many independent sources back a record, never a guess or percentage chance. Retracted claims do not count.',
    bullets: [
      'Well evidenced (Grade A): backed by two or more independent sources, not counting Wikipedia, Wikidata, or a record index row.',
      'Partly evidenced (Grade B): documented by one independent non-Wikipedia source, waiting on a second independent source.',
      'Thinly evidenced (Grade C): limited, low-confidence, Wikipedia-only, or index-only documentation; read the cited source directly.',
      'Not graded: no cited evidence grade has been assigned yet. When credible sources disagree, both values stay visible.',
    ],
    learnMoreHref: '/methodology',
    learnMoreLabel: 'Read full methodology',
  },

  locationPrecision: {
    id: 'locationPrecision',
    triggerLabel: 'What this means',
    summary:
      'The archive never draws a pin sharper than its sources support. Map marks show how exact the documented location is.',
    bullets: [
      'Solid dot (Documented site): sources name a specific building, address, or institution.',
      'Hollow ring (City, neighborhood, or area): sources place the record in a general area; the ring center is not a specific building.',
      'No pin (County or state only): documented at county or state scale without a street location.',
      'Living-person protection: current home addresses of living people are never published on a map or record.',
    ],
    learnMoreHref: '/methodology',
    learnMoreLabel: 'How locations are verified',
  },

  presidentScorecard: {
    id: 'presidentScorecard',
    triggerLabel: 'What this means',
    summary:
      'Scores measure official actions taken in office, weighted by how lasting the law or order was, not economic outcomes.',
    bullets: [
      'Each policy area runs from -2 (major documented harm) to +2 (major documented advance).',
      'Out of era: areas that did not exist during a presidency (such as modern federal agencies in the 1800s) are left unscored so totals stay fair.',
      'Structural vs. Equal lens: Structural gives more weight to constitutional amendments and federal laws than to temporary orders; Equal weights every scored area the same.',
      'Enslavement in office is always shown separately and is never cancelled out by later points.',
    ],
  },

  hbcuFunding: {
    id: 'hbcuFunding',
    triggerLabel: 'What this means',
    summary:
      'Federal HBCU funding is tracked separately from the presidential scorecard because Congress writes budgets while federal agencies spend them.',
    bullets: [
      'All dollar figures are adjusted to 2024 buying power so amounts from different decades can be compared honestly.',
      'Share of federal non-defense budget shows funding relative to the rest of non-defense discretionary spending.',
      'One-time pandemic relief (HEERF) and loan forgiveness are kept separate from recurring yearly funding.',
      'Blank years before modern federal HBCU programs stay blank rather than being plotted as zero.',
    ],
  },

  dataReading: {
    id: 'dataReading',
    triggerLabel: 'What this means',
    summary:
      'Each chart uses published federal or archival series. Two charts shown together document a pattern, not proof that one caused the other.',
    bullets: [
      'Median vs. average: the median is the middle household, so extreme wealth at the top does not distort it.',
      'Ratio (such as 9.1x): compares one group directly against another in the same year.',
      'Change since start (100): sets every group to 100 in the starting year so percent growth can be compared on one scale.',
      'Series notes mark inflation adjustments and Census category changes (such as the 2000 race-reporting shift).',
    ],
  },

  legalStatus: {
    id: 'legalStatus',
    triggerLabel: 'What this means',
    summary:
      'Legal status reflects the current standing of a statute, amendment, or court ruling in plain language for historical reference.',
    bullets: [
      'In force / Amended: still active law today, either as passed or updated by later statutes.',
      'Narrowed since: still on the books, but later court rulings or laws limited how it applies.',
      'Repealed, Struck down, Enjoined, or Overruled: ended or blocked by Congress or the courts.',
      'Reading citations: "21 U.S.C. § 841" points to Title 21, Section 841 of the U.S. Code; "347 U.S. 483" points to Volume 347, Page 483 of U.S. Supreme Court Reports.',
    ],
  },

  correctionsFlow: {
    id: 'correctionsFlow',
    triggerLabel: 'What this means',
    summary:
      'Every correction is reviewed by a person against primary sources. No account is required to submit or track one.',
    bullets: [
      'After submitting, you receive a receipt code to check review status at any time.',
      'Records are never silently rewritten: accepted fixes are logged publicly on the Errata page with what changed and why.',
      'When credible sources disagree, the archive documents the dispute rather than erasing one side.',
    ],
    learnMoreHref: '/errata',
    learnMoreLabel: 'View published errata',
  },
});

export function getPlainMeaning(key: PlainMeaningKey): PlainMeaningEntry {
  return PLAIN_MEANING[key];
}

/**
 * Plain-language label for a stored location precision token.
 * Matches P-03: never calls neighborhood, campus, block, city, county, or state an exact site.
 */
export function formatLocationPrecision(precision?: string | null): string {
  const token = (precision ?? '').trim().toLowerCase();
  switch (token) {
    case 'exact':
    case 'address':
    case 'street':
    case 'building':
    case 'site':
    case 'institution':
      return 'Documented site';
    case 'block':
      return 'Block area';
    case 'neighborhood':
      return 'Neighborhood area';
    case 'campus':
      return 'Campus area';
    case 'broad_site':
      return 'General area';
    case 'city':
      return 'City area';
    case 'county':
      return 'County area';
    case 'state':
      return 'Statewide';
    case 'region':
      return 'Regional';
    case 'national':
    case 'country':
      return 'National';
    default:
      return 'Area not specified';
  }
}

/**
 * One-sentence geographic precision honesty note for non-site records (P-03).
 */
export function formatLocationPrecisionNote(precision?: string | null): string {
  const token = (precision ?? '').trim().toLowerCase();
  switch (token) {
    case 'city':
      return 'Documented at the city level. Exact street location is not claimed.';
    case 'county':
      return 'Documented at the county level. Exact street location is not claimed.';
    case 'state':
      return 'Documented at the state level. Exact street location is not claimed.';
    case 'neighborhood':
      return 'Documented to this neighborhood. The ring center is not a specific building.';
    case 'campus':
      return 'Documented to this campus. The ring center is not a specific building.';
    case 'block':
      return 'Documented to this block. An exact street address is not claimed.';
    case 'broad_site':
      return 'Documented to this general area. Exact street location is not claimed.';
    case 'region':
      return 'Documented at the regional level. Exact street location is not claimed.';
    case 'national':
    case 'country':
      return 'Documented at the national level rather than a single address.';
    default:
      return 'Approximate area shown. Exact street location is not claimed.';
  }
}

/**
 * Plain-language evidence summary paired with grade letter so web and mobile speak one voice.
 */
export function formatEvidenceSummary(tier: ConfidenceTier | string | null | undefined): string {
  const grade = gradeForConfidence(tier ?? 'unrated');
  switch (grade) {
    case 'A':
      return 'Well evidenced (Grade A)';
    case 'B':
      return 'Partly evidenced (Grade B)';
    case 'C':
      return 'Thinly evidenced (Grade C)';
    default:
      return 'Not graded';
  }
}

/**
 * Plain-language relation label for entity links and story citations (P-02 honest typing).
 */
export function formatRelationLabel(
  relationType?: string | null,
  direction?: 'incoming' | 'outgoing' | null,
): string {
  const token = (relationType ?? '').trim().toLowerCase();
  switch (token) {
    case 'cites':
      return 'Cited in';
    case 'subject':
      return 'Featured in';
    case 'same_place':
      return 'Same place';
    case 'located_in':
      return direction === 'incoming' ? 'Contains' : 'Located in';
    case 'founded':
      return direction === 'incoming' ? 'Founded by' : 'Founded';
    case 'founded_by':
      return 'Founded by';
    case 'member_of':
      return direction === 'incoming' ? 'Member' : 'Member of';
    case 'affiliated_with':
      return 'Affiliated with';
    case 'participated_in':
      return direction === 'incoming' ? 'Participant' : 'Participated in';
    case 'associated_with':
      return 'Connected to';
    case 'caused':
      return direction === 'incoming' ? 'Caused by' : 'Caused';
    case 'enabled':
      return direction === 'incoming' ? 'Enabled by' : 'Enabled';
    case 'influenced':
      return direction === 'incoming' ? 'Influenced by' : 'Influenced';
    case 'preceded_by':
      return 'Preceded by';
    case 'followed_by':
      return 'Followed by';
    case 'nearby':
      return 'Nearby';
    case '':
      return 'Connected to';
    default: {
      const words = token.replace(/[_-]+/g, ' ').trim();
      return words.charAt(0).toUpperCase() + words.slice(1);
    }
  }
}

/**
 * Plain-language label for banned/challenged book report statuses.
 */
export function formatBookChallengeStatus(status?: string | null): string {
  const token = (status ?? '').trim().toLowerCase();
  switch (token) {
    case 'banned':
      return 'Banned';
    case 'restricted':
      return 'Restricted';
    case 'reported':
      return 'Reported';
    case 'rescinded':
      return 'Rescinded';
    case 'unknown':
    case '':
      return 'Status not stated';
    default:
      return token.charAt(0).toUpperCase() + token.slice(1);
  }
}
