/**
 * Shared Presidential Era Context engine for BlackStory record dossiers.
 *
 * Backend/Frontend alignment contract:
 * - Reads directly from the published `presidents` story collection (`HydratedStory` /
 *   `PublicStoryProjectionDoc`), requiring zero ad-hoc client scraping or duplicate fixtures.
 * - Intersects presidential terms (`termSpans`) with a record's documented year span.
 * - Derives structured vector signals (`enslavement`, `legislation`, `enforcement`, `courts`)
 *   strictly from each entry's cited `summary` and `body` (`The record` / `Personal record`),
 *   honoring P-02 Evidence Honesty (concurrent era context, never fabricated causality).
 */
import { termSpans } from '../../app/presidents/(index)/term-spans';
import type { HydratedStory } from '../stories/hydrate';

export type PresidentialVectorKey = 'enslavement' | 'legislation' | 'enforcement' | 'courts';

export type EnslavementStanding = 'enslaved_people' | 'did_not_enslave' | 'not_stated';

export type PresidentialAct = {
  readonly text: string;
  readonly year?: number;
  readonly vector: PresidentialVectorKey;
};

export type PresidentialContextEntry = {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly position: number;
  readonly positionLabel: string;
  readonly eraLabel: string;
  readonly termStart: number;
  readonly termEnd: number;
  readonly href: string;
  readonly summary: string;
  readonly portraitUrl?: string;
  readonly portraitAlt?: string;
  readonly portraitCredit?: string;
  readonly enslavementStanding: EnslavementStanding;
  readonly enslavementNote: string;
  readonly vectors: readonly PresidentialVectorKey[];
  readonly keyActs: readonly PresidentialAct[];
  readonly referenceCount: number;
};

export type PresidentialEraSummary = {
  readonly scopeLabel: string;
  readonly scopeNote: string;
  readonly spanStart: number;
  readonly spanEnd: number;
  readonly predatesPresidencyNote?: string;
  readonly totalConcurrent: number;
  readonly enslavedCount: number;
  readonly didNotEnslaveCount: number;
  readonly entries: readonly PresidentialContextEntry[];
};

const REF_TAG = /\[ref:[^\]]+\]/g;

