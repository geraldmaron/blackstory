'use client';

/**
 * Unified Google Maps-style collapsible side drawer controller for `/archive` & `/archive#map`.
 * - `/archive` (Archive): opens with the side catalog drawer expanded beside the live 3D globe.
 * - `/archive#map` (Atlas): opens the EXACT SAME interface with the side drawer collapsed so the
 *   3D Obsidian & Copper globe fills 100% of the viewport, with one click to slide the drawer open.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faChevronLeft, faChevronRight, faList, faMap } from '@fortawesome/free-solid-svg-icons';
import './archive.css';

void React;

export type DrawerSetDetail = {
  readonly collapsed: boolean;
  readonly fromListPick?: boolean;
};

export type InviewCountDetail = {
  readonly n: number | null;
  readonly town?: string;
};

export function ArchiveDrawerToggle({ count }: { readonly count: number }) {
  const [collapsed, setCollapsed] = useState(false);
  const [inview, setInview] = useState<InviewCountDetail>({ n: null });
  const savedScrollRef = useRef(0);
  const openedForPickRef = useRef(false);

  const applyHashState = useCallback(() => {
    const wantsMap = typeof window !== 'undefined' && window.location.hash.startsWith('#map');
    setCollapsed(wantsMap);
  }, []);

  useEffect(() => {
    applyHashState();
    const onHash = () => applyHashState();
    const onToggle = () => {
      openedForPickRef.current = false;
      setCollapsed((prev) => !prev);
    };
    const onSet = (event: Event) => {
      const detail = (event as CustomEvent<DrawerSetDetail>).detail;
      if (!detail) return;
      if (detail.collapsed) {
        openedForPickRef.current = Boolean(detail.fromListPick);
        setCollapsed(true);
      } else {
        openedForPickRef.current = false;
        setCollapsed(false);
      }
    };
    const onPickClosed = () => {
      if (openedForPickRef.current) {
        openedForPickRef.current = false;
        setCollapsed(false);
      }
    };
    const onInview = (event: Event) => {
      const detail = (event as CustomEvent<InviewCountDetail>).detail;
      if (detail) setInview(detail);
    };
    const onNavClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!(link instanceof HTMLAnchorElement)) return;
      if (link.pathname !== '/archive') return;
      if (link.hash.startsWith('#map')) {
        openedForPickRef.current = false;
        setCollapsed(true);
      } else if (!link.hash) {
        openedForPickRef.current = false;
        setCollapsed(false);
      }
    };
    window.addEventListener('hashchange', onHash);
    window.addEventListener('bs-archive-drawer-toggle', onToggle);
    window.addEventListener('bs-archive-set-drawer', onSet);
    window.addEventListener('bs-archive-pick-closed', onPickClosed);
    window.addEventListener('bs-archive-inview-count', onInview);
    document.addEventListener('click', onNavClick);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('bs-archive-drawer-toggle', onToggle);
      window.removeEventListener('bs-archive-set-drawer', onSet);
      window.removeEventListener('bs-archive-pick-closed', onPickClosed);
      window.removeEventListener('bs-archive-inview-count', onInview);
      document.removeEventListener('click', onNavClick);
    };
  }, [applyHashState]);

  useEffect(() => {
    const main = document.querySelector<HTMLElement>('main.ds-records');
    if (!main) return;
    if (collapsed) {
      if (window.scrollY > 0) savedScrollRef.current = window.scrollY;
      main.dataset.drawerCollapsed = 'true';
      window.scrollTo({ top: 0, behavior: 'instant' });
    } else {
      delete main.dataset.drawerCollapsed;
      const restore = savedScrollRef.current;
      if (restore > 0) {
        requestAnimationFrame(() => window.scrollTo({ top: restore, behavior: 'instant' }));
      }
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
    window.dispatchEvent(new CustomEvent('bs-archive-drawer-state', { detail: { collapsed } }));
    window.dispatchEvent(new Event('resize'));
  }, [collapsed]);

  const listLabel =
    inview.n !== null
      ? inview.town
        ? `List · ${inview.n.toLocaleString('en-US')} in ${inview.town.split(',')[0]}`
        : `List · ${inview.n.toLocaleString('en-US')} in view`
      : `List · ${count.toLocaleString('en-US')}`;

  return (
    <>
      <button
        type="button"
        className="bs-drawer-tab"
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Show archive panel' : 'Collapse archive panel'}
        title={collapsed ? 'Show archive panel' : 'Collapse archive panel'}
        onClick={() => {
          openedForPickRef.current = false;
          setCollapsed((prev) => !prev);
        }}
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
        aria-label={
          collapsed
            ? `Show list (${count.toLocaleString('en-US')} records)`
            : 'Open interactive map'
        }
        onClick={() => {
          openedForPickRef.current = false;
          setCollapsed((prev) => !prev);
        }}
      >
        <FontAwesomeIcon icon={collapsed ? faList : faMap} className="bs-ico" aria-hidden="true" />
        <span>{collapsed ? listLabel : 'Map'}</span>
      </button>
    </>
  );
}
