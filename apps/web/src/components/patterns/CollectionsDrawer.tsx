/**
 * Collections drawer — the saved list, z 90.
 *
 * Export is a first-class action here, not an afterthought. A reader who has assembled twelve
 * records has done research, and research that cannot leave the page is a demo
 * (design-direction-v9-atlas.md §7).
 *
 * `Copy as GeoJSON` reports how many saved records had no publishable point, because silently
 * exporting eleven of twelve would misrepresent the reader's own list.
 */
'use client';

import React, { useCallback, useEffect, useRef } from 'react';
import Link from 'next/link';
import { cx } from '@repo/ui';
import { useFocusTrap } from '../../lib/keyboard/use-focus-trap';
import {
  toGeoJson,
  unmappableCount,
  type SavedCollection,
  type SavedRecord,
} from '../../lib/collections/store';
import { KindGlyph } from '../map-experience/KindGlyph';
import './collections-drawer.css';

void React;

export type CitationStyle = 'MLA' | 'APA' | 'Chicago';

export type CollectionsDrawerProps = {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly collection: SavedCollection;
  readonly onOpenRecord?: (record: SavedRecord) => void;
  readonly onRemove?: (id: string) => void;
  readonly onClear?: () => void;
  /** Both copy actions hand the text back so the caller owns the clipboard and the toast. */
  readonly onCopyCitations?: (text: string, style: CitationStyle) => void;
  readonly onCopyGeoJson?: (text: string, unmappable: number) => void;
  /** One citation per saved record, in list order. Built by the caller with the accessed date. */
  readonly citations?: readonly string[];
  /** Selected citation format for bibliography export (defaults to MLA). */
  readonly citationStyle?: CitationStyle;
  readonly onChangeCitationStyle?: (style: CitationStyle) => void;
  /** Number of records just cleared that can be restored inside the modal dialog. */
  readonly undoClearedCount?: number;
  readonly onUndoClear?: () => void;
  readonly className?: string;
};

