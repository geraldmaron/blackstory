/**
 * Entity workbench — the desk for managing canonical entities at scale.
 *
 * This is a server component. Filters, sort, and page live in the URL and resolve in SQL before
 * the first byte, replacing a client page whose every navigation cost a hydrate, a token
 * refresh, and two fetches before anything appeared.
 *
 * Reach mattered more than speed: the old page fetched `LIMIT 200 ORDER BY updated_at DESC` and
 * filtered that slice in the browser, so 3,897 of 4,097 entities could not be reached by any
 * search term or scroll. Every row is now addressable.
 *
 * Decisions recorded here still never publish. The next release build reads them, and the
 * signed-manifest privileged-apply flow remains the only thing that makes anything live.
 */
import { DeskToolbar } from '../../../admin/design-system/DeskToolbar';
import { ActiveFilters, DeskTitleBar, type ActiveFilter } from '../../../admin/design-system/ui';
import { SENSITIVITY_CLASSES } from '@repo/domain';
import { FacetRail, Pagination, type FacetGroup } from '@repo/ui';
import { AdminBadge } from '@repo/ui/admin';
import {
  entityQueryHref,
  hasActiveFilters,
  parseEntityQuery,
  serializeEntityQuery,
  toggleFacetHref,
} from '../../../admin/lib/entity-query-params';
import {
  queryEntityFacets,
  queryEntityPage,
  type EntityQuery,
  type EntitySortKey,
  type FacetBucket,
} from '../../../admin/lib/entity-query';
import { readPostgresOrDegrade } from '../../../admin/lib/canonical-postgres-client';
import { stateFilterLabel } from '../../../admin/lib/footprint-attribution';
import { readVerifiedAdminIdentity } from '../../../admin/auth/supabase-server';
import { staffRoleHasPermission } from '../../../admin/auth/staff-permissions';
import { EntityWorkbenchTable } from './EntityWorkbenchTable';
import { formatLivingStatusLabel } from './living-status-label';

const BASE_PATH = '/admin/catalog';

type FacetKey = 'kinds' | 'entityClasses' | 'livingStatuses' | 'sensitivityClasses';

function titleCase(value: string): string {
  return value.replace(/_/g, ' ').replace(/^./, (character) => character.toUpperCase());
}

function toFacetGroup(
  id: string,
  label: string,
  key: FacetKey,
  buckets: readonly FacetBucket[],
  query: EntityQuery,
  formatLabel: (value: string) => string = titleCase,
): FacetGroup {
  const active = query[key] ?? [];
  return {
    id,
    label,
    options: buckets.map((bucket) => ({
      value: bucket.value,
      label: formatLabel(bucket.value),
      count: bucket.count,
      href: toggleFacetHref(BASE_PATH, query, key, bucket.value),
      active: active.includes(bucket.value),
    })),
  };
}

