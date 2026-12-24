'use client';

/**
 * A press that opens Nearby on something: the reader's own position, or a named place. The
 * request rides in memory (`night-readout.ts`), never in the address, so coordinates never enter
 * a URL or shared link. When already on `/archive` or `/near`, activates spatial mode in place
 * without leaving the current Archive filter set.
 */
import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faLocationCrosshairs } from '@fortawesome/free-solid-svg-icons';
import { askNear } from './night-readout';

void React;

export function LocateGlyph() {
  return (
    <FontAwesomeIcon icon={faLocationCrosshairs} className="ds-night-ico" aria-hidden="true" />
  );
}

export function NearLink({
  place,
  className = 'ds-night-btn',
  current = false,
  onSelect,
  children,
}: {
  /** A named place to open on. Without one the press asks for the reader's position. */
  readonly place?: {
    readonly name: string;
    readonly c: readonly [number, number];
    readonly note?: string;
    readonly from?: string;
  };
  readonly className?: string;
  readonly current?: boolean;
  readonly onSelect?: () => void;
  readonly children: React.ReactNode;
}) {
  const pathname = usePathname() || '/';
  const inPlace = pathname === '/archive' || pathname === '/near';
  return (
    <Link
      className={className}
      href="/near"
      aria-label={place ? `Explore near ${place.name}` : 'Near me'}
      aria-current={current ? 'page' : undefined}
      onClick={(event) => {
        // A press that opens another tab or window asks nothing of this one.
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
          return;
        if (inPlace) {
          event.preventDefault();
        }
        askNear(place ? { kind: 'place', ...place } : { kind: 'locate' });
        onSelect?.();
      }}
    >
      {children}
    </Link>
  );
}
