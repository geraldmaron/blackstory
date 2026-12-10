/**
 * The phone's menu sheet: the same sections as the desktop menu, full width, in a native modal
 * `<dialog>` (the UI kit has no sheet primitive). The browser moves focus in on `showModal()`,
 * traps it and closes on Escape; this adds the scroll lock and the return of focus.
 */
'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { NAV_SECTIONS } from '../../lib/nav/destination-registry';

void React;

export type PhoneMenuSheetProps = {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly night?: boolean;
  /** Where focus goes back to when the sheet closes. */
  readonly returnFocusTo: React.RefObject<HTMLElement | null>;
};

export function PhoneMenuSheet({
  open,
  onClose,
  night = false,
  returnFocusTo,
}: PhoneMenuSheetProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return;
    dialog.showModal();
    document.documentElement.dataset.menuSheet = 'open';
    // Past the phone width the sheet is hidden by CSS but would still hold the page modal.
    const wide = window.matchMedia('(min-width: 48rem)');
    const onWide = () => {
      if (wide.matches) onClose();
    };
    wide.addEventListener('change', onWide);
    return () => {
      wide.removeEventListener('change', onWide);
      delete document.documentElement.dataset.menuSheet;
      if (dialog.open) dialog.close();
      returnFocusTo.current?.focus();
    };
  }, [open, onClose, returnFocusTo]);

  return (
    <dialog
      ref={ref}
      className="ds-menu-sheet"
      aria-label="Menu"
      data-ground="ink"
      data-ground-fixed={night ? '' : undefined}
      data-world={night ? 'night' : undefined}
      // Escape closes the dialog natively; this keeps the owner's state in step.
      onClose={onClose}
    >
      <button type="button" className="ds-menu-sheet__close" onClick={onClose}>
        Close
      </button>
      <nav aria-label="Menu">
        {NAV_SECTIONS.map((section) =>
          section.items.length === 0 ? (
            <Link key={section.id} className="ds-menu-sheet__solo" href={section.href}>
              {section.label}
            </Link>
          ) : (
            <section key={section.id} aria-labelledby={`sheet-${section.id}`}>
              <h2 className="ds-menu-sheet__heading" id={`sheet-${section.id}`}>
                {section.label}
              </h2>
              <ul>
                {section.items.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href}>{link.label}</Link>
                  </li>
                ))}
              </ul>
            </section>
          ),
        )}
      </nav>
    </dialog>
  );
}
