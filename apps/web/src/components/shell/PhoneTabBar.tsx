/**
 * The phone's primary navigation: a tab bar along the bottom edge with the four destinations
 * from the registry (Atlas, Archive, Reading, Memorial). Shown below 48rem only (tab-bar.css);
 * from 48rem up the header carries the same destinations. Memorial stays a quiet text entry.
 */
'use client';

import React from 'react';
import Link from 'next/link';
import { isNightPath } from '../../lib/nav/surface-classes';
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
      {SHELL_TABS.map((tab) => (
        <Link
          key={tab.id}
          className={
            tab.icon === 'memorial' ? 'ds-tabbar__tab ds-tabbar__tab--quiet' : 'ds-tabbar__tab'
          }
          href={tab.href}
          aria-current={current === tab.id ? 'page' : undefined}
        >
          {tab.icon === 'memorial' ? null : <DestinationIcon id={tab.icon} />}
          <span className="ds-tabbar__label">{tab.label}</span>
        </Link>
      ))}
    </nav>
  );
}
