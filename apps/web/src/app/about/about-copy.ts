/**
 * `/about` copy.
 *
 * The page carries two voices on purpose, and the split is the argument.
 *
 * ORIGIN, the human half of the Neo section, and the contribute invitation are first person:
 * one person started this, one person runs it, and the limits on that are his to state.
 * PILLARS, REFUSALS and the rules half of the Neo section are impersonal, because they are
 * behavior the code enforces rather than promises the author makes. A reader should be able to
 * tell, from the writing alone, which sentences are a person talking and which are the archive's
 * behavior. Nothing on this page says "we": there is no we.
 *
 * SHARED STRINGS. `ABOUT_WALK_PAST` and `ABOUT_ON_THE_GROUND` are declared as their own constants
 * and then placed into the lists below, rather than read back out by index. The index form broke
 * silently the moment a paragraph was inserted above them, and inserting paragraphs is what a
 * rewrite of this page does.
 *
 * About is the hub for the trust pages and forms: both lists (`check`, `take-part`) are generated
 * from `lib/nav/destination-registry.ts`. The collections live on `/collections`; About hands off
 * there instead of re-listing them. The previous hardcoded list pointed twice at `/history`,
 * which has been a redirect for months.
 */
import { MAKER } from '@repo/config';
import { METHODOLOGY_SOURCE_LIBRARY_HREF } from '../methodology/methodology-copy';

/**
 * The product line. The door mast is this string. `/about` uses the full lede.
 * Do not retype either. Scribe locked the mast; paint imports it.
 */
export const ABOUT_LINE =
  'BlackStory is a place-connected archive of Black history. People, institutions, and events are pinned to where they happened, with a source attached to every claim.';

/** Brand support line. Keep on the door under the product name. */
export const ABOUT_SUPPORT_LINE = 'People. Places. Evidence. Context.';

export const ABOUT_LEDE = `${ABOUT_LINE} I built it with public records and the tools I have, and it is still growing.`;

/** Origin paragraph the door steals. You walk past the place. Do not retype. */
export const ABOUT_WALK_PAST =
  'People walk past documented Black history every day without realizing it. A school, a street, a church, or a court case shaped the neighborhood, and the records still exist across archives, agency databases, court reporters, and library catalogs that rarely connect to one another.';

/** Why this exists, in the maker's own voice. Rendered as consecutive paragraphs. */
export const ABOUT_ORIGIN = [
  'BlackStory is run by one person, not an institution. I build it in the evenings using public records that are now searchable online.',
  ABOUT_WALK_PAST,
  'I am not a trained historian, and I am not a professional archivist. I have the time and tools to pull scattered public records into one searchable map so more people can find them.',
  'Every claim carries its source. I review records in good faith, and mistakes still happen because one person cannot hold thousands of files in mind at once. When an error is caught, the fix is logged in the public errata with the earlier wording intact.',
  'One person will never finish this, and I am not an authority on the history itself. I will keep building it for as long as I can, and keep the sources and contribution forms open so others can check and add to it.',
] as const;

/**
 * How the maker means the archive to be read. First person, because the framing is a person's
 * choice rather than a rule the software can enforce. FAQ answers the short form and points here.
 */
export const ABOUT_STANCE = {
  heading: 'How I approach this',
  paragraphs: [
    "Focusing on Black history is not anti-white and is not an argument against anyone else's history. These records are here because the events happened in these places and the public documents survived.",
    'Assembling an archive is still an opinion. I choose what to research first and what to leave for later. Putting the citations on every record lets you read the sources directly and reach your own conclusions.',
    'You should know who built this if you want to challenge it. I work as a product manager, previously at IBM, AT&T, HashiCorp, and Sentry Data Systems, where I also led employee resource groups.',
  ],
  maker: {
    lead: 'More about me at',
    href: MAKER.url,
    label: 'geralddagher.com',
  },
} as const;

/** Place pillar body. The ground the record sits on. Do not retype. */
export const ABOUT_ON_THE_GROUND =
  'People, schools, congregations, businesses, and events are pinned to where they happened at the precision their sources support.';

/** What every record stands on. Rules, stated impersonally. */
export const ABOUT_PILLARS: readonly {
  readonly title: string;
  readonly body: string;
}[] = [
  {
    title: 'Pinned to a real place',
    body: ABOUT_ON_THE_GROUND,
  },
  {
    title: 'Citations and a clear grade',
    body: 'Every accepted claim lists its sources, and every record carries an evidence grade set by one published rule. When credible sources disagree, the record keeps both accounts.',
  },
  {
    title: 'Precision matches the source',
    body: 'A record known only to a county is placed at the county level. A widened coordinate is never labeled as an exact street address.',
  },
  {
    title: 'Privacy enforced in code',
    body: 'Public coordinates stop at city, campus, or institution precision. Home addresses for living private people never appear on public pages, and anyone whose living status is unknown is treated as living.',
  },
] as const;

