/**
 * Media & Rights Library desk (`/admin/media`) — interactive asset library (`reference.media_assets`).
 */
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AdminBadge } from '@repo/ui/admin';
import { readVerifiedAdminIdentity } from '../../../admin/auth/supabase-server';
import { DeskTitleBar, StatGrid, StatTile } from '../../../admin/design-system/ui';
import { MediaLibraryDesk } from '../../../admin/editorial/MediaLibraryDesk';
import { listMediaAssets } from '../../../admin/editorial/media-store';
import { listTags } from '../../../admin/editorial/tags-store';
import { readPostgresOrDegrade } from '../../../admin/lib/canonical-postgres-client';

export const metadata: Metadata = {
  title: 'Media library',
  description: 'Reusable images and archival audio with verified credits and rights.',
};

export const dynamic = 'force-dynamic';

export default async function AdminMediaPage() {
  const identity = await readVerifiedAdminIdentity();
  if (!identity) redirect('/admin/login');

  const [assetsOutcome, tagsOutcome] = await Promise.all([
    readPostgresOrDegrade(() => listMediaAssets({ limit: 200 }), 'media assets'),
    readPostgresOrDegrade(() => listTags(), 'canonical tags'),
  ]);
  const assets = assetsOutcome.status === 'ok' ? assetsOutcome.value : [];
  const tags = tagsOutcome.status === 'ok' ? tagsOutcome.value : [];
  const imageCount = assets.filter((a) => a.contentType.startsWith('image/')).length;
  const audioCount = assets.filter((a) => a.contentType.startsWith('audio/')).length;
  const releasedCount = assets.filter((a) => Boolean(a.publicUrl)).length;

  return (
    <main className="ds-container ds-page" id="main">
      <DeskTitleBar
        eyebrow="Assets & taxonomy"
        title="Media & rights library"
        meta={<AdminBadge>{assets.length.toLocaleString()} assets</AdminBadge>}
        description="Private reusable archive of images and audio recordings. Every asset carries credit and rights metadata and stays private until promoted through an approved release."
      />

      {assetsOutcome.status === 'degraded' ? (
        <p className="story-review__alert" role="alert">
          The media library did not answer. Reload to retry.{' '}
          <span className="ds-mono">{assetsOutcome.reason}</span>
        </p>
      ) : null}

      <StatGrid label="Media library summary">
        <StatTile label="Total assets" value={assets.length.toLocaleString()} />
        <StatTile label="Images" value={imageCount.toLocaleString()} />
        <StatTile label="Audio" value={audioCount.toLocaleString()} />
        <StatTile label="Released" value={releasedCount.toLocaleString()} />
      </StatGrid>

      <MediaLibraryDesk initialAssets={assets} availableTags={tags} />
    </main>
  );
}
