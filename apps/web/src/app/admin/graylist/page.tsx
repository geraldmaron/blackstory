/**
 * Discovery graylist browser — candidates parked below the relevance threshold.
 *
 * Server component. Search, status, disposition, sort and page are URL params resolved in SQL. The
 * default view is the parked queue; promoted and archived entries are one facet click away.
 */
import type { Metadata } from 'next';
import { FacetRail, Pagination, type FacetGroup } from '@repo/ui';
import { AdminBadge } from '@repo/ui/admin';
import { DeskToolbar } from '../../../admin/design-system/DeskToolbar';
import {
  ActiveFilters,
  DeskTitleBar,
  Panel,
  StatGrid,
  StatTile,
  type ActiveFilter,
} from '../../../admin/design-system/ui';
import { readPostgresOrDegrade } from '../../../admin/lib/canonical-postgres-client';
import {
  graylistQueryHref,
  hasActiveGraylistFilters,
  parseGraylistQuery,
  serializeGraylistQuery,
  toggleGraylistFacetHref,
  type GraylistQuery,
  type GraylistSortKey,
} from '../../../admin/ops/graylist-query';
import { queryGraylistFacets, queryGraylistPage } from '../../../admin/ops/graylist-store';
import { GraylistEntriesTable } from './GraylistEntriesTable';
import { formatGraylistDisposition, formatGraylistStatus } from './graylist-labels';
import './graylist.css';

export const metadata: Metadata = {
  title: 'Graylist',
  description: 'Discovery sources held back from automated promotion.',
};

/** Operational state is read at request time, never served from a cache. */
export const dynamic = 'force-dynamic';

const BASE_PATH = '/admin/graylist';

function facetGroup(
  id: string,
  label: string,
  key: 'statuses' | 'dispositions',
  buckets: readonly { readonly value: string; readonly count: number }[],
  query: GraylistQuery,
  format: (value: string) => string,
): FacetGroup {
  const active = query[key] ?? [];
  return {
    id,
    label,
    options: buckets.map((bucket) => ({
      value: bucket.value,
      label: format(bucket.value),
      count: bucket.count,
      href: toggleGraylistFacetHref(BASE_PATH, query, key, bucket.value),
      active: active.includes(bucket.value),
    })),
  };
}

