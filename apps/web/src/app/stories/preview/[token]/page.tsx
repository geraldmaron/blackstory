/**
 * Public time-boxed private preview route (`/stories/preview/[token]`).
 * Returns HTTP 404 when a token is invalid, revoked, or expired, and never indexes in search engines.
 */
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { publicStoryProjectionSchema } from '@repo/schemas';
import { readStoryPreviewByToken } from '@/admin/editorial/preview-tokens';
import { FigureEmbed } from '@/components/data/figures/FigureEmbed';
import { isFigureId } from '@/components/data/figures/figure-ids';
import { StoryReaderArticle } from '@/components/story/StoryReaderArticle';
import { renderServerMapInset } from '@/components/story/render-server-embeds';
import { listPublicContributors, listPublicTags } from '@/lib/editorial/public-taxonomy';
import { hydrateStory, storyMapEntityIds, storyPacketIds } from '@/lib/stories/hydrate';
import { loadEntities, loadPacketViews } from '@/lib/stories/source';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const preview = await readStoryPreviewByToken((await params).token);
  return {
    title: preview ? `Preview: ${preview.draft.title || 'Untitled story'}` : 'Preview unavailable',
    robots: { index: false, follow: false },
  };
}

export default async function TokenPreviewPage({ params }: { params: Promise<{ token: string }> }) {
  const preview = await readStoryPreviewByToken((await params).token);
  if (!preview) notFound();

  const parsed = publicStoryProjectionSchema.safeParse({
    ...preview.draft,
    releaseId: `preview-rev-${preview.revision}`,
  });

  const [packetViews, entities, publicContributors, publicTags] = await Promise.all([
    parsed.success ? loadPacketViews(storyPacketIds(parsed.data)) : Promise.resolve([]),
    parsed.success ? loadEntities(storyMapEntityIds(parsed.data)) : Promise.resolve([]),
    listPublicContributors(),
    listPublicTags(),
  ]);

  const contributorMap = new Map(publicContributors.map((c) => [c.id, c] as const));

  if (!parsed.success) {
    return (
      <main id="main" className="ds-container ds-page">
        <div className="bs-story-preview-banner">
          <span>
            Unpublished preview · revision {preview.revision}
            {preview.label ? ` · ${preview.label}` : ''}
          </span>
          <span>Expires {new Date(preview.expiresAt).toLocaleString('en-US')}</span>
        </div>
        <h1>{preview.draft.title || 'Untitled story'}</h1>
        <p>{preview.draft.summary}</p>
        <p>This revision has unfinished required fields before full layout preview can render.</p>
      </main>
    );
  }

  const story = hydrateStory(parsed.data, packetViews, entities);
  return (
    <main id="main">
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
          <div className="bs-story-preview-banner">
            <span>
              Unpublished preview link · revision {preview.revision}
              {preview.label ? ` · ${preview.label}` : ''} · not indexed or public
            </span>
            <span>Valid until {new Date(preview.expiresAt).toLocaleDateString('en-US')}</span>
          </div>
        }
      />
    </main>
  );
}
