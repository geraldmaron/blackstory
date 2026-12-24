/**
 * The header, on every route: lockup, the main menu, and the one search.
 *
 * Below 48rem the sticky header opens search and the grouped menu full screen.
 * Wider screens show the same destinations in the header and its disclosures.
 *
 * Every BlackStory surface carries its own intentional visual register (Obsidian Atlas, Obsidian
 * opener dissolving into Archive Paper reading, or Sacred Memorial), so no global light/dark
 * toggle is needed in the header.
 */
'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faBars,
  faBookmark,
  faKeyboard,
  faMagnifyingGlass,
} from '@fortawesome/free-solid-svg-icons';
import { BRAND_ASSETS } from '@repo/config';
import { cx, ShellWordmark } from '@repo/ui';
import { BAR_SEARCH_INPUT_ID, CommandBarSearch } from './CommandBarSearch';
import { PhoneMenuSheet } from './PhoneMenuSheet';
import { PrimaryMenu } from './PrimaryMenu';
import { isNightPath } from '../../lib/nav/surface-classes';
import { LocateGlyph, NearLink } from '../night/NearLink';
import { NightWhere } from '../night/NightWhere';
import { WorldControls } from './WorldControls';
import './command-bar.css';

void React;

export type AtlasMode = 'atlas' | 'story';

export type CommandBarProps = {
  /** The active query on routes that carry `?q`, so the field shows what was searched. */
  readonly query?: string | undefined;
  /**
   * Accepted from the Atlas caller (`AtlasExperience`), which is not mounted on any public route.
   * The header search is the only search; the palette stays the ⌘K layer.
   */
  readonly mode?: AtlasMode;
  readonly onModeChange?: (mode: AtlasMode) => void;
  readonly onOpenPalette?: () => void;
  readonly recordCount?: number;
  readonly savedCount?: number;
  readonly onOpenSaved?: () => void;
  readonly onOpenShortcuts?: () => void;
  /** Defaults to the document theme switch. */
  readonly onToggleTheme?: () => void;
  readonly className?: string;
};

function SearchGlyph() {
  return <FontAwesomeIcon icon={faMagnifyingGlass} className="ds-bar__ico" aria-hidden="true" />;
}

export function CommandBar({
  query,
  savedCount = 0,
  onOpenSaved,
  onOpenShortcuts,
  className,
}: CommandBarProps) {
  const pathname = usePathname() || '/';
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const openerRef = useRef<HTMLButtonElement>(null);
  const menuOpenerRef = useRef<HTMLButtonElement>(null);

  const closeSearch = useCallback(() => {
    setSearchOpen(false);
  }, []);

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
  }, []);

  // A route change (a picked suggestion, a submitted search, a menu link) ends either phone sheet.
  useEffect(() => {
    setSearchOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  // The phone sheet is modal: the page behind it goes inert and stops scrolling, Escape closes it.
  useEffect(() => {
    if (!searchOpen) return;
    // The header's own brand link, tabs and tools sit behind the sheet too; leaving them focusable
    // let Tab walk out of a dialog that declares aria-modal.
    const behind = document.querySelectorAll(
      '.ds-skip-link, .ds-shell-offline, .ds-world-controls, .ds-shell-body, .ds-shell-footer, .ds-bar__brand, .ds-bar__tabs, .ds-bar__tools',
    );
    behind.forEach((element) => element.setAttribute('inert', ''));
    document.documentElement.dataset.searchSheet = 'open';
    document.getElementById(BAR_SEARCH_INPUT_ID)?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeSearch();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      behind.forEach((element) => element.removeAttribute('inert'));
      delete document.documentElement.dataset.searchSheet;
      // Focus goes back to the opener only now: it sits in the tools group, which was inert.
      openerRef.current?.focus();
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [searchOpen, closeSearch]);

  // Globe routes (`/`, `/near`) carry the live 3D globe controls in the top bar.
  // Non-globe routes keep the solid matte bar with fixed-register reading surfaces.
  const night = isNightPath(pathname);
  const globeRoute = pathname === '/' || pathname === '/near';
  const showHoldStill = globeRoute;

  return (
    <>
      <header
        className={cx('ds-bar', className)}
        data-ground="ink"
        data-ground-fixed=""
        data-world={night ? 'night' : undefined}
        data-globe={globeRoute ? 'true' : undefined}
        data-browse-chrome="true"
        data-search-open={searchOpen ? 'true' : undefined}
      >
        <div className="ds-bar__inner">
          <div className="ds-bar__group">
            <Link
              className="ds-bar__brand ds-shell-wordmark"
              href="/"
              aria-label="BlackStory, home"
            >
              <ShellWordmark lockup={BRAND_ASSETS.lockup} />
            </Link>
            {globeRoute ? <NightWhere /> : null}
          </div>

          <div className="ds-bar__group ds-bar__group--end">
            <PrimaryMenu pathname={pathname} />

            <div className="ds-bar__utility">
              <div
                className="ds-bar__search-region"
                role={searchOpen ? 'dialog' : undefined}
                aria-modal={searchOpen ? 'true' : undefined}
                aria-label={searchOpen ? 'Search' : undefined}
              >
                <CommandBarSearch placeholder="Search" query={query} />
                <button type="button" className="ds-bar__search-cancel" onClick={closeSearch}>
                  Cancel
                </button>
              </div>

              <div className="ds-bar__tools">
                <Link
                  href="/support"
                  prefetch={false}
                  className="ds-bar__contact"
                  aria-current={pathname === '/support' ? 'page' : undefined}
                >
                  Contact
                </Link>
                <NearLink className="ds-night-btn ds-bar__near" current={pathname === '/near'}>
                  <LocateGlyph />
                  <span>Near me</span>
                </NearLink>
                {onOpenSaved ? (
                  <button
                    type="button"
                    className="ds-bar__tool"
                    onClick={onOpenSaved}
                    aria-label={
                      savedCount === 0 ? 'Saved records' : `Saved records, ${savedCount} saved`
                    }
                  >
                    <FontAwesomeIcon icon={faBookmark} className="ds-bar__ico" aria-hidden="true" />
                    {savedCount > 0 ? (
                      <span className="ds-bar__badge" aria-hidden="true">
                        {savedCount}
                      </span>
                    ) : null}
                  </button>
                ) : null}

                {onOpenShortcuts ? (
                  <button
                    type="button"
                    className="ds-bar__tool"
                    onClick={onOpenShortcuts}
                    aria-label="Keyboard shortcuts"
                  >
                    <FontAwesomeIcon icon={faKeyboard} className="ds-bar__ico" aria-hidden="true" />
                  </button>
                ) : null}

                <button
                  ref={openerRef}
                  type="button"
                  className="ds-bar__tool ds-bar__search-open"
                  onClick={() => setSearchOpen(true)}
                  aria-label="Search"
                  aria-haspopup="dialog"
                  aria-expanded={searchOpen}
                >
                  <SearchGlyph />
                </button>

                <button
                  ref={menuOpenerRef}
                  type="button"
                  className="ds-bar__tool ds-bar__menu-open"
                  onClick={() => setMenuOpen(true)}
                  aria-label="Menu"
                  aria-haspopup="dialog"
                  aria-expanded={menuOpen}
                >
                  <FontAwesomeIcon icon={faBars} className="ds-bar__ico" aria-hidden="true" />
                </button>

                {showHoldStill ? <WorldControls inline /> : null}
              </div>
            </div>
          </div>
        </div>
      </header>
      <PhoneMenuSheet
        open={menuOpen}
        onClose={closeMenu}
        night={night}
        returnFocusTo={menuOpenerRef}
      />
    </>
  );
}
