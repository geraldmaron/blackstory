/**
 * Static methodology copy.
 *
 * Written in plain, direct prose: every section opens on its rule, lists carry enumerations,
 * and every capability matches what the code enforces. No specific model or vendor is named.
 *
 * THE GRADE DEFINITIONS LIVE HERE AND NOWHERE ELSE. Every other page links to
 * `/methodology#evidence-grades` rather than restating them. They describe the one rule in
 * `packages/public-contracts/src/evidence.ts` (`confidenceTierFromEvidenceInputs`); if that rule
 * changes, these sentences change with it.
 */
export const METHODOLOGY_INTRO_LEDE =
  'A local agent handles daily triage, research, and drafting; an independent reviewer checks every claim word for word against saved source text; and nothing publishes until automated rules and the site owner clear it.';

export const METHODOLOGY_PAGE_SECTIONS: readonly {
  readonly id: string;
  readonly label: string;
}[] = [
  { id: 'how-a-record-gets-in', label: 'How a record gets in' },
  { id: 'how-the-archive-runs', label: 'How the archive runs day to day' },
  { id: 'evidence-grades', label: 'Evidence grades' },
  { id: 'editorial-standards', label: 'Editorial standards' },
  { id: 'how-a-point-is-drawn', label: 'How a point is drawn' },
  { id: 'how-it-holds-together', label: 'How it holds together' },
  { id: 'lives-across-decades', label: 'Lives across the decades' },
  { id: 'where-the-evidence-comes-from', label: 'Where the evidence comes from' },
  { id: 'living-person-protection', label: 'Living person protection' },
  { id: 'internet-archive', label: 'Internet Archive' },
] as const;

/* == How a record gets in ===================================================== */

export const ADMISSION_LEAD =
  'Before a record publishes, it has to be tied to a real place, backed by saved source text, and cleared by an independent reviewer that did not write it.';

/** The admission pipeline, in the order it runs. */
export const ADMISSION_STEPS = [
  {
    title: 'Found',
    body: 'A research batch or a reader tip turns up a subject and the sources that mention it.',
  },
  {
    title: 'Placed',
    body: 'The record is pinned to a state, county, city, campus, or documented site, never sharper than its source.',
  },
  {
    title: 'Checked',
    body: 'An independent reviewer checks each claim and sentence against a saved copy of the cited source.',
  },
  {
    title: 'Published',
    body: 'Automated privacy, duplicate, and grade checks run last, and the site owner publishes the batch.',
  },
] as const;

export const ADMISSION_GREEN_BOOK_NOTE =
  'Listings from the Negro Motorist Green Book skip the prose model check. A script confirms that the name, address, business type, and edition year match the New York Public Library digitized listing data, and labels each one as a registry listing. The address reflects that printed edition; the business may no longer exist.';

/** The maker's commitment, kept in first person. */
export const ADMISSION_OWNERSHIP =
  'Automated checks verify whether a source supports a sentence, and they can still miss an error inside the source itself. There is more history here than one person can read alone, so I built these rails and I answer for them. When a record gets something wrong, that is on me, and the fix is logged where you can read it.';

/** Five sequential gates every drafted record must pass before staging or release. */
export const VERIFICATION_GATES = [
  {
    step: '01',
    gate: 'Source capture',
    checks:
      'Fetches cited pages directly and keeps a private copy only while reuse terms allow it.',
    onFail: 'An unreachable, blocked, or unvetted host stops the claim.',
  },
  {
    step: '02',
    gate: 'Claim review',
    checks:
      'An independent reviewer checks each claim against the saved source text. Quoted words must match verbatim.',
    onFail: 'Any misquoted or unsupported claim is rejected and logged.',
  },
  {
    step: '03',
    gate: 'Wording lock',
    checks:
      'Every sentence in the summary and historical context ties back to an approved claim and locks to that exact wording.',
    onFail: 'Any later edit or stray fact clears the approval until re-checked.',
  },
  {
    step: '04',
    gate: 'Privacy & duplicates',
    checks:
      'Blocks living-person street addresses, unreviewed living people, withdrawn entries, and duplicate records.',
    onFail: 'The record stays off the public release.',
  },
  {
    step: '05',
    gate: 'Grade & publish',
    checks:
      'Calculates the A, B, or C grade from independent sources, queues the batch for owner review, and logs later fixes to Errata.',
    onFail: 'Held for the site owner before release.',
  },
] as const;

