import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { storyDraftSchema, publicStoryProjectionSchema } from '@repo/schemas';
import { readVerifiedAdminIdentity } from '@/admin/auth/supabase-server';
import { readStory, storyBlockers } from '@/admin/editorial/store';
import { queryPostgres } from '@/admin/lib/canonical-postgres-client';
import {
  rowToProjectionAuthoring,
  type StoryRow,
} from '../../../../../../../../packages/ops-data/scripts/lib/story-lifecycle';
import { FigureEmbed } from '@/components/data/figures/FigureEmbed';
import { isFigureId } from '@/components/data/figures/figure-ids';
import { StoryReaderArticle } from '@/components/story/StoryReaderArticle';
import { renderServerMapInset } from '@/components/story/render-server-embeds';
import { listPublicContributors, listPublicTags } from '@/lib/editorial/public-taxonomy';
import { hydrateStory, storyPacketIds, storyMapEntityIds } from '@/lib/stories/hydrate';
import { loadPacketViews, loadEntities } from '@/lib/stories/source';

export const dynamic = 'force-dynamic';

export default async function Preview({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ revision?: string; embed?: string }>;
}) {
  if (!(await readVerifiedAdminIdentity())) redirect('/admin/login');
  const { slug } = await params;
  const current = await readStory(slug);
  if (!current) notFound();
  const query = await searchParams;
  const embed = query.embed === '1';
  const revision = Number(query.revision ?? current.revision);
  const rows = await queryPostgres<{ snapshot: StoryRow }>(
    'SELECT snapshot FROM reference.story_revisions WHERE story_id=$1 AND revision=$2',
    [current.draft.id, revision],
  );
  if (!rows[0]) notFound();
  const raw = rowToProjectionAuthoring(rows[0].snapshot);
  const parsed = publicStoryProjectionSchema.safeParse({ ...raw, releaseId: 'preview' });

  const [blockers, packetViews, entities, publicContributors, publicTags] = await Promise.all([
    storyBlockers(storyDraftSchema.parse(raw)),
    parsed.success ? loadPacketViews(storyPacketIds(parsed.data)) : null,
    parsed.success ? loadEntities(storyMapEntityIds(parsed.data)) : null,
    listPublicContributors(),
    listPublicTags(),
  ]);

  const contributorMap = new Map(publicContributors.map((c) => [c.id, c] as const));
  const story =
    parsed.success && packetViews && entities
      ? hydrateStory(parsed.data, packetViews, entities)
      : null;

  return (
    <main id="main">
      {!story ? (
        <div className="ds-container ds-page">
          {!embed && (
            <div className="bs-story-preview-banner">
              <span>Private preview · revision {revision} · publication requires approval</span>
              <Link href={`/admin/stories/${slug}`}>Return to editor</Link>
            </div>
          )}
          <h1>{raw.title || 'Untitled story'}</h1>
          <p>{raw.summary}</p>
          {blockers.length > 0 && (
            <section>
              <h2>Current draft needs attention before publication</h2>
              <ul>
                {blockers.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            </section>
          )}
          <p>Complete required fields in the draft to render the full reading preview.</p>
        </div>
      ) : (
        <StoryReaderArticle
          story={story}
          base="/stories"
          publicContributors={contributorMap}
          publicTags={publicTags}
          renderMapInset={renderServerMapInset}
          renderFigure={({ figureId, writtenAsOf, fallback }) =>
            isFigureId(figureId) ? (
              <FigureEmbed
                id={figureId}
                fallback={fallback}
                {...(writtenAsOf ? { writtenAsOf } : {})}
              />
            ) : undefined
          }
          previewBanner={
            !embed ? (
              <div className="bs-story-preview-banner">
                <span>
                  Private preview · revision {revision}
                  {blockers.length
                    ? ` · ${blockers.length} publication blocker(s)`
                    : ' · publication ready'}
                </span>
                <Link href={`/admin/stories/${slug}`}>Return to editor</Link>
              </div>
            ) : null
          }
        />
      )}
    </main>
  );
}
