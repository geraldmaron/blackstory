/**
 * Citation health. No link check has ever been recorded for a published citation: the
 * `citation-link-health-sweep` job (packages/config/src/scheduled-jobs/jobs/) is defined but has
 * no runner and no store. This desk says so with live counts instead of showing sample rot rates
 * as if they were measured. The reader-facing treatment below is a labeled sample.
 */
import Link from 'next/link';
import { buildTrySearchingForSuggestion } from '@repo/domain';
import { Citation } from '@repo/ui';
import { AdminBadge } from '@repo/ui/admin';
import { DeskTitleBar, Panel, StatGrid, StatTile } from '../../../admin/design-system/ui';
import { readPostgresOrDegrade } from '../../../admin/lib/canonical-postgres-client';
import {
  getPublishedCitationTotalsPostgres,
  getSourceLibraryTotalsPostgres,
} from '../../../admin/lib/postgres-sources';
import { CITATION_HEALTH_FIXTURES } from './fixtures';
import './citation-health.css';

export const metadata = {
  title: 'Citation health',
  description: 'Whether published citation links have been checked, and how a dead link reads.',
};

export const dynamic = 'force-dynamic';

function percent(part: number, whole: number): number {
  if (part <= 0 || whole <= 0) return 0;
  return Math.round((part / whole) * 100);
}

