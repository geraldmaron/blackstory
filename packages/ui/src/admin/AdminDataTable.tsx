'use client';

import React, { useState, type ReactNode } from 'react';
import {
  createSortedRowModel,
  flexRender,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  useTable,
  type ColumnDef,
  type RowData,
  type SortingState,
} from '@tanstack/react-table';
import { cx } from '../utils/cx.js';

void React;

const adminTableFeatures = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns,
});
export type AdminTableFeatures = typeof adminTableFeatures;
export type AdminTableColumnDef<T extends RowData> = ColumnDef<AdminTableFeatures, T, unknown>;

export type AdminDataTableProps<T extends RowData> = {
  readonly data: readonly T[];
  readonly columns: AdminTableColumnDef<T>[];
  readonly caption?: string;
  readonly emptyMessage?: ReactNode;
  readonly initialSorting?: SortingState;
  readonly onRowClick?: (row: T) => void;
  readonly getRowId?: (row: T, index: number) => string;
  readonly className?: string;
};

export function AdminDataTable<T extends RowData>({
  data,
  columns,
  caption,
  emptyMessage = 'No records match.',
  initialSorting = [],
  onRowClick,
  getRowId,
  className,
}: AdminDataTableProps<T>) {
  const [sorting, setSorting] = useState<SortingState>(initialSorting);
  const table = useTable<AdminTableFeatures, T>({
    features: adminTableFeatures,
    data: data as T[],
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    ...(getRowId ? { getRowId } : {}),
  });

  const rows = table.getRowModel().rows;

  return (
    <div className={cx('ds-adm-table-wrap', className)}>
      <table className="ds-adm-table">
        {caption ? <caption className="ds-visually-hidden">{caption}</caption> : null}
        <thead>
          {table.getHeaderGroups().map((headerGroup) => (
            <tr key={headerGroup.id}>
              {headerGroup.headers.map((header) => {
                const canSort = header.column.getCanSort();
                const sorted = header.column.getIsSorted();
                return (
                  <th
                    key={header.id}
                    scope="col"
                    aria-sort={
                      sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined
                    }
                  >
                    {header.isPlaceholder ? null : canSort ? (
                      <button
                        type="button"
                        className="ds-adm-table__sort"
                        onClick={header.column.getToggleSortingHandler()}
                      >
                        <span>
                          {flexRender(header.column.columnDef.header, header.getContext())}
                        </span>
                        <span className="ds-adm-table__sort-dir" aria-hidden="true">
                          {sorted === 'asc' ? '↑' : sorted === 'desc' ? '↓' : '↕'}
                        </span>
                      </button>
                    ) : (
                      flexRender(header.column.columnDef.header, header.getContext())
                    )}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="ds-adm-table__empty">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr
                key={row.id}
                className={onRowClick ? 'ds-adm-table__row--interactive' : undefined}
                onClick={onRowClick ? () => onRowClick(row.original) : undefined}
              >
                {row.getAllCells().map((cell) => (
                  <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
