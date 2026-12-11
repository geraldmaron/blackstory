'use client';

/**
 * The publisher table: search by name/domain, filter by surface and kind with chips, sort by any
 * column from its header, and read the long tail a page at a time.
 */
import React, { useMemo, useState } from 'react';
import { Button, Chip } from '@repo/ui';
import {
  SOURCE_KIND_LABELS,
  SOURCE_KINDS,
  SOURCE_SURFACES,
  SOURCE_SURFACE_LABELS,
  type SourceKind,
  type SourceRow,
  type SourceSurface,
} from './source-library';

void React;

type SortKey = 'key' | 'kind' | 'records';
type Sort = { readonly key: SortKey; readonly direction: 'ascending' | 'descending' };

const PAGE = 50;

/** A break opportunity after each dot or slash, so a domain wraps at its punctuation first. */
function breakable(label: string) {
  return label.split(/(?<=[./])/).map((part, index) => (
    <React.Fragment key={index}>
      {index > 0 ? <wbr /> : null}
      {part}
    </React.Fragment>
  ));
}

const COLUMNS: readonly {
  readonly key: SortKey;
  readonly label: string;
  readonly first: Sort['direction'];
}[] = [
  { key: 'key', label: 'Publisher', first: 'ascending' },
  { key: 'kind', label: 'Kind', first: 'ascending' },
  { key: 'records', label: 'Cited entries', first: 'descending' },
];

function compare(a: SourceRow, b: SourceRow, sort: Sort): number {
  const sign = sort.direction === 'ascending' ? 1 : -1;
  if (sort.key === 'records') return sign * (a.records - b.records) || a.key.localeCompare(b.key);
  if (sort.key === 'kind') {
    return (
      sign * SOURCE_KIND_LABELS[a.kind].localeCompare(SOURCE_KIND_LABELS[b.kind]) ||
      b.records - a.records
    );
  }
  return sign * a.label.localeCompare(b.label);
}

