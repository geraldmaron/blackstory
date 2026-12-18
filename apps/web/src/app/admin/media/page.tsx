/**
 * Media & Rights Library desk (`/admin/media`) — live view of reusable assets (`reference.media_assets`).
 * Direct upload, metadata editing, and picker integration expand in Phase 3.
 */
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AdminBadge } from '@repo/ui/admin';
import { readVerifiedAdminIdentity } from '../../../admin/auth/supabase-server';
import { DeskTitleBar, Panel } from '../../../admin/design-system/ui';
import { listMediaAssets } from '../../../admin/editorial/media-store';
import { readPostgresOrDegrade } from '../../../admin/lib/canonical-postgres-client';

export const metadata: Metadata = {
  title: 'Media library',
  description: 'Reusable images and archival audio with verified credits and rights.',
};

export const dynamic = 'force-dynamic';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default async function AdminMediaPage() {
  const identity = await readVerifiedAdminIdentity();
  if (!identity) redirect('/admin/login');

  const outcome = await readPostgresOrDegrade(
    () => listMediaAssets({ limit: 120 }),
    'media assets',
  );
  const assets = outcome.status === 'ok' ? outcome.value : [];

  return (
    <main className="ds-container ds-page" id="main">
      <DeskTitleBar
        eyebrow="Assets & taxonomy"
        title="Media & rights library"
        meta={<AdminBadge>{assets.length.toLocaleString()} assets</AdminBadge>}
        description="Private reusable archive of images and audio recordings. Every asset carries credit and rights metadata and stays private until promoted through an approved release."
      />

      {outcome.status === 'degraded' ? (
        <p className="story-review__alert" role="alert">
          The media library did not answer. Reload to retry.{' '}
          <span className="ds-mono">{outcome.reason}</span>
        </p>
      ) : null}

      <Panel title="Library assets" flush>
        {assets.length === 0 ? (
          <p style={{ padding: 20, margin: 0, color: 'var(--ds-ink-subtle)' }}>
            No reusable media assets uploaded yet. Assets uploaded in stories or directly to the
            library appear here with their credit and rights status.
          </p>
        ) : (
          <div className="ds-adm-table-wrap">
            <table className="ds-adm-table">
              <thead>
                <tr>
                  <th scope="col">Asset</th>
                  <th scope="col">Type</th>
                  <th scope="col">Credit</th>
                  <th scope="col">Rights</th>
                  <th scope="col">Size</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {assets.map((asset) => (
                  <tr key={asset.id}>
                    <td>
                      <strong>{asset.title || asset.altText || 'Untitled asset'}</strong>
                      <div
                        className="ds-mono"
                        style={{ fontSize: 11.5, color: 'var(--ds-ink-subtle)' }}
                      >
                        {asset.id}
                      </div>
                    </td>
                    <td className="ds-mono">{asset.contentType}</td>
                    <td>{asset.credit}</td>
                    <td>
                      <AdminBadge tone="muted">
                        {asset.rightsStatus.replaceAll('_', ' ')}
                      </AdminBadge>
                    </td>
                    <td className="ds-mono">{formatBytes(asset.byteLength)}</td>
                    <td>
                      <AdminBadge tone={asset.publicUrl ? 'success' : 'default'}>
                        {asset.publicUrl ? 'Released' : 'Private'}
                      </AdminBadge>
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
