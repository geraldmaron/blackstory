/**
 * The header, on every route: lockup, the main menu, the one search, the theme control.
 *
 * From 48rem up it is a flush 52px ink bar fixed to the top, its content aligned to the wide
 * container. The search rests as a compact "Search" control at the right and opens in place to the
 * full field on focus, `/` or Cmd-K (command-bar.css). Below 48rem it is an in-flow 48px bar with
 * the lockup, a search button, a menu button and the theme control; the search button opens the
 * same combobox full screen, the menu button opens the menu sheet, and the main destinations move
 * to the bottom tab bar (`PhoneTabBar`). There is one search field in the DOM at every width, so
 * there is never a second box to type into.
 *
 * Home is the lockup, not a tab. The menu's sections come from the destination registry
 * (`NAV_SECTIONS`); the phone tab bar reads the same registry through `shell-tabs.ts`.
 */
'use client';

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BRAND_ASSETS } from '@repo/config';
import { cx, ShellWordmark, toggleDocumentTheme } from '@repo/ui';
import { BAR_SEARCH_INPUT_ID, CommandBarSearch } from './CommandBarSearch';
import { PhoneMenuSheet } from './PhoneMenuSheet';
import { PhoneTabBar } from './PhoneTabBar';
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
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="8.75" cy="8.75" r="5.75" stroke="currentColor" strokeWidth="1.6" />
      <path d="m13 13 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function ThemeGlyphs() {
  return (
    <>
      {/* Both render; CSS shows the one for the theme on <html> (components.css), so first paint
          matches the head bootstrap. Moon = switch to dark, sun = switch to light. */}
      <svg
        className="ds-theme-toggle__icon ds-theme-toggle__icon--to-dark"
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M16.5 12.2A7 7 0 0 1 7.8 3.5a7 7 0 1 0 8.7 8.7Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
      <svg
        className="ds-theme-toggle__icon ds-theme-toggle__icon--to-light"
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="10" cy="10" r="3.5" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M10 1.5v2.2M10 16.3v2.2M18.5 10h-2.2M3.7 10H1.5M16 4l-1.6 1.6M5.6 14.4 4 16M16 16l-1.6-1.6M5.6 5.6 4 4"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </>
  );
}

/** Follows `<html data-theme>`, whoever sets it (the head script, this button, a caller's own). */
function subscribeToTheme(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}
/** The theme the button will switch to, read the way `toggleDocumentTheme` decides it. */
const nextTheme = () => (document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
/** The server cannot see a stored choice; it names the switch away from the light default. */
const nextThemeOnServer = () => 'dark' as const;

export function CommandBar({
  query,
  savedCount = 0,
  onOpenSaved,
  onOpenShortcuts,
  onToggleTheme,
  className,
}: CommandBarProps) {
  const pathname = usePathname() || '/';
  // Hydrates as the server's label, then re-renders to the real theme without a mismatch.
  const switchTo = useSyncExternalStore(subscribeToTheme, nextTheme, nextThemeOnServer);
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
      '.ds-skip-link, .ds-shell-offline, .ds-world-controls, .ds-shell-body, .ds-shell-footer, .ds-tabbar, .ds-bar__brand, .ds-bar__tabs, .ds-bar__tools',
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

  // On the night surfaces the bar floats over the living map as two glass groups, on ink in both
  // themes, and carries the map's own controls (night.css).
  const night = isNightPath(pathname);

  return (
    <>
      <header
        className={cx('ds-bar', className)}
        data-ground="ink"
        data-ground-fixed={night ? '' : undefined}
        data-world={night ? 'night' : undefined}
        data-browse-chrome="true"
        data-search-open={searchOpen ? 'true' : undefined}
      >
        <div className="ds-bar__inner">
          {/* The two groups are `display: contents` everywhere but the night surfaces. */}
          <div className="ds-bar__group">
            <Link
              className="ds-bar__brand ds-shell-wordmark"
              href="/"
              aria-label="BlackStory, home"
            >
              <ShellWordmark lockup={BRAND_ASSETS.lockup} />
            </Link>
            {night ? <NightWhere /> : null}
          </div>

          <div className="ds-bar__group ds-bar__group--end">
            <PrimaryMenu pathname={pathname} />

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
              {night ? (
                <NearLink className="ds-night-btn is-primary ds-bar__near">
                  <LocateGlyph />
                  <span>Near me</span>
                </NearLink>
              ) : null}
              {onOpenSaved ? (
                <button
                  type="button"
                  className="ds-bar__tool"
                  onClick={onOpenSaved}
                  aria-label={
                    savedCount === 0 ? 'Saved records' : `Saved records, ${savedCount} saved`
                  }
                >
                  <svg width="20" height="20" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path
                      d="M4 2.6h8a.6.6 0 0 1 .6.6v10.2L8 10.6l-4.6 2.8V3.2a.6.6 0 0 1 .6-.6Z"
                      stroke="currentColor"
                      strokeWidth="1.3"
                      strokeLinejoin="round"
                    />
                  </svg>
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
                  <svg width="20" height="20" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <rect
                      x="1.4"
                      y="3.6"
                      width="13.2"
                      height="8.8"
                      rx="1.6"
                      stroke="currentColor"
                      strokeWidth="1.2"
                    />
                    <path
                      d="M4 6.4h.01M6.3 6.4h.01M8.6 6.4h.01M10.9 6.4h.01M4.6 9.4h6.8"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                    />
                  </svg>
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
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path
                    d="M3 5.5h14M3 10h14M3 14.5h14"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </svg>
              </button>

              {/* The night surfaces are dark in both themes, so the switch would change nothing a
                reader could see there; the motion switch takes its place. */}
              {night ? <WorldControls inline /> : null}
              <button
                type="button"
                className="ds-bar__tool ds-bar__theme"
                onClick={onToggleTheme ?? toggleDocumentTheme}
                aria-label={`Switch to ${switchTo} theme`}
              >
                <ThemeGlyphs />
              </button>
            </div>
          </div>
        </div>
      </header>
      {/* Siblings of the header, not children, so the header's own stacking never traps them. */}
      <PhoneMenuSheet
        open={menuOpen}
        onClose={closeMenu}
        night={night}
        returnFocusTo={menuOpenerRef}
      />
      <PhoneTabBar pathname={pathname} />
    </>
  );
}
