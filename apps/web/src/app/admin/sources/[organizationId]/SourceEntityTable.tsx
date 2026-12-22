/**
 * The paginated entity list on a source-library detail page, split out so it can be rendered
 * in a test with realistic rows and no Postgres connection. Links go to the public record page
 * through `/entity/{id}`, the universal address that 308s to the record's real family (place,
 * invention, or the entity room itself); see `app/entity/[id]/page.tsx`.
 */
import React from 'react';
import Link from 'next/link';
import { AdminBadge } from '@repo/ui/admin';
import type { SourceEntityListItem } from '../../../../admin/sources/sources-store';

// Defensive: apps/web SSR tests may classic-transform this file's TSX source.
void React;

export function SourceEntityTable({ rows }: { readonly rows: readonly SourceEntityListItem[] }) {
  if (rows.length === 0) {
    return <p className="sources-desk__empty">No published entities cite this publisher.</p>;
  }

  return (
    <div className="sources-desk__table-wrap">
      <table className="sources-desk__table">
        <caption className="ds-visually-hidden">
          Published entities citing this publisher, with claim count and a sample citation
        </caption>
        <thead>
          <tr>
            <th scope="col">Entity</th>
            <th scope="col">Kind</th>
            <th scope="col" className="sources-desk__num">
              Claims
            </th>
            <th scope="col">Sample citation</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.entityId}>
              <td>
                <Link
                  href={`/entity/${encodeURIComponent(row.entityId)}`}
                  className="story-review__row-title"
                >
                  {row.entityDisplayName}
                </Link>
                <p className="story-review__row-meta ds-mono">{row.entityId}</p>
              </td>
              <td>
                <AdminBadge tone="muted">{row.entityKind.replaceAll('_', ' ')}</AdminBadge>
              </td>
              <td className="sources-desk__num ds-mono">{row.claimCount.toLocaleString()}</td>
              <td>
                {row.sampleCitationHref ? (
                  <a href={row.sampleCitationHref} rel="noopener noreferrer" target="_blank">
                    Sample
                  </a>
                ) : (
                  <span className="ds-mono">-</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
