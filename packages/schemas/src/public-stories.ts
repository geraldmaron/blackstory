/**
 * Canonical public Story projection contract.
 *
 * An Story is the single long-form publication surface that replaces the old
 * split /themes + /stories + /topics presentation. One story renders as:
 * title -> hero image -> summary -> a typed body (prose with inline citations,
 * figures, stat callouts, primary-document quotes, timelines, map insets,
 * disputes, images) -> a numbered references section.
 *
 * Body blocks that read the evidence store reference a theme-impact packet by
 * `packetId` (+ `refId` for a single row), mirroring how story-section "moments"
 * bind to packets today — the packet remains the internal source of truth and
 * its provenance is folded into the rendered reference list at read time.
 *
 * Inline prose citations use `[ref:<id>]` markers whose `<id>` must match a
 * `references[].id` on the same story; `assertStoryCitationIntegrity`
 * enforces that (the promote gate and tests call it).
 */
import { z } from 'zod';

/**
 * Mirrors ThemeImpactThemeId / THEME_IMPACT_THEME_IDS from
 * packages/domain/src/statistics/theme-impact-questions.ts. Kept as a local
 * literal (not imported) so schemas keeps no reverse dependency on @repo/domain
 * — same convention as public-projections.ts. Keep in sync with that file.
 */
export const STORY_THEME_IDS = [
  'redlining',
  'drug_policy_state',
  'urban_renewal',
  'mass_incarceration',
  'environmental_racism',
  'school_segregation',
  'voting_rights',
  'wealth_gap',
  'cross_cutting',
] as const;

const storyThemeIdSchema = z.enum(STORY_THEME_IDS);

/** Reusable image shape — mirrors the entity `primaryImage` rights model. */
export const storyImageSchema = z.object({
  url: z.string().url(),
  alt: z.string().min(1),
  credit: z.string().min(1),
  rightsStatus: z.enum(['public_domain', 'licensed', 'fair_use']),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  objectPath: z.string().min(1).optional(),
});
export type StoryImageDoc = z.infer<typeof storyImageSchema>;

/**
 * Optional scholarly-citation metadata for a reference whose source is a peer-reviewed
 * paper (criterion 2). When present, `doi` is checked against Crossref/OpenAlex at
 * validate time (gated behind CHECK_DOIS=1 — see checkDoiCitation in @repo/domain and
 * the validate wiring in ops-data/scripts/stories.ts) so a citation can't silently drift
 * or be fabricated with a plausible-looking DOI attached.
 */
export const storyScholarlyCitationSchema = z.object({
  doi: z.string().min(1).max(200),
  title: z.string().min(1).max(400),
  firstAuthorSurname: z.string().min(1).max(120),
  venue: z.string().min(1).max(240),
});
export type StoryScholarlyCitationDoc = z.infer<typeof storyScholarlyCitationSchema>;

/**
 * One entry in the story's numbered references section. `id` is the stable
 * slug that inline `[ref:<id>]` markers point at; `locator` narrows to a page,
 * clause, or table within the cited source.
 */
export const storyReferenceSchema = z.object({
  id: z
    .string()
    .min(1)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  label: z.string().min(1).max(240),
  url: z.string().url().max(2048),
  locator: z.string().min(1).max(240).optional(),
  scholarlyCitation: storyScholarlyCitationSchema.optional(),
});
export type StoryReferenceDoc = z.infer<typeof storyReferenceSchema>;

/**
 * A supporting document for an exact assertion. Publication resolves the current
 * reviewed claim version, selector and assessed work lineage; a URL alone is discovery.
 */
export const storyAnchorSchema = z.object({
  claimId: z.string().min(1).optional(),
  claimVersionId: z.string().min(1).optional(),
  selectorId: z.string().min(1).optional(),
  url: z.string().url().max(2048),
  label: z.string().min(1).max(240),
});
export type StoryAnchorDoc = z.infer<typeof storyAnchorSchema>;

/* ------------------------------------------------------------------------- *
 * Body blocks — discriminated on `type`.
 * ------------------------------------------------------------------------- */

