'use client';

/**
 * Where the night map is looking, in the header beside the lockup: a compass that turns with the
 * camera, the place, and the coordinates of the middle of the view. Decoration for a sighted
 * reader: each scene and the Nearby panel already name the place in their own text.
 */
import React, { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { nightReadout, type Readout } from './night-readout';

void React;

const AT_REST: Readout = { name: 'United States', coords: '' };

/** The first part of a place ("New Bern" of "New Bern, North Carolina"), for a short bar. */
export function shortName(name: string): string {
  return name === 'United States' ? 'U.S.' : (name.split(', ')[0] ?? name);
}

export function NightWhere() {
  const { name, coords } = useSyncExternalStore(
    nightReadout.subscribe,
    nightReadout.get,
    () => AT_REST,
  );
  // The box shows a name whole or not at all (night.css): one that wrapped out of sight is tried
  // again as its first part. Back to the full name when the place or the window changes.
  const ref = useRef<HTMLParagraphElement | null>(null);
  const [short, setShort] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const onResize = () => setTick((n) => n + 1);
    window.addEventListener('resize', onResize);
    // The header's own type arrives late; measured before it, a name that fits reads as too long.
    void document.fonts?.ready.then(onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  useLayoutEffect(() => setShort(false), [name, tick]);
  useLayoutEffect(() => {
    const box = ref.current;
    const word = box?.querySelector('b');
    if (short || !box || !word) return;
    if (word.getBoundingClientRect().top >= box.getBoundingClientRect().bottom) setShort(true);
  }, [short, name, tick]);
  return (
    <p className="ds-night-where" aria-hidden="true" ref={ref}>
      <svg viewBox="0 0 24 24" width="16" height="16">
        <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeOpacity=".4" />
        <path className="ds-night-where__north" d="M12 3.5l3.2 8.5H8.8z" />
        <path d="M12 20.5L8.8 12h6.4z" fill="currentColor" fillOpacity=".35" />
      </svg>
      <b>{short ? shortName(name) : name}</b>
      <span>{coords}</span>
    </p>
  );
}
