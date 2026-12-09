'use client';

/**
 * A press that opens Nearby on something: the reader's own position, or a named place. The
 * request rides in memory (night-readout.ts), never in the address, so `/near` carries no
 * coordinates and a shared link shares nothing about the reader.
 */
import React from 'react';
import Link from 'next/link';
import { askNear } from './night-readout';

void React;

export function LocateGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
    </svg>
  );
}

export function NearLink({
  place,
  className = 'ds-night-btn',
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
  readonly children: React.ReactNode;
}) {
  return (
    <Link
      className={className}
      href="/near"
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