/** A heading within the body. `level` maps to <h2>/<h3>. */
const storyHeadingBlockSchema = z.object({
  type: z.literal('heading'),
  level: z.union([z.literal(2), z.literal(3)]),
  text: z.string().min(1).max(240),
});

/** A prose paragraph. `text` may embed `[ref:<id>]` inline-citation markers. */
const storyParagraphBlockSchema = z.object({
  type: z.literal('paragraph'),
  text: z.string().min(1),
});

export const STORY_BLOCK_WIDTHS = ['prose', 'wide', 'full'] as const;
export const storyBlockWidthSchema = z.enum(STORY_BLOCK_WIDTHS);
export type StoryBlockWidth = z.infer<typeof storyBlockWidthSchema>;

/** A block quotation, optionally attributed. Publication requires reviewed exact
 * evidence references. `replicationVerified` is retained for compatibility and
 * confers no acceptance authority; see reviewed-anchors.ts in ops-data.
 */
const storyPullQuoteBlockSchema = z.object({
  type: z.literal('pullquote'),
  text: z.string().min(1).max(600),
  attribution: z.string().min(1).max(240).optional(),
  width: storyBlockWidthSchema.optional(),
  anchors: z.array(storyAnchorSchema).optional(),
  replicationVerified: z.boolean().optional(),
});

/**
 * A metric figure rendered as a chart from a packet's cited observations. When
 * `metricIds` is omitted the renderer charts every time-series metric on the
 * packet; provide it to pin the figure to specific series. With `figureId` the
 * block is an embed of that registry figure instead.
 */
const storyFigureBlockSchema = z.object({
  type: z.literal('figure'),
  packetId: z.string().min(1),
  metricIds: z.array(z.string().min(1)).min(1).optional(),
  caption: z.string().min(1).max(400),
  /**
   * A Data registry figure (`D-08`) to draw in place of the packet chart. The packet still
   * supplies the block's cited sources, and is the chart shown if the figure cannot load.
   */
  figureId: z
    .string()
    .regex(/^D-\d{2}$/)
    .optional(),
  /**
   * The build of the figure's data the story was written against: the figure's own revision
   * time (ISO) on the day of writing. The figure's receipt prints it and says when the drawing
   * is a later build.
   */
  figureAsOf: z.string().datetime().optional(),
  anchors: z.array(storyAnchorSchema).optional(),
  replicationVerified: z.boolean().optional(),
});

/** A single-observation callout (rendered as a DataMoment). */
const storyStatBlockSchema = z.object({
  type: z.literal('stat'),
  packetId: z.string().min(1),
  kind: z.enum(['observation', 'derived']),
  refId: z.string().min(1),
  caption: z.string().min(1).max(400).optional(),
  anchors: z.array(storyAnchorSchema).optional(),
  replicationVerified: z.boolean().optional(),
});

/** A primary-document excerpt drawn from a packet artifact. */
const storyPrimaryDocumentBlockSchema = z.object({
  type: z.literal('primaryDocument'),
  packetId: z.string().min(1),
  refId: z.string().min(1),
  quote: z.string().min(1).max(1200).optional(),
});

/** A dated event timeline sourced from a packet's dated artifacts. */
const storyTimelineBlockSchema = z.object({
  type: z.literal('timeline'),
  packetId: z.string().min(1),
});

/** A single geo-anchored entity pinned on a small map inset. */
const storyMapInsetBlockSchema = z.object({
  type: z.literal('mapInset'),
  entityId: z.string().min(1),
  label: z.string().min(1).max(240).optional(),
});

/** A two-source dispute surfaced inline. */
const storyDisputeBlockSchema = z.object({
  type: z.literal('dispute'),
  label: z.string().min(1).max(240),
  sideA: z.object({ sourceLabel: z.string().min(1), claim: z.string().min(1) }),
  sideB: z.object({ sourceLabel: z.string().min(1), claim: z.string().min(1) }),
});

/** An inline image with a caption and optional layout width. */
const storyImageBlockSchema = z.object({
  type: z.literal('image'),
  image: storyImageSchema,
  caption: z.string().min(1).max(400).optional(),
  width: storyBlockWidthSchema.optional(),
});