/** What the publish path holds every record to. */
export const METHODOLOGY_PUBLISH_RULES = [
  {
    title: 'Every claim comes with a source',
    body: 'Every public claim carries citations you can open, and the record carries a grade computed from the same rule across the site.',
  },
  {
    title: 'Sources that disagree stay disagreeing',
    body: 'When two sources conflict on a date, name, or fact, the record states the disagreement and attributes each reading. Neither citation is dropped to force a clean pass.',
  },
  {
    title: 'A fix never erases what it fixed',
    body: 'Corrections update the record in place and append a dated entry to the public errata log. Withdrawn records keep their address so old links explain what happened.',
  },
  {
    title: 'Living people stay off the map at home',
    body: 'Home addresses stay off public pages, and coordinates widen to a broader area before anything is drawn.',
  },
] as const;

export const VERIFICATION_STEPS = [
  'Verification starts with the records closest to the event or closest to when the institution or site existed.',
  'When primary material is thin, a claim must hold up against independent scholarship before it counts as corroborated.',
  'When sources contradict each other, the conflict stays visible in the text and citations.',
  'Post-release edits write a dated entry to the errata log so nothing changes without a public record.',
] as const;

/* == How the archive runs day to day ========================================== */

export const OPERATIONS_LEAD =
  'One person runs BlackStory with four separate roles: a local agent that handles daily research and triage, an independent reviewer that checks every claim, automated rules enforced in code, and the site owner who publishes.';

/** Separation of powers across the four operational roles. No vendor or model names. */
export const OPERATIONS_ROLES = [
  {
    step: '01',
    role: 'Local agent',
    scope: 'Daily research, triage, and drafting',
    handles: [
      'Reviews incoming reader tips, questions, and correction reports',
      'Picks thin records in small batches and checks saved source copies before fetching new pages',
      'Gathers missing evidence from archives and drafts cited summaries',
      'Tracks rejected claims, name mix-ups, and missing topics between batches',
    ],
    cannotDo: 'Cannot approve its own claims, override privacy rules, or publish directly.',
  },
  {
    step: '02',
    role: 'Independent reviewer',
    scope: 'Second-opinion claim and wording check',
    handles: [
      'Runs on a separate AI provider from the local agent, in an isolated session',
      'Reads only the record name, the proposed claim or summary, and the saved source text',
      'Rejects partial, guessed, or overstated claims and flags namesake mix-ups',
      'Logs every approval and rejection so nothing passes without a record',
    ],
    cannotDo: 'Never sees the local agent’s notes or reasoning, and cannot publish.',
  },
  {
    step: '03',
    role: 'Automated rules',
    scope: 'Hard checks enforced in code before saving',
    handles: [
      'Confirms every quoted passage appears word for word in the saved source text',
      'Locks approved wording so any later edit clears approval until re-checked',
      'Calculates the A, B, or C grade and blocks duplicates or living-person street addresses',
      'Drops expired source copies and clears text when a source is withdrawn',
    ],
    cannotDo: 'Cannot judge historical meaning or spot an error inside a primary source.',
  },
  {
    step: '04',
    role: 'Site owner',
    scope: 'Editorial policy, hard calls, and publishing',
    handles: [
      'Sets editorial policy, privacy limits, and which publishers count as independent',
      'Resolves held records, contested history, and living-person questions',
      'Reviews finished batches before publishing them to the live site',
      'Answers publicly for mistakes and signs off on major corrections',
    ],
    cannotDo: 'Cannot rewrite a live record without adding a public errata entry.',
  },
] as const;

export const OPERATIONS_DAY_TO_DAY = [
  'Work runs in small batches (around 50 records at a time) instead of open-ended scraping. After every two batches, the run pauses to audit rejected claims, name mix-ups, and missing topics.',
  'Saved source copies are checked before any new fetch runs, so the archive does not repeatedly hit libraries or re-read pages it already holds.',
  'If a batch shows an unusual number of rejected claims or weak sources, work stops until the root problem is fixed.',
  'Older records published before these checks existed are being re-checked and upgraded batch by batch rather than assumed complete.',
] as const;

