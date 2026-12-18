/**
 * Staff source library with URL-driven search and sort resolved in SQL before rendering. Reads
 * evidence.source_library; publication belongs to the release workflow.
 */
import type { Metadata } from 'next';
import { Pagination } from '@repo/ui';
import { AdminBadge } from '@repo/ui/admin';
import { querySourceLibrary } from '@repo/ops-data/source-library';
import {
  ActiveFilters,
  DeskTitleBar,
  Panel,
  StatGrid,
  StatTile,
  type ActiveFilter,
} from '../../../admin/design-system/ui';
import {
  getPostgresPool,
  readPostgresOrDegrade,
} from '../../../admin/lib/canonical-postgres-client';
import {
  countSourceLibrary,
  getSourceLibraryTotals,
  listSourceLibrary,
  listUnmappedHosts,
} from '../../../admin/sources/sources-store';
import { CollectionGuidance } from './collection-guidance';
import { SourceLibraryTable } from './SourceLibraryTable';
import { UnmappedHostsSection } from './UnmappedHostsSection';
import './sources.css';

export const metadata: Metadata = {
  title: 'Source library',
  description: "Publishers behind the archive's evidence sources, with reach and profile status.",
};

/** Operational state is read at request time, never served from a cache. */
export const dynamic = 'force-dynamic';

const BASE_PATH = '/admin/sources';
const PAGE_SIZE = 50;
const COLLECTION_KEYS = [
  'question',
  'assertionClass',
  'subject',
  'geography',
  'period',
  'reviewStatus',
  'offset',
] as const;

/** The two searches share one URL; each link and form changes only its own keys. */
function hrefWith(
  current: Readonly<Record<string, string>>,
  changes: Readonly<Record<string, string | undefined>>,
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...current, ...changes })) {
    if (value) params.set(key, value);
  }
  const qs = params.toString();
  return qs ? `${BASE_PATH}?${qs}` : BASE_PATH;
}