/** Editorial callout (context, content note, or methodology framing). */
const storyCalloutBlockSchema = z.object({
  type: z.literal('callout'),
  tone: z.enum(['note', 'context', 'content_note', 'methodology']).default('note'),
  title: z.string().min(1).max(160).optional(),
  text: z.string().min(1).max(2400),
  width: storyBlockWidthSchema.optional(),
});

/** Multi-plate archival image gallery (2-up or 3-up) with per-image rights and credits. */
const storyGalleryBlockSchema = z.object({
  type: z.literal('gallery'),
  columns: z.union([z.literal(2), z.literal(3)]).default(2),
  items: z
    .array(
      z.object({
        image: storyImageSchema,
        caption: z.string().min(1).max(400).optional(),
      }),
    )
    .min(2)
    .max(6),
  caption: z.string().min(1).max(400).optional(),
  width: storyBlockWidthSchema.optional(),
});

/** Split media-and-prose layout block (image beside narrative text). */
const storyMediaTextBlockSchema = z.object({
  type: z.literal('mediaText'),
  position: z.enum(['left', 'right']).default('left'),
  image: storyImageSchema,
  imageCaption: z.string().min(1).max(400).optional(),
  heading: z.string().min(1).max(160).optional(),
  text: z.string().min(1).max(2400),
  width: storyBlockWidthSchema.optional(),
});

/** Archival or oral-history audio block with credit, rights, and optional transcript. */
const storyAudioBlockSchema = z.object({
  type: z.literal('audio'),
  url: z.string().url(),
  title: z.string().min(1).max(240),
  speaker: z.string().min(1).max(160).optional(),
  durationLabel: z.string().min(1).max(40).optional(),
  transcript: z.string().min(1).max(10000).optional(),
  caption: z.string().max(400).optional(),
  credit: z.string().min(1).max(240),
  rightsStatus: storyImageSchema.shape.rightsStatus,
  objectPath: z.string().min(1).optional(),
});

/**
 * A list of short, individually-sourced points — the "call-outs" shape the record
 * stories are built from (one documented act per item, each carrying its own
 * `[ref:<id>]` markers). Items are prose strings, not nested blocks: a call-out that
 * needs a chart or a document excerpt is not a call-out, it is a section, and should be
 * authored as one. Citation integrity scans these items exactly like paragraph text.
 */
const storyListBlockSchema = z.object({
  type: z.literal('list'),
  style: z.enum(['bullet', 'number']).default('bullet'),
  items: z.array(z.string().min(1).max(600)).min(1).max(24),
});

const storyRightsStatusSchema = storyImageSchema.shape.rightsStatus;

/**
 * A table of short prose cells (inline grammar applies). Equal row length is enforced by
 * `storyBodyBlockIssues` on the story body, because a refinement here would turn the block
 * into an effect and a discriminated union only takes plain objects.
 */
const storyTableBlockSchema = z.object({
  type: z.literal('table'),
  caption: z.string().min(1).max(400),
  header: z.boolean().default(true),
  rows: z
    .array(z.array(z.string().max(600)).min(1).max(12))
    .min(1)
    .max(60),
});

export const STORY_VIDEO_PROVIDERS = ['youtube', 'vimeo', 'archive', 'loc'] as const;
const VIDEO_ID_PATTERNS: Record<(typeof STORY_VIDEO_PROVIDERS)[number], RegExp> = {
  youtube: /^[A-Za-z0-9_-]{11}$/,
  vimeo: /^\d{6,12}$/,
  archive: /^[A-Za-z0-9._-]{1,200}$/,
  loc: /^storage-services\/[A-Za-z0-9/._-]{1,400}\.(mp4|m4v|webm)$/,
};

/** A video by provider id, never an embed URL. Rendered click-to-load by the public reader. */
const storyVideoBlockSchema = z.object({
  type: z.literal('video'),
  provider: z.enum(STORY_VIDEO_PROVIDERS),
  videoId: z.string().min(1).max(500),
  title: z.string().min(1).max(240),
  caption: z.string().max(400).optional(),
  credit: z.string().min(1).max(240),
  rightsStatus: storyRightsStatusSchema,
});

