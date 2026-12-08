/**
 * Locate one Green Book listing in its NYPL source file and build the claim and summary a
 * listing-tier record carries. Shared by the stager and the registry-exact reviewer so both read
 * the source the same way.
 *
 * Two source shapes exist (see provenance.sourceUrl on lane=greenbook rows):
 *   1947  geojson, each feature's properties read  "name": "X", "address": "Y", ... "year": 1947,
 *         "city": "C", "state": "S", "category": "K"
 *   1956  {"rows": [["X", "Y, City, ST ZIP", "K", "1956", [lat, lng]], ...]}
 * Anything that does not match exactly once returns null, so the caller fails closed.
 */
export type ListingFacts = {
  readonly name: string;
  readonly address: string;
  readonly category: string;
  readonly year: number;
  readonly city: string;
  readonly state: string;
};

const STATE_NAMES: Readonly<Record<string, string>> = {
  AL: 'Alabama',
  AK: 'Alaska',
  AZ: 'Arizona',
  AR: 'Arkansas',
  CA: 'California',
  CO: 'Colorado',
  CT: 'Connecticut',
  DE: 'Delaware',
  DC: 'District of Columbia',
  FL: 'Florida',
  GA: 'Georgia',
  HI: 'Hawaii',
  ID: 'Idaho',
  IL: 'Illinois',
  IN: 'Indiana',
  IA: 'Iowa',
  KS: 'Kansas',
  KY: 'Kentucky',
  LA: 'Louisiana',
  ME: 'Maine',
  MD: 'Maryland',
  MA: 'Massachusetts',
  MI: 'Michigan',
  MN: 'Minnesota',
  MS: 'Mississippi',
  MO: 'Missouri',
  MT: 'Montana',
  NE: 'Nebraska',
  NV: 'Nevada',
  NH: 'New Hampshire',
  NJ: 'New Jersey',
  NM: 'New Mexico',
  NY: 'New York',
  NC: 'North Carolina',
  ND: 'North Dakota',
  OH: 'Ohio',
  OK: 'Oklahoma',
  OR: 'Oregon',
  PA: 'Pennsylvania',
  RI: 'Rhode Island',
  SC: 'South Carolina',
  SD: 'South Dakota',
  TN: 'Tennessee',
  TX: 'Texas',
  UT: 'Utah',
  VT: 'Vermont',
  VA: 'Virginia',
  WA: 'Washington',
  WV: 'West Virginia',
  WI: 'Wisconsin',
  WY: 'Wyoming',
};

const escape = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');

export function stateName(raw: string): string {
  const trimmed = raw.trim();
  return STATE_NAMES[trimmed.toUpperCase()] ?? trimmed;
}

/** The postal code for a state named either way; undefined when the row names no known state. */
export function stateCode(raw: string): string | undefined {
  const name = stateName(raw).toLowerCase();
  return Object.keys(STATE_NAMES).find((code) => STATE_NAMES[code]?.toLowerCase() === name);
}

/**
 * Why a listing cannot be trusted as transcribed, or null. The 1956 file lost its punctuation:
 * "&" became "46", an apostrophe "47", a half in a house number a trailing "46", and the hyphen in
 * a number range a space. The source agrees with itself on these, so exact matching cannot see them.
 */
export function transcriptionDefect(facts: ListingFacts): string | null {
  if (/\b46\b|[A-Za-z]47|[[\]?]/u.test(facts.name)) return 'garbled name';
  if (/[[\]?]/u.test(`${facts.address}${facts.city}`)) return 'editorial mark in address';
  if (facts.year === 1956 && /^\d+46 /u.test(facts.address)) return 'house number may hide a half';
  if (/^\d+ \d+ /u.test(facts.address)) return 'house number range lost its hyphen';
  return null;
}

const ADDRESS_WORDS: Readonly<Record<string, string>> = {
  street: 'st',
  streets: 'st',
  avenue: 'ave',
  boulevard: 'blvd',
  square: 'sq',
  north: 'n',
  south: 's',
  east: 'e',
  west: 'w',
  northeast: 'ne',
  northwest: 'nw',
  southeast: 'se',
  southwest: 'sw',
  first: '1st',
  second: '2nd',
  third: '3rd',
  fourth: '4th',
  fifth: '5th',
  sixth: '6th',
  seventh: '7th',
  eighth: '8th',
  ninth: '9th',
};

/** One key per building, so a business printed in both editions is recognized as one place. */
export function listingPlaceKey(facts: ListingFacts): string {
  const address = facts.address
    .toLowerCase()
    .replace(/\./gu, '')
    .split(/\s+/u)
    .map((word) => ADDRESS_WORDS[word] ?? word)
    .join(' ');
  return `${address}|${facts.city.toLowerCase()}|${stateName(facts.state).toLowerCase()}`;
}

