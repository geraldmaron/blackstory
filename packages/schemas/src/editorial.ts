/** Private drafts retain the public block format while allowing unfinished prose. */
import { z } from 'zod';
import {
  contributorLinkSchema,
  storyBodyBlockSchema,
  storyContributorSchema,
  publicStoryProjectionSchema,
  tagCategorySchema,
} from './public-stories.js';

// Draft text remains bounded while publication enforces completed field formats.
// Recursion preserves the exact supported object keys and discriminators.
function unfinished(schema: z.ZodTypeAny): z.ZodTypeAny {
  if (schema instanceof z.ZodString) return z.string().max(schema.maxLength ?? 100000);
  if (schema instanceof z.ZodDefault)
    return unfinished(schema.removeDefault()).default(schema._def.defaultValue());
  if (schema instanceof z.ZodOptional)
    return z.preprocess(
      (value) => (value === '' ? undefined : value),
      unfinished(schema.unwrap()).optional(),
    );
  if (schema instanceof z.ZodArray) return z.array(unfinished(schema.element)).max(500);
  if (schema instanceof z.ZodObject)
    return z.object(
      Object.fromEntries(
        Object.entries(schema.shape).map(([key, value]) => [
          key,
          unfinished(value as z.ZodTypeAny),
        ]),
      ),
    );
  return schema;
}
const draftBlocks = storyBodyBlockSchema.options.map((schema) => unfinished(schema));
export const storyDraftSchema = publicStoryProjectionSchema.omit({ releaseId: true }).extend({
  title: z.string().max(160),
  summary: z.string().max(600),
  eraLabel: z.string().max(80),
  placeLabel: z.string().max(120),
  heroImage: unfinished(publicStoryProjectionSchema.shape.heroImage),
  references: unfinished(publicStoryProjectionSchema.shape.references),
  body: z.array(z.union(draftBlocks as [z.ZodTypeAny, z.ZodTypeAny, ...z.ZodTypeAny[]])).max(500),
}) as unknown as z.ZodType<Omit<z.infer<typeof publicStoryProjectionSchema>, 'releaseId'>>;
export type StoryDraft = z.infer<typeof storyDraftSchema>;
export const editorialContributorSchema = storyContributorSchema.omit({ roles: true }).extend({
  biography: z.string().max(2000),
  displayTitle: z.string().max(160).default(''),
  shortBio: z.string().max(400).default(''),
  location: z.string().max(160).default(''),
  avatarMediaId: z.string().uuid().nullable().optional(),
  links: z.array(contributorLinkSchema).max(12).default([]),
  isPublic: z.boolean().default(true),
  archivedAt: z.string().nullable().optional(),
  expertiseTagIds: z.array(z.string().uuid()).max(20).default([]),
});
export const editorialContributorMutationSchema = editorialContributorSchema.extend({
  linkToMe: z.boolean().optional(),
});
export type EditorialContributor = z.infer<typeof editorialContributorSchema>;
export type EditorialContributorInput = z.input<typeof editorialContributorSchema>;

export const editorialTagSchema = z.object({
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
  archivedAt: z.string().nullable().optional(),
});
export const editorialTagMutationSchema = editorialTagSchema
  .omit({ id: true, archivedAt: true })
  .extend({
    id: z.string().uuid().optional(),
  });
export type EditorialTag = z.infer<typeof editorialTagSchema>;
export type EditorialTagMutation = z.infer<typeof editorialTagMutationSchema>;

export const MEDIA_ASSET_CONTENT_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'audio/mpeg',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
] as const;

export const editorialMediaAssetSchema = z.object({
  id: z.string().uuid(),
  title: z.string().max(240).default(''),
  altText: z.string().max(1000).default(''),
  caption: z.string().max(1000).default(''),
  contentType: z.enum(MEDIA_ASSET_CONTENT_TYPES),
  objectPath: z.string().min(1),
  contentHash: z.string().min(1),
  byteLength: z.number().int().positive().max(26214400),
  width: z.number().int().positive().nullable().optional(),
  height: z.number().int().positive().nullable().optional(),
  credit: z.string().trim().min(1).max(400),
  rightsStatus: z.enum(['public_domain', 'licensed', 'fair_use']),
  sourceUrl: z.string().url().max(2048).nullable().optional(),
  publicUrl: z.string().url().max(2048).nullable().optional(),
  archivedAt: z.string().nullable().optional(),
  createdAt: z.string(),
  tagIds: z.array(z.string().uuid()).default([]),
});
export type EditorialMediaAsset = z.infer<typeof editorialMediaAssetSchema>;

export const editorialMediaAssetUpdateSchema = z.object({
  title: z.string().max(240).optional(),
  altText: z.string().max(1000).optional(),
  caption: z.string().max(1000).optional(),
  credit: z.string().trim().min(1).max(400).optional(),
  rightsStatus: z.enum(['public_domain', 'licensed', 'fair_use']).optional(),
  sourceUrl: z.string().url().max(2048).nullable().optional(),
  tagIds: z.array(z.string().uuid()).max(20).optional(),
});
export type EditorialMediaAssetUpdate = z.infer<typeof editorialMediaAssetUpdateSchema>;

export const storyPreviewTokenSchema = z.object({
  id: z.string().uuid(),
  storyId: z.string().min(1),
  revision: z.number().int().positive(),
  label: z.string().max(120),
  expiresAt: z.string(),
  revokedAt: z.string().nullable(),
  createdAt: z.string(),
});
export type StoryPreviewToken = z.infer<typeof storyPreviewTokenSchema>;

export type EditorialStory = {
  draft: StoryDraft;
  revision: number;
  blockers?: string[];
  status: 'draft' | 'review' | 'published' | 'archived';
  archivedAt?: string | null;
  scheduledPublishAt?: string | null;
  activePublicReleaseId?: string | null;
  publication?: {
    releaseId: string;
    previousReleaseId: string;
    revision: number;
    canRollback: boolean;
  } | null;
  review: { decision: string; reason: string; reviewerId: string } | null;
  history: { revision: number; actorId: string; reason: string; createdAt: string }[];
};

import { RELATIONSHIP_TYPES } from './relationship-vocabulary.js';
export const entityEditorialProposalSchema = z.object({
  entityId: z.string().min(1).max(200),
  beforeHash: z.string().regex(/^[a-f0-9]{64}$/),
  summary: z.string().trim().min(1).max(2000),
  historicalContext: z.string().max(20000),
  evidence: z
    .array(
      z.object({
        url: z.string().url().max(2048),
        title: z.string().trim().min(1).max(300),
        excerpt: z.string().trim().min(1).max(5000),
      }),
    )
    .min(1)
    .max(30),
  relationships: z
    .array(
      z.object({
        targetId: z.string().min(1).max(200),
        predicate: z.enum(RELATIONSHIP_TYPES),
        statement: z.string().trim().min(1).max(2000),
        evidenceIndex: z.number().int().min(0).max(29),
      }),
    )
    .max(30),
});
export type EntityEditorialProposal = z.infer<typeof entityEditorialProposalSchema>;
