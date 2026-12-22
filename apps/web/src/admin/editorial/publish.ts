/** Exact reviewed story revisions use the same signed release executor as catalog work. */
import { randomUUID } from 'node:crypto';
import {
  storyDraftSchema,
  publicStoryProjectionSchema,
  publicContributorProjectionSchema,
  publicTagProjectionSchema,
  type StoryImageDoc,
} from '@repo/schemas';
import type pg from 'pg';
import { copyRelease, finalizeEditorialRelease } from '../work/publish-work';
import { getPostgresPool } from '../lib/canonical-postgres-client';
import { storyBlockers, editorialWrite, EditorialConflict, type Actor } from './store';
import { editorialStorage } from './media';
import { EditorialProblem } from './problem';
import {
  REFERENCE_COLUMNS,
  rowToProjectionAuthoring,
  contentHash,
  type StoryRow,
} from '../../../../../packages/ops-data/scripts/lib/story-lifecycle';

type PrivateMediaRow = {
  id: string;
  content_type: string;
  object_path: string;
  content_hash: string;
  credit: string;
  rights_status: 'public_domain' | 'licensed' | 'fair_use';
  alt_text?: string;
  width?: number | null;
  height?: number | null;
};

async function promotePrivateMedia(
  media: PrivateMediaRow,
  scopePath: string,
  releaseId: string,
): Promise<{ url: string; objectPath: string }> {
  const storage = editorialStorage();
  const download = await storage.from('editorial-media').download(media.object_path);
  if (download.error || !download.data) throw new Error('Private media is unavailable.');
  const bytes = Buffer.from(await download.data.arrayBuffer());
  const { createHash } = await import('node:crypto');
  if (createHash('sha256').update(bytes).digest('hex') !== media.content_hash)
    throw new Error('Media integrity check failed.');
  const path = `releases/${releaseId}/${scopePath}/${media.id}-${media.content_hash}`;
  const upload = await storage.from('public-media').upload(path, bytes, {
    contentType: media.content_type,
    upsert: false,
    cacheControl: '31536000',
  });
  if (
    upload.error &&
    String(upload.error.statusCode) !== '409' &&
    !upload.error.message.toLowerCase().includes('already exists')
  )
    throw new Error('Release media upload failed.');
  const url = storage.from('public-media').getPublicUrl(path).data.publicUrl;
  const check = await fetch(url);
  if (
    !check.ok ||
    createHash('sha256')
      .update(Buffer.from(await check.arrayBuffer()))
      .digest('hex') !== media.content_hash
  )
    throw new Error('Release media readback failed.');
  return { url, objectPath: path };
}

async function releaseImage(
  image: StoryImageDoc,
  storyId: string,
  releaseId: string,
): Promise<StoryImageDoc> {
  const pathname = new URL(image.url).pathname;
  const storyMatch = pathname.match(/^\/admin\/stories\/media\/([a-f0-9-]+)$/);
  const libraryMatch = pathname.match(/^\/admin\/(?:api\/)?media\/([a-f0-9-]+)\/file$/);
  if (!storyMatch && !libraryMatch) return image;

  let media: PrivateMediaRow | undefined;
  if (storyMatch) {
    const rows = await getPostgresPool().query<PrivateMediaRow>(
      'SELECT id, content_type, object_path, content_hash, credit, rights_status FROM reference.editorial_media WHERE id=$1 AND story_id=$2',
      [storyMatch[1], storyId],
    );
    media = rows.rows[0];
    if (!media) throw new Error('This image does not belong to the story.');
  } else if (libraryMatch) {
    const rows = await getPostgresPool().query<PrivateMediaRow>(
      'SELECT id, content_type, object_path, content_hash, credit, rights_status, alt_text, width, height FROM reference.media_assets WHERE id=$1::uuid AND archived_at IS NULL',
      [libraryMatch[1]],
    );
    media = rows.rows[0];
    if (!media) throw new Error('This media library asset is unavailable.');
  }
  const promoted = await promotePrivateMedia(media!, `stories/${storyId}`, releaseId);
  return {
    ...image,
    url: promoted.url,
    objectPath: promoted.objectPath,
    credit: media!.credit,
    rightsStatus: media!.rights_status,
  };
}

