/**
 * Source library detail: one publisher's profile, fitness by policy, and the entities that
 * cite it.
 *
 * Server-rendered, read-only: nothing here writes. `evidence.source_library` is a staff-only
 * view, so a miss on `organizationId` reads as `notFound()` rather than a degraded banner.
 */
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Pagination } from '@repo/ui';
import { AdminBadge, type AdminBadgeTone } from '@repo/ui/admin';
import { DeskTitleBar, Panel, StatGrid, StatTile } from '../../../../admin/design-system/ui';
import { readPostgresOrDegrade } from '../../../../admin/lib/canonical-postgres-client';
import { getSourceLibraryEntry, listSourceEntities } from '../../../../admin/sources/sources-store';
import { formatFitness, formatPublisherKind, formatTier } from '../source-library-labels';
import { SourceEntityTable } from './SourceEntityTable';
import '../sources.css';

const PAGE_SIZE = 50;

function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function parsePage(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : 1;
}

function tierTone(tier: string | undefined): AdminBadgeTone {
  if (tier === 'tier1') return 'accent';
  if (tier === 'tier2') return 'default';
  return 'muted';
}

function reviewTone(status: string | undefined, reviewedAt: string | undefined): AdminBadgeTone {
  if (status === 'needs_recheck') return 'warning';
  if (status === 'reviewed' || reviewedAt) return 'success';
  return 'muted';
}

function fitnessTone(fitness: string): AdminBadgeTone {
  if (fitness === 'authoritative' || fitness === 'strong') return 'success';
  if (fitness === 'conditional') return 'warning';
  if (fitness === 'unfit') return 'danger';
  return 'default';
}

