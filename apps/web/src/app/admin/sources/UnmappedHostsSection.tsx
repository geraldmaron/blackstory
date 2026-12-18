/**
 * "Hosts not tied to a publisher": citation hosts with published reach but no
 * `source_library` row of their own. Split out for the same reason as `SourceLibraryTable`:
 * it renders with plain rows in a test, no Postgres involved.
 */
import React from 'react';
import { AdminBadge } from '@repo/ui/admin';
import { Panel } from '../../../admin/design-system/ui';
import type { UnmappedHostItem } from '../../../admin/sources/sources-store';

// Defensive: apps/web SSR tests may classic-transform this file's TSX source.
void React;

function barWidthPercent(count: number, max: number): number {
  if (count <= 0 || max <= 0) return 0;
  return Math.max(4, Math.min(100, Math.round((count / max) * 100)));
}

export function UnmappedHostsSection({ rows }: { readonly rows: readonly UnmappedHostItem[] }) {
  const maxEntities = rows.reduce((max, row) => Math.max(max, row.publishedEntities), 0);

  return (
    <div id="unmapped-hosts">
      <Panel
        title="Hosts not tied to a publisher"
        description="Citation hosts published without a matching source-library organization. Map these to a publisher, or record that none applies."
        actions={
          <AdminBadge tone={rows.length > 0 ? 'warning' : 'success'}>
            {rows.length > 0 ? `${rows.length.toLocaleString()} unmapped` : 'All mapped'}
          </AdminBadge>
        }
        flush
      >
        {rows.length === 0 ? (
          <p className="sources-desk__empty">Every published citation host maps to a publisher.</p>
        ) : (
          <div className="sources-desk__table-wrap">
            <table className="sources-desk__table">
              <caption className="ds-visually-hidden">
                Unmapped citation hosts with published entity and claim counts
              </caption>
              <thead>
                <tr>
                  <th scope="col">Host</th>
                  <th scope="col" className="sources-desk__num">
                    Published entities
                  </th>
                  <th scope="col" className="sources-desk__num">
                    Published claims
                  </th>
                  <th scope="col">Sample citation</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const width = barWidthPercent(row.publishedEntities, maxEntities);
                  return (
                    <tr key={row.host}>
                      <td className="ds-mono">{row.host}</td>
                      <td className="sources-desk__num ds-mono">
                        <span className="sources-desk__reach">
                          <span className="sources-desk__bar-track" aria-hidden="true">
                            <span
                              className="sources-desk__bar-fill sources-desk__bar-fill--warning"
                              style={{ width: `${width}%` }}
                            />
                          </span>
                          <span>{row.publishedEntities.toLocaleString()}</span>
                        </span>
                      </td>
                      <td className="sources-desk__num ds-mono">
                        {row.publishedClaims.toLocaleString()}
                      </td>
                      <td>
                        {row.sampleHref ? (
                          <a href={row.sampleHref} rel="noopener noreferrer" target="_blank">
                            Sample
                            <span className="ds-visually-hidden">
                              {' '}
                              citation from {row.host} (opens in a new tab)
                            </span>
                          </a>
                        ) : (
                          <span className="ds-mono">None</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="story-review__queue-foot ds-mono">
              {rows.length.toLocaleString()} unmapped hosts shown
            </p>
          </div>
        )}
      </Panel>
    </div>
  );
}