function SortGlyph({ direction }: { readonly direction: Sort['direction'] | undefined }) {
  return (
    <svg className="ds-sources-table__sort" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d={
          direction === 'ascending'
            ? 'M3 7.5 6 4.5l3 3'
            : direction === 'descending'
              ? 'M3 4.5 6 7.5l3-3'
              : 'M3.5 4.5 6 2l2.5 2.5M3.5 7.5 6 10l2.5-2.5'
        }
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The kind filters as ruled tabs (sources.css), the current one underlined. */
const kindClass = (current: boolean) =>
  current ? 'ds-sources-table__kind ds-sources-table__kind--current' : 'ds-sources-table__kind';

export function SourcesTable({ rows }: { readonly rows: readonly SourceRow[] }) {
  const [kind, setKind] = useState<SourceKind | 'all'>('all');
  const [surface, setSurface] = useState<SourceSurface | 'all'>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>({ key: 'records', direction: 'descending' });
  const [shown, setShown] = useState(PAGE);

  const surfaceCounts = useMemo(() => {
    const counts = new Map<SourceSurface, number>();
    for (const row of rows) {
      for (const s of row.surfaces ?? []) counts.set(s, (counts.get(s) ?? 0) + 1);
    }
    return counts;
  }, [rows]);

  const kindCounts = useMemo(() => {
    const counts = new Map<SourceKind, number>();
    for (const row of rows) {
      if (surface !== 'all' && !(row.surfaces ?? []).includes(surface)) continue;
      counts.set(row.kind, (counts.get(row.kind) ?? 0) + 1);
    }
    return counts;
  }, [rows, surface]);

  const normalizedQuery = query.trim().toLowerCase();

  const visible = useMemo(
    () =>
      rows
        .filter((row) => {
          if (kind !== 'all' && row.kind !== kind) return false;
          if (surface !== 'all' && !(row.surfaces ?? []).includes(surface)) return false;
          if (
            normalizedQuery &&
            !row.label.toLowerCase().includes(normalizedQuery) &&
            !row.key.toLowerCase().includes(normalizedQuery)
          ) {
            return false;
          }
          return true;
        })
        .sort((a, b) => compare(a, b, sort)),
    [rows, kind, surface, normalizedQuery, sort],
  );
  const max = rows.reduce((top, row) => Math.max(top, row.records), 1);
  const page = visible.slice(0, shown);

  function chooseKind(next: SourceKind | 'all') {
    setKind(next);
    setShown(PAGE);
  }

  function chooseSurface(next: SourceSurface | 'all') {
    setSurface(next);
    setShown(PAGE);
  }

  function sortBy(key: SortKey) {
    const column = COLUMNS.find((entry) => entry.key === key)!;
    setSort((current) =>
      current.key === key
        ? { key, direction: current.direction === 'ascending' ? 'descending' : 'ascending' }
        : { key, direction: column.first },
    );
  }

  return (
    <div className="ds-sources-table">
      <div className="ds-sources-table__search-row">
        <label htmlFor="ds-sources-search" className="ds-sources-table__search-label">
          Search publishers
        </label>
        <input
          id="ds-sources-search"
          type="search"
          className="ds-sources-table__search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setShown(PAGE);
          }}
          placeholder="Filter by agency, institution, or domain..."
        />
      </div>

      {surfaceCounts.size > 0 ? (
        <div
          className="ds-sources-table__surfaces"
          role="group"
          aria-label="Filter publishers by BlackStory surface"
        >
          <Chip
            selected={surface === 'all'}
            className={kindClass(surface === 'all')}
            onClick={() => chooseSurface('all')}
          >
            All surfaces
          </Chip>
          {SOURCE_SURFACES.filter((entry) => surfaceCounts.has(entry)).map((entry) => (
            <Chip
              key={entry}
              selected={surface === entry}
              className={kindClass(surface === entry)}
              onClick={() => chooseSurface(entry)}
            >
              {SOURCE_SURFACE_LABELS[entry]}{' '}
              <span className="ds-sources-table__kind-n">
                {surfaceCounts.get(entry)!.toLocaleString('en-US')}
              </span>
            </Chip>
          ))}
        </div>
      ) : null}

      <div
        className="ds-sources-table__kinds"
        role="group"
        aria-label="Show publishers of one kind"
      >
        <Chip
          selected={kind === 'all'}
          className={kindClass(kind === 'all')}
          onClick={() => chooseKind('all')}
        >
          All kinds
        </Chip>
        {SOURCE_KINDS.filter((entry) => kindCounts.has(entry)).map((entry) => (
          <Chip
            key={entry}
            selected={kind === entry}
            className={kindClass(kind === entry)}
            onClick={() => chooseKind(entry)}
          >
            {SOURCE_KIND_LABELS[entry]}{' '}
            <span className="ds-sources-table__kind-n">
              {kindCounts.get(entry)!.toLocaleString('en-US')}
            </span>
          </Chip>
        ))}
      </div>

      <table className="ds-sources-table__table">
        <caption className="ds-visually-hidden" aria-live="polite">
          Publishers cited across BlackStory, {page.length.toLocaleString('en-US')} of{' '}
          {visible.length.toLocaleString('en-US')} shown
          {kind === 'all' ? '' : ` of kind ${SOURCE_KIND_LABELS[kind]}`}, sorted by{' '}
          {COLUMNS.find((entry) => entry.key === sort.key)!.label.toLowerCase()}, {sort.direction}.
        </caption>
        <thead>
          <tr>
            {COLUMNS.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={`ds-sources-table__th ds-sources-table__th--${column.key}`}
                aria-sort={sort.key === column.key ? sort.direction : 'none'}
              >
                <button type="button" onClick={() => sortBy(column.key)}>
                  <span>{column.label}</span>
                  <SortGlyph direction={sort.key === column.key ? sort.direction : undefined} />
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {page.map((row) => (
            <tr key={row.key}>
              <th scope="row" className="ds-sources-table__name">
                <span className="ds-sources-table__title-line">
                  {row.href ? (
                    <a href={row.href} rel="noopener noreferrer">
                      {breakable(row.label)}
                    </a>
                  ) : (
                    breakable(row.label)
                  )}
                  {row.kind === 'reference' ? (
                    <span className="ds-sources-table__ref-note">Reference only</span>
                  ) : null}
                </span>
                {row.surfaces && row.surfaces.length > 0 ? (
                  <span className="ds-sources-table__surface-list">
                    {row.surfaces.map((s) => (
                      <span key={s} className="ds-sources-table__surface-tag">
                        {SOURCE_SURFACE_LABELS[s]}
                      </span>
                    ))}
                  </span>
                ) : null}
                <span className="ds-sources-table__kind-inline">
                  {SOURCE_KIND_LABELS[row.kind]}
                </span>
              </th>
              <td className="ds-sources-table__kind">{SOURCE_KIND_LABELS[row.kind]}</td>
              <td>
                <span className="ds-sources-table__count">
                  <span className="ds-sources-table__n">{row.records.toLocaleString('en-US')}</span>
                  <span className="ds-sources-table__bar" aria-hidden="true">
                    <span style={{ width: `${Math.max(2, (row.records / max) * 100)}%` }} />
                  </span>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* The total is the page dek's and each kind chip's; the foot only says how many more. */}
      {visible.length > shown ? (
        <div className="ds-sources-table__foot">
          <Button variant="secondary" onClick={() => setShown((count) => count + PAGE * 2)}>
            Show {Math.min(PAGE * 2, visible.length - shown).toLocaleString('en-US')} more
          </Button>
        </div>
      ) : null}
    </div>
  );
}