export function CollectionsDrawer({
  open,
  onClose,
  collection,
  onOpenRecord,
  onRemove,
  onClear,
  onCopyCitations,
  onCopyGeoJson,
  citations,
  citationStyle = 'MLA',
  onChangeCitationStyle,
  undoClearedCount = 0,
  onUndoClear,
  className,
}: CollectionsDrawerProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const undoBtnRef = useRef<HTMLButtonElement | null>(null);
  const restoreTo = useRef<HTMLElement | null>(null);
  const pendingFocusAfterRemove = useRef<number | null>(null);
  const pendingFocusUndo = useRef(false);
  useFocusTrap(dialogRef, open, { overlayRef });

  const close = useCallback(() => onClose(), [onClose]);

  /**
   * Callers pass `onClose` as an inline arrow, so `close` is a new function every render. Keeping
   * it in the effect's dependency list made the effect re-run on every render — re-capturing
   * `restoreTo` from whatever was focused *inside* the open drawer, and pulling focus back to the
   * dialog container mid-interaction. The listener therefore reads the callback through a ref and
   * the effect depends on `open` alone, so open and close are the only two things that move focus.
   */
  const closeRef = useRef(close);
  closeRef.current = close;

  useEffect(() => {
    if (!open) return;
    restoreTo.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Esc') {
        event.preventDefault();
        closeRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      // Restored in cleanup, not in the click handler: at click time the drawer is still mounted
      // and React unmounts it immediately after, which drops focus to <body> and undoes the move.
      // If a Suspense header swap replaced the captured button, fall back to the live header trigger.
      const target = restoreTo.current?.isConnected
        ? restoreTo.current
        : document.querySelector<HTMLElement>('button[aria-label^="Saved records"]');
      target?.focus();
      restoreTo.current = null;
    };
  }, [open]);

  // Keep keyboard focus inside the drawer after removing a row or clearing the list.
  useEffect(() => {
    if (!open) return;
    if (pendingFocusUndo.current) {
      pendingFocusUndo.current = false;
      (undoBtnRef.current ?? closeBtnRef.current)?.focus();
      return;
    }
    if (pendingFocusAfterRemove.current !== null) {
      const requested = pendingFocusAfterRemove.current;
      pendingFocusAfterRemove.current = null;
      const buttons = dialogRef.current?.querySelectorAll<HTMLButtonElement>('.ds-saved__remove');
      if (buttons && buttons.length > 0) {
        const nextIndex = Math.min(requested, buttons.length - 1);
        buttons[nextIndex]?.focus();
      } else {
        closeBtnRef.current?.focus();
      }
    }
  }, [open, collection.records.length, undoClearedCount]);

  if (!open) return null;

  const count = collection.records.length;
  const unmappable = unmappableCount(collection);

  return (
    <div className={cx('ds-saved', className)} ref={overlayRef}>
      <button type="button" className="ds-saved__scrim" aria-label="Close saved" onClick={close} />
      <div
        className="ds-saved__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ds-saved-title"
        tabIndex={-1}
        ref={dialogRef}
      >
        <header className="ds-saved__head">
          <h2 className="ds-saved__title" id="ds-saved-title">
            Saved
          </h2>
          <span className="ds-saved__meta">
            {count === 1 ? '1 record' : `${count.toLocaleString('en-US')} records`}
          </span>
          <button
            ref={closeBtnRef}
            type="button"
            className="ds-saved__close"
            onClick={close}
            aria-label="Close saved"
          >
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M3.8 3.8l8.4 8.4m0-8.4-8.4 8.4"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </header>

        <div className="ds-saved__body">
          {count === 0 ? (
            <div className="ds-saved__empty-wrap">
              {undoClearedCount > 0 && onUndoClear ? (
                <div className="ds-saved__undo" role="status" aria-live="polite">
                  <span>
                    {undoClearedCount === 1
                      ? 'Cleared 1 saved record.'
                      : `Cleared ${undoClearedCount} saved records.`}
                  </span>
                  <button
                    ref={undoBtnRef}
                    type="button"
                    className="ds-saved__action"
                    onClick={() => {
                      onUndoClear();
                      pendingFocusAfterRemove.current = 0;
                    }}
                  >
                    Undo
                  </button>
                </div>
              ) : null}
              <p className="ds-saved__empty">
                Nothing saved yet. Choose Save on any record page to keep it on this device for
                citing and export. No account required.
              </p>
            </div>
          ) : (
            <ul className="ds-saved__list">
              {collection.records.map((record, index) => (
                <li key={record.id} className="ds-saved__row">
                  <KindGlyph kind={record.kind} size={13} className="ds-saved__glyph" />
                  <span className="ds-saved__text">
                    {onOpenRecord ? (
                      <button
                        type="button"
                        className="ds-saved__name"
                        onClick={() => onOpenRecord(record)}
                      >
                        {record.name}
                      </button>
                    ) : (
                      <Link
                        className="ds-saved__name"
                        href={record.href}
                        prefetch={false}
                        onClick={close}
                      >
                        {record.name}
                      </Link>
                    )}
                    <span className="ds-saved__rowmeta">
                      {[record.place, record.era, record.grade ? `Grade ${record.grade}` : null]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  {onRemove ? (
                    <button
                      type="button"
                      className="ds-saved__remove"
                      onClick={() => {
                        pendingFocusAfterRemove.current = index;
                        onRemove(record.id);
                      }}
                      aria-label={`Remove ${record.name} from saved`}
                    >
                      <svg
                        width="13"
                        height="13"
                        viewBox="0 0 16 16"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M3.5 3.5l9 9m0-9-9 9"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                        />
                      </svg>
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>

        {count > 0 ? (
          <footer className="ds-saved__foot">
            {onCopyCitations && onChangeCitationStyle ? (
              <div
                className="ds-saved__styles"
                role="group"
                aria-label="Bibliography citation style"
              >
                {(['MLA', 'APA', 'Chicago'] as const).map((style) => (
                  <button
                    key={style}
                    type="button"
                    className="ds-saved__style-btn"
                    aria-pressed={citationStyle === style}
                    onClick={() => onChangeCitationStyle(style)}
                  >
                    {style}
                  </button>
                ))}
              </div>
            ) : null}
            {onCopyCitations ? (
              <button
                type="button"
                className="ds-saved__action"
                onClick={() => onCopyCitations((citations ?? []).join('\n'), citationStyle)}
              >
                {onChangeCitationStyle
                  ? `Copy ${citationStyle} bibliography`
                  : 'Copy all citations'}
              </button>
            ) : null}
            {onCopyGeoJson ? (
              <button
                type="button"
                className="ds-saved__action"
                onClick={() =>
                  onCopyGeoJson(JSON.stringify(toGeoJson(collection), null, 2), unmappable)
                }
              >
                Copy as GeoJSON
              </button>
            ) : null}
            {onClear ? (
              <button
                type="button"
                className="ds-saved__action ds-saved__action--quiet"
                onClick={() => {
                  pendingFocusUndo.current = true;
                  onClear();
                }}
              >
                Clear list
              </button>
            ) : null}
            {unmappable > 0 ? (
              <p className="ds-saved__note">
                {unmappable === 1
                  ? '1 saved record has no published point and is left out of the GeoJSON.'
                  : `${unmappable} saved records have no published point and are left out of the GeoJSON.`}
              </p>
            ) : null}
          </footer>
        ) : null}
      </div>
    </div>
  );
}