export default async function CitationHealthPage() {
  const [citationTotalsOutcome, sourceTotalsOutcome] = await Promise.all([
    readPostgresOrDegrade(() => getPublishedCitationTotalsPostgres(), 'published citation totals'),
    readPostgresOrDegrade(() => getSourceLibraryTotalsPostgres(), 'source library totals'),
  ]);

  const citationTotals =
    citationTotalsOutcome.status === 'ok'
      ? citationTotalsOutcome.value
      : { citationCount: 0, hostCount: 0 };
  const sourceTotals =
    sourceTotalsOutcome.status === 'ok'
      ? sourceTotalsOutcome.value
      : { publisherCount: 0, publishedClaimsMapped: 0, unmappedHostCount: 0 };

  const deadCitation = CITATION_HEALTH_FIXTURES.find((citation) => citation.linkStatus === 'dead');
  const driftedCitation = CITATION_HEALTH_FIXTURES.find(
    (citation) => citation.linkStatus === 'drifted',
  );

  // Sample distribution computed solely from fixtures to preview the ratio bar states.
  const sampleTotal = CITATION_HEALTH_FIXTURES.length;
  const sampleAlive = CITATION_HEALTH_FIXTURES.filter((c) => c.linkStatus === 'alive').length;
  const sampleRedirected = CITATION_HEALTH_FIXTURES.filter(
    (c) => c.linkStatus === 'redirected',
  ).length;
  const sampleDrifted = CITATION_HEALTH_FIXTURES.filter((c) => c.linkStatus === 'drifted').length;
  const sampleDead = CITATION_HEALTH_FIXTURES.filter((c) => c.linkStatus === 'dead').length;

  const mappedHosts = Math.max(0, citationTotals.hostCount - sourceTotals.unmappedHostCount);
  const mappedHostPct = percent(mappedHosts, citationTotals.hostCount);
  const unmappedHostPct = citationTotals.hostCount > 0 ? Math.max(0, 100 - mappedHostPct) : 0;

  return (
    <main className="ds-container ds-page citation-health-page" id="main">
      <DeskTitleBar
        eyebrow="Evidence quality"
        title="Citation health"
        meta={<AdminBadge tone="warning">Sweep not scheduled</AdminBadge>}
        description="Whether the links behind published citations still work, and how degraded links read to visitors."
        actions={
          <Link className="ds-adm-btn ds-adm-btn--secondary ds-adm-btn--sm" href="/admin/sources">
            Source library
          </Link>
        }
      />

      {citationTotalsOutcome.status === 'degraded' ? (
        <p className="story-review__alert" role="alert">
          Citation counts are unavailable because the database did not answer. Reload to retry.{' '}
          <span className="ds-mono">{citationTotalsOutcome.reason}</span>
        </p>
      ) : null}

      <StatGrid label="Citation health totals">
        <StatTile
          label="Published citations"
          value={
            citationTotalsOutcome.status === 'ok'
              ? citationTotals.citationCount.toLocaleString()
              : 'Unavailable'
          }
        />
        <StatTile
          label="Distinct hosts"
          value={
            citationTotalsOutcome.status === 'ok'
              ? citationTotals.hostCount.toLocaleString()
              : 'Unavailable'
          }
          {...(citationTotalsOutcome.status === 'ok' && sourceTotalsOutcome.status === 'ok'
            ? { hint: `${mappedHostPct}% tied to a publisher` }
            : {})}
        />
        <StatTile
          label="Unmapped hosts"
          value={
            sourceTotalsOutcome.status === 'ok'
              ? sourceTotals.unmappedHostCount.toLocaleString()
              : 'Unavailable'
          }
          href="/admin/sources#unmapped-hosts"
          tone={
            sourceTotalsOutcome.status === 'ok' && sourceTotals.unmappedHostCount > 0
              ? 'attention'
              : 'default'
          }
        />
        <StatTile label="Links checked" value="0" tone="muted" hint="No sweep run recorded yet" />
      </StatGrid>

      <Panel
        title="Link checks and host mapping"
        description="Live catalog counts alongside the health-ratio states tracked once automated link sweeps run."
        actions={<AdminBadge tone="warning">0% checked</AdminBadge>}
      >
        {citationTotalsOutcome.status === 'ok' ? (
          <p className="citation-health__status-copy" role="status">
            {citationTotals.citationCount.toLocaleString()} published citations point at{' '}
            {citationTotals.hostCount.toLocaleString()} hosts. None has been checked yet.
          </p>
        ) : null}

        <div className="citation-health__ratio-group">
          <div className="citation-health__ratio-block">
            <div className="citation-health__ratio-head">
              <h3 className="citation-health__ratio-title">Live link-check coverage</h3>
              <AdminBadge tone="muted">Unchecked</AdminBadge>
            </div>
            <div
              className="citation-health__ratio-bar"
              role="img"
              aria-label="Live link check coverage: 0 percent checked, 100 percent unchecked"
            >
              <span
                className="citation-health__segment citation-health__segment--unchecked"
                style={{ width: '100%' }}
              />
            </div>
            <ul className="citation-health__legend">
              <li>
                <span
                  className="citation-health__swatch citation-health__swatch--unchecked"
                  aria-hidden="true"
                />
                <span>
                  Unchecked:{' '}
                  <strong className="ds-mono">
                    {citationTotals.citationCount.toLocaleString()}
                  </strong>{' '}
                  (100%)
                </span>
              </li>
              {sourceTotalsOutcome.status === 'ok' && citationTotalsOutcome.status === 'ok' ? (
                <li>
                  <span
                    className="citation-health__swatch citation-health__swatch--alive"
                    aria-hidden="true"
                  />
                  <span>
                    Publisher-mapped hosts:{' '}
                    <strong className="ds-mono">
                      {mappedHosts.toLocaleString()} ({mappedHostPct}%)
                    </strong>
                  </span>
                </li>
              ) : null}
              {sourceTotalsOutcome.status === 'ok' && sourceTotals.unmappedHostCount > 0 ? (
                <li>
                  <span
                    className="citation-health__swatch citation-health__swatch--drifted"
                    aria-hidden="true"
                  />
                  <span>
                    Unmapped hosts:{' '}
                    <strong className="ds-mono">
                      {sourceTotals.unmappedHostCount.toLocaleString()} ({unmappedHostPct}%)
                    </strong>
                  </span>
                </li>
              ) : null}
            </ul>
          </div>

          <div className="citation-health__ratio-block">
            <div className="citation-health__ratio-head">
              <h3 className="citation-health__ratio-title">
                Health ratio states (sample fixture preview)
              </h3>
              <AdminBadge tone="muted">Sample data only</AdminBadge>
            </div>
            <div
              className="citation-health__ratio-bar"
              role="img"
              aria-label={`Sample fixture breakdown: ${sampleAlive} alive, ${sampleRedirected} redirected, ${sampleDrifted} drifted, ${sampleDead} dead`}
            >
              {sampleAlive > 0 ? (
                <span
                  className="citation-health__segment citation-health__segment--alive"
                  style={{ width: `${(sampleAlive / sampleTotal) * 100}%` }}
                />
              ) : null}
              {sampleRedirected > 0 ? (
                <span
                  className="citation-health__segment citation-health__segment--redirected"
                  style={{ width: `${(sampleRedirected / sampleTotal) * 100}%` }}
                />
              ) : null}
              {sampleDrifted > 0 ? (
                <span
                  className="citation-health__segment citation-health__segment--drifted"
                  style={{ width: `${(sampleDrifted / sampleTotal) * 100}%` }}
                />
              ) : null}
              {sampleDead > 0 ? (
                <span
                  className="citation-health__segment citation-health__segment--dead"
                  style={{ width: `${(sampleDead / sampleTotal) * 100}%` }}
                />
              ) : null}
            </div>
            <ul className="citation-health__legend">
              <li>
                <span
                  className="citation-health__swatch citation-health__swatch--alive"
                  aria-hidden="true"
                />
                <AdminBadge tone="success">Alive</AdminBadge>
                <span className="ds-mono">
                  {sampleAlive} ({percent(sampleAlive, sampleTotal)}%)
                </span>
              </li>
              <li>
                <span
                  className="citation-health__swatch citation-health__swatch--redirected"
                  aria-hidden="true"
                />
                <AdminBadge tone="accent">Redirected</AdminBadge>
                <span className="ds-mono">
                  {sampleRedirected} ({percent(sampleRedirected, sampleTotal)}%)
                </span>
              </li>
              <li>
                <span
                  className="citation-health__swatch citation-health__swatch--drifted"
                  aria-hidden="true"
                />
                <AdminBadge tone="warning">Drifted</AdminBadge>
                <span className="ds-mono">
                  {sampleDrifted} ({percent(sampleDrifted, sampleTotal)}%)
                </span>
              </li>
              <li>
                <span
                  className="citation-health__swatch citation-health__swatch--dead"
                  aria-hidden="true"
                />
                <AdminBadge tone="danger">Dead</AdminBadge>
                <span className="ds-mono">
                  {sampleDead} ({percent(sampleDead, sampleTotal)}%)
                </span>
              </li>
            </ul>
          </div>
        </div>

        <p className="citation-health__note">
          The weekly link check is defined as{' '}
          <span className="ds-mono">citation-link-health-sweep</span>, but nothing runs it yet and
          there is no table for its results. Until it runs, this desk reports live counts without
          inventing rot rates. When it runs, the only automated change permitted is pointing a dead
          link at an archived copy.
        </p>
      </Panel>

      <Panel
        title="How a dead or drifted link reads (sample)"
        description="When a link dies, the reader sees the date it was found dead, an archived copy when one exists, and a search suggestion built from the citation's details. These examples are samples, not live citations."
        actions={<AdminBadge tone="muted">Reader preview</AdminBadge>}
      >
        <div className="citation-health__samples">
          {deadCitation ? (
            <div className="citation-health__sample-card">
              <div className="citation-health__sample-head">
                <span className="citation-health__sample-title">Dead link treatment</span>
                <AdminBadge tone="danger">Dead</AdminBadge>
              </div>
              <Citation
                source={deadCitation.sourceName}
                {...(deadCitation.originallyPublishedAtUrl
                  ? { href: deadCitation.originallyPublishedAtUrl }
                  : {})}
                linkStatus="dead"
                {...(deadCitation.linkStatusAsOf
                  ? { deadAsOfDate: deadCitation.linkStatusAsOf.slice(0, 10) }
                  : {})}
                {...(deadCitation.capture.waybackCaptureUrl
                  ? { archivedHref: deadCitation.capture.waybackCaptureUrl }
                  : {})}
                trySearchingFor={buildTrySearchingForSuggestion(deadCitation)}
              />
            </div>
          ) : null}
          {driftedCitation ? (
            <div className="citation-health__sample-card">
              <div className="citation-health__sample-head">
                <span className="citation-health__sample-title">Drifted link treatment</span>
                <AdminBadge tone="warning">Drifted</AdminBadge>
              </div>
              <Citation source={driftedCitation.sourceName} linkStatus="drifted" />
            </div>
          ) : null}
        </div>
      </Panel>
    </main>
  );
}
