/** Reusable Media & Rights Library store (`reference.media_assets`). */
import { createHash, randomUUID } from 'node:crypto';
import {
  editorialMediaAssetUpdateSchema,
  type EditorialMediaAsset,
  type EditorialMediaAssetUpdate,
} from '@repo/schemas';
import { queryPostgres } from '../lib/canonical-postgres-client';
import { editorialStorage } from './media';
import { EditorialProblem } from './problem';
import { editorialWrite, type Actor } from './store';
import { syncAssetTagsInTx } from './tags-store';

const IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const AUDIO_TYPES = new Set(['audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/wav']);
const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
const AUDIO_MAX_BYTES = 25 * 1024 * 1024;

type MediaAssetRow = {
  id: string;
  title: string;
  alt_text: string;
  caption: string;
  content_type: EditorialMediaAsset['contentType'];
  object_path: string;
  content_hash: string;
  byte_length: number;
  width: number | null;
  height: number | null;
  credit: string;
  rights_status: EditorialMediaAsset['rightsStatus'];
  source_url: string | null;
  public_url: string | null;
  archived_at: string | null;
  created_at: string;
  tag_ids: string[] | null;
};

function mapMediaAsset(row: MediaAssetRow): EditorialMediaAsset {
  return {
    id: row.id,
    title: row.title,
    altText: row.alt_text,
    caption: row.caption,
    contentType: row.content_type,
    objectPath: row.object_path,
    contentHash: row.content_hash,
    byteLength: row.byte_length,
    width: row.width,
    height: row.height,
    credit: row.credit,
    rightsStatus: row.rights_status,
    sourceUrl: row.source_url,
    publicUrl: row.public_url,
    archivedAt: row.archived_at,
    createdAt: row.created_at,
    tagIds: row.tag_ids ?? [],
  };
}