/** A section break. */
const storyDividerBlockSchema = z.object({ type: z.literal('divider') });

export const storyBodyBlockSchema = z.discriminatedUnion('type', [
  storyHeadingBlockSchema,
  storyParagraphBlockSchema,
  storyListBlockSchema,
  storyPullQuoteBlockSchema,
  storyFigureBlockSchema,
  storyStatBlockSchema,
  storyPrimaryDocumentBlockSchema,
  storyTimelineBlockSchema,
  storyMapInsetBlockSchema,
  storyDisputeBlockSchema,
  storyImageBlockSchema,
  storyTableBlockSchema,
  storyVideoBlockSchema,
  storyDividerBlockSchema,
  storyCalloutBlockSchema,
  storyGalleryBlockSchema,
  storyMediaTextBlockSchema,
  storyAudioBlockSchema,
]);
export type StoryBodyBlockDoc = z.infer<typeof storyBodyBlockSchema>;
export type StoryVideoBlockDoc = Extract<StoryBodyBlockDoc, { type: 'video' }>;
export type StoryCalloutBlockDoc = Extract<StoryBodyBlockDoc, { type: 'callout' }>;
export type StoryGalleryBlockDoc = Extract<StoryBodyBlockDoc, { type: 'gallery' }>;
export type StoryMediaTextBlockDoc = Extract<StoryBodyBlockDoc, { type: 'mediaText' }>;
export type StoryAudioBlockDoc = Extract<StoryBodyBlockDoc, { type: 'audio' }>;

/** Cross-field rules a discriminated-union member cannot carry. Empty when the block is valid. */
export function storyBodyBlockIssues(block: StoryBodyBlockDoc): string[] {
  if (block.type === 'table') {
    const width = block.rows[0]?.length ?? 0;
    return block.rows.every((row) => row.length === width)
      ? []
      : ['table rows must all have the same number of cells'];
  }
  if (block.type === 'video') {
    return VIDEO_ID_PATTERNS[block.provider].test(block.videoId)
      ? []
      : [`videoId is not a valid ${block.provider} id`];
  }
  return [];
}

const storyBodySchema = z
  .array(storyBodyBlockSchema)
  .min(1)
  .superRefine((blocks, ctx) => {
    blocks.forEach((block, index) => {
      for (const message of storyBodyBlockIssues(block)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message, path: [index] });
      }
    });
  });

/** Where a video plays from. Never an embed URL in storage; built here from the id. */
export function storyVideoSource(
  block: Pick<StoryVideoBlockDoc, 'provider' | 'videoId'>,
): { kind: 'iframe'; src: string } | { kind: 'file'; src: string } {
  switch (block.provider) {
    case 'youtube':
      return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${block.videoId}` };
    case 'vimeo':
      return { kind: 'iframe', src: `https://player.vimeo.com/video/${block.videoId}?dnt=1` };
    case 'archive':
      return { kind: 'iframe', src: `https://archive.org/embed/${block.videoId}` };
    case 'loc':
      return { kind: 'file', src: `https://tile.loc.gov/${block.videoId}` };
  }
}

/** The provider's own watch page, for readers without JavaScript. */
export function storyVideoWatchUrl(
  block: Pick<StoryVideoBlockDoc, 'provider' | 'videoId'>,
): string {
  switch (block.provider) {
    case 'youtube':
      return `https://www.youtube.com/watch?v=${block.videoId}`;
    case 'vimeo':
      return `https://vimeo.com/${block.videoId}`;
    case 'archive':
      return `https://archive.org/details/${block.videoId}`;
    case 'loc':
      return `https://tile.loc.gov/${block.videoId}`;
  }
}

