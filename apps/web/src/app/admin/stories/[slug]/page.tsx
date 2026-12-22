import { randomUUID } from 'node:crypto';
import { notFound, redirect } from 'next/navigation';
import { STORY_LAYOUTS, type StoryLayout } from '@repo/schemas/public-stories';
import { readStory, listContributors, listStories } from '@/admin/editorial/store';
import { listTags } from '@/admin/editorial/tags-store';
import { readVerifiedAdminIdentity } from '@/admin/auth/supabase-server';
import { queryPostgres } from '@/admin/lib/canonical-postgres-client';
import { StoryEditor } from '@/admin/editorial/story-editor';
import type { EditorialStory } from '@repo/schemas';
import '../stories.css';
import '../studio.css';

function parseInitialLayout(raw: string | undefined): StoryLayout {
  if (raw && (STORY_LAYOUTS as readonly string[]).includes(raw)) {
    return raw as StoryLayout;
  }
  return 'chapter';
}

export default async function StoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ layout?: string }>;
}) {
  const identity = await readVerifiedAdminIdentity();
  if (!identity) redirect('/admin/login');
  const [{ slug }, query] = await Promise.all([params, searchParams]);

  const initialLayout = parseInitialLayout(query.layout);
  const initialFormat =
    initialLayout === 'entry' || initialLayout === 'profile' ? 'entry' : 'chapter';

  const contributorsPromise = listContributors(identity.uid);
  const storiesPromise = listStories();
  const tagsPromise = listTags();

  const neo = (await contributorsPromise).find((c) => c.id === 'neo');
  const story: EditorialStory | null =
    slug === 'new'
      ? {
          draft: {
            id: randomUUID(),
            slug: `draft-${randomUUID().slice(0, 8)}`,
            title: '',
            summary: '',
            format: initialFormat,
            layout: initialLayout,
            publishedAt: new Date().toISOString().slice(0, 10),
            eraLabel: '',
            placeLabel: '',
            body: [],
            references: [],
            relatedEntityIds: [],
            tags: [],
            contributors: neo
              ? [{ id: neo.id, name: neo.name, kind: neo.kind, roles: ['author'] }]
              : [],
          },
          revision: 0,
          status: 'draft',
          review: null,
          history: [],
        }
      : await readStory(slug);

  if (!story) notFound();

  const [profiles, relatedRecords, allStories, canonicalTags] = await Promise.all([
    contributorsPromise,
    queryPostgres<{ id: string; display_name: string }>(
      'SELECT id,display_name FROM canonical.entities WHERE id=ANY($1::text[])',
      [story.draft.relatedEntityIds],
    ),
    storiesPromise,
    tagsPromise,
  ]);

  return (
    <main className="ds-container" id="main">
      <StoryEditor
        initial={story}
        profiles={profiles}
        relatedRecords={relatedRecords}
        otherStories={allStories.filter((s) => s.id !== story.draft.id).map((s) => s.slug)}
        availableTags={canonicalTags}
      />
    </main>
  );
}
