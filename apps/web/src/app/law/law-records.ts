/**
 * Published `law` and `case` records as `/law` rows, merged with the legal snapshots. A snapshot
 * stays the row for what it covers; a record it already points to is not listed a second time.
 */
import type { LegalSnapshotDocument } from '../../lib/legal/public-source';
import type { LawRecordInput } from '../../lib/legal/public-law-records';
import { instrumentRecordHref } from '../../lib/place/place-slug';
import { lawRecordYear } from './law-record-years';
import { firstSentence, withoutRestatedTitle, type LegalBrowseItem } from './law-view-model';

/** Neutral kinds: a record does not say whether it is a statute, an amendment or an order. */
const KIND_BY_RECORD: Readonly<Record<LawRecordInput['kind'], string>> = {
  case: 'case-record',
  law: 'law-record',
};

/** Record tags that plainly name a snapshot topic. Generic tags (`law`, `supreme-court`) are dropped. */
const TOPIC_BY_TAG: Readonly<Record<string, string>> = {
  'voting-rights': 'voting',
  housing: 'housing',
  'fair-housing': 'housing',
  education: 'education',
  employment: 'employment',
  'criminal-justice': 'criminal-justice',
  'constitutional-law': 'constitutional',
};

function topicsFor(record: LawRecordInput): string[] {
  const mapped = [...record.topicTags, ...(record.topicIds ?? [])].flatMap((tag) => {
    const topic = TOPIC_BY_TAG[tag];
    return topic ? [topic] : [];
  });
  return [...new Set(mapped)];
}

/** The entity a snapshot points to, as the loader froze it into the snapshot's payload. */
function canonicalEntityIdOf(snapshot: LegalSnapshotDocument): string | undefined {
  const id = (snapshot as { readonly canonicalEntityId?: unknown }).canonicalEntityId;
  return typeof id === 'string' ? id : undefined;
}

export function lawRecordItems(
  records: readonly LawRecordInput[],
  snapshots: readonly LegalSnapshotDocument[],
): LegalBrowseItem[] {
  const covered = new Set(snapshots.flatMap((snapshot) => canonicalEntityIdOf(snapshot) ?? []));
  const items: LegalBrowseItem[] = [];
  for (const record of records) {
    if (covered.has(record.id)) continue;
    covered.add(record.id);
    const href = instrumentRecordHref(record);
    if (!href) continue;
    const year = lawRecordYear(record.id);
    const summary = record.summary
      ? withoutRestatedTitle(firstSentence(record.summary), record.displayName)
      : undefined;
    items.push({
      id: record.id,
      href,
      title: record.displayName,
      kind: KIND_BY_RECORD[record.kind],
      topics: topicsFor(record),
      hasExplainer: false,
      ...(summary ? { summary } : {}),
      ...(year ? { effectiveYear: year } : {}),
    });
  }
  return items;
}