/** Recognize a pasted video URL and reduce it to provider + id, or null. */
export function parseStoryVideoUrl(
  input: string,
): { provider: StoryVideoBlockDoc['provider']; videoId: string } | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.username || url.password) return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const parts = url.pathname.split('/').filter(Boolean);
  let found: { provider: StoryVideoBlockDoc['provider']; videoId: string } | null = null;
  if (host === 'youtube.com' || host === 'm.youtube.com') {
    if (parts[0] === 'watch')
      found = { provider: 'youtube', videoId: url.searchParams.get('v') ?? '' };
    else if (parts[0] === 'embed' && parts[1]) found = { provider: 'youtube', videoId: parts[1] };
  } else if (host === 'youtube-nocookie.com' && parts[0] === 'embed' && parts[1]) {
    found = { provider: 'youtube', videoId: parts[1] };
  } else if (host === 'youtu.be' && parts[0]) {
    found = { provider: 'youtube', videoId: parts[0] };
  } else if (host === 'vimeo.com' && parts[0]) {
    found = { provider: 'vimeo', videoId: parts[0] };
  } else if (host === 'player.vimeo.com' && parts[0] === 'video' && parts[1]) {
    found = { provider: 'vimeo', videoId: parts[1] };
  } else if (
    host === 'archive.org' &&
    (parts[0] === 'details' || parts[0] === 'embed') &&
    parts[1]
  ) {
    found = { provider: 'archive', videoId: parts[1] };
  } else if (host === 'tile.loc.gov' && parts[0] === 'storage-services') {
    found = { provider: 'loc', videoId: parts.join('/') };
  }
  return found && VIDEO_ID_PATTERNS[found.provider].test(found.videoId) ? found : null;
}

/**
 * Every author-written prose string in a block, in reading order. This is the one place that
 * says which block fields use the inline grammar; citation numbering and the publish gates
 * enumerate through it. Figure and stat captions are data captions and stay out.
 */
export function storyBlockProseTexts(block: StoryBodyBlockDoc): string[] {
  switch (block.type) {
    case 'paragraph':
    case 'pullquote':
      return [block.text];
    case 'list':
      return [...block.items];
    case 'table':
      return [block.caption, ...block.rows.flat()];
    case 'image':
    case 'video':
    case 'audio':
      return block.caption ? [block.caption] : [];
    case 'callout':
      return [block.text];
    case 'mediaText':
      return [block.text, ...(block.imageCaption ? [block.imageCaption] : [])];
    case 'gallery':
      return [
        ...(block.caption ? [block.caption] : []),
        ...block.items.flatMap((item) => (item.caption ? [item.caption] : [])),
      ];
    default:
      return [];
  }
}

/* ------------------------------------------------------------------------- *
 * Story projection.
 * ------------------------------------------------------------------------- */

/**
 * What editorial contract a story is published under. Both formats are stored in the same
 * table and rendered by the same body-block renderer; the format selects which gates apply
 * and how the piece is presented in the index.
 *
 * - `chapter` — the long-form era-immersion piece (`docs/content/neo-voice.md`).
 *   Uses reviewed evidence and editorial judgment to determine sufficient depth.
 * - `entry` — a short, structured record entry: a paragraph of context plus cited
 *   call-outs. Same evidence review, with no required length or era structure.
 *   Built for collections where the reader compares many entries against each other.
 *
 * Defaults to `chapter` so every story authored before this field existed keeps its
 * contract without being rewritten.
 */
export const storyFormatSchema = z.enum(['chapter', 'entry']);
export type StoryFormat = z.infer<typeof storyFormatSchema>;

export const STORY_LAYOUTS = [
  'article',
  'chapter',
  'entry',
  'visual_essay',
  'dossier',
  'timeline',
  'profile',
] as const;
export const storyLayoutSchema = z.enum(STORY_LAYOUTS);
export type StoryLayout = z.infer<typeof storyLayoutSchema>;

export const storyLayoutConfigSchema = z.object({
  coverPosture: z.enum(['banner', 'split', 'inset', 'none']).optional(),
  heroStyle: z.enum(['banner', 'split', 'inset', 'none']).optional(),
  showToc: z.boolean().optional(),
  showReadingTime: z.boolean().optional(),
  accentMode: z.enum(['standard', 'obsidian', 'paper']).optional(),
});
export type StoryLayoutConfigDoc = z.infer<typeof storyLayoutConfigSchema>;