/** Four-step accountability loop when a reader challenges a record. */
export const CORRECTION_LOOP_STEPS = [
  {
    step: '01',
    title: 'Report & receipt',
    body: 'A reader submits a correction or dispute at /corrections and receives a tracking receipt.',
  },
  {
    step: '02',
    title: 'Local agent triage',
    body: 'The local agent opens the submission, checks the cited sources, and gathers any missing evidence.',
  },
  {
    step: '03',
    title: 'Independent review',
    body: 'Any revised claim or wording goes back through the independent reviewer and verbatim quote check.',
  },
  {
    step: '04',
    title: 'In-place fix & errata',
    body: 'The live record updates and a dated entry publishes to /errata and its JSON and RSS feeds.',
  },
] as const;

/* == Evidence grades ========================================================== */

export const GRADES_LEAD =
  'Every record carries one letter: A, B, or C. One rule sets it from the strongest claim on the record, capped by how many independent sources back it.';

/**
 * The record grade, stated once. The letters are the ones the register, the map and every record
 * page print; "Not graded" is an absence of assessment, never a fourth letter.
 */
export const RECORD_GRADE_DEFINITIONS = [
  {
    grade: 'A',
    meaning:
      'The strongest claim is graded high, and two or more independent sources back the record.',
  },
  {
    grade: 'B',
    meaning:
      'A high claim that rests on one independent source, or medium claims backed by two or more.',
  },
  {
    grade: 'C',
    meaning: 'Low claims, or medium claims that rest on one independent source.',
  },
  {
    grade: 'Not graded',
    meaning:
      'No claim on the record cites a source yet. That means it has not been assessed, which is different from a poor grade.',
  },
] as const;

/** The rule's inputs, in words. */
export const GRADE_RULE_NOTES = [
  'Each claim carries its own level (high, medium, or low), and the record displays it beside that claim.',
  'Independent means a different publisher or upstream work. Wikipedia and the record’s own registry listing get cited when relevant, but neither counts toward the two.',
  'A grade always prints as a letter beside its lights, and the count of lit lights matches it, so you never have to read it from color alone.',
  'A grade measures source independence and closeness to the record. Crime statistics and violence-based framing never enter the grade.',
] as const;

/* == Editorial standards ====================================================== */

/** Defensibility rails: what a skeptical reader can hold any public record to. */
export const EDITORIAL_STANDARDS = [
  {
    title: 'A high-stakes claim needs two independent sources',
    body: 'Wikipedia and aggregators can bring a claim into review, but they cannot back it up alone. A second source has to be one that could have disagreed: different custody, a different method, or a different institution. Any "first," "only," or exclusion claim needs institutional or scholarly backing and a counter-search.',
  },
  {
    title: 'Quotes must match the saved source word for word',
    body: 'Every factual claim points to a saved source copy and quotes it verbatim. If the quote does not appear character for character in that text, automated rules reject it before it can be approved.',
  },
  {
    title: 'When the evidence is missing, the record waits',
    body: 'If saved sources cannot support a grounded entry, the record waits. Filler prose never replaces history that has not been sourced yet.',
  },
  {
    title: 'Summaries stay concise and grounded (160 to 1,200 characters)',
    body: 'Drafts target 250 to 700 characters, with hard limits at 160 and 1,200. A shorter best-effort draft is held back from release unless the search was exhausted and the reason is recorded.',
  },
  {
    title: 'Sundown towns and racial violence are documented history, not spectacle',
    body: 'Exclusion and violence are written from dated, sourced records. A record opens on what people built and why the place mattered before covering harm. No lurid detail appears, and a town is never described as it is today from a historical designation alone.',
  },
] as const;

/* == How a point is drawn ===================================================== */

export const PRECISION_LEAD =
  'A record is never drawn sharper than its sources support, and exact home addresses for living people stay off the map.';

export const PRECISION_CONTEXT =
  'Place organizes this archive. It is also the field most likely to expose a living person at their front door, so it carries the strictest bounds on the site.';

/**
 * The precision steps a public point can take, coarsest first. `precision` is the stored value the
 * figure passes to `recordMarkFor`, so the glyph each row draws is the map's own mark.
 */
