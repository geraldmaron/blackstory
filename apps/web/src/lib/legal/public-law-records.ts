/**
 * The active release's published `law` and `case` records, for the `/law` chronology. Reads the
 * same release-scoped, cached search index the Records and sitemap pages read.
 */
import { getPublicSearchIndex } from '../public-data/source';

export type LawRecordInput = {
  readonly id: string;
  readonly kind: 'law' | 'case';
  readonly displayName: string;
  readonly summary?: string;
  readonly topicTags: readonly string[];
  readonly topicIds?: readonly string[];
};

/** Never throws: `/law` falls back to the snapshots alone when the read fails or is empty. */
export async function loadLawRecords(): Promise<readonly LawRecordInput[]> {
  try {
    const { data } = await getPublicSearchIndex();
    return data.flatMap((doc) =>
      doc.kind === 'law' || doc.kind === 'case'
        ? [
            {
              id: doc.id,
              kind: doc.kind,
              displayName: doc.displayName,
              ...(doc.summary !== undefined ? { summary: doc.summary } : {}),
              topicTags: doc.topicTags,
              ...(doc.topicIds !== undefined ? { topicIds: doc.topicIds } : {}),
            },
          ]
        : [],
    );
  } catch {
    return [];
  }
}
