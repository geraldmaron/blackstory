/**
 * Live multi-object admin search across stories, entities, authors, tags, sources, and open cases.
 * Each category queries Postgres in parallel with a tight row cap and independent error isolation,
 * so one slow or unavailable table never blocks the command palette.
 */
import type { CommandPaletteItem } from '@repo/ui';
import { queryPostgres } from './canonical-postgres-client';

export type AdminSearchGroup =
  'Stories' | 'Entities' | 'Authors' | 'Tags' | 'Sources' | 'Research cases';

export type AdminSearchHit = CommandPaletteItem & {
  readonly group: AdminSearchGroup;
};

const MAX_QUERY_LENGTH = 120;
const PER_GROUP_LIMIT = 5;

export function normalizeAdminSearchQuery(raw: string | null | undefined): string {
  return (raw ?? '').trim().slice(0, MAX_QUERY_LENGTH);
}

export function escapeIlikePattern(value: string): string {
  return value.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_');
}

async function safeSearch<T>(run: () => Promise<readonly T[]>): Promise<readonly T[]> {
  try {
    return await run();
  } catch {
    return [];
  }
}

export async function searchAdminWorkspace(rawQuery: string): Promise<readonly AdminSearchHit[]> {
  const query = normalizeAdminSearchQuery(rawQuery);
  if (query.length < 2) return [];
  const pattern = `%${escapeIlikePattern(query)}%`;

  const [stories, entities, authors, tags, sources, cases] = await Promise.all([
    safeSearch(() =>
      queryPostgres<{
        id: string;
        slug: string;
        title: string;
        status: string;
        layout: string;
        archived_at: string | null;
      }>(
        `SELECT id, slug, title, status, layout, archived_at::text AS archived_at
         FROM reference.stories
         WHERE title ILIKE $1 ESCAPE '\\' OR slug ILIKE $1 ESCAPE '\\'
         ORDER BY (archived_at IS NOT NULL) ASC, row_updated_at DESC
         LIMIT $2`,
        [pattern, PER_GROUP_LIMIT],
      ),
    ),
    safeSearch(() =>
      queryPostgres<{ id: string; display_name: string; kind: string }>(
        `SELECT id, display_name, kind
         FROM canonical.entities
         WHERE COALESCE(merge_state->>'status', '') <> 'absorbed'
           AND (display_name ILIKE $1 ESCAPE '\\' OR id ILIKE $1 ESCAPE '\\')
         ORDER BY (lower(display_name) LIKE lower($3)) DESC, updated_at DESC
         LIMIT $2`,
        [pattern, PER_GROUP_LIMIT, `${escapeIlikePattern(query)}%`],
      ),
    ),
    safeSearch(() =>
      queryPostgres<{ id: string; name: string; kind: string; display_title: string }>(
        `SELECT id, name, kind, display_title
         FROM reference.contributors
         WHERE archived_at IS NULL
           AND (name ILIKE $1 ESCAPE '\\' OR id ILIKE $1 ESCAPE '\\' OR display_title ILIKE $1 ESCAPE '\\')
         ORDER BY name ASC
         LIMIT $2`,
        [pattern, PER_GROUP_LIMIT],
      ),
    ),
    safeSearch(() =>
      queryPostgres<{ id: string; slug: string; label: string; category: string }>(
        `SELECT id::text AS id, slug, label, category
         FROM reference.tags
         WHERE archived_at IS NULL
           AND (
             label ILIKE $1 ESCAPE '\\'
             OR slug ILIKE $1 ESCAPE '\\'
             OR EXISTS (SELECT 1 FROM unnest(aliases) AS a WHERE a ILIKE $1 ESCAPE '\\')
           )
         ORDER BY featured DESC, label ASC
         LIMIT $2`,
        [pattern, PER_GROUP_LIMIT],
      ),
    ),
    safeSearch(() =>
      queryPostgres<{ id: string; name: string; tier: string | null }>(
        `SELECT id, name, tier
         FROM evidence.source_organizations
         WHERE merged_into_organization_id IS NULL
           AND (name ILIKE $1 ESCAPE '\\' OR id ILIKE $1 ESCAPE '\\')
         ORDER BY name ASC
         LIMIT $2`,
        [pattern, PER_GROUP_LIMIT],
      ),
    ),
    safeSearch(() =>
      queryPostgres<{ id: string; title: string; state: string }>(
        `SELECT id, title, state
         FROM research.cases
         WHERE title ILIKE $1 ESCAPE '\\' OR id ILIKE $1 ESCAPE '\\'
         ORDER BY updated_at DESC
         LIMIT $2`,
        [pattern, PER_GROUP_LIMIT],
      ),
    ),
  ]);

  const hits: AdminSearchHit[] = [
    ...stories.map((row) => ({
      id: `/admin/stories/${encodeURIComponent(row.slug)}`,
      label: row.title || 'Untitled story',
      group: 'Stories' as const,
      hint: `${row.layout.replaceAll('_', ' ')} · ${row.archived_at ? 'archived' : row.status}`,
    })),
    ...entities.map((row) => ({
      id: `/admin/catalog/${encodeURIComponent(row.id)}`,
      label: row.display_name,
      group: 'Entities' as const,
      hint: row.kind.replaceAll('_', ' '),
    })),
    ...authors.map((row) => ({
      id: `/admin/stories/contributors?profile=${encodeURIComponent(row.id)}`,
      label: row.name,
      group: 'Authors' as const,
      hint: row.display_title || (row.kind === 'editorial' ? 'Editorial identity' : 'Author'),
    })),
    ...tags.map((row) => ({
      id: `/admin/tags?q=${encodeURIComponent(row.slug)}`,
      label: row.label,
      group: 'Tags' as const,
      hint: row.category.replaceAll('_', ' '),
    })),
    ...sources.map((row) => ({
      id: `/admin/sources/${encodeURIComponent(row.id)}`,
      label: row.name,
      group: 'Sources' as const,
      hint: row.tier ?? 'Source org',
    })),
    ...cases.map((row) => ({
      id: `/admin/cases/${encodeURIComponent(row.id)}`,
      label: row.title,
      group: 'Research cases' as const,
      hint: row.state.replaceAll('_', ' '),
    })),
  ];

  return hits;
}
