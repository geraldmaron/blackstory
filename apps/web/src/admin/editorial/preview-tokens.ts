/** Time-boxed private preview tokens for unreleased story revisions (`reference.story_preview_tokens`). */
import { createHash, randomBytes } from 'node:crypto';
import { storyDraftSchema, type StoryDraft } from '@repo/schemas';
import { queryPostgres } from '../lib/canonical-postgres-client';
import { editorialWrite, type Actor } from './store';
import { EditorialProblem } from './problem';
import {
  rowToProjectionAuthoring,
  type StoryRow,
} from '../../../../../packages/ops-data/scripts/lib/story-lifecycle';

export type StoryPreviewTokenSummary = {
  readonly id: string;
  readonly storyId: string;
  readonly revision: number;
  readonly label: string;
  readonly createdBy: string;
  readonly expiresAt: string;
  readonly revokedAt: string | null;
  readonly createdAt: string;
};

export type ResolvedStoryPreview = {
  readonly storyId: string;
  readonly slug: string;
  readonly revision: number;
  readonly label: string;
  readonly expiresAt: string;
  readonly draft: StoryDraft;
};

function hashPreviewToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

export async function listPreviewTokens(
  storyId: string,
): Promise<readonly StoryPreviewTokenSummary[]> {
  return queryPostgres<StoryPreviewTokenSummary>(
    `SELECT
       id::text,
       story_id AS "storyId",
       revision::int,
       label,
       created_by::text AS "createdBy",
       expires_at::text AS "expiresAt",
       revoked_at::text AS "revokedAt",
       created_at::text AS "createdAt"
     FROM reference.story_preview_tokens
     WHERE story_id = $1
     ORDER BY created_at DESC
     LIMIT 30`,
    [storyId],
  );
}

export async function createPreviewToken(
  actor: Actor,
  storyId: string,
  revision: number,
  options: { readonly label?: string; readonly ttlHours?: number } = {},
) {
  const ttlHours = Math.max(1, Math.min(24 * 30, Math.round(options.ttlHours ?? 72)));
  const label = (options.label ?? '').trim().slice(0, 120);
  const rawToken = randomBytes(24).toString('base64url');
  const tokenHash = hashPreviewToken(rawToken);
  const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000).toISOString();

  const saved = await editorialWrite(
    actor,
    'research:write',
    storyId,
    'story.preview_token.create',
    label ? `Create preview link (${label})` : `Create preview link for revision ${revision}`,
    async (db) => {
      const revCheck = await db.query(
        'SELECT 1 FROM reference.story_revisions WHERE story_id = $1 AND revision = $2',
        [storyId, revision],
      );
      if (!revCheck.rows.length) {
        throw new EditorialProblem('Save this draft revision before creating a preview link.');
      }
      const inserted = await db.query<StoryPreviewTokenSummary>(
        `INSERT INTO reference.story_preview_tokens (story_id, revision, token_hash, label, created_by, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6::timestamptz)
         RETURNING
           id::text,
           story_id AS "storyId",
           revision::int,
           label,
           created_by::text AS "createdBy",
           expires_at::text AS "expiresAt",
           revoked_at::text AS "revokedAt",
           created_at::text AS "createdAt"`,
        [storyId, revision, tokenHash, label, actor.uid, expiresAt],
      );
      return inserted.rows[0]!;
    },
  );

  return { token: rawToken, summary: saved };
}

export async function revokePreviewToken(
  actor: Actor,
  storyId: string,
  tokenId: string,
  reason = 'Revoke private preview link',
) {
  return editorialWrite(
    actor,
    'research:write',
    storyId,
    'story.preview_token.revoke',
    reason,
    async (db) => {
      const updated = await db.query<{ id: string }>(
        `UPDATE reference.story_preview_tokens
       SET revoked_at = now()
       WHERE id = $1::uuid AND story_id = $2 AND revoked_at IS NULL
       RETURNING id::text`,
        [tokenId, storyId],
      );
      if (!updated.rows.length) {
        throw new EditorialProblem('Preview link is already revoked or no longer exists.');
      }
      return { revoked: true, id: updated.rows[0]!.id };
    },
  );
}

export async function readStoryPreviewByToken(
  rawToken: string,
): Promise<ResolvedStoryPreview | null> {
  const cleaned = rawToken.trim();
  if (!cleaned || cleaned.length > 200) return null;
  const tokenHash = hashPreviewToken(cleaned);
  const rows = await queryPostgres<{
    storyId: string;
    slug: string;
    revision: number;
    label: string;
    expiresAt: string;
    snapshot: StoryRow;
  }>(
    `SELECT
       t.story_id AS "storyId",
       s.slug,
       t.revision::int,
       t.label,
       t.expires_at::text AS "expiresAt",
       r.snapshot
     FROM reference.story_preview_tokens t
     JOIN reference.stories s ON s.id = t.story_id
     JOIN reference.story_revisions r ON r.story_id = t.story_id AND r.revision = t.revision
     WHERE t.token_hash = $1
       AND t.revoked_at IS NULL
       AND t.expires_at > now()
     LIMIT 1`,
    [tokenHash],
  );
  const hit = rows[0];
  if (!hit) return null;
  const draft = storyDraftSchema.parse(rowToProjectionAuthoring(hit.snapshot));
  return {
    storyId: hit.storyId,
    slug: hit.slug,
    revision: hit.revision,
    label: hit.label,
    expiresAt: hit.expiresAt,
    draft,
  };
}
