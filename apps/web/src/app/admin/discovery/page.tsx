/**
 * Discovery campaign runs posture for operators.
 *
 * This server component reads run history in the request, so the first response contains the
 * current rows. Reloading the page repeats that server read. `/admin/api/discovery/runs` remains
 * available to other callers.
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminBadge } from '@repo/ui/admin';
import { DeskTitleBar, Panel, StatGrid, StatTile } from '../../../admin/design-system/ui';
import { readPostgresOrDegrade } from '../../../admin/lib/canonical-postgres-client';
import { formatWhen } from '../../../admin/lib/format-when';
import { listDiscoveryCampaignRuns } from '../../../admin/ops/discovery-ops-store';
import {
  computeYieldBar,
  discoveryStatusTone,
  formatSurvivorCount,
  shouldShowSurvivorsColumn,
  summarizeDiscoveryRuns,
} from './discovery-runs-view';
import './discovery.css';

export const metadata: Metadata = {
  title: 'Discovery runs',
  description: 'Recent discovery campaign runs.',
};

/** Operational state is read at request time, never served from a cache. */
export const dynamic = 'force-dynamic';

function titleCase(value: string): string {
  return value.replaceAll('_', ' ').replace(/^./, (character) => character.toUpperCase());
}

export default async function DiscoveryRunsPage() {
  const outcome = await readPostgresOrDegrade(
    () => listDiscoveryCampaignRuns(50),
    'discovery runs',
  );
  const rows = outcome.status === 'ok' ? outcome.value : [];
  const degradedReason = outcome.status === 'degraded' ? outcome.reason : undefined;
  const showSurvivorsColumn = shouldShowSurvivorsColumn(rows);
  const summary = summarizeDiscoveryRuns(rows);

  return (
    <main className="ds-container ds-page" id="main">
      <DeskTitleBar
        eyebrow="Discovery"
        title="Campaign runs"
        meta={
          <AdminBadge tone={summary.totalRuns > 0 ? 'accent' : 'muted'}>
            {summary.totalRuns.toLocaleString()} runs
          </AdminBadge>
        }
        description="Private discovery campaign run history and survivor counts for operator review. Survivors feed Inbox triage; this desk does not publish or edit canonical entities."
        actions={
          <>
            <Link className="ds-button ds-button--secondary" href="/admin/inbox">
              Open inbox
            </Link>
            <Link className="ds-button ds-button--secondary" href="/admin/graylist">
              Review graylist
            </Link>
          </>
        }
      />

      {degradedReason ? (
        <p className="story-review__alert" role="alert">
          Discovery runs are unavailable: the operational database did not answer, so this page
          shows nothing rather than a partial run history. Reload to retry.{' '}
          <span className="ds-mono">{degradedReason}</span>
        </p>
      ) : (
        <StatGrid label="Discovery campaign summary">
          <StatTile
            label="Recent runs"
            value={summary.totalRuns.toLocaleString()}
            hint="Latest 50 campaign executions"
            tone={summary.totalRuns > 0 ? 'default' : 'muted'}
          />
          <StatTile
            label="Completed"
            value={summary.completedRuns.toLocaleString()}
            hint="Finished cleanly"
            tone={summary.completedRuns > 0 ? 'default' : 'muted'}
          />
          <StatTile
            label="Failed"
            value={summary.failedRuns.toLocaleString()}
            hint={summary.failedRuns > 0 ? 'Check run error details' : 'No failed runs in window'}
            tone={summary.failedRuns > 0 ? 'attention' : 'muted'}
          />
          <StatTile
            label="Total survivors"
            value={summary.totalSurvivors.toLocaleString()}
            hint={
              summary.totalProcessed > 0
                ? `${summary.totalProcessed.toLocaleString()} items processed`
                : 'Ready for inbox triage'
            }
            tone={summary.totalSurvivors > 0 ? 'attention' : 'muted'}
            href="/admin/inbox"
          />
        </StatGrid>
      )}

      <Panel
        title="Campaign run history"
        description="Each run tracks campaign status, processed volume, and surviving leads routed to triage."
        flush
      >
        {rows.length === 0 ? (
          <p className="discovery__empty">
            No discovery campaign runs found. When survivors arrive, triage them in{' '}
            <Link href="/admin/inbox">Inbox</Link> or review parked candidates in{' '}
            <Link href="/admin/graylist">Graylist</Link>.
          </p>
        ) : (
          <>
            <div className="discovery__table-wrap">
              <table className="ds-adm-table">
                <caption className="ds-visually-hidden">
                  Discovery campaign runs with status, job id, start time, yield
                  {showSurvivorsColumn ? ', and survivor counts' : ''}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Run</th>
                    <th scope="col">Status</th>
                    <th scope="col">Job</th>
                    <th scope="col">Started</th>
                    <th scope="col">Yield / Progress</th>
                    {showSurvivorsColumn ? <th scope="col">Survivors</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const bar = computeYieldBar(row);
                    const tone = discoveryStatusTone(row.status);
                    return (
                      <tr key={row.id} className="ds-adm-table__row--interactive">
                        <td>
                          <div className="discovery__run-cell">
                            <span className="ds-mono">{row.id}</span>
                            <div className="discovery__run-meta">
                              {row.mode ? <AdminBadge tone="muted">{row.mode}</AdminBadge> : null}
                              {row.kind ? <AdminBadge tone="default">{row.kind}</AdminBadge> : null}
                            </div>
                            {row.errorMessage ? (
                              <p className="discovery__error">{row.errorMessage}</p>
                            ) : null}
                          </div>
                        </td>
                        <td>
                          <AdminBadge tone={tone}>
                            {row.status ? titleCase(row.status) : 'Unknown'}
                          </AdminBadge>
                        </td>
                        <td className="ds-mono">{row.jobId || 'Not recorded'}</td>
                        <td>
                          <span
                            className="ds-mono discovery__date"
                            title={row.startedAt || undefined}
                          >
                            {row.startedAt ? formatWhen(row.startedAt) : 'Not recorded'}
                          </span>
                        </td>
                        <td>
                          {bar ? (
                            <div className="discovery__yield" title={bar.label}>
                              <div className="discovery__yield-nums">
                                <span>{bar.label}</span>
                                <span className="discovery__yield-pct">{bar.percent}%</span>
                              </div>
                              <div className="discovery__bar-track" aria-hidden="true">
                                <div
                                  className={
                                    bar.isProgress && bar.percent >= 100
                                      ? 'discovery__bar-fill discovery__bar-fill--complete'
                                      : 'discovery__bar-fill'
                                  }
                                  style={{ width: `${bar.percent}%` }}
                                />
                              </div>
                            </div>
                          ) : (
                            <span className="ds-mono">
                              {row.itemsProcessed > 0
                                ? `${row.itemsProcessed.toLocaleString()} processed`
                                : 'No totals'}
                            </span>
                          )}
                        </td>
                        {showSurvivorsColumn ? (
                          <td>
                            <AdminBadge
                              tone={
                                row.survivors !== undefined && row.survivors > 0
                                  ? 'accent'
                                  : 'muted'
                              }
                            >
                              {row.survivors === undefined
                                ? 'None'
                                : formatSurvivorCount(row.survivors)}
                            </AdminBadge>
                          </td>
                        ) : null}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="discovery__foot">
              {rows.length} {rows.length === 1 ? 'run' : 'runs'} shown
            </p>
          </>
        )}
      </Panel>
    </main>
  );
}
