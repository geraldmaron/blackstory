'use client';

/**
 * A press that opens Nearby on something: the reader's own position, or a named place. The
 * request rides in memory (night-readout.ts), never in the address, so `/near` carries no
 * coordinates and a shared link shares nothing about the reader.
 */
import React from 'react';
import Link from 'next/link';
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
  readonly children: React.ReactNode;
}) {
  return (
    <Link
      className={className}
      href="/near"
      aria-current={current ? 'page' : undefined}
      onClick={(event) => {
        // A press that opens another tab or window asks nothing of this one.
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
          return;
        askNear(place ? { kind: 'place', ...place } : { kind: 'locate' });
      }}
    >
      {children}
    </Link>
  );
}