export default async function CatalogPage({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = parseEntityQuery(await searchParams);

  // Rows and facet counts in parallel — both filtered, both resolved before first paint.
  // Both degrade rather than hang: this page blocks first byte on Postgres, so an unreachable
  // database has to cost a banner in seconds, not a render that never returns.
  const [identity, pageOutcome, facetsOutcome] = await Promise.all([
    readVerifiedAdminIdentity(),
    readPostgresOrDegrade(() => queryEntityPage(query), 'catalog entities'),
    readPostgresOrDegrade(() => queryEntityFacets(query), 'catalog facets'),
  ]);

  // Resolved here, not in the client island: the browser only knows the operator is signed in,
  // not which staff role they hold, so a role-gated affordance has to be decided server-side.
  const canMerge = identity ? staffRoleHasPermission(identity.role, 'canonical:merge') : false;
  const canBulkEdit = identity
    ? staffRoleHasPermission(identity.role, 'canonical:bulk_write')
    : false;

  const degradedReason =
    pageOutcome.status === 'degraded'
      ? pageOutcome.reason
      : facetsOutcome.status === 'degraded'
        ? facetsOutcome.reason
        : undefined;

  const page =
    pageOutcome.status === 'ok'
      ? pageOutcome.value
      : { rows: [], total: 0, page: 1, pageCount: 1, pageSize: query.pageSize ?? 50 };
  const facets =
    facetsOutcome.status === 'ok'
      ? facetsOutcome.value
      : { kind: [], entityClass: [], livingStatus: [], sensitivityClass: [] };

  // Clicking the active sort column flips its direction; a new column takes its natural default.
  const sortHref = (key: EntitySortKey): string => {
    const naturalDirection = key === 'name' || key === 'kind' ? 'asc' : 'desc';
    const direction =
      query.sort === key ? (query.direction === 'asc' ? 'desc' : 'asc') : naturalDirection;
    return entityQueryHref(BASE_PATH, query, { sort: key, direction });
  };

  const facetGroups: readonly FacetGroup[] = [
    toFacetGroup('class', 'Class', 'entityClasses', facets.entityClass, query),
    toFacetGroup('kind', 'Kind', 'kinds', facets.kind, query),
    toFacetGroup(
      'living',
      'Living status',
      'livingStatuses',
      facets.livingStatus,
      query,
      formatLivingStatusLabel,
    ),
    toFacetGroup(
      'sensitivity',
      'Sensitivity',
      'sensitivityClasses',
      facets.sensitivityClass,
      query,
    ),
  ];

  const filtersActive = hasActiveFilters(query);

  // Carried as hidden inputs so submitting the search box keeps the rest of the view intact.
  const {
    search: _omitSearch,
    sort: _omitSort,
    direction: _omitDir,
    ...queryWithoutSearch
  } = query;
  const preservedParams = new URLSearchParams(
    serializeEntityQuery({ ...queryWithoutSearch, page: 1 }),
  );

  const facetValue = (key: FacetKey, value: string, label: string): ActiveFilter => ({
    label,
    removeHref: toggleFacetHref(BASE_PATH, query, key, value),
  });
  const activeFilters: ActiveFilter[] = [
    ...(query.search
      ? [
          {
            label: `“${query.search}”`,
            removeHref: entityQueryHref(BASE_PATH, query, { search: '' }),
          },
        ]
      : []),
    ...(query.entityClasses ?? []).map((v) =>
      facetValue('entityClasses', v, `Class: ${titleCase(v)}`),
    ),
    ...(query.kinds ?? []).map((v) => facetValue('kinds', v, `Kind: ${titleCase(v)}`)),
    ...(query.livingStatuses ?? []).map((v) =>
      facetValue('livingStatuses', v, `Living: ${formatLivingStatusLabel(v)}`),
    ),
    ...(query.sensitivityClasses ?? []).map((v) =>
      facetValue('sensitivityClasses', v, `Sensitivity: ${titleCase(v)}`),
    ),
    ...(query.state
      ? [
          {
            label: `State: ${stateFilterLabel(query.state)}`,
            removeHref: entityQueryHref(BASE_PATH, query, { state: undefined }),
          },
        ]
      : []),
    ...(query.withoutClaims
      ? [
          {
            label: 'No claims yet',
            removeHref: entityQueryHref(BASE_PATH, query, { withoutClaims: false }),
          },
        ]
      : []),
    ...(query.mergeState === 'absorbed'
      ? [
          {
            label: 'Merged away',
            removeHref: entityQueryHref(BASE_PATH, query, { mergeState: 'active' }),
          },
        ]
      : []),
  ];

  return (
    <main className="ds-container ds-page" id="main">
      <DeskTitleBar
        eyebrow="Catalog"
        title="Entities"
        meta={
          <>
            <AdminBadge tone={filtersActive ? 'accent' : 'default'}>
              {page.total.toLocaleString()} matching
            </AdminBadge>
            {filtersActive ? <AdminBadge tone="muted">Filtered</AdminBadge> : null}
          </>
        }
        description="Every canonical entity in the archive: filter, sort and act in bulk. Decisions here never publish; the next release build reads them."
        actions={
          <>
            <a className="ds-adm-btn ds-adm-btn--secondary ds-adm-btn--sm" href="/admin/footprint">
              Footprint
            </a>
            <a className="ds-adm-btn ds-adm-btn--secondary ds-adm-btn--sm" href="/admin/inbox">
              Pending research
            </a>
            <a
              className="ds-adm-btn ds-adm-btn--secondary ds-adm-btn--sm"
              href="/admin/catalog/merge"
            >
              Merge records
            </a>
          </>
        }
      />

      {degradedReason ? (
        <p className="story-review__alert" role="alert">
          The catalog database did not answer, so this page is showing nothing rather than waiting.
          Filters and search still work once it is reachable; reload to retry.{' '}
          <span className="ds-mono">{degradedReason}</span>
        </p>
      ) : null}

      <div className="ds-workbench">
        <div className="ds-workbench__rail">
          <FacetRail
            groups={facetGroups}
            clearHref={BASE_PATH}
            hasActiveFilters={filtersActive}
            footer={
              <ul className="ds-facet__options">
                <li>
                  <a
                    className={`ds-facet__option${
                      query.withoutClaims ? ' ds-facet__option--active' : ''
                    }`}
                    href={entityQueryHref(BASE_PATH, query, {
                      withoutClaims: !query.withoutClaims,
                    })}
                  >
                    <span className="ds-facet__option-label">No claims yet</span>
                  </a>
                </li>
                <li>
                  <a
                    className={`ds-facet__option${
                      query.mergeState === 'absorbed' ? ' ds-facet__option--active' : ''
                    }`}
                    href={entityQueryHref(BASE_PATH, query, {
                      mergeState: query.mergeState === 'absorbed' ? 'active' : 'absorbed',
                    })}
                  >
                    <span className="ds-facet__option-label">Merged away</span>
                  </a>
                </li>
              </ul>
            }
          />
        </div>

        <div className="ds-workbench__main">
          <DeskToolbar
            label="Search entities"
            action={BASE_PATH}
            preserved={Object.fromEntries(preservedParams.entries())}
            search={{
              value: query.search ?? '',
              placeholder: 'Name, id, alias, or identifier…',
            }}
            sort={{
              value: query.sort ?? 'updated',
              direction: query.direction ?? 'desc',
              options: [
                { value: 'updated', label: 'Updated' },
                { value: 'created', label: 'Created' },
                { value: 'name', label: 'Name' },
                { value: 'kind', label: 'Kind' },
                { value: 'claims', label: 'Claims' },
              ],
            }}
            extra={
              filtersActive ? (
                <a className="ds-adm-btn ds-adm-btn--ghost ds-adm-btn--sm" href={BASE_PATH}>
                  Clear filters
                </a>
              ) : null
            }
            summary={`${page.total.toLocaleString()} entities`}
          />
          <ActiveFilters filters={activeFilters} clearHref={BASE_PATH} />

          <EntityWorkbenchTable
            rows={page.rows}
            total={page.total}
            searchQuery={serializeEntityQuery(query)}
            canMerge={canMerge}
            canBulkEdit={canBulkEdit}
            sensitivityClasses={SENSITIVITY_CLASSES}
            sortKey={query.sort ?? 'updated'}
            sortDirection={query.direction ?? 'desc'}
            sortHrefs={{
              name: sortHref('name'),
              kind: sortHref('kind'),
              claims: sortHref('claims'),
              updated: sortHref('updated'),
            }}
          />

          <Pagination
            page={page.page}
            pageCount={page.pageCount}
            pageSize={page.pageSize}
            total={page.total}
            itemLabel="entities"
            hrefForPage={(target: number) => entityQueryHref(BASE_PATH, query, { page: target })}
          />
        </div>
      </div>
    </main>
  );
}
