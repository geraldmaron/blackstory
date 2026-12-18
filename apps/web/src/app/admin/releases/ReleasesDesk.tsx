/**
 * The release table of /admin/releases: a read-only record of manifests and which one is live.
 *
 * The list is read in the server request and arrives as props; this component fetches nothing and
 * holds no state. Nothing here changes a release or the public pointer. Published records are
 * updated in place by the incremental publisher, so the active release can change content without
 * a new release appearing in this table.
 */
import { AdminBadge, type AdminBadgeTone } from '@repo/ui/admin';
import { Panel } from '../../../admin/design-system/ui';
import type {
  ActiveReleasePointer,
  PublicationReleaseListItem,
} from '../../../admin/releases/releases-store';

function formatWhen(iso: string): string {
  if (!iso) return 'Not recorded';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function releaseStatusDisplay(
  status: string,
  isActive: boolean,
): { readonly label: string; readonly tone: AdminBadgeTone } {
  const normalized = status.toLowerCase();
  if (isActive || normalized === 'active' || normalized === 'live' || normalized === 'published') {
    return { label: 'Active', tone: 'success' };
  }
  if (normalized === 'staged' || normalized === 'pending' || normalized === 'draft') {
    return { label: 'Staged', tone: 'warning' };
  }
  if (
    normalized === 'superseded' ||
    normalized === 'archived' ||
    normalized === 'rolled_back' ||
    normalized === 'inactive'
  ) {
    return { label: 'Superseded', tone: 'muted' };
  }
  if (normalized === 'failed' || normalized === 'revoked') {
    return { label: normalized === 'failed' ? 'Failed' : 'Revoked', tone: 'danger' };
  }
  const formatted = status.replaceAll('_', ' ');
  return {
    label: formatted.charAt(0).toUpperCase() + formatted.slice(1),
    tone: 'default',
  };
}

export type ReleasesDeskProps = {
  readonly rows: readonly PublicationReleaseListItem[];
  readonly activeRelease: ActiveReleasePointer | null;
};

export function ReleasesDesk({ rows, activeRelease }: ReleasesDeskProps) {
  return (
    <Panel
      title="Release manifests"
      description="Chronological record of signed manifests and search index versions. The active pointer row is highlighted."
      flush
    >
      {rows.length === 0 ? (
        <p className="releases__empty">No publication releases found.</p>
      ) : (
        <>
          <div className="releases__table-wrap">
            <table className="ds-adm-table">
              <caption className="ds-visually-hidden">
                Publication release manifests with status, search index version, and creation time
              </caption>
              <thead>
                <tr>
                  <th scope="col">Release</th>
                  <th scope="col">Status</th>
                  <th scope="col">Search index</th>
                  <th scope="col">Created</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const isActive = activeRelease?.releaseId === row.id;
                  const badge = releaseStatusDisplay(row.status, isActive);
                  return (
                    <tr
                      key={row.id}
                      className={
                        isActive
                          ? 'ds-adm-table__row--interactive releases__row--active'
                          : 'ds-adm-table__row--interactive'
                      }
                    >
                      <td>
                        <span className="story-review__row-title ds-mono">{row.id}</span>
                        <p className="story-review__row-meta ds-mono">
                          by {row.createdBy}
                          {row.activatedAt ? ` · activated ${formatWhen(row.activatedAt)}` : ''}
                        </p>
                      </td>
                      <td>
                        <div className="releases__status-cell">
                          <AdminBadge tone={badge.tone}>{badge.label}</AdminBadge>
                          {isActive ? <AdminBadge tone="accent">Live pointer</AdminBadge> : null}
                        </div>
                      </td>
                      <td className="ds-mono">{row.searchIndexVersion}</td>
                      <td>
                        <span className="ds-mono releases__date">{formatWhen(row.createdAt)}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="releases__foot">
            {rows.length} {rows.length === 1 ? 'release' : 'releases'} shown
          </p>
        </>
      )}
    </Panel>
  );
}
