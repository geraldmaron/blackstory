'use client';

/**
 * Unified Google Maps-style collapsible side drawer controller for `/archive` & `/archive#map`.
 * - `/archive` (Archive): opens with the side catalog drawer expanded beside the live 3D globe.
 * - `/archive#map` (Atlas): opens the EXACT SAME interface with the side drawer collapsed so the
 *   3D Obsidian & Copper globe fills 100% of the viewport, with one click to slide the drawer open.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faChevronLeft, faChevronRight, faList, faMap } from '@fortawesome/free-solid-svg-icons';

void React;

export function ArchiveDrawerToggle({ count }: { readonly count: number }) {
  const [collapsed, setCollapsed] = useState(false);

  const applyHashState = useCallback(() => {
    const wantsMap = typeof window !== 'undefined' && window.location.hash.startsWith('#map');
    setCollapsed(wantsMap);
  }, []);

  useEffect(() => {
    applyHashState();
    const onHash = () => applyHashState();
    const onToggle = () => setCollapsed((prev) => !prev);
    const onNavClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!(link instanceof HTMLAnchorElement)) return;
      if (link.pathname !== '/archive') return;
      if (link.hash.startsWith('#map')) {
        setCollapsed(true);
      } else if (!link.hash) {
        setCollapsed(false);
      }
    };
    window.addEventListener('hashchange', onHash);
    window.addEventListener('bs-archive-drawer-toggle', onToggle);
    document.addEventListener('click', onNavClick);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('bs-archive-drawer-toggle', onToggle);
      document.removeEventListener('click', onNavClick);
    };
  }, [applyHashState]);

  useEffect(() => {
    const main = document.querySelector<HTMLElement>('main.ds-records');
    if (!main) return;
    if (collapsed) {
      main.dataset.drawerCollapsed = 'true';
      window.scrollTo({ top: 0, behavior: 'instant' });
    } else {
      delete main.dataset.drawerCollapsed;
    }
    // Keep URL hash cleanly in sync without jumping scroll
    if (typeof window !== 'undefined') {
      const hasMapHash = window.location.hash.startsWith('#map');
      if (collapsed && !hasMapHash) {
        window.history.replaceState(
          window.history.state,
          '',
          `${window.location.pathname}${window.location.search}#map`,
        );
      } else if (!collapsed && hasMapHash) {
        window.history.replaceState(
          window.history.state,
          '',
          `${window.location.pathname}${window.location.search}`,
        );
      }
    }
    window.dispatchEvent(new Event('resize'));
  }, [collapsed]);

  return (
    <>
      <button
        type="button"
        className="bs-drawer-tab"
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Show archive panel' : 'Collapse archive panel'}
        title={collapsed ? 'Show archive panel' : 'Collapse archive panel'}
        onClick={() => setCollapsed((prev) => !prev)}
      >
        <FontAwesomeIcon
          icon={collapsed ? faChevronRight : faChevronLeft}
          className="bs-ico"
          aria-hidden="true"
        />
        {collapsed ? (
          <span className="bs-drawer-tab__label">{count.toLocaleString('en-US')} records</span>
        ) : null}
      </button>

      <button
        type="button"
        className="bs-drawer-mobile-fab"
        aria-expanded={!collapsed}
        onClick={() => setCollapsed((prev) => !prev)}
      >
        <FontAwesomeIcon icon={collapsed ? faList : faMap} className="bs-ico" aria-hidden="true" />
        <span>{collapsed ? `Show list (${count.toLocaleString('en-US')})` : 'Full map'}</span>
      </button>
    </>
  );
}
