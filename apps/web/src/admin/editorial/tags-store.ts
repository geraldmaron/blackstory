/** Audited persistence for the canonical cross-asset taxonomy (`reference.tags` and asset joins). */
import type pg from 'pg';
import {
  editorialTagMutationSchema,
  type EditorialTag,
  type EditorialTagMutation,
  type TagCategory,
} from '@repo/schemas';
import { queryPostgres } from '../lib/canonical-postgres-client';
import { editorialWrite, type Actor } from './store';
import { EditorialProblem } from './problem';

export type TagUsageCounts = {
  readonly stories: number;
  readonly entities: number;
  readonly media: number;
  readonly sources: number;
  readonly collections: number;
  readonly contributors: number;
};

export type TagListing = EditorialTag & {
  readonly usage: TagUsageCounts;
};

export type TaggableAssetType =
  'story' | 'entity' | 'media' | 'source' | 'collection' | 'contributor';

export function slugifyTagLabel(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

type TagRow = {
  id: string;
  slug: string;
  label: string;
  description: string;
  category: TagCategory;
  aliases: string[];
  featured: boolean;
  archived_at: string | null;
  stories: number;
  entities: number;
  media: number;
  sources: number;
  collections: number;
  contributors: number;
};

export async function listTags(options?: { includeArchived?: boolean }): Promise<TagListing[]> {
  const where = options?.includeArchived ? '' : 'WHERE t.archived_at IS NULL';
  const rows = await queryPostgres<TagRow>(
    `SELECT t.id, t.slug, t.label, t.description, t.category, t.aliases, t.featured,
      t.archived_at::text AS archived_at,
      (SELECT count(*)::int FROM reference.story_tags st
        JOIN reference.stories s ON s.id = st.story_id AND s.archived_at IS NULL
        WHERE st.tag_id = t.id) AS stories,
      (SELECT count(*)::int FROM canonical.entity_tags et WHERE et.tag_id = t.id) AS entities,
      (SELECT count(*)::int FROM reference.media_tags mt
        JOIN reference.media_assets m ON m.id = mt.media_id AND m.archived_at IS NULL
        WHERE mt.tag_id = t.id) AS media,
      (SELECT count(*)::int FROM evidence.source_tags srt WHERE srt.tag_id = t.id) AS sources,
      (SELECT count(*)::int FROM reference.collection_tags ct WHERE ct.tag_id = t.id) AS collections,
      (SELECT count(*)::int FROM reference.contributor_tags cbt WHERE cbt.tag_id = t.id) AS contributors
    FROM reference.tags t
    ${where}
    ORDER BY t.featured DESC, t.label ASC`,
  );
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    label: row.label,
    description: row.description,
    category: row.category,
    aliases: row.aliases ?? [],
    featured: row.featured,
    archivedAt: row.archived_at,
    usage: {
      stories: row.stories,
      entities: row.entities,
      media: row.media,
      sources: row.sources,
      collections: row.collections,
      contributors: row.contributors,
    },
  }));
}

export async function saveTag(actor: Actor, input: EditorialTagMutation, reason: string) {
  const parsed = editorialTagMutationSchema.parse(input);
  const aliases = [...new Set(parsed.aliases.map((a) => a.trim()).filter(Boolean))];
  const subjectId = parsed.id ?? parsed.slug;
  return editorialWrite(actor, 'canonical:write', subjectId, 'tag.save', reason, async (db) => {
    if (parsed.id) {
      const updated = await db.query<{ id: string; slug: string }>(
        `UPDATE reference.tags
        SET slug = $2, label = $3, description = $4, category = $5, aliases = $6::text[],
            featured = $7, updated_at = now()
        WHERE id = $1
        RETURNING id, slug`,
        [
          parsed.id,
          parsed.slug,
          parsed.label,
          parsed.description,
          parsed.category,
          aliases,
          parsed.featured,
        ],
      );
      if (!updated.rows[0]) throw new EditorialProblem('Tag not found.');
      return updated.rows[0];
    }
    const inserted = await db.query<{ id: string; slug: string }>(
      `INSERT INTO reference.tags (slug, label, description, category, aliases, featured)
      VALUES ($1, $2, $3, $4, $5::text[], $6)
      ON CONFLICT (slug) DO UPDATE SET
        label = EXCLUDED.label,
        description = EXCLUDED.description,
        category = EXCLUDED.category,
        aliases = EXCLUDED.aliases,
        featured = EXCLUDED.featured,
        archived_at = NULL,
        updated_at = now()
      RETURNING id, slug`,
      [parsed.slug, parsed.label, parsed.description, parsed.category, aliases, parsed.featured],
    );
    return inserted.rows[0]!;
  });
}

