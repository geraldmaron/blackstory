'use client';

/**
 * Where the night map is looking, in the header beside the lockup: a compass that turns with the
 * camera, the place, and the coordinates of the middle of the view. Decoration for a sighted
 * reader: each scene and the Nearby panel already name the place in their own text.
 */
import React, { useSyncExternalStore } from 'react';
import { nightReadout, type Readout } from './night-readout';

void React;

const AT_REST: Readout = { name: 'United States', coords: '' };

export function NightWhere() {
  const { name, coords } = useSyncExternalStore(
    nightReadout.subscribe,
    nightReadout.get,
    () => AT_REST,
  );
  return (
    <p className="ds-night-where" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="16" height="16">
        <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeOpacity=".4" />
        <path className="ds-night-where__north" d="M12 3.5l3.2 8.5H8.8z" />
        <path d="M12 20.5L8.8 12h6.4z" fill="currentColor" fillOpacity=".35" />
      </svg>
      <b>{name}</b>
      <span>{coords}</span>
    </p>
  );
}
