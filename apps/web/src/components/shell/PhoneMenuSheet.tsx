/**
 * The phone's menu sheet: the same sections as the desktop menu, full width, in a native modal
 * `<dialog>` (the UI kit has no sheet primitive). The browser moves focus in on `showModal()`,
 * traps it and closes on Escape; this adds the scroll lock and the return of focus.
 */
'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faChevronRight, faXmark } from '@fortawesome/free-solid-svg-icons';
import { BRAND_ASSETS } from '@repo/config';
import { ShellWordmark } from '@repo/ui';
import { NAV_SECTIONS } from '../../lib/nav/destination-registry';
import { DestinationIcon } from '../patterns/DestinationIcon';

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
  const pathname = usePathname() || '/';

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
      data-ground-fixed=""
      data-world={night ? 'night' : undefined}
      // Escape closes the dialog natively; this keeps the owner's state in step.
      onClose={onClose}
    >
      <div className="ds-menu-sheet__inner">
        <header className="ds-menu-sheet__head">
          <Link
            href="/"
            className="ds-menu-sheet__brand ds-shell-wordmark"
            aria-label="BlackStory, home"
            onClick={onClose}
          >
            <ShellWordmark lockup={BRAND_ASSETS.lockup} />
          </Link>
          <button
            type="button"
            className="ds-menu-sheet__close"
            aria-label="Close menu"
            onClick={onClose}
          >
            <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
          </button>
        </header>

        <nav className="ds-menu-sheet__nav" aria-label="Menu">
          {NAV_SECTIONS.map((section) =>
            section.items.length === 0 ? (
              <div key={section.id} className="ds-menu-sheet__solo-wrap">
                <Link
                  className={
                    section.id === 'memorial'
                      ? 'ds-menu-sheet__solo ds-menu-sheet__solo--quiet'
                      : 'ds-menu-sheet__solo'
                  }
                  href={section.href}
                  aria-current={pathname === section.href ? 'page' : undefined}
                  onClick={onClose}
                >
                  <span className="ds-menu-sheet__label">{section.label}</span>
                  <FontAwesomeIcon
                    icon={faChevronRight}
                    className="ds-menu-sheet__chev"
                    aria-hidden="true"
                  />
                </Link>
              </div>
            ) : (
              <section
                key={section.id}
                className="ds-menu-sheet__group"
                aria-labelledby={`sheet-${section.id}`}
              >
                <h2 className="ds-menu-sheet__heading" id={`sheet-${section.id}`}>
                  {section.label}
                </h2>
                <ul className="ds-menu-sheet__list">
                  {section.items.map((link) => {
                    const targetPath = link.href.split('?')[0]?.split('#')[0];
                    const active = pathname === targetPath;
                    return (
                      <li key={link.href}>
                        <Link
                          className="ds-menu-sheet__link"
                          href={link.href}
                          aria-current={active ? 'page' : undefined}
                          onClick={onClose}
                        >
                          <span className="ds-menu-sheet__ico" aria-hidden="true">
                            <DestinationIcon id={link.icon} />
                          </span>
                          <span className="ds-menu-sheet__label">{link.label}</span>
                          <FontAwesomeIcon
                            icon={faChevronRight}
                            className="ds-menu-sheet__chev"
                            aria-hidden="true"
                          />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ),
          )}
        </nav>

        <footer className="ds-menu-sheet__foot">
          <div className="ds-menu-sheet__util">
            <Link href="/sources" onClick={onClose}>
              Sources
            </Link>
            <Link href="/corrections" onClick={onClose}>
              Corrections
            </Link>
            <Link href="/submit" onClick={onClose}>
              Submit a lead
            </Link>
          </div>
          <p className="ds-menu-sheet__tagline">History, pinned to place.</p>
        </footer>
      </div>
    </dialog>
  );
}
