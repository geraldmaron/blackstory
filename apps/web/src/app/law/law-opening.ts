/**
 * What the `/law` opening says about the whole catalog, read from the entries each time so the
 * names, years and gaps are right the day an entry is added. A fact that cannot be read is null
 * and its sentence is not printed.
 */
import { catalogGaps } from './LawBrowseSections';

type Entry = {
  readonly slug: string;
  readonly title: string;
  readonly kind: string;
  readonly effectiveYear?: number | undefined;
};

export type LawMention = {
  readonly slug: string;
  /** Link text, with its article when the name reads as a thing ("the Thirteenth Amendment"). */
  readonly label: string;
  readonly year: number;
  readonly verb: 'ratified' | 'decided' | 'passed';
  readonly italic: boolean;
};

export type LawOpeningFacts = {
  readonly oldest: LawMention | null;
  /** Null when it would repeat the oldest. */
  readonly latest: LawMention | null;
  readonly gaps: readonly (readonly [number, number])[];
};

function mention(entry: Entry & { readonly effectiveYear: number }): LawMention {
  const isCase = entry.kind === 'landmark-case';
  return {
    slug: entry.slug,
    label: !isCase && /^[A-Za-z]/.test(entry.title) ? `the ${entry.title}` : entry.title,
    year: entry.effectiveYear,
    verb: entry.kind === 'constitutional-amendment' ? 'ratified' : isCase ? 'decided' : 'passed',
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
  };
}

/** "for A to B", "for A to B or for C to D", "for A to B, C to D, or for E to F". */
export function gapPhrase(gaps: readonly (readonly [number, number])[]): string {
  const spans = gaps.map(([from, to]) => `${from} to ${to}`);
  if (spans.length <= 1) return `for ${spans.join('')}`;
  if (spans.length === 2) return `for ${spans[0]} or for ${spans[1]}`;
  return `for ${spans.slice(0, -1).join(', ')}, or for ${spans.at(-1)}`;
}
