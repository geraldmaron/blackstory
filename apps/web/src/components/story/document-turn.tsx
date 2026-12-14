'use client';

import React, { useEffect, useRef } from 'react';
import { holdStill } from '../../lib/map-experience/world-prefs';

void React;

/** Next scrolls to the fragment on a chapter change without setting CSS :target. */
export function DocumentTurn({ id }: { readonly id: string }) {
  const book = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const sync = () => {
      const current = window.location.hash === '#' + id;
      book.current?.toggleAttribute('data-arrival', current);
      book.current?.toggleAttribute(
        'data-turn',
        current && !holdStill() && !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      );
    };
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, [id]);
  return <span ref={book} className="ds-document-book" aria-hidden="true" />;
}
