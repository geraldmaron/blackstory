/**
 * The source library table body, split out from `page.tsx` so it can be rendered in a test
 * with realistic rows and no Postgres connection.
 */
import React from 'react';
import Link from 'next/link';
import { AdminBadge, type AdminBadgeTone } from '@repo/ui/admin';
import type { SourceLibraryListItem } from '../../../admin/sources/sources-store';
import { formatPublisherKind, formatTier } from './source-library-labels';

// Defensive: apps/web SSR tests may classic-transform this file's TSX source.
void React;

function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function tierTone(tier: SourceLibraryListItem['tier']): AdminBadgeTone {
  if (tier === 'tier1') return 'accent';
  if (tier === 'tier2') return 'default';
  return 'muted';
}

function profileStatusBadge(row: SourceLibraryListItem): {
  readonly label: string;
  readonly tone: AdminBadgeTone;
} {
  if (row.profileReviewStatus === 'needs_recheck') {
    return { label: 'Needs recheck', tone: 'warning' };
  }
  if (row.profileReviewStatus === 'unreviewed') {
    return { label: 'Unreviewed', tone: 'muted' };
  }
  if (row.profileReviewedAt) {
    return { label: `Reviewed ${formatWhen(row.profileReviewedAt)}`, tone: 'success' };
  }
  return { label: 'No profile', tone: 'muted' };
}

function barWidthPercent(count: number, max: number): number {
  if (count <= 0 || max <= 0) return 0;
  return Math.max(4, Math.min(100, Math.round((count / max) * 100)));
}

export type SourceLibrarySortHrefs = {
  readonly entities: string;
  readonly name: string;
};

export function SourceLibraryTable({
  rows,
  sort,
  sortHrefs,
}: {
  readonly rows: readonly SourceLibraryListItem[];
  readonly sort: 'entities' | 'name';
  readonly sortHrefs: SourceLibrarySortHrefs;
}) {
  if (rows.length === 0) {
    return <p className="sources-desk__empty">No publishers matched.</p>;
  }

  const maxEntities = rows.reduce((max, row) => Math.max(max, row.publishedEntities), 0);

  return (
    <div className="sources-desk__table-wrap">
      <table className="sources-desk__table">
        <caption className="ds-visually-hidden">
          Source library publishers with kind, tier, and published counts
        </caption>
        <thead>
          <tr>
            <th scope="col">
              <a href={sortHrefs.name} aria-current={sort === 'name' ? 'true' : undefined}>
                Name {sort === 'name' ? <span aria-hidden="true">↑</span> : null}
              </a>
            </th>
            <th scope="col">Kind</th>
            <th scope="col">Legacy discovery tier</th>
            <th scope="col" className="sources-desk__num">
              <a href={sortHrefs.entities} aria-current={sort === 'entities' ? 'true' : undefined}>
                Published entities {sort === 'entities' ? <span aria-hidden="true">↓</span> : null}
              </a>
            </th>
            <th scope="col" className="sources-desk__num">
              Published claims
            </th>
            <th scope="col" className="sources-desk__num">
              Canonical entities
            </th>
            <th scope="col">Profile</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const status = profileStatusBadge(row);
            const width = barWidthPercent(row.publishedEntities, maxEntities);
            return (
              <tr key={row.organizationId}>
                <td>
                  <Link
                    href={`/admin/sources/${encodeURIComponent(row.organizationId)}`}
                    className="story-review__row-title"
                  >
                    {row.name}
                  </Link>
                  <p className="story-review__row-meta ds-mono">{row.organizationId}</p>
                </td>
                <td>{formatPublisherKind(row.publisherKind)}</td>
                <td>
                  <AdminBadge tone={tierTone(row.tier)}>{formatTier(row.tier)}</AdminBadge>
                </td>
                <td className="sources-desk__num ds-mono">
                  <span className="sources-desk__reach">
                    <span className="sources-desk__bar-track" aria-hidden="true">
                      <span className="sources-desk__bar-fill" style={{ width: `${width}%` }} />
                    </span>
                    <span>{row.publishedEntities.toLocaleString()}</span>
                  </span>
                </td>
                <td className="sources-desk__num ds-mono">
                  {row.publishedClaims.toLocaleString()}
                </td>
                <td className="sources-desk__num ds-mono">
                  {row.canonicalEntities.toLocaleString()}
                </td>
                <td>
                  <AdminBadge tone={status.tone}>{status.label}</AdminBadge>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