export const PRECISION_LEVELS = [
  { level: 'State', precision: 'state', drawn: 'Counted in a statewide tag, no point' },
  { level: 'County', precision: 'county', drawn: 'Counted in a county tag, no point' },
  {
    level: 'City, neighborhood or campus',
    precision: 'campus',
    drawn: 'A hollow ring, never a dot',
  },
  { level: 'Institution or site', precision: 'institution', drawn: 'A solid dot at the site' },
  { level: 'Private residence', precision: null, drawn: 'Never drawn for a living person' },
] as const;

export const DIGNITY_RULES = [
  'Public precision runs from national down to a campus or documented institution. It never reaches a living person’s street address or home coordinates.',
  'A point is drawn no sharper than its stored public precision. A widened area is never labeled as an exact address.',
  'Violence-adjacent records never use red alarm hues or crime heat maps. Color is never the sole signal.',
  'When sources do not confirm whether a person is deceased, the archive treats them as living and withholds residential precision.',
  'Hard history is documented wherever sources support it, while the default view stays centered on presence: people, institutions, and places over time.',
] as const;

export const LIMITATION_RULES = [
  'Coverage is uneven across counties and decades. An empty stretch on the map does not mean nothing happened there; it means records have not cleared review yet.',
  'A single-source fact publishes with a lower grade so you can see how thin its backing is.',
  'Published agency statistics (Census, ACS, BJS, HMDA, SCF) carry their own collection limits and suppression rules.',
  'Web links decay. Where a source was archived, the snapshot link travels with the citation; where it was not, the gap stays visible.',
] as const;

/* == How it holds together ==================================================== */

export const STRUCTURE_LEAD =
  'One record holds a subject, individual claims, verifiable citations under each claim, and a single grade. The site renders that same catalog three ways.';

export const RECORD_ANATOMY_STEPS = [
  { title: 'Subject', body: 'The person, place, school, business, law, invention, or event.' },
  { title: 'Claims', body: 'One specific statement each, checked against saved source text.' },
  { title: 'Citations', body: 'The publishers, links, and archived snapshots under each claim.' },
  { title: 'Grade', body: 'One letter, set by claim strength and independent source count.' },
] as const;

export const CATALOG_VIEWS = [
  { title: 'Archive list', body: 'The released catalog as a filterable, sortable ledger.' },
  { title: 'Map', body: 'The same records, drawn strictly at the precision each one carries.' },
  {
    title: 'Record page',
    body: 'A single record in full, with its claims, citations, grade, and revision trail.',
  },
] as const;

/* == Lives across the decades ================================================= */

export const LIVES_METHOD_LEAD =
  'Lives places published federal statistics beside sourced voices, places, laws, and records, decade by decade, without inventing automated causal claims.';

/** The rules the Lives lede used to run together in one paragraph. */
export const LIVES_METHOD_POINTS = [
  'Full decade and region tables sit in the evidence appendix.',
  'Every figure names the exact population or household group it counts.',
  'When a page describes how life felt, it quotes a named speaker with attribution.',
  'Laws and policies appear beside measured indicators as context, never as an automated claim of percent effect.',
  'From 1913 on, published incomes are restated in comparison-year dollars using CPI-U-RS without inventing historical price tags.',
] as const;

export const LIVES_METHOD_RULES = [
  {
    title: 'Who is counted comes first',
    body: 'Every measure states the people or households it describes. Tenure and household income stay household measures, and schooling names its age range.',
  },
  {
    title: 'Published, derived, and modeled stay labeled',
    body: 'Observed figures come directly from agency tables. Derived income uses chained CPI-U-RS. Modeled affordability compares rent or home value to same-year income and is marked as modeled.',
  },
  {
    title: 'A topic appears only when sourced',
    body: 'Housing, school, policy, justice, testimony, and war appear only once sourced material exists for them. Missing stretches state what was searched rather than hiding behind placeholders.',
  },
  {
    title: 'Every group is drawn on the same scale',
    body: 'Comparison bars share the same baseline and height so gaps read honestly by eye. Statutes appear on their own cards with sources rather than stapled to a gap as proof of causation.',
  },
  {
    title: 'How a voice reached the page',
    body: 'Each account states whether the words were written by the speaker, told to an interviewer, or reported by an observer, naming the recorder. Audio plays from its holding archive and is never copied here.',
  },
  {
    title: 'No community review yet',
    body: 'No community reviewer has read the first-person accounts on Lives yet, and as of September 2026 that review has not been requested. When it happens, this note will name who reviewed them and what changed.',
  },
] as const;