/**
 * Atomically merges `sourceTagId` into `targetTagId`: re-points all six cross-asset join tables,
 * adds the retired label and aliases onto the surviving tag, updates denormalized `stories.tags`
 * labels, and archives the retired tag.
 */
export async function mergeTags(
  actor: Actor,
  sourceTagId: string,
  targetTagId: string,
  reason: string,
) {
  if (sourceTagId === targetTagId)
    throw new EditorialProblem('Choose two different tags to merge.');
  return editorialWrite(actor, 'canonical:merge', targetTagId, 'tag.merge', reason, async (db) => {
    const rows = await db.query<{ id: string; slug: string; label: string; aliases: string[] }>(
      'SELECT id, slug, label, aliases FROM reference.tags WHERE id = ANY($1::uuid[]) FOR UPDATE',
      [[sourceTagId, targetTagId]],
    );
    const source = rows.rows.find((r) => r.id === sourceTagId);
    const target = rows.rows.find((r) => r.id === targetTagId);
    if (!source || !target) throw new EditorialProblem('Both tags must exist before merging.');

    await db.query(
      `INSERT INTO reference.story_tags (story_id, tag_id, position)
        SELECT story_id, $2, position FROM reference.story_tags WHERE tag_id = $1
        ON CONFLICT (story_id, tag_id) DO NOTHING`,
      [sourceTagId, targetTagId],
    );
    await db.query('DELETE FROM reference.story_tags WHERE tag_id = $1', [sourceTagId]);

    await db.query(
      `INSERT INTO canonical.entity_tags (entity_id, tag_id)
        SELECT entity_id, $2 FROM canonical.entity_tags WHERE tag_id = $1
        ON CONFLICT (entity_id, tag_id) DO NOTHING`,
      [sourceTagId, targetTagId],
    );
    await db.query('DELETE FROM canonical.entity_tags WHERE tag_id = $1', [sourceTagId]);

    await db.query(
      `INSERT INTO reference.media_tags (media_id, tag_id)
        SELECT media_id, $2 FROM reference.media_tags WHERE tag_id = $1
        ON CONFLICT (media_id, tag_id) DO NOTHING`,
      [sourceTagId, targetTagId],
    );
    await db.query('DELETE FROM reference.media_tags WHERE tag_id = $1', [sourceTagId]);

    await db.query(
      `INSERT INTO evidence.source_tags (organization_id, tag_id)
        SELECT organization_id, $2 FROM evidence.source_tags WHERE tag_id = $1
        ON CONFLICT (organization_id, tag_id) DO NOTHING`,
      [sourceTagId, targetTagId],
    );
    await db.query('DELETE FROM evidence.source_tags WHERE tag_id = $1', [sourceTagId]);

    await db.query(
      `INSERT INTO reference.collection_tags (collection_id, tag_id)
        SELECT collection_id, $2 FROM reference.collection_tags WHERE tag_id = $1
        ON CONFLICT (collection_id, tag_id) DO NOTHING`,
      [sourceTagId, targetTagId],
    );
    await db.query('DELETE FROM reference.collection_tags WHERE tag_id = $1', [sourceTagId]);

    await db.query(
      `INSERT INTO reference.contributor_tags (contributor_id, tag_id)
        SELECT contributor_id, $2 FROM reference.contributor_tags WHERE tag_id = $1
        ON CONFLICT (contributor_id, tag_id) DO NOTHING`,
      [sourceTagId, targetTagId],
    );
    await db.query('DELETE FROM reference.contributor_tags WHERE tag_id = $1', [sourceTagId]);

    const mergedAliases = [
      ...new Set(
        [...target.aliases, source.label, ...source.aliases]
          .map((value) => value.trim())
          .filter((value) => value && value.toLowerCase() !== target.label.toLowerCase()),
      ),
    ].slice(0, 24);

    await db.query(
      'UPDATE reference.tags SET aliases = $2::text[], updated_at = now() WHERE id = $1',
      [targetTagId, mergedAliases],
    );
    await db.query(
      'UPDATE reference.tags SET archived_at = now(), featured = false, updated_at = now() WHERE id = $1',
      [sourceTagId],
    );

    // Keep denormalized story.tags arrays in sync with canonical joins on active stories.
    await db.query(
      `UPDATE reference.stories s
        SET tags = COALESCE(
          (SELECT array_agg(t.label ORDER BY st.position, t.label)
           FROM reference.story_tags st
           JOIN reference.tags t ON t.id = st.tag_id AND t.archived_at IS NULL
           WHERE st.story_id = s.id),
          '{}'::text[]
        )
        WHERE s.id IN (SELECT story_id FROM reference.story_tags WHERE tag_id = $1)`,
      [targetTagId],
    );

    return { targetTagId, archivedTagId: sourceTagId };
  });
}

