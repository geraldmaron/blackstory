/**
 * The phone's primary navigation: a tab bar along the bottom edge with the same five tabs on
 * every page: Nearby, then Archive, Stories, Data and Memorial. Shown below 48rem only (tab-bar.css); from
 * 48rem up the header carries the same tabs. Every tab is a plain link.
 */
'use client';

import React from 'react';
import Link from 'next/link';
import { isNightPath } from '../../lib/nav/surface-classes';
import { LocateGlyph } from '../night/NearLink';
import { DestinationIcon } from '../patterns/DestinationIcon';
import { SHELL_TABS, currentTabFor } from './shell-tabs';
import './tab-bar.css';

void React;

export type PhoneTabBarProps = {
  readonly pathname: string;
};

export function PhoneTabBar({ pathname }: PhoneTabBarProps) {
  const current = currentTabFor(pathname);
  const night = isNightPath(pathname);

  return (
    <nav
      className="ds-tabbar"
      aria-label="Main"
      data-ground="ink"
      data-ground-fixed={night ? '' : undefined}
      data-world={night ? 'night' : undefined}
    >
      {/* Nearby is a place to go, so the tab only goes there; the page asks before it locates. */}
      <Link
        className="ds-tabbar__tab"
        href="/near"
        aria-current={pathname === '/near' ? 'page' : undefined}
      >
        <LocateGlyph />
        <span className="ds-tabbar__label">Nearby</span>
      </Link>
      {SHELL_TABS.map((tab) => (
        <Link
          key={tab.id}
          className="ds-tabbar__tab"
          href={tab.href}
          aria-current={current === tab.id ? 'page' : undefined}
        >
          <DestinationIcon id={tab.icon} />
          <span className="ds-tabbar__label">{tab.label}</span>
        </Link>
      ))}
    </nav>
  );
}
