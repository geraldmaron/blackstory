'use client';
/** Submissions on the shared operator table; sortable headers are plain links. */
import { DataTable, type DataTableColumn } from '@repo/ui';
import { AdminBadge } from '@repo/ui/admin';
import { formatWhen } from '../../../admin/lib/format-when';
import type {
  SubmissionListItem,
  SubmissionSortKey,
} from '../../../admin/lib/postgres-submissions';
import {
  formatWaitAge,
  submissionKindTone,
  submissionStatusTone,
  submissionWaitTone,
} from './submission-badges';

function titleCase(value: string): string {
  return value.replace(/_/g, ' ').replace(/^./, (character) => character.toUpperCase());
}

export function SubmissionsTable({
  rows,
  basePath,
  sortKey,
  sortDirection,
  sortHrefs,
  emptyHint,
}: {
  readonly rows: readonly SubmissionListItem[];
  readonly basePath: string;
  readonly sortKey: SubmissionSortKey;
  readonly sortDirection: 'asc' | 'desc';
  readonly sortHrefs: Readonly<Record<SubmissionSortKey, string>>;
  readonly emptyHint: string;
}) {
  const now = new Date();
  const sorted = (key: SubmissionSortKey) => ({
    sortHref: sortHrefs[key],
    ...(sortKey === key ? { sortDirection } : {}),
  });
  const columns: readonly DataTableColumn<SubmissionListItem>[] = [
    {
      id: 'submission',
      header: 'Submission',
      cell: (row) => (
        <>
          <a className="story-review__row-title" href={`${basePath}/${row.id}`}>
            {row.title}
          </a>
          <p className="story-review__row-meta ds-mono" title={`${row.id} ${row.sourceUrl ?? ''}`}>
            {row.id.slice(0, 8)}
            {row.sourceUrl ? ` · ${row.sourceUrl.replace(/^https?:\/\//, '')}` : ''}
          </p>
        </>
      ),
    },
    {
      id: 'kind',
      header: 'Kind',
      secondary: true,
      ...sorted('kind'),
      cell: (row) => (
        <AdminBadge tone={submissionKindTone(row.kind)}>
          {row.kind ? titleCase(row.kind) : 'Unspecified'}
        </AdminBadge>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      ...sorted('status'),
      cell: (row) => (
        <AdminBadge tone={submissionStatusTone(row.status)}>{titleCase(row.status)}</AdminBadge>
      ),
    },
    {
      id: 'created',
      header: 'Submitted',
      align: 'end',
      width: '12rem',
      ...sorted('created'),
      cell: (row) => (
        <span className="submissions__date-cell">
          <span className="ds-mono submissions__date">{formatWhen(row.createdAt)}</span>
          {row.status === 'quarantined' ? (
            <AdminBadge tone={submissionWaitTone(row.createdAt, now)}>
              Waiting {formatWaitAge(row.createdAt, now)}
            </AdminBadge>
          ) : null}
        </span>
      ),
    },
  ];
  return (
    <DataTable
      caption="Submissions with status, kind, source, and intake time"
      rows={rows}
      columns={columns}
      rowKey={(row) => row.id}
      rowHref={(row) => `${basePath}/${row.id}`}
      virtualizeAbove={Infinity}
      emptyState={<p className="ds-sans">No submissions match this view. {emptyHint}</p>}
    />
  );
}
