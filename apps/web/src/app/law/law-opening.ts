/**
 * What the `/law` opening says about the whole catalog, read from the entries each time so the
 * names, years and gaps are right the day an entry is added. A fact that cannot be read is null
 * and its sentence is not printed.
 */
import { catalogGaps } from './LawBrowseSections';

type Entry = {
  readonly href: string;
  readonly title: string;
  readonly kind: string;
  readonly effectiveYear?: number | undefined;
  readonly hasExplainer?: boolean | undefined;
};

export type LawMention = {
  readonly href: string;
  /** Link text, with its article when the name reads as a thing ("the Thirteenth Amendment"). */
  readonly label: string;
  readonly year: number;
  readonly verb: 'ratified' | 'decided' | 'passed' | 'dated' | 'issued' | 'adopted' | 'heard';
  readonly italic: boolean;
};

export type LawOpeningFacts = {
  readonly oldest: LawMention | null;
  /** Null when it would repeat the oldest. */
  readonly latest: LawMention | null;
  readonly gaps: readonly (readonly [number, number])[];
  /** True when every entry has its own legal page, so the opening can say "each" and not "entries with". */
  readonly everyEntryHasPage: boolean;
};

function mention(entry: Entry & { readonly effectiveYear: number }): LawMention {
  const isCase = entry.kind === 'landmark-case' || entry.kind === 'case-record';
  return {
    href: entry.href,
    label: !isCase && /^[A-Za-z]/.test(entry.title) ? `the ${entry.title}` : entry.title,
    year: entry.effectiveYear,
    // A published law record does not say what sort of law it is, so it is only dated.
    verb:
      entry.kind === 'constitutional-amendment'
        ? 'ratified'
        : isCase
          ? 'decided'
          : entry.kind === 'law-record'
            ? 'dated'
            : entry.kind === 'executive-order'
              ? 'issued'
              : entry.kind === 'state-constitution'
                ? 'adopted'
                : entry.kind === 'historical-proceeding'
                  ? 'heard'
                  : 'passed',
    italic: isCase,
  };
}

export function lawOpeningFacts(entries: readonly Entry[]): LawOpeningFacts {
  const dated = entries.filter(
    (entry): entry is Entry & { effectiveYear: number } => !!entry.effectiveYear,
  );
  let oldest: (typeof dated)[number] | undefined;
  let latest: (typeof dated)[number] | undefined;
  for (const entry of dated) {
    if (!oldest || entry.effectiveYear < oldest.effectiveYear) oldest = entry;
    if (!latest || entry.effectiveYear > latest.effectiveYear) latest = entry;
  }
  return {
    oldest: oldest ? mention(oldest) : null,
    latest: latest && latest !== oldest ? mention(latest) : null,
    gaps: catalogGaps(dated.map((entry) => entry.effectiveYear)),
    everyEntryHasPage: entries.length > 0 && entries.every((entry) => entry.hasExplainer === true),
  };
}

/** "ratified in 1865", "dated 1844". */
export function whenPhrase(mention: LawMention): string {
  return mention.verb === 'dated' ? `dated ${mention.year}` : `${mention.verb} in ${mention.year}`;
}

/** "for A to B", "for A to B or for C to D", "for A to B, C to D, or for E to F". */
export function gapPhrase(gaps: readonly (readonly [number, number])[]): string {
  const spans = gaps.map(([from, to]) => `${from} to ${to}`);
  if (spans.length <= 1) return `for ${spans.join('')}`;
  if (spans.length === 2) return `for ${spans[0]} or for ${spans[1]}`;
  return `for ${spans.slice(0, -1).join(', ')}, or for ${spans.at(-1)}`;
}

/** What the page's closing sentence says an entry holds: all of them, or only the ones with a page. */
export function legalPageSentence(facts: Pick<LawOpeningFacts, 'everyEntryHasPage'>): string {
  return facts.everyEntryHasPage
    ? 'Each entry quotes the text itself, says what it changed, says where it stands today, and links to the official source.'
    : 'Entries with a legal page quote the text itself, say what it changed, and link to the official source.';
}
