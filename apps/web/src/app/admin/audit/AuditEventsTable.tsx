'use client';
/**
 * Audit events table with semantic category/actor badges and crisp monospace timestamp/actor alignment.
 */
import Link from 'next/link';
import { DataTable, type DataTableColumn } from '@repo/ui';
import { AdminBadge } from '@repo/ui/admin';
import { formatWhen } from '../../../admin/lib/format-when';
import type { AuditEventListItem } from '../../../admin/ops/audit-store';
import { auditActorTypeTone, auditCategoryTone, formatAuditLabel } from './audit-badges';

/** A 36-character account id is noise in a row; the full value stays in the tooltip. */
function shorten(id: string): string {
  return id.length > 14 ? `${id.slice(0, 8)}…` : id;
}

export function AuditEventsTable({
  rows,
  sortHref,
  sortDirection,
  resetHref,
}: {
  readonly rows: readonly AuditEventListItem[];
  readonly sortHref: string;
  readonly sortDirection: 'asc' | 'desc';
  readonly resetHref: string;
}) {
  const columns: readonly DataTableColumn<AuditEventListItem>[] = [
    {
      id: 'when',
      header: 'When',
      sortHref,
      sortDirection,
      width: '11rem',
      cell: (row) => (
        <span className="ds-mono audit__time" title={row.occurredAt}>
          {formatWhen(row.occurredAt)}
        </span>
      ),
    },
    {
      id: 'action',
      header: 'Action & Category',
      cell: (row) => (
        <div className="audit__action-cell">
          <span className="story-review__row-title">{row.action}</span>
          <div className="audit__action-badges">
            <AdminBadge tone={auditCategoryTone(row.category)}>
              {formatAuditLabel(row.category)}
            </AdminBadge>
            {row.releaseId ? (
              <AdminBadge tone="muted" title={`Release ${row.releaseId}`}>
                rel:{shorten(row.releaseId)}
              </AdminBadge>
            ) : null}
          </div>
        </div>
      ),
    },
    {
      id: 'actor',
      header: 'Actor',
      width: '12rem',
      cell: (row) => (
        <div className="audit__actor-cell" title={row.actorId}>
          <span className="ds-mono audit__actor-id">
            {row.actorDisplayName ?? shorten(row.actorId)}
          </span>
          <AdminBadge tone={auditActorTypeTone(row.actorType)}>
            {formatAuditLabel(row.actorType)}
          </AdminBadge>
        </div>
      ),
    },
    {
      id: 'subject',
      header: 'Subject',
      secondary: true,
      cell: (row) => (
        <div className="ds-mono audit__subject-cell">
          <span>
            {row.subjectType}/{row.subjectId === '—' ? 'n/a' : row.subjectId}
          </span>
          {row.entityId ? (
            <Link
              className="audit__subject-link"
              href={`/admin/catalog/${encodeURIComponent(row.entityId)}`}
            >
              entity:{row.entityId}
            </Link>
          ) : null}
        </div>
      ),
    },
    {
      id: 'reason',
      header: 'Reason',
      cell: (row) => <span className="ds-sans audit__reason">{row.reason}</span>,
    },
  ];

  return (
    <DataTable
      caption="Audit events with timestamp, category, action, actor, subject, and operator reason"
      rows={rows}
      columns={columns}
      rowKey={(row) => row.id}
      virtualizeAbove={Infinity}
      emptyState={
        <p className="ds-sans">
          No audit events match this view. <a href={resetHref}>Clear filters</a>.
        </p>
      }
    />
  );
}
