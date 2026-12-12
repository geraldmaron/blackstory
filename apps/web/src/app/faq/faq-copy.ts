/**
 * `/faq` copy.
 *
 * The questions are the ones a stranger actually asks in the first two minutes, in their own
 * words, including the two that are uncomfortable to answer: who is behind this, and how much of
 * it is machine-made. A marketing question ("What makes BlackStory different?") is not a question
 * anybody has ever typed, and none is here.
 *
 * VOICE. Same split as `/about`. An answer that states how the system behaves is impersonal; an
 * answer that is a person's choice, limit or invitation is first person, because one person runs
 * this and the honest answer to "will this last" is his to give. Nothing here says "we".
 *
 * EVERY ANSWER IS CHECKABLE. Nothing is described here that the repository does not already do:
 *   - grades: defined once, on `/methodology` (`RECORD_GRADE_DEFINITIONS` in
 *     `app/methodology/methodology-copy.ts`); this page links there rather than restating them
 *   - precision and dignity rules: `methodology-copy.ts` (`DIGNITY_RULES`)
 *   - coverage honesty: `methodology-copy.ts` (`LIMITATION_RULES`) and `components/story/story-copy.ts`
 *   - corrections, receipt code, one appeal: `app/corrections/CorrectionsSections.tsx`
 *   - leads reviewed before publication: the `/submit` registry entry and `about-copy.ts`
 *   - incoming mail: kept in quarantine (`createQuarantinedSubmission`, `excludeFromTraining`).
 *     Screening is not a publish gate. Agent sessions use `blackstory-intake-review`.
 *   - the writing pipeline: `docs/content/neo-voice.md` Part VIII,
 *     `docs/methodology/chapter-fact-validation.md`, the `blackstory-prose-review` and
 *     `blackstory-ringer-review` skills, and the gates in `packages/ops-data/scripts/stories.ts`
 *   - cover plates: `brand/cover-lock/v1/README.md`
 *   - the citation command: `components/patterns/command-palette/command-registry.ts`
 * If an answer here ever outruns those files, the answer is wrong, not the files.
 *
 * NO MODEL NAMES, NO VERSIONS. Naming a vendor dates the page and tells a reader nothing they can
 * check. What matters is which decisions a machine is allowed to make, and that does not change
 * when the tooling does.
 */

import { MAKER } from '@repo/config';
import { SUPPORT_CONTACT } from '../../lib/config/contact';

export type FaqLink = {
  readonly href: string;
  readonly label: string;
};

export type FaqEntry = {
  /** The question as a reader would type it. */
  readonly question: string;
  /** Consecutive paragraphs. Two is common, one is fine, four is a sign the answer is dodging. */
  readonly answer: readonly string[];
  /** Where to go next. Rendered as a quiet row under the answer, never as a call to action. */
  readonly links?: readonly FaqLink[];
};

export type FaqSection = {
  /** Anchor id, also used by the contents list beside the page. */
  readonly id: string;
  readonly heading: string;
  readonly entries: readonly FaqEntry[];
};

export const FAQ_LEDE =
  'Direct answers about who runs BlackStory, how AI is used, how records are checked, and how to report an error.';