export default async function GraylistPage({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = parseGraylistQuery(await searchParams);
  const [pageOutcome, facetsOutcome] = await Promise.all([
    readPostgresOrDegrade(() => queryGraylistPage(query), 'graylist entries'),
    readPostgresOrDegrade(() => queryGraylistFacets(query), 'graylist facets'),
  ]);
  const degradedReason =
    pageOutcome.status === 'degraded'
      ? pageOutcome.reason
      : facetsOutcome.status === 'degraded'
        ? facetsOutcome.reason
        : undefined;
  const page =
    pageOutcome.status === 'ok'
      ? pageOutcome.value
      : { rows: [], total: 0, page: 1, pageSize: query.pageSize ?? 50, pageCount: 1 };
  const facets =
    facetsOutcome.status === 'ok' ? facetsOutcome.value : { status: [], disposition: [] };

  const filtersActive = hasActiveGraylistFilters(query);
  const facetGroups: readonly FacetGroup[] = [
    facetGroup('status', 'Status', 'statuses', facets.status, query, formatGraylistStatus),
    facetGroup(
      'disposition',
      'Disposition',
      'dispositions',
      facets.disposition,
      query,
      formatGraylistDisposition,
    ),
  ];
  const { search: _s, sort: _o, direction: _d, ...rest } = query;
  const preserved = Object.fromEntries(
    new URLSearchParams(serializeGraylistQuery({ ...rest, page: 1 })),
  );
  const active: ActiveFilter[] = [
    ...(query.search
      ? [
          {
            label: `“${query.search}”`,
            removeHref: graylistQueryHref(BASE_PATH, query, { search: '' }),
          },
        ]
      : []),
    ...(query.statuses ?? [])
      .filter(() => !(query.statuses?.length === 1 && query.statuses[0] === 'parked'))
      .map((value) => ({
        label: `Status: ${formatGraylistStatus(value)}`,
        removeHref: toggleGraylistFacetHref(BASE_PATH, query, 'statuses', value),
      })),
    ...(query.dispositions ?? []).map((value) => ({
      label: formatGraylistDisposition(value),
      removeHref: toggleGraylistFacetHref(BASE_PATH, query, 'dispositions', value),
    })),
  ];

  const sortHref = (key: GraylistSortKey): string => {
    const direction = query.sort === key ? (query.direction === 'asc' ? 'desc' : 'asc') : 'desc';
    return graylistQueryHref(BASE_PATH, query, { sort: key, direction });
  };

  const statusCount = (status: string) =>
    facets.status.find((bucket) => bucket.value === status)?.count ?? 0;
  const parkedCount = statusCount('parked');
  const promotedCount = statusCount('promoted');
  const archivedCount = statusCount('archived');
  const weakSignalCount =
    facets.disposition.find((bucket) => bucket.value === 'weak_signal_uncorroborated')?.count ?? 0;

  return (
    <main className="ds-container ds-page" id="main">
      <DeskTitleBar
        eyebrow="Intake"
        title="Graylist"
        meta={
          <AdminBadge tone={page.total > 0 ? 'accent' : 'muted'}>
            {page.total.toLocaleString()} entries
          </AdminBadge>
        }
        description="Discovery candidates parked below the relevance bar for corroboration. Promoting to the Inbox and publishing stay in the triage and release desks."
        actions={
          <>
            <a className="ds-button ds-button--secondary" href="/admin/inbox">
              Open inbox
            </a>
            <a className="ds-button ds-button--secondary" href="/admin/discovery">
              Campaign runs
            </a>
          </>
        }
      />

      {degradedReason ? (
        <p className="story-review__alert" role="alert">
          The graylist is unavailable: the operational database did not answer, so this page shows
          nothing rather than a partial hold list. Reload to retry.{' '}
          <span className="ds-mono">{degradedReason}</span>
        </p>
      ) : (
        <StatGrid label="Graylist summary">
          <StatTile
            label="Parked"
            value={parkedCount.toLocaleString()}
            hint="Held for corroboration"
            tone={parkedCount > 0 ? 'attention' : 'muted'}
            href={graylistQueryHref(BASE_PATH, query, { statuses: ['parked'], page: 1 })}
          />
          <StatTile
            label="Weak signals"
            value={weakSignalCount.toLocaleString()}
            hint="Not yet corroborated"
            tone={weakSignalCount > 0 ? 'default' : 'muted'}
            href={toggleGraylistFacetHref(
              BASE_PATH,
              query,
              'dispositions',
              'weak_signal_uncorroborated',
            )}
          />
          <StatTile
            label="Promoted"
            value={promotedCount.toLocaleString()}
            hint="Sent to inbox triage"
            tone={promotedCount > 0 ? 'default' : 'muted'}
            href={graylistQueryHref(BASE_PATH, query, { statuses: ['promoted'], page: 1 })}
          />
          <StatTile
            label="Archived"
            value={archivedCount.toLocaleString()}
            hint="Dismissed from hold list"
            tone="muted"
            href={graylistQueryHref(BASE_PATH, query, { statuses: ['archived'], page: 1 })}
          />
        </StatGrid>
      )}

      <div className="ds-workbench">
        <div className="ds-workbench__rail">
          <FacetRail groups={facetGroups} clearHref={BASE_PATH} hasActiveFilters={filtersActive} />
        </div>
        <div className="ds-workbench__main">
          <DeskToolbar
            label="Search graylist"
            action={BASE_PATH}
            preserved={preserved}
            search={{ value: query.search ?? '', placeholder: 'Candidate, id, reason or adapter…' }}
            sort={{
              value: query.sort ?? 'parked',
              direction: query.direction ?? 'desc',
              options: [
                { value: 'parked', label: 'Parked' },
                { value: 'score', label: 'Score' },
                { value: 'updated', label: 'Updated' },
              ],
            }}
            summary={`${page.total.toLocaleString()} entries`}
          />
          <ActiveFilters filters={active} clearHref={BASE_PATH} />

          <Panel flush label="Graylist entries">
            <GraylistEntriesTable
              rows={page.rows}
              sortKey={query.sort ?? 'parked'}
              sortDirection={query.direction ?? 'desc'}
              sortHrefs={{
                parked: sortHref('parked'),
                score: sortHref('score'),
                updated: sortHref('updated'),
              }}
              resetHref={BASE_PATH}
            />
          </Panel>

          <Pagination
            page={page.page}
            pageCount={page.pageCount}
            pageSize={page.pageSize}
            total={page.total}
            itemLabel="entries"
            hrefForPage={(target: number) => graylistQueryHref(BASE_PATH, query, { page: target })}
          />
        </div>
      </div>
    </main>
  );
}
