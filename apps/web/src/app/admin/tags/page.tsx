/**
 * Tags & Topics desk (`/admin/tags`) — interactive canonical cross-asset taxonomy manager.
 */
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AdminBadge } from '@repo/ui/admin';
import { readVerifiedAdminIdentity } from '../../../admin/auth/supabase-server';
import { DeskTitleBar, StatGrid, StatTile } from '../../../admin/design-system/ui';
import { TagsManagerDesk } from '../../../admin/editorial/TagsManagerDesk';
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
  const query = (params.q ?? '').trim();
  const category = (params.category ?? '').trim();

  const outcome = await readPostgresOrDegrade(() => listTags(), 'canonical tags');
  const allTags = outcome.status === 'ok' ? outcome.value : [];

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

      <TagsManagerDesk initialTags={allTags} initialQuery={query} initialCategory={category} />
    </main>
  );
}