/** A question's own address on the page: its words, lowercased and hyphenated. */
export function faqEntryId(entry: Pick<FaqEntry, 'question'>): string {
  return entry.question
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export const FAQ_SECTIONS: readonly FaqSection[] = [
  {
    id: 'who-runs-this',
    heading: 'Who runs this',
    entries: [
      {
        question: 'Who makes this?',
        answer: [
          'Gerald Dagher. There is no staff or parent organization behind BlackStory.',
          'I work as a product manager. My background and links to my personal site are on the About page.',
        ],
        links: [
          { href: '/about#stance', label: 'How I approach this' },
          { href: MAKER.url, label: 'geralddagher.com' },
        ],
      },
      {
        question: 'Is this a museum, a university project or a nonprofit?',
        answer: [
          'No. BlackStory is an independent project that publishes public historical records with their sources attached.',
          'Because no institution vouches for the site, every claim links directly to the source behind it so you can verify it yourself.',
        ],
      },
      {
        question: 'Why is this only Black history?',
        answer: [
          "Because that is the scope of this archive. Focusing on Black history is not anti-white and is not an argument against anyone else's history. Choosing what to include is still an editorial decision, so every record carries its citations and lets you draw your own conclusions.",
        ],
        links: [{ href: '/about#stance', label: 'How I approach this' }],
      },
      {
        question: 'Can I help build this?',
        answer: [
          `Yes. I work on BlackStory in my evenings, so outside leads and corrections help directly. Use the lead or correction form for specific records. For partnerships or anything else, email ${SUPPORT_CONTACT}.`,
        ],
        links: [
          { href: '/about#contribute', label: 'Add to it' },
          { href: '/submit', label: 'Submit a lead' },
          { href: `mailto:${SUPPORT_CONTACT}`, label: SUPPORT_CONTACT },
        ],
      },
    ],
  },
  {
    id: 'ai',
    heading: 'AI and automation',
    entries: [
      {
        question: 'Is the history on this site generated by AI?',
        answer: [
          'Partly. The history comes from sources including archives, agency databases, court reporters, library catalogs, National Register nominations, and published scholarship. AI does much of the work of finding those sources, reading them, and drafting record summaries and articles. Every accepted claim lists its citations so you can check the underlying record.',
          "A citation lets you verify a claim, but it does not guarantee zero errors. I don't read every record against its sources myself. If a record does not match its source, report it and I will fix it.",
        ],
        links: [{ href: '/methodology', label: 'How a record gets in' }],
      },
      {
        question: 'So where is AI actually used?',
        answer: [
          'AI helps find and read sources, drafts record summaries and articles under a written style guide, and checks proposed claims against captured source documents. That check tests whether a source supports a claim, though it can still miss errors in the original source.',
          "Listings from the Negro Motorist Green Book skip the AI check. Those records come from the New York Public Library's digitized directory data and include only the printed business name, type, street address, and edition year. A script verifies that all four match the library data, and each entry is labeled as a registry listing.",
          "I don't inspect every record by hand, but I read every correction and lead myself and publish fixes openly.",
        ],
      },
      {
        question: 'Does AI read what I send?',
        answer: [
          'Incoming leads, corrections, and emails are kept and run through an automated screen before they reach my regular queue. Sites covering Black history attract coordinated abuse, so likely-hate messages are held aside separately. Everything sent remains reviewable, and held mail never goes live.',
          'That screen only filters abuse. It does not decide whether a historical claim is true or whether a record gets published.',
        ],
        links: [
          { href: '/privacy#corrections', label: 'Corrections and leads' },
          { href: '/submit', label: 'Submit a lead' },
        ],
      },
      {
        question: 'What happens to a chapter after the draft?',
        answer: [
          'Every chapter goes through two editorial reviews and automated checks before release. First, a review checks the draft line by line against the written style guide for accuracy and respectful framing. Second, a separate critical review looks for unsupported claims, overstated language, or misleading omissions. Any finding from that review blocks publication until it is resolved.',
          'Automated code checks then verify source tiers, citation links, and length. Finally, a person triggers the release. Style edits never override evidence requirements.',
        ],
      },
      {
        question: 'Are the drawings on the articles AI images?',
        answer: [
          'No. Every article cover is a scan of a drawing made on paper with ink.',
          'The publishing check rejects any cover whose file, link, or caption points to a stock library or an image generator.',
        ],
      },
    ],
  },
  {
    id: 'records',
    heading: 'How a record gets in',
    entries: [
      {
        question: 'How does something end up on the map?',
        answer: [
          'First, sources are gathered for a proposed record. Next, an AI check tests each claim against those sources (Green Book entries are instead verified directly against the digitized directory data). Automated checks then confirm the record meets publication rules. When credible sources disagree, the record keeps both accounts instead of picking one.',
        ],
        links: [
          { href: '/methodology', label: 'The full method' },
          { href: '/sources', label: 'Source library' },
        ],
      },
      {
        question: 'What does the grade on a record mean?',
        answer: [
          'The grade (A, B, or C) shows how strongly the cited sources support the record. Records without a cited claim yet are marked Not graded. Grades are always printed as letters so they do not rely on color alone.',
          'The methodology page defines each grade and what moves a record up or down.',
        ],
        links: [{ href: '/methodology#evidence-grades', label: 'What the grades mean' }],
      },
      {
        question: 'Why is there almost nothing near me?',
        answer: [
          'Coverage reflects both which historical documents survived and what has been researched so far. Church minutes, school registers, deeds, and National Register nominations are dense in some counties and sparse or lost in others.',
          'An empty area on the map only means BlackStory has not published records there yet. If you know of documented local history that is missing, submit a lead.',
        ],
        links: [{ href: '/submit', label: 'Send a lead' }],
      },
      {
        question: 'Why is the pin in the middle of a county instead of on the building?',
        answer: [
          'Either the source only names the county, or a sharper pin would expose a living private person’s home address.',
          'Public map pins stop at city, campus, or institution precision. Widened coordinates are never labeled as an exact address, and the record page states the precision level.',
        ],
      },
    ],
  },
  {
    id: 'when-it-is-wrong',
    heading: 'Corrections and leads',
    entries: [
      {
        question: 'I found a mistake. What do I do?',
        answer: [
          'Submit it through the corrections form. You will receive a receipt code; save it, because it is the only way to check the status of your report.',
          'I review each report against the published sources. Accepted fixes update the record and appear in the public errata with the previous wording preserved. If a report is closed and you disagree, you can file one appeal using the same receipt code.',
        ],
        links: [
          { href: '/corrections', label: 'Request a correction' },
          { href: '/errata', label: 'Public errata' },
        ],
      },
      {
        question: 'Is some of this going to be wrong?',
        answer: [
          'Yes. With thousands of records and one person running the project, mistakes happen. When an error is caught, the record is updated and the change is logged in the public errata with the earlier wording intact.',
        ],
        links: [
          { href: '/corrections', label: 'Request a correction' },
          { href: '/errata', label: 'Public errata' },
        ],
      },
      {
        question: 'How long does that take?',
        answer: [
          'There is no guaranteed turnaround. One person reviews every report, so response time varies. Use your receipt code to check status anytime instead of waiting for an email.',
        ],
      },
      {
        question: 'Can I add something that’s missing?',
        answer: [
          'Yes. Use the lead form. You do not need an account, affiliation, or formal credentials, and plain notes are fine.',
          `I read every lead before anything is published. Submissions do not go live automatically, and nothing publishes without a verifiable source. If the form does not fit what you want to share, email ${SUPPORT_CONTACT}.`,
        ],
        links: [
          { href: '/submit', label: 'Submit a lead' },
          { href: `mailto:${SUPPORT_CONTACT}`, label: SUPPORT_CONTACT },
        ],
      },
    ],
  },
  {
    id: 'reading-it',
    heading: 'Using the archive',
    entries: [
      {
        question: 'Do I need an account?',
        answer: [
          'No. Every public page is open without signing in, and you never need to identify yourself to read the archive.',
        ],
      },
      {
        question: 'Can I cite this in a paper or a class?',
        answer: [
          'Yes. On any record page, press the C key (or use Copy citation) to copy a formatted citation with the record name, place, era, evidence grade, source count, access date, and URL. The methodology page shows the exact format.',
          'Cite the underlying primary or secondary sources listed on the record as well, since those are what the facts rest on.',
        ],
        links: [{ href: '/archive#map', label: 'Open the map' }],
      },
      {
        question: 'Will this still be here in five years?',
        answer: [
          "I don't know, and I won't promise permanence I can't guarantee. I will maintain it for as long as I can.",
          'Because every claim links to external public sources, the underlying history stays findable even if this site ever stops, and open leads and errata make it easier for others to build on the work.',
        ],
      },
    ],
  },
];

/** Every entry, flattened. The em dash guard and the section index both read this. */
export const FAQ_ENTRIES: readonly FaqEntry[] = FAQ_SECTIONS.flatMap((section) => section.entries);