export default async function SourcesPage({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawQ = params.q;
  const q = (Array.isArray(rawQ) ? rawQ[0] : rawQ)?.trim() || undefined;
  const rawSort = params.sort;
  const sortParam = Array.isArray(rawSort) ? rawSort[0] : rawSort;
  const sort: 'entities' | 'name' = sortParam === 'name' ? 'name' : 'entities';
  const rawPage = Number(Array.isArray(params.page) ? params.page[0] : params.page);
  const requestedPage = Number.isInteger(rawPage) && rawPage > 1 ? rawPage : 1;

  const current: Record<string, string> = {};
  for (const [key, raw] of Object.entries(params)) {
    const value = (Array.isArray(raw) ? raw[0] : raw)?.trim();
    if (value) current[key] = value;
  }
  const collectionParams = Object.fromEntries(
    Object.entries(current).filter(([key]) => (COLLECTION_KEYS as readonly string[]).includes(key)),
  );
  const libraryParams = Object.fromEntries(
    Object.entries(current).filter(([key]) => ['q', 'sort', 'page'].includes(key)),
  );

  const collectionQuery: Record<string, unknown> = {};
  for (const key of COLLECTION_KEYS) {
    const raw = params[key];
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (value?.trim()) collectionQuery[key] = key === 'offset' ? Number(value) : value.trim();
  }
  collectionQuery.limit = 20;

  const [collections, libraryOutcome, countOutcome, totalsOutcome, unmappedOutcome] =
    await Promise.all([
      readPostgresOrDegrade(
        () => querySourceLibrary(getPostgresPool(), collectionQuery),
        'collection guidance',
      ),
      readPostgresOrDegrade(
        () =>
          listSourceLibrary({
            sort,
            limit: PAGE_SIZE,
            offset: (requestedPage - 1) * PAGE_SIZE,
            ...(q ? { q } : {}),
          }),
        'source library',
      ),
      readPostgresOrDegrade(() => countSourceLibrary(q), 'source library count'),
      readPostgresOrDegrade(() => getSourceLibraryTotals(), 'source library totals'),
      readPostgresOrDegrade(() => listUnmappedHosts(50), 'unmapped citation hosts'),
    ]);

  const rows = libraryOutcome.status === 'ok' ? libraryOutcome.value : [];
  const matchCount = countOutcome.status === 'ok' ? countOutcome.value : rows.length;
  const pageCount = Math.max(1, Math.ceil(matchCount / PAGE_SIZE));
  const totals =
    totalsOutcome.status === 'ok'
      ? totalsOutcome.value
      : { publisherCount: 0, publishedClaimsMapped: 0, unmappedHostCount: 0 };
  const unmappedHosts = unmappedOutcome.status === 'ok' ? unmappedOutcome.value : [];

  const degradedReason =
    libraryOutcome.status === 'degraded'
      ? libraryOutcome.reason
      : totalsOutcome.status === 'degraded'
        ? totalsOutcome.reason
        : unmappedOutcome.status === 'degraded'
          ? unmappedOutcome.reason
          : undefined;

  const activePublisherFilters: ActiveFilter[] = [
    ...(q
      ? [
          {
            label: `Publisher: "${q}"`,
            removeHref: hrefWith(current, { q: undefined, page: undefined }),
          },
        ]
      : []),
    ...(sort === 'name'
      ? [
          {
            label: 'Sort: Name',
            removeHref: hrefWith(current, { sort: undefined, page: undefined }),
          },
        ]
      : []),
  ];

  return (
    <main className="story-review ds-container ds-page sources-desk" id="main">
      <DeskTitleBar
        eyebrow="Evidence registry"
        title="Source library"
        meta={<AdminBadge>{totals.publisherCount.toLocaleString()} publishers</AdminBadge>}
        description="Find collections suited to your research question, inspect their limits, and trace the publishers behind existing citations."
        actions={
          <a
            className="ds-adm-btn ds-adm-btn--secondary ds-adm-btn--sm"
            href="/admin/citation-health"
          >
            Citation health
          </a>
        }
      />

      <StatGrid label="Source library totals">
        <StatTile label="Publishers" value={totals.publisherCount.toLocaleString()} />
        <StatTile
          label="Published claims mapped"
          value={totals.publishedClaimsMapped.toLocaleString()}
        />
        <StatTile
          label="Unmapped hosts"
          value={totals.unmappedHostCount.toLocaleString()}
          tone={totals.unmappedHostCount > 0 ? 'attention' : 'default'}
          href="#unmapped-hosts"
          hint={
            totals.unmappedHostCount > 0
              ? 'Citation hosts without a publisher row'
              : 'All published hosts mapped'
          }
        />
        {collections.status === 'ok' ? (
          <StatTile
            label="Collections matching"
            value={collections.value.total.toLocaleString()}
            hint="Versioned collection guidance"
          />
        ) : null}
      </StatGrid>

      {degradedReason ? (
        <p className="story-review__alert" role="alert">
          The source library is unavailable because the operational database did not answer, so this
          page shows nothing rather than a partial list. Reload to retry.{' '}
          <span className="ds-mono">{degradedReason}</span>
        </p>
      ) : null}

      {collections.status === 'ok' ? (
        <CollectionGuidance result={collections.value} keep={libraryParams} />
      ) : (
        <Panel title="Collections for research">
          <p className="story-review__alert" role="alert">
            Collection guidance is unavailable. Reload to retry.
          </p>
        </Panel>
      )}

      <Panel
        title="Publishers and citation usage"
        description="These counts describe catalog use. They do not measure evidentiary fitness. Legacy tiers are discovery hints."
        actions={
          <AdminBadge tone={q ? 'accent' : 'default'}>
            {matchCount.toLocaleString()} {matchCount === 1 ? 'publisher' : 'publishers'}
          </AdminBadge>
        }
        flush
      >
        <div className="sources-desk__toolbar-wrap">
          <form
            className="admin-base-controls"
            action={BASE_PATH}
            method="get"
            role="search"
            aria-label="Filter publishers"
          >
            {Object.entries(collectionParams).map(([key, value]) => (
              <input key={key} type="hidden" name={key} value={value} />
            ))}
            <label className="admin-base-controls__search">
              <span className="ds-visually-hidden">Search publishers</span>
              <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14">
                <circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <path
                  d="m10.5 10.5 3 3"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
              <input
                type="search"
                name="q"
                defaultValue={q ?? ''}
                placeholder="Filter by publisher name..."
              />
            </label>
            <label className="admin-base-controls__field">
              <span>Sort by</span>
              <select name="sort" defaultValue={sort} aria-label="Sort publishers">
                <option value="entities">Published entities</option>
                <option value="name">Name (A to Z)</option>
              </select>
            </label>
            <button type="submit" className="admin-base-controls__apply">
              Apply
            </button>
            {q ? (
              <a
                className="sources-desk__clear-link"
                href={hrefWith(current, { q: undefined, page: undefined })}
              >
                Clear filter
              </a>
            ) : null}
            <p className="admin-base-controls__summary">{matchCount.toLocaleString()} matching</p>
          </form>
          <ActiveFilters
            filters={activePublisherFilters}
            clearHref={hrefWith(current, { q: undefined, sort: undefined, page: undefined })}
          />
        </div>

        <SourceLibraryTable
          rows={rows}
          sort={sort}
          sortHrefs={{
            entities: hrefWith(current, { sort: undefined, page: undefined }),
            name: hrefWith(current, { sort: 'name', page: undefined }),
          }}
        />
        {matchCount > 0 ? (
          <div className="sources-desk__pagination">
            <Pagination
              page={Math.min(requestedPage, pageCount)}
              pageCount={pageCount}
              pageSize={PAGE_SIZE}
              total={matchCount}
              itemLabel="publishers"
              hrefForPage={(page) =>
                hrefWith(current, { page: page > 1 ? String(page) : undefined })
              }
            />
          </div>
        ) : null}
      </Panel>

      <UnmappedHostsSection rows={unmappedHosts} />
    </main>
  );
}
