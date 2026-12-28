/**
 * The phone's menu sheet: the four pillars plus quiet standalone Memorial, followed by the
 * supporting About and Take part sections and policy links, in a native modal `<dialog>`.
 * The browser moves focus in on `showModal()`, traps it and closes on Escape; this adds the
 * scroll lock and the return of focus.
 */
'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faXmark } from '@fortawesome/free-solid-svg-icons';
import { BRAND_ASSETS } from '@repo/config';
import { ShellWordmark } from '@repo/ui';
import {
  NAV_SECTIONS,
  phoneSupportingColumns,
  policyLinks,
} from '../../lib/nav/destination-registry';
import { LocateGlyph, NearLink } from '../night/NearLink';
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
  const supportingColumns = phoneSupportingColumns();
  const policies = policyLinks();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return;
    dialog.showModal();
    dialog.querySelector<HTMLButtonElement>('.ds-menu-sheet__close')?.focus();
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
            prefetch={false}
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
          <div className="ds-menu-sheet__near-wrap">
            <NearLink
              className="ds-menu-sheet__near"
              current={pathname === '/near'}
              onSelect={onClose}
            >
              <LocateGlyph />
              <span>Near me</span>
            </NearLink>
          </div>
          {NAV_SECTIONS.map((section) =>
            section.items.length === 0 ? (
              <div key={section.id} className="ds-menu-sheet__solo-wrap">
                <Link
                  prefetch={false}
                  className={
                    section.id === 'memorial'
                      ? 'ds-menu-sheet__solo ds-menu-sheet__solo--quiet'
                      : 'ds-menu-sheet__solo'
                  }
                  href={section.href}
                  aria-current={pathname === section.href ? 'page' : undefined}
                  onClick={onClose}
                >
                  {section.id === 'memorial' ? null : <DestinationIcon id={section.icon} />}
                  {section.label}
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
                    const targetPath = link.href.split('?')[0];
                    const active = pathname === targetPath;
                    return (
                      <li key={link.href}>
                        <Link
                          prefetch={false}
                          className="ds-menu-sheet__link"
                          href={link.href}
                          aria-current={active ? 'page' : undefined}
                          onClick={onClose}
                        >
                          <DestinationIcon id={link.icon} />
                          {link.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ),
          )}
          {supportingColumns.map((column) => {
            const headingId = `sheet-support-${column.title.toLowerCase().replace(/\s+/g, '-')}`;
            return (
              <section
                key={column.title}
                className="ds-menu-sheet__group"
                aria-labelledby={headingId}
              >
                <h2 className="ds-menu-sheet__heading" id={headingId}>
                  {column.title}
                </h2>
                <ul className="ds-menu-sheet__list">
                  {column.items.map((link) => {
                    const targetPath = link.href.split('?')[0];
                    const active = pathname === targetPath;
                    return (
                      <li key={link.href}>
                        <Link
                          prefetch={false}
                          className="ds-menu-sheet__link"
                          href={link.href}
                          aria-current={active ? 'page' : undefined}
                          onClick={onClose}
                        >
                          <DestinationIcon id={link.icon} />
                          {link.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </nav>

        <footer className="ds-menu-sheet__foot">
          <div className="ds-menu-sheet__util">
            {policies.map((item) => (
              <Link key={item.href} prefetch={false} href={item.href} onClick={onClose}>
                {item.label}
              </Link>
            ))}
          </div>
          <p className="ds-menu-sheet__tagline">History, pinned to place.</p>
        </footer>
      </div>
    </dialog>
  );
}