function stripRefTags(text: string): string {
  return text
    .replace(REF_TAG, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function firstSentence(text: string): string {
  const clean = stripRefTags(text);
  const match = clean.match(/^.+?[.!?](?:\s|$)/);
  return match ? match[0].trim() : clean;
}

/**
 * Extract the "Personal record" paragraph and "The record" bullets from a hydrated president story.
 */
function extractSections(story: HydratedStory): {
  readonly personalText: string;
  readonly recordBullets: readonly string[];
} {
  let section: 'intro' | 'record' | 'personal' | 'other' = 'intro';
  const personalParts: string[] = [];
  const bullets: string[] = [];

  for (const block of story.blocks) {
    if (block.type === 'heading') {
      const lower = block.text.toLowerCase();
      if (lower.includes('personal record')) section = 'personal';
      else if (lower.includes('the record')) section = 'record';
      else section = 'other';
      continue;
    }
    if (section === 'personal' && block.type === 'paragraph') {
      personalParts.push(stripRefTags(block.text));
    }
    if (section === 'record' && block.type === 'list') {
      for (const item of block.items) {
        bullets.push(stripRefTags(item));
      }
    }
  }

  return {
    personalText: personalParts.join(' ').trim(),
    recordBullets: bullets,
  };
}

/**
 * Classify documented personal enslavement standing strictly from cited text.
 * Checks explicit negative statements first so presidents like John Adams, John Quincy Adams,
 * Millard Fillmore, and Franklin Pierce are never misclassified.
 */
export function classifyEnslavementStanding(
  summary: string,
  personalText: string,
): { readonly standing: EnslavementStanding; readonly note: string } {
  const combined = `${personalText} ${summary}`.trim();
  const lower = combined.toLowerCase();

  const explicitNegative =
    /\b(never owned|did not own|never enslaved|did not enslave|owned no enslaved|held no enslaved|not a slaveholder|never held enslaved|neither .* owned enslaved)\b/.test(
      lower,
    );

  if (explicitNegative) {
    return {
      standing: 'did_not_enslave',
      note: personalText
        ? firstSentence(personalText)
        : 'Documented as not having enslaved people.',
    };
  }

  const explicitPositive =
    /\b(enslaved people|enslaved at least|owned .* enslaved|slaveholder|enslaved .* people|held .* enslaved|enslaved men|enslaved women|bought and sold enslaved|enslaved workers|enslaved household)\b/.test(
      lower,
    );

  if (explicitPositive) {
    return {
      standing: 'enslaved_people',
      note: personalText ? firstSentence(personalText) : firstSentence(summary),
    };
  }

  return {
    standing: 'not_stated',
    note: personalText ? firstSentence(personalText) : 'See full cited entry for personal record.',
  };
}

function classifyActVector(text: string): PresidentialVectorKey {
  const lower = text.toLowerCase();
  if (
    /\b(supreme court|court|dred scott|citizenship|naturalization|chief justice|taney|judge)\b/.test(
      lower,
    )
  ) {
    return 'courts';
  }
  if (
    /\b(signed|act|statute|compromise|ordinance|bill|tariff|veto|law|amendment|treaty)\b/.test(
      lower,
    )
  ) {
    return 'legislation';
  }
  if (
    /\b(enslaved|rotated|mount vernon|monticello|hermitage|plantation|household|purchased|sold)\b/.test(
      lower,
    )
  ) {
    return 'enslavement';
  }
  return 'enforcement';
}

function extractYear(text: string): number | undefined {
  const match = text.match(/\b(17\d{2}|18\d{2}|19\d{2}|20\d{2})\b/);
  return match ? Number(match[1]) : undefined;
}

export function buildPresidentialEraContext(
  presidents: readonly HydratedStory[],
  spanStart: number,
  spanEnd: number,
  currentYear = 2026,
): PresidentialEraSummary {
  const entries: PresidentialContextEntry[] = [];

  for (const story of presidents) {
    const { doc } = story;
    const spans = termSpans(doc.eraLabel ?? '', currentYear);
    if (spans.length === 0) continue;

    const overlaps = spans.some(([s, e]) => s <= spanEnd && e >= spanStart);
    if (!overlaps) continue;

    const termStart = spans[0]![0];
    const termEnd = spans[spans.length - 1]![1];
    const { personalText, recordBullets } = extractSections(story);
    const { standing, note } = classifyEnslavementStanding(doc.summary, personalText);

    const keyActs: PresidentialAct[] = recordBullets.slice(0, 3).map((bullet) => {
      const year = extractYear(bullet);
      return {
        text: bullet,
        ...(year !== undefined ? { year } : {}),
        vector: classifyActVector(bullet),
      };
    });

    const vectorSet = new Set<PresidentialVectorKey>();
    if (standing === 'enslaved_people') vectorSet.add('enslavement');
    for (const act of keyActs) vectorSet.add(act.vector);
    if (vectorSet.size === 0) vectorSet.add('legislation');

    entries.push({
      id: doc.id,
      slug: doc.slug,
      title: doc.title,
      position: doc.collection?.position ?? 0,
      positionLabel: doc.collection?.positionLabel ?? '',
      eraLabel: doc.eraLabel ?? `${termStart}–${termEnd}`,
      termStart,
      termEnd,
      href: `/presidents/${doc.slug}`,
      summary: stripRefTags(doc.summary),
      ...(doc.heroImage?.url ? { portraitUrl: doc.heroImage.url } : {}),
      ...(doc.heroImage?.alt ? { portraitAlt: doc.heroImage.alt } : {}),
      ...(doc.heroImage?.credit ? { portraitCredit: doc.heroImage.credit } : {}),
      enslavementStanding: standing,
      enslavementNote: note,
      vectors: [...vectorSet],
      keyActs,
      referenceCount: story.references.length,
    });
  }

  entries.sort((a, b) => a.position - b.position || a.termStart - b.termStart);

  const enslavedCount = entries.filter((e) => e.enslavementStanding === 'enslaved_people').length;
  const didNotEnslaveCount = entries.filter(
    (e) => e.enslavementStanding === 'did_not_enslave',
  ).length;

  return {
    scopeLabel: `Concurrent Federal Era Context · ${Math.max(spanStart, 1789)} to ${spanEnd}`,
    scopeNote:
      'Presidencies overlapping this record’s documented span. Drawn directly from BlackStory’s cited Presidents archive; overlapping dates provide federal context and do not imply direct causality.',
    spanStart,
    spanEnd,
    ...(spanStart < 1789
      ? {
          predatesPresidencyNote: `Organized in ${spanStart}, sixteen years before the U.S. presidency began in 1789.`,
        }
      : {}),
    totalConcurrent: entries.length,
    enslavedCount,
    didNotEnslaveCount,
    entries,
  };
}