// The same two source files are searched once per listing, so keep their collapsed form.
const normalizedCache = new Map<string, string>();
function normalized(raw: string): string {
  let hit = normalizedCache.get(raw);
  if (hit === undefined) {
    if (normalizedCache.size >= 4) normalizedCache.clear();
    hit = raw.replace(/\s+/gu, ' ');
    normalizedCache.set(raw, hit);
  }
  return hit;
}

/** Verbatim passages from `source` that together state every fact the claim asserts. */
export function listingQuotes(rawSource: string, facts: ListingFacts): string[] | null {
  // The ledger compares quotes with whitespace runs collapsed, and the 1947 file is pretty-printed.
  const source = normalized(rawSource);
  const name = JSON.stringify(facts.name);
  const category = JSON.stringify(facts.category);
  if (facts.year === 1947) {
    const first = `"name": ${name}, "address": ${JSON.stringify(facts.address)}`;
    if (source.split(first).length !== 2) return null;
    const rest = source.slice(source.indexOf(first) + first.length, source.indexOf(first) + 2000);
    const second = new RegExp(
      `"year": 1947, "city": ${escape(JSON.stringify(facts.city.toUpperCase()))}, "state": ${escape(JSON.stringify(stateName(facts.state).toUpperCase()))}, "category": ${escape(category)}`,
      'u',
    ).exec(rest);
    return second ? [first, second[0]] : null;
  }
  if (facts.year === 1956) {
    const code = stateCode(facts.state);
    if (code === undefined || facts.city === '') return null;
    const place = `, ${escape(JSON.stringify(facts.city).slice(1, -1))}, ${code}\\b`;
    const pattern = new RegExp(
      `\\[${escape(name)}, "${escape(JSON.stringify(facts.address).slice(1, -1))}${place}[^"]*", ${escape(category)}, "1956"`,
      'gu',
    );
    const hits = source.match(pattern);
    return hits?.length === 1 ? [hits[0] as string] : null;
  }
  return null;
}

/** The guide's title as printed on the edition's cover; "Motorist" was gone by 1956. */
export function editionTitle(year: number): string {
  return year >= 1956 ? "Negro Travelers' Green Book" : 'Negro Motorist Green Book';
}

export function listingClaim(facts: ListingFacts): string {
  return (
    `Listed in the ${facts.year} edition of the ${editionTitle(facts.year)} as a ` +
    `${facts.category.toLowerCase()} at ${facts.address}, ${facts.city}, ${stateName(facts.state)}.`
  );
}

export function listingSummary(facts: ListingFacts): string {
  return `${facts.name} was ${listingClaim(facts).replace(/^Listed/u, 'listed')}`;
}

/** The listing facts as imported from the NYPL file; the only input every Green Book check reads. */
export function listingFactsFromRow(
  displayName: string,
  provenance: Readonly<Record<string, unknown>>,
): ListingFacts {
  return {
    name: displayName,
    address: String(provenance.historicAddress ?? '')
      .split(',')[0]!
      .trim(),
    category: String(provenance.sourceCategory ?? ''),
    year: Number(provenance.editionYear),
    city: String(provenance.sourceCity ?? '').trim(),
    state: stateName(String(provenance.sourceState ?? '')),
  };
}

/**
 * True when the public text is nothing but the verified listing restated: the summary is exactly
 * the generated sentence and the record carries exactly the one generated claim. Any extra word
 * or claim returns false, so that text goes to the model reviewer instead.
 */
export function isRestatedListing(input: {
  readonly displayName: string;
  readonly provenance: Readonly<Record<string, unknown>>;
  readonly summary: string;
  readonly historicalContext?: string | undefined;
  readonly impactStatement?: string | undefined;
  readonly claims: readonly { readonly object: unknown }[];
}): boolean {
  if (requiresPrimaryScanReview(input.provenance)) return false;
  const facts = listingFactsFromRow(input.displayName, input.provenance);
  return (
    input.summary.trim() === listingSummary(facts) &&
    (input.historicalContext ?? '').trim() === '' &&
    (input.impactStatement ?? '').trim() === '' &&
    input.claims.length === 1 &&
    input.claims[0]?.object === listingClaim(facts)
  );
}

/** How the listing's source reads on the page, in place of the raw file host it is fetched from. */
export function listingCitation(year: number): { citationSource: string; citationLabel: string } {
  return {
    citationSource: 'New York Public Library',
    citationLabel: `${editionTitle(year)}, ${year} edition`,
  };
}

/** A source discrepancy is not cleared by re-matching the same derived registry. */
export function requiresPrimaryScanReview(provenance: Readonly<Record<string, unknown>>): boolean {
  return Object.prototype.hasOwnProperty.call(provenance, 'primaryScanCorrection');
}
