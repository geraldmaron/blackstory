/**
 * Publication release browser: manifests plus the active public release pointer.
 *
 * This server component reads the manifest list and active pointer in the request, so the initial
 * response identifies the live release before client hydration.
 *
 * The page is a read-only record: it offers no release action. The read is here, and
 * {@link ReleasesDesk} renders the table. This page does not call `/admin/api/releases` for its
 * initial data.
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminBadge } from '@repo/ui/admin';
import { readPostgresOrDegrade } from '../../../admin/lib/canonical-postgres-client';
import { listPublicationReleases } from '../../../admin/releases/releases-store';
import { listRecentlyPublishedEntitiesPostgres } from '../../../admin/lib/postgres-publication';
import { DeskTitleBar, Panel, StatGrid, StatTile } from '../../../admin/design-system/ui';
import { ReleasesDesk } from './ReleasesDesk';
import './releases.css';

export const metadata: Metadata = {
  title: 'Releases',
  description: 'Signed release manifests and the live public release pointer.',
};

/** Which release is live is never a cached answer. */
export const dynamic = 'force-dynamic';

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

function titleCase(value: string): string {
  return value.replaceAll('_', ' ').replace(/^./, (character) => character.toUpperCase());
}

export default async function ReleasesPage() {
  const [outcome, recentOutcome] = await Promise.all([
    readPostgresOrDegrade(() => listPublicationReleases(50), 'releases'),
    readPostgresOrDegrade(() => listRecentlyPublishedEntitiesPostgres(50), 'recent publishes'),
  ]);
  const recent = recentOutcome.status === 'ok' ? recentOutcome.value : null;
  const rows = outcome.status === 'ok' ? outcome.value.items : [];
  const activeRelease = outcome.status === 'ok' ? (outcome.value.activeRelease ?? null) : null;
  const degradedReason = outcome.status === 'degraded' ? outcome.reason : undefined;

  const stagedCount = rows.filter((row) =>
    ['staged', 'pending', 'draft'].includes(row.status.toLowerCase()),
  ).length;
  const supersededCount = rows.filter((row) =>
    ['superseded', 'archived', 'rolled_back', 'inactive'].includes(row.status.toLowerCase()),
  ).length;

  return (
    <main className="story-review ds-container ds-page" id="main">
      <DeskTitleBar
        eyebrow="Publish"
        title="Releases"
        meta={
          activeRelease ? (
            <AdminBadge tone="success">Live pointer active</AdminBadge>
          ) : (
            <AdminBadge tone="muted">No active pointer</AdminBadge>
          )
        }
        description="A read-only record of release manifests and which one is live. Published records are updated in place by the incremental publisher, so the active release can change content without a new release appearing here."
        actions={
          <Link className="ds-button ds-button--secondary" href="/admin/audit?category=publication">
            Publication audit
          </Link>
        }
      />

      {degradedReason ? (
        <p className="story-review__alert" role="alert">
          Releases are unavailable: the operational database did not answer. Nothing is shown rather
          than a partial manifest list, because a release decision made against a partial list is
          the decision this desk exists to prevent. Reload to retry.{' '}
          <span className="ds-mono">{degradedReason}</span>
        </p>
      ) : activeRelease ? (
        <section className="releases__live-banner" aria-label="Active live release">
          <div className="releases__live-head">
            <div className="releases__live-title-group">
              <p className="releases__live-eyebrow">Live public release</p>
              <AdminBadge tone="accent" className="releases__live-pill">
                Active pointer
              </AdminBadge>
            </div>
            <p className="releases__live-id">{activeRelease.releaseId}</p>
          </div>
          <dl className="releases__live-facts">
            <div>
              <dt>Activated</dt>
              <dd>{formatWhen(activeRelease.activatedAt)}</dd>
            </div>
            <div>
              <dt>Search index</dt>
              <dd>{activeRelease.searchIndexVersion}</dd>
            </div>
            {activeRelease.manifestHash ? (
              <div>
                <dt>Manifest hash</dt>
                <dd title={activeRelease.manifestHash}>
                  {activeRelease.manifestHash.length > 16
                    ? `${activeRelease.manifestHash.slice(0, 16)}…`
                    : activeRelease.manifestHash}
                </dd>
              </div>
            ) : null}
          </dl>
        </section>
      ) : (
        <p className="ds-adm-alert" role="status">
          No active release pointer found in{' '}
          <span className="ds-mono">publicMeta/activeRelease</span>.
        </p>
      )}

      {degradedReason ? null : (
        <StatGrid label="Release posture summary">
          <StatTile
            label="Manifests"
            value={rows.length.toLocaleString()}
            hint="Latest 50 signed manifests"
            tone={rows.length > 0 ? 'default' : 'muted'}
          />
          <StatTile
            label="Staged"
            value={stagedCount.toLocaleString()}
            hint="Pending promotion"
            tone={stagedCount > 0 ? 'attention' : 'muted'}
          />
          <StatTile
            label="Superseded"
            value={supersededCount.toLocaleString()}
            hint="Historical releases"
            tone="muted"
          />
          <StatTile
            label="Recently added"
            value={recent === null ? 'Unavailable' : recent.length.toLocaleString()}
            hint="Latest live records"
            tone={recent && recent.length > 0 ? 'default' : 'muted'}
            href="/admin/audit?category=publication"
          />
        </StatGrid>
      )}

      {degradedReason ? null : <ReleasesDesk rows={rows} activeRelease={activeRelease} />}

      {degradedReason || !activeRelease ? null : (
        <Panel
          title="Recently added to the live release"
          description={
            <>
              The newest records first, by the date each one first went live. Corrections made in
              place do not appear here; the{' '}
              <Link href="/admin/audit?category=publication">publication audit log</Link> records
              each publish run and why.
            </>
          }
          flush
        >
          {recent === null ? (
            <p className="story-review__alert" role="alert">
              Recent publishes are unavailable because the database did not answer. Reload to retry.
            </p>
          ) : recent.length === 0 ? (
            <p className="releases__empty">Nothing has been added to the live release yet.</p>
          ) : (
            <>
              <div className="releases__table-wrap">
                <table className="ds-adm-table">
                  <caption className="ds-visually-hidden">
                    Records most recently added to the live release
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Record</th>
                      <th scope="col">Kind</th>
                      <th scope="col">First live</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recent.map((row) => (
                      <tr key={row.entityId} className="ds-adm-table__row--interactive">
                        <td>
                          <Link
                            className="story-review__row-title"
                            href={`/admin/catalog/${encodeURIComponent(row.entityId)}`}
                          >
                            {row.displayName}
                          </Link>
                          <p className="story-review__row-meta ds-mono">{row.entityId}</p>
                        </td>
                        <td>
                          <AdminBadge tone="muted">{titleCase(row.kind)}</AdminBadge>
                        </td>
                        <td>
                          <span className="ds-mono releases__date">
                            {formatWhen(row.firstPublishedAt)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="releases__foot">Latest {recent.length} records</p>
            </>
          )}
        </Panel>
      )}
    </main>
  );
}