/**
 * Resolves every string label in `labels` to a canonical `reference.tags` row (matching slug or
 * alias first, otherwise creating a subject tag). Call before upserting `reference.stories` so the
 * story row gets canonical labels in a single write without triggering a second revision bump.
 */
export async function resolveStoryTagsInTx(
  db: pg.PoolClient,
  labels: readonly string[],
): Promise<{ readonly tagIds: readonly string[]; readonly canonicalLabels: readonly string[] }> {
  const canonicalLabels: string[] = [];
  const tagIds: string[] = [];
  const seen = new Set<string>();

  for (const raw of labels) {
    const clean = raw.trim().slice(0, 80);
    const slug = slugifyTagLabel(clean);
    if (!clean || !slug) continue;

    // Match active canonical tag by slug or case-insensitive alias first.
    const existing = await db.query<{ id: string; label: string }>(
      `SELECT id, label FROM reference.tags
       WHERE archived_at IS NULL
         AND (slug = $1 OR EXISTS (
           SELECT 1 FROM unnest(aliases) AS a WHERE lower(btrim(a)) = lower($2)
         ))
       ORDER BY (slug = $1) DESC
       LIMIT 1`,
      [slug, clean],
    );

    let tag = existing.rows[0];
    if (!tag) {
      const inserted = await db.query<{ id: string; label: string }>(
        `INSERT INTO reference.tags (slug, label, category)
         VALUES ($1, $2, 'subject')
         ON CONFLICT (slug) DO UPDATE SET archived_at = NULL, updated_at = now()
         RETURNING id, label`,
        [slug, clean],
      );
      tag = inserted.rows[0]!;
    }
    if (seen.has(tag.id)) continue;
    seen.add(tag.id);
    tagIds.push(tag.id);
    canonicalLabels.push(tag.label);
  }

  return { tagIds, canonicalLabels };
}

/** Replaces `reference.story_tags` join rows in exact position order after the story row exists. */
export async function writeStoryTagsInTx(
  db: pg.PoolClient,
  storyId: string,
  tagIds: readonly string[],
): Promise<void> {
  await db.query('DELETE FROM reference.story_tags WHERE story_id = $1', [storyId]);
  for (const [position, tagId] of tagIds.entries()) {
    await db.query(
      'INSERT INTO reference.story_tags (story_id, tag_id, position) VALUES ($1, $2, $3)',
      [storyId, tagId, position],
    );
  }
}

const ASSET_TABLE: Record<
  Exclude<TaggableAssetType, 'story'>,
  { readonly table: string; readonly column: string; readonly cast: string }
> = {
  entity: { table: 'canonical.entity_tags', column: 'entity_id', cast: '$1::text' },
  media: { table: 'reference.media_tags', column: 'media_id', cast: '$1::uuid' },
  source: { table: 'evidence.source_tags', column: 'organization_id', cast: '$1::text' },
  collection: { table: 'reference.collection_tags', column: 'collection_id', cast: '$1::text' },
  contributor: { table: 'reference.contributor_tags', column: 'contributor_id', cast: '$1::text' },
};

export async function syncAssetTagsInTx(
  db: pg.PoolClient,
  assetType: Exclude<TaggableAssetType, 'story'>,
  assetId: string,
  tagIds: readonly string[],
): Promise<void> {
  const unique = [...new Set(tagIds)];
  const target = ASSET_TABLE[assetType];
  if (unique.length > 0) {
    const valid = await db.query<{ id: string }>(
      'SELECT id FROM reference.tags WHERE id = ANY($1::uuid[]) AND archived_at IS NULL',
      [unique],
    );
    if (valid.rows.length !== unique.length) {
      throw new EditorialProblem('One or more selected tags no longer exist.');
    }
  }
  await db.query(`DELETE FROM ${target.table} WHERE ${target.column} = ${target.cast}`, [assetId]);
  for (const tagId of unique) {
    await db.query(
      `INSERT INTO ${target.table} (${target.column}, tag_id) VALUES (${target.cast}, $2::uuid)`,
      [assetId, tagId],
    );
  }
}

export async function setAssetTags(
  actor: Actor,
  assetType: Exclude<TaggableAssetType, 'story'>,
  assetId: string,
  tagIds: readonly string[],
  reason: string,
) {
  return editorialWrite(
    actor,
    'canonical:write',
    assetId,
    `${assetType}.tags`,
    reason,
    async (db) => {
      await syncAssetTagsInTx(db, assetType, assetId, tagIds);
      return { assetType, assetId, tagIds: [...new Set(tagIds)] };
    },
  );
}
