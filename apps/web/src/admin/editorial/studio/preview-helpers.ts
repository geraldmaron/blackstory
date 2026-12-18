/** Pure helper turning an in-progress `StoryDraft` into a safe `PublicStoryProjectionDoc` for instant preview. */
import type { PublicStoryProjectionDoc, StoryBodyBlockDoc, StoryDraft } from '@repo/schemas';
import { storyBodyBlockSchema } from '@repo/schemas/public-stories';

export function sanitizeDraftForPreview(
  draft: StoryDraft,
  projectionSchema: {
    safeParse: (
      v: unknown,
    ) => { success: true; data: PublicStoryProjectionDoc } | { success: false };
  },
): { readonly doc: PublicStoryProjectionDoc; readonly partial: boolean } {
  const safeSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(draft.slug) ? draft.slug : 'preview-draft';
  const safePublishedAt = /^\d{4}-\d{2}-\d{2}$/.test(draft.publishedAt)
    ? draft.publishedAt
    : new Date().toISOString().slice(0, 10);

  const direct = projectionSchema.safeParse({
    ...draft,
    slug: safeSlug,
    publishedAt: safePublishedAt,
    releaseId: 'live-preview',
  });
  if (direct.success) {
    return { doc: direct.data, partial: false };
  }

  const validBody: StoryBodyBlockDoc[] = [];
  for (const block of draft.body) {
    const parsedBlock = storyBodyBlockSchema.safeParse(block);
    if (parsedBlock.success) validBody.push(parsedBlock.data);
  }
  if (validBody.length === 0) {
    validBody.push({
      type: 'paragraph',
      text: draft.summary.trim() || 'Start writing sections to preview the reading folio.',
    });
  }

  const fallbackHero =
    draft.heroImage && draft.heroImage.url && draft.heroImage.alt && draft.heroImage.credit
      ? draft.heroImage
      : undefined;

  const validRefs = draft.references.filter((ref) =>
    Boolean(ref.id && ref.label && /^https?:\/\//i.test(ref.url)),
  );

  const doc: PublicStoryProjectionDoc = {
    id: draft.id,
    releaseId: 'live-preview',
    slug: safeSlug,
    format: draft.format,
    ...(draft.layout ? { layout: draft.layout } : {}),
    ...(draft.layoutConfig ? { layoutConfig: draft.layoutConfig } : {}),
    title: draft.title.trim() || 'Untitled story',
    summary: draft.summary.trim() || 'Draft summary appears here as readers meet the story.',
    ...(fallbackHero ? { heroImage: fallbackHero } : {}),
    publishedAt: safePublishedAt,
    ...(draft.updatedAt && /^\d{4}-\d{2}-\d{2}$/.test(draft.updatedAt)
      ? { updatedAt: draft.updatedAt }
      : {}),
    eraLabel: draft.eraLabel.trim() || 'Date / era',
    placeLabel: draft.placeLabel.trim() || 'Location',
    ...(draft.themeId ? { themeId: draft.themeId } : {}),
    ...(draft.collection?.id && draft.collection?.label ? { collection: draft.collection } : {}),
    tags: draft.tags,
    body: validBody,
    references: validRefs,
    relatedEntityIds: draft.relatedEntityIds,
    contributors: draft.contributors,
  };

  return { doc, partial: validBody.length !== draft.body.length };
}