/** Resolve effective presentation layout while preserving format compatibility for legacy stories. */
export function resolveStoryLayout(story: {
  readonly layout?: StoryLayout | null | undefined;
  readonly format?: StoryFormat | null | undefined;
}): StoryLayout {
  if (story.layout) return story.layout;
  return story.format === 'entry' ? 'entry' : 'chapter';
}

/** Resolve cover posture / hero style across legacy coverPosture and heroStyle aliases. */
export function resolveStoryHeroStyle(
  layout: StoryLayout,
  config?: StoryLayoutConfigDoc | null | undefined,
): 'banner' | 'split' | 'inset' | 'none' {
  if (config?.heroStyle) return config.heroStyle;
  if (config?.coverPosture) return config.coverPosture;
  if (layout === 'entry' || layout === 'profile') return 'inset';
  if (layout === 'visual_essay') return 'banner';
  if (layout === 'dossier') return 'split';
  return 'banner';
}

/**
 * Membership in an ordered collection (the presidential records, for instance).
 * `position` is the collection's own ordering key — presidency number, not publication
 * date — so an index can present the collection in the order the subject actually runs in
 * rather than the order the entries happened to be written.
 */
export const storyCollectionSchema = z.object({
  id: z
    .string()
    .min(1)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  label: z.string().min(1).max(120),
  position: z.number().int().min(0),
  /** Short label for this entry within the collection, e.g. "16th president". */
  positionLabel: z.string().min(1).max(80).optional(),
});
export type StoryCollectionDoc = z.infer<typeof storyCollectionSchema>;

export const STORY_CONTRIBUTOR_ROLES = [
  'author',
  'researcher',
  'editor',
  'fact_checker',
  'visual_editor',
] as const;
export type StoryContributorRole = (typeof STORY_CONTRIBUTOR_ROLES)[number];

/** Public credit snapshots contain no authentication or private contact information. */
export const storyContributorSchema = z.object({
  id: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().trim().min(1).max(120),
  kind: z.enum(['person', 'editorial']),
  roles: z.array(z.enum(STORY_CONTRIBUTOR_ROLES)).min(1).max(5),
});
export type StoryContributorDoc = z.infer<typeof storyContributorSchema>;

export const contributorLinkSchema = z.object({
  label: z.string().trim().min(1).max(80),
  url: z.string().url().max(2048),
});
export type ContributorLinkDoc = z.infer<typeof contributorLinkSchema>;

/** Released public author/contributor profile projection (no account or private contact fields). */
export const publicContributorProjectionSchema = z.object({
  id: storyContributorSchema.shape.id,
  name: storyContributorSchema.shape.name,
  kind: storyContributorSchema.shape.kind,
  displayTitle: z.string().max(160).default(''),
  shortBio: z.string().max(400).default(''),
  biography: z.string().max(2000).default(''),
  location: z.string().max(160).default(''),
  avatar: storyImageSchema.optional(),
  links: z.array(contributorLinkSchema).max(12).default([]),
  expertiseTags: z
    .array(
      z.object({
        slug: z
          .string()
          .min(1)
          .max(100)
          .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
        label: z.string().min(1).max(80),
      }),
    )
    .max(20)
    .default([]),
});
export type PublicContributorProjectionDoc = z.infer<typeof publicContributorProjectionSchema>;

export const TAG_CATEGORIES = [
  'subject',
  'era',
  'theme',
  'movement',
  'place_type',
  'format_lens',
] as const;
export const tagCategorySchema = z.enum(TAG_CATEGORIES);
export type TagCategory = z.infer<typeof tagCategorySchema>;

/** Released public taxonomy tag projection for `/topics/[slug]` and story/entity chips. */
export const publicTagProjectionSchema = z.object({
  id: z.string().uuid(),
  slug: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  label: z.string().trim().min(1).max(80),
  description: z.string().max(1000).default(''),
  category: tagCategorySchema.default('subject'),
  aliases: z.array(z.string().trim().min(1).max(80)).max(24).default([]),
  featured: z.boolean().default(false),
});
export type PublicTagProjectionDoc = z.infer<typeof publicTagProjectionSchema>;