async function releaseAudioUrl(
  url: string,
  storyId: string,
  releaseId: string,
): Promise<{
  readonly url: string;
  readonly objectPath?: string;
  readonly credit?: string;
  readonly rightsStatus?: StoryImageDoc['rightsStatus'];
}> {
  const pathname = new URL(url).pathname;
  const libraryMatch = pathname.match(/^\/admin\/(?:api\/)?media\/([a-f0-9-]+)\/file$/);
  if (!libraryMatch) return { url };
  const rows = await getPostgresPool().query<PrivateMediaRow>(
    'SELECT id, content_type, object_path, content_hash, credit, rights_status FROM reference.media_assets WHERE id=$1::uuid AND archived_at IS NULL',
    [libraryMatch[1]],
  );
  const media = rows.rows[0];
  if (!media) throw new Error('This media library audio asset is unavailable.');
  const promoted = await promotePrivateMedia(media, `stories/${storyId}`, releaseId);
  return {
    url: promoted.url,
    objectPath: promoted.objectPath,
    credit: media.credit,
    rightsStatus: media.rights_status,
  };
}

/** Sync active public contributor profiles and canonical taxonomy projections onto `releaseId`. */
export async function syncReleaseContributorsAndTags(
  db: pg.PoolClient,
  releaseId: string,
): Promise<void> {
  // 1. Public contributor profiles
  const contributors = await db.query<{
    id: string;
    name: string;
    kind: 'person' | 'editorial';
    display_title: string;
    short_bio: string;
    biography: string;
    location: string;
    links: unknown;
    avatar_media_id: string | null;
    expertise_tags: { slug: string; label: string }[] | null;
  }>(
    `SELECT c.id, c.name, c.kind, c.display_title, c.short_bio, c.biography, c.location,
      c.links, c.avatar_media_id::text AS avatar_media_id,
      COALESCE(
        (SELECT jsonb_agg(jsonb_build_object('slug', t.slug, 'label', t.label) ORDER BY t.label)
         FROM reference.contributor_tags ct
         JOIN reference.tags t ON t.id = ct.tag_id AND t.archived_at IS NULL
         WHERE ct.contributor_id = c.id),
        '[]'::jsonb
      ) AS expertise_tags
     FROM reference.contributors c
     WHERE c.is_public = true AND c.archived_at IS NULL`,
  );

  await db.query('DELETE FROM published.release_contributors WHERE release_id = $1', [releaseId]);
  for (const row of contributors.rows) {
    let avatar: StoryImageDoc | undefined;
    if (row.avatar_media_id) {
      const assetRows = await db.query<
        PrivateMediaRow & { public_url: string | null; public_object_path: string | null }
      >(
        `SELECT id, content_type, object_path, content_hash, credit, rights_status,
          alt_text, width, height, public_url, public_object_path
         FROM reference.media_assets WHERE id = $1::uuid AND archived_at IS NULL`,
        [row.avatar_media_id],
      );
      const asset = assetRows.rows[0];
      if (asset) {
        let publicUrl = asset.public_url;
        let publicObjectPath = asset.public_object_path;
        if (!publicUrl) {
          const promoted = await promotePrivateMedia(asset, `contributors/${row.id}`, releaseId);
          publicUrl = promoted.url;
          publicObjectPath = promoted.objectPath;
          await db.query(
            'UPDATE reference.media_assets SET public_url = $2, public_object_path = $3 WHERE id = $1::uuid',
            [asset.id, publicUrl, publicObjectPath],
          );
        }
        avatar = {
          url: publicUrl,
          alt: asset.alt_text?.trim() || row.name,
          credit: asset.credit,
          rightsStatus: asset.rights_status,
          ...(asset.width ? { width: asset.width } : {}),
          ...(asset.height ? { height: asset.height } : {}),
          ...(publicObjectPath ? { objectPath: publicObjectPath } : {}),
        };
      }
    }
    const doc = publicContributorProjectionSchema.parse({
      id: row.id,
      name: row.name,
      kind: row.kind,
      displayTitle: row.display_title,
      shortBio: row.short_bio,
      biography: row.biography,
      location: row.location,
      ...(avatar ? { avatar } : {}),
      links: row.links ?? [],
      expertiseTags: row.expertise_tags ?? [],
    });
    await db.query(
      `INSERT INTO published.release_contributors (release_id, contributor_id, payload, content_hash)
       VALUES ($1, $2, $3::jsonb, $4)`,
      [releaseId, doc.id, JSON.stringify(doc), contentHash(doc)],
    );
  }

  // 2. Canonical taxonomy tags and release-scoped assignments
  const tags = await db.query<{
    id: string;
    slug: string;
    label: string;
    description: string;
    category: string;
    aliases: string[];
    featured: boolean;
  }>(
    `SELECT id::text AS id, slug, label, description, category, aliases, featured
     FROM reference.tags
     WHERE archived_at IS NULL`,
  );

  await db.query('DELETE FROM published.release_tag_assignments WHERE release_id = $1', [
    releaseId,
  ]);
  await db.query('DELETE FROM published.release_tags WHERE release_id = $1', [releaseId]);

  for (const row of tags.rows) {
    const doc = publicTagProjectionSchema.parse({
      id: row.id,
      slug: row.slug,
      label: row.label,
      description: row.description,
      category: row.category,
      aliases: row.aliases ?? [],
      featured: row.featured,
    });
    await db.query(
      `INSERT INTO published.release_tags (release_id, tag_id, slug, category, featured, payload, content_hash)
       VALUES ($1, $2::uuid, $3, $4, $5, $6::jsonb, $7)`,
      [
        releaseId,
        doc.id,
        doc.slug,
        doc.category,
        doc.featured,
        JSON.stringify(doc),
        contentHash(doc),
      ],
    );
  }

  // Story tag assignments scoped to stories actually present in this release.
  await db.query(
    `INSERT INTO published.release_tag_assignments (release_id, tag_id, asset_type, asset_id, position)
     SELECT $1, st.tag_id, 'story', rs.story_id, st.position
     FROM reference.story_tags st
     JOIN published.release_stories rs ON rs.release_id = $1 AND rs.story_id = st.story_id
     JOIN reference.tags t ON t.id = st.tag_id AND t.archived_at IS NULL
     ON CONFLICT DO NOTHING`,
    [releaseId],
  );

  // Entity tag assignments scoped to entities actually present in this release.
  await db.query(
    `INSERT INTO published.release_tag_assignments (release_id, tag_id, asset_type, asset_id, position)
     SELECT $1, et.tag_id, 'entity', re.entity_id, 0
     FROM canonical.entity_tags et
     JOIN published.release_entities re ON re.release_id = $1 AND re.entity_id = et.entity_id
     JOIN reference.tags t ON t.id = et.tag_id AND t.archived_at IS NULL
     ON CONFLICT DO NOTHING`,
    [releaseId],
  );

  // Collection tag assignments for collections present in this release.
  await db.query(
    `INSERT INTO published.release_tag_assignments (release_id, tag_id, asset_type, asset_id, position)
     SELECT DISTINCT $1, ct.tag_id, 'collection', ct.collection_id, 0
     FROM reference.collection_tags ct
     JOIN published.release_stories rs ON rs.release_id = $1 AND rs.collection_id = ct.collection_id
     JOIN reference.tags t ON t.id = ct.tag_id AND t.archived_at IS NULL
     ON CONFLICT DO NOTHING`,
    [releaseId],
  );

  // Source organization tag assignments (only non-merged organizations).
  await db.query(
    `INSERT INTO published.release_tag_assignments (release_id, tag_id, asset_type, asset_id, position)
     SELECT $1, st.tag_id, 'source', st.organization_id, 0
     FROM evidence.source_tags st
     JOIN evidence.source_organizations o ON o.id = st.organization_id AND o.merged_into_organization_id IS NULL
     JOIN reference.tags t ON t.id = st.tag_id AND t.archived_at IS NULL
     ON CONFLICT DO NOTHING`,
    [releaseId],
  );
}
export async function publishStory(actor: Actor, id: string, revision: number, reason: string) {
  return editorialWrite(actor, 'publication:publish', id, 'story.publish', reason, async (db) => {
    await db.query(
      "SELECT pg_advisory_xact_lock(hashtextextended('publication-release-pointer',0))",
    );
    const selected = await db.query<StoryRow & { revision: string; archived_at: string | null }>(
      `SELECT ${REFERENCE_COLUMNS},revision,archived_at FROM reference.stories WHERE id=$1 FOR UPDATE`,
      [id],
    );
    const row = selected.rows[0];
    if (!row || Number(row.revision) !== revision)
      throw new EditorialConflict('The story changed. Review its current revision.');
    if (row.archived_at)
      throw new Error('Restore this archived story before review or publication.');
    const priorPublication = await db.query(
      `SELECT p.release_id,p.previous_release_id FROM reference.story_publications p
       JOIN published.active_release a ON a.release_id=p.release_id AND a.id='active'
       WHERE p.story_id=$1 AND p.revision=$2 ORDER BY p.created_at DESC LIMIT 1`,
      [id, revision],
    );
    if (priorPublication.rows[0]) {
      await db.query("UPDATE reference.stories SET status='published' WHERE id=$1", [id]);
      return {
        releaseId: priorPublication.rows[0].release_id,
        previousReleaseId: priorPublication.rows[0].previous_release_id,
        revision,
      };
    }
    const review = await db.query(
      'SELECT decision FROM reference.story_reviews WHERE story_id=$1 AND revision=$2 ORDER BY created_at DESC,id DESC LIMIT 1',
      [id, revision],
    );
    if (review.rows[0]?.decision !== 'approved')
      throw new Error('The current revision needs approval before publication.');
    const draft = storyDraftSchema.parse(rowToProjectionAuthoring(row));
    const blockers = await storyBlockers(draft, db);
    if (blockers.length) throw new EditorialProblem(blockers.join('\n'));
    const active = await db.query(
      "SELECT release_id FROM published.active_release WHERE id='active' FOR UPDATE",
    );
    const previous = active.rows[0]?.release_id;
    if (!previous) throw new Error('An existing catalog release is required.');
    const releaseId = `rel_story_${randomUUID().replaceAll('-', '')}`,
      now = new Date().toISOString();
    await db.query(
      "INSERT INTO publication.releases(id,status,search_index_version,created_by,created_at) VALUES($1,'preview',$2,$3,$4)",
      [releaseId, `search_${releaseId}`, actor.uid, now],
    );
    await copyRelease(db, previous, releaseId);
    if (draft.heroImage) draft.heroImage = await releaseImage(draft.heroImage, id, releaseId);
    for (const block of draft.body) {
      if (block.type === 'image') {
        block.image = await releaseImage(block.image, id, releaseId);
      } else if (block.type === 'mediaText') {
        block.image = await releaseImage(block.image, id, releaseId);
      } else if (block.type === 'gallery') {
        for (const item of block.items) {
          item.image = await releaseImage(item.image, id, releaseId);
        }
      } else if (block.type === 'audio') {
        const promotedAudio = await releaseAudioUrl(block.url, id, releaseId);
        block.url = promotedAudio.url;
        if (promotedAudio.objectPath) block.objectPath = promotedAudio.objectPath;
        if (promotedAudio.credit) block.credit = promotedAudio.credit;
        if (promotedAudio.rightsStatus) block.rightsStatus = promotedAudio.rightsStatus;
      }
    }
    const doc = publicStoryProjectionSchema.parse({ ...draft, releaseId });
    await db.query(
      `INSERT INTO published.release_stories(release_id,story_id,slug,theme_id,published_at,payload,content_hash) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7)
   ON CONFLICT(release_id,story_id) DO UPDATE SET slug=EXCLUDED.slug,theme_id=EXCLUDED.theme_id,published_at=EXCLUDED.published_at,payload=EXCLUDED.payload,content_hash=EXCLUDED.content_hash`,
      [
        releaseId,
        id,
        doc.slug,
        doc.themeId ?? null,
        doc.publishedAt,
        JSON.stringify(doc),
        contentHash(doc),
      ],
    );
    await syncReleaseContributorsAndTags(db, releaseId);
    await finalizeEditorialRelease(db, getPostgresPool(), previous, releaseId, now, async () => {
      const allowed = await db.query(
        'SELECT research.management_owner_can_publish($1) AS allowed',
        [actor.uid],
      );
      if (!allowed.rows[0]?.allowed) throw new Error('Publication permission is no longer active.');
    });
    await db.query("UPDATE reference.stories SET status='published' WHERE id=$1", [id]);
    await db.query(
      'INSERT INTO reference.story_publications(story_id,revision,release_id,previous_release_id,actor_id,reason) VALUES($1,$2,$3,$4,$5,$6)',
      [id, revision, releaseId, previous, actor.uid, reason],
    );
    return { releaseId, previousReleaseId: previous, revision };
  });
}