function validateMagicBytes(type: string, bytes: Buffer): boolean {
  if (type === 'image/png') {
    return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  if (type === 'image/jpeg') {
    return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  }
  if (type === 'image/webp') {
    return (
      bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP'
    );
  }
  if (type === 'audio/mpeg') {
    return (
      bytes.subarray(0, 3).toString() === 'ID3' ||
      (bytes[0] === 0xff && ((bytes[1] ?? 0) & 0xe0) === 0xe0)
    );
  }
  if (type === 'audio/ogg') {
    return bytes.subarray(0, 4).toString() === 'OggS';
  }
  if (type === 'audio/wav') {
    return (
      bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WAVE'
    );
  }
  if (type === 'audio/mp4') {
    return bytes.subarray(4, 8).toString() === 'ftyp';
  }
  return false;
}

export async function listMediaAssets(options?: {
  includeArchived?: boolean;
  tagId?: string;
  search?: string;
  limit?: number;
}): Promise<EditorialMediaAsset[]> {
  const params: unknown[] = [];
  const clauses: string[] = [];
  if (!options?.includeArchived) clauses.push('m.archived_at IS NULL');
  if (options?.tagId) {
    params.push(options.tagId);
    clauses.push(
      `EXISTS (SELECT 1 FROM reference.media_tags mt WHERE mt.media_id = m.id AND mt.tag_id = $${params.length}::uuid)`,
    );
  }
  if (options?.search?.trim()) {
    params.push(`%${options.search.trim()}%`);
    const p = `$${params.length}`;
    clauses.push(`(m.title ILIKE ${p} OR m.alt_text ILIKE ${p} OR m.credit ILIKE ${p})`);
  }
  params.push(Math.min(Math.max(options?.limit ?? 100, 1), 250));
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = await queryPostgres<MediaAssetRow>(
    `SELECT m.id, m.title, m.alt_text, m.caption, m.content_type, m.object_path, m.content_hash,
      m.byte_length, m.width, m.height, m.credit, m.rights_status, m.source_url, m.public_url,
      m.archived_at::text AS archived_at, m.created_at::text AS created_at,
      COALESCE(
        (SELECT array_agg(mt.tag_id::text ORDER BY mt.created_at)
         FROM reference.media_tags mt WHERE mt.media_id = m.id),
        '{}'::text[]
      ) AS tag_ids
    FROM reference.media_assets m
    ${where}
    ORDER BY m.created_at DESC
    LIMIT $${params.length}`,
    params,
  );
  return rows.map(mapMediaAsset);
}

export async function readMediaAssetFile(id: string) {
  const rows = await queryPostgres<{ object_path: string; content_type: string }>(
    'SELECT object_path, content_type FROM reference.media_assets WHERE id = $1::uuid',
    [id],
  );
  if (!rows[0]) return null;
  const result = await editorialStorage().from('editorial-media').download(rows[0].object_path);
  if (result.error || !result.data) throw new Error('Media asset is unavailable.');
  return { bytes: await result.data.arrayBuffer(), contentType: rows[0].content_type };
}

export async function uploadMediaAsset(
  actor: Actor,
  file: File,
  metadata: {
    title?: string;
    altText?: string;
    caption?: string;
    credit: string;
    rightsStatus: 'public_domain' | 'licensed' | 'fair_use';
    sourceUrl?: string | null;
    tagIds?: readonly string[];
  },
): Promise<EditorialMediaAsset> {
  const isImage = IMAGE_TYPES.has(file.type);
  const isAudio = AUDIO_TYPES.has(file.type);
  if (!isImage && !isAudio) {
    throw new EditorialProblem('Choose a PNG, JPEG, WebP image or MP3, M4A, OGG, WAV audio file.');
  }
  const maxBytes = isImage ? IMAGE_MAX_BYTES : AUDIO_MAX_BYTES;
  if (!file.size || file.size > maxBytes) {
    throw new EditorialProblem(
      isImage ? 'Images must be 5 MB or smaller.' : 'Audio files must be 25 MB or smaller.',
    );
  }
  if (
    !metadata.credit.trim() ||
    !['public_domain', 'licensed', 'fair_use'].includes(metadata.rightsStatus)
  ) {
    throw new EditorialProblem('Asset credit and rights status are required.');
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  if (!validateMagicBytes(file.type, bytes)) {
    throw new EditorialProblem('The file content does not match its declared media type.');
  }
  const hash = createHash('sha256').update(bytes).digest('hex');
  const id = randomUUID();
  const objectPath = `library/${hash}/${id}`;

  return editorialWrite(
    actor,
    'research:write',
    id,
    'media.upload',
    'Upload asset to Media & Rights Library',
    async (db) => {
      const existing = await db.query<MediaAssetRow>(
        `SELECT m.id, m.title, m.alt_text, m.caption, m.content_type, m.object_path, m.content_hash,
          m.byte_length, m.width, m.height, m.credit, m.rights_status, m.source_url, m.public_url,
          m.archived_at::text AS archived_at, m.created_at::text AS created_at,
          COALESCE(
            (SELECT array_agg(mt.tag_id::text ORDER BY mt.created_at)
             FROM reference.media_tags mt WHERE mt.media_id = m.id),
            '{}'::text[]
          ) AS tag_ids
        FROM reference.media_assets m
        WHERE m.content_hash = $1 AND m.credit = $2 AND m.rights_status = $3 AND m.archived_at IS NULL
        ORDER BY m.created_at ASC LIMIT 1`,
        [hash, metadata.credit.trim(), metadata.rightsStatus],
      );
      if (existing.rows[0]) {
        if (metadata.tagIds?.length) {
          await syncAssetTagsInTx(db, 'media', existing.rows[0].id, metadata.tagIds);
        }
        return mapMediaAsset(existing.rows[0]);
      }

      const upload = await editorialStorage()
        .from('editorial-media')
        .upload(objectPath, bytes, { contentType: file.type, upsert: false });
      if (
        upload.error &&
        !['409', 'Duplicate'].includes(String(upload.error.statusCode)) &&
        !upload.error.message.toLowerCase().includes('already exists')
      ) {
        throw new Error('Media storage upload failed. Please retry.');
      }

      const inserted = await db.query<MediaAssetRow>(
        `INSERT INTO reference.media_assets (
          id, title, alt_text, caption, content_type, object_path, content_hash, byte_length,
          credit, rights_status, source_url, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        RETURNING id, title, alt_text, caption, content_type, object_path, content_hash,
          byte_length, width, height, credit, rights_status, source_url, public_url,
          archived_at::text AS archived_at, created_at::text AS created_at, '{}'::text[] AS tag_ids`,
        [
          id,
          metadata.title?.trim() ?? '',
          metadata.altText?.trim() ?? '',
          metadata.caption?.trim() ?? '',
          file.type,
          objectPath,
          hash,
          bytes.length,
          metadata.credit.trim(),
          metadata.rightsStatus,
          metadata.sourceUrl ?? null,
          actor.uid,
        ],
      );

      if (metadata.tagIds?.length) {
        await syncAssetTagsInTx(db, 'media', id, metadata.tagIds);
      }

      return {
        ...mapMediaAsset(inserted.rows[0]!),
        tagIds: [...new Set(metadata.tagIds ?? [])],
      };
    },
  );
}

export async function updateMediaAsset(
  actor: Actor,
  id: string,
  input: EditorialMediaAssetUpdate,
  reason: string,
) {
  const parsed = editorialMediaAssetUpdateSchema.parse(input);
  return editorialWrite(actor, 'research:write', id, 'media.update', reason, async (db) => {
    const existing = await db.query<{ id: string }>(
      'SELECT id FROM reference.media_assets WHERE id = $1::uuid FOR UPDATE',
      [id],
    );
    if (!existing.rows[0]) throw new EditorialProblem('Media asset not found.');

    await db.query(
      `UPDATE reference.media_assets SET
        title = COALESCE($2, title),
        alt_text = COALESCE($3, alt_text),
        caption = COALESCE($4, caption),
        credit = COALESCE($5, credit),
        rights_status = COALESCE($6, rights_status),
        source_url = CASE WHEN $7::boolean THEN $8 ELSE source_url END,
        updated_at = now()
      WHERE id = $1::uuid`,
      [
        id,
        parsed.title ?? null,
        parsed.altText ?? null,
        parsed.caption ?? null,
        parsed.credit ?? null,
        parsed.rightsStatus ?? null,
        parsed.sourceUrl !== undefined,
        parsed.sourceUrl ?? null,
      ],
    );
    if (parsed.tagIds !== undefined) {
      await syncAssetTagsInTx(db, 'media', id, parsed.tagIds);
    }
    return { id };
  });
}
