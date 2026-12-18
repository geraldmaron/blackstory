/**
 * Release-scoped public readers for released contributor profiles (`published.release_contributors`)
 * and canonical taxonomy tags (`published.release_tags`, `published.release_tag_assignments`).
 *
 * Every reader degrades gracefully to empty/null when the release tables are empty or unreachable
 * so public story and entity pages never fail to render.
 */
import { cache } from 'react';
import {
  publicContributorProjectionSchema,
  publicTagProjectionSchema,
  type PublicContributorProjectionDoc,
  type PublicStoryListItemDoc,
  type PublicTagProjectionDoc,
  type StoryContributorDoc,
  type StoryContributorRole,
} from '@repo/schemas';
import { hasPostgresConnection } from '../public-data/live-policy';
import { queryPostgres } from '../public-data/postgres-client';
import { createReleaseScopedCache } from '../public-data/release-scoped-cache';
import { getPublicActiveReleaseMeta } from '../public-data/source';
import { IMPLICIT_AUTHOR_NAME } from '../stories/byline';

export function slugifyPublicTag(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

const ROLE_LABELS: Record<StoryContributorRole, string> = {
  author: 'Author',
  researcher: 'Researcher',
  editor: 'Editor',
  fact_checker: 'Fact-checker',
  visual_editor: 'Visual editor',
};

/**
 * Human-readable role labels for a contributor on a specific story.
 * Labels `author` as `Co-author` whenever more than one author is credited on the same piece.
 */
export function contributorRoleLabels(
  contributor: Pick<StoryContributorDoc, 'roles'>,
  totalAuthorsOnStory: number,
): string[] {
  return contributor.roles.map((role) => {
    if (role === 'author' && totalAuthorsOnStory > 1) return 'Co-author';
    return ROLE_LABELS[role] ?? role;
  });
}

export type ContributorStoryCredit = {
  readonly story: PublicStoryListItemDoc;
  readonly roleLabels: readonly string[];
  readonly isCoauthored: boolean;
};

/**
 * Lists every published story credited to `contributorId`, including implicit Neo stories when
 * `contributorId === 'neo'` and a story has no explicit author.
 */
export function storiesForContributor(
  contributorId: string,
  stories: readonly PublicStoryListItemDoc[],
): ContributorStoryCredit[] {
  const results: ContributorStoryCredit[] = [];
  for (const story of stories) {
    const authorsCount = story.contributors.filter((c) => c.roles.includes('author')).length;
    const match = story.contributors.find((c) => c.id === contributorId);
    if (match) {
      results.push({
        story,
        roleLabels: contributorRoleLabels(match, authorsCount),
        isCoauthored: match.roles.includes('author') && authorsCount > 1,
      });
      continue;
    }
    if (contributorId === 'neo' && authorsCount === 0) {
      results.push({
        story,
        roleLabels: ['Author'],
        isCoauthored: false,
      });
    }
  }
  return results.sort(
    (a, b) =>
      b.story.publishedAt.localeCompare(a.story.publishedAt) ||
      a.story.slug.localeCompare(b.story.slug),
  );
}

/** Resolves a story tag label or slug to its canonical public tag (matching slug, label, or alias). */
export function findPublicTagMatch(
  raw: string,
  tags: readonly PublicTagProjectionDoc[],
): PublicTagProjectionDoc | undefined {
  const needle = raw.trim().toLowerCase();
  const slug = slugifyPublicTag(raw);
  if (!needle && !slug) return undefined;
  return tags.find(
    (tag) =>
      tag.slug === slug ||
      tag.label.toLowerCase() === needle ||
      tag.aliases.some(
        (alias) => alias.toLowerCase() === needle || slugifyPublicTag(alias) === slug,
      ),
  );
}

/** Resolves a story tag label to a canonical `/topics/[slug]` slug. */
export function resolvePublicTagSlug(raw: string, tags: readonly PublicTagProjectionDoc[]): string {
  return findPublicTagMatch(raw, tags)?.slug ?? slugifyPublicTag(raw);
}

/** Synthesizes a minimal fallback contributor profile when a credited author has no release row yet. */
export function fallbackContributorProfile(
  contributor: Pick<StoryContributorDoc, 'id' | 'name' | 'kind'>,
): PublicContributorProjectionDoc {
  return {
    id: contributor.id,
    name: contributor.name,
    kind: contributor.kind,
    displayTitle: contributor.id === 'neo' ? 'BlackStory Editorial' : '',
    shortBio:
      contributor.id === 'neo'
        ? `${IMPLICIT_AUTHOR_NAME} is BlackStory's house editorial byline for archival synthesis and documented historical records.`
        : '',
    biography: '',
    location: '',
    links: [],
    expertiseTags: [],
  };
}

const releaseContributorsCache = createReleaseScopedCache<
  readonly PublicContributorProjectionDoc[]
>({
  kind: 'release-contributors-v1',
});

const releaseTagsCache = createReleaseScopedCache<readonly PublicTagProjectionDoc[]>({
  kind: 'release-tags-v1',
});

async function queryReleaseContributors(): Promise<readonly PublicContributorProjectionDoc[]> {
  const rows = await queryPostgres<{ payload: unknown }>(
    `SELECT c.payload
     FROM published.release_contributors c
     JOIN published.active_release active
       ON active.id = 'active' AND active.release_id = c.release_id
     ORDER BY c.contributor_id ASC`,
  );
  return rows.map((row) => publicContributorProjectionSchema.parse(row.payload));
}

async function queryReleaseTags(): Promise<readonly PublicTagProjectionDoc[]> {
  const rows = await queryPostgres<{ payload: unknown }>(
    `SELECT t.payload
     FROM published.release_tags t
     JOIN published.active_release active
       ON active.id = 'active' AND active.release_id = t.release_id
     ORDER BY t.slug ASC`,
  );
  return rows.map((row) => publicTagProjectionSchema.parse(row.payload));
}

export const listPublicContributors = cache(
  async (): Promise<readonly PublicContributorProjectionDoc[]> => {
    if (!hasPostgresConnection()) return [];
    try {
      const release = await getPublicActiveReleaseMeta();
      if (!release) return await queryReleaseContributors();
      return (await releaseContributorsCache.get(release, queryReleaseContributors)) ?? [];
    } catch {
      return [];
    }
  },
);

export const resolvePublicContributor = cache(
  async (slug: string): Promise<PublicContributorProjectionDoc | null> => {
    const clean = slug.trim().toLowerCase();
    if (!clean) return null;
    const all = await listPublicContributors();
    const hit = all.find((c) => c.id === clean);
    if (hit) return hit;
    if (!hasPostgresConnection()) return null;
    try {
      const rows = await queryPostgres<{ payload: unknown }>(
        `SELECT c.payload
         FROM published.release_contributors c
         JOIN published.active_release active
           ON active.id = 'active' AND active.release_id = c.release_id
         WHERE c.contributor_id = $1
         LIMIT 1`,
        [clean],
      );
      return rows[0] ? publicContributorProjectionSchema.parse(rows[0].payload) : null;
    } catch {
      return null;
    }
  },
);

export const listPublicTags = cache(async (): Promise<readonly PublicTagProjectionDoc[]> => {
  if (!hasPostgresConnection()) return [];
  try {
    const release = await getPublicActiveReleaseMeta();
    if (!release) return await queryReleaseTags();
    return (await releaseTagsCache.get(release, queryReleaseTags)) ?? [];
  } catch {
    return [];
  }
});

export type ResolvedPublicTopic = {
  readonly tag: PublicTagProjectionDoc;
  readonly entityIds: readonly string[];
  readonly storyIds: readonly string[];
  readonly sourceIds: readonly string[];
};

export const resolvePublicTopic = cache(
  async (slug: string): Promise<ResolvedPublicTopic | null> => {
    const tags = await listPublicTags();
    const tag = findPublicTagMatch(slug, tags);
    if (!tag) return null;
    if (!hasPostgresConnection()) {
      return { tag, entityIds: [], storyIds: [], sourceIds: [] };
    }
    try {
      const rows = await queryPostgres<{ asset_type: string; asset_id: string }>(
        `SELECT a.asset_type, a.asset_id
         FROM published.release_tag_assignments a
         JOIN published.active_release active
           ON active.id = 'active' AND active.release_id = a.release_id
         WHERE a.tag_id = $1::uuid
         ORDER BY a.asset_type, a.asset_id`,
        [tag.id],
      );
      const entityIds: string[] = [];
      const storyIds: string[] = [];
      const sourceIds: string[] = [];
      for (const row of rows) {
        if (row.asset_type === 'entity') entityIds.push(row.asset_id);
        else if (row.asset_type === 'story') storyIds.push(row.asset_id);
        else if (row.asset_type === 'source') sourceIds.push(row.asset_id);
      }
      return { tag, entityIds, storyIds, sourceIds };
    } catch {
      return { tag, entityIds: [], storyIds: [], sourceIds: [] };
    }
  },
);
