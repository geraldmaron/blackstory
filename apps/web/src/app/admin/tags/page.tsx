/**
 * Tags & Topics desk (`/admin/tags`) — live view of the canonical cross-asset taxonomy.
 * Interactive create/alias/merge controls land in Phase 3.
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AdminBadge } from '@repo/ui/admin';
import { readVerifiedAdminIdentity } from '../../../admin/auth/supabase-server';
import { DeskTitleBar, Panel, StatGrid, StatTile } from '../../../admin/design-system/ui';
import { listTags } from '../../../admin/editorial/tags-store';
import { readPostgresOrDegrade } from '../../../admin/lib/canonical-postgres-client';

export const metadata: Metadata = {
  title: 'Tags & topics',
  description: 'Canonical editorial taxonomy shared across stories, entities, media, and sources.',
};

export const dynamic = 'force-dynamic';

export default async function AdminTagsPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const identity = await readVerifiedAdminIdentity();
  if (!identity) redirect('/admin/login');

  const params = await searchParams;
  const query = (params.q ?? '').trim().toLowerCase();
  const category = (params.category ?? '').trim();

  const outcome = await readPostgresOrDegrade(() => listTags(), 'canonical tags');
  const allTags = outcome.status === 'ok' ? outcome.value : [];
  const filtered = allTags.filter((tag) => {
    if (category && tag.category !== category) return false;
    if (!query) return true;
    return (
      tag.label.toLowerCase().includes(query) ||
      tag.slug.toLowerCase().includes(query) ||
      tag.aliases.some((alias) => alias.toLowerCase().includes(query))
    );
  });

  const featuredCount = allTags.filter((t) => t.featured).length;
  const storyLinks = allTags.reduce((sum, t) => sum + t.usage.stories, 0);
  const entityLinks = allTags.reduce((sum, t) => sum + t.usage.entities, 0);

  return (
    <main className="ds-container ds-page" id="main">
      <DeskTitleBar
        eyebrow="Assets & taxonomy"
        title="Tags & topics"
        meta={<AdminBadge>{allTags.length.toLocaleString()} canonical tags</AdminBadge>}
        description="Shared filing vocabulary across stories, entities, media assets, collections, and sources. Grouping only; tags never create historical relationships."
      />

      {outcome.status === 'degraded' ? (
        <p className="story-review__alert" role="alert">
          The taxonomy store did not answer. Reload to retry.{' '}
          <span className="ds-mono">{outcome.reason}</span>
        </p>
      ) : null}

      <StatGrid label="Taxonomy summary">
        <StatTile label="Canonical tags" value={allTags.length.toLocaleString()} />
        <StatTile label="Featured" value={featuredCount.toLocaleString()} />
        <StatTile label="Story links" value={storyLinks.toLocaleString()} />
        <StatTile label="Entity links" value={entityLinks.toLocaleString()} />
      </StatGrid>

      <Panel
        title={query || category ? `Matching tags (${filtered.length})` : 'All active tags'}
        actions={
          query || category ? (
            <Link className="ds-adm-btn ds-adm-btn--ghost ds-adm-btn--sm" href="/admin/tags">
              Clear filter
            </Link>
          ) : undefined
        }
        flush
      >
        {filtered.length === 0 ? (
          <p style={{ padding: 20, margin: 0, color: 'var(--ds-ink-subtle)' }}>
            No canonical tags match this filter.
          </p>
        ) : (
          <div className="ds-adm-table-wrap">
            <table className="ds-adm-table">
              <thead>
                <tr>
                  <th scope="col">Tag</th>
                  <th scope="col">Category</th>
                  <th scope="col">Stories</th>
                  <th scope="col">Entities</th>
                  <th scope="col">Media</th>
                  <th scope="col">Aliases</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((tag) => (
                  <tr key={tag.id}>
                    <td>
                      <strong>{tag.label}</strong>
                      {tag.featured ? (
                        <>
                          {' '}
                          <AdminBadge tone="accent">Featured</AdminBadge>
                        </>
                      ) : null}
                      <div
                        className="ds-mono"
                        style={{ fontSize: 11.5, color: 'var(--ds-ink-subtle)' }}
                      >
                        {tag.slug}
                      </div>
                    </td>
                    <td>
                      <AdminBadge tone="muted">{tag.category.replaceAll('_', ' ')}</AdminBadge>
                    </td>
                    <td className="ds-mono">{tag.usage.stories}</td>
                    <td className="ds-mono">{tag.usage.entities}</td>
                    <td className="ds-mono">{tag.usage.media}</td>
                    <td style={{ color: 'var(--ds-ink-subtle)', fontSize: 12 }}>
                      {tag.aliases.length > 0 ? tag.aliases.join(', ') : 'None'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </main>
  );
}
