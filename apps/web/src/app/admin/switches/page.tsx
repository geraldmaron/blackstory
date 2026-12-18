/**
 * Server-rendered operational kill-switch browser. Reloading the page refreshes the database
 * read; the matching API also serves external staff callers.
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminBadge } from '@repo/ui/admin';
import { readPostgresOrDegrade } from '../../../admin/lib/canonical-postgres-client';
import { listKillSwitches } from '../../../admin/ops/switches-store';
import { DeskTitleBar, Panel, StatGrid, StatTile } from '../../../admin/design-system/ui';
import './switches.css';

export const metadata: Metadata = {
  title: 'Kill switches',
  description: 'Operational circuit breakers for adapters and public surfaces.',
};

/** Always read at request time: an operational circuit breaker must never be served from a cache. */
export const dynamic = 'force-dynamic';

function formatWhen(iso: string): string {
  if (!iso) return 'Unknown';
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

export default async function SwitchesPage() {
  const outcome = await readPostgresOrDegrade(() => listKillSwitches(100), 'kill switches');
  const rows = outcome.status === 'ok' ? outcome.value : [];
  const degradedReason = outcome.status === 'degraded' ? outcome.reason : undefined;
  const engagedCount = rows.filter((row) => row.enabled).length;
  const disengagedCount = rows.length - engagedCount;
  // Surface engaged overrides first so staff read active incidents in one glance.
  const orderedRows = [...rows].sort((a, b) => Number(b.enabled) - Number(a.enabled));

  return (
    <main className="story-review ds-container ds-page" id="main">
      <DeskTitleBar
        eyebrow="Operations"
        title="Kill switches"
        meta={
          degradedReason ? (
            <AdminBadge tone="danger">Unavailable</AdminBadge>
          ) : engagedCount > 0 ? (
            <AdminBadge tone="accent">{engagedCount} engaged</AdminBadge>
          ) : (
            <AdminBadge tone="success">All disengaged</AdminBadge>
          )
        }
        description="Operational circuit breakers for discovery campaigns, source adapters, and public surfaces. Engaged switches halt the work controlled by each switch."
        actions={
          <Link className="ds-button ds-button--secondary" href="/admin/audit">
            Review audit log
          </Link>
        }
      />

      {degradedReason ? (
        <p className="story-review__alert" role="alert">
          Switch state is unavailable. The operational database did not answer, so this page is
          showing nothing rather than a stale or partial matrix. Reload to retry.{' '}
          <span className="ds-mono">{degradedReason}</span>
        </p>
      ) : (
        <StatGrid label="Kill switch system posture">
          <StatTile
            label="System posture"
            value={engagedCount > 0 ? 'Override active' : 'Normal'}
            hint={
              engagedCount > 0
                ? 'One or more circuit breakers engaged'
                : 'All controlled paths running normally'
            }
            tone={engagedCount > 0 ? 'attention' : 'default'}
          />
          <StatTile
            label="Engaged"
            value={engagedCount.toLocaleString()}
            hint="Halting controlled work"
            tone={engagedCount > 0 ? 'attention' : 'muted'}
          />
          <StatTile
            label="Disengaged"
            value={disengagedCount.toLocaleString()}
            hint="Default operating posture"
            tone={disengagedCount > 0 ? 'default' : 'muted'}
          />
          <StatTile
            label="Total switches"
            value={rows.length.toLocaleString()}
            hint="Configured circuit breakers"
            tone="muted"
          />
        </StatGrid>
      )}

      <Panel
        title="Circuit breaker posture"
        description="Engaged switches appear first with a copper left accent; disengaged switches keep a green default border."
      >
        {rows.length === 0 && !degradedReason ? (
          <p className="switches__empty">
            No kill switches found in this project. When configured, their state appears here.
            Return to <Link href="/admin">Operations</Link> or review changes in{' '}
            <Link href="/admin/audit">Audit</Link>.
          </p>
        ) : orderedRows.length > 0 ? (
          <div className="switches__grid" role="list" aria-label="Operational kill switches">
            {orderedRows.map((row) => (
              <article
                key={row.id}
                role="listitem"
                className={
                  row.enabled ? 'switches__card switches__card--engaged' : 'switches__card'
                }
              >
                <div className="switches__card-head">
                  <div>
                    <p className="switches__posture-note">
                      {row.enabled ? 'Active override' : 'Default posture'}
                    </p>
                    <h3 className="switches__id">{row.id}</h3>
                  </div>
                  <AdminBadge tone={row.enabled ? 'accent' : 'success'}>
                    {row.enabled ? 'Engaged' : 'Disengaged'}
                  </AdminBadge>
                </div>

                <p
                  className={
                    row.reason ? 'switches__reason' : 'switches__reason switches__reason--muted'
                  }
                >
                  {row.reason ?? 'No override reason recorded.'}
                </p>

                <div className="switches__foot">
                  <span>Last updated</span>
                  <span title={row.updatedAt}>{formatWhen(row.updatedAt)}</span>
                </div>
              </article>
            ))}
          </div>
        ) : null}
      </Panel>

      <Panel title="Change procedure" as="aside">
        <p className="switches__procedure">
          This page displays read-only switch state. Platform administrators update{' '}
          <span className="ds-mono">ops.kill_switches</span> through the privileged operations
          database and record both a reason and an audit event for each change. Review{' '}
          <Link href="/admin/audit">Audit</Link> and{' '}
          <span className="ds-mono">docs/runbooks/incident-response.md</span> for the incident
          response procedure.
        </p>
      </Panel>
    </main>
  );
}
