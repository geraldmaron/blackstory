'use client';
/** Graylist entries table with semantic disposition/status pills and proportional flat-matte score bars. */
import { DataTable, type DataTableColumn } from '@repo/ui';
import { AdminBadge, type AdminBadgeTone } from '@repo/ui/admin';
import { formatWhen } from '../../../admin/lib/format-when';
import type { GraylistSortKey } from '../../../admin/ops/graylist-query';
import type { GraylistListItem } from '../../../admin/ops/graylist-store';
import { formatGraylistDisposition, formatGraylistStatus } from './graylist-labels';

function statusTone(status: string): AdminBadgeTone {
  switch (status) {
    case 'parked':
      return 'warning';
    case 'promoted':
      return 'success';
    case 'archived':
      return 'muted';
    default:
      return 'default';
  }
}

function dispositionTone(disposition: string): AdminBadgeTone {
  switch (disposition) {
    case 'weak_signal_uncorroborated':
    case 'awaiting_corroboration':
      return 'warning';
    case 'negative_only_signal':
      return 'danger';
    case 'duplicate_of_included':
      return 'default';
    case 'below_threshold':
    default:
      return 'muted';
  }
}

function scorePercent(score: number): number {
  if (!Number.isFinite(score)) return 0;
  // Scores may be 0..1 or 0..100; normalize cleanly to 0..100%.
  const pct = score <= 1 ? score * 100 : score;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

export function GraylistEntriesTable({
  rows,
  sortKey,
  sortDirection,
  sortHrefs,
  resetHref,
}: {
  readonly rows: readonly GraylistListItem[];
  readonly sortKey: GraylistSortKey;
  readonly sortDirection: 'asc' | 'desc';
  readonly sortHrefs: Readonly<Record<GraylistSortKey, string>>;
  readonly resetHref: string;
}) {
  const sorted = (key: GraylistSortKey) => ({
    sortHref: sortHrefs[key],
    ...(sortKey === key ? { sortDirection } : {}),
  });

  const columns: readonly DataTableColumn<GraylistListItem>[] = [
    {
      id: 'candidate',
      header: 'Candidate',
      cell: (row) => (
        <>
          <span className="story-review__row-title">{row.candidateId}</span>
          <div className="graylist__candidate-meta">
            <span className="story-review__row-meta ds-mono" title={row.id}>
              {row.id.slice(0, 8)}
            </span>
            {row.adapterId ? <AdminBadge tone="muted">{row.adapterId}</AdminBadge> : null}
          </div>
          {row.reason ? <p className="graylist__reason">{row.reason}</p> : null}
        </>
      ),
    },
    {
      id: 'disposition',
      header: 'Signal',
      secondary: true,
      cell: (row) => (
        <AdminBadge tone={dispositionTone(row.disposition)}>
          {formatGraylistDisposition(row.disposition).replaceAll(' — ', ': ')}
        </AdminBadge>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      cell: (row) => (
        <AdminBadge tone={statusTone(row.status)}>{formatGraylistStatus(row.status)}</AdminBadge>
      ),
    },
    {
      id: 'score',
      header: 'Score',
      align: 'end',
      width: '7.5rem',
      ...sorted('score'),
      cell: (row) => {
        const pct = scorePercent(row.compositeScore);
        return (
          <div
            className="graylist__score"
            title={`Composite score ${row.compositeScore.toFixed(2)}`}
          >
            <span className="ds-mono graylist__score-num">{row.compositeScore.toFixed(2)}</span>
            <div className="graylist__bar-track" aria-hidden="true">
              <div className="graylist__bar-fill" style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      },
    },
    {
      id: 'parked',
      header: 'Parked',
      align: 'end',
      ...sorted('parked'),
      width: '10.5rem',
      cell: (row) => <span className="ds-mono graylist__date">{formatWhen(row.parkedAt)}</span>,
    },
  ];

  return (
    <DataTable
      caption="Graylist candidates with signal disposition, status, composite score, and parked time"
      rows={rows}
      columns={columns}
      rowKey={(row) => row.id}
      virtualizeAbove={Infinity}
      emptyState={
        <p className="ds-sans">
          No graylist entries match this view. <a href={resetHref}>Show the parked queue</a>.
        </p>
      }
    />
  );
}