export default async function SourceLibraryDetailPage({
  params,
  searchParams,
}: {
  readonly params: Promise<{ readonly organizationId: string }>;
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ organizationId: rawOrganizationId }, query] = await Promise.all([params, searchParams]);
  const organizationId = decodeURIComponent(rawOrganizationId);
  const page = parsePage(query.page);
  const offset = (page - 1) * PAGE_SIZE;

  const [detailOutcome, entitiesOutcome] = await Promise.all([
    readPostgresOrDegrade(() => getSourceLibraryEntry(organizationId), 'source library entry'),
    readPostgresOrDegrade(
      () => listSourceEntities(organizationId, { limit: PAGE_SIZE, offset }),
      'source library entities',
    ),
  ]);

  if (detailOutcome.status === 'degraded') {
    return (
      <main className="story-review ds-container ds-page sources-desk" id="main">
        <DeskTitleBar
          eyebrow="Source library"
          title={organizationId}
          actions={
            <Link className="ds-adm-btn ds-adm-btn--secondary ds-adm-btn--sm" href="/admin/sources">
              Back to source library
            </Link>
          }
        />
        <p className="story-review__alert" role="alert">
          The source library database did not answer, so this publisher could not be loaded. Reload
          to retry. <span className="ds-mono">{detailOutcome.reason}</span>
        </p>
      </main>
    );
  }

  const detail = detailOutcome.value;
  if (!detail) notFound();

  const { entry, fitness } = detail;
  const entities = entitiesOutcome.status === 'ok' ? entitiesOutcome.value : { rows: [], total: 0 };
  const entitiesDegradedReason =
    entitiesOutcome.status === 'degraded' ? entitiesOutcome.reason : undefined;
  const pageCount = Math.max(1, Math.ceil(entities.total / PAGE_SIZE));
  const reviewStatusLabel = entry.profileReviewStatus
    ? entry.profileReviewStatus.replaceAll('_', ' ')
    : entry.profileReviewedAt
      ? 'Reviewed'
      : 'Unreviewed';

  return (
    <main className="story-review ds-container ds-page sources-desk" id="main">
      <DeskTitleBar
        eyebrow="Source library"
        title={entry.name}
        meta={
          <>
            <AdminBadge tone="default">{formatPublisherKind(entry.publisherKind)}</AdminBadge>
            <AdminBadge tone={tierTone(entry.tier)}>{formatTier(entry.tier)}</AdminBadge>
            <AdminBadge tone={reviewTone(entry.profileReviewStatus, entry.profileReviewedAt)}>
              {reviewStatusLabel}
            </AdminBadge>
          </>
        }
        description={`Organization ID: ${entry.organizationId}`}
        actions={
          <>
            {entry.homepage ? (
              <a
                className="ds-adm-btn ds-adm-btn--secondary ds-adm-btn--sm"
                href={entry.homepage}
                rel="noopener noreferrer"
                target="_blank"
              >
                Visit homepage
              </a>
            ) : null}
            <Link className="ds-adm-btn ds-adm-btn--secondary ds-adm-btn--sm" href="/admin/sources">
              Back to source library
            </Link>
          </>
        }
      />

      <StatGrid label="Publisher usage totals">
        <StatTile label="Published entities" value={entry.publishedEntities.toLocaleString()} />
        <StatTile label="Published claims" value={entry.publishedClaims.toLocaleString()} />
        <StatTile label="Canonical entities" value={entry.canonicalEntities.toLocaleString()} />
        <StatTile label="Evidence sources" value={entry.evidenceSources.toLocaleString()} />
        <StatTile label="Source items" value={entry.sourceItems.toLocaleString()} />
      </StatGrid>

      <Panel
        title="Profile metadata"
        actions={<span className="ds-mono">{entry.organizationId}</span>}
      >
        <dl className="admin-base-facts">
          <div>
            <dt>Homepage</dt>
            <dd>
              {entry.homepage ? (
                <a
                  href={entry.homepage}
                  rel="noopener noreferrer"
                  target="_blank"
                  className="ds-mono"
                >
                  {entry.homepage}
                </a>
              ) : (
                'Not recorded'
              )}
            </dd>
          </div>
          <div>
            <dt>Parent organization</dt>
            <dd>
              {entry.parentOrganizationId ? (
                <Link href={`/admin/sources/${encodeURIComponent(entry.parentOrganizationId)}`}>
                  {entry.parentOrganizationId}
                </Link>
              ) : (
                'None'
              )}
            </dd>
          </div>
          <div>
            <dt>Historical profile review</dt>
            <dd>
              {entry.profileReviewedAt
                ? `${formatWhen(entry.profileReviewedAt)}${
                    entry.profileReviewedBy ? ` by ${entry.profileReviewedBy}` : ''
                  }`
                : 'No profile review recorded'}
            </dd>
          </div>
          <div>
            <dt>Hosts</dt>
            <dd>
              {entry.hosts.length === 0 ? (
                'No hosts recorded'
              ) : (
                <ul className="sources-desk__detail-list">
                  {entry.hosts.map((host) => (
                    <li key={host} className="ds-mono">
                      {host}
                    </li>
                  ))}
                </ul>
              )}
            </dd>
          </div>
          <div>
            <dt>Summary</dt>
            <dd>{entry.summary ?? 'No summary yet.'}</dd>
          </div>
          <div>
            <dt>Relevance</dt>
            <dd>{entry.relevance ?? 'No relevance note yet.'}</dd>
          </div>
          <div>
            <dt>Limitations</dt>
            <dd>
              {entry.limitations.length === 0 ? (
                'No limitations recorded'
              ) : (
                <ul className="sources-desk__detail-list">
                  {entry.limitations.map((limitation, index) => (
                    <li key={`${index}-${limitation}`}>{limitation}</li>
                  ))}
                </ul>
              )}
            </dd>
          </div>
          <div>
            <dt>Profile sources</dt>
            <dd>
              {entry.profileSources.length === 0 ? (
                'No profile sources recorded'
              ) : (
                <ul className="sources-desk__detail-list">
                  {entry.profileSources.map((source) => (
                    <li key={source}>
                      <a
                        href={source}
                        rel="noopener noreferrer"
                        target="_blank"
                        className="ds-mono"
                      >
                        {source}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </dd>
          </div>
          <div>
            <dt>Merged organization IDs</dt>
            <dd>
              {entry.mergedOrganizationIds.length === 0 ? (
                'No merged organizations'
              ) : (
                <ul className="sources-desk__detail-list">
                  {entry.mergedOrganizationIds.map((id) => (
                    <li key={id} className="ds-mono">
                      {id}
                    </li>
                  ))}
                </ul>
              )}
            </dd>
          </div>
        </dl>
      </Panel>

      <Panel
        title="Fitness by policy"
        description="Historical publisher ratings are retained for audit. They do not establish document fitness or authorize a historical assertion."
        actions={
          <AdminBadge tone={reviewTone(entry.profileReviewStatus, entry.profileReviewedAt)}>
            {reviewStatusLabel}
          </AdminBadge>
        }
        flush
      >
        <p className="sources-desk__policy-note">
          Use collection guidance and inspect the exact evidence before relying on a document for
          any claim.
        </p>
        {fitness.length === 0 ? (
          <p className="sources-desk__empty">No fitness policies recorded for this publisher.</p>
        ) : (
          <div className="sources-desk__table-wrap">
            <table className="sources-desk__table">
              <caption className="ds-visually-hidden">
                Evidence-use fitness recorded for this publisher, by policy
              </caption>
              <thead>
                <tr>
                  <th scope="col">Policy</th>
                  <th scope="col">Evidence use</th>
                  <th scope="col">Fitness</th>
                  <th scope="col">Limitations</th>
                </tr>
              </thead>
              <tbody>
                {fitness.map((row) => (
                  <tr key={row.policyId}>
                    <td className="ds-mono">{row.policyId}</td>
                    <td>{row.evidenceUse ?? 'None'}</td>
                    <td>
                      <AdminBadge tone={fitnessTone(row.fitness)}>
                        {formatFitness(row.fitness)}
                      </AdminBadge>
                    </td>
                    <td>
                      {row.limitations.length === 0 ? (
                        'None'
                      ) : (
                        <ul className="sources-desk__detail-list">
                          {row.limitations.map((limitation, index) => (
                            <li key={`${index}-${limitation}`}>{limitation}</li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel
        title="Published entities"
        actions={<AdminBadge>{entities.total.toLocaleString()} entities</AdminBadge>}
        flush
      >
        {entitiesDegradedReason ? (
          <p className="story-review__alert" role="alert">
            The entity list is unavailable because the operational database did not answer.{' '}
            <span className="ds-mono">{entitiesDegradedReason}</span>
          </p>
        ) : (
          <>
            <SourceEntityTable rows={entities.rows} />
            {entities.total > 0 ? (
              <div className="sources-desk__pagination">
                <Pagination
                  page={page}
                  pageCount={pageCount}
                  pageSize={PAGE_SIZE}
                  total={entities.total}
                  itemLabel="entities"
                  hrefForPage={(target: number) =>
                    `/admin/sources/${encodeURIComponent(organizationId)}${
                      target > 1 ? `?page=${target}` : ''
                    }`
                  }
                />
              </div>
            ) : null}
          </>
        )}
      </Panel>
    </main>
  );
}
