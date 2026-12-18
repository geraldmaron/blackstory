/** Pure filtering and draft-vs-live drift helpers for the `/admin/stories` desk. */
import type { StoryListRow } from './store';

export type StoryDriftStatus =
  'live_in_sync' | 'unpublished_changes' | 'scheduled' | 'draft_only' | 'archived';

export type StoryListFilterState = {
  readonly query: string;
  readonly status: string;
  readonly layout: string;
  readonly contributorId: string;
  readonly tag: string;
};

export function resolveStoryDriftStatus(
  story: Pick<
    StoryListRow,
    'status' | 'is_live' | 'has_unreleased_changes' | 'scheduled_publish_at'
  >,
): StoryDriftStatus {
  if (story.status === 'archived') return 'archived';
  if (story.is_live && story.has_unreleased_changes) return 'unpublished_changes';
  if (story.is_live) return 'live_in_sync';
  if (story.scheduled_publish_at) return 'scheduled';
  return 'draft_only';
}

export function filterStoryListRows(
  items: readonly StoryListRow[],
  filter: StoryListFilterState,
): StoryListRow[] {
  const q = filter.query.trim().toLowerCase();
  return items.filter((item) => {
    if (filter.status === 'active') {
      if (item.status === 'archived') return false;
    } else if (filter.status === 'unpublished_changes') {
      if (resolveStoryDriftStatus(item) !== 'unpublished_changes') return false;
    } else if (filter.status !== 'all') {
      if (item.status !== filter.status) return false;
    }

    if (filter.layout !== 'all' && item.layout !== filter.layout) {
      return false;
    }

    if (
      filter.contributorId !== 'all' &&
      !item.contributors.some((c) => c.id === filter.contributorId)
    ) {
      return false;
    }

    if (filter.tag !== 'all' && !item.tags.includes(filter.tag)) {
      return false;
    }

    if (!q) return true;
    const haystack = [
      item.title,
      item.slug,
      item.summary,
      ...item.tags,
      ...item.contributors.map((c) => c.name),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}
