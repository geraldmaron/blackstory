/** Pure client-safe taxonomy formatting helpers shared by server readers and live client previews. */
import type {
  PublicContributorProjectionDoc,
  PublicTagProjectionDoc,
  StoryContributorDoc,
  StoryContributorRole,
} from '@repo/schemas';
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

const DEFAULT_CONTRIBUTOR_AVATARS: Readonly<Record<string, string>> = {
  'gerald-dagher': '/brand/gerald-dagher-avatar.webp',
};

/**
 * Resolves the public avatar URL for a contributor.
 * An explicit CMS-released avatar always wins; otherwise falls back only to a verified local
 * portrait (never a fabricated initials mark).
 */
export function resolveContributorAvatarUrl(
  contributorId: string,
  avatar?: PublicContributorProjectionDoc['avatar'] | null,
): string | null {
  const cmsUrl = avatar?.url?.trim();
  if (cmsUrl) return cmsUrl;
  return DEFAULT_CONTRIBUTOR_AVATARS[contributorId.trim().toLowerCase()] ?? null;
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