/**
 * The lineage of the Portrait view some Data figures have (docs/ui/DESIGN.md section 9.5). The
 * same credit stands under each Portrait.
 */
export const FIGURE_LINEAGE_CREDIT =
  'Portrait views on Data follow the graphic forms W.E.B. Du Bois created for the 1900 Paris Exposition, drawn from the same underlying tables as the standard charts.';

/* == Where the evidence comes from ============================================ */

/** Canonical public source-library room. Methodology keeps a hash handoff for old links. */
export const METHODOLOGY_SOURCE_LIBRARY_HREF = '/sources';

export const SOURCE_LIBRARY_LEAD =
  'Every public claim traces to a publisher you can open. The source library lists every cited publisher and how many records rely on it.';

/** The evidence chain from discovery to a reader-facing citation. */
export const SOURCE_LINEAGE_STAGES = [
  {
    title: 'Research run',
    body: 'A research batch turns up a claim and the page it came from.',
  },
  {
    title: 'Capture',
    body: 'The cited page is fetched and saved privately for review, or linked to a Wayback snapshot, so link rot does not erase verification.',
  },
  {
    title: 'Citation',
    body: 'The claim keeps its publisher, link, source identity, and exact quote.',
  },
  {
    title: 'Record',
    body: 'The citation reaches the public page with its grade and clickable bibliography.',
  },
] as const;

/**
 * Publisher kinds the source registry recognizes. Examples name real agencies and archives
 * already cited on Data and record pages.
 */
export const SOURCE_PUBLISHER_KINDS = [
  {
    kind: 'Government archive',
    body: 'Federal and state archives, registers, and custody systems holding primary records.',
    examples: 'National Archives, Library of Congress, NPS National Register of Historic Places',
  },
  {
    kind: 'Government agency',
    body: 'Statistical and regulatory series published directly by a public agency.',
    examples:
      'U.S. Census Bureau, Bureau of Justice Statistics, HUD, Federal Reserve Board, U.S. Sentencing Commission',
  },
  {
    kind: 'Court or legal',
    body: 'Opinions, dockets, statutes, and filed legal repositories.',
    examples: 'U.S. Statutes at Large, state supreme courts, federal district archives',
  },
  {
    kind: 'Academic library or archive',
    body: 'University presses, digital special collections, and curated finding aids.',
    examples: 'IPUMS NHGIS, state historical society collections, HBCU archives',
  },
  {
    kind: 'Museum and heritage nonprofit',
    body: 'Collecting institutions and heritage trusts that document their provenance.',
    examples: 'Smithsonian collections, state heritage trusts, local historical societies',
  },
  {
    kind: 'News and reference',
    body: 'Vetted newspapers and edited reference works. Useful as leads or context, and held to independent corroboration for high-stakes claims.',
    examples: 'Black press archives, regional newspapers, state encyclopedias, NPR',
  },
] as const;

export const SOURCE_CORROBORATION_GROUPS = {
  counts: [
    'Federal & state archives (NARA, LOC, NPS)',
    'Public agency data (Census, BJS, HUD, Fed)',
    'Courts, statutes & filed legal records',
    'Universities, HBCU & historical society archives',
    'Museums, heritage trusts & vetted newsrooms',
  ],
  discoveryOnly: [
    'Wikipedia & Wikidata (discovery leads only)',
    'Scraped aggregators & mirror directories',
    'Unrecognized hosts without authority review',
    'Same-publisher copies or syndicated reprints',
  ],
} as const;

/* == Living person protection ================================================= */

export const METHODOLOGY_DIGNITY_LINE =
  'People are named with the role, place, and time the sources give them. Nobody here is background texture for a map.';

export const LIVING_LEAD =
  'When sources do not confirm whether someone is deceased, the archive treats them as living and holds residential details back.';

/* == Internet Archive ========================================================= */

export const INTERNET_ARCHIVE_LEAD =
  'BlackStory links out to preserved snapshots. It never republishes full third-party web pages.';