export const publicStoryProjectionSchema = z.object({
  id: z.string().min(1),
  releaseId: z.string().min(1),
  slug: z
    .string()
    .min(1)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  format: storyFormatSchema.default('chapter'),
  layout: storyLayoutSchema.optional(),
  layoutConfig: storyLayoutConfigSchema.optional(),
  title: z.string().min(1).max(160),
  summary: z.string().min(1).max(600),
  heroImage: storyImageSchema.optional(),
  publishedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  updatedAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  eraLabel: z.string().min(1).max(80),
  placeLabel: z.string().min(1).max(120),
  themeId: storyThemeIdSchema.optional(),
  collection: storyCollectionSchema.optional(),
  /** Free facet labels the index groups and filters on (era grouping, subject class). */
  tags: z.array(z.string().min(1).max(80)).max(12).default([]),
  body: storyBodySchema,
  references: z.array(storyReferenceSchema).default([]),
  relatedEntityIds: z.array(z.string().min(1)).default([]),
  contributors: z.array(storyContributorSchema).max(24).default([]),
});
export type PublicStoryProjectionDoc = z.infer<typeof publicStoryProjectionSchema>;

/** Thin list-item projection for the `/stories` index — no body or references. */
export const publicStoryListItemSchema = publicStoryProjectionSchema.omit({
  body: true,
  references: true,
  relatedEntityIds: true,
});
export type PublicStoryListItemDoc = z.infer<typeof publicStoryListItemSchema>;

/* ------------------------------------------------------------------------- *
 * Citation integrity.
 * ------------------------------------------------------------------------- */

const INLINE_CITATION_PATTERN = /\[ref:([a-z0-9]+(?:-[a-z0-9]+)*)\]/g;

/** Every distinct `[ref:<id>]` id used in a block of prose text. */
export function extractInlineCitationIds(text: string): readonly string[] {
  const ids = new Set<string>();
  for (const match of text.matchAll(INLINE_CITATION_PATTERN)) {
    ids.add(match[1]!);
  }
  return [...ids];
}

export type StoryCitationIntegrityIssue =
  | { readonly kind: 'unknown_reference'; readonly refId: string }
  | { readonly kind: 'unused_reference'; readonly refId: string };

/**
 * Check that inline `[ref:<id>]` markers and the `references[]` list agree:
 * every marker resolves to a reference, and every authored reference is either
 * cited inline or attached to a data block (data-block provenance is folded in
 * by the renderer, so references backing figures/stats are considered used when
 * `dataBackedRefIds` includes them).
 */
export function collectStoryCitationIssues(
  story: Pick<PublicStoryProjectionDoc, 'body' | 'references'>,
  dataBackedRefIds: readonly string[] = [],
): readonly StoryCitationIntegrityIssue[] {
  const referenceIds = new Set(story.references.map((ref) => ref.id));
  const usedIds = new Set<string>(dataBackedRefIds);
  const issues: StoryCitationIntegrityIssue[] = [];

  for (const block of story.body) {
    // Every block that carries author-written prose is scanned: a call-out bullet or a
    // table cell is exactly where an uncited claim would otherwise hide.
    const texts = storyBlockProseTexts(block);
    for (const text of texts) {
      for (const refId of extractInlineCitationIds(text)) {
        usedIds.add(refId);
        if (!referenceIds.has(refId)) {
          issues.push({ kind: 'unknown_reference', refId });
        }
      }
    }
  }

  for (const ref of story.references) {
    if (!usedIds.has(ref.id)) {
      issues.push({ kind: 'unused_reference', refId: ref.id });
    }
  }

  return issues;
}

/** Throws when inline citations and references disagree. Promote-gate hook. */
export function assertStoryCitationIntegrity(
  story: Pick<PublicStoryProjectionDoc, 'body' | 'references'>,
  dataBackedRefIds: readonly string[] = [],
): void {
  const issues = collectStoryCitationIssues(story, dataBackedRefIds);
  if (issues.length === 0) return;
  const detail = issues
    .map((issue) =>
      issue.kind === 'unknown_reference'
        ? `inline [ref:${issue.refId}] has no matching reference`
        : `reference "${issue.refId}" is never cited`,
    )
    .join('; ');
  throw new Error(`story citation integrity failed: ${detail}`);
}