/** Handoff from About to the Methodology source-library section. */
export const ABOUT_SOURCE_LIBRARY_HANDOFF = {
  href: METHODOLOGY_SOURCE_LIBRARY_HREF,
  label: 'Where the evidence comes from',
} as const;

/** Handoff from About to the collections, which are the Archive's lenses. */
export const ABOUT_COLLECTIONS_HANDOFF = {
  href: '/archive',
  label: 'Browse the collections',
  lede: 'Beyond the map and individual records, the archive organizes material into focused collections covering presidential records, legislation, demographic data, biographies by decade, banned books, and the memorial wall.',
  line: 'Collections appear here once they meet the same citation rules.',
} as const;

/**
 * How the long-form writing gets made, including the part most sites leave out.
 *
 * `rules` is the archive stating its own procedure; `human` is the maker stating what he does not
 * hand off; `hand` is the one thing here that is made with a pen. Every claim in this block is
 * checkable in the repository: `docs/content/neo-voice.md` (the voice document and the
 * evidence-gate rule), `docs/methodology/chapter-fact-validation.md` (facts from fetched sources,
 * never from a model's memory), the two review skills under `.agents/skills/`, the
 * gates in `packages/ops-data/scripts/stories.ts`, and `brand/cover-lock/v1/README.md` for the cover plates. No step is described
 * here that those files do not describe.
 */
export const ABOUT_NEO = {
  heading: 'How the writing is made',
  rules: [
    'Chapters and articles follow a single written standard called Neo. It is a style guide, not a person or a byline, and it sets rules for quoting documents and attaching citations.',
    'AI drafts those pieces under that standard, and every piece goes through the same checks before publication.',
    "Style edits never override an evidence gate. Facts are gathered from fetched sources and checked before any writing starts, never pulled from a model's memory. Load-bearing numbers require two independent sources; details that cannot be sourced are left out.",
  ],
  human: [
    'I decide what gets researched, I read every lead and correction, and a person triggers every release to the public site. When a record is wrong, I fix it publicly.',
  ],
  /** The passes a piece goes through, in order. Was the middle of one long paragraph. */
  steps: [
    { title: 'Drafted', body: 'AI drafts the piece under the written standard.' },
    {
      title: 'Edited',
      body: 'Checked line by line for accuracy and respectful framing.',
    },
    {
      title: 'Challenged',
      body: 'A separate critical review flags unsupported claims or misleading omissions. Any finding blocks release.',
    },
    { title: 'Verified', body: 'Automated checks verify source tiers, citations, and length.' },
    { title: 'Released', body: 'A person activates the release.' },
  ],
  hand: 'Each article cover is a scanned ink drawing on paper. It is not a generated image and not a stock photo. The publishing check rejects any cover whose file, link, or caption points to a stock library or an image generator.',
  photographs:
    "Large photographs on record pages and the front page are each record's own sourced image, shown with its credit and license beside it. A few subtle background textures, such as paper grain and print dot screens, were generated as abstract patterns and depict no person, place, document, or event.",
} as const;

/**
 * What the archive will not do.
 *
 * The registry describes this room as "what this is for, who it is for, and what it refuses to
 * do". The refusals were the third of those and had no section, so the page made a case for
 * itself and never stated its limits.
 */
export const ABOUT_REFUSALS = [
  'Claim to be complete. BlackStory holds a fraction of documented Black history and notes its gaps openly.',
  'Draw a pin sharper than its source supports. A record known only to a county is placed at the county level.',
  'Publish a fact because a model generated it. Facts come from fetched sources and are checked before writing starts.',
  'Publish a living private person at a street address, or reduce anyone to a case study in harm.',
  'Hide corrections. Every accepted fix is logged in the public errata with the earlier wording still readable.',
  "Frame Black history as a rebuttal of anyone else's history. Documenting these places does not erase other archives.",
  'Require an account or sign-in to read any public page.',
] as const;

/** The invitation. Rendered above the take-part cards. */
export const ABOUT_CONTRIBUTE = {
  heading: 'Add to it',
  lede: 'Much of what is missing here is already known by local historians, families, and neighbors. You do not need an account or credentials to send a lead.',
  terms:
    'I read every lead before anything is published. Submissions do not go live on arrival, and nothing publishes without a source another reader can check. Every correction receives a receipt code so you can track its outcome.',
  direct: 'If you want to partner, or if the forms do not fit what you want to share, email',
} as const;
