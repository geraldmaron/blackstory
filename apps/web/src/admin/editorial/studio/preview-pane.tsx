'use client';
/** Instant client-side Live Preview rendering in-memory draft state directly via `StoryReaderArticle`. */
import { useMemo, useState } from 'react';
import { AdminBadge } from '@repo/ui/admin';
import type { ThemeImpactPacketView } from '@repo/domain';
import type {
  EditorialContributor,
  PublicContributorProjectionDoc,
  PublicStoryProjectionDoc,
  PublicTagProjectionDoc,
  StoryDraft,
} from '@repo/schemas';
import { publicStoryProjectionSchema } from '@repo/schemas/public-stories';
import type { PublicEntityView } from '@/data/public-seed';
import { StoryReaderArticle } from '@/components/story/StoryReaderArticle';
import { hydrateStory } from '@/lib/stories/hydrate';
import { sanitizeDraftForPreview } from './preview-helpers';
import type { TagListing } from '../tags-store';
import type { RecordMeta } from './tag-suggestions';

type PreviewViewport = 'desktop' | 'tablet' | 'mobile';
type PreviewTheme = 'light' | 'dark';

export function PreviewPane({
  draft,
  revision,
  dirty,
  busy,
  packets,
  profiles,
  availableTags,
  recordMeta,
}: {
  readonly draft: StoryDraft;
  readonly revision: number;
  readonly dirty: boolean;
  readonly busy: boolean;
  readonly packets: readonly ThemeImpactPacketView[];
  readonly profiles: readonly EditorialContributor[];
  readonly availableTags: readonly TagListing[];
  readonly recordMeta: Readonly<Record<string, RecordMeta>>;
}) {
  const [viewport, setViewport] = useState<PreviewViewport>('desktop');
  const [theme, setTheme] = useState<PreviewTheme>('light');

  const previewDoc: { readonly doc: PublicStoryProjectionDoc; readonly partial: boolean } = useMemo(
    () => sanitizeDraftForPreview(draft, publicStoryProjectionSchema),
    [draft],
  );

  const contributorMap = useMemo(() => {
    const map = new Map<string, PublicContributorProjectionDoc>();
    for (const c of profiles) {
      map.set(c.id, {
        id: c.id,
        name: c.name,
        kind: c.kind,
        displayTitle: c.displayTitle ?? '',
        shortBio: c.shortBio ?? '',
        biography: c.biography ?? '',
        location: c.location ?? '',
        links: c.links ?? [],
        expertiseTags: [],
      });
    }
    return map;
  }, [profiles]);

  const publicTags: readonly PublicTagProjectionDoc[] = useMemo(
    () =>
      availableTags.map((t) => ({
        id: t.id,
        slug: t.slug,
        label: t.label,
        description: t.description ?? '',
        category: t.category,
        aliases: t.aliases ?? [],
        featured: t.featured ?? false,
      })),
    [availableTags],
  );

  const syntheticEntities: readonly PublicEntityView[] = useMemo(
    () =>
      Object.values(recordMeta)
        .filter((item) => Boolean(item.geo))
        .map(
          (item) =>
            ({
              id: item.id,
              slug: item.id,
              displayName: item.displayName,
              kind: item.kind as PublicEntityView['kind'],
              geo: item.geo!,
              topicTags: item.topicTags ?? [],
              eraBuckets: item.eraBuckets ?? [],
              locationLabel: item.locationLabel ?? '',
              violenceAdjacent: item.violenceAdjacent === true,
            }) as unknown as PublicEntityView,
        ),
    [recordMeta],
  );

  const hydrated = useMemo(
    () => hydrateStory(previewDoc.doc, packets, syntheticEntities),
    [previewDoc.doc, packets, syntheticEntities],
  );

  return (
    <div className="ds-studio-preview" aria-label="Live reader preview">
      <div className="ds-studio-preview__bar">
        <div className="ds-adm-row" style={{ gap: 8 }}>
          <AdminBadge tone={dirty ? 'warning' : 'success'}>
            {dirty ? 'Live draft (unsaved)' : revision ? `Saved rev ${revision}` : 'Live draft'}
          </AdminBadge>
          {busy ? <span className="ds-adm-field__hint">Saving…</span> : null}
          {previewDoc.partial ? (
            <span className="ds-adm-field__hint">Incomplete draft blocks hidden</span>
          ) : null}
        </div>

        <div className="ds-studio-preview__controls">
          <div className="ds-adm-row" role="group" aria-label="Viewport size" style={{ gap: 4 }}>
            {(['desktop', 'tablet', 'mobile'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                className="studio-btn studio-btn--small"
                aria-pressed={viewport === mode}
                onClick={() => setViewport(mode)}
              >
                {mode === 'desktop' ? 'Desktop' : mode === 'tablet' ? 'Tablet' : 'Mobile'}
              </button>
            ))}
          </div>
          <div className="ds-adm-row" role="group" aria-label="Color theme" style={{ gap: 4 }}>
            {(['light', 'dark'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                className="studio-btn studio-btn--small"
                aria-pressed={theme === mode}
                onClick={() => setTheme(mode)}
              >
                {mode === 'light' ? 'Light' : 'Dark'}
              </button>
            ))}
          </div>
          {revision > 0 ? (
            <a
              className="studio-btn studio-btn--small"
              href={`/admin/stories/${encodeURIComponent(draft.slug)}/preview?revision=${revision}`}
              target="_blank"
              rel="noreferrer"
            >
              Saved preview ↗
            </a>
          ) : null}
        </div>
      </div>

      <div className="ds-studio-preview__viewport">
        <div className="ds-studio-preview__surface" data-viewport={viewport} data-theme={theme}>
          <StoryReaderArticle
            story={hydrated}
            base="/stories"
            publicContributors={contributorMap}
            publicTags={publicTags}
          />
        </div>
      </div>
    </div>
  );
}