/** Retract the latest story release without reverting unrelated catalog content. */
export async function rollbackStory(
  actor: Actor,
  id: string,
  expectedReleaseId: string,
  reason: string,
) {
  return editorialWrite(actor, 'publication:retract', id, 'story.rollback', reason, async (db) => {
    await db.query(
      "SELECT pg_advisory_xact_lock(hashtextextended('publication-release-pointer',0))",
    );
    const active = await db.query(
      "SELECT release_id FROM published.active_release WHERE id='active' FOR UPDATE",
    );
    if (active.rows[0]?.release_id !== expectedReleaseId)
      throw new EditorialConflict('The public release changed. Reload before rollback.');
    const receipts = await db.query(
      'SELECT previous_release_id FROM reference.story_publications WHERE story_id=$1 AND release_id=$2 ORDER BY created_at DESC LIMIT 1',
      [id, expectedReleaseId],
    );
    const previous = receipts.rows[0]?.previous_release_id;
    if (!previous) throw new Error('There is no story publication receipt for this release.');
    const old = await db.query(
      'SELECT payload FROM published.release_stories WHERE release_id=$1 AND story_id=$2',
      [previous, id],
    );
    if (old.rows.length) {
      const { verifySignedReleaseManifest, sha256Json } = await import('@repo/domain');
      const { createPublicKey, createHash } = await import('node:crypto');
      const signedRow = await db.query(
        'SELECT signed_manifest FROM publication.releases WHERE id=$1',
        [previous],
      );
      const signed = signedRow.rows[0]?.signed_manifest,
        pem = process.env.RELEASE_SIGNING_PUBLIC_KEY;
      if (
        !pem ||
        createHash('sha256').update(pem).digest('hex') !==
          process.env.EXPECTED_RELEASE_SIGNING_PUBLIC_KEY_SHA256 ||
        !signed?.manifest ||
        !verifySignedReleaseManifest(
          { ...signed, manifestHash: { algorithm: 'sha256', digest: signed.manifestHash } },
          createPublicKey(pem),
        )
      )
        throw new Error('The previous story release signature could not be verified.');
      const storyArtifact = signed.manifest.aggregateArtifacts?.find((a: { path: string }) =>
        a.path.endsWith('/stories.json'),
      );
      if (!storyArtifact)
        throw new Error(
          'The previous release does not contain signed story artifacts. Restore its revision and review it instead.',
        );
      const response = await fetch(
        `${process.env.SUPABASE_URL}/storage/v1/object/public/public-media/${storyArtifact.path}`,
      );
      if (!response.ok) throw new Error('The prior story artifact is unavailable.');
      const artifact = await response.json();
      if (
        sha256Json(artifact).digest !== storyArtifact.hash.digest ||
        !artifact.stories.some(
          (doc: unknown) => contentHash(doc) === contentHash(old.rows[0].payload),
        )
      )
        throw new Error('The previous story does not match its signed artifact.');
    }
    const releaseId = `rel_rollback_${randomUUID().replaceAll('-', '')}`,
      now = new Date().toISOString();
    await db.query(
      "INSERT INTO publication.releases(id,status,search_index_version,created_by,created_at) VALUES($1,'preview',$2,$3,$4)",
      [releaseId, `search_${releaseId}`, actor.uid, now],
    );
    await copyRelease(db, expectedReleaseId, releaseId);
    await db.query('DELETE FROM published.release_stories WHERE release_id=$1 AND story_id=$2', [
      releaseId,
      id,
    ]);
    if (old.rows[0]) {
      const doc = publicStoryProjectionSchema.parse({ ...old.rows[0].payload, releaseId });
      await db.query(
        'INSERT INTO published.release_stories(release_id,story_id,slug,theme_id,published_at,payload,content_hash) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7)',
        [
          releaseId,
          id,
          doc.slug,
          doc.themeId ?? null,
          doc.publishedAt,
          JSON.stringify(doc),
          contentHash(doc),
        ],
      );
    }
    await finalizeEditorialRelease(
      db,
      getPostgresPool(),
      expectedReleaseId,
      releaseId,
      now,
      async () => {
        const allowed = await db.query(
          'SELECT research.management_owner_can_publish($1) AS allowed',
          [actor.uid],
        );
        if (!allowed.rows[0]?.allowed) throw new Error('Publication authority was revoked.');
      },
    );
    await db.query("UPDATE reference.stories SET status='draft' WHERE id=$1", [id]);
    return { releaseId, restoredFromReleaseId: previous };
  });
}
